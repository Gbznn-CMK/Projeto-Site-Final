import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ChangeDetectorRef, Component, inject } from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { AuthService } from '../../core/services/auth.service'
import { TipoUsuario } from '../../core/models/types'

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  showPassword = false;
  showConfirmPassword = false;
  registerMessage = '';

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
  ) {}

  selectUserType(type: 'cliente' | 'prestador' | 'profissional'): void {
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
    if (!this.isUserType(user.tipoUsuario)) {
      this.registerMessage = '';
      return;
    }

    this.auth
      .signup({
        nome: user.nome,
        email: user.email,
        password: user.senha,
        telefone: '',
        tipo: user.tipoUsuario,
      })
      .subscribe({
        next: () => {
          this.registerMessage = 'Cadastro realizado com sucesso!';
          void this.router.navigate([
            user.tipoUsuario === 'prestador'
              ? '/cadastro-loja'
              : user.tipoUsuario === 'profissional'
                ? '/home-profissional'
                : '/home-cliente',
          ]);
          this.cdr.markForCheck()
        },
        error: (error: Error) => {
          this.registerMessage = error.message || 'Este email já está cadastrado.'
          this.cdr.markForCheck()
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

  private isUserType(value: string): value is TipoUsuario {
    return value === 'cliente' || value === 'prestador' || value === 'profissional';
  }
}
