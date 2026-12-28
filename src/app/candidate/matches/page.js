'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const muted = { color: '#a9bdca', lineHeight: 1.55 };

function years(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('fresh')) return 0;
  const match = text.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}
function scoreJob(candidate, job) {
  let score = 0;
  const reasons = [];
  const expertiseMatch = candidate.expertise && job.expertise &&
    candidate.expertise.trim().toLowerCase() === job.expertise.trim().toLowerCase();
  if (expertiseMatch) { score += 45; reasons.push('Your area of expertise matches'); }
  const candidateLocation = String(candidate.preferred_location || candidate.city || '').toLowerCase();
  const jobLocation = String(job.location || '').toLowerCase();
  const locationMatch = candidateLocation && jobLocation &&
    (candidateLocation.includes(jobLocation) || jobLocation.includes(candidateLocation) ||
     jobLocation.includes('remote') || jobLocation.includes('work from home'));
  if (locationMatch) { score += 30; reasons.push('Location preference is compatible'); }
  const exp = years(candidate.experience);
  const min = Number(job.min_experience_years || 0);
  const max = job.max_experience_years == null ? null : Number(job.max_experience_years);
  const experienceMatch = exp !== null && exp >= min && (max === null || exp <= max);
  if (experienceMatch) { score += 25; reasons.push('Your experience fits the job range'); }
  return { score, reasons, expertiseMatch, locationMatch, experienceMatch };
}

export default function CandidateMatches() {
  const [jobs, setJobs] = useState([]);
  const [candidate, setCandidate] = useState(null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [applying, setApplying] = useState('');

  useEffect(() => {
    let live = true;
    async function load() {
      if (!db) { setError('Supabase connection is not configured.'); setLoading(false); return; }
      try {
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Please sign in to view your job matches.');
        const [{ data: candidateRow, error: candidateError }, { data: jobRows, error: jobsError }, { data: appRows, error: appsError }] = await Promise.all([
          db.from('candidates').select('phone,city,experience,education,preferred_role,expertise,preferred_location,resume_link').eq('user_id', user.id).maybeSingle(),
          db.from('jobs').select('id,title,expertise,location,employment_type,min_experience_years,max_experience_years,salary_min,salary_max,description,required_skills,created_at').eq('status', 'ACTIVE').order('created_at', { ascending: false }),
          db.from('applications').select('job_id,status').eq('candidate_id', user.id)
        ]);
        if (candidateError) throw candidateError;
        if (jobsError) throw jobsError;
        if (appsError) throw appsError;
        if (!live) return;
        setCandidate(candidateRow);
        setJobs(jobRows || []);
        setApplications(appRows || []);
      } catch (e) {
        if (live) setError(e.message || 'Unable to load job matches.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, []);

  const ranked = useMemo(() => jobs.map(job => ({ ...job, match: scoreJob(candidate || {}, job) }))
    .sort((a, b) => b.match.score - a.match.score), [jobs, candidate]);

  async function apply(job) {
    setNotice('');
    if (!db) return;
    setApplying(job.id);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again.');
      const { error } = await db.from('applications').insert({ job_id: job.id, candidate_id: user.id, status: 'APPLIED' });
      if (error && error.code !== '23505') throw error;
      setApplications(current => current.some(a => a.job_id === job.id) ? current : [...current, { job_id: job.id, status: 'APPLIED' }]);
      setNotice(error?.code === '23505' ? 'You have already applied for this job.' : 'Application submitted successfully.');
    } catch (e) {
      setNotice('Could not submit application: ' + (e.message || 'Please try again.'));
    } finally {
      setApplying('');
    }
  }

  return <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px 20px'}}>
    <div style={{maxWidth:1050,margin:'0 auto'}}>
      <a href="/candidate/dashboard" style={{color:'#55d6c2',textDecoration:'none'}}>← Back to Candidate Dashboard</a>
      <header style={{margin:'24px 0'}}><p style={{color:'#55d6c2',letterSpacing:2}}>PERSONALISED OPPORTUNITIES</p><h1 style={{fontSize:34}}>Your Job Matches</h1><p style={muted}>Opportunities ranked using your saved expertise, preferred location and experience. Matching is transparent and based on your profile information.</p></header>
      {!candidate && !loading && <section style={panel}><strong>Complete your candidate profile to improve your matches.</strong><p style={muted}>Add your experience, area of expertise and preferred job location.</p><a href="/candidate/profile" style={{color:'#55d6c2'}}>Complete My Profile →</a></section>}
      {loading && <section style={panel}>Loading your matches…</section>}
      {error && <section style={{...panel,color:'#ffb5a9'}}>{error}</section>}
      {!loading && !error && ranked.length === 0 && <section style={panel}><h2>No active vacancies yet</h2><p style={muted}>New employer vacancies will appear here when they are published.</p></section>}
      {!loading && !error && ranked.map(job => {
        const applied = applications.some(a => a.job_id === job.id);
        const skills = Array.isArray(job.required_skills) ? job.required_skills : [];
        return <article key={job.id} style={{...panel,marginBottom:16}}>
          <div style={{display:'flex',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
            <div><h2 style={{margin:'0 0 8px'}}>{job.title}</h2><p style={{...muted,margin:0}}>{job.expertise} · {job.location}{job.employment_type ? ' · '+job.employment_type : ''}</p></div>
            <div style={{minWidth:130,textAlign:'right'}}><strong style={{fontSize:24,color:'#55d6c2'}}>{job.match.score}%</strong><div style={{fontSize:12,color:'#a9bdca'}}>Profile match</div></div>
          </div>
          <div style={{height:7,background:'#071522',borderRadius:8,overflow:'hidden',margin:'16px 0'}}><div style={{height:'100%',width:job.match.score+'%',background:'#55d6c2'}}/></div>
          <p style={{lineHeight:1.6}}>{job.description}</p>
          <p style={muted}>Experience: {job.min_experience_years ?? 0}–{job.max_experience_years == null ? 'Any' : job.max_experience_years} years</p>
          {skills.length > 0 && <p style={muted}>Skills: {skills.join(', ')}</p>}
          <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}>{job.match.reasons.map(reason => <span key={reason} style={{fontSize:12,background:'#0a3b3b',color:'#80e4d6',padding:'6px 9px',borderRadius:20}}>{reason}</span>)}</div>
          <button disabled={applied || applying === job.id} onClick={() => apply(job)} style={{padding:'12px 18px',border:0,borderRadius:8,background:applied?'#345064':'#1b9e91',color:'#fff',fontWeight:'bold',cursor:applied?'default':'pointer'}}>{applied ? 'Applied' : applying === job.id ? 'Submitting…' : 'Apply Now'}</button>
        </article>;
      })}
      {notice && <p role="status" style={{...panel,color:'#55d6c2'}}>{notice}</p>}
      <footer style={{marginTop:30,color:'#829baa',fontSize:13}}>JobConnect AI · Candidate-first recruitment · India</footer>
    </div>
  </main>;
}
