-- Defense-in-depth: narrow table grants
--
-- 1. Summary
--    RLS already blocks unauthorized writes, but the default grants let any
--    role attempt INSERT/UPDATE/DELETE. This migration removes write access at
--    the grant level too, so privileged changes are only possible through the
--    admin-checked function.
--
-- 2. Changes
--    - app_settings: authenticated keeps SELECT only; anon loses all privileges.
--      The service role (used by edge functions) is unaffected.
--    - profiles: INSERT limited to non-privileged columns (id, display_name,
--      email, username) so a missing profile row can never be created with
--      role='admin'.

REVOKE ALL ON public.app_settings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.app_settings FROM authenticated;

REVOKE INSERT ON public.profiles FROM authenticated;
GRANT INSERT (id, display_name, email, username) ON public.profiles TO authenticated;
