"use client";

import React, { useMemo, useState } from "react";
import { Check, Shirt, Sparkles } from "lucide-react";
import {
  GARMENT_STATUS_META,
  OCCASION_OPTIONS,
  WEEK_DAYS,
} from "@/lib/constants/categories";
import {
  FilterChipsBar,
  type FilterChipItem,
} from "@/components/ui/FilterChipsBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { StoredImageView } from "@/components/media/StoredImageView";
import { getSubcategoryLabel } from "@/components/wardrobe/GarmentCard";
import type { DayKey, DayPlan, Outfit, WardrobeItem } from "@/types/models";

interface OccasionQuickViewProps {
  wardrobeItems: WardrobeItem[];
  outfits: Outfit[];
  onAssignOutfitToDay: (dayKey: DayKey, plan: DayPlan) => Promise<void>;
}

export function OccasionQuickView({
  wardrobeItems,
  outfits,
  onAssignOutfitToDay,
}: OccasionQuickViewProps) {
  const [activeOccasion, setActiveOccasion] = useState<string>(
    OCCASION_OPTIONS[0].id
  );
  const [assignedFeedback, setAssignedFeedback] = useState<string | null>(null);

  const occasionChips: FilterChipItem[] = useMemo(() => {
    const predefinedIds = new Set<string>(OCCASION_OPTIONS.map((o) => o.id));
    const customSet = new Set<string>();

    for (const item of wardrobeItems) {
      for (const occ of item.occasions ?? []) {
        if (!predefinedIds.has(occ)) customSet.add(occ);
      }
    }
    for (const outfit of outfits) {
      for (const occ of outfit.occasions ?? []) {
        if (!predefinedIds.has(occ)) customSet.add(occ);
      }
    }

    return [
      ...OCCASION_OPTIONS.map((o) => ({ id: o.id, label: o.label })),
      ...Array.from(customSet).map((tag) => ({ id: tag, label: tag })),
    ];
  }, [wardrobeItems, outfits]);

  const itemsById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of wardrobeItems) {
      map.set(item.id, item);
    }
    return map;
  }, [wardrobeItems]);

  const matchingOutfits = useMemo(
    () =>
      outfits.filter((outfit) =>
        (outfit.occasions ?? []).includes(activeOccasion)
      ),
    [outfits, activeOccasion]
  );

  const matchingItems = useMemo(
    () =>
      wardrobeItems.filter((item) =>
        (item.occasions ?? []).includes(activeOccasion)
      ),
    [wardrobeItems, activeOccasion]
  );

  const handleAssignDay = async (outfit: Outfit, dayKey: DayKey) => {
    if (!dayKey) return;
    await onAssignOutfitToDay(dayKey, {
      outfitId: outfit.id,
      itemIds: outfit.itemIds,
      note: null,
    });
    const dayLabel =
      WEEK_DAYS.find((d) => d.key === dayKey)?.label ?? dayKey;
    setAssignedFeedback(`"${outfit.name}" asignado al ${dayLabel}.`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[15px] font-semibold text-[#111111]">
          Acceso rápido por ocasión
        </h2>
        <p className="text-[12px] text-[#767676]">
          Filtra al instante conjuntos y prendas compatibles con tu plan del día.
        </p>
      </div>

      <FilterChipsBar
        ariaLabel="Ocasiones rápidas"
        items={occasionChips}
        activeId={activeOccasion}
        onSelect={(id) => {
          setActiveOccasion(id);
          setAssignedFeedback(null);
        }}
      />

      {assignedFeedback ? (
        <div
          role="status"
          className="inline-flex items-center gap-2 rounded-[10px] border border-[#2B9A66]/30 bg-[#F2FBF6] px-3.5 py-2 text-[12px] font-medium text-[#111111]"
        >
          <Check className="h-4 w-4 text-[#2B9A66]" strokeWidth={2.2} />
          <span>{assignedFeedback}</span>
        </div>
      ) : null}

      {/* Compatible Outfits */}
      {matchingOutfits.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-[#111111]">
              Conjuntos compatibles
            </h3>
            <span className="tabular-nums text-[12px] text-[#767676]">
              {matchingOutfits.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matchingOutfits.map((outfit) => {
              const previewItems = outfit.itemIds
                .map((id) => itemsById.get(id))
                .filter((x): x is WardrobeItem => Boolean(x))
                .slice(0, 4);

              return (
                <div
                  key={outfit.id}
                  className="flex flex-col justify-between rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5] p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[14px] font-semibold text-[#111111]">
                        {outfit.name}
                      </p>
                      <span className="tabular-nums shrink-0 text-[11px] text-[#767676]">
                        {outfit.itemIds.length} prendas
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                      {previewItems.map((item) => (
                        <div
                          key={item.id}
                          className="aspect-[3/4] overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-white"
                        >
                          <StoredImageView
                            imageId={item.imageId}
                            alt={item.subcategory}
                            className="p-1"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3">
                    <label
                      htmlFor={`assign-day-${outfit.id}`}
                      className="sr-only"
                    >
                      Asignar {outfit.name} a un día
                    </label>
                    <select
                      id={`assign-day-${outfit.id}`}
                      defaultValue=""
                      onChange={(e) => {
                        const dayKey = e.target.value as DayKey;
                        if (dayKey) {
                          void handleAssignDay(outfit, dayKey);
                          e.target.value = "";
                        }
                      }}
                      className="w-full rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                    >
                      <option value="">Asignar a día de la semana…</option>
                      {WEEK_DAYS.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Compatible Garments */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-[#111111]">
            Prendas compatibles en Mi Armario
          </h3>
          <span className="tabular-nums text-[12px] text-[#767676]">
            {matchingItems.length}
          </span>
        </div>

        {matchingItems.length === 0 && matchingOutfits.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Sin prendas etiquetadas para esta ocasión"
            description="Edita cualquier prenda en Mi Armario o crea un conjunto etiquetado con esta ocasión para verlo aquí al instante."
          />
        ) : matchingItems.length === 0 ? (
          <div className="flex items-center gap-2 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-4 py-3 text-[12px] text-[#767676]">
            <Shirt className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>
              No hay prendas individuales etiquetadas para esta ocasión (solo
              conjuntos arriba).
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {matchingItems.map((item) => {
              const subLabel = getSubcategoryLabel(
                item.category,
                item.subcategory
              );
              const statusMeta = GARMENT_STATUS_META[item.status];
              return (
                <article key={item.id} className="space-y-2">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]">
                    <StoredImageView
                      imageId={item.imageId}
                      alt={subLabel}
                      className={
                        item.status === "lavanderia" ? "opacity-55" : undefined
                      }
                    />
                    {item.status !== "disponible" ? (
                      <span
                        className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-[#EAEAEA] bg-white/95 px-2 py-0.5 text-[10px] font-medium"
                        style={{ color: statusMeta.textColor }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: statusMeta.dotColor }}
                        />
                        {statusMeta.label}
                      </span>
                    ) : null}
                  </div>
                  <div className="px-0.5">
                    <p className="truncate text-[13px] font-medium text-[#111111]">
                      {subLabel}
                    </p>
                    {item.brand || item.color || item.size ? (
                      <p className="truncate text-[11px] text-[#767676]">
                        {[item.brand, item.color, item.size]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
