import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ModeracionApi } from './moderacion.api';

/** Cada método de ModeracionApi llama al endpoint correcto de ms-moderacion (http://localhost:8083). */
describe('ModeracionApi (ms-moderacion)', () => {
  const URL = 'http://localhost:8083';
  let api: ModeracionApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ModeracionApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reportar() hace POST /reportes', () => {
    const datos = { tipoContenido: 'TEMA' as const, contenidoId: 3, motivo: 'SPAM' as const };
    api.reportar(datos).subscribe();

    const req = http.expectOne(`${URL}/reportes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush({});
  });

  it('reportes() lista todos o filtra por estado', () => {
    api.reportes().subscribe();
    const todos = http.expectOne((r) => r.url === `${URL}/reportes`);
    expect(todos.request.params.has('estado')).toBeFalse();
    todos.flush([]);

    api.reportes('PENDIENTE').subscribe();
    const pendientes = http.expectOne((r) => r.url === `${URL}/reportes`);
    expect(pendientes.request.params.get('estado')).toBe('PENDIENTE');
    pendientes.flush([]);
  });

  it('descartar() hace PATCH /reportes/{id}/descartar con el motivo', () => {
    api.descartar(5, 'No incumple las normas').subscribe();

    const req = http.expectOne(`${URL}/reportes/5/descartar`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ motivo: 'No incumple las normas' });
    req.flush({});
  });

  it('banear() y restaurar() usan la ruta según el tipo de contenido', () => {
    api.banear('TEMA', 8, 'Fuera de tema').subscribe();
    const banear = http.expectOne(`${URL}/moderacion/temas/8/banear`);
    expect(banear.request.method).toBe('POST');
    expect(banear.request.body).toEqual({ motivo: 'Fuera de tema' });
    banear.flush({});

    api.restaurar('COMENTARIO', 16, 'Revisado').subscribe();
    const restaurar = http.expectOne(`${URL}/moderacion/comentarios/16/restaurar`);
    expect(restaurar.request.method).toBe('POST');
    restaurar.flush({});
  });

  it('acciones() y resumen() usan GET /moderacion/acciones y /moderacion/resumen', () => {
    let respuestas = 0;
    api.acciones().subscribe(() => respuestas++);
    http.expectOne({ method: 'GET', url: `${URL}/moderacion/acciones` }).flush([]);

    api.resumen().subscribe(() => respuestas++);
    http.expectOne({ method: 'GET', url: `${URL}/moderacion/resumen` }).flush({});
    expect(respuestas).toBe(2);
  });
});
