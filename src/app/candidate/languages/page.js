'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const languages = ['English','Hindi','Marathi','Gujarati','Bengali','Tamil','Telugu','Kannada','Malayalam','Punjabi','Odia','Urdu','Assamese','Kashmiri','Konkani','Manipuri','Nepali','Sanskrit','Sindhi','Other'];
const levels = [
  { value: 'BASIC', label: 'Basic' },
  { value: 'CONVERSATIONAL', label: 'Conversational' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FLUENT', label: 'Fluent' }
];
const panel = { background:'#102638', border:'1px solid #29475b', borderRadius:14, padding:20 };
const field = { padding:12, borderRadius:8, border:'1px solid #345064', background:'#071522', color:'#eef6fa', width:'100%', boxSizing:'border-box' };

export default function CandidateLanguagesPage() {
  const [rows,setRows] = useState([]);
  const [language,setLanguage] = useState('English');
  const [spoken,setSpoken] = useState('CONVERSATIONAL');
  const [written,setWritten] = useState('CONVERSATIONAL');
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState('');
  const [userId,setUserId] = useState('');

  async function load() {
    if (!db) { setMessage('Supabase is not configured.'); setLoading(false); return; }
    const { data:{user}, error:authError } = await db.auth.getUser();
    if (authError || !user) { setMessage('Please sign in to your Candidate account.'); setLoading(false); return; }
    setUserId(user.id);
    const { data, error } = await db.from('candidate_languages').select('id,language,spoken_proficiency,written_proficiency').eq('candidate_id',user.id).order('language');
    if (error) setMessage('Could not load languages. Please ensure the language-profile database migration has been applied. ' + error.message);
    else setRows(data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addLanguage(e) {
    e.preventDefault(); setMessage('');
    if (!db || !userId) { setMessage('Please sign in again.'); return; }
    if (rows.some(row => row.language === language)) { setMessage('This language is already in your profile.'); return; }
    setSaving(true);
    const { data, error } = await db.from('candidate_languages').insert({
      candidate_id:userId, language, spoken_proficiency:spoken, written_proficiency:written
    }).select('id,language,spoken_proficiency,written_proficiency').single();
    if (error) setMessage('Could not add language: ' + error.message);
    else { setRows(current => [...current,data].sort((a,b)=>a.language.localeCompare(b.language))); setMessage('Language added to your profile.'); }
    setSaving(false);
  }

  async function updateLevel(id, fieldName, value) {
    setMessage('');
    const row = rows.find(item=>item.id===id);
    if (!row) return;
    const { error } = await db.from('candidate_languages').update({ [fieldName]:value, updated_at:new Date().toISOString() }).eq('id',id);
    if (error) setMessage('Could not update proficiency: ' + error.message);
    else setRows(current=>current.map(item=>item.id===id?{...item,[fieldName]:value}:item));
  }

  async function removeLanguage(id) {
    if (!window.confirm('Remove this language from your profile?')) return;
    const { error } = await db.from('candidate_languages').delete().eq('id',id);
    if (error) setMessage('Could not remove language: ' + error.message);
    else setRows(current=>current.filter(item=>item.id!==id));
  }

  return <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px 20px'}}>
    <div style={{maxWidth:900,margin:'0 auto'}}>
      <a href="/candidate/profile" style={{color:'#55d6c2',textDecoration:'none'}}>← Back to My Profile</a>
      <header style={{margin:'26px 0'}}>
        <p style={{color:'#55d6c2',letterSpacing:2,fontSize:12,fontWeight:700}}>CANDIDATE WORKSPACE</p>
        <h1 style={{fontSize:32,margin:'8px 0'}}>My Languages</h1>
        <p style={{color:'#a9bdca',lineHeight:1.6}}>Add every language you can use at work. Set spoken and written proficiency separately so employers can match you to suitable roles.</p>
      </header>
      <section style={{...panel,marginBottom:18}}>
        <h2 style={{marginTop:0}}>Add a language</h2>
        <form onSubmit={addLanguage} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12,alignItems:'end'}}>
          <label style={{display:'grid',gap:7}}>Language<select value={language} onChange={e=>setLanguage(e.target.value)} style={field}>{languages.filter(item=>!rows.some(row=>row.language===item)).map(item=><option key={item}>{item}</option>)}</select></label>
          <label style={{display:'grid',gap:7}}>Spoken proficiency<select value={spoken} onChange={e=>setSpoken(e.target.value)} style={field}>{levels.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label style={{display:'grid',gap:7}}>Written proficiency<select value={written} onChange={e=>setWritten(e.target.value)} style={field}>{levels.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <button disabled={saving || languages.every(item=>rows.some(row=>row.language===item))} style={{padding:13,border:0,borderRadius:8,background:'#55d6c2',color:'#071522',fontWeight:700,cursor:'pointer'}}>{saving?'Adding…':'Add language'}</button>
        </form>
      </section>
      <section style={panel}>
        <h2 style={{marginTop:0}}>Your language profile</h2>
        {loading ? <p style={{color:'#a9bdca'}}>Loading languages…</p> : rows.length===0 ? <p style={{color:'#a9bdca'}}>No languages added yet. Add the languages you are comfortable using at work.</p> :
          <div style={{display:'grid',gap:12}}>{rows.map(row=><article key={row.id} style={{border:'1px solid #345064',borderRadius:10,padding:14,display:'grid',gridTemplateColumns:'minmax(110px,1fr) repeat(2,minmax(150px,1fr)) auto',gap:12,alignItems:'center'}}>
            <strong>{row.language}</strong>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#a9bdca'}}>Spoken<select value={row.spoken_proficiency} onChange={e=>updateLevel(row.id,'spoken_proficiency',e.target.value)} style={field}>{levels.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#a9bdca'}}>Written<select value={row.written_proficiency} onChange={e=>updateLevel(row.id,'written_proficiency',e.target.value)} style={field}>{levels.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <button type="button" onClick={()=>removeLanguage(row.id)} style={{padding:'9px 11px',border:'1px solid #a75a5a',borderRadius:8,background:'transparent',color:'#ffb5a9',cursor:'pointer'}}>Remove</button>
          </article>)}</div>}
      </section>
      <section style={{...panel,marginTop:18}}>
        <h3 style={{marginTop:0}}>Assessment status</h3>
        <p style={{color:'#a9bdca',lineHeight:1.6,marginBottom:0}}>These are your self-declared proficiency levels. JobConnect has not yet assessed language accuracy. Assessment scores and recruiter verification will be added separately; no score is generated from these selections.</p>
      </section>
      {message&&<p role="status" style={{...panel,color:'#55d6c2',marginTop:16}}>{message}</p>}
    </div>
  </main>;
}
