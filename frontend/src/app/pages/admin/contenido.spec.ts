import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, COMENTARIO_BANEADO } from '../../../testing/datos';
import { NotificacionService } from '../../services/notificacion.service';
import { ContenidoModerado } from './contenido';

/** VISTA Contenido moderado: pestañas Temas/Comentarios y restauración con motivo. */
describe('ContenidoModerado (temas y comentarios baneados)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<ContenidoModerado>;
  let avisos: NotificacionService;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const filas = (): HTMLTableRowElement[] => Array.from(raiz().querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const botones = (texto: string): HTMLButtonElement[] =>
    Array.from(raiz().querySelectorAll<HTMLButtonElement>('button')).filter((b) => b.textContent?.trim().startsWith(texto));
  const pestana = (texto: string): HTMLButtonElement => botones(texto)[0];
  const modal = (): HTMLElement | null => raiz().querySelector('.modal');
  const textarea = (): HTMLTextAreaElement => raiz().querySelector('textarea#motivo') as HTMLTextAreaElement;

  async function clic(b: HTMLElement): Promise<void> {
    b.click();
    await fixture.whenStable();
  }

  async function escribirMotivo(texto: string): Promise<void> {
    textarea().value = texto;
    textarea().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function enviar(): Promise<void> {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(ContenidoModerado);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [ContenidoModerado],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(ADMIN());
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => sessionStorage.clear());

  describe('al cargar', () => {
    beforeEach(crear);

    it('pide a ms-foro los temas y comentarios baneados', () => {
      expect(apis.foro.temas).toHaveBeenCalledWith({ estado: 'BANEADO' });
      expect(apis.foro.comentariosBaneados).toHaveBeenCalled();
    });

    it('muestra las pestañas con la cantidad de cada tipo', () => {
      expect(pestana('Temas').textContent).toContain('Temas (1)');
      expect(pestana('Comentarios').textContent).toContain('Comentarios (1)');
      expect(pestana('Temas').classList).toContain('active');
      expect(pestana('Comentarios').classList).not.toContain('active');
    });

    it('lista los temas baneados con autor y motivo', () => {
      expect(filas().length).toBe(1);
      const texto = filas()[0].textContent!;
      expect(texto).toContain('#11');
      expect(texto).toContain('GANA DINERO RÁPIDO DESDE CASA');
      expect(texto).toContain('vale.soto');
      expect(texto).toContain('Spam: publicidad engañosa');
    });

    it('la pestaña "Comentarios" lista los comentarios baneados', async () => {
      await clic(pestana('Comentarios'));
      expect(pestana('Comentarios').classList).toContain('active');
      expect(pestana('Temas').classList).not.toContain('active');
      expect(filas().length).toBe(1);
      const texto = filas()[0].textContent!;
      expect(texto).toContain('#16');
      expect(texto).toContain('Comentario con insultos hacia otro usuario.');
      expect(texto).toContain('tomas.dev');
      expect(texto).toContain('Lenguaje ofensivo');
    });

    it('se puede volver a la pestaña "Temas"', async () => {
      await clic(pestana('Comentarios'));
      await clic(pestana('Temas'));
      expect(filas()[0].textContent).toContain('GANA DINERO RÁPIDO DESDE CASA');
    });
  });

  describe('sin contenido baneado', () => {
    beforeEach(async () => {
      apis.foro.temas.and.returnValue(of([]));
      apis.foro.comentariosBaneados.and.returnValue(of([]));
      await crear();
    });

    it('avisa que no hay temas baneados', () => {
      expect(raiz().textContent).toContain('No hay temas baneados.');
      expect(pestana('Temas').textContent).toContain('Temas (0)');
    });

    it('avisa que no hay comentarios baneados', async () => {
      await clic(pestana('Comentarios'));
      expect(raiz().textContent).toContain('No hay comentarios baneados.');
    });
  });

  describe('modal de restauración', () => {
    beforeEach(crear);

    it('"Restaurar" en un tema abre el modal con su título', async () => {
      await clic(botones('Restaurar')[0]);
      expect(modal()).not.toBeNull();
      expect(modal()!.textContent).toContain('Restaurar tema');
      expect(modal()!.textContent).toContain('"GANA DINERO RÁPIDO DESDE CASA"');
      expect(textarea().value).toBe('');
    });

    it('"Restaurar" en un comentario abre el modal con su texto', async () => {
      await clic(pestana('Comentarios'));
      await clic(botones('Restaurar')[0]);
      expect(modal()!.textContent).toContain('Restaurar comentario');
      expect(modal()!.textContent).toContain('"Comentario con insultos hacia otro usuario."');
    });

    it('"Cancelar" cierra el modal sin llamar a la API', async () => {
      await clic(botones('Restaurar')[0]);
      await clic(botones('Cancelar')[0]);
      expect(modal()).toBeNull();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
    });

    it('la X del encabezado cierra el modal', async () => {
      await clic(botones('Restaurar')[0]);
      await clic(raiz().querySelector('.btn-close') as HTMLButtonElement);
      expect(modal()).toBeNull();
    });

    it('al reabrir el modal se limpia el motivo anterior', async () => {
      await clic(botones('Restaurar')[0]);
      await escribirMotivo('Motivo escrito antes');
      await clic(botones('Cancelar')[0]);
      await clic(botones('Restaurar')[0]);
      expect(textarea().value).toBe('');
    });
  });

  describe('validación del motivo', () => {
    beforeEach(async () => {
      await crear();
      await clic(botones('Restaurar')[0]);
    });

    it('exige el motivo', async () => {
      await enviar();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
      expect(modal()).not.toBeNull();
      expect(textarea().classList).toContain('is-invalid');
      expect(modal()!.textContent).toContain('El motivo es obligatorio');
    });

    it('exige al menos 10 caracteres', async () => {
      await escribirMotivo('Breve');
      await enviar();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
      expect(modal()!.textContent).toContain('Mínimo 10 caracteres');
    });

    it('rechaza un motivo con solo espacios', async () => {
      await escribirMotivo('             ');
      await enviar();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
      expect(modal()!.textContent).toContain('El motivo no puede tener solo espacios');
    });

    it('rechaza más de 300 caracteres', async () => {
      await escribirMotivo('x'.repeat(301));
      await enviar();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
    });
  });

  describe('restaurar', () => {
    beforeEach(crear);

    it('restaura un tema con el motivo y lo quita de la lista', async () => {
      const exito = spyOn(avisos, 'exito');
      await clic(botones('Restaurar')[0]);
      await escribirMotivo('  Revisado: no incumple las normas  ');
      await enviar();
      expect(apis.moderacion.restaurar).toHaveBeenCalledWith('TEMA', 11, 'Revisado: no incumple las normas');
      expect(exito).toHaveBeenCalledWith('Contenido restaurado: vuelve a ser visible en el foro');
      expect(modal()).toBeNull();
      expect(raiz().textContent).toContain('No hay temas baneados.');
      expect(pestana('Temas').textContent).toContain('Temas (0)');
    });

    it('restaura un comentario con el motivo y lo quita de la lista', async () => {
      await clic(pestana('Comentarios'));
      await clic(botones('Restaurar')[0]);
      await escribirMotivo('El comentario fue editado');
      await enviar();
      expect(apis.moderacion.restaurar).toHaveBeenCalledWith('COMENTARIO', 16, 'El comentario fue editado');
      expect(raiz().textContent).toContain('No hay comentarios baneados.');
    });

    it('muestra el error de ms-moderacion y mantiene el contenido si falla', async () => {
      const error = spyOn(avisos, 'error');
      apis.moderacion.restaurar.and.returnValue(errorHttp(409, 'El contenido no está baneado'));
      await clic(botones('Restaurar')[0]);
      await escribirMotivo('Motivo suficientemente largo');
      await enviar();
      expect(error).toHaveBeenCalledWith('El contenido no está baneado');
      expect(modal()).toBeNull();
      expect(filas()[0].textContent).toContain('GANA DINERO RÁPIDO DESDE CASA');
    });

    it('restaurar() sin selección no hace nada', async () => {
      await fixture.componentInstance.restaurar();
      expect(apis.moderacion.restaurar).not.toHaveBeenCalled();
    });
  });

  it('muestra un aviso con el mensaje del microservicio si la carga falla', async () => {
    apis.foro.comentariosBaneados.and.returnValue(errorHttp(500, 'ms-foro no disponible'));
    await crear();
    expect(avisos.notificaciones().map((n) => [n.tipo, n.mensaje])).toContain(['error', 'ms-foro no disponible']);
  });

  it('la pestaña de comentarios cuenta todos los comentarios baneados', async () => {
    apis.foro.comentariosBaneados.and.returnValue(of([COMENTARIO_BANEADO(), { ...COMENTARIO_BANEADO(), id: 17 }]));
    await crear();
    expect(pestana('Comentarios').textContent).toContain('Comentarios (2)');
  });
});
