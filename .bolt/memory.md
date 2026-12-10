# Project memory

## Product intent & audience

- Papryx AI is an AI-powered question paper generator. End users generate question papers; a small set of administrators manage site settings.
- Feature scope so far: Maintenance Mode management added to an Admin Dashboard — enable/disable toggle, customizable announcement, estimated reopening date/time; non-admins see a branded maintenance page with countdown; admins retain full access.

## Brand personality & voice

- Professional, trustworthy tone; maintenance UI is branded and polished rather than bare.

## Visual design & UX direction

- Existing app styling is preserved; new features match the current design system (no redesign).
- Maintenance gate is a full-screen branded page across all routes, showing the announcement and a live countdown, with a discreet "Are you an administrator?" link to `/admin`.
- Admin area lives at `/admin`, surfaced in the top navbar only to admins; Maintenance Mode section contains toggle, announcement textarea, and date/time picker.

## Decisions, constraints & rationale

- Stack: React frontend with Supabase (auth, database, edge functions); admin check and maintenance enforcement happen server-side (edge function blocks paper generation during maintenance), not just UI hiding.
- Admin identity: a `role` field on the profiles table is the secure source of truth; RLS locked so users cannot self-promote or write maintenance settings; column-level lockdown and tightened grants as defense-in-depth.
- Maintenance settings persist in a new settings table (on/off, message, estimated reopening), guarded by RLS.
- Admin bootstrap: first signup can be promoted to admin; bootstrap closes once an admin exists.
- Constraint: never break or rebuild existing features, auth, database structure, or styling — additive changes only.

## Open questions & assumptions

- No users registered yet at time of implementation; awaiting the owner's email to promote the first administrator.
- Assumed a single admin role (not granular permissions) suffices for now.