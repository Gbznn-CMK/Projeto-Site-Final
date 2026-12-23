import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionStoreService } from '../services/session-store.service';

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  const session = inject(SessionStoreService);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        request.url.startsWith(environment.apiUrl) &&
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {
        session.clear();
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
