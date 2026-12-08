// Configuración de Karma (semana 8): ejecuta las pruebas unitarias con Jasmine en
// Chrome sin interfaz y genera la cobertura con Istanbul (karma-coverage).
// SonarQube lee coverage/frontend/lcov.info (cobertura) y
// coverage/frontend/sonar-pruebas.xml (resultados de cada prueba).
// Ver sonar-project.properties.
module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-coverage'),
      require('./karma-sonar-reporter'), // resultados de las pruebas para SonarQube
    ],
    client: {
      jasmine: {
        random: true, // orden aleatorio: las pruebas no dependen unas de otras
      },
      clearContext: false,
    },
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/frontend'),
      subdir: '.',
      reporters: [
        { type: 'html' }, // coverage/frontend/index.html
        { type: 'lcovonly' }, // coverage/frontend/lcov.info -> SonarQube
        { type: 'text-summary' }, // resumen en la terminal
      ],
      // La entrega exige al menos 80 %: bajo ese umbral, las pruebas fallan
      check: {
        global: { statements: 80, branches: 80, functions: 80, lines: 80 },
      },
    },
    reporters: ['progress', 'coverage', 'sonar'],
    browsers: ['ChromeHeadlessSinSandbox'],
    customLaunchers: {
      ChromeHeadlessSinSandbox: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox'],
      },
    },
    restartOnFileChange: true,
  });
};
