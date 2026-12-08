import { ChangeDetectionStrategy, Component, HostListener,inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService, Notificacao } from '../../core/services/notification.service';
import { UserService } from '../../core/services/user.service';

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
  toggleSidebar(): void {
  this.collapsed = !this.collapsed;
  }
  toggleProfileMenu(): void {
  this.profileMenuOpen = !this.profileMenuOpen;
  }
  toggleNotifications(): void {
  this.notificationsOpen = !this.notificationsOpen;
  }

  closeTopbarMenus(): void {
    this.notificationsOpen = false;
  }

  openProfile(): void {
    this.profileMenuOpen = false;
    void this.router.navigate(['/perfil']);
  }

  switchAccount(): void {
    this.profileMenuOpen = false;
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  @HostListener('document:click')
  closeMenusOnOutsideClick(): void {
    this.profileMenuOpen = false;
    this.notificationsOpen = false;
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  openSupport(): void {
    void this.router.navigate(['/suporte-prestador']);
  }

  openSettings(): void {
    void this.router.navigate(['/configuracoes-prestador']);
  }
}
