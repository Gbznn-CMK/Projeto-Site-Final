import { ChangeDetectorRef, Component, inject } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  showPassword = false;
  loginMessage = '';
  readonly loginForm = new FormBuilder().nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(8)]],
  });

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.loginMessage = '';
      return;
      
    }

    const { email, senha } = this.loginForm.getRawValue();
    this.auth.login(email, senha).subscribe({
      next: ({ usuario }) => {
        this.loginMessage = 'Login realizado com sucesso!';
        const destinationByRole = {
          cliente: '/home-cliente',
          prestador: '/home-prestador',
          profissional: '/home-profissional',
          admin: '/login',
        } as const;
        const destination = destinationByRole[usuario.tipo];
        void this.router.navigate([destination]);
        this.cdr.markForCheck()
      },
     error: (error: Error) => {
  this.loginMessage = error.message || 'Email ou senha inválidos.'
  this.cdr.markForCheck()
}
    });
  }

  isInvalid(field: 'email' | 'senha'): boolean {
    const control = this.loginForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }
}
