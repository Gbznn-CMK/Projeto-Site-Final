import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Usuario } from '../models/types';
import { ApiUser, BackendApiService } from './backend-api.service';

@Injectable({ providedIn: 'root' })
export class UserService {
  constructor(private readonly api: BackendApiService) {}

  getById(id: string): Observable<Usuario> {
    return this.api.getUser(id).pipe(map((user) => this.toUsuario(user)));
  }

  private toUsuario(user: ApiUser): Usuario {
    return {
      id: user._id,
      nome: user.nome,
      email: user.email,
      tipo: user.perfil,
      perfis: user.perfis ?? [user.perfil],
    };
  }
}
