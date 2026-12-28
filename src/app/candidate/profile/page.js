'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export default function CandidateProfile() {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    city: '',
    experience: '',
    education: '',
    preferred_role: '',
    preferred_role_other: '',
    expertise: '',
    preferred_location: '',
    resume_link: ''
  });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!db) return;
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) {
        if (active) setMessage('Please sign in to edit your candidate profile.');
        return;
      }
      const [{ data: profile }, { data: candidate, error }] = await Promise.all([
        db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
        db.from('candidates').select('phone,city,experience,education,preferred_role,expertise,preferred_location,resume_link').eq('user_id', user.id).maybeSingle()
      ]);
      if (!active) return;
      if (error) {
        setMessage('Could not load your saved profile: ' + error.message);
        return;
      }
      setForm(current => ({
        ...current,
        full_name: profile?.full_name || user.user_metadata?.full_name || '',
        phone: candidate?.phone || '',
        city: candidate?.city || '',
        experience: candidate?.experience || '',
        education: candidate?.education || '',
        preferred_role: candidate?.preferred_role || user.user_metadata?.preferred_role || '',
        expertise: candidate?.expertise || '',
        preferred_location: candidate?.preferred_location || '',
        resume_link: candidate?.resume_link || ''
      }));
    }
    loadProfile();
    return () => { active = false; };
  }, []);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    if (!db) {
      setMessage('Supabase connection is not configured. Please check the Vercel environment variables.');
      return;
    }
    setSaving(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again to save your profile.');

      const { error: profileError } = await db.from('profiles')
        .update({ full_name: form.full_name })
        .eq('id', user.id);
      if (profileError) throw profileError;

      const { error: candidateError } = await db.from('candidates').upsert({
        user_id: user.id,
        phone: form.phone,
        city: form.city,
        experience: form.experience,
        education: form.education,
        preferred_role: form.preferred_role === 'Other' ? form.preferred_role_other : form.preferred_role,
        expertise: form.expertise,
        preferred_location: form.preferred_location,
        resume_link: form.resume_link || null
      }, { onConflict: 'user_id' });
      if (candidateError) throw candidateError;

      setMessage('Your profile has been saved successfully.');
    } catch (error) {
      setMessage('Could not save profile: ' + (error.message || 'Please try again.'));
    } finally {
      setSaving(false);
    }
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
          <select name="preferred_role" value={form.preferred_role} onChange={update} required
            style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}>
            <option value="">Select a job role</option>
            <option value="Fresher">Fresher</option>
            <option value="Advisor">Advisor</option>
            <option value="Senior Advisor">Senior Advisor</option>
            <option value="Quality Analyst">Quality Analyst</option>
            <option value="Trainer">Trainer</option>
            <option value="Team Leader">Team Leader</option>
            <option value="Assistant Manager">Assistant Manager</option>
            <option value="Manager">Manager</option>
            <option value="Senior Manager / Head">Senior Manager / Head</option>
            <option value="Other">Other</option>
          </select>
        </label>

        {form.preferred_role === 'Other' && (
          <label style={{display: 'grid', gap: 8}}>
            Mention your exact job role
            <input name="preferred_role_other" value={form.preferred_role_other} onChange={update} required
              placeholder="Enter your exact designation"
              style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}} />
          </label>
        )}

        <label style={{display: 'grid', gap: 8}}>
          Area of Expertise
          <select name="expertise" value={form.expertise} onChange={update} required
            style={{padding: 14, borderRadius: 8, border: '1px solid #345064', background: '#102536', color: 'white'}}>
            <option value="">Select your area of expertise</option>
            <option value="Collections">Collections</option>
            <option value="Sales">Sales</option>
            <option value="Customer Service">Customer Service</option>
          </select>
        </label>

        <button type="submit" disabled={saving}
          style={{padding: 15, border: 0, borderRadius: 8, background: '#55d6c2', color: '#071522', fontWeight: 'bold', opacity: saving ? 0.7 : 1}}>
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {message && <p role="status" style={{color: '#55d6c2'}}>{message}</p>}
    </main>
  );
}
