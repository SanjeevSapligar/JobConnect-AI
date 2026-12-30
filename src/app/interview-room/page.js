'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const muted = { color: '#a9bdca', lineHeight: 1.6 };
const dateLabel = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : 'Not set';

export default function InterviewRoom() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [identity, setIdentity] = useState({ name: '', role: '', userId: '', employerId: '', teamRole: '' });
  const [interviews, setInterviews] = useState([]);
  const [shortlisted, setShortlisted] = useState([]);
  const [busy, setBusy] = useState('');
  const [schedule, setSchedule] = useState({ applicationId: '', startsAt: '', duration: '30' });

  async function loadRoom() {
    if (!db) throw new Error('Secure connection is not configured.');
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError) throw authError;
    if (!user) { router.replace('/'); return; }
    const { data: profile, error: profileError } = await db.from('profiles')
      .select('role,status,full_name').eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.status !== 'ACTIVE' || !['CANDIDATE','EMPLOYER_TEAM','RECRUITMENT_STAFF'].includes(profile.role)) {
      throw new Error('Your account does not currently have Interview Room access.');
    }

    let employerId = '';
    let teamRole = '';
    if (profile.role === 'EMPLOYER_TEAM') {
      const { data: memberships, error: membershipError } = await db.from('employer_team_memberships')
        .select('employer_id,team_role,status').eq('user_id', user.id).eq('status', 'APPROVED');
      if (membershipError) throw membershipError;
      if (!memberships || memberships.length !== 1) throw new Error('Your employer has not approved your access, or your workspace assignment needs review.');
      employerId = memberships[0].employer_id;
      teamRole = memberships[0].team_role;
    }
    setIdentity({ name: profile.full_name || user.email || 'User', role: profile.role, userId: user.id, employerId, teamRole });

    const { data: scheduled, error: scheduledError } = await db.from('scheduled_interviews')
      .select('id,application_id,job_id,starts_at,duration_minutes,timezone,meeting_url,status,candidate_response,candidate_response_note,created_at,round_number,interview_type,attendance_status,outcome,feedback,outcome_reason,feedback_due_at,feedback_submitted_at')
      .order('starts_at', { ascending: true });
    if (scheduledError) throw scheduledError;
    setInterviews(scheduled || []);

    if (profile.role === 'EMPLOYER_TEAM' && employerId) {
      let jobsQuery = db.from('jobs').select('id,title,employer_id').eq('employer_id', employerId);
      if (teamRole === 'RECRUITER') {
        const { data: assignments, error: assignmentError } = await db.from('employer_team_job_assignments')
          .select('job_id').eq('employer_id', employerId).eq('user_id', user.id);
        if (assignmentError) throw assignmentError;
        const ids = (assignments || []).map(x => x.job_id);
        jobsQuery = ids.length ? jobsQuery.in('id', ids) : jobsQuery.in('id', ['00000000-0000-0000-0000-000000000000']);
      }
      const { data: jobs, error: jobsError } = await jobsQuery;
      if (jobsError) throw jobsError;
      const jobMap = Object.fromEntries((jobs || []).map(j => [j.id, j]));
      const jobIds = Object.keys(jobMap);
      if (jobIds.length) {
        const { data: apps, error: appError } = await db.from('applications')
          .select('id,job_id,candidate_id,status,created_at')
          .in('job_id', jobIds).in('status', ['SHORTLISTED','INTERVIEW_SCHEDULED'])
          .order('created_at', { ascending: false });
        if (appError) throw appError;
        const candidateIds = [...new Set((apps || []).map(a => a.candidate_id))];
        let names = {};
        if (candidateIds.length) {
          const { data: people, error: peopleError } = await db.from('profiles').select('id,full_name').in('id', candidateIds);
          if (peopleError) throw peopleError;
          names = Object.fromEntries((people || []).map(person => [person.id, person.full_name || 'Candidate']));
        }
        setShortlisted((apps || []).map(a => ({ ...a, jobTitle: jobMap[a.job_id]?.title || 'Vacancy', candidateName: names[a.candidate_id] || 'Candidate' })));
      } else setShortlisted([]);
    } else setShortlisted([]);
  }

  useEffect(() => {
    let live = true;
    (async () => {
      try { await loadRoom(); }
      catch (e) { if (live) setError(e.message || 'Unable to load Interview Room.'); }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, []);

  async function respond(item, response) {
    setBusy(item.id); setError(''); setMessage('');
    try {
      const { error: rpcError } = await db.rpc('respond_to_scheduled_interview', {
        p_interview_id: item.id, p_response: response, p_note: null
      });
      if (rpcError) throw rpcError;
      setMessage(response === 'ACCEPTED' ? 'You accepted the interview invitation.' : response === 'REJECTED' ? 'You declined the interview invitation.' : 'Reschedule request sent.');
      await loadRoom();
    } catch (e) { setError(e.message || 'Unable to submit your response.'); }
    finally { setBusy(''); }
  }

  async function createInterview(event) {
    event.preventDefault();
    const app = shortlisted.find(x => x.id === schedule.applicationId);
    if (!app || !identity.employerId) return;
    setBusy('create'); setError(''); setMessage('');
    try {
      const start = new Date(schedule.startsAt);
      if (Number.isNaN(start.getTime()) || start <= new Date()) throw new Error('Choose a future date and time.');
      const { error: insertError } = await db.from('scheduled_interviews').insert({
        application_id: app.id, employer_id: identity.employerId, job_id: app.job_id,
        candidate_id: app.candidate_id, scheduled_by: identity.userId,
        starts_at: start.toISOString(), duration_minutes: Number(schedule.duration),
        timezone: 'Asia/Kolkata', meeting_provider: 'PENDING', status: 'SCHEDULED',
        candidate_response: 'PENDING'
      });
      if (insertError) throw insertError;
      const { error: statusError } = await db.from('applications').update({ status: 'INTERVIEW_SCHEDULED' }).eq('id', app.id);
      if (statusError) throw statusError;
      setMessage('Interview scheduled in JobConnect. Calendar and Google Meet linking will be added after this workflow is verified.');
      setSchedule({ applicationId: '', startsAt: '', duration: '30' });
      await loadRoom();
    } catch (e) { setError(e.message || 'Unable to schedule this interview.'); }
    finally { setBusy(''); }
  }

  async function submitInterviewFeedback(item) {
    const attendance = window.prompt('Attendance: ATTENDED, CANDIDATE_NO_SHOW, INTERVIEWER_NO_SHOW, or CANCELLED', item.attendance_status || 'ATTENDED');
    if (!attendance) return;
    const allowedAttendance = ['ATTENDED','CANDIDATE_NO_SHOW','INTERVIEWER_NO_SHOW','CANCELLED'];
    if (!allowedAttendance.includes(attendance.trim().toUpperCase())) { setError('Please enter one of the listed attendance values.'); return; }
    const outcome = window.prompt('Outcome: PASSED, REJECTED, ON_HOLD, NEXT_ROUND, or SELECTED', item.outcome === 'PENDING' ? 'PASSED' : item.outcome);
    if (!outcome) return;
    const allowedOutcomes = ['PASSED','REJECTED','ON_HOLD','NEXT_ROUND','SELECTED'];
    if (!allowedOutcomes.includes(outcome.trim().toUpperCase())) { setError('Please enter one of the listed outcome values.'); return; }
    const feedback = window.prompt('Enter interview feedback (required):', item.feedback || '');
    if (feedback === null) return;
    if (!feedback.trim()) { setError('Interview feedback is required to close the round.'); return; }
    const reason = ['REJECTED','ON_HOLD'].includes(outcome.trim().toUpperCase()) ? window.prompt('Enter the reason (required):', item.outcome_reason || '') : (window.prompt('Optional outcome note:', item.outcome_reason || '') || '');
    if (reason === null) return;
    if (['REJECTED','ON_HOLD'].includes(outcome.trim().toUpperCase()) && !reason.trim()) { setError('A reason is required for rejection or hold.'); return; }
    setBusy(item.id); setError(''); setMessage('');
    try {
      const { error: saveError } = await db.from('scheduled_interviews').update({
        attendance_status: attendance.trim().toUpperCase(),
        outcome: outcome.trim().toUpperCase(),
        feedback: feedback.trim(),
        outcome_reason: reason.trim() || null,
        feedback_submitted_by: identity.userId,
        feedback_submitted_at: new Date().toISOString()
      }).eq('id', item.id);
      if (saveError) throw saveError;
      setMessage('Interview attendance and feedback saved.');
      await loadRoom();
    } catch (e) { setError(e.message || 'Unable to save interview feedback.'); }
    finally { setBusy(''); }
  }

  async function signOut() { await db?.auth.signOut(); router.replace('/'); }
  const staff = ['EMPLOYER_TEAM','RECRUITMENT_STAFF'].includes(identity.role);

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <a href="/" style={{ color: '#55d6c2', textDecoration: 'none' }}>← JobConnect AI</a>
            <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 800, marginTop: 26 }}>SECURE INTERVIEW SPACE</p>
            <h1 style={{ margin: '8px 0' }}>Interview Room</h1>
            <p style={{ ...muted, marginTop: 0 }}>Welcome, {identity.name || '…'}</p>
          </div>
          <button onClick={signOut} style={{ background: '#53d5c2', color: '#06202a', border: 0, borderRadius: 9, padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>Sign out</button>
        </header>
        {loading ? <section style={{ ...panel, marginTop: 22 }}>Loading your Interview Room…</section> : error && !identity.userId ? (
          <section role="alert" style={{ ...panel, marginTop: 22, color: '#ffb5a9' }}>{error}<p><a href="/" style={{ color: '#55d6c2' }}>Return to sign in</a></p></section>
        ) : (
          <>
            {error && <p role="alert" style={{ color: '#ffb5a9' }}>{error}</p>}
            {message && <p role="status" style={{ color: '#55d6c2' }}>{message}</p>}
            {staff ? (
              <>
                <section style={{ ...panel, marginTop: 22 }}>
                  <h2 style={{ marginTop: 0 }}>Schedule an interview</h2>
                  <p style={muted}>Choose a shortlisted candidate and a future time. Times are entered in India Standard Time (IST).</p>
                  {identity.role !== 'EMPLOYER_TEAM' ? <p style={muted}>Your Recruitment Staff account is active. Employer-specific interview scheduling will appear when an employer workspace assignment is connected.</p> : shortlisted.length === 0 ? <p style={muted}>No shortlisted candidates are currently available in your authorised vacancy workspace.</p> : (
                    <form onSubmit={createInterview} style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
                      <label style={{ display: 'grid', gap: 6, color: '#a9bdca' }}>Shortlisted candidate
                        <select required value={schedule.applicationId} onChange={e => setSchedule(s => ({ ...s, applicationId: e.target.value }))} style={{ padding: 12, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                          <option value="">Select candidate and vacancy</option>
                          {shortlisted.map(a => <option key={a.id} value={a.id}>{a.candidateName} — {a.jobTitle}</option>)}
                        </select>
                      </label>
                      <label style={{ display: 'grid', gap: 6, color: '#a9bdca' }}>Interview date and time (IST)
                        <input required type="datetime-local" value={schedule.startsAt} onChange={e => setSchedule(s => ({ ...s, startsAt: e.target.value }))} style={{ padding: 12, borderRadius: 8, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
                      </label>
                      <label style={{ display: 'grid', gap: 6, color: '#a9bdca' }}>Duration
                        <select value={schedule.duration} onChange={e => setSchedule(s => ({ ...s, duration: e.target.value }))} style={{ padding: 12, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                          {[15,30,45,60,90,120].map(n => <option key={n} value={n}>{n} minutes</option>)}
                        </select>
                      </label>
                      <button disabled={busy === 'create'} type="submit" style={{ padding: 13, border: 0, borderRadius: 8, background: '#1b9e91', color: 'white', fontWeight: 700, cursor: 'pointer' }}>{busy === 'create' ? 'Scheduling…' : 'Schedule interview'}</button>
                    </form>
                  )}
                </section>
                <section style={{ ...panel, marginTop: 16 }}>
                  <h2 style={{ marginTop: 0 }}>Candidate response tracker</h2>
                  {interviews.length === 0 ? <p style={muted}>Scheduled interviews will appear here.</p> : <div style={{ display: 'grid', gap: 10 }}>{interviews.map(item => <article key={item.id} style={{ borderTop: '1px solid #345064', paddingTop: 12 }}>
                    <strong>{dateLabel(item.starts_at)}</strong>
                    <p style={muted}>Round {item.round_number || 1} · {String(item.interview_type || 'RECRUITER').replaceAll('_', ' ')} · Response: {String(item.candidate_response).replaceAll('_', ' ')} · {item.duration_minutes} minutes</p>
                    <p style={muted}>Attendance: {String(item.attendance_status || 'NOT_RECORDED').replaceAll('_', ' ')} · Outcome: {String(item.outcome || 'PENDING').replaceAll('_', ' ')}</p>
                    {item.feedback && <p style={muted}>Feedback: {item.feedback}</p>}
                    {item.outcome_reason && <p style={muted}>Outcome reason: {item.outcome_reason}</p>}
                    {item.meeting_url && <a href={item.meeting_url} target="_blank" rel="noreferrer" style={{ color: '#55d6c2' }}>Open meeting</a>}
                    <p><button disabled={busy === item.id} onClick={() => submitInterviewFeedback(item)} style={{ padding: '9px 13px', border: '1px solid #496174', borderRadius: 8, background: 'transparent', color: '#eef6fa', cursor: 'pointer' }}>{item.feedback_submitted_at ? 'Edit attendance / feedback' : 'Record attendance & feedback'}</button></p>
                  </article>)}</div>}
                </section>
              </>
            ) : (
              <section style={{ ...panel, marginTop: 22 }}>
                <h2 style={{ marginTop: 0 }}>Your interview invitations</h2>
                {interviews.length === 0 ? <p style={muted}>You do not have any scheduled interviews yet. New invitations will appear here.</p> : <div style={{ display: 'grid', gap: 12 }}>{interviews.map(item => <article key={item.id} style={{ border: '1px solid #345064', borderRadius: 10, padding: 16 }}>
                  <h3 style={{ margin: '0 0 8px' }}>Interview invitation</h3>
                  <p style={muted}>Date and time: {dateLabel(item.starts_at)}</p>
                  <p style={muted}>Round {item.round_number || 1} · Duration: {item.duration_minutes} minutes · Invitation: {item.candidate_response.replaceAll('_', ' ')}</p>
                  <p style={muted}>Attendance: {String(item.attendance_status || 'NOT_RECORDED').replaceAll('_', ' ')} · Outcome: {String(item.outcome || 'PENDING').replaceAll('_', ' ')}</p>
                  {item.feedback && <p style={muted}>Recruiter feedback: {item.feedback}</p>}
                  {item.outcome_reason && <p style={muted}>Outcome note: {item.outcome_reason}</p>}
                  {item.meeting_url ? <p><a href={item.meeting_url} target="_blank" rel="noreferrer" style={{ color: '#55d6c2' }}>Open interview meeting</a></p> : <p style={muted}>Meeting link will be shared when Calendar / Meet integration is connected.</p>}
                  {item.candidate_response === 'PENDING' ? <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                    <button disabled={busy === item.id} onClick={() => respond(item, 'ACCEPTED')} style={{ padding: '10px 15px', border: 0, borderRadius: 8, background: '#1b9e91', color: '#fff', fontWeight: 700 }}>Accept</button>
                    <button disabled={busy === item.id} onClick={() => respond(item, 'REJECTED')} style={{ padding: '10px 15px', border: '1px solid #b66c69', borderRadius: 8, background: 'transparent', color: '#ffb5a9', fontWeight: 700 }}>Reject</button>
                    <button disabled={busy === item.id} onClick={() => respond(item, 'RESCHEDULE_REQUESTED')} style={{ padding: '10px 15px', border: '1px solid #496174', borderRadius: 8, background: 'transparent', color: '#eef6fa' }}>Request another time</button>
                  </div> : <p style={{ color: '#55d6c2' }}>Your response has been recorded.</p>}
                </article>)}</div>}
              </section>
            )}
          </>
        )}
        <footer style={{ color: '#829baa', fontSize: 13, marginTop: 28 }}>JobConnect AI · Interview access uses your existing account credentials.</footer>
      </div>
    </main>
  );
}
