"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  MENS_CATEGORIES,
  PRIORITY_META,
  getCategoryById,
} from "@/lib/constants/categories";
import type {
  CategoryId,
  PriorityLevel,
  ShoppingNeed,
  ShoppingReference,
} from "@/types/models";

interface NeedsSectionProps {
  needs: ShoppingNeed[];
  references: ShoppingReference[];
  collapsed: boolean;
  onToggleCollapsed: (collapsed: boolean) => void;
  onAddNeed: (input: {
    category: CategoryId;
    subcategory?: string | null;
    title: string;
    priority: PriorityLevel;
  }) => Promise<unknown>;
  onToggleFulfilled: (needId: string, nextFulfilled: boolean) => Promise<void>;
  onDeleteNeed: (needId: string) => Promise<void>;
  onCreateReferenceForNeed: (need: ShoppingNeed) => void;
}

export function NeedsSection({
  needs,
  references,
  collapsed,
  onToggleCollapsed,
  onAddNeed,
  onToggleFulfilled,
  onDeleteNeed,
  onCreateReferenceForNeed,
}: NeedsSectionProps) {
  const [category, setCategory] = useState<CategoryId>("inferiores");
  const [subcategory, setSubcategory] = useState<string>("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("alta");
  const [showFulfilled, setShowFulfilled] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const subcategories = useMemo(
    () => getCategoryById(category)?.subcategories ?? [],
    [category]
  );

  const pendingNeeds = useMemo(
    () => needs.filter((n) => !n.isFulfilled),
    [needs]
  );

  const refCountByNeedId = useMemo(() => {
    const map = new Map<string, number>();
    for (const ref of references) {
      if (ref.needId) {
        map.set(ref.needId, (map.get(ref.needId) ?? 0) + 1);
      }
    }
    return map;
  }, [references]);

  const visibleNeeds = useMemo(
    () => (showFulfilled ? needs : pendingNeeds),
    [showFulfilled, needs, pendingNeeds]
  );

  const groupedNeeds = useMemo(() => {
    return MENS_CATEGORIES.map((cat) => ({
      category: cat,
      items: visibleNeeds.filter((n) => n.category === cat.id),
    })).filter((group) => group.items.length > 0);
  }, [visibleNeeds]);

  const handleCategoryChange = (nextCat: CategoryId) => {
    setCategory(nextCat);
    setSubcategory("");
  };

  const handleAddSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onAddNeed({
        category,
        subcategory: subcategory || null,
        title: title.trim(),
        priority,
      });
      setTitle("");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo agregar la necesidad."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="needs-section-heading">
      <h2 id="needs-section-heading" className="sr-only">
        Necesidades de compra por categoría
      </h2>

      <details
        open={!collapsed}
        onToggle={(e) => {
          const isOpen = (e.currentTarget as HTMLDetailsElement).open;
          onToggleCollapsed(!isOpen);
        }}
        className="group rounded-[12px] border border-[#EAEAEA] bg-white"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[#111111]">
              Necesidades (Qué me hace falta)
            </span>
            <span className="tabular-nums rounded-full bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-[#767676]">
              {pendingNeeds.length}{" "}
              {pendingNeeds.length === 1 ? "hueco" : "huecos"}
            </span>
          </div>
          <ChevronDown
            className="h-4 w-4 text-[#767676] transition-transform group-open:rotate-180"
            strokeWidth={1.75}
          />
        </summary>

        <div className="space-y-4 border-t border-[#EAEAEA] px-4 py-4">
          {/* Quick add need form */}
          <form onSubmit={handleAddSubmit} className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {MENS_CATEGORIES.map((cat) => {
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-[#111111] bg-[#111111] text-white"
                        : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <label htmlFor="need-title-input" className="sr-only">
                  Prenda que hace falta
                </label>
                <input
                  id="need-title-input"
                  type="text"
                  maxLength={120}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder='Ej. "Chinos negros", "Tenis blancos piel"'
                  className="w-full rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-3 py-2 text-[13px] text-[#111111] placeholder:text-[#767676]/60 focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                aria-label="Subcategoría opcional"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                className="rounded-[8px] border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-2 text-[12px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              >
                <option value="">Subcategoría (opc.)</option>
                {subcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                {(Object.keys(PRIORITY_META) as PriorityLevel[]).map((lvl) => {
                  const active = priority === lvl;
                  const meta = PRIORITY_META[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setPriority(lvl)}
                      aria-label={meta.label}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: active ? "#FFFFFF" : meta.color,
                        }}
                      />
                      <span>
                        {lvl === "alta"
                          ? "Alta"
                          : lvl === "media"
                            ? "Media"
                            : "Baja"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-full bg-[#111111] px-4 py-2 text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Añadir</span>
              </button>
            </div>

            {errorMessage ? (
              <p role="alert" className="text-[11px] text-[#E5484D]">
                {errorMessage}
              </p>
            ) : null}
          </form>

          {/* Needs grouped by category */}
          {groupedNeeds.length === 0 ? (
            <p className="text-[12px] text-[#767676]">
              No hay huecos pendientes. Registra aquí prendas clave que
              necesitas buscar antes de ir de compras.
            </p>
          ) : (
            <div className="space-y-3">
              {groupedNeeds.map(({ category: cat, items }) => (
                <div key={cat.id} className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#767676]">
                    {cat.label}
                  </p>
                  <ul className="divide-y divide-[#EAEAEA] rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]/50">
                    {items.map((need) => {
                      const pMeta = PRIORITY_META[need.priority];
                      const linkedCount = refCountByNeedId.get(need.id) ?? 0;
                      const subLabel = need.subcategory
                        ? cat.subcategories.find(
                            (s) => s.id === need.subcategory
                          )?.label ?? need.subcategory
                        : null;

                      return (
                        <li
                          key={need.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                void onToggleFulfilled(
                                  need.id,
                                  !need.isFulfilled
                                )
                              }
                              aria-label={
                                need.isFulfilled
                                  ? `Marcar ${need.title} como pendiente`
                                  : `Marcar ${need.title} como cubierta`
                              }
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                need.isFulfilled
                                  ? "border-[#2B9A66] bg-[#2B9A66] text-white"
                                  : "border-[#EAEAEA] bg-white text-transparent hover:border-[#111111]"
                              }`}
                            >
                              <Check className="h-3 w-3" strokeWidth={2.5} />
                            </button>

                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: pMeta.color }}
                              title={pMeta.label}
                            />

                            <span
                              className={`truncate text-[13px] font-medium ${
                                need.isFulfilled
                                  ? "text-[#767676] line-through"
                                  : "text-[#111111]"
                              }`}
                            >
                              {need.title}
                            </span>

                            {subLabel ? (
                              <span className="hidden rounded-full border border-[#EAEAEA] bg-white px-2 py-0.5 text-[10px] text-[#767676] sm:inline">
                                {subLabel}
                              </span>
                            ) : null}

                            {linkedCount > 0 ? (
                              <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-[#767676]">
                                {linkedCount} ref.
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {!need.isFulfilled ? (
                              <button
                                type="button"
                                onClick={() => onCreateReferenceForNeed(need)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#EAEAEA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                              >
                                <Plus className="h-3 w-3" strokeWidth={2} />
                                <span>Referencia</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void onDeleteNeed(need.id)}
                              aria-label={`Eliminar necesidad ${need.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[#767676] transition-colors hover:bg-[#FDF2F2] hover:text-[#E5484D]"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {needs.length > pendingNeeds.length ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowFulfilled((prev) => !prev)}
                className="text-[11px] font-medium text-[#767676] underline-offset-4 hover:text-[#111111] hover:underline"
              >
                {showFulfilled
                  ? "Ocultar cubiertas"
                  : `Ver cubiertas (${needs.length - pendingNeeds.length})`}
              </button>
            </div>
          ) : null}
        </div>
      </details>
    </section>
  );
}
