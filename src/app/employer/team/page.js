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
  const [selectedJobs, setSelectedJobs] = useState({});
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('RECRUITER');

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

  async function sendInvitation(event) {
    event.preventDefault();
    setBusy('invite'); setError(''); setMessage('');
    try {
      const { data: { session }, error: sessionError } = await db.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.access_token) throw Error('Please sign in again.');
      const response = await fetch('/api/employer/team/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ email: inviteEmail, fullName: inviteName, teamRole: inviteRole })
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Invitation could not be sent.');
      setMessage(result.message || 'Invitation sent.');
      setInviteEmail(''); setInviteName(''); setInviteRole('RECRUITER');
      await loadTeam();
    } catch (e) { setError(e.message || 'Could not send invitation.'); }
    finally { setBusy(''); }
  }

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

  async function assignJob(member) {
    const jobId = selectedJobs[member.id];
    if (!jobId) { setError('Select a vacancy before assigning it.'); return; }
    setBusy(member.id); setError(''); setMessage('');
    try {
      const { error: rpcError } = await db.rpc('employer_assign_job_to_recruiter', {
        p_user_id: member.user_id,
        p_job_id: jobId
      });
      if (rpcError) throw rpcError;
      setMessage('Vacancy assigned to recruiter.');
      await loadTeam();
    } catch (e) { setError(e.message || 'Could not assign vacancy.'); }
    finally { setBusy(''); }
  }

  const recruiters = members.filter(member => member.team_role === 'RECRUITER' && member.status === 'APPROVED' && member.profile.status === 'ACTIVE');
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
            <h2 style={{ marginTop: 0 }}>Invite a team member</h2>
            <p style={{ color: '#a9bdca' }}>Send an invitation to an HR Manager or Recruiter. Invitation acceptance does not grant access; the Hiring Manager must approve the resulting pending request.</p>
            <form onSubmit={sendInvitation} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 12, alignItems: 'end' }}>
              <label style={{ display: 'grid', gap: 7, color: '#a9bdca', fontSize: 13 }}>Full name
                <input required maxLength={120} value={inviteName} onChange={e => setInviteName(e.target.value)} placeholder="Team member name" style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
              </label>
              <label style={{ display: 'grid', gap: 7, color: '#a9bdca', fontSize: 13 }}>Email address
                <input required type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="name@company.com" style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
              </label>
              <label style={{ display: 'grid', gap: 7, color: '#a9bdca', fontSize: 13 }}>Team role
                <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                  <option value="RECRUITER">Recruiter</option>
                  <option value="HR_MANAGER">HR Manager</option>
                </select>
              </label>
              <button type="submit" disabled={busy === 'invite'} style={button}>{busy === 'invite' ? 'Sending…' : 'Send invitation'}</button>
            </form>
          </section>
          <section style={{ ...panel, marginBottom: 18 }}>
            <h2 style={{ marginTop: 0 }}>Team access requests and members</h2>
            {!members.length ? <p style={{ color: '#a9bdca' }}>No team members or access requests yet.</p> :
              <div style={{ display: 'grid', gap: 12 }}>
                {members.map(member => <article key={member.id} style={{ border: '1px solid #345064', borderRadius: 10, padding: 14 }}>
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
                  {member.team_role === 'RECRUITER' && member.status === 'APPROVED' && member.profile.status === 'ACTIVE' &&
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px,1fr) auto', gap: 10, marginTop: 14, alignItems: 'end' }}>
                      <label style={{ display: 'grid', gap: 7, color: '#a9bdca', fontSize: 13 }}>
                        Assign a vacancy
                        <select value={selectedJobs[member.id] || ''} onChange={event => setSelectedJobs(rows => ({ ...rows, [member.id]: event.target.value }))} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                          <option value="">Select vacancy</option>
                          {jobs.map(job => <option key={job.id} value={job.id}>{job.title} · {job.status}</option>)}
                        </select>
                      </label>
                      <button disabled={busy === member.id || !selectedJobs[member.id]} onClick={() => assignJob(member)} style={button}>Assign vacancy</button>
                    </div>}
                  {member.team_role === 'RECRUITER' && assignments.filter(row => row.user_id === member.user_id).length > 0 &&
                    <p style={{ color: '#a9bdca', marginBottom: 0 }}>Assigned vacancies: {assignments.filter(row => row.user_id === member.user_id).map(row => jobTitle(row.job_id)).join(', ')}</p>}
                </article>)}
              </div>}
          </section>
          <section style={panel}>
            <h2 style={{ marginTop: 0 }}>Vacancies</h2>
            {!jobs.length ? <p style={{ color: '#a9bdca' }}>Create a vacancy before assigning work to recruiters.</p> :
              <div style={{ display: 'grid', gap: 8 }}>{jobs.map(job => <p key={job.id} style={{ margin: 0, color: '#a9bdca' }}>{job.title} · {job.status}</p>)}</div>}
          </section>
        </> : null}
      </div>
    </main>
  );
}
