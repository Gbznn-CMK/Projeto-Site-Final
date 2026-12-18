import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppointmentService } from './appointment.service';
import { environment } from '../../../environments/environment';

describe('AppointmentService', () => {
  let service: AppointmentService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AppointmentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the authenticated user appointments from the API contract', () => {
    let result: unknown;
    service.getMine().subscribe((appointments) => (result = appointments));

    http.expectOne(environment.apiUrl + '/agendamentos/me').flush([
      {
        _id: 'appointment-1',
        clienteId: 'client-1',
        profissionalId: 'professional-1',
        estabelecimentoId: 'establishment-1',
        servicoId: 'service-1',
        dataHora: '2030-09-10T10:00:00.000Z',
        duracaoMinutos: 45,
        valor: 75,
        status: 'pendente',
      },
    ]);

    expect(result).toEqual([
      expect.objectContaining({
        id: 'appointment-1',
        clienteId: 'client-1',
        profissionalId: 'professional-1',
        estabelecimentoId: 'establishment-1',
        duracao: 45,
        valor: 75,
        status: 'pendente',
      }),
    ]);
  });

  it('sends an authorized status transition to the API', () => {
    let result: unknown;
    service.updateStatus('appointment-1', 'confirmado').subscribe((appointment) => {
      result = appointment;
    });

    const request = http.expectOne(environment.apiUrl + '/agendamentos/appointment-1/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'confirmado' });
    request.flush({
      _id: 'appointment-1',
      clienteId: 'client-1',
      profissionalId: 'professional-1',
      estabelecimentoId: 'establishment-1',
      servicoId: 'service-1',
      dataHora: '2030-09-10T10:00:00.000Z',
      duracaoMinutos: 45,
      valor: 75,
      status: 'confirmado',
    });

    expect(result).toEqual(expect.objectContaining({ status: 'confirmado' }));
  });
});
