import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Info, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  formatEventDateRange,
  formatMoney,
  formatPrice,
  formatShortDate,
  safeExternalUrl,
} from '../../lib/formatters.js';

export default function BudgetPage() {
  const { user, toggleSaveEvent } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBudget = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: qErr } = await supabase
        .from('saved_events')
        .select('*, events(*, categories(name))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (qErr) throw qErr;
      setItems(data || []);
    } catch (err) {
      setError(err.message || 'Could not load your saved budget.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadBudget();
  }, [loadBudget]);

  const handleStatusChange = async (savedId, eventId, nextStatus) => {
    try {
      const { error: upErr } = await supabase
        .from('saved_events')
        .update({ planning_status: nextStatus })
        .eq('id', savedId)
        .eq('user_id', user.id);
      if (upErr) throw upErr;
      setItems((prev) =>
        prev.map((i) => (i.id === savedId ? { ...i, planning_status: nextStatus } : i))
      );

      // Sync applied / registered intent to event_activities as self-reported
      if (nextStatus === 'applied' || nextStatus === 'registered' || nextStatus === 'planning_to_apply') {
        await supabase.from('event_activities').upsert(
          {
            user_id: user.id,
            event_id: eventId,
            activity_status: nextStatus,
            verification_source: 'self_reported',
          },
          { onConflict: 'user_id,event_id' }
        );
      }
    } catch (err) {
      setError(err.message || 'Failed to update planning status.');
    }
  };

  const handleRemove = async (eventId) => {
    await toggleSaveEvent(eventId);
    setItems((prev) => prev.filter((i) => i.event_id !== eventId));
  };

  // Group verified priced ticket totals by currency
  const totalsByCurrency = items.reduce((acc, item) => {
    const ev = item.events;
    if (ev && !ev.is_free && ev.price_verified && Number(ev.price_amount) > 0) {
      const cur = ev.currency || 'NGN';
      acc[cur] = (acc[cur] || 0) + Number(ev.price_amount);
    }
    return acc;
  }, {});

  const currencyEntries = Object.entries(totalsByCurrency);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            My Budget &amp; Opportunity Planner
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Organize the hackathons, conferences, and fellowships you intend to pursue across devices.
          </p>
        </div>
        <Link
          to="/events"
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 self-start"
        >
          Add Opportunities
        </Link>
      </div>

      {/* Cost disclaimer & verified ticket totals */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-xs text-slate-600 max-w-2xl">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Estimated Ticket Total Disclaimer:</strong> Totals below reflect verified ticket
            prices only and exclude travel, accommodation, meals, visas, or unverified third-party
            conference tiers.
          </p>
        </div>
        <div className="text-left lg:text-right shrink-0">
          <div className="text-xs text-slate-500">Verified Ticket Total</div>
          {currencyEntries.length > 0 ? (
            <div className="font-mono tabular-nums text-lg font-bold text-slate-900">
              {currencyEntries.map(([cur, amt]) => formatMoney(amt, cur)).join(' + ')}
            </div>
          ) : (
            <div className="font-mono text-base font-semibold text-slate-800">
              {items.length > 0 ? 'Free / External Pricing' : 'NGN 0'}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : items.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {items.map((item) => {
            const ev = item.events;
            if (!ev) return null;
            const extUrl = safeExternalUrl(ev.registration_url || ev.source_url);
            return (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                    <span className="text-blue-700 font-semibold">{ev.categories?.name || 'Tech'}</span>
                    <span>·</span>
                    <span className="font-mono">{formatEventDateRange(ev.start_at, ev.end_at)}</span>
                    {ev.application_deadline && (
                      <>
                        <span>·</span>
                        <span className="text-amber-700 font-medium">
                          Deadline: {formatShortDate(ev.application_deadline)}
                        </span>
                      </>
                    )}
                  </div>

                  <Link
                    to={`/events/${ev.id}`}
                    className="font-display text-lg font-semibold text-slate-900 hover:text-blue-600 block truncate"
                  >
                    {ev.title}
                  </Link>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>{ev.location}</span>
                    <span>·</span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatPrice(ev.price_amount, ev.currency, ev.is_free, ev.price_verified)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <select
                    value={item.planning_status}
                    onChange={(e) => handleStatusChange(item.id, ev.id, e.target.value)}
                    aria-label={`Planning status for ${ev.title}`}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="interested">Interested</option>
                    <option value="planning_to_apply">Planning to Apply</option>
                    <option value="applied">Applied (Self-Reported)</option>
                    <option value="registered">Registered</option>
                  </select>

                  {ev.management_type === 'intech' ? (
                    <Link
                      to={`/events/${ev.id}`}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                    >
                      Book on InTech
                    </Link>
                  ) : extUrl ? (
                    <a
                      href={extUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100"
                    >
                      <span>Official Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleRemove(ev.id)}
                    aria-label={`Remove ${ev.title} from budget`}
                    className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900">Your Budget list is empty</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Save events from Discovery to compare dates, deadlines, and verified ticket costs in one
            place.
          </p>
          <Link
            to="/events"
            className="inline-block px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Browse Events
          </Link>
        </div>
      )}
    </div>
  );
}
