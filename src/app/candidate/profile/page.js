'use client';

import { useState } from 'react';

export default function CandidateProfile() {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    city: '',
    experience: '',
    education: '',
    skills: '',
    preferred_role: '',
    preferred_location: '',
    resume_link: ''
  });

  const [message, setMessage] = useState('');

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function submit(e) {
    e.preventDefault();
    setMessage('Profile details captured. Database saving will be connected next.');
  }

  return (
    <main style={{maxWidth: 850, margin: '50px auto', padding: 24, color: '#eef6fa'}}>
      <h1 style={{color: '#55d6c2'}}>Candidate Profile</h1>
      <p>Build your professional profile to discover suitable BPO opportunities.</p>

      <form onSubmit={submit} style={{display: 'grid', gap: 18}}>
        {[
          ['full_name', 'Full Name'],
          ['phone', 'Mobile Number'],
          ['city', 'Current City'],
          ['experience', 'Work Experience (e.g. Fresher, 2 years)'],
          ['education', 'Highest Education'],
          ['skills', 'Skills (communication, sales, customer service...)'],
          ['preferred_role', 'Preferred Job Role'],
          ['preferred_location', 'Preferred Job Location'],
          ['resume_link', 'Resume Link (optional)']
        ].map(([name, label]) => (
          <label key={name} style={{display: 'grid', gap: 8}}>
            {label}
            <input
              name={name}
              value={form[name]}
              onChange={update}
              required={name !== 'resume_link'}
              style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}
            />
          </label>
        ))}

        <button type="submit" style={{padding: 15, border: 0, borderRadius: 8, background: '#55d6c2', color: '#071522', fontWeight: 'bold'}}>
          Save Profile
        </button>
      </form>

      {message && <p style={{color: '#55d6c2'}}>{message}</p>}
    </main>
  );
}
