import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CATEGORIAS_SERVICOS, Usuario } from '../../core/models/types';
import { ApiErrorService } from '../../core/services/api-error.service';
import { AuthService } from '../../core/services/auth.service';
import { ProviderService } from '../../core/services/provider.service';

@Component({
  selector: 'app-register-loja',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './provider-registration.component.html',
  styleUrl: './provider-registration.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderRegistrationComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly prestadorService = inject(ProviderService);
  private readonly apiErrors = inject(ApiErrorService);
  private currentUser: Usuario | null = null;

  readonly lojaForm = this.formBuilder.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    descricao: ['', [Validators.required, Validators.maxLength(500)]],
    categoria: ['Barbearia', [Validators.required, Validators.maxLength(80)]],
    rua: ['', Validators.required],
    numero: ['', Validators.required],
    bairro: ['', Validators.required],
    cidade: ['', Validators.required],
    estado: ['', [Validators.required, Validators.maxLength(2)]],
    cep: ['', [Validators.required, Validators.pattern(/^\d{5}-?\d{3}$/)]],
    complemento: [''],
  });
  readonly categorias = CATEGORIAS_SERVICOS;
  existingProviderId = '';
  loading = false;
  loadingStore = true;
  buscandoCep = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.auth.getCurrentUser().subscribe((user) => {
      this.currentUser = user;
      if (!user || user.tipo !== 'prestador') {
        this.loadingStore = false;
        return;
      }
      this.prestadorService.getByUsuarioId(user.id).subscribe({
        next: (provider) => {
          if (provider) {
            this.existingProviderId = provider.id;
            const address = provider.enderecoEstruturado;
            this.lojaForm.patchValue({
              nome: provider.nomeEstabelecimento,
              descricao: provider.descricao ?? '',
              categoria: provider.categoria,
              rua: address?.rua ?? '',
              numero: address?.numero ?? '',
              bairro: address?.bairro ?? '',
              cidade: address?.cidade ?? '',
              estado: address?.estado ?? '',
              cep: address?.cep ?? '',
              complemento: address?.complemento ?? '',
            });
          }
          this.loadingStore = false;
        },
        error: (error: unknown) => {
          this.errorMessage = this.apiErrors.message(
            error,
            'Não foi possível carregar o estabelecimento.',
          );
          this.loadingStore = false;
        },
      });
    });
  }

  onSubmit(): void {
    if (this.lojaForm.invalid) {
      this.lojaForm.markAllAsTouched();
      return;
    }

    if (!this.currentUser || this.currentUser.tipo !== 'prestador') {
      void this.router.navigate(['/login']);
      return;
    }

    const value = this.lojaForm.getRawValue();
    const payload = {
      nome: value.nome.trim(),
      descricao: value.descricao.trim(),
      categoria: value.categoria,
      endereco: {
        rua: value.rua.trim(),
        numero: value.numero.trim(),
        bairro: value.bairro.trim(),
        cidade: value.cidade.trim(),
        estado: value.estado.trim().toUpperCase(),
        cep: value.cep.trim(),
        ...(value.complemento.trim() ? { complemento: value.complemento.trim() } : {}),
      },
    };

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';
    const request = this.existingProviderId
      ? this.prestadorService.update(this.existingProviderId, payload)
      : this.prestadorService.create(payload);
    request.subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Estabelecimento salvo com sucesso.';
        void this.router.navigate(['/servicos-prestador']);
      },
      error: (error: unknown) => {
        this.loading = false;
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível salvar o estabelecimento.');
      },
    });
  }

  async buscarCep(): Promise<void> {
    const cep = this.lojaForm.controls.cep.value.replace(/\D/g, '');
    if (cep.length !== 8) return;
    this.buscandoCep = true;
    this.errorMessage = '';
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      if (!response.ok) throw new Error('Falha na consulta');
      const data = (await response.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        this.errorMessage = 'CEP não encontrado.';
        return;
      }
      this.lojaForm.patchValue({
        rua: data.logradouro ?? '',
        bairro: data.bairro ?? '',
        cidade: data.localidade ?? '',
        estado: data.uf ?? '',
      });
    } catch {
      this.errorMessage = 'Não foi possível consultar o CEP. Preencha o endereço manualmente.';
    } finally {
      this.buscandoCep = false;
    }
  }
}
