import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Normas } from './normas';

describe('Normas (normas del foro)', () => {
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Normas], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(Normas);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('muestra el título de la página', () => {
    expect(el.querySelector('h1')?.textContent).toContain('Normas del foro');
  });

  it('muestra las 6 normas con su título, texto e ícono', () => {
    const titulos = Array.from(el.querySelectorAll('.row h2')).map((h) => h.textContent?.trim());
    expect(titulos).toEqual([
      'Respeto ante todo',
      'Nada de spam',
      'Publica en la categoría correcta',
      'Cita tus fuentes',
      'Cuida tu privacidad',
      'Aporta a la conversación',
    ]);
    expect(el.textContent).toContain('No publiques datos personales tuyos ni de terceros.');
    expect(el.querySelector('.row i.bi-heart')).not.toBeNull();
    expect(el.querySelectorAll('.icono-categoria').length).toBe(6);
  });

  it('explica los 3 pasos de la moderación', () => {
    expect(el.querySelectorAll('ol li').length).toBe(3);
    expect(el.querySelector('ol')?.textContent).toContain('reportar');
  });

  it('invita a registrarse', () => {
    const enlace = Array.from(el.querySelectorAll('a')).find((a) => a.textContent?.includes('Acepto y quiero participar'));
    expect(enlace?.getAttribute('href')).toBe('/registro');
  });
});
