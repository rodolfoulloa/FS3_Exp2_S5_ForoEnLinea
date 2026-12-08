import { Injectable, computed, signal } from '@angular/core';
import { Usuario } from '../models/modelos';

const CLAVE_SESION = 'agora.sesion';

/**
 * Usuario conectado, guardado en sessionStorage para que la sesión sobreviva a
 * una recarga de la página. Es un servicio aparte del SesionFacade para que el
 * interceptor HTTP lo pueda leer sin crear una dependencia circular
 * (HttpClient -> interceptor -> facade -> API -> HttpClient).
 */
@Injectable({ providedIn: 'root' })
export class SesionStore {
  private readonly actual = signal<Usuario | null>(this.leer());

  /** Usuario conectado (o null). Patrón Observer: es un signal. */
  readonly usuario = this.actual.asReadonly();
  readonly id = computed(() => this.actual()?.id ?? null);

  guardar(usuario: Usuario | null): void {
    this.actual.set(usuario);
    try {
      if (usuario) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
      else sessionStorage.removeItem(CLAVE_SESION);
    } catch {
      // Sin almacenamiento: la sesión dura mientras la pestaña esté abierta.
    }
  }

  private leer(): Usuario | null {
    try {
      const json = sessionStorage.getItem(CLAVE_SESION);
      return json ? (JSON.parse(json) as Usuario) : null;
    } catch {
      return null;
    }
  }
}
