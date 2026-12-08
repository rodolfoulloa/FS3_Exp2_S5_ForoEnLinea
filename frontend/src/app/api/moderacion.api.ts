import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AccionModeracion, EstadoReporte, MotivoReporte, Reporte, TipoContenido } from '../models/modelos';

export interface ReporteRequest {
  tipoContenido: TipoContenido;
  contenidoId: number;
  motivo: MotivoReporte;
  detalle?: string;
}

/** Cifras del panel del administrador (GET /moderacion/resumen). */
export interface ResumenModeracion {
  reportesPendientes: number;
  reportesResueltos: number;
  reportesDescartados: number;
  temasBaneados: number;
  comentariosBaneados: number;
  restauraciones: number;
}

/** Segmento de la URL de ms-moderacion para cada tipo de contenido. */
const RUTA: Record<TipoContenido, string> = { TEMA: 'temas', COMENTARIO: 'comentarios' };

/**
 * Acceso a ms-moderacion (patrón Proxy/Repository): reportes de los usuarios
 * y decisiones del administrador (banear, restaurar y descartar).
 */
@Injectable({ providedIn: 'root' })
export class ModeracionApi {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apis.moderacionUrl;

  reportar(datos: ReporteRequest): Observable<Reporte> {
    return this.http.post<Reporte>(`${this.url}/reportes`, datos);
  }

  reportes(estado?: EstadoReporte): Observable<Reporte[]> {
    const params = estado ? new HttpParams().set('estado', estado) : new HttpParams();
    return this.http.get<Reporte[]>(`${this.url}/reportes`, { params });
  }

  descartar(reporteId: number, motivo: string): Observable<Reporte> {
    return this.http.patch<Reporte>(`${this.url}/reportes/${reporteId}/descartar`, { motivo });
  }

  banear(tipo: TipoContenido, id: number, motivo: string): Observable<AccionModeracion> {
    return this.http.post<AccionModeracion>(`${this.url}/moderacion/${RUTA[tipo]}/${id}/banear`, { motivo });
  }

  restaurar(tipo: TipoContenido, id: number, motivo: string): Observable<AccionModeracion> {
    return this.http.post<AccionModeracion>(`${this.url}/moderacion/${RUTA[tipo]}/${id}/restaurar`, { motivo });
  }

  acciones(): Observable<AccionModeracion[]> {
    return this.http.get<AccionModeracion[]>(`${this.url}/moderacion/acciones`);
  }

  resumen(): Observable<ResumenModeracion> {
    return this.http.get<ResumenModeracion>(`${this.url}/moderacion/resumen`);
  }
}
