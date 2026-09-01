// =============================================
// One-shot GA4 OAuth setup script.
// Reads client_secret.json, runs the OAuth flow via a local browser,
// captures the refresh token, updates .env.local, and prints the values
// ready to paste into Vercel env vars.
//
// Usage:  node scripts/get-ga4-token.mjs
// Prereqs:
//   1. client_secret.json is in the project root (download from Google Cloud
//      → APIs & Services → Credentials → OAuth 2.0 Client → Download JSON).
//   2. That OAuth Client has http://localhost:3333/oauth2callback in its
//      Authorized redirect URIs.
//   3. Your Google account has GA4 Viewer access to property 296096796.
// =============================================

import { createServer } from 'http';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const ROOT       = resolve(__dirname, '..');

const CLIENT_SECRET_PATH = resolve(ROOT, 'client_secret.json');
const ENV_LOCAL_PATH     = resolve(ROOT, '.env.local');
const PORT               = 3333;
const REDIRECT_URI       = `http://localhost:${PORT}/oauth2callback`;
const SCOPE              = 'https://www.googleapis.com/auth/analytics.readonly';
const PROPERTY_ID        = '296096796';

// ── Read client_secret.json ────────────────────────────────────────────────
if (!existsSync(CLIENT_SECRET_PATH)) {
  console.error(`\n✗ Could not find ${CLIENT_SECRET_PATH}`);
  console.error('  Download it from:');
  console.error('  https://console.cloud.google.com/apis/credentials?project=chattels-and-more-dashboard');
  console.error('  Click your OAuth Client → Download JSON → rename to');
  console.error('  client_secret.json and place it in the project root.\n');
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(readFileSync(CLIENT_SECRET_PATH, 'utf-8'));
} catch (e) {
  console.error(`\n✗ ${CLIENT_SECRET_PATH} is not valid JSON: ${e.message}\n`);
  process.exit(1);
}
const config = parsed.web || parsed.installed;
if (!config?.client_id || !config?.client_secret) {
  console.error('\n✗ Invalid client_secret.json — expected either "web" or "installed" key with client_id and client_secret.\n');
  process.exit(1);
}
const { client_id, client_secret } = config;

console.log('\n=== GA4 OAuth Token Generator ===\n');
console.log(`Client ID     : ${client_id}`);
console.log(`Redirect URI  : ${REDIRECT_URI}`);
console.log(`GA4 Property  : ${PROPERTY_ID}\n`);

// ── Build the Google auth URL ─────────────────────────────────────────────
const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.searchParams.set('client_id',     client_id);
authUrl.searchParams.set('redirect_uri',  REDIRECT_URI);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('scope',         SCOPE);
authUrl.searchParams.set('access_type',   'offline');
authUrl.searchParams.set('prompt',        'consent');

