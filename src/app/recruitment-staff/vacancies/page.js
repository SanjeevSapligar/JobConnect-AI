'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db=url&&key?createClient(url,key):null;
const panel={background:'#102638',border:'1px solid #29475b',borderRadius:14,padding:20};
export default function RecruitmentStaffVacancies(){
 const router=useRouter(); const [rows,setRows]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
 useEffect(()=>{let live=true;(async()=>{try{
  if(!db)throw new Error('Supabase connection is not configured.');
  const {data:{user},error:authError}=await db.auth.getUser();if(authError)throw authError;if(!user){router.replace('/');return;}
  const {data:profile,error:profileError}=await db.from('profiles').select('role,status').eq('id',user.id).maybeSingle();if(profileError)throw profileError;
  if(!profile||profile.status!=='ACTIVE'||profile.role!=='EMPLOYER_TEAM')throw new Error('This page is available to approved employer recruiters only.');
  const {data:memberships,error:membershipError}=await db.from('employer_team_memberships').select('employer_id,team_role,status').eq('user_id',user.id).eq('status','APPROVED');if(membershipError)throw membershipError;
  if(!memberships||memberships.length!==1||memberships[0].team_role!=='RECRUITER')throw new Error('An approved recruiter workspace is required.');
  const employerId=memberships[0].employer_id;
  const {data:assignments,error:assignmentError}=await db.from('employer_team_job_assignments').select('job_id').eq('employer_id',employerId).eq('user_id',user.id);if(assignmentError)throw assignmentError;
  const ids=(assignments||[]).map(x=>x.job_id);if(!ids.length){if(live)setRows([]);return;}
  const {data:jobs,error:jobsError}=await db.from('jobs').select('id,title,location,status,number_of_positions,created_at').in('id',ids).order('created_at',{ascending:false});if(jobsError)throw jobsError;
  const {data:apps,error:appsError}=await db.from('applications').select('job_id,status').in('job_id',ids);if(appsError)throw appsError;
  if(live)setRows((jobs||[]).map(job=>{const related=(apps||[]).filter(app=>app.job_id===job.id);return {...job,total:related.length,shortlisted:related.filter(app=>['SHORTLISTED','INTERVIEW_SCHEDULED'].includes(app.status)).length,hired:related.filter(app=>app.status==='HIRED').length};}));
 }catch(e){if(live)setError(e.message||'Unable to load assigned vacancies.');}finally{if(live)setLoading(false);}})();return()=>{live=false;};},[router]);
 return <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px 20px'}}><div style={{maxWidth:1080,margin:'0 auto'}}><a href="/recruitment-staff/dashboard" style={{color:'#55d6c2'}}>← Back to Recruitment Staff Workspace</a><h1>My assigned vacancies</h1><p style={{color:'#a9bdca'}}>Vacancies allocated to your recruiter account and their application progress.</p>{loading?<section style={panel}>Loading assigned vacancies…</section>:error?<section role="alert" style={{...panel,color:'#ffb5a9'}}>{error}</section>:rows.length===0?<section style={panel}><h2>No vacancies assigned</h2><p style={{color:'#a9bdca'}}>Your Hiring Manager must assign vacancies to your account before they appear here.</p></section>:<div style={{display:'grid',gap:12}}>{rows.map(job=><article key={job.id} style={panel}><h2 style={{margin:'0 0 8px'}}>{job.location||'Location not specified'} – {job.title}</h2><p style={{color:'#a9bdca'}}>{job.number_of_positions??1} positions · {job.status}</p><div style={{display:'flex',gap:22,flexWrap:'wrap'}}><span>Applications: <strong>{job.total}</strong></span><span>Shortlisted / interviews: <strong>{job.shortlisted}</strong></span><span>Hired: <strong>{job.hired}</strong></span></div><p><a href="/employer/applications" style={{color:'#55d6c2'}}>Open candidate coordination →</a></p></article>)}</div>}</div></main>;
}