# Suite crítica de HuellApp

La suite usa Microsoft Edge instalado y http://localhost:5173. Playwright
inicia Vite cuando hace falta. Para los casos autenticados, el backend local
debe estar activo y el frontend debe tener su configuración habitual de API
y Supabase.

## Preparar el entorno

Desde PowerShell, en la raíz del repositorio, crea el archivo local si aún
no existe.

    cd frontend
    if (-not (Test-Path .env.playwright.local)) {
      Copy-Item .env.playwright.example .env.playwright.local
    }

Completa el archivo local con cuentas activas de QA para Directiva, Coordinador
y Monitor. El archivo se ignora en Git. También puedes usar variables de la
terminal. AUT-01 conserva sus variables y su comprobación del rol.

En otra terminal, desde la raíz del repositorio:

    cd backend
    .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload

### Casos que escriben datos

- Usa una base **aislada de QA** y desactiva los envíos de notificaciones a
  destinatarios reales. Activa TEST_QA_WRITES=1 después de comprobar el entorno.
  La suite conserva los registros que crea.
- Usa el nombre completo que muestra HuellApp para TEST_QA_MONITOR_NAME.
  Debe corresponder a la cuenta TEST_MONITOR_EMAIL. El reemplazo
  TEST_QA_REPLACEMENT_NAME debe ser otro monitor activo de QA.
- TEST_QA_DATE es una fecha futura en formato AAAA-MM-DD. Reserva diez días
  consecutivos, con horario de 10:00 a 11:00 libre para ambos monitores.
  Para repetir los casos que crean instancias, usa otro bloque libre o parte
  de una base de QA restaurada. Los nuevos registros llevan el prefijo QA-E2E.
- Para INS-22, TEST_QA_NO_REALIZADA_ID debe identificar una instancia
  **No realizada** de QA con participantes activos y con QA-E2E en el lugar
  o la observación.
- Para ASI-04, TEST_QA_ATTENDANCE_ID debe identificar una instancia de QA con
  QA-E2E en el lugar o la observación, su participación aceptada por el
  monitor de la prueba y la asistencia pendiente. Ejecútala desde el inicio
  hasta 24 horas después del término. Prepara otro registro pendiente para
  repetirla.

## Ejecutar

Desde frontend:

    npx.cmd tsc -p tsconfig.node.json --pretty false
    npx.cmd playwright test --project="Microsoft Edge" --list
    npx.cmd playwright test --project="Microsoft Edge" e2e/auth e2e/roles
    npx.cmd playwright test --project="Microsoft Edge" e2e/colegios e2e/instancias --workers=1
    npx.cmd playwright test --project="Microsoft Edge" e2e/participantes e2e/asistencia e2e/monitor e2e/auditoria --workers=1

Para ejecutar toda la primera etapa en una sola corrida:

    npx.cmd playwright test --project="Microsoft Edge" --workers=1
    npx.cmd playwright show-report

Los casos bloqueados aparecen omitidos con su requisito. El formulario de
acceso y AUT-05 pueden ejecutarse sin credenciales.
