'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 22 };

export default function EmployerDashboard() {
  const [company, setCompany] = useState('Employer');
  const [contactName, setContactName] = useState('');
  const [jobs, setJobs] = useState([]);
  const [recruiterAssignments, setRecruiterAssignments] = useState([]);
  const [workspaceRole, setWorkspaceRole] = useState('EMPLOYER');
  const [teamRole, setTeamRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoMessage, setLogoMessage] = useState('');

  useEffect(() => {
    let live = true;
    async function load() {
      try {
        if (!db) throw Error('Supabase connection is not configured.');
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!user) throw Error('Please sign in again using the Hiring Manager portal.');

        const { data: profile, error: profileError } = await db.from('profiles')
          .select('role,status,full_name').eq('id', user.id).single();
        if (profileError) throw profileError;

        let employerId = user.id;
        let accessRole = 'EMPLOYER';
        let membershipRole = '';
        if (profile.role === 'EMPLOYER' && profile.status === 'ACTIVE') {
          employerId = user.id;
        } else if (profile.role === 'EMPLOYER_TEAM' && profile.status === 'ACTIVE') {
          const { data: memberships, error: membershipError } = await db.from('employer_team_memberships')
            .select('employer_id,team_role,status').eq('user_id', user.id).eq('status', 'APPROVED');
          if (membershipError) throw membershipError;
          if (!memberships?.length) throw Error('Your employer team access is awaiting approval.');
          if (memberships.length !== 1) throw Error('This account has more than one employer workspace. Please contact your Employer Admin.');
          employerId = memberships[0].employer_id;
          membershipRole = memberships[0].team_role;
          accessRole = 'EMPLOYER_TEAM';
        } else {
          throw Error('Your employer account or team membership is not active.');
        }

        let jobQuery = db.from('jobs')
          .select('id,title,number_of_positions,location,status,created_at')
          .eq('employer_id', employerId).order('created_at', { ascending: false });
        if (membershipRole === 'RECRUITER') {
          const { data: assignments, error: assignmentError } = await db.from('employer_team_job_assignments')
            .select('job_id').eq('employer_id', employerId).eq('user_id', user.id);
          if (assignmentError) throw assignmentError;
          const assignedIds = (assignments || []).map(row => row.job_id);
          if (!assignedIds.length) {
            if (live) {
              setCompany('Employer Workspace'); setContactName(profile.full_name || '');
              setWorkspaceRole(accessRole); setTeamRole(membershipRole); setJobs([]);
            }
            return;
          }
          jobQuery = db.from('jobs').select('id,title,number_of_positions,location,status,created_at')
            .in('id', assignedIds).order('created_at', { ascending: false });
        }
        const { data: jobRows, error: jobsError } = await jobQuery;
        if (jobsError) throw jobsError;

        let assignmentOverview = [];
        if (accessRole === 'EMPLOYER') {
          const [{ data: assignmentRows, error: assignmentError }, { data: memberRows, error: memberError }] = await Promise.all([
            db.from('employer_team_job_assignments')
              .select('id,user_id,job_id,created_at')
              .eq('employer_id', employerId)
              .order('created_at', { ascending: false }),
            db.rpc('employer_get_team_member_details')
          ]);
          if (assignmentError) throw assignmentError;
          if (memberError) throw memberError;
          const memberMap = Object.fromEntries((memberRows || []).map(row => [row.user_id, row]));
          const jobMap = Object.fromEntries((jobRows || []).map(row => [row.id, row]));
          assignmentOverview = (assignmentRows || []).map(row => ({
            ...row,
            recruiterName: memberMap[row.user_id]?.full_name || 'Recruitment Staff',
            recruiterEmail: memberMap[row.user_id]?.email || '',
            vacancyTitle: jobMap[row.job_id]?.title || 'Vacancy',
            positionsCount: jobMap[row.job_id]?.number_of_positions ?? 1,
            vacancyStatus: jobMap[row.job_id]?.status || 'UNKNOWN'
          }));
        }

        let brandingUrl = '';
        if (accessRole === 'EMPLOYER') {
          const { data: branding, error: brandingError } = await db.from('employer_branding')
            .select('logo_url').eq('employer_id', employerId).maybeSingle();
          if (brandingError) throw brandingError;
          brandingUrl = branding?.logo_url || '';
        }
        if (live) {
          setCompany(user.user_metadata?.company_name || 'Employer Workspace');
          setContactName(profile.full_name || user.user_metadata?.full_name || '');
          setJobs(jobRows || []);
          setRecruiterAssignments(assignmentOverview);
          setLogoUrl(brandingUrl);
          setWorkspaceRole(accessRole);
          setTeamRole(membershipRole);
        }
      } catch (error) {
        if (live) setError(error.message || 'Unable to load employer workspace.');
      } finally {
        if (live) setLoading(false);
      }
    }
    load();
    return () => { live = false; };
  }, []);

  async function saveLogo() {
    setLogoMessage('');
    if (!db || !logoFile || workspaceRole !== 'EMPLOYER') return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(logoFile.type) || logoFile.size > 2 * 1024 * 1024) {
      setLogoMessage('Choose a PNG, JPG, WEBP or SVG logo up to 2 MB.');
      return;
    }
    setLogoBusy(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw Error('Please sign in again.');
      const extension = logoFile.name.split('.').pop().toLowerCase();
      const path = user.id + '/logo-' + Date.now() + '.' + extension;
      const { error: uploadError } = await db.storage.from('employer-logos')
        .upload(path, logoFile, { upsert: true, contentType: logoFile.type });
      if (uploadError) throw uploadError;
      const { data } = db.storage.from('employer-logos').getPublicUrl(path);
      const { error: saveError } = await db.from('employer_branding').upsert({
        employer_id: user.id, logo_url: data.publicUrl, updated_at: new Date().toISOString()
      }, { onConflict: 'employer_id' });
      if (saveError) throw saveError;
      setLogoUrl(data.publicUrl); setLogoFile(null); setLogoMessage('Company logo saved successfully.');
    } catch (error) {
      setLogoMessage('Could not save logo: ' + (error.message || 'Please try again.'));
    } finally { setLogoBusy(false); }
  }

  const canManageVacancies = workspaceRole === 'EMPLOYER' || teamRole === 'HR_MANAGER';
  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', fontFamily: 'Arial,sans-serif', padding: '32px 20px' }}>
      <div style={{ maxWidth: 1050, margin: '0 auto' }}>
        <a href="/" style={{ color: '#55d6c2' }}>← Back to JobConnect</a>
        <header style={{ margin: '28px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2 }}>HIRING MANAGER WORKSPACE</p>
          <h1>Welcome, {company}</h1>
          <p style={{ color: '#a9bdca' }}>Create vacancies, manage hiring and review candidate applications.</p>
          {contactName && <p style={{ color: '#829baa', fontSize: 14 }}>Signed in as: {contactName}</p>}
          {teamRole && <p style={{ color: '#55d6c2', fontSize: 13 }}>Team access: {teamRole.replace('_', ' ')}</p>}
        </header>
        {loading ? <section style={panel}>Loading employer workspace…</section> :
          error ? <section role="alert" style={{ ...panel, color: '#ffb5a9' }}>{error}</section> : <>
            {workspaceRole === 'EMPLOYER' && <section style={{ ...panel, marginBottom: 18 }}>
              <h2 style={{ marginTop: 0 }}>Company branding</h2>
              <p style={{ color: '#a9bdca' }}>Upload your company logo. It will appear beside your company name in the candidate Preferred Companies list and on the JobConnect homepage after approval.</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                {logoUrl && <img src={logoUrl} alt="Company logo" style={{ width: 76, height: 76, objectFit: 'contain', background: '#fff', borderRadius: 10, padding: 6 }} />}
                <input type="file" accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" onChange={event => setLogoFile(event.target.files?.[0] || null)} style={{ color: '#eef6fa', maxWidth: 360 }} />
                <button type="button" disabled={!logoFile || logoBusy} onClick={saveLogo} style={{ padding: '12px 18px', border: 0, borderRadius: 8, background: '#1b9e91', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{logoBusy ? 'Uploading…' : 'Upload logo'}</button>
              </div>
              {logoMessage && <p role="status" style={{ color: '#55d6c2' }}>{logoMessage}</p>}
              <small style={{ color: '#829baa' }}>PNG, JPG, WEBP or SVG · Maximum 2 MB</small>
            </section>}
            <section style={{ ...panel, display: 'flex', justifyContent: 'space-between', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
              <div><h2 style={{ marginTop: 0 }}>Your vacancies</h2><p style={{ color: '#a9bdca', marginBottom: 0 }}>You have {jobs.length} visible job posting{jobs.length === 1 ? '' : 's'}.</p></div>
              <a href="/employer/applications" style={{ padding: '13px 18px', borderRadius: 8, background: '#263e50', color: '#eef6fa', fontWeight: 'bold', textDecoration: 'none', border: '1px solid #496174' }}>View applications</a>
              {workspaceRole === 'EMPLOYER' && <a href="/employer/team" style={{ padding: '13px 18px', borderRadius: 8, background: '#263e50', color: '#eef6fa', fontWeight: 'bold', textDecoration: 'none', border: '1px solid #496174' }}>Manage recruitment team</a>}
              {canManageVacancies && <a href="/employer/jobs/new" style={{ padding: '13px 18px', borderRadius: 8, background: '#1b9e91', color: '#fff', fontWeight: 'bold', textDecoration: 'none' }}>+ Create a vacancy</a>}
            </section>
            {workspaceRole === 'EMPLOYER' && <section style={{ ...panel, marginTop: 18 }}>
              <h2 style={{ marginTop: 0 }}>Recruiter vacancy assignments</h2>
              <p style={{ color: '#a9bdca' }}>View which recruitment staff member is responsible for each assigned vacancy.</p>
              {!recruiterAssignments.length ? <p style={{ color: '#a9bdca' }}>No vacancies have been assigned to recruitment staff yet. Open Manage recruitment team to assign vacancies.</p> :
                <div style={{ display: 'grid', gap: 10 }}>
                  {recruiterAssignments.map(row => <article key={row.id} style={{ background: '#071b2a', border: '1px solid #29475b', borderRadius: 10, padding: 14 }}>
                    <strong>{row.vacancyTitle}</strong>
                    <p style={{ color: '#a9bdca', margin: '6px 0 0' }}>Assigned to: {row.recruiterName}{row.recruiterEmail ? ' · ' + row.recruiterEmail : ''}</p>
                    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 10, color: '#a9bdca', fontSize: 14 }}>
                      <span>Positions: <strong style={{ color: '#eef6fa' }}>{row.positionsCount}</strong></span>
                      <span>Assigned on: <strong style={{ color: '#eef6fa' }}>{new Date(row.created_at).toLocaleDateString('en-IN')}</strong></span>
                      <span>Vacancy status: <strong style={{ color: row.vacancyStatus === 'ACTIVE' ? '#55d6c2' : '#f3c878' }}>{row.vacancyStatus}</strong></span>
                    </div>
                  </article>)}
                </div>}
            </section>}
            <div style={{ marginTop: 18, display: 'grid', gap: 12 }}>
              {jobs.length === 0 ? <section style={panel}><h3>No assigned vacancies yet</h3><p style={{ color: '#a9bdca' }}>{teamRole === 'RECRUITER' ? 'Your Hiring Manager has not assigned a vacancy to you yet.' : 'Create your first vacancy. Once published, it can appear in relevant candidate job matches.'}</p></section> :
                jobs.map(job => <article key={job.id} style={panel}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div><h3 style={{ margin: '0 0 8px' }}>{job.title}</h3><p style={{ color: '#a9bdca', margin: 0 }}>{job.location}</p><p style={{ color: '#55d6c2', margin: '8px 0 0', fontWeight: 'bold' }}>Positions required: {job.number_of_positions ?? 1}</p></div>
                    <span style={{ color: job.status === 'ACTIVE' ? '#55d6c2' : '#f3c878' }}>{job.status}</span>
                  </div>
                  <p style={{ color: '#829baa', fontSize: 13 }}>Posted {new Date(job.created_at).toLocaleDateString('en-IN')}</p>
                </article>)}
            </div>
          </>}
      </div>
    </main>
  );
}
