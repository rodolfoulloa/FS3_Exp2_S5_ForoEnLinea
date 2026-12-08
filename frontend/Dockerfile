# ===== Etapa 1: compilar la aplicación Angular =====
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ===== Etapa 2: servir los archivos estáticos con nginx =====
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
# Al arrancar escribe config.js con USUARIOS_URL, FORO_URL y MODERACION_URL
COPY docker/40-config-apis.sh /docker-entrypoint.d/40-config-apis.sh
RUN sed -i 's/$//' /docker-entrypoint.d/40-config-apis.sh && chmod +x /docker-entrypoint.d/40-config-apis.sh
ENV USUARIOS_URL="" FORO_URL="" MODERACION_URL=""
EXPOSE 80
