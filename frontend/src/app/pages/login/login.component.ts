import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h1>Login</h1>

        @if (registered) { <p class="success-box">Account created. Please log in.</p> }
        @if (error()) { <p class="error-box">{{ error() }}</p> }

        <label>Email
          <input type="email" formControlName="email" />
        </label>
        @if (invalid('email')) { <small class="error">Enter a valid email</small> }

        <label>Password
          <input type="password" formControlName="password" />
        </label>
        @if (invalid('password')) { <small class="error">Password is required</small> }

        <button type="submit" [disabled]="loading()">
          {{ loading() ? 'Logging in...' : 'Login' }}
        </button>

        <p class="switch">No account? <a routerLink="/register">Register</a></p>
      </form>
    </div>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  registered = this.route.snapshot.queryParamMap.has('registered');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  invalid(name: 'email' | 'password') {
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
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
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