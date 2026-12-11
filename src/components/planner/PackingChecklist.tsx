"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Check,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  GARMENT_STATUS_META,
  MENS_CATEGORIES,
} from "@/lib/constants/categories";
import { StoredImageView } from "@/components/media/StoredImageView";
import { getSubcategoryLabel } from "@/components/wardrobe/GarmentCard";
import type { Trip, TripItem, WardrobeItem } from "@/types/models";

interface PackingChecklistProps {
  trip: Trip;
  wardrobeItems: WardrobeItem[];
  onBack: () => void;
  onEditTrip: (trip: Trip) => void;
  onTogglePacked: (trip: Trip, itemId: string) => Promise<void>;
  onSetAllPacked: (trip: Trip, packed: boolean) => Promise<void>;
  onToggleArchive: (
    tripId: string,
    status: "active" | "archived"
  ) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
}

type ChecklistFilter = "todas" | "pendientes" | "empacadas";

export function PackingChecklist({
  trip,
  wardrobeItems,
  onBack,
  onEditTrip,
  onTogglePacked,
  onSetAllPacked,
  onToggleArchive,
  onDeleteTrip,
}: PackingChecklistProps) {
  const [filter, setFilter] = useState<ChecklistFilter>("todas");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const itemsById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of wardrobeItems) {
      map.set(item.id, item);
    }
    return map;
  }, [wardrobeItems]);

  const resolvedEntries = useMemo(() => {
    return trip.items
      .map((entry) => ({
        entry,
        garment: itemsById.get(entry.itemId) ?? null,
      }))
      .filter(
        (pair): pair is { entry: TripItem; garment: WardrobeItem } =>
          pair.garment !== null
      );
  }, [trip.items, itemsById]);

  const packedCount = useMemo(
    () => resolvedEntries.filter((x) => x.entry.packed).length,
    [resolvedEntries]
  );
  const totalCount = resolvedEntries.length;
  const unpackedCount = totalCount - packedCount;

  const filteredEntries = useMemo(() => {
    return resolvedEntries.filter(({ entry }) => {
      if (filter === "pendientes") return !entry.packed;
      if (filter === "empacadas") return entry.packed;
      return true;
    });
  }, [resolvedEntries, filter]);

  const groupedEntries = useMemo(() => {
    return MENS_CATEGORIES.map((cat) => ({
      category: cat,
      entries: filteredEntries.filter(
        ({ garment }) => garment.category === cat.id
      ),
    })).filter((g) => g.entries.length > 0);
  }, [filteredEntries]);

  const handleDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onDeleteTrip(trip.id);
      onBack();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a viajes"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-semibold text-[#111111]">
                {trip.name}
              </h2>
              <span className="tabular-nums rounded-full border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#767676]">
                {trip.daysCount} {trip.daysCount === 1 ? "día" : "días"}
              </span>
            </div>
            <p className="text-[12px] text-[#767676]">
              Checklist visual de maleta
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEditTrip(trip)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111111] hover:bg-[#F5F5F5]"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Editar prendas</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void onToggleArchive(
                trip.id,
                trip.status === "active" ? "archived" : "active"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#767676] hover:bg-[#F5F5F5] hover:text-[#111111]"
          >
            <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{trip.status === "active" ? "Archivar" : "Reactivar"}</span>
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1.5 rounded-full border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-1">
              <span className="text-[11px] font-medium text-[#E5484D]">
                ¿Eliminar?
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="rounded-full bg-[#E5484D] px-2.5 py-0.5 text-[11px] font-medium text-white"
              >
                Sí
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="text-[11px] text-[#767676]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Eliminar viaje"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#E5484D] hover:bg-[#FDF2F2]"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      {/* Progress card */}
      <div className="rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[12px] font-medium text-[#767676]">
              Progreso de empaque
            </p>
            <p className="tabular-nums mt-0.5 text-[20px] font-semibold text-[#111111]">
              {packedCount} / {totalCount} empacadas
            </p>
          </div>
          {totalCount > 0 ? (
            <div className="flex items-center gap-2">
              {unpackedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void onSetAllPacked(trip, true)}
                  className="rounded-full border border-[#EAEAEA] bg-white px-3 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                >
                  Marcar todas
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void onSetAllPacked(trip, false)}
                  className="rounded-full border border-[#EAEAEA] bg-white px-3 py-1 text-[11px] font-medium text-[#767676] hover:text-[#111111]"
                >
                  Desmarcar todas
                </button>
              )}
            </div>
          ) : null}
        </div>

        <progress
          aria-label="Progreso de prendas empacadas"
          max={Math.max(1, totalCount)}
          value={packedCount}
          className="mt-3 h-2 w-full accent-[#2B9A66]"
        />
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("todas")}
          className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
            filter === "todas"
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
          }`}
        >
          Todas ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter("pendientes")}
          className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
            filter === "pendientes"
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
          }`}
        >
          Faltan ({unpackedCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter("empacadas")}
          className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
            filter === "empacadas"
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676]"
          }`}
        >
          Empacadas ({packedCount})
        </button>
      </div>

      {/* Grouped checklist */}
      {totalCount === 0 ? (
        <div className="rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5]/60 p-8 text-center">
          <p className="text-[13px] font-medium text-[#111111]">
            Aún no hay prendas en esta maleta.
          </p>
          <button
            type="button"
            onClick={() => onEditTrip(trip)}
            className="mt-3 rounded-full bg-[#111111] px-4 py-2 text-[12px] font-medium text-white"
          >
            Seleccionar prendas de Mi Armario
          </button>
        </div>
      ) : groupedEntries.length === 0 ? (
        <p className="rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] p-6 text-center text-[13px] text-[#767676]">
          {filter === "pendientes"
            ? "¡Todo empacado! No te falta ninguna prenda."
            : "Aún no marcas prendas como empacadas."}
        </p>
      ) : (
        <div className="space-y-4">
          {groupedEntries.map(({ category, entries }) => (
            <div key={category.id} className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#767676]">
                {category.label}
              </p>
              <div className="divide-y divide-[#EAEAEA] overflow-hidden rounded-[12px] border border-[#EAEAEA] bg-white">
                {entries.map(({ entry, garment }) => {
                  const subLabel = getSubcategoryLabel(
                    garment.category,
                    garment.subcategory
                  );
                  const statusMeta = GARMENT_STATUS_META[garment.status];
                  return (
                    <button
                      key={garment.id}
                      type="button"
                      onClick={() => void onTogglePacked(trip, garment.id)}
                      aria-pressed={entry.packed}
                      className="flex min-h-[60px] w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-[#F5F5F5]/70"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-9 shrink-0 overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-[#F5F5F5]">
                          <StoredImageView
                            imageId={garment.imageId}
                            alt={subLabel}
                            className={`p-1 ${
                              entry.packed ? "opacity-50" : ""
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-[13px] font-medium ${
                              entry.packed
                                ? "text-[#767676] line-through"
                                : "text-[#111111]"
                            }`}
                          >
                            {subLabel}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#767676]">
                            {garment.brand || garment.color || garment.size ? (
                              <span className="truncate">
                                {[garment.brand, garment.color, garment.size]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            ) : null}
                            {garment.status !== "disponible" ? (
                              <span
                                className="inline-flex items-center gap-1 font-medium"
                                style={{ color: statusMeta.textColor }}
                              >
                                <AlertTriangle
                                  className="h-3 w-3"
                                  strokeWidth={2}
                                />
                                {statusMeta.label}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          entry.packed
                            ? "border-[#2B9A66] bg-[#2B9A66] text-white"
                            : "border-[#EAEAEA] bg-[#F5F5F5] text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
