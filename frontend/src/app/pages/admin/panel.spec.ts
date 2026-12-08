import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, CATEGORIAS, REPORTES, RESUMEN, USUARIO } from '../../../testing/datos';
import { NotificacionService } from '../../services/notificacion.service';
import { Panel } from './panel';

/** VISTA Panel: cifras de moderación y usuarios, reportes pendientes y temas por categoría. */
describe('Panel (resumen del administrador)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Panel>;
  let avisos: NotificacionService;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const tarjetas = (): HTMLAnchorElement[] => Array.from(raiz().querySelectorAll<HTMLAnchorElement>('a.tarjeta-cifra'));
  const cifra = (etiqueta: string): HTMLAnchorElement => tarjetas().find((t) => t.querySelector('small')?.textContent?.trim() === etiqueta)!;
  const valor = (etiqueta: string): string => cifra(etiqueta).querySelector('.cifra')!.textContent!.trim();
  const botonActualizar = (): HTMLButtonElement =>
    Array.from(raiz().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Actualizar cifras'))!;
  const barras = (): HTMLElement[] => Array.from(raiz().querySelectorAll<HTMLElement>('.progress-bar'));

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Panel);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Panel],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(ADMIN());
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => sessionStorage.clear());

  describe('al cargar', () => {
    beforeEach(crear);

    it('consulta ms-moderacion, ms-usuarios y ms-foro', () => {
      expect(apis.moderacion.resumen).toHaveBeenCalledTimes(1);
      expect(apis.moderacion.reportes).toHaveBeenCalledTimes(1);
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(1);
      expect(apis.foro.categorias).toHaveBeenCalled();
      expect(apis.foro.temas).toHaveBeenCalledWith({ estado: 'BANEADO' });
    });

    it('muestra las 8 cifras con los valores de los microservicios', () => {
      expect(tarjetas().length).toBe(8);
      expect(valor('Reportes pendientes')).toBe('1');
      expect(valor('Temas baneados')).toBe('1');
      expect(valor('Comentarios baneados')).toBe('1');
      expect(valor('Usuarios')).toBe('3');
      expect(valor('Administradores')).toBe('1');
      expect(valor('Cuentas desactivadas')).toBe('0');
      expect(valor('Reportes resueltos')).toBe('4');
      expect(valor('Reportes descartados')).toBe('1');
    });

    it('cada cifra enlaza a la sección correspondiente', () => {
      expect(cifra('Reportes pendientes').getAttribute('href')).toBe('/admin/reportes');
      expect(cifra('Temas baneados').getAttribute('href')).toBe('/admin/contenido');
      expect(cifra('Usuarios').getAttribute('href')).toBe('/admin/usuarios');
      expect(cifra('Reportes resueltos').getAttribute('href')).toBe('/admin/historial');
      expect(cifra('Reportes pendientes').querySelector('i')!.classList).toContain('bi-flag');
    });

    it('lista los reportes pendientes con el reportante', () => {
      const texto = raiz().textContent!;
      expect(texto).toContain('Los mejores RPG para jugar este verano');
      expect(texto).toContain('vale.soto ·');
      expect(texto).not.toContain('GANA DINERO RÁPIDO DESDE CASA'); // reporte resuelto
      expect(raiz().querySelector('.bi-file-text')).not.toBeNull();
    });

    it('muestra los temas activos por categoría con barras proporcionales', () => {
      const texto = raiz().textContent!;
      for (const c of CATEGORIAS()) expect(texto).toContain(c.nombre);
      const anchos = barras().map((b) => b.style.width);
      expect(anchos).toEqual(['100%', '50%', '0%']);
    });

    it('no muestra avisos en la carga inicial', () => {
      expect(avisos.notificaciones()).toEqual([]);
    });
  });

  it('muestra un ícono de comentario para los reportes pendientes de comentarios y como máximo 5', async () => {
    const base = REPORTES()[2];
    const pendientes = Array.from({ length: 7 }, (_, i) => ({
      ...base,
      id: 100 + i,
      estado: 'PENDIENTE' as const,
      resumenContenido: `Comentario reportado ${i}`,
      fecha: `2026-11-2${i}T10:00:00`,
    }));
    apis.moderacion.reportes.and.returnValue(of(pendientes));
    await crear();
    expect(raiz().querySelectorAll('.bi-chat-left-text').length).toBe(5);
    expect(raiz().textContent).toContain('Comentario reportado 6');
    expect(raiz().textContent).not.toContain('Comentario reportado 1');
  });

  it('indica cuando no hay reportes pendientes', async () => {
    apis.moderacion.reportes.and.returnValue(of([REPORTES()[1]]));
    await crear();
    expect(raiz().textContent).toContain('No hay reportes pendientes.');
  });

  it('cuenta administradores y cuentas desactivadas', async () => {
    apis.usuarios.listar.and.returnValue(of([ADMIN(), { ...ADMIN(), id: 2 }, { ...USUARIO(), activo: false }]));
    await crear();
    expect(valor('Administradores')).toBe('2');
    expect(valor('Cuentas desactivadas')).toBe('1');
  });

  it('sin temas activos las barras quedan en 0 %', async () => {
    apis.foro.temas.and.returnValue(of([]));
    await crear();
    expect(barras().map((b) => b.style.width)).toEqual(['0%', '0%', '0%']);
  });

  describe('botón "Actualizar cifras"', () => {
    beforeEach(crear);

    it('vuelve a consultar los microservicios y muestra las nuevas cifras', async () => {
      const info = spyOn(avisos, 'info');
      apis.moderacion.resumen.and.returnValue(of({ ...RESUMEN(), reportesPendientes: 7 }));
      botonActualizar().click();
      await fixture.whenStable();
      expect(apis.moderacion.resumen).toHaveBeenCalledTimes(2);
      expect(apis.moderacion.reportes).toHaveBeenCalledTimes(2);
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(2);
      expect(valor('Reportes pendientes')).toBe('7');
      expect(info).toHaveBeenCalledWith('Cifras actualizadas');
    });

    it('se habilita cuando no hay una carga en curso', () => {
      expect(botonActualizar().disabled).toBeFalse();
    });

    it('muestra el error del microservicio si falla al actualizar', async () => {
      const error = spyOn(avisos, 'error');
      const info = spyOn(avisos, 'info');
      apis.moderacion.reportes.and.returnValue(errorHttp(500, 'ms-moderacion no disponible'));
      botonActualizar().click();
      await fixture.whenStable();
      expect(error).toHaveBeenCalledWith('ms-moderacion no disponible');
      expect(info).not.toHaveBeenCalled();
    });
  });

  it('muestra un aviso si falla la carga de las cifras', async () => {
    apis.moderacion.resumen.and.returnValue(errorHttp(503));
    await crear();
    expect(avisos.notificaciones().map((n) => n.tipo)).toEqual(['error']);
    expect(avisos.notificaciones()[0].mensaje).toContain('No se pudo conectar con el servidor');
  });

  it('muestra un aviso si ms-usuarios rechaza la lista de usuarios', async () => {
    apis.usuarios.listar.and.returnValue(errorHttp(403, 'Acceso denegado'));
    await crear();
    expect(avisos.notificaciones().map((n) => [n.tipo, n.mensaje])).toEqual([['error', 'Acceso denegado']]);
  });

  it('muestra un aviso si ms-foro no entrega las categorías', async () => {
    apis.foro.categorias.and.returnValue(errorHttp(503));
    await crear();
    expect(avisos.notificaciones().map((n) => n.tipo)).toEqual(['error']);
    expect(avisos.notificaciones()[0].mensaje).toContain('No se pudo conectar con el servidor');
  });
});
