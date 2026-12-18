import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ProfissionalServico, Servico } from '../models/types';
import { ApiProfessional, ApiService, BackendApiService } from './backend-api.service';

@Injectable({ providedIn: 'root' })
export class ServiceCatalogService {
  constructor(private readonly api: BackendApiService) {}

  getByPrestador(establishmentId: string): Observable<Servico[]> {
    return this.getAllByPrestador(establishmentId);
  }

  getAllByPrestador(establishmentId: string): Observable<Servico[]> {
    return this.api
      .listServices({ estabelecimentoId: establishmentId, page: 1, limit: 100 })
      .pipe(map((page) => page.items.map((service) => this.toServico(service))));
  }

  getAll(): Observable<Servico[]> {
    return this.api
      .listServices({ page: 1, limit: 100 })
      .pipe(map((page) => page.items.map((service) => this.toServico(service))));
  }

  getById(serviceId: string): Observable<Servico> {
    return this.api.getService(serviceId).pipe(map((service) => this.toServico(service)));
  }

  create(service: Servico): Observable<Servico> {
    return this.api
      .createService(service.estabelecimentoId ?? service.prestadorId, {
        nome: service.nome,
        descricao: service.descricao,
        preco: service.preco,
        duracaoMinutos: service.duracaoMinutos,
        categoria: service.categoria ?? 'Geral',
      })
      .pipe(map((created) => this.toServico(created)));
  }

  createForEstablishment(
    establishmentId: string,
    payload: Pick<Servico, 'nome' | 'descricao' | 'preco' | 'duracaoMinutos' | 'categoria'>,
  ): Observable<Servico> {
    return this.api
      .createService(establishmentId, {
        nome: payload.nome,
        descricao: payload.descricao,
        preco: payload.preco,
        duracaoMinutos: payload.duracaoMinutos,
        categoria: payload.categoria ?? 'Geral',
      })
      .pipe(map((created) => this.toServico(created)));
  }

  update(service: Servico): Observable<Servico> {
    return this.api
      .updateService(service.id, {
        nome: service.nome,
        descricao: service.descricao,
        preco: service.preco,
        duracaoMinutos: service.duracaoMinutos,
        categoria: service.categoria,
      })
      .pipe(map((updated) => this.toServico(updated)));
  }

  delete(serviceId: string): Observable<void> {
    return this.api.deleteService(serviceId).pipe(map(() => undefined));
  }

  associateProfessional(serviceId: string, professionalId: string): Observable<Servico> {
    return this.api
      .associateProfessional(serviceId, professionalId)
      .pipe(map((service) => this.toServico(service)));
  }

  removeProfessional(serviceId: string, professionalId: string): Observable<Servico> {
    return this.api
      .removeProfessional(serviceId, professionalId)
      .pipe(map((service) => this.toServico(service)));
  }

  private toServico(service: ApiService): Servico {
    const professionals = (service.profissionais ?? [])
      .filter((item): item is ApiProfessional => typeof item !== 'string')
      .map((item): ProfissionalServico => ({
        id: item._id,
        usuarioId: item.usuarioId,
        especialidade: item.especialidade,
        bio: item.bio,
        foto: item.foto,
      }));

    return {
      id: service._id,
      prestadorId: service.estabelecimentoId,
      estabelecimentoId: service.estabelecimentoId,
      nome: service.nome,
      categoria: service.categoria,
      descricao: service.descricao ?? '',
      duracaoMinutos: service.duracaoMinutos,
      preco: service.preco,
      ativo: service.ativo,
      profissionais: professionals,
    };
  }
}
