// 单独截「本命盘」区块
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9345;
const PAGE = new URL('./index.html', import.meta.url).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.env.TEMP + '\\zodiac-natal', '--disable-gpu', '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map();
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p }));
  return new Promise((res, rej) => { pending.set(mid, { res, rej }); setTimeout(() => pending.has(mid) && (pending.delete(mid), rej(new Error('timeout'))), 15000); }); };
const evalJS = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
try {
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); ok = true; } catch { await sleep(200); } }
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: PAGE }); await sleep(1300);
  await evalJS(`(() => {
    const set=(id,v)=>{const e=document.querySelector(id);e.value=String(v);e.dispatchEvent(new Event('change'));};
    set('#ySel',1998); set('#bmSel',1); set('#bdSel',1); set('#hSel',12); set('#mSel2',0);
    document.querySelector('#citySel').value='4';
    document.querySelector('#natalBtn').click();
    document.querySelector('.birth').scrollIntoView({block:'start'});
    return true;
  })()`);
  await sleep(600);
  const box = await evalJS(`(() => { const r = document.querySelector('.birth').getBoundingClientRect();
    return { x: 0, y: Math.max(0, r.top + window.scrollY - 12), w: 390, h: Math.min(1200, r.height + 24) }; })()`);
  const png = await send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 }, captureBeyondViewport: true });
  writeFileSync(new URL('./shots/11-natal-block.png', import.meta.url), Buffer.from(png.data, 'base64'));
  console.log('shot -> 11-natal-block.png', box);
} catch (e) { console.error('FAIL', e.message); } finally { try { ws && ws.close(); } catch {} chrome.kill(); }
