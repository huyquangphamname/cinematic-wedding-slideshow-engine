#!/usr/bin/env node
/**
 * Wedding Lens — Instagram @your_account Readiness & Meta Token Verifier (Read-Only)
 *
 * Safely validates .env.social against Meta Graph API / Instagram API WITHOUT publishing anything:
 *   1. Detects token type (EA... -> graph.facebook.com, IG... -> graph.instagram.com)
 *   2. Checks token validity, identity, Professional account type, and permissions
 *      (instagram_basic + instagram_content_publish)
 *   3. Auto-discovers IG_USER_ID from Business Portfolios (/me/businesses) or Facebook Pages (/me/accounts)
 *      when IG_USER_ID is omitted
 *   4. Verifies live publish permission via GET /{IG_USER_ID}/content_publishing_limit
 *   5. Lists the latest posts on @your_account to verify clean grid alignment before posting the 3x2 mosaic
 *   6. Checks PUBLIC_MEDIA_BASE_URL via HTTP HEAD for all 6 Reels + 6 custom 9:16 Covers
 *
 * Optional Unified Login OAuth code exchange helper:
 *   node verify_ig_token.js --exchange-code "<CODE>" --app-id "<APP_ID>" --app-secret "<APP_SECRET>" [--redirect-uri "<URI>"]
 *
 * Usage:
 *   node verify_ig_token.js [--env .env.social] [--plan ./results/your_account-mosaic-draft-2026-12-15/schedule_plan.json] [--expected-username your_account]
 */
const fs = require('fs');
const path = require('path');
const { isEphemeralBaseUrl, startEphemeralTunnel } = require('./ephemeral_media_tunnel');

function parseArgs(argv) {
  const opts = {
    envPath: path.resolve(__dirname, '.env.social'),
    planPath: path.resolve(__dirname, 'results/your_account-mosaic-draft-2026-12-15/schedule_plan.json'),
    expectedUsername: 'your_account',
    exchangeCode: '',
    appId: '',
    appSecret: '',
    redirectUri: '',
    skipMediaUrls: false
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--env' && v) { opts.envPath = path.resolve(v); i++; }
    else if (k === '--plan' && v) { opts.planPath = path.resolve(v); i++; }
    else if (k === '--expected-username' && v) { opts.expectedUsername = v.replace(/^@/, '').toLowerCase(); i++; }
    else if (k === '--exchange-code' && v) { opts.exchangeCode = v; i++; }
    else if (k === '--app-id' && v) { opts.appId = v; i++; }
    else if (k === '--app-secret' && v) { opts.appSecret = v; i++; }
    else if (k === '--redirect-uri' && v) { opts.redirectUri = v; i++; }
    else if (k === '--skip-media-urls') { opts.skipMediaUrls = true; }
    else if (k === '--help' || k === '-h') {
      console.log('Usage: node verify_ig_token.js [--env .env.social] [--plan <schedule_plan.json>] [--expected-username your_account] [--skip-media-urls]');
      console.log('       node verify_ig_token.js --exchange-code <CODE> --app-id <ID> --app-secret <SECRET> [--redirect-uri <URI>]');
      process.exit(0);
    }
  }
  return opts;
}

function loadEnv(envPath) {
  const env = { ...process.env };
  if (!fs.existsSync(envPath)) return env;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) env[k] = val;
  }
  return env;
}

function maskSecret(s) {
  if (!s) return '(missing)';
  if (s.length <= 12) return `${s.slice(0, 3)}***`;
  return `${s.slice(0, 6)}...${s.slice(-4)} (len=${s.length})`;
}

async function graphGet(apiHost, apiVersion, endpoint, token, params = {}) {
  const qs = new URLSearchParams({ ...params, access_token: token });
  const url = `https://${apiHost}/${apiVersion}/${endpoint}?${qs.toString()}`;
  const resp = await fetch(url);
  let data;
  try {
    data = await resp.json();
  } catch (err) {
    return { ok: false, status: resp.status, error: { message: `Non-JSON response (${resp.status})` } };
  }
  return { ok: resp.ok && !data.error, status: resp.status, data, error: data.error || null };
}

