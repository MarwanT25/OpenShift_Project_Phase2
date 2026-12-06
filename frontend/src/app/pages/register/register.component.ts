import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h1>Create account</h1>

        @if (error()) { <p class="error-box">{{ error() }}</p> }

        <label>Name
          <input type="text" formControlName="name" />
        </label>
        @if (invalid('name')) { <small class="error">Name is required</small> }

        <label>Email
          <input type="email" formControlName="email" />
        </label>
        @if (invalid('email')) { <small class="error">Enter a valid email</small> }

        <label>Phone
          <input type="tel" formControlName="phone" placeholder="01012345678" />
        </label>
        @if (invalid('phone')) { <small class="error">Enter 10 to 15 digits</small> }

        <label>Password
          <input type="password" formControlName="password" />
        </label>
        @if (invalid('password')) { <small class="error">At least 8 characters</small> }

        <button type="submit" [disabled]="loading()">
          {{ loading() ? 'Creating...' : 'Register' }}
        </button>

        <p class="switch">Already have an account? <a routerLink="/login">Login</a></p>
      </form>
    </div>
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[0-9]{10,15}$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  invalid(name: 'name' | 'email' | 'phone' | 'password') {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  submit() {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { registered: 1 } }),
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err.status === 0
            ? 'Cannot reach the server. Is the backend running?'
            : err.error?.error ?? 'Something went wrong'
        );
      },
    });
  }
}