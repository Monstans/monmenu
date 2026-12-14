import { createClient } from '@supabase/supabase-js'

// Puxa as variáveis de ambiente do seu arquivo .env.local
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string

// Cria e exporta o cliente
export const supabase = createClient(supabaseUrl, supabaseAnonKey)