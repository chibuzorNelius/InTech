const GUEST_BUDGET_KEY = 'intech_guest_budget_v1';

export function safeExternalUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(String(url).trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatEventDateRange(startIso, endIso) {
  if (!startIso) return 'Date TBA';
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return 'Date TBA';

  const dateFmt = new Intl.DateTimeFormat('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (!endIso) return dateFmt.format(start);
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) return dateFmt.format(start);

  if (start.toDateString() === end.toDateString()) {
    return dateFmt.format(start);
  }

  const shortStart = new Intl.DateTimeFormat('en-NG', {
    month: 'short',
    day: 'numeric',
  }).format(start);
  return `${shortStart} – ${dateFmt.format(end)}`;
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatPrice(amount, currency = 'NGN', isFree = false, priceVerified = true) {
  if (isFree) return 'Free';
  if (!priceVerified) return 'Price on official site';
  const numeric = Number(amount || 0);
  if (numeric === 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: currency || 'NGN',
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return `${currency || 'NGN'} ${numeric.toLocaleString()}`;
  }
}

export function formatMoney(amount, currency = 'NGN') {
  const numeric = Number(amount || 0);
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: currency || 'NGN',
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency || 'NGN'} ${numeric.toLocaleString()}`;
  }
}

export function formatFormatLabel(format) {
  if (format === 'online') return 'Online';
  if (format === 'hybrid') return 'Hybrid';
  return 'In-Person';
}

export function isEventUpcoming(event) {
  const ref = event?.end_at || event?.start_at;
  if (!ref) return true;
  return new Date(ref) >= new Date();
}

export function isDeadlineSoon(deadlineIso) {
  if (!deadlineIso) return false;
  const now = Date.now();
  const dl = new Date(deadlineIso).getTime();
  const diffDays = (dl - now) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 21;
}

export function getGuestBudget() {
  try {
    const raw = localStorage.getItem(GUEST_BUDGET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestBudget(items) {
  try {
    localStorage.setItem(GUEST_BUDGET_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

export function addToGuestBudget(eventId) {
  const existing = getGuestBudget();
  if (!existing.some((item) => item.event_id === eventId)) {
    const next = [...existing, { event_id: eventId, planning_status: 'interested' }];
    saveGuestBudget(next);
    return next;
  }
  return existing;
}

export function removeFromGuestBudget(eventId) {
  const next = getGuestBudget().filter((item) => item.event_id !== eventId);
  saveGuestBudget(next);
  return next;
}

export function clearGuestBudget() {
  try {
    localStorage.removeItem(GUEST_BUDGET_KEY);
  } catch {
    // Ignore
  }
}
