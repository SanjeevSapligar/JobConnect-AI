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

const buttonStyle = {
  border: 0,
  borderRadius: 8,
  padding: '10px 14px',
  fontWeight: 700,
  cursor: 'pointer',
};

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [admin, setAdmin] = useState('');
  const [counts, setCounts] = useState({ candidates: null, employers: null, staff: null, jobs: null });
  const [employers, setEmployers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState('');
  const [error, setError] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');

  async function loadDashboard() {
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

    setAdmin(profile.full_name || user.email || 'Super Admin');

    const [candidateResult, employerCountResult, staffResult, jobResult, employerRowsResult] = await Promise.all([
      db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'CANDIDATE'),
      db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'EMPLOYER'),
      db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'RECRUITMENT_STAFF'),
      db.from('jobs').select('id', { count: 'exact', head: true }),
      db.from('profiles').select('id,email,full_name,status,created_at').eq('role', 'EMPLOYER').order('created_at', { ascending: false }),
    ]);

    setCounts({
      candidates: candidateResult.error ? null : candidateResult.count,
      employers: employerCountResult.error ? null : employerCountResult.count,
      staff: staffResult.error ? null : staffResult.count,
      jobs: jobResult.error ? null : jobResult.count,
    });

    if (employerRowsResult.error) {
      throw new Error('Employer list could not be loaded. Run the new employer-approval SQL migration in Supabase, then refresh this page. Details: ' + employerRowsResult.error.message);
    }
    setEmployers(employerRowsResult.data || []);
  }

  useEffect(() => {
    let live = true;
    async function load() {
      try {
        await loadDashboard();
      } catch (e) {
        if (live) setError(e.message || 'Unable to load the Super Admin dashboard.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, [router]);

  async function reviewEmployer(employer, status) {
    const action = status === 'ACTIVE' ? 'approve and activate' : 'suspend';
    if (!window.confirm(`Are you sure you want to ${action} ${employer.full_name || employer.email || 'this employer'}?`)) return;

    setReviewing(employer.id);
    setError('');
    setReviewMessage('');
    try {
      const { error: rpcError } = await db.rpc('admin_set_employer_status', {
        p_employer_id: employer.id,
        p_new_status: status,
      });
      if (rpcError) throw rpcError;
      setReviewMessage(status === 'ACTIVE' ? 'Employer approved and activated.' : 'Employer account suspended.');
      await loadDashboard();
    } catch (e) {
      setError(e.message || 'Employer status could not be updated.');
    } finally {
      setReviewing('');
    }
  }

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

  const pendingCount = employers.filter((employer) => employer.status === 'PENDING').length;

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

        {loading ? <section style={{ ...panel, marginTop: 24 }}>Loading platform overview…</section> : (
          <>
            {error && <section role="alert" style={{ ...panel, marginTop: 24, color: '#ffb5a9' }}>{error}</section>}
            {reviewMessage && <section role="status" style={{ ...panel, marginTop: 16, color: '#55d6c2' }}>{reviewMessage}</section>}
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(205px,1fr))', gap: 14, marginTop: 28 }}>
              {metrics.map(([label, value]) => (
                <article key={label} style={panel}>
                  <p style={{ color: '#a9bdca', marginTop: 0 }}>{label}</p>
                  <strong style={{ color: '#55d6c2', fontSize: 32 }}>{value === null ? '—' : value}</strong>
                </article>
              ))}
            </section>

            <section style={{ ...panel, marginTop: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: 0 }}>Employer approvals</h2>
                  <p style={{ color: '#a9bdca', marginBottom: 0 }}>Review employer registrations before they can publish vacancies.</p>
                </div>
                <span style={{ color: '#55d6c2', fontWeight: 700 }}>{pendingCount} pending approval{pendingCount === 1 ? '' : 's'}</span>
              </div>

              {employers.length === 0 ? (
                <p style={{ color: '#a9bdca', marginTop: 22 }}>No employer accounts found.</p>
              ) : (
                <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
                  {employers.map((employer) => (
                    <article key={employer.id} style={{ background: '#071b2a', border: '1px solid #29475b', borderRadius: 11, padding: 17, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                      <div>
                        <h3 style={{ margin: '0 0 6px' }}>{employer.full_name || 'Employer account'}</h3>
                        <p style={{ color: '#a9bdca', margin: '0 0 6px' }}>{employer.email || 'Email not available'}</p>
                        <small style={{ color: '#829baa' }}>Registered {employer.created_at ? new Date(employer.created_at).toLocaleDateString('en-IN') : 'date unavailable'}</small>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <strong style={{ color: employer.status === 'ACTIVE' ? '#55d6c2' : employer.status === 'PENDING' ? '#f3c878' : '#ffb5a9', fontSize: 13 }}>{employer.status}</strong>
                        {employer.status !== 'ACTIVE' && (
                          <button disabled={reviewing === employer.id} onClick={() => reviewEmployer(employer, 'ACTIVE')} style={{ ...buttonStyle, background: '#53d5c2', color: '#06202a' }}>
                            {reviewing === employer.id ? 'Please wait…' : employer.status === 'SUSPENDED' ? 'Reactivate' : 'Approve'}
                          </button>
                        )}
                        {employer.status === 'PENDING' || employer.status === 'ACTIVE' ? (
                          <button disabled={reviewing === employer.id} onClick={() => reviewEmployer(employer, 'SUSPENDED')} style={{ ...buttonStyle, background: '#263e50', color: '#eef6fa', border: '1px solid #496174' }}>
                            Suspend
                          </button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section style={{ ...panel, marginTop: 20 }}>
              <h2 style={{ marginTop: 0 }}>Other platform modules</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12, marginTop: 20 }}>
                {[
                  ['Recruitment staff', 'Invitation-only staff access and assignments'],
                  ['Candidate management', 'Review candidate accounts and profiles'],
                  ['Jobs and vacancies', 'Monitor vacancies across employers'],
                  ['Reports and analytics', 'Track registrations, hiring and platform activity'],
                ].map(([title, description]) => (
                  <article key={title} style={{ background: '#071b2a', border: '1px solid #29475b', borderRadius: 11, padding: 17 }}>
                    <h3 style={{ marginTop: 0 }}>{title}</h3>
                    <p style={{ color: '#a9bdca', lineHeight: 1.5, marginBottom: 0 }}>{description}</p>
                    <span style={{ display: 'inline-block', marginTop: 14, color: '#e8c77c', fontSize: 12 }}>Next module</span>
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
