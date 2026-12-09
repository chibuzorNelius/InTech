import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authenticateRequest,
  getSupabaseAdmin,
  getSupabaseConfig,
  requireAdmin,
} from './supabaseAdmin.js';
import {
  generateBookingReference,
  processDemoPayment,
  validateAndComputeTotals,
} from './paymentService.js';
import { importEventFromExternalUrl } from './urlImporter.js';
import { seedRealEvents } from './seedRealEvents.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const app = express();
app.use(express.json({ limit: '1mb' }));

// Lightweight health check (never exposes secret keys or env internals)
app.get('/api/health', (_req, res) => {
  const cfg = getSupabaseConfig();
  res.json({
    ok: true,
    status: cfg.isConfigured && cfg.isClientConfigured ? 'healthy' : 'degraded',
  });
});

// Ensure authenticated user has a public.profiles row (prevents FK 23503 on saved_events/bookings/submissions)
app.post('/api/auth/ensure-profile', authenticateRequest, async (req, res) => {
  const { data: fullProfile } = await req.supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', req.authUser.id)
    .maybeSingle();

  return res.json({ profile: fullProfile || req.userProfile });
});

// Simulated Checkout for InTech-Managed Events (authoritative server-side price & total computation)
app.post('/api/bookings/checkout', authenticateRequest, async (req, res) => {
  try {
    const { eventId, ticketTypeId, quantity, idempotencyKey } = req.body || {};
    if (!eventId) {
      return res.status(400).json({ error: 'Event ID is required.' });
    }

    const supabaseAdmin = req.supabaseAdmin;

    // Prevent duplicate submission if idempotencyKey is supplied
    if (idempotencyKey) {
      const { data: existing } = await supabaseAdmin
        .from('bookings')
        .select('*')
        .eq('idempotency_key', String(idempotencyKey))
        .eq('user_id', req.authUser.id)
        .maybeSingle();

      if (existing) {
        return res.status(200).json({
          booking: existing,
          isSimulated: true,
          message: 'Existing simulated booking retrieved.',
        });
      }
    }

    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, title, management_type, status, price_amount, currency, is_free, start_at')
      .eq('id', eventId)
      .single();

    if (eventError || !event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    if (event.status !== 'approved') {
      return res.status(400).json({ error: 'Bookings are only available for approved events.' });
    }

    if (event.management_type !== 'intech') {
      return res.status(400).json({
        error: 'This event is managed externally. Please register on the official event website.',
      });
    }

    let unitPrice = event.is_free ? 0 : Number(event.price_amount || 0);
    let currency = event.currency || 'NGN';
    let resolvedTicketTypeId = null;

    if (ticketTypeId) {
      const { data: ticketType, error: ttError } = await supabaseAdmin
        .from('ticket_types')
        .select('id, event_id, name, price_amount, currency, capacity, sold_count, is_active')
        .eq('id', ticketTypeId)
        .eq('event_id', eventId)
        .single();

      if (ttError || !ticketType || !ticketType.is_active) {
        return res.status(400).json({ error: 'Selected ticket type is unavailable.' });
      }

      if (
        ticketType.capacity !== null &&
        ticketType.sold_count + Number(quantity || 1) > ticketType.capacity
      ) {
        return res.status(409).json({ error: 'Not enough remaining tickets for this tier.' });
      }

      unitPrice = Number(ticketType.price_amount || 0);
      currency = ticketType.currency || currency;
      resolvedTicketTypeId = ticketType.id;
    }

    const totals = validateAndComputeTotals({ unitPrice, quantity, currency });
    const paymentResult = await processDemoPayment({
      userId: req.authUser.id,
      eventId: event.id,
      amount: totals.totalAmount,
      currency: totals.currency,
    });

    const bookingReference = generateBookingReference();

    const { data: booking, error: insertError } = await supabaseAdmin
      .from('bookings')
      .insert({
        booking_reference: bookingReference,
        user_id: req.authUser.id,
        event_id: event.id,
        ticket_type_id: resolvedTicketTypeId,
        quantity: totals.quantity,
        unit_price: totals.unitPrice,
        total_amount: totals.totalAmount,
        currency: totals.currency,
        payment_status: paymentResult.paymentStatus,
        is_simulated: true,
        payment_provider: paymentResult.provider,
        idempotency_key: idempotencyKey ? String(idempotencyKey) : null,
      })
      .select('*, events(id, title, start_at, location, format, cover_image_url), ticket_types(id, name)')
      .single();

    if (insertError) {
      return res.status(500).json({ error: `Could not save booking: ${insertError.message}` });
    }

    if (resolvedTicketTypeId) {
      const { data: ttRow } = await supabaseAdmin
        .from('ticket_types')
        .select('sold_count')
        .eq('id', resolvedTicketTypeId)
        .single();
      if (ttRow) {
        await supabaseAdmin
          .from('ticket_types')
          .update({ sold_count: ttRow.sold_count + totals.quantity })
          .eq('id', resolvedTicketTypeId);
      }
    }

    await supabaseAdmin.from('event_activities').upsert(
      {
        user_id: req.authUser.id,
        event_id: event.id,
        activity_status: 'booking_confirmed',
        verification_source: 'intech_booking',
        notes: `Simulated booking ${bookingReference} (${totals.quantity} ticket${totals.quantity > 1 ? 's' : ''})`,
        verified_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,event_id' }
    );

    return res.status(201).json({
      booking,
      payment: paymentResult,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Simulated booking failed.' });
  }
});

// Public profile view (strictly filters out emails, private bookings, and unshared data)
app.get('/api/public/profile/:username', async (req, res) => {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    console.error('[server] Public profile unavailable: admin client not initialized.');
    return res.status(503).json({ error: 'Profile service is temporarily unavailable.' });
  }

  const username = String(req.params.username || '').trim();
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, username, bio, avatar_url, location, interests, skills, is_public, show_activity_public, created_at')
    .eq('username', username)
    .eq('is_public', true)
    .eq('account_status', 'active')
    .maybeSingle();

  if (error || !profile) {
    return res.status(404).json({ error: 'Public profile not found.' });
  }

  let activities = [];
  if (profile.show_activity_public) {
    const { data: actRows } = await supabaseAdmin
      .from('event_activities')
      .select('id, activity_status, verification_source, verified_at, created_at, events(id, title, slug, start_at, location, format, category_id, categories(name))')
      .eq('user_id', profile.id)
      .in('activity_status', ['applied', 'registered', 'attended'])
      .order('created_at', { ascending: false })
      .limit(30);
    activities = actRows || [];
  }

  return res.json({ profile, activities });
});

// Admin Overview Metrics
app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  try {
    const sb = req.supabaseAdmin;
    const [
      usersRes,
      eventsRes,
      bookingsRes,
      activitiesRes,
      flagsRes,
      logsRes,
    ] = await Promise.all([
      sb.from('profiles').select('id, display_name, username, role, account_status, created_at'),
      sb.from('events').select('id, title, status, management_type, start_at, created_at, submitted_by, organizer_name'),
      sb.from('bookings').select('id, booking_reference, total_amount, currency, quantity, payment_status, is_simulated, created_at, event_id, user_id, events(title), profiles(display_name)'),
      sb.from('event_activities').select('id, activity_status, verification_source, created_at'),
      sb.from('event_flags').select('*, events(title), profiles(display_name)').order('created_at', { ascending: false }).limit(25),
      sb.from('admin_audit_logs').select('*, profiles:admin_id(display_name, username)').order('created_at', { ascending: false }).limit(30),
    ]);

    const users = usersRes.data || [];
    const events = eventsRes.data || [];
    const bookings = bookingsRes.data || [];
    const activities = activitiesRes.data || [];

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const simulatedTotalsByCurrency = bookings.reduce((acc, b) => {
      if (b.payment_status === 'demo_paid') {
        const cur = b.currency || 'NGN';
        acc[cur] = (acc[cur] || 0) + Number(b.total_amount || 0);
      }
      return acc;
    }, {});

    return res.json({
      metrics: {
        totalUsers: users.length,
        newUsersLast7Days: users.filter((u) => new Date(u.created_at) >= sevenDaysAgo).length,
        totalPublishedEvents: events.filter((e) => e.status === 'approved').length,
        pendingSubmissions: events.filter((e) => e.status === 'pending').length,
        rejectedSubmissions: events.filter((e) => e.status === 'rejected').length,
        archivedEvents: events.filter((e) => e.status === 'archived').length,
        upcomingApprovedEvents: events.filter((e) => e.status === 'approved' && new Date(e.start_at) >= now).length,
        totalBookings: bookings.length,
        simulatedTotalsByCurrency,
        totalActivities: activities.length,
        openFlags: (flagsRes.data || []).filter((f) => f.status === 'open').length,
      },
      recentLogs: logsRes.data || [],
      openFlags: flagsRes.data || [],
      recentBookings: bookings.slice(0, 25),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load admin overview.' });
  }
});

// Admin Users Listing with real activity & booking counts
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  try {
    const sb = req.supabaseAdmin;
    const [{ data: profiles }, { data: events }, { data: bookings }, { data: activities }] = await Promise.all([
      sb.from('profiles').select('*').order('created_at', { ascending: false }),
      sb.from('events').select('id, submitted_by, status'),
      sb.from('bookings').select('id, user_id, payment_status'),
      sb.from('event_activities').select('id, user_id, activity_status'),
    ]);

    const enriched = (profiles || []).map((p) => ({
      ...p,
      submissions_count: (events || []).filter((e) => e.submitted_by === p.id).length,
      bookings_count: (bookings || []).filter((b) => b.user_id === p.id).length,
      activities_count: (activities || []).filter((a) => a.user_id === p.id).length,
    }));

    return res.json({ users: enriched });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to list users.' });
  }
});

// SSRF-Protected Event URL Importer (Admin only, always outputs unverified draft)
app.post('/api/admin/import-url', requireAdmin, async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: 'Target event URL is required.' });
    }
    const draft = await importEventFromExternalUrl(url);
    return res.json({ draft });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not import metadata from URL.' });
  }
});

