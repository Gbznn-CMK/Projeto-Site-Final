import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiErrorService } from '../../core/services/api-error.service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  showPassword = false;
  loginMessage = '';
  loading = false;
  readonly loginForm = new FormBuilder().nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(8)]],
  });

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly apiErrors: ApiErrorService,
  ) {}

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.loginMessage = '';
      return;
    }

    const { email, senha } = this.loginForm.getRawValue();
    this.loading = true;
    this.loginMessage = '';
    this.auth.login(email, senha).subscribe({
      next: ({ usuario }) => {
        this.loginMessage = 'Login realizado com sucesso!';
        this.loading = false;
        void this.router.navigate([this.auth.getLandingPath()]);
      },
      error: (error: unknown) => {
        this.loading = false;
        this.loginMessage =
          error instanceof HttpErrorResponse && error.status === 401
            ? 'E-mail ou senha incorretos.'
            : this.apiErrors.message(error, 'Não foi possível entrar agora.');
      },
    });
  }

  isInvalid(field: 'email' | 'senha'): boolean {
    const control = this.loginForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }
}
