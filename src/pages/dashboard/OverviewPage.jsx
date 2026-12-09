import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, CalendarClock, PlusCircle, Ticket } from 'lucide-react';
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
            .select('*, events(id, title, start_at, application_deadline, location, format, price_amount, currency, is_free, price_verified)')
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
            .select('id, title, start_at, application_deadline, organizer_name, location, categories(name)')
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {profile?.display_name || 'Builder'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Your real-time summary of saved opportunities, applications, and simulated ticket bookings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard/submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Submit Event</span>
          </Link>
        </div>
      </div>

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
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-500 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500">{stat.label}</div>
            <div className="font-mono tabular-nums text-3xl font-bold text-slate-900 mt-2">
              {loading ? '—' : stat.value}
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Saved Plan & Deadlines */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-blue-600" />
              <span>Upcoming in Your Plan</span>
            </h2>
            <Link to="/dashboard/budget" className="text-xs font-semibold text-blue-600 hover:underline">
              Manage Budget
            </Link>
          </div>

          {loading ? (
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
          ) : upcomingSaved.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {upcomingSaved.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      to={`/events/${item.events.id}`}
                      className="font-medium text-sm text-slate-900 hover:text-blue-600 truncate block"
                    >
                      {item.events.title}
                    </Link>
                    <div className="text-xs text-slate-500 font-mono">
                      {formatEventDateRange(item.events.start_at)} · {item.events.location}
                    </div>
                  </div>
                  <StatusLabel status={item.planning_status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-slate-500">You have not saved any upcoming events yet.</p>
              <Link to="/events" className="inline-block text-sm font-semibold text-blue-600 hover:underline">
                Discover opportunities →
              </Link>
            </div>
          )}
        </section>

        {/* Deadlines & Recent Bookings */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" />
              <span>Your Saved Deadlines</span>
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
                    <span className="font-mono text-xs text-amber-700 shrink-0">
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
              <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-blue-600" />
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
                      <div className="font-medium text-slate-900 truncate">{b.events?.title}</div>
                      <div className="font-mono text-slate-500">{b.booking_reference}</div>
                    </div>
                    <StatusLabel status={b.payment_status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No InTech-managed ticket bookings recorded.</p>
            )}
          </div>
        </section>
      </div>

      {/* Recently Added Opportunities */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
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
                className="p-4 border border-slate-200 rounded-lg hover:border-blue-500 transition-colors flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-blue-700 font-medium">
                    {ev.categories?.name || 'Tech'} · <span className="font-mono">{formatShortDate(ev.start_at)}</span>
                  </div>
                  <div className="font-display font-semibold text-sm text-slate-900 truncate">
                    {ev.title}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {ev.organizer_name} · {ev.location}
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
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
