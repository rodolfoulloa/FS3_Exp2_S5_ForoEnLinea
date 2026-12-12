# Changelog

Cambios relevantes del proyecto. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones usan [versionado semántico](https://semver.org/lang/es/).

## [3.0.0] - 2026-12-11 · Semana 9: Evaluación Final Transversal

### Agregado
- **Pruebas del backend con cobertura sobre el 80 % en SonarQube:** 315 pruebas (ms-usuarios 121, ms-foro 105 y ms-moderacion 89) con Mockito, `@WebMvcTest` y `MockRestServiceServer`, sin Oracle ni red. Cobertura en SonarQube: 97,4 %, 98,5 % y 98,6 %.
- `jacoco-maven-plugin` en los 3 microservicios: reporte en `target/site/jacoco` y umbral de 80 % de líneas en `mvn verify`.
- Propiedades de SonarQube (`sonar.projectKey`, `sonar.coverage.jacoco.xmlReportPaths`) en cada `pom.xml`: proyectos `agora-ms-usuarios`, `agora-ms-foro` y `agora-ms-moderacion`.
- **Arquetipo 1.2.0:** el proyecto generado trae JaCoCo y las propiedades de SonarQube.

### Corregido
- ms-usuarios: un ADMIN inactivo ya no bloquea el cambio de rol, la desactivación ni la eliminación de otro ADMIN (la regla del último administrador solo protege al último **activo**).
- ms-usuarios: el filtro por rol con texto de búsqueda ignora los espacios, igual que el filtro por rol solo.
- ms-usuarios: las contraseñas de los usuarios semilla salen de `application.properties` (`CLAVE_DEMO_ADMIN`, `CLAVE_DEMO_USUARIO`) en vez de estar escritas en el código (SonarQube S6437).

### Cambiado
- **Despliegue en la nube con la versión 3.0.0:** imágenes publicadas en Docker Hub y ejecutadas en ulloa.cc. El frontend en https://agora.ulloa.cc consume las APIs públicas de los 3 microservicios (`URL_USUARIOS`, `URL_FORO` y `URL_MODERACION` en el `.env` del servidor).

## [2.0.2] - 2026-12-08

### Corregido
- `scripts/iniciar-local.ps1` fallaba al arrancar los microservicios con `ORA-12261` ("Invalid character"): la URL JDBC no acepta la ruta del wallet con barras invertidas. Ahora `TNS_ADMIN` se entrega con barras normales.
- Las ventanas que abre el script usan `-ExecutionPolicy Bypass` y `npm.cmd`, así funcionan aunque Windows bloquee los `.ps1`. El comando de cada ventana va con `-EncodedCommand`, para que los caracteres especiales de la contraseña no lo rompan.

### Agregado
- `scripts/iniciar-local.cmd`: lanzador que se puede ejecutar con doble clic, sin depender de la política de ejecución.

## [2.0.1] - 2026-12-08

### Corregido
- README y CHANGELOG: el frontend tiene 39 archivos de pruebas (no 43); las 496 pruebas no cambian.

## [2.0.0] - 2026-12-08 · Semana 8: "Presentando el desarrollo Full Stack Final"

### Cambiado
- **El frontend consume los 3 microservicios mediante sus APIs** (ruptura de compatibilidad: ya no funciona sin el backend).
  - `api/`: `UsuariosApi`, `ForoApi` y `ModeracionApi` (HttpClient, un método por endpoint), interceptor que agrega `X-Usuario-Id` y traducción de los errores del `ErrorResponse`.
  - Facades asíncronos que guardan los datos en signals con arreglos; las 13 pantallas cargan sus datos desde los microservicios.
  - URL de cada microservicio configurable al arrancar (`public/config.js`; en Docker, `USUARIOS_URL`, `FORO_URL` y `MODERACION_URL`).
  - Se eliminan los repositorios en memoria y los datos fijos de la semana 5.
- **Pruebas del frontend con Karma + Jasmine** en lugar de Vitest: 496 pruebas en 39 archivos, umbral mínimo de 80 % y cobertura de 100 % de líneas.
- Los 3 microservicios y la plantilla del arquetipo limitan el pool de conexiones a `DB_POOL_MAX` (3 por defecto).

### Agregado
- **Integración con SonarQube** (`frontend/sonar-project.properties`, `npm run sonar`, `karma-sonar-reporter.js`): 99,0 % de cobertura, 496 pruebas, Quality Gate aprobado y 0 bugs, vulnerabilidades y code smells.
- `scripts/iniciar-local.ps1`: levanta los 3 microservicios y el frontend en local, sin Docker.
- ms-foro: el autor puede listar sus propios temas baneados (`GET /temas?autorId=X&estado=BANEADO`). 2 pruebas nuevas.
- README: tabla de cumplimiento de la pauta de la semana 8, comunicación de cada pantalla con los microservicios, pruebas y cobertura, y evidencias.

### Corregido
- Usuarios: el rol y el estado vuelven a su valor si ms-usuarios rechaza el cambio; la búsqueda por email no distingue mayúsculas.
- Panel: avisa si ms-foro no responde.
- Detalle del tema: un comentario no aparece en otro tema si el usuario cambió de tema mientras se publicaba.

## [1.1.0] - 2026-11-23

### Cambiado
- Despliegue en la nube en un servidor propio con Docker, publicado con Cloudflare Tunnel en `https://agora.ulloa.cc` y `agora-usuarios`, `agora-foro` y `agora-moderacion.ulloa.cc`. Reemplaza a Play with Docker, dado de baja el 1 de marzo de 2026.
- `docker-compose.cloud.yml`: dirección y puertos configurables por `.env` (`BIND`, `PUERTO_*`) y límites de memoria.
- Guía de despliegue, README y entorno de Postman **Ágora · Nube** con las URLs públicas. Las 3 colecciones pasan contra la nube: 111 solicitudes y 189 aserciones.

### Corregido
- Los 3 microservicios copaban las ~30 sesiones de la base Oracle Always Free (pool de Hikari de 10 conexiones cada uno). Ambos compose limitan el pool a 3 conexiones por microservicio.

### Eliminado
- El guion del video sale del repositorio: es material de apoyo y no forma parte de la entrega.

## [1.0.1] - 2026-11-21

### Corregido
- `scripts/publicar-imagenes.ps1` fallaba en Windows PowerShell 5.1: el progreso que Docker escribe en stderr se trataba como error. Ahora los errores se detectan con `$LASTEXITCODE`.

### Cambiado
- Imágenes publicadas en Docker Hub (`rodolfoulloa/agora-*`, etiquetas `1.0.0` y `latest`). La guía de despliegue, el guion y `.env.example` usan ese usuario.

## [1.0.0] - 2026-11-21 · Entrega de la semana 5

### Agregado
- **Arquetipo `microservicio-arquetipo` 1.1.0** (a partir de la 1.0.0 de la semana 4):
  - Parámetro `puerto`, CORS configurable y excepciones 403, 409, 400 y 503.
  - `GET /actuator/health` y una colección Postman generada.
  - `notificar()` protegido, para que los servicios publiquen eventos propios.
  - La prueba de integración ahora ejecuta 21 pruebas.
- **ms-usuarios** (8081), generado con el arquetipo:
  - Registro, login con email o alias y recuperación de contraseña con un código de 6 dígitos.
  - Modificación de perfil y cambio de contraseña.
  - Administración de usuarios por rol (crear con rol, cambiar rol, activar/desactivar, eliminar).
  - Contraseña segura de 6 reglas y BCrypt.
  - 55 pruebas y 34 solicitudes Postman.
- **ms-foro** (8082), generado con el arquetipo:
  - 6 categorías, búsqueda con filtros, visualización con conteo de visitas, publicación y edición de temas, y comentarios.
  - Moderación de estado (ACTIVO o BANEADO; un tema baneado responde 410).
  - Cliente REST hacia ms-usuarios.
  - 39 pruebas y 41 solicitudes Postman.
- **ms-moderacion** (8083), generado con el arquetipo:
  - Reportes de contenido.
  - Banear y restaurar temas y comentarios con el patrón Strategy, descartar reportes, historial y resumen.
  - Clientes REST hacia ms-usuarios y ms-foro.
  - 30 pruebas y 36 solicitudes Postman.
- **Frontend Angular 22.3 + Bootstrap 5.3** con la marca "Ágora" (logo SVG, paleta y tipografías):
  - 4 pantallas de acceso y 13 internas, con validaciones.
  - Roles USUARIO y ADMIN con guards.
  - Datos en arreglos con repositorios en memoria, facades y signals.
  - Responsive en 3 tamaños.
  - 34 pruebas Vitest.
- Scripts SQL de Oracle para las 7 tablas `FORO_*` con datos de prueba.
- Docker:
  - Dockerfile por componente y `docker-compose.yml`.
  - `docker-compose.cloud.yml` con las imágenes de Docker Hub y el script de publicación.
  - Guía de despliegue en Play with Docker.
- Entornos de Postman local y nube, guion del video y README con evidencias.

[2.0.2]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/compare/v1.1.0...v2.0.0
[1.1.0]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/rodolfoulloa/FS3_Exp2_S5_ForoEnLinea/releases/tag/v1.0.0
