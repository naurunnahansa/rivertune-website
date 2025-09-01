import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

// Only throw error if we're not on the landing page or admin dashboard
if (!supabaseUrl || !supabaseAnonKey) {
  const path = window.location.pathname;
  if (path !== '/' && path !== '/admin' && !supabaseUrl.includes('placeholder')) {
    console.warn('Missing Supabase environment variables - authentication features disabled');
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);