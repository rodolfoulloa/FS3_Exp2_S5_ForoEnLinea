import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FiltrosTemas } from '../../api/foro.api';
import { ForoFacade } from '../../facades/foro.facade';
import { ApisFalsas, conectarComo, crearApisFalsas } from '../../../testing/apis-falsas';
import { TEMA_ANGULAR, TEMA_BANEADO, USUARIO } from '../../../testing/datos';
import { MisTemas } from './mis-temas';

describe('MisTemas (temas del usuario conectado)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<MisTemas>;
  let el: HTMLElement;

  async function abrir(): Promise<void> {
    fixture = TestBed.createComponent(MisTemas);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  const tarjetas = () => Array.from(el.querySelectorAll<HTMLElement>('.row .card:not(.vacio)'));

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    // Activos con GET /temas?autorId=3 y baneados con GET /temas?autorId=3&estado=BANEADO
    apis.foro.temas.and.callFake((filtros: FiltrosTemas = {}) => {
      if (filtros.autorId == null) return of([TEMA_ANGULAR()]);
      return of(filtros.estado === 'BANEADO' ? [TEMA_BANEADO()] : [TEMA_ANGULAR()]);
    });
    await TestBed.configureTestingModule({
      imports: [MisTemas],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    conectarComo(USUARIO());
  });

  afterEach(() => sessionStorage.clear());

  it('pide a ms-foro los temas activos y baneados del usuario, y las categorías', async () => {
    await abrir();
    expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3 });
    expect(apis.foro.temas).toHaveBeenCalledWith({ autorId: 3, estado: 'BANEADO' });
    expect(apis.foro.categorias).toHaveBeenCalledTimes(1);
  });

  it('no vuelve a cargar las categorías si ya están en el facade', async () => {
    await TestBed.inject(ForoFacade).cargar();
    apis.foro.categorias.calls.reset();
    await abrir();
    expect(apis.foro.categorias).not.toHaveBeenCalled();
  });

  it('muestra los temas del más reciente al más antiguo con su categoría y estado', async () => {
    await abrir();
    const t = tarjetas();
    expect(t.length).toBe(2);
    expect(t[0].querySelector('h2')?.textContent).toContain(TEMA_ANGULAR().titulo);
    expect(t[0].querySelector('.chip-categoria')?.textContent).toContain('Tecnología');
    expect(t[0].querySelector('app-estado')?.textContent).toContain('Activo');
    expect(t[0].textContent).toContain('120');
    expect(t[1].querySelector('h2')?.textContent).toContain(TEMA_BANEADO().titulo);
    expect(t[1].querySelector('app-estado')?.textContent).toContain('Baneado');
  });

  it('un tema activo tiene enlaces para verlo y editarlo, sin motivo de moderación', async () => {
    await abrir();
    const activo = tarjetas()[0];
    expect(activo.querySelector('a[href="/temas/1"]')?.textContent).toContain('Ver');
    expect(activo.querySelector('a[href="/temas/1/editar"]')?.textContent).toContain('Editar');
    expect(activo.querySelector('.text-danger')).toBeNull();
  });

  it('un tema baneado muestra el motivo y no permite verlo ni editarlo', async () => {
    await abrir();
    const baneado = tarjetas()[1];
    expect(baneado.querySelector('.text-danger')?.textContent).toContain('Moderado: Spam: publicidad engañosa');
    expect(baneado.querySelector('a')).toBeNull();
  });

  it('sin temas propios invita a publicar el primero', async () => {
    apis.foro.temas.and.returnValue(of([]));
    await abrir();
    expect(tarjetas().length).toBe(0);
    expect(el.querySelector('.vacio')?.textContent).toContain('Todavía no publicas temas.');
    expect(el.querySelectorAll('a[href="/temas/nuevo"]').length).toBe(2);
  });

  it('sin sesión no pide temas propios y muestra la lista vacía', async () => {
    conectarComo(null);
    await abrir();
    expect(apis.foro.temas).not.toHaveBeenCalledWith(jasmine.objectContaining({ autorId: jasmine.anything() }));
    expect(el.querySelector('.vacio')).not.toBeNull();
  });
});
