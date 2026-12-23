import { ChangeDetectorRef  ,Component, OnInit , inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AppointmentService } from '../../core/services/appointment.service';
import { ProviderService } from '../../core/services/provider.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { Agendamento, Usuario } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

export interface UserProfile {
  nome: string;
  sobrenome: string;
  email: string;
  telefone: string;
  cpf: string;
  foto: string;
  tipo: Usuario['tipo'];
  descricaoProfissional: string;
  tempoExperiencia: string;
  empresaAfiliada: string;
}

@Component({
  selector: 'app-client-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatusBadgeComponent],
  templateUrl: './client-profile.component.html',
  styleUrl: './client-profile.component.css',
})
export class ClientProfileComponent implements OnInit {
  modalAberta = false;
  usuario: UserProfile = {
    nome: '',
    sobrenome: '',
    email: '',
    telefone: '',
    cpf: '',
    foto: '',
    tipo: 'cliente',
    descricaoProfissional: '',
    tempoExperiencia: '',
    empresaAfiliada: '',
  };

  dadosEdicao: UserProfile = { ...this.usuario };

private readonly cdr = inject(ChangeDetectorRef);
  get linkConfiguracoes(): string {
  const tipo = this.auth.getUserRole();
  if (tipo === 'prestador') return '/configuracoes-prestador';
  if (tipo === 'profissional') return '/configuracoes-profissional';
  return '/configuracoes';
}
  salvando = false;
  mensagem = '';
  loadingAppointments = true;
  upcomingAppointments: {
    agendamento: Agendamento;
    providerName: string;
    serviceName: string;
    providerImage: string;
  }[] = [];

  constructor(
    private readonly auth: AuthService,
    private readonly appointmentService: AppointmentService,
    private readonly providerService: ProviderService,
    private readonly serviceCatalogService: ServiceCatalogService,
  ) {}

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.usuario = this.toProfile(user);
      this.loadUpcomingAppointments(user.id);
    } else {
      this.loadingAppointments = false;
    }
  }

  formatAppointmentDate(dataHora: string): string {
    const date = new Date(dataHora);
    if (Number.isNaN(date.getTime())) return 'Data não disponível';
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private loadUpcomingAppointments(clienteId: string): void {
    this.appointmentService.getByCliente(clienteId).subscribe({
      next: (agendamentos) => {
        const upcoming = agendamentos
          .filter(
            (agendamento) =>
              agendamento.status !== 'cancelado' &&
              agendamento.status !== 'concluido' &&
              new Date(agendamento.dataHora).getTime() > Date.now(),
          )
          .sort(
            (first, second) =>
              new Date(first.dataHora).getTime() - new Date(second.dataHora).getTime(),
          )
          .slice(0, 3);

        if (!upcoming.length) {
          this.loadingAppointments = false;
          return;
        }

        let loaded = 0;
        upcoming.forEach((agendamento) => {
          this.providerService.getById(agendamento.prestadorId).subscribe({
            next: (provider) => {
              this.serviceCatalogService.getById(agendamento.servicoId).subscribe({
                next: (service) => {
                  this.upcomingAppointments.push({
                    agendamento,
                    providerName: provider?.nomeEstabelecimento || 'Prestador',
                    serviceName: service?.nome || agendamento.servicoNome || 'Serviço',
                    providerImage:
                      provider?.fotos?.find((foto) => !!foto.trim()) ||
                      provider?.foto ||
                      '/img/agendamento.png',
                  });
                  loaded++;
                  this.finishAppointmentLoad(loaded, upcoming.length);
                },
                error: () => {
                  loaded++;
                  this.finishAppointmentLoad(loaded, upcoming.length);
                },
              });
            },
            error: () => {
              loaded++;
              this.finishAppointmentLoad(loaded, upcoming.length);
            },
          });
        });
      },
      error: () => {
        this.loadingAppointments = false;
        this.mensagem = 'Não foi possível carregar seus próximos agendamentos.';
      },
    });
  }

  private finishAppointmentLoad(loaded: number, total: number): void {
    if (loaded === total) this.loadingAppointments = false;
  }

  // Getters do perfil
  get userName(): string {
    return [this.usuario.nome, this.usuario.sobrenome].filter(Boolean).join(' ') || 'Usuário';
  }

  get isProfessional(): boolean {
    return this.usuario.tipo === 'profissional';
  }

  selecionarFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.mensagem = 'Selecione um arquivo de imagem.';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.mensagem = 'A foto deve ter no máximo 2 MB.';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.dadosEdicao.foto = reader.result;
        this.mensagem = '';
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  // Métodos do Modal de Edição
  abrirModal(): void {
    this.dadosEdicao = { ...this.usuario };
    this.modalAberta = true;
  }

  editarFoto(input: HTMLInputElement): void {
    this.abrirModal();
    input.click();
  }

  fecharModal(): void {
    this.modalAberta = false;
  }

  formatarCPF(event: Event): void {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);

    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');

    this.dadosEdicao.cpf = value;
  }

  formatarTelefone(event: Event): void {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);

    value = value.replace(/^(\d{2})(\d)/g, '($1) $2');
    value = value.replace(/(\d)(\d{4})$/, '$1-$2');

    this.dadosEdicao.telefone = value;
  }

  salvarPerfil(): void {
    const nome = [this.dadosEdicao.nome.trim(), this.dadosEdicao.sobrenome.trim()]
      .filter(Boolean)
      .join(' ');
    if (!nome || !this.dadosEdicao.email.trim()) {
      this.mensagem = 'Nome e e-mail são obrigatórios.';
      return;
    }

    this.salvando = true;
    this.mensagem = '';
    this.auth
      .updateProfile({
        nome,
        sobrenome: this.dadosEdicao.sobrenome.trim(),
        email: this.dadosEdicao.email.trim(),
        telefone: this.dadosEdicao.telefone.trim(),
        cpf: this.dadosEdicao.cpf.trim(),
        foto: this.dadosEdicao.foto,
        descricaoProfissional: this.dadosEdicao.descricaoProfissional.trim(),
        tempoExperiencia: this.dadosEdicao.tempoExperiencia.trim(),
        empresaAfiliada: this.dadosEdicao.empresaAfiliada.trim(),
      })
      .subscribe({
        next: (user) => {
          this.usuario = this.toProfile(user);
          this.salvando = false;
          this.fecharModal()
          this.cdr.markForCheck()
        },
        error: (error: Error) => {
          this.salvando = false;
          this.mensagem = error.message || 'Não foi possível salvar o perfil.'
          this.cdr.markForCheck()
        },
      });
  }

  private toProfile(user: Usuario): UserProfile {
    const nameParts = user.nome.trim().split(/\s+/);
    return {
      nome: nameParts.shift() || '',
      sobrenome: user.sobrenome || nameParts.join(' '),
      email: user.email,
      telefone: user.telefone ?? '',
      cpf: user.cpf || '',
      foto: user.foto || '',
      tipo: user.tipo,
      descricaoProfissional: user.descricaoProfissional || '',
      tempoExperiencia: user.tempoExperiencia || '',
      empresaAfiliada: user.empresaAfiliada || '',
    };
  }
}
