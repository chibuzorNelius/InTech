import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { clearGuestBudget, getGuestBudget } from '../lib/formatters.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedEventIds, setSavedEventIds] = useState([]);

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

      await mergeGuestBudgetIntoAccount(authUser.id);

      const [{ data: profileData }, { data: savedData }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
        supabase.from('saved_events').select('event_id').eq('user_id', authUser.id),
      ]);

      setProfile(profileData || null);
      setSavedEventIds((savedData || []).map((row) => row.event_id));
    },
    [mergeGuestBudgetIntoAccount]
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
    if (!supabase) throw new Error('Supabase is not configured.');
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
    if (!supabase) throw new Error('Supabase is not configured.');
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
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    if (error) throw error;
  };

  const toggleSaveEvent = async (eventId) => {
    if (!user || !supabase) {
      const current = getGuestBudget();
      const exists = current.some((i) => i.event_id === eventId);
      const next = exists
        ? current.filter((i) => i.event_id !== eventId)
        : [...current, { event_id: eventId, planning_status: 'interested' }];
      localStorage.setItem('intech_guest_budget_v1', JSON.stringify(next));
      setSavedEventIds(next.map((i) => i.event_id));
      return !exists;
    }

    const isSaved = savedEventIds.includes(eventId);
    if (isSaved) {
      const { error } = await supabase
        .from('saved_events')
        .delete()
        .eq('user_id', user.id)
        .eq('event_id', eventId);
      if (error) throw error;
      setSavedEventIds((prev) => prev.filter((id) => id !== eventId));
      return false;
    }

    const { error } = await supabase.from('saved_events').insert({
      user_id: user.id,
      event_id: eventId,
      planning_status: 'interested',
    });
    if (error) throw error;
    setSavedEventIds((prev) => [...prev, eventId]);
    return true;
  };

  const value = {
    session,
    user,
    profile,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: profile?.role === 'admin' && profile?.account_status === 'active',
    savedEventIds,
    signUp,
    signIn,
    signOut,
    resetPassword,
    refreshProfile,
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
