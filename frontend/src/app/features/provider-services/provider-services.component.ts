import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../core/services/api-error.service';
import { AuthService } from '../../core/services/auth.service';
import { ProviderService } from '../../core/services/provider.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { Servico } from '../../core/models/types';
import { ApiProfessional } from '../../core/services/backend-api.service';
import { forkJoin } from 'rxjs';

type ServicoPrestador = Servico;

@Component({
  selector: 'app-provider-services',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './provider-services.component.html',
  styleUrl: './provider-services.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderServicesComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly prestadorService = inject(ProviderService);
  private readonly professionalService = inject(ProfessionalService);
  private readonly servicoService = inject(ServiceCatalogService);
  private readonly apiErrors = inject(ApiErrorService);

  readonly editingId = signal<string | null>(null);
  readonly savedMessage = signal('');
  readonly errorMessage = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly needsEstablishment = signal(false);
  readonly servicos = signal<ServicoPrestador[]>([]);
  readonly professionals = signal<ApiProfessional[]>([]);
  readonly professionalSelection = signal<Record<string, string>>({});
  private establishmentId = '';

  readonly serviceForm = this.formBuilder.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    categoria: ['Geral', [Validators.required, Validators.maxLength(80)]],
    duracaoMinutos: [30, [Validators.required, Validators.min(5), Validators.max(1440)]],
    preco: [0, [Validators.required, Validators.min(0)]],
    descricao: ['', [Validators.maxLength(2000)]],
  });
  readonly professionalForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    especialidade: ['', [Validators.required, Validators.maxLength(120)]],
    bio: ['', [Validators.maxLength(1000)]],
  });

  constructor() {
    const userId = this.auth.currentUser()?.id;
    if (!userId) {
      this.loading.set(false);
      this.errorMessage.set('Entre novamente para gerenciar seus serviços.');
      return;
    }

    this.prestadorService.getByUsuarioId(userId).subscribe({
      next: (provider) => {
        if (!provider) {
          this.needsEstablishment.set(true);
          this.loading.set(false);
          return;
        }
        this.establishmentId = provider.id;
        this.loadEstablishmentData();
      },
      error: (error: unknown) => {
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível carregar o estabelecimento.'));
        this.loading.set(false);
      },
    });
  }

  saveService(): void {
    if (this.serviceForm.invalid) {
      this.serviceForm.markAllAsTouched();
      return;
    }
    if (!this.establishmentId) return;

    const value = this.serviceForm.getRawValue();
    const editingId = this.editingId();
    const currentService = editingId
      ? this.servicos().find((item) => item.id === editingId)
      : undefined;
    if (editingId && !currentService) {
      this.errorMessage.set('O serviço selecionado não está mais disponível. Atualize a lista.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.savedMessage.set('');
    const request = editingId
      ? this.servicoService.update({ ...currentService!, ...value })
      : this.servicoService.createForEstablishment(this.establishmentId, value);

    request.subscribe({
      next: (saved) => {
        this.servicos.update((items) =>
          editingId
            ? items.map((item) => (item.id === saved.id ? saved : item))
            : [...items, saved],
        );
        this.saving.set(false);
        this.savedMessage.set(editingId ? 'Serviço atualizado com sucesso.' : 'Serviço criado com sucesso.');
        this.cancelEdit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível salvar o serviço.'));
      },
    });
  }

  editService(service: ServicoPrestador): void {
    this.editingId.set(service.id);
    this.serviceForm.setValue({
      nome: service.nome,
      categoria: service.categoria ?? 'Geral',
      duracaoMinutos: service.duracaoMinutos,
      preco: service.preco,
      descricao: service.descricao ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  removeService(id: string): void {
    this.errorMessage.set('');
    this.servicoService.delete(id).subscribe({
      next: () => {
        this.servicos.update((items) => items.filter((item) => item.id !== id));
        this.savedMessage.set('Serviço desativado com sucesso.');
      },
      error: (error: unknown) => {
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível desativar o serviço.'));
      },
    });
  }

  addProfessional(): void {
    if (this.professionalForm.invalid || !this.establishmentId) {
      this.professionalForm.markAllAsTouched();
      return;
    }
    this.errorMessage.set('');
    this.savedMessage.set('');
    this.saving.set(true);
    this.professionalService
      .createForEstablishment(this.establishmentId, this.professionalForm.getRawValue())
      .subscribe({
        next: (professional) => {
          this.professionals.update((items) => [...items, professional]);
          this.professionalForm.reset({ email: '', especialidade: '', bio: '' });
          this.saving.set(false);
          this.savedMessage.set('Profissional vinculado ao estabelecimento.');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível vincular o profissional.'));
        },
      });
  }

  selectProfessional(serviceId: string, event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.professionalSelection.update((current) => ({ ...current, [serviceId]: select.value }));
  }

  associateProfessional(service: ServicoPrestador): void {
    const professionalId = this.professionalSelection()[service.id];
    if (!professionalId) return;
    this.errorMessage.set('');
    this.saving.set(true);
    this.servicoService.associateProfessional(service.id, professionalId).subscribe({
      next: (updated) => {
        this.servicos.update((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.professionalSelection.update((current) => ({ ...current, [service.id]: '' }));
        this.saving.set(false);
        this.savedMessage.set('Profissional associado ao serviço.');
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível associar o profissional.'));
      },
    });
  }

  removeProfessional(service: ServicoPrestador, professionalId: string): void {
    this.errorMessage.set('');
    this.servicoService.removeProfessional(service.id, professionalId).subscribe({
      next: (updated) =>
        this.servicos.update((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        ),
      error: (error: unknown) => {
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível remover o profissional.'));
      },
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.serviceForm.reset({
      nome: '',
      categoria: 'Geral',
      duracaoMinutos: 30,
      preco: 0,
      descricao: '',
    });
  }

  private loadEstablishmentData(): void {
    forkJoin({
      services: this.servicoService.getAllByPrestador(this.establishmentId),
      professionals: this.professionalService.listByEstablishment(this.establishmentId),
    }).subscribe({
      next: ({ services, professionals }) => {
        this.servicos.set(services);
        this.professionals.set(professionals);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(this.apiErrors.message(error, 'Não foi possível carregar os serviços.'));
        this.loading.set(false);
      },
    });
  }
}
