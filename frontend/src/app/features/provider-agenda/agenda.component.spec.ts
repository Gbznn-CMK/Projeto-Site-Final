import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { AppointmentService } from '../../core/services/appointment.service';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { AgendaComponent } from './agenda.component';

describe('AgendaComponent', () => {
  let fixture: ComponentFixture<AgendaComponent>;
  const appointment = {
    id: 'appointment-1',
    clienteId: 'client-123456',
    prestadorId: 'establishment-1',
    estabelecimentoId: 'establishment-1',
    profissionalId: 'professional-1',
    servicoId: 'service-1',
    dataHora: '2030-09-10T10:00:00.000Z',
    duracao: 45,
    duracaoMinutos: 45,
    status: 'pendente' as const,
    valor: 75,
  };
  const statusUpdates: string[] = [];

  beforeEach(async () => {
    statusUpdates.length = 0;
    await TestBed.configureTestingModule({
      imports: [AgendaComponent],
      providers: [
        { provide: AuthService, useValue: { isUserType: () => true } },
        {
          provide: AppointmentService,
          useValue: {
            getMine: () => of([appointment]),
            updateStatus: (_id: string, status: string) => {
              statusUpdates.push(status);
              return of({ ...appointment, status });
            },
          },
        },
        {
          provide: ServiceCatalogService,
          useValue: {
            getById: () => of({ id: 'service-1', nome: 'Corte' }),
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AgendaComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('shows only actions valid for the appointment status and confirms cancellation', () => {
    const component = fixture.componentInstance;
    const buttons = fixture.nativeElement.textContent as string;
    expect(buttons).toContain('Confirmar');
    expect(buttons).toContain('Cancelar');
    expect(buttons).not.toContain('Concluir');

    component.changeStatus(appointment, 'concluido');
    expect(statusUpdates).toEqual([]);

    component.changeStatus(appointment, 'cancelado');
    expect(component.pendingAction?.status).toBe('cancelado');
    expect(statusUpdates).toEqual([]);

    component.confirmStatusChange();
    expect(statusUpdates).toEqual(['cancelado']);
  });
});
