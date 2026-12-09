#!/usr/bin/env node
/**
 * Automated browser-native WebCodecs MP4 exporter streaming directly to Google Drive disk.
 * Usage:
 *   /usr/local/bin/node --experimental-websocket auto_export_to_drive.js [durationSec|full] [outputPath]
 */
const cp = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const durArg = process.argv[2] || 'full';
const customDurSec = durArg === 'full' ? null : Number(durArg);
const outPath = path.resolve(process.argv[3] || './results/wedding-120min-1920x1080.mp4');
const tmpPath = outPath + '.part';
const recvPort = 8766;
const cdpPort = 9247;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const fd = fs.openSync(tmpPath, 'w');
let bytesWritten = 0;
let chunksReceived = 0;

// Local high-speed binary chunk receiver (eliminates RAM accumulation)
const receiver = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://127.0.0.1:${recvPort}`);
  if (url.pathname === '/write' && req.method === 'POST') {
    const pos = Number(url.searchParams.get('pos') || '0');
    const parts = [];
    req.on('data', c => parts.push(c));
    req.on('end', () => {
      try {
        const buf = Buffer.concat(parts);
        fs.writeSync(fd, buf, 0, buf.length, pos);
        bytesWritten = Math.max(bytesWritten, pos + buf.length);
        chunksReceived++;
        res.writeHead(200);
        res.end('ok');
      } catch (e) {
        res.writeHead(500);
        res.end(String(e));
      }
    });
    return;
  }
  if (url.pathname === '/close' && req.method === 'POST') {
    try {
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fs.renameSync(tmpPath, outPath);
      console.log(`[RECEIVER] Finalized ${outPath} (${(bytesWritten / 1048576).toFixed(2)} MB across ${chunksReceived} chunks)`);
      res.writeHead(200);
      res.end('closed');
    } catch (e) {
      res.writeHead(500);
      res.end(String(e));
    }
    return;
  }
  res.writeHead(404);
  res.end('not found');
});

async function waitForPort(port, retries = 30) {
  for (let i = 0; i < retries; i++) {
    try {
      return await new Promise((res, rej) => {
        const req = http.get(`http://127.0.0.1:${port}/json/list`, r => {
          let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
        });
        req.on('error', rej);
        req.setTimeout(500, () => { req.destroy(); rej(new Error('timeout')); });
      });
    } catch (e) {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  throw new Error(`CDP port ${port} did not open`);
}

receiver.listen(recvPort, '127.0.0.1', async () => {
  console.log(`[EXPORT] Chunk receiver listening on 127.0.0.1:${recvPort} -> ${outPath}`);
  const chrome = cp.spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--user-data-dir=/tmp/cdp_auto_export_profile',
    '--autoplay-policy=no-user-gesture-required',
    '--no-first-run',
    'about:blank'
  ]);

  let ws;
  const cleanup = (code = 0) => {
    try { if (ws) ws.close(); } catch (e) {}
    try { chrome.kill(); } catch (e) {}
    try { receiver.close(); } catch (e) {}
    process.exit(code);
  };

  try {
    const list = await waitForPort(cdpPort);
    const page = list.find(t => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const myId = id++;
      pending.set(myId, { resolve, reject });
      ws.send(JSON.stringify({ id: myId, method, params }));
    });

    ws.onmessage = (evt) => {
      const m = JSON.parse(evt.data);
      if (m.method === 'Runtime.consoleAPICalled') {
        const txt = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
        if (txt.includes('[AUTO_EXPORT]')) console.log(txt);
      }
      if (m.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', m.params.exceptionDetails.text, m.params.exceptionDetails.exception?.description || '');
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
    await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html' });
    await new Promise(r => setTimeout(r, 3000));

    const statusPoll = setInterval(async () => {
      try {
        const st = await send('Runtime.evaluate', {
          expression: 'document.getElementById("status")?.textContent || ""',
          returnByValue: true
        });
        if (st && st.result && st.result.value) {
          console.log(`[PROGRESS] ${st.result.value} | Disk: ${(bytesWritten / 1048576).toFixed(1)} MB`);
        }
      } catch (e) {}
    }, 30000);

    const tStart = Date.now();
    const res = await send('Runtime.evaluate', {
      expression: `(async () => {
        try {
          // Verify manifest loaded all 6 chapters including updated Ch5
          const chCounts = {};
          for (const p of window.state.basePool) chCounts[p.chapterIdx] = (chCounts[p.chapterIdx] || 0) + 1;
          console.log('[AUTO_EXPORT] Loaded basePool:', window.state.basePool.length, 'chapters:', JSON.stringify(chCounts), 'slides:', window.state.images.length);

          // Mock showSaveFilePicker to stream chunks directly to local disk receiver
          window.showSaveFilePicker = async () => ({
            name: ${JSON.stringify(path.basename(outPath))},
            createWritable: async () => {
              const stream = Object.create(FileSystemWritableFileStream.prototype);
              stream.write = async (payload) => {
                const data = payload && payload.data ? payload.data : payload;
                const pos = (payload && payload.position != null) ? payload.position : 0;
                const resp = await fetch('http://127.0.0.1:${recvPort}/write?pos=' + pos, {
                  method: 'POST',
                  body: data
                });
                if (!resp.ok) throw new Error('Disk receiver write failed: ' + resp.status);
              };
              stream.close = async () => {
                const resp = await fetch('http://127.0.0.1:${recvPort}/close', { method: 'POST' });
                if (!resp.ok) throw new Error('Disk receiver close failed: ' + resp.status);
              };
              return stream;
            }
          });

          const out = await window.exportWebCodecs(${customDurSec == null ? 'null' : customDurSec});
          return { ok: true, out, chCounts, totalSlides: window.state.images.length };
        } catch (e) {
          return { ok: false, err: e.stack || e.message || String(e) };
        }
      })()`,
      awaitPromise: true,
      returnByValue: true
    });

    clearInterval(statusPoll);
    const elapsedSec = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`[EXPORT] Finished in ${elapsedSec}s:`, JSON.stringify(res.result?.value, null, 2));
    cleanup(res.result?.value?.ok ? 0 : 1);
  } catch (err) {
    console.error('[EXPORT ERROR]', err);
    cleanup(1);
  }
});
