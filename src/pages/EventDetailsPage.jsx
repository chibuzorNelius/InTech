import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  Globe,
  MapPin,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';
import {
  formatEventDateRange,
  formatFormatLabel,
  formatMoney,
  formatPrice,
  formatShortDate,
  safeExternalUrl,
} from '../lib/formatters.js';
import ImageGallery from '../components/ImageGallery.jsx';
import StatusLabel from '../components/StatusLabel.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import PaystackCheckoutModal from '../components/PaystackCheckoutModal.jsx';

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, ensureProfile, isAuthenticated, savedEventIds, toggleSaveEvent } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState(null);
  const [images, setImages] = useState([]);
  const [ticketTypes, setTicketTypes] = useState([]);
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Ticket selection & Paystack / Reservation state
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [paystackOpen, setPaystackOpen] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [reservingSpot, setReservingSpot] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);

  // Flagging modal
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagSubmitting, setFlagSubmitting] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadDetails() {
      setLoading(true);
      setError('');
      try {
        const { data: ev, error: evErr } = await supabase
          .from('events')
          .select('*, categories(id, name, slug)')
          .eq('id', id)
          .single();

        if (evErr || !ev) throw new Error('Event could not be found.');

        const [imgRes, ttRes, actRes] = await Promise.all([
          supabase
            .from('event_images')
            .select('*')
            .eq('event_id', ev.id)
            .order('display_order', { ascending: true }),
          supabase
            .from('ticket_types')
            .select('*')
            .eq('event_id', ev.id)
            .eq('is_active', true)
            .order('price_amount', { ascending: true }),
          user
            ? supabase
                .from('event_activities')
                .select('*')
                .eq('event_id', ev.id)
                .eq('user_id', user.id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

        if (!cancelled) {
          setEvent(ev);
          const gallery =
            imgRes.data && imgRes.data.length > 0
              ? imgRes.data
              : ev.cover_image_url
                ? [{ id: 'cover', image_url: ev.cover_image_url, caption: ev.title }]
                : [];
          setImages(gallery);
          const tts = ttRes.data || [];
          setTicketTypes(tts);
          if (tts.length > 0) setSelectedTicketId(tts[0].id);
          setActivity(actRes.data || null);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load event details.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDetails();
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  const requireAuthRedirect = () => {
    navigate('/auth?mode=login', { state: { from: location.pathname } });
  };

  const handleRecordExternalStatus = async (status) => {
    if (!isAuthenticated || !user) {
      requireAuthRedirect();
      return;
    }
    setFeedback('');
    try {
      if (!profile) {
        await ensureProfile();
      }
      const { data, error: upErr } = await supabase
        .from('event_activities')
        .upsert(
          {
            user_id: user.id,
            event_id: event.id,
            activity_status: status,
            verification_source: 'self_reported',
          },
          { onConflict: 'user_id,event_id' }
        )
        .select('*')
        .single();

      if (upErr) throw upErr;
      setActivity(data);
      const label = status.replace(/_/g, ' ');
      setFeedback(`Recorded as "${label}" (Self-reported).`);
      showToast(`Status updated to ${label}.`, 'success');
    } catch (err) {
      const msg = err.message || 'Could not update participation activity.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  const handleFreeReserveSpot = async () => {
    if (!savedEventIds.includes(event.id)) {
      await toggleSaveEvent(event.id);
    }

    if (!isAuthenticated || !user) {
      setFeedback('Spot saved to your local itinerary. Sign in to sync reservations to your account.');
      showToast('Spot saved to your itinerary!', 'success');
      return;
    }

    setReservingSpot(true);
    setError('');
    try {
      if (!profile) {
        await ensureProfile();
      }
      const { data, error: upErr } = await supabase
        .from('event_activities')
        .upsert(
          {
            user_id: user.id,
            event_id: event.id,
            activity_status: 'registered',
            verification_source: 'self_reported',
            notes: 'Spot reserved via InTech event page',
          },
          { onConflict: 'user_id,event_id' }
        )
        .select('*')
        .single();

      if (upErr) throw upErr;
      setActivity(data);
      setFeedback('Spot reserved and added to your itinerary & budget!');
      showToast('Spot reserved in your itinerary!', 'success');
    } catch (err) {
      const msg = err.message || 'Could not reserve spot.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setReservingSpot(false);
    }
  };

  const handleSimulatedBooking = async () => {
    if (!isAuthenticated) {
      requireAuthRedirect();
      return;
    }
    setBookingLoading(true);
    setError('');
    try {
      const idempotencyKey = `${user.id}-${event.id}-${Date.now()}`;
      const res = await apiRequest('/api/bookings/checkout', {
        method: 'POST',
        body: {
          eventId: event.id,
          ticketTypeId: selectedTicketId || null,
          quantity: Number(quantity),
          idempotencyKey,
        },
      });
      setBookingResult(res.booking);
      setPaystackOpen(false);
      setActivity({
        activity_status: 'booking_confirmed',
        verification_source: 'intech_booking',
      });
      showToast('Demo ticket booking recorded!', 'success');
    } catch (err) {
      const msg = err.message || 'Simulated booking failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleFlagSubmit = async () => {
    if (!isAuthenticated) {
      requireAuthRedirect();
      return;
    }
    if (!flagReason.trim()) return;
    setFlagSubmitting(true);
    try {
      if (!profile) {
        await ensureProfile();
      }
      const { error: flagErr } = await supabase.from('event_flags').insert({
        event_id: event.id,
        reported_by: user.id,
        reason: flagReason.trim(),
      });
      if (flagErr) throw flagErr;
      setFlagOpen(false);
      setFlagReason('');
      setFeedback('Report submitted for administrator review.');
      showToast('Report submitted for review.', 'info');
    } catch (err) {
      setError(err.message || 'Could not submit event report.');
    } finally {
      setFlagSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-44 bg-slate-900 rounded-xl animate-pulse" />
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">Event not available</h1>
        <p className="text-sm text-slate-600">{error || 'This opportunity may have been removed or is pending review.'}</p>
        <Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600">
          <ArrowLeft className="w-4 h-4" />
          Back to Event Discovery
        </Link>
      </div>
    );
  }

  const isSaved = savedEventIds.includes(event.id);
  const isInTechManaged = event.management_type === 'intech';
  const officialUrl = safeExternalUrl(event.source_url || event.organizer_website);
  const registrationUrl = safeExternalUrl(event.registration_url || event.source_url || event.organizer_website);

  const activeTicket = ticketTypes.find((t) => t.id === selectedTicketId);
  const unitPrice = activeTicket
    ? Number(activeTicket.price_amount || 0)
    : event.is_free
      ? 0
      : Number(event.price_amount || 0);
  const bookingCurrency = activeTicket?.currency || event.currency || 'NGN';
  const calculatedTotal = unitPrice * Number(quantity || 1);
  const isPaidFlow = !event.is_free && (unitPrice > 0 || !event.price_verified || isInTechManaged);

  const scheduleItems = event.schedule
    ? event.schedule.split('·').map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Dark Editorial Event Banner */}
      <section className="bg-slate-950 text-white border-b border-slate-800 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Discover</span>
            </Link>
            <StatusLabel status={event.status} className="bg-white/95 px-2.5 py-1 rounded-md" />
          </div>

          <div className="space-y-3 max-w-4xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-400">
              <span className="text-blue-400 font-semibold">{event.categories?.name || 'Technology'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatFormatLabel(event.format)}</span>
              <span aria-hidden="true">·</span>
              <span>{isInTechManaged ? 'InTech Managed Event' : 'Verified External Listing'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">
                {formatEventDateRange(event.start_at, event.end_at)}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight break-words">
              {event.title}
            </h1>

            <p className="text-sm text-slate-300">
              Organized by <strong className="text-white">{event.organizer_name}</strong> ·{' '}
              <span>{event.location}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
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

        {bookingResult && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Simulated Booking Confirmed
              </h2>
              <span className="font-mono text-sm font-semibold text-blue-700">
                Ref: {bookingResult.booking_reference}
              </span>
            </div>
            <p className="text-sm text-slate-700">
              Payment status: <strong>demo_paid (Simulated Test Transaction — No Real Charge)</strong>.
              Quantity: <span className="font-mono">{bookingResult.quantity}</span> · Total:{' '}
              <span className="font-mono">{formatMoney(bookingResult.total_amount, bookingResult.currency)}</span>.
            </p>
            <Link to="/dashboard/bookings" className="inline-block text-sm font-semibold text-blue-700 hover:underline pt-1">
              View Ticket in My Applications &amp; Bookings →
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Content */}
          <div className="lg:col-span-8 min-w-0 space-y-8">
            <ImageGallery images={images} title={event.title} event={event} />

            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 space-y-6">
              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">About This Opportunity</h2>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line break-words">
                  {event.description}
                </p>
              </div>

              {scheduleItems.length > 0 && (
                <div className="pt-5 border-t border-slate-100 space-y-3">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Program Structure &amp; Schedule
                  </h3>
                  <div className="space-y-2">
                    {scheduleItems.map((line, i) => (
                      <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 break-words">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {event.eligibility && (
                <div className="pt-5 border-t border-slate-100 space-y-2">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Eligibility &amp; Participation Notes
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{event.eligibility}</p>
                </div>
              )}

              {Array.isArray(event.tags) && event.tags.length > 0 && (
                <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">Tracks &amp; Topics:</span>
                  <span>{event.tags.join(' · ')}</span>
                </div>
              )}

              <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <div>
                  Last verified:{' '}
                  <span className="font-mono">
                    {event.last_verified_at ? formatShortDate(event.last_verified_at) : 'Awaiting verification'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? setFlagOpen(true) : requireAuthRedirect())}
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-rose-700"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report outdated or incorrect info</span>
                </button>
              </div>
            </section>
          </div>

          {/* Action Sidebar: Ticket Selection + Paystack Preview / Free Reservation */}
          <aside className="lg:col-span-4 min-w-0 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="space-y-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">Event Dates</div>
                    <div className="font-semibold text-slate-900 font-mono break-words">
                      {formatEventDateRange(event.start_at, event.end_at)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">Venue &amp; Format</div>
                    <div className="font-medium text-slate-900 break-words">
                      {event.location} ({formatFormatLabel(event.format)})
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Ticket className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-slate-500">Pricing</div>
                    <div className="font-semibold text-slate-900 font-mono">
                      {formatPrice(event.price_amount, event.currency, event.is_free, event.price_verified)}
                    </div>
                  </div>
                </div>

                {event.application_deadline && (
                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500">Registration / Application Deadline</div>
                      <div className="font-semibold text-amber-800 font-mono">
                        {formatShortDate(event.application_deadline)}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-4">
                {/* Interactive Ticket / Spot Selector */}
                {(isPaidFlow || ticketTypes.length > 0) && (
                  <div className="space-y-3">
                    {ticketTypes.length > 0 && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Select Ticket Tier
                        </label>
                        <select
                          value={selectedTicketId}
                          onChange={(e) => setSelectedTicketId(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                        >
                          {ticketTypes.map((tt) => (
                            <option key={tt.id} value={tt.id}>
                              {tt.name} — {tt.price_amount === 0 ? 'Free' : formatMoney(tt.price_amount, tt.currency)}
                            </option>
                          ))}
                        </select>
                        {activeTicket?.description && (
                          <p className="text-xs text-slate-500 mt-1">{activeTicket.description}</p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Quantity</label>
                      <select
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? 'ticket' : 'tickets'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-100">
                      <span className="text-slate-600">Estimated Total</span>
                      <span className="font-mono font-bold text-slate-900">
                        {calculatedTotal === 0
                          ? event.price_verified
                            ? 'Free'
                            : 'See Official Site'
                          : formatMoney(calculatedTotal, bookingCurrency)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Primary CTA: Paid (Paystack Preview) vs Free (Instant Reserve Spot) */}
                {isPaidFlow && calculatedTotal > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPaystackOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Ticket className="w-4 h-4" />
                    <span>Buy Ticket · {formatMoney(calculatedTotal, bookingCurrency)}</span>
                  </button>
                ) : event.is_free || calculatedTotal === 0 ? (
                  <button
                    type="button"
                    disabled={reservingSpot}
                    onClick={handleFreeReserveSpot}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{reservingSpot ? 'Reserving Spot...' : 'Reserve Free Spot'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPaystackOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Ticket className="w-4 h-4" />
                    <span>Preview Ticket Checkout</span>
                  </button>
                )}

                {/* Direct Verified External Link */}
                {registrationUrl && (
                  <a
                    href={registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <span>
                      {registrationUrl.includes('eventbrite')
                        ? 'Open on Eventbrite'
                        : 'Register on Official Site'}
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                {officialUrl && officialUrl !== registrationUrl && (
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Globe className="w-4 h-4" />
                    <span>Official Event Website</span>
                  </a>
                )}

                {!isInTechManaged && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Completed registration externally? Track it in your activity ledger:
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleRecordExternalStatus('applied')}
                        className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100"
                      >
                        Mark Applied
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecordExternalStatus('registered')}
                        className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100"
                      >
                        Mark Registered
                      </button>
                    </div>
                    {activity && (
                      <div className="pt-1 flex items-center justify-between text-xs text-slate-600">
                        <StatusLabel status={activity.activity_status} />
                        <span className="capitalize">
                          {String(activity.verification_source || 'self_reported').replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => toggleSaveEvent(event.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg border transition-colors ${
                    isSaved
                      ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  <span>{isSaved ? 'Saved in My Budget' : 'Save to My Budget'}</span>
                </button>

                {isInTechManaged && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>InTech-managed test booking enabled alongside Paystack preview</span>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Paystack Checkout Preview Modal */}
      <PaystackCheckoutModal
        open={paystackOpen}
        onClose={() => setPaystackOpen(false)}
        event={event}
        selectedTier={activeTicket}
        quantity={quantity}
        unitPrice={unitPrice}
        currency={bookingCurrency}
        userEmail={user?.email || ''}
        isInTechManaged={isInTechManaged}
        demoLoading={bookingLoading}
        onConfirmDemoBooking={handleSimulatedBooking}
      />

      {/* Flag Event Modal */}
      <ConfirmModal
        open={flagOpen}
        title="Report Incorrect or Outdated Info"
        confirmLabel="Submit Report"
        loading={flagSubmitting}
        onConfirm={handleFlagSubmit}
        onCancel={() => setFlagOpen(false)}
      >
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Describe what needs correction (dates, broken link, cancelled event, etc.)
          </label>
          <textarea
            rows={3}
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="e.g. Official site updated deadline to March 10..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </ConfirmModal>
    </div>
  );
}
