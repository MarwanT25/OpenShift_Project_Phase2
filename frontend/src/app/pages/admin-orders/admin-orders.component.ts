import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';
import { Courier, Order, OrderStatus } from '../../core/models';
import { StatusLabelPipe } from '../../core/status-label.pipe';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="header">
        <h1>Manage Orders</h1>
        <a routerLink="/dashboard">Dashboard</a>
      </div>

      <div class="filters">
        <button type="button"
                class="filter-btn"
                [class.active]="courierFilter() === 'all'"
                (click)="courierFilter.set('all')">
          All Orders ({{ orders().length }})
        </button>
        <button type="button"
                class="filter-btn"
                [class.active]="courierFilter() === 'unassigned'"
                (click)="courierFilter.set('unassigned')">
          Unassigned ({{ unassignedCount() }})
        </button>
        @for (c of couriers(); track c.id) {
          <button type="button"
                  class="filter-btn"
                  [class.active]="courierFilter() === c.id"
                  (click)="courierFilter.set(c.id)">
            {{ c.name }} ({{ countForCourier(c.id) }})
          </button>
        }
      </div>

      @if (loading()) { <p class="notice">Loading orders...</p> }
      @if (error()) { <p class="notice error">{{ error() }}</p> }
      @if (message()) { <p class="notice success">{{ message() }}</p> }

      @if (!loading() && filteredOrders().length === 0) {
        <p class="notice">No orders found for this view.</p>
      }

      @if (filteredOrders().length > 0) {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Customer</th><th>Pickup</th><th>Drop-off</th>
                <th>Delivery time</th><th>Status</th><th>Courier</th><th>Assign / Reassign</th><th>Update status</th><th></th>
              </tr>
            </thead>
            <tbody>
              @for (o of filteredOrders(); track o.id) {
                <tr>
                  <td>{{ o.id }}</td>
                  <td>{{ o.customer_name ?? ('User #' + o.user_id) }}</td>
                  <td>{{ o.pickup_location }}</td>
                  <td>{{ o.dropoff_location }}</td>
                  <td>{{ o.delivery_time }}</td>
                  <td><span class="status">{{ o.status | statusLabel }}</span></td>
                  <td>{{ o.courier_name ?? (o.courier_id ? '#' + o.courier_id : '—') }}</td>

                  <td class="cell">
                    <select #courierSel
                            [disabled]="!canAssign(o)"
                            (change)="onCourierChange(o.id, courierSel.value)">
                      <option value="" [selected]="!o.courier_id">Select courier</option>
                      @for (c of couriers(); track c.id) {
                        <option [value]="c.id" [selected]="c.id === o.courier_id">{{ c.name }}</option>
                      }
                    </select>
                    <button type="button"
                            [disabled]="!canSubmitAssign(o)"
                            (click)="assign(o)">
                      {{ o.courier_id ? 'Reassign' : 'Assign' }}
                    </button>
                  </td>

                  <td class="cell">
                    <select #statusSel>
                      @for (s of statuses; track s) {
                        <option [value]="s" [selected]="s === o.status">{{ s | statusLabel }}</option>
                      }
                    </select>
                    <button type="button" (click)="updateStatus(o, statusSel.value)">Update</button>
                  </td>

                  <td><button type="button" class="danger" (click)="remove(o)">Delete</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [`
    .page { min-height: 100vh; background: #f4f6f9; padding: 30px 18px; }
    .header { display: flex; justify-content: space-between; align-items: center; max-width: 1200px; margin: 0 auto 12px; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; max-width: 1200px; margin: 0 auto 16px; }
    .filter-btn { background: #e2e8f0; color: #1e293b; margin-left: 0; font-weight: 600; }
    .filter-btn.active { background: #2457a6; color: white; }
    .notice { max-width: 1200px; margin: 0 auto 12px; }
    .table-wrap { max-width: 1200px; margin: auto; overflow-x: auto; background: white; border-radius: 10px; box-shadow: 0 3px 12px #00000010; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; }
    .cell { white-space: nowrap; }
    select { padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px; }
    button { padding: 7px 10px; margin-left: 4px; border: 0; border-radius: 6px; background: #2457a6; color: white; cursor: pointer; }
    button:disabled { opacity: .5; cursor: not-allowed; }
    .danger { background: #c62828; }
    .status { color: #2457a6; font-weight: bold; }
    a { color: #2457a6; }
    .error { color: #c62828; }
    .success { color: #166534; }
  `]
})
export class AdminOrdersComponent implements OnInit {
  private orderService = inject(OrderService);

