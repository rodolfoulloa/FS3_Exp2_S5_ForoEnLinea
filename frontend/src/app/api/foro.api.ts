import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Categoria, Comentario, EstadoContenido, Tema } from '../models/modelos';

export interface TemaRequest {
  titulo: string;
  contenido: string;
  categoriaId: number;
}

export interface FiltrosTemas {
  q?: string;
  categoriaId?: number | null;
  autorId?: number;
  estado?: EstadoContenido;
}

/**
 * Acceso a ms-foro (patrón Proxy/Repository): categorías, búsqueda,
 * visualización y publicación de temas, y comentarios.
 */
@Injectable({ providedIn: 'root' })
export class ForoApi {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apis.foroUrl;

  categorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(`${this.url}/categorias`);
  }

  /** GET /temas con filtros opcionales (texto, categoría, autor y estado). */
  temas(filtros: FiltrosTemas = {}): Observable<Tema[]> {
    let params = new HttpParams();
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros.categoriaId) params = params.set('categoriaId', filtros.categoriaId);
    if (filtros.autorId) params = params.set('autorId', filtros.autorId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<Tema[]>(`${this.url}/temas`, { params });
  }

  /** Ver un tema: suma una visita. Responde 410 si el tema fue baneado. */
  verTema(id: number): Observable<Tema> {
    return this.http.get<Tema>(`${this.url}/temas/${id}`);
  }

  /** Datos de un tema sin sumar una visita (GET /temas/{id}/estado), por ejemplo para editarlo. */
  obtenerTema(id: number): Observable<Tema> {
    return this.http.get<Tema>(`${this.url}/temas/${id}/estado`);
  }

  publicar(datos: TemaRequest): Observable<Tema> {
    return this.http.post<Tema>(`${this.url}/temas`, datos);
  }

  editarTema(id: number, datos: TemaRequest): Observable<Tema> {
    return this.http.put<Tema>(`${this.url}/temas/${id}`, datos);
  }

  eliminarTema(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/temas/${id}`);
  }

  comentarios(temaId: number): Observable<Comentario[]> {
    return this.http.get<Comentario[]>(`${this.url}/temas/${temaId}/comentarios`);
  }

  comentar(temaId: number, contenido: string): Observable<Comentario> {
    return this.http.post<Comentario>(`${this.url}/temas/${temaId}/comentarios`, { contenido });
  }

  editarComentario(id: number, contenido: string): Observable<Comentario> {
    return this.http.put<Comentario>(`${this.url}/comentarios/${id}`, { contenido });
  }

  eliminarComentario(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/comentarios/${id}`);
  }

  /** Comentarios baneados (solo ADMIN), para el panel de contenido moderado. */
  comentariosBaneados(): Observable<Comentario[]> {
    return this.http.get<Comentario[]>(`${this.url}/comentarios`, { params: { estado: 'BANEADO' } });
  }
}
