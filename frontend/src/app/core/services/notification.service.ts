import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Agendamento } from '../models/types';
import { AppointmentService } from './appointment.service';

export interface Notificacao {
  id: string;
  titulo: string;
  mensagem: string;
  data: string;
  link: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  constructor(private readonly agendamentoService: AppointmentService) {}

  paraUsuario(usuarioId: string, tipo: 'cliente' | 'prestador' | 'profissional'): Observable<Notificacao[]> {
    const source =
      tipo === 'cliente'
        ? this.agendamentoService.getByCliente(usuarioId)
        : tipo === 'profissional'
          ? this.agendamentoService.getByProfissional(usuarioId)
          : this.agendamentoService.getByPrestador(usuarioId);

    return new Observable((observer) =>
      source.subscribe({
        next: (agendamentos) => {
          observer.next(this.buildNotifications(agendamentos, tipo));
          observer.complete();
        },
        error: (error) => observer.error(error),
      }),
    );
  }

  private buildNotifications(
    agendamentos: Agendamento[],
    tipo: 'cliente' | 'prestador' | 'profissional',
  ): Notificacao[] {
    return agendamentos
      .filter((item) => item.status !== 'cancelado')
      .sort(
        (a, b) =>
          new Date(b.dataCadastro || b.dataHora).getTime() -
          new Date(a.dataCadastro || a.dataHora).getTime(),
      )
      .slice(0, 5)
      .map((item) => {
        const date = new Date(item.dataHora).toLocaleString('pt-BR', {
          dateStyle: 'short',
          timeStyle: 'short',
        });
        if (tipo === 'prestador' && item.status === 'pendente') {
          return {
            id: item.id,
            titulo: 'Novo agendamento recebido',
            mensagem: `Solicitação para ${date}. Confirme ou edite o horário.`,
            data: item.dataHora,
            link: '/agenda-prestador',
          };
        }
        if (tipo === 'profissional' && item.status === 'pendente') {
          return {
            id: item.id,
            titulo: 'Novo agendamento recebido',
            mensagem: `Solicitação para ${date}. Confirme ou edite o horário.`,
            data: item.dataHora,
            link: '/agenda-profissional',
          };
        }
        if (item.status === 'confirmado') {
          return {
            id: item.id,
            titulo: 'Agendamento confirmado',
            mensagem: `Seu atendimento está marcado para ${date}.`,
            data: item.dataHora,
            link:
              tipo === 'cliente'
                ? '/agendamentos'
                : tipo === 'profissional'
                  ? '/agenda-profissional'
                  : '/agenda-prestador',
          };
        }
        if (item.status === 'concluido') {
          const message =
            tipo === 'cliente'
              ? item.clienteConfirmouConclusao
                ? `Você confirmou a conclusão do atendimento de ${date}.`
                : `O prestador marcou o atendimento de ${date} como concluído. Confirme o encerramento.`
              : item.clienteConfirmouConclusao
                ? `O cliente confirmou a conclusão do atendimento de ${date}.`
                : `Você marcou o atendimento de ${date} como concluído. Aguardando confirmação do cliente.`;
          return {
            id: item.id,
            titulo: 'Confirmação de conclusão',
            mensagem: message,
            data: item.dataHora,
            link:
              tipo === 'cliente'
                ? '/agendamentos'
                : tipo === 'profissional'
                  ? '/agenda-profissional'
                  : '/agenda-prestador',
          };
        }
        return {
          id: item.id,
          titulo: 'Agendamento pendente',
          mensagem: `Aguardando confirmação para ${date}.`,
          data: item.dataHora,
          link:
            tipo === 'cliente'
              ? '/agendamentos'
              : tipo === 'profissional'
                ? '/agenda-profissional'
                : '/agenda-prestador',
        };
      });
  }
}
