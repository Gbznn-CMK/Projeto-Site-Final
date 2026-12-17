import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiErrorService } from '../../core/services/api-error.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { ProviderService } from '../../core/services/provider.service';
import { Notificacao, NotificationService } from '../../core/services/notification.service';
import { ProviderCardComponent } from '../../shared/components/provider-card/provider-card.component';

interface ProviderCard {
  name: string;
  id: string;
  image: string;
  category: string;
  address: string;
  hours: string;
  rating: string;
  stars: string;
  photos: string[];
}

@Component({
  selector: 'app-client-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ProviderCardComponent],
  templateUrl: './client-home.component.html',
  styleUrl: './client-home.component.css',
})
export class ClientHome implements OnInit {
  constructor(
    private readonly auth: AuthService,
    private readonly favoritosService: FavoritesService,
    private readonly notificacaoService: NotificationService,
    private readonly apiErrors: ApiErrorService,
  ) {}

  private readonly prestadorService = inject(ProviderService);
  loading = true;
  errorMessage = '';
  searchTerm = '';
  filterMenuOpen = false;
  selectedCategory = '';
  selectedSort = 'relevance';
  onlyFavorites = false;
  favorites = new Set<string>();
  providers: ProviderCard[] = [];
  selectedProvider: ProviderCard | null = null;
  notificationsOpen = false;
  notificacoes: Notificacao[] = [];

  ngOnInit(): void {
    this.prestadorService.getAll().subscribe({
      next: (providers) => {
        this.providers = providers.map((provider) => {
          const rating = provider.totalAvaliacoes
            ? provider.mediaAvaliacao?.toFixed(1) ?? '0.0'
            : 'Novo';
          const roundedRating = Math.round(provider.mediaAvaliacao ?? 0);
          return {
            name: provider.nomeEstabelecimento,
            id: provider.id,
            image: '/img/barbearia.webp',
            photos: ['/img/barbearia.webp'],
            category: provider.categoria,
            address: provider.endereco,
            hours: provider.horarioFuncionamento,
            rating,
            stars: '★'.repeat(roundedRating) + '☆'.repeat(5 - roundedRating),
          };
        });
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível carregar os estabelecimentos.');
        this.loading = false;
      },
    });

    this.favoritosService.listarIds().subscribe((ids) => {
      this.favorites = new Set(ids);
    });

    const user = this.auth.currentUser();
    if (user) {
      this.notificacaoService.paraUsuario(user.id, 'cliente').subscribe({
        next: (notifications) => (this.notificacoes = notifications),
      });
    }
  }

  get userName(): string {
    return this.auth.currentUser()?.nome || 'Cliente';
  }

  get userInitial(): string {
    return this.userName.charAt(0).toUpperCase();
  }

  get filteredProviders(): ProviderCard[] {
    const term = this.searchTerm.trim().toLowerCase();
    let results = this.providers.filter((provider) => {
      const matchesSearch =
        !term || `${provider.name} ${provider.category} ${provider.address}`.toLowerCase().includes(term);
      const matchesCategory = !this.selectedCategory || provider.category === this.selectedCategory;
      const matchesFavorites = !this.onlyFavorites || this.favorites.has(provider.id);
      return matchesSearch && matchesCategory && matchesFavorites;
    });

    if (this.selectedSort === 'rating') {
      results = [...results].sort(
        (a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0),
      );
    } else if (this.selectedSort === 'name') {
      results = [...results].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    return results;
  }

  toggleFilterMenu(): void {
    this.filterMenuOpen = !this.filterMenuOpen;
  }

  clearFilters(): void {
    this.selectedCategory = '';
    this.selectedSort = 'relevance';
    this.onlyFavorites = false;
  }

  toggleFavorite(providerName: string): void {
    const provider = this.providers.find((item) => item.name === providerName);
    if (!provider) return;

    const isFavorite = this.favorites.has(provider.id);
    const request = isFavorite
      ? this.favoritosService.desfavoritar(provider.id)
      : this.favoritosService.favoritar(provider.id);
    request.subscribe({
      next: () => {
        const nextFavorites = new Set(this.favorites);
        if (isFavorite) nextFavorites.delete(provider.id);
        else nextFavorites.add(provider.id);
        this.favorites = nextFavorites;
      },
      error: (error: unknown) => {
        this.errorMessage = this.apiErrors.message(error, 'Não foi possível atualizar favoritos.');
      },
    });
  }

  isFavorite(providerName: string): boolean {
    const provider = this.providers.find((item) => item.name === providerName);
    return provider ? this.favorites.has(provider.id) : false;
  }

  openProviderProfile(provider: ProviderCard): void {
    this.selectedProvider = provider;
  }

  closeProviderProfile(): void {
    this.selectedProvider = null;
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
  }

  get notificationCount(): number {
    return this.notificacoes.length;
  }
}
