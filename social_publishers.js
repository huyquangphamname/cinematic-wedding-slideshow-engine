#!/usr/bin/env node
/**
 * Wedding Lens — Modular Cross-Platform Social Media Publisher
 *
 * Publishes rendered assets from social_pipeline.js to Instagram, TikTok, and X
 * using official API adapters configured via .env.social.
 *
 * SAFE BY DEFAULT: runs in --dry-run mode unless --live is explicitly passed.
 *
 * Usage:
 *   node social_publishers.js --pack ./results/wedding-lens-pack/<run-id> [--platforms instagram,tiktok,x] [--mode video|carousel|all] [--env .env.social] [--dry-run|--live]
 */
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const opts = {
    packDir: '',
    platforms: null,
    mode: 'all',
    envFile: path.resolve(__dirname, '.env.social'),
    live: false
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--pack' && v) { opts.packDir = path.resolve(v); i++; }
    else if (k === '--platforms' && v) { opts.platforms = v.split(',').map(x => x.trim().toLowerCase()).filter(Boolean); i++; }
    else if (k === '--mode' && v) { opts.mode = v.toLowerCase(); i++; }
    else if (k === '--env' && v) { opts.envFile = path.resolve(v); i++; }
    else if (k === '--live') { opts.live = true; }
    else if (k === '--dry-run') { opts.live = false; }
    else if (k === '--help' || k === '-h') {
      console.log('Usage: node social_publishers.js --pack <packDir> [--platforms instagram,tiktok,x] [--mode video|carousel|all] [--env .env.social] [--dry-run|--live]');
      process.exit(0);
    }
  }
  if (!opts.packDir) {
    console.error('[ERROR] Missing --pack <directory>.');
    process.exit(1);
  }
  return opts;
}

