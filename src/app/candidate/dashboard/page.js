
'use client';

import { useState } from 'react';

export default function CandidateDashboard() {
  const [tab, setTab] = useState('Overview');

  const menu = [
    'Overview',
    'My Profile',
    'AI Interview',
    'Job Matches',
    'Applications',
    'Assessment Results'
  ];

  const cards = [
    ['Profile', 'Complete your profile', 'Add your contact details, education, experience, skills and preferred roles.'],
    ['AI Interview', 'Not started', 'Complete your live AI interview to build your candidate profile.'],
    ['AI Job Matching', 'Preparing your matches', 'Complete your profile so matching can use your skills, experience and preferred role.'],
    ['Applications', 'No applications yet', 'Your submitted applications and interview progress will appear here.']
  ];

  return (
    <main style={{minHeight:'100vh',background:'#071522',color:'#eef6fa',fontFamily:'Arial,sans-serif',padding:'32px'}}>
      <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:16}}>
        <div>
          <h2 style={{margin:0,color:'#55d6c2'}}>JOBConnect AI</h2>
          <p style={{color:'#a9bdca'}}>Candidate Workspace</p>
        </div>
        <a href="/" style={{color:'#55d6c2'}}>Back to Home</a>
      </header>

      <section style={{marginTop:35}}>
        <p style={{color:'#55d6c2',letterSpacing:2}}>CANDIDATE DASHBOARD</p>
        <h1 style={{fontSize:34,marginBottom:8}}>Welcome to your career workspace</h1>
        <p style={{color:'#a9bdca'}}>Build your profile, complete your AI interview and explore relevant opportunities.</p>
      </section>

      <div style={{display:'flex',gap:10,flexWrap:'wrap',margin:'30px 0'}}>
        {menu.map(item => (
          <button key={item} onClick={() => setTab(item)}
            style={{padding:'12px 17px',borderRadius:9,border:'1px solid #315064',background:tab===item?'#155c58':'#102638',color:'#fff',cursor:'pointer'}}>
            {item}
          </button>
        ))}
      </div>

      <section style={{background:'#102638',padding:25,borderRadius:16,border:'1px solid #29475b'}}>
        <h2>{tab}</h2>

        {tab==='Overview' && (
          <>
            <p style={{color:'#a9bdca'}}>Your recruitment journey starts here.</p>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:16,marginTop:25}}>
              {cards.map(([title,status,description]) => (
                <article key={title} style={{background:'#071b2a',padding:20,borderRadius:12,border:'1px solid #29475b'}}>
                  <h3>{title}</h3>
                  <strong style={{color:'#55d6c2'}}>{status}</strong>
                  <p style={{color:'#a9bdca',lineHeight:1.6}}>{description}</p>
                </article>
              ))}
            </div>
          </>
        )}

        {tab==='My Profile' && <div><p>Complete your contact details, education, work experience, skills and preferred job preferences.</p><a href="/candidate/profile" style={{display:'inline-block',padding:'13px 20px',background:'#1b9e91',color:'#fff',borderRadius:8,textDecoration:'none',fontWeight:'bold',marginTop:12}}>Open My Profile →</a></div>}

      {tab==='AI Interview' && (
  <div>
    <h3>Your JobConnect AI Interview</h3>
    <p>Complete your interview to help employers understand your communication skills, experience and job readiness.</p>
    <a
      href="/candidate/interview"
      style={{
        display:'inline-block',
        padding:'14px 24px',
        background:'#1b9e91',
        color:'#ffffff',
        borderRadius:8,
        textDecoration:'none',
        fontWeight:'bold',
        marginTop:15
      }}
    >
      Start AI Interview →
    </a>
  </div>
)}
      </section>

      <footer style={{marginTop:35,color:'#829baa',fontSize:13}}>
        JobConnect AI · Candidate-first recruitment · India
      </footer>
    </main>
  );
}
