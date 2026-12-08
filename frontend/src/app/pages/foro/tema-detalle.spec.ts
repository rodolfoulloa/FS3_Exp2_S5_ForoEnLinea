import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { Comentario, Tema, Usuario } from '../../models/modelos';
import { NotificacionService } from '../../services/notificacion.service';
import { ApisFalsas, conectarComo, crearApisFalsas, errorHttp } from '../../../testing/apis-falsas';
import { ADMIN, COMENTARIOS, OTRO_USUARIO, TEMA_ANGULAR, TEMA_BANEADO, TEMA_RPG, USUARIO } from '../../../testing/datos';
import { TemaDetalle } from './tema-detalle';

describe('TemaDetalle (detalle de un tema con sus comentarios)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<TemaDetalle>;
  let el: HTMLElement;
  let router: Router;
  let avisos: NotificacionService;

  // ===== Ayudantes =====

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

  async function abrir(usuario: Usuario | null, id = '1'): Promise<void> {
    conectarComo(usuario);
    fixture = TestBed.createComponent(TemaDetalle);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('id', id);
    await estabilizar();
  }

  const $ = <T extends HTMLElement>(sel: string, raiz: ParentNode = el) => raiz.querySelector(sel) as T | null;
  const botonCon = (raiz: ParentNode, texto: string) =>
    Array.from(raiz.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>('button, a')).find(
      (b) => b.textContent?.trim() === texto || b.getAttribute('title') === texto,
    );
  const articulo = () => $<HTMLElement>('article')!;
  const comentarios = () => Array.from(el.querySelectorAll<HTMLElement>('.comentario'));
  const comentario = (texto: string) => comentarios().find((c) => c.textContent?.includes(texto))!;
  const tituloComentarios = () => $('h2.h5')?.textContent?.trim();
  const modal = () => $<HTMLElement>('.modal');

  async function clic(b: HTMLElement | null | undefined): Promise<void> {
    expect(b).withContext('el botón debe existir').toBeTruthy();
    b!.click();
    await estabilizar();
  }

  async function escribir(campo: HTMLInputElement | HTMLTextAreaElement | null, valor: string): Promise<void> {
    campo!.value = valor;
    campo!.dispatchEvent(new Event('input'));
    campo!.dispatchEvent(new Event('blur'));
    await estabilizar();
  }

  async function elegir(select: HTMLSelectElement | null, valor: string): Promise<void> {
    select!.value = valor;
    select!.dispatchEvent(new Event('change'));
    await estabilizar();
  }

  async function enviar(form: HTMLFormElement | null): Promise<void> {
    form!.dispatchEvent(new Event('submit'));
    await estabilizar();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [TemaDetalle],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    avisos = TestBed.inject(NotificacionService);
    spyOn(avisos, 'exito');
    spyOn(avisos, 'error');
  });

  afterEach(() => sessionStorage.clear());

  // ===== Carga =====

  describe('carga del tema', () => {
    it('pide el tema (suma una visita), sus comentarios y las categorías', async () => {
      await abrir(null);
      expect(apis.foro.verTema).toHaveBeenCalledWith(1);
      expect(apis.foro.comentarios).toHaveBeenCalledWith(1);
      expect(apis.foro.categorias).toHaveBeenCalled();
    });

    it('muestra el tema con su categoría, autor, contenido y cifras', async () => {
      await abrir(null);
      expect($('h1')?.textContent).toContain(TEMA_ANGULAR().titulo);
      expect($('.contenido-tema')?.textContent).toContain(TEMA_ANGULAR().contenido);
      expect(articulo().querySelector('.chip-categoria')?.textContent).toContain('Tecnología');
      expect($('.breadcrumb')?.textContent).toContain('Tecnología');
      expect($('a[href="/categorias/1"]')).not.toBeNull();
      expect(articulo().textContent).toContain('vale.soto');
      expect(articulo().textContent).toContain('120 vistas');
      expect(articulo().textContent).toContain('3 comentarios');
      expect(articulo().textContent).not.toContain('editado');
      expect($('aside')?.textContent).toContain('Sobre el autor');
    });

    it('indica si el tema fue editado', async () => {
      apis.foro.verTema.and.returnValue(of({ ...TEMA_ANGULAR(), fechaActualizacion: '2026-11-21T10:00:00' }));
      await abrir(null);
      expect(articulo().textContent).toContain('editado');
    });

    it('sin categoría conocida no muestra el chip ni la miga de pan de la categoría', async () => {
      apis.foro.verTema.and.returnValue(of({ ...TEMA_ANGULAR(), categoriaId: 99 }));
      await abrir(null);
      expect(articulo().querySelector('.chip-categoria')).toBeNull();
      expect(el.querySelectorAll('.breadcrumb-item').length).toBe(2);
    });

    it('muestra los comentarios del más antiguo al más nuevo', async () => {
      await abrir(null);
      expect(tituloComentarios()).toBe('2 comentarios');
      expect(comentarios().map((c) => c.querySelector('strong')?.textContent)).toEqual(['mati.gamer', 'vale.soto']);
    });

    it('usa el singular con un comentario', async () => {
      apis.foro.comentarios.and.returnValue(of([{ id: 20, temaId: 1, autorId: 4, autorAlias: 'mati.gamer', contenido: 'Hola', estado: 'ACTIVO', fecha: '2026-11-21T09:00:00' }]));
      await abrir(null);
      expect(tituloComentarios()).toBe('1 comentario');
    });

    it('sin comentarios invita a iniciar la conversación (también si fallan)', async () => {
      apis.foro.comentarios.and.returnValue(errorHttp(500));
      await abrir(null);
      expect(tituloComentarios()).toBe('0 comentarios');
      expect(el.textContent).toContain('Aún no hay comentarios');
    });

    it('muestra un indicador mientras carga', async () => {
      const respuesta = new Subject<Tema>();
      apis.foro.verTema.and.returnValue(respuesta);
      await abrir(null);
      expect($('.spinner-border')).not.toBeNull();
      expect(el.textContent).toContain('Cargando el tema');
      respuesta.next(TEMA_ANGULAR());
      respuesta.complete();
      await estabilizar();
      expect($('.spinner-border')).toBeNull();
      expect($('h1')?.textContent).toContain(TEMA_ANGULAR().titulo);
    });

    it('si ms-foro responde 410 muestra que el tema fue removido por moderación', async () => {
      apis.foro.verTema.and.returnValue(errorHttp(410, 'El tema fue removido por moderación: Spam'));
      await abrir(USUARIO());
      expect($('h1')?.textContent).toContain('Este tema fue removido por moderación');
      expect(el.textContent).toContain('El tema fue removido por moderación: Spam');
      expect(apis.foro.comentarios).not.toHaveBeenCalled();
      expect($('article')).toBeNull();
    });

    it('si el tema llega con estado BANEADO muestra el motivo', async () => {
      apis.foro.verTema.and.returnValue(of(TEMA_BANEADO()));
      await abrir(null, '11');
      expect($('h1')?.textContent).toContain('Este tema fue removido por moderación');
      expect(el.textContent).toContain('Motivo: Spam: publicidad engañosa');
      expect($('article')).toBeNull();
    });

    it('si el tema no existe lo informa', async () => {
      apis.foro.verTema.and.returnValue(errorHttp(404, 'Tema no encontrado'));
      await abrir(null, '99');
      expect(el.textContent).toContain('El tema no existe o fue eliminado.');
      expect($('a.btn-primary')?.getAttribute('href')).toBe('/');
    });

    it('vuelve a cargar cuando cambia el :id', async () => {
      await abrir(null);
      fixture.componentRef.setInput('id', '3');
      await estabilizar();
      expect(apis.foro.verTema).toHaveBeenCalledWith(3);
      expect(apis.foro.comentarios).toHaveBeenCalledWith(3);
    });
  });

  // ===== Botones según el rol =====

  describe('botones según el rol', () => {
    it('un invitado solo lee y ve el enlace para iniciar sesión', async () => {
      await abrir(null);
      expect(articulo().querySelectorAll('button').length).toBe(0);
      expect(botonCon(articulo(), 'Editar')).toBeUndefined();
      expect(comentarios().every((c) => c.querySelectorAll('button').length === 0)).toBeTrue();
      expect($('#comentario')).toBeNull();
      expect($('a[href="/login?volver=%2Ftemas%2F1"]')?.textContent).toContain('Inicia sesión');
    });

    it('el autor puede editar y eliminar su tema, pero no reportarlo ni banearlo', async () => {
      await abrir(USUARIO());
      expect(botonCon(articulo(), 'Editar')?.getAttribute('href')).toBe('/temas/1/editar');
      expect(botonCon(articulo(), 'Eliminar')).toBeDefined();
      expect(botonCon(articulo(), 'Reportar')).toBeUndefined();
      expect(botonCon(articulo(), 'Banear')).toBeUndefined();
      expect($('#comentario')).not.toBeNull();
    });

    it('el autor de un comentario puede editarlo y eliminarlo; los ajenos los reporta', async () => {
      await abrir(USUARIO());
      const propio = comentario('Gracias por la respuesta.');
      const ajeno = comentario('Angular trae todo integrado.');
      expect(propio.classList).toContain('propio');
      expect(botonCon(propio, 'Editar')).toBeDefined();
      expect(botonCon(propio, 'Eliminar')).toBeDefined();
      expect(botonCon(propio, 'Reportar')).toBeUndefined();
      expect(ajeno.classList).not.toContain('propio');
      expect(botonCon(ajeno, 'Editar')).toBeUndefined();
      expect(botonCon(ajeno, 'Eliminar')).toBeUndefined();
      expect(botonCon(ajeno, 'Reportar')).toBeDefined();
      expect(botonCon(ajeno, 'Banear')).toBeUndefined();
    });

    it('otro usuario puede reportar el tema, pero no editarlo, eliminarlo ni banearlo', async () => {
      await abrir(OTRO_USUARIO());
      expect(botonCon(articulo(), 'Reportar')).toBeDefined();
      expect(botonCon(articulo(), 'Editar')).toBeUndefined();
      expect(botonCon(articulo(), 'Eliminar')).toBeUndefined();
      expect(botonCon(articulo(), 'Banear')).toBeUndefined();
    });

    it('un ADMIN puede eliminar, reportar y banear el tema y los comentarios, sin editarlos', async () => {
      await abrir(ADMIN());
      expect(botonCon(articulo(), 'Editar')).toBeUndefined();
      expect(botonCon(articulo(), 'Eliminar')).toBeDefined();
      expect(botonCon(articulo(), 'Reportar')).toBeDefined();
      expect(botonCon(articulo(), 'Banear')).toBeDefined();
      for (const c of comentarios()) {
        expect(botonCon(c, 'Editar')).toBeUndefined();
        expect(botonCon(c, 'Eliminar')).toBeDefined();
        expect(botonCon(c, 'Reportar')).toBeDefined();
        expect(botonCon(c, 'Banear')).toBeDefined();
      }
    });
  });

  // ===== Comentar =====

  describe('comentar', () => {
    const formComentario = () => $<HTMLFormElement>('form.card')!;
    const textarea = () => $<HTMLTextAreaElement>('#comentario')!;

    beforeEach(async () => abrir(USUARIO()));

    it('publica el comentario sin espacios sobrantes, lo agrega a la lista y limpia el formulario', async () => {
      await escribir(textarea(), '  Nuevo comentario  ');
      expect($('.form-text')?.textContent?.trim()).toBe('20/1000');
      await enviar(formComentario());
      expect(apis.foro.comentar).toHaveBeenCalledWith(1, 'Nuevo comentario');
      expect(comentarios().length).toBe(3);
      expect(tituloComentarios()).toBe('3 comentarios');
      expect(articulo().textContent).toContain('4 comentarios');
      expect(textarea().value).toBe('');
      expect(avisos.exito).toHaveBeenCalledWith('Comentario publicado');
    });

    it('no envía un comentario vacío y marca el campo', async () => {
      await enviar(formComentario());
      expect(apis.foro.comentar).not.toHaveBeenCalled();
      expect(textarea().classList).toContain('is-invalid');
      expect(formComentario().querySelector('.invalid-feedback')?.textContent).toContain('El comentario no puede estar vacío');
    });

    it('no envía un comentario de un carácter ni uno con solo espacios', async () => {
      await escribir(textarea(), 'a');
      await enviar(formComentario());
      expect(formComentario().querySelector('.invalid-feedback')?.textContent).toContain('Mínimo 2 caracteres');
      await escribir(textarea(), '     ');
      await enviar(formComentario());
      expect(formComentario().querySelector('.invalid-feedback')?.textContent).toContain('no puede tener solo espacios');
      expect(apis.foro.comentar).not.toHaveBeenCalled();
    });

    it('avisa el error si ms-foro rechaza el comentario', async () => {
      apis.foro.comentar.and.returnValue(errorHttp(400, 'Contenido inválido'));
      await escribir(textarea(), 'Un comentario');
      await enviar(formComentario());
      expect(avisos.error).toHaveBeenCalledWith('Contenido inválido');
      expect(comentarios().length).toBe(2);
      expect(textarea().value).toBe('Un comentario');
    });

    it('si se cambia a un tema inexistente mientras se publica, no falla al llegar la respuesta', async () => {
      const respuesta = new Subject<Comentario>();
      apis.foro.comentar.and.returnValue(respuesta);
      apis.foro.verTema.and.callFake((id: number) => (id === 99 ? errorHttp(404, 'Tema no encontrado') : of(TEMA_ANGULAR())));
      await escribir(textarea(), 'Comentario en camino');
      await enviar(formComentario());
      fixture.componentRef.setInput('id', '99');
      await estabilizar();
      respuesta.next({ ...COMENTARIOS()[1], id: 51, contenido: 'Comentario en camino' });
      respuesta.complete();
      await estabilizar();
      expect(avisos.exito).toHaveBeenCalledWith('Comentario publicado');
      expect(el.textContent).toContain('El tema no existe o fue eliminado.');
    });

    it('si se abre otro tema mientras se publica, el comentario no aparece en ese otro tema', async () => {
      const respuesta = new Subject<Comentario>();
      apis.foro.comentar.and.returnValue(respuesta);
      apis.foro.verTema.and.callFake((id: number) => of(id === 3 ? TEMA_RPG() : TEMA_ANGULAR()));
      apis.foro.comentarios.and.callFake((id: number) => of(id === 3 ? [] : COMENTARIOS()));
      await escribir(textarea(), 'Comentario en camino');
      await enviar(formComentario());
      fixture.componentRef.setInput('id', '3');
      await estabilizar();
      respuesta.next({ ...COMENTARIOS()[1], id: 52, contenido: 'Comentario en camino' });
      respuesta.complete();
      await estabilizar();
      expect(avisos.exito).toHaveBeenCalledWith('Comentario publicado');
      expect(el.textContent).toContain('Los mejores RPG');
      expect(el.textContent).not.toContain('Comentario en camino');
    });
  });

  // ===== Editar y eliminar comentarios =====

  describe('editar un comentario propio', () => {
    const propio = () => comentario('vale.soto');
    const textareaEdicion = () => $<HTMLTextAreaElement>('textarea', propio())!;

    beforeEach(async () => {
      await abrir(USUARIO());
      await clic(botonCon(propio(), 'Editar'));
    });

    it('muestra el formulario con el texto actual y oculta Editar y Eliminar', () => {
      expect(textareaEdicion().value).toBe('Gracias por la respuesta.');
      expect(botonCon(propio(), 'Editar')).toBeUndefined();
      expect(botonCon(propio(), 'Eliminar')).toBeUndefined();
    });

    it('guarda el cambio, actualiza el comentario y avisa', async () => {
      await escribir(textareaEdicion(), '  Comentario editado ');
      await enviar($('form', propio()));
      expect(apis.foro.editarComentario).toHaveBeenCalledWith(21, 'Comentario editado');
      expect($('textarea', propio())).toBeNull();
      expect(propio().textContent).toContain('Comentario editado');
      expect(avisos.exito).toHaveBeenCalledWith('Comentario actualizado');
    });

    it('no guarda un comentario vacío y muestra el error de inmediato', async () => {
      await escribir(textareaEdicion(), '');
      expect(textareaEdicion().classList).toContain('is-invalid');
      expect(propio().querySelector('.invalid-feedback')?.textContent).toContain('El comentario no puede estar vacío');
      await enviar($('form', propio()));
      expect(apis.foro.editarComentario).not.toHaveBeenCalled();
    });

    it('avisa el error si ms-foro rechaza la edición y mantiene el formulario abierto', async () => {
      apis.foro.editarComentario.and.returnValue(errorHttp(403, 'Solo el autor puede editar'));
      await escribir(textareaEdicion(), 'Otro texto');
      await enviar($('form', propio()));
      expect(avisos.error).toHaveBeenCalledWith('Solo el autor puede editar');
      expect($('textarea', propio())).not.toBeNull();
    });

    it('Cancelar cierra el formulario sin guardar', async () => {
      await clic(botonCon(propio(), 'Cancelar'));
      expect($('textarea', propio())).toBeNull();
      expect(propio().textContent).toContain('Gracias por la respuesta.');
      expect(apis.foro.editarComentario).not.toHaveBeenCalled();
    });
  });

  describe('eliminar un comentario', () => {
    it('no hace nada si el usuario no confirma', async () => {
      spyOn(window, 'confirm').and.returnValue(false);
      await abrir(USUARIO());
      await clic(botonCon(comentario('vale.soto'), 'Eliminar'));
      expect(window.confirm).toHaveBeenCalledWith('¿Eliminar este comentario?');
      expect(apis.foro.eliminarComentario).not.toHaveBeenCalled();
      expect(comentarios().length).toBe(2);
    });

    it('el autor lo elimina, se quita de la lista y baja el contador', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      await abrir(USUARIO());
      await clic(botonCon(comentario('vale.soto'), 'Eliminar'));
      expect(apis.foro.eliminarComentario).toHaveBeenCalledWith(21);
      expect(comentarios().length).toBe(1);
      expect(articulo().textContent).toContain('2 comentarios');
      expect(avisos.exito).toHaveBeenCalledWith('Comentario eliminado');
    });

    it('un ADMIN elimina un comentario ajeno', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      await abrir(ADMIN());
      await clic(botonCon(comentario('mati.gamer'), 'Eliminar'));
      expect(apis.foro.eliminarComentario).toHaveBeenCalledWith(20);
      expect(comentarios().length).toBe(1);
    });

    it('avisa el error si ms-foro no lo elimina', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      apis.foro.eliminarComentario.and.returnValue(errorHttp(404, 'Comentario no encontrado'));
      await abrir(USUARIO());
      await clic(botonCon(comentario('vale.soto'), 'Eliminar'));
      expect(avisos.error).toHaveBeenCalledWith('Comentario no encontrado');
      expect(comentarios().length).toBe(2);
    });
  });

  // ===== Eliminar tema =====

  describe('eliminar el tema', () => {
    it('no hace nada si el usuario no confirma', async () => {
      spyOn(window, 'confirm').and.returnValue(false);
      await abrir(USUARIO());
      await clic(botonCon(articulo(), 'Eliminar'));
      expect(window.confirm).toHaveBeenCalledWith('¿Eliminar este tema y todos sus comentarios?');
      expect(apis.foro.eliminarTema).not.toHaveBeenCalled();
    });

    it('el autor lo elimina, recibe un aviso y vuelve al inicio', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      await abrir(USUARIO());
      await clic(botonCon(articulo(), 'Eliminar'));
      expect(apis.foro.eliminarTema).toHaveBeenCalledWith(1);
      expect(avisos.exito).toHaveBeenCalledWith('Tema eliminado');
      expect(router.navigate).toHaveBeenCalledWith(['/']);
    });

    it('avisa el error si ms-foro no lo elimina y no navega', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      apis.foro.eliminarTema.and.returnValue(errorHttp(403, 'No puede eliminar este tema'));
      await abrir(ADMIN());
      await clic(botonCon(articulo(), 'Eliminar'));
      expect(avisos.error).toHaveBeenCalledWith('No puede eliminar este tema');
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  // ===== Reportar =====

  describe('reportar contenido', () => {
    const motivo = () => $<HTMLSelectElement>('#motivo');
    const detalle = () => $<HTMLTextAreaElement>('#detalle');
    const formReporte = () => $<HTMLFormElement>('.modal form');

    beforeEach(async () => abrir(OTRO_USUARIO()));

    it('abre el modal con el tema a reportar y el motivo sin elegir', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      expect(modal()?.querySelector('h2')?.textContent).toContain('Reportar tema');
      expect(modal()?.textContent).toContain(TEMA_ANGULAR().titulo);
      expect(motivo()!.value).toBe('');
      expect(motivo()!.options.length).toBe(7);
      expect(modal()?.textContent).toContain('Detalle (opcional)');
    });

    it('no envía el reporte sin motivo', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      await enviar(formReporte());
      expect(apis.moderacion.reportar).not.toHaveBeenCalled();
      expect(motivo()!.classList).toContain('is-invalid');
      expect(modal()?.textContent).toContain('Seleccione un motivo');
    });

    it('envía el reporte con el motivo elegido, cierra el modal y agradece', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      await elegir(motivo(), 'SPAM');
      await enviar(formReporte());
      expect(apis.moderacion.reportar).toHaveBeenCalledWith({ tipoContenido: 'TEMA', contenidoId: 1, motivo: 'SPAM', detalle: undefined });
      expect(modal()).toBeNull();
      expect(avisos.exito).toHaveBeenCalledWith('Gracias. Un administrador revisará tu reporte');
    });

    it('con "Otro motivo" exige un detalle de al menos 10 caracteres', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      await elegir(motivo(), 'OTRO');
      expect(modal()?.textContent).toContain('Detalle (obligatorio)');
      await escribir(detalle(), '  corto   ');
      expect(detalle()!.classList).toContain('is-invalid');
      expect(modal()?.textContent).toContain('mínimo 10 caracteres');
      await enviar(formReporte());
      expect(apis.moderacion.reportar).not.toHaveBeenCalled();

      await escribir(detalle(), '  Repite un tema que ya existe ');
      expect(detalle()!.classList).not.toContain('is-invalid');
      await enviar(formReporte());
      expect(apis.moderacion.reportar).toHaveBeenCalledWith({
        tipoContenido: 'TEMA',
        contenidoId: 1,
        motivo: 'OTRO',
        detalle: 'Repite un tema que ya existe',
      });
    });

    it('reporta un comentario ajeno', async () => {
      await clic(botonCon(comentario('vale.soto'), 'Reportar'));
      expect(modal()?.querySelector('h2')?.textContent).toContain('Reportar comentario');
      await elegir(motivo(), 'OFENSIVO');
      await enviar(formReporte());
      expect(apis.moderacion.reportar).toHaveBeenCalledWith(
        jasmine.objectContaining({ tipoContenido: 'COMENTARIO', contenidoId: 21, motivo: 'OFENSIVO' }),
      );
    });

    it('avisa el error de ms-moderacion (por ejemplo, reporte repetido) y cierra el modal', async () => {
      apis.moderacion.reportar.and.returnValue(errorHttp(409, 'Ya reportaste este contenido'));
      await clic(botonCon(articulo(), 'Reportar'));
      await elegir(motivo(), 'SPAM');
      await enviar(formReporte());
      expect(avisos.error).toHaveBeenCalledWith('Ya reportaste este contenido');
      expect(modal()).toBeNull();
    });

    it('enviarReporte() sin un contenido elegido no hace nada', async () => {
      await fixture.componentInstance.enviarReporte();
      expect(apis.moderacion.reportar).not.toHaveBeenCalled();
      expect(avisos.exito).not.toHaveBeenCalled();
    });

    it('Cancelar y la X cierran el modal sin reportar', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      await clic(botonCon(modal()!, 'Cancelar'));
      expect(modal()).toBeNull();
      await clic(botonCon(articulo(), 'Reportar'));
      await clic($('.modal .btn-close'));
      expect(modal()).toBeNull();
      expect(apis.moderacion.reportar).not.toHaveBeenCalled();
    });

    it('al volver a abrir el modal se limpia el motivo anterior', async () => {
      await clic(botonCon(articulo(), 'Reportar'));
      await elegir(motivo(), 'ACOSO');
      await clic(botonCon(modal()!, 'Cancelar'));
      await clic(botonCon(articulo(), 'Reportar'));
      expect(motivo()!.value).toBe('');
    });
  });

  // ===== Banear (ADMIN) =====

  describe('banear como ADMIN', () => {
    const motivoBaneo = () => $<HTMLTextAreaElement>('#motivoBaneo');
    const formBaneo = () => $<HTMLFormElement>('.modal form');

    beforeEach(async () => abrir(ADMIN()));

    it('abre el modal de baneo del tema', async () => {
      await clic(botonCon(articulo(), 'Banear'));
      expect(modal()?.querySelector('h2')?.textContent).toContain('Banear tema');
      expect(modal()?.textContent).toContain(TEMA_ANGULAR().titulo);
    });

    it('no banea sin motivo', async () => {
      await clic(botonCon(articulo(), 'Banear'));
      await enviar(formBaneo());
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(motivoBaneo()!.classList).toContain('is-invalid');
      expect(modal()?.textContent).toContain('El motivo es obligatorio');
    });

    it('exige un motivo de al menos 10 caracteres que no sea solo espacios', async () => {
      await clic(botonCon(articulo(), 'Banear'));
      await escribir(motivoBaneo(), 'Spam');
      expect(modal()?.textContent).toContain('Mínimo 10 caracteres');
      await enviar(formBaneo());
      await escribir(motivoBaneo(), ' '.repeat(12));
      expect(modal()?.textContent).toContain('El motivo no puede tener solo espacios');
      await enviar(formBaneo());
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
    });

    it('banea el tema, avisa los reportes resueltos y muestra que fue removido', async () => {
      await clic(botonCon(articulo(), 'Banear'));
      await escribir(motivoBaneo(), '  Spam: publicidad engañosa  ');
      await enviar(formBaneo());
      expect(apis.moderacion.banear).toHaveBeenCalledWith('TEMA', 1, 'Spam: publicidad engañosa');
      expect(modal()).toBeNull();
      expect(avisos.exito).toHaveBeenCalledWith('Tema baneado (1 reportes resueltos)');
      expect($('article')).toBeNull();
      expect($('h1')?.textContent).toContain('Este tema fue removido por moderación');
      expect(el.textContent).toContain('El tema fue removido por moderación: Spam: publicidad engañosa');
    });

    it('banea un comentario y lo quita de la lista', async () => {
      await clic(botonCon(comentario('mati.gamer'), 'Banear'));
      expect(modal()?.querySelector('h2')?.textContent).toContain('Banear comentario');
      await escribir(motivoBaneo(), 'Lenguaje ofensivo hacia otros');
      await enviar(formBaneo());
      expect(apis.moderacion.banear).toHaveBeenCalledWith('COMENTARIO', 20, 'Lenguaje ofensivo hacia otros');
      expect(avisos.exito).toHaveBeenCalledWith('Comentario baneado (1 reportes resueltos)');
      expect(comentarios().length).toBe(1);
      expect(articulo().textContent).toContain('2 comentarios');
    });

    it('avisa el error de ms-moderacion y mantiene el tema', async () => {
      apis.moderacion.banear.and.returnValue(errorHttp(409, 'El contenido ya está baneado'));
      await clic(botonCon(articulo(), 'Banear'));
      await escribir(motivoBaneo(), 'Spam: publicidad engañosa');
      await enviar(formBaneo());
      expect(avisos.error).toHaveBeenCalledWith('El contenido ya está baneado');
      expect(modal()).toBeNull();
      expect($('article')).not.toBeNull();
    });

    it('banear() sin un contenido elegido no hace nada', async () => {
      await fixture.componentInstance.banear();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
      expect(avisos.exito).not.toHaveBeenCalled();
    });

    it('Cancelar y la X cierran el modal sin banear', async () => {
      await clic(botonCon(articulo(), 'Banear'));
      await clic(botonCon(modal()!, 'Cancelar'));
      expect(modal()).toBeNull();
      await clic(botonCon(articulo(), 'Banear'));
      await clic($('.modal .btn-close'));
      expect(modal()).toBeNull();
      expect(apis.moderacion.banear).not.toHaveBeenCalled();
    });
  });
});
