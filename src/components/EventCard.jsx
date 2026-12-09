import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, MapPin, Ticket } from 'lucide-react';
import {
  formatEventDateRange,
  formatFormatLabel,
  formatPrice,
  formatShortDate,
  isDeadlineSoon,
} from '../lib/formatters.js';

function getFallbackTheme(categoryName = '') {
  const key = categoryName.toLowerCase();
  if (key.includes('hackathon') || key.includes('coding')) {
    return 'from-slate-950 via-blue-950 to-slate-900';
  }
  if (key.includes('cyber') || key.includes('security')) {
    return 'from-slate-950 via-slate-900 to-teal-950';
  }
  if (key.includes('ai') || key.includes('cloud')) {
    return 'from-slate-950 via-indigo-950 to-slate-900';
  }
  if (key.includes('startup') || key.includes('fellowship')) {
    return 'from-slate-950 via-zinc-900 to-amber-950/70';
  }
  return 'from-slate-950 via-slate-900 to-blue-950/80';
}

export default function EventCard({ event, isSaved = false, onToggleSave, featured = false }) {
  const [imgError, setImgError] = useState(false);
  const categoryName = event.categories?.name || event.category_name || 'Technology';
  const dateRange = formatEventDateRange(event.start_at, event.end_at);
  const formatText = formatFormatLabel(event.format);
  const priceText = formatPrice(event.price_amount, event.currency, event.is_free, event.price_verified);
  const deadlineSoon = isDeadlineSoon(event.application_deadline);
  const isInTech = event.management_type === 'intech';
  const isPaidEvent = !event.is_free;
  const hasValidImage = Boolean(event.cover_image_url) && !imgError;

  return (
    <article
      className={`group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md ${
        featured ? 'lg:grid lg:grid-cols-12' : ''
      }`}
    >
      {/* Editorial Visual Frame: Unique Event Image OR Styled Typographic Fallback */}
      <Link
        to={`/events/${event.id}`}
        className={`relative block bg-slate-950 overflow-hidden min-w-0 ${
          featured
            ? 'lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:h-full min-h-[220px] sm:min-h-[280px]'
            : 'aspect-[4/3]'
        }`}
      >
        {hasValidImage ? (
          <img
            src={event.cover_image_url}
            alt={event.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${getFallbackTheme(
              categoryName
            )} p-6 pb-12 flex flex-col justify-between text-left relative`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-300">
              <span>{categoryName}</span>
              <span className="font-mono text-slate-400">{event.city || event.country || formatText}</span>
            </div>
            <div className="my-auto py-2">
              <div
                className={`font-display font-bold text-white leading-tight line-clamp-3 ${
                  featured ? 'text-2xl sm:text-3xl' : 'text-xl'
                }`}
              >
                {event.title}
              </div>
              <div className="text-xs text-slate-300 mt-2 truncate">
                {event.organizer_name}
              </div>
            </div>
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent pointer-events-none"
        />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs text-white font-medium">
          <span className="font-mono tabular-nums truncate">{dateRange}</span>
          <span className="shrink-0 text-slate-200">{formatText}</span>
        </div>
      </Link>

      {/* Editorial Body */}
      <div
        className={`p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4 min-w-0 ${
          featured ? 'lg:col-span-6 lg:p-8' : ''
        }`}
      >
        <div className="space-y-2.5 min-w-0">
          {/* Unboxed Inline Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
            <span className="text-blue-600 font-semibold">{categoryName}</span>
            <span aria-hidden="true">·</span>
            <span>{isInTech ? 'InTech Booking' : 'Verified Listing'}</span>
            {event.status === 'pending' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">Your Submission · Pending Review</span>
              </>
            )}
            {event.application_deadline && (
              <>
                <span aria-hidden="true">·</span>
                <span className={deadlineSoon ? 'text-amber-700 font-semibold' : ''}>
                  Closes {formatShortDate(event.application_deadline)}
                </span>
              </>
            )}
          </div>

          <Link to={`/events/${event.id}`} className="block min-w-0">
            <h3
              className={`font-display font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug break-words ${
                featured ? 'text-2xl sm:text-3xl' : 'text-lg'
              }`}
            >
              {event.title}
            </h3>
          </Link>

          <p className={`text-sm text-slate-600 leading-relaxed break-words ${featured ? 'line-clamp-3' : 'line-clamp-2'}`}>
            {event.description}
          </p>

          <div className="pt-1 space-y-1.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate font-medium text-slate-800">{event.organizer_name}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{event.location}</span>
            </div>

            <div className="font-mono tabular-nums text-slate-900 font-semibold">{priceText}</div>
          </div>
        </div>

        {/* Action Row */}
        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isPaidEvent ? 'Buy Ticket' : 'Reserve Spot'}</span>
            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </Link>

          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(event.id)}
              aria-pressed={isSaved}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
