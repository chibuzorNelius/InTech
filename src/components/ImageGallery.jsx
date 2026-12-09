import { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { formatEventDateRange } from '../lib/formatters.js';

export default function ImageGallery({ images = [], title = 'Event', event = null }) {
  const validImages = images.filter((img) => img && img.image_url);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [brokenIndices, setBrokenIndices] = useState({});

  const activeImage = validImages[activeIndex] || validImages[0];
  const categoryName = event?.categories?.name || 'Technology Event';
  const dateRange = event ? formatEventDateRange(event.start_at, event.end_at) : '';
  const locationText = event?.location || '';

  const renderFallback = () => (
    <div className="aspect-[16/9] bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 rounded-xl p-5 sm:p-10 flex flex-col justify-between text-left border border-slate-800 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs font-medium text-blue-300">
        <span>{categoryName}</span>
        {dateRange && <span className="font-mono text-slate-300">{dateRange}</span>}
      </div>
      <div className="my-auto py-2 sm:py-4 max-w-2xl space-y-2 min-w-0">
        <h2 className="font-display text-xl sm:text-4xl font-bold text-white leading-tight break-words line-clamp-3">
          {title}
        </h2>
        {event?.organizer_name && (
          <p className="text-sm text-slate-300">
            Hosted by <span className="text-white font-medium">{event.organizer_name}</span>
          </p>
        )}
      </div>
      {locationText && (
        <div className="text-xs text-slate-400 truncate">{locationText}</div>
      )}
    </div>
  );

  if (validImages.length === 0) {
    return renderFallback();
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] bg-slate-950 rounded-xl overflow-hidden border border-slate-200">
        {!brokenIndices[activeIndex] ? (
          <img
            src={activeImage.image_url}
            alt={activeImage.caption || title}
            referrerPolicy="no-referrer"
            onError={() => setBrokenIndices((prev) => ({ ...prev, [activeIndex]: true }))}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          renderFallback()
        )}

        {!brokenIndices[activeIndex] && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open larger image preview"
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/85 text-white text-xs font-medium rounded-lg hover:bg-slate-900 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Expand View</span>
          </button>
        )}
      </div>

      {validImages.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {validImages.map((img, idx) => (
            <button
              key={img.id || idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[4/3] rounded-lg overflow-hidden border transition-all ${
                idx === activeIndex
                  ? 'border-blue-600 ring-2 ring-blue-600/20 opacity-100'
                  : 'border-slate-200 opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={img.image_url}
                alt={img.caption || `${title} image ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && !brokenIndices[activeIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} image preview`}
          className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeImage.image_url}
            alt={activeImage.caption || title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
