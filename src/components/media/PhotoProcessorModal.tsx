"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Sparkles, X } from "lucide-react";
import {
  MENS_CATEGORIES,
  OCCASION_OPTIONS,
  PRIORITY_META,
  getCategoryById,
} from "@/lib/constants/categories";
import { useAuth } from "@/hooks/useAuth";
import {
  createShoppingReferenceWithImage,
  subscribeShoppingNeeds,
} from "@/lib/firebase/shopping";
import { createWardrobeItemWithImage } from "@/lib/firebase/wardrobe";
import {
  prewarmBgRemoval,
  removeGarmentBackground,
  type BgRemovalProgress,
} from "@/lib/image/bgRemoval";
import {
  downscaleImageToBlob,
  encodeCatalogWebP,
  type EncodedWebPImage,
} from "@/lib/image/processImage";
import type { CategoryId, PriorityLevel, ShoppingNeed } from "@/types/models";
import type { QuickAddTarget } from "@/components/layout/QuickAddSheet";
import type { QuickAddPreset } from "@/components/layout/QuickAddContext";

interface PhotoProcessorModalProps {
  open: boolean;
  target: QuickAddTarget;
  files: File[];
  preset?: QuickAddPreset | null;
  onClose: () => void;
  onSaved?: (target: QuickAddTarget) => void;
}

