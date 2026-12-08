import { TestBed } from '@angular/core/testing';
import { USUARIO } from '../../testing/datos';
import { SesionStore } from './sesion-store';

describe('SesionStore (usuario conectado)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('sin sesión guardada empieza sin usuario', () => {
    const store = TestBed.inject(SesionStore);
    expect(store.usuario()).toBeNull();
    expect(store.id()).toBeNull();
  });

  it('guardar() publica el usuario y lo deja en sessionStorage', () => {
    const store = TestBed.inject(SesionStore);
    store.guardar(USUARIO());

    expect(store.id()).toBe(3);
    expect(JSON.parse(sessionStorage.getItem('agora.sesion')!).alias).toBe('vale.soto');
  });

  it('recupera la sesión guardada al recargar la página', () => {
    sessionStorage.setItem('agora.sesion', JSON.stringify(USUARIO()));
    expect(TestBed.inject(SesionStore).usuario()?.alias).toBe('vale.soto');
  });

  it('guardar(null) cierra la sesión y borra el almacenamiento', () => {
    const store = TestBed.inject(SesionStore);
    store.guardar(USUARIO());
    store.guardar(null);

    expect(store.usuario()).toBeNull();
    expect(sessionStorage.getItem('agora.sesion')).toBeNull();
  });

  it('si el almacenamiento tiene datos corruptos, empieza sin usuario', () => {
    sessionStorage.setItem('agora.sesion', '{no es json');
    expect(TestBed.inject(SesionStore).usuario()).toBeNull();
  });

  it('si sessionStorage no está disponible, igual funciona en memoria', () => {
    spyOn(sessionStorage, 'setItem').and.throwError('bloqueado');
    const store = TestBed.inject(SesionStore);

    store.guardar(USUARIO());

    expect(store.usuario()?.alias).toBe('vale.soto');
  });
});
