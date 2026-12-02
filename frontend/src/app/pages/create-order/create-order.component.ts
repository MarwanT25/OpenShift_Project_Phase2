
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../core/order.service';

@Component({
  selector: 'app-create-order',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page">
      <div class="card">
        <a routerLink="/dashboard">Dashboard</a>
        <h1>Create New Order</h1>
        <p>Enter your package delivery information.</p>

        @if (error) {
          <p class="error">{{ error }}</p>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">

          <label>Pickup Location</label>
          <input
            type="text"
            formControlName="pickup_location"
            placeholder="Enter pickup address"
          />

          @if (invalid('pickup_location')) {
            <small>Pickup location is required.</small>
          }

          <label>Drop-off Location</label>
          <input
            type="text"
            formControlName="dropoff_location"
            placeholder="Enter delivery address"
          />

          @if (invalid('dropoff_location')) {
            <small>Drop-off location is required.</small>
          }

          <label>Package Details</label>
          <textarea
            formControlName="package_details"
            placeholder="Describe your package"
          ></textarea>

          @if (invalid('package_details')) {
            <small>Package details are required.</small>
          }

          <label>Delivery Time</label>
          <input
            type="datetime-local"
            formControlName="delivery_time"
            [min]="minDate"
          />

          @if (invalid('delivery_time')) {
            <small>Choose a valid delivery time.</small>
          }

          <button type="submit" [disabled]="loading">
            {{ loading ? 'Creating...' : 'Create Order' }}
          </button>
        </form>

        <p><a routerLink="/my-orders">View My Orders</a></p>
      </div>
    </div>
  `,
  styles: [`
    .page {
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 24px;
      background: #f4f6f9;
    }

    .card {
      width: 100%;
      max-width: 550px;
      background: white;
      padding: 30px;
      border-radius: 12px;
      box-shadow: 0 4px 18px #00000012;
    }

    h1 { margin-top: 0; }
    label { display: block; margin-top: 16px; font-weight: 600; }

    input, textarea {
      box-sizing: border-box;
      width: 100%;
      padding: 12px;
      margin-top: 7px;
      border: 1px solid #ccc;
      border-radius: 7px;
      font: inherit;
    }

    textarea { min-height: 100px; resize: vertical; }

    button {
      width: 100%;
      padding: 13px;
      margin-top: 22px;
      border: 0;
      border-radius: 7px;
      background: #2457a6;
      color: white;
      cursor: pointer;
    }

    button:disabled { opacity: .6; cursor: not-allowed; }
    small, .error { color: #c62828; }
    a { color: #2457a6; }
  `]
})
export class CreateOrderComponent {
  private fb = inject(FormBuilder);
  private orderService = inject(OrderService);
  private router = inject(Router);

  loading = false;
  error = '';

  minDate = this.getMinDate();

  form = this.fb.nonNullable.group({
    pickup_location: ['', [Validators.required, Validators.maxLength(255)]],
    dropoff_location: ['', [Validators.required, Validators.maxLength(255)]],
    package_details: ['', Validators.required],
    delivery_time: ['', Validators.required]
  });

  private getMinDate(): string {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  submit() {
    this.error = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;

    this.orderService.createOrder(this.form.getRawValue()).subscribe({
      next: (order) => {
        this.router.navigate(['/orders', order.id]);
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.error ?? 'Could not create order.';
      }
    });
  }
}
