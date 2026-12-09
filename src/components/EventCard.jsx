import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, ArrowUpRight, Calendar } from 'lucide-react';
import {
  formatEventDateRange,
  formatFormatLabel,
  formatPrice,
  formatShortDate,
  isDeadlineSoon,
} from '../lib/formatters.js';

export default function EventCard({ event, isSaved = false, onToggleSave, featured = false }) {
  const [imgError, setImgError] = useState(false);
  const categoryName = event.categories?.name || 'Technology';
  const dateRange = formatEventDateRange(event.start_at, event.end_at);
  const formatText = formatFormatLabel(event.format);
  const priceText = formatPrice(event.price_amount, event.currency, event.is_free, event.price_verified);
  const deadlineSoon = isDeadlineSoon(event.application_deadline);
  const isInTech = event.management_type === 'intech';

  return (
    <article
      className={`group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-colors hover:border-slate-300 ${
        featured ? 'lg:grid lg:grid-cols-12' : ''
      }`}
    >
      {/* Cover Visual */}
      <Link
        to={`/events/${event.id}`}
        className={`relative block bg-slate-900 overflow-hidden ${
          featured ? 'lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:h-full min-h-[240px]' : 'aspect-[16/10]'
        }`}
      >
        {event.cover_image_url && !imgError ? (
          <img
            src={event.cover_image_url}
            alt={event.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-900 text-slate-300 text-center">
            <Calendar className="w-8 h-8 text-blue-500 mb-2" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-400">{categoryName}</span>
          </div>
        )}
      </Link>

      {/* Editorial Body */}
      <div className={`p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4 ${featured ? 'lg:col-span-6 lg:p-8' : ''}`}>
        <div className="space-y-2.5">
          {/* Unboxed Metadata Line (Zero-Pill Rule) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-medium">
            <span className="text-blue-700 font-semibold">{categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{dateRange}</span>
            <span aria-hidden="true">·</span>
            <span>{formatText}</span>
          </div>

          <Link to={`/events/${event.id}`} className="block">
            <h3
              className={`font-display font-semibold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug ${
                featured ? 'text-2xl sm:text-3xl' : 'text-lg'
              }`}
            >
              {event.title}
            </h3>
          </Link>

          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {event.description}
          </p>

          <div className="pt-1 space-y-1 text-xs text-slate-500">
            <div className="truncate">
              <span className="text-slate-700 font-medium">{event.organizer_name}</span>
              <span aria-hidden="true"> · </span>
              <span>{event.location}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono tabular-nums text-slate-800 font-medium">{priceText}</span>
              <span aria-hidden="true">·</span>
              <span>{isInTech ? 'InTech Managed Booking' : 'Official External Listing'}</span>
              {event.application_deadline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={deadlineSoon ? 'text-amber-700 font-semibold' : ''}>
                    Deadline: {formatShortDate(event.application_deadline)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            <span>View Details</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>

          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(event.id)}
              aria-pressed={isSaved}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>{isSaved ? 'Saved in Budget' : 'Save to Budget'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
