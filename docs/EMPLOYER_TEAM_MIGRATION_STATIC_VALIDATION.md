# Employer Team Migration — Static Validation Report

Date: 2026-12-29
Branch: development
Database target: JobConnect-Staging only
Status: Static source/schema review completed; live PostgreSQL validation NOT performed.

## Sources checked

- Original staging policy export: 41 policies across 12 tables.
- Profile CHECK constraints: role and status.
- Profile/jobs/employer_branding column export.
- Existing function definitions, including public.handle_new_user().
- Foreign-key export for applications, candidates, jobs and related tables.
- Phase 1 and Phase 2 migration files in this repository.

## Confirmed schema details

- profiles.role allows CANDIDATE, EMPLOYER, RECRUITMENT_STAFF, SUPER_ADMIN; Phase 1 adds EMPLOYER_TEAM.
- profiles.status allows PENDING, ACTIVE, SUSPENDED.
- profiles has updated_at.
- jobs.employer_id references profiles.id.
- applications.job_id references jobs.id and applications.candidate_id references profiles.id.
- candidates.user_id references profiles.id.
- Existing employer policy names referenced by Phase 2 match the supplied policy export.
- Existing candidate self-service policies and Super Admin report policy are preserved.
- Current signup trigger calls public.handle_new_user(); its supplied definition previously coerced all roles other than CANDIDATE/EMPLOYER to CANDIDATE.

## Static issues found and corrected

1. **Application ownership mutation risk:** an UPDATE RLS policy controls rows but does not limit changed columns. Phase 2 now revokes table-level UPDATE and grants UPDATE(status) only, preventing employer users from changing candidate_id or job_id through the normal authenticated role.
2. **Vacancy ownership mutation risk:** Phase 2 now revokes table-level UPDATE and grants update access only to the known editable vacancy fields. id, employer_id and timestamps are not granted.
3. **Employer Admin team roster visibility:** the original profile SELECT policies did not provide a way for an Employer Admin to read profile rows for their team members. Phase 2 adds a scoped policy for team profile rows linked to that Employer Admin's memberships.
4. **Inactive recruiter assignment metadata:** Phase 1 initially allowed any assigned user to read their assignment rows even after membership suspension. It now requires an approved RECRUITER membership for self-read; Employer Admin retains access to their employer's assignment rows.

## Important design boundaries

- The authenticated-users-can-view-active-jobs policy remains unchanged. Active job listings remain visible to authenticated users as before. Recruiter assignment restrictions apply to employer workspace/private vacancy access and applicant records.
- Candidate employment history, candidate interview recordings and candidate_profiles remain without employer/team read policies.
- employer_branding remains Employer Admin-only.
- job_applications remains unchanged; the current application workflow uses applications.
- HR_MANAGER can manage employer vacancies and applications. RECRUITER access to employer workspace data is restricted to assigned jobs.
- Employer Admin alone approves/rejects/suspends members and assigns recruiters to jobs.
- Self-registration creates only a PENDING team profile and PENDING membership. It does not grant workspace access.
- Invitations are not implemented. A server-side invitation flow remains required; service-role credentials must never be placed in browser code.

## Not validated yet — do not execute

This environment has no connection to the user's Supabase project and no PostgreSQL client/parser available. Therefore, the following remain unverified:
- SQL parsing/compilation against the actual PostgreSQL version and extensions.
- Actual trigger name and trigger attachment in the live staging project at execution time.
- Function owner privileges, RLS bypass behavior, FORCE ROW LEVEL SECURITY settings and grants.
- Any schema drift since the supplied CSV exports.
- Runtime RLS outcomes for authenticated test users.
- UI compatibility with column-level UPDATE grants.

## Required next validation

1. Confirm current staging schema and trigger state with read-only queries.
2. Apply migrations only to a disposable clone/test project first.
3. Run the test matrix in docs/EMPLOYER_TEAM_PHASE2_SECURITY_TESTS.md with separate accounts for two employers and multiple membership states.
4. Re-test candidate, Employer Admin, Super Admin and internal Recruitment Staff flows.
5. Only after all checks pass, consider applying to JobConnect-Staging. Never apply to production as part of this work.

**Conclusion:** the source/schema consistency review is materially improved and static issues found in the draft have been corrected. The migrations are still review drafts, not certified executable SQL.
