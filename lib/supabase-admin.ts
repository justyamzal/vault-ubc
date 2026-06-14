// lib/supabase-admin.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
// Gunakan SERVICE_ROLE_KEY, BUKAN ANON_KEY
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Client ini memiliki hak akses penuh (bypass RLS) khusus untuk backend
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)