import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { TEMA_ANGULAR, TEMA_RPG, TEMA_SPRING, USUARIO } from '../../../testing/datos';
import { Inicio } from './inicio';

describe('Inicio (portada)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Inicio>;
  let el: HTMLElement;

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Inicio);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  const titulos = () => Array.from(el.querySelectorAll('app-lista-temas .titulo-tema')).map((t) => t.textContent?.trim());
  const botonOrden = (texto: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('[aria-label="Ordenar temas"] button')).find((b) => b.textContent?.includes(texto))!;

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('carga las categorías y los temas desde ms-foro al entrar', async () => {
    await crear();
    expect(apis.foro.categorias).toHaveBeenCalledTimes(1);
    expect(apis.foro.temas).toHaveBeenCalledTimes(1);
  });

  it('muestra las estadísticas de temas, comentarios y categorías', async () => {
    await crear();
    const cifras = Array.from(el.querySelectorAll('.cifra')).map((c) => c.textContent?.trim());
    // 3 temas, 3 + 5 + 1 comentarios y 3 categorías
    expect(cifras).toEqual(['3', '9', '3']);
  });

  it('muestra cada categoría con su enlace y la cantidad de temas en singular o plural', async () => {
    await crear();
    const tarjetas = Array.from(el.querySelectorAll<HTMLAnchorElement>('a.tarjeta-categoria'));
    expect(tarjetas.length).toBe(3);
    expect(tarjetas[0].getAttribute('href')).toBe('/categorias/1');
    expect(tarjetas[0].textContent).toContain('Tecnología');
    expect(tarjetas[0].textContent).toContain('2 temas');
    expect(tarjetas[1].textContent).toContain('1 tema');
    expect(tarjetas[1].textContent).not.toContain('1 temas');
    expect(tarjetas[2].textContent).toContain('0 temas');
    expect(tarjetas[0].querySelector('i')?.classList).toContain('bi-cpu');
  });

  it('a un invitado le ofrece registrarse e iniciar sesión', async () => {
    await crear();
    const hero = el.querySelector('.hero-agora') as HTMLElement;
    expect(hero.querySelector('a[href="/registro"]')?.textContent).toContain('Únete gratis');
    expect(hero.querySelector('a[href="/login"]')).not.toBeNull();
    expect(hero.querySelector('a[href="/temas/nuevo"]')).toBeNull();
  });

  it('a un usuario conectado le ofrece publicar un tema', async () => {
    conectarComo(USUARIO());
    await crear();
    const hero = el.querySelector('.hero-agora') as HTMLElement;
    expect(hero.querySelector('a[href="/temas/nuevo"]')?.textContent).toContain('Publicar un tema');
    expect(hero.querySelector('a[href="/registro"]')).toBeNull();
  });

  it('ordena los temas por los más recientes por defecto', async () => {
    await crear();
    expect(botonOrden('Recientes').classList).toContain('btn-primary');
    expect(botonOrden('Populares').classList).toContain('btn-outline-primary');
    expect(titulos()).toEqual([TEMA_RPG().titulo, TEMA_ANGULAR().titulo, TEMA_SPRING().titulo]);
  });

  it('ordena por los más comentados al elegir "Comentados"', async () => {
    await crear();
    botonOrden('Comentados').click();
    await fixture.whenStable();
    expect(botonOrden('Comentados').classList).toContain('btn-primary');
    expect(titulos()).toEqual([TEMA_SPRING().titulo, TEMA_ANGULAR().titulo, TEMA_RPG().titulo]);
  });

  it('ordena por los más vistos al elegir "Populares"', async () => {
    apis.foro.temas.and.returnValue(of([TEMA_ANGULAR(), { ...TEMA_SPRING(), vistas: 999 }, TEMA_RPG()]));
    await crear();
    botonOrden('Populares').click();
    await fixture.whenStable();
    expect(titulos()).toEqual([TEMA_SPRING().titulo, TEMA_RPG().titulo, TEMA_ANGULAR().titulo]);
  });

  it('muestra como máximo 8 temas', async () => {
    const muchos = Array.from({ length: 10 }, (_, i) => ({ ...TEMA_ANGULAR(), id: 100 + i, titulo: `Tema número ${i}` }));
    apis.foro.temas.and.returnValue(of(muchos));
    await crear();
    expect(titulos().length).toBe(8);
  });

  it('si ms-foro falla no muestra categorías ni temas', async () => {
    apis.foro.temas.and.returnValue(errorHttp(503));
    await crear();
    expect(el.querySelectorAll('a.tarjeta-categoria').length).toBe(0);
    expect(el.querySelector('app-lista-temas .vacio')).not.toBeNull();
    expect(Array.from(el.querySelectorAll('.cifra')).map((c) => c.textContent?.trim())).toEqual(['0', '0', '0']);
  });
});
