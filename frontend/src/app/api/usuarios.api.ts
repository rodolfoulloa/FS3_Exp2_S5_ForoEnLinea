import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Rol, Usuario } from '../models/modelos';

export interface RegistroRequest {
  nombre: string;
  alias: string;
  email: string;
  password: string;
  confirmacion: string;
  aceptaNormas: boolean;
}

export interface PerfilRequest {
  nombre: string;
  alias: string;
  email: string;
  biografia?: string | null;
}

export interface LoginResponse {
  mensaje: string;
  usuario: Usuario;
}

export interface RecuperarResponse {
  mensaje: string;
  /** Código de 6 dígitos: como no hay envío de correos, ms-usuarios lo devuelve para mostrarlo. */
  codigoSimulado?: string | null;
  expira?: string | null;
}

/**
 * Acceso a ms-usuarios (patrón Proxy/Repository): una función por endpoint.
 * Devuelve Observables (patrón Observer). El header X-Usuario-Id lo agrega
 * el interceptor.
 */
@Injectable({ providedIn: 'root' })
export class UsuariosApi {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apis.usuariosUrl;

  // ===== /auth =====
  login(usuario: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.url}/auth/login`, { usuario, password });
  }

  registrar(datos: RegistroRequest): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.url}/auth/registro`, datos);
  }

  recuperar(email: string): Observable<RecuperarResponse> {
    return this.http.post<RecuperarResponse>(`${this.url}/auth/recuperar`, { email });
  }

  restablecer(email: string, codigo: string, nuevaPassword: string, confirmacion: string): Observable<unknown> {
    return this.http.post(`${this.url}/auth/restablecer`, { email, codigo, nuevaPassword, confirmacion });
  }

  // ===== /usuarios =====
  obtener(id: number): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.url}/usuarios/${id}`);
  }

  /** Lista de usuarios (solo ADMIN), con filtros opcionales por rol y texto. */
  listar(filtros: { rol?: Rol; q?: string } = {}): Observable<Usuario[]> {
    let params = new HttpParams();
    if (filtros.rol) params = params.set('rol', filtros.rol);
    if (filtros.q) params = params.set('q', filtros.q);
    return this.http.get<Usuario[]>(`${this.url}/usuarios`, { params });
  }

  actualizar(id: number, datos: PerfilRequest): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/usuarios/${id}`, datos);
  }

  cambiarPassword(id: number, actual: string, nueva: string, confirmacion: string): Observable<unknown> {
    return this.http.put(`${this.url}/usuarios/${id}/password`, { actual, nueva, confirmacion });
  }

  cambiarRol(id: number, rol: Rol): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.url}/usuarios/${id}/rol`, { rol });
  }

  cambiarEstado(id: number, activo: boolean): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.url}/usuarios/${id}/estado`, { activo });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/usuarios/${id}`);
  }
}
