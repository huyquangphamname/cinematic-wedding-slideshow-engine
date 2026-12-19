#!/usr/bin/env node
/**
 * Wedding Lens — Multi-Platform Social Media Pack Generator
 *
 * Automates headless Chrome CDP rendering of unique per-platform assets from index.html:
 *   - Instagram: 9:16 Vertical Reel (1080x1920 MP4) + 4:5 Continuous Swipe-Left Carousel (1080x1350 JPGs)
 *   - TikTok:    9:16 Vertical Video (1080x1920 MP4, unique seed/pacing) + 9:16 Photo Mode Swipe Strip
 *   - X:         16:9 Crisp Video (1280x720 MP4, <=140s cap) + 4:5 4-Card Continuous Swipe Thread
 *
 * Each platform derives a unique deterministic seed so the Wedding Lens account gets
 * tailored, non-duplicate cuts with SHA-256 content fingerprints and ready-to-post metadata.
 *
 * Usage:
 *   /usr/local/bin/node --experimental-websocket social_pipeline.js \
 *     [--account @weddinglens] [--chapter all|0..5] [--seed 20261214] \
 *     [--reel-dur 15] [--slides 6] [--theme warmPaper|obsidian|opticalBlur] \
 *     [--platforms instagram,tiktok,x] [--out ./results/wedding-lens-pack/run-1]
 */
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

function parseArgs(argv) {
  const out = {
    account: '@weddinglens',
    chapter: 'all',
    seed: Number(new Date().toISOString().slice(0, 10).replace(/-/g, '')),
    reelDur: 15,
    slides: 6,
    theme: 'warmPaper',
    platforms: ['instagram', 'tiktok', 'x'],
    outDir: ''
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--account' && v) { out.account = v; i++; }
    else if (k === '--chapter' && v) { out.chapter = v; i++; }
    else if (k === '--seed' && v) { out.seed = parseInt(v, 10) || out.seed; i++; }
    else if (k === '--reel-dur' && v) { out.reelDur = Math.max(4, Math.min(140, Number(v) || 15)); i++; }
    else if (k === '--slides' && v) { out.slides = Math.max(4, Math.min(10, parseInt(v, 10) || 6)); i++; }
    else if (k === '--theme' && v) { out.theme = v; i++; }
    else if (k === '--platforms' && v) { out.platforms = v.split(',').map(x => x.trim().toLowerCase()).filter(Boolean); i++; }
    else if (k === '--out' && v) { out.outDir = v; i++; }
    else if (k === '--help' || k === '-h') {
      console.log('Usage: node social_pipeline.js [--account @weddinglens] [--chapter all|0..5] [--seed 20261214] [--reel-dur 15] [--slides 6] [--theme warmPaper] [--platforms instagram,tiktok,x] [--out ./results/wedding-lens-pack/run]');
      process.exit(0);
    }
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  out.outDir = path.resolve(out.outDir || `./results/wedding-lens-pack/${stamp}`);
  return out;
}

function derivePlatformSeed(baseSeed, platform, account) {
  const digest = crypto.createHash('sha256').update(`${baseSeed}|${platform}|${account}`).digest();
  return (digest.readUInt32BE(0) % 900000) + 10000;
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function waitForPort(port, pathUrl = '/json/list', retries = 40) {
  return new Promise(async (resolve, reject) => {
    for (let i = 0; i < retries; i++) {
      try {
        const body = await new Promise((res, rej) => {
          const req = http.get(`http://127.0.0.1:${port}${pathUrl}`, r => {
            let d = ''; r.on('data', c => d += c); r.on('end', () => res(d));
          });
          req.on('error', rej);
          req.setTimeout(600, () => { req.destroy(); rej(new Error('timeout')); });
        });
        resolve(body);
        return;
      } catch (e) {
        await new Promise(r => setTimeout(r, 250));
      }
    }
    reject(new Error(`Port ${port} did not open`));
  });
}

function createChunkReceiver(port) {
  let activeFd = null;
  let activeTmp = null;
  let activeTarget = null;
  let bytesWritten = 0;

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    const u = new URL(req.url, `http://127.0.0.1:${port}`);
    if (u.pathname === '/write' && req.method === 'POST') {
      const pos = Number(u.searchParams.get('pos') || '0');
      const parts = [];
      req.on('data', c => parts.push(c));
      req.on('end', () => {
        try {
          const buf = Buffer.concat(parts);
          fs.writeSync(activeFd, buf, 0, buf.length, pos);
          bytesWritten = Math.max(bytesWritten, pos + buf.length);
          res.writeHead(200); res.end('ok');
        } catch (e) {
          res.writeHead(500); res.end(String(e));
        }
      });
      return;
    }
    if (u.pathname === '/close' && req.method === 'POST') {
      try {
        fs.fsyncSync(activeFd);
        fs.closeSync(activeFd);
        activeFd = null;
        fs.renameSync(activeTmp, activeTarget);
        res.writeHead(200); res.end('closed');
      } catch (e) {
        res.writeHead(500); res.end(String(e));
      }
      return;
    }
    res.writeHead(404); res.end('not found');
  });

  return {
    server,
    listen: () => new Promise(res => server.listen(port, '127.0.0.1', res)),
    beginFile: (targetPath) => {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      activeTarget = targetPath;
      activeTmp = targetPath + '.part';
      activeFd = fs.openSync(activeTmp, 'w');
      bytesWritten = 0;
    },
    getBytes: () => bytesWritten,
    close: () => {
      try { if (activeFd != null) fs.closeSync(activeFd); } catch (e) {}
      try { server.close(); } catch (e) {}
    }
  };
}

