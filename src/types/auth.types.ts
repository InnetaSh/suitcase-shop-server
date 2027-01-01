export interface RegisterUserDTO {
  email: string;
  password: string;
  fullName?: string;
  role?: 'ADMIN' | 'CUSTOMER';
}

export interface LoginUserDTO {
  email: string;
  password: string;
}

export interface UpdateUserDTO {
  fullName?: string | null;
  email?: string;
  shippingAddress?: string | null;
  phone?: string | null;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}
