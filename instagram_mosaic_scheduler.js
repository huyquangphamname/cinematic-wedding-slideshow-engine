#!/usr/bin/env node
/**
 * Wedding Lens — Instagram 3x2 Mosaic Cover & Multi-Day Draft Schedule Pipeline
 *
 * Slices a master photograph into 6 pixel-aligned Instagram 3x2 Profile Grid covers
 * (1080x1920 9:16 Reel covers with seamless 1080x1440 3:4 centered profile grid tiles),
 * renders 6 unique chapter-themed 9:16 Reels via headless Chrome CDP (index.html),
 * and builds a draft posting schedule (2 posts/day across Dec 15, 16, 17, 2026)
 * in exact REVERSE grid order (Bottom-Right -> Top-Left) so the 6 Reels assemble
 * the complete master photo on the Instagram profile grid.
 *
 * Usage:
 *   /usr/local/bin/node --experimental-websocket instagram_mosaic_scheduler.js \
 *     --account @your_account \
 *     --cover "/path/to/master-photo.jpg" \
 *     --dates "2026-12-15,2026-12-16,2026-12-17" \
 *     --times "11:30,19:30" \
 *     --reel-dur 15 \
 *     --out "./results/your_account-mosaic-draft-2026-12-15"
 */
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

function parseArgs(argv) {
  const out = {
    account: '@your_account',
    coverPath: '',
    dates: ['2026-12-15', '2026-12-16', '2026-12-17'],
    times: ['11:30', '19:30'],
    tzOffset: '+07:00',
    reelDur: 15,
    fitMode: 'editorial-blur', // 'editorial-blur' preserves 100% of portrait subject; 'cover' fills edge-to-edge
    coversOnly: false,
    seed: 20261215,
    outDir: ''
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--account' && v) { out.account = v.startsWith('@') ? v : '@' + v; i++; }
    else if (k === '--cover' && v) { out.coverPath = path.resolve(v); i++; }
    else if (k === '--dates' && v) { out.dates = v.split(',').map(x => x.trim()).filter(Boolean); i++; }
    else if (k === '--times' && v) { out.times = v.split(',').map(x => x.trim()).filter(Boolean); i++; }
    else if (k === '--reel-dur' && v) { out.reelDur = Math.max(4, Math.min(90, Number(v) || 15)); i++; }
    else if (k === '--fit' && v) { out.fitMode = v; i++; }
    else if (k === '--covers-only') { out.coversOnly = true; }
    else if (k === '--seed' && v) { out.seed = parseInt(v, 10) || out.seed; i++; }
    else if (k === '--out' && v) { out.outDir = path.resolve(v); i++; }
  }
  if (!out.coverPath || !fs.existsSync(out.coverPath)) {
    console.error('[ERROR] Valid --cover image path is required.');
    process.exit(1);
  }
  const cleanHandle = out.account.replace(/^@/, '');
  out.outDir = out.outDir || path.resolve(`./results/${cleanHandle}-mosaic-draft-${out.dates[0]}`);
  return out;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function deriveSeed(base, key) {
  return (crypto.createHash('sha256').update(`${base}|${key}`).digest().readUInt32BE(0) % 900000) + 10000;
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
  let activeFd = null, activeTmp = null, activeTarget = null;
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
          fs.writeSync(activeFd, Buffer.concat(parts), 0, Buffer.concat(parts).length, pos);
          res.writeHead(200); res.end('ok');
        } catch (e) { res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    if (u.pathname === '/close' && req.method === 'POST') {
      try {
        fs.fsyncSync(activeFd); fs.closeSync(activeFd); activeFd = null;
        fs.renameSync(activeTmp, activeTarget);
        res.writeHead(200); res.end('closed');
      } catch (e) { res.writeHead(500); res.end(String(e)); }
      return;
    }
    res.writeHead(404); res.end('not found');
  });
  return {
    listen: () => new Promise(res => server.listen(port, '127.0.0.1', res)),
    beginFile: (targetPath) => {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      activeTarget = targetPath;
      activeTmp = targetPath + '.part';
      activeFd = fs.openSync(activeTmp, 'w');
    },
    close: () => { try { if (activeFd != null) fs.closeSync(activeFd); } catch (e) {} try { server.close(); } catch (e) {} }
  };
}

