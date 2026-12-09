-- InTech Platform — Initial Idempotent PostgreSQL & RLS Schema Migration
-- Compatible with Supabase PostgreSQL 15+

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Utility: updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 3. Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'InTech Member',
  username TEXT UNIQUE,
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  interests TEXT[] NOT NULL DEFAULT '{}',
  skills TEXT[] NOT NULL DEFAULT '{}',
  is_public BOOLEAN NOT NULL DEFAULT false,
  show_saved_public BOOLEAN NOT NULL DEFAULT false,
  show_activity_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Admin authorization helper (SECURITY DEFINER avoids recursive RLS lookup)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND account_status = 'active'
  );
$$;

-- 5. Reliable profile creation on auth.users signup (never trusts client metadata for role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name TEXT;
  v_username TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'InTech Member'
  );

  v_username := LOWER(
    regexp_replace(v_display_name, '[^a-zA-Z0-9]+', '-', 'g')
  ) || '-' || substr(NEW.id::text, 1, 6);

  INSERT INTO public.profiles (id, display_name, username, role, account_status)
  VALUES (NEW.id, v_display_name, v_username, 'user', 'active')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Prevent ordinary users from escalating role or changing account_status
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / postgres migrations (auth.uid() IS NULL) or active admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Only administrators can change account status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 7. Categories table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_approved BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);

-- 8. Events table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  description TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  management_type TEXT NOT NULL DEFAULT 'external' CHECK (management_type IN ('external', 'intech')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived', 'draft')),
  rejection_reason TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ,
  application_deadline TIMESTAMPTZ,
  format TEXT NOT NULL DEFAULT 'in_person' CHECK (format IN ('in_person', 'online', 'hybrid')),
  location TEXT NOT NULL DEFAULT 'Online',
  city TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  organizer_name TEXT NOT NULL,
  organizer_website TEXT NOT NULL DEFAULT '',
  organizer_contact TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  registration_url TEXT NOT NULL DEFAULT '',
  price_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  is_free BOOLEAN NOT NULL DEFAULT true,
  price_verified BOOLEAN NOT NULL DEFAULT false,
  eligibility TEXT NOT NULL DEFAULT '',
  schedule TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  cover_image_url TEXT NOT NULL DEFAULT '',
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_event_dates_valid CHECK (end_at IS NULL OR end_at >= start_at)
);

CREATE INDEX IF NOT EXISTS idx_events_status_start ON public.events(status, start_at);
CREATE INDEX IF NOT EXISTS idx_events_category ON public.events(category_id);
CREATE INDEX IF NOT EXISTS idx_events_submitted_by ON public.events(submitted_by);
CREATE INDEX IF NOT EXISTS idx_events_featured ON public.events(is_featured) WHERE status = 'approved';

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent ordinary users from approving/publishing events or forging verification metadata
CREATE OR REPLACE FUNCTION public.enforce_event_moderation_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      NEW.is_featured := false;
      NEW.verified_by := NULL;
      NEW.last_verified_at := NULL;
      NEW.rejection_reason := NULL;
      NEW.submitted_by := auth.uid();
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.submitted_by IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'You can only edit your own event submissions.';
      END IF;
      -- Editing a submission resets approval or preserves non-approved state; never self-approves
      IF NEW.status IS DISTINCT FROM 'pending' AND NEW.status IS DISTINCT FROM 'draft' THEN
        NEW.status := 'pending';
      END IF;
      NEW.is_featured := OLD.is_featured;
      NEW.verified_by := OLD.verified_by;
      NEW.last_verified_at := OLD.last_verified_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_event_moderation ON public.events;
CREATE TRIGGER trg_enforce_event_moderation
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_event_moderation_rules();

-- 9. Event Images table (one-to-many for gallery support)
CREATE TABLE IF NOT EXISTS public.event_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_images_event ON public.event_images(event_id, display_order);

-- 10. Ticket Types table (for InTech-managed events)
CREATE TABLE IF NOT EXISTS public.ticket_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  capacity INT CHECK (capacity IS NULL OR capacity > 0),
  sold_count INT NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_types_event ON public.ticket_types(event_id);

