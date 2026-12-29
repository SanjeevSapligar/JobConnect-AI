# Employer Team Phase 2 — Security Test Plan

Status: manual test plan; NOT executed.
Target: JobConnect-Staging only.
Depends on Phase 1 foundation migration and Phase 2 data-access migration.

## Test fixtures

Create test-only accounts and records in staging:
- Employer A: approved/ACTIVE.
- Employer B: approved/ACTIVE.
- Employer C: pending (if pending employers are supported in staging).
- HR Manager A: membership approved for Employer A.
- Recruiter A1: approved for Employer A and assigned to Job A1 only.
- Recruiter A2: approved for Employer A but not assigned to Job A1.
- Pending Recruiter A: pending membership for Employer A.
- Rejected Recruiter A: rejected membership for Employer A.
- Suspended Recruiter A: suspended membership for Employer A.
- HR Manager B and Recruiter B: approved members of Employer B.
- Candidate X: applied to Job A1.
- Candidate Y: applied to another Employer A job not assigned to Recruiter A1.
- Candidate Z: applied only to Employer B.
- Candidate N: has not applied to any employer job.
- At least one active and one draft/closed job for each employer.

Use test-only data. Do not use real candidate records or real resumes.

## Expected access matrix

| Data/action | Employer Admin A | HR Manager A | Recruiter A1 assigned to A1 | Recruiter A2 unassigned | Pending/rejected/suspended A |
|---|---:|---:|---:|---:|---:|
| Employer A private/draft jobs | Yes | Yes | A1 only | No | No |
| Employer A applications for A1 | Yes | Yes | Yes | No | No |
| Employer A applications for other jobs | Yes | Yes | No | No | No |
| Applicant profile for Candidate X | Yes | Yes | Yes | No | No |
| Applicant profile for Candidate Y | Yes | Yes | No | No | No |
| Candidate Z (Employer B applicant) | No | No | No | No | No |
| Candidate N (no application) | No | No | No | No | No |
| Candidate X CTC and languages | Yes | Yes | Yes | No | No |
| Candidate X interview sessions/reports | Yes | Yes | Yes | No | No |
| Candidate employment history | No | No | No | No | No |
| Candidate interview recordings | No | No | No | No | No |
| Candidate profile extension table | No | No | No | No | No |
| Employer branding | Admin only | No | No | No | No |
| Approve/reject/suspend team member | Yes, own team | No | No | No | No |

Notes:
- The existing general policy allowing authenticated users to SELECT ACTIVE jobs remains. Thus authenticated team users can see active job listings just like other authenticated users. The assigned-only rule applies to employer workspace/private job visibility and applicant data. If the product requires strict assigned-only access to every active job row, the public active-job policy must be redesigned (for example, public-safe job view plus restricted base table access) in a separate change.
- Recruiter can update applications only for assigned jobs and only within the existing status allow-list: APPLIED, SHORTLISTED, INTERVIEW_SCHEDULED, REJECTED, HIRED. Validate that application status changes are the only fields exposed by the UI; RLS UPDATE policies do not by themselves restrict individual columns.
- HR Manager can create/update vacancies and access employer-wide applicants. There is no job DELETE policy added.
- Employer Admin-only assignment and team review RPCs must reject HR Manager and Recruiter callers.

## Required execution steps

1. Apply Phase 1 to a disposable staging clone first; do not run on production.
2. Verify signup trigger and all Phase 1 functions compile.
3. Apply Phase 2 to the same disposable clone.
4. Run each matrix test using the actual authenticated test account (not service role).
5. For each denied read, verify zero rows or permission error. For each denied write/RPC, verify an authorization error and no changed row.
6. Test two employers to confirm cross-employer isolation.
7. Re-test Candidate self-service, Employer Admin, Super Admin and Recruitment Staff workflows.
8. Inspect resulting policies using the read-only queries at the bottom of Phase 2 SQL.

## Additional SQL checks

Run as a database owner in the staging SQL editor after migration (read-only):

```sql
SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT
  to_regclass('public.employer_team_memberships') AS memberships_table,
  to_regclass('public.employer_team_job_assignments') AS assignments_table,
  to_regprocedure('public.is_employer_workspace_member(uuid,text[])') AS workspace_helper,
  to_regprocedure('public.is_assigned_employer_recruiter_for_job(uuid)') AS assignment_helper;
```

## Important limitation

The two migration files have been committed for review but have NOT been executed against PostgreSQL. The SQL has not been validated against a live disposable database. Do not apply to the live staging project until a disposable clone/test project has been used and all test cases pass.
