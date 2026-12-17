import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { getLocalStorage } from '../utils/storage';

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        request.url.startsWith(environment.apiUrl) &&
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {
        getLocalStorage()?.removeItem('nahora_token');
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
