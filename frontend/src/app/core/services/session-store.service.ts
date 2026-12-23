import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Usuario, TipoUsuario } from '../models/types';
import { getLocalStorage } from '../utils/storage';

const TOKEN_KEY = 'nahora_token';
const USER_KEY = 'nahora_user';
const LEGACY_KEYS = [
  'nahora_usuarios',
  'nahora_saved_accounts',
  'nahora_prestadores',
  'nahora_servicos',
  'nahora_agendamentos',
  'nahora_disponibilidades',
  'nahora_bloqueios',
  'nahora_categorias',
];

@Injectable({ providedIn: 'root' })
export class SessionStoreService {
  private readonly storage = getLocalStorage();
  private readonly userSubject = new BehaviorSubject<Usuario | null>(this.readUser());
  readonly user$ = this.userSubject.asObservable();

  constructor() {
    LEGACY_KEYS.forEach((key) => this.storage?.removeItem(key));
    if (!this.userSubject.value || !this.token) this.clear();
  }

  get user(): Usuario | null {
    return this.userSubject.value;
  }

  get token(): string | null {
    return this.storage?.getItem(TOKEN_KEY) ?? null;
  }

  setSession(token: string, user: Usuario): void {
    const safeUser = this.safeUser(user);
    this.storage?.setItem(TOKEN_KEY, token);
    this.storage?.setItem(USER_KEY, JSON.stringify(safeUser));
    this.userSubject.next(safeUser);
  }

  updateUser(user: Usuario): void {
    const safeUser = this.safeUser(user);
    this.storage?.setItem(USER_KEY, JSON.stringify(safeUser));
    this.userSubject.next(safeUser);
  }

  clear(): void {
    this.storage?.removeItem(TOKEN_KEY);
    this.storage?.removeItem(USER_KEY);
    this.userSubject.next(null);
  }

  private readUser(): Usuario | null {
    const raw = this.storage?.getItem(USER_KEY);
    if (!raw) return null;

    try {
      const value: unknown = JSON.parse(raw);
      if (!this.isUser(value)) {
        this.storage?.removeItem(USER_KEY);
        return null;
      }
      const safeUser = this.safeUser(value);
      this.storage?.setItem(USER_KEY, JSON.stringify(safeUser));
      return safeUser;
    } catch {
      this.storage?.removeItem(USER_KEY);
      return null;
    }
  }

  private isUser(value: unknown): value is Usuario {
    if (typeof value !== 'object' || value === null) return false;
    const user = value as Record<string, unknown>;
    const roles: TipoUsuario[] = ['cliente', 'prestador', 'profissional', 'admin'];
    return (
      typeof user['id'] === 'string' &&
      typeof user['nome'] === 'string' &&
      typeof user['email'] === 'string' &&
      typeof user['tipo'] === 'string' &&
      roles.includes(user['tipo'] as TipoUsuario)
    );
  }

  private safeUser(user: Usuario): Usuario {
    return {
      id: user.id,
      nome: user.nome,
      email: user.email,
      tipo: user.tipo,
      ...(user.perfis ? { perfis: user.perfis } : {}),
      ...(user.sobrenome ? { sobrenome: user.sobrenome } : {}),
      ...(user.telefone ? { telefone: user.telefone } : {}),
      ...(user.cpf ? { cpf: user.cpf } : {}),
      ...(user.foto ? { foto: user.foto } : {}),
      ...(user.descricaoProfissional
        ? { descricaoProfissional: user.descricaoProfissional }
        : {}),
      ...(user.tempoExperiencia ? { tempoExperiencia: user.tempoExperiencia } : {}),
      ...(user.empresaAfiliada ? { empresaAfiliada: user.empresaAfiliada } : {}),
      ...(user.dataCadastro ? { dataCadastro: user.dataCadastro } : {}),
    };
  }
}
