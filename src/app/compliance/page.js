
'use client';

import { useState } from 'react';

export default function CompliancePage() {
  const [active, setActive] = useState('privacy');

  const sections = {
    privacy: {
      title: 'Candidate Privacy Policy',
      description: 'Explains how JobConnect AI collects, uses, stores and protects candidate information.',
      items: [
        'Personal information and contact details',
        'Resume, education and employment history',
        'AI interview recordings and transcripts, where separately consented',
        'Assessment results and candidate preferences',
        'Data access, correction, withdrawal and deletion requests'
      ]
    },
    consent: {
      title: 'AI Interview Consent',
      description: 'Candidates must receive clear information before any AI interview recording begins.',
      items: [
        'Disclosure that the interviewer is AI-powered',
        'Separate consent for microphone and camera recording',
        'Explanation of assessment criteria and intended use',
        'Human review of AI-generated recommendations',
        'Recording retention and deletion information'
      ]
    },
    terms: {
      title: 'Terms and Conditions',
      description: 'Defines the responsibilities of candidates, employers and JobConnect AI.',
      items: [
        'Accurate candidate and employer information',
        'No guarantee of employment or selection',
        'Verified job opportunities and interview coordination',
        'Prohibition of misleading job advertisements',
        'Complaint and dispute resolution process'
      ]
    },
    payments: {
      title: 'Candidate Fee and Refund Policy',
      description: 'Explains the interview facilitation fee and refund conditions.',
      items: [
        'Registration and AI assessment are free',
        'No payment before employer HR confirms an interview',
        'Fee disclosed before payment',
        'Digital receipt for every successful payment',
        'Refund or fee credit rules for cancellations and failed interviews'
      ]
    }
  };

  const selected = sections[active];

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', padding: '40px 20px', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ maxWidth: 1050, margin: 'auto' }}>
        <p style={{ color: '#55d6c2', letterSpacing: 2, fontWeight: 700 }}>JOBCONNECT AI</p>
        <h1>Trust & Compliance Centre</h1>
        <p style={{ color: '#b7c8d4', lineHeight: 1.7 }}>
          Transparent recruitment, responsible AI assessment and secure candidate information management.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '28px 0' }}>
          {Object.entries(sections).map(([key, section]) => (
            <button key={key} onClick={() => setActive(key)}
              style={{ padding: '12px 16px', borderRadius: 8, border: '1px solid #315064', background: active === key ? '#15534f' : '#102638', color: '#fff', cursor: 'pointer' }}>
              {section.title}
            </button>
          ))}
        </div>

        <section style={{ background: '#102638', border: '1px solid #29465b', borderRadius: 14, padding: 28 }}>
          <h2>{selected.title}</h2>
          <p style={{ color: '#b7c8d4', lineHeight: 1.7 }}>{selected.description}</p>
          <ul style={{ lineHeight: 2 }}>
            {selected.items.map(item => <li key={item}>{item}</li>)}
          </ul>
          <p style={{ color: '#f3c878', fontSize: 13, marginTop: 24 }}>
            Draft framework only. This page is not a substitute for the final legally reviewed policy.
          </p>
        </section>
      </div>
    </main>
  );
}
