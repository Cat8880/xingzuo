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
    ring: document.querySelectorAll('.zsig').length,
    names: [...document.querySelectorAll('.zcard .nm')].map(e=>e.textContent),
    docH: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    bg: getComputedStyle(document.body).backgroundColor
  }))()`), null, 1));
  await shot('01-home-390.png');
  await shot('02-home-full.png', true);

  console.log('\n== 生日速查边界 ==');
  console.log((await evalJS(`(() => {
    const out = [];
    for (const [m,d] of [[3,21],[4,19],[11,28],[12,22],[1,19],[1,20],[2,19],[3,20]]) out.push(m+'/'+d+' -> '+signOf(m,d));
    return out;
  })()`)).join('\n'));

  await evalJS(`(() => { document.querySelector('#mSel').value = 11; document.querySelector('#dSel').value = 28;
    document.querySelector('#findBtn').click(); return true; })()`);
  await sleep(400);
  console.log(JSON.stringify(await evalJS(`document.querySelector('#findResult').innerText.replace(/\\n/g,' | ')`)));
  await shot('03-finder-390.png');

  console.log('\n== 元素筛选（火） ==');
  await evalJS(`document.querySelector('#elSeg [data-el="fire"]').click()`);
  await sleep(300);
  console.log(JSON.stringify(await evalJS(`[...document.querySelectorAll('.zcard')].filter(c=>!c.hidden).map(c=>c.querySelector('.nm').textContent)`)));
  await shot('04-filter-fire.png');

  console.log('\n== 详情（天蝎） ==');
  await evalJS(`document.querySelector('#elSeg [data-el="all"]').click(); openSign('scorpio')`);
  await sleep(500);
  console.log(JSON.stringify(await evalJS(`(() => ({
    view: document.querySelector('.view.active').dataset.view,
    name: document.querySelector('.dhero h1').textContent,
    facts: [...document.querySelectorAll('.dhero .facts .v')].map(e=>e.textContent),
    labels: [...document.querySelectorAll('#detailView .sec .lab')].map(e=>e.textContent),
    syn: [...document.querySelectorAll('#detailView .rows .row')].slice(-3).map(e=>e.innerText.replace(/\\n/g,' ')),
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

  console.log('\n== 环点击 ==');
  await evalJS(`go('home'); document.querySelectorAll('.zsig')[4].click()`);
  await sleep(400);
  console.log('ring click ->', await evalJS(`document.querySelector('.dhero h1').textContent`));
  await shot('09-ring-click.png');

  console.log('\n== 本命盘 ==');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await evalJS(`go('home')`);
  await evalJS(`(() => {
    const set=(id,v)=>{const e=document.querySelector(id);e.value=String(v);e.dispatchEvent(new Event('change'));};
    set('#ySel',1998); set('#bmSel',1); set('#bdSel',1); set('#hSel',12); set('#mSel2',0);
    document.querySelector('#citySel').value='4';
    document.querySelector('#natalBtn').click();
    return true;
  })()`);
  await sleep(500);
  console.log(JSON.stringify(await evalJS(`(() => ({
    rows: [...document.querySelectorAll('#natalRes .nrow')].map(r=>r.innerText.replace(/\\n/g,' ')),
    sig: [...document.querySelectorAll('#natalRes .nrow')].map(r=>r.dataset.key),
    foot: (document.querySelector('#natalRes .bnote')||{}).innerText
  }))()`), null, 1));
  await shot('10-natal-390.png');

  console.log('\n== 时间敏感性（+2 小时，上升应移动约 30°） ==');
  console.log(JSON.stringify(await evalJS(`(() => {
    const f=(h)=>{const jd=toJD(1998,1,1,h-8,0);return Math.round(ascendant(jd,24.73,118.65)*100)/100;};
    return { at12: f(12), at14: f(14), delta: Math.round((((f(14)-f(12))+540)%360-180)*10)/10 };
  })()`), null, 1));

  console.log('\n== 控制台 ==');
  if (!events.length) console.log('  无报错 / 无警告');
  else events.slice(0, 15).forEach(e => console.log('  [' + e.t + ']', e.x));
} catch (e) {
  console.error('FAIL', e.message); process.exitCode = 1;
} finally { try { ws && ws.close(); } catch {} chrome.kill(); }
