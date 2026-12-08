import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ACCIONES, ADMIN } from '../../../testing/datos';
import { NotificacionService } from '../../services/notificacion.service';
import { Historial } from './historial';

/** VISTA Historial: acciones de moderación (baneos y restauraciones). */
describe('Historial (acciones de moderación)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Historial>;
  let avisos: NotificacionService;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const entradas = (): HTMLElement[] => Array.from(raiz().querySelectorAll<HTMLElement>('.border-bottom'));

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Historial);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Historial],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(ADMIN());
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => sessionStorage.clear());

  describe('con acciones registradas', () => {
    beforeEach(crear);

    it('pide las acciones a ms-moderacion', () => {
      expect(apis.moderacion.acciones).toHaveBeenCalledTimes(1);
    });

    it('muestra las acciones de la más reciente a la más antigua', () => {
      expect(entradas().length).toBe(2);
      expect(entradas()[0].textContent).toContain('restauró el comentario #16');
      expect(entradas()[1].textContent).toContain('baneó el tema #11');
    });

    it('describe un baneo con el administrador, el motivo y los reportes resueltos', () => {
      const baneo = entradas()[1];
      expect(baneo.textContent).toContain('camila.admin');
      expect(baneo.textContent).toContain('"GANA DINERO RÁPIDO DESDE CASA"');
      expect(baneo.textContent).toContain('Motivo: Spam: publicidad engañosa');
      expect(baneo.textContent).toContain('2 reporte(s) resuelto(s)');
      expect(baneo.querySelector('i.bi-slash-circle')).not.toBeNull();
      expect(baneo.querySelector('i.bi-arrow-counterclockwise')).toBeNull();
    });

    it('describe una restauración sin mencionar reportes resueltos', () => {
      const restauracion = entradas()[0];
      expect(restauracion.textContent).toContain('Motivo: Revisado: no incumple las normas');
      expect(restauracion.textContent).not.toContain('reporte(s) resuelto(s)');
      expect(restauracion.querySelector('i.bi-arrow-counterclockwise')).not.toBeNull();
      expect(restauracion.querySelector('i.bi-slash-circle')).toBeNull();
    });

    it('muestra la fecha de cada acción', () => {
      expect(entradas()[1].textContent).toContain('2026');
      expect(entradas()[1].textContent).toContain('Nov');
    });

    it('no muestra el mensaje de historial vacío', () => {
      expect(raiz().textContent).not.toContain('Aún no hay acciones de moderación.');
    });
  });

  it('indica cuando aún no hay acciones', async () => {
    apis.moderacion.acciones.and.returnValue(of([]));
    await crear();
    expect(entradas().length).toBe(0);
    expect(raiz().textContent).toContain('Aún no hay acciones de moderación.');
  });

  it('describe un baneo de comentario y una restauración de tema', async () => {
    const [baneo, restauracion] = ACCIONES();
    apis.moderacion.acciones.and.returnValue(
      of([
        { ...baneo, tipoContenido: 'COMENTARIO' as const, contenidoId: 21 },
        { ...restauracion, tipoContenido: 'TEMA' as const, contenidoId: 3 },
      ]),
    );
    await crear();
    const texto = raiz().textContent!;
    expect(texto).toContain('baneó el comentario #21');
    expect(texto).toContain('restauró el tema #3');
  });

  it('muestra un aviso con el mensaje del microservicio si la carga falla', async () => {
    const error = spyOn(avisos, 'error');
    apis.moderacion.acciones.and.returnValue(errorHttp(500, 'ms-moderacion no disponible'));
    await crear();
    expect(error).toHaveBeenCalledWith('ms-moderacion no disponible');
    expect(raiz().textContent).toContain('Aún no hay acciones de moderación.');
  });
});
