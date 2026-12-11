import { doc, getDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { demoGetImage } from "@/lib/storage/demoStore";
import type { StoredImage } from "@/types/models";

const imageCache = new Map<string, StoredImage>();
const inFlightRequests = new Map<string, Promise<StoredImage | null>>();

export function cacheStoredImage(image: StoredImage): void {
  imageCache.set(image.id, image);
}

export function getCachedStoredImage(imageId: string): StoredImage | null {
  return imageCache.get(imageId) ?? null;
}

export function evictCachedImage(imageId: string): void {
  imageCache.delete(imageId);
  inFlightRequests.delete(imageId);
}

export async function getStoredImage(params: {
  uid: string | null;
  isDemoMode: boolean;
  imageId: string;
}): Promise<StoredImage | null> {
  const { uid, isDemoMode, imageId } = params;
  const cached = imageCache.get(imageId);
  if (cached) {
    return cached;
  }

  const cacheKey = `${isDemoMode ? "demo" : uid ?? "anon"}:${imageId}`;
  const existingRequest = inFlightRequests.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const loadPromise = (async (): Promise<StoredImage | null> => {
    if (isDemoMode) {
      const localImg = await demoGetImage(imageId);
      if (localImg) {
        imageCache.set(imageId, localImg);
      }
      return localImg;
    }

    if (!uid) {
      return null;
    }

    const db = getFirebaseDb();
    if (!db) {
      return null;
    }

    const snap = await getDoc(doc(db, "users", uid, "images", imageId));
    if (!snap.exists()) {
      return null;
    }

    const data = snap.data() as StoredImage;
    const loaded: StoredImage = {
      ...data,
      id: data.id || snap.id,
    };
    imageCache.set(imageId, loaded);
    return loaded;
  })();

  inFlightRequests.set(cacheKey, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}
