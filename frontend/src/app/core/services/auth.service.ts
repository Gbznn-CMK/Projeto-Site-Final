import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, switchMap, tap, throwError } from 'rxjs';
import { Usuario, TipoUsuario, CadastroRequest, AuthResponse } from '../models/types';
import { API_URL } from '../config/api';
import { getLocalStorage } from '../utils/storage';

// Como o usuário chega do back-end (NestJS + MongoDB).
interface UsuarioApi {
  _id: string;
  nome: string;
  email: string;
  telefone?: string;
  sobrenome?: string;
  cpf?: string;
  descricaoProfissional?: string;
  tempoExperiencia?: string;
  empresaAfiliada?: string;
  perfil: TipoUsuario;
  criadoEm?: string;
}

interface LoginApiResponse {
  access_token: string;
  usuario: UsuarioApi;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly PREFIX = 'nahora_';
  private readonly ACCOUNTS_KEY = 'nahora_saved_accounts';
  private currentUser$ = new BehaviorSubject<Usuario | null>(null);
  readonly currentUser = signal<Usuario | null>(null);

  constructor() {
    this.loadCurrentUser();
  }

  isAuthenticated(): Observable<boolean> {
    return this.currentUser$.pipe(map((user) => user !== null));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<LoginApiResponse>(`${API_URL}/auth/login`, { email, senha: password })
      .pipe(
        map((res) => ({ token: res.access_token, usuario: this.paraUsuario(res.usuario) })),
        tap(({ token, usuario }) => this.iniciarSessao(token, usuario)),
        catchError((erro) => throwError(() => this.traduzirErro(erro))),
      );
  }

  signup(request: CadastroRequest): Observable<AuthResponse> {
    const corpo = {
      nome: request.nome,
      email: request.email,
      senha: request.password,
      perfil: request.tipo === 'admin' ? undefined : request.tipo,
      telefone: request.telefone || undefined,
    };

    // Cadastra e, se deu certo, já faz o login automaticamente.
    return this.http.post(`${API_URL}/auth/register`, corpo).pipe(
      catchError((erro) => throwError(() => this.traduzirErro(erro))),
      switchMap(() => this.login(request.email, request.password)),
    );
  }

  logout(): void {
    const storage = getLocalStorage();
    storage?.removeItem(`${this.PREFIX}token`);
    storage?.removeItem(`${this.PREFIX}usuario`);
    this.currentUser$.next(null);
    this.currentUser.set(null);
  }

  getCurrentUser(): Observable<Usuario | null> {
    return this.currentUser$.asObservable();
  }

  getUserRole(): TipoUsuario | null {
    return this.currentUser$.value?.tipo || null;
  }

  isUserType(type: TipoUsuario): boolean {
    return this.currentUser$.value?.tipo === type;
  }

    // Salva no Mongo (PATCH /users/me). A foto ainda fica só neste navegador.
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

    
    const corpo = {
      nome: updates.nome,
      sobrenome: updates.sobrenome,
      email: updates.email,
      telefone: updates.telefone,
      cpf: updates.cpf,
      descricaoProfissional: updates.descricaoProfissional,
      tempoExperiencia: updates.tempoExperiencia,
      empresaAfiliada: updates.empresaAfiliada,
    };

    return this.http.patch<UsuarioApi>(`${API_URL}/users/me`, corpo).pipe(
      map((api) => ({
        ...currentUser,
        ...this.paraUsuario(api),
        foto: updates.foto ?? currentUser.foto,
      })),
      tap((usuario) => {
        getLocalStorage()?.setItem(`${this.PREFIX}usuario`, JSON.stringify(usuario));
        this.definirUsuarioAtual(usuario);
      }),
      catchError((erro) => throwError(() => this.traduzirErro(erro))),
    );
  }

  getSavedAccounts(): Array<Usuario & { password?: string }> {
    const data = getLocalStorage()?.getItem(this.ACCOUNTS_KEY);
    return data ? JSON.parse(data) : [];
  }

  removeSavedAccount(userId: string): void {
    const storage = getLocalStorage();
    if (!storage) return;

    const saved = this.getSavedAccounts().filter((item) => item.id !== userId);
    storage.setItem(this.ACCOUNTS_KEY, JSON.stringify(saved));
  }

  // Com login real não dá para trocar de conta sem a senha da outra conta.
  // Fica desativado por enquanto (sempre devolve false).
  switchAccount(_user: Usuario): boolean {
    return false;
  }

  // ---------- Funções internas ----------

  private loadCurrentUser(): void {
    const storage = getLocalStorage();
    const token = storage?.getItem(`${this.PREFIX}token`);
    const salvo = storage?.getItem(`${this.PREFIX}usuario`);
    if (!token || !salvo) return;

    if (this.tokenExpirado(token)) {
      this.logout();
      return;
    }

    try {
      this.definirUsuarioAtual(JSON.parse(salvo) as Usuario);
    } catch {
      this.logout();
    }
  }

  private iniciarSessao(token: string, usuario: Usuario): void {
    const storage = getLocalStorage();
    storage?.setItem(`${this.PREFIX}token`, token);
    storage?.setItem(`${this.PREFIX}usuario`, JSON.stringify(usuario));
    this.definirUsuarioAtual(usuario)
  }

  private definirUsuarioAtual(usuario: Usuario): void {
    this.currentUser$.next(usuario)
    this.currentUser.set(usuario)
    this.saveAccount(usuario)
  }

  // Converte o usuário do Mongo (_id, perfil) para o formato usado nas telas (id, tipo).
  private paraUsuario(api: UsuarioApi): Usuario {
    return {
      id: api._id,
      nome: api.nome,
      email: api.email,
      telefone: api.telefone ?? '',
      sobrenome: api.sobrenome,
      cpf: api.cpf,
      descricaoProfissional: api.descricaoProfissional,
      tempoExperiencia: api.tempoExperiencia,
      empresaAfiliada: api.empresaAfiliada,
      tipo: api.perfil,
      dataCadastro: api.criadoEm,
    };
  }

  private tokenExpirado(token: string): boolean {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  }

  // Transforma o erro técnico do HTTP em uma mensagem simples para mostrar na tela.
  private traduzirErro(erro: unknown): Error {
    if (erro instanceof HttpErrorResponse) {
      if (erro.status === 0) {
        return new Error('Não foi possível conectar ao servidor. Tente novamente em instantes.');
      }
      const mensagem = erro.error?.message;
      if (Array.isArray(mensagem)) return new Error(mensagem.join(' '));
      if (typeof mensagem === 'string') return new Error(mensagem);
    }
    return erro instanceof Error ? erro : new Error('Erro inesperado. Tente novamente.');
  }

  private saveAccount(user: Usuario): void {
    const storage = getLocalStorage();
    if (!storage) return;

    const saved = this.getSavedAccounts();
    const updated = [user, ...saved.filter((item) => item.id !== user.id)]
      .map(({ password: _password, ...account }) => account)
      .filter((item) => item.tipo !== 'admin')
      .slice(0, 8);
    storage.setItem(this.ACCOUNTS_KEY, JSON.stringify(updated));
  }
}