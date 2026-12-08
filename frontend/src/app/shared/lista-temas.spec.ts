import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TemaVista } from '../facades/foro.facade';
import { CATEGORIAS, TEMA_ANGULAR, TEMA_RPG } from '../../testing/datos';
import { ListaTemas } from './lista-temas';

describe('ListaTemas', () => {
  let fixture: ComponentFixture<ListaTemas>;
  let el: HTMLElement;

  /** Un tema con el formato que reciben las vistas (con su categoría completa). */
  const vista = (t: ReturnType<typeof TEMA_ANGULAR>, conCategoria = true): TemaVista => ({
    ...t,
    categoria: conCategoria ? CATEGORIAS().find((c) => c.id === t.categoriaId) : undefined,
    comentarios: t.comentarios ?? 0,
  });

  async function mostrar(temas: TemaVista[], extra: Record<string, unknown> = {}): Promise<void> {
    fixture.componentRef.setInput('temas', temas);
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ListaTemas], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(ListaTemas);
    el = fixture.nativeElement;
  });

  it('muestra una tarjeta por tema con enlace a su detalle', async () => {
    await mostrar([vista(TEMA_ANGULAR()), vista(TEMA_RPG())]);
    const tarjetas = el.querySelectorAll('a.item-tema');
    expect(tarjetas.length).toBe(2);
    expect(tarjetas[0].getAttribute('href')).toBe('/temas/1');
    expect(tarjetas[1].getAttribute('href')).toBe('/temas/3');
  });

  it('muestra título, contenido, autor, comentarios, vistas y avatar', async () => {
    await mostrar([vista(TEMA_RPG())]);
    const tarjeta = el.querySelector('a.item-tema') as HTMLElement;
    expect(tarjeta.querySelector('.titulo-tema')?.textContent).toContain('Los mejores RPG para jugar este verano');
    expect(tarjeta.textContent).toContain('Compartan sus juegos de rol favoritos');
    const metadatos = tarjeta.querySelector('.metadatos')?.textContent ?? '';
    expect(metadatos).toContain('mati.gamer');
    expect(metadatos).toContain('210');
    expect(tarjeta.querySelector('app-avatar .avatar')?.textContent?.trim()).toBe('MG');
  });

  it('muestra la categoría del tema por defecto', async () => {
    await mostrar([vista(TEMA_RPG())]);
    const chip = el.querySelector('.chip-categoria') as HTMLElement;
    expect(chip.textContent).toContain('Videojuegos');
    expect(chip.querySelector('i')?.classList).toContain('bi-controller');
  });

  it('oculta la categoría con mostrarCategoria=false', async () => {
    await mostrar([vista(TEMA_RPG())], { mostrarCategoria: false });
    expect(el.querySelector('.chip-categoria')).toBeNull();
  });

  it('no muestra la categoría si el tema no la tiene resuelta', async () => {
    await mostrar([vista(TEMA_RPG(), false)]);
    expect(el.querySelector('.chip-categoria')).toBeNull();
    expect(el.querySelector('.titulo-tema')).not.toBeNull();
  });

  it('muestra el mensaje por defecto sin temas', async () => {
    await mostrar([]);
    expect(el.querySelector('a.item-tema')).toBeNull();
    expect(el.querySelector('.vacio')?.textContent).toContain('No hay temas para mostrar.');
  });

  it('muestra el mensaje personalizado sin temas', async () => {
    await mostrar([], { mensajeVacio: 'Nada por aquí' });
    expect(el.querySelector('.vacio')?.textContent).toContain('Nada por aquí');
  });
});
