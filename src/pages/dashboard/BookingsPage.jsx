import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ExternalLink, PlusCircle, Ticket } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  formatEventDateRange,
  formatMoney,
  formatShortDate,
  safeExternalUrl,
} from '../../lib/formatters.js';
import StatusLabel from '../../components/StatusLabel.jsx';

export default function BookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [activities, setActivities] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setError('');
      try {
        const [bookRes, actRes, subRes] = await Promise.all([
          supabase
            .from('bookings')
            .select('*, events(id, title, start_at, location), ticket_types(name)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('event_activities')
            .select('*, events(id, title, start_at, location, source_url, registration_url, management_type)')
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false }),
          supabase
            .from('events')
            .select('id, title, status, rejection_reason, start_at, management_type, created_at')
            .eq('submitted_by', user.id)
            .order('created_at', { ascending: false }),
        ]);

        if (bookRes.error) throw bookRes.error;
        if (actRes.error) throw actRes.error;
        if (subRes.error) throw subRes.error;

        if (!cancelled) {
          setBookings(bookRes.data || []);
          setActivities(actRes.data || []);
          setSubmissions(subRes.data || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load applications and bookings.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <div className="space-y-8">
      {/* Dark Editorial Header */}
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-blue-400">
            Tickets, Applications &amp; Submissions
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Bookings &amp; Applications
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            View your InTech simulated ticket records, external application log, and community event
            submissions awaiting or approved by moderators.
          </p>
        </div>
        <Link
          to="/dashboard/submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors self-start"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>Submit Event</span>
        </Link>
      </section>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* Section 1: InTech Ticket Bookings (My Tickets) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>My Tickets (InTech-Managed Simulated Bookings)</span>
          </h2>
          <span className="text-xs text-slate-500">All transactions are test-mode simulations</span>
        </div>

        {loading ? (
          <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
        ) : bookings.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Reference</th>
                  <th className="py-2.5 pr-4 font-semibold">Event &amp; Tier</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Qty</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Total (Demo)</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {b.booking_reference}
                    </td>
                    <td className="py-3 pr-4">
                      <Link
                        to={`/events/${b.events?.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600 block"
                      >
                        {b.events?.title}
                      </Link>
                      <span className="text-xs text-slate-500">
                        {b.ticket_types?.name || 'Standard Pass'} · {formatShortDate(b.events?.start_at)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.quantity}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {Number(b.total_amount) === 0 ? 'Free' : formatMoney(b.total_amount, b.currency)}
                    </td>
                    <td className="py-3">
                      <StatusLabel status={b.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No InTech-managed ticket bookings yet. Look for events marked &ldquo;InTech Booking&rdquo;.
          </p>
        )}
      </section>

      {/* Section 2: External Applications & Recorded Participation */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          External Applications &amp; Recorded Statuses
        </h2>
        {activities.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {activities.map((a) => {
              const ext = safeExternalUrl(a.events?.registration_url || a.events?.source_url);
              return (
                <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <Link
                      to={`/events/${a.events?.id}`}
                      className="font-semibold text-sm text-slate-900 hover:text-blue-600 break-words block"
                    >
                      {a.events?.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono">{formatEventDateRange(a.events?.start_at)}</span> · Source:{' '}
                      <span className="capitalize">
                        {String(a.verification_source || 'self_reported').replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusLabel status={a.activity_status} />
                    {ext && (
                      <a
                        href={ext}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                      >
                        <span>Official Site</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No external applications recorded yet.</p>
        )}
      </section>

      {/* Section 3: My Event Submissions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Events I Submitted
          </h2>
          <Link to="/dashboard/submit" className="text-xs font-semibold text-blue-600 hover:underline">
            + Submit New Event
          </Link>
        </div>

        {submissions.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {submissions.map((sub) => (
              <div key={sub.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-900 break-words">{sub.title}</div>
                  <div className="text-xs text-slate-500 font-mono">
                    Starts {formatShortDate(sub.start_at)} · Submitted {formatShortDate(sub.created_at)}
                  </div>
                  {sub.status === 'rejected' && sub.rejection_reason && (
                    <div className="text-xs text-rose-700">
                      Reviewer feedback: {sub.rejection_reason}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <StatusLabel status={sub.status} />
                  {(sub.status === 'pending' || sub.status === 'rejected' || sub.status === 'draft') && (
                    <Link
                      to={`/dashboard/submit?edit=${sub.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit / Resubmit</span>
                    </Link>
                  )}
                  {sub.status === 'approved' && (
                    <Link
                      to={`/events/${sub.id}`}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View Live
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">You have not submitted any events yet.</p>
        )}
      </section>
    </div>
  );
}
