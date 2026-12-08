import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificacionService } from '../services/notificacion.service';
import { Avisos } from './avisos';

/** Avisos: muestra como toasts lo que se publica en NotificacionService. */
describe('Avisos (toasts)', () => {
  let fixture: ComponentFixture<Avisos>;
  let servicio: NotificacionService;
  let elemento: HTMLElement;

  const toasts = () => Array.from(elemento.querySelectorAll('.toast')) as HTMLElement[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Avisos] }).compileComponents();
    servicio = TestBed.inject(NotificacionService);
    fixture = TestBed.createComponent(Avisos);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('sin avisos no muestra ningún toast', () => {
    expect(elemento.querySelector('.contenedor-avisos')).not.toBeNull();
    expect(toasts().length).toBe(0);
  });

  it('un aviso de éxito se muestra en verde con su ícono', async () => {
    servicio.exito('Tema publicado');
    await fixture.whenStable();

    const [toast] = toasts();
    expect(toast.textContent).toContain('Tema publicado');
    expect(toast.classList).toContain('text-bg-success');
    expect(toast.querySelector('i')?.classList).toContain('bi-check-circle');
  });

  it('un aviso de error se muestra en rojo con su ícono', async () => {
    servicio.error('No se pudo publicar');
    await fixture.whenStable();

    const [toast] = toasts();
    expect(toast.textContent).toContain('No se pudo publicar');
    expect(toast.classList).toContain('text-bg-danger');
    expect(toast.querySelector('i')?.classList).toContain('bi-exclamation-triangle');
  });

  it('un aviso informativo se muestra en azul con su ícono', async () => {
    servicio.info('Sesión cerrada');
    await fixture.whenStable();

    const [toast] = toasts();
    expect(toast.classList).toContain('text-bg-primary');
    expect(toast.classList).not.toContain('text-bg-success');
    expect(toast.querySelector('i')?.classList).toContain('bi-info-circle');
  });

  it('muestra varios avisos en orden y el botón Cerrar quita solo ese aviso', async () => {
    servicio.exito('Primero');
    servicio.info('Segundo');
    await fixture.whenStable();
    expect(toasts().map((t) => t.textContent?.trim())).toEqual(['Primero', 'Segundo']);

    (toasts()[0].querySelector('button[aria-label="Cerrar"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(toasts().map((t) => t.textContent?.trim())).toEqual(['Segundo']);
    expect(servicio.notificaciones().length).toBe(1);
  });
});
