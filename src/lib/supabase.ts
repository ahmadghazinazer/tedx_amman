import { createClient } from '@supabase/supabase-js';

// Get these from Netlify/Vite environment variables
// During development, if they are missing, we provide placeholders so the app doesn't crash.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder-project.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
