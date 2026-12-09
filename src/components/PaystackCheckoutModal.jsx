import { useState } from 'react';
import {
  Building2,
  CreditCard,
  ExternalLink,
  Hash,
  Info,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatMoney, safeExternalUrl } from '../lib/formatters.js';

const PAYMENT_CHANNELS = [
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'bank', label: 'Bank Transfer', icon: Building2 },
  { id: 'ussd', label: 'USSD', icon: Hash },
];

export default function PaystackCheckoutModal({
  open,
  onClose,
  event,
  selectedTier,
  quantity = 1,
  unitPrice = 0,
  currency = 'NGN',
  userEmail = '',
  isInTechManaged = false,
  demoLoading = false,
  onConfirmDemoBooking,
}) {
  const [channel, setChannel] = useState('card');

  if (!open || !event) return null;

  const subtotal = Number(unitPrice || 0) * Number(quantity || 1);
  const officialRegistrationUrl = safeExternalUrl(
    event.registration_url || event.source_url || event.organizer_website
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paystack-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Paystack Preview Header */}
        <div className="bg-[#011B33] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0BA4DB] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-sky-300">Paystack Checkout Preview</div>
              <h2 id="paystack-modal-title" className="font-display text-sm font-bold truncate">
                {event.organizer_name || 'InTech Event'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Total Due</div>
              <div className="font-mono tabular-nums text-base font-bold text-white">
                {subtotal === 0 ? 'Free' : formatMoney(subtotal, currency)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Paystack checkout preview"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {/* Required Placeholder Integration Notice */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <strong className="font-semibold">
                Paystack integration ready — awaiting Paystack API key. Live payments are not yet enabled.
              </strong>{' '}
              Use this preview to review itemized pricing, or complete official ticket purchase directly
              with the organizer below.
            </div>
          </div>

          {/* Order Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex items-start justify-between gap-4">
              <span className="text-slate-500 shrink-0">Event</span>
              <span className="font-semibold text-slate-900 text-right break-words min-w-0">{event.title}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Ticket Tier</span>
              <span className="font-medium text-slate-900">
                {selectedTier?.name || 'General Admission'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Unit Price × Qty</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatMoney(unitPrice, currency)} × {quantity}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-4 font-bold text-slate-950">
              <span>Paystack Checkout Total</span>
              <span className="font-mono tabular-nums text-base">
                {subtotal === 0 ? 'Free' : formatMoney(subtotal, currency)}
              </span>
            </div>
          </div>

          {/* Payment Channel Preview Tabs */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-700">Payment Channel Preview</div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
              {PAYMENT_CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const active = channel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannel(ch.id)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors min-w-0 ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ch.label}</span>
                  </button>
                );
              })}
            </div>

            {channel === 'card' && (
              <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-white">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Receipt Email
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={userEmail || 'attendee@intech.africa'}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Card Number (Disabled in Preview)
                    </label>
                    <input
                      type="text"
                      disabled
                      placeholder="4084 0000 0000 4081"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Expiry
                      </label>
                      <input
                        type="text"
                        disabled
                        placeholder="MM/YY"
                        className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        CVV
                      </label>
                      <input
                        type="text"
                        disabled
                        placeholder="***"
                        className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-400"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {channel === 'bank' && (
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-600 leading-relaxed">
                Paystack virtual account transfer (NGN / multi-currency settlement) will generate a
                one-time checkout account number once your Paystack public &amp; secret keys are connected.
              </div>
            )}

            {channel === 'ussd' && (
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-600 leading-relaxed">
                Nigerian bank USSD shortcodes (<span className="font-mono">*737#</span>,{' '}
                <span className="font-mono">*901#</span>, <span className="font-mono">*894#</span>)
                activate automatically when live Paystack keys are configured.
              </div>
            )}
          </div>

          {/* Primary & Fallback Actions */}
          <div className="space-y-2.5 pt-1">
            {isInTechManaged && onConfirmDemoBooking ? (
              <button
                type="button"
                disabled={demoLoading}
                onClick={onConfirmDemoBooking}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0BA4DB] hover:bg-[#0993c4] rounded-xl transition-colors disabled:opacity-60"
              >
                {demoLoading
                  ? 'Confirming Demo Pass...'
                  : `Record Demo Booking (${subtotal === 0 ? 'Free' : formatMoney(subtotal, currency)})`}
              </button>
            ) : (
              <button
                type="button"
                disabled
                title="Live Paystack payments require an API key"
                className="w-full py-3 px-4 text-sm font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-xl cursor-not-allowed"
              >
                Pay {subtotal === 0 ? 'Free' : formatMoney(subtotal, currency)} via Paystack (Key Pending)
              </button>
            )}

            {officialRegistrationUrl && (
              <a
                href={officialRegistrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-xl transition-colors"
              >
                <span>Complete Official Registration on Organizer Portal</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0BA4DB]" aria-hidden="true" />
            <span>Secured Checkout Architecture · Paystack Integration Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}
