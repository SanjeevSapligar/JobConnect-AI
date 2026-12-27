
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
    ['Profile Completion', 'Complete your profile', 'Add experience, education and skills.'],
    ['AI Interview', 'Not started', 'Complete your live AI interview to build your candidate profile.'],
    ['Job Matches', 'Coming soon', 'Relevant BPO opportunities will appear here.'],
    ['Applications', 'No applications yet', 'Track your applications and interview progress.']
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

        {tab==='My Profile' && <p>Candidate profile, contact details, education, work experience, skills and preferred job roles will be managed here.</p>}

        {tab==='AI Interview' && (
          <>
            <h3>Your AI-powered live interview</h3>
            <p>Answer structured questions about your experience, customer handling, communication and role knowledge.</p>
            <p style={{color:'#55d6c2'}}>Interview status: Not started</p>
            <p style={{color:'#a9bdca'}}>Before starting, you will see the interview instructions, recording consent, data-use information and applicable fee details.</p>
            <p>AI assessment will support candidate bucketing. Final hiring decisions remain with human recruiters and employers.</p>
          </>
        )}

        {tab==='Job Matches' && <p>Your suitable job opportunities will appear here once matching is connected.</p>}
        {tab==='Applications' && <p>View your submitted applications, interview schedules and recruitment progress here.</p>}
        {tab==='Assessment Results' && <p>Your interview feedback, experience category and assessment results will appear here after assessment and review.</p>}
      </section>

      <footer style={{marginTop:35,color:'#829baa',fontSize:13}}>
        JobConnect AI · Candidate-first recruitment · India
      </footer>
    </main>
  );
}
