import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Compass,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import { formatEventDateRange, formatPrice, formatShortDate } from '../lib/formatters.js';

const HERO_VIDEO_URL = 'https://tech.eventhive.ng/assets/videos/hero.mp4';
const HERO_POSTER_URL = 'https://tech.eventhive.ng/assets/images/background/hero.jpg';

const HUB_DEFINITIONS = [
  { label: 'Lagos, Nigeria', query: 'Lagos', subtitle: 'Victoria Island, Yaba & Landmark' },
  { label: 'Abuja, Nigeria', query: 'Abuja', subtitle: 'Maitama & Civic Innovation' },
  { label: 'Nairobi, Kenya', query: 'Nairobi', subtitle: 'Sarit & East Africa Venture' },
  { label: 'Cape Town & Johannesburg', query: 'South Africa', subtitle: 'Pan-African Summits & AI' },
  { label: 'London & Global Hubs', query: 'London', subtitle: 'DeveloperWeek, Eventbrite & Expo' },
  { label: 'Remote & Virtual', query: 'Online', subtitle: 'MLH, Eventbrite Live & Fellowships' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, savedEventIds, toggleSaveEvent } = useAuth();

  const [allApprovedEvents, setAllApprovedEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedTrackSlug, setSelectedTrackSlug] = useState('all');
  const [heroQuery, setHeroQuery] = useState('');
  const [videoFailed, setVideoFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLandingData = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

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
          .limit(50),
      ]);

      if (catRes.error) throw catRes.error;
      if (eventsRes.error) throw eventsRes.error;

      setCategories(catRes.data || []);
      setAllApprovedEvents(eventsRes.data || []);
    } catch {
      setError('Unable to load upcoming events right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLandingData();
  }, []);

  const featuredEvents = useMemo(() => {
    const flagged = allApprovedEvents.filter((e) => e.is_featured);
    if (flagged.length >= 3) return flagged.slice(0, 3);
    return allApprovedEvents.slice(0, 3);
  }, [allApprovedEvents]);

  const marqueeEvents = useMemo(() => {
    const curated = allApprovedEvents.filter(
      (e) =>
        e.is_featured ||
        e.categories?.slug === 'hackathons' ||
        e.categories?.slug === 'ai-machine-learning'
    );
    const list = curated.length >= 6 ? curated.slice(0, 10) : allApprovedEvents.slice(0, 10);
    return list;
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
    const africanCountries = new Set([
      'Nigeria',
      'Kenya',
      'South Africa',
      'Rwanda',
      'Namibia',
      'Angola',
      'Côte d’Ivoire',
    ]);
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
      {/* Full-Bleed Looping Video Hero Section */}
      <section className="relative bg-slate-950 text-white border-b border-slate-800 overflow-hidden">
        {/* Background Video with Poster & Scrim */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {!videoFailed ? (
            <video
              autoPlay
              muted
              loop
              playsInline
              poster={HERO_POSTER_URL}
              onError={() => setVideoFailed(true)}
              className="w-full h-full object-cover object-center opacity-50"
            >
              <source src={HERO_VIDEO_URL} type="video/mp4" />
            </video>
          ) : (
            <img
              src="/src/assets/images/hero_lagos_keynote_1796801772574.jpg"
              alt=""
              className="w-full h-full object-cover object-center opacity-45"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/82 to-slate-950/60" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-3xl space-y-6">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="text-xs font-semibold tracking-wider text-blue-400"
            >
              Nigeria · Pan-Africa · Global Technology Ecosystem
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight text-white leading-[1.05] text-balance"
            >
              Discover What&apos;s Happening in Tech.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl"
            >
              Find verified Eventbrite hackathons, Lagos &amp; Pan-African summits, AI engineering
              conferences, and funded fellowships. Reserve free spots, preview ticket checkouts, and
              build your verified participation record.
            </motion.p>

            {/* Quick Search Jump Bar */}
            <motion.form
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1"
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search Lagos Tech Fest, Hackathon, AI, London..."
                  aria-label="Search technology opportunities"
                  className="w-full pl-10 pr-4 py-3 text-sm bg-slate-900/90 border border-slate-700 text-white placeholder-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 backdrop-blur-sm"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Find Events
              </button>
            </motion.form>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Link
                to="/events"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <span>Explore Full Directory</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard/submit' : '/auth?mode=signup'}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900/80 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap backdrop-blur-sm"
              >
                <span>{isAuthenticated ? 'Submit an Event' : 'Create Free Account'}</span>
              </Link>
            </motion.div>
          </div>
        </div>

        {/* Full-Width Database-Backed Metric Strip */}
        <div className="relative z-10 border-t border-slate-800/90 bg-slate-950/85 backdrop-blur-sm">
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

      {/* Auto-Scrolling Ecosystem Tracks Strip (Pauses on Hover) */}
      {categories.length > 0 && (
        <section className="bg-slate-900 border-b border-slate-800 py-3.5" aria-label="Upcoming tracks ticker">
          <div className="marquee-container">
            <div className="marquee-track items-center gap-8 px-4">
              {[...categories, ...categories].map((cat, idx) => (
                <Link
                  key={`${cat.id}-${idx}`}
                  to={`/events?category=${encodeURIComponent(cat.slug)}`}
                  className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="text-blue-400 font-mono">
                    {String((idx % categories.length) + 1).padStart(2, '0')}
                  </span>
                  <span>{cat.name}</span>
                  <span className="text-slate-600" aria-hidden="true">/</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Flagship Featured Opportunities */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Flagship &amp; Featured Summits
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              High-impact multi-day conferences, Eventbrite showcases, and global developer hackathons.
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
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{error}</p>
            <button
              type="button"
              onClick={loadLandingData}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-600 transition-colors self-start sm:self-auto shrink-0"
            >
              Try Again
            </button>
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
        ) : !error ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Compass className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Upcoming events are updating
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              New technology conferences, hackathons, and fellowships are added regularly. Browse the full directory or check back soon.
            </p>
            <Link
              to="/events"
              className="inline-block px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Browse Directory
            </Link>
          </div>
        ) : null}
      </motion.section>

      {/* Auto-Scrolling Featured Hackathons & Upcoming Highlights Carousel (Pauses on Hover) */}
      {!loading && marqueeEvents.length > 0 && (
        <section className="bg-slate-950 text-white py-12 border-y border-slate-800 space-y-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Upcoming Hackathons &amp; AI Summits Stream
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Hover any card to pause and inspect upcoming global &amp; African builder events.
              </p>
            </div>
            <Link
              to="/events?category=hackathons"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              Browse all hackathons →
            </Link>
          </div>

          <div className="marquee-container">
            <div className="marquee-track-slow gap-5 px-4">
              {[...marqueeEvents, ...marqueeEvents].map((ev, idx) => (
                <Link
                  key={`${ev.id}-mq-${idx}`}
                  to={`/events/${ev.id}`}
                  className="w-[min(20rem,calc(100vw-3rem))] sm:w-80 shrink-0 bg-slate-900 border border-slate-800 hover:border-blue-500 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
                      <span className="text-blue-400 truncate">
                        {ev.categories?.name || 'Technology'}
                      </span>
                      <span className="font-mono shrink-0">
                        {formatEventDateRange(ev.start_at, ev.end_at)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white group-hover:text-blue-300 transition-colors line-clamp-2 leading-snug">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-slate-400 truncate">
                      {ev.organizer_name} · {ev.city || ev.location}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums font-semibold text-slate-200">
                      {formatPrice(ev.price_amount, ev.currency, ev.is_free, ev.price_verified)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                      <span>{ev.is_free ? 'Reserve' : 'Tickets'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Interactive Track Explorer */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border-b border-slate-200 py-14"
      >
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
              to={
                selectedTrackSlug === 'all'
                  ? '/events'
                  : `/events?category=${encodeURIComponent(selectedTrackSlug)}`
              }
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Open track in full discovery →
            </Link>
          </div>

          {/* Interactive Track Tabs (horizontal rail on mobile, wrap on desktop) */}
          <div
            className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl"
            role="tablist"
            aria-label="Event category tracks"
          >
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
            <motion.div
              key={selectedTrackSlug}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {trackFilteredEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  isSaved={savedEventIds.includes(ev.id)}
                  onToggleSave={toggleSaveEvent}
                />
              ))}
            </motion.div>
          ) : (
            <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-600">
              No upcoming events in this track right now. Try selecting another track or browse all events.
            </div>
          )}
        </div>
      </motion.section>

      {/* Regional Tech Hubs & Approaching Deadlines */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Tech Hubs Grid */}
          <div className="lg:col-span-7 min-w-0 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Active Tech Hubs
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Jump directly into events happening across Nigeria, Africa, Europe, and global remote channels.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {HUB_DEFINITIONS.map((hub) => {
                const count = allApprovedEvents.filter(
                  (e) =>
                    e.city?.toLowerCase().includes(hub.query.toLowerCase()) ||
                    e.country?.toLowerCase().includes(hub.query.toLowerCase()) ||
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
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-blue-600 transition-colors flex items-start justify-between gap-4 min-w-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="font-display font-bold text-slate-900 flex items-center gap-1.5 min-w-0">
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                        <span className="truncate">{hub.label}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{hub.subtitle}</p>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                      {loading ? '—' : count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Approaching Deadlines Ledger */}
          <div className="lg:col-span-5 min-w-0 space-y-6">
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
                desc: 'Browse curated Eventbrite & official conferences, hackathons, and fellowships filtered by date, format, and hub.',
              },
              {
                step: '02',
                title: 'Save to My Budget',
                desc: 'Plan your target events, compare verified ticket prices, and track approaching deadlines.',
              },
              {
                step: '03',
                title: 'Reserve or Buy Tickets',
                desc: 'Reserve free spots instantly, preview Paystack ticket checkout, or register directly on official portals.',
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
              Submit your event in two fast steps with live preview, optional cover upload, and instant
              visibility inside your discovery feed.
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
