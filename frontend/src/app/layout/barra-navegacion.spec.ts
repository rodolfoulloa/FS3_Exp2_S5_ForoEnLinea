import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ApisFalsas, conectarComo, crearApisFalsas } from '../../testing/apis-falsas';
import { ADMIN, USUARIO } from '../../testing/datos';
import { SesionStore } from '../api/sesion-store';
import { ForoFacade } from '../facades/foro.facade';
import { Usuario } from '../models/modelos';
import { NotificacionService } from '../services/notificacion.service';
import { BarraNavegacion } from './barra-navegacion';

/** Barra de navegación: menú según el rol, categorías, buscador y cierre de sesión. */
describe('BarraNavegacion (barra superior)', () => {
  let apis: ApisFalsas;
  let fixture: ComponentFixture<BarraNavegacion>;
  let router: Router;
  let elemento: HTMLElement;

  async function crear(usuario: Usuario | null): Promise<void> {
    conectarComo(usuario);
    fixture = TestBed.createComponent(BarraNavegacion);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  }

  const enlaces = () => Array.from(elemento.querySelectorAll('a')).map((a) => a.getAttribute('href'));
  const textoEnlaces = () => Array.from(elemento.querySelectorAll('a')).map((a) => a.textContent?.trim());

  async function buscar(texto: string): Promise<void> {
    const input = elemento.querySelector('input[type="search"]') as HTMLInputElement;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    elemento.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    apis = crearApisFalsas();
    await TestBed.configureTestingModule({
      imports: [BarraNavegacion],
      providers: [provideRouter([]), ...apis.providers],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => sessionStorage.clear());

  describe('visitante sin sesión', () => {
    beforeEach(async () => crear(null));

    it('muestra la marca, Inicio, Normas y los botones de iniciar sesión y registrarse', () => {
      expect(elemento.querySelector('.navbar-brand')?.textContent).toContain('Ágora');
      expect(enlaces()).toEqual(jasmine.arrayContaining(['/', '/normas', '/login', '/registro']));
    });

    it('no muestra Administración, Nuevo tema ni el menú del usuario', () => {
      expect(enlaces()).not.toContain('/admin');
      expect(enlaces()).not.toContain('/temas/nuevo');
      expect(enlaces()).not.toContain('/perfil');
    });

    it('el menú de categorías está vacío hasta que el foro las carga', async () => {
      expect(elemento.querySelectorAll('.dropdown-item').length).toBe(0);

      await TestBed.inject(ForoFacade).cargar();
      await fixture.whenStable();

      const categorias = Array.from(elemento.querySelectorAll('.dropdown-item')) as HTMLAnchorElement[];
      expect(categorias.map((c) => c.textContent?.trim())).toEqual(['Tecnología', 'Videojuegos', 'Música']);
      expect(categorias.map((c) => c.getAttribute('href'))).toEqual(['/categorias/1', '/categorias/2', '/categorias/5']);
      expect(categorias[0].querySelector('i')?.classList).toContain('bi-cpu');
    });
  });

  describe('USUARIO conectado', () => {
    beforeEach(async () => crear(USUARIO()));

    it('muestra su alias, Nuevo tema, Mi perfil y Mis temas, sin opciones de ADMIN', () => {
      expect(elemento.textContent).toContain('vale.soto');
      expect(enlaces()).toEqual(jasmine.arrayContaining(['/temas/nuevo', '/perfil', '/mis-temas']));
      expect(enlaces()).not.toContain('/admin');
      expect(enlaces()).not.toContain('/login');
      expect(elemento.querySelector('.badge.text-bg-warning')).toBeNull();
    });

    it('cerrar sesión borra la sesión, avisa y vuelve al inicio', async () => {
      const salir = Array.from(elemento.querySelectorAll('button')).find((b) => b.textContent?.includes('Cerrar sesión'))!;
      salir.click();
      await fixture.whenStable();

      expect(TestBed.inject(SesionStore).usuario()).toBeNull();
      expect(TestBed.inject(NotificacionService).notificaciones()).toEqual([
        jasmine.objectContaining({ tipo: 'info', mensaje: 'Sesión cerrada. ¡Vuelve pronto!' }),
      ]);
      expect(router.navigate).toHaveBeenCalledWith(['/']);
      expect(enlaces()).toContain('/login');
    });
  });

  describe('ADMIN conectado', () => {
    beforeEach(async () => crear(ADMIN()));

    it('ve el enlace a Administración en el menú y en su desplegable, con la insignia ADMIN', () => {
      expect(enlaces().filter((e) => e === '/admin').length).toBe(2);
      expect(textoEnlaces()).toContain('Administración');
      expect(elemento.querySelector('.badge.text-bg-warning')?.textContent).toContain('ADMIN');
    });
  });

  describe('buscador', () => {
    beforeEach(async () => crear(null));

    it('busca el texto escrito sin espacios sobrantes', async () => {
      await buscar('  angular  ');

      expect(router.navigate).toHaveBeenCalledOnceWith(['/buscar'], { queryParams: { q: 'angular' } });
    });

    it('con el buscador vacío abre la búsqueda sin filtro', async () => {
      await buscar('   ');

      expect(router.navigate).toHaveBeenCalledOnceWith(['/buscar'], { queryParams: { q: null } });
    });
  });
});
