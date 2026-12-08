import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../testing/apis-falsas';
import { COMENTARIOS, TEMA_ANGULAR, TEMA_BANEADO, TEMA_RPG, TEMA_SPRING, USUARIO } from '../../testing/datos';
import { ForoFacade, TemaVista, ordenarTemas } from './foro.facade';

/** ForoFacade: categorías, búsqueda, temas, comentarios y reportes sobre ms-foro y ms-moderacion. */
describe('ForoFacade', () => {
  let apis: ApisFalsas;
  let foro: ForoFacade;

  beforeEach(() => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    TestBed.configureTestingModule({ providers: apis.providers });
    foro = TestBed.inject(ForoFacade);
  });

  afterEach(() => sessionStorage.clear());

  describe('carga y vistas calculadas (arreglos en signals)', () => {
    it('cargar() trae categorías y temas, y arma la vista de cada tema con su categoría', async () => {
      await foro.cargar();

      expect(apis.foro.categorias).toHaveBeenCalled();
      expect(apis.foro.temas).toHaveBeenCalled();
      expect(foro.categorias().length).toBe(3);
      const angular = foro.temasActivos().find((t) => t.id === 1)!;
      expect(angular.categoria?.nombre).toBe('Tecnología');
      expect(angular.comentarios).toBe(3);
      expect(foro.cargando()).toBeFalse();
      expect(foro.errorCarga()).toBeNull();
    });

    it('cuenta los temas por categoría y las estadísticas de la portada', async () => {
      await foro.cargar();

      const conteo = foro.categoriasConConteo();
      expect(conteo.find((c) => c.id === 1)?.temas).toBe(2);
      expect(conteo.find((c) => c.id === 5)?.temas).toBe(0);
      expect(foro.estadisticas()).toEqual({ temas: 3, comentarios: 9, categorias: 3 });
    });

    it('si ms-foro no responde, guarda el mensaje de error', async () => {
      apis.foro.temas.and.returnValue(errorHttp(0));

      await foro.cargar();

      expect(foro.errorCarga()).toContain('No se pudo conectar');
      expect(foro.temasActivos()).toEqual([]);
    });

    it('un tema sin cantidad de comentarios queda con 0', async () => {
      apis.foro.temas.and.returnValue(of([{ ...TEMA_ANGULAR(), comentarios: undefined }]));
      await foro.cargar();
      expect(foro.temasActivos()[0].comentarios).toBe(0);
    });

    it('conCategoria() asocia la categoría aunque llegue después que el tema', async () => {
      const tema = { ...TEMA_ANGULAR(), categoria: undefined, comentarios: 0 } as TemaVista;
      expect(foro.conCategoria(tema).categoria).toBeUndefined();

      await foro.cargar();

      expect(foro.conCategoria(tema).categoria?.nombre).toBe('Tecnología');
      expect(foro.categoria(99)).toBeUndefined();
    });
  });

  describe('ordenarTemas', () => {
    const vistas = (): TemaVista[] =>
      [TEMA_ANGULAR(), TEMA_SPRING(), TEMA_RPG()].map((t) => ({ ...t, categoria: undefined, comentarios: t.comentarios ?? 0 }));

    it('ordena por recientes, populares (vistas) y comentados', () => {
      expect(ordenarTemas(vistas(), 'recientes').map((t) => t.id)).toEqual([3, 1, 2]);
      expect(ordenarTemas(vistas(), 'populares').map((t) => t.id)).toEqual([3, 1, 2]);
      expect(ordenarTemas(vistas(), 'comentados').map((t) => t.id)).toEqual([2, 1, 3]);
    });

    it('no modifica el arreglo original', () => {
      const original = vistas();
      ordenarTemas(original, 'populares');
      expect(original.map((t) => t.id)).toEqual([1, 2, 3]);
    });
  });

  describe('búsqueda y visualización', () => {
    it('buscar() consulta GET /temas con texto y categoría, y ordena el resultado', async () => {
      const r = await foro.buscar('spring', 1, 'comentados');

      expect(apis.foro.temas).toHaveBeenCalledWith({ q: 'spring', categoriaId: 1 });
      expect(r.ok && r.valor.map((t) => t.id)).toEqual([2, 1, 3]);
    });

    it('buscar() devuelve el error si ms-foro falla', async () => {
      apis.foro.temas.and.returnValue(errorHttp(503));
      const r = await foro.buscar('x');
      expect(r.ok).toBeFalse();
    });

    it('verTema() suma una visita en ms-foro y actualiza el tema en el arreglo', async () => {
      await foro.cargar();
      apis.foro.verTema.and.returnValue(of({ ...TEMA_ANGULAR(), vistas: 121 }));

      const r = await foro.verTema(1);

      expect(apis.foro.verTema).toHaveBeenCalledWith(1);
      expect(r.ok && r.valor.vistas).toBe(121);
      expect(foro.temasActivos().find((t) => t.id === 1)?.vistas).toBe(121);
    });

    it('verTema() de un tema baneado devuelve el mensaje del 410', async () => {
      apis.foro.verTema.and.returnValue(errorHttp(410, 'El tema fue removido por moderación: Spam'));
      const r = await foro.verTema(11);
      expect(r).toEqual({ ok: false, error: 'El tema fue removido por moderación: Spam' });
    });

    it('obtenerTema() usa GET /temas/{id}/estado (sin sumar visitas)', async () => {
      const r = await foro.obtenerTema(1);
      expect(apis.foro.obtenerTema).toHaveBeenCalledWith(1);
      expect(apis.foro.verTema).not.toHaveBeenCalled();
      expect(r.ok && r.valor.titulo).toContain('Angular');

      apis.foro.obtenerTema.and.returnValue(errorHttp(404, 'No existe'));
      expect((await foro.obtenerTema(9)).ok).toBeFalse();
    });

    it('comentariosDe() devuelve los comentarios del más antiguo al más nuevo', async () => {
      apis.foro.comentarios.and.returnValue(of([...COMENTARIOS()].reverse()));
      const r = await foro.comentariosDe(1);
      expect(r.ok && r.valor.map((c) => c.id)).toEqual([20, 21]);

      apis.foro.comentarios.and.returnValue(errorHttp(404, 'No existe'));
      expect((await foro.comentariosDe(9)).ok).toBeFalse();
    });
  });

  describe('mis temas', () => {
    it('sin sesión pide iniciar sesión', async () => {
      expect(await foro.cargarMisTemas()).toEqual({ ok: false, error: 'Debe iniciar sesión' });
    });

    it('trae los temas activos y baneados del autor conectado', async () => {
      conectarComo(USUARIO());
      apis.foro.temas.and.callFake((filtros) => of(filtros?.estado === 'BANEADO' ? [TEMA_BANEADO()] : [TEMA_ANGULAR()]));

      const r = await foro.cargarMisTemas();

      expect(r.ok).toBeTrue();
      expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3 });
      expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3, estado: 'BANEADO' });
      expect(foro.misTemas().map((t) => t.id)).toEqual([1, 11]);
    });

    it('si ms-foro falla devuelve el error', async () => {
      conectarComo(USUARIO());
      apis.foro.temas.and.returnValue(errorHttp(503));
      expect((await foro.cargarMisTemas()).ok).toBeFalse();
    });
  });

  describe('publicar, editar y eliminar temas', () => {
    const datos = { titulo: '  Un título de prueba  ', contenido: ' Contenido de prueba suficientemente largo ', categoriaId: 2 };

    it('publicar() sin sesión no llama a ms-foro', async () => {
      expect(await foro.publicar(datos)).toEqual({ ok: false, error: 'Debe iniciar sesión para publicar' });
      expect(apis.foro.publicar).not.toHaveBeenCalled();
    });

    it('publicar() envía los datos limpios y agrega el tema a los arreglos', async () => {
      conectarComo(USUARIO());
      await foro.cargar();

      const r = await foro.publicar(datos);

      expect(apis.foro.publicar).toHaveBeenCalledWith({
        titulo: 'Un título de prueba',
        contenido: 'Contenido de prueba suficientemente largo',
        categoriaId: 2,
      });
      expect(r.ok).toBeTrue();
      expect(foro.temasActivos()[0].id).toBe(40);
      expect(foro.misTemas()[0].id).toBe(40);
    });

    it('publicar() con error de validación devuelve el detalle', async () => {
      conectarComo(USUARIO());
      apis.foro.publicar.and.returnValue(errorHttp(400, 'Datos inválidos', { titulo: 'El título es muy corto' }));
      expect(await foro.publicar(datos)).toEqual({ ok: false, error: 'El título es muy corto' });
    });

    it('editarTema() reemplaza el tema en el arreglo', async () => {
      await foro.cargar();
      apis.foro.editarTema.and.returnValue(of({ ...TEMA_ANGULAR(), titulo: 'Título editado' }));

      const r = await foro.editarTema(1, datos);

      expect(apis.foro.editarTema).toHaveBeenCalledWith(1, jasmine.objectContaining({ titulo: 'Un título de prueba' }));
      expect(r.ok).toBeTrue();
      expect(foro.temasActivos().find((t) => t.id === 1)?.titulo).toBe('Título editado');
    });

    it('eliminarTema() lo quita de los arreglos; si falla, no', async () => {
      await foro.cargar();
      apis.foro.eliminarTema.and.returnValue(errorHttp(403, 'Solo el autor o un administrador pueden eliminarlo'));
      expect((await foro.eliminarTema(1)).ok).toBeFalse();
      expect(foro.temasActivos().length).toBe(3);

      apis.foro.eliminarTema.and.returnValue(of(undefined));
      expect((await foro.eliminarTema(1)).ok).toBeTrue();
      expect(foro.temasActivos().some((t) => t.id === 1)).toBeFalse();
    });

    it('quitarTema() lo saca de los activos (cuando un ADMIN lo banea)', async () => {
      await foro.cargar();
      foro.quitarTema(2);
      expect(foro.temasActivos().map((t) => t.id)).toEqual([1, 3]);
    });
  });

  describe('comentarios y reportes', () => {
    it('comentar() sin sesión pide iniciar sesión', async () => {
      expect(await foro.comentar(1, 'Hola')).toEqual({ ok: false, error: 'Debe iniciar sesión para comentar' });
    });

    it('comentar() publica el comentario y suma 1 al contador del tema', async () => {
      conectarComo(USUARIO());
      await foro.cargar();

      const r = await foro.comentar(1, '  Buen aporte  ');

      expect(apis.foro.comentar).toHaveBeenCalledWith(1, 'Buen aporte');
      expect(r.ok).toBeTrue();
      expect(foro.temasActivos().find((t) => t.id === 1)?.comentarios).toBe(4);
    });

    it('comentar() con error no cambia el contador', async () => {
      conectarComo(USUARIO());
      await foro.cargar();
      apis.foro.comentar.and.returnValue(errorHttp(400, 'No se puede comentar un tema baneado'));

      expect((await foro.comentar(1, 'Hola')).ok).toBeFalse();
      expect(foro.temasActivos().find((t) => t.id === 1)?.comentarios).toBe(3);
    });

    it('editarComentario() envía el texto limpio', async () => {
      await foro.editarComentario(20, '  Editado  ');
      expect(apis.foro.editarComentario).toHaveBeenCalledWith(20, 'Editado');
    });

    it('eliminarComentario() resta 1 al contador (sin bajar de 0); si falla, no', async () => {
      await foro.cargar();
      const comentario = COMENTARIOS()[0];

      expect((await foro.eliminarComentario(comentario)).ok).toBeTrue();
      expect(foro.temasActivos().find((t) => t.id === 1)?.comentarios).toBe(2);

      apis.foro.eliminarComentario.and.returnValue(errorHttp(403, 'No permitido'));
      expect((await foro.eliminarComentario(comentario)).ok).toBeFalse();
      expect(foro.temasActivos().find((t) => t.id === 1)?.comentarios).toBe(2);
    });

    it('reportar() sin sesión pide iniciar sesión', async () => {
      expect(await foro.reportar('TEMA', 3, 'SPAM')).toEqual({ ok: false, error: 'Debe iniciar sesión para reportar' });
    });

    it('reportar() hace POST /reportes en ms-moderacion; el detalle vacío no se envía', async () => {
      conectarComo(USUARIO());

      await foro.reportar('TEMA', 3, 'SPAM', '   ');
      expect(apis.moderacion.reportar).toHaveBeenCalledWith({ tipoContenido: 'TEMA', contenidoId: 3, motivo: 'SPAM', detalle: undefined });

      await foro.reportar('COMENTARIO', 20, 'OTRO', '  Detalle del reporte  ');
      expect(apis.moderacion.reportar).toHaveBeenCalledWith({
        tipoContenido: 'COMENTARIO',
        contenidoId: 20,
        motivo: 'OTRO',
        detalle: 'Detalle del reporte',
      });
    });
  });
});
