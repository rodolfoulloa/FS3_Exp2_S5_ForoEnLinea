/**
 * Configuración de la aplicación: URL de cada microservicio.
 *
 * Se define AL ARRANCAR, no al compilar, así la misma compilación sirve en
 * local y en la nube:
 *  - public/config.js declara `window.__AGORA_CONFIG__ = { usuariosUrl, foroUrl, moderacionUrl }`.
 *    En Docker, el contenedor reescribe ese archivo con las variables
 *    USUARIOS_URL, FORO_URL y MODERACION_URL (docker/40-config-api.sh).
 *  - Si falta una URL (por ejemplo con `ng serve`), se usan los microservicios
 *    locales: http://localhost:8081, :8082 y :8083.
 */
export interface ConfiguracionApis {
  usuariosUrl?: string;
  foroUrl?: string;
  moderacionUrl?: string;
}

export const URLS_LOCALES = {
  usuariosUrl: 'http://localhost:8081',
  foroUrl: 'http://localhost:8082',
  moderacionUrl: 'http://localhost:8083',
} as const;

/** Quita espacios y barras finales; si queda vacía, usa la URL local. */
function normalizar(url: string | undefined, porDefecto: string): string {
  let valor = url?.trim() ?? '';
  while (valor.endsWith('/')) {
    valor = valor.slice(0, -1);
  }
  return valor || porDefecto;
}

/** Combina la configuración recibida con las URLs locales por defecto. */
export function resolverApis(config?: ConfiguracionApis | null): Required<ConfiguracionApis> {
  return {
    usuariosUrl: normalizar(config?.usuariosUrl, URLS_LOCALES.usuariosUrl),
    foroUrl: normalizar(config?.foroUrl, URLS_LOCALES.foroUrl),
    moderacionUrl: normalizar(config?.moderacionUrl, URLS_LOCALES.moderacionUrl),
  };
}

declare global {
  interface Window {
    __AGORA_CONFIG__?: ConfiguracionApis;
  }
}

export const environment = {
  apis: resolverApis(typeof window === 'undefined' ? undefined : window.__AGORA_CONFIG__),
};
