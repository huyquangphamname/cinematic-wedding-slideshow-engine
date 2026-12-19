#!/usr/bin/env node
/**
 * Wedding Lens — 6-Chapter Continuous Swipe-Left Mosaic Carousel Builder (4:5, 1080x1350)
 *
 * Builds 6 curated 10-slide Instagram Photo Carousels (60 slides total):
 *   - Slide #1 (1080x1350, 4:5): Pixel-aligned 3x2 Wedding Invitation Mosaic tile
 *     (3104x2700 master = 3036x2700 visible 3:4 profile grid + 34px L/R bleed)
 *     so Instagram's 4:5 -> 3:4 profile grid crop assembles one seamless 3x2 invitation!
 *   - Slides #2..#10 (9 slides = ONE unbroken 9720x1350 Continuous Swipe-Left Panorama!):
 *     * 100% UNCROPPED natural aspect ratio on EVERY photo (zero heads, hands, veils, or
 *       album spread edges ever cropped!).
 *     * Flowing cross-seam editorial gallery layout where photos glide continuously across
 *       slide boundaries with face-safe seam avoidance (never bisecting faces!).
 *     * Smoothly cross-faded optical bokeh backdrop & unbroken champagne horizon ribbon
 *       spanning continuously from Slide #2's left edge through Slide #10's right edge
 *       (with seamless edge-to-edge tone wrap for an infinite continuous scroll feel).
 *     * Minimal @your_account · @partner_account typography (zero headings or subtitle clutter).
 */
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

function parseArgs(argv) {
  const out = {
    planPath: path.resolve(__dirname, 'results/your_account-mosaic-draft-2026-12-15/schedule_plan.json'),
    manifestPath: path.resolve(__dirname, 'local_manifest.json'),
    coverPath: path.resolve(__dirname, 'results/your_account-mosaic-draft-2026-12-15/Wedding_invitation_moisac_grid.png'),
    account: '@your_account',
    partner: '@partner_account',
    slidesPerPost: 10 // Slide #1 = Mosaic Cover, Slides #2..#10 = 9-slide continuous panorama
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--plan' && v) { out.planPath = path.resolve(v); i++; }
    else if (k === '--manifest' && v) { out.manifestPath = path.resolve(v); i++; }
    else if (k === '--cover' && v) { out.coverPath = path.resolve(v); i++; }
    else if (k === '--account' && v) { out.account = v.startsWith('@') ? v : '@' + v; i++; }
    else if (k === '--partner' && v) { out.partner = v.startsWith('@') ? v : '@' + v; i++; }
    else if (k === '--slides' && v) { out.slidesPerPost = Math.max(4, Math.min(10, parseInt(v, 10) || 10)); i++; }
  }
  return out;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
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
      } catch {
        await new Promise(r => setTimeout(r, 250));
      }
    }
    reject(new Error(`Port ${port} did not open`));
  });
}

function findPostFolder(planDir, post) {
  const postsRoot = path.join(planDir, 'posts');
  const prefix = `${String(post.postNumber).padStart(2, '0')}_`;
  const match = fs.readdirSync(postsRoot).find(d => d.startsWith(prefix));
  if (!match) throw new Error(`Folder for post #${post.postNumber} not found in ${postsRoot}`);
  return { folderName: match, fullDir: path.join(postsRoot, match) };
}

function evenlyPick(list, count) {
  if (list.length <= count) return list.slice();
  const out = [];
  const step = (list.length - 1) / Math.max(1, count - 1);
  const used = new Set();
  for (let i = 0; i < count; i++) {
    let idx = Math.round(i * step);
    while (used.has(idx) && idx + 1 < list.length) idx++;
    used.add(idx);
    out.push(list[idx]);
  }
  return out;
}

/**
 * Selects strictly disjoint, aspect-aware batches of photos per chapter so the
 * continuous 9720x1350 panorama has rich visual pacing with ZERO repeated photos.
 */
