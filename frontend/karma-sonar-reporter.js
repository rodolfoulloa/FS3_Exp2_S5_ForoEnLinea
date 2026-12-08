// Reporter de Karma que escribe los resultados de las pruebas en el formato
// "Generic Test Execution" de SonarQube (coverage/frontend/sonar-pruebas.xml).
// Con este archivo, SonarQube muestra en el proyecto la cantidad de pruebas
// unitarias, las fallidas y su duración, además de la cobertura (lcov).
//
// Karma no informa en qué archivo está cada prueba, así que el reporter busca
// en los *.spec.ts el describe() de primer nivel de cada resultado.
const fs = require('fs');
const path = require('path');

function buscarSpecs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return buscarSpecs(ruta);
    return e.name.endsWith('.spec.ts') ? [ruta] : [];
  });
}

/** Mapa: nombre del describe() de primer nivel -> archivo .spec.ts (ruta relativa con /). */
function describesPorArchivo(raiz) {
  const mapa = new Map();
  for (const archivo of buscarSpecs(path.join(raiz, 'src'))) {
    const texto = fs.readFileSync(archivo, 'utf8');
    const m = texto.match(/^describe\(\s*(['"`])(.+?)\1/m);
    if (m) mapa.set(m[2], path.relative(raiz, archivo).split(path.sep).join('/'));
  }
  return mapa;
}

const escapar = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function ReporterSonar(baseReporterDecorator, logger) {
  baseReporterDecorator(this);
  const log = logger.create('reporter.sonar');
  // El builder de Angular ejecuta Karma desde una carpeta temporal (dist/test-out),
  // así que la raíz del proyecto es la carpeta de este archivo.
  const raiz = __dirname;
  const destino = path.join(raiz, 'coverage', 'frontend', 'sonar-pruebas.xml');
  const archivos = describesPorArchivo(raiz);
  const resultados = new Map(); // archivo -> [resultado]

  this.onSpecComplete = (_navegador, r) => {
    const archivo = archivos.get(r.suite[0]);
    if (!archivo) {
      log.warn(`No se encontró el archivo de la prueba "${r.suite.join(' > ')}"`);
      return;
    }
    if (!resultados.has(archivo)) resultados.set(archivo, []);
    resultados.get(archivo).push(r);
  };

  this.onRunComplete = () => {
    const lineas = ['<testExecutions version="1">'];
    for (const [archivo, lista] of resultados) {
      lineas.push(`  <file path="${escapar(archivo)}">`);
      for (const r of lista) {
        const nombre = escapar([...r.suite.slice(1), r.description].join(' > '));
        const duracion = Math.round(r.time || 0);
        if (r.skipped) {
          lineas.push(`    <testCase name="${nombre}" duration="${duracion}"><skipped message="omitida"/></testCase>`);
        } else if (!r.success) {
          const detalle = escapar((r.log || []).join('\n'));
          lineas.push(`    <testCase name="${nombre}" duration="${duracion}"><failure message="falló">${detalle}</failure></testCase>`);
        } else {
          lineas.push(`    <testCase name="${nombre}" duration="${duracion}"/>`);
        }
      }
      lineas.push('  </file>');
    }
    lineas.push('</testExecutions>', '');
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, lineas.join('\n'));
    log.info(`Resultados para SonarQube: ${path.relative(raiz, destino)}`);
  };
}

ReporterSonar.$inject = ['baseReporterDecorator', 'logger'];

module.exports = { 'reporter:sonar': ['type', ReporterSonar] };
