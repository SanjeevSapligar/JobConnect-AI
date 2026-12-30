'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
const muted = { color: '#a9bdca', lineHeight: 1.55 };
const statusColor = status => status === 'HIRED' ? '#55d6c2' : status === 'REJECTED' ? '#ffb5a9' : status === 'SHORTLISTED' || status === 'INTERVIEW_SCHEDULED' ? '#f3c878' : '#a9bdca';

export default function CandidateApplicationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    async function load() {
      try {
        if (!db) throw new Error('Supabase connection is not configured.');
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Please sign in to view your applications.');
        const { data, error: queryError } = await db.from('applications')
          .select('id,job_id,status,created_at,jobs(title,location,employment_type)')
          .eq('candidate_id', user.id)
          .order('created_at', { ascending: false });
        if (queryError) throw queryError;
        const applicationIds = (data || []).map(item => item.id);
        let history = [];
        if (applicationIds.length) {
          const { data: rows, error: historyError } = await db.from('application_status_history')
            .select('id,application_id,old_status,new_status,reason,notes,changed_at')
            .in('application_id', applicationIds).order('changed_at', { ascending: false });
          if (historyError) throw historyError;
          history = rows || [];
        }
        const byApplication = {};
        for (const row of history) (byApplication[row.application_id] ||= []).push(row);
        if (live) setItems((data || []).map(item => ({ ...item, history: byApplication[item.id] || [] })));
      } catch (e) {
        if (live) setError(e.message || 'Unable to load your applications.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, []);

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1050, margin: '0 auto' }}>
        <a href="/candidate/dashboard" style={{ color: '#55d6c2', textDecoration: 'none' }}>← Back to Candidate Dashboard</a>
        <header style={{ margin: '24px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2 }}>CANDIDATE WORKSPACE</p>
          <h1 style={{ fontSize: 34 }}>My Applications</h1>
          <p style={muted}>Track the progress of your job applications. Applying and tracking applications is free.</p>
        </header>
        {loading ? <section style={panel}>Loading your applications…</section> : error ? <section role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</section> : items.length === 0 ? (
          <section style={panel}>
            <h2>No applications submitted yet</h2>
            <p style={muted}>Explore active vacancies and apply to roles that match your experience and preferences.</p>
            <a href="/candidate/matches" style={{ display: 'inline-block', marginTop: 10, padding: '12px 18px', borderRadius: 8, background: '#1b9e91', color: '#fff', textDecoration: 'none', fontWeight: 'bold' }}>Explore job matches</a>
          </section>
        ) : (
          <div style={{ display: 'grid', gap: 13 }}>
            {items.map(item => {
              const job = item.jobs || {};
              return <article key={item.id} style={panel}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ margin: '0 0 7px' }}>{job.title || 'Job vacancy'}</h2>
                    <p style={{ ...muted, margin: 0 }}>{[job.location, job.employment_type].filter(Boolean).join(' · ')}</p>
                    <small style={{ color: '#829baa' }}>Applied {new Date(item.created_at).toLocaleDateString('en-IN')}</small>
                  </div>
                  <strong style={{ color: statusColor(item.status), alignSelf: 'center' }}>{String(item.status || 'APPLIED').replaceAll('_', ' ')}</strong>
                </div>
              </article>;
            })}
          </div>
        )}
        <footer style={{ marginTop: 30, color: '#829baa', fontSize: 13 }}>JobConnect AI · Candidate-first recruitment · India</footer>
      </div>
    </main>
  );
}
