import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { conectarComo, crearApisFalsas } from '../../testing/apis-falsas';
import { ADMIN, USUARIO } from '../../testing/datos';
import { NotificacionService } from '../services/notificacion.service';
import { adminGuard, autenticadoGuard, invitadoGuard } from './guards';

/** Guards: privilegios de cada rol en las rutas del frontend. */
describe('Guards por rol', () => {
  const ruta = {} as ActivatedRouteSnapshot;
  const estado = { url: '/perfil' } as RouterStateSnapshot;
  const ejecutar = (guard: typeof adminGuard) => TestBed.runInInjectionContext(() => guard(ruta, estado));
  const url = (resultado: unknown) => TestBed.inject(Router).serializeUrl(resultado as UrlTree);

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...crearApisFalsas().providers] });
  });

  afterEach(() => sessionStorage.clear());

  it('un invitado es enviado al login (recordando la ruta) y puede ver login/registro', () => {
    const avisos = spyOn(TestBed.inject(NotificacionService), 'info');

    const resultado = ejecutar(autenticadoGuard);

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(url(resultado)).toBe('/login?volver=%2Fperfil');
    expect(avisos).toHaveBeenCalled();
    expect(ejecutar(invitadoGuard)).toBeTrue();
  });

  it('un invitado que intenta entrar a la administración va al login', () => {
    expect(url(ejecutar(adminGuard))).toBe('/login');
  });

  it('un USUARIO entra a las pantallas con sesión pero no a la administración', () => {
    conectarComo(USUARIO());
    const error = spyOn(TestBed.inject(NotificacionService), 'error');

    expect(ejecutar(autenticadoGuard)).toBeTrue();
    expect(url(ejecutar(adminGuard))).toBe('/');
    expect(error).toHaveBeenCalledWith('Esta sección es solo para administradores');
  });

  it('un ADMIN entra a la administración', () => {
    conectarComo(ADMIN());
    expect(ejecutar(adminGuard)).toBeTrue();
  });

  it('con sesión iniciada, login y registro redirigen a la portada', () => {
    conectarComo(USUARIO());
    expect(url(ejecutar(invitadoGuard))).toBe('/');
  });
});
