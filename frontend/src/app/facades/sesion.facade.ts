import { Injectable, computed, inject } from '@angular/core';
import { map } from 'rxjs';
import { aResultado } from '../api/api-error';
import { SesionStore } from '../api/sesion-store';
import { UsuariosApi } from '../api/usuarios.api';
import { Resultado, Usuario } from '../models/modelos';

/** Datos del formulario de registro. */
export interface DatosRegistro {
  nombre: string;
  alias: string;
  email: string;
  password: string;
  confirmacion: string;
  aceptaNormas: boolean;
}

/** Datos editables del perfil. */
export interface DatosPerfil {
  nombre: string;
  alias: string;
  email: string;
  biografia?: string;
}

/** Respuesta del paso 1 de la recuperación de contraseña. */
export interface SolicitudRecuperacion {
  mensaje: string;
  codigo?: string;
}

/**
 * FACADE de sesión (rol de Controlador en el arquetipo MVC): inicio de sesión,
 * registro, recuperación de contraseña y perfil. Consume ms-usuarios por medio
 * de UsuariosApi; las vistas solo hablan con este facade.
 *
 * Observer: el usuario conectado es un signal; la barra de navegación, los
 * guards y las pantallas reaccionan solos cuando inicia o cierra sesión.
 */
@Injectable({ providedIn: 'root' })
export class SesionFacade {
  private readonly api = inject(UsuariosApi);
  private readonly store = inject(SesionStore);

  /** Usuario conectado (o null), guardado en sessionStorage. */
  readonly usuario = this.store.usuario;
  readonly conectado = computed(() => this.usuario() !== null);
  readonly esAdmin = computed(() => this.usuario()?.rol === 'ADMIN');

  /** Inicio de sesión con email o alias (POST /auth/login). */
  async login(credencial: string, password: string): Promise<Resultado<Usuario>> {
    const r = await aResultado(this.api.login(credencial.trim(), password).pipe(map((res) => res.usuario)));
    if (r.ok) this.store.guardar(r.valor);
    return r;
  }

  logout(): void {
    this.store.guardar(null);
  }

  /** Registro público (POST /auth/registro): la cuenta queda con rol USUARIO y la sesión iniciada. */
  async registrar(datos: DatosRegistro): Promise<Resultado<Usuario>> {
    const r = await aResultado(
      this.api.registrar({
        nombre: datos.nombre.trim(),
        alias: datos.alias.trim(),
        email: datos.email.trim().toLowerCase(),
        password: datos.password,
        confirmacion: datos.confirmacion,
        aceptaNormas: datos.aceptaNormas,
      }),
    );
    if (r.ok) this.store.guardar(r.valor);
    return r;
  }

  /**
   * Paso 1 de la recuperación (POST /auth/recuperar): ms-usuarios genera un
   * código de 6 dígitos. Como no hay envío de correos, lo devuelve para
   * mostrarlo en pantalla (simulando el email).
   */
  async solicitarRecuperacion(email: string): Promise<Resultado<SolicitudRecuperacion>> {
    return aResultado(
      this.api
        .recuperar(email.trim().toLowerCase())
        .pipe(map((res) => ({ mensaje: res.mensaje, codigo: res.codigoSimulado ?? undefined }))),
    );
  }

  /** Paso 2 de la recuperación (POST /auth/restablecer): valida el código y guarda la nueva contraseña. */
  async restablecer(email: string, codigo: string, nuevaPassword: string, confirmacion: string): Promise<Resultado> {
    return aResultado(
      this.api.restablecer(email.trim().toLowerCase(), codigo, nuevaPassword, confirmacion).pipe(map(() => undefined)),
    );
  }

  /** Modificación de perfil del usuario conectado (PUT /usuarios/{id}). */
  async actualizarPerfil(datos: DatosPerfil): Promise<Resultado<Usuario>> {
    const actual = this.usuario();
    if (!actual) return { ok: false, error: 'Debe iniciar sesión' };
    const r = await aResultado(
      this.api.actualizar(actual.id, {
        nombre: datos.nombre.trim(),
        alias: datos.alias.trim(),
        email: datos.email.trim().toLowerCase(),
        biografia: datos.biografia?.trim() || null,
      }),
    );
    if (r.ok) this.store.guardar(r.valor);
    return r;
  }

  /** Cambio de contraseña (PUT /usuarios/{id}/password). */
  async cambiarPassword(actual: string, nueva: string, confirmacion: string): Promise<Resultado> {
    const u = this.usuario();
    if (!u) return { ok: false, error: 'Debe iniciar sesión' };
    return aResultado(this.api.cambiarPassword(u.id, actual, nueva, confirmacion).pipe(map(() => undefined)));
  }

  /** El usuario elimina su propia cuenta (DELETE /usuarios/{id}) y se cierra la sesión. */
  async eliminarCuenta(): Promise<Resultado> {
    const u = this.usuario();
    if (!u) return { ok: false, error: 'Debe iniciar sesión' };
    const r = await aResultado(this.api.eliminar(u.id));
    if (r.ok) this.logout();
    return r;
  }
}
