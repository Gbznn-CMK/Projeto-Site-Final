import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RegisterComponent } from './register.component';
import { environment } from '../../../environments/environment';

@Component({ template: '' })
class TestHomeComponent {}

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'home-cliente', component: TestHomeComponent }]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requires matching passwords and a user type', () => {
    component.registerForm.setValue({
      tipoUsuario: 'cliente',
      nome: 'Ana',
      email: 'cadastro-test@example.com',
      senha: '12345678',
      confirmarSenha: '87654321',
    });
    expect(component.registerForm.hasError('passwordsMismatch')).toBe(true);
  });

  it('does not show a mismatch while the confirmation is empty', () => {
    component.selectUserType('cliente');
    component.registerForm.patchValue({
      nome: 'Ana',
      email: 'cadastro-test@example.com',
      senha: '12345678',
    });

    expect(component.registerForm.hasError('passwordsMismatch')).toBe(false);
  });

  it('registers through the API and authenticates the new account', () => {
    component.registerForm.setValue({
      tipoUsuario: 'cliente',
      nome: 'Ana',
      email: 'cadastro-test@example.com',
      senha: '12345678',
      confirmarSenha: '12345678',
    });
    component.onSubmit();

    const registerRequest = http.expectOne(environment.apiUrl + '/auth/register');
    expect(registerRequest.request.body).toEqual({
      nome: 'Ana',
      email: 'cadastro-test@example.com',
      senha: '12345678',
      perfil: 'cliente',
    });
    registerRequest.flush({
      _id: 'client-id',
      nome: 'Ana',
      email: 'cadastro-test@example.com',
      perfil: 'cliente',
    });

    const loginRequest = http.expectOne(environment.apiUrl + '/auth/login');
    expect(loginRequest.request.body).toEqual({
      email: 'cadastro-test@example.com',
      senha: '12345678',
    });
    loginRequest.flush({
      access_token: 'register-jwt',
      usuario: {
        _id: 'client-id',
        nome: 'Ana',
        email: 'cadastro-test@example.com',
        perfil: 'cliente',
      },
    });

    expect(component.registerMessage).toBe('Cadastro realizado com sucesso!');
    expect(localStorage.getItem('nahora_token')).toBe('register-jwt');
  });
});