// Admin Action Handler (Approve, Reject, Archive, Verify Attendance, Suspend/Activate User, Seed Real Events)
app.post('/api/admin/action', requireAdmin, async (req, res) => {
  try {
    const { action, targetId, payload = {} } = req.body || {};
    const sb = req.supabaseAdmin;
    const adminId = req.authUser.id;

    if (!action) {
      return res.status(400).json({ error: 'Action name is required.' });
    }

    const writeAudit = async (targetType, resolvedId, details = {}) => {
      await sb.from('admin_audit_logs').insert({
        admin_id: adminId,
        action,
        target_type: targetType,
        target_id: String(resolvedId || 'system'),
        details,
      });
    };

    if (action === 'approve_event') {
      const { data, error } = await sb
        .from('events')
        .update({
          status: 'approved',
          rejection_reason: null,
          verified_by: adminId,
          last_verified_at: new Date().toISOString(),
        })
        .eq('id', targetId)
        .select('id, title, status')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('event', targetId, { title: data.title, status: 'approved' });
      return res.json({ event: data });
    }

    if (action === 'reject_event') {
      const reason = String(payload.reason || '').trim();
      if (!reason) {
        return res.status(400).json({ error: 'A rejection reason is required.' });
      }
      const { data, error } = await sb
        .from('events')
        .update({ status: 'rejected', rejection_reason: reason })
        .eq('id', targetId)
        .select('id, title, status, rejection_reason')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('event', targetId, { title: data.title, reason });
      return res.json({ event: data });
    }

    if (action === 'set_event_status') {
      const allowed = ['pending', 'approved', 'rejected', 'archived', 'draft'];
      if (!allowed.includes(payload.status)) {
        return res.status(400).json({ error: 'Invalid event status.' });
      }
      const { data, error } = await sb
        .from('events')
        .update({
          status: payload.status,
          is_featured: typeof payload.is_featured === 'boolean' ? payload.is_featured : undefined,
        })
        .eq('id', targetId)
        .select('id, title, status, is_featured')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('event', targetId, { status: data.status, is_featured: data.is_featured });
      return res.json({ event: data });
    }

    if (action === 'delete_event') {
      const { error } = await sb.from('events').delete().eq('id', targetId);
      if (error) throw new Error(error.message);
      await writeAudit('event', targetId, { deleted: true });
      return res.json({ deleted: true });
    }

    if (action === 'set_user_status') {
      if (targetId === adminId) {
        return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      }
      const status = payload.account_status === 'suspended' ? 'suspended' : 'active';
      const { data, error } = await sb
        .from('profiles')
        .update({ account_status: status })
        .eq('id', targetId)
        .select('id, display_name, account_status')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('profile', targetId, { account_status: status });
      return res.json({ profile: data });
    }

    if (action === 'resolve_flag') {
      const status = payload.status === 'dismissed' ? 'dismissed' : 'resolved';
      const { data, error } = await sb
        .from('event_flags')
        .update({ status })
        .eq('id', targetId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('event_flag', targetId, { status });
      return res.json({ flag: data });
    }

    if (action === 'verify_attendance') {
      const { data, error } = await sb
        .from('event_activities')
        .update({
          activity_status: 'attended',
          verification_source: 'admin_verified',
          verified_by: adminId,
          verified_at: new Date().toISOString(),
        })
        .eq('id', targetId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      await writeAudit('event_activity', targetId, { verification_source: 'admin_verified' });
      return res.json({ activity: data });
    }

    if (action === 'seed_real_events') {
      const result = await seedRealEvents(sb);
      await writeAudit('events', 'catalog-seed', result);
      return res.json(result);
    }

    return res.status(400).json({ error: `Unknown admin action: ${action}` });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Admin action failed.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT || 3000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build output not found. Run npm run build.');
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`InTech server listening on http://localhost:${port}`);
  });
}

startServer();
