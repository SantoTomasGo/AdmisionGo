import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configurado = Boolean(url && anon);
export const supabase = configurado
  ? createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

// Lanza el error de Supabase para manejarlo en un solo lugar.
export async function q(promesa) {
  const { data, error } = await promesa;
  if (error) throw new Error(error.message);
  return data;
}
