export interface CreateSuitcaseVariantInput {
  sku?: string;
  color: string;
  size: string;
  price: number;
  rating?: number;
  salesStatus?: boolean;
  popularity?: number;
  blocks?: string[];
  mainImage?: string | null;
  gallery?: string[];
  inStock?: number;
  reserved?: number;
}

export interface CreateSuitcaseModelDTO {
  title: string;
  brand: string;
  description?: string | null;
  category?: string | null;
  mainImage?: string | null;
  variants: CreateSuitcaseVariantInput[];
}

export interface UpdateSuitcaseModelDTO {
  title?: string;
  brand?: string;
  description?: string | null;
  category?: string | null;
  mainImage?: string | null;
}

export interface UpdateSuitcaseVariantDTO {
  sku?: string;
  price?: number;
  color?: string;
  size?: string;
  salesStatus?: boolean;
  popularity?: number;
  blocks?: string[];
  mainImage?: string | null;
  gallery?: string[];
  inStock?: number;
  reserved?: number;
}

export type GalleryPlanItem =
  | { type: 'url'; value: string }
  | { type: 'file'; index: number };

export interface AddSuitcaseVariantDTO extends CreateSuitcaseVariantInput {}

export type SuitcaseSortOption =
  | 'default'
  | 'price-low'
  | 'price-high'
  | 'popularity'
  | 'rating'
  | 'title-asc'
  | 'title-desc'
  | 'brand-asc';

export interface SuitcaseQueryDTO {
  page?: number;
  limit?: number;
  category?: string;
  brand?: string;
  color?: string;
  size?: string;
  search?: string;
  sort?: SuitcaseSortOption;
  minPrice?: number;
  maxPrice?: number;
  salesStatus?: boolean;
  onSale?: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedSuitcasesResult<T> {
  items: T[];
  meta: PaginationMeta;
}