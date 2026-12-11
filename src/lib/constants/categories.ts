import type {
  CategoryId,
  DayKey,
  GarmentStatus,
  OccasionId,
  PriorityLevel,
} from "@/types/models";

export interface SubcategoryOption {
  id: string;
  label: string;
}

export interface CategoryOption {
  id: CategoryId;
  label: string;
  subcategories: SubcategoryOption[];
}

export const MENS_CATEGORIES: CategoryOption[] = [
  {
    id: "superiores",
    label: "Superiores",
    subcategories: [
      { id: "camisetas", label: "Camisetas" },
      { id: "polos", label: "Polos" },
      { id: "camisas", label: "Camisas" },
      { id: "sudaderas", label: "Sudaderas / Hoodies" },
      { id: "jackets", label: "Jackets / Abrigos" },
    ],
  },
  {
    id: "inferiores",
    label: "Inferiores",
    subcategories: [
      { id: "jeans", label: "Jeans" },
      { id: "pantalones", label: "Pantalones" },
      { id: "joggers", label: "Joggers / Deportivos" },
      { id: "shorts", label: "Shorts" },
    ],
  },
  {
    id: "calzado",
    label: "Calzado",
    subcategories: [
      { id: "tenis_casuales", label: "Tenis casuales" },
      { id: "tenis_deportivos", label: "Tenis deportivos" },
      { id: "zapatos_formales", label: "Zapatos formales" },
      { id: "botas", label: "Botas" },
      { id: "sandalias", label: "Sandalias" },
    ],
  },
  {
    id: "accesorios",
    label: "Accesorios",
    subcategories: [
      { id: "gorras", label: "Gorras" },
      { id: "relojes", label: "Relojes" },
      { id: "cinturones", label: "Cinturones" },
      { id: "lentes", label: "Lentes" },
      { id: "mochilas", label: "Mochilas / Bolsos" },
    ],
  },
];

export const OCCASION_OPTIONS: Array<{ id: OccasionId; label: string }> = [
  { id: "oficina_uni", label: "Oficina / Universidad" },
  { id: "salir", label: "Salir" },
  { id: "lluvia", label: "Lluvia" },
  { id: "gimnasio", label: "Gimnasio" },
];

export const GARMENT_STATUS_META: Record<
  GarmentStatus,
  { label: string; dotColor: string; textColor: string }
> = {
  disponible: {
    label: "Disponible",
    dotColor: "#2B9A66",
    textColor: "#2B9A66",
  },
  lavanderia: {
    label: "En lavandería",
    dotColor: "#F5A623",
    textColor: "#B7791F",
  },
  prestada: {
    label: "Prestada",
    dotColor: "#767676",
    textColor: "#767676",
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; color: string; bgTint: string }
> = {
  alta: {
    label: "Prioridad Alta",
    color: "#E5484D",
    bgTint: "#FDF2F2",
  },
  media: {
    label: "Prioridad Media",
    color: "#F5A623",
    bgTint: "#FEF8EC",
  },
  baja: {
    label: "Prioridad Baja",
    color: "#767676",
    bgTint: "#F5F5F5",
  },
};

export const WEEK_DAYS: Array<{ key: DayKey; label: string; shortLabel: string }> = [
  { key: "lunes", label: "Lunes", shortLabel: "Lun" },
  { key: "martes", label: "Martes", shortLabel: "Mar" },
  { key: "miercoles", label: "Miércoles", shortLabel: "Mié" },
  { key: "jueves", label: "Jueves", shortLabel: "Jue" },
  { key: "viernes", label: "Viernes", shortLabel: "Vie" },
  { key: "sabado", label: "Sábado", shortLabel: "Sáb" },
  { key: "domingo", label: "Domingo", shortLabel: "Dom" },
];

export function getCategoryById(categoryId: CategoryId): CategoryOption | undefined {
  return MENS_CATEGORIES.find((cat) => cat.id === categoryId);
}
