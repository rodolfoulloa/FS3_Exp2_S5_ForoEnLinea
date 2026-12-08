import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { USUARIO } from '../../testing/datos';
import { UsuariosApi } from './usuarios.api';

/** Cada método de UsuariosApi llama al endpoint correcto de ms-usuarios (http://localhost:8081). */
describe('UsuariosApi (ms-usuarios)', () => {
  const URL = 'http://localhost:8081';
  let api: UsuariosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(UsuariosApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('login() hace POST /auth/login con usuario y contraseña', () => {
    let nombre = '';
    api.login('vale.soto', 'Foro#2025').subscribe((r) => (nombre = r.usuario.nombre));

    const req = http.expectOne(`${URL}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ usuario: 'vale.soto', password: 'Foro#2025' });
    req.flush({ mensaje: 'Bienvenido/a', usuario: USUARIO() });
    expect(nombre).toBe('Valentina Soto');
  });

  it('registrar() hace POST /auth/registro con todos los campos', () => {
    const datos = {
      nombre: 'Ana Demo',
      alias: 'ana.demo',
      email: 'ana@correo.cl',
      password: 'Agora#2026',
      confirmacion: 'Agora#2026',
      aceptaNormas: true,
    };
    api.registrar(datos).subscribe();

    const req = http.expectOne(`${URL}/auth/registro`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush(USUARIO());
  });

  it('recuperar() y restablecer() usan /auth/recuperar y /auth/restablecer', () => {
    api.recuperar('ana@correo.cl').subscribe();
    const r1 = http.expectOne(`${URL}/auth/recuperar`);
    expect(r1.request.body).toEqual({ email: 'ana@correo.cl' });
    r1.flush({ mensaje: 'ok', codigoSimulado: '123456' });

    api.restablecer('ana@correo.cl', '123456', 'Nueva#2026', 'Nueva#2026').subscribe();
    const r2 = http.expectOne(`${URL}/auth/restablecer`);
    expect(r2.request.method).toBe('POST');
    expect(r2.request.body).toEqual({ email: 'ana@correo.cl', codigo: '123456', nuevaPassword: 'Nueva#2026', confirmacion: 'Nueva#2026' });
    r2.flush({ mensaje: 'ok' });
  });

  it('obtener() y listar() usan GET /usuarios', () => {
    let alias = '';
    let cantidad = -1;
    api.obtener(3).subscribe((u) => (alias = u.alias));
    http.expectOne({ method: 'GET', url: `${URL}/usuarios/3` }).flush(USUARIO());

    api.listar().subscribe((l) => (cantidad = l.length));
    http.expectOne({ method: 'GET', url: `${URL}/usuarios` }).flush([]);
    expect(alias).toBe('vale.soto');
    expect(cantidad).toBe(0);
  });

  it('listar() envía los filtros de rol y texto como parámetros', () => {
    api.listar({ rol: 'ADMIN', q: 'cam' }).subscribe();

    const req = http.expectOne((r) => r.url === `${URL}/usuarios`);
    expect(req.request.params.get('rol')).toBe('ADMIN');
    expect(req.request.params.get('q')).toBe('cam');
    req.flush([]);
  });

  it('actualizar() hace PUT /usuarios/{id} con los datos del perfil', () => {
    const perfil = { nombre: 'Valentina', alias: 'vale', email: 'v@correo.cl', biografia: 'Hola' };
    api.actualizar(3, perfil).subscribe();

    const req = http.expectOne(`${URL}/usuarios/3`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(perfil);
    req.flush(USUARIO());
  });

  it('cambiarPassword() hace PUT /usuarios/{id}/password', () => {
    api.cambiarPassword(3, 'Foro#2025', 'Nueva#2026', 'Nueva#2026').subscribe();

    const req = http.expectOne(`${URL}/usuarios/3/password`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ actual: 'Foro#2025', nueva: 'Nueva#2026', confirmacion: 'Nueva#2026' });
    req.flush({});
  });

  it('cambiarRol(), cambiarEstado() y eliminar() usan PATCH y DELETE', () => {
    api.cambiarRol(4, 'ADMIN').subscribe();
    const rol = http.expectOne(`${URL}/usuarios/4/rol`);
    expect(rol.request.method).toBe('PATCH');
    expect(rol.request.body).toEqual({ rol: 'ADMIN' });
    rol.flush(USUARIO());

    api.cambiarEstado(4, false).subscribe();
    const estado = http.expectOne(`${URL}/usuarios/4/estado`);
    expect(estado.request.method).toBe('PATCH');
    expect(estado.request.body).toEqual({ activo: false });
    estado.flush(USUARIO());

    api.eliminar(4).subscribe();
    const borrar = http.expectOne(`${URL}/usuarios/4`);
    expect(borrar.request.method).toBe('DELETE');
    borrar.flush(null);
  });
});
