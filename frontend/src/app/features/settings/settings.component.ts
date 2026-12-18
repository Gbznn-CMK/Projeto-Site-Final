import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { Usuario } from '../../core/models/types';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
})
export class SettingsComponent implements OnInit, OnDestroy {
  draft: Partial<Usuario> = {};
  private currentUser?: Usuario;
  private systemThemeQuery?: MediaQueryList;
  private readonly themeStorageKey = 'nahora-theme';
  saving = false;
  errorMessage = '';
  successMessage = '';
  activeSection = 'conta';

  sections = [
    { id: 'conta', label: 'Conta' },
    { id: 'seguranca', label: 'Segurança' },
    { id: 'aparencia', label: 'Aparência' },
    { id: 'notificacoes', label: 'Notificações' },
    { id: 'site', label: 'Site e domínio' },
    { id: 'plano', label: 'Plano e cobrança' },
    { id: 'privacidade', label: 'Privacidade' },
  ];

  appearance = 'claro';
  notifications = {
    agendamentos: true,
    promocoes: false,
    mensagens: true,
  };
  privacy = {
    perfilPublico: true,
    atividade: false,
    dadosMarketing: false,
  };
  private readonly cdr = inject(ChangeDetectorRef)

  constructor(private authService: AuthService) {}

  ngOnInit() {
    this.loadAppearance();

    this.authService.getCurrentUser().subscribe((user) => {
      this.currentUser = user || undefined;
      if (user) {
        this.draft = { ...user };
        this.sections = this.sections.filter((section) =>
          !(user.tipo === 'cliente' && section.id === 'plano'),
        );
      }
    });
  }

  ngOnDestroy() {
    this.systemThemeQuery?.removeEventListener('change', this.handleSystemThemeChange);
  }

  setSection(section: string) {
    this.activeSection = section;
    this.errorMessage = '';
    this.successMessage = '';
  }

  loadAppearance() {
    if (typeof window === 'undefined') return;

    const saved = localStorage.getItem(this.themeStorageKey);
    this.appearance = saved === 'escuro' || saved === 'sistema' ? saved : 'claro';
    this.applyAppearance(this.appearance);

    if (typeof window.matchMedia === 'function') {
      this.systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.systemThemeQuery.addEventListener('change', this.handleSystemThemeChange);
    }
  }

  setAppearance(theme: string) {
    this.appearance = theme;
    this.applyAppearance(theme);
  }

  saveAppearance() {
    if (typeof window !== 'undefined') {
      localStorage.setItem(this.themeStorageKey, this.appearance);
    }
    this.showSavedMessage();
  }

  private applyAppearance(theme: string) {
    if (typeof document === 'undefined') return;

    let resolvedTheme = theme;
    if (theme === 'sistema' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      resolvedTheme = 'escuro';
    } else if (theme === 'sistema') {
      resolvedTheme = 'claro';
    }

    document.documentElement.dataset['theme'] = resolvedTheme;
  }

  private handleSystemThemeChange = () => {
    if (this.appearance === 'sistema') {
      this.applyAppearance('sistema');
    }
  };

  getTypeLabel() {
    switch (this.currentUser?.tipo) {
      case 'prestador':
        return 'Prestador';
      case 'profissional':
        return 'Profissional';
      case 'admin':
        return 'Administrador';
      default:
        return 'Cliente';
    }
  }

  save() {
    if (!this.currentUser || !this.draft.nome || !this.draft.email || !this.draft.telefone) return;
    this.saving = true;
    this.errorMessage = '';
    this.authService
      .updateProfile({
        ...this.currentUser,
        nome: this.draft.nome.trim(),
        email: this.draft.email.trim(),
        telefone: this.draft.telefone.trim(),
      })
      .subscribe({
        next: () => {
          this.currentUser = { ...this.currentUser!, ...this.draft } as Usuario;
          this.successMessage = 'Dados atualizados com sucesso.';
          this.saving = false;
        },
        error: (error) => {
          this.errorMessage = error.message || 'Não foi possível salvar as alterações.';
          this.saving = false;
        },
      });
  }

  showSavedMessage() {
    this.successMessage = 'Preferências atualizadas com sucesso.';
  }
}
