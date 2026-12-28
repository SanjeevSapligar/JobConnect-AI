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
    preferred_role_other: '',
    expertise: '',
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

        <label style={{display: 'grid', gap: 8}}>
          Preferred Job Role
          <select
            name="preferred_role"
            value={form.preferred_role}
            onChange={update}
            required
            style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}
          >
            <option value="">Select a job role</option>
            <option value="Customer Service Advisor">Customer Service Advisor</option>
            <option value="Senior Customer Service Advisor">Senior Customer Service Advisor</option>
            <option value="Sales / Lead Generation Advisor">Sales / Lead Generation Advisor</option>
            <option value="Collections Advisor">Collections Advisor</option>
            <option value="Quality Analyst">Quality Analyst</option>
            <option value="Trainer">Trainer</option>
            <option value="Team Leader">Team Leader</option>
            <option value="Assistant Manager">Assistant Manager</option>
            <option value="Manager">Manager</option>
            <option value="Senior Manager / Head">Senior Manager / Head</option>
            <option value="Other">Other</option>
          </select>
        </label>

        <label style={{display: 'grid', gap: 8}}>
          Area of Expertise
          <select
            name="expertise"
            value={form.expertise}
            onChange={update}
            required
            style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}
          >
            <option value="">Select your area of expertise</option>
            <option value="Collections">Collections</option>
            <option value="Sales">Sales</option>
            <option value="Customer Service">Customer Service</option>
          </select>
        </label>

        {form.preferred_role === 'Other' && (
          <label style={{display: 'grid', gap: 8}}>
            Mention your exact job role
            <input
              name="preferred_role_other"
              value={form.preferred_role_other}
              onChange={update}
              required
              placeholder="Enter your exact designation"
              style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}
            />
          </label>
        )}

        <button type="submit" style={{padding: 15, border: 0, borderRadius: 8, background: '#55d6c2', color: '#071522', fontWeight: 'bold'}}>
          Save Profile
        </button>
      </form>

      {message && <p style={{color: '#55d6c2'}}>{message}</p>}
    </main>
  );
}
