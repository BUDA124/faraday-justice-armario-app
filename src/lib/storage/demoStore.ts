import type {
  Outfit,
  ShoppingNeed,
  ShoppingReference,
  StoredImage,
  Trip,
  WardrobeItem,
  WeeklyPlan,
} from "@/types/models";

const DB_NAME = "armario_demo_v1";
const DB_VERSION = 3;
const STORE_IMAGES = "images";
const STORE_WARDROBE = "wardrobeItems";
const STORE_SHOPPING = "shoppingReferences";
const STORE_NEEDS = "shoppingNeeds";
const STORE_OUTFITS = "outfits";
const STORE_WEEKLY = "weeklyPlans";
const STORE_TRIPS = "trips";
export const DEMO_CHANGE_EVENT = "armario-demo-change";

function openDemoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB no está disponible en este entorno."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        db.createObjectStore(STORE_IMAGES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_WARDROBE)) {
        db.createObjectStore(STORE_WARDROBE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SHOPPING)) {
        db.createObjectStore(STORE_SHOPPING, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_NEEDS)) {
        db.createObjectStore(STORE_NEEDS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_OUTFITS)) {
        db.createObjectStore(STORE_OUTFITS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_WEEKLY)) {
        db.createObjectStore(STORE_WEEKLY, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_TRIPS)) {
        db.createObjectStore(STORE_TRIPS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("No se pudo abrir IndexedDB."));
  });
}

function notifyDemoChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DEMO_CHANGE_EVENT));
  }
}

export async function demoPutImageAndWardrobeItem(
  image: StoredImage,
  item: WardrobeItem
): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_IMAGES, STORE_WARDROBE], "readwrite");
    tx.objectStore(STORE_IMAGES).put(image);
    tx.objectStore(STORE_WARDROBE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando prenda local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoPutImageAndShoppingRef(
  image: StoredImage,
  reference: ShoppingReference
): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_IMAGES, STORE_SHOPPING], "readwrite");
    tx.objectStore(STORE_IMAGES).put(image);
    tx.objectStore(STORE_SHOPPING).put(reference);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando referencia local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoGetImage(imageId: string): Promise<StoredImage | null> {
  const db = await openDemoDb();
  const result = await new Promise<StoredImage | null>((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, "readonly");
    const req = tx.objectStore(STORE_IMAGES).get(imageId);
    req.onsuccess = () =>
      resolve((req.result as StoredImage | undefined) ?? null);
    req.onerror = () =>
      reject(req.error ?? new Error("Error leyendo imagen local."));
  });
  db.close();
  return result;
}

