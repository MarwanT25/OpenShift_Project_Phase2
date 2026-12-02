import { Routes } from '@angular/router';

import { LoginComponent } from './pages/login/login.component';
import { RegisterComponent } from './pages/register/register.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';

import { CreateOrderComponent } from './pages/create-order/create-order.component';
import { MyOrdersComponent } from './pages/my-orders/my-orders.component';
import { OrderDetailsComponent } from './pages/order-details/order-details.component';

import { CourierOrdersComponent } from './pages/courier-orders/courier-orders.component';
import { AdminOrdersComponent } from './pages/admin-orders/admin-orders.component';
import { AdminAssignmentsComponent } from './pages/admin-assignments/admin-assignments.component';

import { authGuard, customerGuard, courierGuard, adminGuard } from './core/auth.guard';


export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },

  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },

  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard]
  },

  {
    path: 'create-order',
    component: CreateOrderComponent,
    canActivate: [customerGuard]
  },

  {
    path: 'my-orders',
    component: MyOrdersComponent,
    canActivate: [customerGuard]
  },

  {
    path: 'orders/:id',
    component: OrderDetailsComponent,
    canActivate: [customerGuard]
  },

  {
    path: 'courier/orders',
    component: CourierOrdersComponent,
    canActivate: [courierGuard]
  },

  {
    path: 'admin/orders',
    component: AdminOrdersComponent,
    canActivate: [adminGuard]
  },

  {
    path: 'admin/assignments',
    component: AdminAssignmentsComponent,
    canActivate: [adminGuard]
  },

  { path: '**', redirectTo: 'login' }
];