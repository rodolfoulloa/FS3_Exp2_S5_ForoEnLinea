import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { crearApisFalsas, conectarComo } from '../testing/apis-falsas';
import { ADMIN, USUARIO } from '../testing/datos';
import { appConfig } from './app.config';
import { routes } from './app.routes';
import { Usuario } from './models/modelos';
import { AdminLayout } from './pages/admin/admin-layout';
import { ContenidoModerado } from './pages/admin/contenido';
import { Historial } from './pages/admin/historial';
import { Panel } from './pages/admin/panel';
import { Reportes } from './pages/admin/reportes';
import { Usuarios } from './pages/admin/usuarios';
import { Login } from './pages/auth/login';
import { Perfil } from './pages/auth/perfil';
import { Recuperar } from './pages/auth/recuperar';
import { Registro } from './pages/auth/registro';
import { Buscar } from './pages/foro/buscar';
import { CategoriaPagina } from './pages/foro/categoria';
import { Inicio } from './pages/foro/inicio';
import { MisTemas } from './pages/foro/mis-temas';
import { Normas } from './pages/foro/normas';
import { TemaDetalle } from './pages/foro/tema-detalle';
import { TemaForm } from './pages/foro/tema-form';
import { NoEncontrada } from './pages/no-encontrada';
import { NotificacionService } from './services/notificacion.service';

/**
 * Rutas de la aplicación con la configuración real (appConfig) y las APIs
 * falsas: cada ruta carga su pantalla (carga diferida) y los guards
 * redirigen según la sesión y el rol.
 */
describe('Rutas de la aplicación (app.routes)', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [...appConfig.providers, ...crearApisFalsas().providers] });
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => sessionStorage.clear());

  /** Navega, espera a que la pantalla se estabilice y devuelve la URL final. */
  async function ir(url: string, usuario: Usuario | null = null): Promise<string> {
    conectarComo(usuario);
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    return router.url;
  }

  /** La pantalla cargada en el <router-outlet> principal. */
  const pantalla = () => harness.routeDebugElement?.componentInstance;
  /** Busca una pantalla en cualquier nivel (por ejemplo, las hijas de /admin). */
  const contiene = (tipo: Type<unknown>) => harness.fixture.debugElement.query(By.directive(tipo)) !== null;
  const titulo = () => TestBed.inject(Title).getTitle();
  const avisos = () => TestBed.inject(NotificacionService).notificaciones().map((a) => a.mensaje);

  it('define una ruta comodín al final para las direcciones desconocidas', () => {
    expect(routes[routes.length - 1].path).toBe('**');
  });

  describe('rutas públicas', () => {
    const publicas: [string, Type<unknown>, string][] = [
      ['/', Inicio, 'Ágora · Foro en línea'],
      ['/categorias/1', CategoriaPagina, 'Categoría · Ágora'],
      ['/buscar?q=angular', Buscar, 'Buscar · Ágora'],
      ['/temas/1', TemaDetalle, 'Tema · Ágora'],
      ['/normas', Normas, 'Normas del foro · Ágora'],
      ['/no-existe', NoEncontrada, 'Página no encontrada · Ágora'],
    ];
    for (const [url, componente, tituloEsperado] of publicas) {
      it(`${url} carga ${componente.name} sin iniciar sesión`, async () => {
        expect(await ir(url)).toBe(url);
        expect(pantalla()).toBeInstanceOf(componente);
        expect(titulo()).toBe(tituloEsperado);
      });
    }

    it('las rutas públicas del foro también funcionan con sesión iniciada', async () => {
      expect(await ir('/normas', USUARIO())).toBe('/normas');
      expect(pantalla()).toBeInstanceOf(Normas);
    });
  });

  describe('rutas de acceso (solo invitados: invitadoGuard)', () => {
    const acceso: [string, Type<unknown>, string][] = [
      ['/login', Login, 'Iniciar sesión · Ágora'],
      ['/registro', Registro, 'Registro · Ágora'],
      ['/recuperar', Recuperar, 'Recuperar contraseña · Ágora'],
    ];
    for (const [url, componente, tituloEsperado] of acceso) {
      it(`${url} carga ${componente.name} si no hay sesión`, async () => {
        expect(await ir(url)).toBe(url);
        expect(pantalla()).toBeInstanceOf(componente);
        expect(titulo()).toBe(tituloEsperado);
      });

      it(`${url} redirige al inicio si ya hay sesión`, async () => {
        expect(await ir(url, USUARIO())).toBe('/');
        expect(pantalla()).toBeInstanceOf(Inicio);
      });
    }

    it('el parámetro ?volver= llega como input al login', async () => {
      await ir('/login?volver=%2Fmis-temas');
      expect((pantalla() as Login).volver()).toBe('/mis-temas');
    });
  });

  describe('rutas que requieren sesión (autenticadoGuard)', () => {
    const protegidas: [string, Type<unknown>, string][] = [
      ['/perfil', Perfil, 'Mi perfil · Ágora'],
      ['/temas/nuevo', TemaForm, 'Nuevo tema · Ágora'],
      ['/temas/1/editar', TemaForm, 'Editar tema · Ágora'],
      ['/mis-temas', MisTemas, 'Mis temas · Ágora'],
    ];
    for (const [url, componente, tituloEsperado] of protegidas) {
      it(`${url} carga ${componente.name} con sesión de USUARIO`, async () => {
        expect(await ir(url, USUARIO())).toBe(url);
        expect(pantalla()).toBeInstanceOf(componente);
        expect(titulo()).toBe(tituloEsperado);
      });

      it(`${url} sin sesión redirige al login con ?volver= y avisa`, async () => {
        expect(await ir(url)).toBe(`/login?volver=${encodeURIComponent(url)}`);
        expect(pantalla()).toBeInstanceOf(Login);
        expect(avisos()).toContain('Inicia sesión para continuar');
      });
    }

    it('un ADMIN también puede entrar a su perfil', async () => {
      expect(await ir('/perfil', ADMIN())).toBe('/perfil');
      expect(pantalla()).toBeInstanceOf(Perfil);
    });
  });

  describe('administración (adminGuard)', () => {
    const admin: [string, Type<unknown>, string][] = [
      ['/admin', Panel, 'Panel · Ágora'],
      ['/admin/reportes', Reportes, 'Reportes · Ágora'],
      ['/admin/contenido', ContenidoModerado, 'Contenido moderado · Ágora'],
      ['/admin/usuarios', Usuarios, 'Usuarios · Ágora'],
      ['/admin/historial', Historial, 'Historial · Ágora'],
    ];
    for (const [url, componente, tituloEsperado] of admin) {
      it(`${url} carga ${componente.name} dentro del AdminLayout para un ADMIN`, async () => {
        expect(await ir(url, ADMIN())).toBe(url);
        expect(pantalla()).toBeInstanceOf(AdminLayout);
        expect(contiene(componente)).toBeTrue();
        expect(titulo()).toBe(tituloEsperado);
      });
    }

    it('un USUARIO que entra a /admin vuelve al inicio con un aviso de error', async () => {
      expect(await ir('/admin/reportes', USUARIO())).toBe('/');
      expect(pantalla()).toBeInstanceOf(Inicio);
      expect(contiene(AdminLayout)).toBeFalse();
      expect(avisos()).toContain('Esta sección es solo para administradores');
    });

    it('un visitante sin sesión que entra a /admin va al login', async () => {
      expect(await ir('/admin')).toBe('/login');
      expect(pantalla()).toBeInstanceOf(Login);
      expect(avisos()).toContain('Esta sección es solo para administradores');
    });
  });
});
