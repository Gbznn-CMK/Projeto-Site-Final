import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Agendamento, StatusAgendamento } from '../../core/models/types';
import { ApiErrorService } from '../../core/services/api-error.service';
import { AppointmentService } from '../../core/services/appointment.service';
import { AuthService } from '../../core/services/auth.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { DateTimePipe, CurrencyPipe } from '../../shared/pipes/formatting.pipes';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  CalendarComponent,
  CalendarEvent,
} from '../../shared/components/calendar/calendar.component';

interface ProviderAppointment {
  agendamento: Agendamento;
  clientName: string;
  serviceName: string;
}

@Component({
  selector: 'app-provider-agenda',
  standalone: true,
  imports: [
    CommonModule,
    StatusBadgeComponent,
    DateTimePipe,
    CurrencyPipe,
    ConfirmModalComponent,
    CalendarComponent,
  ],
  templateUrl: './agenda.component.html',
  styleUrl: './agenda.component.css',
})
export class AgendaComponent implements OnInit {
  appointments: ProviderAppointment[] = [];
  filteredAppointments: ProviderAppointment[] = [];
  calendarEvents: CalendarEvent[] = [];
  filters = [
    { label: 'Todos', value: 'todos' },
    { label: 'Pendentes', value: 'pendente' },
    { label: 'Confirmados', value: 'confirmado' },
    { label: 'Concluídos', value: 'concluido' },
    { label: 'Cancelados', value: 'cancelado' },
  ];
  filter = 'todos';
  dateFilter: 'all' | 'today' | 'tomorrow' | 'week' = 'all';
  loading = true;
  errorMessage = '';
  savingId = '';
  pendingAction: { appointment: Agendamento; status: StatusAgendamento } | null = null;

  constructor(
    private readonly authService: AuthService,
    private readonly agendamentoService: AppointmentService,
    private readonly servicoService: ServiceCatalogService,
    private readonly apiErrors: ApiErrorService,
  ) {}

  ngOnInit(): void {
    if (!this.authService.isUserType('prestador')) {
      this.errorMessage = 'A agenda está disponível somente para prestadores.';
      this.loading = false;
      return;
    }
    this.loadAppointments();
  }

  applyFilter(): void {
    const byStatus =
      this.filter === 'todos'
        ? this.appointments
        : this.appointments.filter((item) => item.agendamento.status === this.filter);
    this.filteredAppointments = byStatus.filter((item) =>
      this.matchesDate(item.agendamento.dataHora),
    );
    this.calendarEvents = this.appointments.map((item) => ({
      id: item.agendamento.id,
      start: item.agendamento.dataHora,
      title: item.serviceName,
      subtitle: item.clientName,
      status: item.agendamento.status,
    }));
  }

  setFilter(value: string): void {
    this.filter = value;
    this.applyFilter();
  }

  setDate(filter: 'all' | 'today' | 'tomorrow' | 'week'): void {
    this.dateFilter = filter;
    this.applyFilter();
  }

  changeStatus(appointment: Agendamento, status: StatusAgendamento): void {
    if (!this.isAllowedTransition(appointment.status, status)) return;
    if (status === 'cancelado' || status === 'concluido') {
      this.pendingAction = { appointment, status };
      return;
    }
    this.updateStatus(appointment, status);
  }

  confirmStatusChange(): void {
    const action = this.pendingAction;
    this.pendingAction = null;
    if (action) this.updateStatus(action.appointment, action.status);
  }

  closeConfirmation(): void {
    this.pendingAction = null;
  }

  private isAllowedTransition(current: StatusAgendamento, next: StatusAgendamento): boolean {
    return (
      (current === 'pendente' && (next === 'confirmado' || next === 'cancelado')) ||
      (current === 'confirmado' && (next === 'concluido' || next === 'cancelado'))
    );
  }

  private updateStatus(appointment: Agendamento, status: StatusAgendamento): void {
    this.savingId = appointment.id;
    this.errorMessage = '';
    this.agendamentoService.updateStatus(appointment.id, status).subscribe({
      next: () => {
        this.savingId = '';
        this.loadAppointments();
      },
      error: (error: unknown) => {
        this.savingId = '';
        this.errorMessage = this.apiErrors.message(
          error,
          'Não foi possível atualizar o agendamento.',
        );
      },
    });
  }

  private loadAppointments(): void {
    this.loading = true;
    this.agendamentoService.getMine().subscribe({
      next: (appointments) => {
        const serviceRequests = appointments.map((appointment) =>
          this.servicoService.getById(appointment.servicoId).pipe(
            map((service) => ({ appointment, serviceName: service.nome })),
            catchError((error: unknown) => {
              this.errorMessage = this.apiErrors.message(
                error,
                'Alguns detalhes dos serviços não puderam ser carregados.',
              );
              return of({ appointment, serviceName: 'Serviço indisponível' });
            }),
          ),
        );
        if (serviceRequests.length === 0) {
          this.appointments = [];
          this.loading = false;
          this.applyFilter();
          return;
        }
        forkJoin(serviceRequests).subscribe({
          next: (items) => {
            this.appointments = items.map(({ appointment, serviceName }) => ({
              agendamento: appointment,
              serviceName,
              clientName: this.clientLabel(appointment.clienteId),
            }));
            this.appointments.sort(
              (a, b) =>
                new Date(a.agendamento.dataHora).getTime() -
                new Date(b.agendamento.dataHora).getTime(),
            );
            this.loading = false;
            this.applyFilter();
          },
          error: (error: unknown) => {
            this.errorMessage = this.apiErrors.message(
              error,
              'Não foi possível carregar a agenda.',
            );
            this.loading = false;
          },
        });
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar a agenda.');
        this.loading = false;
      },
    });
  }

  private clientLabel(id: string): string {
    return `Cliente #${id.slice(-6)}`;
  }

  private matchesDate(dataHora: string): boolean {
    if (this.dateFilter === 'all') return true;
    const date = new Date(dataHora);
    const target = new Date();
    target.setHours(0, 0, 0, 0);
    if (this.dateFilter === 'tomorrow') target.setDate(target.getDate() + 1);
    if (this.dateFilter === 'week') {
      const day = target.getDay();
      const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
      target.setDate(target.getDate() + daysUntilNextMonday);
      const end = new Date(target);
      end.setDate(end.getDate() + 7);
      return date >= target && date < end;
    }
    return date.toDateString() === target.toDateString();
  }
}
