'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;

export default function PlatformOwnerLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!db) { setError('Secure sign-in is not configured.'); return; }
    setBusy(true);
    try {
      const { data, error: signInError } = await db.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      const { data: profile, error: profileError } = await db
        .from('profiles').select('role,status').eq('id', data.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
        await db.auth.signOut();
        throw new Error('This private portal is restricted to the authorised platform owner.');
      }
      router.replace('/super-admin/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', display: 'grid', placeItems: 'center', padding: 24 }}>
      <section style={{ width: '100%', maxWidth: 440, background: '#102638', border: '1px solid #29475b', borderRadius: 16, padding: 28 }}>
        <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 800 }}>PRIVATE ACCESS</p>
        <h1 style={{ marginTop: 8 }}>Platform Owner</h1>
        <p style={{ color: '#a9bdca', lineHeight: 1.6 }}>This sign-in is reserved for the authorised JobConnect AI platform owner.</p>
        <form onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
          <label style={{ display: 'grid', gap: 8 }}>Email address
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" style={{ padding: 13, borderRadius: 9, border: '1px solid #345064', background: '#071b2a', color: '#fff' }} />
          </label>
          <label style={{ display: 'grid', gap: 8 }}>Password
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" style={{ padding: 13, borderRadius: 9, border: '1px solid #345064', background: '#071b2a', color: '#fff' }} />
          </label>
          <button disabled={busy} style={{ padding: 14, border: 0, borderRadius: 9, background: '#55d6c2', color: '#071522', fontWeight: 800, cursor: 'pointer' }}>{busy ? 'Verifying…' : 'Sign in securely'}</button>
        </form>
        {error && <p role="alert" style={{ color: '#ffb5a9', marginTop: 16 }}>{error}</p>}
        <a href="/" style={{ display: 'inline-block', color: '#55d6c2', marginTop: 18, textDecoration: 'none' }}>← Return to JobConnect AI</a>
      </section>
    </main>
  );
}