export function PhotoProcessorModal({
  open,
  target,
  files,
  preset = null,
  onClose,
  onSaved,
}: PhotoProcessorModalProps) {
  const { user, isDemoMode } = useAuth();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const bgAbortRef = useRef<AbortController | null>(null);

  const [queueIndex, setQueueIndex] = useState(0);
  const [overrideFile, setOverrideFile] = useState<File | null>(null);
  const activeFile = overrideFile ?? files[queueIndex] ?? null;
  const totalInQueue = files.length;
  const hasMoreInQueue = queueIndex + 1 < totalInQueue;

  const [removeBg, setRemoveBg] = useState<boolean>(target === "armario");
  const [preScaledBlob, setPreScaledBlob] = useState<Blob | null>(null);
  const [originalEncoded, setOriginalEncoded] =
    useState<EncodedWebPImage | null>(null);
  const [cutoutEncoded, setCutoutEncoded] = useState<EncodedWebPImage | null>(
    null
  );
  const [processingState, setProcessingState] = useState<
    "idle" | "scaling" | "cutting" | "encoding"
  >("idle");
  const [progress, setProgress] = useState<BgRemovalProgress | null>(null);
  const [fallbackWarning, setFallbackWarning] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [queuedSave, setQueuedSave] = useState(false);

  // Domain fields
  const [category, setCategory] = useState<CategoryId>("superiores");
  const [subcategory, setSubcategory] = useState<string>("camisetas");
  const [occasions, setOccasions] = useState<string[]>([]);
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [estimatedBudget, setEstimatedBudget] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("media");
  const [searchNotes, setSearchNotes] = useState("");
  const [selectedNeedId, setSelectedNeedId] = useState<string | null>(null);
  const [availableNeeds, setAvailableNeeds] = useState<ShoppingNeed[]>([]);

  // Subscribe to pending needs when adding a shopping reference
  useEffect(() => {
    if (!open || target !== "compras") {
      setAvailableNeeds([]);
      return;
    }
    return subscribeShoppingNeeds({
      uid: user?.uid ?? null,
      isDemoMode,
      onData: (list) => setAvailableNeeds(list.filter((n) => !n.isFulfilled)),
    });
  }, [open, target, user?.uid, isDemoMode]);

  // Sync open files & reset form when a new session opens
  useEffect(() => {
    if (!open) return;
    const initCat = preset?.category ?? "superiores";
    const fallbackSub =
      getCategoryById(initCat)?.subcategories[0]?.id ?? "camisetas";
    const initSub = preset?.subcategory || fallbackSub;

    setQueueIndex(0);
    setOverrideFile(null);
    setRemoveBg(target === "armario");
    setCategory(initCat);
    setSubcategory(initSub);
    setOccasions([]);
    setColor("");
    setBrand("");
    setSize("");
    setPurchasePrice("");
    setEstimatedBudget("");
    setPriority(preset?.priority ?? "media");
    setSearchNotes("");
    setSelectedNeedId(preset?.needId ?? null);
    setErrorMessage(null);
    setFallbackWarning(null);
    setQueuedSave(false);
    if (target === "armario") {
      prewarmBgRemoval();
    }
  }, [open, files, target, preset]);

  // Open/close native <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" (only when not saving)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog || saving) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };

    dialog.addEventListener("click", handleBackdropClick);
    return () => dialog.removeEventListener("click", handleBackdropClick);
  }, [saving]);

  // Step A: Downscale and encode original WebP whenever activeFile changes
  useEffect(() => {
    if (!open || !activeFile) {
      setPreScaledBlob(null);
      setOriginalEncoded(null);
      setCutoutEncoded(null);
      return;
    }

    let cancelled = false;
    setPreScaledBlob(null);
    setOriginalEncoded(null);
    setCutoutEncoded(null);
    setFallbackWarning(null);
    setErrorMessage(null);
    setProcessingState("scaling");
    setProgress(null);

    (async () => {
      try {
        // Yield a frame so the modal and form fields paint immediately on mobile
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve())
        );
        if (cancelled) return;

        const scaled = await downscaleImageToBlob(activeFile, 768);
        if (cancelled) return;
        setPreScaledBlob(scaled.blob);

        const origWebP = await encodeCatalogWebP(scaled.blob, 800);
        if (cancelled) return;
        setOriginalEncoded(origWebP);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "No se pudo procesar la foto seleccionada."
          );
        }
      } finally {
        if (!cancelled) {
          setProcessingState("idle");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, activeFile]);

  // Step B: Run on-device background removal in a Web Worker when removeBg is active
  useEffect(() => {
    if (!open || !removeBg || !preScaledBlob || cutoutEncoded) return;

    let cancelled = false;
    const abortController = new AbortController();
    bgAbortRef.current = abortController;
    setProcessingState("cutting");
    setErrorMessage(null);

    (async () => {
      try {
        const removal = await removeGarmentBackground(preScaledBlob, {
          signal: abortController.signal,
          onProgress: (p) => {
            if (!cancelled) setProgress(p);
          },
        });
        if (cancelled || removal.cancelled) return;

        if (removal.fallbackWarning) {
          setFallbackWarning(removal.fallbackWarning);
          setRemoveBg(false);
          return;
        }

        setProcessingState("encoding");
        const webp = await encodeCatalogWebP(removal.blob, 800);
        if (cancelled) return;
        setCutoutEncoded(webp);
      } catch (err) {
        if (!cancelled && !abortController.signal.aborted) {
          setFallbackWarning(
            err instanceof Error
              ? err.message
              : "Se usará la imagen original optimizada."
          );
          setRemoveBg(false);
        }
      } finally {
        if (bgAbortRef.current === abortController) {
          bgAbortRef.current = null;
        }
        if (!cancelled) {
          setProcessingState("idle");
          setProgress(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [open, removeBg, preScaledBlob, cutoutEncoded]);

  const subcategories = useMemo(() => {
    return getCategoryById(category)?.subcategories ?? [];
  }, [category]);

  const activePreview = removeBg
    ? (cutoutEncoded ?? originalEncoded)
    : originalEncoded;

  const isCutoutPending = removeBg && !cutoutEncoded;
  const canSubmit =
    Boolean(originalEncoded) &&
    processingState !== "scaling" &&
    !saving &&
    !queuedSave;

  const toggleOccasion = (id: string) => {
    setOccasions((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCategoryChange = (nextCategory: CategoryId) => {
    setCategory(nextCategory);
    const firstSub = getCategoryById(nextCategory)?.subcategories[0]?.id ?? "";
    setSubcategory(firstSub);
  };

  const handleReplacePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0];
    if (!nextFile) return;
    setQueuedSave(false);
    setOverrideFile(nextFile);
    event.target.value = "";
  };

  const advanceQueueOrClose = (savedAtLeastOne: boolean) => {
    if (hasMoreInQueue) {
      bgAbortRef.current?.abort();
      setQueueIndex((prev) => prev + 1);
      setOverrideFile(null);
      setRemoveBg(target === "armario");
      setOccasions([]);
      setColor("");
      setBrand("");
      setSize("");
      setPurchasePrice("");
      setEstimatedBudget("");
      setSearchNotes("");
      setErrorMessage(null);
      setFallbackWarning(null);
      setQueuedSave(false);
      dialogRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (savedAtLeastOne) {
      onSaved?.(target);
    }
    dialogRef.current?.close();
  };

  const handleSkipCurrent = () => {
    if (saving) return;
    advanceQueueOrClose(false);
  };

  const saveItem = async (imageToSave: EncodedWebPImage) => {
    setSaving(true);
    setErrorMessage(null);

    try {
      if (target === "armario") {
        const parsedPrice =
          purchasePrice.trim() === "" ? null : Number(purchasePrice);
        const safePrice =
          parsedPrice !== null && Number.isFinite(parsedPrice)
            ? Math.max(0, parsedPrice)
            : null;
        await createWardrobeItemWithImage({
          uid: user?.uid ?? null,
          isDemoMode,
          image: imageToSave,
          category,
          subcategory,
          occasions,
          color,
          brand,
          size,
          purchasePrice: safePrice,
        });
      } else {
        const numericBudget =
          estimatedBudget.trim() === "" ? 0 : Number(estimatedBudget);
        await createShoppingReferenceWithImage({
          uid: user?.uid ?? null,
          isDemoMode,
          image: imageToSave,
          category,
          subcategory,
          estimatedBudget: Number.isNaN(numericBudget) ? 0 : numericBudget,
          priority,
          searchNotes,
          needId: selectedNeedId,
        });
      }
      advanceQueueOrClose(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar en Firestore. Intenta de nuevo."
      );
    } finally {
      setSaving(false);
    }
  };

  const saveItemRef = useRef(saveItem);
  saveItemRef.current = saveItem;

  // Auto-save as soon as background cutout completes if the user already tapped Save
  useEffect(() => {
    if (!queuedSave || saving) return;

    if (removeBg && cutoutEncoded && processingState === "idle") {
      setQueuedSave(false);
      void saveItemRef.current(cutoutEncoded);
      return;
    }

    if (!removeBg && originalEncoded && processingState === "idle") {
      setQueuedSave(false);
      void saveItemRef.current(originalEncoded);
    }
  }, [
    queuedSave,
    saving,
    removeBg,
    cutoutEncoded,
    originalEncoded,
    processingState,
  ]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || !originalEncoded) return;

    if (isCutoutPending) {
      setQueuedSave(true);
      return;
    }

    await saveItem(activePreview ?? originalEncoded);
  };

  const handleSaveWithoutCutout = async () => {
    if (!originalEncoded || saving) return;
    setQueuedSave(false);
    bgAbortRef.current?.abort();
    setRemoveBg(false);
    setProcessingState("idle");
    setProgress(null);
    await saveItem(originalEncoded);
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: saving ? "none" : "any" } as Record<string, string>)}
      aria-labelledby="photo-processor-title"
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      <form onSubmit={handleSubmit} className="p-5 pb-safe md:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="photo-processor-title"
                className="text-[16px] font-semibold text-[#111111]"
              >
                {target === "armario"
                  ? "Nueva prenda en Mi Armario"
                  : "Nueva referencia en Compras"}
              </h2>
              {totalInQueue > 1 ? (
                <span className="tabular-nums rounded-full border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                  Foto {queueIndex + 1} de {totalInQueue}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[12px] text-[#767676]">
              Optimización automática a WebP (máx. 800 px) con sincronización
              offline.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar editor de prenda"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA] disabled:opacity-40"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Preview column */}
          <div className="space-y-2.5 md:col-span-5 md:space-y-3">
            <div className="relative h-44 w-full overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] md:h-auto md:aspect-[3/4]">
              {activePreview ? (
                <img
                  src={activePreview.dataUrl}
                  alt="Vista previa de la prenda"
                  className="h-full w-full object-contain p-2.5 md:p-3"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-[12px] text-[#767676]">
                  Preparando vista previa…
                </div>
              )}

              {removeBg && cutoutEncoded && processingState === "idle" ? (
                <span className="absolute left-2.5 top-2.5 rounded-full border border-[#2B9A66]/30 bg-[#F2FBF6] px-2.5 py-0.5 text-[11px] font-medium text-[#1E7A4E]">
                  Fondo recortado
                </span>
              ) : null}

              {processingState !== "idle" ? (
                <div className="absolute inset-x-3 bottom-3 rounded-[10px] border border-[#EAEAEA] bg-white/95 p-3 backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#111111]">
                    <span className="truncate">
                      {processingState === "scaling"
                        ? "Optimizando resolución…"
                        : processingState === "encoding"
                          ? "Comprimiendo WebP…"
                          : progress?.label ?? "Recortando fondo…"}
                    </span>
                    {progress && progress.percent > 0 ? (
                      <span className="tabular-nums shrink-0 text-[#767676]">
                        {progress.percent}%
                      </span>
                    ) : null}
                  </div>
                  <progress
                    aria-label="Progreso de procesamiento de imagen"
                    max={100}
                    value={
                      processingState === "cutting" && progress
                        ? progress.percent
                        : undefined
                    }
                    className="mt-2 h-1.5 w-full accent-[#111111]"
                  />
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2">
              <label
                htmlFor="remove-bg-switch"
                className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#111111]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.75} />
                <span>Recortar fondo (IA)</span>
              </label>
              <input
                id="remove-bg-switch"
                type="checkbox"
                {...({ switch: "" } as Record<string, string>)}
                checked={removeBg}
                disabled={processingState === "scaling" || saving}
                onChange={(e) => {
                  setQueuedSave(false);
                  setRemoveBg(e.target.checked);
                }}
                className="h-4 w-4 cursor-pointer accent-[#111111]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#767676]">
              <button
                type="button"
                disabled={saving}
                onClick={() => replaceInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 font-medium text-[#111111] underline-offset-4 hover:underline disabled:opacity-40"
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cambiar foto</span>
              </button>
              {activePreview ? (
                <span className="tabular-nums">
                  WebP · {activePreview.width}×{activePreview.height} ·{" "}
                  {Math.max(1, Math.round(activePreview.sizeBytes / 1024))} KB
                </span>
              ) : null}
            </div>

            <input
              ref={replaceInputRef}
              type="file"
              accept="image/*"
              onChange={handleReplacePhoto}
              className="sr-only"
            />

            {fallbackWarning ? (
              <p
                role="status"
                className="rounded-[8px] border border-[#F5A623]/40 bg-[#FEF8EC] px-3 py-2 text-[11px] leading-relaxed text-[#8A5A00]"
              >
                {fallbackWarning}
              </p>
            ) : null}
          </div>

          {/* Metadata form column */}
          <div className="space-y-4 md:col-span-7">
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                Categoría
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MENS_CATEGORIES.map((cat) => {
                  const active = cat.id === category;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange(cat.id)}
                      className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                Subcategoría
              </p>
              <div className="flex flex-wrap gap-1.5">
                {subcategories.map((sub) => {
                  const active = sub.id === subcategory;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSubcategory(sub.id)}
                      className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#EAEAEA] bg-white text-[#767676] hover:border-[#111111] hover:text-[#111111]"
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {target === "armario" ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                    Ocasiones (opcional)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {OCCASION_OPTIONS.map((occ) => {
                      const active = occasions.includes(occ.id);
                      return (
                        <button
                          key={occ.id}
                          type="button"
                          onClick={() => toggleOccasion(occ.id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                            active
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                          }`}
                        >
                          {active ? (
                            <Check className="h-3 w-3" strokeWidth={2.2} />
                          ) : null}
                          <span>{occ.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="garment-color"
                      className="mb-1 block text-[11px] font-medium text-[#767676]"
                    >
                      Color
                    </label>
                    <input
                      id="garment-color"
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="Negro"
                      className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="garment-brand"
                      className="mb-1 block text-[11px] font-medium text-[#767676]"
                    >
                      Marca
                    </label>
                    <input
                      id="garment-brand"
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Zara"
                      className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="garment-size"
                      className="mb-1 block text-[11px] font-medium text-[#767676]"
                    >
                      Talla
                    </label>
                    <input
                      id="garment-size"
                      type="text"
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                      placeholder="M / 32"
                      className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="garment-price"
                      className="mb-1 block text-[11px] font-medium text-[#767676]"
                    >
                      Precio (USD)
                    </label>
                    <input
                      id="garment-price"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      placeholder="0"
                      className="tabular-nums w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="shopping-budget"
                      className="mb-1 block text-[12px] font-medium text-[#111111]"
                    >
                      Presupuesto estimado
                    </label>
                    <input
                      id="shopping-budget"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={estimatedBudget}
                      onChange={(e) => setEstimatedBudget(e.target.value)}
                      placeholder="0"
                      className="tabular-nums w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[14px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                      Prioridad
                    </p>
                    <div className="flex gap-1.5">
                      {(Object.keys(PRIORITY_META) as PriorityLevel[]).map(
                        (lvl) => {
                          const active = priority === lvl;
                          const meta = PRIORITY_META[lvl];
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setPriority(lvl)}
                              className={`flex-1 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                                active
                                  ? "border-[#111111] bg-[#111111] text-white"
                                  : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                              }`}
                            >
                              <span
                                className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                                style={{
                                  backgroundColor: active
                                    ? "#FFFFFF"
                                    : meta.color,
                                }}
                              />
                              {lvl === "alta"
                                ? "Alta"
                                : lvl === "media"
                                  ? "Media"
                                  : "Baja"}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>

                {availableNeeds.length > 0 ? (
                  <div>
                    <label
                      htmlFor="shopping-need-link"
                      className="mb-1 block text-[12px] font-medium text-[#111111]"
                    >
                      Vincular a necesidad (opcional)
                    </label>
                    <select
                      id="shopping-need-link"
                      value={selectedNeedId ?? ""}
                      onChange={(e) =>
                        setSelectedNeedId(e.target.value || null)
                      }
                      className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                    >
                      <option value="">Sin necesidad vinculada</option>
                      {availableNeeds.map((need) => (
                        <option key={need.id} value={need.id}>
                          {need.title}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="shopping-notes"
                    className="mb-1 block text-[12px] font-medium text-[#111111]"
                  >
                    Notas de búsqueda
                  </label>
                  <textarea
                    id="shopping-notes"
                    rows={2}
                    maxLength={1000}
                    value={searchNotes}
                    onChange={(e) => setSearchNotes(e.target.value)}
                    placeholder='Ej. "corte boxy", "100% algodón", "revisar en Zara"'
                    className="w-full resize-none rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-[8px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-2 text-[12px] text-[#E5484D]"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EAEAEA] pt-3">
              {totalInQueue > 1 ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSkipCurrent}
                  className="mr-auto rounded-full border border-[#EAEAEA] bg-white px-3.5 py-2 text-[13px] font-medium text-[#767676] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111] disabled:opacity-40"
                >
                  Omitir
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111] disabled:opacity-40"
                >
                  Cancelar
                </button>
              )}
              {isCutoutPending && originalEncoded && !saving ? (
                <button
                  type="button"
                  onClick={() => void handleSaveWithoutCutout()}
                  className="rounded-full border border-[#111111] bg-white px-4 py-2 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                >
                  Guardar sin recorte
                </button>
              ) : null}
              <button
                type="submit"
                disabled={!canSubmit}
                className="rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving
                  ? "Guardando…"
                  : queuedSave
                    ? "Terminando recorte y guardando…"
                    : processingState === "scaling"
                      ? "Preparando foto…"
                      : hasMoreInQueue
                        ? "Guardar y siguiente"
                        : target === "armario"
                          ? "Guardar en Mi Armario"
                          : "Guardar en Compras"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </dialog>
  );
}
