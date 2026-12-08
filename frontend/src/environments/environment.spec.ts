import { URLS_LOCALES, resolverApis } from './environment';

describe('resolverApis (URL de cada microservicio)', () => {
  it('sin configuración usa los microservicios locales', () => {
    expect(resolverApis(undefined)).toEqual(URLS_LOCALES);
    expect(resolverApis(null)).toEqual(URLS_LOCALES);
  });

  it('usa las URLs públicas recibidas en config.js', () => {
    const apis = resolverApis({
      usuariosUrl: 'https://agora-usuarios.ulloa.cc',
      foroUrl: 'https://agora-foro.ulloa.cc',
      moderacionUrl: 'https://agora-moderacion.ulloa.cc',
    });
    expect(apis.foroUrl).toBe('https://agora-foro.ulloa.cc');
  });

  it('quita espacios y barras finales', () => {
    expect(resolverApis({ foroUrl: ' https://agora-foro.ulloa.cc// ' }).foroUrl).toBe('https://agora-foro.ulloa.cc');
  });

  it('una URL vacía o ausente vuelve a la local', () => {
    const apis = resolverApis({ usuariosUrl: '', foroUrl: '   ' });
    expect(apis.usuariosUrl).toBe('http://localhost:8081');
    expect(apis.foroUrl).toBe('http://localhost:8082');
    expect(apis.moderacionUrl).toBe('http://localhost:8083');
  });
});
