import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';

function isPrivateOrReservedIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIPv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
  if (normalized.startsWith('fe80')) return true; // link-local
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isPrivateOrReservedIPv4(v4);
  }
  return false;
}

export function isBlockedIpAddress(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateOrReservedIPv4(ip);
  if (kind === 6) return isPrivateOrReservedIPv6(ip);
  return true;
}

export async function assertSafeExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Local or internal hostnames are blocked.');
  }

  if (net.isIP(hostname)) {
    if (isBlockedIpAddress(hostname)) {
      throw new Error('Private or reserved IP addresses are blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve target hostname.');
  }

  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error('Target domain resolves to a restricted private or metadata IP address.');
    }
  }

  return parsed;
}

function safeHttpUrl(candidate, base) {
  if (!candidate) return '';
  try {
    const u = new URL(String(candidate).trim(), base);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractEventMetadataFromHtml(html, sourceUrl) {
  const $ = cheerio.load(html);

  const ogTitle = $('meta[property="og:title"]').attr('content') || $('title').text() || '';
  const ogDescription =
    $('meta[property="og:description"]').attr('content') ||
    $('meta[name="description"]').attr('content') ||
    '';
  const ogImage = safeHttpUrl($('meta[property="og:image"]').attr('content'), sourceUrl);
  const canonicalUrl =
    safeHttpUrl($('link[rel="canonical"]').attr('href'), sourceUrl) || sourceUrl;

  let jsonLdEvent = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (jsonLdEvent) return;
    try {
      const parsed = JSON.parse($(el).text());
      const items = Array.isArray(parsed)
        ? parsed
        : parsed['@graph'] && Array.isArray(parsed['@graph'])
          ? parsed['@graph']
          : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const type = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
        if (type.some((t) => String(t || '').toLowerCase().includes('event'))) {
          jsonLdEvent = item;
          break;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  });

  const title = (jsonLdEvent?.name || ogTitle || '').trim().slice(0, 200);
  const description = (jsonLdEvent?.description || ogDescription || '').trim().slice(0, 2500);
  const startDate = jsonLdEvent?.startDate ? new Date(jsonLdEvent.startDate).toISOString() : '';
  const endDate = jsonLdEvent?.endDate ? new Date(jsonLdEvent.endDate).toISOString() : '';

  let locationText = '';
  let format = 'in_person';
  if (jsonLdEvent?.location) {
    const loc = Array.isArray(jsonLdEvent.location) ? jsonLdEvent.location[0] : jsonLdEvent.location;
    if (typeof loc === 'string') {
      locationText = loc;
    } else if (loc && typeof loc === 'object') {
      if (String(loc['@type'] || '').toLowerCase().includes('virtual')) {
        format = 'online';
        locationText = 'Online';
      } else {
        const parts = [
          loc.name,
          loc.address?.addressLocality,
          loc.address?.addressCountry,
        ].filter(Boolean);
        locationText = parts.join(', ');
      }
    }
  }

  const organizerName =
    typeof jsonLdEvent?.organizer === 'string'
      ? jsonLdEvent.organizer
      : jsonLdEvent?.organizer?.name || '';

  return {
    title,
    description,
    cover_image_url: ogImage,
    start_at: Number.isNaN(Date.parse(startDate)) ? '' : startDate,
    end_at: Number.isNaN(Date.parse(endDate)) ? '' : endDate,
    location: locationText,
    format,
    organizer_name: String(organizerName || '').trim(),
    source_url: canonicalUrl,
    registration_url: safeHttpUrl(jsonLdEvent?.offers?.url, sourceUrl) || canonicalUrl,
    is_verified: false,
    import_note: 'Imported metadata requires human review and verification before publishing.',
  };
}

export async function importEventFromExternalUrl(rawUrl) {
  const safeUrl = await assertSafeExternalUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'InTechEventImporter/1.0 (+https://intech.platform)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const locationHeader = response.headers.get('location');
      if (!locationHeader) {
        throw new Error('Redirect response had no target location.');
      }
      const nextUrl = new URL(locationHeader, safeUrl).toString();
      await assertSafeExternalUrl(nextUrl);
      throw new Error(`Target URL redirected to ${nextUrl}. Please import the final canonical URL directly.`);
    }

    if (!response.ok) {
      throw new Error(`Target site returned HTTP ${response.status}. Enter details manually if the site restricts automated fetching.`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw new Error('Target URL did not return an HTML page.');
    }

    const html = (await response.text()).slice(0, 1024 * 1024);
    return extractEventMetadataFromHtml(html, safeUrl.toString());
  } finally {
    clearTimeout(timeout);
  }
}
