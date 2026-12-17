import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('registers a provider, logs in, and persists only the JWT and safe session user', () => {
    service
      .signup({
        nome: 'Prestador Teste',
        email: 'prestador@example.com',
        password: 'Senha123!',
        tipo: 'prestador',
      })
      .subscribe((response) => {
        expect(response.usuario.tipo).toBe('prestador');
        expect(service.currentUser()?.email).toBe('prestador@example.com');
      });

    http.expectOne(environment.apiUrl + '/auth/register').flush({
      _id: 'provider-id',
      nome: 'Prestador Teste',
      email: 'prestador@example.com',
      perfil: 'prestador',
      perfis: ['prestador'],
    });
    http.expectOne(environment.apiUrl + '/auth/login').flush({
      access_token: 'jwt-token',
      usuario: {
        _id: 'provider-id',
        nome: 'Prestador Teste',
        email: 'prestador@example.com',
        perfil: 'prestador',
        perfis: ['prestador'],
      },
    });

    expect(localStorage.getItem('nahora_token')).toBe('jwt-token');
    const storedUser = JSON.parse(localStorage.getItem('nahora_user') ?? '{}') as Record<
      string,
      unknown
    >;
    expect(storedUser).toEqual(expect.objectContaining({ id: 'provider-id', tipo: 'prestador' }));
    expect(storedUser).not.toHaveProperty('password');
    expect(storedUser).not.toHaveProperty('senha');
  });

  it('clears the session on logout', () => {
    localStorage.setItem('nahora_token', 'old-token');
    localStorage.setItem(
      'nahora_user',
      JSON.stringify({
        id: 'client-id',
        nome: 'Cliente',
        email: 'cliente@example.com',
        tipo: 'cliente',
      }),
    );
    service.logout();
    expect(localStorage.getItem('nahora_token')).toBeNull();
    expect(localStorage.getItem('nahora_user')).toBeNull();
    expect(service.currentUser()).toBeNull();
  });
});
