import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ProfileSettingsPage({ tab = 'profile' }) {
  const { user, profile, refreshProfile, resetPassword } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [showActivityPublic, setShowActivityPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name || '');
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setLocation(profile.location || '');
    setSkillsText(Array.isArray(profile.skills) ? profile.skills.join(', ') : '');
    setInterestsText(Array.isArray(profile.interests) ? profile.interests.join(', ') : '');
    setAvatarUrl(profile.avatar_url || '');
    setIsPublic(Boolean(profile.is_public));
    setShowActivityPublic(Boolean(profile.show_activity_public));
  }, [profile]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user || !supabase) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Profile photo must be under 3 MB.');
      return;
    }
    setError('');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from('event-media')
      .upload(path, file, { upsert: true });

    if (upErr) {
      setError(upErr.message);
      return;
    }
    const { data } = supabase.storage.from('event-media').getPublicUrl(path);
    setAvatarUrl(data.publicUrl);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      const cleanUsername = username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');

      const { error: updErr } = await supabase
        .from('profiles')
        .update({
          display_name: displayName.trim() || 'InTech Member',
          username: cleanUsername || profile?.username,
          bio: bio.trim(),
          location: location.trim(),
          avatar_url: avatarUrl,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          interests: interestsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          is_public: isPublic,
          show_activity_public: showActivityPublic,
        })
        .eq('id', user.id);

      if (updErr) throw updErr;
      await refreshProfile();
      setSavedMsg('Profile and privacy settings saved.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    setError('');
    try {
      await resetPassword(user.email);
      setSavedMsg('Password reset instructions sent to your email.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-blue-400">
            {tab === 'settings' ? 'Security & Visibility' : 'Builder Identity'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {tab === 'settings' ? 'Account & Privacy Settings' : 'My Technology Profile'}
          </h1>
          <p className="text-sm text-slate-300">
            {tab === 'settings'
              ? 'Control what information appears publicly and manage your account security.'
              : 'Build your biography, skills, and technology interests alongside your event history.'}
          </p>
        </div>

        {isPublic && username && (
          <Link
            to={`/u/${username}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 self-start"
          >
            <span>View Public Profile</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        )}
      </section>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        {tab !== 'settings' && (
          <>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-slate-900 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover object-top" />
                ) : (
                  <span className="font-display font-bold text-blue-400 text-xl">
                    {(displayName || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Avatar</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Public Handle</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Lagos, Nigeria"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Short Biography</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Software engineer exploring distributed systems and African fintech..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="JavaScript, React, PostgreSQL, Python"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Technology Interests (comma-separated)
                </label>
                <input
                  type="text"
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  placeholder="Hackathons, Cloud Native, AI Safety"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </>
        )}

        {/* Privacy Controls */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h2 className="font-display text-base font-bold text-slate-900">
            Public Profile Privacy
          </h2>
          <label className="flex items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="mt-1"
            />
            <span>
              Enable shareable public profile at <code className="font-mono text-xs">/u/{username}</code>
              <span className="block text-xs text-slate-500">
                Your email address and private ticket bookings are never exposed publicly.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={showActivityPublic}
              onChange={(e) => setShowActivityPublic(e.target.checked)}
              className="mt-1"
            />
            <span>Show applications, registrations, and verified attendance on my public profile</span>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {tab === 'settings' ? (
            <button
              type="button"
              onClick={handlePasswordReset}
              className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Send Password Reset Email
            </button>
          ) : (
            <span className="text-xs text-slate-500">Account role: {profile?.role || 'user'}</span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
