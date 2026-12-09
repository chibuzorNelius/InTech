import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarClock, Compass, MapPin, PlusCircle, Search, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import { formatShortDate } from '../lib/formatters.js';

const HUB_DEFINITIONS = [
  { label: 'Lagos, Nigeria', query: 'Lagos', subtitle: 'Victoria Island, Yaba & Landmark' },
  { label: 'Abuja, Nigeria', query: 'Abuja', subtitle: 'Maitama & Civic Innovation' },
  { label: 'Nairobi, Kenya', query: 'Nairobi', subtitle: 'Sarit & East Africa Venture' },
  { label: 'Cape Town & Kigali', query: 'Cape Town', subtitle: 'Pan-African Summits & FinTech' },
  { label: 'Global & Remote', query: 'Online', subtitle: 'MLH, Devpost, Kaggle & Fellowships' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, savedEventIds, toggleSaveEvent } = useAuth();

  const [allApprovedEvents, setAllApprovedEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedTrackSlug, setSelectedTrackSlug] = useState('all');
  const [heroQuery, setHeroQuery] = useState('');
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
        const [catRes, eventsRes] = await Promise.all([
          supabase
            .from('categories')
            .select('id, name, slug, description')
            .eq('is_approved', true)
            .order('display_order', { ascending: true }),
          supabase
            .from('events')
            .select('*, categories(id, name, slug)')
            .eq('status', 'approved')
            .gte('start_at', nowIso)
            .order('start_at', { ascending: true })
            .limit(40),
        ]);

        if (catRes.error) throw catRes.error;
        if (eventsRes.error) throw eventsRes.error;

        if (!cancelled) {
          setCategories(catRes.data || []);
          setAllApprovedEvents(eventsRes.data || []);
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

  const featuredEvents = useMemo(() => {
    const flagged = allApprovedEvents.filter((e) => e.is_featured);
    if (flagged.length >= 3) return flagged.slice(0, 3);
    return allApprovedEvents.slice(0, 3);
  }, [allApprovedEvents]);

  const trackFilteredEvents = useMemo(() => {
    if (selectedTrackSlug === 'all') return allApprovedEvents.slice(0, 6);
    return allApprovedEvents
      .filter((e) => e.categories?.slug === selectedTrackSlug)
      .slice(0, 6);
  }, [allApprovedEvents, selectedTrackSlug]);

  const deadlineEvents = useMemo(() => {
    const now = Date.now();
    return allApprovedEvents
      .filter((e) => e.application_deadline && new Date(e.application_deadline).getTime() >= now)
      .sort((a, b) => new Date(a.application_deadline) - new Date(b.application_deadline))
      .slice(0, 5);
  }, [allApprovedEvents]);

  const metrics = useMemo(() => {
    const africanCountries = new Set(['Nigeria', 'Kenya', 'South Africa', 'Rwanda', 'Namibia', 'Angola', 'Côte d’Ivoire']);
    const africaEvents = allApprovedEvents.filter((e) => africanCountries.has(e.country)).length;
    const freeOrOpen = allApprovedEvents.filter((e) => e.is_free).length;
    return {
      totalEvents: allApprovedEvents.length,
      totalCategories: categories.length,
      africaEvents,
      freeOrOpen,
    };
  }, [allApprovedEvents, categories]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroQuery.trim();
    navigate(q ? `/events?q=${encodeURIComponent(q)}` : '/events');
  };

  const primaryFeatured = featuredEvents[0];
  const secondaryFeatured = featuredEvents.slice(1, 3);

  return (
    <div className="bg-slate-50">
      {/* Bold Editorial Hero inspired by Lagos Tech Fest */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wider text-blue-400">
              Nigeria · Pan-Africa · Global Technology Ecosystem
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-white leading-[1.06] text-balance">
              Discover What&apos;s Happening in Tech.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Find verified hackathons, multi-track conferences, hands-on workshops, and funded
              fellowships. Plan your calendar, track budgets, and build your record in technology.
            </p>

            {/* Quick Search Jump Bar */}
            <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search Lagos Tech Fest, AI, Hackathons, Nairobi..."
                  aria-label="Search technology opportunities"
                  className="w-full pl-10 pr-4 py-3 text-sm bg-slate-900 border border-slate-700 text-white placeholder-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Find Events
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <span>Explore Full Directory</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/auth?mode=signup'}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <span>{isAuthenticated ? 'Open My Workspace' : 'Create Free Account'}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
              <img
                src="/src/assets/images/hero_lagos_keynote_1796801772574.jpg"
                alt="Keynote speaker addressing a packed audience at a major African technology conference"
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent"
              />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                <span className="font-semibold text-white">2026–2027 Verified Schedule Live</span>
                <span className="font-mono">Official Source Attribution</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Database-Backed Metric Strip */}
        <div className="border-t border-slate-800 bg-slate-900/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: 'Upcoming Verified Events', value: loading ? '—' : metrics.totalEvents },
              { label: 'Africa & Nigeria Events', value: loading ? '—' : metrics.africaEvents },
              { label: 'Technology Tracks', value: loading ? '—' : metrics.totalCategories },
              { label: 'Free & Open Programs', value: loading ? '—' : metrics.freeOrOpen },
            ].map((item) => (
              <div key={item.label} className="space-y-0.5">
                <div className="font-mono tabular-nums text-2xl font-bold text-white">
                  {item.value}
                </div>
                <div className="text-xs text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Flagship Featured Opportunities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Flagship &amp; Featured Summits
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              High-impact multi-day conferences, startup showcases, and global developer hackathons.
            </p>
          </div>
          <Link
            to="/events"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            View all opportunities →
          </Link>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((i) => (
                <div key={i} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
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
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Compass className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              No published events found
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Ensure your Supabase events catalog is seeded to view upcoming opportunities.
            </p>
          </div>
        )}
      </section>

      {/* Interactive Track Explorer (Lagos Tech Fest Multi-Track Style) */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Explore by Content Track
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Switch between engineering, startup, security, and fellowship tracks from live listings.
              </p>
            </div>
            <Link
              to={selectedTrackSlug === 'all' ? '/events' : `/events?category=${encodeURIComponent(selectedTrackSlug)}`}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Open track in full discovery →
            </Link>
          </div>

          {/* Interactive Track Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl" role="tablist" aria-label="Event category tracks">
            <button
              type="button"
              role="tab"
              aria-selected={selectedTrackSlug === 'all'}
              onClick={() => setSelectedTrackSlug('all')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                selectedTrackSlug === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-white/60'
              }`}
            >
              All Tracks
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedTrackSlug === cat.slug}
                onClick={() => setSelectedTrackSlug(cat.slug)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  selectedTrackSlug === cat.slug
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/60'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 bg-slate-50 border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : trackFilteredEvents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trackFilteredEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  isSaved={savedEventIds.includes(ev.id)}
                  onToggleSave={toggleSaveEvent}
                />
              ))}
            </div>
          ) : (
            <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-600">
              No upcoming events in this track right now. Try selecting another track or browse all events.
            </div>
          )}
        </div>
      </section>

      {/* Regional Tech Hubs & Approaching Deadlines */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Tech Hubs Grid */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Active Tech Hubs
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Jump directly into events happening across Nigeria, Africa, and global remote channels.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {HUB_DEFINITIONS.map((hub) => {
                const count = allApprovedEvents.filter(
                  (e) =>
                    e.city?.toLowerCase().includes(hub.query.toLowerCase()) ||
                    e.location?.toLowerCase().includes(hub.query.toLowerCase()) ||
                    (hub.query === 'Online' && e.format === 'online')
                ).length;

                return (
                  <Link
                    key={hub.label}
                    to={
                      hub.query === 'Online'
                        ? '/events?format=online'
                        : `/events?loc=${encodeURIComponent(hub.query)}`
                    }
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-blue-600 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="font-display font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                        <span>{hub.label}</span>
                      </div>
                      <p className="text-xs text-slate-500">{hub.subtitle}</p>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {loading ? '—' : count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Approaching Deadlines Ledger */}
          <div className="lg:col-span-5 space-y-6">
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
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-blue-700 font-semibold">{ev.categories?.name || 'Opportunity'}</span>
                      <span className="font-mono tabular-nums text-amber-700 font-semibold">
                        Closes {formatShortDate(ev.application_deadline)}
                      </span>
                    </div>
                    <div className="font-display font-semibold text-sm text-slate-900 leading-snug">
                      {ev.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {ev.organizer_name} · {ev.location}
                    </div>
                  </Link>
                ))
              ) : (
                <div className="p-6 text-sm text-slate-500">
                  No closing deadlines found in the upcoming window.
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
              Move from scattered announcements to a structured, verifiable roadmap of every
              conference, hackathon, workshop, and fellowship you pursue.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {[
              {
                step: '01',
                title: 'Discover Opportunities',
                desc: 'Browse curated conferences, hackathons, and fellowships filtered by date, format, and hub.',
              },
              {
                step: '02',
                title: 'Save to My Budget',
                desc: 'Plan your target events, compare verified ticket prices, and track approaching deadlines.',
              },
              {
                step: '03',
                title: 'Apply or Book Tickets',
                desc: 'Open official external portals directly or complete InTech-managed simulated registration.',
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

      {/* Organizer Submission Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-slate-800">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-400">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Moderated Directory for Organizers &amp; Tech Communities</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Hosting a hackathon, summit, or technical bootcamp?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Submit your event with official links and gallery photos or enable InTech-managed
              registration. Every listing is reviewed before publication to maintain accuracy.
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
