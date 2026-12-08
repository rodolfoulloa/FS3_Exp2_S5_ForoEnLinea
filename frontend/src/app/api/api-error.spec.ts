import { HttpErrorResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { errorHttp } from '../../testing/apis-falsas';
import { aResultado, mensajeDeError } from './api-error';

/** Traducción de los errores HTTP de los microservicios a mensajes para el usuario. */
describe('mensajeDeError y aResultado', () => {
  const error = (status: number, cuerpo: unknown) => new HttpErrorResponse({ status, error: cuerpo });

  it('un error que no es HTTP da un mensaje genérico', () => {
    expect(mensajeDeError(new Error('x'))).toContain('error inesperado');
  });

  it('si el microservicio no responde (0, 502, 503, 504) avisa que no hay conexión', () => {
    for (const status of [0, 502, 503, 504]) {
      expect(mensajeDeError(error(status, null))).toContain('No se pudo conectar con el servidor');
    }
  });

  it('un 400 con detalle muestra los mensajes de cada campo', () => {
    const cuerpo = { error: 'Datos inválidos', detalle: { titulo: 'El título es obligatorio', contenido: 'Muy corto' } };
    expect(mensajeDeError(error(400, cuerpo))).toBe('El título es obligatorio. Muy corto');
  });

  it('otros errores usan el mensaje "error" del ErrorResponse', () => {
    expect(mensajeDeError(error(409, { error: 'El alias ya está en uso' }))).toBe('El alias ya está en uso');
    expect(mensajeDeError(error(400, { error: 'Datos inválidos', detalle: null }))).toBe('Datos inválidos');
  });

  it('sin cuerpo JSON usa un mensaje con el código', () => {
    expect(mensajeDeError(error(500, 'texto plano'))).toBe('Error del servidor (500). Intente nuevamente');
  });

  it('aResultado() convierte una respuesta en { ok: true, valor }', async () => {
    expect(await aResultado(of(42))).toEqual({ ok: true, valor: 42 });
  });

  it('aResultado() convierte un error en { ok: false, error } con el mensaje del microservicio', async () => {
    expect(await aResultado(errorHttp(404, 'No existe un tema con ID 9'))).toEqual({
      ok: false,
      error: 'No existe un tema con ID 9',
    });
  });
});
