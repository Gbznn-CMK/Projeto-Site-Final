import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorService } from './api-error.service';

describe('ApiErrorService', () => {
  const service = new ApiErrorService();

  it('explains authorization, conflicts, and validation responses', () => {
    expect(service.message(new HttpErrorResponse({ status: 401 }))).toContain('sessão expirou');
    expect(service.message(new HttpErrorResponse({ status: 403 }))).toContain('permissão');
    expect(
      service.message(
        new HttpErrorResponse({ status: 409, error: { message: 'Horário indisponível.' } }),
      ),
    ).toBe('Horário indisponível.');
    expect(
      service.message(
        new HttpErrorResponse({
          status: 400,
          error: { message: ['E-mail inválido.', 'Nome obrigatório.'] },
        }),
      ),
    ).toBe('E-mail inválido. Nome obrigatório.');
  });
});
