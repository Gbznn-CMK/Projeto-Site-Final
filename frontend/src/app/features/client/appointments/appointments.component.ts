import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Agendamento } from '../../../core/models/types';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { BackendApiService } from '../../../core/services/backend-api.service';
import { ProviderService } from '../../../core/services/provider.service';
import { ServiceCatalogService } from '../../../core/services/service-catalog.service';
import { AppointmentCardComponent } from '../../../shared/components/appointment-card/appointment-card.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import {
  CalendarComponent,
  CalendarEvent,
} from '../../../shared/components/calendar/calendar.component';

interface AppointmentListItem {
  agendamento: Agendamento;
  providerName: string;
  serviceName: string;
  reviewed: boolean;
}

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    AppointmentCardComponent,
    ConfirmModalComponent,
    CalendarComponent,
  ],
  templateUrl: './appointments.component.html',
  styleUrl: './appointments.component.css',
})
export class AppointmentsComponent implements OnInit {
  appointments: AppointmentListItem[] = [];
  calendarEvents: CalendarEvent[] = [];
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';
  confirmationAction: 'cancel' | null = null;
  evaluatingId = '';
  notaProfissional = 5;
  notaEstabelecimento = 5;
  comentario = '';
  private pendingAppointment?: Agendamento;
  private readonly reviewedAppointmentIds = new Set<string>();

  constructor(
    private readonly authService: AuthService,
    private readonly agendamentoService: AppointmentService,
    private readonly prestadorService: ProviderService,
    private readonly servicoService: ServiceCatalogService,
    private readonly api: BackendApiService,
    private readonly apiErrors: ApiErrorService,
  ) {}

  ngOnInit(): void {
    if (!this.authService.isUserType('cliente')) {
      this.loading = false;
      this.errorMessage = 'Entre como cliente para ver seus agendamentos.';
      return;
    }
    this.loadAppointments();
  }

  cancelAppointment(appointment: Agendamento): void {
    this.pendingAppointment = appointment;
    this.confirmationAction = 'cancel';
  }

  executeConfirmation(): void {
    const appointment = this.pendingAppointment;
    this.closeConfirmation();
    if (!appointment) return;

    this.saving = true;
    this.errorMessage = '';
    this.agendamentoService.updateStatus(appointment.id, 'cancelado').subscribe({
      next: () => {
        this.saving = false;
        this.successMessage = 'Agendamento cancelado.';
        this.loadAppointments();
      },
      error: (error: unknown) => {
        this.saving = false;
        this.errorMessage = this.apiErrors.message(
          error,
          'Não foi possível cancelar o agendamento.',
        );
      },
    });
  }

  closeConfirmation(): void {
    this.confirmationAction = null;
    this.pendingAppointment = undefined;
  }

