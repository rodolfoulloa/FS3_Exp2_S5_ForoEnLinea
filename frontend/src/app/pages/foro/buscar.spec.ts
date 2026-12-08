import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ForoFacade } from '../../facades/foro.facade';
import { NotificacionService } from '../../services/notificacion.service';
import { ApisFalsas, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { TEMA_ANGULAR, TEMA_RPG, TEMA_SPRING } from '../../../testing/datos';
import { Buscar } from './buscar';

describe('Buscar (búsqueda de temas)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Buscar>;
  let el: HTMLElement;
  let router: Router;
  let avisos: NotificacionService;

  async function abrir(q?: string): Promise<void> {
    fixture = TestBed.createComponent(Buscar);
    el = fixture.nativeElement;
    if (q !== undefined) fixture.componentRef.setInput('q', q);
    await fixture.whenStable();
  }

  const titulos = () => Array.from(el.querySelectorAll('app-lista-temas .titulo-tema')).map((t) => t.textContent?.trim());
  const resumen = () => el.querySelector('p.text-body-secondary')?.textContent?.replace(/\s+/g, ' ').trim();

  async function escribir(texto: string): Promise<void> {
    const input = el.querySelector('#texto') as HTMLInputElement;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function elegir(id: string, indice: number): Promise<void> {
    const select = el.querySelector(id) as HTMLSelectElement;
    select.selectedIndex = indice;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function enviar(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Buscar],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    avisos = TestBed.inject(NotificacionService);
    spyOn(avisos, 'error');
  });

  afterEach(() => sessionStorage.clear());

  it('sin ?q= busca todos los temas y carga las categorías', async () => {
    await abrir();
    expect(apis.foro.categorias).toHaveBeenCalledTimes(1);
    expect(apis.foro.temas).toHaveBeenCalledWith({ q: '', categoriaId: null });
    expect(titulos()).toEqual([TEMA_RPG().titulo, TEMA_ANGULAR().titulo, TEMA_SPRING().titulo]);
    expect(resumen()).toBe('3 resultados');
  });

  it('no vuelve a cargar las categorías si el facade ya las tiene', async () => {
    await TestBed.inject(ForoFacade).cargar();
    apis.foro.categorias.calls.reset();
    await abrir();
    expect(apis.foro.categorias).not.toHaveBeenCalled();
  });

  it('con ?q= rellena el campo y busca ese texto en ms-foro', async () => {
    apis.foro.temas.and.callFake((filtros?: { q?: string }) => of(filtros?.q === 'angular' ? [TEMA_ANGULAR()] : []));
    await abrir('angular');
    expect(apis.foro.temas).toHaveBeenCalledWith({ q: 'angular', categoriaId: null });
    expect((el.querySelector('#texto') as HTMLInputElement).value).toBe('angular');
    expect(titulos()).toEqual([TEMA_ANGULAR().titulo]);
    expect(resumen()).toBe('1 resultado para "angular"');
  });

  it('muestra la categoría de cada resultado', async () => {
    await abrir();
    expect(el.querySelector('app-lista-temas .chip-categoria')?.textContent).toContain('Videojuegos');
  });

  it('las categorías del filtro vienen de ms-foro, con la opción "Todas"', async () => {
    await abrir();
    const opciones = Array.from(el.querySelectorAll('#categoria option')).map((o) => o.textContent?.trim());
    expect(opciones).toEqual(['Todas', 'Tecnología', 'Videojuegos', 'Música']);
  });

  it('al enviar busca con el texto (sin espacios) y la categoría, y actualiza ?q= en la URL', async () => {
    await abrir();
    apis.foro.temas.calls.reset();
    await escribir('  spring  ');
    await elegir('#categoria', 1);
    await enviar();
    expect(router.navigate).toHaveBeenCalledWith([], { queryParams: { q: 'spring' }, replaceUrl: true });
    expect(apis.foro.temas).toHaveBeenCalledWith({ q: 'spring', categoriaId: 1 });
    expect(resumen()).toContain('para "spring"');
  });

  it('con el texto vacío quita ?q= de la URL', async () => {
    await abrir('rpg');
    await escribir('   ');
    await enviar();
    expect(router.navigate).toHaveBeenCalledWith([], { queryParams: { q: null }, replaceUrl: true });
    expect(apis.foro.temas).toHaveBeenCalledWith({ q: '', categoriaId: null });
    expect(resumen()).toBe('3 resultados');
  });

  it('cambia el orden de los resultados sin volver a consultar', async () => {
    await abrir();
    const llamadas = apis.foro.temas.calls.count();
    await elegir('#orden', 2); // Más comentados
    expect(titulos()).toEqual([TEMA_SPRING().titulo, TEMA_ANGULAR().titulo, TEMA_RPG().titulo]);
    expect(apis.foro.temas.calls.count()).toBe(llamadas);
  });

  it('muestra el mensaje vacío si no hay resultados', async () => {
    apis.foro.temas.and.returnValue(of([]));
    await abrir('nada');
    expect(resumen()).toBe('0 resultados para "nada"');
    expect(el.querySelector('app-lista-temas .vacio')?.textContent).toContain('No encontramos temas con esos filtros');
  });

  it('avisa el error si ms-foro falla y conserva los resultados anteriores', async () => {
    await abrir();
    apis.foro.temas.and.returnValue(errorHttp(500, 'Falla en ms-foro'));
    await escribir('angular');
    await enviar();
    expect(avisos.error).toHaveBeenCalledWith('Falla en ms-foro');
    expect(titulos().length).toBe(3);
    expect(resumen()).toBe('3 resultados');
  });

  it('vuelve a buscar cuando cambia ?q=', async () => {
    await abrir('angular');
    fixture.componentRef.setInput('q', 'rpg');
    await fixture.whenStable();
    expect(apis.foro.temas).toHaveBeenCalledWith({ q: 'rpg', categoriaId: null });
    expect((el.querySelector('#texto') as HTMLInputElement).value).toBe('rpg');
  });
});
