import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';

const PAGE_SIZE = 9;
const QUICK_HUBS = [
  { label: 'All Hubs', value: '' },
  { label: 'Lagos', value: 'Lagos' },
  { label: 'Abuja', value: 'Abuja' },
  { label: 'Nairobi', value: 'Nairobi' },
  { label: 'Cape Town', value: 'Cape Town' },
  { label: 'Kigali', value: 'Kigali' },
  { label: 'London', value: 'London' },
];

export default function EventsDiscoveryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, savedEventIds, toggleSaveEvent } = useAuth();

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Filters synchronized with URL query params
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categorySlug, setCategorySlug] = useState(searchParams.get('category') || '');
  const [format, setFormat] = useState(searchParams.get('format') || 'all');
  const [priceFilter, setPriceFilter] = useState(searchParams.get('price') || 'all');
  const [dateWindow, setDateWindow] = useState(searchParams.get('when') || 'upcoming');
  const [locationQuery, setLocationQuery] = useState(searchParams.get('loc') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'start_asc');

  useEffect(() => {
    setCategorySlug(searchParams.get('category') || '');
    setQuery(searchParams.get('q') || '');
    setLocationQuery(searchParams.get('loc') || '');
    setFormat(searchParams.get('format') || 'all');
  }, [searchParams]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase
      .from('categories')
      .select('id, name, slug')
      .eq('is_approved', true)
      .order('display_order', { ascending: true })
      .then(({ data }) => {
        if (data) setCategories(data);
      });
  }, []);

  const fetchEvents = useCallback(
    async (pageIndex = 0, append = false) => {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        let req = supabase
          .from('events')
          .select('*, categories!inner(id, name, slug)', { count: 'exact' });

        if (user?.id) {
          req = req.or(`status.eq.approved,submitted_by.eq.${user.id}`);
        } else {
          req = req.eq('status', 'approved');
        }

        if (categorySlug) {
          req = req.eq('categories.slug', categorySlug);
        }

        if (format !== 'all') {
          req = req.eq('format', format);
        }

        if (priceFilter === 'free') {
          req = req.eq('is_free', true);
        } else if (priceFilter === 'paid') {
          req = req.eq('is_free', false);
        }

        const now = new Date();
        if (dateWindow === 'upcoming') {
          req = req.gte('start_at', now.toISOString());
        } else if (dateWindow === '30days') {
          const end = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
          req = req.gte('start_at', now.toISOString()).lte('start_at', end.toISOString());
        } else if (dateWindow === '90days') {
          const end = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
          req = req.gte('start_at', now.toISOString()).lte('start_at', end.toISOString());
        }

        if (query.trim()) {
          const safeQ = query.trim().replace(/[%_,]/g, '');
          req = req.or(
            `title.ilike.%${safeQ}%,organizer_name.ilike.%${safeQ}%,description.ilike.%${safeQ}%`
          );
        }

        if (locationQuery.trim()) {
          const safeLoc = locationQuery.trim().replace(/[%_,]/g, '');
          req = req.or(`location.ilike.%${safeLoc}%,city.ilike.%${safeLoc}%,country.ilike.%${safeLoc}%`);
        }

        if (sortBy === 'newest') {
          req = req.order('created_at', { ascending: false });
        } else if (sortBy === 'deadline_asc') {
          req = req.order('application_deadline', { ascending: true, nullsFirst: false });
        } else {
          req = req.order('start_at', { ascending: true });
        }

        const from = pageIndex * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;
        req = req.range(from, to);

        const { data, count, error: fetchError } = await req;
        if (fetchError) throw fetchError;

        setTotalCount(count || 0);
        setPage(pageIndex);
        if (append) {
          setEvents((prev) => [...prev, ...(data || [])]);
        } else {
          setEvents(data || []);
        }
      } catch {
        setError('Unable to load events right now. Please check your connection and try again.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [user?.id, categorySlug, format, priceFilter, dateWindow, query, locationQuery, sortBy]
  );

  useEffect(() => {
    fetchEvents(0, false);
  }, [fetchEvents]);

  const selectCategory = (slug) => {
    setCategorySlug(slug);
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setQuery('');
    setCategorySlug('');
    setFormat('all');
    setPriceFilter('all');
    setDateWindow('upcoming');
    setLocationQuery('');
    setSortBy('start_asc');
    setSearchParams({});
  };

  const hasMore = events.length < totalCount;

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Dark Editorial Directory Header */}
      <section className="bg-slate-950 text-white border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-blue-400">
              InTech Opportunity Directory
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Discover Technology Events &amp; Programs
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
              Filter live approved conferences, hackathons, developer meetups, workshops, and
              funded fellowships across Africa and global tech ecosystems.
            </p>
          </div>

          {/* Interactive Track Switcher */}
          <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-1.5 pt-1 pb-1">
            <button
              type="button"
              onClick={() => selectCategory('')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                categorySlug === ''
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCategory(c.slug)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  categorySlug === c.slug
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Search & Multi-Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, organizer, or keyword..."
                aria-label="Search events"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="md:col-span-3">
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="City or country (e.g. Lagos)"
                aria-label="Filter by location"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort events"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="start_asc">Soonest Date</option>
                <option value="deadline_asc">Approaching Deadline</option>
                <option value="newest">Recently Added</option>
              </select>
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={resetFilters}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">All Formats</option>
                <option value="in_person">In-Person</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Timeframe</label>
              <select
                value={dateWindow}
                onChange={(e) => setDateWindow(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="upcoming">Upcoming Only</option>
                <option value="30days">Next 30 Days</option>
                <option value="90days">Next 90 Days</option>
                <option value="all">All Dates</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Pricing</label>
              <select
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">Any Pricing</option>
                <option value="free">Free / Open Access</option>
                <option value="paid">Paid / Ticketed</option>
              </select>
            </div>
          </div>

          {/* City Hub Quick Select */}
          <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-medium text-slate-500 mr-1 shrink-0">Hubs:</span>
            {QUICK_HUBS.map((hub) => (
              <button
                key={hub.label}
                type="button"
                onClick={() => setLocationQuery(hub.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  locationQuery.toLowerCase() === hub.value.toLowerCase()
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {hub.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results Meta */}
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono tabular-nums font-semibold text-slate-800">{totalCount}</span>{' '}
            published opportunities matching your filters
          </span>
        </div>

        {error && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-700">{error}</p>
            <button
              type="button"
              onClick={() => fetchEvents(0, false)}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-600 transition-colors self-start sm:self-auto shrink-0"
            >
              Try Again
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : events.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  isSaved={savedEventIds.includes(ev.id)}
                  onToggleSave={toggleSaveEvent}
                />
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchEvents(page + 1, true)}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60"
                >
                  {loadingMore ? 'Loading more...' : 'Load More Opportunities'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              No matching opportunities found
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Try clearing one or more filters or switching hubs to explore all published listings.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
