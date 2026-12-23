import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type ApiProfile = 'cliente' | 'prestador' | 'profissional' | 'admin';
export type ApiAppointmentStatus = 'pendente' | 'confirmado' | 'concluido' | 'cancelado';

export interface ApiUser {
  _id: string;
  nome: string;
  email: string;
  telefone?: string;
  sobrenome?: string;
  cpf?: string;
  descricaoProfissional?: string;
  tempoExperiencia?: string;
  empresaAfiliada?: string;
  criadoEm?: string;
  perfil: ApiProfile;
  perfis?: ApiProfile[];
}

export interface ApiLoginResponse {
  access_token: string;
  usuario: ApiUser;
}

export interface ApiAddress {
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  complemento?: string;
}

export interface ApiEstablishment {
  _id: string;
  proprietarioId: string;
  nome: string;
  descricao: string;
  categoria: string;
  endereco: ApiAddress;
  ativo: boolean;
  mediaAvaliacao?: number;
  totalAvaliacoes?: number;
}

export interface ApiProfessional {
  _id: string;
  usuarioId: string;
  estabelecimentoId: string;
  especialidade: string;
  bio?: string;
  foto?: string;
  ativo: boolean;
}

export interface ApiService {
  _id: string;
  estabelecimentoId: string;
  nome: string;
  descricao: string;
  preco: number;
  duracaoMinutos: number;
  categoria: string;
  ativo: boolean;
  profissionais: Array<ApiProfessional | string>;
}

export interface ApiAppointment {
  _id: string;
  clienteId: string;
  profissionalId: string;
  estabelecimentoId: string;
  servicoId: string;
  dataHora: string;
  duracaoMinutos: number;
  valor: number;
  status: ApiAppointmentStatus;
  criadoEm?: string;
}

export interface ApiEvaluation {
  _id: string;
  agendamentoId: string;
  clienteId?: string;
  profissionalId: string;
  estabelecimentoId: string;
  notaProfissional: number;
  notaEstabelecimento: number;
  comentario?: string;
  criadoEm: string;
}

export interface ApiPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class BackendApiService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  login(email: string, senha: string): Observable<ApiLoginResponse> {
    return this.http.post<ApiLoginResponse>(this.baseUrl + '/auth/login', { email, senha });
  }

  register(payload: {
    nome: string;
    email: string;
    senha: string;
    perfil: 'cliente' | 'prestador';
  }) {
    return this.http.post<ApiUser>(this.baseUrl + '/auth/register', payload);
  }

  getCurrentUser() {
    return this.http.get<ApiUser>(this.baseUrl + '/auth/me');
  }

  getUser(id: string) {
    return this.http.get<ApiUser>(this.baseUrl + '/users/' + id);
  }

  updateCurrentUser(
    payload: Partial<
      Pick<
        ApiUser,
        | 'nome'
        | 'sobrenome'
        | 'email'
        | 'telefone'
        | 'cpf'
        | 'descricaoProfissional'
        | 'tempoExperiencia'
        | 'empresaAfiliada'
      >
    >,
  ) {
    return this.http.patch<ApiUser>(this.baseUrl + '/users/me', payload);
  }

  listEstablishments() {
    return this.http.get<ApiEstablishment[]>(this.baseUrl + '/estabelecimentos');
  }

  getEstablishment(id: string) {
    return this.http.get<ApiEstablishment>(this.baseUrl + '/estabelecimentos/' + id);
  }

  createEstablishment(payload: {
    nome: string;
    descricao: string;
    categoria: string;
    endereco: ApiAddress;
  }) {
    return this.http.post<ApiEstablishment>(this.baseUrl + '/estabelecimentos', payload);
  }

  updateEstablishment(
    id: string,
    payload: Partial<Pick<ApiEstablishment, 'nome' | 'descricao' | 'categoria' | 'endereco'>>,
  ) {
    return this.http.patch<ApiEstablishment>(this.baseUrl + '/estabelecimentos/' + id, payload);
  }

  deleteEstablishment(id: string) {
    return this.http.delete<{ mensagem: string }>(this.baseUrl + '/estabelecimentos/' + id);
  }

  listProfessionals(establishmentId: string) {
    return this.http.get<ApiProfessional[]>(
      this.baseUrl + '/estabelecimentos/' + establishmentId + '/profissionais',
    );
  }

  getProfessional(id: string) {
    return this.http.get<ApiProfessional>(this.baseUrl + '/profissionais/' + id);
  }

  createProfessional(
    establishmentId: string,
    payload: { email: string; especialidade: string; bio?: string; foto?: string },
  ) {
    return this.http.post<ApiProfessional>(
      this.baseUrl + '/estabelecimentos/' + establishmentId + '/profissionais',
      payload,
    );
  }

  listServices(filters: Record<string, string | number | undefined> = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    return this.http.get<ApiPage<ApiService>>(this.baseUrl + '/servicos', { params });
  }

  getService(id: string) {
    return this.http.get<ApiService>(this.baseUrl + '/servicos/' + id);
  }

  createService(
    establishmentId: string,
    payload: Pick<ApiService, 'nome' | 'descricao' | 'preco' | 'duracaoMinutos' | 'categoria'>,
  ) {
    return this.http.post<ApiService>(
      this.baseUrl + '/estabelecimentos/' + establishmentId + '/servicos',
      payload,
    );
  }

  updateService(
    id: string,
    payload: Partial<
      Pick<ApiService, 'nome' | 'descricao' | 'preco' | 'duracaoMinutos' | 'categoria'>
    >,
  ) {
    return this.http.patch<ApiService>(this.baseUrl + '/servicos/' + id, payload);
  }

  deleteService(id: string) {
    return this.http.delete<{ mensagem: string }>(this.baseUrl + '/servicos/' + id);
  }

  associateProfessional(serviceId: string, professionalId: string) {
    return this.http.post<ApiService>(this.baseUrl + '/servicos/' + serviceId + '/profissionais', {
      profissionalId: professionalId,
    });
  }

  removeProfessional(serviceId: string, professionalId: string) {
    return this.http.delete<ApiService>(
      this.baseUrl + '/servicos/' + serviceId + '/profissionais/' + professionalId,
    );
  }

  listMyAppointments() {
    return this.http.get<ApiAppointment[]>(this.baseUrl + '/agendamentos/me');
  }

  createAppointment(payload: { servicoId: string; profissionalId: string; dataHora: string }) {
    return this.http.post<ApiAppointment>(this.baseUrl + '/agendamentos', payload);
  }

  updateAppointmentStatus(id: string, status: ApiAppointmentStatus) {
    return this.http.patch<ApiAppointment>(this.baseUrl + '/agendamentos/' + id + '/status', {
      status,
    });
  }

  createEvaluation(payload: {
    agendamentoId: string;
    notaProfissional: number;
    notaEstabelecimento: number;
    comentario?: string;
  }): Observable<ApiEvaluation> {
    return this.http.post<ApiEvaluation>(this.baseUrl + '/avaliacoes', payload);
  }

  listEvaluations(filters: {
    profissionalId?: string;
    estabelecimentoId?: string;
    page?: number;
    limit?: number;
  }): Observable<ApiPage<ApiEvaluation>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) params = params.set(key, String(value));
    }
    return this.http.get<ApiPage<ApiEvaluation>>(this.baseUrl + '/avaliacoes', { params });
  }
}
