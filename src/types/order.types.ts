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
}

export interface UpdateOrderDataDTO extends Partial<Omit<CreateOrderDataDTO, 'items' | 'userId'>> {}

export interface CreateOrderDTO {
  shippingAddress: string;
  phone: string;
  items: {
    variantId: string;
    quantity: number;
  }[];
}