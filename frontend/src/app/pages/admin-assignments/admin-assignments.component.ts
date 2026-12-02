import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';
import { Courier, Order } from '../../core/models';
import { StatusLabelPipe } from '../../core/status-label.pipe';

@Component({
  selector: 'app-admin-assignments',
  standalone: true,
  imports: [RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="header">
        <h1>Assigned Orders to Courier</h1>
        <a routerLink="/dashboard">Dashboard</a>
      </div>

      @if (loading()) { <p class="notice">Loading courier assignments...</p> }
      @if (error()) { <p class="notice error">{{ error() }}</p> }
      @if (message()) { <p class="notice success">{{ message() }}</p> }

      @if (!loading() && unassignedOrders().length > 0) {
        <section class="section">
          <h2>Unassigned Orders ({{ unassignedOrders().length }})</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th><th>Customer</th><th>Pickup</th><th>Drop-off</th>
                  <th>Delivery time</th><th>Status</th><th>Assign Courier</th>
                </tr>
              </thead>
              <tbody>
                @for (o of unassignedOrders(); track o.id) {
                  <tr>
                    <td>{{ o.id }}</td>
                    <td>{{ o.customer_name ?? ('User #' + o.user_id) }}</td>
                    <td>{{ o.pickup_location }}</td>
                    <td>{{ o.dropoff_location }}</td>
                    <td>{{ o.delivery_time }}</td>
                    <td><span class="status">{{ o.status | statusLabel }}</span></td>
                    <td class="cell">
                      <select #assignSel
                              [disabled]="!canAssign(o)"
                              (change)="onCourierChange(o.id, assignSel.value)">
                        <option value="">Select courier</option>
                        @for (c of couriers(); track c.id) {
                          <option [value]="c.id">{{ c.name }}</option>
                        }
                      </select>
                      <button type="button"
                              [disabled]="!canSubmitAssign(o)"
                              (click)="assign(o)">
                        Assign
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (!loading()) {
        @for (c of couriers(); track c.id) {
          <section class="section">
            <div class="courier-header">
              <div>
                <h2>{{ c.name }}</h2>
                <p class="meta">
                  @if (c.email) { {{ c.email }} }
                  @if (c.phone) { · {{ c.phone }} }
                </p>
              </div>
              <span class="badge">{{ ordersForCourier(c.id).length }} assigned</span>
            </div>

            @if (ordersForCourier(c.id).length === 0) {
              <p class="empty-card">No orders currently assigned to {{ c.name }}.</p>
            } @else {
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th><th>Customer</th><th>Pickup</th><th>Drop-off</th>
                      <th>Delivery time</th><th>Status</th><th>Reassign to Courier</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (o of ordersForCourier(c.id); track o.id) {
                      <tr>
                        <td>{{ o.id }}</td>
                        <td>{{ o.customer_name ?? ('User #' + o.user_id) }}</td>
                        <td>{{ o.pickup_location }}</td>
                        <td>{{ o.dropoff_location }}</td>
                        <td>{{ o.delivery_time }}</td>
                        <td><span class="status">{{ o.status | statusLabel }}</span></td>
                        <td class="cell">
                          <select #reassignSel
                                  [disabled]="!canAssign(o)"
                                  (change)="onCourierChange(o.id, reassignSel.value)">
                            @for (target of couriers(); track target.id) {
                              <option [value]="target.id" [selected]="target.id === o.courier_id">
                                {{ target.name }}
                              </option>
                            }
                          </select>
                          <button type="button"
                                  [disabled]="!canSubmitAssign(o)"
                                  (click)="assign(o)">
                            Reassign
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }
      }
    </div>
  `,
  styles: [`
    .page { min-height: 100vh; background: #f4f6f9; padding: 30px 18px; }
    .header { display: flex; justify-content: space-between; align-items: center; max-width: 1200px; margin: 0 auto 20px; }
    .notice { max-width: 1200px; margin: 0 auto 12px; }
    .section { max-width: 1200px; margin: 0 auto 28px; }
    .courier-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .courier-header h2 { margin: 0; font-size: 19px; }
    .meta { margin: 4px 0 0; color: #64748b; font-size: 13px; }
    .badge { background: #e0e7ff; color: #1e3a8a; padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; }
    .empty-card { background: white; padding: 18px; border-radius: 10px; color: #64748b; box-shadow: 0 3px 12px #00000010; margin: 0; }
    .table-wrap { overflow-x: auto; background: white; border-radius: 10px; box-shadow: 0 3px 12px #00000010; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; }
    .cell { white-space: nowrap; }
    select { padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px; }
    button { padding: 7px 10px; margin-left: 4px; border: 0; border-radius: 6px; background: #2457a6; color: white; cursor: pointer; }
    button:disabled { opacity: .5; cursor: not-allowed; }
    .status { color: #2457a6; font-weight: bold; }
    a { color: #2457a6; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .error { color: #c62828; }
    .success { color: #166534; }
  `]
})
export class AdminAssignmentsComponent implements OnInit {
  private orderService = inject(OrderService);

  orders = signal<Order[]>([]);
  couriers = signal<Courier[]>([]);
  selectedCouriers = signal<Record<number, number | null>>({});
  loading = signal(true);
  error = signal('');
  message = signal('');

  unassignedOrders = computed(() =>
    this.orders().filter((o) => !o.courier_id && o.status !== 'cancelled' && o.status !== 'delivered')
  );

  ngOnInit() {
    this.loadCouriers();
    this.loadOrders();
  }

  ordersForCourier(courierId: number): Order[] {
    return this.orders().filter((o) => o.courier_id === courierId);
  }

  canAssign(o: Order): boolean {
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

  loadOrders() {
    this.orderService.adminGetOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.selectedCouriers.set({});
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Could not load courier assignments.');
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
    this.error.set('');
    this.message.set('');
    this.orderService.adminAssignOrder(o.id, courierId).subscribe({
      next: () => {
        this.message.set(`Order #${o.id} ${label} successfully.`);
        this.loadOrders();
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Could not update courier assignment.');
        this.loadOrders();
      },
    });
  }
}

