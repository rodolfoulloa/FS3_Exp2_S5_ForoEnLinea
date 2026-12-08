import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PiePagina } from './pie-pagina';

/** Pie de página: marca, enlace a las normas y el nombre de la asignatura. */
describe('PiePagina (pie de página)', () => {
  it('muestra la marca, el enlace a las normas y la asignatura', async () => {
    await TestBed.configureTestingModule({ imports: [PiePagina], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(PiePagina);
    await fixture.whenStable();
    const elemento: HTMLElement = fixture.nativeElement;

    expect(elemento.querySelector('footer')).not.toBeNull();
    expect(elemento.textContent).toContain('Ágora');
    expect(elemento.textContent).toContain('DSY2205 Desarrollo Full Stack III');
    const normas = elemento.querySelector('a') as HTMLAnchorElement;
    expect(normas.getAttribute('href')).toBe('/normas');
    expect(normas.textContent).toContain('Normas del foro');
  });
});
