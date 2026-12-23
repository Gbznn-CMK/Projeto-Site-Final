import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Agendamento } from '../../core/models/types';
import { AppointmentService } from '../../core/services/appointment.service';
import { Notificacao, NotificationService } from '../../core/services/notification.service';
import { ProviderService } from '../../core/services/provider.service';
import { ApiErrorService } from '../../core/services/api-error.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';

@Component({
  selector: 'app-provider-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './provider-home.component.html',
  styleUrl: './provider-home.component.css',
})
export class ProviderHome implements OnInit {
  constructor(
    private readonly auth: AuthService,
    private readonly agendamentoService: AppointmentService,
    private readonly notificacaoService: NotificationService,
    private readonly prestadorService: ProviderService,
    private readonly apiErrors: ApiErrorService,
    private readonly servicoService: ServiceCatalogService,
  ) {}

  searchTerm = '';
  filterMenuOpen = false;
  selectedCategory = '';
  selectedSort = 'relevance';
  notificationsOpen = false;
  notificacoes: Notificacao[] = [];
  errorMessage = '';

  private agendamentos: Agendamento[] = [];
  private totalServicos = 0;
  private prestadorNome = 'Prestador';

  ngOnInit(): void {
    this.auth.getCurrentUser().subscribe((user) => {
      if (!user) return;

      this.prestadorNome = user.nome;
      this.prestadorService.getByUsuarioId(user.id).subscribe({
        next: (prestador) => {
          if (!prestador) return;
          this.agendamentoService.getByPrestador(prestador.id).subscribe({
            next: (agendamentos) => {
              this.agendamentos = agendamentos.filter((item) => item.status !== 'cancelado');
            },
            error: (error: unknown) => {
              this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar a agenda.');
            },
          });
          this.servicoService.getAllByPrestador(prestador.id).subscribe({
            next: (servicos) => (this.totalServicos = servicos.length),
            error: (error: unknown) => {
              this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar os serviços.');
            },
          });
          this.notificacaoService.paraUsuario(prestador.id, 'prestador').subscribe({
            next: (notificacoes) => (this.notificacoes = notificacoes),
            error: () => (this.notificacoes = []),
          });
        },
        error: (error: unknown) => {
          this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar o estabelecimento.');
        },
      });
    });
  }

  get agendamentosAtivos(): number {
    return this.agendamentos.filter(
      (agendamento) => agendamento.status === 'pendente' || agendamento.status === 'confirmado',
    ).length;
  }

  get aguardandoConfirmacao(): number {
    return this.agendamentos.filter((agendamento) => agendamento.status === 'pendente').length;
  }

  get servicosCadastrados(): number {
    return this.totalServicos;
  }

  get receitaPrevista(): string {
    const receita = this.agendamentos
      .filter(
        (agendamento) => agendamento.status === 'pendente' || agendamento.status === 'confirmado',
      )
      .reduce((total, agendamento) => total + agendamento.valor, 0);
    return receita.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  get notificationCount(): number {
    return this.notificacoes.length;
  }

  get userName(): string {
    return this.prestadorNome;
  }

  get userInitial(): string {
    return this.userName.charAt(0).toUpperCase();
  }

  toggleFilterMenu(): void {
    this.filterMenuOpen = !this.filterMenuOpen;
  }

  clearFilters(): void {
    this.selectedCategory = '';
    this.selectedSort = 'relevance';
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
  }
}
