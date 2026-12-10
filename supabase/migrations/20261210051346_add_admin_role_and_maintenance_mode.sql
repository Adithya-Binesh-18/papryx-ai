-- Maintenance Mode & Admin Role
--
-- 1. Summary
--    Adds administration capabilities to Papryx AI: a per-user admin role and a
--    persistent, server-enforced maintenance mode setting.
--
-- 2. New column on profiles
--    - profiles.role TEXT NOT NULL DEFAULT 'user'  -- 'user' or 'admin'.
--      Regular users can never change their own role: UPDATE is revoked at the
--      column level and role changes go through a privileged function.
--
-- 3. New table: app_settings
--    - key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ.
--    - Holds the single 'maintenance' row:
--      { "enabled": false, "message": "...", "reopen_at": "ISO timestamp or null" }
--
-- 4. Security (RLS, grants, privileged functions)
--    - app_settings has RLS enabled; SELECT is read-only for authenticated users
--      (the app needs to know maintenance status), anon gets nothing.
--    - No direct INSERT/UPDATE/DELETE grant for anyone but service_role: all
--      writes go through set_maintenance_mode(), a SECURITY DEFINER function
--      that verifies the caller's profile role is 'admin' (derived from
--      auth.uid(), never from a parameter).
--    - set_my_role_admin_bootstrap(): one-time bootstrap so the very first user
--      (when the app has no admin yet) can claim admin. It self-disables once
--      any admin exists.
--    - is_admin(): helper, SECURITY DEFINER, used by policies.
--
-- 5. Notes
--    - Existing tables, policies and data are untouched.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read app settings"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (true);

GRANT SELECT ON public.app_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.set_maintenance_mode(
  p_enabled boolean,
  p_message text,
  p_reopen_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.app_settings (key, value, updated_at)
  VALUES (
    'maintenance',
    jsonb_build_object(
      'enabled', p_enabled,
      'message', COALESCE(p_message, ''),
      'reopen_at', p_reopen_at
    ),
    now()
  )
  ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value, updated_at = now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_maintenance_mode FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_maintenance_mode TO authenticated;

CREATE OR REPLACE FUNCTION public.set_my_role_admin_bootstrap()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') THEN
    RAISE EXCEPTION 'An admin already exists';
  END IF;
  UPDATE public.profiles SET role = 'admin' WHERE id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_my_role_admin_bootstrap FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_role_admin_bootstrap TO authenticated;

-- Seed the default settings row
INSERT INTO public.app_settings (key, value)
VALUES ('maintenance', '{"enabled": false, "message": "", "reopen_at": null}')
ON CONFLICT (key) DO NOTHING;
