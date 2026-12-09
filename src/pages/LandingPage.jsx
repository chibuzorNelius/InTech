import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Compass, PlusCircle, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import { formatShortDate } from '../lib/formatters.js';

export default function LandingPage() {
  const { isAuthenticated, savedEventIds, toggleSaveEvent } = useAuth();
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [deadlineEvents, setDeadlineEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadLandingData() {
      setLoading(true);
      setError('');
      try {
        const nowIso = new Date().toISOString();
        const [catRes, featRes, upRes, dlRes] = await Promise.all([
          supabase
            .from('categories')
            .select('id, name, slug, description')
            .eq('is_approved', true)
            .order('display_order', { ascending: true }),
          supabase
            .from('events')
            .select('*, categories(id, name, slug)')
            .eq('status', 'approved')
            .eq('is_featured', true)
            .gte('start_at', nowIso)
            .order('start_at', { ascending: true })
            .limit(3),
          supabase
            .from('events')
            .select('*, categories(id, name, slug)')
            .eq('status', 'approved')
            .gte('start_at', nowIso)
            .order('start_at', { ascending: true })
            .limit(6),
          supabase
            .from('events')
            .select('*, categories(id, name, slug)')
            .eq('status', 'approved')
            .not('application_deadline', 'is', null)
            .gte('application_deadline', nowIso)
            .order('application_deadline', { ascending: true })
            .limit(4),
        ]);

        if (catRes.error) throw catRes.error;
        if (featRes.error) throw featRes.error;
        if (upRes.error) throw upRes.error;
        if (dlRes.error) throw dlRes.error;

        if (!cancelled) {
          setCategories(catRes.data || []);
          setFeaturedEvents(featRes.data || []);
          setUpcomingEvents(upRes.data || []);
          setDeadlineEvents(dlRes.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load opportunities from database.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLandingData();
    return () => {
      cancelled = true;
    };
  }, []);

  const primaryFeatured = featuredEvents[0] || upcomingEvents[0];
  const secondaryFeatured = featuredEvents.slice(1, 3);

  return (
    <div className="bg-slate-50">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wide text-blue-600">
              Nigeria · Africa · Global Technology Ecosystem
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08] text-balance">
              Discover What&apos;s Happening in Tech.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Find hackathons, conferences, workshops, and opportunities. Plan your next move and build
              your journey in technology with verified source links and personal budget tracking.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/auth?mode=signup'}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <span>{isAuthenticated ? 'Go to Workspace' : 'Create Account'}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              <img
                src="/images/events/hero-summit.svg"
                alt="InTech technology conference stages, developer workshops, and innovation hubs"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Opportunities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Featured Opportunities
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Upcoming verified conferences, hackathons, and funded fellowships open for participation.
            </p>
          </div>
          <Link
            to="/events"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            Browse all events →
          </Link>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : primaryFeatured ? (
          <div className="space-y-6">
            <EventCard
              event={primaryFeatured}
              featured
              isSaved={savedEventIds.includes(primaryFeatured.id)}
              onToggleSave={toggleSaveEvent}
            />
            {secondaryFeatured.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {secondaryFeatured.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    isSaved={savedEventIds.includes(ev.id)}
                    onToggleSave={toggleSaveEvent}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <Compass className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              No published events loaded yet
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Once Supabase is connected and the verified events catalog is seeded, upcoming featured
              opportunities appear here automatically.
            </p>
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Event Discovery
            </Link>
          </div>
        )}
      </section>

      {/* Browse by Category (Loaded from Supabase categories table) */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Browse by Category
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explore opportunities across engineering disciplines, design, security, and funding tracks.
            </p>
          </div>

          {categories.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/events?category=${encodeURIComponent(cat.slug)}`}
                  className="p-5 bg-slate-50 border border-slate-200 rounded-xl hover:border-blue-500 hover:bg-white transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="font-display font-semibold text-slate-900">{cat.name}</div>
                  {cat.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{cat.description}</p>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Categories load from the database once configured.
            </p>
          )}
        </div>
      </section>

      {/* Upcoming Events & Approaching Deadlines */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Upcoming Events */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Upcoming Opportunities
              </h2>
              <Link to="/events" className="text-sm font-medium text-blue-600 hover:text-blue-700">
                View all
              </Link>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {upcomingEvents.slice(0, 4).map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    isSaved={savedEventIds.includes(ev.id)}
                    onToggleSave={toggleSaveEvent}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Upcoming approved events will appear here.
              </div>
            )}
          </div>

          {/* Approaching Deadlines */}
          <div className="lg:col-span-4 space-y-6">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-amber-600" aria-hidden="true" />
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Approaching Deadlines
              </h2>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {deadlineEvents.length > 0 ? (
                deadlineEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/events/${ev.id}`}
                    className="block p-4 hover:bg-slate-50 transition-colors space-y-1"
                  >
                    <div className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                      Closes {formatShortDate(ev.application_deadline)}
                    </div>
                    <div className="font-display font-semibold text-sm text-slate-900 leading-snug">
                      {ev.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {ev.organizer_name} · {ev.location}
                    </div>
                  </Link>
                ))
              ) : (
                <div className="p-5 text-sm text-slate-500">
                  No upcoming application deadlines found.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* How InTech Works */}
      <section id="how-it-works" className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              How InTech Works
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Move from scattered links to a clear, verifiable record of every hackathon, conference,
              and fellowship you pursue.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              {
                step: '01',
                title: 'Discover Opportunities',
                desc: 'Browse curated conferences, hackathons, and fellowships filtered by date, format, and track.',
              },
              {
                step: '02',
                title: 'Save to My Budget',
                desc: 'Plan your target events, track verified ticket costs, and watch closing deadlines.',
              },
              {
                step: '03',
                title: 'Apply or Book Tickets',
                desc: 'Open official external portals directly or book InTech-managed workshops cleanly.',
              },
              {
                step: '04',
                title: 'Track Participation',
                desc: 'Record external applications and distinguish self-reported steps from verified attendance.',
              },
              {
                step: '05',
                title: 'Build Your Tech Profile',
                desc: 'Grow a shareable public participation timeline highlighting your skills and attendance.',
              },
            ].map((item) => (
              <div key={item.step} className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-mono text-xs font-semibold text-blue-600">{item.step}</div>
                <h3 className="font-display font-semibold text-base text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Organizer Submission CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-400">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Moderated Directory for Organizers &amp; Communities</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Organizing a hackathon, meetup, or technical workshop?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Submit your event with official links or enable InTech-managed registrations. Every
              submission is reviewed by platform administrators before publication to keep listings
              accurate and trustworthy.
            </p>
          </div>
          <Link
            to="/dashboard/submit"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Submit an Event</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
