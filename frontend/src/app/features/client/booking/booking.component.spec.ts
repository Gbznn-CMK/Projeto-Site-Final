import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { AppointmentService } from '../../../core/services/appointment.service';
import { ProviderService } from '../../../core/services/provider.service';
import { ServiceCatalogService } from '../../../core/services/service-catalog.service';
import { BookingComponent } from './booking.component';

describe('BookingComponent', () => {
  let fixture: ComponentFixture<BookingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: (name: string) => (name === 'prestadorId' ? 'est-1' : null) },
              queryParamMap: { get: () => null },
            },
          },
        },
        {
          provide: AuthService,
          useValue: { currentUser: signal({ id: 'client-1', nome: 'Cliente', tipo: 'cliente' }) },
        },
        {
          provide: ProviderService,
          useValue: {
            getById: () =>
              of({
                id: 'est-1',
                usuarioId: 'owner-1',
                nomeEstabelecimento: 'Estabelecimento',
                categoria: 'Beleza',
                endereco: 'Rua de teste',
                horarioFuncionamento: 'Horário a confirmar',
              }),
          },
        },
        {
          provide: ServiceCatalogService,
          useValue: {
            getByPrestador: () =>
              of([
                {
                  id: 'service-1',
                  prestadorId: 'est-1',
                  nome: 'Corte',
                  descricao: '',
                  duracaoMinutos: 30,
                  preco: 50,
                  ativo: true,
                  profissionais: [
                    { id: 'professional-1', usuarioId: 'user-2', especialidade: 'Corte' },
                  ],
                },
              ]),
          },
        },
        { provide: AppointmentService, useValue: { create: () => of({}) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BookingComponent);
    await fixture.whenStable();
  });

  it('loads real catalog data for the selected establishment', () => {
    expect(fixture.componentInstance.prestador?.id).toBe('est-1');
    expect(fixture.componentInstance.servicos[0].id).toBe('service-1');
    expect(fixture.componentInstance.selectedProfessionalId).toBe('professional-1');
  });
});
