-- Migration 003: Ensure self-profile insert policy (restricted to role='user') and backfill existing auth.users

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (
    auth.uid() = id
    AND role = 'user'
    AND account_status = 'active'
  );

INSERT INTO public.profiles (id, display_name, username, role, account_status)
SELECT
  u.id,
  COALESCE(
    NULLIF(TRIM(u.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
    'InTech Member'
  ),
  LOWER(
    regexp_replace(
      COALESCE(
        NULLIF(TRIM(u.raw_user_meta_data ->> 'display_name'), ''),
        NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
        'member'
      ),
      '[^a-zA-Z0-9]+',
      '-',
      'g'
    )
  ) || '-' || substr(u.id::text, 1, 6),
  'user',
  'active'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;
