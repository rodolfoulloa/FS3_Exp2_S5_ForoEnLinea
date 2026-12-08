import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ApisFalsas, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, USUARIO } from '../../../testing/datos';
import { SesionStore } from '../../api/sesion-store';
import { NotificacionService } from '../../services/notificacion.service';
import { Login } from './login';

/** Pantalla de inicio de sesión: valida el formulario, llama a ms-usuarios y navega según el rol. */
describe('Login (pantalla de inicio de sesión)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<Login>;
  let router: Router;
  let elemento: HTMLElement;

  /** Escribe en un input como lo haría el usuario (input + blur). */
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

  async function completarYEnviar(usuario: string, password: string): Promise<void> {
    escribir('#usuario', usuario);
    escribir('#password', password);
    await enviar();
  }

  const avisos = () => TestBed.inject(NotificacionService).notificaciones();

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(Login);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  it('muestra el formulario con los campos usuario y contraseña', () => {
    expect(elemento.querySelector('h1')?.textContent).toContain('Iniciar sesión');
    expect(elemento.querySelector('#usuario')).not.toBeNull();
    expect((elemento.querySelector('#password') as HTMLInputElement).type).toBe('password');
    expect(elemento.querySelector('[role="alert"]')).toBeNull();
    expect(elemento.querySelector('button[type="submit"]')?.textContent).toContain('Ingresar');
  });

  it('con el formulario vacío marca los campos inválidos y no llama a la API', async () => {
    await enviar();

    expect(apis.usuarios.login).not.toHaveBeenCalled();
    expect(elemento.querySelector('#usuario')?.classList).toContain('is-invalid');
    expect(elemento.querySelector('#password')?.classList).toContain('is-invalid');
    expect(elemento.textContent).toContain('Ingrese su email o alias');
    expect(elemento.textContent).toContain('Ingrese su contraseña');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('con solo el usuario completo sigue sin llamar a la API', async () => {
    await completarYEnviar('vale.soto', '');

    expect(apis.usuarios.login).not.toHaveBeenCalled();
    expect(elemento.querySelector('#usuario')?.classList).not.toContain('is-invalid');
    expect(elemento.querySelector('#password')?.classList).toContain('is-invalid');
  });

  it('un USUARIO inicia sesión, recibe un saludo y vuelve al inicio', async () => {
    await completarYEnviar('vale.soto', 'Foro#2025');

    expect(apis.usuarios.login).toHaveBeenCalledOnceWith('vale.soto', 'Foro#2025');
    expect(TestBed.inject(SesionStore).usuario()?.alias).toBe('vale.soto');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    expect(avisos().map((a) => a.mensaje)).toContain('¡Hola, Valentina Soto!');
    expect(avisos()[0].tipo).toBe('exito');
  });

  it('quita los espacios del usuario antes de enviarlo', async () => {
    await completarYEnviar('  vale.soto  ', 'Foro#2025');

    expect(apis.usuarios.login).toHaveBeenCalledWith('vale.soto', 'Foro#2025');
  });

  it('un ADMIN inicia sesión y va al panel de administración', async () => {
    apis.usuarios.login.and.returnValue(of({ mensaje: 'Bienvenido/a', usuario: ADMIN() }));

    await completarYEnviar('camila.admin', 'Admin#2025');

    expect(apis.usuarios.login).toHaveBeenCalledWith('camila.admin', 'Admin#2025');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin');
    expect(avisos().map((a) => a.mensaje)).toContain('¡Hola, Camila Rojas!');
  });

  it('si llegó con ?volver= regresa a esa ruta después de iniciar sesión', async () => {
    fixture.componentRef.setInput('volver', '/temas/1');
    await fixture.whenStable();

    await completarYEnviar('vale.soto', 'Foro#2025');

    expect(router.navigateByUrl).toHaveBeenCalledWith('/temas/1');
  });

  it('?volver= tiene prioridad aunque el usuario sea ADMIN', async () => {
    apis.usuarios.login.and.returnValue(of({ mensaje: 'ok', usuario: ADMIN() }));
    fixture.componentRef.setInput('volver', '/perfil');

    await completarYEnviar('camila.admin', 'Admin#2025');

    expect(router.navigateByUrl).toHaveBeenCalledWith('/perfil');
  });

  it('muestra el mensaje de ms-usuarios cuando las credenciales son incorrectas', async () => {
    apis.usuarios.login.and.returnValue(errorHttp(401, 'Usuario o contraseña incorrectos'));

    await completarYEnviar('vale.soto', 'Mala#2025');

    const alerta = elemento.querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('Usuario o contraseña incorrectos');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(TestBed.inject(SesionStore).usuario()).toBeNull();
    expect((elemento.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBeFalse();
  });

  it('avisa cuando el microservicio no responde', async () => {
    apis.usuarios.login.and.returnValue(errorHttp(503));

    await completarYEnviar('vale.soto', 'Foro#2025');

    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('No se pudo conectar con el servidor');
  });

  it('borra el error anterior al volver a intentar', async () => {
    apis.usuarios.login.and.returnValue(errorHttp(401, 'Usuario o contraseña incorrectos'));
    await completarYEnviar('vale.soto', 'Mala#2025');
    expect(elemento.querySelector('[role="alert"]')).not.toBeNull();

    escribir('#usuario', '');
    await enviar();

    expect(elemento.querySelector('[role="alert"]')).toBeNull();
  });

  it('deshabilita el botón y muestra "Ingresando…" mientras espera la respuesta', async () => {
    const respuesta = new Subject<{ mensaje: string; usuario: ReturnType<typeof USUARIO> }>();
    apis.usuarios.login.and.returnValue(respuesta.asObservable());

    await completarYEnviar('vale.soto', 'Foro#2025');

    const boton = elemento.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(boton.disabled).toBeTrue();
    expect(boton.textContent).toContain('Ingresando…');

    respuesta.next({ mensaje: 'ok', usuario: USUARIO() });
    respuesta.complete();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();

    expect(boton.disabled).toBeFalse();
    expect(boton.textContent).toContain('Ingresar');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('el botón del ojo muestra y oculta la contraseña', async () => {
    const password = elemento.querySelector('#password') as HTMLInputElement;
    const ojo = elemento.querySelector('button[type="button"]') as HTMLButtonElement;
    expect(ojo.getAttribute('aria-label')).toBe('Mostrar contraseña');
    expect(ojo.querySelector('i')?.classList).toContain('bi-eye');

    ojo.click();
    await fixture.whenStable();
    expect(password.type).toBe('text');
    expect(ojo.getAttribute('aria-label')).toBe('Ocultar contraseña');
    expect(ojo.querySelector('i')?.classList).toContain('bi-eye-slash');

    ojo.click();
    await fixture.whenStable();
    expect(password.type).toBe('password');
    expect(ojo.getAttribute('aria-label')).toBe('Mostrar contraseña');
  });

  it('tiene enlaces a recuperar la contraseña y a registrarse', () => {
    const enlaces = Array.from(elemento.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(enlaces).toContain('/recuperar');
    expect(enlaces).toContain('/registro');
  });
});
