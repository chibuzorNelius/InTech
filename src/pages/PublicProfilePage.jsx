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
    (a) => a.verification_source === 'admin_verified' || a.verification_source === 'intech_booking' || a.verification_source === 'checkin_confirmed'
  ).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
        <div className="w-20 h-20 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 overflow-hidden">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt={profile.display_name} className="w-full h-full object-cover" />
          ) : (
            <User className="w-8 h-8 text-blue-400" />
          )}
        </div>
        <div className="space-y-3 flex-1">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {profile.display_name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
              <span className="font-mono">@{profile.username}</span>
              {profile.location && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {profile.location}
                  </span>
                </>
              )}
              <span>·</span>
              <span>Member since {formatShortDate(profile.created_at)}</span>
            </div>
          </div>

          {profile.bio && <p className="text-sm text-slate-700 leading-relaxed">{profile.bio}</p>}

          {Array.isArray(profile.skills) && profile.skills.length > 0 && (
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Skills:</span> {profile.skills.join(' · ')}
            </div>
          )}

          {Array.isArray(profile.interests) && profile.interests.length > 0 && (
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Interests:</span>{' '}
              {profile.interests.join(' · ')}
            </div>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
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
                  <div className="space-y-1">
                    <Link
                      to={`/events/${item.events?.id}`}
                      className="font-display font-semibold text-slate-900 hover:text-blue-600"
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
                      {isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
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
  );
}
