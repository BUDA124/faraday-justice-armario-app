export type CategoryId = "superiores" | "inferiores" | "calzado" | "accesorios";

export type GarmentStatus = "disponible" | "lavanderia" | "prestada";

export type PriorityLevel = "alta" | "media" | "baja";

export type OccasionId = "oficina_uni" | "salir" | "lluvia" | "gimnasio";

export type DayKey =
  | "lunes"
  | "martes"
  | "miercoles"
  | "jueves"
  | "viernes"
  | "sabado"
  | "domingo";

export interface WardrobeItem {
  id: string;
  imageId: string;
  category: CategoryId;
  subcategory: string;
  status: GarmentStatus;
  loanedTo: string | null;
  occasions: string[];
  color: string | null;
  brand: string | null;
  size: string | null;
  store: string | null;
  purchasePrice: number | null;
  notes: string | null;
  purchasedFromRefId: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoredImage {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt?: unknown;
}

export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  occasions: string[];
  notes: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DayPlan {
  outfitId: string | null;
  itemIds: string[];
  note: string | null;
}

export interface WeeklyPlan {
  id: string;
  days: Record<DayKey, DayPlan>;
  updatedAt?: unknown;
}

export interface TripItem {
  itemId: string;
  packed: boolean;
}

export interface Trip {
  id: string;
  name: string;
  daysCount: number;
  items: TripItem[];
  status: "active" | "archived";
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShoppingNeed {
  id: string;
  category: CategoryId;
  subcategory: string | null;
  title: string;
  priority: PriorityLevel;
  isFulfilled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShoppingReference {
  id: string;
  imageId: string;
  category: CategoryId;
  subcategory: string;
  estimatedBudget: number;
  priority: PriorityLevel;
  searchNotes: string;
  needId: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}
