import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { aResultado } from '../api/api-error';
import { ForoApi } from '../api/foro.api';
import { ModeracionApi, ResumenModeracion } from '../api/moderacion.api';
import { UsuariosApi } from '../api/usuarios.api';
import {
  AccionModeracion,
  Comentario,
  Reporte,
  Resultado,
  Tema,
  TipoContenido,
  Usuario,
} from '../models/modelos';
import { ForoFacade } from './foro.facade';

/**
 * Patrón STRATEGY (igual que en ms-moderacion): cada tipo de contenido sabe
 * cómo banearse y restaurarse en el microservicio, y cómo actualizar su
 * arreglo local. El facade elige la estrategia por tipo, sin if/else.
 */
interface EstrategiaModeracion {
  banear(id: number, motivo: string): Observable<AccionModeracion>;
  restaurar(id: number, motivo: string): Observable<AccionModeracion>;
  /** Actualiza el arreglo de contenido baneado tras la decisión. */
  alBanear(id: number): void;
  alRestaurar(id: number): void;
}

const RESUMEN_VACIO: ResumenModeracion = {
  reportesPendientes: 0,
  reportesResueltos: 0,
  reportesDescartados: 0,
  temasBaneados: 0,
  comentariosBaneados: 0,
  restauraciones: 0,
};

/**
 * FACADE de administración (Controlador del MVC, solo rol ADMIN): bandeja de
 * reportes, banear o restaurar temas y comentarios, historial y gestión de
 * usuarios. Consume ms-moderacion, ms-foro y ms-usuarios; los datos quedan en
 * signals con arreglos.
 */
@Injectable({ providedIn: 'root' })
export class ModeracionFacade {
  private readonly moderacionApi = inject(ModeracionApi);
  private readonly foroApi = inject(ForoApi);
  private readonly usuariosApi = inject(UsuariosApi);
  private readonly foro = inject(ForoFacade);

  private readonly listaReportes = signal<Reporte[]>([]);
  private readonly listaAcciones = signal<AccionModeracion[]>([]);
  private readonly listaTemasBaneados = signal<Tema[]>([]);
  private readonly listaComentariosBaneados = signal<Comentario[]>([]);
  private readonly listaUsuarios = signal<Usuario[]>([]);
  private readonly cifras = signal<ResumenModeracion>(RESUMEN_VACIO);

  readonly cargando = signal(false);

  private readonly estrategias: Record<TipoContenido, EstrategiaModeracion> = {
    TEMA: {
      banear: (id, motivo) => this.moderacionApi.banear('TEMA', id, motivo),
      restaurar: (id, motivo) => this.moderacionApi.restaurar('TEMA', id, motivo),
      alBanear: (id) => this.foro.quitarTema(id),
      alRestaurar: (id) => this.listaTemasBaneados.update((l) => l.filter((t) => t.id !== id)),
    },
    COMENTARIO: {
      banear: (id, motivo) => this.moderacionApi.banear('COMENTARIO', id, motivo),
      restaurar: (id, motivo) => this.moderacionApi.restaurar('COMENTARIO', id, motivo),
      alBanear: () => undefined,
      alRestaurar: (id) => this.listaComentariosBaneados.update((l) => l.filter((c) => c.id !== id)),
    },
  };

