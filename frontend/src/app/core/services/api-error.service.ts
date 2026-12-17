import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class ApiErrorService {
  message(error: unknown, fallback = 'Não foi possível concluir a solicitação.'): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error ? error.message : fallback;
    }

    if (error.status === 0) return 'Não foi possível conectar à API.';
    if (error.status === 401) return 'Sua sessão expirou. Entre novamente.';
    if (error.status === 403) return 'Você não tem permissão para esta ação.';
    const backendMessage = error.error?.message;
    if (error.status === 409) {
      return (
        this.toMessage(backendMessage) ??
        'Este horário ou registro já está em uso. Atualize os dados e tente novamente.'
      );
    }
    if (error.status === 400 || error.status === 422) {
      const validationMessage = this.toMessage(backendMessage);
      if (validationMessage) return validationMessage;
      return 'Revise os dados informados e tente novamente.';
    }

    return this.toMessage(backendMessage) ?? fallback;
  }

  private toMessage(message: unknown): string | undefined {
    if (Array.isArray(message)) return message.join(' ');
    return typeof message === 'string' ? message : undefined;
  }
}
