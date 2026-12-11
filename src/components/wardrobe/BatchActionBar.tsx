"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RefreshCw, Tag, Trash2, X } from "lucide-react";
import {
  GARMENT_STATUS_META,
  MENS_CATEGORIES,
  getCategoryById,
} from "@/lib/constants/categories";
import type { CategoryId, GarmentStatus } from "@/types/models";

interface BatchActionBarProps {
  selectedCount: number;
  visibleCount: number;
  onSelectAllVisible: () => void;
  onExit: () => void;
  onApplyStatus: (
    status: GarmentStatus,
    loanedTo?: string | null
  ) => Promise<void>;
  onApplyCategory: (category: CategoryId, subcategory: string) => Promise<void>;
  onConfirmDelete: () => Promise<void>;
}

type ActivePanel = "none" | "status" | "category" | "delete";

export function BatchActionBar({
  selectedCount,
  visibleCount,
  onSelectAllVisible,
  onExit,
  onApplyStatus,
  onApplyCategory,
  onConfirmDelete,
}: BatchActionBarProps) {
  const [panel, setPanel] = useState<ActivePanel>("none");
  const [busy, setBusy] = useState(false);

  const [targetStatus, setTargetStatus] = useState<GarmentStatus>("lavanderia");
  const [loanedTo, setLoanedTo] = useState("");
  const [targetCategory, setTargetCategory] =
    useState<CategoryId>("superiores");
  const [targetSubcategory, setTargetSubcategory] = useState("camisetas");

  useEffect(() => {
    if (selectedCount === 0) {
      setPanel("none");
    }
  }, [selectedCount]);

  const subcategories = useMemo(() => {
    return getCategoryById(targetCategory)?.subcategories ?? [];
  }, [targetCategory]);

  const handleCategoryPick = (catId: CategoryId) => {
    setTargetCategory(catId);
    const first = getCategoryById(catId)?.subcategories[0]?.id ?? "";
    setTargetSubcategory(first);
  };

  const runAction = async (fn: () => Promise<void>) => {
    if (busy || selectedCount === 0) return;
    setBusy(true);
    try {
      await fn();
      setPanel("none");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Acciones en bloque"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-xl rounded-[14px] border border-[#111111]/15 bg-[#111111] p-3 text-white md:bottom-6"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5">
          <span className="tabular-nums text-[13px] font-semibold">
            {selectedCount}{" "}
            {selectedCount === 1 ? "seleccionada" : "seleccionadas"}
          </span>
          {visibleCount > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSelectAllVisible}
              className="rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/10"
            >
              Todo ({visibleCount})
            </button>
          ) : null}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onExit}
          aria-label="Salir de selección múltiple"
          className="flex h-7 w-7 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Inline sub-panels */}
      {panel === "status" ? (
        <div className="mt-3 space-y-2.5 border-t border-white/15 pt-3">
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(GARMENT_STATUS_META) as GarmentStatus[]).map((key) => {
              const active = targetStatus === key;
              const meta = GARMENT_STATUS_META[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTargetStatus(key)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-white bg-white text-[#111111]"
                      : "border-white/20 bg-white/5 text-white/85 hover:bg-white/15"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.dotColor }}
                  />
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
          {targetStatus === "prestada" ? (
            <input
              type="text"
              maxLength={120}
              value={loanedTo}
              onChange={(e) => setLoanedTo(e.target.value)}
              placeholder="¿A quién se prestó? (opcional)"
              className="w-full rounded-[8px] border border-white/20 bg-white/10 px-3 py-1.5 text-[12px] text-white placeholder:text-white/50 focus:border-white focus:outline-none"
            />
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setPanel("none")}
              className="rounded-full px-3 py-1.5 text-[12px] text-white/80 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(() =>
                  onApplyStatus(
                    targetStatus,
                    targetStatus === "prestada" ? loanedTo : null
                  )
                )
              }
              className="rounded-full bg-white px-4 py-1.5 text-[12px] font-semibold text-[#111111] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Aplicando…" : "Aplicar estado"}
            </button>
          </div>
        </div>
      ) : null}

      {panel === "category" ? (
        <div className="mt-3 space-y-2.5 border-t border-white/15 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {MENS_CATEGORIES.map((cat) => {
              const active = cat.id === targetCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryPick(cat.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-white bg-white text-[#111111]"
                      : "border-white/20 bg-white/5 text-white/85 hover:bg-white/15"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {subcategories.map((sub) => {
              const active = sub.id === targetSubcategory;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setTargetSubcategory(sub.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-white bg-white text-[#111111]"
                      : "border-white/20 text-white/80 hover:bg-white/10"
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setPanel("none")}
              className="rounded-full px-3 py-1.5 text-[12px] text-white/80 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(() =>
                  onApplyCategory(targetCategory, targetSubcategory)
                )
              }
              className="rounded-full bg-white px-4 py-1.5 text-[12px] font-semibold text-[#111111] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Moviendo…" : "Reasignar"}
            </button>
          </div>
        </div>
      ) : null}

      {panel === "delete" ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
          <span className="text-[12px] font-medium text-white">
            ¿Eliminar {selectedCount}{" "}
            {selectedCount === 1 ? "prenda" : "prendas"} permanentemente?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setPanel("none")}
              className="rounded-full border border-white/20 px-3 py-1.5 text-[12px] text-white/90 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(onConfirmDelete)}
              className="rounded-full bg-[#E5484D] px-4 py-1.5 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Eliminando…" : "Confirmar"}
            </button>
          </div>
        </div>
      ) : null}

      {panel === "none" ? (
        <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-white/15 pt-2.5">
          <button
            type="button"
            disabled={selectedCount === 0 || busy}
            onClick={() => setPanel("status")}
            className="flex items-center justify-center gap-1.5 rounded-[10px] bg-white/10 px-2.5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Estado</span>
          </button>
          <button
            type="button"
            disabled={selectedCount === 0 || busy}
            onClick={() => setPanel("category")}
            className="flex items-center justify-center gap-1.5 rounded-[10px] bg-white/10 px-2.5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Tag className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Categoría</span>
          </button>
          <button
            type="button"
            disabled={selectedCount === 0 || busy}
            onClick={() => setPanel("delete")}
            className="flex items-center justify-center gap-1.5 rounded-[10px] bg-[#E5484D]/20 px-2.5 py-2 text-[12px] font-medium text-[#FF8F93] transition-colors hover:bg-[#E5484D]/35 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Eliminar</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