  readonly reportes = computed(() => [...this.listaReportes()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  readonly pendientes = computed(() => this.reportes().filter((r) => r.estado === 'PENDIENTE'));
  readonly historial = computed(() => [...this.listaAcciones()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  readonly temasBaneados = this.listaTemasBaneados.asReadonly();
  readonly comentariosBaneados = this.listaComentariosBaneados.asReadonly();
  readonly usuarios = computed(() => [...this.listaUsuarios()].sort((a, b) => a.id - b.id));

  /** Cifras del panel: las de ms-moderacion más las de usuarios. */
  readonly resumen = computed(() => ({
    pendientes: this.cifras().reportesPendientes,
    resueltos: this.cifras().reportesResueltos,
    descartados: this.cifras().reportesDescartados,
    temasBaneados: this.cifras().temasBaneados,
    comentariosBaneados: this.cifras().comentariosBaneados,
    usuarios: this.usuarios().length,
    admins: this.usuarios().filter((u) => u.rol === 'ADMIN').length,
    inactivos: this.usuarios().filter((u) => !u.activo).length,
  }));

  // ===== Cargas =====

  /** Panel: cifras de ms-moderacion y usuarios de ms-usuarios. */
  async cargarPanel(): Promise<Resultado> {
    return this.cargarJuntos(forkJoin([this.moderacionApi.resumen(), this.usuariosApi.listar()]), ([cifras, usuarios]) => {
      this.cifras.set(cifras);
      this.listaUsuarios.set(usuarios);
    });
  }

  /** Bandeja: todos los reportes y el contenido baneado (para saber el estado de cada uno). */
  async cargarReportes(): Promise<Resultado> {
    return this.cargarJuntos(
      forkJoin([this.moderacionApi.reportes(), this.foroApi.temas({ estado: 'BANEADO' }), this.foroApi.comentariosBaneados()]),
      ([reportes, temas, comentarios]) => {
        this.listaReportes.set(reportes);
        this.listaTemasBaneados.set(temas);
        this.listaComentariosBaneados.set(comentarios);
      },
    );
  }

  /** Contenido moderado: temas y comentarios baneados. */
  async cargarContenidoModerado(): Promise<Resultado> {
    return this.cargarJuntos(
      forkJoin([this.foroApi.temas({ estado: 'BANEADO' }), this.foroApi.comentariosBaneados()]),
      ([temas, comentarios]) => {
        this.listaTemasBaneados.set(temas);
        this.listaComentariosBaneados.set(comentarios);
      },
    );
  }

  async cargarHistorial(): Promise<Resultado> {
    return this.cargarJuntos(this.moderacionApi.acciones(), (acciones) => this.listaAcciones.set(acciones));
  }

  async cargarUsuarios(): Promise<Resultado> {
    return this.cargarJuntos(this.usuariosApi.listar(), (usuarios) => this.listaUsuarios.set(usuarios));
  }

  // ===== Decisiones del administrador (ms-moderacion) =====

  /** Banea el contenido; ms-moderacion resuelve sus reportes pendientes. */
  async banear(tipo: TipoContenido, id: number, motivo: string): Promise<Resultado<AccionModeracion>> {
    const estrategia = this.estrategias[tipo];
    const r = await aResultado(estrategia.banear(id, motivo.trim()));
    if (r.ok) {
      estrategia.alBanear(id);
      this.listaAcciones.update((l) => [r.valor, ...l]);
      this.resolverPendientes(tipo, id);
    }
    return r;
  }

  /** Restaura un contenido baneado. */
  async restaurar(tipo: TipoContenido, id: number, motivo: string): Promise<Resultado<AccionModeracion>> {
    const estrategia = this.estrategias[tipo];
    const r = await aResultado(estrategia.restaurar(id, motivo.trim()));
    if (r.ok) {
      estrategia.alRestaurar(id);
      this.listaAcciones.update((l) => [r.valor, ...l]);
    }
    return r;
  }

  /** Descarta un reporte pendiente que no incumple las normas. */
  async descartar(reporteId: number, motivo: string): Promise<Resultado> {
    const r = await aResultado(this.moderacionApi.descartar(reporteId, motivo.trim()));
    if (!r.ok) return r;
    this.listaReportes.update((l) => l.map((x) => (x.id === reporteId ? r.valor : x)));
    return { ok: true, valor: undefined };
  }

  /** Estado actual del contenido de un reporte (para mostrarlo en la bandeja). */
  estadoContenido(tipo: TipoContenido, id: number): 'ACTIVO' | 'BANEADO' {
    const baneados: { id: number }[] = tipo === 'TEMA' ? this.temasBaneados() : this.comentariosBaneados();
    return baneados.some((c) => c.id === id) ? 'BANEADO' : 'ACTIVO';
  }

  // ===== Gestión de usuarios (ms-usuarios valida que no se quite el último ADMIN) =====

  async cambiarRol(id: number, rol: Usuario['rol']): Promise<Resultado> {
    return this.actualizarUsuario(this.usuariosApi.cambiarRol(id, rol));
  }

  async cambiarEstado(id: number, activo: boolean): Promise<Resultado> {
    return this.actualizarUsuario(this.usuariosApi.cambiarEstado(id, activo));
  }

  async eliminarUsuario(id: number): Promise<Resultado> {
    const r = await aResultado(this.usuariosApi.eliminar(id));
    if (r.ok) this.listaUsuarios.update((l) => l.filter((u) => u.id !== id));
    return r;
  }

  // ===== Ayudantes =====

  private async cargarJuntos<T>(peticion: Observable<T>, guardar: (valor: T) => void): Promise<Resultado> {
    this.cargando.set(true);
    const r = await aResultado(peticion);
    this.cargando.set(false);
    if (!r.ok) return r;
    guardar(r.valor);
    return { ok: true, valor: undefined };
  }

  private async actualizarUsuario(peticion: Observable<Usuario>): Promise<Resultado> {
    const r = await aResultado(peticion);
    if (!r.ok) return r;
    this.listaUsuarios.update((l) => l.map((u) => (u.id === r.valor.id ? r.valor : u)));
    return { ok: true, valor: undefined };
  }

  /** Marca como resueltos en el arreglo local los reportes pendientes del contenido baneado. */
  private resolverPendientes(tipo: TipoContenido, id: number): void {
    this.listaReportes.update((l) =>
      l.map((r) => (r.tipoContenido === tipo && r.contenidoId === id && r.estado === 'PENDIENTE' ? { ...r, estado: 'RESUELTO' } : r)),
    );
  }
}
