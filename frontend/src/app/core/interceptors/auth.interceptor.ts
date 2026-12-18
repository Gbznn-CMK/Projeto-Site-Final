import { HttpInterceptorFn } from '@angular/common/http';
import { API_URL } from '../config/api';
import { getLocalStorage } from '../utils/storage';

// Anexa o token (crachá de login) em toda chamada feita para o nosso back-end.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = getLocalStorage()?.getItem('nahora_token');

  if (!token || !req.url.startsWith(API_URL)) {
    return next(req);
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};