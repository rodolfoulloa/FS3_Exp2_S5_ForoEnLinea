import { TestBed } from '@angular/core/testing';
import { NotificacionService } from './notificacion.service';

/** Avisos tipo toast (patrón Observer con signals). */
describe('NotificacionService', () => {
  let avisos: NotificacionService;

  beforeEach(() => {
    jasmine.clock().install();
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => jasmine.clock().uninstall());

  it('publica avisos de éxito, error e información con un ID distinto', () => {
    avisos.exito('Guardado');
    avisos.error('Falló');
    avisos.info('Dato');

    const lista = avisos.notificaciones();
    expect(lista.map((n) => n.tipo)).toEqual(['exito', 'error', 'info']);
    expect(new Set(lista.map((n) => n.id)).size).toBe(3);
  });

  it('cerrar() quita un aviso', () => {
    avisos.exito('Uno');
    avisos.exito('Dos');
    avisos.cerrar(avisos.notificaciones()[0].id);
    expect(avisos.notificaciones().map((n) => n.mensaje)).toEqual(['Dos']);
  });

  it('cada aviso desaparece solo después de 4,5 segundos', () => {
    avisos.info('Temporal');
    jasmine.clock().tick(4499);
    expect(avisos.notificaciones().length).toBe(1);
    jasmine.clock().tick(1);
    expect(avisos.notificaciones().length).toBe(0);
  });
});
