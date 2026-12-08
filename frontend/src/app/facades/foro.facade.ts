import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { aResultado } from '../api/api-error';
import { ForoApi } from '../api/foro.api';
import { ModeracionApi } from '../api/moderacion.api';
import { Categoria, Comentario, MotivoReporte, Reporte, Resultado, Tema, TipoContenido } from '../models/modelos';
import { SesionFacade } from './sesion.facade';

export interface DatosTema {
  titulo: string;
  contenido: string;
  categoriaId: number;
}

export type OrdenTemas = 'recientes' | 'populares' | 'comentados';

/** Tema con los datos que necesitan las vistas: su categoría completa y la cantidad de comentarios. */
export type TemaVista = Omit<Tema, 'categoria' | 'comentarios'> & {
  categoria?: Categoria;
  comentarios: number;
};

const CRITERIOS: Record<OrdenTemas, (a: TemaVista, b: TemaVista) => number> = {
  recientes: (a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion),
  populares: (a, b) => b.vistas - a.vistas,
  comentados: (a, b) => b.comentarios - a.comentarios,
};

/** Ordena una lista de temas sin modificar la original. */
export function ordenarTemas(temas: TemaVista[], orden: OrdenTemas): TemaVista[] {
  return [...temas].sort(CRITERIOS[orden]);
}

/**
 * FACADE del foro (Controlador del MVC): búsqueda, visualización, publicación,
 * comentarios y reportes. Consume ms-foro (ForoApi) y ms-moderacion
 * (ModeracionApi); las vistas solo hablan con este facade.
 *
 * Los datos se guardan en signals con arreglos (categorías, temas y mis
 * temas). Observer: las vistas y los computed se actualizan solos cuando un
 * arreglo cambia.
 */
@Injectable({ providedIn: 'root' })
export class ForoFacade {
  private readonly api = inject(ForoApi);
  private readonly moderacionApi = inject(ModeracionApi);
  private readonly sesion = inject(SesionFacade);

  private readonly listaCategorias = signal<Categoria[]>([]);
  private readonly listaTemas = signal<Tema[]>([]);
  private readonly listaMisTemas = signal<Tema[]>([]);

  /** true mientras se cargan las categorías y los temas. */
  readonly cargando = signal(false);
  /** Mensaje si la última carga falló (por ejemplo, ms-foro detenido). */
  readonly errorCarga = signal<string | null>(null);

  readonly categorias = this.listaCategorias.asReadonly();

  /** Temas activos con su categoría (GET /temas). */
  readonly temasActivos = computed<TemaVista[]>(() => this.listaTemas().map((t) => this.aVista(t)));

  /** Categorías con la cantidad de temas activos. */
  readonly categoriasConConteo = computed(() =>
    this.categorias().map((c) => ({ ...c, temas: this.temasActivos().filter((t) => t.categoriaId === c.id).length })),
  );

  readonly estadisticas = computed(() => ({
    temas: this.temasActivos().length,
    comentarios: this.temasActivos().reduce((suma, t) => suma + t.comentarios, 0),
    categorias: this.categorias().length,
  }));

  /** Temas del usuario conectado, incluidos los baneados (para que vea el motivo). */
  readonly misTemas = computed<TemaVista[]>(() =>
    ordenarTemas(this.listaMisTemas().map((t) => this.aVista(t)), 'recientes'),
  );

  /** Carga las categorías y los temas activos (GET /categorias y GET /temas). */
  async cargar(): Promise<void> {
    this.cargando.set(true);
    const r = await aResultado(forkJoin([this.api.categorias(), this.api.temas()]));
    this.cargando.set(false);
    if (r.ok) {
      const [categorias, temas] = r.valor;
      this.listaCategorias.set(categorias);
      this.listaTemas.set(temas);
      this.errorCarga.set(null);
    } else {
      this.errorCarga.set(r.error);
    }
  }

  categoria(id: number): Categoria | undefined {
    return this.categorias().find((c) => c.id === id);
  }

  /**
   * Vuelve a asociar la categoría de un tema. Se usa dentro de computed: si las
   * categorías llegan después que el tema, la vista se actualiza sola.
   */
  conCategoria(t: TemaVista): TemaVista {
    return { ...t, categoria: this.categoria(t.categoriaId) };
  }

  /**
   * Búsqueda en ms-foro (GET /temas?q=&categoriaId=) con el orden elegido.
   * El texto se busca en el título y el contenido.
   */
  async buscar(texto = '', categoriaId?: number | null, orden: OrdenTemas = 'recientes'): Promise<Resultado<TemaVista[]>> {
    const r = await aResultado(this.api.temas({ q: texto, categoriaId }));
    return r.ok ? { ok: true, valor: ordenarTemas(r.valor.map((t) => this.aVista(t)), orden) } : r;
  }

  /** Carga los temas del usuario conectado: activos y baneados (GET /temas?autorId=). */
  async cargarMisTemas(): Promise<Resultado> {
    const u = this.sesion.usuario();
    if (!u) return { ok: false, error: 'Debe iniciar sesión' };
    const r = await aResultado(
      forkJoin([this.api.temas({ autorId: u.id }), this.api.temas({ autorId: u.id, estado: 'BANEADO' })]),
    );
    if (!r.ok) return r;
    this.listaMisTemas.set([...r.valor[0], ...r.valor[1]]);
    return { ok: true, valor: undefined };
  }

