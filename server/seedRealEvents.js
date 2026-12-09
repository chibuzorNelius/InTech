import 'dotenv/config';
import { getSupabaseAdmin } from './supabaseAdmin.js';
import { REAL_EVENTS_CATALOG, RETIRED_CATALOG_SLUGS } from './realEventsCatalog.js';

export async function seedRealEvents(supabaseAdmin) {
  const { data: categories, error: catError } = await supabaseAdmin
    .from('categories')
    .select('id, slug');

  if (catError) {
    throw new Error(`Failed to fetch categories: ${catError.message}`);
  }

  const categoryBySlug = new Map((categories || []).map((c) => [c.slug, c.id]));

  if (Array.isArray(RETIRED_CATALOG_SLUGS) && RETIRED_CATALOG_SLUGS.length > 0) {
    await supabaseAdmin.from('events').delete().in('slug', RETIRED_CATALOG_SLUGS);
  }

  let upserted = 0;

  for (const item of REAL_EVENTS_CATALOG) {
    const categoryId = categoryBySlug.get(item.category_slug) || null;
    const {
      category_slug: _unusedSlug,
      ticket_types: ticketTypes,
      gallery_images: galleryImages,
      ...eventFields
    } = item;

    const payload = {
      ...eventFields,
      cover_image_url: eventFields.cover_image_url || '',
      category_id: categoryId,
      last_verified_at: new Date().toISOString(),
    };

    const { data: eventRow, error: eventError } = await supabaseAdmin
      .from('events')
      .upsert(payload, { onConflict: 'slug' })
      .select('id, slug')
      .single();

    if (eventError) {
      throw new Error(`Failed to upsert "${item.title}": ${eventError.message}`);
    }

    // Always resync event_images cleanly so clearing cover_image_url removes stale reused images
    if (eventRow) {
      const targetImages =
        Array.isArray(galleryImages) && galleryImages.length > 0
          ? galleryImages.filter(Boolean)
          : payload.cover_image_url
            ? [payload.cover_image_url]
            : [];

      await supabaseAdmin.from('event_images').delete().eq('event_id', eventRow.id);
      if (targetImages.length > 0) {
        await supabaseAdmin.from('event_images').insert(
          targetImages.map((url, idx) => ({
            event_id: eventRow.id,
            image_url: url,
            caption: `${item.title} — View ${idx + 1}`,
            is_primary: idx === 0,
            display_order: idx,
          }))
        );
      }
    }

    // Seed ticket types idempotently when defined
    if (eventRow && Array.isArray(ticketTypes) && ticketTypes.length > 0) {
      const { data: existingTickets } = await supabaseAdmin
        .from('ticket_types')
        .select('id, name')
        .eq('event_id', eventRow.id);

      const existingNames = new Set((existingTickets || []).map((t) => t.name));
      const missingTickets = ticketTypes.filter((tt) => !existingNames.has(tt.name));

      if (missingTickets.length > 0) {
        await supabaseAdmin.from('ticket_types').insert(
          missingTickets.map((tt) => ({
            ...tt,
            event_id: eventRow.id,
          }))
        );
      }
    }

    upserted += 1;
  }

  return { upserted };
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seedRealEvents.js');
if (isDirectRun) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in environment.');
    process.exit(1);
  }
  seedRealEvents(admin)
    .then((res) => {
      console.log(`Seeded ${res.upserted} verified real events into Supabase.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}
