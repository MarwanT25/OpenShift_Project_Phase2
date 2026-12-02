import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';
import { CourierOrderStatus, Order } from '../../core/models';
import { StatusLabelPipe } from '../../core/status-label.pipe';

// What the courier can do next, based on the current status.
const NEXT_STATUS: Partial<Record<string, { status: CourierOrderStatus; label: string }>> = {
  accepted: { status: 'picked_up', label: 'Mark as Picked Up' },
  picked_up: { status: 'in_transit', label: 'Mark as In Transit' },
  in_transit: { status: 'delivered', label: 'Mark as Delivered' },
};

@Component({
  selector: 'app-courier-orders',
  standalone: true,
  imports: [RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="content">
        <div class="header">
          <h1>Assigned Orders</h1>
          <a routerLink="/dashboard">Dashboard</a>
        </div>

        @if (loading()) { <p>Loading orders...</p> }
        @if (error()) { <p class="error">{{ error() }}</p> }
        @if (message()) { <p class="success">{{ message() }}</p> }

        @if (!loading() && orders().length === 0) {
          <div class="empty"><h2>No assigned orders</h2><p>Orders assigned to you will appear here.</p></div>
        }

        <div class="orders">
          @for (order of orders(); track order.id) {
            <div class="order-card">
              <h3>Order #{{ order.id }}</h3>
              <p><strong>Pickup:</strong> {{ order.pickup_location }}</p>
              <p><strong>Drop-off:</strong> {{ order.dropoff_location }}</p>
              <p><strong>Package:</strong> {{ order.package_details }}</p>
              <p><strong>Delivery time:</strong> {{ order.delivery_time }}</p>
              @if (order.customer_name) {
                <p><strong>Customer:</strong> {{ order.customer_name }}
                  @if (order.customer_phone) { ({{ order.customer_phone }}) }</p>
              }
              <p><strong>Status:</strong> <span class="status">{{ order.status | statusLabel }}</span></p>

              <div class="actions">
                @if (order.status === 'assigned') {
                  <button class="accept" [disabled]="busyId() === order.id" (click)="accept(order)">Accept</button>
                  <button class="decline" [disabled]="busyId() === order.id" (click)="decline(order)">Decline</button>
                }
                @if (next(order); as n) {
                  <button class="accept" [disabled]="busyId() === order.id" (click)="advance(order, n.status)">
                    {{ n.label }}
                  </button>
                }
              </div>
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
    .orders { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; }
    .order-card, .empty { background: white; padding: 22px; border-radius: 10px; box-shadow: 0 3px 12px #00000010; }
    .status { color: #2457a6; font-weight: bold; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    button { padding: 10px 14px; border: 0; border-radius: 7px; color: white; cursor: pointer; }
    button:disabled { opacity: .6; cursor: not-allowed; }
    .accept { background: #2457a6; }
    .decline { background: #c62828; }
    a { color: #2457a6; }
    .error { color: #c62828; }
    .success { color: #166534; }
  `]
})
export class CourierOrdersComponent implements OnInit {
  private orderService = inject(OrderService);

  orders = signal<Order[]>([]);
  loading = signal(true);
  error = signal('');
  message = signal('');
  busyId = signal<number | null>(null);

  ngOnInit() { this.load(); }

  next(order: Order) { return NEXT_STATUS[order.status]; }

  load() {
    this.orderService.getAssignedOrders().subscribe({
      next: (orders) => { this.orders.set(orders); this.loading.set(false); },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Could not load assigned orders.');
        this.loading.set(false);
      },
    });
  }

  accept(order: Order) { this.run(order, this.orderService.acceptOrder(order.id), 'Order accepted.'); }
  decline(order: Order) {
    if (!confirm('Decline this order?')) return;
    this.run(order, this.orderService.declineOrder(order.id), 'Order declined.');
  }
  advance(order: Order, status: CourierOrderStatus) {
    this.run(order, this.orderService.updateOrderStatus(order.id, status), `Order marked as ${status.replace(/_/g, ' ')}.`);
  }

  private run(order: Order, request$: ReturnType<OrderService['acceptOrder']>, okMessage: string) {
    this.error.set('');
    this.message.set('');
    this.busyId.set(order.id);
    request$.subscribe({
      next: () => { this.busyId.set(null); this.message.set(okMessage); this.load(); },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err.error?.error ?? 'Action failed.');
        this.load();
      },
    });
  }
}