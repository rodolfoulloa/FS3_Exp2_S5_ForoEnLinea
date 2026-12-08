import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ACCIONES, ADMIN, COMENTARIO_BANEADO, REPORTES, TEMA_BANEADO } from '../../../testing/datos';
import { NotificacionService } from '../../services/notificacion.service';
import { Reportes } from './reportes';

/** VISTA Reportes: bandeja con filtros y decisión Banear o Descartar con motivo. */
describe('Reportes (bandeja de moderación)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Reportes>;
  let avisos: NotificacionService;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const tarjetas = (): HTMLElement[] => Array.from(raiz().querySelectorAll<HTMLElement>('.row .card'));
  const boton = (texto: string, dentro: ParentNode = raiz()): HTMLButtonElement => {
    const b = Array.from(dentro.querySelectorAll<HTMLButtonElement>('button')).find((x) => x.textContent?.trim() === texto);
    if (!b) throw new Error(`No se encontró el botón "${texto}"`);
    return b;
  };
  const modal = (): HTMLElement | null => raiz().querySelector('.modal');
  const textarea = (): HTMLTextAreaElement => raiz().querySelector('textarea#motivo') as HTMLTextAreaElement;

  async function escribirMotivo(texto: string): Promise<void> {
    textarea().value = texto;
    textarea().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function enviar(): Promise<void> {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function filtrar(etiqueta: string): Promise<void> {
    boton(etiqueta).click();
    await fixture.whenStable();
  }

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Reportes);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(ADMIN());
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => sessionStorage.clear());

  describe('al cargar', () => {
    beforeEach(crear);

    it('pide los reportes y el contenido baneado a los microservicios', () => {
      expect(apis.moderacion.reportes).toHaveBeenCalled();
      expect(apis.foro.temas).toHaveBeenCalledWith({ estado: 'BANEADO' });
      expect(apis.foro.comentariosBaneados).toHaveBeenCalled();
    });

    it('muestra por defecto solo los reportes pendientes con sus datos', () => {
      expect(tarjetas().length).toBe(1);
      const texto = tarjetas()[0].textContent!;
      expect(texto).toContain('Tema #3');
      expect(texto).toContain('"Los mejores RPG para jugar este verano"');
      expect(texto).toContain('Repite un tema que ya existe');
      expect(texto).toContain('Reportado por vale.soto');
      expect(texto).toContain('Pendiente');
    });

    it('marca como activo el filtro "Pendientes"', () => {
      expect(boton('Pendientes').classList).toContain('btn-primary');
      expect(boton('Todos').classList).toContain('btn-outline-primary');
    });

    it('muestra el estado actual del contenido reportado y el enlace al tema', () => {
      const tarjeta = tarjetas()[0];
      expect(tarjeta.textContent).toContain('Contenido actualmente:');
      expect(tarjeta.textContent).toContain('Activo');
      const enlace = tarjeta.querySelector('a') as HTMLAnchorElement;
      expect(enlace.textContent).toContain('Ver tema');
      expect(enlace.getAttribute('href')).toBe('/temas/3');
    });

    it('no abre ningún modal al inicio', () => {
      expect(modal()).toBeNull();
    });
  });

  describe('filtros por estado', () => {
    beforeEach(crear);

    it('"Resueltos" muestra los reportes resueltos con quién los resolvió', async () => {
      await filtrar('Resueltos');
      expect(tarjetas().length).toBe(1);
      expect(tarjetas()[0].textContent).toContain('camila.admin: Contenido baneado: Spam');
      expect(tarjetas()[0].textContent).toContain('Resuelto');
      expect(boton('Resueltos').classList).toContain('btn-primary');
      expect(boton('Pendientes').classList).toContain('btn-outline-primary');
    });

    it('"Descartados" muestra los reportes descartados (de comentarios, sin enlace)', async () => {
      await filtrar('Descartados');
      expect(tarjetas().length).toBe(1);
      const texto = tarjetas()[0].textContent!;
      expect(texto).toContain('Comentario #21');
      expect(texto).toContain('No incumple las normas');
      expect(texto).toContain('Descartado');
      expect(tarjetas()[0].querySelector('.bi-chat-left-text')).not.toBeNull();
    });

    it('"Todos" muestra los 3 reportes ordenados del más reciente al más antiguo', async () => {
      await filtrar('Todos');
      const ids = tarjetas().map((t) => t.querySelector('.badge')!.textContent!.trim());
      expect(ids).toEqual(['Tema #3', 'Comentario #21', 'Tema #11']);
    });

    it('muestra un mensaje cuando no hay reportes con el filtro elegido', async () => {
      apis.moderacion.reportes.and.returnValue(of([REPORTES()[1]]));
      fixture.destroy();
      await crear();
      expect(tarjetas().length).toBe(1); // solo la tarjeta del mensaje vacío
      expect(raiz().textContent).toContain('No hay reportes con este filtro.');
    });
  });

  describe('estado del contenido', () => {
    it('muestra "Baneado" si el contenido del reporte pendiente ya está baneado', async () => {
      apis.foro.temas.and.returnValue(of([{ ...TEMA_BANEADO(), id: 3 }]));
      await crear();
      expect(tarjetas()[0].textContent).toContain('Baneado');
    });

    it('revisa los comentarios baneados para un reporte de comentario pendiente', async () => {
      const pendienteComentario = { ...REPORTES()[2], estado: 'PENDIENTE' as const, contenidoId: 16 };
      apis.moderacion.reportes.and.returnValue(of([pendienteComentario]));
      apis.foro.comentariosBaneados.and.returnValue(of([COMENTARIO_BANEADO()]));
      await crear();
      const tarjeta = tarjetas()[0];
      expect(tarjeta.textContent).toContain('Comentario #16');
      expect(tarjeta.textContent).toContain('Baneado');
      expect(tarjeta.querySelector('a')).toBeNull(); // no hay "Ver tema" para comentarios
    });
  });

  describe('modal de decisión', () => {
    beforeEach(crear);

    it('"Banear" abre el modal con el título y el contenido reportado', async () => {
      boton('Banear').click();
      await fixture.whenStable();
      expect(modal()).not.toBeNull();
      expect(modal()!.textContent).toContain('Banear contenido');
      expect(modal()!.textContent).toContain('Motivo del baneo');
      expect(modal()!.textContent).toContain('"Los mejores RPG para jugar este verano"');
      expect(boton('Confirmar', modal()!).classList).toContain('btn-danger');
      expect(textarea().value).toBe('');
    });

    it('"Descartar" abre el modal para descartar el reporte', async () => {
      boton('Descartar').click();
      await fixture.whenStable();
      expect(modal()!.textContent).toContain('Descartar reporte');
      expect(modal()!.textContent).toContain('Motivo para descartar');
      expect(boton('Confirmar', modal()!).classList).toContain('btn-primary');
    });

    it('"Cancelar" cierra el modal sin llamar a la API', async () => {
      boton('Banear').click();
      await fixture.whenStable();
      boton('Cancelar').click();
      await fixture.whenStable();
      expect(modal()).toBeNull();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
    });

    it('la X del encabezado cierra el modal', async () => {
      boton('Descartar').click();
      await fixture.whenStable();
      (raiz().querySelector('.btn-close') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(modal()).toBeNull();
    });

    it('al reabrir el modal el motivo anterior se limpia', async () => {
      boton('Banear').click();
      await fixture.whenStable();
      await escribirMotivo('Un motivo cualquiera');
      boton('Cancelar').click();
      await fixture.whenStable();
      boton('Descartar').click();
      await fixture.whenStable();
      expect(textarea().value).toBe('');
    });
  });

  describe('validación del motivo', () => {
    beforeEach(async () => {
      await crear();
      boton('Banear').click();
      await fixture.whenStable();
    });

    it('exige el motivo y no llama a la API si está vacío', async () => {
      await enviar();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(modal()).not.toBeNull();
      expect(textarea().classList).toContain('is-invalid');
      expect(modal()!.textContent).toContain('El motivo es obligatorio');
    });

    it('exige al menos 10 caracteres', async () => {
      await escribirMotivo('Corto');
      await enviar();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(modal()!.textContent).toContain('Mínimo 10 caracteres');
    });

    it('rechaza un motivo con solo espacios', async () => {
      await escribirMotivo('              ');
      await enviar();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(modal()!.textContent).toContain('El motivo no puede tener solo espacios');
    });

    it('limita el motivo a 300 caracteres', async () => {
      expect(textarea().getAttribute('maxlength')).toBe('300');
      await escribirMotivo('a'.repeat(301));
      await enviar();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
    });
  });

  describe('banear', () => {
    beforeEach(async () => {
      await crear();
      boton('Banear').click();
      await fixture.whenStable();
      await escribirMotivo('  Motivo suficientemente largo  ');
    });

    it('llama a ms-moderacion con el tipo, el id del contenido y el motivo sin espacios extra', async () => {
      const exito = spyOn(avisos, 'exito');
      await enviar();
      expect(apis.moderacion.banear).toHaveBeenCalledWith('TEMA', 3, 'Motivo suficientemente largo');
      expect(modal()).toBeNull();
      expect(exito).toHaveBeenCalledWith('Contenido baneado. 1 reporte(s) resuelto(s)');
    });

    it('recarga la bandeja tras banear', async () => {
      await enviar();
      expect(apis.moderacion.reportes).toHaveBeenCalledTimes(2);
    });

    it('muestra el error de ms-moderacion si el baneo falla y no recarga', async () => {
      const error = spyOn(avisos, 'error');
      apis.moderacion.banear.and.returnValue(errorHttp(409, 'El contenido ya está baneado'));
      await enviar();
      expect(error).toHaveBeenCalledWith('El contenido ya está baneado');
      expect(apis.moderacion.reportes).toHaveBeenCalledTimes(1);
      expect(modal()).toBeNull();
    });
  });

  describe('descartar', () => {
    beforeEach(async () => {
      await crear();
      boton('Descartar').click();
      await fixture.whenStable();
      await escribirMotivo('No incumple las normas del foro');
    });

    it('llama a ms-moderacion con el id del reporte y el motivo', async () => {
      const exito = spyOn(avisos, 'exito');
      await enviar();
      expect(apis.moderacion.descartar).toHaveBeenCalledWith(5, 'No incumple las normas del foro');
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(exito).toHaveBeenCalledWith('Reporte descartado');
    });

    it('el reporte descartado deja de estar en "Pendientes"', async () => {
      await enviar();
      expect(raiz().textContent).toContain('No hay reportes con este filtro.');
      await filtrar('Descartados');
      expect(tarjetas().length).toBe(2);
    });

    it('muestra el error de ms-moderacion si descartar falla', async () => {
      const error = spyOn(avisos, 'error');
      apis.moderacion.descartar.and.returnValue(errorHttp(409, 'El reporte ya fue resuelto'));
      await enviar();
      expect(error).toHaveBeenCalledWith('El reporte ya fue resuelto');
      expect(tarjetas()[0].textContent).toContain('Pendiente');
    });
  });

  it('muestra un aviso con el mensaje del microservicio si la carga falla', async () => {
    apis.moderacion.reportes.and.returnValue(errorHttp(500, 'ms-moderacion no disponible'));
    await crear();
    expect(avisos.notificaciones().map((n) => [n.tipo, n.mensaje])).toContain(['error', 'ms-moderacion no disponible']);
    expect(raiz().textContent).toContain('No hay reportes con este filtro.');
  });

  it('confirmar() sin un reporte seleccionado no hace nada', async () => {
    await crear();
    await fixture.componentInstance.confirmar();
    expect(apis.moderacion.banear).not.toHaveBeenCalled();
    expect(apis.moderacion.descartar).not.toHaveBeenCalled();
  });

  it('usa la acción devuelta por ms-moderacion para el mensaje de éxito', async () => {
    apis.moderacion.banear.and.returnValue(of({ ...ACCIONES()[0], reportesResueltos: 3 }));
    const exito = spyOn(avisos, 'exito');
    await crear();
    boton('Banear').click();
    await fixture.whenStable();
    await escribirMotivo('Motivo suficientemente largo');
    await enviar();
    expect(exito).toHaveBeenCalledWith('Contenido baneado. 3 reporte(s) resuelto(s)');
  });
});
