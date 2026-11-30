// 路由 / 工具栏 / 复制 的专项检查
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9347;
const PAGE = process.env.PAGE_URL || new URL('./index.html', import.meta.url).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.env.TEMP + '\\zodiac-router', '--disable-gpu', '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map(); const logs = [];
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p }));
  return new Promise((res, rej) => { pending.set(mid, { res, rej }); setTimeout(() => pending.has(mid) && (pending.delete(mid), rej(new Error('timeout ' + m))), 15000); }); };
const evalJS = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
try {
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); ok = true; } catch { await sleep(200); } }
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result); }
    else if (msg.method === 'Runtime.exceptionThrown') logs.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: PAGE + '#/sign/leo' });
  await sleep(1400);

  console.log('1) 深链直达 #/sign/leo');
  console.log(JSON.stringify(await evalJS(`({
    view: document.querySelector('.view.active').dataset.view,
    name: document.querySelector('.dhero h1').textContent,
    title: document.title,
    hash: location.hash,
    toolbar: [...document.querySelectorAll('.dbar .dbtn')].map(b=>b.textContent.trim())
  })`), null, 1));

  console.log('2) 点「下一宫」');
  await evalJS(`document.querySelector('[data-next]').click()`);
  await sleep(400);
  console.log(JSON.stringify(await evalJS(`({ name: document.querySelector('.dhero h1').textContent, hash: location.hash, title: document.title })`), null, 1));

  console.log('3) 浏览器返回（history.back）');
  await evalJS(`history.back()`); await sleep(600);
  console.log(JSON.stringify(await evalJS(`({ view: document.querySelector('.view.active').dataset.view, hash: location.hash || '(空)' })`), null, 1));

  console.log('4) 复制按钮');
  await evalJS(`location.hash='#/sign/pisces'`); await sleep(500);
  await evalJS(`document.querySelector('[data-copy]').click()`);
  await sleep(500);
  console.log(JSON.stringify(await evalJS(`({ toast: (document.querySelector('.toast')||{}).textContent, on: !!document.querySelector('.toast.on') })`), null, 1));

  console.log('5) 键盘 ← 切换');
  await evalJS(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))`); await sleep(400);
  console.log(JSON.stringify(await evalJS(`({ name: document.querySelector('.dhero h1').textContent, hash: location.hash })`), null, 1));

  // 工具栏截图
  const png = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 390, height: 190, scale: 1 } });
  writeFileSync(new URL('./shots/13-toolbar.png', import.meta.url), Buffer.from(png.data, 'base64'));
  console.log('shot -> 13-toolbar.png');

  console.log('异常：', logs.length ? logs.slice(0, 3) : '无');
} catch (e) { console.error('FAIL', e.message); } finally { try { ws && ws.close(); } catch {} chrome.kill(); }
