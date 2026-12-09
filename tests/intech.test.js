import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateBookingReference,
  processDemoPayment,
  validateAndComputeTotals,
} from '../server/paymentService.js';
import {
  assertSafeExternalUrl,
  extractEventMetadataFromHtml,
  isBlockedIpAddress,
} from '../server/urlImporter.js';
import { REAL_EVENTS_CATALOG } from '../server/realEventsCatalog.js';

test('Booking total validation computes authoritative server-side totals and rejects invalid quantities', () => {
  const result = validateAndComputeTotals({ unitPrice: 5000, quantity: 3, currency: 'ngn' });
  assert.equal(result.quantity, 3);
  assert.equal(result.unitPrice, 5000);
  assert.equal(result.totalAmount, 15000);
  assert.equal(result.currency, 'NGN');

  assert.throws(() => validateAndComputeTotals({ unitPrice: 5000, quantity: 0 }), /whole number/);
  assert.throws(() => validateAndComputeTotals({ unitPrice: 5000, quantity: 11 }), /whole number/);
  assert.throws(() => validateAndComputeTotals({ unitPrice: 5000, quantity: 1.5 }), /whole number/);
  assert.throws(() => validateAndComputeTotals({ unitPrice: -100, quantity: 1 }), /Invalid ticket price/);
});

test('Booking reference generation produces unique INT-prefixed references', () => {
  const refs = new Set();
  for (let i = 0; i < 50; i++) {
    const ref = generateBookingReference();
    assert.match(ref, /^INT-\d{6}-[A-F0-9]{6}$/);
    refs.add(ref);
  }
  assert.equal(refs.size, 50);
});

test('Simulated payment service explicitly marks transactions as simulated demo_paid', async () => {
  const res = await processDemoPayment({
    userId: 'user-123',
    eventId: 'event-456',
    amount: 5000,
    currency: 'NGN',
  });
  assert.equal(res.success, true);
  assert.equal(res.isSimulated, true);
  assert.equal(res.paymentStatus, 'demo_paid');
  assert.equal(res.provider, 'intech_demo_gateway');
});

test('SSRF protection blocks localhost, private ranges, cloud metadata IPs, and unsafe schemes', async () => {
  assert.equal(isBlockedIpAddress('127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('169.254.169.254'), true);
  assert.equal(isBlockedIpAddress('10.0.0.5'), true);
  assert.equal(isBlockedIpAddress('192.168.1.1'), true);
  assert.equal(isBlockedIpAddress('172.16.0.1'), true);
  assert.equal(isBlockedIpAddress('::1'), true);
  assert.equal(isBlockedIpAddress('8.8.8.8'), false);

  await assert.rejects(() => assertSafeExternalUrl('http://localhost:3000/admin'), /blocked/);
  await assert.rejects(() => assertSafeExternalUrl('http://169.254.169.254/latest/meta-data/'), /blocked/);
  await assert.rejects(() => assertSafeExternalUrl('javascript:alert(1)'), /Only http/);
  await assert.rejects(() => assertSafeExternalUrl('https://user:pass@example.com'), /credentials/);
});

test('HTML event metadata extractor parses Open Graph and JSON-LD Event fields cleanly as unverified draft', () => {
  const sampleHtml = `
    <html>
      <head>
        <meta property="og:title" content="Africa Tech Summit 2027" />
        <meta property="og:description" content="Pan-African tech conference in Nairobi." />
        <meta property="og:image" content="https://example.org/banner.jpg" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Event",
            "name": "Africa Tech Summit Nairobi 2027",
            "startDate": "2027-02-10T09:00:00+03:00",
            "location": { "@type": "Place", "name": "Sarit Expo Centre", "address": { "addressLocality": "Nairobi", "addressCountry": "Kenya" } },
            "organizer": { "@type": "Organization", "name": "Africa Tech Summit" }
          }
        </script>
      </head>
      <body></body>
    </html>
  `;

  const draft = extractEventMetadataFromHtml(sampleHtml, 'https://www.africatechsummit.com/nairobi/');
  assert.equal(draft.title, 'Africa Tech Summit Nairobi 2027');
  assert.equal(draft.organizer_name, 'Africa Tech Summit');
  assert.equal(draft.location, 'Sarit Expo Centre, Nairobi, Kenya');
  assert.equal(draft.is_verified, false);
});

test('Real events catalog entries have valid dates, official URLs, and strictly unique images', () => {
  assert.ok(REAL_EVENTS_CATALOG.length >= 20);
  const seenImages = new Set();

  for (const ev of REAL_EVENTS_CATALOG) {
    assert.ok(ev.title.length > 3);
    assert.ok(!Number.isNaN(Date.parse(ev.start_at)), `Invalid start_at on ${ev.title}`);
    if (ev.management_type === 'external') {
      assert.match(ev.source_url, /^https:\/\//, `Missing https source_url on ${ev.title}`);
      assert.match(ev.registration_url, /^https:\/\//, `Missing https registration_url on ${ev.title}`);
    }
    if (ev.cover_image_url) {
      assert.equal(
        seenImages.has(ev.cover_image_url),
        false,
        `Duplicate cover_image_url detected on ${ev.title}: ${ev.cover_image_url}`
      );
      seenImages.add(ev.cover_image_url);
    }
  }
});
