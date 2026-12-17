import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { getLocalStorage } from '../utils/storage';

export interface ApiLoginResponse {
  access_token: string;
  usuario: { _id: string; nome: string; email: string; perfil: string; perfis: string[] };
}

export interface ApiAvaliacao {
  _id: string;
  agendamentoId: string;
  clienteId: string;
  profissionalId: string;
  estabelecimentoId: string;
  notaProfissional: number;
  notaEstabelecimento: number;
  comentario: string;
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
    return this.http
      .post<ApiLoginResponse>(this.baseUrl + '/auth/login', { email, senha })
      .pipe(tap(({ access_token }) => getLocalStorage()?.setItem('nahora_token', access_token)));
  }

  listServices(filters: Record<string, string | number | undefined> = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    return this.http.get<ApiPage<unknown>>(this.baseUrl + '/servicos', { params });
  }

  createAppointment(payload: { servicoId: string; profissionalId: string; dataHora: string }) {
    return this.http.post(this.baseUrl + '/agendamentos', payload);
  }

  updateAppointmentStatus(id: string, status: 'confirmado' | 'concluido' | 'cancelado') {
    return this.http.patch(this.baseUrl + '/agendamentos/' + id + '/status', { status });
  }

  createEvaluation(payload: {
    agendamentoId: string;
    notaProfissional: number;
    notaEstabelecimento: number;
    comentario?: string;
  }): Observable<ApiAvaliacao> {
    return this.http.post<ApiAvaliacao>(this.baseUrl + '/avaliacoes', payload);
  }

  listEvaluations(filters: {
    profissionalId?: string;
    estabelecimentoId?: string;
    page?: number;
    limit?: number;
  }): Observable<ApiPage<ApiAvaliacao>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) params = params.set(key, String(value));
    }
    return this.http.get<ApiPage<ApiAvaliacao>>(this.baseUrl + '/avaliacoes', { params });
  }

  updateEvaluation(id: string, payload: Partial<Pick<ApiAvaliacao, 'notaProfissional' | 'notaEstabelecimento' | 'comentario'>>) {
    return this.http.patch<ApiAvaliacao>(this.baseUrl + '/avaliacoes/' + id, payload);
  }

  deleteEvaluation(id: string) {
    return this.http.delete(this.baseUrl + '/avaliacoes/' + id);
  }
}
