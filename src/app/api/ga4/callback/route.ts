import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/ga4/callback
 *
 * Google redirects here after the user signs in and grants the analytics.readonly
 * scope. We exchange the one-time code for a refresh token and render an HTML
 * page that displays it so the user can copy it into Vercel env vars.
 * Requires GA4_OAUTH_CLIENT_ID and GA4_OAUTH_CLIENT_SECRET to be set.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const err  = url.searchParams.get('error');

  if (err) {
    return htmlResponse(`
      <h1 style="color:#b91c1c">OAuth error</h1>
      <p>Google returned: <code>${escapeHtml(err)}</code></p>
      <p>Common causes: you declined the consent screen, or the redirect URI on the OAuth client doesn't match this URL.</p>
      <p>Expected redirect URI: <code>${escapeHtml(url.origin)}/api/ga4/callback</code></p>
      <p><a href="/api/ga4/auth">← Try again</a></p>
    `);
  }
  if (!code) {
    return htmlResponse(`
      <h1>Missing code</h1>
      <p>No <code>code</code> parameter was provided. Start the flow from <a href="/api/ga4/auth">/api/ga4/auth</a>.</p>
    `);
  }

  const clientId     = process.env.GA4_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GA4_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return htmlResponse(`
      <h1 style="color:#b91c1c">Missing env vars</h1>
      <p>Set both <code>GA4_OAUTH_CLIENT_ID</code> and <code>GA4_OAUTH_CLIENT_SECRET</code> in Vercel, then redeploy.</p>
    `);
  }

  const redirectUri = `${url.origin}/api/ga4/callback`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    cache: 'no-store',
  });

  const tokens = await tokenRes.json();

  if (!tokenRes.ok || !tokens.refresh_token) {
    return htmlResponse(`
      <h1 style="color:#b91c1c">Token exchange failed</h1>
      <p>Google response:</p>
      <pre style="background:#f3f4f6;padding:12px;border-radius:8px;overflow:auto">${escapeHtml(JSON.stringify(tokens, null, 2))}</pre>
      <p><strong>If you don't see <code>refresh_token</code>:</strong> Google only issues one on first consent. Go to
      <a href="https://myaccount.google.com/permissions" target="_blank">myaccount.google.com/permissions</a>, remove the app,
      then run <a href="/api/ga4/auth">/api/ga4/auth</a> again.</p>
    `);
  }

  return htmlResponse(`
    <h1 style="color:#0f766e">✓ Refresh token generated</h1>
    <p>Copy the value below and add it to Vercel as <code>GA4_OAUTH_REFRESH_TOKEN</code>, then redeploy.</p>
    <p><strong>Keep this token private — it grants read access to your GA4 property.</strong></p>
    <div style="background:#0f172a;color:#e2e8f0;padding:16px;border-radius:8px;margin:16px 0;font-family:monospace;word-break:break-all">
      ${escapeHtml(tokens.refresh_token)}
    </div>
    <button onclick="navigator.clipboard.writeText(${JSON.stringify(tokens.refresh_token)});this.innerText='Copied ✓'"
      style="background:#0f766e;color:white;border:0;padding:10px 20px;border-radius:8px;font-size:15px;cursor:pointer">
      Copy to clipboard
    </button>
    <h3 style="margin-top:32px">Next steps</h3>
    <ol>
      <li>Vercel → Dashboard project → Settings → Environment Variables</li>
      <li>Add <code>GA4_OAUTH_REFRESH_TOKEN</code> = (the value above), for Production/Preview/Development</li>
      <li>Confirm <code>GA4_PROPERTY_ID</code>, <code>GA4_OAUTH_CLIENT_ID</code>, <code>GA4_OAUTH_CLIENT_SECRET</code> are also set</li>
      <li>Deployments → click ⋯ on latest → Redeploy</li>
      <li>Open <a href="/ga4">/ga4</a> — the "Sample data" badge should say "Live"</li>
    </ol>
  `);
}

function htmlResponse(bodyHtml: string): Response {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>GA4 OAuth</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;color:#0f172a;line-height:1.6">
${bodyHtml}
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
