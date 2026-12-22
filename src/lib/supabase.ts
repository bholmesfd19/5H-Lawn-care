import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export function createOwnerSupabaseClient(getToken: () => Promise<string | null>) {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error('Supabase environment variables are missing. Check your .env file.')
  }

  return createClient(supabaseUrl, supabasePublishableKey, {
    accessToken: getToken,
  })
}