-- 11. Saved Events (My Budget / Opportunity Planner)
CREATE TABLE IF NOT EXISTS public.saved_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  planning_status TEXT NOT NULL DEFAULT 'interested' CHECK (planning_status IN ('interested', 'planning_to_apply', 'applied', 'registered')),
  notes TEXT NOT NULL DEFAULT '',
  estimated_extra_cost NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (estimated_extra_cost >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_events_user ON public.saved_events(user_id);

DROP TRIGGER IF EXISTS trg_saved_events_updated_at ON public.saved_events;
CREATE TRIGGER trg_saved_events_updated_at
  BEFORE UPDATE ON public.saved_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 12. Event Activities (Applications, External Self-Reports, Attendance History)
CREATE TABLE IF NOT EXISTS public.event_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  activity_status TEXT NOT NULL CHECK (activity_status IN ('saved', 'planning_to_apply', 'applied', 'registered', 'booking_pending', 'booking_confirmed', 'attended', 'cancelled')),
  verification_source TEXT NOT NULL DEFAULT 'self_reported' CHECK (verification_source IN ('self_reported', 'intech_booking', 'admin_verified', 'checkin_confirmed')),
  notes TEXT NOT NULL DEFAULT '',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_event_activities_user ON public.event_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_event_activities_event ON public.event_activities(event_id);

DROP TRIGGER IF EXISTS trg_event_activities_updated_at ON public.event_activities;
CREATE TRIGGER trg_event_activities_updated_at
  BEFORE UPDATE ON public.event_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent ordinary users from forging verified activity statuses
CREATE OR REPLACE FUNCTION public.enforce_activity_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.verification_source := 'self_reported';
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
    IF NEW.activity_status IN ('booking_confirmed', 'booking_pending') THEN
      RAISE EXCEPTION 'Booking activity statuses are managed by the InTech booking system.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_activity_verification ON public.event_activities;
CREATE TRIGGER trg_enforce_activity_verification
  BEFORE INSERT OR UPDATE ON public.event_activities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_verification();

-- 13. Bookings (InTech-Managed Simulated Checkout Records)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ticket_type_id UUID REFERENCES public.ticket_types(id) ON DELETE SET NULL,
  quantity INT NOT NULL CHECK (quantity >= 1 AND quantity <= 10),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'demo_paid', 'cancelled')),
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  payment_provider TEXT NOT NULL DEFAULT 'intech_demo_gateway',
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_event ON public.bookings(event_id);

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. Event Flags (Community reports for outdated/inaccurate listings)
CREATE TABLE IF NOT EXISTS public.event_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  reported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin() OR is_public = true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id AND role = 'user' AND account_status = 'active');

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- Categories policies
DROP POLICY IF EXISTS "Public can read approved categories" ON public.categories;
CREATE POLICY "Public can read approved categories" ON public.categories
  FOR SELECT USING (is_approved = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage categories" ON public.categories;
CREATE POLICY "Admins manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Events policies
DROP POLICY IF EXISTS "Public can read approved events" ON public.events;
CREATE POLICY "Public can read approved events" ON public.events
  FOR SELECT USING (
    status = 'approved'
    OR auth.uid() = submitted_by
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Authenticated users can submit events" ON public.events;
CREATE POLICY "Authenticated users can submit events" ON public.events
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = submitted_by);

DROP POLICY IF EXISTS "Submitters can edit own pending events or admins any" ON public.events;
CREATE POLICY "Submitters can edit own pending events or admins any" ON public.events
  FOR UPDATE USING (
    public.is_admin()
    OR (auth.uid() = submitted_by AND status IN ('pending', 'rejected', 'draft'))
  )
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = submitted_by)
  );

DROP POLICY IF EXISTS "Admins can delete events" ON public.events;
CREATE POLICY "Admins can delete events" ON public.events
  FOR DELETE USING (public.is_admin());

-- Event Images policies
DROP POLICY IF EXISTS "Read event images for accessible events" ON public.event_images;
CREATE POLICY "Read event images for accessible events" ON public.event_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_images.event_id
        AND (e.status = 'approved' OR e.submitted_by = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Authenticated users upload images for own events" ON public.event_images;
CREATE POLICY "Authenticated users upload images for own events" ON public.event_images
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND (
      public.is_admin() OR EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_images.event_id AND e.submitted_by = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users delete own pending event images or admin" ON public.event_images;
CREATE POLICY "Users delete own pending event images or admin" ON public.event_images
  FOR DELETE USING (
    public.is_admin() OR uploaded_by = auth.uid()
  );

-- Ticket Types policies
DROP POLICY IF EXISTS "Read ticket types for visible events" ON public.ticket_types;
CREATE POLICY "Read ticket types for visible events" ON public.ticket_types
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = ticket_types.event_id
        AND (e.status = 'approved' OR e.submitted_by = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Admins or event submitters manage ticket types" ON public.ticket_types;
CREATE POLICY "Admins or event submitters manage ticket types" ON public.ticket_types
  FOR ALL USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = ticket_types.event_id AND e.submitted_by = auth.uid() AND e.status IN ('pending', 'draft')
    )
  ) WITH CHECK (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = ticket_types.event_id AND e.submitted_by = auth.uid() AND e.status IN ('pending', 'draft')
    )
  );

