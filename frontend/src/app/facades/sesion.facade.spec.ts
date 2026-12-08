import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../testing/apis-falsas';
import { ADMIN, USUARIO } from '../../testing/datos';
import { SesionFacade } from './sesion.facade';

/** SesionFacade: inicio de sesión, registro, recuperación y perfil sobre ms-usuarios. */
describe('SesionFacade', () => {
  let apis: ApisFalsas;
  let sesion: SesionFacade;

  beforeEach(() => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    TestBed.configureTestingModule({ providers: apis.providers });
    sesion = TestBed.inject(SesionFacade);
  });

  afterEach(() => sessionStorage.clear());

  describe('login', () => {
    it('con credenciales válidas guarda el usuario y quita espacios del alias', async () => {
      const r = await sesion.login('  vale.soto ', 'Foro#2025');

      expect(apis.usuarios.login).toHaveBeenCalledWith('vale.soto', 'Foro#2025');
      expect(r.ok).toBeTrue();
      expect(sesion.conectado()).toBeTrue();
      expect(sesion.esAdmin()).toBeFalse();
    });

    it('un ADMIN queda con esAdmin()', async () => {
      apis.usuarios.login.and.returnValue(of({ mensaje: 'ok', usuario: ADMIN() }));

      await sesion.login('camila.admin', 'Admin#2025');

      expect(sesion.esAdmin()).toBeTrue();
    });

    it('con credenciales incorrectas devuelve el mensaje de ms-usuarios y no inicia sesión', async () => {
      apis.usuarios.login.and.returnValue(errorHttp(401, 'Usuario o contraseña incorrectos'));

      const r = await sesion.login('vale.soto', 'mala');

      expect(r).toEqual({ ok: false, error: 'Usuario o contraseña incorrectos' });
      expect(sesion.conectado()).toBeFalse();
    });

    it('logout() cierra la sesión', async () => {
      await sesion.login('vale.soto', 'Foro#2025');
      sesion.logout();
      expect(sesion.usuario()).toBeNull();
    });
  });

  describe('registro', () => {
    const datos = {
      nombre: ' Ana Demo ',
      alias: ' ana.demo ',
      email: ' ANA@Correo.cl ',
      password: 'Agora#2026',
      confirmacion: 'Agora#2026',
      aceptaNormas: true,
    };

    it('envía los datos limpios a POST /auth/registro e inicia sesión', async () => {
      const r = await sesion.registrar(datos);

      expect(apis.usuarios.registrar).toHaveBeenCalledWith({
        nombre: 'Ana Demo',
        alias: 'ana.demo',
        email: 'ana@correo.cl',
        password: 'Agora#2026',
        confirmacion: 'Agora#2026',
        aceptaNormas: true,
      });
      expect(r.ok).toBeTrue();
      expect(sesion.usuario()?.alias).toBe('ana.demo');
    });

    it('si el email o el alias ya existen (409) informa el conflicto', async () => {
      apis.usuarios.registrar.and.returnValue(errorHttp(409, 'El alias ana.demo ya está en uso'));

      const r = await sesion.registrar(datos);

      expect(r).toEqual({ ok: false, error: 'El alias ana.demo ya está en uso' });
      expect(sesion.conectado()).toBeFalse();
    });
  });

  describe('recuperación de contraseña', () => {
    it('solicitarRecuperacion() devuelve el mensaje y el código simulado', async () => {
      const r = await sesion.solicitarRecuperacion(' ANA@correo.cl ');

      expect(apis.usuarios.recuperar).toHaveBeenCalledWith('ana@correo.cl');
      expect(r).toEqual({ ok: true, valor: { mensaje: jasmine.stringContaining('código'), codigo: '123456' } });
    });

    it('si ms-usuarios no entrega código (email no registrado) el código queda indefinido', async () => {
      apis.usuarios.recuperar.and.returnValue(of({ mensaje: 'Si el email está registrado...', codigoSimulado: null }));

      const r = await sesion.solicitarRecuperacion('nadie@correo.cl');

      expect(r.ok && r.valor.codigo).toBeUndefined();
    });

    it('restablecer() envía el código y la nueva contraseña', async () => {
      const r = await sesion.restablecer('ANA@correo.cl', '123456', 'Nueva#2026', 'Nueva#2026');

      expect(apis.usuarios.restablecer).toHaveBeenCalledWith('ana@correo.cl', '123456', 'Nueva#2026', 'Nueva#2026');
      expect(r.ok).toBeTrue();
    });

    it('restablecer() con código inválido devuelve el error', async () => {
      apis.usuarios.restablecer.and.returnValue(errorHttp(400, 'El código no es válido o ya expiró'));
      const r = await sesion.restablecer('ana@correo.cl', '000000', 'Nueva#2026', 'Nueva#2026');
      expect(r).toEqual({ ok: false, error: 'El código no es válido o ya expiró' });
    });
  });

  describe('perfil (requiere sesión)', () => {
    it('sin sesión, las operaciones del perfil piden iniciar sesión', async () => {
      const esperado = { ok: false as const, error: 'Debe iniciar sesión' };
      expect(await sesion.actualizarPerfil({ nombre: 'x', alias: 'x', email: 'x' })).toEqual(esperado);
      expect(await sesion.cambiarPassword('a', 'b', 'b')).toEqual(esperado);
      expect(await sesion.eliminarCuenta()).toEqual(esperado);
      expect(apis.usuarios.actualizar).not.toHaveBeenCalled();
    });

    it('actualizarPerfil() hace PUT /usuarios/{id} y actualiza el usuario conectado', async () => {
      conectarComo(USUARIO());
      apis.usuarios.actualizar.and.returnValue(of({ ...USUARIO(), nombre: 'Vale Soto' }));

      const r = await sesion.actualizarPerfil({ nombre: ' Vale Soto ', alias: 'vale.soto', email: 'V@correo.cl', biografia: '  ' });

      expect(apis.usuarios.actualizar).toHaveBeenCalledWith(3, {
        nombre: 'Vale Soto',
        alias: 'vale.soto',
        email: 'v@correo.cl',
        biografia: null,
      });
      expect(r.ok).toBeTrue();
      expect(sesion.usuario()?.nombre).toBe('Vale Soto');
    });

    it('actualizarPerfil() con error no cambia el usuario conectado', async () => {
      conectarComo(USUARIO());
      apis.usuarios.actualizar.and.returnValue(errorHttp(409, 'El email ya está registrado'));

      const r = await sesion.actualizarPerfil({ nombre: 'Otro', alias: 'vale.soto', email: 'x@correo.cl', biografia: 'Hola' });

      expect(r.ok).toBeFalse();
      expect(sesion.usuario()?.nombre).toBe('Valentina Soto');
    });

    it('cambiarPassword() hace PUT /usuarios/{id}/password', async () => {
      conectarComo(USUARIO());
      const r = await sesion.cambiarPassword('Foro#2025', 'Nueva#2026', 'Nueva#2026');
      expect(apis.usuarios.cambiarPassword).toHaveBeenCalledWith(3, 'Foro#2025', 'Nueva#2026', 'Nueva#2026');
      expect(r.ok).toBeTrue();
    });

    it('eliminarCuenta() borra la cuenta y cierra la sesión', async () => {
      conectarComo(USUARIO());
      const r = await sesion.eliminarCuenta();
      expect(apis.usuarios.eliminar).toHaveBeenCalledWith(3);
      expect(r.ok).toBeTrue();
      expect(sesion.conectado()).toBeFalse();
    });

    it('si ms-usuarios no deja eliminar la cuenta, la sesión sigue abierta', async () => {
      conectarComo(ADMIN());
      apis.usuarios.eliminar.and.returnValue(errorHttp(400, 'No se puede eliminar al último administrador activo'));

      const r = await sesion.eliminarCuenta();

      expect(r.ok).toBeFalse();
      expect(sesion.conectado()).toBeTrue();
    });
  });
});

