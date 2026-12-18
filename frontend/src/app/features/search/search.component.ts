import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { CATEGORIAS_SERVICOS, Servico } from '../../core/models/types';
import { ApiErrorService } from '../../core/services/api-error.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { ProviderService } from '../../core/services/provider.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import {
  ProviderCardComponent,
  ProviderCardData,
} from '../../shared/components/provider-card/provider-card.component';

export interface Prestador {
  id: string;
  nome: string;
  categoria: string;
  avaliacao: number;
  numAvaliacoes: number;
  precoDesde: number;
  endereco: string;
  horario: string;
  foto: string;
  favorito: boolean;
  latitude?: number;
  longitude?: number;
  distanciaKm?: number;
  serviceNames: string[];
}

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, FormsModule, ProviderCardComponent],
  templateUrl: './search.component.html',
  styleUrl: './search.component.css',
})
export class SearchComponent implements OnInit {
  readonly isBrowser: boolean;
  termoBusca = '';
  categoriaSelecionada = 'Todos';
  ordenacao: 'relevancia' | 'avaliacao' | 'menor-preco' | 'maior-preco' = 'relevancia';
  ordenacaoLocalizacao = false;
  locationMessage = '';
  errorMessage = '';
  loading = true;
  userLocation?: { latitude: number; longitude: number };
  categorias = ['Todos', ...CATEGORIAS_SERVICOS];
  prestadores: Prestador[] = [];
  private favoriteIds = new Set<string>();

  constructor(
    @Inject(PLATFORM_ID) platformId: object,
    private readonly prestadorService: ProviderService,
    private readonly serviceCatalog: ServiceCatalogService,
    private readonly favoritosService: FavoritesService,
    private readonly apiErrors: ApiErrorService,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    forkJoin({
      providers: this.prestadorService.getAll(),
      services: this.serviceCatalog.getAll(),
      favorites: this.favoritosService.listarIds(),
    }).subscribe({
      next: ({ providers, services, favorites }) => {
        this.favoriteIds = new Set(favorites);
        this.prestadores = providers.map((provider) => {
          const providerServices = services.filter(
            (service) => service.estabelecimentoId === provider.id,
          );
          return {
            id: provider.id,
            nome: provider.nomeEstabelecimento,
            categoria: provider.categoria,
            avaliacao: provider.mediaAvaliacao ?? 0,
            numAvaliacoes: provider.totalAvaliacoes ?? 0,
            precoDesde: this.minimumPrice(providerServices),
            endereco: provider.endereco,
            horario: provider.horarioFuncionamento,
            foto: provider.foto || '/img/barbearia.webp',
            favorito: this.favoriteIds.has(provider.id),
            serviceNames: providerServices.map((service) => service.nome),
          };
        });
        const serviceCategories = services.map((service) => service.categoria);
        this.categorias = [
          'Todos',
          ...new Set([
            ...CATEGORIAS_SERVICOS,
            ...providers.map((item) => item.categoria),
            ...serviceCategories.filter((category): category is string => !!category),
          ]),
        ];
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar os serviços.');
        this.loading = false;
      },
    });
  }

  get prestadoresFiltrados(): Prestador[] {
    let list = this.prestadores.filter((provider) => {
      const matchesCategory =
        this.categoriaSelecionada === 'Todos' || provider.categoria === this.categoriaSelecionada;
      const term = this.termoBusca.trim().toLowerCase();
      const searchable = `${provider.nome} ${provider.categoria} ${provider.serviceNames.join(' ')}`;
      return matchesCategory && (!term || searchable.toLowerCase().includes(term));
    });

    switch (this.ordenacao) {
      case 'avaliacao':
        list = [...list].sort((a, b) => b.avaliacao - a.avaliacao);
        break;
      case 'menor-preco':
        list = [...list].sort((a, b) => a.precoDesde - b.precoDesde);
        break;
      case 'maior-preco':
        list = [...list].sort((a, b) => b.precoDesde - a.precoDesde);
        break;
    }
    if (this.ordenacaoLocalizacao && this.userLocation) {
      list = [...list].sort((a, b) => (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity));
    }
    return list;
  }

  buscarProximos(): void {
    if (!this.isBrowser || !navigator.geolocation) {
      this.locationMessage = 'Seu navegador não oferece localização.';
      return;
    }
    this.locationMessage = 'Obtendo sua localização...';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.userLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        this.prestadores.forEach((provider) => {
          if (provider.latitude === undefined || provider.longitude === undefined) return;
          provider.distanciaKm = this.distanceKm(
            this.userLocation!.latitude,
            this.userLocation!.longitude,
            provider.latitude,
            provider.longitude,
          );
        });
        this.ordenacaoLocalizacao = true;
        this.locationMessage = 'Resultados ordenados pela distância disponível.';
      },
      () => {
        this.locationMessage =
          'Não foi possível obter sua localização. Verifique a permissão do navegador.';
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  selecionarCategoria(categoria: string): void {
    this.categoriaSelecionada = categoria;
  }

  toProviderCard(provider: Prestador): ProviderCardData {
    const rating = provider.numAvaliacoes > 0 ? provider.avaliacao.toFixed(1) : 'Novo';
    const stars = provider.numAvaliacoes > 0
      ? '★'.repeat(Math.round(provider.avaliacao)) + '☆'.repeat(5 - Math.round(provider.avaliacao))
      : '☆☆☆☆☆';
    return {
      id: provider.id,
      name: provider.nome,
      image: provider.foto,
      category: provider.categoria,
      address: provider.endereco,
      hours: provider.horario,
      rating,
      stars,
    };
  }

  toggleFavorito(provider: Prestador, favorite: boolean): void {
    const request = favorite
      ? this.favoritosService.favoritar(provider.id)
      : this.favoritosService.desfavoritar(provider.id);
    request.subscribe({
      next: () => {
        provider.favorito = favorite;
        if (favorite) this.favoriteIds.add(provider.id);
        else this.favoriteIds.delete(provider.id);
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível atualizar favoritos.');
      },
    });
  }

  limparBusca(): void {
    this.termoBusca = '';
    this.categoriaSelecionada = 'Todos';
  }

  onImagemErro(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.src = '/img/barbearia.webp';
  }

  private minimumPrice(services: Servico[]): number {
    return services.length ? Math.min(...services.map((service) => service.preco)) : 0;
  }

  private distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const earthRadius = 6371;
    const latitudeDelta = ((lat2 - lat1) * Math.PI) / 180;
    const longitudeDelta = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(longitudeDelta / 2) ** 2;
    return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
