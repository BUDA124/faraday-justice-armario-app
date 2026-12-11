"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { MENS_CATEGORIES, WEEK_DAYS } from "@/lib/constants/categories";
import { StoredImageView } from "@/components/media/StoredImageView";
import { getSubcategoryLabel } from "@/components/wardrobe/GarmentCard";
import { OutfitBuilderModal } from "@/components/planner/OutfitBuilderModal";
import type {
  CategoryId,
  DayKey,
  DayPlan,
  Outfit,
  WardrobeItem,
  WeeklyPlan,
} from "@/types/models";

interface WeeklyBoardProps {
  weeklyPlan: WeeklyPlan;
  outfits: Outfit[];
  wardrobeItems: WardrobeItem[];
  onSaveDayPlan: (dayKey: DayKey, plan: DayPlan) => Promise<void>;
  onResetWeek: () => Promise<void>;
  onCreateOutfit: (payload: {
    name: string;
    itemIds: string[];
    occasions: string[];
    notes: string | null;
  }) => Promise<unknown>;
  onUpdateOutfit: (
    outfitId: string,
    patch: {
      name: string;
      itemIds: string[];
      occasions: string[];
      notes: string | null;
    }
  ) => Promise<void>;
  onDeleteOutfit: (outfitId: string) => Promise<void>;
}

const JS_DAY_TO_KEY: Record<number, DayKey> = {
  1: "lunes",
  2: "martes",
  3: "miercoles",
  4: "jueves",
  5: "viernes",
  6: "sabado",
  0: "domingo",
};

