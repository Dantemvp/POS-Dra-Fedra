"use server";
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { usuarioAccesoValido } from '@/lib/usuario-acceso';

export async function iniciarSesion(entrada: string, password: string) {
  const error = 'Usuario o contraseña incorrectos.';
  const login = entrada.trim().toLowerCase();
  if (!login || login.length > 254 || !password || password.length > 1024) return { ok: false, error };
  try {
    let email = login;
    if (!login.includes('@')) {
      if (!usuarioAccesoValido(login)) return { ok: false, error };
      const admin = createAdminClient();
      const { data } = await admin.from('usuarios').select('email').eq('usuario',login).eq('activo',true).maybeSingle();
      // La contraseña siempre la verifica Auth; el alias no autentica por sí solo.
      email = data?.email ?? `${login}@usuarios.fedra.invalid`;
    }
    const db = await createClient();
    const r = await db.auth.signInWithPassword({ email, password });
    if (r.error || !r.data.user) return { ok: false, error };
    const { data: perfil } = await db.from('usuarios').select('activo').eq('auth_uid',r.data.user.id).single();
    if (!perfil?.activo) { await db.auth.signOut(); return { ok: false, error }; }
    return { ok: true };
  } catch { return { ok: false, error: 'No se pudo iniciar sesión. Intenta de nuevo.' }; }
}
