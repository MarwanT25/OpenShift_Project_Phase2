import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="auth-page">
      <div class="card">
        <h1>Dashboard</h1>
        @if (auth.user(); as u) {
          <p>Welcome, <strong>{{ u.name }}</strong></p>
          <p>Role: <strong>{{ u.role }}</strong></p>

          <nav class="links">
            @if (u.role === 'user') {
              <a routerLink="/create-order">Create Order</a>
              <a routerLink="/my-orders">My Orders</a>
            }
            @if (u.role === 'courier') {
              <a routerLink="/courier/orders">Assigned Orders</a>
            }
            @if (u.role === 'admin') {
              <a routerLink="/admin/orders">Manage Orders</a>
              <a routerLink="/admin/assignments">Assigned Orders to Courier</a>
            }
          </nav>
        }
        <button type="button" (click)="auth.logout()">Logout</button>
      </div>
    </div>
  `,
  styles: [`
    .links { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
    .links a { display: block; padding: 10px; text-align: center; border-radius: 6px;
               background: #e0e7ff; color: #1e3a8a; text-decoration: none; font-weight: bold; }
  `],
})
export class DashboardComponent {
  auth = inject(AuthService);
}