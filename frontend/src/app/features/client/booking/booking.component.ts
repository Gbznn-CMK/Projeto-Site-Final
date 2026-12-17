import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Agendamento, Prestador, ProfissionalServico, Servico } from '../../../core/models/types';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { ProviderService } from '../../../core/services/provider.service';
import { ServiceCatalogService } from '../../../core/services/service-catalog.service';
import { CurrencyPipe, DurationPipe } from '../../../shared/pipes/formatting.pipes';

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CurrencyPipe, DurationPipe],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.css',
})
export class BookingComponent implements OnInit {
  prestador?: Prestador;
  servicos: Servico[] = [];
  selectedService?: Servico;
  selectedProfessionalId = '';
  currentUserName = '';
  step = 1;
  readonly minDateTime = this.minimumDateTime();
  dataHora = this.minimumDateTime();
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';
  createdAppointment?: Agendamento;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly prestadorService: ProviderService,
    private readonly servicoService: ServiceCatalogService,
    private readonly agendamentoService: AppointmentService,
    private readonly authService: AuthService,
    private readonly apiErrors: ApiErrorService,
  ) {}

  ngOnInit(): void {
    const establishmentId = this.route.snapshot.paramMap.get('prestadorId');
    const serviceId = this.route.snapshot.queryParamMap.get('servico');
    const currentUser = this.authService.currentUser();
    this.currentUserName = currentUser?.nome ?? '';

    if (!currentUser || currentUser.tipo !== 'cliente') {
      this.errorMessage = 'Entre como cliente para agendar um atendimento.';
      this.loading = false;
      return;
    }
    if (!establishmentId) {
      this.errorMessage = 'Estabelecimento não informado.';
      this.loading = false;
      return;
    }

    this.prestadorService.getById(establishmentId).subscribe({
      next: (provider) => {
        this.prestador = provider;
        this.servicoService.getByPrestador(establishmentId).subscribe({
          next: (services) => {
            this.servicos = services;
            this.selectedService = services.find((service) => service.id === serviceId) ?? services[0];
            this.selectedProfessionalId = this.selectedService?.profissionais?.[0]?.id ?? '';
            this.loading = false;
          },
          error: (error: unknown) => this.setLoadError(error),
        });
      },
      error: (error: unknown) => this.setLoadError(error),
    });
  }

  selectService(service: Servico): void {
    this.selectedService = service;
    this.selectedProfessionalId = service.profissionais?.[0]?.id ?? '';
  }

  selectProfessional(professionalId: string): void {
    this.selectedProfessionalId = professionalId;
  }

  nextStep(): void {
    if (this.step === 1 && this.selectedService && this.selectedProfessionalId) {
      this.step = 2;
      this.errorMessage = '';
    } else if (this.step === 2 && this.isDateTimeValid()) {
      this.step = 3;
      this.errorMessage = '';
    }
  }

  previousStep(): void {
    this.step = Math.max(1, this.step - 1);
    this.errorMessage = '';
  }

  confirmBooking(): void {
    if (!this.selectedService || !this.selectedProfessionalId || !this.isDateTimeValid()) {
      this.errorMessage = 'Escolha o serviço, profissional e um horário futuro.';
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    this.agendamentoService
      .create({
        servicoId: this.selectedService.id,
        profissionalId: this.selectedProfessionalId,
        dataHora: new Date(this.dataHora).toISOString(),
      })
      .subscribe({
        next: (created) => {
          this.createdAppointment = created;
          this.successMessage = 'Agendamento criado com sucesso.';
          this.saving = false;
        },
        error: (error: unknown) => {
          this.errorMessage = this.apiErrors.message(
            error,
            'Não foi possível criar o agendamento.',
          );
          this.saving = false;
        },
      });
  }

  get professionals(): ProfissionalServico[] {
    return this.selectedService?.profissionais ?? [];
  }

  get selectedProfessional(): ProfissionalServico | undefined {
    return this.professionals.find((professional) => professional.id === this.selectedProfessionalId);
  }

  private isDateTimeValid(): boolean {
    const timestamp = new Date(this.dataHora).getTime();
    return Number.isFinite(timestamp) && timestamp > Date.now();
  }

  private minimumDateTime(): string {
    const date = new Date(Date.now() + 60_000);
    date.setSeconds(0, 0);
    return this.toDateTimeInputValue(date);
  }

  private toDateTimeInputValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  private setLoadError(error: unknown): void {
    this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar os dados para agendar.');
    this.loading = false;
  }
}
