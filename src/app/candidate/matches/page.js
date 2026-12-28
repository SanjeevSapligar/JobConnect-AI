'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const muted = { color: '#a9bdca', lineHeight: 1.55 };
const level = { BASIC: 1, CONVERSATIONAL: 2, GOOD: 3, FLUENT: 4 };

function experienceRange(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('fresh')) return { min: 0, max: 0 };
  const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  return { min: nums[0], max: nums.length > 1 ? nums[1] : nums[0] };
}
function locationFits(candidate, job) {
  const preferred = String(candidate.preferred_location || candidate.city || '').trim().toLowerCase();
  const location = String(job.location || '').trim().toLowerCase();
  if (!preferred) return true;
  return !!location && (preferred.includes(location) || location.includes(preferred) ||
    /remote|work from home|anywhere/i.test(location));
}
function languagesFit(required = [], candidateLanguages = []) {
  if (!Array.isArray(required) || required.length === 0) return true;
  return required.every(req => {
    const found = candidateLanguages.find(item => item.language?.toLowerCase() === req.language?.toLowerCase());
    return !!found &&
      (level[found.spoken_proficiency] || 0) >= (level[req.spoken] || 0) &&
      (level[found.written_proficiency] || 0) >= (level[req.written] || 0);
  });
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
        if (authError) throw authError;
        if (!user) throw new Error('Please sign in to view eligible companies.');
        const [
          { data: candidate, error: candidateError },
          { data: jobs, error: jobsError },
          { data: languages, error: languagesError },
          { data: companyRows, error: companiesError },
          { data: applications, error: applicationsError }
        ] = await Promise.all([
          db.from('candidates').select('preferred_role,expertise,experience,city,preferred_location').eq('user_id', user.id).maybeSingle(),
          db.from('jobs').select('id,employer_id,title,expertise,location,min_experience_years,max_experience_years,required_languages,created_at').eq('status', 'ACTIVE').order('created_at', { ascending: false }),
          db.from('candidate_languages').select('language,spoken_proficiency,written_proficiency').eq('candidate_id', user.id),
          db.rpc('get_active_employer_company_names'),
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
        const seenEmployers = new Set();
        const eligible = [];
        for (const job of jobs || []) {
          if (seenEmployers.has(job.employer_id) || appliedJobIds.has(job.id)) continue;
          if (!fitsProfile(candidate, job, languages || [])) continue;
          const company = companyByEmployer.get(job.employer_id);
          if (!company?.company_name) continue;
          seenEmployers.add(job.employer_id);
          eligible.push({ employerId: job.employer_id, jobId: job.id, companyName: company.company_name, logoUrl: null });
        }
        if (live) setCompanies(eligible);
      } catch (e) {
        if (live) setError(e.message || 'Unable to load eligible companies.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, []);

  function toggleCompany(employerId) {
    setSelected(current => current.includes(employerId)
      ? current.filter(id => id !== employerId)
      : [...current, employerId]);
  }

  async function applySelected() {
    setNotice('');
    if (!db || !selected.length) return;
    setApplying(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again.');
      const chosen = companies.filter(company => selected.includes(company.employerId));
      const { error } = await db.from('applications').insert(chosen.map(company => ({
        job_id: company.jobId, candidate_id: user.id, status: 'APPLIED'
      })));
      if (error) throw error;
      setCompanies(current => current.filter(company => !selected.includes(company.employerId)));
      setSelected([]);
      setNotice('Your applications have been submitted to the selected companies.');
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
        <h1 style={{fontSize:34}}>Companies matching your profile</h1>
        <p style={muted}>Select one or more companies where you would like to apply. Only companies with a suitable active opportunity are shown.</p>
      </header>
      {loading && <section style={panel}>Finding companies that fit your profile…</section>}
      {error && <section style={{...panel,color:'#ffb5a9'}}>{error}</section>}
      {!loading && !error && companies.length === 0 && <section style={panel}>
        <h2>No matching companies right now</h2>
        <p style={muted}>We'll show a company here when an active opportunity matches your role, expertise, experience, location and declared language proficiency.</p>
      </section>}
      {!loading && !error && companies.map(company => <label key={company.employerId} style={{...panel,display:'flex',alignItems:'center',gap:14,marginBottom:12,cursor:'pointer'}}>
        <input type="checkbox" checked={selected.includes(company.employerId)} onChange={() => toggleCompany(company.employerId)} style={{width:20,height:20,accentColor:'#55d6c2'}} />
        <span style={{fontSize:18,fontWeight:700}}>{company.companyName}</span>
      </label>)}
      {!loading && !error && companies.length > 0 && <button disabled={!selected.length || applying} onClick={applySelected} style={{padding:'13px 20px',border:0,borderRadius:9,background:selected.length?'#1b9e91':'#345064',color:'#fff',fontWeight:'bold',fontSize:15,cursor:selected.length?'pointer':'not-allowed'}}>
        {applying ? 'Submitting…' : 'Apply to selected companies'}
      </button>}
      {notice && <p role="status" style={{...panel,color:'#55d6c2',marginTop:16}}>{notice}</p>}
      <footer style={{marginTop:30,color:'#829baa',fontSize:13}}>JobConnect AI · Candidate-first recruitment · India</footer>
    </div>
  </main>;
}
