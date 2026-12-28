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

  async function loadApplications() {
    if (!db) throw new Error('Supabase connection is not configured.');
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError) throw authError;
    if (!user) { router.replace('/'); return; }

    const { data: profile, error: profileError } = await db.from('profiles')
      .select('role,status').eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== 'EMPLOYER' || profile.status !== 'ACTIVE') {
      throw new Error('An active employer account is required to view applications.');
    }

    const { data: jobs, error: jobsError } = await db.from('jobs')
      .select('id,title,salary_min,salary_max').eq('employer_id', user.id);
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
        .select('user_id,current_ctc').in('user_id', candidateIds);
      if (detailsError) throw detailsError;
      for (const candidate of candidateDetails || []) {
        candidateMap[candidate.user_id] = { ...(candidateMap[candidate.user_id] || { name: 'Candidate' }), currentCtc: candidate.current_ctc };
      }
    }

    setItems((applications || []).map(a => {
      const job = jobMap[a.job_id] || {};
      const currentCtc = candidateMap[a.candidate_id]?.currentCtc;
      let salaryNote = 'Not provided (may be a fresher)';
      if (currentCtc !== null && currentCtc !== undefined && currentCtc !== '') {
        if (job.salary_min != null && Number(currentCtc) < Number(job.salary_min)) salaryNote = 'Current CTC is below this vacancy range';
        else if (job.salary_max != null && Number(currentCtc) > Number(job.salary_max)) salaryNote = 'Current CTC is above this vacancy range';
        else if (job.salary_min != null || job.salary_max != null) salaryNote = 'Current CTC is within this vacancy range';
        else salaryNote = 'Vacancy has no salary range specified';
      }
      return {
        ...a,
        jobTitle: job.title || 'Vacancy',
        salaryMin: job.salary_min,
        salaryMax: job.salary_max,
        currentCtc,
        salaryNote,
        candidateName: candidateMap[a.candidate_id]?.name || 'Candidate profile'
      };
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
    setBusy(application.id); setError(''); setMessage('');
    try {
      const { error: updateError } = await db.from('applications')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', application.id);
      if (updateError) throw updateError;
      setMessage('Application status updated.');
      await loadApplications();
    } catch (e) {
      setError(e.message || 'Could not update application status.');
    } finally { setBusy(''); }
  }

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <a href="/employer/dashboard" style={{ color: '#55d6c2' }}>← Back to Employer Workspace</a>
        <header style={{ margin: '26px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2 }}>EMPLOYER WORKSPACE</p>
          <h1>Candidate applications</h1>
          <p style={{ color: '#a9bdca' }}>Review applicants and update their recruitment progress.</p>
        </header>
        {loading ? <section style={panel}>Loading applications…</section> : error ? <section role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</section> : (
          <>
            {message && <p role="status" style={{ color: '#55d6c2' }}>{message}</p>}
            {items.length === 0 ? <section style={panel}><h2>No applications yet</h2><p style={{ color: '#a9bdca' }}>Applications submitted to your active vacancies will appear here.</p></section> : (
              <div style={{ display: 'grid', gap: 13 }}>
                {items.map(item => (
                  <article key={item.id} style={panel}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                      <div>
                        <h2 style={{ margin: '0 0 8px' }}>{item.candidateName}</h2>
                        <p style={{ color: '#a9bdca', margin: '0 0 6px' }}>Applied for: {item.jobTitle}</p>
                        <small style={{ color: '#829baa' }}>Applied {new Date(item.created_at).toLocaleDateString('en-IN')}</small>
                        <p style={{ color: '#a9bdca', margin: '10px 0 4px' }}>Current / last drawn CTC: {item.currentCtc == null || item.currentCtc === '' ? 'Not provided' : '₹' + Number(item.currentCtc).toLocaleString('en-IN') + ' per annum'}</p>
                        <small style={{ color: '#829baa' }}>Salary reference: {item.salaryNote}{item.salaryMin != null || item.salaryMax != null ? ' · Vacancy range: ' + (item.salaryMin == null ? 'Not specified' : '₹' + Number(item.salaryMin).toLocaleString('en-IN')) + ' – ' + (item.salaryMax == null ? 'Not specified' : '₹' + Number(item.salaryMax).toLocaleString('en-IN')) + ' per annum' : ''}</small>
                      </div>
                      <div style={{ minWidth: 220 }}>
                        <label style={{ display: 'grid', gap: 8, color: '#a9bdca', fontSize: 13 }}>
                          Application status
                          <select disabled={busy === item.id} value={item.status} onChange={e => updateStatus(item, e.target.value)} style={{ padding: 11, borderRadius: 8, background: '#071b2a', color: '#eef6fa', border: '1px solid #496174' }}>
                            {statuses.map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                          </select>
                        </label>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
