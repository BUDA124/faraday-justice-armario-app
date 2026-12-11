"use client";

import React, { useState } from "react";
import { Shirt } from "lucide-react";
import { usePlanner } from "@/hooks/usePlanner";
import { useWardrobe } from "@/hooks/useWardrobe";
import { EmptyState } from "@/components/ui/EmptyState";
import { useQuickAdd } from "@/components/layout/QuickAddContext";
import { WeeklyBoard } from "@/components/planner/WeeklyBoard";
import { TripList } from "@/components/planner/TripList";
import { OccasionQuickView } from "@/components/planner/OccasionQuickView";

type PlannerTab = "semana" | "maleta" | "ocasiones";

const PLANNER_TABS: Array<{ id: PlannerTab; label: string }> = [
  { id: "semana", label: "Outfits de la semana" },
  { id: "maleta", label: "Maleta de viaje" },
  { id: "ocasiones", label: "Por ocasión" },
];

export default function PlanificadorPage() {
  const { openQuickAdd } = useQuickAdd();
  const { items: wardrobeItems, loading: loadingWardrobe } = useWardrobe();
  const {
    outfits,
    weeklyPlan,
    trips,
    loading: loadingPlanner,
    error,
    addOutfit,
    editOutfit,
    removeOutfit,
    updateDayPlan,
    resetWeek,
    addTrip,
    editTrip,
    toggleTripItemPacked,
    setAllTripItemsPacked,
    removeTrip,
  } = usePlanner();

  const [activeTab, setActiveTab] = useState<PlannerTab>("semana");

  const isLoading = loadingWardrobe || loadingPlanner;

  return (
    <section aria-labelledby="planificador-heading" className="space-y-4">
      <div>
        <h1
          id="planificador-heading"
          className="text-[18px] font-semibold tracking-tight text-[#111111]"
        >
          Planificador
        </h1>
        <p className="text-[13px] text-[#767676]">
          Ahorra tiempo al vestirse cada día o empacar para viajar
        </p>
      </div>

      {/* Accessible single-row scrollable tablist */}
      <div
        role="tablist"
        aria-label="Herramientas del planificador"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-[#EAEAEA] pb-3"
      >
        {PLANNER_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`planner-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`relative shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                isSelected
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[#EAEAEA] bg-[#F5F5F5] text-[#767676] hover:text-[#111111]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-[10px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3.5 py-2.5 text-[12px] text-[#E5484D]"
        >
          {error}
        </p>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-40 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5]"
            />
          ))}
        </div>
      ) : wardrobeItems.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="Agrega prendas a Mi Armario para planificar"
          description="El planificador toma las prendas que ya posees para armar tus outfits de Lunes a Domingo, preparar maletas y filtrar por ocasión."
          actionLabel="Agregar primera prenda"
          onAction={() => openQuickAdd("armario")}
        />
      ) : (
        <>
          <div
            role="tabpanel"
            aria-labelledby="planner-tab-semana"
            hidden={activeTab !== "semana"}
          >
            {activeTab === "semana" ? (
              <WeeklyBoard
                weeklyPlan={weeklyPlan}
                outfits={outfits}
                wardrobeItems={wardrobeItems}
                onSaveDayPlan={updateDayPlan}
                onResetWeek={resetWeek}
                onCreateOutfit={addOutfit}
                onUpdateOutfit={editOutfit}
                onDeleteOutfit={removeOutfit}
              />
            ) : null}
          </div>

          <div
            role="tabpanel"
            aria-labelledby="planner-tab-maleta"
            hidden={activeTab !== "maleta"}
          >
            {activeTab === "maleta" ? (
              <TripList
                trips={trips}
                outfits={outfits}
                wardrobeItems={wardrobeItems}
                onCreateTrip={addTrip}
                onEditTrip={editTrip}
                onTogglePacked={toggleTripItemPacked}
                onSetAllPacked={setAllTripItemsPacked}
                onDeleteTrip={removeTrip}
              />
            ) : null}
          </div>

          <div
            role="tabpanel"
            aria-labelledby="planner-tab-ocasiones"
            hidden={activeTab !== "ocasiones"}
          >
            {activeTab === "ocasiones" ? (
              <OccasionQuickView
                wardrobeItems={wardrobeItems}
                outfits={outfits}
                onAssignOutfitToDay={updateDayPlan}
              />
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
