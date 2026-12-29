# Employer Team Security Review

Status: design review only — NOT an executable migration.
Target: development branch + JobConnect-Staging only.
Production: no changes.

## Approved product rules

- Employer Admin is the active employer profile and controls team approval, rejection, suspension and deactivation.
- HR_MANAGER may manage that employer's vacancies, applicants and interview coordination.
- RECRUITER may access only vacancies explicitly assigned to them and applicants to those vacancies; permitted recruitment status updates only.
- Recruiter self-registration and Employer Admin invitations are both supported, but neither grants access before Employer Admin approval.
- Pending, rejected and suspended members have no employer workspace access.
- Internal JobConnect RECRUITMENT_STAFF remains separate from EMPLOYER_TEAM.
- Candidate information remains employer-scoped to candidates who applied to that employer. No cross-employer access.
- Current application workflow uses public.applications. Leave public.job_applications unchanged pending explicit confirmation.

## Existing RLS baseline inspected

The uploaded policy export contains 41 policies across 12 tables. Employer-facing policies currently rely on jobs.employer_id = auth.uid() or equivalent application-to-job joins.

| Table | Existing employer-facing access | Required team treatment |
|---|---|---|
| applications | SELECT and UPDATE for applications on employer-owned jobs | HR_MANAGER: employer-wide; RECRUITER: assigned jobs only; preserve candidate own-row policies and existing status allow-list |
| jobs | Employer can SELECT own jobs; INSERT/UPDATE requires active EMPLOYER profile | HR_MANAGER: employer workspace jobs; RECRUITER: assigned jobs read only unless product rules later permit edits |
| profiles | Employer can SELECT profiles of candidates who applied to own jobs | Extend only through employer-scoped application/job check; no broad profile listing |
| candidates | Employer SELECT policy combines candidate's own row with CTC visibility for own job applicants; other candidate/admin policies exist | Preserve own/admin policies; extend applicant/CTC scope separately and only to HR_MANAGER and assigned RECRUITER |
| candidate_languages | Employer SELECT for languages of own applicants | Extend same employer/applicant scope; recruiter restricted to assigned jobs |
| interview_sessions | Employer SELECT for interview sessions of own applicants | Extend same employer/applicant scope; recruiter restricted to assigned jobs |
| interview_assessment_reports | Employer SELECT for reports of own applicants; active Super Admin SELECT | Extend employer scope; preserve Super Admin policy |
| employer_branding | Employer manages own branding via employer_id = auth.uid() | Employer Admin only unless a separate requirement grants HR_MANAGER access |
| candidate_profiles | Candidate self-service policies only | Do not add employer access without an explicit product requirement |
| candidate_employment_history | Candidate self-service policies only | Keep employer/team access denied |
| candidate_interview_recordings | Candidate self-service policies only | Keep employer/team access denied |
| job_applications | Separate, apparently unused application workflow | Do not change in this migration |

## Critical implementation gaps in the existing v2 draft

1. It creates membership and assignment tables but does not replace any of the existing employer-facing policies above.
2. The current public.handle_new_user() accepts only CANDIDATE and EMPLOYER; EMPLOYER_TEAM metadata is coerced to CANDIDATE. Self-request cannot work until signup is redesigned securely.
3. No invitation Edge Function/server-side admin flow exists. Never put the Supabase service-role key in browser code.
4. The draft lets HR_MANAGER assign recruiters to jobs. Team approval and team administration are Employer Admin responsibilities in the approved model; recruiter assignment should also be Employer Admin-only unless this is explicitly changed.
5. The request RPC requires a PENDING EMPLOYER_TEAM profile. Multi-employer membership and repeat requests need a deliberate account/workspace model; do not silently assume it.
6. Approval, rejection, suspension and profile status must be designed so one membership cannot accidentally activate or deactivate another employer membership.
7. PostgreSQL permissive RLS policies combine with OR. Adding a permissive team policy without carefully replacing/narrowing old policies can create unintended access.
8. Role CHECK, signup trigger, login routing, middleware and every policy using profile.role must be reviewed before adding EMPLOYER_TEAM.

## Required access predicates

Every team access check must verify all of:
- auth.uid() is the requesting user;
- membership belongs to the employer that owns the target job;
- membership status is APPROVED;
- member profile role is EMPLOYER_TEAM and profile status is ACTIVE;
- employer profile role is EMPLOYER and employer status is ACTIVE;
- role is explicitly permitted for the operation;
- for RECRUITER, the target job has an active assignment to that recruiter;
- applicant-related access additionally requires an application linking that candidate to that employer's job.

Never grant team access solely because a user supplied an employer_id, job_id, candidate_id or role in client metadata.

## Required security test matrix

Run in a disposable staging/test setup with separate users and at least two employers:

| Test | Expected |
|---|---|
| Pending recruiter reads employer jobs/applications/profiles | Denied / zero rows |
| Rejected or suspended member reads employer data | Denied / zero rows |
| Approved HR_MANAGER reads own employer vacancies and applicants | Allowed |
| Approved HR_MANAGER reads another employer's data | Denied / zero rows |
| Approved RECRUITER reads an assigned vacancy | Allowed |
| Approved RECRUITER reads an unassigned vacancy of same employer | Denied |
| Approved RECRUITER reads applicant for assigned vacancy | Allowed |
| Approved RECRUITER reads applicant for unassigned vacancy | Denied |
| Recruiter reads candidate who did not apply to employer | Denied |
| Team member reads candidate employment history or interview recordings | Denied |
| Team member reads or changes employer branding | Denied unless Employer Admin |
| Recruiter attempts to approve/reject membership | Denied |
| HR_MANAGER attempts to approve/reject membership | Denied |
| Employer Admin approves/rejects/suspends own member | Allowed |
| Employer Admin attempts to manage another employer's team | Denied |
| Candidate reads/updates own profile and applications | Existing behavior preserved |
| Super Admin retains platform oversight | Existing behavior preserved |

## Release gates

Do not apply or deploy until:
1. Complete schema, trigger, function, grants and policy migration is reviewed against the current staging schema.
2. Invitation flow is server-side and service-role credentials remain secret.
3. All tests above pass, including cross-employer isolation.
4. Candidate self-registration and existing Employer/Super Admin/Recruitment Staff login flows still work.
5. A staging deployment is verified before any production release.

This document records the inspected baseline and security requirements. It does not claim that the migration or tests have been executed.
