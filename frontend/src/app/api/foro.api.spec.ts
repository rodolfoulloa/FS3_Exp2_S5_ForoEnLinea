import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TEMA_ANGULAR } from '../../testing/datos';
import { ForoApi } from './foro.api';

/** Cada método de ForoApi llama al endpoint correcto de ms-foro (http://localhost:8082). */
describe('ForoApi (ms-foro)', () => {
  const URL = 'http://localhost:8082';
  let api: ForoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ForoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('categorias() hace GET /categorias', () => {
    let recibidas = -1;
    api.categorias().subscribe((c) => (recibidas = c.length));
    http.expectOne({ method: 'GET', url: `${URL}/categorias` }).flush([]);
    expect(recibidas).toBe(0);
  });

  it('temas() sin filtros hace GET /temas sin parámetros', () => {
    api.temas().subscribe();
    const req = http.expectOne(`${URL}/temas`);
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('temas() envía texto, categoría, autor y estado como parámetros', () => {
    api.temas({ q: '  angular ', categoriaId: 1, autorId: 3, estado: 'BANEADO' }).subscribe();

    const req = http.expectOne((r) => r.url === `${URL}/temas`);
    expect(req.request.params.get('q')).toBe('angular');
    expect(req.request.params.get('categoriaId')).toBe('1');
    expect(req.request.params.get('autorId')).toBe('3');
    expect(req.request.params.get('estado')).toBe('BANEADO');
    req.flush([]);
  });

  it('temas() omite el texto vacío o con solo espacios', () => {
    api.temas({ q: '   ', categoriaId: null }).subscribe();
    const req = http.expectOne((r) => r.url === `${URL}/temas`);
    expect(req.request.params.has('q')).toBeFalse();
    expect(req.request.params.has('categoriaId')).toBeFalse();
    req.flush([]);
  });

  it('verTema() usa GET /temas/{id} y obtenerTema() GET /temas/{id}/estado', () => {
    const titulos: string[] = [];
    api.verTema(1).subscribe((t) => titulos.push(t.titulo));
    http.expectOne({ method: 'GET', url: `${URL}/temas/1` }).flush(TEMA_ANGULAR());

    api.obtenerTema(1).subscribe((t) => titulos.push(t.titulo));
    http.expectOne({ method: 'GET', url: `${URL}/temas/1/estado` }).flush(TEMA_ANGULAR());
    expect(titulos.length).toBe(2);
  });

  it('publicar(), editarTema() y eliminarTema() usan POST, PUT y DELETE', () => {
    const datos = { titulo: 'Título de prueba largo', contenido: 'Contenido de prueba suficientemente largo', categoriaId: 2 };

    api.publicar(datos).subscribe();
    const post = http.expectOne(`${URL}/temas`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(datos);
    post.flush(TEMA_ANGULAR());

    api.editarTema(1, datos).subscribe();
    const put = http.expectOne(`${URL}/temas/1`);
    expect(put.request.method).toBe('PUT');
    put.flush(TEMA_ANGULAR());

    api.eliminarTema(1).subscribe();
    expect(http.expectOne(`${URL}/temas/1`).request.method).toBe('DELETE');
  });

  it('comentarios(), comentar(), editarComentario() y eliminarComentario()', () => {
    api.comentarios(1).subscribe();
    http.expectOne({ method: 'GET', url: `${URL}/temas/1/comentarios` }).flush([]);

    api.comentar(1, 'Hola').subscribe();
    const post = http.expectOne(`${URL}/temas/1/comentarios`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ contenido: 'Hola' });
    post.flush({});

    api.editarComentario(20, 'Editado').subscribe();
    const put = http.expectOne(`${URL}/comentarios/20`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ contenido: 'Editado' });
    put.flush({});

    api.eliminarComentario(20).subscribe();
    expect(http.expectOne(`${URL}/comentarios/20`).request.method).toBe('DELETE');
  });

  it('comentariosBaneados() hace GET /comentarios?estado=BANEADO', () => {
    api.comentariosBaneados().subscribe();
    const req = http.expectOne((r) => r.url === `${URL}/comentarios`);
    expect(req.request.params.get('estado')).toBe('BANEADO');
    req.flush([]);
  });
});
