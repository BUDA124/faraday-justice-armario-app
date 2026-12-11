import {
  collection,
  deleteDoc,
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
  demoCompletePurchase,
  demoDeleteShoppingNeed,
  demoDeleteShoppingReference,
  demoListShoppingNeeds,
  demoListShoppingReferences,
  demoPutImageAndShoppingRef,
  demoPutShoppingNeed,
  demoUpdateShoppingNeed,
  demoUpdateShoppingReference,
} from "@/lib/storage/demoStore";
import type {
  CategoryId,
  PriorityLevel,
  ShoppingNeed,
  ShoppingReference,
  StoredImage,
  WardrobeItem,
} from "@/types/models";

function cleanOptionalText(
  value?: string | null,
  maxLen = 500
): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

export interface CreateShoppingReferenceInput {
  uid: string | null;
  isDemoMode: boolean;
  image: EncodedWebPImage;
  category: CategoryId;
  subcategory: string;
  estimatedBudget: number;
  priority: PriorityLevel;
  searchNotes: string;
  needId?: string | null;
}

export interface UpdateShoppingReferencePatch {
  category: CategoryId;
  subcategory: string;
  estimatedBudget: number;
  priority: PriorityLevel;
  searchNotes: string;
  needId?: string | null;
}

export interface CompletePurchaseInput {
  uid: string | null;
  isDemoMode: boolean;
  reference: ShoppingReference;
  replacementImage: EncodedWebPImage | null;
  realPrice: number | null;
  details: {
    category: CategoryId;
    subcategory: string;
    occasions: string[];
    color?: string | null;
    brand?: string | null;
    size?: string | null;
    store?: string | null;
    notes?: string | null;
  };
  fulfillNeedId: string | null;
}

