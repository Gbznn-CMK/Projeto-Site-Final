import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, map, Observable, switchMap, tap, throwError } from 'rxjs';
import { Usuario, TipoUsuario, CadastroRequest, AuthResponse } from '../models/types';
import { BackendApiService, ApiUser } from './backend-api.service';
import { SessionStoreService } from './session-store.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentUser$ = new BehaviorSubject<Usuario | null>(null);
  readonly currentUser = signal<Usuario | null>(null);

  constructor(
    private readonly api: BackendApiService,
    private readonly session: SessionStoreService,
  ) {
    this.currentUser$.next(this.session.user);
    this.currentUser.set(this.session.user);
    this.session.user$.subscribe((user) => {
      this.currentUser$.next(user);
      this.currentUser.set(user);
    });
  }

  isAuthenticated(): Observable<boolean> {
    return this.currentUser$.pipe(map((user) => user !== null));
  }

  login(email: string, senha: string): Observable<AuthResponse> {
    return this.api.login(email, senha).pipe(
      map((response) => ({
        usuario: this.toUsuario(response.usuario),
        token: response.access_token,
      })),
      tap(({ token, usuario }) => this.session.setSession(token, usuario)),
    );
  }

  signup(request: CadastroRequest): Observable<AuthResponse> {
    return this.api
      .register({
        nome: request.nome,
        email: request.email,
        senha: request.password,
        perfil: request.tipo,
      })
      .pipe(switchMap(() => this.login(request.email, request.password)));
  }

  logout(): void {
    this.session.clear();
  }

  getCurrentUser(): Observable<Usuario | null> {
    return this.currentUser$.asObservable();
  }

  getUserRole(): TipoUsuario | null {
    return this.currentUser$.value?.tipo ?? null;
  }

  getLandingPath(): string {
    const user = this.currentUser$.value;
    if (!user || user.tipo === 'admin') return '/login';
    if (user.tipo === 'prestador' || user.perfis?.includes('prestador')) {
      return '/home-prestador';
    }
    if (user.tipo === 'profissional' || user.perfis?.includes('profissional')) {
      return '/home-profissional';
    }
    return '/home-cliente';
  }

  getSavedAccounts(): Usuario[] {
    const user = this.currentUser$.value;
    return user ? [user] : [];
  }

  switchAccount(user: Usuario): boolean {
    return this.currentUser$.value?.id === user.id;
  }

  isUserType(type: TipoUsuario): boolean {
    const user = this.currentUser$.value;
    return user?.tipo === type || user?.perfis?.includes(type) === true;
  }

  updateProfile(
    updates: Pick<
      Usuario,
      | 'nome'
      | 'sobrenome'
      | 'email'
      | 'telefone'
      | 'cpf'
      | 'foto'
      | 'descricaoProfissional'
      | 'tempoExperiencia'
      | 'empresaAfiliada'
    >,
  ): Observable<Usuario> {
    const currentUser = this.currentUser$.value;
    if (!currentUser) {
      return throwError(() => new Error('Usuário não autenticado'));
    }

    return this.api
      .updateCurrentUser({
        nome: updates.nome,
        sobrenome: updates.sobrenome,
        email: updates.email,
        telefone: updates.telefone,
        cpf: updates.cpf,
        descricaoProfissional: updates.descricaoProfissional,
        tempoExperiencia: updates.tempoExperiencia,
        empresaAfiliada: updates.empresaAfiliada,
      })
      .pipe(
        map((apiUser) => ({
          ...currentUser,
          ...this.toUsuario(apiUser),
          foto: updates.foto ?? currentUser.foto,
        })),
        tap((user) => this.session.updateUser(user)),
      );
  }

  private toUsuario(user: ApiUser): Usuario {
    return {
      id: user._id,
      nome: user.nome,
      email: user.email,
      tipo: user.perfil,
      perfis: user.perfis ?? [user.perfil],
      telefone: user.telefone,
      sobrenome: user.sobrenome,
      cpf: user.cpf,
      descricaoProfissional: user.descricaoProfissional,
      tempoExperiencia: user.tempoExperiencia,
      empresaAfiliada: user.empresaAfiliada,
      dataCadastro: user.criadoEm,
    };
  }
}
