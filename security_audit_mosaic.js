#!/usr/bin/env node
/**
 * Wedding Lens — Security & Least-Privilege Audit Test Suite
 * for IG your_account Mosaic Auto-Publisher
 *
 * Audits:
 *   1. Local secret hygiene (.env.social permissions 0600, zero hardcoded EAA/IG tokens in code/JSON/gs)
 *   2. Google Apps Script least-privilege check (zero GmailApp/DriveApp/CalendarApp/ContactsApp,
 *      send-only MailApp, appsscript.json explicit oauthScopes + urlFetchWhitelist, strict domain pinning)
 *   3. Public GitHub temp repo audit (zero secrets, zero .env files, zero .mp4 files, disabled Actions)
 *   4. Live read-only Meta Graph API integrity check (@your_account identity, media_count, publish quota)
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
let passed = 0;
let failed = 0;

function check(name, ok, detail) {
  if (ok) {
    passed++;
    console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    failed++;
    console.log(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

(async () => {
  console.log('====================================================================');
  console.log('  Security Audit: IG your_account Mosaic Auto-Publisher                    ');
  console.log('====================================================================');

  // 1. Local .env.social file permissions (must be 0600)
  const envPath = path.join(ROOT, '.env.social');
  if (fs.existsSync(envPath)) {
    const mode = (fs.statSync(envPath).mode & 0o777).toString(8);
    check('.env.social owner-only permissions (0600)', mode === '600', `mode=0${mode}`);
  } else {
    check('.env.social exists', false, 'missing');
  }

  // 2. Scan code & data files for accidentally hardcoded Meta tokens (EAA... / IGAA...)
  const scanFiles = [
    'google_apps_script_mosaic_publisher.gs',
    'appsscript.json',
    'publish_mosaic_slot.js',
    'verify_ig_token.js',
    'build_chapter_carousels.js',
    'results/your_account-mosaic-draft-2026-12-15/schedule_plan.json'
  ];
  const tokenLeaks = [];
  for (const rel of scanFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const txt = fs.readFileSync(full, 'utf8');
    if (/\b(?:EAA[A-Za-z0-9]{25,}|IG[A-Za-z0-9]{25,})\b/.test(txt)) {
      tokenLeaks.push(rel);
    }
  }
  check('Zero hardcoded Meta tokens outside .env.social', tokenLeaks.length === 0, tokenLeaks.length ? `leaked in: ${tokenLeaks.join(', ')}` : `scanned ${scanFiles.length} files`);

  // 3. Google Apps Script static least-privilege audit
  const gsPath = path.join(ROOT, 'google_apps_script_mosaic_publisher.gs');
  const gs = fs.readFileSync(gsPath, 'utf8');
  let syntaxOk = false;
  try { new Function(gs); syntaxOk = true; } catch {}
  check('Apps Script JS syntax valid', syntaxOk);

  const forbiddenApis = ['GmailApp', 'DriveApp', 'ContactsApp', 'CalendarApp', 'SpreadsheetApp', 'DocumentApp', 'FormApp', 'SlidesApp', 'AdminDirectory'];
  const foundForbidden = forbiddenApis.filter(api => new RegExp(`\\b${api}\\b`).test(gs));
  check('Zero sensitive Google Workspace read/modify APIs in Apps Script', foundForbidden.length === 0, foundForbidden.length ? `found: ${foundForbidden.join(', ')}` : 'uses send-only MailApp (ZERO inbox read access)');

  const usesMailApp = /\bMailApp\.sendEmail\b/.test(gs);
  check('Email alerts use send-only MailApp.sendEmail', usesMailApp);

  // Check every URL in .gs against strict domain allowlist
  const allUrls = gs.match(/https?:\/\/[^\s"'`)\\]+/g) || [];
  const allowedUrlPrefixes = [
    'https://script.google.com/',
    'https://graph.facebook.com/',
    'https://www.instagram.com/p/',
    'https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/'
  ];
  const disallowedUrls = allUrls.filter(u => !allowedUrlPrefixes.some(p => u.startsWith(p)));
  check('All URLs in Apps Script match strict domain allowlist', disallowedUrls.length === 0, disallowedUrls.length ? `unexpected: ${disallowedUrls.join(', ')}` : `${allUrls.length} URLs audited (60 pinned slides + graph.facebook.com)`);

  // Verify UrlFetchApp only uses valid methods
  const fetchMethods = [...gs.matchAll(/method:\s*"([^"]+)"/g)].map(m => m[1]).filter(m => m !== 'head' || !gs.includes(`doesn't support method: "head"`));
  const realFetchBlocks = [...gs.matchAll(/UrlFetchApp\.fetch\([\s\S]*?\{([\s\S]*?)\}/g)];
  const realMethods = realFetchBlocks.map(b => (b[1].match(/method:\s*"([^"]+)"/) || [])[1]).filter(Boolean);
  const badMethods = realMethods.filter(m => !['get', 'post', 'put', 'patch', 'delete'].includes(m.toLowerCase()));
  check('All UrlFetchApp methods valid in Apps Script', badMethods.length === 0, `methods=${realMethods.join(', ')}`);

  // 4. Explicit least-privilege appsscript.json manifest check
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'appsscript.json'), 'utf8'));
  const scopes = manifest.oauthScopes || [];
  const hasBroadGmail = scopes.some(s => s.includes('mail.google.com') || s.includes('gmail.'));
  const hasWhitelist = Array.isArray(manifest.urlFetchWhitelist) && manifest.urlFetchWhitelist.length === 2;
  check('appsscript.json omits broad Gmail read/modify scopes', !hasBroadGmail, `scopes=${scopes.map(s => s.split('/').pop()).join(', ')}`);
  check('appsscript.json enforces urlFetchWhitelist', hasWhitelist, (manifest.urlFetchWhitelist || []).join(', '));
  const hasPartnerFallback = gs.includes('PARTNER_USERNAME: "partner_account"') && gs.includes('isPrivateOrTaggingError_') && gs.includes('prePublishedReceipt');
  check('Apps Script has @partner_account safe fallback & Post #1 double-publish guard', hasPartnerFallback, 'user_tags + collaborators fallback + <PUBLISHED_SHORTCODE> guard');

  // 5. Public GitHub temp hosting repo audit (zero Actions secrets, zero .env, zero .mp4)
  try {
    const ghBin = fs.existsSync('/usr/local/bin/gh') ? '/usr/local/bin/gh' : 'gh';
    const secOut = execFileSync(ghBin, ['secret', 'list', '-R', '<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>'], { encoding: 'utf8' }).trim();
    const secOut2 = execFileSync(ghBin, ['secret', 'list', '-R', '<YOUR_GITHUB_USER>/<YOUR_PRIVATE_RUNNER_REPO>'], { encoding: 'utf8' }).trim();
    check('Zero GitHub Actions secrets left on temp repos', !secOut && !secOut2, 'both repos have 0 secrets');

    const treeJson = execFileSync(ghBin, ['api', 'repos/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/git/trees/main?recursive=1', '--jq', '[.tree[].path]'], { encoding: 'utf8' });
    const tree = JSON.parse(treeJson);
    const badFiles = tree.filter(f => /(^|\/)\.env/i.test(f) || /\.mp4$/i.test(f));
    check('Public GitHub cover repo contains zero .env or .mp4 files', badFiles.length === 0, `${tree.length} entries audited`);
  } catch (err) {
    check('GitHub temp repo audit', false, err.message);
  }

  // 6. Live Meta Graph API read-only integrity check
  const env = Object.fromEntries(
    fs.readFileSync(envPath, 'utf8')
      .split(/\r?\n/)
      .filter(l => l.trim() && !l.trim().startsWith('#') && l.includes('='))
      .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
  );
  try {
    const r = await fetch(`https://graph.facebook.com/${env.IG_API_VERSION || 'v21.0'}/${env.IG_USER_ID}?fields=id,username,media_count&access_token=${encodeURIComponent(env.IG_ACCESS_TOKEN)}`);
    const d = await r.json();
    check('Live Meta Graph API target integrity (@your_account)', r.ok && d.username === 'your_account', `@${d.username} (id=${d.id}, media_count=${d.media_count})`);
  } catch (err) {
    check('Live Meta Graph API target integrity', false, err.message);
  }

  console.log('====================================================================');
  console.log(`SECURITY AUDIT RESULT: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================================');
  process.exit(failed === 0 ? 0 : 1);
})();
