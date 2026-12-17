import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Agendamento, StatusAgendamento } from '../models/types';
import { ApiAppointment, BackendApiService } from './backend-api.service';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  constructor(private readonly api: BackendApiService) {}

  getMine(): Observable<Agendamento[]> {
    return this.api
      .listMyAppointments()
      .pipe(map((appointments) => appointments.map((item) => this.toAgendamento(item))));
  }

  getByCliente(clienteId: string): Observable<Agendamento[]> {
    return this.getMine().pipe(map((items) => items.filter((item) => item.clienteId === clienteId)));
  }

  getByPrestador(establishmentId: string): Observable<Agendamento[]> {
    return this.getMine().pipe(
      map((items) => items.filter((item) => item.estabelecimentoId === establishmentId)),
    );
  }

  getByProfissional(professionalId: string): Observable<Agendamento[]> {
    return this.getMine().pipe(
      map((items) => items.filter((item) => item.profissionalId === professionalId)),
    );
  }

  getById(appointmentId: string): Observable<Agendamento | undefined> {
    return this.getMine().pipe(map((items) => items.find((item) => item.id === appointmentId)));
  }

  create(payload: { servicoId: string; profissionalId: string; dataHora: string }) {
    return this.api.createAppointment(payload).pipe(map((appointment) => this.toAgendamento(appointment)));
  }

  updateStatus(
    appointmentId: string,
    status: StatusAgendamento,
  ): Observable<Agendamento> {
    return this.api
      .updateAppointmentStatus(appointmentId, status)
      .pipe(map((appointment) => this.toAgendamento(appointment)));
  }

  cancel(appointmentId: string, _clientId: string): Observable<Agendamento> {
    return this.updateStatus(appointmentId, 'cancelado');
  }

  private toAgendamento(item: ApiAppointment): Agendamento {
    return {
      id: item._id,
      clienteId: item.clienteId,
      prestadorId: item.estabelecimentoId,
      estabelecimentoId: item.estabelecimentoId,
      profissionalId: item.profissionalId,
      servicoId: item.servicoId,
      dataHora: item.dataHora,
      duracao: item.duracaoMinutos,
      duracaoMinutos: item.duracaoMinutos,
      status: item.status,
      valor: item.valor,
      dataCadastro: item.criadoEm,
    };
  }
}