export async function createShoppingReferenceWithImage(
  input: CreateShoppingReferenceInput
): Promise<ShoppingReference> {
  const {
    uid,
    isDemoMode,
    image,
    category,
    subcategory,
    estimatedBudget,
    priority,
    searchNotes,
    needId = null,
  } = input;

  const safeBudget = Number.isFinite(estimatedBudget)
    ? Math.max(0, estimatedBudget)
    : 0;
  const safeNotes = searchNotes.trim().slice(0, 1000);
  const safeSubcategory = subcategory.trim().slice(0, 60);

  if (isDemoMode) {
    const now = Date.now();
    const imageId = `img_${crypto.randomUUID()}`;
    const refId = `ref_${crypto.randomUUID()}`;

    const storedImage: StoredImage = {
      id: imageId,
      dataUrl: image.dataUrl,
      width: image.width,
      height: image.height,
      sizeBytes: image.sizeBytes,
      createdAt: now,
    };

    const reference: ShoppingReference = {
      id: refId,
      imageId,
      category,
      subcategory: safeSubcategory,
      estimatedBudget: safeBudget,
      priority,
      searchNotes: safeNotes,
      needId: needId ?? null,
      createdAt: now,
      updatedAt: now,
    };

    cacheStoredImage(storedImage);
    await demoPutImageAndShoppingRef(storedImage, reference);
    return reference;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para guardar referencias de compra.");
  }

  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const imageRef = doc(collection(db, "users", uid, "images"));
  const refDoc = doc(collection(db, "users", uid, "shoppingReferences"));

  const batch = writeBatch(db);
  batch.set(imageRef, {
    id: imageRef.id,
    dataUrl: image.dataUrl,
    width: Math.round(image.width),
    height: Math.round(image.height),
    sizeBytes: Math.round(image.sizeBytes),
    createdAt: serverTimestamp(),
  });

  const referencePayload: ShoppingReference = {
    id: refDoc.id,
    imageId: imageRef.id,
    category,
    subcategory: safeSubcategory,
    estimatedBudget: safeBudget,
    priority,
    searchNotes: safeNotes,
    needId: needId ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(refDoc, referencePayload);

  cacheStoredImage({
    id: imageRef.id,
    dataUrl: image.dataUrl,
    width: image.width,
    height: image.height,
    sizeBytes: image.sizeBytes,
  });

  await batch.commit();
  return referencePayload;
}

export async function updateShoppingReference(params: {
  uid: string | null;
  isDemoMode: boolean;
  refId: string;
  patch: UpdateShoppingReferencePatch;
}): Promise<void> {
  const { uid, isDemoMode, refId, patch } = params;
  const safeBudget = Number.isFinite(patch.estimatedBudget)
    ? Math.max(0, patch.estimatedBudget)
    : 0;
  const normalized = {
    category: patch.category,
    subcategory: patch.subcategory.trim().slice(0, 60),
    estimatedBudget: safeBudget,
    priority: patch.priority,
    searchNotes: patch.searchNotes.trim().slice(0, 1000),
    needId: cleanOptionalText(patch.needId, 128),
  };

  if (isDemoMode) {
    await demoUpdateShoppingReference(refId, normalized);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para editar referencias.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await updateDoc(doc(db, "users", uid, "shoppingReferences", refId), {
    ...normalized,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteShoppingReference(params: {
  uid: string | null;
  isDemoMode: boolean;
  refId: string;
  imageId: string;
}): Promise<void> {
  const { uid, isDemoMode, refId, imageId } = params;
  evictCachedImage(imageId);

  if (isDemoMode) {
    await demoDeleteShoppingReference(refId, imageId);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para eliminar referencias.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, "users", uid, "shoppingReferences", refId));
  batch.delete(doc(db, "users", uid, "images", imageId));
  await batch.commit();
}

export function subscribeShoppingReferences(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (items: ShoppingReference[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoListShoppingReferences()
        .then((items) => {
          if (active) onData(items);
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando compras locales.")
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
    collection(db, "users", uid, "shoppingReferences"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ShoppingReference[] = snapshot.docs.map((d) => {
        const data = d.data() as ShoppingReference;
        return { ...data, id: data.id || d.id };
      });
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

// ============================================================================
// Shopping Needs ("Qué me hace falta")
// ============================================================================

export async function createShoppingNeed(params: {
  uid: string | null;
  isDemoMode: boolean;
  category: CategoryId;
  subcategory?: string | null;
  title: string;
  priority: PriorityLevel;
}): Promise<ShoppingNeed> {
  const { uid, isDemoMode, category, subcategory, title, priority } = params;
  const cleanTitle = title.trim().slice(0, 120);
  if (!cleanTitle) {
    throw new Error("Escribe qué prenda te hace falta.");
  }
  const cleanSub = cleanOptionalText(subcategory, 60);

  if (isDemoMode) {
    const now = Date.now();
    const need: ShoppingNeed = {
      id: `need_${crypto.randomUUID()}`,
      category,
      subcategory: cleanSub,
      title: cleanTitle,
      priority,
      isFulfilled: false,
      createdAt: now,
      updatedAt: now,
    };
    await demoPutShoppingNeed(need);
    return need;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para agregar necesidades.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const needRef = doc(collection(db, "users", uid, "shoppingNeeds"));
  const payload: ShoppingNeed = {
    id: needRef.id,
    category,
    subcategory: cleanSub,
    title: cleanTitle,
    priority,
    isFulfilled: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(needRef, payload);
  await batch.commit();
  return payload;
}

export async function updateShoppingNeed(params: {
  uid: string | null;
  isDemoMode: boolean;
  needId: string;
  patch: Partial<Pick<ShoppingNeed, "isFulfilled" | "priority" | "title">>;
}): Promise<void> {
  const { uid, isDemoMode, needId, patch } = params;
  const cleanPatch: Record<string, unknown> = {};

  if (typeof patch.isFulfilled === "boolean") {
    cleanPatch.isFulfilled = patch.isFulfilled;
  }
  if (patch.priority) {
    cleanPatch.priority = patch.priority;
  }
  if (typeof patch.title === "string") {
    const t = patch.title.trim().slice(0, 120);
    if (t.length > 0) cleanPatch.title = t;
  }

  if (isDemoMode) {
    await demoUpdateShoppingNeed(needId, cleanPatch as Partial<ShoppingNeed>);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para actualizar necesidades.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await updateDoc(doc(db, "users", uid, "shoppingNeeds", needId), {
    ...cleanPatch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteShoppingNeed(params: {
  uid: string | null;
  isDemoMode: boolean;
  needId: string;
}): Promise<void> {
  const { uid, isDemoMode, needId } = params;

  if (isDemoMode) {
    await demoDeleteShoppingNeed(needId);
    return;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para eliminar necesidades.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  await deleteDoc(doc(db, "users", uid, "shoppingNeeds", needId));
}

export function subscribeShoppingNeeds(params: {
  uid: string | null;
  isDemoMode: boolean;
  onData: (items: ShoppingNeed[]) => void;
  onError?: (error: Error) => void;
}): () => void {
  const { uid, isDemoMode, onData, onError } = params;

  if (isDemoMode) {
    let active = true;
    const refresh = () => {
      demoListShoppingNeeds()
        .then((items) => {
          if (active) onData(items);
        })
        .catch((err) => {
          if (active) {
            onError?.(
              err instanceof Error
                ? err
                : new Error("Error cargando necesidades locales.")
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
    collection(db, "users", uid, "shoppingNeeds"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ShoppingNeed[] = snapshot.docs.map((d) => {
        const data = d.data() as ShoppingNeed;
        return { ...data, id: data.id || d.id };
      });
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

// ============================================================================
// Atomic Purchase Transition ("Lo compré" -> Mi Armario)
// ============================================================================

export async function completePurchase(
  input: CompletePurchaseInput
): Promise<WardrobeItem> {
  const {
    uid,
    isDemoMode,
    reference,
    replacementImage,
    realPrice,
    details,
    fulfillNeedId,
  } = input;

  const safePrice =
    realPrice !== null && Number.isFinite(realPrice)
      ? Math.max(0, realPrice)
      : null;

  const safeSubcategory = details.subcategory.trim().slice(0, 60);
  const safeOccasions = details.occasions.slice(0, 20);

  if (isDemoMode) {
    const now = Date.now();
    let nextImageId = reference.imageId;
    let newStoredImage: StoredImage | null = null;

    if (replacementImage) {
      nextImageId = `img_${crypto.randomUUID()}`;
      newStoredImage = {
        id: nextImageId,
        dataUrl: replacementImage.dataUrl,
        width: replacementImage.width,
        height: replacementImage.height,
        sizeBytes: replacementImage.sizeBytes,
        createdAt: now,
      };
      cacheStoredImage(newStoredImage);
      evictCachedImage(reference.imageId);
    }

    const wardrobeItem: WardrobeItem = {
      id: `item_${crypto.randomUUID()}`,
      imageId: nextImageId,
      category: details.category,
      subcategory: safeSubcategory,
      status: "disponible",
      loanedTo: null,
      occasions: safeOccasions,
      color: cleanOptionalText(details.color, 500),
      brand: cleanOptionalText(details.brand, 500),
      size: cleanOptionalText(details.size, 500),
      store: cleanOptionalText(details.store, 500),
      purchasePrice: safePrice,
      notes: cleanOptionalText(details.notes, 1000),
      purchasedFromRefId: reference.id,
      createdAt: now,
      updatedAt: now,
    };

    await demoCompletePurchase({
      reference,
      newWardrobeItem: wardrobeItem,
      newImage: newStoredImage,
      fulfillNeedId,
    });
    return wardrobeItem;
  }

  if (!uid) {
    throw new Error("Debes iniciar sesión para registrar la compra.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const batch = writeBatch(db);
  let nextImageId = reference.imageId;

  if (replacementImage) {
    const newImageRef = doc(collection(db, "users", uid, "images"));
    nextImageId = newImageRef.id;
    batch.set(newImageRef, {
      id: newImageRef.id,
      dataUrl: replacementImage.dataUrl,
      width: Math.round(replacementImage.width),
      height: Math.round(replacementImage.height),
      sizeBytes: Math.round(replacementImage.sizeBytes),
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, "users", uid, "images", reference.imageId));
    cacheStoredImage({
      id: newImageRef.id,
      dataUrl: replacementImage.dataUrl,
      width: replacementImage.width,
      height: replacementImage.height,
      sizeBytes: replacementImage.sizeBytes,
    });
    evictCachedImage(reference.imageId);
  }

  const itemRef = doc(collection(db, "users", uid, "wardrobeItems"));
  const wardrobePayload: WardrobeItem = {
    id: itemRef.id,
    imageId: nextImageId,
    category: details.category,
    subcategory: safeSubcategory,
    status: "disponible",
    loanedTo: null,
    occasions: safeOccasions,
    color: cleanOptionalText(details.color, 500),
    brand: cleanOptionalText(details.brand, 500),
    size: cleanOptionalText(details.size, 500),
    store: cleanOptionalText(details.store, 500),
    purchasePrice: safePrice,
    notes: cleanOptionalText(details.notes, 1000),
    purchasedFromRefId: reference.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(itemRef, wardrobePayload);
  batch.delete(doc(db, "users", uid, "shoppingReferences", reference.id));

  if (fulfillNeedId) {
    batch.update(doc(db, "users", uid, "shoppingNeeds", fulfillNeedId), {
      isFulfilled: true,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return wardrobePayload;
}
