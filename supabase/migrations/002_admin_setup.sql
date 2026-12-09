-- InTech Platform — Administrator Promotion Helper
-- Run this manually in the Supabase SQL Editor AFTER signing up your admin user account.
-- Replace 'your-admin-email@example.com' with the exact email address of the registered user.

UPDATE public.profiles
SET role = 'admin', account_status = 'active'
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'your-admin-email@example.com' LIMIT 1
);
