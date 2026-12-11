import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { WEEK_DAYS } from "@/lib/constants/categories";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  DEMO_CHANGE_EVENT,
  demoDeleteOutfit,
  demoDeleteTrip,
  demoGetWeeklyPlan,
  demoListOutfits,
  demoListTrips,
  demoPutOutfit,
  demoPutTrip,
  demoPutWeeklyPlan,
  demoUpdateOutfit,
  demoUpdateTrip,
} from "@/lib/storage/demoStore";
import type {
  DayKey,
  DayPlan,
  Outfit,
  Trip,
  TripItem,
  WeeklyPlan,
} from "@/types/models";

function cleanOptionalText(
  value?: string | null,
  maxLen = 1000
): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

export function createEmptyWeeklyDays(): Record<DayKey, DayPlan> {
  return {
    lunes: { outfitId: null, itemIds: [], note: null },
    martes: { outfitId: null, itemIds: [], note: null },
    miercoles: { outfitId: null, itemIds: [], note: null },
    jueves: { outfitId: null, itemIds: [], note: null },
    viernes: { outfitId: null, itemIds: [], note: null },
    sabado: { outfitId: null, itemIds: [], note: null },
    domingo: { outfitId: null, itemIds: [], note: null },
  };
}

function normalizeWeeklyDays(
  input?: Partial<Record<DayKey, Partial<DayPlan>>> | null
): Record<DayKey, DayPlan> {
  const base = createEmptyWeeklyDays();
  if (!input) return base;

  for (const { key } of WEEK_DAYS) {
    const raw = input[key];
    if (!raw) continue;
    base[key] = {
      outfitId: cleanOptionalText(raw.outfitId, 128),
      itemIds: Array.isArray(raw.itemIds)
        ? raw.itemIds.filter((id): id is string => typeof id === "string").slice(0, 30)
        : [],
      note: cleanOptionalText(raw.note, 240),
    };
  }
  return base;
}

// ============================================================================
// Outfits
// ============================================================================

