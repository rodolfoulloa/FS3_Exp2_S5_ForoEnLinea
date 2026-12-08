import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, OTRO_USUARIO, USUARIO } from '../../../testing/datos';
import { NotificacionService } from '../../services/notificacion.service';
import { Usuarios } from './usuarios';

/** VISTA Usuarios: filtros, cambio de rol, activar/desactivar y eliminar cuentas. */
describe('Usuarios (gestión de cuentas)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Usuarios>;
  let avisos: NotificacionService;

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const filas = (): HTMLTableRowElement[] => Array.from(raiz().querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const aliasVisibles = (): string[] =>
    filas().map((f) => f.querySelector('small')?.textContent?.trim() ?? '').filter(Boolean);
  const porEtiqueta = <T extends HTMLElement>(etiqueta: string): T => {
    const el = raiz().querySelector<T>(`[aria-label="${etiqueta}"]`);
    if (!el) throw new Error(`No se encontró "${etiqueta}"`);
    return el;
  };
  const filaDe = (alias: string): HTMLTableRowElement => filas().find((f) => f.textContent?.includes(`@${alias}`))!;

  async function buscar(texto: string): Promise<void> {
    const input = porEtiqueta<HTMLInputElement>('Buscar usuarios');
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function elegir(select: HTMLSelectElement, valor: string): Promise<void> {
    select.value = valor;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Usuarios);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Usuarios],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(ADMIN());
    avisos = TestBed.inject(NotificacionService);
  });

  afterEach(() => sessionStorage.clear());

  describe('al cargar', () => {
    beforeEach(crear);

    it('pide la lista de usuarios a ms-usuarios', () => {
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(1);
    });

    it('muestra a todos los usuarios ordenados por id con sus datos', () => {
      expect(aliasVisibles()).toEqual(['@camila.admin', '@vale.soto', '@mati.gamer']);
      const fila = filaDe('vale.soto');
      expect(fila.textContent).toContain('Valentina Soto');
      expect(fila.textContent).toContain('valentina@correo.cl');
      expect(fila.textContent).toContain('Activa');
    });

    it('muestra el rol de cada usuario en su select', () => {
      expect(porEtiqueta<HTMLSelectElement>('Rol de camila.admin').value).toBe('ADMIN');
      expect(porEtiqueta<HTMLSelectElement>('Rol de mati.gamer').value).toBe('USUARIO');
    });

    it('no permite acciones sobre la propia cuenta del administrador', () => {
      expect(porEtiqueta<HTMLSelectElement>('Rol de camila.admin').disabled).toBeTrue();
      expect(porEtiqueta<HTMLInputElement>('Cuenta activa de camila.admin').disabled).toBeTrue();
      expect(raiz().querySelector('[aria-label="Eliminar a camila.admin"]')).toBeNull();
      expect(filaDe('camila.admin').textContent).toContain('Tú');
    });

    it('permite acciones sobre los demás usuarios', () => {
      expect(porEtiqueta<HTMLSelectElement>('Rol de mati.gamer').disabled).toBeFalse();
      expect(porEtiqueta<HTMLInputElement>('Cuenta activa de mati.gamer').disabled).toBeFalse();
      expect(porEtiqueta<HTMLInputElement>('Cuenta activa de mati.gamer').checked).toBeTrue();
      expect(porEtiqueta('Eliminar a mati.gamer')).toBeTruthy();
      expect(filaDe('mati.gamer').textContent).not.toContain('Tú');
    });
  });

  it('atenúa y marca como inactivas las cuentas desactivadas', async () => {
    apis.usuarios.listar.and.returnValue(of([ADMIN(), { ...USUARIO(), activo: false }]));
    await crear();
    const fila = filaDe('vale.soto');
    expect(fila.classList).toContain('opacity-50');
    expect(fila.textContent).toContain('Inactiva');
    expect(porEtiqueta<HTMLInputElement>('Cuenta activa de vale.soto').checked).toBeFalse();
    expect(filaDe('camila.admin').classList).not.toContain('opacity-50');
  });

  describe('filtros', () => {
    beforeEach(crear);

    it('filtra por nombre sin distinguir mayúsculas', async () => {
      await buscar('VALENTINA');
      expect(aliasVisibles()).toEqual(['@vale.soto']);
    });

    it('filtra por alias', async () => {
      await buscar('mati');
      expect(aliasVisibles()).toEqual(['@mati.gamer']);
    });

    it('filtra por email', async () => {
      await buscar('camila@agora');
      expect(aliasVisibles()).toEqual(['@camila.admin']);
    });

    it('la búsqueda por email no distingue mayúsculas', async () => {
      await buscar('CAMILA@AGORA');
      expect(aliasVisibles()).toEqual(['@camila.admin']);
    });

    it('ignora los espacios al inicio y al final de la búsqueda', async () => {
      await buscar('   soto   ');
      expect(aliasVisibles()).toEqual(['@vale.soto']);
    });

    it('filtra por rol', async () => {
      const select = porEtiqueta<HTMLSelectElement>('Filtrar por rol');
      await elegir(select, 'ADMIN');
      expect(aliasVisibles()).toEqual(['@camila.admin']);
      await elegir(select, 'USUARIO');
      expect(aliasVisibles()).toEqual(['@vale.soto', '@mati.gamer']);
      await elegir(select, '');
      expect(aliasVisibles().length).toBe(3);
    });

    it('combina el texto y el rol', async () => {
      await elegir(porEtiqueta<HTMLSelectElement>('Filtrar por rol'), 'ADMIN');
      await buscar('vale');
      expect(filas().length).toBe(1);
      expect(raiz().textContent).toContain('No hay usuarios con este filtro.');
    });
  });

  describe('cambiar rol', () => {
    beforeEach(crear);

    it('llama a ms-usuarios con el id y el nuevo rol y avisa el cambio', async () => {
      const exito = spyOn(avisos, 'exito');
      await elegir(porEtiqueta<HTMLSelectElement>('Rol de mati.gamer'), 'ADMIN');
      expect(apis.usuarios.cambiarRol).toHaveBeenCalledWith(4, 'ADMIN');
      expect(exito).toHaveBeenCalledWith('mati.gamer ahora es ADMIN');
      expect(porEtiqueta<HTMLSelectElement>('Rol de mati.gamer').value).toBe('ADMIN');
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(1);
    });

    it('si ms-usuarios lo rechaza muestra el error y recarga la lista', async () => {
      const error = spyOn(avisos, 'error');
      apis.usuarios.cambiarRol.and.returnValue(errorHttp(400, 'No se puede quitar el rol al último administrador activo'));
      await elegir(porEtiqueta<HTMLSelectElement>('Rol de vale.soto'), 'ADMIN');
      expect(apis.usuarios.cambiarRol).toHaveBeenCalledWith(3, 'ADMIN');
      expect(error).toHaveBeenCalledWith('No se puede quitar el rol al último administrador activo');
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(2);
      // El select vuelve al rol que sigue guardado en ms-usuarios
      expect(porEtiqueta<HTMLSelectElement>('Rol de vale.soto').value).toBe('USUARIO');
    });
  });

  describe('activar y desactivar', () => {
    beforeEach(crear);

    it('desactivar una cuenta llama a ms-usuarios con activo = false', async () => {
      const exito = spyOn(avisos, 'exito');
      porEtiqueta<HTMLInputElement>('Cuenta activa de mati.gamer').click();
      await fixture.whenStable();
      expect(apis.usuarios.cambiarEstado).toHaveBeenCalledWith(4, false);
      expect(exito).toHaveBeenCalledWith('Cuenta de mati.gamer desactivada');
      expect(filaDe('mati.gamer').textContent).toContain('Inactiva');
      expect(filaDe('mati.gamer').classList).toContain('opacity-50');
    });

    it('activar una cuenta inactiva llama a ms-usuarios con activo = true', async () => {
      apis.usuarios.listar.and.returnValue(of([ADMIN(), { ...OTRO_USUARIO(), activo: false }]));
      apis.usuarios.cambiarEstado.and.returnValue(of(OTRO_USUARIO()));
      fixture.destroy();
      await crear();
      const exito = spyOn(avisos, 'exito');
      porEtiqueta<HTMLInputElement>('Cuenta activa de mati.gamer').click();
      await fixture.whenStable();
      expect(apis.usuarios.cambiarEstado).toHaveBeenCalledWith(4, true);
      expect(exito).toHaveBeenCalledWith('Cuenta de mati.gamer activada');
      expect(filaDe('mati.gamer').textContent).toContain('Activa');
    });

    it('si ms-usuarios lo rechaza muestra el error y recarga la lista', async () => {
      const error = spyOn(avisos, 'error');
      apis.usuarios.cambiarEstado.and.returnValue(errorHttp(400, 'No se puede desactivar al último administrador activo'));
      porEtiqueta<HTMLInputElement>('Cuenta activa de vale.soto').click();
      await fixture.whenStable();
      expect(apis.usuarios.cambiarEstado).toHaveBeenCalledWith(3, false);
      expect(error).toHaveBeenCalledWith('No se puede desactivar al último administrador activo');
      expect(apis.usuarios.listar).toHaveBeenCalledTimes(2);
      expect(filaDe('vale.soto').textContent).toContain('Activa');
      // El interruptor vuelve a quedar marcado: la cuenta sigue activa
      expect(porEtiqueta<HTMLInputElement>('Cuenta activa de vale.soto').checked).toBeTrue();
    });
  });

  describe('eliminar', () => {
    beforeEach(crear);

    it('pide confirmación y elimina la cuenta si se acepta', async () => {
      const confirmar = spyOn(window, 'confirm').and.returnValue(true);
      const exito = spyOn(avisos, 'exito');
      porEtiqueta<HTMLButtonElement>('Eliminar a mati.gamer').click();
      await fixture.whenStable();
      expect(confirmar).toHaveBeenCalledWith('¿Eliminar la cuenta de mati.gamer?');
      expect(apis.usuarios.eliminar).toHaveBeenCalledWith(4);
      expect(exito).toHaveBeenCalledWith('Cuenta de mati.gamer eliminada');
      expect(aliasVisibles()).toEqual(['@camila.admin', '@vale.soto']);
    });

    it('no elimina nada si se cancela la confirmación', async () => {
      spyOn(window, 'confirm').and.returnValue(false);
      porEtiqueta<HTMLButtonElement>('Eliminar a mati.gamer').click();
      await fixture.whenStable();
      expect(apis.usuarios.eliminar).not.toHaveBeenCalled();
      expect(aliasVisibles().length).toBe(3);
    });

    it('muestra el error de ms-usuarios y mantiene al usuario si falla', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      const error = spyOn(avisos, 'error');
      apis.usuarios.eliminar.and.returnValue(errorHttp(404, 'Usuario no encontrado'));
      porEtiqueta<HTMLButtonElement>('Eliminar a vale.soto').click();
      await fixture.whenStable();
      expect(apis.usuarios.eliminar).toHaveBeenCalledWith(3);
      expect(error).toHaveBeenCalledWith('Usuario no encontrado');
      expect(aliasVisibles().length).toBe(3);
    });
  });

  it('muestra un aviso con el mensaje del microservicio si la carga falla', async () => {
    apis.usuarios.listar.and.returnValue(errorHttp(403, 'Solo un administrador puede ver los usuarios'));
    await crear();
    expect(avisos.notificaciones().map((n) => [n.tipo, n.mensaje])).toContain(['error', 'Solo un administrador puede ver los usuarios']);
    expect(raiz().textContent).toContain('No hay usuarios con este filtro.');
  });

  it('sin sesión iniciada ninguna fila se marca como propia', async () => {
    conectarComo(null);
    await crear();
    expect(raiz().textContent).not.toContain('Tú');
    expect(porEtiqueta<HTMLSelectElement>('Rol de camila.admin').disabled).toBeFalse();
  });
});