-- Saved Events policies
DROP POLICY IF EXISTS "Users manage own saved events" ON public.saved_events;
CREATE POLICY "Users manage own saved events" ON public.saved_events
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

-- Event Activities policies
DROP POLICY IF EXISTS "Users manage own event activities" ON public.event_activities;
CREATE POLICY "Users manage own event activities" ON public.event_activities
  FOR ALL USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = event_activities.user_id
        AND p.is_public = true
        AND p.show_activity_public = true
        AND event_activities.activity_status IN ('applied', 'registered', 'attended')
    )
  )
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Bookings policies (strict: users only read own bookings; inserts/updates happen via server API or admin)
DROP POLICY IF EXISTS "Users read own bookings and admins read all" ON public.bookings;
CREATE POLICY "Users read own bookings and admins read all" ON public.bookings
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage bookings" ON public.bookings;
CREATE POLICY "Admins manage bookings" ON public.bookings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Event Flags policies
DROP POLICY IF EXISTS "Authenticated users can flag events" ON public.event_flags;
CREATE POLICY "Authenticated users can flag events" ON public.event_flags
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = reported_by);

DROP POLICY IF EXISTS "Admins manage event flags" ON public.event_flags;
CREATE POLICY "Admins manage event flags" ON public.event_flags
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Audit Logs policies
DROP POLICY IF EXISTS "Admins read and write audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins read and write audit logs" ON public.admin_audit_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- STORAGE BUCKET & POLICIES (event-media)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'event-media',
  'event-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access for event media" ON storage.objects;
CREATE POLICY "Public read access for event media" ON storage.objects
  FOR SELECT USING (bucket_id = 'event-media');

DROP POLICY IF EXISTS "Authenticated users upload into own folder" ON storage.objects;
CREATE POLICY "Authenticated users upload into own folder" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'event-media'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own uploaded media or admins" ON storage.objects;
CREATE POLICY "Users delete own uploaded media or admins" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'event-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- ============================================================================
-- INITIAL APPROVED CATEGORIES
-- ============================================================================
INSERT INTO public.categories (name, slug, description, is_approved, display_order) VALUES
  ('Hackathons', 'hackathons', 'Time-boxed software, hardware, and innovation build sprints.', true, 1),
  ('Technology Conferences', 'technology-conferences', 'Flagship summits, developer conferences, and industry forums.', true, 2),
  ('Developer Meetups', 'developer-meetups', 'Community-led engineering sessions and local chapter gatherings.', true, 3),
  ('Workshops & Training', 'workshops-training', 'Hands-on technical labs, bootcamps, and intensive skill workshops.', true, 4),
  ('Coding Competitions', 'coding-competitions', 'Algorithmic contests, data science challenges, and competitive programming.', true, 5),
  ('Startup & Entrepreneurship', 'startup-entrepreneurship', 'Founder summits, pitch competitions, and venture ecosystems.', true, 6),
  ('AI & Machine Learning', 'ai-machine-learning', 'Artificial intelligence research, applied ML, and generative AI tracks.', true, 7),
  ('Cybersecurity', 'cybersecurity', 'Information security summits, defensive engineering, and CTF challenges.', true, 8),
  ('Product Design & UI/UX', 'product-design-ui-ux', 'Design systems, user research, and digital product craft events.', true, 9),
  ('Cloud & Software Engineering', 'cloud-software-engineering', 'Distributed systems, Kubernetes, DevOps, and platform architecture.', true, 10),
  ('Scholarships & Fellowships', 'scholarships-fellowships', 'Funded research fellowships, tech grants, and leadership cohorts.', true, 11)
ON CONFLICT (slug) DO NOTHING;
