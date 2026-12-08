import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApisFalsas, conectarComo, crearApisFalsas } from '../../../testing/apis-falsas';
import { TEMA_ANGULAR, TEMA_RPG, TEMA_SPRING, USUARIO } from '../../../testing/datos';
import { CategoriaPagina } from './categoria';

describe('CategoriaPagina (temas de una categoría)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<CategoriaPagina>;
  let el: HTMLElement;

  async function abrir(id: string): Promise<void> {
    fixture = TestBed.createComponent(CategoriaPagina);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('id', id);
    await fixture.whenStable();
  }

  const titulos = () => Array.from(el.querySelectorAll('app-lista-temas .titulo-tema')).map((t) => t.textContent?.trim());
  const contador = () => el.querySelector('section.col-12 > p')?.textContent?.trim();

  async function filtrar(texto: string): Promise<void> {
    const input = el.querySelector('#filtro') as HTMLInputElement;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function ordenar(valor: string): Promise<void> {
    const select = el.querySelector('#orden') as HTMLSelectElement;
    select.value = valor;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [CategoriaPagina],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('carga las categorías y los temas desde ms-foro', async () => {
    await abrir('1');
    expect(apis.foro.categorias).toHaveBeenCalled();
    expect(apis.foro.temas).toHaveBeenCalled();
  });

  it('muestra el encabezado de la categoría con su nombre y descripción', async () => {
    await abrir('1');
    expect(el.querySelector('h1')?.textContent).toContain('Tecnología');
    expect(el.querySelector('.encabezado-categoria')?.textContent).toContain('Programación y hardware');
    expect(el.querySelector('.breadcrumb-item.active')?.textContent).toContain('Tecnología');
  });

  it('muestra solo los temas de la categoría, del más reciente al más antiguo', async () => {
    await abrir('1');
    expect(titulos()).toEqual([TEMA_ANGULAR().titulo, TEMA_SPRING().titulo]);
    expect(contador()).toBe('2 temas');
    // La lista no repite la categoría en cada tema
    expect(el.querySelector('app-lista-temas .chip-categoria')).toBeNull();
  });

  it('usa el singular con un solo tema', async () => {
    await abrir('2');
    expect(titulos()).toEqual([TEMA_RPG().titulo]);
    expect(contador()).toBe('1 tema');
  });

  it('muestra el mensaje de categoría vacía', async () => {
    await abrir('5');
    expect(contador()).toBe('0 temas');
    expect(el.querySelector('app-lista-temas .vacio')?.textContent).toContain('Todavía no hay temas aquí');
  });

  it('enlaza a las otras categorías, sin incluir la actual', async () => {
    await abrir('1');
    const chips = Array.from(el.querySelectorAll<HTMLAnchorElement>('aside a.chip-categoria'));
    expect(chips.map((a) => a.textContent?.trim())).toEqual(['Videojuegos', 'Música']);
    expect(chips[0].getAttribute('href')).toBe('/categorias/2');
  });

  it('filtra por palabra clave en el título, sin distinguir mayúsculas', async () => {
    await abrir('1');
    await filtrar('  ANGULAR ');
    expect(titulos()).toEqual([TEMA_ANGULAR().titulo]);
    expect(contador()).toBe('1 tema');
  });

  it('filtra por palabra clave en el contenido', async () => {
    await abrir('1');
    await filtrar('wallet');
    expect(titulos()).toEqual([TEMA_SPRING().titulo]);
  });

  it('muestra 0 temas si el filtro no coincide y vuelve a todos al borrarlo', async () => {
    await abrir('1');
    await filtrar('fútbol');
    expect(titulos()).toEqual([]);
    await filtrar('');
    expect(titulos().length).toBe(2);
  });

  it('ordena por más comentados y por más vistos', async () => {
    await abrir('1');
    await ordenar('comentados');
    expect(titulos()).toEqual([TEMA_SPRING().titulo, TEMA_ANGULAR().titulo]);
    await ordenar('populares');
    expect(titulos()).toEqual([TEMA_ANGULAR().titulo, TEMA_SPRING().titulo]);
  });

  it('a un invitado no le ofrece publicar un tema', async () => {
    await abrir('1');
    expect(el.querySelector('.encabezado-categoria a[href^="/temas/nuevo"]')).toBeNull();
  });

  it('a un usuario conectado le ofrece publicar un tema en esa categoría', async () => {
    conectarComo(USUARIO());
    await abrir('2');
    const boton = el.querySelector('.encabezado-categoria a[href^="/temas/nuevo"]') as HTMLAnchorElement;
    expect(boton.textContent).toContain('Nuevo tema');
    expect(boton.getAttribute('href')).toBe('/temas/nuevo?categoria=2');
  });

  it('muestra "La categoría no existe" con un id desconocido', async () => {
    await abrir('99');
    expect(el.textContent).toContain('La categoría no existe.');
    expect(el.querySelector('.encabezado-categoria')).toBeNull();
    expect(el.querySelector('a.btn-primary')?.getAttribute('href')).toBe('/');
  });
});
