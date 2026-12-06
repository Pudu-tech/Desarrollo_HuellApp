# HuellApp con Docker

Docker permite construir y ejecutar HuellApp en un entorno reproducible para desarrollo y QA. Compose administra los dos contenedores locales. El navegador carga la SPA desde Nginx y se comunica con FastAPI y Supabase Auth. FastAPI utiliza el proyecto externo de Supabase para sus operaciones y puede usar Brevo si se configura el correo.

| Componente | URL desde el equipo | Puerto interno |
| --- | --- | --- |
| Frontend React y TypeScript servido por Nginx | `http://localhost:5173` | `8080` |
| API FastAPI servida por Uvicorn | `http://localhost:8000` | `8000` |

Los puertos se publican en IPv4 local (`127.0.0.1`). Usa `http://localhost:5173` como origen del navegador para que coincida con CORS y las redirecciones de autenticación. `VITE_API_URL` debe ser accesible desde ese navegador.

## Antes de empezar

- Ten Docker Desktop iniciado con contenedores Linux, o Docker Engine con el complemento Docker Compose v2.
- Comprueba la instalación con `docker version` y `docker compose version`.
- Usa un proyecto Supabase de desarrollo o QA ya preparado por el equipo. Necesitarás su URL y sus claves publicable y secreta. Usa cuentas y datos de prueba.
- La primera compilación necesita acceso a los registros de imágenes y paquetes. Los contenedores proporcionan Python y Node.js.

## Configurar el entorno

Desde la raíz del repositorio, crea las copias locales si todavía no existen. En PowerShell:

```powershell
Copy-Item .env.example .env.docker
Copy-Item backend/.env.example backend/.env.docker
```

En Bash puedes usar `cp` con los mismos pares de rutas.

| Archivo | Variables que debes configurar |
| --- | --- |
| `.env.docker` | Conserva `VITE_API_URL=http://localhost:8000` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con la URL y la clave publicable de QA. |
| `backend/.env.docker` | Completa `SUPABASE_URL` con la misma URL y `SUPABASE_SECRET_KEY` con la clave secreta de QA. Conserva `APP_ENV=development`, `FRONTEND_URL=http://localhost:5173` y `CORS_ORIGINS=["http://localhost:5173"]`. |

Los valores `VITE_*` se incorporan al JavaScript al construir la imagen. Los secretos del backend se entregan al iniciar el contenedor. Mantén `BREVO_NOTIFICATIONS_ENABLED=false` para esta verificación y deja vacías las credenciales de Brevo, Google Maps y los secretos de notificaciones y cron. La plantilla del backend documenta esas integraciones opcionales.

Para comprobar recuperación de contraseña o invitaciones con cuentas de QA, confirma que el proyecto de QA permite las URL de redirección `http://localhost:5173/restablecer-password` y `http://localhost:5173/establecer-password`. La comprobación básica de la SPA y de salud no requiere enviar correos.

## Construir e iniciar

```powershell
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker ps
```

`config --quiet` valida el modelo de Compose sin imprimirlo. `up --build -d` construye las imágenes e inicia los servicios en segundo plano. `ps` muestra su estado y el resultado de las comprobaciones de salud. Para construir sin iniciar los servicios, usa `docker compose --env-file .env.docker build`.

El backend instala las versiones de `requirements.txt` en Python 3.12. La etapa Node.js 24 compila el frontend con `npm ci` y las versiones de `package-lock.json`. La imagen final de Nginx solo recibe el resultado de la compilación y su configuración. Vuelve a construir el frontend cuando cambie un valor `VITE_*`. Si cambias el archivo de entorno del backend, ejecuta de nuevo `up -d` para aplicar los cambios al contenedor.

## Verificar y detener

1. Abre `http://localhost:5173`. Abre directamente `http://localhost:5173/login` y recarga. Debe aparecer la pantalla de inicio de sesión. También puedes abrir `http://localhost:5173/restablecer-password` para verificar que Nginx entrega la SPA y React gestiona el enlace.
2. Abre `http://localhost:8000/health`. Debe devolver HTTP 200 y `"status":"ok"`. Es la comprobación automática de FastAPI.
3. Con el entorno de QA confirmado, abre `http://localhost:8000/health/supabase`. HTTP 200 confirma que FastAPI pudo consultar Supabase. HTTP 503 indica que la consulta falló. Esta prueba hace una lectura mínima de la tabla `roles`.
4. Consulta los registros si un servicio falla.

```powershell
docker compose --env-file .env.docker logs --tail 100 backend frontend
docker compose --env-file .env.docker down
```

`down` retira los contenedores y la red local de Compose. Supabase sigue funcionando como servicio externo. Compose tampoco ejecuta migraciones ni carga datos.

## Seguridad y alcance frente a Vercel

- Los dos procesos se ejecutan con usuarios sin privilegios. Los contextos de construcción excluyen los archivos de entorno, claves, dependencias locales y cachés. Git ignora las copias locales `.env.docker`.
- Limita el acceso a Docker y a `backend/.env.docker`. Docker puede mostrar el entorno de los contenedores a usuarios con acceso al motor. Usa `config --quiet` si validas con credenciales y evita compartir salidas de inspección o registros sin revisarlos.
- CORS usa el origen declarado en `CORS_ORIGINS`. FastAPI y Supabase conservan sus controles de autenticación y autorización.
- Los archivos de Vercel siguen gestionando ese despliegue. La regla SPA de Vercel tiene su equivalente local en Nginx. Los puertos publicados por Compose son locales y usan HTTP. Un despliegue público requeriría configurar HTTPS, los orígenes y las redirecciones para ese entorno.
- Vercel programa `/internal/notifications/cron` con la expresión `17 8 * * *`. Compose inicia la API, pero no invoca esa ruta periódicamente ni configura webhooks de Supabase. El estado saludable de los contenedores solo cubre las comprobaciones indicadas arriba.
