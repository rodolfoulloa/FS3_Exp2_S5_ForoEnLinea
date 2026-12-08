import { HttpErrorResponse } from '@angular/common/http';
import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ForoApi } from '../app/api/foro.api';
import { ModeracionApi } from '../app/api/moderacion.api';
import { SesionStore } from '../app/api/sesion-store';
import { UsuariosApi } from '../app/api/usuarios.api';
import { Usuario } from '../app/models/modelos';
import {
  ACCIONES,
  CATEGORIAS,
  COMENTARIOS,
  COMENTARIO_BANEADO,
  REPORTES,
  RESUMEN,
  TEMA_ANGULAR,
  TEMA_BANEADO,
  TEMA_RPG,
  TEMA_SPRING,
  USUARIO,
  ADMIN,
  OTRO_USUARIO,
} from './datos';

/*
 * Dobles de prueba de las 3 APIs (ms-usuarios, ms-foro y ms-moderacion).
 * Cada método es un espía de Jasmine que por defecto responde con los datos
 * de testing/datos.ts. Una prueba cambia la respuesta con, por ejemplo:
 *   apis.foro.publicar.and.returnValue(of(tema))
 *   apis.foro.publicar.and.returnValue(errorHttp(400, 'Datos inválidos'))
 * Así los facades y las vistas se prueban con su lógica real, sin HTTP.
 */

type Espias<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? jasmine.Spy<T[K]> : T[K] };

/** Respuesta de error con el formato ErrorResponse de los microservicios. */
export function errorHttp(status: number, error = 'Error', detalle?: Record<string, string>): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: { status, error, detalle } }));
}

function espia<T>(nombre: string, valor: () => T): jasmine.Spy {
  return jasmine.createSpy(nombre).and.callFake(() => of(valor()));
}

export function usuariosApiFalsa(): Espias<UsuariosApi> {
  return {
    login: espia('login', () => ({ mensaje: 'Bienvenido/a', usuario: USUARIO() })),
    registrar: espia('registrar', () => ({ ...USUARIO(), id: 30, alias: 'ana.demo' })),
    recuperar: espia('recuperar', () => ({ mensaje: 'Si el email está registrado, enviamos un código', codigoSimulado: '123456' })),
    restablecer: espia('restablecer', () => ({ mensaje: 'Contraseña actualizada' })),
    obtener: espia('obtener', () => USUARIO()),
    listar: espia('listar', () => [ADMIN(), USUARIO(), OTRO_USUARIO()]),
    actualizar: espia('actualizar', () => USUARIO()),
    cambiarPassword: espia('cambiarPassword', () => ({ mensaje: 'Contraseña actualizada' })),
    cambiarRol: espia('cambiarRol', () => ({ ...OTRO_USUARIO(), rol: 'ADMIN' })),
    cambiarEstado: espia('cambiarEstado', () => ({ ...OTRO_USUARIO(), activo: false })),
    eliminar: espia('eliminar', () => undefined),
  } as unknown as Espias<UsuariosApi>;
}

export function foroApiFalsa(): Espias<ForoApi> {
  return {
    categorias: espia('categorias', CATEGORIAS),
    // Como ms-foro: con estado=BANEADO devuelve los baneados; si no, los activos
    temas: jasmine
      .createSpy('temas')
      .and.callFake((filtros?: { estado?: string }) =>
        of(filtros?.estado === 'BANEADO' ? [TEMA_BANEADO()] : [TEMA_ANGULAR(), TEMA_SPRING(), TEMA_RPG()]),
      ),
    verTema: espia('verTema', TEMA_ANGULAR),
    obtenerTema: espia('obtenerTema', TEMA_ANGULAR),
    publicar: espia('publicar', () => ({ ...TEMA_ANGULAR(), id: 40, comentarios: 0 })),
    editarTema: espia('editarTema', TEMA_ANGULAR),
    eliminarTema: espia('eliminarTema', () => undefined),
    comentarios: espia('comentarios', COMENTARIOS),
    comentar: espia('comentar', () => ({ ...COMENTARIOS()[1], id: 50, contenido: 'Nuevo comentario' })),
    editarComentario: espia('editarComentario', () => ({ ...COMENTARIOS()[1], contenido: 'Comentario editado' })),
    eliminarComentario: espia('eliminarComentario', () => undefined),
    comentariosBaneados: espia('comentariosBaneados', () => [COMENTARIO_BANEADO()]),
  } as unknown as Espias<ForoApi>;
}

export function moderacionApiFalsa(): Espias<ModeracionApi> {
  return {
    reportar: espia('reportar', () => ({ ...REPORTES()[0], id: 60 })),
    reportes: espia('reportes', REPORTES),
    descartar: espia('descartar', () => ({ ...REPORTES()[0], estado: 'DESCARTADO' })),
    banear: espia('banear', () => ({ ...ACCIONES()[0], id: 70, reportesResueltos: 1 })),
    restaurar: espia('restaurar', () => ({ ...ACCIONES()[1], id: 71 })),
    acciones: espia('acciones', ACCIONES),
    resumen: espia('resumen', RESUMEN),
  } as unknown as Espias<ModeracionApi>;
}

/** Las 3 APIs falsas juntas, más los providers para TestBed. */
export interface ApisFalsas {
  usuarios: Espias<UsuariosApi>;
  foro: Espias<ForoApi>;
  moderacion: Espias<ModeracionApi>;
  providers: Provider[];
}

export function crearApisFalsas(): ApisFalsas {
  const usuarios = usuariosApiFalsa();
  const foro = foroApiFalsa();
  const moderacion = moderacionApiFalsa();
  return {
    usuarios,
    foro,
    moderacion,
    providers: [
      { provide: UsuariosApi, useValue: usuarios },
      { provide: ForoApi, useValue: foro },
      { provide: ModeracionApi, useValue: moderacion },
    ],
  };
}

/** Inicia sesión directamente en el SesionStore (sin pasar por el login). */
export function conectarComo(usuario: Usuario | null): void {
  TestBed.inject(SesionStore).guardar(usuario);
}

