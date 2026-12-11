"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import {
  MENS_CATEGORIES,
  OCCASION_OPTIONS,
} from "@/lib/constants/categories";
import { StoredImageView } from "@/components/media/StoredImageView";
import { getSubcategoryLabel } from "@/components/wardrobe/GarmentCard";
import type { CategoryId, Outfit, WardrobeItem } from "@/types/models";

interface OutfitBuilderModalProps {
  open: boolean;
  outfit: Outfit | null;
  initialItemIds?: string[];
  wardrobeItems: WardrobeItem[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    itemIds: string[];
    occasions: string[];
    notes: string | null;
  }) => Promise<unknown>;
  onDelete?: (outfitId: string) => Promise<void>;
}

export function OutfitBuilderModal({
  open,
  outfit,
  initialItemIds = [],
  wardrobeItems,
  onClose,
  onSave,
  onDelete,
}: OutfitBuilderModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [name, setName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [notes, setNotes] = useState("");
  const [filterCat, setFilterCat] = useState<"todas" | CategoryId>("todas");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (outfit) {
      setName(outfit.name);
      setSelectedIds(outfit.itemIds ?? []);
      setOccasions(outfit.occasions ?? []);
      setNotes(outfit.notes ?? "");
    } else {
      setName("");
      setSelectedIds(initialItemIds);
      setOccasions([]);
      setNotes("");
    }
    setCustomTag("");
    setFilterCat("todas");
    setConfirmDelete(false);
    setSubmitting(false);
    setErrorMessage(null);
  }, [open, outfit, initialItemIds]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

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
    const onDown = (e: PointerEvent) => {
      if (!submitting) pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (!submitting && pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [submitting]);

  const filteredItems = useMemo(() => {
    if (filterCat === "todas") return wardrobeItems;
    return wardrobeItems.filter((item) => item.category === filterCat);
  }, [wardrobeItems, filterCat]);

  const customOccasions = useMemo(() => {
    const predefined = new Set<string>(OCCASION_OPTIONS.map((o) => o.id));
    return occasions.filter((o) => !predefined.has(o));
  }, [occasions]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 30) return prev;
      return [...prev, id];
    });
  };

  const toggleOccasion = (id: string) => {
    setOccasions((prev) =>
      prev.includes(id) ? prev.filter((o) => o !== id) : [...prev, id]
    );
  };

  const handleAddCustomTag = () => {
    const clean = customTag.trim().slice(0, 40);
    if (!clean) return;
    if (!occasions.includes(clean) && occasions.length < 20) {
      setOccasions((prev) => [...prev, clean]);
    }
    setCustomTag("");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onSave({
        name: name.trim(),
        itemIds: selectedIds,
        occasions,
        notes: notes.trim() || null,
      });
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo guardar el conjunto."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!outfit || !onDelete || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onDelete(outfit.id);
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo eliminar el conjunto."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: submitting ? "none" : "any" } as Record<string, string>)}
      aria-labelledby="outfit-builder-title"
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      <form onSubmit={handleSubmit} className="p-5 pb-safe md:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
          <div>
            <h1
              id="outfit-builder-title"
              className="text-[16px] font-semibold text-[#111111]"
            >
              {outfit ? "Editar conjunto" : "Nuevo conjunto"}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#767676]">
              Combina prendas de Mi Armario para asignarlas rápido a tu semana.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar editor de conjunto"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="outfit-name"
              className="mb-1 block text-[12px] font-medium text-[#111111]"
            >
              Nombre del conjunto
            </label>
            <input
              id="outfit-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='Ej. "Smart casual viernes"'
              className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[14px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>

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
                    {active ? <Check className="h-3 w-3" strokeWidth={2.2} /> : null}
                    <span>{occ.label}</span>
                  </button>
                );
              })}
              {customOccasions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleOccasion(tag)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#111111] bg-[#111111] px-3 py-1 text-[12px] font-medium text-white"
                >
                  <span>{tag}</span>
                  <X className="h-3 w-3" strokeWidth={2} />
                </button>
              ))}
            </div>

            <div className="mt-2 flex gap-2">
              <input
                type="text"
                maxLength={40}
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="Etiqueta propia (ej. Cena, Viaje)"
                className="flex-1 rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-1.5 text-[12px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="inline-flex items-center gap-1 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[11px] font-medium text-[#111111] hover:bg-[#F5F5F5]"
              >
                <Plus className="h-3 w-3" strokeWidth={2} />
                <span>Etiqueta</span>
              </button>
            </div>
          </div>

          {/* Garment selector */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#111111]">
                Prendas del conjunto
              </p>
              <span className="tabular-nums text-[11px] text-[#767676]">
                {selectedIds.length} seleccionadas
              </span>
            </div>

            <div className="no-scrollbar mb-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setFilterCat("todas")}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  filterCat === "todas"
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
                }`}
              >
                Todo
              </button>
              {MENS_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilterCat(cat.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    filterCat === cat.id
                      ? "border-[#111111] bg-[#111111] text-white"
                      : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <p className="rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] p-4 text-center text-[12px] text-[#767676]">
                No hay prendas en esta categoría.
              </p>
            ) : (
              <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                {filteredItems.map((item) => {
                  const selected = selectedIds.includes(item.id);
                  const subLabel = getSubcategoryLabel(
                    item.category,
                    item.subcategory
                  );
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`relative aspect-[3/4] overflow-hidden rounded-[8px] border bg-[#F5F5F5] text-left transition-colors ${
                        selected
                          ? "border-[#111111] ring-1 ring-[#111111]"
                          : "border-[#EAEAEA] hover:bg-[#F7F7F7]"
                      }`}
                    >
                      <StoredImageView imageId={item.imageId} alt={subLabel} />
                      <span
                        className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border ${
                          selected
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-[#EAEAEA] bg-white/90 text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="outfit-notes"
              className="mb-1 block text-[11px] font-medium text-[#767676]"
            >
              Notas (opcional)
            </label>
            <input
              id="outfit-notes"
              type="text"
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Sin cinturón o con gorra gris"
              className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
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
            {outfit && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium text-[#E5484D]">
                    ¿Eliminar?
                  </span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDelete()}
                    className="rounded-full bg-[#E5484D] px-3 py-1.5 text-[12px] font-medium text-white"
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-full border border-[#EAEAEA] px-3 py-1.5 text-[12px] text-[#767676]"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#E5484D] hover:bg-[#FDF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Eliminar</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => dialogRef.current?.close()}
                className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] hover:bg-[#F5F5F5]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || !name.trim()}
                className="rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                {submitting ? "Guardando…" : "Guardar conjunto"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </dialog>
  );
}
