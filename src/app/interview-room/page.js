'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;

export default function InterviewRoom() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [identity, setIdentity] = useState({ name: '', role: '' });

  useEffect(() => {
    let live = true;
    async function verifyAccess() {
      try {
        if (!db) throw new Error('Secure connection is not configured.');
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError || !user) { if (live) setError('You are not signed in on this preview. Return to the JobConnect homepage, choose Interview Room, and sign in with your existing Candidate or Recruitment Staff credentials.'); return; }
        const { data: profile, error: profileError } = await db
          .from('profiles').select('role,status,full_name').eq('id', user.id).maybeSingle();
        if (profileError) throw profileError;
        const allowed = profile?.role === 'CANDIDATE' ||
          (['EMPLOYER_TEAM','RECRUITMENT_STAFF'].includes(profile?.role) && profile?.status === 'ACTIVE');
        if (!allowed) {
          await db.auth.signOut();
          router.replace('/');
          return;
        }
        if (live) setIdentity({
          name: profile.full_name || user.email || 'User',
          role: profile.role
        });
      } catch (err) {
        if (live) setError(err.message || 'Unable to verify Interview Room access.');
      } finally {
        if (live) setLoading(false);
      }
    }
    verifyAccess();
    return () => { live = false; };
  }, [router]);

  async function signOut() {
    await db?.auth.signOut();
    router.replace('/');
  }

  const staff = ['EMPLOYER_TEAM','RECRUITMENT_STAFF'].includes(identity.role);

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <a href="/" style={{ color: '#55d6c2', textDecoration: 'none' }}>← JobConnect AI</a>
            <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 800, marginTop: 26 }}>SECURE INTERVIEW SPACE</p>
            <h1 style={{ margin: '8px 0' }}>Interview Room</h1>
            <p style={{ color: '#a9bdca', marginTop: 0 }}>Welcome, {identity.name || '…'}</p>
          </div>
          <button onClick={signOut} style={{ background: '#53d5c2', color: '#06202a', border: 0, borderRadius: 9, padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>Sign out</button>
        </header>
        {loading ? (
          <section style={{ background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 24, marginTop: 22 }}>Verifying your existing JobConnect account…</section>
        ) : error ? (
          <section role="alert" style={{ background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 24, marginTop: 22, color: '#ffb5a9' }}>{error}<p style={{marginBottom:0,marginTop:14}}><a href="/" style={{color:'#55d6c2',fontWeight:700,textDecoration:'none'}}>← Go to JobConnect sign in</a></p></section>
        ) : (
          <section style={{ background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 24, marginTop: 22 }}>
            <p style={{ color: '#55d6c2', fontWeight: 700 }}>{staff ? 'RECRUITMENT STAFF ACCESS' : 'CANDIDATE ACCESS'}</p>
            <h2>{staff ? 'Interview coordination workspace' : 'Your interview space'}</h2>
            <p style={{ color: '#a9bdca', lineHeight: 1.7 }}>
              {staff
                ? 'Use your existing Recruitment Staff account to access interviews assigned to you and coordinate candidate sessions.'
                : 'Use your existing Candidate account to view and join interviews scheduled for you.'}
            </p>
            <div style={{ border: '1px solid #345064', background: '#071b2a', borderRadius: 10, padding: 18, marginTop: 18 }}>
              <strong>Scheduled interview access</strong>
              <p style={{ color: '#a9bdca', marginBottom: 0, lineHeight: 1.6 }}>
                {staff
                  ? 'Your assigned interview list will appear here when interview scheduling is connected.'
                  : 'Your interview invitation and join details will appear here when an interview is scheduled for you.'}
              </p>
            </div>
          </section>
        )}
        <footer style={{ color: '#829baa', fontSize: 13, marginTop: 28 }}>JobConnect AI · Interview access uses your existing account credentials.</footer>
      </div>
    </main>
  );
}
