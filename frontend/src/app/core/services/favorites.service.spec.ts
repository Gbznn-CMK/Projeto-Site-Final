import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { FavoritesService } from './favorites.service';
import { ProviderService } from './provider.service';

describe('FavoritesService', () => {
  let service: FavoritesService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ProviderService,
          useValue: {
            getAll: () =>
              of([
                {
                  id: 'prest-1',
                  usuarioId: 'owner-1',
                  nomeEstabelecimento: 'Barbearia Central',
                  categoria: 'Barbearia',
                  endereco: 'Rua de teste',
                  horarioFuncionamento: 'Horário a confirmar',
                },
              ]),
          },
        },
      ],
    });
    service = TestBed.inject(FavoritesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('persists favorite ids and exposes their details', () => {
    service.favoritar('prest-1').subscribe();
    expect(service.listarIds()).toBeTruthy();
    service.listarIds().subscribe((ids) => expect(ids).toEqual(['prest-1']));
    service.listarDetalhes().subscribe((lojas) => expect(lojas[0].nome).toBe('Barbearia Central'));
    service.desfavoritar('prest-1').subscribe();
    service.listarIds().subscribe((ids) => expect(ids).toEqual([]));
  });
});
