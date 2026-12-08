import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas } from '../../../testing/apis-falsas';
import { ADMIN, RESUMEN } from '../../../testing/datos';
import { ModeracionFacade } from '../../facades/moderacion.facade';
import { AdminLayout } from './admin-layout';

@Component({ selector: 'app-pagina-falsa', template: '<p class="pagina-falsa">Contenido de la sección</p>' })
class PaginaFalsa {}

/** Estructura del panel de administración: menú lateral y <router-outlet>. */
describe('AdminLayout (menú de administración)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<AdminLayout>;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const enlaces = (): HTMLAnchorElement[] => Array.from(raiz().querySelectorAll<HTMLAnchorElement>('nav a'));
  const enlace = (texto: string): HTMLAnchorElement => enlaces().find((a) => a.textContent?.includes(texto))!;
  const insignia = (): HTMLElement | null => enlace('Reportes').querySelector('.badge');

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [
        provideRouter([
          {
            path: 'admin',
            children: [
              { path: '', component: PaginaFalsa },
              { path: 'reportes', component: PaginaFalsa },
              { path: 'contenido', component: PaginaFalsa },
              { path: 'usuarios', component: PaginaFalsa },
              { path: 'historial', component: PaginaFalsa },
            ],
          },
        ]),
        ...apis.providers,
      ],
    }).compileComponents();
    conectarComo(ADMIN());
    fixture = TestBed.createComponent(AdminLayout);
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  it('muestra el menú con las 5 secciones y sus rutas', () => {
    expect(raiz().textContent).toContain('Administración');
    expect(enlaces().map((a) => a.getAttribute('href'))).toEqual([
      '/admin',
      '/admin/reportes',
      '/admin/contenido',
      '/admin/usuarios',
      '/admin/historial',
    ]);
    expect(enlaces().map((a) => a.textContent!.trim())).toEqual(['Panel', 'Reportes', 'Contenido moderado', 'Usuarios', 'Historial']);
  });

  it('no consulta los microservicios por sí mismo', () => {
    expect(apis.moderacion.resumen).not.toHaveBeenCalled();
    expect(apis.usuarios.listar).not.toHaveBeenCalled();
  });

  it('no muestra la insignia de pendientes cuando no hay reportes pendientes', () => {
    expect(insignia()).toBeNull();
  });

  it('muestra la cantidad de reportes pendientes cuando el panel la carga', async () => {
    await TestBed.inject(ModeracionFacade).cargarPanel();
    await fixture.whenStable();
    expect(insignia()!.textContent!.trim()).toBe('1');
  });

  it('oculta la insignia si las cifras vuelven a cero', async () => {
    const moderacion = TestBed.inject(ModeracionFacade);
    apis.moderacion.resumen.and.returnValue(of({ ...RESUMEN(), reportesPendientes: 4 }));
    await moderacion.cargarPanel();
    await fixture.whenStable();
    expect(insignia()!.textContent!.trim()).toBe('4');

    apis.moderacion.resumen.and.returnValue(of({ ...RESUMEN(), reportesPendientes: 0 }));
    await moderacion.cargarPanel();
    await fixture.whenStable();
    expect(insignia()).toBeNull();
  });

  it('muestra la sección elegida en el <router-outlet> y marca su enlace como activo', async () => {
    await TestBed.inject(Router).navigateByUrl('/admin/usuarios');
    await fixture.whenStable();
    expect(raiz().querySelector('.pagina-falsa')).not.toBeNull();
    expect(enlace('Usuarios').classList).toContain('active');
    expect(enlace('Panel').classList).not.toContain('active');
  });

  it('el enlace "Panel" solo se marca activo en la ruta exacta /admin', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/admin');
    await fixture.whenStable();
    expect(enlace('Panel').classList).toContain('active');
    expect(enlace('Reportes').classList).not.toContain('active');

    await router.navigateByUrl('/admin/reportes');
    await fixture.whenStable();
    expect(enlace('Panel').classList).not.toContain('active');
    expect(enlace('Reportes').classList).toContain('active');
  });

  it('al hacer clic en un enlace navega a la sección', async () => {
    enlace('Historial').click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/admin/historial');
    expect(enlace('Historial').classList).toContain('active');
  });
});
