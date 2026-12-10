-- Lock down profile columns users may change
--
-- 1. Summary
--    The profiles table now includes a privileged "role" column. The existing
--    row-level policy let users update their own row, which would also let them
--    make themselves an admin. This migration restricts self-updates to the
--    user-content columns only (username, display_name).
--
-- 2. Security changes
--    - REVOKE the table-wide UPDATE from "authenticated" (SELECT/INSERT stay).
--    - GRANT UPDATE only on username and display_name to "authenticated".
--    - RLS policies unchanged: users still only touch their own row.
--
-- 3. Notes
--    - The app's username prompt only writes username/display_name, so no
--      application change is needed.

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (username, display_name) ON public.profiles TO authenticated;
