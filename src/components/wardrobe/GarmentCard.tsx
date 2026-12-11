"use client";

import React from "react";
import { Check } from "lucide-react";
import {
  GARMENT_STATUS_META,
  getCategoryById,
} from "@/lib/constants/categories";
import { useLongPress } from "@/hooks/useLongPress";
import { StoredImageView } from "@/components/media/StoredImageView";
import type { WardrobeItem } from "@/types/models";

interface GarmentCardProps {
  item: WardrobeItem;
  selectionMode: boolean;
  selected: boolean;
  priority?: boolean;
  deferRender?: boolean;
  onOpenDetail: (item: WardrobeItem) => void;
  onLongPressSelect: (itemId: string) => void;
  onToggleSelect: (itemId: string) => void;
}

export function getSubcategoryLabel(
  category: WardrobeItem["category"],
  subcategory: string
): string {
  const cat = getCategoryById(category);
  return cat?.subcategories.find((s) => s.id === subcategory)?.label ?? subcategory;
}

export function GarmentCard({
  item,
  selectionMode,
  selected,
  priority = false,
  deferRender = false,
  onOpenDetail,
  onLongPressSelect,
  onToggleSelect,
}: GarmentCardProps) {
  const statusMeta = GARMENT_STATUS_META[item.status];
  const subLabel = getSubcategoryLabel(item.category, item.subcategory);

  const pressHandlers = useLongPress({
    disabled: selectionMode,
    onLongPress: () => onLongPressSelect(item.id),
    onClick: () => {
      if (selectionMode) {
        onToggleSelect(item.id);
      } else {
        onOpenDetail(item);
      }
    },
  });

  const handleCardClick = (event: React.MouseEvent) => {
    if (selectionMode) {
      event.preventDefault();
      onToggleSelect(item.id);
      return;
    }
    pressHandlers.onClick(event);
  };

  return (
    <article className={`group space-y-2 ${deferRender ? "catalog-card-cv" : ""}`}>
      <button
        type="button"
        onPointerDown={pressHandlers.onPointerDown}
        onPointerMove={pressHandlers.onPointerMove}
        onPointerUp={pressHandlers.onPointerUp}
        onPointerCancel={pressHandlers.onPointerCancel}
        onContextMenu={pressHandlers.onContextMenu}
        onClick={handleCardClick}
        aria-pressed={selectionMode ? selected : undefined}
        aria-label={
          selectionMode
            ? `${selected ? "Deseleccionar" : "Seleccionar"} ${subLabel}`
            : `Ver detalle de ${subLabel}`
        }
        className={`relative block aspect-[3/4] w-full overflow-hidden rounded-[10px] border bg-[#F5F5F5] text-left transition-colors select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
          selected
            ? "border-[#111111] ring-1 ring-[#111111]"
            : "border-[#EAEAEA] group-hover:bg-[#F7F7F7]"
        }`}
      >
        <StoredImageView
          imageId={item.imageId}
          alt={item.brand ? `${subLabel} ${item.brand}` : subLabel}
          priority={priority}
          className={item.status === "lavanderia" ? "opacity-55" : undefined}
        />

        {item.status !== "disponible" ? (
          <span
            className="absolute left-2 top-2 inline-flex max-w-[calc(100%-3rem)] items-center gap-1 rounded-full border border-[#EAEAEA] bg-white/95 px-2 py-0.5 text-[10px] font-medium"
            style={{ color: statusMeta.textColor }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: statusMeta.dotColor }}
            />
            <span className="truncate">
              {item.status === "prestada" && item.loanedTo
                ? `Prestada · ${item.loanedTo}`
                : statusMeta.label}
            </span>
          </span>
        ) : null}

        {selectionMode ? (
          <span
            aria-hidden="true"
            className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
              selected
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-[#EAEAEA] bg-white/95 text-transparent"
            }`}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        ) : null}
      </button>

      <div className="px-0.5">
        <p className="truncate text-[13px] font-medium text-[#111111]">
          {subLabel}
        </p>
        {item.brand || item.color || item.size ? (
          <p className="truncate text-[11px] text-[#767676]">
            {[item.brand, item.color, item.size].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>
    </article>
  );
}
