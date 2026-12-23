import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Prestador } from '../models/types';
import { ApiAddress, ApiEstablishment, BackendApiService } from './backend-api.service';

@Injectable({ providedIn: 'root' })
export class ProviderService {
  constructor(private readonly api: BackendApiService) {}

  getAll(): Observable<Prestador[]> {
    return this.api.listEstablishments().pipe(map((items) => items.map((item) => this.toPrestador(item))));
  }

  getById(id: string): Observable<Prestador> {
    return this.api.getEstablishment(id).pipe(map((item) => this.toPrestador(item)));
  }

  getByUsuarioId(usuarioId: string): Observable<Prestador | undefined> {
    return this.getAll().pipe(map((items) => items.find((item) => item.usuarioId === usuarioId)));
  }

  search(query?: string, categoria?: string, localizacao?: string): Observable<Prestador[]> {
    return this.getAll().pipe(
      map((items) =>
        items.filter((item) => {
          const matchesQuery =
            !query ||
            `${item.nomeEstabelecimento} ${item.descricao ?? ''}`.toLowerCase().includes(query.toLowerCase());
          const matchesCategory = !categoria || item.categoria === categoria;
          const matchesLocation =
            !localizacao || item.endereco.toLowerCase().includes(localizacao.toLowerCase());
          return matchesQuery && matchesCategory && matchesLocation;
        }),
      ),
    );
  }

  getCategories(): Observable<string[]> {
    return this.getAll().pipe(
      map((items) => [...new Set(items.map((item) => item.categoria).filter(Boolean))].sort()),
    );
  }

  create(payload: {
    nome: string;
    descricao: string;
    categoria: string;
    endereco: ApiAddress;
  }): Observable<Prestador> {
    return this.api.createEstablishment(payload).pipe(map((item) => this.toPrestador(item)));
  }

  update(
    id: string,
    payload: Partial<Pick<ApiEstablishment, 'nome' | 'descricao' | 'categoria' | 'endereco'>>,
  ): Observable<Prestador> {
    return this.api
      .updateEstablishment(id, payload)
      .pipe(map((item) => this.toPrestador(item)));
  }

  delete(id: string) {
    return this.api.deleteEstablishment(id);
  }

  private toPrestador(item: ApiEstablishment): Prestador {
    const endereco = item.endereco;
    return {
      id: item._id,
      usuarioId: item.proprietarioId,
      nomeEstabelecimento: item.nome,
      categoria: item.categoria,
      descricao: item.descricao,
      endereco: this.formatAddress(endereco),
      horarioFuncionamento: 'Horário a confirmar',
      proprietarioId: item.proprietarioId,
      enderecoEstruturado: endereco,
      mediaAvaliacao: item.mediaAvaliacao ?? 0,
      totalAvaliacoes: item.totalAvaliacoes ?? 0,
    };
  }

  private formatAddress(address: ApiAddress): string {
    return [
      `${address.rua}, ${address.numero}`,
      address.complemento,
      address.bairro,
      `${address.cidade} - ${address.estado}`,
      address.cep,
    ]
      .filter(Boolean)
      .join(', ');
  }
}
