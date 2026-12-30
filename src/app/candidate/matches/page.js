'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const muted = { color: '#a9bdca', lineHeight: 1.55 };

function experienceRange(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('fresh')) return { min: 0, max: 0 };
  const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  return { min: nums[0], max: nums.length > 1 ? nums[1] : nums[0] };
}
function normalizeLocation(value) {
  return String(value || '').trim().toLowerCase()
    .replace(/,\s*(maharashtra|india)$/i, '')
    .replace(/\s+/g, ' ');
}
function locationFits(candidate, job) {
  const preferred = normalizeLocation(candidate.preferred_location || candidate.city);
  const location = normalizeLocation(job.location);
  if (!preferred) return true;
  if (!location) return false;
  if (/remote|work from home|anywhere/i.test(location)) return true;
  if (preferred.includes(location) || location.includes(preferred)) return true;

  // Airoli is a locality within Navi Mumbai; treat either selection as a match.
  const naviMumbaiAreas = ['airoli', 'vashi', 'nerul', 'belapur', 'kopar khairane',
    'ghansoli', 'sanpada', 'juinagar', 'turbhe', 'seawoods'];
  const isNaviMumbai = value => value.includes('navi mumbai') ||
    naviMumbaiAreas.some(area => value === area || value.startsWith(area + ' ') || value.startsWith(area + ','));
  return isNaviMumbai(preferred) && isNaviMumbai(location);
}
function languagesFit() {
  // Candidate-declared language levels are informational only.
  // Do not exclude candidates on self-reported proficiency; language suitability
  // must be assessed through the AI interview and recruiter review.
  return true;
}
function normalizeExpertise(value) {
  const key = String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases = {
    salesleadgeneration: 'salesleadgeneration',
    salesleadgen: 'salesleadgeneration',
    customerservice: 'customercare',
    customercare: 'customercare',
    collections: 'collections',
    technicalsupport: 'technicalsupport',
    backofficenonvoice: 'backofficenonvoice',
    training: 'training',
    quality: 'quality',
    operations: 'operations',
    recruitment: 'recruitment'
  };
  return aliases[key] || key;
}
function fitsProfile(candidate, job, candidateLanguages) {
  const role = String(candidate.preferred_role || '').trim().toLowerCase();
  const title = String(job.title || '').trim().toLowerCase();
  const expertise = String(candidate.expertise || '').split(',').map(normalizeExpertise).filter(Boolean);
  const jobExpertise = normalizeExpertise(job.expertise);
  const roleFit = !role || role === 'other' || title.includes(role) || role.includes(title);
  const expertiseFit = !!jobExpertise && expertise.includes(jobExpertise);
  const exp = experienceRange(candidate.experience);
  const min = Number(job.min_experience_years || 0);
  const max = job.max_experience_years == null ? Infinity : Number(job.max_experience_years);
  const experienceFit = !!exp && exp.max >= min && exp.min <= max;
  const locationFit = locationFits(candidate, job);
  const languageFit = languagesFit(job.required_languages || [], candidateLanguages);
  return roleFit && expertiseFit && experienceFit && locationFit && languageFit;
}