  /** Ver un tema (GET /temas/{id}): suma una visita. Un tema baneado responde con el motivo. */
  async verTema(id: number): Promise<Resultado<TemaVista>> {
    const r = await aResultado(this.api.verTema(id));
    if (!r.ok) return r;
    this.reemplazarEnListas(r.valor);
    return { ok: true, valor: this.aVista(r.valor) };
  }

  /** Un tema sin sumar visitas (GET /temas/{id}/estado), para el formulario de edición. */
  async obtenerTema(id: number): Promise<Resultado<TemaVista>> {
    const r = await aResultado(this.api.obtenerTema(id));
    return r.ok ? { ok: true, valor: this.aVista(r.valor) } : r;
  }

  /** Comentarios visibles de un tema, del más antiguo al más nuevo (GET /temas/{id}/comentarios). */
  async comentariosDe(temaId: number): Promise<Resultado<Comentario[]>> {
    const r = await aResultado(this.api.comentarios(temaId));
    return r.ok ? { ok: true, valor: [...r.valor].sort((a, b) => a.fecha.localeCompare(b.fecha)) } : r;
  }

  /** Publica un tema (POST /temas): ms-foro valida al autor en ms-usuarios. */
  async publicar(datos: DatosTema): Promise<Resultado<Tema>> {
    if (!this.sesion.usuario()) return { ok: false, error: 'Debe iniciar sesión para publicar' };
    const r = await aResultado(this.api.publicar(this.limpiar(datos)));
    if (r.ok) {
      this.listaTemas.update((l) => [r.valor, ...l]);
      this.listaMisTemas.update((l) => [r.valor, ...l]);
    }
    return r;
  }

  /** Edita un tema (PUT /temas/{id}): solo el autor y si no está baneado. */
  async editarTema(id: number, datos: DatosTema): Promise<Resultado<Tema>> {
    const r = await aResultado(this.api.editarTema(id, this.limpiar(datos)));
    if (r.ok) this.reemplazarEnListas(r.valor);
    return r;
  }

  /** Elimina un tema y sus comentarios (DELETE /temas/{id}): el autor o un ADMIN. */
  async eliminarTema(id: number): Promise<Resultado> {
    const r = await aResultado(this.api.eliminarTema(id));
    if (r.ok) {
      this.listaTemas.update((l) => l.filter((t) => t.id !== id));
      this.listaMisTemas.update((l) => l.filter((t) => t.id !== id));
    }
    return r;
  }

  async comentar(temaId: number, contenido: string): Promise<Resultado<Comentario>> {
    if (!this.sesion.usuario()) return { ok: false, error: 'Debe iniciar sesión para comentar' };
    const r = await aResultado(this.api.comentar(temaId, contenido.trim()));
    if (r.ok) this.sumarComentarios(temaId, 1);
    return r;
  }

  async editarComentario(id: number, contenido: string): Promise<Resultado<Comentario>> {
    return aResultado(this.api.editarComentario(id, contenido.trim()));
  }

  async eliminarComentario(comentario: Comentario): Promise<Resultado> {
    const r = await aResultado(this.api.eliminarComentario(comentario.id));
    if (r.ok) this.sumarComentarios(comentario.temaId, -1);
    return r;
  }

  /**
   * Reportar contenido (POST /reportes en ms-moderacion). ms-moderacion valida
   * que no sea propio, que no esté baneado y que no se repita el reporte.
   */
  async reportar(tipo: TipoContenido, contenidoId: number, motivo: MotivoReporte, detalle?: string): Promise<Resultado<Reporte>> {
    if (!this.sesion.usuario()) return { ok: false, error: 'Debe iniciar sesión para reportar' };
    return aResultado(
      this.moderacionApi.reportar({ tipoContenido: tipo, contenidoId, motivo, detalle: detalle?.trim() || undefined }),
    );
  }

  /** Saca un tema de la lista de activos (por ejemplo, cuando un ADMIN lo banea). */
  quitarTema(id: number): void {
    this.listaTemas.update((l) => l.filter((t) => t.id !== id));
  }

  // ===== Ayudantes =====

  private aVista(t: Tema): TemaVista {
    const { categoria: _nombre, comentarios, ...resto } = t;
    return { ...resto, categoria: this.categoria(t.categoriaId), comentarios: comentarios ?? 0 };
  }

  private limpiar(datos: DatosTema): DatosTema {
    return { titulo: datos.titulo.trim(), contenido: datos.contenido.trim(), categoriaId: datos.categoriaId };
  }

  /** Actualiza un tema en los arreglos donde aparezca. */
  private reemplazarEnListas(tema: Tema): void {
    const reemplazar = (l: Tema[]) => l.map((t) => (t.id === tema.id ? tema : t));
    this.listaTemas.update(reemplazar);
    this.listaMisTemas.update(reemplazar);
  }

  private sumarComentarios(temaId: number, delta: number): void {
    this.listaTemas.update((l) =>
      l.map((t) => (t.id === temaId ? { ...t, comentarios: Math.max(0, (t.comentarios ?? 0) + delta) } : t)),
    );
  }
}