export async function demoListWardrobeItems(): Promise<WardrobeItem[]> {
  const db = await openDemoDb();
  const items = await new Promise<WardrobeItem[]>((resolve, reject) => {
    const tx = db.transaction(STORE_WARDROBE, "readonly");
    const req = tx.objectStore(STORE_WARDROBE).getAll();
    req.onsuccess = () => resolve((req.result as WardrobeItem[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Error listando armario local."));
  });
  db.close();
  return items.sort(
    (a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)
  );
}

export async function demoUpdateWardrobeItems(
  ids: string[],
  patch: Partial<WardrobeItem>
): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDemoDb();
  const now = Date.now();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_WARDROBE, "readwrite");
    const store = tx.objectStore(STORE_WARDROBE);
    for (const id of ids) {
      const req = store.get(id);
      req.onsuccess = () => {
        const existing = req.result as WardrobeItem | undefined;
        if (!existing) return;
        store.put({
          ...existing,
          ...patch,
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: now,
        });
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error actualizando prendas locales."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoDeleteWardrobeItems(
  targets: Array<{ id: string; imageId: string }>
): Promise<void> {
  if (targets.length === 0) return;
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_WARDROBE, STORE_IMAGES], "readwrite");
    const wardrobeStore = tx.objectStore(STORE_WARDROBE);
    const imageStore = tx.objectStore(STORE_IMAGES);
    for (const target of targets) {
      wardrobeStore.delete(target.id);
      imageStore.delete(target.imageId);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error eliminando prendas locales."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoListShoppingReferences(): Promise<
  ShoppingReference[]
> {
  const db = await openDemoDb();
  const items = await new Promise<ShoppingReference[]>((resolve, reject) => {
    const tx = db.transaction(STORE_SHOPPING, "readonly");
    const req = tx.objectStore(STORE_SHOPPING).getAll();
    req.onsuccess = () => resolve((req.result as ShoppingReference[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Error listando compras locales."));
  });
  db.close();
  return items.sort(
    (a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)
  );
}

export async function demoUpdateShoppingReference(
  id: string,
  patch: Partial<ShoppingReference>
): Promise<void> {
  const db = await openDemoDb();
  const now = Date.now();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SHOPPING, "readwrite");
    const store = tx.objectStore(STORE_SHOPPING);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as ShoppingReference | undefined;
      if (!existing) return;
      store.put({
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error actualizando referencia local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoDeleteShoppingReference(
  id: string,
  imageId: string
): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_SHOPPING, STORE_IMAGES], "readwrite");
    tx.objectStore(STORE_SHOPPING).delete(id);
    tx.objectStore(STORE_IMAGES).delete(imageId);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error eliminando referencia local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoListShoppingNeeds(): Promise<ShoppingNeed[]> {
  const db = await openDemoDb();
  const items = await new Promise<ShoppingNeed[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NEEDS, "readonly");
    const req = tx.objectStore(STORE_NEEDS).getAll();
    req.onsuccess = () => resolve((req.result as ShoppingNeed[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Error listando necesidades locales."));
  });
  db.close();
  return items.sort(
    (a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)
  );
}

export async function demoPutShoppingNeed(need: ShoppingNeed): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NEEDS, "readwrite");
    tx.objectStore(STORE_NEEDS).put(need);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando necesidad local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoUpdateShoppingNeed(
  id: string,
  patch: Partial<ShoppingNeed>
): Promise<void> {
  const db = await openDemoDb();
  const now = Date.now();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NEEDS, "readwrite");
    const store = tx.objectStore(STORE_NEEDS);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as ShoppingNeed | undefined;
      if (!existing) return;
      store.put({
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error actualizando necesidad local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoDeleteShoppingNeed(id: string): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NEEDS, "readwrite");
    tx.objectStore(STORE_NEEDS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error eliminando necesidad local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoCompletePurchase(params: {
  reference: ShoppingReference;
  newWardrobeItem: WardrobeItem;
  newImage: StoredImage | null;
  fulfillNeedId: string | null;
}): Promise<void> {
  const { reference, newWardrobeItem, newImage, fulfillNeedId } = params;
  const db = await openDemoDb();
  const now = Date.now();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_WARDROBE, STORE_SHOPPING, STORE_IMAGES, STORE_NEEDS],
      "readwrite"
    );

    if (newImage) {
      const imageStore = tx.objectStore(STORE_IMAGES);
      imageStore.put(newImage);
      imageStore.delete(reference.imageId);
    }

    tx.objectStore(STORE_WARDROBE).put(newWardrobeItem);
    tx.objectStore(STORE_SHOPPING).delete(reference.id);

    if (fulfillNeedId) {
      const needStore = tx.objectStore(STORE_NEEDS);
      const req = needStore.get(fulfillNeedId);
      req.onsuccess = () => {
        const existing = req.result as ShoppingNeed | undefined;
        if (!existing) return;
        needStore.put({
          ...existing,
          isFulfilled: true,
          updatedAt: now,
        });
      };
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error completando compra local."));
  });

  db.close();
  notifyDemoChange();
}

export async function demoListOutfits(): Promise<Outfit[]> {
  const db = await openDemoDb();
  const items = await new Promise<Outfit[]>((resolve, reject) => {
    const tx = db.transaction(STORE_OUTFITS, "readonly");
    const req = tx.objectStore(STORE_OUTFITS).getAll();
    req.onsuccess = () => resolve((req.result as Outfit[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Error listando conjuntos locales."));
  });
  db.close();
  return items.sort(
    (a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)
  );
}

export async function demoPutOutfit(outfit: Outfit): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OUTFITS, "readwrite");
    tx.objectStore(STORE_OUTFITS).put(outfit);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando conjunto local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoUpdateOutfit(
  id: string,
  patch: Partial<Outfit>
): Promise<void> {
  const db = await openDemoDb();
  const now = Date.now();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OUTFITS, "readwrite");
    const store = tx.objectStore(STORE_OUTFITS);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as Outfit | undefined;
      if (!existing) return;
      store.put({
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error actualizando conjunto local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoDeleteOutfit(id: string): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OUTFITS, "readwrite");
    tx.objectStore(STORE_OUTFITS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error eliminando conjunto local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoGetWeeklyPlan(
  id = "current"
): Promise<WeeklyPlan | null> {
  const db = await openDemoDb();
  const plan = await new Promise<WeeklyPlan | null>((resolve, reject) => {
    const tx = db.transaction(STORE_WEEKLY, "readonly");
    const req = tx.objectStore(STORE_WEEKLY).get(id);
    req.onsuccess = () =>
      resolve((req.result as WeeklyPlan | undefined) ?? null);
    req.onerror = () =>
      reject(req.error ?? new Error("Error leyendo plan semanal local."));
  });
  db.close();
  return plan;
}

export async function demoPutWeeklyPlan(plan: WeeklyPlan): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_WEEKLY, "readwrite");
    tx.objectStore(STORE_WEEKLY).put(plan);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando plan semanal local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoListTrips(): Promise<Trip[]> {
  const db = await openDemoDb();
  const items = await new Promise<Trip[]>((resolve, reject) => {
    const tx = db.transaction(STORE_TRIPS, "readonly");
    const req = tx.objectStore(STORE_TRIPS).getAll();
    req.onsuccess = () => resolve((req.result as Trip[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Error listando viajes locales."));
  });
  db.close();
  return items.sort(
    (a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)
  );
}

export async function demoPutTrip(trip: Trip): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRIPS, "readwrite");
    tx.objectStore(STORE_TRIPS).put(trip);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error guardando viaje local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoUpdateTrip(
  id: string,
  patch: Partial<Trip>
): Promise<void> {
  const db = await openDemoDb();
  const now = Date.now();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRIPS, "readwrite");
    const store = tx.objectStore(STORE_TRIPS);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as Trip | undefined;
      if (!existing) return;
      store.put({
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error actualizando viaje local."));
  });
  db.close();
  notifyDemoChange();
}

export async function demoDeleteTrip(id: string): Promise<void> {
  const db = await openDemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRIPS, "readwrite");
    tx.objectStore(STORE_TRIPS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Error eliminando viaje local."));
  });
  db.close();
  notifyDemoChange();
}
