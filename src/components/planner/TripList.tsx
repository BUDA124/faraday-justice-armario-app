"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Luggage, Plus, Sparkles, X } from "lucide-react";
import { MENS_CATEGORIES } from "@/lib/constants/categories";
import { EmptyState } from "@/components/ui/EmptyState";
import { StoredImageView } from "@/components/media/StoredImageView";
import { getSubcategoryLabel } from "@/components/wardrobe/GarmentCard";
import { PackingChecklist } from "@/components/planner/PackingChecklist";
import type {
  CategoryId,
  Outfit,
  Trip,
  TripItem,
  WardrobeItem,
} from "@/types/models";

interface TripListProps {
  trips: Trip[];
  outfits: Outfit[];
  wardrobeItems: WardrobeItem[];
  onCreateTrip: (input: {
    name: string;
    daysCount: number;
    items: TripItem[];
  }) => Promise<Trip>;
  onEditTrip: (
    tripId: string,
    patch: Partial<Pick<Trip, "name" | "daysCount" | "items" | "status">>
  ) => Promise<void>;
  onTogglePacked: (trip: Trip, itemId: string) => Promise<void>;
  onSetAllPacked: (trip: Trip, packed: boolean) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
}

export function TripList({
  trips,
  outfits,
  wardrobeItems,
  onCreateTrip,
  onEditTrip,
  onTogglePacked,
  onSetAllPacked,
  onDeleteTrip,
}: TripListProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Builder modal state (create or edit existing trip)
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [tripName, setTripName] = useState("");
  const [daysCount, setDaysCount] = useState("3");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [filterCat, setFilterCat] = useState<"todas" | CategoryId>("todas");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [trips, selectedTripId]
  );

  const activeTrips = useMemo(
    () => trips.filter((t) => t.status === "active"),
    [trips]
  );
  const archivedTrips = useMemo(
    () => trips.filter((t) => t.status === "archived"),
    [trips]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (builderOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [builderOpen]);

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

  const openNewTripModal = () => {
    setEditingTrip(null);
    setTripName("");
    setDaysCount("3");
    setSelectedItemIds([]);
    setFilterCat("todas");
    setErrorMessage(null);
    setBuilderOpen(true);
  };

  const openEditTripModal = (trip: Trip) => {
    setEditingTrip(trip);
    setTripName(trip.name);
    setDaysCount(String(trip.daysCount));
    setSelectedItemIds(trip.items.map((i) => i.itemId));
    setFilterCat("todas");
    setErrorMessage(null);
    setBuilderOpen(true);
  };

  const filteredItems = useMemo(() => {
    if (filterCat === "todas") return wardrobeItems;
    return wardrobeItems.filter((item) => item.category === filterCat);
  }, [wardrobeItems, filterCat]);

  const toggleItem = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 200
          ? prev
          : [...prev, id]
    );
  };

  const addOutfitItems = (outfit: Outfit) => {
    setSelectedItemIds((prev) => {
      const merged = new Set([...prev, ...outfit.itemIds]);
      return Array.from(merged).slice(0, 200);
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tripName.trim() || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const parsedDays = Math.min(
        365,
        Math.max(1, Math.round(Number(daysCount) || 1))
      );

      if (editingTrip) {
        const prevPackedMap = new Map(
          editingTrip.items.map((entry) => [entry.itemId, entry.packed])
        );
        const nextItems: TripItem[] = selectedItemIds.map((itemId) => ({
          itemId,
          packed: prevPackedMap.get(itemId) ?? false,
        }));
        await onEditTrip(editingTrip.id, {
          name: tripName.trim(),
          daysCount: parsedDays,
          items: nextItems,
        });
      } else {
        const created = await onCreateTrip({
          name: tripName.trim(),
          daysCount: parsedDays,
          items: selectedItemIds.map((itemId) => ({ itemId, packed: false })),
        });
        setSelectedTripId(created.id);
      }
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo guardar el viaje."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderTripBuilderDialog = () => (
    <dialog
      ref={dialogRef}
      {...({ closedby: submitting ? "none" : "any" } as Record<string, string>)}
      aria-labelledby="trip-builder-title"
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClose={() => setBuilderOpen(false)}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-2xl md:rounded-[12px]"
    >
      <form onSubmit={handleSubmit} className="p-5 pb-safe md:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#EAEAEA] pb-3">
          <div>
            <h1
              id="trip-builder-title"
              className="text-[16px] font-semibold text-[#111111]"
            >
              {editingTrip ? "Editar maleta de viaje" : "Nueva maleta de viaje"}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#767676]">
              Elige las prendas de Mi Armario para generar tu checklist visual.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar creador de maleta"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="trip-name"
                className="mb-1 block text-[12px] font-medium text-[#111111]"
              >
                Nombre del viaje
              </label>
              <input
                id="trip-name"
                type="text"
                required
                maxLength={100}
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder='Ej. "Fin de semana CDMX"'
                className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[14px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-days"
                className="mb-1 block text-[12px] font-medium text-[#111111]"
              >
                Días
              </label>
              <input
                id="trip-days"
                type="number"
                min={1}
                max={365}
                required
                inputMode="numeric"
                value={daysCount}
                onChange={(e) => setDaysCount(e.target.value)}
                className="tabular-nums w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[14px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {outfits.length > 0 ? (
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-[#111111]">
                Añadir prendas desde un conjunto
              </p>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {outfits.map((outfit) => (
                  <button
                    key={outfit.id}
                    type="button"
                    onClick={() => addOutfitItems(outfit)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                  >
                    <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                    <span>+ {outfit.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#111111]">
                Seleccionar de Mi Armario
              </p>
              <span className="tabular-nums text-[11px] text-[#767676]">
                {selectedItemIds.length} prendas
              </span>
            </div>

            <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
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
              <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                {filteredItems.map((item) => {
                  const selected = selectedItemIds.includes(item.id);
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

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-[8px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-2 text-[12px] text-[#E5484D]"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-[#EAEAEA] pt-3">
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
              disabled={submitting || !tripName.trim()}
              className="rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {submitting
                ? "Guardando…"
                : editingTrip
                  ? "Guardar cambios"
                  : "Crear maleta"}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );

  if (selectedTrip) {
    return (
      <>
        <PackingChecklist
          trip={selectedTrip}
          wardrobeItems={wardrobeItems}
          onBack={() => setSelectedTripId(null)}
          onEditTrip={openEditTripModal}
          onTogglePacked={onTogglePacked}
          onSetAllPacked={onSetAllPacked}
          onToggleArchive={(tripId, status) =>
            onEditTrip(tripId, { status })
          }
          onDeleteTrip={onDeleteTrip}
        />
        {renderTripBuilderDialog()}
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111111]">
            Maleta de viaje
          </h2>
          <p className="text-[12px] text-[#767676]">
            Prepara viajes seleccionando tus prendas y marcando el checklist.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewTripModal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Nuevo viaje</span>
        </button>
      </div>

      {activeTrips.length === 0 ? (
        <EmptyState
          icon={Luggage}
          title="No tienes viajes activos"
          description="Crea una maleta indicando nombre y días. Selecciona tus prendas desde Mi Armario y márcalas conforme las guardas."
          actionLabel="Crear primera maleta"
          onAction={openNewTripModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeTrips.map((trip) => {
            const packed = trip.items.filter((i) => i.packed).length;
            const total = trip.items.length;
            return (
              <button
                key={trip.id}
                type="button"
                onClick={() => setSelectedTripId(trip.id)}
                className="flex flex-col justify-between rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5] p-4 text-left transition-colors hover:bg-[#F7F7F7]"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#111111]">
                      {trip.name}
                    </h3>
                    <p className="tabular-nums mt-0.5 text-[12px] text-[#767676]">
                      {trip.daysCount} {trip.daysCount === 1 ? "día" : "días"} ·{" "}
                      {packed} / {total} empacadas
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[#767676]"
                    strokeWidth={1.75}
                  />
                </div>
                <progress
                  aria-label={`Progreso de ${trip.name}`}
                  max={Math.max(1, total)}
                  value={packed}
                  className="mt-3 h-1.5 w-full accent-[#2B9A66]"
                />
              </button>
            );
          })}
        </div>
      )}

      {archivedTrips.length > 0 ? (
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="text-[12px] font-medium text-[#767676] underline-offset-4 hover:text-[#111111] hover:underline"
          >
            {showArchived
              ? "Ocultar viajes archivados"
              : `Ver viajes archivados (${archivedTrips.length})`}
          </button>

          {showArchived ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {archivedTrips.map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(trip.id)}
                  className="flex items-center justify-between rounded-[10px] border border-[#EAEAEA] bg-white px-3.5 py-2.5 text-left hover:bg-[#F5F5F5]"
                >
                  <div>
                    <p className="text-[13px] font-medium text-[#767676]">
                      {trip.name}
                    </p>
                    <p className="tabular-nums text-[11px] text-[#767676]">
                      {trip.daysCount} días · {trip.items.length} prendas
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#767676]" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {renderTripBuilderDialog()}
    </div>
  );
}
