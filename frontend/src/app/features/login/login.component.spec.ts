import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LoginComponent } from './login.component';
import { environment } from '../../../environments/environment';

@Component({ template: '' })
class TestHomeComponent {}

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'home-cliente', component: TestHomeComponent }]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows validation errors for an invalid form', () => {
    component.onSubmit();
    expect(component.loginForm.invalid).toBe(true);
    expect(component.loginMessage).toBe('');
    http.expectNone(environment.apiUrl + '/auth/login');
  });

  it('authenticates with the API and stores the returned JWT', () => {
    component.loginForm.setValue({
      email: 'cliente@example.com',
      senha: 'Senha123!',
    });
    component.onSubmit();

    const request = http.expectOne(environment.apiUrl + '/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'cliente@example.com',
      senha: 'Senha123!',
    });
    request.flush({
      access_token: 'login-jwt',
      usuario: {
        _id: 'client-id',
        nome: 'Cliente',
        email: 'cliente@example.com',
        perfil: 'cliente',
      },
    });

    expect(component.loginMessage).toBe('Login realizado com sucesso!');
    expect(localStorage.getItem('nahora_token')).toBe('login-jwt');
  });
});
