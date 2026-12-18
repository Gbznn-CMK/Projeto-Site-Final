import { Injectable } from '@angular/core';
import { map, Observable, of, switchMap } from 'rxjs';
import { ProviderService } from './provider.service';

export interface Favorito {
  id: string;
  nome: string;
  endereco: string;
  horario: string;
  disponivel: boolean;
  imagemUrl: string;
}

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly storageKey = 'nahora-favoritos';

  constructor(private readonly providerService: ProviderService) {}

  listarIds(): Observable<string[]> {
    return of(this.readIds());
  }

  listarDetalhes(): Observable<Favorito[]> {
    return this.listarIds().pipe(
      switchMap((ids) => {
        const favoriteIds = new Set(ids);
        if (favoriteIds.size === 0) return of([]);
        return this.providerService.getAll().pipe(
          map((providers) =>
            providers
              .filter((provider) => favoriteIds.has(provider.id))
              .map((provider) => ({
                id: provider.id,
                nome: provider.nomeEstabelecimento,
                endereco: provider.endereco,
                horario: provider.horarioFuncionamento,
                disponivel: true,
                imagemUrl: provider.foto || '/img/barbearia.webp',
              })),
          ),
        );
      }),
    );
  }

  favoritar(lojaId: string | number): Observable<void> {
    const ids = new Set(this.readIds());
    ids.add(this.normalizeId(lojaId));
    this.writeIds([...ids]);
    return of(void 0);
  }

  desfavoritar(lojaId: string | number): Observable<void> {
    const normalizedId = this.normalizeId(lojaId);
    this.writeIds(this.readIds().filter((id) => id !== normalizedId));
    return of(void 0);
  }

  private readIds(): string[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')
        .map((id) => this.normalizeId(id));
    } catch {
      localStorage.removeItem(this.storageKey);
      return [];
    }
  }

  private writeIds(ids: string[]): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, JSON.stringify(ids));
    }
  }

  private normalizeId(id: string | number): string {
    return typeof id === 'number' ? `prest-${id}` : id;
  }
}
