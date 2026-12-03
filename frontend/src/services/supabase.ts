/**
 * HuellApp · Cliente público de Supabase.
 *
 * RESPONSABILIDADES
 * ------------------------------------------------------------
 * - Crear el cliente del navegador con la configuración pública del entorno.
 *
 * ESTADO ACTUAL
 * ------------------------------------------------------------
 * - Instancia compartida para los flujos de Supabase Auth.
 *
 * SECURITY
 * ------------------------------------------------------------
 * Solo admite configuración pública del navegador. Las claves secretas y de
 * servicio de Supabase nunca deben incorporarse al bundle del frontend.
 */
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY.',
  )
}

// Supabase puede usar la URL principal si el destino del correo no está autorizado.
// Conservamos el fragmento hasta que el SDK valide la sesión y retire los tokens.
const { pathname, search, hash } = window.location
const callback = new URLSearchParams(hash.slice(1))
const callbackType = callback.get('type')
const passwordPath = callbackType === 'invite'
  ? '/establecer-password'
  : callbackType === 'recovery' ? '/restablecer-password' : null

if (passwordPath && pathname !== passwordPath && callback.has('access_token')) {
  window.history.replaceState(window.history.state, '', `${passwordPath}${search}${hash}`)
}

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
)
