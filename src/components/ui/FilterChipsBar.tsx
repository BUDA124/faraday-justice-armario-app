"use client";

import React from "react";

export interface FilterChipItem {
  id: string;
  label: string;
  dotColor?: string;
}

interface FilterChipsBarProps {
  items: FilterChipItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
}

export function FilterChipsBar({
  items,
  activeId,
  onSelect,
  ariaLabel = "Filtros",
}: FilterChipsBarProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="no-scrollbar flex items-center gap-2 overflow-x-auto py-1"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(item.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              isActive
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:bg-[#EAEAEA]/60 hover:text-[#111111]"
            }`}
          >
            {item.dotColor ? (
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: isActive ? "#FFFFFF" : item.dotColor,
                }}
              />
            ) : null}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
