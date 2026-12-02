
import {
  Component,
  inject,
  OnInit,
  ChangeDetectorRef
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';
import { Order } from '../../core/models';
import { StatusLabelPipe } from '../../core/status-label.pipe';

@Component({
  selector: 'app-order-details',
  standalone: true,
  imports: [RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="card">
        <a routerLink="/my-orders">Back to My Orders</a>

        @if (loading) {
          <p>Loading order...</p>
        }

        @if (error) {
          <p class="error">{{ error }}</p>
        }

        @if (order) {
          <h1>Order #{{ order.id }}</h1>

          <p><strong>Pickup Location:</strong> {{ order.pickup_location }}</p>
          <p><strong>Drop-off Location:</strong> {{ order.dropoff_location }}</p>
          <p><strong>Package Details:</strong> {{ order.package_details }}</p>
          <p><strong>Delivery Time:</strong> {{ order.delivery_time }}</p>
          <p><strong>Status:</strong> {{ order.status | statusLabel }}</p>
         @if (order.courier_id) {
  <p><strong>Courier:</strong> {{ order.courier_name ?? ('#' + order.courier_id) }}</p>
  @if (order.courier_phone) {
    <p><strong>Courier Phone:</strong> {{ order.courier_phone }}</p>
  }
} @else {
  <p><strong>Courier:</strong> Not assigned yet</p>
}

          @if (order.status === 'pending') {
            <button
              type="button"
              (click)="cancelOrder()"
              [disabled]="cancelling"
            >
              {{ cancelling ? 'Cancelling...' : 'Cancel Order' }}
            </button>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .page { min-height: 100vh; background: #f4f6f9; padding: 30px 18px; }
    .card { max-width: 650px; margin: auto; background: white; padding: 28px; border-radius: 10px; }
    button { padding: 12px 18px; background: #c62828; color: white; border: 0; border-radius: 7px; cursor: pointer; }
    button:disabled { opacity: .6; }
    a { color: #2457a6; }
    .error { color: #c62828; }
  `]
})
export class OrderDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private orderService = inject(OrderService);
  private cdr = inject(ChangeDetectorRef);

  order: Order | null = null;
  loading = true;
  cancelling = false;
  error = '';

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.error = 'Invalid order ID.';
      this.loading = false;
      return;
    }

    this.loadOrder(id);
  }

 loadOrder(id: number) {
  this.orderService.getOrderDetails(id).subscribe({
    next: (order) => {
      this.order = order;
      this.loading = false;
      this.cdr.detectChanges();
    },
    error: (err) => {
      this.error = err.error?.error ?? 'Could not load order.';
      this.loading = false;
      this.cdr.detectChanges();
    }
  });
}

  cancelOrder() {
    if (!this.order || this.order.status !== 'pending') {
      return;
    }

    const confirmed = confirm('Are you sure you want to cancel this order?');

    if (!confirmed) {
      return;
    }

    this.cancelling = true;
    this.error = '';

    this.orderService.cancelOrder(this.order.id).subscribe({
      next: () => {
        this.loadOrder(this.order!.id);
        this.cancelling = false;
      },
      error: (err) => {
        this.error = err.error?.error ?? 'Could not cancel order.';
        this.cancelling = false;
      }
    });
  }
}
