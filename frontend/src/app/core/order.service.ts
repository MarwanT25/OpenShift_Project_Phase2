
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from './api.config';
import { Order, CreateOrderRequest, CourierOrderStatus, Courier, OrderStatus } from './models';


@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private http = inject(HttpClient);

  createOrder(data: CreateOrderRequest) {
    return this.http.post<Order>(
      `${API_URL}/orders`,
      data
    );
  }

  getMyOrders() {
    return this.http.get<Order[]>(
      `${API_URL}/orders/my-orders`
    );
  }

  getOrderDetails(id: number) {
    return this.http.get<Order>(
      `${API_URL}/orders/${id}`
    );
  }

  cancelOrder(id: number) {
    return this.http.patch<{
      message: string;
      order_id: number;
      status: string;
    }
    >(
      `${API_URL}/orders/${id}/cancel`,
      {}
    );
  }
  // Get orders assigned to the logged-in courier
getAssignedOrders() {
  return this.http.get<Order[]>(
    `${API_URL}/courier/orders`
  );
}

// Accept an assigned order
acceptOrder(id: number) {
  return this.http.patch(
    `${API_URL}/courier/orders/${id}/accept`,
    {}
  );
}

// Decline an assigned order
declineOrder(id: number) {
  return this.http.patch(
    `${API_URL}/courier/orders/${id}/decline`,
    {}
  );
}

// Update order delivery status
updateOrderStatus(id: number, status: CourierOrderStatus) {
  return this.http.patch(
    `${API_URL}/courier/orders/${id}/status`,
    { status }
  );
}

  // ---------- Admin ----------
  adminGetOrders() {
    return this.http.get<Order[]>(`${API_URL}/admin/orders`);
  }

  adminGetCouriers() {
    return this.http.get<Courier[]>(`${API_URL}/admin/couriers`);
  }

  adminGetCourierOrders(courierId: number) {
    return this.http.get<Order[]>(`${API_URL}/admin/couriers/${courierId}/orders`);
  }

  adminUpdateStatus(id: number, status: OrderStatus) {
    return this.http.patch(`${API_URL}/admin/orders/${id}/status`, { status });
  }

  adminAssignOrder(id: number, courierId: number) {
    return this.http.patch(`${API_URL}/admin/orders/${id}/assign`, { courier_id: courierId });
  }

  adminDeleteOrder(id: number) {
    return this.http.delete(`${API_URL}/admin/orders/${id}`);
  }

  
}
