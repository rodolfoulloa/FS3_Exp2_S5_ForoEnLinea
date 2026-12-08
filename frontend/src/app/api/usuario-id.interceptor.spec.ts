import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { conectarComo } from '../../testing/apis-falsas';
import { USUARIO } from '../../testing/datos';
import { HEADER_USUARIO, usuarioIdInterceptor } from './usuario-id.interceptor';

describe('usuarioIdInterceptor (header X-Usuario-Id)', () => {
  let http: HttpClient;
  let controlador: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([usuarioIdInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    controlador = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controlador.verify();
    sessionStorage.clear();
  });

  it('con sesión iniciada agrega el ID del usuario a las solicitudes a los microservicios', () => {
    conectarComo(USUARIO());

    http.get('http://localhost:8082/temas').subscribe();
    http.get('http://localhost:8083/reportes').subscribe();

    expect(controlador.expectOne('http://localhost:8082/temas').request.headers.get(HEADER_USUARIO)).toBe('3');
    expect(controlador.expectOne('http://localhost:8083/reportes').request.headers.get(HEADER_USUARIO)).toBe('3');
  });

  it('sin sesión no agrega el header', () => {
    http.get('http://localhost:8081/usuarios/1').subscribe();
    expect(controlador.expectOne('http://localhost:8081/usuarios/1').request.headers.has(HEADER_USUARIO)).toBeFalse();
  });

  it('no envía el ID a sitios que no son los microservicios de Ágora', () => {
    conectarComo(USUARIO());
    http.get('https://otro-sitio.cl/api').subscribe();
    expect(controlador.expectOne('https://otro-sitio.cl/api').request.headers.has(HEADER_USUARIO)).toBeFalse();
  });

  it('respeta un header X-Usuario-Id que ya venga en la solicitud', () => {
    conectarComo(USUARIO());
    http.get('http://localhost:8081/usuarios', { headers: { [HEADER_USUARIO]: '1' } }).subscribe();
    expect(controlador.expectOne('http://localhost:8081/usuarios').request.headers.get(HEADER_USUARIO)).toBe('1');
  });
});
