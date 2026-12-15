import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  protected readonly title = signal('Projeto-Final');
  private systemThemeQuery?: MediaQueryList;

  ngOnInit() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    this.applySavedTheme();

    if (typeof window.matchMedia === 'function') {
      this.systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.systemThemeQuery.addEventListener('change', this.handleSystemThemeChange);
    }
  }

  ngOnDestroy() {
    this.systemThemeQuery?.removeEventListener('change', this.handleSystemThemeChange);
  }

  private applySavedTheme() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const saved = localStorage.getItem('nahora-theme');
    const preference = saved === 'escuro' || saved === 'sistema' ? saved : 'claro';

    let theme = preference;
    if (preference === 'sistema') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
    }

    document.documentElement.dataset['theme'] = theme;
  }

  private handleSystemThemeChange = () => {
    if (localStorage.getItem('nahora-theme') === 'sistema') {
      this.applySavedTheme();
    }
  };
}
