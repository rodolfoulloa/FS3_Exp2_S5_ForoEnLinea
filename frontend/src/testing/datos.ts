import { AccionModeracion, Categoria, Comentario, Reporte, Tema, Usuario } from '../app/models/modelos';
import { ResumenModeracion } from '../app/api/moderacion.api';

/*
 * Datos de prueba con el mismo formato que el JSON de los microservicios.
 * Cada función devuelve una copia nueva, así una prueba no afecta a otra.
 */

export const ADMIN = (): Usuario => ({
  id: 1,
  nombre: 'Camila Rojas',
  alias: 'camila.admin',
  email: 'camila@agora.cl',
  rol: 'ADMIN',
  activo: true,
  biografia: 'Moderadora del foro',
  fechaRegistro: '2026-11-01T10:00:00',
});

export const USUARIO = (): Usuario => ({
  id: 3,
  nombre: 'Valentina Soto',
  alias: 'vale.soto',
  email: 'valentina@correo.cl',
  rol: 'USUARIO',
  activo: true,
  biografia: null,
  fechaRegistro: '2026-11-05T10:00:00',
});

export const OTRO_USUARIO = (): Usuario => ({
  id: 4,
  nombre: 'Matías Herrera',
  alias: 'mati.gamer',
  email: 'matias@correo.cl',
  rol: 'USUARIO',
  activo: true,
  fechaRegistro: '2026-11-06T10:00:00',
});

export const CATEGORIAS = (): Categoria[] => [
  { id: 1, nombre: 'Tecnología', descripcion: 'Programación y hardware', icono: 'cpu', color: '#2F6F5E', temas: 2 },
  { id: 2, nombre: 'Videojuegos', descripcion: 'Consolas y PC', icono: 'controller', color: '#6C4AB6', temas: 1 },
  { id: 5, nombre: 'Música', descripcion: 'Bandas y conciertos', icono: 'music-note-beamed', color: '#2E6DB5', temas: 0 },
];

export const TEMA_ANGULAR = (): Tema => ({
  id: 1,
  titulo: '¿Angular o React para un proyecto nuevo?',
  contenido: 'Estoy por empezar un proyecto full stack con Spring Boot y no me decido.',
  categoriaId: 1,
  categoria: 'Tecnología',
  autorId: 3,
  autorAlias: 'vale.soto',
  estado: 'ACTIVO',
  motivoBaneo: null,
  vistas: 120,
  comentarios: 3,
  fechaCreacion: '2026-11-20T10:00:00',
  fechaActualizacion: null,
});

export const TEMA_RPG = (): Tema => ({
  id: 3,
  titulo: 'Los mejores RPG para jugar este verano',
  contenido: 'Compartan sus juegos de rol favoritos con decisiones que cambian la historia.',
  categoriaId: 2,
  categoria: 'Videojuegos',
  autorId: 4,
  autorAlias: 'mati.gamer',
  estado: 'ACTIVO',
  vistas: 210,
  comentarios: 1,
  fechaCreacion: '2026-11-22T10:00:00',
});

export const TEMA_SPRING = (): Tema => ({
  id: 2,
  titulo: 'Guía rápida: Spring Boot con Oracle Autonomous',
  contenido: 'Paso a paso para conectar Spring Boot a Oracle con el wallet.',
  categoriaId: 1,
  categoria: 'Tecnología',
  autorId: 4,
  autorAlias: 'mati.gamer',
  estado: 'ACTIVO',
  vistas: 50,
  comentarios: 5,
  fechaCreacion: '2026-11-10T10:00:00',
});

export const TEMA_BANEADO = (): Tema => ({
  id: 11,
  titulo: 'GANA DINERO RÁPIDO DESDE CASA',
  contenido: 'Publicidad engañosa con enlaces sospechosos.',
  categoriaId: 1,
  categoria: 'Tecnología',
  autorId: 3,
  autorAlias: 'vale.soto',
  estado: 'BANEADO',
  motivoBaneo: 'Spam: publicidad engañosa',
  vistas: 12,
  comentarios: 0,
  fechaCreacion: '2026-11-15T10:00:00',
});

export const COMENTARIOS = (): Comentario[] => [
  { id: 20, temaId: 1, autorId: 4, autorAlias: 'mati.gamer', contenido: 'Angular trae todo integrado.', estado: 'ACTIVO', fecha: '2026-11-21T09:00:00' },
  { id: 21, temaId: 1, autorId: 3, autorAlias: 'vale.soto', contenido: 'Gracias por la respuesta.', estado: 'ACTIVO', fecha: '2026-11-21T10:00:00' },
];

export const COMENTARIO_BANEADO = (): Comentario => ({
  id: 16,
  temaId: 4,
  autorId: 6,
  autorAlias: 'tomas.dev',
  contenido: 'Comentario con insultos hacia otro usuario.',
  estado: 'BANEADO',
  motivoBaneo: 'Lenguaje ofensivo',
  fecha: '2026-11-18T10:00:00',
});

export const REPORTES = (): Reporte[] => [
  {
    id: 5,
    tipoContenido: 'TEMA',
    contenidoId: 3,
    resumenContenido: 'Los mejores RPG para jugar este verano',
    motivo: 'OTRO',
    detalle: 'Repite un tema que ya existe',
    reportanteId: 3,
    reportanteAlias: 'vale.soto',
    fecha: '2026-11-25T10:00:00',
    estado: 'PENDIENTE',
  },
  {
    id: 1,
    tipoContenido: 'TEMA',
    contenidoId: 11,
    resumenContenido: 'GANA DINERO RÁPIDO DESDE CASA',
    motivo: 'SPAM',
    reportanteId: 3,
    reportanteAlias: 'vale.soto',
    fecha: '2026-11-15T12:00:00',
    estado: 'RESUELTO',
    resueltoPorAlias: 'camila.admin',
    resolucion: 'Contenido baneado: Spam',
    fechaResolucion: '2026-11-15T13:00:00',
  },
  {
    id: 4,
    tipoContenido: 'COMENTARIO',
    contenidoId: 21,
    resumenContenido: 'Gracias por la respuesta.',
    motivo: 'FUERA_DE_TEMA',
    reportanteId: 4,
    reportanteAlias: 'mati.gamer',
    fecha: '2026-11-21T12:00:00',
    estado: 'DESCARTADO',
    resueltoPorAlias: 'camila.admin',
    resolucion: 'No incumple las normas',
  },
];

export const ACCIONES = (): AccionModeracion[] => [
  {
    id: 1,
    tipoContenido: 'TEMA',
    contenidoId: 11,
    resumenContenido: 'GANA DINERO RÁPIDO DESDE CASA',
    accion: 'BANEAR',
    motivo: 'Spam: publicidad engañosa',
    adminAlias: 'camila.admin',
    reportesResueltos: 2,
    fecha: '2026-11-15T13:00:00',
  },
  {
    id: 2,
    tipoContenido: 'COMENTARIO',
    contenidoId: 16,
    resumenContenido: 'Comentario con insultos hacia otro usuario.',
    accion: 'RESTAURAR',
    motivo: 'Revisado: no incumple las normas',
    adminAlias: 'camila.admin',
    reportesResueltos: 0,
    fecha: '2026-11-20T13:00:00',
  },
];

export const RESUMEN = (): ResumenModeracion => ({
  reportesPendientes: 1,
  reportesResueltos: 4,
  reportesDescartados: 1,
  temasBaneados: 1,
  comentariosBaneados: 1,
  restauraciones: 1,
});