function buildCaption(platform, account, chapter, slideCount, uniqueSeed) {
  const chNote = chapter === 'all' ? 'Full Editorial Story' : `Chapter ${Number(chapter) + 1}`;
  const base = {
    instagram: {
      reelCaption: `Every frame holds a quiet vow. ✨ ${chNote} — curated by ${account}.\n\n#WeddingLens #WeddingReels #CinematicWedding #EditorialWedding #WeddingFilm`,
      carouselCaption: `Swipe left for a seamless cinematic story (${slideCount} continuous frames) → ✨\n${chNote} · ${account}\n\n#WeddingLens #WeddingCarousel #SwipeLeft #WeddingPhotography #EditorialLove`
    },
    tiktok: {
      videoCaption: `Slowing down time for the moments that matter most ✨ ${account} #WeddingLens #WeddingTok #CinematicWedding #WeddingEdit`,
      photoCaption: `Swipe left through the seamless frame story → ✨ ${account} #WeddingLens #PhotoMode #WeddingPhotography #AestheticWedding`
    },
    x: {
      videoCaption: `Cinematic ${chNote} cut by ${account} — rendered natively in-browser with automated color telemetry & smoothstep kinetics. #WeddingLens #WeddingFilm`,
      carouselCaption: `Continuous swipe-left editorial spread (${Math.min(4, slideCount)} seamless frames) by ${account} ✨ #WeddingLens #WeddingPhotography`
    }
  };
  return { ...(base[platform] || base.instagram), uniqueSeed };
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });

  const httpPort = 1875;
  const recvPort = 1876;
  const cdpPort = 9255;

  console.log(`[PIPELINE] Starting Wedding Lens Multi-Platform Pack -> ${opts.outDir}`);
  console.log(`[PIPELINE] Account: ${opts.account} | Platforms: ${opts.platforms.join(', ')} | Reel: ${opts.reelDur}s | Carousel: ${opts.slides} slides (${opts.theme})`);

  const pyServer = cp.spawn('/usr/local/bin/python3', ['local_server.py', String(httpPort)], {
    cwd: __dirname,
    stdio: 'ignore'
  });
  const receiver = createChunkReceiver(recvPort);
  await receiver.listen();

  const chromeProfile = `/tmp/cdp_wedding_lens_${Date.now()}`;
  const chrome = cp.spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${chromeProfile}`,
    '--autoplay-policy=no-user-gesture-required',
    '--no-first-run',
    'about:blank'
  ], { stdio: 'ignore' });

  let ws;
  const cleanup = (code = 0) => {
    try { if (ws) ws.close(); } catch (e) {}
    try { chrome.kill(); } catch (e) {}
    try { pyServer.kill(); } catch (e) {}
    try { receiver.close(); } catch (e) {}
    try { fs.rmSync(chromeProfile, { recursive: true, force: true }); } catch (e) {}
    process.exit(code);
  };

  try {
    await waitForPort(httpPort, '/index.html');
    const cdpListRaw = await waitForPort(cdpPort, '/json/list');
    const list = JSON.parse(cdpListRaw);
    const page = list.find(t => t.type === 'page');
    if (!page) throw new Error('No Chrome CDP page target found');

    ws = new WebSocket(page.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.onmessage = (evt) => {
      const m = JSON.parse(evt.data);
      if (m.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', m.params.exceptionDetails?.text, m.params.exceptionDetails?.exception?.description || '');
      }
      if (m.id && pending.has(m.id)) {
        const { resolve } = pending.get(m.id);
        pending.delete(m.id);
        resolve(m.result);
      }
    };
    await new Promise(r => { ws.onopen = r; });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/index.html` });
    await new Promise(r => setTimeout(r, 3500));

    const evalJS = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r && r.exceptionDetails) {
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'Browser eval error');
      }
      return r?.result?.value;
    };

    const poolInfo = await evalJS(`({ photos: window.state.basePool.length, slides: window.state.images.length, tracks: window.state.playlist.length })`);
    console.log('[PIPELINE] Loaded workspace media:', JSON.stringify(poolInfo));
    if (!poolInfo || poolInfo.photos === 0) {
      throw new Error('No photos loaded from local_manifest.json. Run generate_local_data.py first.');
    }

    const platformSpecs = {
      instagram: {
        videoFile: 'reel-9x16-1080x1920.mp4',
        w: 1080, h: 1920, letterbox: false, durPerSlide: 3.0, videoDurSec: opts.reelDur, bitrateMbps: 8,
        carouselDir: 'carousel-4x5', carouselRatio: '4:5', carouselSlides: opts.slides
      },
      tiktok: {
        videoFile: 'video-9x16-1080x1920.mp4',
        w: 1080, h: 1920, letterbox: false, durPerSlide: 2.5, videoDurSec: opts.reelDur, bitrateMbps: 8,
        carouselDir: 'photo-mode-9x16', carouselRatio: '9:16', carouselSlides: opts.slides
      },
      x: {
        videoFile: 'video-16x9-1280x720.mp4',
        w: 1280, h: 720, letterbox: true, durPerSlide: 3.2, videoDurSec: Math.min(140, opts.reelDur), bitrateMbps: 8,
        carouselDir: 'thread-4x5', carouselRatio: '4:5', carouselSlides: Math.min(4, opts.slides)
      }
    };

    const runManifest = {
      engine: 'Wedding Lens Multi-Platform Pipeline',
      account: opts.account,
      baseSeed: opts.seed,
      chapter: opts.chapter,
      theme: opts.theme,
      createdAt: new Date().toISOString(),
      packDir: opts.outDir,
      platforms: {}
    };

    for (const platform of opts.platforms) {
      const spec = platformSpecs[platform];
      if (!spec) { console.warn(`[PIPELINE] Skipping unknown platform: ${platform}`); continue; }

      const pDir = path.join(opts.outDir, platform);
      const cDir = path.join(pDir, spec.carouselDir);
      fs.mkdirSync(cDir, { recursive: true });

      const uniqueSeed = derivePlatformSeed(opts.seed, platform, opts.account);
      const videoPath = path.join(pDir, spec.videoFile);
      console.log(`\n==> [${platform.toUpperCase()}] Rendering unique video (${spec.w}x${spec.h}, ${spec.videoDurSec}s, seed=${uniqueSeed})...`);

      receiver.beginFile(videoPath);
      const videoRes = await evalJS(`(async () => {
        const $ = id => document.getElementById(id);
        $('w').value = String(${spec.w});
        $('h').value = String(${spec.h});
        $('preset').value = '${spec.w}x${spec.h}';
        if ($('letterbox235')) $('letterbox235').checked = ${spec.letterbox};
        if ($('safeZoneOverlay')) $('safeZoneOverlay').checked = false;
        if ($('dur')) $('dur').value = String(${spec.durPerSlide});
        if ($('quality')) $('quality').value = String(${spec.bitrateMbps});
        window.state.exporting = true;
        window.state.seed = ${uniqueSeed};
        window.state.chapterSeeds = {};
        window.state.musicSeed = ${uniqueSeed};
        window.state.chapterCursorOverride = {};
        // Trigger timeline & canvas rebuild at exact export dimensions (W x H)
        $('w').dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 250));

        window.showSaveFilePicker = async () => ({
          name: ${JSON.stringify(spec.videoFile)},
          createWritable: async () => {
            const stream = Object.create(FileSystemWritableFileStream.prototype);
            stream.write = async (payload) => {
              const data = payload && payload.data ? payload.data : payload;
              const pos = (payload && payload.position != null) ? payload.position : 0;
              const resp = await fetch('http://127.0.0.1:${recvPort}/write?pos=' + pos, { method: 'POST', body: data });
              if (!resp.ok) throw new Error('Disk write failed: ' + resp.status);
            };
            stream.close = async () => {
              const resp = await fetch('http://127.0.0.1:${recvPort}/close', { method: 'POST' });
              if (!resp.ok) throw new Error('Disk close failed: ' + resp.status);
            };
            return stream;
          }
        });

        try {
          const out = await window.exportWebCodecs(${spec.videoDurSec});
          return { ok: true, out, width: window.cv.width, height: window.cv.height };
        } finally {
          window.state.exporting = false;
        }
      })()`);

      if (!videoRes || !videoRes.ok) throw new Error(`${platform} video render failed`);
      const videoSize = fs.statSync(videoPath).size;
      const videoHash = sha256File(videoPath);
      console.log(`    [OK] Video saved: ${spec.videoFile} (${(videoSize / 1048576).toFixed(2)} MB, sha256=${videoHash.slice(0, 12)}...)`);

      console.log(`==> [${platform.toUpperCase()}] Rendering continuous swipe-left carousel (${spec.carouselSlides} slides, ${spec.carouselRatio})...`);
      const carouselRes = await evalJS(`(async () => {
        const res = await window.weddingLensCarousel.sliceToDataUrls({
          ratio: ${JSON.stringify(spec.carouselRatio)},
          count: ${spec.carouselSlides},
          chapter: ${JSON.stringify(opts.chapter)},
          theme: ${JSON.stringify(opts.theme)},
          brand: ${JSON.stringify(opts.account)},
          crossSeam: true,
          seed: ${uniqueSeed + 77}
        });
        return { cfg: res.cfg, slides: res.slides };
      })()`);

      const savedSlides = [];
      for (const sl of carouselRes.slides) {
        const b64 = sl.dataUrl.replace(/^data:image\/\w+;base64,/, '');
        const slPath = path.join(cDir, sl.fileName);
        fs.writeFileSync(slPath, Buffer.from(b64, 'base64'));
        savedSlides.push({
          index: sl.index,
          file: path.join(spec.carouselDir, sl.fileName),
          bytes: fs.statSync(slPath).size,
          sha256: sha256File(slPath)
        });
      }
      console.log(`    [OK] Carousel saved: ${savedSlides.length} seamless JPG slides in ${spec.carouselDir}/`);

      const captions = buildCaption(platform, opts.account, opts.chapter, savedSlides.length, uniqueSeed);
      const postMeta = {
        platform,
        account: opts.account,
        uniqueSeed,
        captions,
        video: {
          file: spec.videoFile,
          width: spec.w,
          height: spec.h,
          durationSec: spec.videoDurSec,
          bytes: videoSize,
          sha256: videoHash
        },
        carousel: {
          dir: spec.carouselDir,
          ratio: spec.carouselRatio,
          slideCount: savedSlides.length,
          slides: savedSlides
        },
        publishStatus: 'pending'
      };
      fs.writeFileSync(path.join(pDir, 'post_meta.json'), JSON.stringify(postMeta, null, 2));
      runManifest.platforms[platform] = postMeta;
    }

    // Verify all platform videos have distinct SHA-256 hashes (unique per platform)
    const hashes = Object.values(runManifest.platforms).map(p => p.video.sha256);
    runManifest.uniquenessVerified = new Set(hashes).size === hashes.length;

    const manifestPath = path.join(opts.outDir, 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(runManifest, null, 2));
    console.log(`\n[DONE] Multi-platform pack complete! Uniqueness verified: ${runManifest.uniquenessVerified}`);
    console.log(`[DONE] Manifest: ${manifestPath}`);
    cleanup(0);
  } catch (err) {
    console.error('[PIPELINE ERROR]', err);
    cleanup(1);
  }
})();
