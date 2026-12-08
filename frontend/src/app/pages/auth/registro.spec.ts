import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { ApisFalsas, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { USUARIO } from '../../../testing/datos';
import { SesionStore } from '../../api/sesion-store';
import { NotificacionService } from '../../services/notificacion.service';
import { Registro } from './registro';

/** Pantalla de registro: valida cada campo, crea la cuenta en ms-usuarios e inicia sesión. */
describe('Registro (pantalla de creación de cuenta)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Registro>;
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

  /** Completa el formulario con datos válidos; cada campo se puede reemplazar. */
  async function completar(cambios: Partial<Record<'nombre' | 'alias' | 'email' | 'password' | 'confirmacion', string>> = {}, aceptar = true) {
    const datos = {
      nombre: 'Ana Demo',
      alias: 'ana.demo',
      email: 'Ana@Correo.cl',
      password: 'Agora#2026',
      confirmacion: 'Agora#2026',
      ...cambios,
    };
    for (const [campo, valor] of Object.entries(datos)) escribir(`#${campo}`, valor);
    if (aceptar) (elemento.querySelector('#normas') as HTMLInputElement).click();
    await fixture.whenStable();
  }

  const claseDe = (selector: string) => elemento.querySelector(selector)!.classList;
  const avisos = () => TestBed.inject(NotificacionService).notificaciones();

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Registro],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(Registro);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  it('muestra el formulario de registro sin errores al inicio', () => {
    expect(elemento.querySelector('h1')?.textContent).toContain('Crear cuenta');
    for (const id of ['nombre', 'alias', 'email', 'password', 'confirmacion', 'normas']) {
      expect(elemento.querySelector(`#${id}`)).withContext(id).not.toBeNull();
    }
    expect(elemento.querySelectorAll('.is-invalid').length).toBe(0);
    expect(elemento.querySelector('[role="alert"]')).toBeNull();
  });

  it('con el formulario vacío marca todos los campos y no llama a la API', async () => {
    await enviar();

    expect(apis.usuarios.registrar).not.toHaveBeenCalled();
    for (const id of ['nombre', 'alias', 'email', 'password', 'confirmacion', 'normas']) {
      expect(claseDe(`#${id}`)).withContext(id).toContain('is-invalid');
    }
    const texto = elemento.textContent!;
    expect(texto).toContain('El nombre es obligatorio');
    expect(texto).toContain('El alias es obligatorio');
    expect(texto).toContain('El email es obligatorio');
    expect(texto).toContain('Confirme la contraseña');
    expect(texto).toContain('Debe aceptar las normas del foro');
  });

  it('valida el formato del nombre, el alias y el email', async () => {
    await completar({ nombre: 'Ana 123', alias: 'ana demo', email: 'ana@correo' });
    await enviar();

    expect(apis.usuarios.registrar).not.toHaveBeenCalled();
    const texto = elemento.textContent!;
    expect(texto).toContain('Entre 3 y 100 letras, sin números ni símbolos');
    expect(texto).toContain('De 3 a 20 caracteres: letras, números, punto o guion bajo');
    expect(texto).toContain('El email no tiene un formato válido');
  });

  it('rechaza una contraseña que no cumple las reglas de seguridad', async () => {
    await completar({ password: 'clave', confirmacion: 'clave' });
    await enviar();

    expect(apis.usuarios.registrar).not.toHaveBeenCalled();
    expect(claseDe('#password')).toContain('is-invalid');
  });

  it('avisa cuando las contraseñas no coinciden', async () => {
    await completar({ confirmacion: 'Otra#2026' });
    await enviar();

    expect(apis.usuarios.registrar).not.toHaveBeenCalled();
    expect(elemento.textContent).toContain('Las contraseñas no coinciden');
    expect(claseDe('#confirmacion')).toContain('is-invalid');
  });

  it('no permite registrarse sin aceptar las normas', async () => {
    await completar({}, false);
    await enviar();

    expect(apis.usuarios.registrar).not.toHaveBeenCalled();
    expect(claseDe('#normas')).toContain('is-invalid');
  });

  it('crea la cuenta, inicia sesión, da la bienvenida y vuelve al inicio', async () => {
    await completar();
    await enviar();

    expect(apis.usuarios.registrar).toHaveBeenCalledOnceWith({
      nombre: 'Ana Demo',
      alias: 'ana.demo',
      email: 'ana@correo.cl',
      password: 'Agora#2026',
      confirmacion: 'Agora#2026',
      aceptaNormas: true,
    });
    expect(TestBed.inject(SesionStore).usuario()?.alias).toBe('ana.demo');
    expect(avisos().map((a) => a.mensaje)).toContain('¡Bienvenido/a a Ágora, ana.demo!');
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('muestra el error de ms-usuarios si el alias ya existe', async () => {
    apis.usuarios.registrar.and.returnValue(errorHttp(409, 'El alias ya está en uso'));
    await completar();
    await enviar();

    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('El alias ya está en uso');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(SesionStore).usuario()).toBeNull();
  });

  it('muestra los mensajes de validación del backend (400 con detalle)', async () => {
    apis.usuarios.registrar.and.returnValue(errorHttp(400, 'Datos inválidos', { email: 'El email ya está registrado' }));
    await completar();
    await enviar();

    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('El email ya está registrado');
  });

  it('el error desaparece al volver a enviar', async () => {
    apis.usuarios.registrar.and.returnValue(errorHttp(409, 'El alias ya está en uso'));
    await completar();
    await enviar();
    expect(elemento.querySelector('[role="alert"]')).not.toBeNull();

    apis.usuarios.registrar.and.returnValue(errorHttp(503));
    escribir('#alias', 'ana.demo2');
    await enviar();

    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('No se pudo conectar con el servidor');
    expect(apis.usuarios.registrar).toHaveBeenCalledTimes(2);
  });

  it('deshabilita el botón y muestra "Creando cuenta…" mientras espera', async () => {
    const respuesta = new Subject<ReturnType<typeof USUARIO>>();
    apis.usuarios.registrar.and.returnValue(respuesta.asObservable());
    await completar();
    await enviar();

    const boton = elemento.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(boton.disabled).toBeTrue();
    expect(boton.textContent).toContain('Creando cuenta…');

    respuesta.next(USUARIO());
    respuesta.complete();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();

    expect(boton.disabled).toBeFalse();
    expect(boton.textContent).toContain('Crear mi cuenta');
  });

  it('tiene enlaces a las normas y al inicio de sesión', () => {
    const enlaces = Array.from(elemento.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(enlaces).toContain('/normas');
    expect(enlaces).toContain('/login');
  });
});
