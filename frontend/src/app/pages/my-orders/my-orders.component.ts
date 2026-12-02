
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';
import { Order } from '../../core/models';
import { StatusLabelPipe } from '../../core/status-label.pipe';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="content">
        <div class="header">
          <h1>My Orders</h1>
          <a routerLink="/create-order">+ Create New Order</a>
        </div>

        @if (loading) {
          <p>Loading orders...</p>
        }

        @if (error) {
          <p class="error">{{ error }}</p>
        }

        @if (!loading && orders.length === 0) {
          <div class="empty">
            <h2>No orders yet</h2>
            <p>You haven't created any delivery orders.</p>
            <a routerLink="/create-order">Create your first order</a>
          </div>
        }

        <div class="orders">
          @for (order of orders; track order.id) {
            <div class="order-card">
              <h3>Order #{{ order.id }}</h3>

              <p><strong>Pickup:</strong> {{ order.pickup_location }}</p>
              <p><strong>Drop-off:</strong> {{ order.dropoff_location }}</p>
              <p><strong>Delivery:</strong> {{ order.delivery_time }}</p>
              <p><strong>Status:</strong>
                <span class="status">{{ order.status | statusLabel }}</span>
              </p>

              <a [routerLink]="['/orders', order.id]">
                View Details
              </a>
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { min-height: 100vh; background: #f4f6f9; padding: 30px 18px; }
    .content { max-width: 900px; margin: auto; }
    .header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .orders { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
    .order-card, .empty { background: white; padding: 22px; border-radius: 10px; box-shadow: 0 3px 12px #00000010; }
    .status { color: #2457a6; font-weight: bold; }
    a { color: #2457a6; }
    .error { color: #c62828; }
  `]
})
export class MyOrdersComponent implements OnInit {
  private orderService = inject(OrderService);
  private cdr = inject(ChangeDetectorRef);

  orders: Order[] = [];
  loading = true;
  error = '';

ngOnInit() {
  this.orderService.getMyOrders().subscribe({
    next: (orders) => {
      this.orders = orders;
      this.loading = false;
      this.cdr.detectChanges();
    },
    error: (err) => {
      this.error = err.error?.error ?? 'Could not load orders.';
      this.loading = false;
      this.cdr.detectChanges();
    }
  });
}
}
