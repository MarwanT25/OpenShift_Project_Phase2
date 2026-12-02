export type Role = 'user' | 'courier' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export type OrderStatus =
  | 'pending'
  | 'assigned'
  | 'accepted'
  | 'declined'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export type CourierOrderStatus =
  | 'picked_up'
  | 'in_transit'
  | 'delivered';
export interface Order {
  id: number;
  user_id: number;
  courier_id: number | null;
  pickup_location: string;
  dropoff_location: string;
  package_details: string;
  delivery_time: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
   customer_name?: string | null;
  customer_phone?: string | null;
  courier_name?: string | null;
  courier_phone?: string | null;
}
export interface Courier {
  id: number;
  name: string;
  email?: string;
  phone?: string;
}

export interface CreateOrderRequest {
  pickup_location: string;
  dropoff_location: string;
  package_details: string;
  delivery_time: string;
}
