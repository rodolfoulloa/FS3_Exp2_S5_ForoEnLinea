import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../testing/apis-falsas';
import { ADMIN } from '../../testing/datos';
import { ForoFacade } from './foro.facade';
import { ModeracionFacade } from './moderacion.facade';

/** ModeracionFacade: decisiones del administrador sobre ms-moderacion, ms-foro y ms-usuarios. */
describe('ModeracionFacade', () => {
  let apis: ApisFalsas;
  let moderacion: ModeracionFacade;

  beforeEach(() => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    TestBed.configureTestingModule({ providers: apis.providers });
    conectarComo(ADMIN());
    moderacion = TestBed.inject(ModeracionFacade);
  });

  afterEach(() => sessionStorage.clear());

  describe('cargas', () => {
    it('cargarPanel() combina el resumen de ms-moderacion con los usuarios de ms-usuarios', async () => {
      const r = await moderacion.cargarPanel();

      expect(r.ok).toBeTrue();
      expect(moderacion.resumen()).toEqual({
        pendientes: 1,
        resueltos: 4,
        descartados: 1,
        temasBaneados: 1,
        comentariosBaneados: 1,
        usuarios: 3,
        admins: 1,
        inactivos: 0,
      });
      expect(moderacion.cargando()).toBeFalse();
    });

    it('cargarReportes() trae los reportes (del más nuevo al más viejo) y el contenido baneado', async () => {
      await moderacion.cargarReportes();

      expect(moderacion.reportes().map((r) => r.id)).toEqual([5, 4, 1]);
      expect(moderacion.pendientes().map((r) => r.id)).toEqual([5]);
      expect(apis.foro.temas).toHaveBeenCalledWith({ estado: 'BANEADO' });
      expect(moderacion.temasBaneados().length).toBe(1);
      expect(moderacion.comentariosBaneados().length).toBe(1);
    });

    it('cargarContenidoModerado(), cargarHistorial() y cargarUsuarios()', async () => {
      await moderacion.cargarContenidoModerado();
      await moderacion.cargarHistorial();
      await moderacion.cargarUsuarios();

      expect(moderacion.temasBaneados()[0].id).toBe(11);
      expect(moderacion.historial().map((a) => a.id)).toEqual([2, 1]);
      expect(moderacion.usuarios().map((u) => u.id)).toEqual([1, 3, 4]);
    });

    it('una carga fallida devuelve el error y deja de mostrar "cargando"', async () => {
      apis.moderacion.acciones.and.returnValue(errorHttp(403, 'Esta operación requiere el rol ADMIN'));

      const r = await moderacion.cargarHistorial();

      expect(r).toEqual({ ok: false, error: 'Esta operación requiere el rol ADMIN' });
      expect(moderacion.cargando()).toBeFalse();
    });

    it('estadoContenido() indica si el contenido de un reporte está baneado', async () => {
      await moderacion.cargarReportes();
      expect(moderacion.estadoContenido('TEMA', 11)).toBe('BANEADO');
      expect(moderacion.estadoContenido('TEMA', 3)).toBe('ACTIVO');
      expect(moderacion.estadoContenido('COMENTARIO', 16)).toBe('BANEADO');
      expect(moderacion.estadoContenido('COMENTARIO', 20)).toBe('ACTIVO');
    });
  });

  describe('banear y restaurar (patrón Strategy por tipo de contenido)', () => {
    it('banear un TEMA llama a ms-moderacion, lo quita del foro, registra la acción y resuelve sus reportes', async () => {
      const foro = TestBed.inject(ForoFacade);
      await foro.cargar();
      await moderacion.cargarReportes();

      const r = await moderacion.banear('TEMA', 3, '  Fuera de tema  ');

      expect(apis.moderacion.banear).toHaveBeenCalledWith('TEMA', 3, 'Fuera de tema');
      expect(r.ok).toBeTrue();
      expect(foro.temasActivos().some((t) => t.id === 3)).toBeFalse();
      expect(moderacion.historial()[0].id).toBe(70);
      expect(moderacion.reportes().find((x) => x.id === 5)?.estado).toBe('RESUELTO');
    });

    it('banear un COMENTARIO usa su estrategia', async () => {
      await moderacion.banear('COMENTARIO', 20, 'Lenguaje ofensivo');
      expect(apis.moderacion.banear).toHaveBeenCalledWith('COMENTARIO', 20, 'Lenguaje ofensivo');
    });

    it('si ms-moderacion rechaza el baneo no cambia nada', async () => {
      await moderacion.cargarReportes();
      apis.moderacion.banear.and.returnValue(errorHttp(400, 'El tema ya está baneado'));

      const r = await moderacion.banear('TEMA', 3, 'Fuera de tema');

      expect(r).toEqual({ ok: false, error: 'El tema ya está baneado' });
      expect(moderacion.pendientes().length).toBe(1);
    });

    it('restaurar un TEMA o un COMENTARIO lo saca de la lista de baneados', async () => {
      await moderacion.cargarContenidoModerado();

      expect((await moderacion.restaurar('TEMA', 11, ' Revisado ')).ok).toBeTrue();
      expect(apis.moderacion.restaurar).toHaveBeenCalledWith('TEMA', 11, 'Revisado');
      expect(moderacion.temasBaneados().length).toBe(0);

      expect((await moderacion.restaurar('COMENTARIO', 16, 'Revisado')).ok).toBeTrue();
      expect(moderacion.comentariosBaneados().length).toBe(0);
      expect(moderacion.historial().length).toBe(2);
    });

    it('restaurar con error deja el contenido como baneado', async () => {
      await moderacion.cargarContenidoModerado();
      apis.moderacion.restaurar.and.returnValue(errorHttp(400, 'El tema no está baneado'));

      expect((await moderacion.restaurar('TEMA', 11, 'Revisado')).ok).toBeFalse();
      expect(moderacion.temasBaneados().length).toBe(1);
    });
  });

  describe('descartar reportes', () => {
    it('descartar() reemplaza el reporte con la respuesta de ms-moderacion', async () => {
      await moderacion.cargarReportes();

      const r = await moderacion.descartar(5, '  No incumple las normas  ');

      expect(apis.moderacion.descartar).toHaveBeenCalledWith(5, 'No incumple las normas');
      expect(r.ok).toBeTrue();
      expect(moderacion.pendientes().length).toBe(0);
    });

    it('descartar() con error no cambia la bandeja', async () => {
      await moderacion.cargarReportes();
      apis.moderacion.descartar.and.returnValue(errorHttp(400, 'El reporte ya fue resuelto'));

      expect(await moderacion.descartar(5, 'Motivo')).toEqual({ ok: false, error: 'El reporte ya fue resuelto' });
      expect(moderacion.pendientes().length).toBe(1);
    });
  });

  describe('gestión de usuarios (ms-usuarios)', () => {
    beforeEach(async () => {
      await moderacion.cargarUsuarios();
    });

    it('cambiarRol() actualiza el usuario en el arreglo', async () => {
      expect((await moderacion.cambiarRol(4, 'ADMIN')).ok).toBeTrue();
      expect(apis.usuarios.cambiarRol).toHaveBeenCalledWith(4, 'ADMIN');
      expect(moderacion.usuarios().find((u) => u.id === 4)?.rol).toBe('ADMIN');
      expect(moderacion.resumen().admins).toBe(2);
    });

    it('cambiarEstado() actualiza el usuario y cuenta los inactivos', async () => {
      expect((await moderacion.cambiarEstado(4, false)).ok).toBeTrue();
      expect(moderacion.usuarios().find((u) => u.id === 4)?.activo).toBeFalse();
      expect(moderacion.resumen().inactivos).toBe(1);
    });

    it('si ms-usuarios rechaza el cambio (último ADMIN) devuelve el error', async () => {
      apis.usuarios.cambiarRol.and.returnValue(errorHttp(400, 'No se puede quitar el rol al último administrador activo'));

      const r = await moderacion.cambiarRol(1, 'USUARIO');

      expect(r.ok).toBeFalse();
      expect(moderacion.usuarios().find((u) => u.id === 1)?.rol).toBe('ADMIN');
    });

    it('eliminarUsuario() lo quita del arreglo; si falla, no', async () => {
      apis.usuarios.eliminar.and.returnValue(errorHttp(400, 'No permitido'));
      expect((await moderacion.eliminarUsuario(4)).ok).toBeFalse();
      expect(moderacion.usuarios().length).toBe(3);

      apis.usuarios.eliminar.and.returnValue(of(undefined));
      expect((await moderacion.eliminarUsuario(4)).ok).toBeTrue();
      expect(moderacion.usuarios().map((u) => u.id)).toEqual([1, 3]);
    });
  });

  it('el resumen sin cargar empieza en cero', () => {
    expect(moderacion.resumen().pendientes).toBe(0);
    expect(moderacion.resumen().usuarios).toBe(0);
  });

});
