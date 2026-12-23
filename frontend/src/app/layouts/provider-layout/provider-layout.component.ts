import { ChangeDetectionStrategy, Component, HostListener,inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService, Notificacao } from '../../core/services/notification.service';
import { UserService } from '../../core/services/user.service';
import { Usuario } from '../../core/models/types';

@Component({
  selector: 'app-provider-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './provider-layout.component.html',
  styleUrl: './provider-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderLayout  implements OnInit{
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notificationService = inject(NotificationService);
  private readonly userService = inject(UserService);

  collapsed = false;
  profileMenuOpen = false;
  notificationsOpen = false;
  accountMenuOpen = false;
  notificacoes: Notificacao[] = [];

    ngOnInit(): void {
    const userEmail = this.auth.currentUser()?.email;
    if (!userEmail) return;

    this.userService.getByEmail(userEmail).subscribe((user) => {
      if (!user) return;
      this.notificationService.paraUsuario(user.id, 'prestador').subscribe((notificacoes) => {
        this.notificacoes = notificacoes;
      });
    });
  }

  get userName(): string {
  return this.auth.currentUser()?.nome || 'Prestador';
  }
  get userInitial(): string {
  return this.userName.charAt(0).toUpperCase();
  }
  get userPhoto(): string {
  return this.auth.currentUser()?.foto || '';
  }
  get notificationCount(): number {
  return this.notificacoes.length;
  }
  get notificationCount(): number {
    return this.notificacoes.length;
  }
  toggleSidebar(): void {
  this.collapsed = !this.collapsed;
  }
  toggleNotifications(): void {
  this.notificationsOpen = !this.notificationsOpen;
  }
  toggleAccountMenu(): void {
  this.accountMenuOpen = !this.accountMenuOpen;
  }

  closeTopbarMenus(): void {
    this.notificationsOpen = false;
  }

  openProfile(): void {
    this.profileMenuOpen = false;
    void this.router.navigate(['/perfil-prestador']);
  }

  get savedAccounts(): Usuario[] {
    const saved = this.auth.getSavedAccounts();
    const current = this.auth.currentUser();
    if (current && !saved.some((account) => account.id === current.id)) {
      return [current, ...saved];
    }
    return saved;
  }

  get currentUserId(): string {
    return this.auth.currentUser()?.id || '';
  }

  toggleProfileMenu(): void {
  this.profileMenuOpen = !this.profileMenuOpen;
  }
  toggleNotifications(): void {
  this.notificationsOpen = !this.notificationsOpen;
  }
  toggleAccountMenu(): void {
  this.accountMenuOpen = !this.accountMenuOpen;
  }

  closeTopbarMenus(): void {
    this.notificationsOpen = false;
  }

  openProfile(): void {
    this.profileMenuOpen = false;
    void this.router.navigate(['/perfil-prestador']);
  }

  get savedAccounts(): Usuario[] {
    const saved = this.auth.getSavedAccounts();
    const current = this.auth.currentUser();
    if (current && !saved.some((account) => account.id === current.id)) {
      return [current, ...saved];
    }
    return saved;
  }

  get currentUserId(): string {
    return this.auth.currentUser()?.id || '';
  }

  switchAccount(): void {
    this.profileMenuOpen = false;
    this.accountMenuOpen = true;
  }

  selectAccount(account: Usuario): void {
    if (account.id === this.auth.currentUser()?.id) {
      this.accountMenuOpen = false;
      return;
    }

    if (this.auth.switchAccount(account)) {
      this.accountMenuOpen = false;
      const routes: Record<Usuario['tipo'], string> = {
        cliente: '/home-cliente',
        prestador: '/home-prestador',
        profissional: '/home-profissional',
        admin: '/login',
      };
      void this.router.navigate([routes[account.tipo]]);
    }
  }

  addAccount(): void {
    this.accountMenuOpen = false;
    this.auth.logout();
    void this.router.navigate(['/login'], { queryParams: { addAccount: '1' } });
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  openSupport(): void {
    void this.router.navigate(['/suporte-prestador']);
  }

  @HostListener('document:click')
  closeMenusOnOutsideClick(): void {
    this.profileMenuOpen = false;
    this.notificationsOpen = false;
    this.accountMenuOpen = false;
  }

  accountTypeLabel(account: Usuario): string {
    const labels: Record<Usuario['tipo'], string> = {
      cliente: 'Cliente',
      prestador: 'Prestador',
      profissional: 'Profissional',
      admin: 'Administrador',
    };
    return labels[account.tipo];
  }
}
