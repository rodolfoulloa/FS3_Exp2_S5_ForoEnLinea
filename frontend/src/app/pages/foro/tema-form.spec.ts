import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ForoFacade } from '../../facades/foro.facade';
import { Tema } from '../../models/modelos';
import { NotificacionService } from '../../services/notificacion.service';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { OTRO_USUARIO, TEMA_ANGULAR, TEMA_BANEADO, USUARIO } from '../../../testing/datos';
import { TemaForm } from './tema-form';

describe('TemaForm (publicar y editar un tema)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<TemaForm>;
  let el: HTMLElement;
  let router: Router;
  let avisos: NotificacionService;

  /**
   * Sin zone.js, whenStable() no espera las promesas de los facades: se deja
   * correr una tarea (las respuestas falsas resuelven en microtareas) y se
   * vuelve a esperar a que la vista se estabilice.
   */
  async function estabilizar(): Promise<void> {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
    }
    await fixture.whenStable();
  }

  const TITULO = '¿Qué framework recomiendan para empezar?';
  const CONTENIDO = 'Quiero aprender desarrollo web y no sé por dónde partir.';

  async function abrir(inputs: { id?: string; categoria?: string } = {}): Promise<void> {
    fixture = TestBed.createComponent(TemaForm);
    el = fixture.nativeElement;
    if (inputs.id !== undefined) fixture.componentRef.setInput('id', inputs.id);
    if (inputs.categoria !== undefined) fixture.componentRef.setInput('categoria', inputs.categoria);
    await estabilizar();
  }

  const campo = <T extends HTMLElement>(sel: string) => el.querySelector(sel) as T;
  const boton = () => campo<HTMLButtonElement>('button[type="submit"]');
  const errores = () => Array.from(el.querySelectorAll('.invalid-feedback')).map((e) => e.textContent?.trim());

  async function escribir(sel: string, valor: string): Promise<void> {
    const input = campo<HTMLInputElement | HTMLTextAreaElement>(sel);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await estabilizar();
  }

  async function elegirCategoria(indice: number): Promise<void> {
    const select = campo<HTMLSelectElement>('#categoria');
    select.selectedIndex = indice;
    select.dispatchEvent(new Event('change'));
    await estabilizar();
  }

  async function enviar(): Promise<void> {
    campo<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await estabilizar();
  }

  async function completar(): Promise<void> {
    await elegirCategoria(2); // Videojuegos (id 2)
    await escribir('#titulo', `  ${TITULO}  `);
    await escribir('#contenido', CONTENIDO);
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [TemaForm],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(USUARIO());
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    avisos = TestBed.inject(NotificacionService);
    spyOn(avisos, 'exito');
    spyOn(avisos, 'error');
  });

  afterEach(() => sessionStorage.clear());

  describe('al publicar un tema nuevo', () => {
    it('muestra el título "Publicar un tema" y las categorías de ms-foro', async () => {
      await abrir();
      expect(el.querySelector('h1')?.textContent).toContain('Publicar un tema');
      expect(boton().textContent).toContain('Publicar');
      expect(apis.foro.categorias).toHaveBeenCalledTimes(1);
      const opciones = Array.from(el.querySelectorAll('#categoria option')).map((o) => o.textContent?.trim());
      expect(opciones).toEqual(['Selecciona una categoría', 'Tecnología', 'Videojuegos', 'Música']);
      expect(campo('a.btn-outline-secondary').getAttribute('href')).toBe('/');
      expect(apis.foro.obtenerTema).not.toHaveBeenCalled();
    });

    it('no vuelve a cargar las categorías si ya están en el facade', async () => {
      await TestBed.inject(ForoFacade).cargar();
      apis.foro.categorias.calls.reset();
      await abrir();
      expect(apis.foro.categorias).not.toHaveBeenCalled();
    });

    it('preselecciona la categoría que viene en ?categoria=', async () => {
      await abrir({ categoria: '2' });
      expect(campo<HTMLSelectElement>('#categoria').selectedOptions[0].textContent?.trim()).toBe('Videojuegos');
    });

    it('con el formulario vacío marca los 3 campos y no llama a ms-foro', async () => {
      await abrir();
      await enviar();
      expect(apis.foro.publicar).not.toHaveBeenCalled();
      expect(campo('#categoria').classList).toContain('is-invalid');
      expect(campo('#titulo').classList).toContain('is-invalid');
      expect(campo('#contenido').classList).toContain('is-invalid');
      expect(errores()).toEqual(['Seleccione una categoría', 'El título es obligatorio', 'El contenido es obligatorio']);
    });

    it('valida el largo mínimo del título y del contenido', async () => {
      await abrir();
      await escribir('#titulo', 'Corto');
      await escribir('#contenido', 'Muy breve');
      expect(errores()).toEqual(['Mínimo 10 caracteres', 'Mínimo 20 caracteres']);
      await enviar();
      expect(apis.foro.publicar).not.toHaveBeenCalled();
    });

    it('no acepta un título ni un contenido con solo espacios', async () => {
      await abrir();
      await escribir('#titulo', ' '.repeat(12));
      await escribir('#contenido', ' '.repeat(25));
      expect(errores()).toEqual(['El título no puede tener solo espacios', 'El contenido no puede tener solo espacios']);
    });

    it('muestra el contador de caracteres del título y del contenido', async () => {
      await abrir();
      await escribir('#titulo', 'Hola mundo');
      const contadores = Array.from(el.querySelectorAll('.form-text')).map((s) => s.textContent?.trim());
      expect(contadores).toEqual(['10/150', '0/2000']);
    });

    it('publica el tema con los datos sin espacios sobrantes, avisa y abre el tema', async () => {
      await abrir();
      await completar();
      await enviar();
      expect(apis.foro.publicar).toHaveBeenCalledWith({ titulo: TITULO, contenido: CONTENIDO, categoriaId: 2 });
      expect(avisos.exito).toHaveBeenCalledWith('¡Tema publicado!');
      expect(router.navigate).toHaveBeenCalledWith(['/temas', 40]);
    });

    it('deshabilita el botón mientras se envía', async () => {
      const respuesta = new Subject<Tema>();
      apis.foro.publicar.and.returnValue(respuesta);
      await abrir();
      await completar();
      await enviar();
      expect(boton().disabled).toBeTrue();
      respuesta.next({ ...TEMA_ANGULAR(), id: 41 });
      respuesta.complete();
      await estabilizar();
      expect(boton().disabled).toBeFalse();
      expect(router.navigate).toHaveBeenCalledWith(['/temas', 41]);
    });

    it('si ms-foro rechaza el tema avisa el error y no navega', async () => {
      apis.foro.publicar.and.returnValue(errorHttp(400, 'Datos inválidos', { titulo: 'El título ya existe' }));
      await abrir();
      await completar();
      await enviar();
      expect(avisos.error).toHaveBeenCalledWith('El título ya existe');
      expect(router.navigate).not.toHaveBeenCalled();
      expect(boton().disabled).toBeFalse();
    });

    it('sin sesión el facade no publica y avisa que debe iniciar sesión', async () => {
      conectarComo(null);
      await abrir();
      await completar();
      await enviar();
      expect(apis.foro.publicar).not.toHaveBeenCalled();
      expect(avisos.error).toHaveBeenCalledWith('Debe iniciar sesión para publicar');
    });
  });

  describe('al editar un tema', () => {
    it('carga el tema sin sumar visitas y rellena el formulario', async () => {
      await abrir({ id: '1' });
      expect(apis.foro.obtenerTema).toHaveBeenCalledWith(1);
      expect(apis.foro.verTema).not.toHaveBeenCalled();
      expect(el.querySelector('h1')?.textContent).toContain('Editar tema');
      expect(boton().textContent).toContain('Guardar cambios');
      expect(campo<HTMLInputElement>('#titulo').value).toBe(TEMA_ANGULAR().titulo);
      expect(campo<HTMLTextAreaElement>('#contenido').value).toBe(TEMA_ANGULAR().contenido);
      expect(campo<HTMLSelectElement>('#categoria').selectedOptions[0].textContent?.trim()).toBe('Tecnología');
      expect(campo('a.btn-outline-secondary').getAttribute('href')).toBe('/temas/1');
    });

    it('ignora ?categoria= al editar', async () => {
      await abrir({ id: '1', categoria: '2' });
      expect(campo<HTMLSelectElement>('#categoria').selectedOptions[0].textContent?.trim()).toBe('Tecnología');
    });

    it('guarda los cambios con PUT, avisa y vuelve al tema', async () => {
      await abrir({ id: '1' });
      await escribir('#titulo', 'Angular, React o Vue para un proyecto nuevo');
      await enviar();
      expect(apis.foro.editarTema).toHaveBeenCalledWith(1, {
        titulo: 'Angular, React o Vue para un proyecto nuevo',
        contenido: TEMA_ANGULAR().contenido,
        categoriaId: 1,
      });
      expect(apis.foro.publicar).not.toHaveBeenCalled();
      expect(avisos.exito).toHaveBeenCalledWith('Tema actualizado');
      expect(router.navigate).toHaveBeenCalledWith(['/temas', 1]);
    });

    it('si ms-foro rechaza la edición avisa el error', async () => {
      apis.foro.editarTema.and.returnValue(errorHttp(403, 'Solo el autor puede editar el tema'));
      await abrir({ id: '1' });
      await enviar();
      expect(avisos.error).toHaveBeenCalledWith('Solo el autor puede editar el tema');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('si el usuario no es el autor lo devuelve al inicio con un aviso', async () => {
      conectarComo(OTRO_USUARIO());
      await abrir({ id: '1' });
      expect(avisos.error).toHaveBeenCalledWith('Solo el autor puede editar este tema');
      expect(router.navigate).toHaveBeenCalledWith(['/']);
      expect(campo<HTMLInputElement>('#titulo').value).toBe('');
    });

    it('no permite editar un tema baneado', async () => {
      apis.foro.obtenerTema.and.returnValue(of(TEMA_BANEADO()));
      await abrir({ id: '11' });
      expect(avisos.error).toHaveBeenCalledWith('Solo el autor puede editar este tema');
      expect(router.navigate).toHaveBeenCalledWith(['/']);
    });

    it('si el tema no existe lo devuelve al inicio', async () => {
      apis.foro.obtenerTema.and.returnValue(errorHttp(404, 'Tema no encontrado'));
      await abrir({ id: '99' });
      expect(avisos.error).toHaveBeenCalledWith('Solo el autor puede editar este tema');
      expect(router.navigate).toHaveBeenCalledWith(['/']);
    });

    it('sin sesión no permite editar', async () => {
      conectarComo(null);
      await abrir({ id: '1' });
      expect(router.navigate).toHaveBeenCalledWith(['/']);
    });
  });
});
