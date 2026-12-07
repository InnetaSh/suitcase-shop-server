export interface StockQuantityDTO {
  inStock: number;
  reserved: number;
  available: number;
}

export interface AdjustStockDTO {
  quantity: number;
}

export interface SetStockDTO {
  inStock: number;
  reserved?: number;
}