'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const inputStyle = { padding: 13, borderRadius: 9, border: '1px solid #345064', background: '#102536', color: 'white', width: '100%', boxSizing: 'border-box' };
const labelStyle = { display: 'grid', gap: 8, color: '#dce9ef', fontSize: 14 };

export default function CandidateProfile() {
  const [form, setForm] = useState({
    full_name: '', phone: '', city: '', experience: '', education: '', current_ctc: '',
    preferred_role: '', preferred_role_other: '', expertise: '',
    preferred_location: '', preferred_companies: [], resume_link: ''
  });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [companyOptions, setCompanyOptions] = useState([]);
  const [languageRows, setLanguageRows] = useState([]);
  const [newLanguage, setNewLanguage] = useState('English');
  const languageOptions = ['English','Hindi','Marathi','Gujarati','Bengali','Tamil','Telugu','Kannada','Malayalam','Punjabi','Odia','Urdu','Assamese','Kashmiri','Konkani','Manipuri','Nepali','Sanskrit','Sindhi','Other'];
  const proficiencyOptions = [{ value: 'BASIC', label: 'Basic' }, { value: 'CONVERSATIONAL', label: 'Conversational' }, { value: 'GOOD', label: 'Good' }, { value: 'FLUENT', label: 'Fluent' }];

  useEffect(() => {
    if (languageRows.some(row => row.language === newLanguage)) {
      const nextAvailable = languageOptions.find(item => !languageRows.some(row => row.language === item));
      if (nextAvailable) setNewLanguage(nextAvailable);
    }
  }, [languageRows, newLanguage]);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!db) { setMessage('Supabase connection is not configured.'); return; }
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) { if (active) setMessage('Please sign in to edit your candidate profile.'); return; }
      const [
        { data: profile, error: profileError },
        { data: candidate, error: candidateError },
        { data: languages, error: languagesError }
      ] = await Promise.all([
        db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
        db.from('candidates').select('phone,city,experience,education,current_ctc,preferred_role,expertise,preferred_location,preferred_companies,resume_link').eq('user_id', user.id).maybeSingle(),
        db.from('candidate_languages').select('id,language,spoken_proficiency,written_proficiency').eq('candidate_id', user.id).order('language')
      ]);
      if (profileError || candidateError || languagesError) {
        const loadError = profileError || candidateError || languagesError;
        if (active) setMessage('Could not load profile: ' + loadError.message);
        return;
      }
      if (!active) return;
      setLanguageRows(languages || []);
      setForm(current => ({
        ...current,
        full_name: profile?.full_name || user.user_metadata?.full_name || '',
        phone: candidate?.phone || '',
        city: candidate?.city || '',
        experience: candidate?.experience || '',
        education: candidate?.education || '',
        current_ctc: candidate?.current_ctc == null ? '' : String(candidate.current_ctc),
        preferred_role: candidate?.preferred_role || user.user_metadata?.preferred_role || '',
        expertise: candidate?.expertise || '',
        preferred_location: candidate?.preferred_location || '',
        preferred_companies: Array.isArray(candidate?.preferred_companies) ? candidate.preferred_companies : [],
        resume_link: candidate?.resume_link || ''
      }));
    }
    loadProfile();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCompanies() {
      if (!db) return;
      const { data, error } = await db.rpc('get_active_employer_company_names');
      if (active && !error) setCompanyOptions((data || []).map(row => typeof row === 'string' ? { company_name: row, logo_url: null } : row).filter(row => row.company_name));
    }
    loadCompanies();
    return () => { active = false; };
  }, []);

  const isAdvisorRole = ['Advisor', 'Senior Advisor', 'Customer Service Advisor', 'Senior Customer Service Advisor', 'Sales / Lead Generation Advisor', 'Collections Advisor'].includes(form.preferred_role);

  function toggleCompany(company) {
    setForm(current => ({ ...current, preferred_companies: current.preferred_companies.includes(company) ? current.preferred_companies.filter(item => item !== company) : [...current.preferred_companies, company] }));
  }

  async function addCandidateLanguage() {
    setMessage('');
    if (!db) { setMessage('Supabase connection is not configured.'); return; }
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) { setMessage('Please sign in again.'); return; }
    if (languageRows.some(row => row.language === newLanguage)) { setMessage('This language is already added.'); return; }
    setSaving(true);
    const { data, error } = await db.from('candidate_languages').insert({ candidate_id:user.id, language:newLanguage, spoken_proficiency:'CONVERSATIONAL', written_proficiency:'CONVERSATIONAL' }).select('id,language,spoken_proficiency,written_proficiency').single();
    if (error) setMessage('Could not add language: ' + error.message);
    else { setLanguageRows(current => [...current,data].sort((a,b)=>a.language.localeCompare(b.language))); setMessage(data.language + ' added successfully.'); }
    setSaving(false);
  }

  async function updateCandidateLanguage(id, fieldName, value) {
    const { error } = await db.from('candidate_languages').update({ [fieldName]:value, updated_at:new Date().toISOString() }).eq('id',id);
    if (error) setMessage('Could not update language: ' + error.message);
    else { setLanguageRows(current => current.map(row => row.id===id ? {...row,[fieldName]:value} : row)); setMessage('Language proficiency updated.'); }
  }

  async function removeCandidateLanguage(id) {
    const row = languageRows.find(item=>item.id===id);
    if (!row || !window.confirm('Remove ' + row.language + '?')) return;
    const { error } = await db.from('candidate_languages').delete().eq('id',id);
    if (error) setMessage('Could not remove language: ' + error.message);
    else { setLanguageRows(current=>current.filter(item=>item.id!==id)); setMessage(row.language + ' removed.'); }
  }

  function update(e) {
    const { name, value } = e.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  const completion = useMemo(() => {
    const fields = ['full_name', 'phone', 'city', 'experience', 'education', 'preferred_role', 'expertise', 'preferred_location', 'resume_link'];
    return Math.round(fields.filter(field => String(form[field] || '').trim()).length / fields.length * 100);
  }, [form]);

  async function uploadResume() {
    setMessage('');
    if (!db) { setMessage('Supabase connection is not configured.'); return; }
    if (!resumeFile) { setMessage('Choose a resume file first.'); return; }
    const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const extOk = /\.(pdf|doc|docx)$/i.test(resumeFile.name);
    if ((!allowed.includes(resumeFile.type) && !extOk) || resumeFile.size > 5 * 1024 * 1024) {
      setMessage('Please upload a PDF, DOC or DOCX file up to 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again before uploading.');
      const safeName = resumeFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = user.id + '/' + Date.now() + '-' + safeName;
      const { error } = await db.storage.from('candidate-resumes').upload(path, resumeFile, {
        upsert: true, contentType: resumeFile.type || 'application/octet-stream'
      });
      if (error) throw error;
      setForm(current => ({ ...current, resume_link: path }));
      setResumeFile(null);
      setMessage('Resume uploaded. Click Save Profile to store it with your profile.');
    } catch (error) {
      setMessage('Resume upload failed: ' + (error.message || 'Please try again.'));
    } finally {
      setUploading(false);
    }
  }

  async function viewResume() {
    if (!db || !form.resume_link) return;
    setResumeBusy(true);
    try {
      const { data, error } = await db.storage.from('candidate-resumes').createSignedUrl(form.resume_link, 60);
      if (error) throw error;
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setMessage('Could not open resume: ' + (error.message || 'Please try again.'));
    } finally {
      setResumeBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    if (!db) { setMessage('Supabase connection is not configured. Please check the Vercel environment variables.'); return; }
    setSaving(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again to save your profile.');
      const { error: profileError } = await db.from('profiles')
        .update({ full_name: form.full_name }).eq('id', user.id);
      if (profileError) throw profileError;
      const { error: candidateError } = await db.from('candidates').upsert({
        user_id: user.id, phone: form.phone, city: form.city,
        experience: form.experience, education: form.education,
        current_ctc: form.current_ctc.trim() === '' ? null : Number(form.current_ctc),
        preferred_role: form.preferred_role === 'Other' ? form.preferred_role_other : form.preferred_role,
        expertise: form.expertise, preferred_location: form.preferred_location,
        preferred_companies: [],
        resume_link: form.resume_link || null
      }, { onConflict: 'user_id' });
      if (candidateError) throw candidateError;
      const languagePayload = languageRows.map(row => ({
        candidate_id: user.id, language: row.language,
        spoken_proficiency: row.spoken_proficiency,
        written_proficiency: row.written_proficiency,
        updated_at: new Date().toISOString()
      }));
      if (languagePayload.length) {
        const { error: languageSaveError } = await db.from('candidate_languages')
          .upsert(languagePayload, { onConflict: 'candidate_id,language' });
        if (languageSaveError) throw languageSaveError;
      }
      const { data: existingLanguages, error: existingLanguageError } = await db.from('candidate_languages')
        .select('id,language').eq('candidate_id', user.id);
      if (existingLanguageError) throw existingLanguageError;
      const removedIds = (existingLanguages || [])
        .filter(row => !languageRows.some(item => item.language === row.language)).map(row => row.id);
      if (removedIds.length) {
        const { error: deleteLanguageError } = await db.from('candidate_languages').delete().in('id', removedIds);
        if (deleteLanguageError) throw deleteLanguageError;
      }
      const { data: refreshedLanguages, error: refreshLanguageError } = await db.from('candidate_languages')
        .select('id,language,spoken_proficiency,written_proficiency').eq('candidate_id', user.id).order('language');
      if (refreshLanguageError) throw refreshLanguageError;
      setLanguageRows(refreshedLanguages || []);
      setMessage('Your profile and language preferences have been saved successfully.');
    } catch (error) {
      setMessage('Could not save profile: ' + (error.message || 'Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="candidate-profile-page" style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', padding: '36px 20px', fontFamily: 'Arial,sans-serif', width: '100%', minWidth: 0 }}>
      <div className="candidate-profile-container" style={{ maxWidth: 920, width: '100%', minWidth: 0, margin: '0 auto' }}>
        <a href="/candidate/dashboard" style={{ color: '#55d6c2', textDecoration: 'none' }}>← Back to Candidate Dashboard</a>
        <header style={{ margin: '24px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 13 }}>CANDIDATE WORKSPACE</p>
          <h1 style={{ color: '#55d6c2', marginBottom: 8 }}>My Profile</h1>
          <p style={{ color: '#a9bdca', lineHeight: 1.6 }}>Build your profile so JobConnect can identify relevant opportunities and help employers understand your experience.</p>
        </header>

        <section style={{ background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20, marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 10 }}>
            <strong>Profile completion</strong><strong style={{ color: '#55d6c2' }}>{completion}%</strong>
          </div>
          <div style={{ height: 9, background: '#071522', borderRadius: 20, overflow: 'hidden' }}>
            <div style={{ width: completion + '%', height: '100%', background: '#55d6c2', borderRadius: 20, transition: 'width .2s' }} />
          </div>
          <p style={{ color: '#a9bdca', fontSize: 13, marginBottom: 0 }}>Complete the sections below and upload your latest resume.</p>
        </section>

        <form onSubmit={submit} style={{ display: 'grid', gap: 20 }}>
          <section style={{ background: '#102638', padding: 22, borderRadius: 14, border: '1px solid #29475b', display: 'grid', gap: 16 }}>
            <h2 style={{ margin: 0 }}>Personal information</h2>
            <div className="candidate-profile-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
              <label style={labelStyle}>Full name<input name="full_name" value={form.full_name} onChange={update} required style={inputStyle} placeholder="Your full name" /></label>
              <label style={labelStyle}>Mobile number<input name="phone" value={form.phone} onChange={update} required style={inputStyle} placeholder="10-digit mobile number" inputMode="tel" /></label>
              <label style={labelStyle}>Current city<input name="city" value={form.city} onChange={update} required style={inputStyle} placeholder="City" /></label>
              <label style={labelStyle}>Highest education<input name="education" value={form.education} onChange={update} required style={inputStyle} placeholder="Degree / qualification" /></label>
            </div>
          </section>

          <section style={{ background: '#102638', padding: 22, borderRadius: 14, border: '1px solid #29475b', display: 'grid', gap: 16 }}>
            <h2 style={{ margin: 0 }}>Career preferences</h2>
            <div className="candidate-profile-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
              <label style={labelStyle}>Work experience<input name="experience" value={form.experience} onChange={update} required style={inputStyle} placeholder="Fresher / 2 years / 5+ years" /></label>
              <label style={labelStyle}>Current / last drawn CTC (₹ per annum, optional)<input name="current_ctc" type="number" min="0" step="1000" value={form.current_ctc} onChange={update} style={inputStyle} placeholder="Leave blank if fresher" /><small style={{color:'#829baa'}}>Enter your current or most recent annual CTC. Freshers can leave this blank.</small></label>
              <label style={labelStyle}>Preferred job role
                <select name="preferred_role" value={form.preferred_role} onChange={update} required style={inputStyle}>
                  <option value="">Select a job role</option>
                  {['Fresher','Advisor','Senior Advisor','Quality Analyst','Trainer','Team Leader','Assistant Manager','Manager','Senior Manager / Head','Other'].map(role => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <label style={labelStyle}>Preferred job location<input name="preferred_location" value={form.preferred_location} onChange={update} required style={inputStyle} placeholder="City / State / Work from home" /></label>
            </div>
            <div className="candidate-profile-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:16}}>
              <div style={labelStyle}>
                <span>Areas of expertise (select all that apply)</span>
                <div className="candidate-expertise-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10}}>
                  {['Sales & Lead Generation','Collections','Customer Care','Technical Support','Back Office / Non-Voice','Training','Quality','Operations','Recruitment'].map(item => {
                    const selected = form.expertise.split(',').map(value => value.trim()).filter(Boolean);
                    return <label key={item} className="candidate-expertise-option" style={{display:'flex',alignItems:'center',justifyContent:'flex-start',textAlign:'left',gap:12,background:'#102536',border:'1px solid #345064',borderRadius:9,padding:'12px 14px',minHeight:48,boxSizing:'border-box',width:'100%'}}>
                      <input type="checkbox" checked={selected.includes(item)} onChange={e => setForm(current => {
                        const values = current.expertise.split(',').map(value => value.trim()).filter(Boolean);
                        const next = e.target.checked ? [...values,item] : values.filter(value => value !== item);
                        return {...current,expertise:next.join(', ')};
                      })} style={{display:'block',width:20,minWidth:20,height:20,margin:0,padding:0,flex:'0 0 20px'}} />
                      <span style={{flex:'1 1 auto',textAlign:'left',minWidth:0}}>{item}</span>
                    </label>;
                  })}
                </div>
                {!form.expertise && <span style={{color:'#ffb5a9',fontSize:12}}>Select at least one area of expertise.</span>}
              </div>
            </div>
            {form.preferred_role === 'Other' && <label style={labelStyle}>Mention your exact job role<input name="preferred_role_other" value={form.preferred_role_other} onChange={update} required style={inputStyle} placeholder="Enter your designation" /></label>}
          </section>

          <section style={{ background: '#102638', padding: 22, borderRadius: 14, border: '1px solid #29475b', display: 'grid', gap: 16 }}>
            <div>
              <h2 style={{ margin: 0 }}>Languages</h2>
              <p style={{ color: '#a9bdca', margin: '8px 0 0', lineHeight: 1.5 }}>Add the languages you can use at work and select spoken and written proficiency separately.</p>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
              <label style={{ ...labelStyle, flex: '1 1 240px' }}>Language
                <select value={newLanguage} onChange={e => setNewLanguage(e.target.value)} style={inputStyle}>
                  {languageOptions.filter(item => !languageRows.some(row => row.language === item)).map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <button type="button" disabled={languageOptions.every(item => languageRows.some(row => row.language === item))} onClick={addCandidateLanguage} style={{ padding: '13px 18px', border: 0, borderRadius: 9, background: '#1b9e91', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>+ Add language</button>
            </div>
            {languageRows.length === 0 ? <p style={{ color: '#a9bdca', margin: 0 }}>No languages added yet.</p> : <div style={{ display: 'grid', gap: 12 }}>
              {languageRows.map((row,index) => <div key={row.id || row.language} className="candidate-language-row" style={{ display: 'grid', gridTemplateColumns: 'minmax(120px,1fr) repeat(2,minmax(160px,1fr)) auto', gap: 12, alignItems: 'end', border: '1px solid #345064', borderRadius: 10, padding: 14 }}>
                <strong style={{ paddingBottom: 12 }}>{row.language}</strong>
                <label style={labelStyle}>Spoken proficiency
                  <select value={row.spoken_proficiency} onChange={e => updateCandidateLanguage(row.id, 'spoken_proficiency', e.target.value)} style={inputStyle}>{proficiencyOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                </label>
                <label style={labelStyle}>Written proficiency
                  <select value={row.written_proficiency} onChange={e => updateCandidateLanguage(row.id, 'written_proficiency', e.target.value)} style={inputStyle}>{proficiencyOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                </label>
                <button type="button" onClick={() => removeCandidateLanguage(row.id)} style={{ padding: '11px 12px', border: '1px solid #a75a5a', borderRadius: 9, background: 'transparent', color: '#ffb5a9', cursor: 'pointer' }}>Remove</button>
              </div>)}
            </div>}
            <p style={{ color: '#829baa', fontSize: 12, margin: 0 }}>These are candidate-declared levels. Language accuracy scores and recruiter verification will be separate and are not generated yet.</p>
          </section>

          <section style={{ background: '#102638', padding: 22, borderRadius: 14, border: '1px solid #29475b', display: 'grid', gap: 14 }}>
            <h2 style={{ margin: 0 }}>Resume</h2>
            <p style={{ color: '#a9bdca', margin: 0 }}>Upload your latest resume in PDF, DOC or DOCX format (maximum 5 MB).</p>
            <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => setResumeFile(e.target.files?.[0] || null)} style={{ ...inputStyle, padding: 10 }} />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" onClick={uploadResume} disabled={!resumeFile || uploading} style={{ padding: '12px 18px', border: 0, borderRadius: 8, background: '#1b9e91', color: 'white', fontWeight: 'bold', cursor: 'pointer', opacity: !resumeFile || uploading ? .6 : 1 }}>{uploading ? 'Uploading…' : 'Upload Resume'}</button>
              {form.resume_link && <button type="button" onClick={viewResume} disabled={resumeBusy} style={{ padding: '12px 18px', border: '1px solid #55d6c2', borderRadius: 8, background: 'transparent', color: '#55d6c2', cursor: 'pointer' }}>{resumeBusy ? 'Opening…' : 'View Uploaded Resume'}</button>}
            </div>
            {form.resume_link && <small style={{ color: '#a9bdca' }}>A resume is attached to your profile.</small>}
          </section>

          <button type="submit" disabled={saving} style={{ padding: 15, border: 0, borderRadius: 9, background: '#55d6c2', color: '#071522', fontWeight: 'bold', fontSize: 16, cursor: 'pointer', opacity: saving ? .7 : 1 }}>{saving ? 'Saving profile…' : 'Save Profile'}</button>
        </form>

        {message && <p role="status" style={{ marginTop: 18, padding: 14, borderRadius: 9, background: '#102638', border: '1px solid #345064', color: '#55d6c2', lineHeight: 1.5 }}>{message}</p>}
        <footer style={{ marginTop: 30, color: '#829baa', fontSize: 13 }}>JobConnect AI · Candidate-first recruitment · India</footer>
      </div>
    </main>
  );
}
