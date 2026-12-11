"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  completePurchase,
  createShoppingNeed,
  deleteShoppingNeed,
  deleteShoppingReference,
  subscribeShoppingNeeds,
  subscribeShoppingReferences,
  updateShoppingNeed,
  updateShoppingReference,
  type CompletePurchaseInput,
  type UpdateShoppingReferencePatch,
} from "@/lib/firebase/shopping";
import type {
  CategoryId,
  PriorityLevel,
  ShoppingNeed,
  ShoppingReference,
} from "@/types/models";

export function useShopping() {
  const { user, isDemoMode } = useAuth();
  const uid = user?.uid ?? null;

  const [references, setReferences] = useState<ShoppingReference[]>([]);
  const [needs, setNeeds] = useState<ShoppingNeed[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);
  const [loadingNeeds, setLoadingNeeds] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingRefs(true);
    setError(null);
    const unsub = subscribeShoppingReferences({
      uid,
      isDemoMode,
      onData: (data) => {
        setReferences(data);
        setLoadingRefs(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingRefs(false);
      },
    });
    return () => unsub();
  }, [uid, isDemoMode]);

  useEffect(() => {
    setLoadingNeeds(true);
    const unsub = subscribeShoppingNeeds({
      uid,
      isDemoMode,
      onData: (data) => {
        setNeeds(data);
        setLoadingNeeds(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingNeeds(false);
      },
    });
    return () => unsub();
  }, [uid, isDemoMode]);

  const addNeed = useCallback(
    (input: {
      category: CategoryId;
      subcategory?: string | null;
      title: string;
      priority: PriorityLevel;
    }) => createShoppingNeed({ uid, isDemoMode, ...input }),
    [uid, isDemoMode]
  );

  const toggleNeedFulfilled = useCallback(
    (needId: string, isFulfilled: boolean) =>
      updateShoppingNeed({
        uid,
        isDemoMode,
        needId,
        patch: { isFulfilled },
      }),
    [uid, isDemoMode]
  );

  const removeNeed = useCallback(
    (needId: string) => deleteShoppingNeed({ uid, isDemoMode, needId }),
    [uid, isDemoMode]
  );

  const updateReference = useCallback(
    (refId: string, patch: UpdateShoppingReferencePatch) =>
      updateShoppingReference({ uid, isDemoMode, refId, patch }),
    [uid, isDemoMode]
  );

  const removeReference = useCallback(
    (refId: string, imageId: string) =>
      deleteShoppingReference({ uid, isDemoMode, refId, imageId }),
    [uid, isDemoMode]
  );

  const completeReferencePurchase = useCallback(
    (
      payload: Omit<CompletePurchaseInput, "uid" | "isDemoMode">
    ) => completePurchase({ uid, isDemoMode, ...payload }),
    [uid, isDemoMode]
  );

  return {
    references,
    needs,
    loading: loadingRefs || loadingNeeds,
    error,
    addNeed,
    toggleNeedFulfilled,
    removeNeed,
    updateReference,
    removeReference,
    completeReferencePurchase,
  };
}