function loadEnvFile(envPath) {
  const env = { ...process.env };
  if (!fs.existsSync(envPath)) return env;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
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

function assertFileExists(filePath, label) {
  if (!fs.existsSync(filePath)) throw new Error(`Missing ${label}: ${filePath}`);
  const st = fs.statSync(filePath);
  if (st.size <= 0) throw new Error(`Zero-byte ${label}: ${filePath}`);
  return st.size;
}

// ============================================================================
// Adapter 1: Instagram Graph API v21.0 (Reels + Continuous Swipe Carousel)
// ============================================================================
async function publishInstagram(meta, pDir, env, mode, live) {
  const results = [];
  const igUserId = env.IG_USER_ID || '';
  const token = env.IG_ACCESS_TOKEN || '';
  const apiHost = (env.IG_API_HOST || (token.startsWith('IG') ? 'graph.instagram.com' : 'graph.facebook.com')).replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const baseUrl = (env.PUBLIC_MEDIA_BASE_URL || '').replace(/\/+$/, '');
  const runFolder = path.basename(path.dirname(pDir));

  const videoPath = path.join(pDir, meta.video.file);
  assertFileExists(videoPath, 'Instagram Reel MP4');
  for (const sl of meta.carousel.slides) assertFileExists(path.join(pDir, sl.file), `IG Slide ${sl.index}`);

  if (!live) {
    const missing = [];
    if (!igUserId) missing.push('IG_USER_ID');
    if (!token) missing.push('IG_ACCESS_TOKEN');
    if (!baseUrl) missing.push('PUBLIC_MEDIA_BASE_URL');
    console.log(`[DRY-RUN][INSTAGRAM] Validated Reel (${meta.video.width}x${meta.video.height}, ${(meta.video.bytes / 1048576).toFixed(2)} MB) + ${meta.carousel.slideCount}x ${meta.carousel.ratio} Carousel slides.`);
    console.log(`    Endpoints: POST https://${apiHost}/v21.0/${igUserId || '<IG_USER_ID>'}/media -> /media_publish`);
    if (missing.length) console.log(`    Config needed for --live: ${missing.join(', ')}`);
    return { status: 'dry-run-ok', missingEnv: missing };
  }

  if (!igUserId || !token || !baseUrl) {
    throw new Error('Instagram --live requires IG_USER_ID, IG_ACCESS_TOKEN, and PUBLIC_MEDIA_BASE_URL in .env.social');
  }

  const graphPost = async (endpoint, params) => {
    const body = new URLSearchParams({ ...params, access_token: token });
    const resp = await fetch(`https://${apiHost}/v21.0/${endpoint}`, { method: 'POST', body });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(`IG API error: ${JSON.stringify(data.error || data)}`);
    return data;
  };

  const waitContainer = async (creationId) => {
    for (let i = 0; i < 30; i++) {
      const r = await fetch(`https://${apiHost}/v21.0/${creationId}?fields=status_code&access_token=${encodeURIComponent(token)}`);
      const d = await r.json();
      if (d.status_code === 'FINISHED') return;
      if (d.status_code === 'ERROR') throw new Error(`IG container ${creationId} failed processing`);
      await new Promise(res => setTimeout(res, 4000));
    }
    throw new Error(`IG container ${creationId} timed out`);
  };

  if (mode === 'video' || mode === 'all') {
    const videoUrl = `${baseUrl}/${runFolder}/instagram/${encodeURIComponent(meta.video.file)}`;
    const c = await graphPost(`${igUserId}/media`, {
      media_type: 'REELS',
      video_url: videoUrl,
      caption: meta.captions.reelCaption
    });
    await waitContainer(c.id);
    const pub = await graphPost(`${igUserId}/media_publish`, { creation_id: c.id });
    results.push({ type: 'reel', mediaId: pub.id });
  }

  if (mode === 'carousel' || mode === 'all') {
    const childIds = [];
    for (const sl of meta.carousel.slides) {
      const imgUrl = `${baseUrl}/${runFolder}/instagram/${sl.file.split('/').map(encodeURIComponent).join('/')}`;
      const child = await graphPost(`${igUserId}/media`, {
        image_url: imgUrl,
        is_carousel_item: 'true'
      });
      childIds.push(child.id);
    }
    const parent = await graphPost(`${igUserId}/media`, {
      media_type: 'CAROUSEL',
      children: childIds.join(','),
      caption: meta.captions.carouselCaption
    });
    await waitContainer(parent.id);
    const pub = await graphPost(`${igUserId}/media_publish`, { creation_id: parent.id });
    results.push({ type: 'carousel', mediaId: pub.id, slideCount: childIds.length });
  }

  return { status: 'published', results };
}

// ============================================================================
// Adapter 2: TikTok Content Posting API v2 (Vertical Video + Photo Mode)
// ============================================================================
async function publishTikTok(meta, pDir, env, mode, live) {
  const token = env.TIKTOK_ACCESS_TOKEN || '';
  const privacy = env.TIKTOK_PRIVACY_LEVEL || 'SELF_ONLY';
  const postMode = (env.TIKTOK_POST_MODE || 'inbox').toLowerCase();
  const baseUrl = (env.PUBLIC_MEDIA_BASE_URL || '').replace(/\/+$/, '');
  const runFolder = path.basename(path.dirname(pDir));

  const videoPath = path.join(pDir, meta.video.file);
  const videoBytes = assertFileExists(videoPath, 'TikTok Video MP4');
  for (const sl of meta.carousel.slides) assertFileExists(path.join(pDir, sl.file), `TikTok Slide ${sl.index}`);

  if (!live) {
    const missing = [];
    if (!token) missing.push('TIKTOK_ACCESS_TOKEN');
    console.log(`[DRY-RUN][TIKTOK] Validated Video (${meta.video.width}x${meta.video.height}, ${(videoBytes / 1048576).toFixed(2)} MB, mode=${postMode}, privacy=${privacy}) + ${meta.carousel.slideCount}x ${meta.carousel.ratio} Photo Mode slides.`);
    console.log(`    Endpoints: POST https://open.tiktokapis.com/v2/post/publish/${postMode === 'direct' ? 'video' : 'inbox/video'}/init/`);
    if (missing.length) console.log(`    Config needed for --live: ${missing.join(', ')}`);
    return { status: 'dry-run-ok', missingEnv: missing };
  }

  if (!token) throw new Error('TikTok --live requires TIKTOK_ACCESS_TOKEN in .env.social');
  const results = [];

  if (mode === 'video' || mode === 'all') {
    const endpoint = postMode === 'direct'
      ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
      : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/';
    const chunkSize = Math.min(videoBytes, 10 * 1024 * 1024);
    const totalChunks = Math.ceil(videoBytes / chunkSize);
    const initPayload = postMode === 'direct'
      ? {
          post_info: { title: meta.captions.videoCaption.slice(0, 150), privacy_level: privacy },
          source_info: { source: 'FILE_UPLOAD', video_size: videoBytes, chunk_size: chunkSize, total_chunk_count: totalChunks }
        }
      : {
          source_info: { source: 'FILE_UPLOAD', video_size: videoBytes, chunk_size: chunkSize, total_chunk_count: totalChunks }
        };

    const initResp = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(initPayload)
    });
    const initData = await initResp.json();
    if (!initResp.ok || (initData.error && initData.error.code !== 'ok')) {
      throw new Error(`TikTok init failed: ${JSON.stringify(initData)}`);
    }

    const uploadUrl = initData.data.upload_url;
    const rawBuf = fs.readFileSync(videoPath);
    for (let idx = 0; idx < totalChunks; idx++) {
      const start = idx * chunkSize;
      const end = Math.min(videoBytes, start + chunkSize) - 1;
      const slice = rawBuf.subarray(start, end + 1);
      const putResp = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(slice.length),
          'Content-Range': `bytes ${start}-${end}/${videoBytes}`
        },
        body: slice
      });
      if (!putResp.ok) throw new Error(`TikTok chunk ${idx + 1}/${totalChunks} upload failed: ${putResp.status}`);
    }
    results.push({ type: 'video', publishId: initData.data.publish_id, postMode });
  }

  if ((mode === 'carousel' || mode === 'all') && baseUrl) {
    const photoUrls = meta.carousel.slides.map(sl =>
      `${baseUrl}/${runFolder}/tiktok/${sl.file.split('/').map(encodeURIComponent).join('/')}`
    );
    const pResp = await fetch('https://open.tiktokapis.com/v2/post/publish/content/init/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({
        media_type: 'PHOTO',
        post_mode: postMode === 'direct' ? 'DIRECT_POST' : 'MEDIA_UPLOAD',
        post_info: { title: meta.captions.photoCaption.slice(0, 90), description: meta.captions.photoCaption, privacy_level: privacy },
        source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: photoUrls }
      })
    });
    const pData = await pResp.json();
    if (!pResp.ok || (pData.error && pData.error.code !== 'ok')) {
      throw new Error(`TikTok photo mode failed: ${JSON.stringify(pData)}`);
    }
    results.push({ type: 'photo_mode', publishId: pData.data.publish_id });
  }

  return { status: 'published', results };
}