// ── Start local callback server ───────────────────────────────────────────
const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname !== '/oauth2callback') { res.writeHead(404).end(); return; }

  const code = url.searchParams.get('code');
  const err  = url.searchParams.get('error');

  if (err) {
    respond(res, 400, `<h1 style="color:#b91c1c">OAuth error: ${escapeHtml(err)}</h1>
      <p>Most common cause: the redirect URI on the OAuth Client doesn't include
      <code>${escapeHtml(REDIRECT_URI)}</code>. Add it in
      <a href="https://console.cloud.google.com/apis/credentials?project=chattels-and-more-dashboard">
      Google Cloud → Credentials</a>, then re-run.</p>`);
    console.error(`\n✗ OAuth error: ${err}\n`);
    setTimeout(() => { server.close(); process.exit(1); }, 800);
    return;
  }
  if (!code) { respond(res, 400, '<h1>Missing code</h1>'); return; }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id,
        client_secret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();

    if (!tokens.refresh_token) {
      respond(res, 400, `<h1 style="color:#b91c1c">No refresh_token returned</h1>
        <pre style="background:#f3f4f6;padding:12px;border-radius:8px">${escapeHtml(JSON.stringify(tokens, null, 2))}</pre>
        <p>Google only issues a refresh token on <em>first</em> consent. Remove the app at
        <a href="https://myaccount.google.com/permissions" target="_blank">myaccount.google.com/permissions</a>
        and re-run this script.</p>`);
      console.error('\n✗ No refresh_token in response:', tokens, '\n');
      setTimeout(() => { server.close(); process.exit(1); }, 800);
      return;
    }

    // ── Write / update .env.local ─────────────────────────────────────────
    let envContent = existsSync(ENV_LOCAL_PATH) ? readFileSync(ENV_LOCAL_PATH, 'utf-8') : '';
    const upsert = (key, value) => {
      const re = new RegExp(`^${key}=.*$`, 'm');
      const line = `${key}=${value}`;
      if (re.test(envContent)) {
        envContent = envContent.replace(re, line);
      } else {
        envContent = envContent && !envContent.endsWith('\n')
          ? envContent + '\n' + line + '\n'
          : envContent + line + '\n';
      }
    };
    upsert('GA4_PROPERTY_ID',         PROPERTY_ID);
    upsert('GA4_OAUTH_CLIENT_ID',     client_id);
    upsert('GA4_OAUTH_CLIENT_SECRET', client_secret);
    upsert('GA4_OAUTH_REFRESH_TOKEN', tokens.refresh_token);
    writeFileSync(ENV_LOCAL_PATH, envContent);

    respond(res, 200, `
      <h1 style="color:#0f766e">✓ Success — refresh token generated</h1>
      <p>Values saved to <code>.env.local</code>. You can close this tab.</p>
      <h2>Copy these to Vercel Environment Variables</h2>
      <p>Vercel → Dashboard project → Settings → Environment Variables. For each row,
      Add or Edit with all three environments (Production / Preview / Development) ticked:</p>
      <table style="border-collapse:collapse;width:100%">
        <tr><td style="padding:8px 12px;background:#f3f4f6;font-weight:600;border:1px solid #e5e7eb">Key</td>
            <td style="padding:8px 12px;background:#f3f4f6;font-weight:600;border:1px solid #e5e7eb">Value</td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e5e7eb"><code>GA4_PROPERTY_ID</code></td>
            <td style="padding:8px 12px;border:1px solid #e5e7eb"><code>${PROPERTY_ID}</code></td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e5e7eb"><code>GA4_OAUTH_CLIENT_ID</code></td>
            <td style="padding:8px 12px;border:1px solid #e5e7eb"><code style="word-break:break-all">${escapeHtml(client_id)}</code></td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e5e7eb"><code>GA4_OAUTH_CLIENT_SECRET</code></td>
            <td style="padding:8px 12px;border:1px solid #e5e7eb"><code style="word-break:break-all">${escapeHtml(client_secret)}</code></td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e5e7eb"><code>GA4_OAUTH_REFRESH_TOKEN</code></td>
            <td style="padding:8px 12px;border:1px solid #e5e7eb"><code style="word-break:break-all">${escapeHtml(tokens.refresh_token)}</code></td></tr>
      </table>
      <p>After saving all four → Deployments → click ⋯ on latest → Redeploy (uncheck "Use existing build cache").</p>
      <p>Then visit <code>/ga4</code> — the yellow "Sample data" banner should be gone.</p>
    `);

    // ── Terminal output ───────────────────────────────────────────────────
    console.log('✓ Success!\n');
    console.log(`✓ .env.local updated: ${ENV_LOCAL_PATH}\n`);
    console.log('Copy these four values into Vercel Environment Variables:');
    console.log('─'.repeat(90));
    console.log(`GA4_PROPERTY_ID         = ${PROPERTY_ID}`);
    console.log(`GA4_OAUTH_CLIENT_ID     = ${client_id}`);
    console.log(`GA4_OAUTH_CLIENT_SECRET = ${client_secret}`);
    console.log(`GA4_OAUTH_REFRESH_TOKEN = ${tokens.refresh_token}`);
    console.log('─'.repeat(90));
    console.log('\nThen: Vercel → Deployments → ⋯ on latest → Redeploy (uncheck build cache).\n');

    setTimeout(() => { server.close(); process.exit(0); }, 1500);
  } catch (e) {
    respond(res, 500, `<h1 style="color:#b91c1c">Token exchange failed</h1><pre>${escapeHtml(e.message)}</pre>`);
    console.error('\n✗ Token exchange failed:', e.message, '\n');
    setTimeout(() => { server.close(); process.exit(1); }, 800);
  }
});

server.listen(PORT, () => {
  console.log(`Local server listening on ${REDIRECT_URI}`);
  console.log('\nOpening browser to Google sign-in...');
  console.log('If your browser doesn\'t open, paste this URL manually:\n');
  console.log(authUrl.toString() + '\n');

  const cmd = process.platform === 'win32'  ? `start "" "${authUrl.toString()}"`
             : process.platform === 'darwin' ? `open "${authUrl.toString()}"`
             :                                  `xdg-open "${authUrl.toString()}"`;
  exec(cmd, (err) => {
    if (err) console.log('(Could not auto-open browser. Please copy the URL above into a browser tab.)');
  });

  console.log('Waiting for OAuth callback...\n');
});

function respond(res, status, body) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>GA4 OAuth</title></head>
<body style="font-family:system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;color:#0f172a;line-height:1.6">
${body}</body></html>`;
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
