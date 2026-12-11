"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  createEmptyWeeklyDays,
  createOutfit,
  createTrip,
  deleteOutfit,
  deleteTrip,
  saveWeeklyPlanDays,
  subscribeCurrentWeeklyPlan,
  subscribeOutfits,
  subscribeTrips,
  updateOutfit,
  updateTrip,
} from "@/lib/firebase/planner";
import type {
  DayKey,
  DayPlan,
  Outfit,
  Trip,
  TripItem,
  WeeklyPlan,
} from "@/types/models";

export function usePlanner() {
  const { user, isDemoMode } = useAuth();
  const uid = user?.uid ?? null;

  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan>({
    id: "current",
    days: createEmptyWeeklyDays(),
  });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loadingOutfits, setLoadingOutfits] = useState(true);
  const [loadingWeekly, setLoadingWeekly] = useState(true);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingOutfits(true);
    setError(null);
    return subscribeOutfits({
      uid,
      isDemoMode,
      onData: (data) => {
        setOutfits(data);
        setLoadingOutfits(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingOutfits(false);
      },
    });
  }, [uid, isDemoMode]);

  useEffect(() => {
    setLoadingWeekly(true);
    return subscribeCurrentWeeklyPlan({
      uid,
      isDemoMode,
      onData: (plan) => {
        setWeeklyPlan(plan);
        setLoadingWeekly(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingWeekly(false);
      },
    });
  }, [uid, isDemoMode]);

  useEffect(() => {
    setLoadingTrips(true);
    return subscribeTrips({
      uid,
      isDemoMode,
      onData: (data) => {
        setTrips(data);
        setLoadingTrips(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingTrips(false);
      },
    });
  }, [uid, isDemoMode]);

  const addOutfit = useCallback(
    (input: {
      name: string;
      itemIds: string[];
      occasions: string[];
      notes?: string | null;
    }) => createOutfit({ uid, isDemoMode, ...input }),
    [uid, isDemoMode]
  );

  const editOutfit = useCallback(
    (
      outfitId: string,
      patch: {
        name: string;
        itemIds: string[];
        occasions: string[];
        notes?: string | null;
      }
    ) => updateOutfit({ uid, isDemoMode, outfitId, patch }),
    [uid, isDemoMode]
  );

  const removeOutfit = useCallback(
    (outfitId: string) => deleteOutfit({ uid, isDemoMode, outfitId }),
    [uid, isDemoMode]
  );

  const updateDayPlan = useCallback(
    (dayKey: DayKey, dayPlan: DayPlan) => {
      const nextDays = {
        ...weeklyPlan.days,
        [dayKey]: dayPlan,
      };
      return saveWeeklyPlanDays({ uid, isDemoMode, days: nextDays });
    },
    [uid, isDemoMode, weeklyPlan.days]
  );

  const resetWeek = useCallback(
    () =>
      saveWeeklyPlanDays({
        uid,
        isDemoMode,
        days: createEmptyWeeklyDays(),
      }),
    [uid, isDemoMode]
  );

  const addTrip = useCallback(
    (input: { name: string; daysCount: number; items: TripItem[] }) =>
      createTrip({ uid, isDemoMode, ...input }),
    [uid, isDemoMode]
  );

  const editTrip = useCallback(
    (
      tripId: string,
      patch: Partial<Pick<Trip, "name" | "daysCount" | "items" | "status">>
    ) => updateTrip({ uid, isDemoMode, tripId, patch }),
    [uid, isDemoMode]
  );

  const toggleTripItemPacked = useCallback(
    (trip: Trip, itemId: string) => {
      const nextItems = trip.items.map((entry) =>
        entry.itemId === itemId ? { ...entry, packed: !entry.packed } : entry
      );
      return updateTrip({
        uid,
        isDemoMode,
        tripId: trip.id,
        patch: { items: nextItems },
      });
    },
    [uid, isDemoMode]
  );

  const setAllTripItemsPacked = useCallback(
    (trip: Trip, packed: boolean) => {
      const nextItems = trip.items.map((entry) => ({ ...entry, packed }));
      return updateTrip({
        uid,
        isDemoMode,
        tripId: trip.id,
        patch: { items: nextItems },
      });
    },
    [uid, isDemoMode]
  );

  const setTripStatus = useCallback(
    (tripId: string, status: "active" | "archived") =>
      updateTrip({ uid, isDemoMode, tripId, patch: { status } }),
    [uid, isDemoMode]
  );

  const removeTrip = useCallback(
    (tripId: string) => deleteTrip({ uid, isDemoMode, tripId }),
    [uid, isDemoMode]
  );

  return {
    outfits,
    weeklyPlan,
    trips,
    loading: loadingOutfits || loadingWeekly || loadingTrips,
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
    setTripStatus,
    removeTrip,
  };
}
