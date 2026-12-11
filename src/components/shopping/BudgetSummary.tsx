"use client";

import React from "react";
import type { ShoppingReference } from "@/types/models";

interface BudgetSummaryProps {
  references: ShoppingReference[];
  onlyHighPriority: boolean;
  onToggleHighPriority: (next: boolean) => void;
  formatCurrency: (amount: number) => string;
}

export function BudgetSummary({
  references,
  onlyHighPriority,
  onToggleHighPriority,
  formatCurrency,
}: BudgetSummaryProps) {
  let totalAll = 0;
  let totalHigh = 0;
  let highCount = 0;

  for (const ref of references) {
    const amount = Number(ref.estimatedBudget) || 0;
    totalAll += amount;
    if (ref.priority === "alta") {
      totalHigh += amount;
      highCount += 1;
    }
  }

  const displayedTotal = onlyHighPriority ? totalHigh : totalAll;
  const displayedCount = onlyHighPriority ? highCount : references.length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5] p-4">
      <div>
        <p className="text-[12px] font-medium text-[#767676]">
          {onlyHighPriority
            ? "Presupuesto estimado (Prioridad Alta)"
            : "Presupuesto estimado total"}
        </p>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
          <p className="tabular-nums text-[24px] font-semibold tracking-tight text-[#111111]">
            {formatCurrency(displayedTotal)}
          </p>
          <span className="tabular-nums text-[12px] text-[#767676]">
            {displayedCount}{" "}
            {displayedCount === 1 ? "prenda" : "prendas"}
            {onlyHighPriority && references.length > highCount
              ? ` · Total general: ${formatCurrency(totalAll)}`
              : ""}
          </span>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={onlyHighPriority}
        onClick={() => onToggleHighPriority(!onlyHighPriority)}
        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-medium transition-colors ${
          onlyHighPriority
            ? "border-[#E5484D] bg-[#FDF2F2] text-[#E5484D]"
            : "border-[#EAEAEA] bg-white text-[#111111] hover:bg-[#F7F7F7]"
        }`}
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{
            backgroundColor: onlyHighPriority ? "#E5484D" : "#767676",
          }}
        />
        <span>Solo Prioridad Alta</span>
      </button>
    </div>
  );
}
