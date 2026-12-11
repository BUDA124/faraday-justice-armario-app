"use client";

import React, { createContext, useContext } from "react";
import type { CategoryId, PriorityLevel } from "@/types/models";
import type { QuickAddTarget } from "./QuickAddSheet";

export interface QuickAddPreset {
  needId?: string | null;
  category?: CategoryId;
  subcategory?: string | null;
  priority?: PriorityLevel;
}

interface QuickAddContextValue {
  openQuickAdd: (
    target?: QuickAddTarget | null,
    preset?: QuickAddPreset | null
  ) => void;
}

export const QuickAddContext = createContext<QuickAddContextValue>({
  openQuickAdd: () => {},
});

export function useQuickAdd() {
  return useContext(QuickAddContext);
}