export async function createOutfit(params: {
  uid: string | null;
  isDemoMode: boolean;
  name: string;
  itemIds: string[];
  occasions: string[];
  notes?: string | null;
}): Promise<Outfit> {
  const { uid, isDemoMode, name, itemIds, occasions, notes } = params;
  const cleanName = name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error("Escribe un nombre para el conjunto.");
  }
  const cleanItems = Array.from(new Set(itemIds)).slice(0, 30);
  const cleanOccasions = Array.from(new Set(occasions)).slice(0, 20);
  const cleanNotes = cleanOptionalText(notes, 1000);

  if (isDemoMode) {
    const now = Date.now();
    const outfit: Outfit = {
      id: `outfit_${crypto.randomUUID()}`,
      name: cleanName,
      itemIds: cleanItems,
      occasions: cleanOccasions,
      notes: cleanNotes,
      createdAt: now,
      updatedAt: now,
    };
    await demoPutOutfit(outfit);
    return outfit;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para guardar conjuntos.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const outfitRef = doc(collection(db, "users", uid, "outfits"));
  const payload: Outfit = {
    id: outfitRef.id,
    name: cleanName,
    itemIds: cleanItems,
    occasions: cleanOccasions,
    notes: cleanNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(outfitRef, payload);
  await batch.commit();
  return payload;
}

export async function updateOutfit(params: {
  uid: string | null;
  isDemoMode: boolean;
  outfitId: string;
  patch: {
    name: string;
    itemIds: string[];
    occasions: string[];
    notes?: string | null;
  };
}): Promise<void> {
  const { uid, isDemoMode, outfitId, patch } = params;
  const cleanName = patch.name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error("Escribe un nombre para el conjunto.");
  }
  const normalized = {
    name: cleanName,
    itemIds: Array.from(new Set(patch.itemIds)).slice(0, 30),
    occasions: Array.from(new Set(patch.occasions)).slice(0, 20),
    notes: cleanOptionalText(patch.notes, 1000),
  };

  if (isDemoMode) {
    await demoUpdateOutfit(outfitId, normalized);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para editar conjuntos.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await updateDoc(doc(db, "users", uid, "outfits", outfitId), {
    ...normalized,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteOutfit(params: {
  uid: string | null;
  isDemoMode: boolean;
  outfitId: string;
}): Promise<void> {
  const { uid, isDemoMode, outfitId } = params;

  if (isDemoMode) {
    await demoDeleteOutfit(outfitId);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para eliminar conjuntos.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await deleteDoc(doc(db, "users", uid, "outfits", outfitId));
}

export function subscribeOutfits(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (items: Outfit[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoListOutfits()
        .then((list) => {
          if (active) onData(list);
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando conjuntos locales.")
            );
          }
        });
    };

    refresh();
    window.addEventListener(DEMO_CHANGE_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(DEMO_CHANGE_EVENT, refresh);
    };
  }

  if (!uid) {
    onData([]);
    return () => {};
  }

  const db = getFirebaseDb();
  if (!db) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, "users", uid, "outfits"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Outfit[] = snapshot.docs.map((d) => {
        const data = d.data() as Outfit;
        return { ...data, id: data.id || d.id };
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

// ============================================================================
// Weekly Plan ("current") — strictly keys ['id', 'days', 'updatedAt']
// ============================================================================

export async function saveWeeklyPlanDays(params: {
  uid: string | null;
  isDemoMode: boolean;
  days: Record<DayKey, DayPlan>;
}): Promise<void> {
  const { uid, isDemoMode, days } = params;
  const cleanDays = normalizeWeeklyDays(days);

  if (isDemoMode) {
    await demoPutWeeklyPlan({
      id: "current",
      days: cleanDays,
      updatedAt: Date.now(),
    });
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para guardar el plan semanal.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await setDoc(doc(db, "users", uid, "weeklyPlans", "current"), {
    id: "current",
    days: cleanDays,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeCurrentWeeklyPlan(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (plan: WeeklyPlan) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoGetWeeklyPlan("current")
        .then((plan) => {
          if (!active) return;
          onData({
            id: "current",
            days: normalizeWeeklyDays(plan?.days),
            updatedAt: plan?.updatedAt,
          });
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando plan semanal local.")
            );
          }
        });
    };

    refresh();
    window.addEventListener(DEMO_CHANGE_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(DEMO_CHANGE_EVENT, refresh);
    };
  }

  if (!uid) {
    onData({ id: "current", days: createEmptyWeeklyDays() });
    return () => {};
  }

  const db = getFirebaseDb();
  if (!db) {
    onData({ id: "current", days: createEmptyWeeklyDays() });
    return () => {};
  }

  return onSnapshot(
    doc(db, "users", uid, "weeklyPlans", "current"),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({ id: "current", days: createEmptyWeeklyDays() });
        return;
      }
      const data = snapshot.data() as Partial<WeeklyPlan>;
      onData({
        id: "current",
        days: normalizeWeeklyDays(data.days),
        updatedAt: data.updatedAt,
      });
    },
    (err) => onError?.(err)
  );
}

// ============================================================================
// Trips ("Maleta de viaje")
// ============================================================================

function normalizeTripItems(items: TripItem[]): TripItem[] {
  const seen = new Set<string>();
  const out: TripItem[] = [];
  for (const entry of items) {
    if (!entry.itemId || seen.has(entry.itemId)) continue;
    seen.add(entry.itemId);
    out.push({ itemId: entry.itemId, packed: Boolean(entry.packed) });
    if (out.length >= 200) break;
  }
  return out;
}

export async function createTrip(params: {
  uid: string | null;
  isDemoMode: boolean;
  name: string;
  daysCount: number;
  items: TripItem[];
}): Promise<Trip> {
  const { uid, isDemoMode, name, daysCount, items } = params;
  const cleanName = name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error("Escribe un nombre para el viaje.");
  }
  const safeDays = Math.min(365, Math.max(1, Math.round(daysCount || 1)));
  const cleanItems = normalizeTripItems(items);

  if (isDemoMode) {
    const now = Date.now();
    const trip: Trip = {
      id: `trip_${crypto.randomUUID()}`,
      name: cleanName,
      daysCount: safeDays,
      items: cleanItems,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    await demoPutTrip(trip);
    return trip;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para crear viajes.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const tripRef = doc(collection(db, "users", uid, "trips"));
  const payload: Trip = {
    id: tripRef.id,
    name: cleanName,
    daysCount: safeDays,
    items: cleanItems,
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(tripRef, payload);
  await batch.commit();
  return payload;
}

export async function updateTrip(params: {
  uid: string | null;
  isDemoMode: boolean;
  tripId: string;
  patch: Partial<Pick<Trip, "name" | "daysCount" | "items" | "status">>;
}): Promise<void> {
  const { uid, isDemoMode, tripId, patch } = params;
  const cleanPatch: Record<string, unknown> = {};

  if (typeof patch.name === "string") {
    const cleanName = patch.name.trim().slice(0, 100);
    if (!cleanName) {
      throw new Error("El nombre del viaje no puede estar vacío.");
    }
    cleanPatch.name = cleanName;
  }
  if (typeof patch.daysCount === "number" && Number.isFinite(patch.daysCount)) {
    cleanPatch.daysCount = Math.min(
      365,
      Math.max(1, Math.round(patch.daysCount))
    );
  }
  if (Array.isArray(patch.items)) {
    cleanPatch.items = normalizeTripItems(patch.items);
  }
  if (patch.status === "active" || patch.status === "archived") {
    cleanPatch.status = patch.status;
  }

  if (isDemoMode) {
    await demoUpdateTrip(tripId, cleanPatch as Partial<Trip>);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para actualizar viajes.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await updateDoc(doc(db, "users", uid, "trips", tripId), {
    ...cleanPatch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTrip(params: {
  uid: string | null;
  isDemoMode: boolean;
  tripId: string;
}): Promise<void> {
  const { uid, isDemoMode, tripId } = params;

  if (isDemoMode) {
    await demoDeleteTrip(tripId);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para eliminar viajes.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await deleteDoc(doc(db, "users", uid, "trips", tripId));
}

export function subscribeTrips(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (items: Trip[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoListTrips()
        .then((list) => {
          if (active) onData(list);
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando viajes locales.")
            );
          }
        });
    };

    refresh();
    window.addEventListener(DEMO_CHANGE_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(DEMO_CHANGE_EVENT, refresh);
    };
  }

  if (!uid) {
    onData([]);
    return () => {};
  }

  const db = getFirebaseDb();
  if (!db) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, "users", uid, "trips"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Trip[] = snapshot.docs.map((d) => {
        const data = d.data() as Trip;
        return { ...data, id: data.id || d.id };
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}
