import { TiempoRelativoPipe } from './tiempo-relativo.pipe';

/** El pipe calcula la diferencia con la hora actual: se fija con el reloj de Jasmine. */
describe('TiempoRelativoPipe', () => {
  const AHORA = new Date('2026-12-01T12:00:00');
  let pipe: TiempoRelativoPipe;

  /** Fecha ISO local que está `segundos` antes de AHORA. */
  const hace = (segundos: number) => new Date(AHORA.getTime() - segundos * 1000).toISOString();

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(AHORA);
    pipe = new TiempoRelativoPipe();
  });

  afterEach(() => jasmine.clock().uninstall());

  it('devuelve un texto vacío sin fecha (null, undefined o vacía)', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('')).toBe('');
  });

  it('muestra "hace un momento" con menos de un minuto', () => {
    expect(pipe.transform(hace(0))).toBe('hace un momento');
    expect(pipe.transform(hace(59))).toBe('hace un momento');
  });

  it('trata una fecha futura como "hace un momento" (no muestra negativos)', () => {
    expect(pipe.transform(hace(-3600))).toBe('hace un momento');
  });

  it('muestra los minutos con menos de una hora', () => {
    expect(pipe.transform(hace(60))).toBe('hace 1 min');
    expect(pipe.transform(hace(45 * 60))).toBe('hace 45 min');
  });

  it('muestra las horas con menos de un día', () => {
    expect(pipe.transform(hace(3 * 3600))).toBe('hace 3 h');
    expect(pipe.transform(hace(23 * 3600))).toBe('hace 23 h');
  });

  it('muestra "hace 1 día" en singular', () => {
    expect(pipe.transform(hace(24 * 3600))).toBe('hace 1 día');
  });

  it('muestra los días en plural con menos de 30 días', () => {
    expect(pipe.transform(hace(5 * 86400))).toBe('hace 5 días');
    expect(pipe.transform(hace(29 * 86400))).toBe('hace 29 días');
  });

  it('muestra "hace 1 mes" en singular', () => {
    expect(pipe.transform(hace(30 * 86400))).toBe('hace 1 mes');
  });

  it('muestra los meses en plural', () => {
    expect(pipe.transform(hace(90 * 86400))).toBe('hace 3 meses');
  });

  it('acepta fechas ISO sin zona horaria como las de los microservicios', () => {
    expect(pipe.transform('2026-12-01T10:00:00')).toBe('hace 2 h');
  });
});
