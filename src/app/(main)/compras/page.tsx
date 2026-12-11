"use client";

import React, { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CheckCircle2, ShoppingBag, Store } from "lucide-react";
import {
  MENS_CATEGORIES,
  PRIORITY_META,
  getCategoryById,
} from "@/lib/constants/categories";
import { useShopping } from "@/hooks/useShopping";
import type {
  CategoryId,
  PriorityLevel,
  ShoppingNeed,
  ShoppingReference,
} from "@/types/models";
import {
  FilterChipsBar,
  type FilterChipItem,
} from "@/components/ui/FilterChipsBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { useQuickAdd } from "@/components/layout/QuickAddContext";
import { BudgetSummary } from "@/components/shopping/BudgetSummary";
import { NeedsSection } from "@/components/shopping/NeedsSection";
import {
  ReferenceCard,
  getShoppingSubcategoryLabel,
} from "@/components/shopping/ReferenceCard";
import { ReferenceDetailModal } from "@/components/shopping/ReferenceDetailModal";

const BoughtTransitionModal = dynamic(
  () =>
    import("@/components/shopping/BoughtTransitionModal").then(
      (mod) => mod.BoughtTransitionModal
    ),
  { ssr: false }
);

export default function ComprasPage() {
  const { openQuickAdd } = useQuickAdd();
  const {
    references,
    needs,
    loading,
    error,
    addNeed,
    toggleNeedFulfilled,
    removeNeed,
    updateReference,
    removeReference,
    completeReferencePurchase,
  } = useShopping();

  const [storeMode, setStoreMode] = useState(false);
  const [needsCollapsed, setNeedsCollapsed] = useState(false);
  const [onlyHighPriority, setOnlyHighPriority] = useState(false);
  const [activeCategory, setActiveCategory] = useState<"todas" | CategoryId>(
    "todas"
  );
  const [activeSubcategory, setActiveSubcategory] = useState<string>("todas");
  const [activePriority, setActivePriority] = useState<"todas" | PriorityLevel>(
    "todas"
  );

  const [detailReference, setDetailReference] =
    useState<ShoppingReference | null>(null);
  const [boughtReference, setBoughtReference] =
    useState<ShoppingReference | null>(null);
  const [purchaseSuccessLabel, setPurchaseSuccessLabel] = useState<
    string | null
  >(null);

  const needsById = useMemo(() => {
    const map = new Map<string, ShoppingNeed>();
    for (const need of needs) {
      map.set(need.id, need);
    }
    return map;
  }, [needs]);

  const categoryChips: FilterChipItem[] = useMemo(
    () => [
      { id: "todas", label: "Todo" },
      ...MENS_CATEGORIES.map((cat) => ({ id: cat.id, label: cat.label })),
    ],
    []
  );

  const subcategoryChips: FilterChipItem[] = useMemo(() => {
    if (activeCategory === "todas") return [];
    const cat = getCategoryById(activeCategory);
    if (!cat) return [];
    return [
      { id: "todas", label: "Todas" },
      ...cat.subcategories.map((sub) => ({ id: sub.id, label: sub.label })),
    ];
  }, [activeCategory]);

  const priorityChips: FilterChipItem[] = useMemo(
    () => [
      { id: "todas", label: "Todas las prioridades" },
      ...(Object.keys(PRIORITY_META) as PriorityLevel[]).map((level) => ({
        id: level,
        label: PRIORITY_META[level].label,
        dotColor: PRIORITY_META[level].color,
      })),
    ],
    []
  );

  const filteredReferences = useMemo(() => {
    return references.filter((ref) => {
      if (activeCategory !== "todas" && ref.category !== activeCategory) {
        return false;
      }
      if (
        activeSubcategory !== "todas" &&
        ref.subcategory !== activeSubcategory
      ) {
        return false;
      }
      if (activePriority !== "todas" && ref.priority !== activePriority) {
        return false;
      }
      return true;
    });
  }, [references, activeCategory, activeSubcategory, activePriority]);

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
    []
  );

  const formatCurrency = useCallback(
    (amount: number) => currencyFormatter.format(amount),
    [currencyFormatter]
  );

  const handleToggleStoreMode = () => {
    setStoreMode((prev) => {
      const next = !prev;
      setNeedsCollapsed(next);
      return next;
    });
  };

  const handleToggleHighPriority = (next: boolean) => {
    setOnlyHighPriority(next);
    if (next) {
      setActivePriority("alta");
    } else if (activePriority === "alta") {
      setActivePriority("todas");
    }
  };

  const handleCreateReferenceForNeed = (need: ShoppingNeed) => {
    openQuickAdd("compras", {
      needId: need.id,
      category: need.category,
      subcategory: need.subcategory,
      priority: need.priority,
    });
  };

  const linkedNeedForBought = boughtReference?.needId
    ? (needsById.get(boughtReference.needId) ?? null)
    : null;

  return (
    <section aria-labelledby="compras-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="compras-heading"
            className="text-[18px] font-semibold tracking-tight text-[#111111]"
          >
            Compras
          </h1>
          <p className="text-[13px] text-[#767676]">
            {storeMode
              ? "Vista rápida en tienda · consulta qué buscar por categoría"
              : "Tablero visual de necesidades, referencias y presupuesto"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="tabular-nums text-[12px] font-medium text-[#767676]">
            {filteredReferences.length}{" "}
            {filteredReferences.length === 1 ? "referencia" : "referencias"}
          </span>

          <button
            type="button"
            aria-pressed={storeMode}
            onClick={handleToggleStoreMode}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              storeMode
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]/60"
            }`}
          >
            <Store className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Vista en tienda</span>
          </button>
        </div>
      </div>

      {purchaseSuccessLabel ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#2B9A66]/30 bg-[#F2FBF6] px-3.5 py-2.5 text-[12px] text-[#111111]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[#2B9A66]"
              strokeWidth={2}
            />
            <span>
              <strong>{purchaseSuccessLabel}</strong> se movió a Mi Armario y se
              eliminó de Compras.
            </span>
          </div>
          <Link
            href="/armario"
            className="font-semibold text-[#2B9A66] underline-offset-4 hover:underline"
          >
            Ver en Mi Armario
          </Link>
        </div>
      ) : null}

      <BudgetSummary
        references={references}
        onlyHighPriority={onlyHighPriority}
        onToggleHighPriority={handleToggleHighPriority}
        formatCurrency={formatCurrency}
      />

      <NeedsSection
        needs={needs}
        references={references}
        collapsed={needsCollapsed}
        onToggleCollapsed={setNeedsCollapsed}
        onAddNeed={addNeed}
        onToggleFulfilled={toggleNeedFulfilled}
        onDeleteNeed={removeNeed}
        onCreateReferenceForNeed={handleCreateReferenceForNeed}
      />

      <div className="space-y-2 border-b border-[#EAEAEA] pb-3">
        <FilterChipsBar
          ariaLabel="Categorías de compras"
          items={categoryChips}
          activeId={activeCategory}
          onSelect={(id) => {
            setActiveCategory(id as "todas" | CategoryId);
            setActiveSubcategory("todas");
          }}
        />
        {subcategoryChips.length > 0 ? (
          <FilterChipsBar
            ariaLabel="Subcategorías de compras"
            items={subcategoryChips}
            activeId={activeSubcategory}
            onSelect={setActiveSubcategory}
          />
        ) : null}
        <FilterChipsBar
          ariaLabel="Prioridades"
          items={priorityChips}
          activeId={activePriority}
          onSelect={(id) => {
            const next = id as "todas" | PriorityLevel;
            setActivePriority(next);
            setOnlyHighPriority(next === "alta");
          }}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-[10px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3.5 py-2.5 text-[12px] text-[#E5484D]"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="aspect-[3/4] animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5]"
            />
          ))}
        </div>
      ) : filteredReferences.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={
            references.length === 0
              ? "Tu tablero de referencias está vacío"
              : "No hay referencias con estos filtros"
          }
          description={
            references.length === 0
              ? "Guarda capturas de catálogo o fotos en tienda con presupuesto estimado y notas. Cuando compres algo, pulsa 'Lo compré' para pasarlo a Mi Armario."
              : "Prueba ajustando la categoría, subcategoría o prioridad seleccionada."
          }
          actionLabel={
            references.length === 0
              ? "Agregar referencia de compra"
              : undefined
          }
          onAction={
            references.length === 0 ? () => openQuickAdd("compras") : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredReferences.map((ref, index) => (
            <ReferenceCard
              key={ref.id}
              reference={ref}
              linkedNeed={ref.needId ? (needsById.get(ref.needId) ?? null) : null}
              priority={index < 2}
              deferRender={index >= 6}
              formatCurrency={formatCurrency}
              onOpenDetail={setDetailReference}
              onMarkBought={setBoughtReference}
            />
          ))}
        </div>
      )}

      <ReferenceDetailModal
        reference={detailReference}
        needs={needs}
        onClose={() => setDetailReference(null)}
        onSave={updateReference}
        onDelete={(target) => removeReference(target.id, target.imageId)}
        onStartBought={(target) => setBoughtReference(target)}
      />

      <BoughtTransitionModal
        reference={boughtReference}
        linkedNeed={linkedNeedForBought}
        formatCurrency={formatCurrency}
        onClose={() => setBoughtReference(null)}
        onConfirmPurchase={async (payload) => {
          await completeReferencePurchase(payload);
          const subLabel = getShoppingSubcategoryLabel(
            payload.details.category,
            payload.details.subcategory
          );
          setPurchaseSuccessLabel(subLabel);
        }}
      />
    </section>
  );
}
