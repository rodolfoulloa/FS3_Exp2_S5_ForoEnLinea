import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, USUARIO } from '../../../testing/datos';
import { SesionStore } from '../../api/sesion-store';
import { Usuario } from '../../models/modelos';
import { NotificacionService } from '../../services/notificacion.service';
import { Perfil } from './perfil';

/** Perfil: resumen del usuario, modificar datos, cambiar contraseña y eliminar la cuenta. */
describe('Perfil (mi perfil)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Perfil>;
  let router: Router;
  let elemento: HTMLElement;

  function escribir(selector: string, valor: string): void {
    const input = elemento.querySelector(selector) as HTMLInputElement;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  /** Envía el formulario número `indice` (0: perfil, 1: contraseña). */
  async function enviar(indice: 0 | 1): Promise<void> {
    elemento.querySelectorAll('form')[indice].dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function crear(usuario: Usuario | null): Promise<void> {
    conectarComo(usuario);
    fixture = TestBed.createComponent(Perfil);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  }

  const avisos = () => TestBed.inject(NotificacionService).notificaciones();
  const ultimoAviso = () => avisos()[avisos().length - 1];
  const cifras = () => Array.from(elemento.querySelectorAll('.cifra')).map((c) => c.textContent?.trim());

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => sessionStorage.clear());

  describe('resumen del usuario', () => {
    it('sin sesión no muestra nada ni pide sus temas', async () => {
      await crear(null);

      expect(elemento.querySelector('form')).toBeNull();
      expect(apis.foro.temas).not.toHaveBeenCalled();
    });

    it('muestra nombre, alias, rol USUARIO y la cantidad de temas propios (activos y baneados)', async () => {
      await crear(USUARIO());

      expect(elemento.querySelector('h1')?.textContent).toContain('Valentina Soto');
      expect(elemento.textContent).toContain('@vale.soto');
      const rol = elemento.querySelector('.badge')!;
      expect(rol.textContent).toContain('USUARIO');
      expect(rol.classList).toContain('text-bg-primary');
      expect(rol.querySelector('i')?.classList).toContain('bi-person');
      expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3 });
      expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3, estado: 'BANEADO' });
      expect(cifras()[0]).toBe('4');
      expect(elemento.querySelector('.fst-italic')).toBeNull();
    });

    it('calcula los días que lleva en Ágora', async () => {
      await crear(USUARIO());

      const esperado = Math.max(1, Math.round((Date.now() - new Date('2026-11-05T10:00:00').getTime()) / 86_400_000));
      expect(cifras()[1]).toBe(String(esperado));
      expect(elemento.textContent).toContain('Miembro desde');
    });

    it('sin fecha de registro muestra 0 días', async () => {
      await crear({ ...USUARIO(), fechaRegistro: undefined } as unknown as Usuario);

      expect(cifras()[1]).toBe('0');
    });

    it('un ADMIN ve su rol destacado y su biografía', async () => {
      await crear(ADMIN());

      const rol = elemento.querySelector('.badge')!;
      expect(rol.textContent).toContain('ADMIN');
      expect(rol.classList).toContain('text-bg-warning');
      expect(rol.querySelector('i')?.classList).toContain('bi-shield-lock');
      expect(elemento.querySelector('.fst-italic')?.textContent).toContain('Moderadora del foro');
    });
  });

  describe('modificar perfil', () => {
    beforeEach(async () => crear(USUARIO()));

    it('precarga los datos actuales y el botón Guardar está deshabilitado hasta modificar algo', async () => {
      expect((elemento.querySelector('#nombre') as HTMLInputElement).value).toBe('Valentina Soto');
      expect((elemento.querySelector('#alias') as HTMLInputElement).value).toBe('vale.soto');
      expect((elemento.querySelector('#email') as HTMLInputElement).value).toBe('valentina@correo.cl');
      expect((elemento.querySelector('#bio') as HTMLTextAreaElement).value).toBe('');
      const guardar = elemento.querySelectorAll('form')[0].querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(guardar.disabled).toBeTrue();

      escribir('#nombre', 'Valentina Soto P');
      await fixture.whenStable();
      expect(guardar.disabled).toBeFalse();
    });

    it('cuenta los caracteres de la biografía', async () => {
      escribir('#bio', 'Hola');
      await fixture.whenStable();

      expect(elemento.textContent).toContain('4/300');
    });

    it('con datos inválidos marca los campos y no llama a la API', async () => {
      escribir('#nombre', '');
      escribir('#alias', 'vale soto');
      escribir('#email', 'no-es-email');
      await enviar(0);

      expect(apis.usuarios.actualizar).not.toHaveBeenCalled();
      expect(elemento.querySelector('#nombre')?.classList).toContain('is-invalid');
      expect(elemento.querySelector('#alias')?.classList).toContain('is-invalid');
      expect(elemento.querySelector('#email')?.classList).toContain('is-invalid');
      expect(elemento.textContent).toContain('El nombre es obligatorio');
      expect(elemento.textContent).toContain('De 3 a 20 caracteres: letras, números, punto o guion bajo');
      expect(elemento.textContent).toContain('El email no tiene un formato válido');
    });

    it('guarda los cambios, actualiza la sesión y avisa', async () => {
      apis.usuarios.actualizar.and.returnValue(of({ ...USUARIO(), nombre: 'Valentina Soto Pérez', biografia: 'Me gusta Angular' }));
      escribir('#nombre', 'Valentina Soto Pérez');
      escribir('#email', 'Valentina@Correo.cl');
      escribir('#bio', '  Me gusta Angular  ');
      await enviar(0);

      expect(apis.usuarios.actualizar).toHaveBeenCalledOnceWith(3, {
        nombre: 'Valentina Soto Pérez',
        alias: 'vale.soto',
        email: 'valentina@correo.cl',
        biografia: 'Me gusta Angular',
      });
      expect(TestBed.inject(SesionStore).usuario()?.nombre).toBe('Valentina Soto Pérez');
      expect(elemento.querySelector('h1')?.textContent).toContain('Valentina Soto Pérez');
      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'exito', mensaje: 'Perfil actualizado' }));
      const guardar = elemento.querySelectorAll('form')[0].querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(guardar.disabled).toBeTrue();
    });

    it('muestra un aviso de error si ms-usuarios rechaza los cambios', async () => {
      apis.usuarios.actualizar.and.returnValue(errorHttp(409, 'El alias ya está en uso'));
      escribir('#alias', 'mati.gamer');
      await enviar(0);

      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'error', mensaje: 'El alias ya está en uso' }));
      expect(TestBed.inject(SesionStore).usuario()?.alias).toBe('vale.soto');
    });
  });

  describe('cambiar contraseña', () => {
    beforeEach(async () => crear(USUARIO()));

    it('con el formulario vacío marca la contraseña actual y no llama a la API', async () => {
      await enviar(1);

      expect(apis.usuarios.cambiarPassword).not.toHaveBeenCalled();
      expect(elemento.querySelector('#actual')?.classList).toContain('is-invalid');
      expect(elemento.textContent).toContain('Ingrese su contraseña actual');
    });

    it('avisa si la confirmación no coincide', async () => {
      escribir('#actual', 'Foro#2025');
      escribir('#nueva', 'Nueva#2026');
      escribir('#confirmacion', 'Otra#2026');
      await enviar(1);

      expect(apis.usuarios.cambiarPassword).not.toHaveBeenCalled();
      expect(elemento.textContent).toContain('Las contraseñas no coinciden');
    });

    it('la nueva contraseña debe ser distinta de la actual', async () => {
      escribir('#actual', 'Foro#2025');
      escribir('#nueva', 'Foro#2025');
      escribir('#confirmacion', 'Foro#2025');
      await enviar(1);

      expect(apis.usuarios.cambiarPassword).not.toHaveBeenCalled();
      expect(elemento.textContent).toContain('La nueva contraseña debe ser distinta de la actual');
    });

    it('cambia la contraseña, limpia el formulario y avisa', async () => {
      escribir('#actual', 'Foro#2025');
      escribir('#nueva', 'Nueva#2026');
      escribir('#confirmacion', 'Nueva#2026');
      await enviar(1);

      expect(apis.usuarios.cambiarPassword).toHaveBeenCalledOnceWith(3, 'Foro#2025', 'Nueva#2026', 'Nueva#2026');
      expect((elemento.querySelector('#actual') as HTMLInputElement).value).toBe('');
      expect((elemento.querySelector('#nueva') as HTMLInputElement).value).toBe('');
      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'exito', mensaje: 'Contraseña actualizada' }));
    });

    it('muestra un aviso de error si la contraseña actual es incorrecta', async () => {
      apis.usuarios.cambiarPassword.and.returnValue(errorHttp(400, 'La contraseña actual no es correcta'));
      escribir('#actual', 'Mala#2025');
      escribir('#nueva', 'Nueva#2026');
      escribir('#confirmacion', 'Nueva#2026');
      await enviar(1);

      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'error', mensaje: 'La contraseña actual no es correcta' }));
      expect((elemento.querySelector('#actual') as HTMLInputElement).value).toBe('Mala#2025');
    });
  });

  describe('eliminar cuenta', () => {
    const botonEliminar = () =>
      Array.from(elemento.querySelectorAll('button')).find((b) => b.textContent?.includes('Eliminar cuenta')) as HTMLButtonElement;

    beforeEach(async () => crear(USUARIO()));

    it('si el usuario cancela la confirmación no elimina nada', async () => {
      spyOn(window, 'confirm').and.returnValue(false);

      botonEliminar().click();
      await fixture.whenStable();

      expect(window.confirm).toHaveBeenCalled();
      expect(apis.usuarios.eliminar).not.toHaveBeenCalled();
      expect(TestBed.inject(SesionStore).usuario()).not.toBeNull();
    });

    it('al confirmar elimina la cuenta, cierra la sesión y vuelve al inicio', async () => {
      spyOn(window, 'confirm').and.returnValue(true);

      botonEliminar().click();
      await fixture.whenStable();

      expect(apis.usuarios.eliminar).toHaveBeenCalledOnceWith(3);
      expect(TestBed.inject(SesionStore).usuario()).toBeNull();
      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'info', mensaje: 'Tu cuenta fue eliminada' }));
      expect(router.navigate).toHaveBeenCalledWith(['/']);
      expect(elemento.querySelector('form')).toBeNull();
    });

    it('si ms-usuarios falla avisa el error y mantiene la sesión', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      apis.usuarios.eliminar.and.returnValue(errorHttp(500, 'No se pudo eliminar la cuenta'));

      botonEliminar().click();
      await fixture.whenStable();

      expect(ultimoAviso()).toEqual(jasmine.objectContaining({ tipo: 'error', mensaje: 'No se pudo eliminar la cuenta' }));
      expect(TestBed.inject(SesionStore).usuario()).not.toBeNull();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});
