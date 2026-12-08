import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ApisFalsas, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { NotificacionService } from '../../services/notificacion.service';
import { Recuperar } from './recuperar';

/** Recuperación de contraseña en 2 pasos: pedir el código y restablecer con el código. */
describe('Recuperar (recuperación de contraseña)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Recuperar>;
  let router: Router;
  let elemento: HTMLElement;

  function escribir(selector: string, valor: string): void {
    const input = elemento.querySelector(selector) as HTMLInputElement;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  async function enviar(): Promise<void> {
    elemento.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function pasarAlPaso2(email = 'Valentina@Correo.cl'): Promise<void> {
    escribir('#email', email);
    await enviar();
  }

  async function completarPaso2(codigo: string, password: string, confirmacion: string): Promise<void> {
    escribir('#codigo', codigo);
    escribir('#nueva', password);
    escribir('#confirmacion', confirmacion);
    await enviar();
  }

  const alerta = () => elemento.querySelector('[role="alert"]');
  const pasos = () => Array.from(elemento.querySelectorAll('.badge')) as HTMLElement[];
  const avisos = () => TestBed.inject(NotificacionService).notificaciones();

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Recuperar],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(Recuperar);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  describe('paso 1: solicitar el código', () => {
    it('empieza en el paso 1 con el campo email', () => {
      expect(elemento.querySelector('#email')).not.toBeNull();
      expect(elemento.querySelector('#codigo')).toBeNull();
      expect(pasos()[0].classList).toContain('text-bg-primary');
      expect(pasos()[1].classList).toContain('text-bg-light');
    });

    it('con el email vacío marca el campo y no llama a la API', async () => {
      await enviar();

      expect(apis.usuarios.recuperar).not.toHaveBeenCalled();
      expect(elemento.querySelector('#email')?.classList).toContain('is-invalid');
      expect(elemento.textContent).toContain('El email es obligatorio');
    });

    it('rechaza un email con formato inválido', async () => {
      await pasarAlPaso2('valentina@correo');

      expect(apis.usuarios.recuperar).not.toHaveBeenCalled();
      expect(elemento.textContent).toContain('El email no tiene un formato válido');
    });

    it('pide el código con el email en minúsculas y muestra el código simulado', async () => {
      await pasarAlPaso2();

      expect(apis.usuarios.recuperar).toHaveBeenCalledOnceWith('valentina@correo.cl');
      expect(elemento.querySelector('#codigo')).not.toBeNull();
      expect(elemento.querySelector('#email')).toBeNull();
      expect(elemento.textContent).toContain('Si el email está registrado, enviamos un código');
      expect(elemento.querySelector('.codigo-simulado')?.textContent).toContain('123456');
      expect(pasos()[1].classList).toContain('text-bg-primary');
      expect(pasos()[0].classList).toContain('text-bg-light');
    });

    it('sin código simulado (email no registrado) no muestra el correo simulado', async () => {
      apis.usuarios.recuperar.and.returnValue(of({ mensaje: 'Si el email está registrado, enviamos un código', codigoSimulado: null }));

      await pasarAlPaso2();

      expect(elemento.querySelector('#codigo')).not.toBeNull();
      expect(elemento.querySelector('.codigo-simulado')).toBeNull();
    });

    it('muestra el error del microservicio y se queda en el paso 1', async () => {
      apis.usuarios.recuperar.and.returnValue(errorHttp(503));

      await pasarAlPaso2();

      expect(alerta()?.textContent).toContain('No se pudo conectar con el servidor');
      expect(elemento.querySelector('#email')).not.toBeNull();
    });

    it('deshabilita el botón mientras envía la solicitud', async () => {
      const respuesta = new Subject<{ mensaje: string; codigoSimulado: string }>();
      apis.usuarios.recuperar.and.returnValue(respuesta.asObservable());

      await pasarAlPaso2();
      expect((elemento.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBeTrue();

      respuesta.next({ mensaje: 'ok', codigoSimulado: '654321' });
      respuesta.complete();
      await new Promise((r) => setTimeout(r));
      await fixture.whenStable();

      expect(elemento.querySelector('.codigo-simulado')?.textContent).toContain('654321');
    });
  });

  describe('paso 2: código y nueva contraseña', () => {
    beforeEach(async () => pasarAlPaso2());

    it('con el formulario vacío marca los campos y no llama a la API', async () => {
      await enviar();

      expect(apis.usuarios.restablecer).not.toHaveBeenCalled();
      expect(elemento.querySelector('#codigo')?.classList).toContain('is-invalid');
      expect(elemento.querySelector('#nueva')?.classList).toContain('is-invalid');
      expect(elemento.textContent).toContain('Ingrese el código');
    });

    it('el código debe tener 6 dígitos', async () => {
      await completarPaso2('12ab', 'Nueva#2026', 'Nueva#2026');

      expect(apis.usuarios.restablecer).not.toHaveBeenCalled();
      expect(elemento.textContent).toContain('El código debe tener 6 dígitos');
    });

    it('avisa cuando las contraseñas no coinciden', async () => {
      await completarPaso2('123456', 'Nueva#2026', 'Otra#2026');

      expect(apis.usuarios.restablecer).not.toHaveBeenCalled();
      expect(elemento.textContent).toContain('Las contraseñas no coinciden');
    });

    it('rechaza una contraseña insegura', async () => {
      await completarPaso2('123456', 'debil', 'debil');

      expect(apis.usuarios.restablecer).not.toHaveBeenCalled();
      expect(elemento.querySelector('#nueva')?.classList).toContain('is-invalid');
    });

    it('restablece la contraseña, avisa y vuelve al login', async () => {
      await completarPaso2('123456', 'Nueva#2026', 'Nueva#2026');

      expect(apis.usuarios.restablecer).toHaveBeenCalledOnceWith('valentina@correo.cl', '123456', 'Nueva#2026', 'Nueva#2026');
      expect(avisos().map((a) => a.mensaje)).toContain('Contraseña restablecida. Ya puedes iniciar sesión');
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('muestra el error si el código es incorrecto o expiró', async () => {
      apis.usuarios.restablecer.and.returnValue(errorHttp(400, 'Código inválido o expirado'));

      await completarPaso2('999999', 'Nueva#2026', 'Nueva#2026');

      expect(alerta()?.textContent).toContain('Código inválido o expirado');
      expect(router.navigate).not.toHaveBeenCalled();
      expect(elemento.querySelector('#codigo')).not.toBeNull();
    });

    it('"Usar otro email" vuelve al paso 1 conservando el email', async () => {
      const boton = Array.from(elemento.querySelectorAll('button')).find((b) => b.textContent?.includes('Usar otro email'))!;
      boton.click();
      await fixture.whenStable();

      const email = elemento.querySelector('#email') as HTMLInputElement;
      expect(email).not.toBeNull();
      expect(email.value).toBe('Valentina@Correo.cl');
      expect(elemento.querySelector('#codigo')).toBeNull();
    });
  });

  it('tiene un enlace para volver a iniciar sesión', () => {
    expect(elemento.querySelector('a[href="/login"]')).not.toBeNull();
  });
});
