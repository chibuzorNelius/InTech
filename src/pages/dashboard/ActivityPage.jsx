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

  const verifiedCount = activities.filter(
    (a) => a.verification_source === 'admin_verified' || a.verification_source === 'intech_booking' || a.verification_source === 'checkin_confirmed'
  ).length;

  return (
    <div className="space-y-8">
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-blue-400">
            Participation Ledger
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            My Participation Activity
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Track upcoming pursuits separately from historical attendance. Verified attendance is
            distinguished clearly from self-reported records.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800">
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-white">{upcoming.length}</div>
            <div className="text-xs text-slate-400">Upcoming Pursuits</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-white">{past.length}</div>
            <div className="text-xs text-slate-400">Past Events</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-white">{verifiedCount}</div>
            <div className="text-xs text-slate-400">Verified Records</div>
          </div>
        </div>
      </section>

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
            <h2 className="font-display text-lg font-bold text-slate-900">
              Active &amp; Upcoming Participation ({upcoming.length})
            </h2>
            {upcoming.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {upcoming.map((a) => (
                  <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/events/${a.events?.id}`} className="font-semibold text-sm text-slate-900 hover:text-blue-600 break-words block">
                        {a.events?.title}
                      </Link>
                      <div className="text-xs text-slate-500 font-mono truncate">
                        {formatEventDateRange(a.events?.start_at, a.events?.end_at)} · {a.events?.location}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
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
            <h2 className="font-display text-lg font-bold text-slate-900">
              Past Events &amp; Attendance History ({past.length})
            </h2>
            {past.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {past.map((a) => {
                  const verified =
                    a.verification_source === 'admin_verified' ||
                    a.verification_source === 'intech_booking' ||
                    a.verification_source === 'checkin_confirmed';
                  return (
                    <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/events/${a.events?.id}`} className="font-semibold text-sm text-slate-900 hover:text-blue-600 break-words block">
                          {a.events?.title}
                        </Link>
                        <div className="text-xs text-slate-500 font-mono truncate">
                          {formatEventDateRange(a.events?.start_at, a.events?.end_at)} · {a.events?.location}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <StatusLabel status={a.activity_status} />
                        <span className="text-xs text-slate-600 inline-flex items-center gap-1">
                          {verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />}
                          <span>{verified ? 'Verified Record' : 'Self-Reported'}</span>
                        </span>
                        {a.activity_status !== 'attended' && (
                          <button
                            type="button"
                            onClick={() => markSelfAttended(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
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
