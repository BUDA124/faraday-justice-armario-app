"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import { PRIORITY_META, getCategoryById } from "@/lib/constants/categories";
import { StoredImageView } from "@/components/media/StoredImageView";
import type { ShoppingNeed, ShoppingReference } from "@/types/models";

interface ReferenceCardProps {
  reference: ShoppingReference;
  linkedNeed?: ShoppingNeed | null;
  priority?: boolean;
  deferRender?: boolean;
  formatCurrency: (amount: number) => string;
  onOpenDetail: (reference: ShoppingReference) => void;
  onMarkBought: (reference: ShoppingReference) => void;
}

export function getShoppingSubcategoryLabel(
  category: ShoppingReference["category"],
  subcategory: string
): string {
  const cat = getCategoryById(category);
  return cat?.subcategories.find((s) => s.id === subcategory)?.label ?? subcategory;
}

export function ReferenceCard({
  reference,
  linkedNeed,
  priority = false,
  deferRender = false,
  formatCurrency,
  onOpenDetail,
  onMarkBought,
}: ReferenceCardProps) {
  const subLabel = getShoppingSubcategoryLabel(
    reference.category,
    reference.subcategory
  );
  const pMeta = PRIORITY_META[reference.priority];

  return (
    <article
      className={`group flex flex-col justify-between space-y-2 ${
        deferRender ? "catalog-card-cv" : ""
      }`}
    >
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onOpenDetail(reference)}
          aria-label={`Ver o editar referencia ${subLabel}`}
          className="relative block aspect-[3/4] w-full overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] text-left transition-colors group-hover:bg-[#F7F7F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          <StoredImageView
            imageId={reference.imageId}
            alt={`Referencia ${subLabel}`}
            priority={priority}
          />

          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-[#EAEAEA] bg-white/95 px-2 py-0.5 text-[10px] font-medium"
            style={{ color: pMeta.color }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: pMeta.color }}
            />
            {reference.priority === "alta"
              ? "Alta"
              : reference.priority === "media"
                ? "Media"
                : "Baja"}
          </span>
        </button>

        <div className="space-y-1 px-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[13px] font-medium text-[#111111]">
              {subLabel}
            </p>
            <span className="tabular-nums shrink-0 text-[13px] font-semibold text-[#111111]">
              {formatCurrency(reference.estimatedBudget || 0)}
            </span>
          </div>

          {linkedNeed ? (
            <p className="truncate text-[11px] font-medium text-[#767676]">
              Para: {linkedNeed.title}
            </p>
          ) : null}

          {reference.searchNotes ? (
            <p className="line-clamp-2 text-[11px] leading-snug text-[#767676]">
              {reference.searchNotes}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onMarkBought(reference)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#111111] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#2B9A66] hover:border-[#2B9A66] hover:text-white"
      >
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
        <span>Lo compré</span>
      </button>
    </article>
  );
}
