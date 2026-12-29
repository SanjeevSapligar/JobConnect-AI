# Employer Team Invitations — Staging Setup

This feature is committed to the `development` branch only. It is not live until the Employer Team foundation migration is reviewed and applied to the **JobConnect-Staging** Supabase project.

## Server environment variable

Configure the following variable in the Vercel project connected to the development branch, using the **JobConnect-Staging** Supabase project's service-role key:

- `SUPABASE_SERVICE_ROLE_KEY`

Keep the key server-only:
- Do not prefix it with `NEXT_PUBLIC_`.
- Do not put it in browser code, GitHub source, screenshots, chat messages, or client-visible environment variables.
- Do not use the production project's service-role key in the staging deployment.
- Redeploy the development deployment after adding the variable.

The route also uses the existing `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` values to verify the signed-in caller.

## Invitation flow

1. An authenticated user calls the Next.js server route.
2. The route verifies the access token with Supabase Auth.
3. The route reads the caller's profile using the server-side key and requires an active `EMPLOYER` profile.
4. The server sends a Supabase Auth invitation with `EMPLOYER_TEAM`, the caller's employer ID, the selected team role and the invitee's name.
5. The database signup trigger creates a pending team profile and pending membership. It marks the source as `INVITATION` when Supabase has populated `auth.users.invited_at`.
6. The Employer Admin must still approve the pending membership. Invitation acceptance alone grants no employer workspace access.

## Before enabling

- Review and validate `202612290001_employer_team_foundation.sql` against a disposable PostgreSQL database matching the staging schema.
- Apply the migration only to JobConnect-Staging after validation.
- Confirm the Supabase Auth email/invite template and redirect URL are configured for the staging app.
- Add the staging-only server environment variable and redeploy.
- Test an invitation, email acceptance, pending state, Employer Admin approval, and access isolation using test accounts.
- Verify that a pending invitee cannot read employer jobs, applications, candidates, interviews, or recordings.

No migration or environment variable has been applied by this documentation commit.