async function exchangeUnifiedCode(opts, env) {
  const appId = opts.appId || env.META_APP_ID || '';
  const appSecret = opts.appSecret || env.META_APP_SECRET || '';
  const redirectUri = opts.redirectUri || env.META_REDIRECT_URI || '';
  const apiVersion = env.IG_API_VERSION || 'v21.0';
  if (!appId || !appSecret) {
    console.error('[ERROR] --exchange-code requires --app-id and --app-secret (or META_APP_ID / META_APP_SECRET in .env.social).');
    process.exit(1);
  }
  const params = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    code: opts.exchangeCode
  });
  if (redirectUri) params.set('redirect_uri', redirectUri);
  const url = `https://graph.facebook.com/${apiVersion}/oauth/access_token?${params.toString()}`;
  const resp = await fetch(url);
  const data = await resp.json();
  if (!resp.ok || data.error) {
    console.error('[FAIL] OAuth code exchange failed:', JSON.stringify(data.error || data, null, 2));
    process.exit(1);
  }
  console.log('[OK] OAuth code exchanged successfully!');
  console.log('     token_type:', data.token_type || 'bearer');
  console.log('     expires_in:', data.expires_in || 'never / non-expiring SUAT');
  console.log('     access_token (masked):', maskSecret(data.access_token));
  console.log('\nCopy the full access_token into IG_ACCESS_TOKEN in .env.social, then re-run:');
  console.log('  /usr/local/bin/node verify_ig_token.js');
  if (data.access_token) {
    console.log('\nRAW_TOKEN_START');
    console.log(data.access_token);
    console.log('RAW_TOKEN_END');
  }
}

function findPostFolder(planDir, post) {
  const postsRoot = path.join(planDir, 'posts');
  const prefix = `${String(post.postNumber).padStart(2, '0')}_`;
  const match = fs.readdirSync(postsRoot).find(d => d.startsWith(prefix));
  if (!match) return null;
  return { folderName: match, fullDir: path.join(postsRoot, match) };
}

