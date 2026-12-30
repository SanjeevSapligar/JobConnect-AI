'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const statuses = ['APPLIED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'REJECTED', 'HIRED'];

export default function EmployerApplicationsPage() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dossiers, setDossiers] = useState({});
  const [dossierBusy, setDossierBusy] = useState('');
  const [decisionForms, setDecisionForms] = useState({});
  const [canManageApplications, setCanManageApplications] = useState(false);

  async function loadApplications() {
    if (!db) throw new Error('Supabase connection is not configured.');
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError) throw authError;
    if (!user) { router.replace('/'); return; }
    const { data: profile, error: profileError } = await db.from('profiles')
      .select('role,status').eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.status !== 'ACTIVE') {
      throw new Error('An active employer account or approved team membership is required.');
    }

    let employerId = user.id;
    let teamRole = '';
    if (profile.role === 'EMPLOYER') {
      employerId = user.id;
    } else if (profile.role === 'EMPLOYER_TEAM') {
      const { data: memberships, error: membershipError } = await db.from('employer_team_memberships')
        .select('employer_id,team_role,status').eq('user_id', user.id).eq('status', 'APPROVED');
      if (membershipError) throw membershipError;
      if (!memberships?.length) throw new Error('Your employer team access is awaiting approval.');
      if (memberships.length !== 1) throw new Error('This account has more than one employer workspace. Please contact your Employer Admin.');
      employerId = memberships[0].employer_id;
      teamRole = memberships[0].team_role;
    } else {
      throw new Error('This account does not have employer workspace access.');
    }

    setCanManageApplications(profile.role === 'EMPLOYER_TEAM' && teamRole === 'RECRUITER');

    let jobsQuery = db.from('jobs').select('id,title,salary_min,salary_max').eq('employer_id', employerId);
    if (teamRole === 'RECRUITER') {
      const { data: assignments, error: assignmentError } = await db.from('employer_team_job_assignments')
        .select('job_id').eq('employer_id', employerId).eq('user_id', user.id);
      if (assignmentError) throw assignmentError;
      const assignedIds = (assignments || []).map(row => row.job_id);
      if (!assignedIds.length) { setItems([]); return; }
      jobsQuery = db.from('jobs').select('id,title,salary_min,salary_max').in('id', assignedIds);
    }
    const { data: jobs, error: jobsError } = await jobsQuery;
    if (jobsError) throw jobsError;
    const jobMap = Object.fromEntries((jobs || []).map(job => [job.id, job]));
    const jobIds = (jobs || []).map(job => job.id);
    if (!jobIds.length) { setItems([]); return; }
    const { data: applications, error: applicationsError } = await db.from('applications')
      .select('id,job_id,candidate_id,status,created_at').in('job_id', jobIds)
      .order('created_at', { ascending: false });
    if (applicationsError) throw applicationsError;
    const candidateIds = [...new Set((applications || []).map(a => a.candidate_id))];
    let candidateMap = {};
    if (candidateIds.length) {
      const { data: candidates, error: candidatesError } = await db.from('profiles')
        .select('id,full_name').in('id', candidateIds);
      if (candidatesError) throw candidatesError;
      candidateMap = Object.fromEntries((candidates || []).map(c => [c.id, { name: c.full_name || 'Candidate' }]));
      const { data: candidateDetails, error: detailsError } = await db.from('candidates')
        .select('user_id,phone,city,experience,education,expertise,preferred_role,current_ctc,resume_link')
        .in('user_id', candidateIds);
      if (detailsError) throw detailsError;
      for (const c of candidateDetails || []) candidateMap[c.user_id] = { ...(candidateMap[c.user_id] || { name: 'Candidate' }), ...c };
    }
    setItems((applications || []).map(a => {
      const job = jobMap[a.job_id] || {};
      const currentCtc = candidateMap[a.candidate_id]?.current_ctc;
      let salaryNote = 'Not provided (may be a fresher)';
      if (currentCtc !== null && currentCtc !== undefined && currentCtc !== '') {
        if (job.salary_min != null && Number(currentCtc) < Number(job.salary_min)) salaryNote = 'Current CTC is below this vacancy range';
        else if (job.salary_max != null && Number(currentCtc) > Number(job.salary_max)) salaryNote = 'Current CTC is above this vacancy range';
        else if (job.salary_min != null || job.salary_max != null) salaryNote = 'Current CTC is within this vacancy range';
        else salaryNote = 'Vacancy has no salary range specified';
      }
      return { ...a, jobTitle: job.title || 'Vacancy', salaryMin: job.salary_min, salaryMax: job.salary_max,
        currentCtc, salaryNote, candidateName: candidateMap[a.candidate_id]?.name || 'Candidate profile' };
    }));
  }

  useEffect(() => {
    let live = true;
    (async () => {
      try { await loadApplications(); }
      catch (e) { if (live) setError(e.message || 'Unable to load applications.'); }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, [router]);

  async function updateStatus(application, status) {
    const form = decisionForms[application.id] || {};
    const reason = (form.reason || '').trim();
    const notes = (form.notes || '').trim();
    if (status === 'REJECTED' && !reason) { setError('A rejection reason is mandatory. Enter the reason before updating this application.'); return; }
    setBusy(application.id); setError(''); setMessage('');
    try {
      const { error: updateError } = await db.from('applications')
        .update({ status, status_reason: reason || null, status_notes: notes || null }).eq('id', application.id);
      if (updateError) throw updateError;
      setMessage('Application status updated and added to the candidate journey.');
      setDecisionForms(current => ({ ...current, [application.id]: { reason: '', notes: '' } }));
      await loadApplications();
    } catch (e) { setError(e.message || 'Could not update application status.'); }
    finally { setBusy(''); }
  }

  async function openDossier(application) {
    if (dossiers[application.id]) {
      setDossiers(current => { const next = { ...current }; delete next[application.id]; return next; });
      return;
    }
    setDossierBusy(application.id); setError('');
    try {
      const candidateId = application.candidate_id;
      const [{ data: candidate, error: candidateError }, { data: languages, error: languageError }, { data: sessions, error: sessionsError }] = await Promise.all([
        db.from('candidates').select('phone,city,experience,education,expertise,preferred_role,current_ctc,resume_link').eq('user_id', candidateId).maybeSingle(),
        db.from('candidate_languages').select('language,spoken_proficiency,written_proficiency').eq('candidate_id', candidateId).order('language'),
        db.from('interview_sessions').select('id,preferred_role,expertise,duration_seconds,recording_paths,status,evaluation_status,created_at').eq('candidate_id', candidateId).order('created_at', { ascending: false })
      ]);
      if (candidateError) throw candidateError;
      if (languageError) throw languageError;
      if (sessionsError) throw sessionsError;
      let resumeUrl = '';
      if (candidate?.resume_link) {
        const { data, error } = await db.storage.from('candidate-resumes').createSignedUrl(candidate.resume_link, 3600);
        if (error) throw error;
        resumeUrl = data.signedUrl;
      }
      const interviewItems = [];
      for (const session of sessions || []) {
        const recordings = [];
        for (const recording of session.recording_paths || []) {
          const { data, error } = await db.storage.from('interview-recordings').createSignedUrl(recording.path, 3600);
          if (error) throw error;
          recordings.push({ question: recording.question || 'Interview answer', url: data.signedUrl });
        }
        interviewItems.push({ ...session, recordings });
      }
      const sessionIds = (sessions || []).map(session => session.id);
      let reports = [];
      if (sessionIds.length) {
        const { data, error } = await db.from('interview_assessment_reports')
          .select('interview_session_id,assessment_status,assessed_languages,overall_assessment,language_scores,evidence_summary,assessed_at')
          .in('interview_session_id', sessionIds);
        if (error) throw error;
        reports = data || [];
      }
      const reportMap = Object.fromEntries(reports.map(report => [report.interview_session_id, report]));
      setDossiers(current => ({ ...current, [application.id]: { candidate: candidate || {}, languages: languages || [], resumeUrl, interviews: interviewItems.map(session => ({ ...session, assessmentReport: reportMap[session.id] || null })) } }));
    } catch (e) {
      setError('Could not open candidate dossier: ' + (e.message || 'Please try again.'));
    } finally { setDossierBusy(''); }
  }

  const label = { color: '#a9bdca', fontSize: 13 };
  const value = { color: '#eef6fa', margin: '5px 0 0' };

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <a href="/employer/dashboard" style={{ color: '#55d6c2' }}>← Back to Employer Workspace</a>
        <header style={{ margin: '26px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2 }}>EMPLOYER WORKSPACE</p>
          <h1>Candidate applications</h1>
          <p style={{ color: '#a9bdca' }}>Review applicants and open a secure candidate dossier containing their profile, resume and submitted AI interview recording.</p>
          {!canManageApplications && <p style={{ color: '#55d6c2' }}>Hiring Manager view: recruitment decisions and candidate dossier review are handled by the assigned Recruiter.</p>}
        </header>
        {loading ? <section style={panel}>Loading applications…</section> : error && !items.length ? <section role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</section> : (
          <>
            {message && <p role="status" style={{ color: '#55d6c2' }}>{message}</p>}
            {error && <p role="alert" style={{ color: '#ffb5a9' }}>{error}</p>}
            {items.length === 0 ? <section style={panel}><h2>No applications yet</h2><p style={{ color: '#a9bdca' }}>Applications submitted to your vacancies will appear here.</p></section> : (
              <div style={{ display: 'grid', gap: 13 }}>
                {items.map(item => {
                  const dossier = dossiers[item.id];
                  return <article key={item.id} style={panel}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                      <div>
                        <h2 style={{ margin: '0 0 8px' }}>{item.candidateName}</h2>
                        <p style={{ color: '#a9bdca', margin: '0 0 6px' }}>Applied for: {item.jobTitle}</p>
                        <small style={{ color: '#829baa' }}>Applied {new Date(item.created_at).toLocaleDateString('en-IN')}</small>
                        <p style={{ color: '#a9bdca', margin: '10px 0 4px' }}>Current / last drawn CTC: {item.currentCtc == null || item.currentCtc === '' ? 'Not provided' : '₹' + Number(item.currentCtc).toLocaleString('en-IN') + ' per annum'}</p>
                        <small style={{ color: '#829baa' }}>Salary reference: {item.salaryNote}{item.salaryMin != null || item.salaryMax != null ? ' · Vacancy range: ' + (item.salaryMin == null ? 'Not specified' : '₹' + Number(item.salaryMin).toLocaleString('en-IN')) + ' – ' + (item.salaryMax == null ? 'Not specified' : '₹' + Number(item.salaryMax).toLocaleString('en-IN')) + ' per annum' : ''}</small>
                      </div>
                      <div style={{ minWidth: 220, display: 'grid', gap: 10 }}>
                        {canManageApplications ? <>
                        <label style={{ display: 'grid', gap: 8, color: '#a9bdca', fontSize: 13 }}>
                          Application status
                          <select disabled={busy === item.id} value={item.status} onChange={e => updateStatus(item, e.target.value)} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                            {statuses.map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                          </select>
                        </label>
                        <label style={{ display: 'grid', gap: 6, color: '#a9bdca', fontSize: 12 }}>Decision reason (mandatory for rejection)
                          <textarea value={decisionForms[item.id]?.reason || ''} onChange={e => setDecisionForms(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), reason: e.target.value } }))} rows={2} style={{ padding: 9, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
                        </label>
                        <label style={{ display: 'grid', gap: 6, color: '#a9bdca', fontSize: 12 }}>Candidate update / next action
                          <textarea value={decisionForms[item.id]?.notes || ''} onChange={e => setDecisionForms(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), notes: e.target.value } }))} rows={2} style={{ padding: 9, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }} />
                        </label>
                        <button onClick={() => openDossier(item)} disabled={dossierBusy === item.id} style={{ padding: 12, border: 0, borderRadius: 8, background: '#1b9e91', color: 'white', fontWeight: 700, cursor: 'pointer' }}>
                          {dossierBusy === item.id ? 'Loading dossier…' : dossier ? 'Hide candidate dossier' : 'View candidate dossier'}
                        </button>
                        </> : <p style={{ color: '#a9bdca', fontSize: 13 }}>Assigned Recruiter manages shortlisting, candidate review and interview coordination for this vacancy.</p>}
                      </div>
                    </div>
                    {dossier && <section style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid #345064', display: 'grid', gap: 16 }}>
                      <h3 style={{ margin: 0, color: '#55d6c2' }}>Candidate dossier</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 14 }}>
                        {[['Mobile', dossier.candidate.phone],['City', dossier.candidate.city],['Education', dossier.candidate.education],['Experience', dossier.candidate.experience],['Preferred role', dossier.candidate.preferred_role],['Expertise', dossier.candidate.expertise],['Current / last drawn CTC', dossier.candidate.current_ctc == null ? 'Not provided' : '₹' + Number(dossier.candidate.current_ctc).toLocaleString('en-IN') + ' per annum']].map(([k,v]) => <div key={k}><div style={label}>{k}</div><p style={value}>{v || 'Not provided'}</p></div>)}
                      </div>
                      <div>
                        <strong>Languages declared by candidate</strong>
                        {dossier.languages.length ? <div style={{ display: 'grid', gap: 7, marginTop: 9 }}>{dossier.languages.map(lang => <p key={lang.language} style={{ margin: 0, color: '#a9bdca' }}>{lang.language} · Spoken: {lang.spoken_proficiency} · Written: {lang.written_proficiency}</p>)}</div> : <p style={{ color: '#a9bdca' }}>No languages added.</p>}
                      </div>
                      <div>
                        <strong>Resume</strong>
                        {dossier.resumeUrl ? <p><a href={dossier.resumeUrl} target="_blank" rel="noreferrer" style={{ color: '#55d6c2' }}>View / download resume (secure link, expires in 1 hour)</a></p> : <p style={{ color: '#a9bdca' }}>No resume uploaded.</p>}
                      </div>
                      <div>
                        <strong>AI interview recordings</strong>
                        {!dossier.interviews.length ? <p style={{ color: '#a9bdca' }}>No interview submitted yet.</p> : dossier.interviews.map(session => <div key={session.id} style={{ marginTop: 12, padding: 13, border: '1px solid #345064', borderRadius: 9 }}>
                          <p style={{ margin: '0 0 8px', color: '#a9bdca' }}>{session.preferred_role || 'Role not specified'} · {Math.floor((session.duration_seconds || 0) / 60)} min · {new Date(session.created_at).toLocaleString('en-IN')} · {session.status}</p>
                          <p style={{ margin: '0 0 10px', color: '#829baa', fontSize: 12 }}>Interview evaluation: {session.evaluation_status}.</p>
                          {session.assessmentReport ? (
                            <div style={{ margin: '10px 0', padding: 12, border: '1px solid #345064', borderRadius: 8 }}>
                              <strong>AI language & communication assessment</strong>
                              <p style={{ color: '#a9bdca', margin: '6px 0' }}>Status: {session.assessmentReport.assessment_status.replaceAll('_', ' ')} · {session.assessmentReport.assessed_at ? new Date(session.assessmentReport.assessed_at).toLocaleString('en-IN') : 'Not timestamped'}</p>
                              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: '#d5e5ed', fontSize: 12 }}>{JSON.stringify({ languages: session.assessmentReport.assessed_languages, scores: session.assessmentReport.language_scores, observations: session.assessmentReport.overall_assessment, evidence: session.assessmentReport.evidence_summary }, null, 2)}</pre>
                            </div>
                          ) : <p style={{ color: '#829baa', fontSize: 12 }}>AI assessment report is pending. No score has been generated.</p>}
                          {session.recordings.map((recording, index) => <div key={index} style={{ marginTop: 12 }}>
                            <p style={{ color: '#a9bdca', margin: '0 0 7px' }}>{recording.question}</p>
                            <video controls preload="none" src={recording.url} style={{ width: '100%', maxWidth: 520, borderRadius: 8, background: '#000' }} />
                          </div>)}
                        </div>)}
                      </div>
                      <p style={{ color: '#829baa', fontSize: 12, margin: 0 }}>Private candidate information. Access is limited to applicants for your own vacancies. Secure file links expire after one hour.</p>
                    </section>}
                  </article>;
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
