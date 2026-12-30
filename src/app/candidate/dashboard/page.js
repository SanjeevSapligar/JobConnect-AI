'use client';

import { useState } from 'react';

export default function CandidateDashboard() {
  const [tab, setTab] = useState('Overview');
  const menu = ['Overview', 'My Profile', 'AI Interview', 'Job Matches', 'Applications', 'Assessment Results'];
  const cards = [
    ['Profile', 'Complete your profile', 'Add your contact details, education, experience, skills and preferred roles.'],
    ['AI Interview', 'Not started', 'Complete your AI interview to build your candidate profile.'],
    ['AI Job Matching', 'Explore opportunities', 'See active vacancies ranked against your role, expertise, location and experience.'],
    ['Applications', 'Track applications', 'Review the status of your submitted applications.']
  ];
  const links = {
    'My Profile': '/candidate/profile',
    'Job Matches': '/candidate/matches',
    'AI Interview': '/candidate/interview',
    'Applications': '/candidate/applications',
    'Assessment Results': '/candidate/assessments'
  };
  return (
    <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px'}}>
      <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:16}}>
        <div><h2 style={{margin:0,color:'#55d6c2'}}>JOBConnect AI</h2><p style={{color:'#a9bdca'}}>Candidate Workspace</p></div>
        <a href="/" style={{color:'#55d6c2'}}>Back to Home</a>
      </header>
      <section style={{marginTop:35}}>
        <p style={{color:'#55d6c2',letterSpacing:2}}>CANDIDATE DASHBOARD</p>
        <h1 style={{fontSize:34,marginBottom:8}}>Welcome to your career workspace</h1>
        <p style={{color:'#a9bdca'}}>Build your profile, complete your AI interview and explore relevant opportunities.</p>
      </section>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',margin:'30px 0'}}>
        {menu.map(item => <button key={item} onClick={() => setTab(item)} style={{padding:'12px 17px',borderRadius:9,border:'1px solid #315064',background:tab===item?'#155c58':'#102638',color:'#fff',cursor:'pointer'}}>{item}</button>)}
      </div>
      <section style={{background:'#102638',padding:25,borderRadius:16,border:'1px solid #29475b'}}>
        <h2>{tab}</h2>
        {tab==='Overview' && <>
          <p style={{color:'#a9bdca'}}>Your recruitment journey starts here.</p>
          <p className="jc-swipe-hint">Swipe to see more <span aria-hidden="true">→</span></p>
          <div className="jc-mobile-card-rail" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:16,marginTop:12}}>
            {cards.map(([title,status,description]) => <article className="jc-mobile-swipe-card" key={title} style={{background:'#071b2a',padding:20,borderRadius:12,border:'1px solid #29475b'}}><h3>{title}</h3><strong style={{color:'#55d6c2'}}>{status}</strong><p style={{color:'#a9bdca',lineHeight:1.6}}>{description}</p></article>)}
          </div>
        </>}
        {tab!=='Overview' && <div>
          <p style={{color:'#a9bdca'}}>Open this workspace to continue.</p>
          <a href={links[tab] || '/candidate/dashboard'} style={{display:'inline-block',padding:'13px 20px',background:'#1b9e91',color:'#fff',borderRadius:8,textDecoration:'none',fontWeight:'bold',marginTop:12}}>Open {tab} →</a>
        </div>}
      </section>
      <footer style={{marginTop:35,color:'#829baa',fontSize:13}}>JobConnect AI · Candidate-first recruitment · India</footer>
    </main>
  );
}
