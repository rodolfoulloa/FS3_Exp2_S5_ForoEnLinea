import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { SesionStore } from './sesion-store';

/** Header con que los microservicios identifican a quien hace la solicitud. */
export const HEADER_USUARIO = 'X-Usuario-Id';

/**
 * Interceptor HTTP: agrega el header X-Usuario-Id con el ID del usuario
 * conectado a cada solicitud dirigida a los microservicios de Ágora. Así los
 * servicios de API no repiten esa lógica y cada microservicio valida el rol.
 */
export const usuarioIdInterceptor: HttpInterceptorFn = (req, next) => {
  const id = inject(SesionStore).id();
  const { usuariosUrl, foroUrl, moderacionUrl } = environment.apis;
  const esApiPropia = [usuariosUrl, foroUrl, moderacionUrl].some((base) => req.url.startsWith(base));
  if (id == null || !esApiPropia || req.headers.has(HEADER_USUARIO)) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { [HEADER_USUARIO]: String(id) } }));
};
