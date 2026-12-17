import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiErrorService } from '../../core/services/api-error.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  showPassword = false;
  showConfirmPassword = false;
  registerMessage = '';
  loading = false;

  readonly registerForm = new FormBuilder().nonNullable.group(
    {
      tipoUsuario: ['', [Validators.required]],
      nome: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      senha: ['', [Validators.required, Validators.minLength(8)]],
      confirmarSenha: ['', [Validators.required, Validators.minLength(8)]],
    },
    { validators: this.passwordsMatchValidator },
  );

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly apiErrors: ApiErrorService,
  ) {}

  selectUserType(type: 'cliente' | 'prestador'): void {
    this.registerForm.controls.tipoUsuario.setValue(type);
    this.registerForm.controls.tipoUsuario.markAsTouched();
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.registerMessage = '';
      return;
    }

    const user = this.registerForm.getRawValue();
    if (user.tipoUsuario !== 'cliente' && user.tipoUsuario !== 'prestador') {
      this.registerMessage = 'Selecione um tipo de conta válido.';
      return;
    }

    this.loading = true;
    this.registerMessage = '';
    this.auth
      .signup({
        nome: user.nome,
        email: user.email,
        password: user.senha,
        tipo: user.tipoUsuario,
      })
      .subscribe({
        next: ({ usuario }) => {
          this.loading = false;
          this.registerMessage = 'Cadastro realizado com sucesso!';
          void this.router.navigate([
            usuario.tipo === 'prestador' ? '/cadastro-loja' : '/home-cliente',
          ]);
        },
        error: (error: unknown) => {
          this.loading = false;
          this.registerMessage = this.apiErrors.message(error, 'Não foi possível criar a conta.');
        },
      });
  }

  isInvalid(field: 'nome' | 'email' | 'senha' | 'confirmarSenha'): boolean {
    const control = this.registerForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  private passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
    const senha = control.get('senha')?.value;
    const confirmarSenha = control.get('confirmarSenha')?.value;

    if (!senha || !confirmarSenha) {
      return null;
    }

    return senha === confirmarSenha ? null : { passwordsMismatch: true };
  }

}
