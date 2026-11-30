// 星座图鉴验收：截图 + 交互断言 + 控制台
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9341;
const OUT = new URL('./shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const PAGE = process.env.PAGE_URL || new URL('./index.html', import.meta.url).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.env.TEMP + '\\zodiac-cdp', '--disable-gpu', '--hide-scrollbars',
  '--no-first-run', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });

let ws, id = 0;
const pending = new Map();
const events = [];
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p }));
  return new Promise((res, rej) => { pending.set(mid, { res, rej });
    setTimeout(() => pending.has(mid) && (pending.delete(mid), rej(new Error('timeout ' + m))), 20000); }); };
const evalJS = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value; };
const shot = async (name, full = false) => {
  const p = { format: 'png', captureBeyondViewport: full };
  if (full) { const m = await send('Page.getLayoutMetrics');
    p.clip = { x: 0, y: 0, width: Math.ceil(m.cssContentSize.width), height: Math.ceil(m.cssContentSize.height), scale: 1 }; }
  const r = await send('Page.captureScreenshot', p);
  writeFileSync(new URL(name, OUT), Buffer.from(r.data, 'base64'));
  console.log('  shot ->', name);
};

try {
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); ok = true; } catch { await sleep(200); } }
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result); }
    else if (msg.method === 'Runtime.consoleAPICalled') events.push({ t: msg.params.type, x: msg.params.args.map(a => a.value ?? a.description ?? '').join(' ') });
    else if (msg.method === 'Runtime.exceptionThrown') events.push({ t: 'exception', x: msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text });
    else if (msg.method === 'Log.entryAdded') events.push({ t: msg.params.entry.level, x: msg.params.entry.text + ' ' + (msg.params.entry.url || '') });
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: PAGE });
  await sleep(1500);

  console.log('\n== 首页 ==');
  console.log(JSON.stringify(await evalJS(`(() => ({
    title: document.title,
    cards: document.querySelectorAll('.zcard').length,
    names: [...document.querySelectorAll('.zcard .nm')].map(e=>e.textContent),
    docH: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
  }))()`), null, 1));
  await shot('01-home-390.png');
  await shot('02-home-full.png', true);

  console.log('\n== 生日速查 ==');
  const find = await evalJS(`(() => {
    const out = [];
    const cases = [[3,21],[4,19],[11,28],[12,22],[1,19],[1,20],[2,19],[3,20]];
    for (const [m,d] of cases) out.push(m+'/'+d+' → '+signOf(m,d));
    return out;
  })()`);
  console.log(find.join('\n'));

  await evalJS(`(() => { document.querySelector('#mSel').value = 11; document.querySelector('#dSel').value = 28;
    document.querySelector('#findBtn').click(); return true; })()`);
  await sleep(400);
  console.log(JSON.stringify(await evalJS(`(() => ({ res: document.querySelector('#findResult').innerText.replace(/\\n/g,' | ') }))()`), null, 1));
  await shot('03-finder-390.png');

  console.log('\n== 元素筛选（火） ==');
  await evalJS(`document.querySelector('#elSeg [data-el="fire"]').click()`);
  await sleep(300);
  console.log(JSON.stringify(await evalJS(`(() => ({
    visible: [...document.querySelectorAll('.zcard')].filter(c=>!c.hidden).map(c=>c.querySelector('.nm').textContent)
  }))()`), null, 1));
  await shot('04-filter-fire.png');

  console.log('\n== 详情页（天蝎） ==');
  await evalJS(`document.querySelector('#elSeg [data-el="all"]').click(); openSign('scorpio')`);
  await sleep(500);
  console.log(JSON.stringify(await evalJS(`(() => ({
    view: document.querySelector('.view.active').dataset.view,
    name: document.querySelector('.dhead h1').textContent,
    chips: [...document.querySelectorAll('.dhead .chip')].map(e=>e.innerText),
    blocks: [...document.querySelectorAll('#detailView .block h2')].map(e=>e.textContent),
    match: [...document.querySelectorAll('.matchrow')].map(e=>e.innerText.replace(/\\n/g,' ')),
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
  }))()`), null, 1));
  await shot('05-detail-390.png');
  await shot('06-detail-full.png', true);

  console.log('\n== 桌面 1440 ==');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evalJS(`go('home')`);
  await sleep(400);
  await shot('07-home-1440.png');
  await evalJS(`openSign('leo')`);
  await sleep(400);
  await shot('08-detail-1440.png');

  console.log('\n== 深色 390 ==');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await sleep(300);
  await shot('09-detail-dark.png');

  console.log('\n== 控制台 ==');
  if (!events.length) console.log('  无报错 / 无警告');
  else events.slice(0, 15).forEach(e => console.log('  [' + e.t + ']', e.x));
} catch (e) {
  console.error('FAIL', e.message); process.exitCode = 1;
} finally { try { ws && ws.close(); } catch {} chrome.kill(); }