function toIcsUtc(isoLocal) {
  const d = new Date(isoLocal);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function buildIcsCalendar(account, slots) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//Wedding Lens//Instagram 3x2 Mosaic Scheduler//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];
  for (const sl of slots) {
    const dtStart = toIcsUtc(sl.scheduledAt);
    const dtEnd = toIcsUtc(new Date(new Date(sl.scheduledAt).getTime() + 15 * 60 * 1000).toISOString());
    lines.push(
      'BEGIN:VEVENT',
      `UID:wedding-lens-${account.replace('@', '')}-post-${sl.postNumber}-${sl.date}@weddinglens`,
      `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:[IG ${account}] Post #${sl.postNumber}/6 · Tile ${sl.tileLabel} (${sl.chapterName})`,
      `DESCRIPTION:Post Reel ${sl.reelFile} with custom cover ${sl.coverFile}.\\nGrid Position: Row ${sl.row + 1}, Col ${sl.col + 1} (${sl.tilePosition}).\\nFolder: ${sl.folderRel}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });
  fs.mkdirSync(path.join(opts.outDir, 'posts'), { recursive: true });

  const CHAPTER_META = [
    { idx: 0, name: 'Chapter 1 · Album Mở Màn', hook: 'Where our forever begins.' },
    { idx: 1, name: 'Chapter 2 · Khởi Đầu Hạnh Phúc', hook: 'Quiet sunlight & gentle promises.' },
    { idx: 2, name: 'Chapter 3 · Gia Đình', hook: 'Surrounded by the love that shaped us.' },
    { idx: 3, name: 'Chapter 4 · Lễ Hôn Phối', hook: 'Two hearts, one timeless vow.' },
    { idx: 4, name: 'Chapter 5 · Tình Yêu Song Hành', hook: 'Every step feels lighter side by side.' },
    { idx: 5, name: 'Chapter 6 · Trăm Năm Hạnh Phúc', hook: 'Today is that one day — 20.12.2026.' }
  ];

  // Reverse grid posting order: Post 1 = Bottom-Right (R2,C3) -> Post 6 = Top-Left (R1,C1)
  const REVERSE_TILES = [
    { row: 1, col: 2, label: 'R2C3', pos: 'Bottom-Right' },
    { row: 1, col: 1, label: 'R2C2', pos: 'Bottom-Center' },
    { row: 1, col: 0, label: 'R2C1', pos: 'Bottom-Left' },
    { row: 0, col: 2, label: 'R1C3', pos: 'Top-Right' },
    { row: 0, col: 1, label: 'R1C2', pos: 'Top-Center' },
    { row: 0, col: 0, label: 'R1C1', pos: 'Top-Left' }
  ];

  const scheduleSlots = [];
  let idx = 0;
  for (const dateStr of opts.dates) {
    for (const timeStr of opts.times) {
      if (idx >= 6) break;
      const tile = REVERSE_TILES[idx];
      const ch = CHAPTER_META[idx];
      const num = idx + 1;
      const timeSlug = timeStr.replace(':', '');
      const folderName = `${String(num).padStart(2, '0')}_${dateStr}_${timeSlug}_${tile.label}`;
      scheduleSlots.push({
        postNumber: num,
        date: dateStr,
        time: timeStr,
        scheduledAt: `${dateStr}T${timeStr}:00${opts.tzOffset}`,
        row: tile.row,
        col: tile.col,
        tileLabel: tile.label,
        tilePosition: tile.pos,
        chapterIdx: ch.idx,
        chapterName: ch.name,
        hook: ch.hook,
        folderName,
        folderRel: `posts/${folderName}`,
        reelFile: `reel_0${num}_${tile.label}_1080x1920.mp4`,
        coverFile: `cover_0${num}_${tile.label}_1080x1920.jpg`,
        gridTileFile: `grid_tile_0${num}_${tile.label}_1080x1440.jpg`,
        uniqueSeed: deriveSeed(opts.seed, `${opts.account}|post${num}|${tile.label}`)
      });
      idx++;
    }
  }

  const httpPort = 1885;
  const recvPort = 1886;
  const cdpPort = 9265;

  console.log(`[MOSAIC] Building 6-Post 3x2 Draft Schedule for ${opts.account}`);
  console.log(`[MOSAIC] Dates: ${opts.dates.join(', ')} (${opts.times.join(' & ')} ${opts.tzOffset}) | Master cover: ${opts.coverPath}`);

  const pyServer = cp.spawn('/usr/local/bin/python3', ['local_server.py', String(httpPort)], { cwd: __dirname, stdio: 'ignore' });
  const receiver = createChunkReceiver(recvPort);
  await receiver.listen();
  const chromeProfile = `/tmp/cdp_your_account_mosaic_${Date.now()}`;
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
    const cdpRaw = await waitForPort(cdpPort, '/json/list');
    const page = JSON.parse(cdpRaw).find(t => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++; pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.onmessage = (evt) => {
      const m = JSON.parse(evt.data);
      if (m.id && pending.has(m.id)) { const { resolve } = pending.get(m.id); pending.delete(m.id); resolve(m.result); }
    };
    await new Promise(r => { ws.onopen = r; });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/index.html` });
    await new Promise(r => setTimeout(r, 3500));

    const evalJS = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r && r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r?.result?.value;
    };

    // STEP 1: Slice master photo into 6 pixel-aligned 3x2 mosaic tiles (3:4 center inside 9:16 Reel cover)
    console.log('\n==> [STEP 1/2] Slicing master cover photo into 6 seamless 3x2 mosaic Reel covers...');
    const coverB64 = fs.readFileSync(opts.coverPath).toString('base64');
    const coverMime = opts.coverPath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    const coverDataUrl = `data:${coverMime};base64,${coverB64}`;

    const mosaicRes = await evalJS(`(async () => {
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = ${JSON.stringify(coverDataUrl)};
      });

      const tileW = 1080, tileH = 1440; // Modern Instagram 3:4 profile grid cell
      const reelW = 1080, reelH = 1920; // Full 9:16 Reel cover (center 1080x1440 = profile grid window)
      const bleed = (reelH - tileH) / 2; // 240px top & bottom bleed
      const masterW = tileW * 3; // 3240
      const masterH = tileH * 2; // 2880
      const extH = masterH + bleed * 2; // 3360 (includes 240px outer top & bottom bleed)

      const extCv = document.createElement('canvas');
      extCv.width = masterW;
      extCv.height = extH;
      const ec = extCv.getContext('2d');
      ec.imageSmoothingEnabled = true;
      ec.imageSmoothingQuality = 'high';

      // Optical blurred full-bleed background across the entire 3240x3360 canvas
      const tiny = document.createElement('canvas');
      tiny.width = 96; tiny.height = 100;
      const tc = tiny.getContext('2d');
      tc.imageSmoothingQuality = 'high';
      const bgScale = Math.max(tiny.width / img.width, tiny.height / img.height);
      const bgW = img.width * bgScale, bgH = img.height * bgScale;
      tc.drawImage(img, (tiny.width - bgW) / 2, (tiny.height - bgH) / 2, bgW, bgH);
      ec.drawImage(tiny, 0, 0, masterW, extH);
      ec.fillStyle = 'rgba(18, 22, 16, 0.26)';
      ec.fillRect(0, 0, masterW, extH);

      const fitMode = ${JSON.stringify(opts.fitMode)};
      if (fitMode === 'cover') {
        // Edge-to-edge cover across 3240x2880
        const sc = Math.max(masterW / img.width, extH / img.height);
        const dw = img.width * sc, dh = img.height * sc;
        const dx = (masterW - dw) / 2;
        const dy = Math.max(extH - dh, Math.min(0, extH * 0.42 - dh * 0.42));
        ec.drawImage(img, dx, dy, dw, dh);
      } else {
        // Editorial blurred-matte preservation: keeps 100% of couple, heads, orchid bouquet & hands uncropped!
        const innerPadY = 56;
        const targetH = masterH - innerPadY * 2;
        const sc = Math.min((masterW * 0.88) / img.width, targetH / img.height);
        const dw = img.width * sc, dh = img.height * sc;
        const dx = (masterW - dw) / 2;
        const dy = bleed + (masterH - dh) / 2;

        // Soft ambient drop shadow behind the film print
        ec.save();
        ec.shadowColor = 'rgba(0, 0, 0, 0.42)';
        ec.shadowBlur = 48;
        ec.shadowOffsetY = 16;
        ec.fillStyle = '#faf6ef';
        ec.fillRect(dx - 16, dy - 16, dw + 32, dh + 32);
        ec.restore();

        ec.drawImage(img, dx, dy, dw, dh);

        // Subtle warm editorial accents positioned cleanly inside Row 1 Left & Row 2 Right (away from 50% horizontal seam)
        ec.save();
        ec.strokeStyle = 'rgba(250, 244, 232, 0.42)';
        ec.lineWidth = 3;
        ec.strokeRect(86, bleed + 86, masterW - 172, masterH - 172);
        ec.fillStyle = 'rgba(255, 250, 242, 0.92)';
        ec.font = 'italic 58px "Pinyon Script", Georgia, serif';
        ec.textAlign = 'center';
        ec.textBaseline = 'middle';
        ec.fillText('20 . 12 . 2026', dx / 2, bleed + masterH * 0.34);
        ec.fillText(${JSON.stringify(opts.account)}, dx + dw + (masterW - dx - dw) / 2, bleed + masterH * 0.68);
        ec.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif';
        ec.fillStyle = 'rgba(255, 245, 230, 0.72)';
        ec.fillText('THE WEDDING STORY', dx / 2, bleed + masterH * 0.385);
        ec.fillText('6-PART REEL SERIES', dx + dw + (masterW - dx - dw) / 2, bleed + masterH * 0.725);
        ec.restore();
      }

      const slots = ${JSON.stringify(scheduleSlots)};
      const tilesOut = [];
      const reelCv = document.createElement('canvas');
      reelCv.width = reelW; reelCv.height = reelH;
      const rc = reelCv.getContext('2d');

      const gridCv = document.createElement('canvas');
      gridCv.width = tileW; gridCv.height = tileH;
      const gc = gridCv.getContext('2d');

      for (const sl of slots) {
        const sx = sl.col * tileW;
        const syGrid = bleed + sl.row * tileH;
        const syReel = sl.row * tileH; // exact 240px bleed above & below tile!

        rc.clearRect(0, 0, reelW, reelH);
        rc.drawImage(extCv, sx, syReel, reelW, reelH, 0, 0, reelW, reelH);

        gc.clearRect(0, 0, tileW, tileH);
        gc.drawImage(extCv, sx, syGrid, tileW, tileH, 0, 0, tileW, tileH);

        tilesOut.push({
          postNumber: sl.postNumber,
          coverUrl: reelCv.toDataURL('image/jpeg', 0.95),
          gridUrl: gridCv.toDataURL('image/jpeg', 0.95)
        });
      }

      // Build annotated visual 3x2 Profile Grid Preview contact sheet (1620x1540)
      const pvW = 1620, pvH = 1580, headerH = 140, gap = 6;
      const pvCv = document.createElement('canvas');
      pvCv.width = pvW; pvCv.height = pvH;
      const pc = pvCv.getContext('2d');
      pc.fillStyle = '#0f0e0d';
      pc.fillRect(0, 0, pvW, pvH);
      pc.fillStyle = '#faf6ef';
      pc.font = '700 34px -apple-system, BlinkMacSystemFont, sans-serif';
      pc.fillText('Instagram Profile Grid Preview (3x2 Mosaic) · ' + ${JSON.stringify(opts.account)}, 40, 58);
      pc.fillStyle = '#cfc5b6';
      pc.font = '400 22px -apple-system, BlinkMacSystemFont, sans-serif';
      pc.fillText('Draft Schedule: Dec 15, 16, 17, 2026 (2 Reels/day · Reverse Posting Order #1 Bottom-Right -> #6 Top-Left)', 40, 102);

      const cellW = Math.floor((pvW - gap * 4) / 3);
      const cellH = Math.floor((pvH - headerH - gap * 3) / 2);
      for (const sl of slots) {
        const x = gap + sl.col * (cellW + gap);
        const y = headerH + gap + sl.row * (cellH + gap);
        pc.drawImage(extCv, sl.col * tileW, bleed + sl.row * tileH, tileW, tileH, x, y, cellW, cellH);
        // Subtle badge showing Post # + schedule
        pc.fillStyle = 'rgba(15, 13, 11, 0.72)';
        pc.fillRect(x + 12, y + 12, 290, 64);
        pc.strokeStyle = 'rgba(255, 224, 150, 0.75)';
        pc.lineWidth = 2;
        pc.strokeRect(x + 12, y + 12, 290, 64);
        pc.fillStyle = '#ffe5a3';
        pc.font = '700 20px -apple-system, BlinkMacSystemFont, sans-serif';
        pc.fillText('POST #' + sl.postNumber + ' (' + sl.tileLabel + ')', x + 24, y + 38);
        pc.fillStyle = '#ffffff';
        pc.font = '500 17px -apple-system, BlinkMacSystemFont, sans-serif';
        pc.fillText(sl.date + ' · ' + sl.time + ' (+07)', x + 24, y + 63);
      }

      return {
        srcDims: { w: img.width, h: img.height },
        previewUrl: pvCv.toDataURL('image/jpeg', 0.92),
        tilesOut
      };
    })()`);

    const previewPath = path.join(opts.outDir, 'mosaic_grid_preview.jpg');
    fs.writeFileSync(previewPath, Buffer.from(mosaicRes.previewUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
    console.log(`    [OK] Saved 3x2 grid visual preview: ${previewPath}`);

    const tilesByPost = new Map(mosaicRes.tilesOut.map(t => [t.postNumber, t]));

    // STEP 2: Render 6 unique 9:16 (1080x1920) Reels (1 per chapter)
    console.log(`\n==> [STEP 2/2] Rendering 6 unique 9:16 (1080x1920) Reels (${opts.reelDur}s each)...`);
    const renderedPosts = [];

    for (const sl of scheduleSlots) {
      const postDir = path.join(opts.outDir, sl.folderRel);
      fs.mkdirSync(postDir, { recursive: true });

      const tileData = tilesByPost.get(sl.postNumber);
      const coverPath = path.join(postDir, sl.coverFile);
      const gridPath = path.join(postDir, sl.gridTileFile);
      fs.writeFileSync(coverPath, Buffer.from(tileData.coverUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
      fs.writeFileSync(gridPath, Buffer.from(tileData.gridUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));

      const reelPath = path.join(postDir, sl.reelFile);
      let vRes = { ok: true, width: 1080, height: 1920 };
      if (opts.coversOnly && fs.existsSync(reelPath) && fs.statSync(reelPath).size > 0) {
        console.log(`  [${sl.postNumber}/6] Updated cover & grid tile (reusing existing ${sl.reelFile})`);
      } else {
        console.log(`  [${sl.postNumber}/6] ${sl.scheduledAt} | ${sl.tileLabel} (${sl.tilePosition}) | ${sl.chapterName} (seed=${sl.uniqueSeed})...`);
        receiver.beginFile(reelPath);

        vRes = await evalJS(`(async () => {
        const $ = id => document.getElementById(id);
        window.state.exporting = true;
        $('w').value = '1080';
        $('h').value = '1920';
        $('preset').value = '1080x1920';
        if ($('letterbox235')) $('letterbox235').checked = false;
        if ($('safeZoneOverlay')) $('safeZoneOverlay').checked = false;
        if ($('dur')) $('dur').value = '2.8';
        if ($('quality')) $('quality').value = '8';
        window.state.seed = ${sl.uniqueSeed};
        window.state.chapterSeeds = {};
        window.state.chapterSeeds[${sl.chapterIdx}] = ${sl.uniqueSeed};
        window.state.musicSeed = ${sl.uniqueSeed};
        window.state.chapterCursorOverride = {};
        $('w').dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 250));

        window.showSaveFilePicker = async () => ({
          name: ${JSON.stringify(sl.reelFile)},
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
          const out = await window.exportWebCodecs(${opts.reelDur});
          return { ok: true, out, width: window.cv.width, height: window.cv.height };
        } finally {
          window.state.exporting = false;
        }
      })()`);
      }

      if (!vRes || !vRes.ok) throw new Error(`Failed rendering Post #${sl.postNumber}`);
      const reelBytes = fs.statSync(reelPath).size;
      const reelHash = sha256File(reelPath);
      console.log(`       [OK] ${sl.reelFile} (${(reelBytes / 1048576).toFixed(2)} MB, ${vRes.width}x${vRes.height}, sha256=${reelHash.slice(0, 12)}...)`);

      const caption = `${sl.hook} ✨\nPart ${sl.postNumber}/6 — ${sl.chapterName}\nView our profile ${opts.account} as the full picture comes together.\n\n#WeddingLens #WeddingReels #CinematicWedding #20122026 #VietnamWedding #EditorialWedding`;
      const postMeta = {
        account: opts.account,
        platform: 'instagram',
        mediaType: 'REELS',
        status: 'draft_scheduled',
        postNumber: sl.postNumber,
        scheduledAt: sl.scheduledAt,
        gridMosaic: {
          gridSize: '3x2',
          row: sl.row + 1,
          col: sl.col + 1,
          tileLabel: sl.tileLabel,
          tilePosition: sl.tilePosition,
          profileCrop: '1080x1440 (3:4 center of 1080x1920 cover)'
        },
        chapter: { idx: sl.chapterIdx, name: sl.chapterName },
        uniqueSeed: sl.uniqueSeed,
        caption,
        files: {
          reel: sl.reelFile,
          cover9x16: sl.coverFile,
          gridTile3x4: sl.gridTileFile
        },
        videoSpecs: {
          width: vRes.width,
          height: vRes.height,
          durationSec: opts.reelDur,
          bytes: reelBytes,
          sha256: reelHash
        },
        coverSha256: sha256File(coverPath)
      };
      fs.writeFileSync(path.join(postDir, 'post_meta.json'), JSON.stringify(postMeta, null, 2));
      renderedPosts.push(postMeta);
    }

    const uniqueHashes = new Set(renderedPosts.map(p => p.videoSpecs.sha256));
    const schedulePlan = {
      pipeline: 'Wedding Lens · Instagram 3x2 Mosaic Draft Scheduler',
      account: opts.account,
      status: 'draft_ready_for_review',
      createdAt: new Date().toISOString(),
      masterCoverSource: opts.coverPath,
      masterCoverFitMode: opts.fitMode,
      mosaicGridPreview: 'mosaic_grid_preview.jpg',
      scheduleWindow: {
        dates: opts.dates,
        postsPerDay: opts.times.length,
        timesLocal: opts.times,
        timezone: opts.tzOffset,
        postingOrderNote: 'Posted in reverse reading order (R2C3 -> R2C2 -> R2C1 -> R1C3 -> R1C2 -> R1C1) so the 6 Reels form the complete 3x2 photo on Instagram.'
      },
      uniquenessVerified: uniqueHashes.size === renderedPosts.length,
      totalPosts: renderedPosts.length,
      posts: renderedPosts
    };

    const planPath = path.join(opts.outDir, 'schedule_plan.json');
    fs.writeFileSync(planPath, JSON.stringify(schedulePlan, null, 2));

    const icsPath = path.join(opts.outDir, `${opts.account.replace('@', '')}_schedule_${opts.dates[0]}_to_${opts.dates[opts.dates.length - 1]}.ics`);
    fs.writeFileSync(icsPath, buildIcsCalendar(opts.account, scheduleSlots));

    console.log(`\n[DONE] 6-Post Draft Schedule Pipeline complete!`);
    console.log(`[DONE] Uniqueness verified (${uniqueHashes.size}/${renderedPosts.length} distinct Reels): ${schedulePlan.uniquenessVerified}`);
    console.log(`[DONE] Plan: ${planPath}`);
    console.log(`[DONE] Calendar (.ics): ${icsPath}`);
    console.log(`[DONE] Grid Preview: ${previewPath}`);
    cleanup(0);
  } catch (err) {
    console.error('[MOSAIC ERROR]', err);
    cleanup(1);
  }
})();