export function WeeklyBoard({
  weeklyPlan,
  outfits,
  wardrobeItems,
  onSaveDayPlan,
  onResetWeek,
  onCreateOutfit,
  onUpdateOutfit,
  onDeleteOutfit,
}: WeeklyBoardProps) {
  const dayDialogRef = useRef<HTMLDialogElement | null>(null);

  const [editingDay, setEditingDay] = useState<DayKey | null>(null);
  const [dayOutfitId, setDayOutfitId] = useState<string | null>(null);
  const [dayItemIds, setDayItemIds] = useState<string[]>([]);
  const [dayNote, setDayNote] = useState("");
  const [dayFilterCat, setDayFilterCat] = useState<"todas" | CategoryId>("todas");
  const [savingDay, setSavingDay] = useState(false);

  const [outfitModalState, setOutfitModalState] = useState<{
    open: boolean;
    outfit: Outfit | null;
    initialItemIds?: string[];
  }>({ open: false, outfit: null });

  const [confirmResetWeek, setConfirmResetWeek] = useState(false);
  const [resettingWeek, setResettingWeek] = useState(false);

  const todayKey = JS_DAY_TO_KEY[new Date().getDay()];

  const itemsById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of wardrobeItems) {
      map.set(item.id, item);
    }
    return map;
  }, [wardrobeItems]);

  const outfitsById = useMemo(() => {
    const map = new Map<string, Outfit>();
    for (const o of outfits) {
      map.set(o.id, o);
    }
    return map;
  }, [outfits]);

  const hasAnyPlannedDay = useMemo(() => {
    return WEEK_DAYS.some(({ key }) => {
      const d = weeklyPlan.days[key];
      return Boolean(d?.outfitId || (d?.itemIds?.length ?? 0) > 0 || d?.note);
    });
  }, [weeklyPlan.days]);

  // Open/close Day Assignment dialog
  useEffect(() => {
    const dialog = dayDialogRef.current;
    if (!dialog) return;

    if (editingDay) {
      const current = weeklyPlan.days[editingDay];
      setDayOutfitId(current?.outfitId ?? null);
      setDayItemIds(current?.itemIds ?? []);
      setDayNote(current?.note ?? "");
      setDayFilterCat("todas");
      setSavingDay(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [editingDay, weeklyPlan.days]);

  useEffect(() => {
    const dialog = dayDialogRef.current;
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
      if (!savingDay) pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (!savingDay && pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [savingDay]);

  const filteredWardrobeForDay = useMemo(() => {
    if (dayFilterCat === "todas") return wardrobeItems;
    return wardrobeItems.filter((item) => item.category === dayFilterCat);
  }, [wardrobeItems, dayFilterCat]);

  const toggleDayItem = (itemId: string) => {
    setDayOutfitId(null);
    setDayItemIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : prev.length >= 30
          ? prev
          : [...prev, itemId]
    );
  };

  const applyOutfitToDayDraft = (outfit: Outfit) => {
    setDayOutfitId(outfit.id);
    setDayItemIds(outfit.itemIds);
  };

  const handleSaveDay = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDay || savingDay) return;
    setSavingDay(true);
    try {
      await onSaveDayPlan(editingDay, {
        outfitId: dayOutfitId,
        itemIds: dayItemIds,
        note: dayNote.trim() || null,
      });
      dayDialogRef.current?.close();
    } finally {
      setSavingDay(false);
    }
  };

  const handleClearDay = async () => {
    if (!editingDay || savingDay) return;
    setSavingDay(true);
    try {
      await onSaveDayPlan(editingDay, {
        outfitId: null,
        itemIds: [],
        note: null,
      });
      dayDialogRef.current?.close();
    } finally {
      setSavingDay(false);
    }
  };

  const handleConfirmResetWeek = async () => {
    if (resettingWeek) return;
    setResettingWeek(true);
    try {
      await onResetWeek();
      setConfirmResetWeek(false);
    } finally {
      setResettingWeek(false);
    }
  };

  const editingDayLabel =
    WEEK_DAYS.find((d) => d.key === editingDay)?.label ?? "";

  return (
    <div className="space-y-5">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111111]">
            Outfits de la semana
          </h2>
          <p className="text-[12px] text-[#767676]">
            Asigna prendas sueltas o conjuntos guardados de Lunes a Domingo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasAnyPlannedDay ? (
            confirmResetWeek ? (
              <div className="flex items-center gap-1.5 rounded-full border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-1">
                <span className="text-[11px] font-medium text-[#E5484D]">
                  ¿Limpiar semana?
                </span>
                <button
                  type="button"
                  disabled={resettingWeek}
                  onClick={() => void handleConfirmResetWeek()}
                  className="rounded-full bg-[#E5484D] px-2.5 py-0.5 text-[11px] font-medium text-white"
                >
                  Sí
                </button>
                <button
                  type="button"
                  disabled={resettingWeek}
                  onClick={() => setConfirmResetWeek(false)}
                  className="text-[11px] text-[#767676] hover:text-[#111111]"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetWeek(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#767676] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Limpiar semana</span>
              </button>
            )
          ) : null}

          <button
            type="button"
            onClick={() =>
              setOutfitModalState({ open: true, outfit: null, initialItemIds: [] })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Nuevo conjunto</span>
          </button>
        </div>
      </div>

      {/* Saved Outfits Strip */}
      {outfits.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[12px] font-medium text-[#767676]">
            Conjuntos guardados ({outfits.length})
          </p>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {outfits.map((outfit) => {
              const previewItems = outfit.itemIds
                .map((id) => itemsById.get(id))
                .filter((x): x is WardrobeItem => Boolean(x))
                .slice(0, 3);
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() =>
                    setOutfitModalState({ open: true, outfit })
                  }
                  className="flex shrink-0 items-center gap-2.5 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-left transition-colors hover:bg-[#F7F7F7]"
                >
                  <div className="flex -space-x-2">
                    {previewItems.map((item) => (
                      <div
                        key={item.id}
                        className="h-9 w-7 overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-white"
                      >
                        <StoredImageView
                          imageId={item.imageId}
                          alt={item.subcategory}
                          className="p-0.5"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <p className="max-w-[140px] truncate text-[12px] font-semibold text-[#111111]">
                      {outfit.name}
                    </p>
                    <p className="tabular-nums text-[10px] text-[#767676]">
                      {outfit.itemIds.length} prendas
                    </p>
                  </div>
                  <Pencil
                    className="h-3 w-3 shrink-0 text-[#767676]"
                    strokeWidth={1.75}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Monday to Sunday grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {WEEK_DAYS.map((day) => {
          const plan = weeklyPlan.days[day.key] ?? {
            outfitId: null,
            itemIds: [],
            note: null,
          };
          const linkedOutfit = plan.outfitId
            ? (outfitsById.get(plan.outfitId) ?? null)
            : null;
          const assignedItems = plan.itemIds
            .map((id) => itemsById.get(id))
            .filter((x): x is WardrobeItem => Boolean(x));

          const unavailableCount = assignedItems.filter(
            (i) => i.status !== "disponible"
          ).length;

          const isToday = day.key === todayKey;

          return (
            <div
              key={day.key}
              className={`flex flex-col justify-between rounded-[12px] border p-3.5 ${
                isToday
                  ? "border-[#111111] bg-[#F5F5F5]"
                  : "border-[#EAEAEA] bg-[#F5F5F5]/70"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-[#111111]">
                      {day.label}
                    </span>
                    {isToday ? (
                      <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[10px] font-medium text-white">
                        Hoy
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingDay(day.key)}
                    className="rounded-full border border-[#EAEAEA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                  >
                    {assignedItems.length > 0 ? "Editar" : "Asignar"}
                  </button>
                </div>

                {linkedOutfit ? (
                  <p className="mt-1.5 truncate text-[11px] font-medium text-[#111111]">
                    {linkedOutfit.name}
                  </p>
                ) : null}

                {unavailableCount > 0 ? (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#F5A623]/40 bg-[#FEF8EC] px-2 py-0.5 text-[10px] font-medium text-[#8A5A00]">
                    <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                    <span>
                      {unavailableCount}{" "}
                      {unavailableCount === 1
                        ? "prenda en lavandería/prestada"
                        : "prendas no disponibles"}
                    </span>
                  </p>
                ) : null}
              </div>

              {assignedItems.length > 0 ? (
                <div className="mt-3 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    {assignedItems.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-[#EAEAEA] bg-white"
                      >
                        <StoredImageView
                          imageId={item.imageId}
                          alt={item.subcategory}
                          className={`p-1 ${
                            item.status !== "disponible" ? "opacity-55" : ""
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                  {assignedItems.length > 6 ? (
                    <p className="tabular-nums text-[11px] text-[#767676]">
                      +{assignedItems.length - 6} prendas más
                    </p>
                  ) : null}
                  {plan.note ? (
                    <p className="truncate text-[11px] text-[#767676]">
                      {plan.note}
                    </p>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingDay(day.key)}
                  className="mt-3 flex h-28 w-full items-center justify-center rounded-[8px] border border-dashed border-[#EAEAEA] bg-white text-[12px] text-[#767676] transition-colors hover:border-[#111111] hover:text-[#111111]"
                >
                  + Elegir prendas o conjunto
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Day Assignment Dialog */}
      <dialog
        ref={dayDialogRef}
        {...({ closedby: savingDay ? "none" : "any" } as Record<string, string>)}
        aria-labelledby="day-assign-title"
        onCancel={(e) => {
          if (savingDay) e.preventDefault();
        }}
        onClose={() => setEditingDay(null)}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
      >
        {editingDay ? (
          <form onSubmit={handleSaveDay} className="p-5 pb-safe md:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
              <div>
                <h1
                  id="day-assign-title"
                  className="text-[16px] font-semibold text-[#111111]"
                >
                  Outfit del {editingDayLabel}
                </h1>
                <p className="mt-0.5 text-[12px] text-[#767676]">
                  Elige un conjunto guardado o arma la combinación de hoy.
                </p>
              </div>
              <button
                type="button"
                disabled={savingDay}
                onClick={() => dayDialogRef.current?.close()}
                aria-label="Cerrar asignación del día"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-4">
              {outfits.length > 0 ? (
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                    Usar conjunto guardado
                  </p>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                    {outfits.map((outfit) => {
                      const active = dayOutfitId === outfit.id;
                      return (
                        <button
                          key={outfit.id}
                          type="button"
                          onClick={() => applyOutfitToDayDraft(outfit)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                            active
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]/60"
                          }`}
                        >
                          <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                          <span>{outfit.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[12px] font-medium text-[#111111]">
                    Prendas de Mi Armario
                  </p>
                  <span className="tabular-nums text-[11px] text-[#767676]">
                    {dayItemIds.length} seleccionadas
                  </span>
                </div>

                <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setDayFilterCat("todas")}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                      dayFilterCat === "todas"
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
                      onClick={() => setDayFilterCat(cat.id)}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                        dayFilterCat === cat.id
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {filteredWardrobeForDay.length === 0 ? (
                  <p className="rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] p-4 text-center text-[12px] text-[#767676]">
                    No hay prendas disponibles en esta categoría.
                  </p>
                ) : (
                  <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                    {filteredWardrobeForDay.map((item) => {
                      const selected = dayItemIds.includes(item.id);
                      const subLabel = getSubcategoryLabel(
                        item.category,
                        item.subcategory
                      );
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleDayItem(item.id)}
                          className={`relative aspect-[3/4] overflow-hidden rounded-[8px] border bg-[#F5F5F5] text-left transition-colors ${
                            selected
                              ? "border-[#111111] ring-1 ring-[#111111]"
                              : "border-[#EAEAEA] hover:bg-[#F7F7F7]"
                          }`}
                        >
                          <StoredImageView
                            imageId={item.imageId}
                            alt={subLabel}
                            className={
                              item.status !== "disponible"
                                ? "opacity-55"
                                : undefined
                            }
                          />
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
                  htmlFor="day-plan-note"
                  className="mb-1 block text-[11px] font-medium text-[#767676]"
                >
                  Nota del día (opcional)
                </label>
                <input
                  id="day-plan-note"
                  type="text"
                  maxLength={240}
                  value={dayNote}
                  onChange={(e) => setDayNote(e.target.value)}
                  placeholder="Ej. Reunión en oficina / Gym después"
                  className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              {dayItemIds.length > 0 && !dayOutfitId ? (
                <button
                  type="button"
                  onClick={() =>
                    setOutfitModalState({
                      open: true,
                      outfit: null,
                      initialItemIds: dayItemIds,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111111] underline-offset-4 hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Guardar esta combinación como conjunto reutilizable</span>
                </button>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-3">
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={() => void handleClearDay()}
                  className="rounded-full px-3 py-1.5 text-[12px] font-medium text-[#767676] hover:bg-[#F5F5F5] hover:text-[#111111]"
                >
                  Vaciar día
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDay}
                    onClick={() => dayDialogRef.current?.close()}
                    className="rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-[13px] font-medium text-[#767676] hover:bg-[#F5F5F5]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingDay}
                    className="rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    {savingDay ? "Guardando…" : "Guardar día"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        ) : null}
      </dialog>

      <OutfitBuilderModal
        open={outfitModalState.open}
        outfit={outfitModalState.outfit}
        initialItemIds={outfitModalState.initialItemIds}
        wardrobeItems={wardrobeItems}
        onClose={() =>
          setOutfitModalState({ open: false, outfit: null, initialItemIds: [] })
        }
        onSave={async (payload) => {
          if (outfitModalState.outfit) {
            await onUpdateOutfit(outfitModalState.outfit.id, payload);
          } else {
            await onCreateOutfit(payload);
          }
        }}
        onDelete={onDeleteOutfit}
      />
    </div>
  );
}
