import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Calendar, CalendarClock, PlusCircle, Ticket } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatEventDateRange, formatShortDate } from '../../lib/formatters.js';
import StatusLabel from '../../components/StatusLabel.jsx';

export default function OverviewPage() {
  const { user, profile } = useAuth();
  const [savedItems, setSavedItems] = useState([]);
  const [activities, setActivities] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [recentEvents, setRecentEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;

    async function loadOverview() {
      setLoading(true);
      setError('');
      try {
        const nowIso = new Date().toISOString();
        const [savedRes, actRes, bookRes, recRes] = await Promise.all([
          supabase
            .from('saved_events')
            .select('*, events(id, title, start_at, application_deadline, location, format, price_amount, currency, is_free, price_verified, cover_image_url)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('event_activities')
            .select('*, events(id, title, start_at, location)')
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false }),
          supabase
            .from('bookings')
            .select('*, events(id, title, start_at, location)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('events')
            .select('id, title, start_at, application_deadline, organizer_name, location, cover_image_url, categories(name)')
            .eq('status', 'approved')
            .gte('start_at', nowIso)
            .order('created_at', { ascending: false })
            .limit(4),
        ]);

        if (savedRes.error) throw savedRes.error;
        if (actRes.error) throw actRes.error;
        if (bookRes.error) throw bookRes.error;
        if (recRes.error) throw recRes.error;

        if (!cancelled) {
          setSavedItems(savedRes.data || []);
          setActivities(actRes.data || []);
          setBookings(bookRes.data || []);
          setRecentEvents(recRes.data || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load dashboard overview.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOverview();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const now = new Date();
  const upcomingSaved = savedItems.filter(
    (item) => item.events && new Date(item.events.start_at) >= now
  );
  const upcomingDeadlines = savedItems
    .filter((item) => item.events?.application_deadline && new Date(item.events.application_deadline) >= now)
    .sort((a, b) => new Date(a.events.application_deadline) - new Date(b.events.application_deadline));

  const appliedCount = activities.filter((a) =>
    ['applied', 'registered', 'booking_confirmed', 'attended'].includes(a.activity_status)
  ).length;
  const attendedCount = activities.filter((a) => a.activity_status === 'attended').length;

  return (
    <div className="space-y-8">
      {/* Dark Editorial Workspace Banner */}
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-blue-400">
            Personal Opportunity Workspace
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Welcome, {profile?.display_name || 'Builder'}
          </h1>
          <p className="text-sm text-slate-300 max-w-xl">
            Track your saved event budget, upcoming deadlines, external applications, and ticket
            records across sessions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/events"
            className="px-4 py-2.5 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 transition-colors"
          >
            Browse Directory
          </Link>
          <Link
            to="/dashboard/submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Submit Event</span>
          </Link>
        </div>
      </section>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* Database-backed KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Saved in My Budget', value: savedItems.length, to: '/dashboard/budget' },
          { label: 'Upcoming in Plan', value: upcomingSaved.length, to: '/dashboard/budget' },
          { label: 'Applications & Bookings', value: appliedCount + bookings.length, to: '/dashboard/bookings' },
          { label: 'Events Attended', value: attendedCount, to: '/dashboard/activity' },
        ].map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-500 hover:-translate-y-0.5 transition-all"
          >
            <div className="text-xs font-medium text-slate-500">{stat.label}</div>
            <div className="font-mono tabular-nums text-3xl font-bold text-slate-900 mt-2">
              {loading ? '—' : stat.value}
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Saved Plan */}
        <section className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2 min-w-0">
              <Bookmark className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
              <span className="truncate">Upcoming in Your Plan</span>
            </h2>
            <Link to="/dashboard/budget" className="text-xs font-semibold text-blue-600 hover:underline shrink-0">
              Manage Budget
            </Link>
          </div>

          {loading ? (
            <div className="h-36 bg-slate-100 rounded-lg animate-pulse" />
          ) : upcomingSaved.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {upcomingSaved.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {item.events.cover_image_url ? (
                      <img
                        src={item.events.cover_image_url}
                        alt={item.events.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-10 rounded-lg object-cover object-center bg-slate-900 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-10 rounded-lg bg-slate-900 text-blue-400 flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/events/${item.events.id}`}
                        className="font-semibold text-sm text-slate-900 hover:text-blue-600 truncate block"
                      >
                        {item.events.title}
                      </Link>
                      <div className="text-xs text-slate-500 font-mono truncate">
                        {formatEventDateRange(item.events.start_at)} · {item.events.location}
                      </div>
                    </div>
                  </div>
                  <StatusLabel status={item.planning_status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-slate-500">You have not saved any upcoming events yet.</p>
              <Link to="/events" className="inline-block text-sm font-semibold text-blue-600 hover:underline">
                Discover opportunities →
              </Link>
            </div>
          )}
        </section>

        {/* Deadlines & Recent Bookings */}
        <section className="lg:col-span-5 min-w-0 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Saved Deadlines</span>
            </h2>
            {upcomingDeadlines.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {upcomingDeadlines.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to={`/events/${item.events.id}`}
                    className="py-2.5 flex items-center justify-between gap-2 text-sm hover:text-blue-600"
                  >
                    <span className="truncate font-medium text-slate-800">{item.events.title}</span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-amber-700 shrink-0">
                      {formatShortDate(item.events.application_deadline)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No upcoming deadlines on your saved events.</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>Recent Bookings</span>
              </h2>
              <Link to="/dashboard/bookings" className="text-xs font-semibold text-blue-600 hover:underline">
                View all
              </Link>
            </div>
            {bookings.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {bookings.slice(0, 3).map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{b.events?.title}</div>
                      <div className="font-mono text-slate-500">{b.booking_reference}</div>
                    </div>
                    <StatusLabel status={b.payment_status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No InTech-managed ticket bookings recorded yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Recently Added Opportunities */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Recently Added Opportunities
          </h2>
          <Link to="/events" className="text-xs font-semibold text-blue-600 hover:underline">
            Browse directory
          </Link>
        </div>
        {recentEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentEvents.map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="p-4 border border-slate-200 rounded-xl hover:border-blue-500 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {ev.cover_image_url ? (
                    <img
                      src={ev.cover_image_url}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-14 rounded-lg object-cover object-center bg-slate-900 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-14 rounded-lg bg-slate-900 text-blue-400 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-blue-700 font-semibold">
                      {ev.categories?.name || 'Tech'} · <span className="font-mono">{formatShortDate(ev.start_at)}</span>
                    </div>
                    <div className="font-display font-bold text-sm text-slate-900 truncate">
                      {ev.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {ev.organizer_name} · {ev.location}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No upcoming events published yet.</p>
        )}
      </section>
    </div>
  );
}
