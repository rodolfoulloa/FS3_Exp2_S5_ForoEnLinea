# Ágora · Frontend (Angular 22.3)

Aplicación web del Sistema de Foros en Línea. Desde la semana 8 **consume los 3 microservicios** (ms-usuarios, ms-foro y ms-moderacion) mediante sus APIs, y guarda la información en arreglos (signals) de Angular.

```powershell
npm install
npm start          # http://localhost:4200, contra los microservicios en localhost:8081, :8082 y :8083
npm run test:ci    # Karma + Jasmine: 496 pruebas con cobertura (coverage/frontend)
npm run sonar      # análisis en SonarQube (requiere la variable SONAR_TOKEN)
npm run build      # dist/frontend/browser
```

La URL de cada microservicio se define al arrancar en `public/config.js` (en Docker, con `USUARIOS_URL`, `FORO_URL` y `MODERACION_URL`).

Usuarios de prueba: `camila.admin` / `Admin#2025` (ADMIN) y `vale.soto` / `Foro#2025` (USUARIO).

La documentación completa (pantallas, patrones, comunicación con los microservicios, pruebas y cobertura) está en el [README del repositorio](../README.md).
