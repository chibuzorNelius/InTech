import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { apiRequest } from '../lib/api.js';
import { clearGuestBudget, getGuestBudget, saveGuestBudget } from '../lib/formatters.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedEventIds, setSavedEventIds] = useState([]);
  const [authError, setAuthError] = useState('');
  const ensureProfileInFlight = useRef(null);

  const ensureProfileExists = useCallback(async (authUser) => {
    if (!supabase || !authUser?.id) return null;

    if (ensureProfileInFlight.current) {
      return ensureProfileInFlight.current;
    }

    const task = (async () => {
      const { data: existing } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (existing) {
        return existing;
      }

      try {
        const res = await apiRequest('/api/auth/ensure-profile', { method: 'POST' });
        if (res?.profile) {
          return res.profile;
        }
      } catch {
        // Fallback: direct client upsert when self-insert RLS policy is active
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

        const { data: inserted } = await supabase
          .from('profiles')
          .upsert(
            {
              id: authUser.id,
              display_name: displayName,
              username,
              role: 'user',
              account_status: 'active',
            },
            { onConflict: 'id' }
          )
          .select('*')
          .maybeSingle();

        if (inserted) return inserted;
      }

      return null;
    })();

    ensureProfileInFlight.current = task;
    try {
      return await task;
    } finally {
      ensureProfileInFlight.current = null;
    }
  }, []);

  const mergeGuestBudgetIntoAccount = useCallback(async (userId) => {
    if (!supabase || !userId) return;
    const guestItems = getGuestBudget();
    if (guestItems.length === 0) return;

    const rows = guestItems.map((item) => ({
      user_id: userId,
      event_id: item.event_id,
      planning_status: item.planning_status || 'interested',
    }));

    const { error } = await supabase
      .from('saved_events')
      .upsert(rows, { onConflict: 'user_id,event_id', ignoreDuplicates: true });

    if (!error) {
      clearGuestBudget();
    }
  }, []);

  const fetchUserState = useCallback(
    async (authUser) => {
      if (!supabase || !authUser) {
        setProfile(null);
        setSavedEventIds(getGuestBudget().map((i) => i.event_id));
        return;
      }

      const resolvedProfile = await ensureProfileExists(authUser);
      if (resolvedProfile) {
        await mergeGuestBudgetIntoAccount(authUser.id);
      }

      const { data: savedData } = await supabase
        .from('saved_events')
        .select('event_id')
        .eq('user_id', authUser.id);

      setProfile(resolvedProfile || null);
      setSavedEventIds((savedData || []).map((row) => row.event_id));
    },
    [ensureProfileExists, mergeGuestBudgetIntoAccount]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSavedEventIds(getGuestBudget().map((i) => i.event_id));
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);
      await fetchUserState(currentSession?.user || null);
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user || null);
      await fetchUserState(nextSession?.user || null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserState]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchUserState(user);
    }
  }, [user, fetchUserState]);

  const signUp = async ({ email, password, displayName }) => {
    if (!supabase) throw new Error('Account services are temporarily unavailable. Please try again shortly.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: displayName.trim() },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) throw error;
    return data;
  };

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Account services are temporarily unavailable. Please try again shortly.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setSavedEventIds(getGuestBudget().map((i) => i.event_id));
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Account services are temporarily unavailable. Please try again shortly.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    if (error) throw error;
  };

  const toggleSaveEvent = async (eventId) => {
    setAuthError('');
    if (!user || !supabase) {
      const current = getGuestBudget();
      const exists = current.some((i) => i.event_id === eventId);
      const next = exists
        ? current.filter((i) => i.event_id !== eventId)
        : [...current, { event_id: eventId, planning_status: 'interested' }];
      saveGuestBudget(next);
      setSavedEventIds(next.map((i) => i.event_id));
      showToast(exists ? 'Removed from guest budget.' : 'Saved to My Budget.', 'info');
      return !exists;
    }

    try {
      const isSaved = savedEventIds.includes(eventId);
      if (isSaved) {
        const { error } = await supabase
          .from('saved_events')
          .delete()
          .eq('user_id', user.id)
          .eq('event_id', eventId);
        if (error) throw error;
        setSavedEventIds((prev) => prev.filter((id) => id !== eventId));
        showToast('Removed from My Budget.', 'info');
        return false;
      }

      if (!profile) {
        const ensured = await ensureProfileExists(user);
        if (ensured) setProfile(ensured);
      }

      let { error } = await supabase
        .from('saved_events')
        .upsert(
          {
            user_id: user.id,
            event_id: eventId,
            planning_status: 'interested',
          },
          { onConflict: 'user_id,event_id' }
        );

      if (error && error.code === '23503') {
        const ensured = await ensureProfileExists(user);
        if (ensured) {
          setProfile(ensured);
          const retry = await supabase
            .from('saved_events')
            .upsert(
              {
                user_id: user.id,
                event_id: eventId,
                planning_status: 'interested',
              },
              { onConflict: 'user_id,event_id' }
            );
          error = retry.error;
        }
      }

      if (error) throw error;
      setSavedEventIds((prev) => (prev.includes(eventId) ? prev : [...prev, eventId]));
      showToast('Saved to My Budget.', 'success');
      return true;
    } catch (err) {
      const msg = err?.message || 'Unable to update saved event right now.';
      setAuthError(msg);
      showToast(msg, 'error');
      return savedEventIds.includes(eventId);
    }
  };

  const value = {
    session,
    user,
    profile,
    loading,
    authError,
    clearAuthError: () => setAuthError(''),
    isAuthenticated: Boolean(user),
    isAdmin: profile?.role === 'admin' && profile?.account_status === 'active',
    savedEventIds,
    signUp,
    signIn,
    signOut,
    resetPassword,
    refreshProfile,
    ensureProfile: () => ensureProfileExists(user),
    toggleSaveEvent,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