// ============================================================================
// Adapter 3: X (Twitter) API v2 + Chunked Media Upload
// ============================================================================
async function publishX(meta, pDir, env, mode, live) {
  const token = env.X_ACCESS_TOKEN || '';
  const videoPath = path.join(pDir, meta.video.file);
  const videoBytes = assertFileExists(videoPath, 'X Video MP4');
  if (meta.video.durationSec > 140) {
    throw new Error(`X standard video limit is 140s, got ${meta.video.durationSec}s`);
  }
  const slides = meta.carousel.slides.slice(0, 4);
  for (const sl of slides) assertFileExists(path.join(pDir, sl.file), `X Slide ${sl.index}`);

  if (!live) {
    const missing = [];
    if (!token) missing.push('X_ACCESS_TOKEN');
    console.log(`[DRY-RUN][X] Validated Video (${meta.video.width}x${meta.video.height}, ${meta.video.durationSec}s <= 140s, ${(videoBytes / 1048576).toFixed(2)} MB) + ${slides.length}x ${meta.carousel.ratio} Swipe Images.`);
    console.log('    Endpoints: POST https://upload.twitter.com/1.1/media/upload.json -> POST https://api.x.com/2/tweets');
    if (missing.length) console.log(`    Config needed for --live: ${missing.join(', ')}`);
    return { status: 'dry-run-ok', missingEnv: missing };
  }

  if (!token) throw new Error('X --live requires X_ACCESS_TOKEN in .env.social');
  const results = [];

  const uploadMediaChunked = async (filePath, mimeType, mediaCategory) => {
    const buf = fs.readFileSync(filePath);
    const initForm = new URLSearchParams({
      command: 'INIT',
      total_bytes: String(buf.length),
      media_type: mimeType,
      media_category: mediaCategory
    });
    const initR = await fetch('https://upload.twitter.com/1.1/media/upload.json', {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: initForm
    });
    const initD = await initR.json();
    if (!initR.ok || !initD.media_id_string) throw new Error(`X media INIT failed: ${JSON.stringify(initD)}`);
    const mediaId = initD.media_id_string;

    const chunkSize = 4 * 1024 * 1024;
    let seg = 0;
    for (let off = 0; off < buf.length; off += chunkSize) {
      const form = new FormData();
      form.append('command', 'APPEND');
      form.append('media_id', mediaId);
      form.append('segment_index', String(seg++));
      form.append('media', new Blob([buf.subarray(off, off + chunkSize)], { type: mimeType }));
      const appR = await fetch('https://upload.twitter.com/1.1/media/upload.json', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form
      });
      if (!appR.ok) throw new Error(`X media APPEND failed: ${appR.status}`);
    }

    const finR = await fetch('https://upload.twitter.com/1.1/media/upload.json', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: new URLSearchParams({ command: 'FINALIZE', media_id: mediaId })
    });
    const finD = await finR.json();
    if (!finR.ok) throw new Error(`X media FINALIZE failed: ${JSON.stringify(finD)}`);
    return mediaId;
  };

  const createTweet = async (text, mediaIds) => {
    const r = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, media: { media_ids: mediaIds } })
    });
    const d = await r.json();
    if (!r.ok) throw new Error(`X tweet create failed: ${JSON.stringify(d)}`);
    return d.data;
  };

  if (mode === 'video' || mode === 'all') {
    const mid = await uploadMediaChunked(videoPath, 'video/mp4', 'tweet_video');
    const tw = await createTweet(meta.captions.videoCaption, [mid]);
    results.push({ type: 'video_tweet', tweetId: tw.id });
  }

  if (mode === 'carousel' || mode === 'all') {
    const mids = [];
    for (const sl of slides) {
      mids.push(await uploadMediaChunked(path.join(pDir, sl.file), 'image/jpeg', 'tweet_image'));
    }
    const tw = await createTweet(meta.captions.carouselCaption, mids);
    results.push({ type: 'carousel_tweet', tweetId: tw.id, imageCount: mids.length });
  }

  return { status: 'published', results };
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  const manifestPath = path.join(opts.packDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error(`[ERROR] manifest.json not found in ${opts.packDir}`);
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const env = loadEnvFile(opts.envFile);
  const targets = opts.platforms || Object.keys(manifest.platforms || {});

  console.log(`[PUBLISHER] Pack: ${opts.packDir}`);
  console.log(`[PUBLISHER] Mode: ${opts.live ? 'LIVE API PUBLISH' : 'DRY-RUN VALIDATION'} | Content: ${opts.mode} | Platforms: ${targets.join(', ')}`);

  const adapters = {
    instagram: publishInstagram,
    tiktok: publishTikTok,
    x: publishX
  };

  const summary = {};
  for (const platform of targets) {
    const meta = manifest.platforms[platform];
    const fn = adapters[platform];
    if (!meta || !fn) { console.warn(`[PUBLISHER] Skipping ${platform}`); continue; }
    const pDir = path.join(opts.packDir, platform);
    const out = await fn(meta, pDir, env, opts.mode, opts.live);
    summary[platform] = out;
    meta.publishStatus = out.status;
    meta.lastPublishCheck = new Date().toISOString();
    meta.lastPublishResult = out;
    fs.writeFileSync(path.join(pDir, 'post_meta.json'), JSON.stringify(meta, null, 2));
  }

  manifest.lastPublishRun = { live: opts.live, mode: opts.mode, at: new Date().toISOString(), summary };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('\n[PUBLISHER] Summary:', JSON.stringify(summary, null, 2));
})();
