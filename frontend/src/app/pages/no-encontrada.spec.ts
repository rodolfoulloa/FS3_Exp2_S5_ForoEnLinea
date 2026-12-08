import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NoEncontrada } from './no-encontrada';

describe('NoEncontrada (página 404)', () => {
  it('muestra el mensaje y un enlace para volver al inicio', async () => {
    await TestBed.configureTestingModule({ imports: [NoEncontrada], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(NoEncontrada);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.textContent).toContain('Página no encontrada');
    expect(el.textContent).toContain('La dirección no existe o fue movida.');
    const enlace = el.querySelector('a') as HTMLAnchorElement;
    expect(enlace.textContent).toContain('Volver al inicio');
    expect(enlace.getAttribute('href')).toBe('/');
  });
});