function selectChapterPhotos(manifest) {
  const all = (manifest.photos || []).filter(p => p.path && fs.existsSync(path.resolve(__dirname, p.path)));
  const byCh = new Map();
  for (let c = 0; c < 6; c++) {
    byCh.set(c, all.filter(p => p.chapterIdx === c));
  }

  // Strictly disjoint split for ch2 & ch6 when sharing 04. Pre-wedding folder
  const ch2All = byCh.get(1) || [];
  const ch6All = byCh.get(5) || [];
  const ch2Paths = new Set(ch2All.map(p => p.path));
  if (ch6All.some(p => ch2Paths.has(p.path)) && ch2All.length >= 20) {
    const finaleNames = new Set(['ric_4241.jpg', 'ric_4834.jpg', 'ric_4248.jpg', 'ac1.jpg', 'ac2.jpg']);
    const ch6Pref = ch2All.filter(p => finaleNames.has(p.name.toLowerCase()));
    const ch6PrefSet = new Set(ch6Pref.map(p => p.path));
    const rem = ch2All.filter(p => !ch6PrefSet.has(p.path));
    const mid = Math.ceil(rem.length / 2);
    byCh.set(1, rem.slice(0, mid));
    byCh.set(5, [...rem.slice(mid), ...ch6Pref]);
  }

  // Target photo counts tuned to natural aspect widths across a 9720px continuous strip:
  // Wide spreads (~1200-1300px each) need 7 photos; mixed chapters need 9; pure portraits (~740px each) need 11.
  const targetByCh = { 0: 7, 1: 11, 2: 9, 3: 9, 4: 11, 5: 11 };

  const globalUsed = new Set();
  const selections = new Map();

  for (let c = 0; c < 6; c++) {
    const target = targetByCh[c] || 9;
    const rawPool = (byCh.get(c) || []).filter(p => !globalUsed.has(p.path) && !globalUsed.has(p.name.toLowerCase()));
    let picked = [];

    if (c === 0) {
      // Chapter 1: Album spreads in book order (Bià + evenly spaced double-page spreads)
      const sorted = rawPool.slice().sort((a, b) => {
        if (/bi[aà]/i.test(a.name)) return -1;
        if (/bi[aà]/i.test(b.name)) return 1;
        return a.name.localeCompare(b.name, undefined, { numeric: true });
      });
      picked = evenlyPick(sorted, target);
    } else if (c === 2) {
      // Chapter 3 (Gia Đình): rich family + hero + detail mix, alternating wide & portrait
      const fams = rawPool.filter(p => p.category === 'family');
      const heroes = rawPool.filter(p => p.category === 'hero');
      const details = rawPool.filter(p => p.category === 'detail');
      const famPick = evenlyPick(fams, Math.min(fams.length, 6));
      const heroPick = evenlyPick(heroes, Math.min(heroes.length, 2));
      const detPick = evenlyPick(details, Math.min(details.length, 1));
      picked = [heroPick[0], ...famPick.slice(0, 3), heroPick[1], ...famPick.slice(3), ...detPick].filter(Boolean);
    } else if (c === 5) {
      // Chapter 6 (Trăm Năm Hạnh Phúc): build up to finale anchors at the end
      const endAnchors = rawPool.filter(p => p.pinRole === 'end_hero' || /^(ac1|ac2|ric_4241|ric_4834)\./i.test(p.name));
      const endSet = new Set(endAnchors.map(p => p.path));
      const others = rawPool.filter(p => !endSet.has(p.path));
      const chosenAnchors = endAnchors.slice(0, Math.min(3, target));
      const chosenOthers = evenlyPick(others, target - chosenAnchors.length);
      picked = [...chosenOthers, ...chosenAnchors];
    } else {
      const heroes = rawPool.filter(p => p.category === 'hero');
      const fams = rawPool.filter(p => p.category === 'family');
      const details = rawPool.filter(p => p.category === 'detail');
      const hCount = Math.min(heroes.length, Math.ceil(target * 0.65));
      const dCount = Math.min(details.length, 1);
      const fCount = Math.min(fams.length, Math.max(0, target - hCount - dCount));
      const hList = evenlyPick(heroes, hCount);
      const fList = evenlyPick(fams, fCount);
      const dList = evenlyPick(details, dCount);
      // Interleave gracefully
      const merged = [];
      const maxLen = Math.max(hList.length, fList.length);
      for (let i = 0; i < maxLen; i++) {
        if (hList[i]) merged.push(hList[i]);
        if (fList[i]) merged.push(fList[i]);
      }
      if (dList[0]) merged.splice(Math.floor(merged.length / 2), 0, dList[0]);
      picked = merged;
      if (picked.length < target) {
        const usedSet = new Set(picked.map(x => x.path));
        for (const p of rawPool) {
          if (!usedSet.has(p.path)) { picked.push(p); usedSet.add(p.path); }
          if (picked.length >= target) break;
        }
      }
    }

    picked = picked.slice(0, target);
    for (const p of picked) {
      globalUsed.add(p.path);
      globalUsed.add(p.name.toLowerCase());
    }
    selections.set(c, picked);
  }
  return selections;
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.planPath)) throw new Error(`Missing plan: ${opts.planPath}`);
  if (!fs.existsSync(opts.manifestPath)) throw new Error(`Missing manifest: ${opts.manifestPath}`);
  if (!fs.existsSync(opts.coverPath)) throw new Error(`Missing cover image: ${opts.coverPath}`);

  const planDir = path.dirname(opts.planPath);
  const plan = JSON.parse(fs.readFileSync(opts.planPath, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(opts.manifestPath, 'utf8'));
  const panoSlidesCount = opts.slidesPerPost - 1; // 9 slides = 9720x1350 continuous gallery
  const selections = selectChapterPhotos(manifest);

  for (let c = 0; c < 6; c++) {
    const arr = selections.get(c) || [];
    console.log(`[SELECT] Chapter ${c + 1}: ${arr.length} unique uncropped photos -> ${arr.map(x => x.name).join(', ')}`);
  }

  const httpPort = 1893;
  const cdpPort = 9283;
  const pyServer = cp.spawn('/usr/bin/python3', ['local_server.py', String(httpPort)], { cwd: __dirname, stdio: 'ignore' });
  const chromeProfile = `/tmp/cdp_continuous_carousels_${Date.now()}`;
  const chrome = cp.spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${chromeProfile}`,
    '--no-first-run',
    'about:blank'
  ], { stdio: 'ignore' });

  let ws;
  const cleanup = (code = 0) => {
    try { if (ws) ws.close(); } catch {}
    try { chrome.kill(); } catch {}
    try { pyServer.kill(); } catch {}
    try { fs.rmSync(chromeProfile, { recursive: true, force: true }); } catch {}
    process.exit(code);
  };

  try {
    await waitForPort(httpPort, '/local_manifest.json');
    const cdpRaw = await waitForPort(cdpPort, '/json/list');
    const page = JSON.parse(cdpRaw).find(t => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.onmessage = evt => {
      const m = JSON.parse(evt.data);
      if (m.id && pending.has(m.id)) {
        const { resolve } = pending.get(m.id);
        pending.delete(m.id);
        resolve(m.result);
      }
    };
    await new Promise(r => { ws.onopen = r; });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    await new Promise(r => setTimeout(r, 800));

    const evalJS = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r && r.exceptionDetails) {
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      }
      return r?.result?.value;
    };

    // STEP 1: Render 6 pixel-aligned 4:5 (1080x1350) 3x2 Invitation Mosaic Cover Slides (Slide #1)
    console.log('\n==> [STEP 1/2] Rendering 6 seamless 4:5 (1080x1350) 3x2 Invitation Mosaic Cover Slides...');
    const coverDataUrl = `data:image/png;base64,${fs.readFileSync(opts.coverPath).toString('base64')}`;
    const cleanBgPath = '<YOUR_LOCAL_PATH>';
    const bgDataUrl = fs.existsSync(cleanBgPath)
      ? `data:image/jpeg;base64,${fs.readFileSync(cleanBgPath).toString('base64')}`
      : coverDataUrl;

    const slotsForCanvas = plan.posts.map(p => ({
      postNumber: p.postNumber,
      row: p.gridMosaic.row - 1,
      col: p.gridMosaic.col - 1,
      tileLabel: p.gridMosaic.tileLabel,
      date: (p.scheduledAt || '').slice(0, 10),
      time: (p.scheduledAt || '').slice(11, 16)
    }));

    const mosaicRes = await evalJS(`(async () => {
      const loadImg = src => new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error('Image load failed'));
        im.src = src;
      });
      const img = await loadImg(${JSON.stringify(coverDataUrl)});
      const bgImg = await loadImg(${JSON.stringify(bgDataUrl)});

      const cardW = 1080, cardH = 1350;
      const visW = 1012, visH = 1350;
      const bleedX = (cardW - visW) / 2; // 34px
      const gridW = visW * 3;            // 3036
      const gridH = visH * 2;            // 2700
      const masterW = gridW + bleedX * 2;// 3104
      const masterH = gridH;             // 2700

      const cv = document.createElement('canvas');
      cv.width = masterW; cv.height = masterH;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';

      const tiny = document.createElement('canvas');
      tiny.width = 64; tiny.height = 56;
      const tc = tiny.getContext('2d');
      tc.imageSmoothingQuality = 'high';
      const bsc = Math.max(tiny.width / bgImg.width, tiny.height / bgImg.height);
      const bw = bgImg.width * bsc, bh = bgImg.height * bsc;
      tc.drawImage(bgImg, (tiny.width - bw) / 2, (tiny.height - bh) / 2, bw, bh);
      c.drawImage(tiny, 0, 0, masterW, masterH);
      c.fillStyle = 'rgba(22, 25, 17, 0.42)';
      c.fillRect(0, 0, masterW, masterH);

      const padY = 44;
      const targetH = gridH - padY * 2;
      const sc = Math.min((gridW * 0.88) / img.width, targetH / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      const dx = bleedX + (gridW - dw) / 2;
      const dy = (gridH - dh) / 2;

      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.52)';
      c.shadowBlur = 54;
      c.shadowOffsetY = 16;
      c.fillStyle = '#2b2d21';
      c.fillRect(dx, dy, dw, dh);
      c.restore();

      c.drawImage(img, dx, dy, dw, dh);

      c.save();
      c.strokeStyle = 'rgba(246, 238, 222, 0.24)';
      c.lineWidth = 2;
      c.strokeRect(dx, dy, dw, dh);

      c.fillStyle = 'rgba(255, 250, 240, 0.90)';
      c.shadowColor = 'rgba(0, 0, 0, 0.48)';
      c.shadowBlur = 14;
      c.font = 'italic 40px Georgia, "Times New Roman", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const leftMarginCenter = bleedX + (dx - bleedX) / 2;
      const rightMarginCenter = (dx + dw) + (bleedX + gridW - (dx + dw)) / 2;
      c.fillText(${JSON.stringify(opts.account)}, leftMarginCenter, gridH * 0.34);
      c.fillText(${JSON.stringify(opts.partner)}, rightMarginCenter, gridH * 0.68);
      c.restore();

      const slots = ${JSON.stringify(slotsForCanvas)};
      const tilesOut = [];
      const cardCv = document.createElement('canvas');
      cardCv.width = cardW; cardCv.height = cardH;
      const cc = cardCv.getContext('2d');

      const gridCv = document.createElement('canvas');
      gridCv.width = visW; gridCv.height = visH;
      const gc = gridCv.getContext('2d');

      for (const sl of slots) {
        const sxCard = sl.col * visW;
        const sxVis = bleedX + sl.col * visW;
        const sy = sl.row * visH;
        cc.clearRect(0, 0, cardW, cardH);
        cc.drawImage(cv, sxCard, sy, cardW, cardH, 0, 0, cardW, cardH);
        gc.clearRect(0, 0, visW, visH);
        gc.drawImage(cv, sxVis, sy, visW, visH, 0, 0, visW, visH);
        tilesOut.push({
          postNumber: sl.postNumber,
          slide1Url: cardCv.toDataURL('image/jpeg', 0.93),
          gridUrl: gridCv.toDataURL('image/jpeg', 0.92)
        });
      }

      const pvW = 1620, pvH = 1580, headerH = 140, gap = 6;
      const pvCv = document.createElement('canvas');
      pvCv.width = pvW; pvCv.height = pvH;
      const pc = pvCv.getContext('2d');
      pc.fillStyle = '#0f0e0d';
      pc.fillRect(0, 0, pvW, pvH);
      pc.fillStyle = '#faf6ef';
      pc.font = '700 31px -apple-system, BlinkMacSystemFont, sans-serif';
      pc.fillText('Instagram 3x2 Mosaic · Continuous Swipe-Left Carousels · ' + ${JSON.stringify(opts.account)} + ' & ' + ${JSON.stringify(opts.partner)}, 40, 56);
      pc.fillStyle = '#cfc5b6';
      pc.font = '400 20px -apple-system, BlinkMacSystemFont, sans-serif';
      pc.fillText('Dec 19-20, 2026 (10:00, 14:30, 19:30 +07) · Slide #1 = 3x2 Mosaic · Slides #2-#10 = 100% Uncropped Continuous Gallery', 40, 100);

      const cellW = Math.floor((pvW - gap * 4) / 3);
      const cellH = Math.floor((pvH - headerH - gap * 3) / 2);
      for (const sl of slots) {
        const x = gap + sl.col * (cellW + gap);
        const y = headerH + gap + sl.row * (cellH + gap);
        pc.drawImage(cv, bleedX + sl.col * visW, sl.row * visH, visW, visH, x, y, cellW, cellH);
        pc.fillStyle = 'rgba(15, 13, 11, 0.74)';
        pc.fillRect(x + 12, y + 12, 316, 64);
        pc.strokeStyle = 'rgba(255, 224, 150, 0.78)';
        pc.lineWidth = 2;
        pc.strokeRect(x + 12, y + 12, 316, 64);
        pc.fillStyle = '#ffe5a3';
        pc.font = '700 19px -apple-system, BlinkMacSystemFont, sans-serif';
        pc.fillText('POST #' + sl.postNumber + ' (' + sl.tileLabel + ') · 10 SLIDES', x + 22, y + 37);
        pc.fillStyle = '#ffffff';
        pc.font = '500 16px -apple-system, BlinkMacSystemFont, sans-serif';
        pc.fillText(sl.date + ' · ' + sl.time + ' (+07)', x + 22, y + 62);
      }
      return { previewUrl: pvCv.toDataURL('image/jpeg', 0.92), tilesOut };
    })()`);

    const previewPath = path.join(planDir, 'mosaic_grid_preview.jpg');
    fs.writeFileSync(previewPath, Buffer.from(mosaicRes.previewUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
    const tilesByPost = new Map(mosaicRes.tilesOut.map(t => [t.postNumber, t]));
    console.log(`[OK] Saved 3x2 profile grid preview: ${previewPath}`);

    // STEP 2: Render 6 seamless 9720x1350 Continuous Swipe-Left Panoramas (Slides #2..#10)
    console.log('\n==> [STEP 2/2] Rendering 6 Continuous Swipe-Left 9720x1350 Panoramas (100% Uncropped Natural Framing)...');
    const panoThumbDataUrls = [];

    for (const post of plan.posts) {
      const { folderName, fullDir } = findPostFolder(planDir, post);
      const carouselDir = path.join(fullDir, 'carousel');
      fs.mkdirSync(carouselDir, { recursive: true });
      for (const f of fs.readdirSync(carouselDir)) {
        if (f.endsWith('.jpg')) fs.unlinkSync(path.join(carouselDir, f));
      }

      const tileData = tilesByPost.get(post.postNumber);
      const slide1File = `slide_01_${post.gridMosaic.tileLabel}_4x5.jpg`;
      const slide1Path = path.join(carouselDir, slide1File);
      fs.writeFileSync(slide1Path, Buffer.from(tileData.slide1Url.replace(/^data:image\/\w+;base64,/, ''), 'base64'));

      const gridTileFile = `grid_tile_0${post.postNumber}_${post.gridMosaic.tileLabel}_1012x1350.jpg`;
      fs.writeFileSync(path.join(fullDir, gridTileFile), Buffer.from(tileData.gridUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));

      const chIdx = post.chapter.idx;
      const chPhotos = selections.get(chIdx) || [];
      const photoDescriptors = chPhotos.map(p => ({
        path: p.path,
        name: p.name,
        category: p.category || 'hero',
        focalX: p.focalX != null ? p.focalX : 0.5,
        focalY: p.focalY != null ? p.focalY : 0.35,
        filterStr: 'none', // 100% unmodified original studio sRGB colors (zero warmFilter/sepia/desaturation!)
        url: `http://127.0.0.1:${httpPort}/${p.path.split('/').map(encodeURIComponent).join('/')}`
      }));

      const panoRes = await evalJS(`(async () => {
        const items = ${JSON.stringify(photoDescriptors)};
        const cardW = 1080, cardH = 1350;
        const slideCount = ${panoSlidesCount}; // 9 continuous slides
        const totalW = cardW * slideCount;     // 9720px seamless panorama
        const isAlbumCh = ${JSON.stringify(chIdx === 0)};

        const loaded = [];
        for (const it of items) {
          const im = await new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = () => rej(new Error('Failed loading ' + it.url));
            img.src = it.url;
          });
          const nw = im.naturalWidth || im.width;
          const nh = im.naturalHeight || im.height;
          loaded.push({ ...it, im, nw, nh, ar: nw / Math.max(1, nh) });
        }

        // Compute 100% UNCROPPED natural aspect sizes for every photo card on the 9720x1350 wall!
        // Safe vertical band: y in [70 .. 1190] (height <= 1120px) so bottom ribbon & signature stay clean.
        const maxBandTop = 68;
        const maxBandBot = 1196;
        const maxBandH = maxBandBot - maxBandTop; // 1128px

        const rawCards = loaded.map((p, idx) => {
          let targetH, targetW;
          if (isAlbumCh || p.ar >= 1.25) {
            // Wide landscape or Chapter 1 album spread: grand cross-seam horizontal spread!
            targetW = isAlbumCh ? 1230 : 1180;
            targetH = targetW / p.ar;
            if (targetH > 940) { targetH = 940; targetW = targetH * p.ar; }
          } else {
            // Portrait photo (e.g. 2:3): 100% UNCROPPED full natural portrait — ZERO head/hand cutoff!
            // Alternate slight gallery heights (1060 / 985 / 1030) for organic editorial movement
            const heights = [1060, 990, 1040, 1000];
            targetH = heights[idx % heights.length];
            targetW = targetH * p.ar;
          }
          return { p, w: targetW, h: targetH, idx };
        });

        // Scale uniformly if sum of widths + comfortable gaps doesn't match the 9720px seamless span!
        // Include subtle wrap-around half-gap at x=0 and x=totalW (plus soft infinite edge bleed!)
        const minGap = isAlbumCh ? 140 : 120;
        const sumW = rawCards.reduce((acc, c) => acc + c.w, 0);
        const availForPhotos = totalW - minGap * rawCards.length;
        const globalScale = Math.min(1.06, Math.max(0.76, availForPhotos / Math.max(1, sumW)));

        const cards = rawCards.map((c, idx) => {
          const w = Math.round(c.w * globalScale);
          const h = Math.round(c.h * globalScale);
          // Organic vertical stagger inside safe band [68..1196]
          const slack = Math.max(0, maxBandH - h);
          const wave = [0.22, 0.72, 0.38, 0.78, 0.28, 0.65][idx % 6];
          const y = Math.round(maxBandTop + slack * wave);
          return { ...c, w, h, y, x: 0 };
        });

        // Distribute horizontally across [0 .. totalW] with equal rhythm so photos naturally cross slide seams
        const finalSumW = cards.reduce((acc, c) => acc + c.w, 0);
        const gap = Math.max(72, (totalW - finalSumW) / cards.length);
        // Start with a subtle continuous bleed offset so Slide #2 enters smoothly from the left edge!
        let cursorX = gap * 0.45;
        for (let i = 0; i < cards.length; i++) {
          cards[i].x = Math.round(cursorX);
          cursorX += cards[i].w + gap;
        }

        // Face-safe seam nudge: ensure NO slide seam (k * 1080) slices near a portrait face center!
        for (let i = 0; i < cards.length; i++) {
          const c = cards[i];
          if (c.p.ar < 1.15) {
            const faceX = c.x + c.w * c.p.focalX;
            const nearestSeam = Math.round(faceX / cardW) * cardW;
            if (nearestSeam > 0 && nearestSeam < totalW && Math.abs(faceX - nearestSeam) < 115) {
              const prevRight = i > 0 ? (cards[i - 1].x + cards[i - 1].w + 48) : 24;
              const nextLeft = i + 1 < cards.length ? (cards[i + 1].x - 48) : (totalW - 24);
              const shiftRight = (nearestSeam + 125) - faceX;
              const shiftLeft = (nearestSeam - 125) - faceX;
              if (c.x + shiftRight + c.w <= nextLeft && Math.abs(shiftRight) <= Math.abs(shiftLeft)) {
                c.x = Math.round(c.x + shiftRight);
              } else if (c.x + shiftLeft >= prevRight) {
                c.x = Math.round(c.x + shiftLeft);
              } else if (c.x + shiftRight + c.w <= nextLeft) {
                c.x = Math.round(c.x + shiftRight);
              }
            }
          }
        }

        // Render the unbroken 9720x1350 panorama canvas
        const cv = document.createElement('canvas');
        cv.width = totalW; cv.height = cardH;
        const ctx = cv.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // 1. Crisp Warm Gallery White (#FAF8F5) luxury editorial lookbook wall across all 9720px!
        //    Zero muddy dark/grey bokeh smears; subtle archival cotton-paper vertical tone gradient
        //    that stays 100% uniform horizontally across every Instagram swipe seam.
        const wallGrad = ctx.createLinearGradient(0, 0, 0, cardH);
        wallGrad.addColorStop(0, '#FCFBF9');
        wallGrad.addColorStop(0.55, '#FAF8F5');
        wallGrad.addColorStop(1, '#F4F0E8');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, totalW, cardH);

        // 2. Infinite-scroll editorial photo cards: 100% UNCROPPED & 100% UNMODIFIED ORIGINAL COLORS!
        const drawUncroppedCard = (card, drawX, extraAlpha = 1) => {
          const { p, w, h, y } = card;
          ctx.save();
          ctx.globalAlpha = extraAlpha;
          // Soft airy museum-print elevation shadow on Warm Gallery White
          ctx.shadowColor = 'rgba(42, 36, 28, 0.16)';
          ctx.shadowBlur = 34;
          ctx.shadowOffsetY = 12;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(drawX, y, w, h);
          ctx.restore();

          // 100% UNCROPPED, 100% TRUE-COLOR drawImage (filter = 'none' — exact studio Photoshop sRGB!)
          ctx.save();
          ctx.globalAlpha = extraAlpha;
          ctx.filter = 'none';
          ctx.drawImage(p.im, 0, 0, p.nw, p.nh, drawX, y, w, h);
          // Delicate museum hairline border so white-margin album spreads stay crisply defined
          ctx.strokeStyle = 'rgba(120, 108, 92, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(drawX, y, w, h);
          ctx.restore();
        };

        // Wrap-around continuous edge echoes on the far left & far right edges
        const lastCard = cards[cards.length - 1];
        const firstCard = cards[0];
        if (lastCard.x + lastCard.w > totalW - 220) {
          drawUncroppedCard(lastCard, lastCard.x - totalW, 1.0);
        }
        if (firstCard.x < 220) {
          drawUncroppedCard(firstCard, firstCard.x + totalW, 1.0);
        }

        // Draw all primary 100% uncropped true-color editorial prints along the continuous wall
        for (const card of cards) {
          drawUncroppedCard(card, card.x, 1.0);
        }

        // 3. Unbroken continuous champagne-taupe horizon ribbon spanning x=0..9720 (edge-to-edge infinite line!)
        const ribbonY = 1252;
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 132, 110, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, ribbonY);
        ctx.lineTo(totalW, ribbonY);
        ctx.stroke();

        // Whisper-quiet minimal signature per slide on Warm Gallery White (zero title/heading clutter)
        for (let k = 0; k < slideCount; k++) {
          const sx = k * cardW;
          const slideNum = k + 2;
          if (k > 0) {
            ctx.fillStyle = 'rgba(148, 132, 110, 0.56)';
            ctx.beginPath();
            ctx.arc(sx, ribbonY, 3.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(58, 52, 45, 0.84)';
          ctx.font = 'italic 22px Georgia, "Times New Roman", serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(${JSON.stringify(`${opts.account} · ${opts.partner}`)}, sx + 44, ribbonY + 22);

          ctx.fillStyle = 'rgba(92, 84, 74, 0.64)';
          ctx.font = '500 18px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(String(slideNum).padStart(2, '0') + ' / ' + String(${opts.slidesPerPost}).padStart(2, '0'), sx + cardW - 44, ribbonY + 24);
        }
        ctx.restore();

        // 4. Slice the unbroken 9720x1350 panorama into 9 razor-sharp 1080x1350 (4:5) slides!
        const sliceCv = document.createElement('canvas');
        sliceCv.width = cardW; sliceCv.height = cardH;
        const scCtx = sliceCv.getContext('2d');
        const slidesOut = [];
        for (let k = 0; k < slideCount; k++) {
          scCtx.clearRect(0, 0, cardW, cardH);
          scCtx.drawImage(cv, k * cardW, 0, cardW, cardH, 0, 0, cardW, cardH);
          slidesOut.push({
            index: k + 2,
            dataUrl: sliceCv.toDataURL('image/jpeg', 0.94)
          });
        }

        // Mini horizontal panorama preview thumbnail for QA contact sheet (1620 x 225)
        const pvStrip = document.createElement('canvas');
        pvStrip.width = 1620; pvStrip.height = 225;
        const psc = pvStrip.getContext('2d');
        psc.drawImage(cv, 0, 0, totalW, cardH, 0, 0, 1620, 225);
        // Subtle dashed slide-cut guide lines on preview only
        psc.strokeStyle = 'rgba(130, 110, 82, 0.55)';
        psc.lineWidth = 1;
        psc.setLineDash([4, 4]);
        for (let k = 1; k < slideCount; k++) {
          const gx = Math.round((k * 1620) / slideCount);
          psc.beginPath(); psc.moveTo(gx, 0); psc.lineTo(gx, 225); psc.stroke();
        }

        return {
          slidesOut,
          panoPreviewUrl: pvStrip.toDataURL('image/jpeg', 0.88),
          cardsMeta: cards.map(c => ({
            sourcePhoto: c.p.path,
            category: c.p.category,
            dims: c.w + 'x' + c.h,
            naturalDims: c.p.nw + 'x' + c.p.nh,
            xRange: [c.x, c.x + c.w],
            crossesSeam: Math.floor(c.x / cardW) !== Math.floor((c.x + c.w - 1) / cardW)
          }))
        };
      })()`);

      const slideFiles = [slide1File];
      const slideMeta = [{
        index: 1,
        file: slide1File,
        role: 'mosaic_cover',
        sourcePhoto: path.basename(opts.coverPath),
        bytes: fs.statSync(slide1Path).size,
        sha256: sha256File(slide1Path)
      }];

      for (const sl of panoRes.slidesOut) {
        const slideFile = `slide_${String(sl.index).padStart(2, '0')}_4x5.jpg`;
        const slidePath = path.join(carouselDir, slideFile);
        fs.writeFileSync(slidePath, Buffer.from(sl.dataUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
        slideFiles.push(slideFile);
        slideMeta.push({
          index: sl.index,
          file: slideFile,
          role: 'continuous_panorama_slice',
          layout: '100pct-uncropped-continuous-scroll',
          bytes: fs.statSync(slidePath).size,
          sha256: sha256File(slidePath)
        });
      }

      panoThumbDataUrls.push({
        postNumber: post.postNumber,
        tileLabel: post.gridMosaic.tileLabel,
        chapterName: post.chapter.name,
        scheduledAt: post.scheduledAt,
        photoCount: panoRes.cardsMeta.length,
        crossSeamCount: panoRes.cardsMeta.filter(m => m.crossesSeam).length,
        slide1Url: tileData.slide1Url,
        panoUrl: panoRes.panoPreviewUrl
      });

      const totalCarouselBytes = slideMeta.reduce((acc, s) => acc + s.bytes, 0);
      post.mediaType = 'CAROUSEL';
      post.gridMosaic.profileCrop = '1012x1350 (3:4 center of 1080x1350 4:5 Slide #1)';
      post.files = {
        carouselDir: 'carousel',
        slides: slideFiles,
        cover4x5: slide1File,
        gridTile3x4: gridTileFile
      };
      post.carouselSpecs = {
        width: 1080,
        height: 1350,
        ratio: '4:5',
        slideCount: slideFiles.length,
        style: 'continuous-infinite-swipe-left-uncropped',
        panoramaCanvas: `${panoSlidesCount * 1080}x1350`,
        totalBytes: totalCarouselBytes,
        featuredPhotos: panoRes.cardsMeta,
        slides: slideMeta
      };
      delete post.videoSpecs;
      post.coverSha256 = slideMeta[0].sha256;

      fs.writeFileSync(path.join(fullDir, 'post_meta.json'), JSON.stringify(post, null, 2));
      const crossCnt = panoRes.cardsMeta.filter(m => m.crossesSeam).length;
      console.log(`[OK] Post #${post.postNumber} (${post.gridMosaic.tileLabel} · ${post.chapter.name}): 10 slides (${panoRes.cardsMeta.length} uncropped photos, ${crossCnt} cross-seam bridges, ${(totalCarouselBytes / 1048576).toFixed(2)} MB)`);
    }

    // Build full 6-row Continuous Panorama Contact Sheet (shows Slide #1 + unbroken 9-slide strip for all 6 chapters!)
    const sheetUrl = await evalJS(`(async () => {
      const rows = ${JSON.stringify(panoThumbDataUrls)};
      const loadImg = src => new Promise((res, rej) => {
        const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src;
      });
      const pad = 28, headerH = 92, labelH = 40, rowH = 225, coverW = 180, gap = 14, panoW = 1620;
      const W = pad * 2 + coverW + gap + panoW;
      const H = headerH + rows.length * (labelH + rowH + 20) + pad;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      c.fillStyle = '#0f0e0d';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#faf6ef';
      c.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif';
      c.fillText('@your_account × @partner_account — Continuous Swipe-Left Panoramas (Zero Cropping · All 6 Chapters)', pad, 46);
      c.fillStyle = '#cfc5b6';
      c.font = '400 19px -apple-system, BlinkMacSystemFont, sans-serif';
      c.fillText('Left: Slide #1 (3x2 Invitation Mosaic Tile)  |  Right: Unbroken 9720×1350 Continuous Gallery (Slides #2 -> #10, dashed = Instagram swipe seams)', pad, 76);

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const y0 = headerH + i * (labelH + rowH + 20);
        c.fillStyle = '#ffe5a3';
        c.font = '700 19px -apple-system, BlinkMacSystemFont, sans-serif';
        c.fillText('POST #' + r.postNumber + ' (' + r.tileLabel + ') · ' + r.chapterName + ' · ' + r.scheduledAt.slice(0, 16).replace('T', ' ') + ' · ' + r.photoCount + ' uncropped photos (' + r.crossSeamCount + ' cross-seam)', pad, y0 + 26);
        const im1 = await loadImg(r.slide1Url);
        const imP = await loadImg(r.panoUrl);
        c.drawImage(im1, pad, y0 + labelH, coverW, rowH);
        c.strokeStyle = 'rgba(255, 229, 163, 0.55)';
        c.lineWidth = 1.5;
        c.strokeRect(pad, y0 + labelH, coverW, rowH);
        c.drawImage(imP, pad + coverW + gap, y0 + labelH, panoW, rowH);
        c.strokeStyle = 'rgba(255, 250, 240, 0.28)';
        c.strokeRect(pad + coverW + gap, y0 + labelH, panoW, rowH);
      }
      return cv.toDataURL('image/jpeg', 0.90);
    })()`);

    const sheetPath = path.join(planDir, 'carousel_chapters_preview.jpg');
    fs.writeFileSync(sheetPath, Buffer.from(sheetUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'));

    const allSrcs = plan.posts.flatMap(p => p.carouselSpecs.featuredPhotos.map(x => x.sourcePhoto));
    const uniqueSrcs = new Set(allSrcs);
    plan.pipeline = 'Wedding Lens · Instagram 3x2 Mosaic 6-Chapter Continuous Swipe Carousel Scheduler';
    plan.mediaType = 'CAROUSEL';
    plan.carouselChaptersPreview = 'carousel_chapters_preview.jpg';
    plan.uniquenessVerified = uniqueSrcs.size === allSrcs.length;
    plan.updatedAt = new Date().toISOString();
    fs.writeFileSync(opts.planPath, JSON.stringify(plan, null, 2));

    console.log(`\n[DONE] Built 6 Continuous Swipe-Left Carousels (60 slides, ${uniqueSrcs.size}/${allSrcs.length} unique 100%-uncropped photos).`);
    console.log(`[DONE] Panoramic contact sheet saved: ${sheetPath}`);
    cleanup(0);
  } catch (err) {
    console.error('[ERROR]', err.message || err);
    cleanup(1);
  }
})();
