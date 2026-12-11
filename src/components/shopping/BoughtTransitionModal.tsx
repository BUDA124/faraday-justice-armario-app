"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ImagePlus,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  MENS_CATEGORIES,
  OCCASION_OPTIONS,
  getCategoryById,
} from "@/lib/constants/categories";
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
import { StoredImageView } from "@/components/media/StoredImageView";
import type {
  CategoryId,
  ShoppingNeed,
  ShoppingReference,
} from "@/types/models";

interface BoughtTransitionModalProps {
  reference: ShoppingReference | null;
  linkedNeed: ShoppingNeed | null;
  formatCurrency: (amount: number) => string;
  onClose: () => void;
  onConfirmPurchase: (payload: {
    reference: ShoppingReference;
    replacementImage: EncodedWebPImage | null;
    realPrice: number | null;
    details: {
      category: CategoryId;
      subcategory: string;
      occasions: string[];
      color: string;
      brand: string;
      size: string;
      store: string;
      notes: string;
    };
    fulfillNeedId: string | null;
  }) => Promise<unknown>;
}

export function BoughtTransitionModal({
  reference,
  linkedNeed,
  formatCurrency,
  onClose,
  onConfirmPurchase,
}: BoughtTransitionModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Replacement image processing state
  const [newFile, setNewFile] = useState<File | null>(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [preScaledBlob, setPreScaledBlob] = useState<Blob | null>(null);
  const [origEncoded, setOrigEncoded] = useState<EncodedWebPImage | null>(null);
  const [cutoutEncoded, setCutoutEncoded] = useState<EncodedWebPImage | null>(
    null
  );
  const [processingState, setProcessingState] = useState<
    "idle" | "scaling" | "cutting" | "encoding"
  >("idle");
  const [progress, setProgress] = useState<BgRemovalProgress | null>(null);
  const [fallbackWarning, setFallbackWarning] = useState<string | null>(null);

  // Purchase confirmation fields
  const [realPrice, setRealPrice] = useState("");
  const [category, setCategory] = useState<CategoryId>("superiores");
  const [subcategory, setSubcategory] = useState("camisetas");
  const [occasions, setOccasions] = useState<string[]>([]);
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [store, setStore] = useState("");
  const [notes, setNotes] = useState("");
  const [markNeedCovered, setMarkNeedCovered] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    setNewFile(null);
    setRemoveBg(true);
    setPreScaledBlob(null);
    setOrigEncoded(null);
    setCutoutEncoded(null);
    setProcessingState("idle");
    setProgress(null);
    setFallbackWarning(null);

    setRealPrice(
      reference.estimatedBudget > 0 ? String(reference.estimatedBudget) : ""
    );
    setCategory(reference.category);
    setSubcategory(reference.subcategory);
    setOccasions([]);
    setColor("");
    setBrand("");
    setSize("");
    setStore("");
    setNotes(reference.searchNotes ?? "");
    setMarkNeedCovered(Boolean(linkedNeed && !linkedNeed.isFulfilled));
    setSubmitting(false);
    setErrorMessage(null);
    prewarmBgRemoval();
  }, [reference, linkedNeed]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (reference) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [reference]);

  // Safari light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      if (!submitting) pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!submitting && pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [submitting]);

  // Process replacement photo when user picks a real photo
  useEffect(() => {
    if (!newFile) {
      setPreScaledBlob(null);
      setOrigEncoded(null);
      setCutoutEncoded(null);
      return;
    }

    let cancelled = false;
    setPreScaledBlob(null);
    setOrigEncoded(null);
    setCutoutEncoded(null);
    setFallbackWarning(null);
    setErrorMessage(null);
    setProcessingState("scaling");

    (async () => {
      try {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve())
        );
        if (cancelled) return;
        const scaled = await downscaleImageToBlob(newFile, 768);
        if (cancelled) return;
        setPreScaledBlob(scaled.blob);
        const encoded = await encodeCatalogWebP(scaled.blob, 800);
        if (cancelled) return;
        setOrigEncoded(encoded);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "No se pudo procesar la nueva foto."
          );
        }
      } finally {
        if (!cancelled) setProcessingState("idle");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [newFile]);

  // Automatic background removal on replacement photo (in Web Worker)
  useEffect(() => {
    if (!newFile || !removeBg || !preScaledBlob || cutoutEncoded) return;

    let cancelled = false;
    const abortController = new AbortController();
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
        const encoded = await encodeCatalogWebP(removal.blob, 800);
        if (cancelled) return;
        setCutoutEncoded(encoded);
      } catch (err) {
        if (!cancelled && !abortController.signal.aborted) {
          setFallbackWarning(
            err instanceof Error
              ? err.message
              : "Se usará la foto original optimizada."
          );
          setRemoveBg(false);
        }
      } finally {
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
  }, [newFile, removeBg, preScaledBlob, cutoutEncoded]);

  const subcategories = useMemo(
    () => getCategoryById(category)?.subcategories ?? [],
    [category]
  );

  const replacementPreview = newFile
    ? removeBg
      ? (cutoutEncoded ?? origEncoded)
      : origEncoded
    : null;

  const isProcessingReplacement = processingState !== "idle";
  const canConfirm =
    !submitting &&
    !isProcessingReplacement &&
    (!newFile || Boolean(removeBg ? cutoutEncoded : origEncoded));

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    setNewFile(picked);
  };

  const handleCategoryChange = (nextCat: CategoryId) => {
    setCategory(nextCat);
    const first = getCategoryById(nextCat)?.subcategories[0]?.id ?? "";
    setSubcategory(first);
  };

  const toggleOccasion = (id: string) => {
    setOccasions((prev) =>
      prev.includes(id) ? prev.filter((o) => o !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reference || !canConfirm) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const parsedPrice = realPrice.trim() === "" ? null : Number(realPrice);
      const safePrice =
        parsedPrice !== null && Number.isFinite(parsedPrice)
          ? Math.max(0, parsedPrice)
          : null;

      await onConfirmPurchase({
        reference,
        replacementImage: replacementPreview,
        realPrice: safePrice,
        details: {
          category,
          subcategory,
          occasions,
          color,
          brand,
          size,
          store,
          notes,
        },
        fulfillNeedId:
          linkedNeed && !linkedNeed.isFulfilled && markNeedCovered
            ? linkedNeed.id
            : null,
      });
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo completar la transición a Mi Armario."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({
        closedby: submitting || isProcessingReplacement ? "none" : "any",
      } as Record<string, string>)}
      aria-labelledby="bought-transition-title"
      onCancel={(e) => {
        if (submitting || isProcessingReplacement) e.preventDefault();
      }}
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      {reference ? (
        <form onSubmit={handleSubmit} className="p-5 pb-safe md:p-6">
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
            <div>
              <h1
                id="bought-transition-title"
                className="text-[16px] font-semibold text-[#111111]"
              >
                Confirmar compra · Pasar a Mi Armario
              </h1>
              <p className="mt-0.5 text-[12px] text-[#767676]">
                Reemplaza la foto de referencia por una real, ajusta el precio
                pagado y completa los detalles.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar confirmación de compra"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA] disabled:opacity-40"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {/* Step 1: Replace photo */}
            <div className="space-y-3 md:col-span-5">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]">
                {replacementPreview ? (
                  <img
                    src={replacementPreview.dataUrl}
                    alt="Foto real de la prenda"
                    className="h-full w-full object-contain p-3"
                  />
                ) : (
                  <StoredImageView
                    imageId={reference.imageId}
                    alt="Foto de referencia"
                  />
                )}

                {isProcessingReplacement ? (
                  <div className="absolute inset-x-3 bottom-3 rounded-[10px] border border-[#EAEAEA] bg-white/95 p-3 backdrop-blur-sm">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#111111]">
                      <span className="truncate">
                        {processingState === "scaling"
                          ? "Optimizando foto…"
                          : processingState === "encoding"
                            ? "Comprimiendo WebP…"
                            : progress?.label ?? "Recortando fondo…"}
                      </span>
                      {progress && progress.percent > 0 ? (
                        <span className="tabular-nums text-[#767676]">
                          {progress.percent}%
                        </span>
                      ) : null}
                    </div>
                    <progress
                      aria-label="Progreso de recorte de foto real"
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

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting || isProcessingReplacement}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#111111] bg-[#111111] px-3 py-2 text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Foto real</span>
                </button>
                <button
                  type="button"
                  disabled={submitting || isProcessingReplacement}
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAEA]/60 disabled:opacity-40"
                >
                  <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Galería</span>
                </button>
              </div>

              {newFile ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2">
                    <label
                      htmlFor="bought-remove-bg"
                      className="flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#111111]"
                    >
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Recortar fondo (IA)</span>
                    </label>
                    <input
                      id="bought-remove-bg"
                      type="checkbox"
                      {...({ switch: "" } as Record<string, string>)}
                      checked={removeBg}
                      disabled={isProcessingReplacement || submitting}
                      onChange={(e) => setRemoveBg(e.target.checked)}
                      className="h-4 w-4 cursor-pointer accent-[#111111]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isProcessingReplacement || submitting}
                    onClick={() => {
                      setNewFile(null);
                      setFallbackWarning(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#767676] hover:text-[#111111]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                    <span>Usar foto de referencia original</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#767676]">
                  Opcional: puedes dejar la foto de referencia ahora y tomar la
                  real más tarde.
                </p>
              )}

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />

              {fallbackWarning ? (
                <p
                  role="status"
                  className="rounded-[8px] border border-[#F5A623]/40 bg-[#FEF8EC] px-3 py-2 text-[11px] text-[#8A5A00]"
                >
                  {fallbackWarning}
                </p>
              ) : null}
            </div>

            {/* Steps 2 & 3: Real price + details */}
            <div className="space-y-4 md:col-span-7">
              <div>
                <label
                  htmlFor="bought-real-price"
                  className="mb-1 block text-[12px] font-medium text-[#111111]"
                >
                  Precio real pagado
                </label>
                <input
                  id="bought-real-price"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={realPrice}
                  onChange={(e) => setRealPrice(e.target.value)}
                  placeholder="0"
                  className="tabular-nums w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[15px] font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                <p className="tabular-nums mt-1 text-[11px] text-[#767676]">
                  Presupuesto estimado previo:{" "}
                  {formatCurrency(reference.estimatedBudget || 0)}
                </p>
              </div>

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

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="bought-brand"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Marca
                  </label>
                  <input
                    id="bought-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Zara, Uniqlo…"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bought-store"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Tienda donde se compró
                  </label>
                  <input
                    id="bought-store"
                    type="text"
                    value={store}
                    onChange={(e) => setStore(e.target.value)}
                    placeholder="Centro comercial / tienda"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="bought-color"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Color
                  </label>
                  <input
                    id="bought-color"
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="Negro, marino…"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bought-size"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Talla exacta
                  </label>
                  <input
                    id="bought-size"
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="M / 32 / 27.5"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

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

              <div>
                <label
                  htmlFor="bought-notes"
                  className="mb-1 block text-[11px] font-medium text-[#767676]"
                >
                  Notas adicionales
                </label>
                <textarea
                  id="bought-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full resize-none rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              {linkedNeed && !linkedNeed.isFulfilled ? (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-[#2B9A66]/30 bg-[#F2FBF6] px-3 py-2.5 text-[12px] font-medium text-[#111111]">
                  <input
                    type="checkbox"
                    checked={markNeedCovered}
                    onChange={(e) => setMarkNeedCovered(e.target.checked)}
                    className="h-4 w-4 accent-[#2B9A66]"
                  />
                  <span>
                    Marcar &ldquo;{linkedNeed.title}&rdquo; como necesidad
                    cubierta
                  </span>
                </label>
              ) : null}

              {errorMessage ? (
                <p
                  role="alert"
                  className="rounded-[8px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-2 text-[12px] text-[#E5484D]"
                >
                  {errorMessage}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] hover:bg-[#F5F5F5] hover:text-[#111111] disabled:opacity-40"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!canConfirm}
                  className="rounded-full bg-[#2B9A66] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {submitting
                    ? "Moviendo…"
                    : isProcessingReplacement
                      ? "Procesando foto…"
                      : "Confirmar y pasar al Armario"}
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
