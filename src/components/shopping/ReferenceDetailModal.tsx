"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Trash2, X } from "lucide-react";
import {
  MENS_CATEGORIES,
  PRIORITY_META,
  getCategoryById,
} from "@/lib/constants/categories";
import type { UpdateShoppingReferencePatch } from "@/lib/firebase/shopping";
import { StoredImageView } from "@/components/media/StoredImageView";
import type {
  CategoryId,
  PriorityLevel,
  ShoppingNeed,
  ShoppingReference,
} from "@/types/models";

interface ReferenceDetailModalProps {
  reference: ShoppingReference | null;
  needs: ShoppingNeed[];
  onClose: () => void;
  onSave: (refId: string, patch: UpdateShoppingReferencePatch) => Promise<void>;
  onDelete: (reference: ShoppingReference) => Promise<void>;
  onStartBought: (reference: ShoppingReference) => void;
}

export function ReferenceDetailModal({
  reference,
  needs,
  onClose,
  onSave,
  onDelete,
  onStartBought,
}: ReferenceDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [category, setCategory] = useState<CategoryId>("superiores");
  const [subcategory, setSubcategory] = useState("camisetas");
  const [estimatedBudget, setEstimatedBudget] = useState("0");
  const [priority, setPriority] = useState<PriorityLevel>("media");
  const [needId, setNeedId] = useState<string>("");
  const [searchNotes, setSearchNotes] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    setCategory(reference.category);
    setSubcategory(reference.subcategory);
    setEstimatedBudget(String(reference.estimatedBudget ?? 0));
    setPriority(reference.priority);
    setNeedId(reference.needId ?? "");
    setSearchNotes(reference.searchNotes ?? "");
    setConfirmingDelete(false);
    setSubmitting(false);
    setErrorMessage(null);
  }, [reference]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (reference) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [reference]);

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

  const subcategories = useMemo(
    () => getCategoryById(category)?.subcategories ?? [],
    [category]
  );

  const pendingOrLinkedNeeds = useMemo(
    () =>
      needs.filter(
        (n) => !n.isFulfilled || (reference?.needId && n.id === reference.needId)
      ),
    [needs, reference]
  );

  const handleCategoryChange = (nextCategory: CategoryId) => {
    setCategory(nextCategory);
    const first = getCategoryById(nextCategory)?.subcategories[0]?.id ?? "";
    setSubcategory(first);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reference || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const parsedBudget =
        estimatedBudget.trim() === "" ? 0 : Number(estimatedBudget);
      await onSave(reference.id, {
        category,
        subcategory,
        estimatedBudget: Number.isFinite(parsedBudget)
          ? Math.max(0, parsedBudget)
          : 0,
        priority,
        searchNotes,
        needId: needId || null,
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

  const handleDelete = async () => {
    if (!reference || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onDelete(reference);
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo eliminar la referencia."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: submitting ? "none" : "any" } as Record<string, string>)}
      aria-labelledby="ref-detail-title"
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      {reference ? (
        <form onSubmit={handleSave} className="p-5 pb-safe md:p-6">
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
            <div>
              <h1
                id="ref-detail-title"
                className="text-[16px] font-semibold text-[#111111]"
              >
                Detalle de referencia
              </h1>
              <p className="mt-0.5 text-[12px] text-[#767676]">
                Ajusta el presupuesto, prioridad, notas o márcala como comprada.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar detalle de referencia"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA] disabled:opacity-40"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <div className="aspect-[3/4] overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]">
                <StoredImageView
                  imageId={reference.imageId}
                  alt={reference.subcategory}
                />
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  const target = reference;
                  dialogRef.current?.close();
                  onStartBought(target);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#2B9A66] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                <span>Lo compré</span>
              </button>
            </div>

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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ref-detail-budget"
                    className="mb-1 block text-[12px] font-medium text-[#111111]"
                  >
                    Presupuesto estimado
                  </label>
                  <input
                    id="ref-detail-budget"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(e.target.value)}
                    className="tabular-nums w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[14px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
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

              {pendingOrLinkedNeeds.length > 0 ? (
                <div>
                  <label
                    htmlFor="ref-detail-need"
                    className="mb-1 block text-[12px] font-medium text-[#111111]"
                  >
                    Necesidad vinculada
                  </label>
                  <select
                    id="ref-detail-need"
                    value={needId}
                    onChange={(e) => setNeedId(e.target.value)}
                    className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  >
                    <option value="">Sin necesidad vinculada</option>
                    {pendingOrLinkedNeeds.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="ref-detail-notes"
                  className="mb-1 block text-[12px] font-medium text-[#111111]"
                >
                  Notas de búsqueda
                </label>
                <textarea
                  id="ref-detail-notes"
                  rows={2}
                  maxLength={1000}
                  value={searchNotes}
                  onChange={(e) => setSearchNotes(e.target.value)}
                  className="w-full resize-none rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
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

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-3">
                {confirmingDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-medium text-[#E5484D]">
                      ¿Eliminar?
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDelete()}
                      className="rounded-full bg-[#E5484D] px-3 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
                    >
                      Sí, eliminar
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmingDelete(false)}
                      className="rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#767676]"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmingDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#E5484D] transition-colors hover:bg-[#FDF2F2]"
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
                    className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] hover:bg-[#F5F5F5] hover:text-[#111111]"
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