export default function CandidateMatches() {
  const [companies, setCompanies] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let live = true;
    async function load() {
      if (!db) { setError('Supabase connection is not configured.'); setLoading(false); return; }
      try {
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError || !user) throw new Error('Your candidate sign-in session is not available on this preview. Please sign in again to view matching vacancies.');
        const [
          { data: candidate, error: candidateError },
          { data: jobs, error: jobsError },
          { data: languages, error: languagesError },
          { data: companyRows, error: companiesError },
          { data: applications, error: applicationsError }
        ] = await Promise.all([
          db.from('candidates').select('preferred_role,expertise,experience,city,preferred_location').eq('user_id', user.id).maybeSingle(),
          db.from('jobs').select('id,employer_id,title,description,expertise,location,employment_type,min_experience_years,max_experience_years,required_languages,required_skills,salary_min,salary_max,created_at').eq('status', 'ACTIVE').order('created_at', { ascending: false }),
          db.from('candidate_languages').select('language,spoken_proficiency,written_proficiency').eq('candidate_id', user.id),
          db.rpc('get_active_employer_company_options'),
          db.from('applications').select('job_id,status').eq('candidate_id', user.id)
        ]);
        if (candidateError) throw candidateError;
        if (jobsError) throw jobsError;
        if (languagesError) throw languagesError;
        if (companiesError) throw companiesError;
        if (applicationsError) throw applicationsError;
        if (!candidate) throw new Error('Please complete your candidate profile before viewing eligible companies.');
        const companyByEmployer = new Map((companyRows || []).map(row => [row.employer_id, row]));
        const appliedJobIds = new Set((applications || []).map(row => row.job_id));
        const eligible = [];
        for (const job of jobs || []) {
          if (appliedJobIds.has(job.id)) continue;
          if (!fitsProfile(candidate, job, languages || [])) continue;
          const company = companyByEmployer.get(job.employer_id);
          if (!company?.company_name) continue;
          eligible.push({
            employerId: job.employer_id,
            jobId: job.id,
            companyName: company.company_name,
            title: job.title,
            description: job.description || '',
            location: job.location || '',
            employmentType: job.employment_type || '',
            requiredSkills: Array.isArray(job.required_skills) ? job.required_skills : [],
            salaryMin: job.salary_min,
            salaryMax: job.salary_max
          });
        }
        if (live) setCompanies(eligible);
      } catch (e) {
        if (live) setError(e.message || 'Unable to load eligible vacancies.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, []);

  function toggleJob(jobId) {
    setSelected(current => current.includes(jobId)
      ? current.filter(id => id !== jobId)
      : [...current, jobId]);
  }

  async function applySelected() {
    setNotice('');
    if (!db || !selected.length) return;
    setApplying(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again.');
      const chosen = companies.filter(job => selected.includes(job.jobId));
      const { error } = await db.from('applications').insert(chosen.map(company => ({
        job_id: company.jobId, candidate_id: user.id, status: 'APPLIED'
      })));
      if (error) throw error;
      setCompanies(current => current.filter(job => !selected.includes(job.jobId)));
      setSelected([]);
      setNotice('Your applications have been submitted for the selected vacancies.');
    } catch (e) {
      setNotice('Could not submit applications: ' + (e.message || 'Please try again.'));
    } finally {
      setApplying(false);
    }
  }

  return <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px 20px'}}>
    <div style={{maxWidth:850,margin:'0 auto'}}>
      <a href="/candidate/dashboard" style={{color:'#55d6c2',textDecoration:'none'}}>← Back to Candidate Dashboard</a>
      <header style={{margin:'24px 0'}}>
        <p style={{color:'#55d6c2',letterSpacing:2}}>PERSONALISED OPPORTUNITIES</p>
        <h1 style={{fontSize:34}}>Job opportunities matching your profile</h1>
        <p style={muted}>Review the company, job role and description, then select the vacancies you want to apply for. Only active opportunities matching your profile are shown.</p>
      </header>
      {loading && <section style={panel}>Finding companies that fit your profile…</section>}
      {error && <section style={{...panel,color:'#ffb5a9'}}><p style={{marginTop:0}}>{error}</p>{/sign in|session/i.test(error) && <a href="/" style={{display:'inline-block',padding:'11px 16px',borderRadius:8,background:'#1b9e91',color:'#fff',textDecoration:'none',fontWeight:700}}>Go to sign in</a>}</section>}
      {!loading && !error && companies.length === 0 && <section style={panel}>
        <h2>No matching companies right now</h2>
        <p style={muted}>We'll show vacancies here when an active opportunity matches your role, expertise, experience and location.</p>
      </section>}
      {!loading && !error && companies.length > 0 && <><p className="jc-swipe-hint">Swipe to explore matching vacancies <span aria-hidden="true">→</span></p><div className="jc-mobile-card-rail jc-job-card-rail">{companies.map(job => <article className="jc-mobile-swipe-card" key={job.jobId} style={{...panel,marginBottom:14}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:14,flexWrap:'wrap'}}>
          <div style={{flex:1,minWidth:220}}>
            <p style={{color:'#55d6c2',fontWeight:700,margin:'0 0 7px'}}>{job.companyName}</p>
            <h2 style={{fontSize:22,margin:'0 0 8px'}}>{job.title || 'Job vacancy'}</h2>
            <p style={{...muted,margin:'0 0 10px'}}>{[job.location,job.employmentType].filter(Boolean).join(' · ')}</p>
          </div>
          <label style={{display:'flex',alignItems:'center',gap:9,cursor:'pointer',padding:'10px 12px',border:'1px solid #345064',borderRadius:9}}>
            <input type="checkbox" checked={selected.includes(job.jobId)} onChange={() => toggleJob(job.jobId)} style={{width:20,height:20,accentColor:'#55d6c2'}} />
            <span>Apply for this role</span>
          </label>
        </div>
        <p style={{color:'#dce9ef',lineHeight:1.65,margin:'8px 0 12px',whiteSpace:'pre-wrap'}}>{job.description ? (job.description.length > 260 ? job.description.slice(0,260).trimEnd() + '…' : job.description) : 'The employer has not added a job description yet.'}</p>
        <details style={{borderTop:'1px solid #29475b',paddingTop:10,color:'#a9bdca'}}>
          <summary style={{cursor:'pointer',color:'#55d6c2',fontWeight:700}}>View full job description and details</summary>
          <p style={{whiteSpace:'pre-wrap',lineHeight:1.65,color:'#dce9ef'}}>{job.description || 'No additional description provided.'}</p>
          {job.requiredSkills.length > 0 && <p style={muted}><strong>Required skills:</strong> {job.requiredSkills.join(', ')}</p>}
          {(job.salaryMin != null || job.salaryMax != null) && <p style={muted}><strong>Annual CTC:</strong> {job.salaryMin != null ? '₹' + Number(job.salaryMin).toLocaleString('en-IN') : 'Not specified'} – {job.salaryMax != null ? '₹' + Number(job.salaryMax).toLocaleString('en-IN') : 'Not specified'}</p>}
        </details>
      </article>)}</div></>}
      {!loading && !error && companies.length > 0 && <button disabled={!selected.length || applying} onClick={applySelected} style={{padding:'13px 20px',border:0,borderRadius:9,background:selected.length?'#1b9e91':'#345064',color:'#fff',fontWeight:'bold',fontSize:15,cursor:selected.length?'pointer':'not-allowed'}}>
        {applying ? 'Submitting…' : 'Apply to selected vacancies'}
      </button>}
      {notice && <p role="status" style={{...panel,color:'#55d6c2',marginTop:16}}>{notice}</p>}
      <footer style={{marginTop:30,color:'#829baa',fontSize:13}}>JobConnect AI · Candidate-first recruitment · India</footer>
    </div>
  </main>;
}
