import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Database,
  ExternalLink,
  Flag,
  Globe,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { supabase } from '../../lib/supabaseClient.js';
import { apiRequest } from '../../lib/api.js';
import { formatMoney, formatShortDate, safeExternalUrl } from '../../lib/formatters.js';
import StatusLabel from '../../components/StatusLabel.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

export default function AdminDashboardPage() {
  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Event filters
  const [eventFilterStatus, setEventFilterStatus] = useState('all');
  const [eventSearch, setEventSearch] = useState('');

  // Modals
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  // URL Importer / Manual Draft State
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [draft, setDraft] = useState(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [ovRes, usersRes, eventsRes, catRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/users'),
        supabase
          .from('events')
          .select('*, categories(id, name), event_images(id, image_url, is_primary)')
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('id, name, slug').order('display_order', { ascending: true }),
      ]);

      setOverview(ovRes);
      setUsers(usersRes.users || []);
      setEvents(eventsRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      setError(err.message || 'Could not load administrator data.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Verifying administrator authorization...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth?mode=login" state={{ from: '/admin' }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account does not have administrator privileges. Platform administration is enforced
            on both the API server and database Row Level Security policies.
          </p>
          <Link
            to="/dashboard"
            className="inline-block px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg"
          >
            Return to Workspace
          </Link>
        </div>
      </div>
    );
  }

  const runAdminAction = async (action, targetId, payload = {}, successMessage = 'Action completed.') => {
    setActionBusy(true);
    setError('');
    setFeedback('');
    try {
      await apiRequest('/api/admin/action', {
        method: 'POST',
        body: { action, targetId, payload },
      });
      setFeedback(successMessage);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Administrative action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleImportUrl = async (e) => {
    e.preventDefault();
    if (!importUrl.trim()) return;
    setImporting(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/api/admin/import-url', {
        method: 'POST',
        body: { url: importUrl.trim() },
      });
      setDraft({
        ...res.draft,
        category_id: categories[0]?.id || '',
        management_type: 'external',
        is_free: true,
        price_amount: 0,
        currency: 'NGN',
        price_verified: false,
        publishImmediately: false,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleSaveDraft = async (e) => {
    e.preventDefault();
    if (!draft?.title || !draft?.start_at) {
      setError('Draft requires at least a title and start date.');
      return;
    }
    setSavingDraft(true);
    setError('');
    try {
      const slug = `${draft.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`;
      const { error: insErr } = await supabase.from('events').insert({
        title: draft.title.trim(),
        slug,
        description: draft.description?.trim() || 'Details verified on official website.',
        category_id: draft.category_id || null,
        management_type: draft.management_type || 'external',
        status: draft.publishImmediately ? 'approved' : 'pending',
        start_at: new Date(draft.start_at).toISOString(),
        end_at: draft.end_at ? new Date(draft.end_at).toISOString() : null,
        format: draft.format || 'in_person',
        location: draft.location || 'See official website',
        organizer_name: draft.organizer_name || 'Official Organizer',
        source_url: draft.source_url || '',
        registration_url: draft.registration_url || draft.source_url || '',
        cover_image_url: draft.cover_image_url || '',
        is_free: Boolean(draft.is_free),
        price_amount: Number(draft.price_amount || 0),
        currency: draft.currency || 'NGN',
        price_verified: Boolean(draft.price_verified),
        last_verified_at: draft.publishImmediately ? new Date().toISOString() : null,
      });
      if (insErr) throw insErr;
      setDraft(null);
      setImportUrl('');
      setFeedback('Event saved from review form.');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Could not save event.');
    } finally {
      setSavingDraft(false);
    }
  };

  const filteredEvents = events.filter((ev) => {
    if (eventFilterStatus !== 'all' && ev.status !== eventFilterStatus) return false;
    if (eventSearch.trim()) {
      const q = eventSearch.trim().toLowerCase();
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.organizer_name?.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const metrics = overview?.metrics || {};
  const simTotals = Object.entries(metrics.simulatedTotalsByCurrency || {});

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Admin Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="font-display text-lg font-bold tracking-tight">
              InTech Admin
            </Link>
            <span className="text-xs text-slate-400 hidden sm:inline">
              Moderation · Data Quality · Audit Console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <Link
              to="/dashboard"
              className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 rounded-lg"
            >
              User Workspace
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Tabs */}
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-full sm:w-fit max-w-full">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'events', label: `Events & Moderation (${events.length})` },
            { id: 'import', label: 'Import / Add Event' },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'bookings', label: `Simulated Bookings (${metrics.totalBookings || 0})` },
            { id: 'audit', label: 'Audit Trail' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {feedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {loading ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Registered Users', value: metrics.totalUsers || 0 },
                    { label: 'New Users (7 Days)', value: metrics.newUsersLast7Days || 0 },
                    { label: 'Published Events', value: metrics.totalPublishedEvents || 0 },
                    { label: 'Pending Submissions', value: metrics.pendingSubmissions || 0 },
                    { label: 'Upcoming Approved', value: metrics.upcomingApprovedEvents || 0 },
                    { label: 'Rejected / Archived', value: `${metrics.rejectedSubmissions || 0} / ${metrics.archivedEvents || 0}` },
                    { label: 'Total Simulated Bookings', value: metrics.totalBookings || 0 },
                    {
                      label: 'Simulated Demo Volume (Not Revenue)',
                      value:
                        simTotals.length > 0
                          ? simTotals.map(([c, a]) => formatMoney(a, c)).join(' · ')
                          : 'NGN 0',
                    },
                  ].map((m) => (
                    <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">{m.label}</div>
                      <div className="font-mono tabular-nums text-xl font-bold text-slate-900 mt-1.5">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-display font-semibold text-slate-900 flex items-center gap-2">
                      <Database className="w-4 h-4 text-blue-600" />
                      <span>Verified Real Events Catalog Seeder</span>
                    </h2>
                    <p className="text-xs text-slate-600">
                      Upserts the curated 2026–2027 Nigeria, Africa, and global technology events
                      with official source links into PostgreSQL without duplicating existing slugs.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAdminAction('seed_real_events', 'catalog', {}, 'Verified real events catalog synced.')
                    }
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
                  >
                    Sync Verified Events
                  </button>
                </div>

                {/* Open Community Flags */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <Flag className="w-4 h-4 text-amber-600" />
                    <span>Flagged Event Reports ({metrics.openFlags || 0} open)</span>
                  </h2>
                  {(overview?.openFlags || []).length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {overview.openFlags.map((f) => (
                        <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                          <div>
                            <div className="font-medium text-slate-900">{f.events?.title}</div>
                            <div className="text-xs text-slate-600">{f.reason}</div>
                            <div className="text-xs text-slate-400">
                              Reported by {f.profiles?.display_name || 'User'} · {formatShortDate(f.created_at)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusLabel status={f.status} />
                            {f.status === 'open' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => runAdminAction('resolve_flag', f.id, { status: 'resolved' }, 'Flag marked resolved.')}
                                  className="px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-800 rounded hover:bg-emerald-100"
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => runAdminAction('resolve_flag', f.id, { status: 'dismissed' }, 'Flag dismissed.')}
                                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded hover:bg-slate-200"
                                >
                                  Dismiss
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No flagged listings to review.</p>
                  )}
                </div>
              </div>
            )}

            {/* EVENTS & MODERATION TAB */}
            {activeTab === 'events' && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={eventSearch}
                      onChange={(e) => setEventSearch(e.target.value)}
                      placeholder="Search events by title, organizer, or location..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <select
                    value={eventFilterStatus}
                    onChange={(e) => setEventFilterStatus(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending Review</option>
                    <option value="approved">Published</option>
                    <option value="rejected">Rejected</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {filteredEvents.map((ev) => {
                    const extUrl = safeExternalUrl(ev.source_url || ev.registration_url);
                    return (
                      <div key={ev.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex gap-4 min-w-0 flex-1">
                          {ev.cover_image_url ? (
                            <img
                              src={ev.cover_image_url}
                              alt={ev.title}
                              referrerPolicy="no-referrer"
                              className="w-24 h-16 rounded-lg object-cover object-center bg-slate-900 shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-16 rounded-lg bg-slate-900 text-blue-400 flex items-center justify-center shrink-0">
                              <Calendar className="w-5 h-5" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusLabel status={ev.status} />
                              <span className="text-xs text-slate-500">
                                {ev.categories?.name || 'Uncategorized'} · {ev.management_type === 'intech' ? 'InTech Managed' : 'External'}
                              </span>
                            </div>
                            <div className="font-display font-semibold text-slate-900 truncate">
                              {ev.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              {ev.organizer_name} · <span className="font-mono">{formatShortDate(ev.start_at)}</span> · {ev.location}
                            </div>
                            {ev.rejection_reason && (
                              <div className="text-xs text-rose-700">Rejection reason: {ev.rejection_reason}</div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {extUrl && (
                            <a
                              href={extUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                              title="Open official source"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}

                          {ev.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => runAdminAction('approve_event', ev.id, {}, `"${ev.title}" approved and published.`)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          )}

                          {ev.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(ev);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          )}

                          {ev.status === 'approved' && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                runAdminAction(
                                  'set_event_status',
                                  ev.id,
                                  { status: 'approved', is_featured: !ev.is_featured },
                                  ev.is_featured ? 'Removed from featured.' : 'Marked as featured.'
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-lg ${
                                ev.is_featured
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>{ev.is_featured ? 'Featured' : 'Feature'}</span>
                            </button>
                          )}

                          {ev.status !== 'archived' && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                runAdminAction('set_event_status', ev.id, { status: 'archived' }, `"${ev.title}" archived.`)
                              }
                              className="p-2 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                              title="Archive event"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ev)}
                            className="p-2 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50"
                            title="Delete event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* URL IMPORTER & MANUAL ENTRY TAB */}
            {activeTab === 'import' && (
              <div className="max-w-3xl space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-600" />
                    <span>SSRF-Protected Event URL Importer</span>
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Prefill metadata from an official public event page (Open Graph &amp; JSON-LD Event
                    schema). Imported metadata is never marked verified automatically and requires
                    human review before publication.
                  </p>
                  <form onSubmit={handleImportUrl} className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="url"
                      required
                      value={importUrl}
                      onChange={(e) => setImportUrl(e.target.value)}
                      placeholder="https://techrevolutionafrica.org"
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={importing}
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      {importing ? 'Fetching Metadata...' : 'Fetch & Prefill'}
                    </button>
                  </form>
                  {!draft && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          title: '',
                          description: '',
                          start_at: '',
                          end_at: '',
                          location: '',
                          organizer_name: '',
                          source_url: '',
                          registration_url: '',
                          cover_image_url: '',
                          category_id: categories[0]?.id || '',
                          management_type: 'external',
                          format: 'in_person',
                          is_free: true,
                          price_amount: 0,
                          currency: 'NGN',
                          price_verified: false,
                          publishImmediately: false,
                        })
                      }
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Or open blank manual event entry form →
                    </button>
                  )}
                </div>

                {draft && (
                  <form onSubmit={handleSaveDraft} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-semibold text-slate-900">
                        Review &amp; Verify Event Details
                      </h3>
                      <span className="text-xs font-medium text-amber-700">
                        Unverified Draft — Confirm facts before publishing
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
                        <input
                          type="text"
                          required
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
                        <textarea
                          rows={3}
                          required
                          value={draft.description}
                          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                        <select
                          value={draft.category_id}
                          onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Organizer *</label>
                        <input
                          type="text"
                          required
                          value={draft.organizer_name}
                          onChange={(e) => setDraft({ ...draft, organizer_name: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Start Date *</label>
                        <input
                          type="datetime-local"
                          required
                          value={draft.start_at ? draft.start_at.slice(0, 16) : ''}
                          onChange={(e) => setDraft({ ...draft, start_at: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                        <input
                          type="text"
                          value={draft.location}
                          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Source URL</label>
                        <input
                          type="url"
                          value={draft.source_url}
                          onChange={(e) => setDraft({ ...draft, source_url: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Registration URL</label>
                        <input
                          type="url"
                          value={draft.registration_url}
                          onChange={(e) => setDraft({ ...draft, registration_url: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.publishImmediately)}
                        onChange={(e) => setDraft({ ...draft, publishImmediately: e.target.checked })}
                      />
                      <span>I have verified these facts and approve immediate publication</span>
                    </label>

                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setDraft(null)}
                        className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                      >
                        Discard
                      </button>
                      <button
                        type="submit"
                        disabled={savingDraft}
                        className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                      >
                        {savingDraft ? 'Saving...' : 'Save Event'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* USERS TAB */}
            {activeTab === 'users' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="p-4 font-medium">User</th>
                      <th className="p-4 font-medium">Role</th>
                      <th className="p-4 font-medium">Joined</th>
                      <th className="p-4 font-medium text-right">Submissions</th>
                      <th className="p-4 font-medium text-right">Bookings</th>
                      <th className="p-4 font-medium text-right">Activities</th>
                      <th className="p-4 font-medium">Status</th>
                      <th className="p-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="p-4">
                          <div className="font-medium text-slate-900">{u.display_name}</div>
                          <div className="text-xs font-mono text-slate-500">@{u.username}</div>
                        </td>
                        <td className="p-4 font-mono text-xs">{u.role}</td>
                        <td className="p-4 font-mono text-xs text-slate-600">{formatShortDate(u.created_at)}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{u.submissions_count}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{u.bookings_count}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{u.activities_count}</td>
                        <td className="p-4">
                          <StatusLabel status={u.account_status} />
                        </td>
                        <td className="p-4 text-right">
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => setSuspendTarget(u)}
                              className="px-3 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                            >
                              {u.account_status === 'active' ? 'Suspend' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* BOOKINGS TAB */}
            {activeTab === 'bookings' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="p-4 font-medium">Reference</th>
                      <th className="p-4 font-medium">Attendee</th>
                      <th className="p-4 font-medium">Event</th>
                      <th className="p-4 font-medium text-right">Qty</th>
                      <th className="p-4 font-medium text-right">Simulated Amount</th>
                      <th className="p-4 font-medium">Payment Status</th>
                      <th className="p-4 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.recentBookings || []).map((b) => (
                      <tr key={b.id}>
                        <td className="p-4 font-mono text-xs font-semibold">{b.booking_reference}</td>
                        <td className="p-4">{b.profiles?.display_name || 'User'}</td>
                        <td className="p-4">{b.events?.title}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{b.quantity}</td>
                        <td className="p-4 text-right font-mono tabular-nums">
                          {formatMoney(b.total_amount, b.currency)}
                        </td>
                        <td className="p-4">
                          <StatusLabel status={b.payment_status} />
                        </td>
                        <td className="p-4 font-mono text-xs text-slate-500">
                          {formatShortDate(b.created_at)}
                        </td>
                      </tr>
                    ))}
                    {(overview?.recentBookings || []).length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-sm text-slate-500">
                          No simulated bookings recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* AUDIT TRAIL TAB */}
            {activeTab === 'audit' && (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {(overview?.recentLogs || []).map((log) => (
                  <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900">{log.profiles?.display_name || 'Admin'}</span>{' '}
                      <span className="text-slate-600">executed</span>{' '}
                      <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{log.action}</code>{' '}
                      <span className="text-slate-500">on {log.target_type} ({log.target_id})</span>
                    </div>
                    <div className="font-mono text-slate-400">
                      {new Date(log.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
                {(overview?.recentLogs || []).length === 0 && (
                  <div className="p-8 text-center text-sm text-slate-500">No audit entries logged yet.</div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Reject Reason Modal */}
      <ConfirmModal
        open={Boolean(rejectTarget)}
        title={`Reject "${rejectTarget?.title || ''}"`}
        confirmLabel="Reject Submission"
        variant="danger"
        loading={actionBusy}
        onConfirm={async () => {
          if (!rejectReason.trim()) return;
          await runAdminAction('reject_event', rejectTarget.id, { reason: rejectReason.trim() }, 'Submission rejected.');
          setRejectTarget(null);
        }}
        onCancel={() => setRejectTarget(null)}
      >
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Rejection reason (visible to the submitter)
          </label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Missing verifiable official event website or duplicate listing."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </ConfirmModal>

      {/* Delete Event Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Event Listing"
        message={`Are you sure you want to permanently remove "${deleteTarget?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete Permanently"
        variant="danger"
        loading={actionBusy}
        onConfirm={async () => {
          await runAdminAction('delete_event', deleteTarget.id, {}, 'Event listing deleted.');
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Suspend / Reactivate User Modal */}
      <ConfirmModal
        open={Boolean(suspendTarget)}
        title={`${suspendTarget?.account_status === 'active' ? 'Suspend' : 'Reactivate'} ${suspendTarget?.display_name || 'User'}`}
        message="This updates the user's account access and logs the action in the administrator audit trail."
        confirmLabel="Confirm Status Change"
        loading={actionBusy}
        onConfirm={async () => {
          const nextStatus = suspendTarget.account_status === 'active' ? 'suspended' : 'active';
          await runAdminAction(
            'set_user_status',
            suspendTarget.id,
            { account_status: nextStatus },
            `User status set to ${nextStatus}.`
          );
          setSuspendTarget(null);
        }}
        onCancel={() => setSuspendTarget(null)}
      />
    </div>
  );
}
