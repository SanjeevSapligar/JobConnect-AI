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
  const [selectedRecruiterId, setSelectedRecruiterId] = useState('');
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
      db.from('jobs').select('id,title,status').eq('employer_id', user.id).order('created_at', { ascending: false }),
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
    const recruiter = recruiters.find(member => member.user_id === selectedRecruiterId);
    if (!recruiter) { setError('Select an approved recruiter first.'); return; }
    if (!selectedJobIds.length) { setError('Select at least one vacancy.'); return; }
    setBusy('assignments'); setError(''); setMessage('');
    try {
      for (const jobId of selectedJobIds) {
        const { error: rpcError } = await db.rpc('employer_assign_job_to_recruiter', { p_user_id: recruiter.user_id, p_job_id: jobId });
        if (rpcError) throw rpcError;
      }
      setMessage(`${selectedJobIds.length} vacancy assignment(s) saved for ${recruiter.profile.full_name || 'the recruiter'}.`);
      setSelectedJobIds([]);
      await loadTeam();
    } catch (e) { setError(e.message || 'Could not assign selected vacancies.'); }
    finally { setBusy(''); }
  }

  const recruiters = members.filter(member => member.team_role === 'RECRUITER' && member.status === 'APPROVED' && member.profile.status === 'ACTIVE');
  const visibleMembers = members.filter(member => !recruiterFilter || (member.profile.full_name || '').toLowerCase().includes(recruiterFilter.toLowerCase()) || (member.profile.email || '').toLowerCase().includes(recruiterFilter.toLowerCase()));
  const jobTitle = id => jobs.find(job => job.id === id)?.title || 'Vacancy';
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
            <h2 style={{ marginTop: 0 }}>Assign vacancies to a recruiter</h2>
            <p style={{ color: '#a9bdca' }}>Select one or more vacancies, choose the approved recruiter, then assign the selected vacancies together.</p>
            {!jobs.length ? <p style={{ color: '#a9bdca' }}>Create a vacancy before assigning work to recruiters.</p> : <>
              <label style={{ display: 'grid', gap: 7, maxWidth: 520, color: '#a9bdca', fontSize: 13, marginBottom: 16 }}>Choose recruiter
                <select value={selectedRecruiterId} onChange={event => setSelectedRecruiterId(event.target.value)} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                  <option value="">Select an approved recruiter</option>
                  {recruiters.map(member => <option key={member.user_id} value={member.user_id}>{member.profile.full_name || member.profile.email || 'Recruiter'} · {member.profile.email || ''}</option>)}
                </select>
              </label>
              <strong style={{ display: 'block', marginBottom: 10 }}>Available vacancies</strong>
              <div style={{ display: 'grid', gap: 9 }}>
                {jobs.map(job => {
                  const assignedIds = assignments.filter(row => row.job_id === job.id).map(row => row.user_id);
                  const assignedNames = recruiters.filter(member => assignedIds.includes(member.user_id)).map(member => member.profile.full_name || member.profile.email || 'Recruiter');
                  const alreadyAssigned = !!selectedRecruiterId && assignedIds.includes(selectedRecruiterId);
                  return <label key={job.id} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: 12, alignItems: 'center', padding: 12, border: '1px solid #345064', borderRadius: 8, color: '#c7d8e2' }}>
                    <input type="checkbox" checked={selectedJobIds.includes(job.id)} disabled={alreadyAssigned} onChange={event => setSelectedJobIds(ids => event.target.checked ? [...ids, job.id] : ids.filter(id => id !== job.id))} />
                    <span><strong>{job.title}</strong> · {job.status}<small style={{ display: 'block', color: '#91a9b8', marginTop: 4 }}>{assignedNames.length ? `Currently assigned to: ${assignedNames.join(', ')}` : 'Not yet assigned'}{alreadyAssigned ? ' · Already assigned to selected recruiter' : ''}</small></span>
                  </label>;
                })}
              </div>
              <button disabled={busy === 'assignments' || !selectedRecruiterId || !selectedJobIds.length} onClick={assignSelectedJobs} style={{ ...button, marginTop: 14 }}>{busy === 'assignments' ? 'Assigning…' : `Assign ${selectedJobIds.length} selected vacancy/vacancies to recruiter`}</button>
            </>}
          </section>
        </> : null}
      </div>
    </main>
  );
}
