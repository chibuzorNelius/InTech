import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ShieldCheck, User } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { formatEventDateRange, formatShortDate } from '../lib/formatters.js';
import StatusLabel from '../components/StatusLabel.jsx';

export default function PublicProfilePage() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest(`/api/public/profile/${encodeURIComponent(username)}`)
      .then((res) => {
        if (!cancelled) {
          setProfile(res.profile);
          setActivities(res.activities || []);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Public profile not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-slate-900">Profile Unavailable</h1>
        <p className="text-sm text-slate-600">{error || 'This profile is private or does not exist.'}</p>
        <Link to="/events" className="text-sm font-semibold text-blue-600 hover:underline">
          Explore Events
        </Link>
      </div>
    );
  }

  const verifiedCount = activities.filter(
    (a) =>
      a.verification_source === 'admin_verified' ||
      a.verification_source === 'intech_booking' ||
      a.verification_source === 'checkin_confirmed'
  ).length;

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-8rem)]">
      {/* Dark Editorial Profile Banner */}
      <section className="bg-slate-950 text-white border-b border-slate-800 py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row gap-6 items-start">
          <div className="w-20 h-20 rounded-xl bg-slate-900 border border-slate-800 text-white flex items-center justify-center shrink-0 overflow-hidden">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.display_name} className="w-full h-full object-cover object-top" />
            ) : (
              <User className="w-8 h-8 text-blue-400" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-3 flex-1 min-w-0">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white break-words">
                {profile.display_name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                <span className="font-mono text-blue-400">@{profile.username}</span>
                {profile.location && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      {profile.location}
                    </span>
                  </>
                )}
                <span>·</span>
                <span>Member since {formatShortDate(profile.created_at)}</span>
              </div>
            </div>

            {profile.bio && <p className="text-sm text-slate-300 leading-relaxed">{profile.bio}</p>}

            {Array.isArray(profile.skills) && profile.skills.length > 0 && (
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-white">Skills:</span> {profile.skills.join(' · ')}
              </div>
            )}

            {Array.isArray(profile.interests) && profile.interests.length > 0 && (
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-white">Interests:</span>{' '}
                {profile.interests.join(' · ')}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Technology Participation Timeline
            </h2>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {activities.length} public records · {verifiedCount} verified
            </div>
          </div>

          {activities.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {activities.map((item) => {
                const isVerified =
                  item.verification_source === 'admin_verified' ||
                  item.verification_source === 'intech_booking' ||
                  item.verification_source === 'checkin_confirmed';
                return (
                  <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <Link
                        to={`/events/${item.events?.id}`}
                        className="font-display font-bold text-slate-900 hover:text-blue-600 break-words block"
                      >
                        {item.events?.title || 'Technology Event'}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {item.events?.categories?.name || 'Tech'} ·{' '}
                        <span className="font-mono">
                          {formatEventDateRange(item.events?.start_at)}
                        </span>{' '}
                        · {item.events?.location}
                      </div>
                    </div>
                    <div className="flex flex-col sm:items-end gap-1">
                      <StatusLabel status={item.activity_status} />
                      <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                        {isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />}
                        <span>{isVerified ? 'Verified Record' : 'Self-Reported'}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No public participation records shared yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
