'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;

const panel = {
  background: '#102638',
  border: '1px solid #29475b',
  borderRadius: 14,
  padding: 22,
};

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [admin, setAdmin] = useState('');
  const [counts, setCounts] = useState({ candidates: null, employers: null, staff: null, jobs: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;

    async function load() {
      try {
        if (!db) throw new Error('Supabase connection is not configured.');
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!user) {
          router.replace('/');
          return;
        }

        const { data: profile, error: profileError } = await db
          .from('profiles')
          .select('role,status,full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
          await db.auth.signOut();
          router.replace('/');
          return;
        }

        if (live) setAdmin(profile.full_name || user.email || 'Super Admin');

        const requests = await Promise.all([
          db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'CANDIDATE'),
          db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'EMPLOYER'),
          db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'RECRUITMENT_STAFF'),
          db.from('jobs').select('id', { count: 'exact', head: true }),
        ]);

        if (live) {
          setCounts({
            candidates: requests[0].error ? null : requests[0].count,
            employers: requests[1].error ? null : requests[1].count,
            staff: requests[2].error ? null : requests[2].count,
            jobs: requests[3].error ? null : requests[3].count,
          });
        }
      } catch (e) {
        if (live) setError(e.message || 'Unable to load the Super Admin dashboard.');
      } finally {
        if (live) setLoading(false);
      }
    }

    load();
    return () => { live = false; };
  }, [router]);

  async function signOut() {
    await db?.auth.signOut();
    router.replace('/');
  }

  const metrics = [
    ['Candidate accounts', counts.candidates],
    ['Employer accounts', counts.employers],
    ['Recruitment staff', counts.staff],
    ['Job vacancies', counts.jobs],
  ];

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '30px 20px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <a href="/" style={{ color: '#55d6c2', textDecoration: 'none' }}>← JobConnect AI</a>
            <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 800, marginTop: 28 }}>PLATFORM CONTROL CENTRE</p>
            <h1 style={{ margin: '8px 0' }}>Super Admin Dashboard</h1>
            <p style={{ color: '#a9bdca', marginTop: 0 }}>Welcome, {admin || 'Super Admin'}. Manage platform access and recruitment operations.</p>
          </div>
          <button onClick={signOut} style={{ background: '#53d5c2', color: '#06202a', border: 0, borderRadius: 9, padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>Sign out</button>
        </header>

        {loading ? <section style={{ ...panel, marginTop: 24 }}>Loading platform overview…</section> : error ? (
          <section role="alert" style={{ ...panel, marginTop: 24, color: '#ffb5a9' }}>{error}</section>
        ) : (
          <>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(205px,1fr))', gap: 14, marginTop: 28 }}>
              {metrics.map(([label, value]) => (
                <article key={label} style={panel}>
                  <p style={{ color: '#a9bdca', marginTop: 0 }}>{label}</p>
                  <strong style={{ color: '#55d6c2', fontSize: 32 }}>{value === null ? '—' : value}</strong>
                </article>
              ))}
            </section>
            <section style={{ ...panel, marginTop: 20 }}>
              <h2 style={{ marginTop: 0 }}>Platform administration</h2>
              <p style={{ color: '#a9bdca', lineHeight: 1.7 }}>Your Super Admin access is verified. The overview currently displays account and vacancy totals where database permissions allow. Employer approval, staff invitations, candidate oversight and reporting are the next modules to connect.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12, marginTop: 20 }}>
                {[
                  ['Employer approvals', 'Review and activate employer registrations'],
                  ['Recruitment staff', 'Manage staff access and assignments'],
                  ['Candidate management', 'Review candidate accounts and profiles'],
                  ['Jobs and vacancies', 'Monitor vacancies across employers'],
                ].map(([title, description]) => (
                  <article key={title} style={{ background: '#071b2a', border: '1px solid #29475b', borderRadius: 11, padding: 17 }}>
                    <h3 style={{ marginTop: 0 }}>{title}</h3>
                    <p style={{ color: '#a9bdca', lineHeight: 1.5, marginBottom: 0 }}>{description}</p>
                    <span style={{ display: 'inline-block', marginTop: 14, color: '#e8c77c', fontSize: 12 }}>Module connection pending</span>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
        <footer style={{ color: '#829baa', fontSize: 13, marginTop: 28 }}>JobConnect AI · Restricted Super Admin workspace</footer>
      </div>
    </main>
  );
}
