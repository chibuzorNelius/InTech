import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatEventDateRange } from '../../lib/formatters.js';
import StatusLabel from '../../components/StatusLabel.jsx';

export default function ActivityPage() {
  const { user } = useAuth();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;
    setLoading(true);
    supabase
      .from('event_activities')
      .select('*, events(id, title, start_at, end_at, location, categories(name))')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .then(({ data, error: qErr }) => {
        if (cancelled) return;
        if (qErr) setError(qErr.message);
        else setActivities(data || []);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const markSelfAttended = async (activity) => {
    try {
      const { data, error: upErr } = await supabase
        .from('event_activities')
        .update({
          activity_status: 'attended',
          verification_source: 'self_reported',
        })
        .eq('id', activity.id)
        .eq('user_id', user.id)
        .select('*, events(id, title, start_at, end_at, location, categories(name))')
        .single();
      if (upErr) throw upErr;
      setActivities((prev) => prev.map((a) => (a.id === activity.id ? data : a)));
    } catch (err) {
      setError(err.message || 'Could not update attendance.');
    }
  };

  const now = new Date();
  const upcoming = activities.filter((a) => {
    const endRef = a.events?.end_at || a.events?.start_at;
    return !endRef || new Date(endRef) >= now;
  });
  const past = activities.filter((a) => {
    const endRef = a.events?.end_at || a.events?.start_at;
    return endRef && new Date(endRef) < now;
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          My Participation Activity
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Track upcoming pursuits separately from historical attendance. Verified attendance is
          distinguished from self-reported records.
        </p>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <div className="space-y-8">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Active &amp; Upcoming Participation ({upcoming.length})
            </h2>
            {upcoming.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {upcoming.map((a) => (
                  <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <Link to={`/events/${a.events?.id}`} className="font-medium text-sm text-slate-900 hover:text-blue-600">
                        {a.events?.title}
                      </Link>
                      <div className="text-xs text-slate-500 font-mono">
                        {formatEventDateRange(a.events?.start_at, a.events?.end_at)} · {a.events?.location}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusLabel status={a.activity_status} />
                      <span className="text-xs text-slate-500 capitalize">
                        {String(a.verification_source || 'self_reported').replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No active upcoming participation records.</p>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Past Events &amp; Attendance History ({past.length})
            </h2>
            {past.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {past.map((a) => {
                  const verified =
                    a.verification_source === 'admin_verified' ||
                    a.verification_source === 'checkin_confirmed';
                  return (
                    <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <Link to={`/events/${a.events?.id}`} className="font-medium text-sm text-slate-900 hover:text-blue-600">
                          {a.events?.title}
                        </Link>
                        <div className="text-xs text-slate-500 font-mono">
                          {formatEventDateRange(a.events?.start_at, a.events?.end_at)} · {a.events?.location}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusLabel status={a.activity_status} />
                        <span className="text-xs text-slate-600 inline-flex items-center gap-1">
                          {verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                          <span>{verified ? 'Verified by Organizer/Admin' : 'Self-Reported'}</span>
                        </span>
                        {a.activity_status !== 'attended' && (
                          <button
                            type="button"
                            onClick={() => markSelfAttended(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Attended</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Past events from your participation plan will move here once their dates conclude.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
