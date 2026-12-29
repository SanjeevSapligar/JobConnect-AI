import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function POST(request) {
  try {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server invitation settings are incomplete.' }, { status: 503 });
    }

    const authorization = request.headers.get('authorization') || '';
    const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!accessToken) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });

    // Verify the caller's access token with Supabase Auth, rather than trusting browser-supplied IDs.
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    });
    if (!authResponse.ok) return NextResponse.json({ error: 'Your session is invalid or expired.' }, { status: 401 });
    const caller = await authResponse.json();

    const profileResponse = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(caller.id)}&select=id,role,status`,
      { headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` }, cache: 'no-store' }
    );
    if (!profileResponse.ok) throw new Error('Could not verify Employer Admin permissions.');
    const profiles = await profileResponse.json();
    if (profiles.length !== 1 || profiles[0].role !== 'EMPLOYER' || profiles[0].status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Only an active Employer Admin can send team invitations.' }, { status: 403 });
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const teamRole = String(body.teamRole || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid work email address.' }, { status: 400 });
    }
    if (!fullName || fullName.length > 120) {
      return NextResponse.json({ error: 'Enter the team member’s full name.' }, { status: 400 });
    }
    if (!['HR_MANAGER', 'RECRUITER'].includes(teamRole)) {
      return NextResponse.json({ error: 'Choose HR Manager or Recruiter.' }, { status: 400 });
    }

    const inviteResponse = await fetch(`${supabaseUrl}/auth/v1/invite`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        data: {
          role: 'EMPLOYER_TEAM',
          full_name: fullName,
          employer_id: caller.id,
          team_role: teamRole
        }
      }),
      cache: 'no-store'
    });
    const inviteResult = await inviteResponse.json().catch(() => ({}));
    if (!inviteResponse.ok) {
      const detail = inviteResult.msg || inviteResult.message || inviteResult.error_description || inviteResult.error;
      return NextResponse.json({ error: detail || 'Supabase could not send the invitation.' }, { status: inviteResponse.status });
    }

    return NextResponse.json({
      success: true,
      message: 'Invitation sent. The team member must accept it and then receive Employer Admin approval before accessing company data.'
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Unable to send invitation.' }, { status: 500 });
  }
}
