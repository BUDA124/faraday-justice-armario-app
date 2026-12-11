"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckSquare, Shirt } from "lucide-react";
import {
  GARMENT_STATUS_META,
  MENS_CATEGORIES,
  OCCASION_OPTIONS,
  getCategoryById,
} from "@/lib/constants/categories";
import { useWardrobe } from "@/hooks/useWardrobe";
import { useBatchSelection } from "@/hooks/useBatchSelection";
import type { CategoryId, GarmentStatus, WardrobeItem } from "@/types/models";
import {
  FilterChipsBar,
  type FilterChipItem,
} from "@/components/ui/FilterChipsBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { GarmentCard } from "@/components/wardrobe/GarmentCard";
import { GarmentDetailSheet } from "@/components/wardrobe/GarmentDetailSheet";
import { BatchActionBar } from "@/components/wardrobe/BatchActionBar";
import { useQuickAdd } from "@/components/layout/QuickAddContext";

export default function ArmarioPage() {
  const { openQuickAdd } = useQuickAdd();
  const {
    items,
    loading,
    error,
    updateItem,
    batchUpdateStatus,
    batchUpdateCategory,
    batchDelete,
  } = useWardrobe();

  const {
    selectionMode,
    selectedIds,
    selectedCount,
    activateWithItem,
    toggleSelectionMode,
    toggleItem,
    selectAll,
    exitSelectionMode,
    syncAvailableIds,
  } = useBatchSelection();

  const [activeCategory, setActiveCategory] = useState<"todas" | CategoryId>(
    "todas"
  );
  const [activeSubcategory, setActiveSubcategory] = useState<string>("todas");
  const [activeStatus, setActiveStatus] = useState<"todos" | GarmentStatus>(
    "todos"
  );
  const [activeOccasion, setActiveOccasion] = useState<string>("todas");
  const [detailItem, setDetailItem] = useState<WardrobeItem | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  useEffect(() => {
    syncAvailableIds(items.map((item) => item.id));
  }, [items, syncAvailableIds]);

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

  const statusChips: FilterChipItem[] = useMemo(
    () => [
      { id: "todos", label: "Cualquier estado" },
      ...(Object.keys(GARMENT_STATUS_META) as GarmentStatus[]).map((key) => ({
        id: key,
        label: GARMENT_STATUS_META[key].label,
        dotColor: GARMENT_STATUS_META[key].dotColor,
      })),
    ],
    []
  );

  const occasionChips: FilterChipItem[] = useMemo(
    () => [
      { id: "todas", label: "Todas las ocasiones" },
      ...OCCASION_OPTIONS.map((occ) => ({ id: occ.id, label: occ.label })),
    ],
    []
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeCategory !== "todas" && item.category !== activeCategory) {
        return false;
      }
      if (
        activeSubcategory !== "todas" &&
        item.subcategory !== activeSubcategory
      ) {
        return false;
      }
      if (activeStatus !== "todos" && item.status !== activeStatus) {
        return false;
      }
      if (
        activeOccasion !== "todas" &&
        !(item.occasions ?? []).includes(activeOccasion)
      ) {
        return false;
      }
      return true;
    });
  }, [items, activeCategory, activeSubcategory, activeStatus, activeOccasion]);

  const handleBatchStatus = async (
    status: GarmentStatus,
    loanedTo?: string | null
  ) => {
    setBatchError(null);
    try {
      await batchUpdateStatus(Array.from(selectedIds), status, loanedTo);
      exitSelectionMode();
    } catch (err) {
      setBatchError(
        err instanceof Error
          ? err.message
          : "No se pudo cambiar el estado en bloque."
      );
    }
  };

  const handleBatchCategory = async (
    category: CategoryId,
    subcategory: string
  ) => {
    setBatchError(null);
    try {
      await batchUpdateCategory(Array.from(selectedIds), category, subcategory);
      exitSelectionMode();
    } catch (err) {
      setBatchError(
        err instanceof Error
          ? err.message
          : "No se pudo reasignar la categoría en bloque."
      );
    }
  };

  const handleBatchDelete = async () => {
    setBatchError(null);
    try {
      const targets = items
        .filter((item) => selectedIds.has(item.id))
        .map((item) => ({ id: item.id, imageId: item.imageId }));
      await batchDelete(targets);
      exitSelectionMode();
    } catch (err) {
      setBatchError(
        err instanceof Error
          ? err.message
          : "No se pudieron eliminar las prendas seleccionadas."
      );
    }
  };

  const countLabel =
    filteredItems.length === items.length
      ? `${items.length} ${items.length === 1 ? "prenda" : "prendas"}`
      : `${filteredItems.length} de ${items.length} prendas`;

  return (
    <section
      aria-labelledby="armario-heading"
      className={`space-y-4 ${selectionMode ? "pb-24" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="armario-heading"
            className="text-[18px] font-semibold tracking-tight text-[#111111]"
          >
            Mi Armario
          </h1>
          <p className="text-[13px] text-[#767676]">
            {selectionMode
              ? "Toca las prendas para seleccionarlas en bloque"
              : "Mantén presionada una prenda para seleccionar varias"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="tabular-nums text-[12px] font-medium text-[#767676]">
            {countLabel}
          </span>
          {items.length > 0 ? (
            <button
              type="button"
              onClick={toggleSelectionMode}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                selectionMode
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]/60"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{selectionMode ? "Cancelar" : "Seleccionar"}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2 border-b border-[#EAEAEA] pb-3">
        <FilterChipsBar
          ariaLabel="Categorías de ropa"
          items={categoryChips}
          activeId={activeCategory}
          onSelect={(id) => {
            setActiveCategory(id as "todas" | CategoryId);
            setActiveSubcategory("todas");
          }}
        />

        {subcategoryChips.length > 0 ? (
          <FilterChipsBar
            ariaLabel="Subcategorías"
            items={subcategoryChips}
            activeId={activeSubcategory}
            onSelect={setActiveSubcategory}
          />
        ) : null}

        <FilterChipsBar
          ariaLabel="Estado de la prenda"
          items={statusChips}
          activeId={activeStatus}
          onSelect={(id) => setActiveStatus(id as "todos" | GarmentStatus)}
        />

        <FilterChipsBar
          ariaLabel="Ocasiones"
          items={occasionChips}
          activeId={activeOccasion}
          onSelect={setActiveOccasion}
        />
      </div>

      {error || batchError ? (
        <p
          role="alert"
          className="rounded-[10px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3.5 py-2.5 text-[12px] text-[#E5484D]"
        >
          {batchError ?? error}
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
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title={
            items.length === 0
              ? "Tu armario está listo para tus primeras prendas"
              : "No hay prendas con estos filtros"
          }
          description={
            items.length === 0
              ? "Sube fotos desde tu cámara o galería con recorte automático de fondo sobre tarjetas #F5F5F5."
              : "Prueba cambiando la categoría, subcategoría, estado u ocasión seleccionada."
          }
          actionLabel={items.length === 0 ? "Agregar prenda" : undefined}
          onAction={
            items.length === 0 ? () => openQuickAdd("armario") : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredItems.map((item, index) => (
            <GarmentCard
              key={item.id}
              item={item}
              selectionMode={selectionMode}
              selected={selectedIds.has(item.id)}
              priority={index < 2}
              deferRender={index >= 6}
              onOpenDetail={(target) => setDetailItem(target)}
              onLongPressSelect={activateWithItem}
              onToggleSelect={toggleItem}
            />
          ))}
        </div>
      )}

      {selectionMode ? (
        <BatchActionBar
          selectedCount={selectedCount}
          visibleCount={filteredItems.length}
          onSelectAllVisible={() =>
            selectAll(filteredItems.map((item) => item.id))
          }
          onExit={exitSelectionMode}
          onApplyStatus={handleBatchStatus}
          onApplyCategory={handleBatchCategory}
          onConfirmDelete={handleBatchDelete}
        />
      ) : null}

      <GarmentDetailSheet
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onSave={updateItem}
        onDelete={(target) =>
          batchDelete([{ id: target.id, imageId: target.imageId }])
        }
      />
    </section>
  );
}
