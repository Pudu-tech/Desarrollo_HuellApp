# Node.js 24 satisface los requisitos del lockfile para Vite y Supabase.
FROM node:24-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig*.json ./
COPY public/ ./public/
COPY src/ ./src/

# Vite incorpora estos valores públicos al JavaScript del navegador.
ARG VITE_API_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run build

# La imagen final contiene Nginx y los archivos estáticos compilados.
FROM nginx:1.30-alpine

COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /srv/huellapp/
USER nginx
EXPOSE 8080

# Arranca directamente con la configuración fija y el usuario sin privilegios.
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