async function checkPublicMediaUrls(baseUrl, planPath, env) {
  console.log('\n=== [4/4] PUBLIC_MEDIA_BASE_URL Accessibility Check ===');
  if (!baseUrl) {
    console.log('[PENDING] PUBLIC_MEDIA_BASE_URL is blank in .env.social.');
    console.log('          Required before --live so Meta can download the 6 .mp4 Reels & 6 .jpg Covers.');
    return { ready: false, checked: 0, passed: 0 };
  }
  if (!fs.existsSync(planPath)) {
    console.log(`[WARN] Plan file not found: ${planPath}`);
    return { ready: false, checked: 0, passed: 0 };
  }
  const planDir = path.dirname(planPath);
  const planFolder = path.basename(planDir);
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));

  const isEphemeral = isEphemeralBaseUrl(baseUrl);
  let tunnel = null;
  let cleanBase = baseUrl.replace(/\/+$/, '');

  try {
    if (isEphemeral) {
      const first = plan.posts[0];
      const found0 = findPostFolder(planDir, first);
      const probeFile = first.files.cover9x16;
      const probeBytes = fs.statSync(path.join(found0.fullDir, probeFile)).size;
      const probeRelPath = `${encodeURIComponent(found0.folderName)}/${encodeURIComponent(probeFile)}`;
      console.log(`[INFO] PUBLIC_MEDIA_BASE_URL=${baseUrl} — running live end-to-end ephemeral HTTPS tunnel probe...`);
      tunnel = await startEphemeralTunnel({ planDir, env, mode: baseUrl, probeRelPath, probeExpectedBytes: probeBytes });
      cleanBase = tunnel.baseUrl;
      console.log(`[PASS] Ephemeral ${tunnel.provider} tunnel online at ${cleanBase} (verified in ${tunnel.probe.attempts} check(s))`);
    }

    const uploadMode = (env.IG_UPLOAD_MODE || 'resumable').trim().toLowerCase();
    let checked = 0;
    let passed = 0;
    for (const post of plan.posts) {
      const found = findPostFolder(planDir, post);
      if (!found) {
        console.log(`  [FAIL] Post #${post.postNumber}: local post folder missing`);
        continue;
      }
      let items = [];
      if ((post.mediaType || '').toUpperCase() === 'CAROUSEL' && post.files && Array.isArray(post.files.slides)) {
        const sub = post.files.carouselDir || 'carousel';
        items = post.files.slides.map((fn, idx) => ({
          kind: `slide ${String(idx + 1).padStart(2, '0')}`,
          relPath: `${encodeURIComponent(sub)}/${encodeURIComponent(fn)}`,
          expectedMime: 'image/',
          localBytes: fs.statSync(path.join(found.fullDir, sub, fn)).size
        }));
      } else {
        items = uploadMode === 'resumable'
          ? [{ kind: 'cover', relPath: encodeURIComponent(post.files.cover9x16), expectedMime: 'image/', localBytes: fs.statSync(path.join(found.fullDir, post.files.cover9x16)).size }]
          : [
              { kind: 'reel', relPath: encodeURIComponent(post.files.reel), expectedMime: 'video/', localBytes: fs.statSync(path.join(found.fullDir, post.files.reel)).size },
              { kind: 'cover', relPath: encodeURIComponent(post.files.cover9x16), expectedMime: 'image/', localBytes: fs.statSync(path.join(found.fullDir, post.files.cover9x16)).size }
            ];
      }

      let postPassed = 0;
      for (const item of items) {
        checked++;
        const url = `${cleanBase}/${planFolder}/posts/${encodeURIComponent(found.folderName)}/${item.relPath}`;
        try {
          const resp = await fetch(url, { method: 'HEAD', redirect: 'follow' });
          const ct = (resp.headers.get('content-type') || '').toLowerCase();
          const cl = parseInt(resp.headers.get('content-length') || '0', 10);
          const mimeOk = ct.startsWith(item.expectedMime) || ct.includes('octet-stream');
          const sizeOk = !cl || cl === item.localBytes;
          if (resp.ok && mimeOk && sizeOk) {
            passed++;
            postPassed++;
          } else {
            console.log(`  [FAIL] Post #${post.postNumber} ${item.kind} -> HTTP ${resp.status} ct=${ct} remoteBytes=${cl} localBytes=${item.localBytes}`);
            console.log(`         URL: ${url}`);
          }
        } catch (err) {
          console.log(`  [FAIL] Post #${post.postNumber} ${item.kind} -> Network error: ${err.message}`);
          console.log(`         URL: ${url}`);
        }
      }
      if (postPassed === items.length) {
        console.log(`  [PASS] Post #${post.postNumber} (${post.mediaType || 'REELS'}) -> ${postPassed}/${items.length} media URL(s) verified HTTP 200`);
      }
    }
    console.log(`Media URL check: ${passed}/${checked} reachable & verified.`);
    return { ready: checked > 0 && passed === checked, checked, passed };
  } finally {
    if (tunnel) {
      await tunnel.close();
      console.log('[INFO] Ephemeral Cloudflare tunnel closed cleanly (zero files left hosted).');
    }
  }
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  const env = loadEnv(opts.envPath);

  if (opts.exchangeCode) {
    await exchangeUnifiedCode(opts, env);
    process.exit(0);
  }

  console.log('====================================================================');
  console.log('  Wedding Lens — Instagram @your_account & Meta Graph API Readiness Audit  ');
  console.log('====================================================================');
  console.log(`Env file: ${opts.envPath} (${fs.existsSync(opts.envPath) ? 'found' : 'NOT FOUND'})`);

  const token = (env.IG_ACCESS_TOKEN || '').trim();
  let igUserId = (env.IG_USER_ID || '').trim();
  const isIgLogin = token.startsWith('IG');
  const apiHost = (env.IG_API_HOST || (isIgLogin ? 'graph.instagram.com' : 'graph.facebook.com'))
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
  const apiVersion = (env.IG_API_VERSION || 'v21.0').trim();
  const baseUrl = (env.PUBLIC_MEDIA_BASE_URL || '').trim();

  console.log(`Token:    ${maskSecret(token)}`);
  console.log(`Mode:     ${token ? (isIgLogin ? 'Instagram API with Instagram Login (IG...)' : 'Meta Graph API / Unified Login / System User (EA...)') : '(no token yet)'}`);
  console.log(`Endpoint: https://${apiHost}/${apiVersion}/`);
  console.log(`IG ID:    ${igUserId || '(not set — will attempt auto-discovery)'}`);

  if (!token) {
    console.log('\n[BLOCKED] IG_ACCESS_TOKEN is empty in .env.social.');
    console.log('Fill in IG_ACCESS_TOKEN (EAA... System User token or IG... Instagram Login token) and IG_USER_ID, then re-run.');
    if (!opts.skipMediaUrls) await checkPublicMediaUrls(baseUrl, opts.planPath, env);
    process.exit(2);
  }

  let overallPass = true;

  // --- [1/4] Token & Account Discovery ---
  console.log('\n=== [1/4] Token Validity, Permissions & Account Discovery ===');
  if (isIgLogin) {
    const me = await graphGet(apiHost, apiVersion, 'me', token, {
      fields: 'id,user_id,username,account_type,media_count'
    });
    if (!me.ok) {
      console.log('[FAIL] GET /me failed:', JSON.stringify(me.error || me.data));
      console.log('       Check: (1) Tester Invite accepted at instagram.com/accounts/manage_access, (2) @your_account is Creator/Business, (3) token not expired.');
      process.exit(1);
    }
    const d = me.data;
    console.log(`[PASS] Authenticated as @${d.username || '?'} | account_type=${d.account_type || '?'} | media_count=${d.media_count ?? '?'}`);
    console.log(`       id=${d.id} | user_id=${d.user_id || d.id}`);
    if (d.account_type && !['BUSINESS', 'MEDIA_CREATOR', 'CREATOR'].includes(String(d.account_type).toUpperCase())) {
      console.log(`[FAIL] Account type is ${d.account_type}; must be Professional (BUSINESS or MEDIA_CREATOR).`);
      overallPass = false;
    }
    if (d.username && d.username.toLowerCase() !== opts.expectedUsername) {
      console.log(`[WARN] Token belongs to @${d.username}, expected @${opts.expectedUsername}!`);
      overallPass = false;
    }
    if (!igUserId) {
      igUserId = String(d.user_id || d.id);
      console.log(`[INFO] Suggested IG_USER_ID for .env.social: ${igUserId}`);
    }
  } else {
    const me = await graphGet(apiHost, apiVersion, 'me', token, { fields: 'id,name' });
    if (!me.ok) {
      console.log('[FAIL] GET /me failed:', JSON.stringify(me.error || me.data));
      console.log('       Token may be invalid, expired, or revoked.');
      process.exit(1);
    }
    console.log(`[PASS] Token active -> identity: ${me.data.name || '(System User)'} (id=${me.data.id})`);

    // Permissions check (works for User tokens; System User tokens may return granted list or empty)
    const perms = await graphGet(apiHost, apiVersion, 'me/permissions', token);
    if (perms.ok && Array.isArray(perms.data.data) && perms.data.data.length > 0) {
      const granted = perms.data.data.filter(p => p.status === 'granted').map(p => p.permission);
      const declined = perms.data.data.filter(p => p.status !== 'granted').map(p => p.permission);
      console.log(`       Granted scopes:  ${granted.join(', ') || '(none)'}`);
      if (declined.length) console.log(`       Declined scopes: ${declined.join(', ')}`);
      const hasBasic = granted.includes('instagram_basic') || granted.includes('instagram_business_basic');
      const hasPublish = granted.includes('instagram_content_publish') || granted.includes('instagram_business_content_publish');
      if (!hasBasic || !hasPublish) {
        console.log(`[WARN] Missing expected publish scopes in /me/permissions (basic=${hasBasic}, publish=${hasPublish}).`);
      }
    } else {
      console.log('       /me/permissions not returned (normal for some System User tokens — verifying live via content_publishing_limit below).');
    }

    // Optional debug_token check when META_APP_ID & META_APP_SECRET are set
    if (env.META_APP_ID && env.META_APP_SECRET) {
      const appToken = `${env.META_APP_ID}|${env.META_APP_SECRET}`;
      const dbg = await graphGet(apiHost, apiVersion, 'debug_token', appToken, { input_token: token });
      if (dbg.ok && dbg.data && dbg.data.data) {
        const info = dbg.data.data;
        const exp = info.expires_at ? new Date(info.expires_at * 1000).toISOString() : 'Never (0)';
        console.log(`       debug_token: type=${info.type} is_valid=${info.is_valid} expires=${exp}`);
        console.log(`       scopes: ${(info.scopes || []).join(', ')}`);
      }
    }

    // Discover IG accounts if IG_USER_ID is missing
    if (!igUserId) {
      console.log('[INFO] IG_USER_ID is blank — searching Business Portfolios and Facebook Pages...');
      const candidates = [];

      const biz = await graphGet(apiHost, apiVersion, 'me/businesses', token, {
        fields: 'id,name,owned_instagram_accounts{id,username,media_count},client_instagram_accounts{id,username,media_count}'
      });
      if (biz.ok && Array.isArray(biz.data.data)) {
        for (const b of biz.data.data) {
          for (const bucket of [b.owned_instagram_accounts, b.client_instagram_accounts]) {
            for (const ig of (bucket && bucket.data) || []) {
              candidates.push({ source: `Business "${b.name}"`, ...ig });
            }
          }
        }
      }

      const pages = await graphGet(apiHost, apiVersion, 'me/accounts', token, {
        fields: 'id,name,instagram_business_account{id,username,media_count}'
      });
      if (pages.ok && Array.isArray(pages.data.data)) {
        for (const pg of pages.data.data) {
          if (pg.instagram_business_account) {
            candidates.push({ source: `Page "${pg.name}"`, ...pg.instagram_business_account });
          }
        }
      }

      if (candidates.length === 0) {
        console.log('[WARN] No Instagram accounts auto-discovered via /me/businesses or /me/accounts.');
        console.log('       Ensure @your_account is assigned to your System User under Business Settings -> System Users -> Assign Assets -> Instagram accounts,');
        console.log('       and paste the numeric IG_USER_ID into .env.social.');
        overallPass = false;
      } else {
        console.log('       Discovered Instagram accounts:');
        for (const c of candidates) {
          console.log(`         - @${c.username || '?'} | IG_USER_ID=${c.id} | media_count=${c.media_count ?? '?'} (${c.source})`);
        }
        const exact = candidates.find(c => (c.username || '').toLowerCase() === opts.expectedUsername) || candidates[0];
        igUserId = String(exact.id);
        console.log(`[INFO] Using discovered IG_USER_ID=${igUserId} (@${exact.username || '?'}) for remaining checks.`);
      }
    }
  }

  // --- [2/4] Target Account (@your_account) & Live Publishing Permission Test ---
  console.log('\n=== [2/4] @your_account Profile & Live instagram_content_publish Check ===');
  if (!igUserId) {
    console.log('[FAIL] Cannot verify target account or publish quota without IG_USER_ID.');
    overallPass = false;
  } else {
    const profileFields = isIgLogin
      ? 'id,user_id,username,account_type,media_count'
      : 'id,username,name,media_count,followers_count';
    const prof = await graphGet(apiHost, apiVersion, igUserId, token, { fields: profileFields });
    if (!prof.ok) {
      console.log(`[FAIL] GET /${igUserId} failed:`, JSON.stringify(prof.error || prof.data));
      console.log('       Double-check IG_USER_ID and that @your_account is assigned to this token/System User.');
      overallPass = false;
    } else {
      const p = prof.data;
      console.log(`[PASS] Target IG profile reachable: @${p.username || '?'} (id=${p.id}, media_count=${p.media_count ?? '?'}${p.followers_count != null ? `, followers=${p.followers_count}` : ''})`);
      if (p.username && p.username.toLowerCase() !== opts.expectedUsername) {
        console.log(`[WARN] Expected @${opts.expectedUsername} but IG_USER_ID resolved to @${p.username}!`);
        overallPass = false;
      }
    }

    const quota = await graphGet(apiHost, apiVersion, `${igUserId}/content_publishing_limit`, token, {
      fields: 'quota_usage,config'
    });
    if (!quota.ok) {
      console.log(`[FAIL] GET /${igUserId}/content_publishing_limit failed:`, JSON.stringify(quota.error || quota.data));
      console.log('       This usually means instagram_content_publish is missing, Tester Invite is unaccepted, or @your_account is not a Professional account.');
      overallPass = false;
    } else {
      const q = (quota.data.data && quota.data.data[0]) || quota.data;
      const used = q.quota_usage ?? 0;
      const total = (q.config && q.config.quota_total) || 50;
      console.log(`[PASS] instagram_content_publish VERIFIED LIVE! 24h publish quota: ${used}/${total} used (${total - used} remaining).`);
    }

    // --- [3/4] Recent Posts / Grid State ---
    console.log('\n=== [3/4] Recent Posts on @your_account (Grid Alignment Check) ===');
    const recent = await graphGet(apiHost, apiVersion, `${igUserId}/media`, token, {
      fields: 'id,media_type,timestamp,permalink,caption',
      limit: '6'
    });
    if (!recent.ok) {
      console.log('[WARN] Could not list recent media:', JSON.stringify(recent.error || recent.data));
    } else {
      const items = recent.data.data || [];
      console.log(`Found ${items.length} recent post(s) on @your_account:`);
      for (const item of items) {
        const snippet = (item.caption || '').replace(/\s+/g, ' ').slice(0, 70);
        console.log(`  - ${item.timestamp || '?'} | ${item.media_type || '?'} | ${item.id} | "${snippet}"`);
      }
      const alreadyMosaic = items.some(it => /Part \d\/6|WeddingLens|20\.12\.2026/i.test(it.caption || ''));
      if (alreadyMosaic) {
        console.log('[WARN] One or more existing posts match WeddingLens/mosaic captions — review before posting!');
      } else {
        console.log('[PASS] No partial mosaic posts detected; grid is clean to start at Post #1 (R2C3).');
      }
    }
  }

  // --- [4/4] Public Media URL Check ---
  let mediaRes = { ready: false };
  if (!opts.skipMediaUrls) {
    mediaRes = await checkPublicMediaUrls(baseUrl, opts.planPath, env);
  }

  console.log('\n====================================================================');
  console.log(`Token & IG Publish Readiness: ${overallPass ? 'PASS' : 'FAIL'}`);
  if (!opts.skipMediaUrls) {
    console.log(`Public Media Hosting Ready:   ${mediaRes.ready ? `PASS (${mediaRes.passed}/${mediaRes.checked} files reachable)` : 'PENDING'}`);
  }
  console.log('====================================================================');
  process.exit(overallPass ? 0 : 1);
})();
