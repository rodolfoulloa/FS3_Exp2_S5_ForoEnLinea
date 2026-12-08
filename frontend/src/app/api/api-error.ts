import { HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, firstValueFrom, map, of } from 'rxjs';
import { Resultado } from '../models/modelos';

/** Cuerpo de error de los microservicios (ErrorResponse del arquetipo). */
interface CuerpoError {
  error?: string;
  detalle?: Record<string, string> | null;
}

/**
 * Traduce un error HTTP de los microservicios a un mensaje para el usuario.
 *  - 0, 502, 503 y 504: el microservicio no responde.
 *  - 400 con detalle: los mensajes de validación de cada campo.
 *  - Otros: el mensaje "error" del ErrorResponse, o uno genérico.
 */
export function mensajeDeError(err: unknown): string {
  if (!(err instanceof HttpErrorResponse)) {
    return 'Ocurrió un error inesperado. Intente nuevamente';
  }
  if ([0, 502, 503, 504].includes(err.status)) {
    return 'No se pudo conectar con el servidor. Verifique que los microservicios estén en ejecución';
  }
  const cuerpo = (typeof err.error === 'object' ? err.error : null) as CuerpoError | null;
  const detalle = cuerpo?.detalle ? Object.values(cuerpo.detalle).join('. ') : '';
  if (err.status === 400 && detalle) {
    return detalle;
  }
  return cuerpo?.error ?? `Error del servidor (${err.status}). Intente nuevamente`;
}

/**
 * Ejecuta una petición y la convierte en un Resultado: { ok: true, valor } o
 * { ok: false, error } con el mensaje del microservicio. Así las vistas no
 * manejan excepciones HTTP.
 */
export function aResultado<T>(peticion: Observable<T>): Promise<Resultado<T>> {
  return firstValueFrom(
    peticion.pipe(
      map((valor): Resultado<T> => ({ ok: true, valor })),
      catchError((err: unknown) => of<Resultado<T>>({ ok: false, error: mensajeDeError(err) })),
    ),
  );
}
