import { createClient } from '@supabase/supabase-js';

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const secretKey = process.env.SUPABASE_SECRET_KEY || '';
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  return {
    url: url.trim(),
    secretKey: secretKey.trim(),
    publishableKey: publishableKey.trim(),
    isConfigured: Boolean(url.trim() && secretKey.trim()),
    isClientConfigured: Boolean(url.trim() && publishableKey.trim()),
  };
}

let cachedAdminClient = null;
let cachedKeySignature = '';

export function getSupabaseAdmin() {
  const { url, secretKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;
  const sig = `${url}|${secretKey.slice(0, 12)}`;
  if (!cachedAdminClient || cachedKeySignature !== sig) {
    cachedAdminClient = createClient(url, secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedKeySignature = sig;
  }
  return cachedAdminClient;
}

export async function authenticateRequest(req, res, next) {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({
      error: 'Supabase backend is not fully configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.',
    });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !userData?.user) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, username, role, account_status')
    .eq('id', userData.user.id)
    .single();

  if (profileError || !profile) {
    return res.status(403).json({ error: 'User profile record not found.' });
  }

  if (profile.account_status !== 'active') {
    return res.status(403).json({ error: 'Your account is currently suspended.' });
  }

  req.authUser = userData.user;
  req.userProfile = profile;
  req.supabaseAdmin = supabaseAdmin;
  return next();
}

export function requireAdmin(req, res, next) {
  return authenticateRequest(req, res, () => {
    if (req.userProfile?.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator privileges are required.' });
    }
    return next();
  });
}
