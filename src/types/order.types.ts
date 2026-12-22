export interface CreateOrderDataDTO {
  userId: string;
  shippingAddress: string;
  phone: string;
  items: {
    variantId: string;
    quantity: number;
    price: number;
  }[];
  totalPrice: number;
  subtotal: number;
  discount: number;
  shippingCost: number;
}

export interface UpdateOrderDataDTO extends Partial<Omit<CreateOrderDataDTO, 'items' | 'userId'>> { }

export interface UpdateOrderContactDTO {
  shippingAddress?: string;
  phone?: string;
}

export interface CreateOrderDTO {
  shippingAddress: string;
  phone: string;
  items: {
    variantId: string;
    quantity: number;
  }[];
}