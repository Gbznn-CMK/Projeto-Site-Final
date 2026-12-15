import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Agendamento } from '../../core/models/types';
import { AppointmentService } from '../../core/services/appointment.service';
import { Notificacao, NotificationService } from '../../core/services/notification.service';
import { ProviderService } from '../../core/services/provider.service';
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
    private readonly servicoService: ServiceCatalogService,
  ) {}

  searchTerm = '';
  filterMenuOpen = false;
  selectedCategory = '';
  selectedSort = 'relevance';
  notificationsOpen = false;
  notificacoes: Notificacao[] = [];

  private agendamentos: Agendamento[] = [];
  private totalServicos = 0;
  private prestadorNome = 'Prestador';

  ngOnInit(): void {
    this.auth.getCurrentUser().subscribe((user) => {
      if (!user) return;

      this.prestadorNome = user.nome;

      this.prestadorService.getByUsuarioId(user.id).subscribe((prestador) => {
        if (!prestador) return;
        this.agendamentoService.getByPrestador(prestador.id).subscribe((agendamentos) => {
          this.agendamentos = agendamentos;
        });
        this.servicoService.getAllByPrestador(prestador.id).subscribe((servicos) => {
          this.totalServicos = servicos.length;
        });
        this.notificacaoService.paraUsuario(prestador.id, 'prestador').subscribe({
          next: (notificacoes) => (this.notificacoes = notificacoes),
        });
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
