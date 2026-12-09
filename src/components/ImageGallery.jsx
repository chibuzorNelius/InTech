import { useState } from 'react';
import { Maximize2, X, Image as ImageIcon } from 'lucide-react';

export default function ImageGallery({ images = [], title = 'Event' }) {
  const validImages = images.filter((img) => img && img.image_url);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [brokenIndices, setBrokenIndices] = useState({});

  const activeImage = validImages[activeIndex] || validImages[0];

  if (validImages.length === 0) {
    return (
      <div className="aspect-[16/9] bg-slate-900 rounded-xl flex flex-col items-center justify-center text-slate-400 border border-slate-200">
        <ImageIcon className="w-10 h-10 mb-2 text-blue-500" />
        <span className="text-sm">{title}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] bg-slate-900 rounded-xl overflow-hidden border border-slate-200">
        {!brokenIndices[activeIndex] ? (
          <img
            src={activeImage.image_url}
            alt={activeImage.caption || title}
            referrerPolicy="no-referrer"
            onError={() => setBrokenIndices((prev) => ({ ...prev, [activeIndex]: true }))}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
            <ImageIcon className="w-10 h-10 mb-2 text-blue-500" />
            <span className="text-sm">{title}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="Open larger image preview"
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/85 text-white text-xs font-medium rounded-lg hover:bg-slate-900 transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Expand</span>
        </button>
      </div>

      {/* Only render thumbnails when multiple images exist */}
      {validImages.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {validImages.map((img, idx) => (
            <button
              key={img.id || idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[4/3] rounded-lg overflow-hidden border transition-all ${
                idx === activeIndex ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200 opacity-80 hover:opacity-100'
              }`}
            >
              <img
                src={img.image_url}
                alt={img.caption || `${title} image ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} image preview`}
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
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
