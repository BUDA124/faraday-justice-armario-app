import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { cacheStoredImage, evictCachedImage } from "@/lib/firebase/images";
import type { EncodedWebPImage } from "@/lib/image/processImage";
import {
  DEMO_CHANGE_EVENT,
  demoDeleteWardrobeItems,
  demoListWardrobeItems,
  demoPutImageAndWardrobeItem,
  demoUpdateWardrobeItems,
} from "@/lib/storage/demoStore";
import type {
  CategoryId,
  GarmentStatus,
  StoredImage,
  WardrobeItem,
} from "@/types/models";

export interface CreateWardrobeItemInput {
  uid: string | null;
  isDemoMode: boolean;
  image: EncodedWebPImage;
  category: CategoryId;
  subcategory: string;
  occasions: string[];
  color?: string | null;
  brand?: string | null;
  size?: string | null;
  purchasePrice?: number | null;
  notes?: string | null;
}

function cleanOptionalText(
  value?: string | null,
  maxLen = 500
): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

export interface UpdateWardrobeItemPatch {
  category: CategoryId;
  subcategory: string;
  status: GarmentStatus;
  loanedTo?: string | null;
  occasions: string[];
  color?: string | null;
  brand?: string | null;
  size?: string | null;
  store?: string | null;
  purchasePrice?: number | null;
  notes?: string | null;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function createWardrobeItemWithImage(
  input: CreateWardrobeItemInput
): Promise<WardrobeItem> {
  const {
    uid,
    isDemoMode,
    image,
    category,
    subcategory,
    occasions,
    color,
    brand,
    size,
    purchasePrice,
    notes,
  } = input;

  const safePrice =
    purchasePrice !== null &&
    purchasePrice !== undefined &&
    Number.isFinite(purchasePrice)
      ? Math.max(0, purchasePrice)
      : null;

  if (isDemoMode) {
    const now = Date.now();
    const imageId = `img_${crypto.randomUUID()}`;
    const itemId = `item_${crypto.randomUUID()}`;

    const storedImage: StoredImage = {
      id: imageId,
      dataUrl: image.dataUrl,
      width: image.width,
      height: image.height,
      sizeBytes: image.sizeBytes,
      createdAt: now,
    };

    const wardrobeItem: WardrobeItem = {
      id: itemId,
      imageId,
      category,
      subcategory,
      status: "disponible",
      loanedTo: null,
      occasions: occasions.slice(0, 20),
      color: cleanOptionalText(color),
      brand: cleanOptionalText(brand),
      size: cleanOptionalText(size),
      store: null,
      purchasePrice: safePrice,
      notes: cleanOptionalText(notes),
      purchasedFromRefId: null,
      createdAt: now,
      updatedAt: now,
    };

    cacheStoredImage(storedImage);
    await demoPutImageAndWardrobeItem(storedImage, wardrobeItem);
    return wardrobeItem;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para guardar prendas.");
  }

  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const imageRef = doc(collection(db, "users", uid, "images"));
  const itemRef = doc(collection(db, "users", uid, "wardrobeItems"));

  const batch = writeBatch(db);
  batch.set(imageRef, {
    id: imageRef.id,
    dataUrl: image.dataUrl,
    width: Math.round(image.width),
    height: Math.round(image.height),
    sizeBytes: Math.round(image.sizeBytes),
    createdAt: serverTimestamp(),
  });

  const itemPayload: WardrobeItem = {
    id: itemRef.id,
    imageId: imageRef.id,
    category,
    subcategory,
    status: "disponible",
    loanedTo: null,
    occasions: occasions.slice(0, 20),
    color: cleanOptionalText(color),
    brand: cleanOptionalText(brand),
    size: cleanOptionalText(size),
    store: null,
    purchasePrice: safePrice,
    notes: cleanOptionalText(notes),
    purchasedFromRefId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(itemRef, itemPayload);

  cacheStoredImage({
    id: imageRef.id,
    dataUrl: image.dataUrl,
    width: image.width,
    height: image.height,
    sizeBytes: image.sizeBytes,
  });

  await batch.commit();
  return itemPayload;
}

export function subscribeWardrobeItems(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (items: WardrobeItem[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoListWardrobeItems()
        .then((items) => {
          if (active) onData(items);
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando prendas locales.")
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
    collection(db, "users", uid, "wardrobeItems"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: WardrobeItem[] = snapshot.docs.map((d) => {
        const data = d.data() as WardrobeItem;
        return { ...data, id: data.id || d.id };
      });
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function updateWardrobeItem(params: {
  uid: string | null;
  isDemoMode: boolean;
  itemId: string;
  patch: UpdateWardrobeItemPatch;
}): Promise<void> {
  const { uid, isDemoMode, itemId, patch } = params;

  const safePrice =
    patch.purchasePrice !== null &&
    patch.purchasePrice !== undefined &&
    Number.isFinite(patch.purchasePrice)
      ? Math.max(0, patch.purchasePrice)
      : null;

  const normalized = {
    category: patch.category,
    subcategory: patch.subcategory.trim().slice(0, 60),
    status: patch.status,
    loanedTo:
      patch.status === "prestada"
        ? cleanOptionalText(patch.loanedTo, 500)
        : null,
    occasions: patch.occasions.slice(0, 20),
    color: cleanOptionalText(patch.color, 500),
    brand: cleanOptionalText(patch.brand, 500),
    size: cleanOptionalText(patch.size, 500),
    store: cleanOptionalText(patch.store, 500),
    purchasePrice: safePrice,
    notes: cleanOptionalText(patch.notes, 1000),
  };

  if (isDemoMode) {
    await demoUpdateWardrobeItems([itemId], normalized);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para editar prendas.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await updateDoc(doc(db, "users", uid, "wardrobeItems", itemId), {
    ...normalized,
    updatedAt: serverTimestamp(),
  });
}

export async function batchUpdateWardrobeStatus(params: {
  uid: string | null;
  isDemoMode: boolean;
  itemIds: string[];
  status: GarmentStatus;
  loanedTo?: string | null;
}): Promise<void> {
  const { uid, isDemoMode, itemIds, status, loanedTo } = params;
  if (itemIds.length === 0) return;

  const normalizedLoanedTo =
    status === "prestada" ? cleanOptionalText(loanedTo, 500) : null;

  if (isDemoMode) {
    await demoUpdateWardrobeItems(itemIds, {
      status,
      loanedTo: normalizedLoanedTo,
    });
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para actualizar prendas.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  for (const chunk of chunkArray(itemIds, 400)) {
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, "users", uid, "wardrobeItems", id), {
        status,
        loanedTo: normalizedLoanedTo,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

export async function batchUpdateWardrobeCategory(params: {
  uid: string | null;
  isDemoMode: boolean;
  itemIds: string[];
  category: CategoryId;
  subcategory: string;
}): Promise<void> {
  const { uid, isDemoMode, itemIds, category, subcategory } = params;
  if (itemIds.length === 0) return;

  const cleanSub = subcategory.trim().slice(0, 60);

  if (isDemoMode) {
    await demoUpdateWardrobeItems(itemIds, {
      category,
      subcategory: cleanSub,
    });
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para reasignar categorías.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  for (const chunk of chunkArray(itemIds, 400)) {
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, "users", uid, "wardrobeItems", id), {
        category,
        subcategory: cleanSub,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

export async function batchDeleteWardrobeItems(params: {
  uid: string | null;
  isDemoMode: boolean;
  items: Array<{ id: string; imageId: string }>;
}): Promise<void> {
  const { uid, isDemoMode, items } = params;
  if (items.length === 0) return;

  for (const target of items) {
    evictCachedImage(target.imageId);
  }

  if (isDemoMode) {
    await demoDeleteWardrobeItems(items);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para eliminar prendas.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  // 2 ops per item (wardrobeItem + image) -> 200 items = 400 ops (< 500 Firestore batch cap)
  for (const chunk of chunkArray(items, 200)) {
    const batch = writeBatch(db);
    for (const target of chunk) {
      batch.delete(doc(db, "users", uid, "wardrobeItems", target.id));
      batch.delete(doc(db, "users", uid, "images", target.imageId));
    }
    await batch.commit();
  }
}
