import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { crearApisFalsas } from '../testing/apis-falsas';
import { App } from './app';
import { Avisos } from './layout/avisos';
import { BarraNavegacion } from './layout/barra-navegacion';
import { PiePagina } from './layout/pie-pagina';
import { NotificacionService } from './services/notificacion.service';

@Component({ selector: 'app-pagina-prueba', template: '<h1>Página de prueba</h1>' })
class PaginaPrueba {}

/** Componente raíz: arma la página con la barra, el contenido de la ruta, el pie y los avisos. */
describe('App (componente raíz)', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'prueba', component: PaginaPrueba }]), ...crearApisFalsas().providers],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('se crea con la barra de navegación, el contenido, el pie y los avisos', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.debugElement.query(By.directive(BarraNavegacion))).not.toBeNull();
    expect(fixture.debugElement.query(By.directive(PiePagina))).not.toBeNull();
    expect(fixture.debugElement.query(By.directive(Avisos))).not.toBeNull();
    const main = fixture.nativeElement.querySelector('main') as HTMLElement;
    expect(main.querySelector('router-outlet')).not.toBeNull();
  });

  it('muestra la pantalla de la ruta activa dentro de <main>', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/prueba');
    await fixture.whenStable();

    const main = fixture.nativeElement.querySelector('main') as HTMLElement;
    expect(main.querySelector('h1')?.textContent).toBe('Página de prueba');
  });

  it('los avisos publicados se ven en la página', async () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(NotificacionService).exito('Bienvenido/a');
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.toast')?.textContent).toContain('Bienvenido/a');
  });
});
