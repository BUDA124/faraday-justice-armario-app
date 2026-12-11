"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Trash2, X } from "lucide-react";
import {
  GARMENT_STATUS_META,
  MENS_CATEGORIES,
  OCCASION_OPTIONS,
  getCategoryById,
} from "@/lib/constants/categories";
import type { UpdateWardrobeItemPatch } from "@/lib/firebase/wardrobe";
import { StoredImageView } from "@/components/media/StoredImageView";
import type { CategoryId, GarmentStatus, WardrobeItem } from "@/types/models";

interface GarmentDetailSheetProps {
  item: WardrobeItem | null;
  onClose: () => void;
  onSave: (itemId: string, patch: UpdateWardrobeItemPatch) => Promise<void>;
  onDelete: (item: WardrobeItem) => Promise<void>;
}

export function GarmentDetailSheet({
  item,
  onClose,
  onSave,
  onDelete,
}: GarmentDetailSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [category, setCategory] = useState<CategoryId>("superiores");
  const [subcategory, setSubcategory] = useState<string>("camisetas");
  const [status, setStatus] = useState<GarmentStatus>("disponible");
  const [loanedTo, setLoanedTo] = useState("");
  const [occasions, setOccasions] = useState<string[]>([]);
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [store, setStore] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [notes, setNotes] = useState("");

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setCategory(item.category);
    setSubcategory(item.subcategory);
    setStatus(item.status);
    setLoanedTo(item.loanedTo ?? "");
    setOccasions(item.occasions ?? []);
    setColor(item.color ?? "");
    setBrand(item.brand ?? "");
    setSize(item.size ?? "");
    setStore(item.store ?? "");
    setPurchasePrice(
      item.purchasePrice !== null && item.purchasePrice !== undefined
        ? String(item.purchasePrice)
        : ""
    );
    setNotes(item.notes ?? "");
    setConfirmingDelete(false);
    setSubmitting(false);
    setErrorMessage(null);
  }, [item]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item]);

  // Safari light-dismiss fallback (pointerdown + pointerup outside content rect)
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
      if (submitting) return;
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (submitting) return;
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [submitting]);

  const subcategories = useMemo(() => {
    return getCategoryById(category)?.subcategories ?? [];
  }, [category]);

  const handleCategoryChange = (nextCategory: CategoryId) => {
    setCategory(nextCategory);
    const firstSub = getCategoryById(nextCategory)?.subcategories[0]?.id ?? "";
    setSubcategory(firstSub);
  };

  const toggleOccasion = (id: string) => {
    setOccasions((prev) =>
      prev.includes(id) ? prev.filter((o) => o !== id) : [...prev, id]
    );
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const parsedPrice =
        purchasePrice.trim() === "" ? null : Number(purchasePrice);
      await onSave(item.id, {
        category,
        subcategory,
        status,
        loanedTo: status === "prestada" ? loanedTo : null,
        occasions,
        color,
        brand,
        size,
        store,
        purchasePrice:
          parsedPrice !== null && Number.isFinite(parsedPrice)
            ? Math.max(0, parsedPrice)
            : null,
        notes,
      });
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar los cambios."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!item || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onDelete(item);
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo eliminar la prenda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: submitting ? "none" : "any" } as Record<string, string>)}
      aria-labelledby="garment-detail-title"
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      {item ? (
        <form onSubmit={handleSave} className="p-5 pb-safe md:p-6">
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
            <div>
              <h1
                id="garment-detail-title"
                className="text-[16px] font-semibold text-[#111111]"
              >
                Detalle de prenda
              </h1>
              <p className="mt-0.5 text-[12px] text-[#767676]">
                Cambia su estado o ajusta categoría, ocasiones y detalles.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar detalle de prenda"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA] disabled:opacity-40"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]">
                <StoredImageView
                  imageId={item.imageId}
                  alt={item.subcategory}
                  className={status === "lavanderia" ? "opacity-55" : undefined}
                />
              </div>
            </div>

            <div className="space-y-4 md:col-span-7">
              {/* Estado */}
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                  Estado
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(GARMENT_STATUS_META) as GarmentStatus[]).map(
                    (key) => {
                      const active = status === key;
                      const meta = GARMENT_STATUS_META[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setStatus(key)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                            active
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                          }`}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: active ? "#FFFFFF" : meta.dotColor,
                            }}
                          />
                          <span className="truncate">{meta.label}</span>
                        </button>
                      );
                    }
                  )}
                </div>

                {status === "prestada" ? (
                  <div className="mt-2.5">
                    <label
                      htmlFor="detail-loaned-to"
                      className="mb-1 block text-[11px] font-medium text-[#767676]"
                    >
                      ¿A quién se prestó?
                    </label>
                    <input
                      id="detail-loaned-to"
                      type="text"
                      maxLength={120}
                      value={loanedTo}
                      onChange={(e) => setLoanedTo(e.target.value)}
                      placeholder="Ej. Carlos (desde el sábado)"
                      className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                ) : null}
              </div>

              {/* Categoría & Subcategoría */}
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

              {/* Ocasiones */}
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                  Ocasiones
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

              {/* Metadata grid */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="detail-color"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Color
                  </label>
                  <input
                    id="detail-color"
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="Negro"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-brand"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Marca
                  </label>
                  <input
                    id="detail-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Zara"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-size"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Talla
                  </label>
                  <input
                    id="detail-size"
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="M / 32"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="detail-store"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Tienda
                  </label>
                  <input
                    id="detail-store"
                    type="text"
                    value={store}
                    onChange={(e) => setStore(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-price"
                    className="mb-1 block text-[11px] font-medium text-[#767676]"
                  >
                    Precio pagado
                  </label>
                  <input
                    id="detail-price"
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

              <div>
                <label
                  htmlFor="detail-notes"
                  className="mb-1 block text-[11px] font-medium text-[#767676]"
                >
                  Notas
                </label>
                <textarea
                  id="detail-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Corte, tela, cuidados…"
                  className="w-full resize-none rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              {errorMessage ? (
                <p
                  role="alert"
                  className="rounded-[8px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-2 text-[12px] text-[#E5484D]"
                >
                  {errorMessage}
                </p>
              ) : null}

              {/* Footer actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-3">
                {confirmingDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-medium text-[#E5484D]">
                      ¿Eliminar prenda?
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConfirmDelete()}
                      className="rounded-full bg-[#E5484D] px-3 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      Sí, eliminar
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmingDelete(false)}
                      className="rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#767676] hover:text-[#111111]"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmingDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#E5484D] transition-colors hover:bg-[#FDF2F2] disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Eliminar</span>
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => dialogRef.current?.close()}
                    className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111] disabled:opacity-40"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    {submitting ? "Guardando…" : "Guardar"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
