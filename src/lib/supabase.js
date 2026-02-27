import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export async function supabaseWithAuth(getToken) {
  const token = await getToken({ template: 'supabase' })
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: 'Bearer ' + token } }
  })
}