  startEvaluation(appointment: Agendamento): void {
    this.evaluatingId = appointment.id;
    this.notaProfissional = 5;
    this.notaEstabelecimento = 5;
    this.comentario = '';
    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelEvaluation(): void {
    this.evaluatingId = '';
  }

  submitEvaluation(appointment: Agendamento): void {
    if (
      !Number.isInteger(this.notaProfissional) ||
      this.notaProfissional < 1 ||
      this.notaProfissional > 5 ||
      !Number.isInteger(this.notaEstabelecimento) ||
      this.notaEstabelecimento < 1 ||
      this.notaEstabelecimento > 5
    ) {
      this.errorMessage = 'As notas devem ser números inteiros entre 1 e 5.';
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.api
      .createEvaluation({
        agendamentoId: appointment.id,
        notaProfissional: this.notaProfissional,
        notaEstabelecimento: this.notaEstabelecimento,
        ...(this.comentario.trim() ? { comentario: this.comentario.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.reviewedAppointmentIds.add(appointment.id);
          this.appointments = this.appointments.map((item) =>
            item.agendamento.id === appointment.id ? { ...item, reviewed: true } : item,
          );
          this.evaluatingId = '';
          this.saving = false;
          this.successMessage = 'Avaliação enviada com sucesso.';
        },
        error: (error: unknown) => {
          this.saving = false;
          this.errorMessage = this.apiErrors.message(error, 'Não foi possível enviar a avaliação.');
        },
      });
  }

  private loadAppointments(): void {
    const user = this.authService.currentUser();
    if (!user) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.agendamentoService.getMine().subscribe({
      next: (allAppointments) => {
        const appointments = allAppointments.filter((item) => item.clienteId === user.id);
        if (appointments.length === 0) {
          this.appointments = [];
          this.calendarEvents = [];
          this.loading = false;
          return;
        }
        const details = appointments.map((appointment) =>
          forkJoin({
            provider: this.prestadorService.getById(
              appointment.estabelecimentoId ?? appointment.prestadorId,
            ),
            service: this.servicoService.getById(appointment.servicoId),
          }).pipe(
            map(({ provider, service }) => ({
              agendamento: appointment,
              providerName: provider.nomeEstabelecimento,
              serviceName: service.nome,
              reviewed: this.reviewedAppointmentIds.has(appointment.id),
            })),
            catchError((error: unknown) => {
              this.errorMessage = this.apiErrors.message(
                error,
                'Alguns detalhes dos agendamentos não puderam ser carregados.',
              );
              return of({
                agendamento: appointment,
                providerName: `Estabelecimento #${appointment.prestadorId.slice(-6)}`,
                serviceName: `Serviço #${appointment.servicoId.slice(-6)}`,
                reviewed: this.reviewedAppointmentIds.has(appointment.id),
              });
            }),
          ),
        );
        forkJoin(details).subscribe({
          next: (items) => {
            this.appointments = items.sort(
              (a, b) =>
                new Date(a.agendamento.dataHora).getTime() -
                new Date(b.agendamento.dataHora).getTime(),
            );
            this.loadReviewStatus();
          },
          error: (error: unknown) => {
            this.errorMessage = this.apiErrors.message(
              error,
              'Não foi possível carregar os agendamentos.',
            );
            this.loading = false;
          },
        });
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(
          error,
          'Não foi possível carregar seus agendamentos.',
        );
        this.loading = false;
      },
    });
  }

  private syncCalendarEvents(): void {
    this.calendarEvents = this.appointments.map((item) => ({
      id: item.agendamento.id,
      start: item.agendamento.dataHora,
      title: item.serviceName,
      subtitle: item.providerName,
      status: item.agendamento.status,
    }));
  }

  private loadReviewStatus(): void {
    const establishmentIds = [
      ...new Set(
        this.appointments
          .filter((item) => item.agendamento.status === 'concluido')
          .map((item) => item.agendamento.estabelecimentoId ?? item.agendamento.prestadorId),
      ),
    ];
    if (establishmentIds.length === 0) {
      this.syncCalendarEvents();
      this.loading = false;
      return;
    }

    forkJoin(
      establishmentIds.map((estabelecimentoId) =>
        this.api.listEvaluations({ estabelecimentoId, page: 1, limit: 100 }).pipe(
          map((page) => page.items),
          catchError((error: unknown) => {
            this.errorMessage = this.apiErrors.message(
              error,
              'Não foi possível verificar as avaliações já enviadas.',
            );
            return of([]);
          }),
        ),
      ),
    ).subscribe({
      next: (evaluationGroups) => {
        evaluationGroups.flat().forEach((evaluation) => {
          this.reviewedAppointmentIds.add(evaluation.agendamentoId);
        });
        this.appointments = this.appointments.map((item) => ({
          ...item,
          reviewed: this.reviewedAppointmentIds.has(item.agendamento.id),
        }));
        this.syncCalendarEvents();
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(
          error,
          'Não foi possível carregar as avaliações.',
        );
        this.loading = false;
      },
    });
  }
}
