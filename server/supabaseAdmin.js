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

export async function ensureUserProfile(supabaseAdmin, authUser) {
  if (!supabaseAdmin || !authUser?.id) return null;

  const { data: existing } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, username, role, account_status')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing) {
    return existing;
  }

  const rawName =
    authUser.user_metadata?.display_name ||
    (authUser.email ? authUser.email.split('@')[0] : '') ||
    'InTech Member';
  const displayName = String(rawName).trim() || 'InTech Member';
  const baseSlug =
    displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'member';
  const username = `${baseSlug.slice(0, 32)}-${String(authUser.id).slice(0, 6)}`;

  const { error: upsertErr } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: authUser.id,
        display_name: displayName,
        username,
        role: 'user',
        account_status: 'active',
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );

  if (upsertErr) {
    // Retry once with random suffix if username uniqueness collided
    const fallbackUsername = `member-${String(authUser.id).slice(0, 8)}-${Date.now().toString(36).slice(-4)}`;
    await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          id: authUser.id,
          display_name: displayName,
          username: fallbackUsername,
          role: 'user',
          account_status: 'active',
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
  }

  const { data: created } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, username, role, account_status')
    .eq('id', authUser.id)
    .maybeSingle();

  return created || null;
}

export async function authenticateRequest(req, res, next) {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    console.error('[server] Supabase admin client unavailable: check SUPABASE_URL and SUPABASE_SECRET_KEY.');
    return res.status(503).json({
      error: 'Service is temporarily unavailable. Please try again shortly.',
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

  const profile = await ensureUserProfile(supabaseAdmin, userData.user);
  if (!profile) {
    return res.status(403).json({ error: 'User profile record could not be initialized.' });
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