  statuses: OrderStatus[] = [
    'pending', 'assigned', 'accepted', 'declined',
    'picked_up', 'in_transit', 'delivered', 'cancelled',
  ];

  orders = signal<Order[]>([]);
  couriers = signal<Courier[]>([]);
  courierFilter = signal<'all' | 'unassigned' | number>('all');
  selectedCouriers = signal<Record<number, number | null>>({});
  loading = signal(true);
  error = signal('');
  message = signal('');

  unassignedCount = computed(() => this.orders().filter((o) => !o.courier_id).length);

  filteredOrders = computed(() => {
    const f = this.courierFilter();
    if (f === 'all') return this.orders();
    if (f === 'unassigned') return this.orders().filter((o) => !o.courier_id);
    return this.orders().filter((o) => o.courier_id === f);
  });

  ngOnInit() {
    this.loadCouriers();
    this.load();
  }

  countForCourier(courierId: number) {
    return this.orders().filter((o) => o.courier_id === courierId).length;
  }

  canAssign(o: Order) {
    return o.status !== 'delivered' && o.status !== 'cancelled';
  }

  onCourierChange(orderId: number, value: string) {
    const parsed = value ? Number(value) : null;
    this.selectedCouriers.update((prev) => ({ ...prev, [orderId]: parsed }));
  }

  private chosenCourierId(o: Order): number | null {
    const map = this.selectedCouriers();
    if (Object.prototype.hasOwnProperty.call(map, o.id)) {
      return map[o.id];
    }
    return o.courier_id;
  }

  canSubmitAssign(o: Order): boolean {
    if (!this.canAssign(o)) return false;
    const chosen = this.chosenCourierId(o);
    if (!chosen) return false;
    if (o.courier_id && chosen === o.courier_id && o.status !== 'declined') {
      return false;
    }
    return true;
  }

  load() {
    this.orderService.adminGetOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.selectedCouriers.set({});
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Could not load orders.');
        this.loading.set(false);
      },
    });
  }

  loadCouriers() {
    this.orderService.adminGetCouriers().subscribe({
      next: (c) => this.couriers.set(c),
      error: (err) => this.error.set(err.error?.error ?? 'Could not load couriers.'),
    });
  }

  assign(o: Order) {
    const courierId = this.chosenCourierId(o);
    if (!courierId) return;
    const label = o.courier_id ? 'reassigned' : 'assigned';
    this.act(this.orderService.adminAssignOrder(o.id, courierId), `Order #${o.id} ${label}.`);
  }

  updateStatus(o: Order, status: string) {
    this.act(this.orderService.adminUpdateStatus(o.id, status as OrderStatus), `Order #${o.id} updated.`);
  }

  remove(o: Order) {
    if (!confirm(`Delete order #${o.id}? This cannot be undone.`)) return;
    this.act(this.orderService.adminDeleteOrder(o.id), `Order #${o.id} deleted.`);
  }

  private act(request$: ReturnType<OrderService['adminDeleteOrder']>, okMessage: string) {
    this.error.set('');
    this.message.set('');
    request$.subscribe({
      next: () => { this.message.set(okMessage); this.load(); },
      error: (err) => { this.error.set(err.error?.error ?? 'Action failed.'); this.load(); },
    });
  }
}
