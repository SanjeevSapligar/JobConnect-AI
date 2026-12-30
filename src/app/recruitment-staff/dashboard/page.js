'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;

const panel = {
  background: '#102638',
  border: '1px solid #29475b',
  borderRadius: 14,
  padding: 22,
};

export default function RecruitmentStaffDashboard() {
  const router = useRouter();
  const [staffName, setStaffName] = useState('Recruitment Staff');
  const [employerName, setEmployerName] = useState('');
  const [teamRole, setTeamRole] = useState('');
  const [assignedVacancies, setAssignedVacancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;

    async function loadWorkspace() {
      try {
        if (!db) throw new Error('Supabase connection is not configured.');

        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!user) {
          router.replace('/');
          return;
        }

        const { data: profile, error: profileError } = await db
          .from('profiles')
          .select('role,status,full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!profile || profile.status !== 'ACTIVE' || !['RECRUITMENT_STAFF','EMPLOYER_TEAM'].includes(profile.role)) {
          await db.auth.signOut();
          router.replace('/');
          return;
        }
        let organisation = '';
        let assignedRole = '';
        if (profile.role === 'EMPLOYER_TEAM') {
          const { data: memberships, error: membershipError } = await db
            .from('employer_team_memberships').select('employer_id,team_role,status')
            .eq('user_id', user.id).eq('status', 'APPROVED');
          if (membershipError) throw membershipError;
          if (!memberships || memberships.length !== 1) throw new Error('Your employer has not approved your access, or your workspace assignment needs review.');
          assignedRole = memberships[0].team_role;
          const employerId = memberships[0].employer_id;
          const { data: employerProfile, error: employerError } = await db.from('profiles')
            .select('full_name').eq('id', employerId).maybeSingle();
          if (employerError) throw employerError;
          organisation = employerProfile?.full_name || 'Your employer';
          if (assignedRole === 'RECRUITER') {
            const { data: assignmentRows, error: assignmentError } = await db.from('employer_team_job_assignments')
              .select('job_id,created_at').eq('employer_id', employerId).eq('user_id', user.id).order('created_at', { ascending: false });
            if (assignmentError) throw assignmentError;
            const jobIds = (assignmentRows || []).map(row => row.job_id);
            if (jobIds.length) {
              const { data: jobRows, error: jobsError } = await db.from('jobs')
                .select('id,title,location,status,number_of_positions').in('id', jobIds);
              if (jobsError) throw jobsError;
              const byId = new Map((jobRows || []).map(job => [job.id, job]));
              if (live) setAssignedVacancies((assignmentRows || []).map(row => ({ ...byId.get(row.job_id), assignedAt: row.created_at })).filter(job => job.id));
            } else if (live) setAssignedVacancies([]);
          }
        }
        if (live) {
          setStaffName(profile.full_name || user.email || 'Recruitment Staff');
          setEmployerName(organisation);
          setTeamRole(assignedRole);
        }
      } catch (e) {
        if (live) setError(e.message || 'Unable to load the Recruitment Staff workspace.');
      } finally {
        if (live) setLoading(false);
      }
    }

    loadWorkspace();
    return () => { live = false; };
  }, [router]);

  async function signOut() {
    await db?.auth.signOut();
    router.replace('/');
  }

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <a href="/" style={{ color: '#55d6c2', textDecoration: 'none' }}>← JobConnect AI</a>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', margin: '28px 0' }}>
          <div>
            <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 800 }}>RECRUITMENT OPERATIONS</p>
            <h1 style={{ margin: '8px 0' }}>Recruitment Staff Workspace</h1>
            <p style={{ color: '#a9bdca', margin: 0 }}>Welcome, {staffName}. Coordinate recruitment activity and candidate follow-ups.</p>
            {employerName && <p style={{ color: '#55d6c2', marginTop: 8 }}>Organisation: {employerName} · {teamRole.replace('_',' ')}</p>}
          </div>
          <button onClick={signOut} style={{ background: '#53d5c2', color: '#06202a', border: 0, borderRadius: 9, padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>Sign out</button>
        </header>

        {loading ? (
          <section style={panel}>Verifying staff access…</section>
        ) : error ? (
          <section role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</section>
        ) : (
          <>
            <section style={{ ...panel, borderColor: '#287d75' }}>
              <h2 style={{ marginTop: 0 }}>Your staff access is active</h2>
              <p style={{ color: '#a9bdca', lineHeight: 1.6, marginBottom: 0 }}>
                Use this workspace for recruitment operations. Candidate access and employer approvals remain controlled by their respective role permissions.
              </p>
            </section>

            {teamRole === 'RECRUITER' && <a href="/recruitment-staff/vacancies" style={{ ...panel, display: 'block', marginTop: 18, borderColor: '#287d75', background: '#0d302f', color: 'inherit', textDecoration: 'none' }}>
              <p style={{ color: '#65dfbd', fontWeight: 800, letterSpacing: 1, margin: '0 0 8px' }}>NEW VACANCY ASSIGNMENT ALERT</p>
              <h2 style={{ margin: '0 0 8px' }}>{assignedVacancies.length ? `${assignedVacancies.length} vacancy assignment(s) allocated to you` : 'No new vacancy assignments'}</h2>
              <p style={{ color: '#c2d5dc', margin: 0 }}>{assignedVacancies.length ? assignedVacancies.map(job => `${job.location || 'Location not specified'} – ${job.title}`).join(' · ') : 'When your Hiring Manager assigns a vacancy, it will appear here first.'}</p>
              <strong style={{ display: 'block', color: '#65dfbd', marginTop: 12 }}>Open my assigned vacancies →</strong>
            </a>}
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14, marginTop: 18 }}>
              {[
                ...(teamRole === 'RECRUITER' ? [['My assigned vacancies', 'Your assigned hiring requirements and their current application progress.', '/recruitment-staff/vacancies', 'Open assigned vacancies']] : []),
                ['Candidate coordination', 'Review assigned applicants, open candidate dossiers, shortlist or reject with reasons, and track follow-ups.', '/employer/applications', 'Open candidate coordination'],
                ['Interview coordination', 'Schedule interviews for shortlisted candidates, review invitations and record attendance and outcomes.', '/interview-room', 'Open interview coordination'],
                ['Vacancy tracking', 'View vacancies assigned to you, their status and candidate application progress.', '/recruitment-staff/vacancies', 'Open vacancy tracking'],
              ].map(([title, description, href, action]) => (
                <a key={title} href={href} style={{ ...panel, display: 'block', color: 'inherit', textDecoration: 'none', cursor: 'pointer' }}>
                  <h3 style={{ marginTop: 0 }}>{title}</h3>
                  <p style={{ color: '#a9bdca', lineHeight: 1.55 }}>{description}</p>
                  <strong style={{ color: '#55d6c2' }}>{action} →</strong>
                </a>
              ))}
            </section>

            <section style={{ ...panel, marginTop: 18 }}>
              <h2 style={{ marginTop: 0 }}>Access and approval rules</h2>
              <ul style={{ color: '#a9bdca', lineHeight: 1.8, paddingLeft: 22 }}>
                <li>Employer-linked staff accounts require Employer Admin approval before access.</li>
                <li>Recruitment Staff may review and verify employer details.</li>
                <li>Only an active Super Admin can approve, activate or suspend an employer.</li>
                <li>Candidate self-registration does not require Super Admin approval.</li>
              </ul>
            </section>
          </>
        )}
        <footer style={{ color: '#829baa', fontSize: 13, marginTop: 28 }}>JobConnect AI · Restricted Recruitment Staff workspace</footer>
      </div>
    </main>
  );
}
