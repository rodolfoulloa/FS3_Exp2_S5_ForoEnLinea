#!/bin/sh
# Se ejecuta al arrancar el contenedor de nginx (carpeta /docker-entrypoint.d).
# Escribe config.js con la URL pública de cada microservicio, recibida en las
# variables USUARIOS_URL, FORO_URL y MODERACION_URL. Si una viene vacía, el
# frontend usa la URL local (http://localhost:8081, :8082 y :8083).
set -eu
DESTINO=/usr/share/nginx/html/config.js
limpiar() { printf '%s' "${1:-}" | sed 's/["\\]//g'; }
U=$(limpiar "${USUARIOS_URL:-}")
F=$(limpiar "${FORO_URL:-}")
M=$(limpiar "${MODERACION_URL:-}")
printf 'window.__AGORA_CONFIG__ = { usuariosUrl: "%s", foroUrl: "%s", moderacionUrl: "%s" };\n' "$U" "$F" "$M" > "$DESTINO"
echo "[config] usuarios='${U:-local}' foro='${F:-local}' moderacion='${M:-local}'"
