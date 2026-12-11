"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  batchDeleteWardrobeItems,
  batchUpdateWardrobeCategory,
  batchUpdateWardrobeStatus,
  subscribeWardrobeItems,
  updateWardrobeItem,
  type UpdateWardrobeItemPatch,
} from "@/lib/firebase/wardrobe";
import type { CategoryId, GarmentStatus, WardrobeItem } from "@/types/models";

export function useWardrobe() {
  const { user, isDemoMode } = useAuth();
  const uid = user?.uid ?? null;

  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeWardrobeItems({
      uid,
      isDemoMode,
      onData: (data) => {
        setItems(data);
        setLoading(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoading(false);
      },
    });
    return () => unsub();
  }, [uid, isDemoMode]);

  const updateItem = useCallback(
    (itemId: string, patch: UpdateWardrobeItemPatch) =>
      updateWardrobeItem({ uid, isDemoMode, itemId, patch }),
    [uid, isDemoMode]
  );

  const batchUpdateStatus = useCallback(
    (itemIds: string[], status: GarmentStatus, loanedTo?: string | null) =>
      batchUpdateWardrobeStatus({ uid, isDemoMode, itemIds, status, loanedTo }),
    [uid, isDemoMode]
  );

  const batchUpdateCategory = useCallback(
    (itemIds: string[], category: CategoryId, subcategory: string) =>
      batchUpdateWardrobeCategory({
        uid,
        isDemoMode,
        itemIds,
        category,
        subcategory,
      }),
    [uid, isDemoMode]
  );

  const batchDelete = useCallback(
    (targets: Array<{ id: string; imageId: string }>) =>
      batchDeleteWardrobeItems({ uid, isDemoMode, items: targets }),
    [uid, isDemoMode]
  );

  return {
    items,
    loading,
    error,
    updateItem,
    batchUpdateStatus,
    batchUpdateCategory,
    batchDelete,
  };
}
