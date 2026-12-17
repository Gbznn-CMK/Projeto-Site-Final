import { Injectable } from '@angular/core';
import { ApiProfessional, BackendApiService } from './backend-api.service';

@Injectable({ providedIn: 'root' })
export class ProfessionalService {
  constructor(private readonly api: BackendApiService) {}

  listByEstablishment(establishmentId: string) {
    return this.api.listProfessionals(establishmentId);
  }

  createForEstablishment(
    establishmentId: string,
    payload: { email: string; especialidade: string; bio?: string },
  ) {
    return this.api.createProfessional(establishmentId, payload);
  }

  associateWithService(serviceId: string, professionalId: string) {
    return this.api
      .associateProfessional(serviceId, professionalId);
  }

  removeFromService(serviceId: string, professionalId: string) {
    return this.api.removeProfessional(serviceId, professionalId);
  }
}
