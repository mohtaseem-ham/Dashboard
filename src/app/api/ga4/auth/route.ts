import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/ga4/auth
 *
 * Kicks off the OAuth 2.0 flow to get a refresh token for the user's own
 * Google account (which must already have GA4 Viewer access to the property).
 * Requires GA4_OAUTH_CLIENT_ID env var. The redirect URI is derived from the
 * incoming request origin so it works on both localhost and Vercel — but must
 * exactly match one of the "Authorized redirect URIs" configured on the OAuth
 * client in Google Cloud Console (append /api/ga4/callback to the origin).
 */
export async function GET(req: Request) {
  const clientId = process.env.GA4_OAUTH_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { ok: false, error: 'GA4_OAUTH_CLIENT_ID env var not set. Add it in Vercel then redeploy.' },
      { status: 500 },
    );
  }
  const origin = new URL(req.url).origin;
  const redirectUri = `${origin}/api/ga4/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'https://www.googleapis.com/auth/analytics.readonly');
  authUrl.searchParams.set('access_type', 'offline');   // needed to get a refresh_token
  authUrl.searchParams.set('prompt', 'consent');        // force refresh_token even on repeat auth
  authUrl.searchParams.set('include_granted_scopes', 'true');

  return NextResponse.redirect(authUrl.toString());
}
