'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const button = { padding: '10px 14px', border: 0, borderRadius: 8, background: '#1b9e91', color: '#fff', fontWeight: 700, cursor: 'pointer' };
const mutedButton = { ...button, background: '#314b5d' };

export default function EmployerTeamPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [employerId, setEmployerId] = useState('');
  const [members, setMembers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [jobRecruiterChoices, setJobRecruiterChoices] = useState({});
  const [recruiterFilter, setRecruiterFilter] = useState('');

  async function loadTeam() {
    if (!db) throw Error('Supabase connection is not configured.');
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError) throw authError;
    if (!user) throw Error('Please sign in again.');
    const { data: profile, error: profileError } = await db.from('profiles')
      .select('role,status').eq('id', user.id).single();
    if (profileError) throw profileError;
    if (profile.role !== 'EMPLOYER' || profile.status !== 'ACTIVE') {
      throw Error('Only an active Hiring Manager can manage the recruitment team.');
    }
    setEmployerId(user.id);

    const [{ data: memberships, error: membershipError }, { data: jobRows, error: jobsError }, { data: assignmentRows, error: assignmentError }] = await Promise.all([
      db.from('employer_team_memberships')
        .select('id,user_id,team_role,status,request_source,requested_at,reviewed_at')
        .eq('employer_id', user.id).order('requested_at', { ascending: false }),
      db.from('jobs').select('id,title,location,number_of_positions,status,expertise,description,required_skills,employment_type,min_experience_years,max_experience_years,salary_min,salary_max,process_category,preferred_readiness,required_languages').eq('employer_id', user.id).order('created_at', { ascending: false }),
      db.from('employer_team_job_assignments')
        .select('id,user_id,job_id,created_at').eq('employer_id', user.id)
    ]);
    if (membershipError) throw membershipError;
    if (jobsError) throw jobsError;
    if (assignmentError) throw assignmentError;

    const { data: memberDetails, error: memberDetailsError } = await db.rpc('employer_get_team_member_details');
    if (memberDetailsError) throw new Error('Team requests loaded, but member names and email addresses could not be retrieved. Apply the employer team details SQL update, then refresh. Details: ' + memberDetailsError.message);
    const profileMap = Object.fromEntries((memberDetails || []).map(row => [row.user_id, {
      id: row.user_id, email: row.email, full_name: row.full_name, status: row.profile_status
    }]));
    setMembers((memberships || []).map(row => ({ ...row, profile: profileMap[row.user_id] || {} })));
    setJobs(jobRows || []);
    setAssignments(assignmentRows || []);
  }

  useEffect(() => {
    let live = true;
    (async () => {
      try { await loadTeam(); }
      catch (e) { if (live) setError(e.message || 'Unable to load team management.'); }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, []);

  async function reviewMember(member, status) {
    setBusy(member.id); setError(''); setMessage('');
    try {
      const { error: rpcError } = await db.rpc('employer_review_team_member', {
        p_membership_id: member.id,
        p_new_status: status
      });
      if (rpcError) throw rpcError;
      setMessage('Team member status updated.');
      await loadTeam();
    } catch (e) { setError(e.message || 'Could not update team member.'); }
    finally { setBusy(''); }
  }

  async function assignSelectedJobs() {
    const chosenJobs = selectedJobIds.map(jobId => ({ jobId, recruiterId: jobRecruiterChoices[jobId] })).filter(row => row.recruiterId);
    if (!chosenJobs.length) { setError('Select vacancies and choose a recruiter for each selected vacancy.'); return; }
    setBusy('assignments'); setError(''); setMessage('');
    try {
      for (const row of chosenJobs) {
        const { error: rpcError } = await db.rpc('employer_assign_job_to_recruiter', {
          p_user_id: row.recruiterId,
          p_job_id: row.jobId
        });
        if (rpcError) throw rpcError;
      }
      setMessage(`${chosenJobs.length} vacancy assignment(s) saved.`);
      setSelectedJobIds([]);
      setJobRecruiterChoices({});
      await loadTeam();
    } catch (e) { setError(e.message || 'Could not assign selected vacancies.'); }
    finally { setBusy(''); }
  }

  const recruiters = members.filter(member => member.team_role === 'RECRUITER' && member.status === 'APPROVED' && member.profile.status === 'ACTIVE');
  const visibleMembers = members.filter(member => !recruiterFilter || (member.profile.full_name || '').toLowerCase().includes(recruiterFilter.toLowerCase()) || (member.profile.email || '').toLowerCase().includes(recruiterFilter.toLowerCase()));
  const jobTitle = id => jobs.find(job => job.id === id)?.title || 'Vacancy';
  const assignedJobIds = new Set(assignments.map(row => row.job_id));
  const assignedVacancyCount = jobs.filter(job => assignedJobIds.has(job.id)).length;
  const unassignedVacancyCount = jobs.length - assignedVacancyCount;
  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1050, margin: '0 auto' }}>
        <a href="/employer/dashboard" style={{ color: '#55d6c2' }}>← Back to Hiring Manager Workspace</a>
        <header style={{ margin: '26px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2 }}>HIRING MANAGER</p>
          <h1>Team management</h1>
          <p style={{ color: '#a9bdca' }}>Review team access requests and assign vacancies to approved recruiters.</p>
        </header>
        {error && <p role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</p>}
        {message && <p role="status" style={{ color: '#55d6c2' }}>{message}</p>}
        {loading ? <section style={panel}>Loading team…</section> : !error || members.length ? <>
          <section style={{ ...panel, marginBottom: 18 }}>
            <h2 style={{ marginTop: 0 }}>Team access requests and members</h2>
            <label style={{ display: 'grid', gap: 7, maxWidth: 420, color: '#a9bdca', fontSize: 13, marginBottom: 14 }}>Filter recruiters / team members
              <input value={recruiterFilter} onChange={e => setRecruiterFilter(e.target.value)} placeholder="Search by name or email" style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
            </label>
            {!visibleMembers.length ? <p style={{ color: '#a9bdca' }}>{members.length ? 'No team members match this filter.' : 'No team members or access requests yet.'}</p> :
              <div style={{ display: 'grid', gap: 12 }}>
                {visibleMembers.map(member => <article key={member.id} style={{ border: '1px solid #345064', borderRadius: 10, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <strong>{member.profile.full_name || 'Name not provided'}</strong>
                      <p style={{ color: '#a9bdca', margin: '5px 0' }}>{member.profile.email || 'Email unavailable'}</p>
                      <p style={{ color: '#a9bdca', margin: '5px 0' }}>{member.team_role.replace('_', ' ')} · {member.request_source.replace('_', ' ')} · {member.status}</p>
                      <small style={{ color: '#829baa' }}>Requested {new Date(member.requested_at).toLocaleString('en-IN')}</small>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {member.status === 'PENDING' && <>
                        <button disabled={busy === member.id} onClick={() => reviewMember(member, 'APPROVED')} style={button}>Approve</button>
                        <button disabled={busy === member.id} onClick={() => reviewMember(member, 'REJECTED')} style={{ ...mutedButton, background: '#75434a' }}>Reject</button>
                      </>}
                      {member.status === 'APPROVED' && <button disabled={busy === member.id} onClick={() => reviewMember(member, 'SUSPENDED')} style={{ ...mutedButton, background: '#75434a' }}>Suspend access</button>}
                      {(member.status === 'SUSPENDED' || member.status === 'REJECTED') && <button disabled={busy === member.id} onClick={() => reviewMember(member, 'APPROVED')} style={button}>Approve / Reactivate</button>}
                    </div>
                  </div>
                  {member.team_role === 'RECRUITER' && assignments.filter(row => row.user_id === member.user_id).length > 0 &&
                    <p style={{ color: '#a9bdca', marginBottom: 0 }}>Assigned vacancies: {assignments.filter(row => row.user_id === member.user_id).map(row => jobTitle(row.job_id)).join(', ')}</p>}
                </article>)}
              </div>}
          </section>
          <section style={panel}>
            <h2 style={{ marginTop: 0 }}>Vacancy assignment</h2>
            <p style={{ color: '#a9bdca' }}>Assignment overview: each vacancy is clearly marked as assigned with the recruiter’s name, or unassigned until you allocate it.</p>
            {!jobs.length ? <p style={{ color: '#a9bdca' }}>Create a vacancy before assigning work to recruiters.</p> : <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, margin: '14px 0 18px' }}>
                <div style={{ padding: 14, borderRadius: 9, border: '1px solid #245b52', background: '#0d302f' }}><strong style={{ display: 'block', fontSize: 24, color: '#65dfbd' }}>{assignedVacancyCount}</strong><span>Assigned vacancies</span></div>
                <div style={{ padding: 14, borderRadius: 9, border: '1px solid #496174', background: '#0b1e2c' }}><strong style={{ display: 'block', fontSize: 24 }}>{unassignedVacancyCount}</strong><span>Unassigned vacancies</span></div>
              </div>
              {!recruiters.length && <p style={{ color: '#a9bdca' }}>No approved active recruiters are available. Vacancies remain unassigned until a recruiter is approved.</p>}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(150px,0.65fr) minmax(220px,0.8fr)', gap: 12, padding: '0 10px 8px', color: '#91a9b8', fontSize: 13 }}>
                <strong>Vacancy / positions</strong><strong>Assignment status</strong><strong>Assign to recruiter</strong>
              </div>
              <div style={{ display: 'grid', gap: 9 }}>
                {jobs.map(job => {
                  const assignedRows = assignments.filter(row => row.job_id === job.id);
                  const currentNames = assignedRows.map(row => recruiters.find(member => member.user_id === row.user_id)?.profile.full_name).filter(Boolean);
                  const selected = selectedJobIds.includes(job.id);
                  return <div key={job.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(150px,0.65fr) minmax(220px,0.8fr)', gap: 12, alignItems: 'center', padding: 12, border: '1px solid #345064', borderRadius: 9, background: '#0b1e2c' }}>
                    <label style={{ display: 'grid', gridTemplateColumns: '18px minmax(0,1fr)', alignItems: 'start', gap: 10, color: '#eef6fa', minWidth: 0 }}>
                      <input type="checkbox" checked={selected} onChange={event => setSelectedJobIds(ids => event.target.checked ? [...ids, job.id] : ids.filter(id => id !== job.id))} />
                      <span style={{ minWidth: 0 }}><strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{job.location || 'Location not specified'} – {job.title}</strong><small style={{ display: 'block', color: '#a9bdca', marginTop: 4 }}>{job.number_of_positions ?? 1} vacancies · {job.status}</small>
                      <details style={{ marginTop: 10, color: '#a9bdca' }}>
                        <summary style={{ cursor: 'pointer', color: '#55d6c2' }}>View job details – JD, expertise & requirements</summary>
                        <div style={{ marginTop: 10, padding: 12, background: '#071522', borderRadius: 8, display: 'grid', gap: 7, lineHeight: 1.5 }}>
                          <div><strong>Expertise:</strong> {job.expertise || 'Not specified'}</div>
                          <div><strong>Employment:</strong> {job.employment_type || 'Not specified'}</div>
                          <div><strong>Experience:</strong> {job.min_experience_years ?? 0}–{job.max_experience_years ?? 'Not specified'} years</div>
                          <div><strong>Salary range:</strong> {job.salary_min == null && job.salary_max == null ? 'Not specified' : `₹${job.salary_min ?? '—'} – ₹${job.salary_max ?? '—'} per annum`}</div>
                          <div><strong>Process:</strong> {job.process_category || 'Not specified'} · <strong>Readiness:</strong> {job.preferred_readiness || 'Not specified'}</div>
                          <div><strong>Required languages:</strong> {Array.isArray(job.required_languages) && job.required_languages.length ? job.required_languages.map(language => `${language.language} (count: ${language.count ?? 1})`).join('; ') : 'Not specified'}</div>
                          <div><strong>Skills:</strong> {Array.isArray(job.required_skills) && job.required_skills.length ? job.required_skills.join(', ') : 'Not specified'}</div>
                          <div><strong>Job description:</strong><p style={{ whiteSpace: 'pre-wrap', margin: '4px 0' }}>{job.description || 'No job description added.'}</p></div>
                        </div>
                      </details>
                    </span>
                    </label>
                    <div style={{ padding: '10px 12px', borderRadius: 8, border: currentNames.length ? '1px solid #245b52' : '1px solid #496174', background: currentNames.length ? '#0d302f' : '#0b1e2c', color: currentNames.length ? '#65dfbd' : '#c2cfda', fontWeight: 700, textAlign: 'center' }}>{currentNames.length ? `ASSIGNED – ${currentNames.join(', ')}` : 'UNASSIGNED'}</div>
                    <select value={jobRecruiterChoices[job.id] || (assignedRows[0]?.user_id || '')} onChange={event => setJobRecruiterChoices(rows => ({ ...rows, [job.id]: event.target.value }))} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174', width: '100%' }}>
                      <option value="">Select recruiter</option>
                      {recruiters.map(member => <option key={member.user_id} value={member.user_id}>{member.profile.full_name || member.profile.email || 'Recruiter'}</option>)}
                    </select>
                  </div>;
                })}
              </div>
              <button disabled={busy === 'assignments' || !selectedJobIds.length || !selectedJobIds.some(id => jobRecruiterChoices[id] || assignments.some(row => row.job_id === id))} onClick={assignSelectedJobs} style={{ ...button, marginTop: 14 }}>{busy === 'assignments' ? 'Assigning…' : `Assign ${selectedJobIds.length} selected vacancy/vacancies`}</button>
            </>}
          </section>
        </> : null}
      </div>
    </main>
  );
}
