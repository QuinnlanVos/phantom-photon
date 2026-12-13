// Sound-effects test (Playwright WebKit, iPhone 13): node test_sfx.js <url> <outdir>
// mp3 HTTP 200 + decodeAudioData for all 12, console/page errors, AudioContext unlock on a real tap, event->sound mapping on a real 6-1 playthrough,
// mute toggle (localStorage pp_muted + icon), HUD overlap maths for every level label + screenshots (menu, select, game).
const pw = require('/workspace/tools/pw/node_modules/playwright'); const fs = require('fs'), path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [url, outdir] = process.argv.slice(2); fs.mkdirSync(outdir, { recursive: true });
const { analyze } = require('./solve.js'); const CH = JSON.parse(fs.readFileSync(path.join(__dirname, 'chapters.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NAMES = ['swipe', 'wall_hit', 'shard', 'clear', 'record', 'ui_click', 'hazard_hit', 'snow_break', 'ice_clink', 'ice_crack', 'powder_snow', 'prism_chime'];
(async () => {
  const b = await pw.webkit.launch();
  const ctx = await b.newContext({ ...pw.devices['iPhone 13'] });
  const pg = await ctx.newPage(); const errs = [], bad = [], mp3 = {};
  pg.on('console', (m) => { if (m.type() === 'error' && !/gdevelop-app\.com|analytics|Failed to load resource.*(gdevelop|analytics)/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  pg.on('pageerror', (e) => { if (!/gdevelop-app\.com|analytics/i.test(e.message)) errs.push('PAGEERR ' + e.message); });
  pg.on('response', (r) => { const u = r.url(); if (/\/sfx\/[\w]+\.mp3/.test(u)) mp3[u.match(/sfx\/(\w+)\.mp3/)[1]] = r.status(); if (r.status() >= 400 && !/gdevelop|analytics/.test(u)) bad.push(r.status() + ' ' + u); });
  const W = 390, H = 664;
  await pg.goto(url + '/?unlock&nointro', { waitUntil: 'load' }); await pg.waitForFunction(() => window.__ppMenu, null, { timeout: 60000 }); await sleep(2500);
  // ---- 1. files: HTTP 200 + decodeAudioData
  const hdr = await pg.evaluate(() => ({ hasCtx: !!(window.AudioContext || window.webkitAudioContext), ctxBefore: window.PPSfx && window.PPSfx.ctx ? window.PPSfx.ctx.state : 'none', readyBefore: window.PPSfx.ready(), script: [...document.scripts].map(s => s.src).filter(s => /sfx/.test(s)) }));
  console.log('buffers decoded before any gesture (live-context decode => 0 expected):', hdr.readyBefore, '/ audio ctor:', hdr.hasCtx, ' before-gesture ctx:', hdr.ctxBefore, ' script:', hdr.script.join());
  ok(hdr.hasCtx && hdr.script.length === 1 && /sfx\.js\?v=\w+/.test(hdr.script[0]), 'sfx.js loaded with ?v= cache-busting');
  ok(NAMES.every((n) => mp3[n] === 200), 'all 12 sfx/*.mp3 returned HTTP 200 (' + JSON.stringify(mp3) + ')');
  const dec = await pg.evaluate(async (names) => {
    const AC = window.AudioContext || window.webkitAudioContext, c = new AC(), out = {};
    for (const n of names) { try { const r = await fetch('sfx/' + n + '.mp3'); const ab = await r.arrayBuffer();
      const buf = await new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); out[n] = { ok: true, sec: +buf.duration.toFixed(3), ch: buf.numberOfChannels, sr: buf.sampleRate, bytes: ab.byteLength }; } catch (e) { out[n] = { ok: false, err: String(e) }; } }
    c.close && c.close(); return out; }, NAMES);
  console.log(JSON.stringify(dec));
  ok(NAMES.every((n) => dec[n] && dec[n].ok), 'decodeAudioData succeeded for all 12 mp3');
  // ---- 1b. very first tap is the PLAY button, no earlier gesture: it must still produce an audible (started) sound
  {
    const pg2 = await ctx.newPage(); await pg2.goto(url + '/?unlock&nointro', { waitUntil: 'load' }); await pg2.waitForFunction(() => window.__ppMenu, null, { timeout: 60000 }); await sleep(3000);
    const q = await pg2.evaluate(() => { const C = window.__ppC, b = C.buttons.find((x) => x.name === 'play'); return [b.x * C.uiS * innerWidth / C.rw, b.y * C.uiS * innerHeight / C.rh]; });
    await pg2.touchscreen.tap(q[0], q[1]); const t0 = Date.now(); for (let k = 0; k < 40 && (await pg2.evaluate(() => window.PPSfx.diag().started)) < 1; k++) await sleep(100); console.log('first sound started after ms:', Date.now() - t0); for (let k = 0; k < 40 && (await pg2.evaluate(() => window.PPSfx.ready())) < 12; k++) await sleep(250);
    const d2 = await pg2.evaluate(() => ({ d: window.PPSfx.diag(), log: window.PPSfx.log.slice() }));
    console.log('first-tap diag:', JSON.stringify(d2));
    ok(d2.d.state === 'running' && d2.d.ready === 12, 'first tap (PLAY) creates a running context and decodes 12 buffers on it');
    ok(d2.log.includes('ui_click') && d2.d.started >= 1, 'first-ever tap on PLAY actually starts a ui_click source (started=' + d2.d.started + ')');
    await pg2.close();
  }
  // ---- 2. unlock on a real tap on the menu (not on a button)
  await pg.touchscreen.tap(W * 0.5, H * 0.3); await sleep(900);
  for (let k = 0; k < 20 && (await pg.evaluate(() => window.PPSfx.ready())) < 12; k++) await sleep(300);
  const un = await pg.evaluate(() => ({ state: window.PPSfx.ctx && window.PPSfx.ctx.state, ready: window.PPSfx.ready(), failed: window.PPSfx.failed, unlocked: window.PPSfx.unlocked, diag: window.PPSfx.diag(), raw: Object.keys(window.PPSfx.raw).length }));
  console.log('diag:', JSON.stringify(un.diag));
  ok(un.raw === 12, 'all 12 mp3 prefetched into PPSfx.raw');
  ok(un.diag.htmlUnlocked === true, 'silent <audio> element playing after the first gesture (iOS ambient->playback)');
  ok(un.diag.audioSession === 'n/a' || un.diag.audioSession === 'playback', 'navigator.audioSession.type is playback where exposed (' + un.diag.audioSession + ')');
  ok(un.diag.sampleRate > 0 && un.diag.muted === false, 'live AudioContext sampleRate ' + un.diag.sampleRate);
  console.log('after tap:', JSON.stringify(un));
  ok(un.state === 'running', 'AudioContext state === running after first tap');
  ok(un.ready === 12, 'PPSfx pre-decoded 12 AudioBuffers (' + un.ready + ')');
  // ---- 3. mute button on menu / select
  const btn = (name) => pg.evaluate((name) => { const C = window.__ppC; const b = C.buttons.find((x) => x.name === name && x.visible); return b ? { x: b.x, y: b.y, s: b.scale, uiS: C.uiS, rw: C.rw, rh: C.rh, UW: C.UW, iw: innerWidth, ih: innerHeight } : null; }, name);
  const tapBtn = async (name) => { const q = await btn(name); await pg.touchscreen.tap(q.x * q.uiS * q.iw / q.rw, q.y * q.uiS * q.ih / q.rh); await sleep(500); return q; };
  const mutedState = () => pg.evaluate(() => ({ ls: localStorage.getItem('pp_muted'), m: window.PPSfx.muted, alt: window.__ppC.buttons.find((x) => x.name === 'mute').alt() }));
  ok((await mutedState()).ls === null || (await mutedState()).ls === '0', 'default is unmuted');
  await pg.screenshot({ path: path.join(outdir, 'menu_unmuted.png') });
  const nBefore = await pg.evaluate(() => window.PPSfx.log.filter((n) => n === 'ui_click').length);
  await tapBtn('mute'); let ms = await mutedState();
  ok(ms.ls === '1' && ms.m === true && ms.alt === true, 'menu: tap speaker -> pp_muted=1 and muted icon (' + JSON.stringify(ms) + ')');
  await pg.screenshot({ path: path.join(outdir, 'menu_muted.png') });
  await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => window.__ppMenu, null, { timeout: 60000 }); await sleep(1500);
  ms = await mutedState(); ok(ms.ls === '1' && ms.m === true && ms.alt === true, 'mute persists across reload (' + JSON.stringify(ms) + ')');
  await tapBtn('mute'); ms = await mutedState(); ok(ms.ls === '0' && ms.m === false && ms.alt === false, 'tap again -> pp_muted=0, speaker icon (' + JSON.stringify(ms) + ')');
  // ---- 4. menu -> select (PLAY click) ; select screenshot with mute
  const nClick0 = await pg.evaluate(() => window.PPSfx.log.filter((n) => n === 'ui_click').length);
  await tapBtn('play'); await sleep(2800);
  ok((await pg.evaluate(() => window.PPSfx.log.filter((n) => n === 'ui_click').length)) > nClick0, 'PLAY tap plays ui_click');
  console.log('select scene keys', await pg.evaluate(() => Object.keys(window).filter((k) => /^__pp/.test(k)).join(',') + ' btns ' + window.__ppC.buttons.map((b) => b.name + ':' + b.visible).join(' ')));
  await pg.screenshot({ path: path.join(outdir, 'select.png') });
  const sel = await btn('mute'); const bk = await btn('back'); ok(!!sel && !!bk, 'select screen has mute + back buttons');
  if (sel && bk) ok(Math.hypot(sel.x - bk.x, sel.y - bk.y) > 100 * sel.s + 60 && sel.x > sel.UW / 2, 'select: mute is top-right, clear of back (dist ' + Math.round(Math.hypot(sel.x - bk.x, sel.y - bk.y)) + ')');
  // ---- 5. gameplay: Ch6 6-1 real playthrough with touch swipes
  await pg.goto(url + '/?unlock&nointro&ch=6&level=1', { waitUntil: 'load' }); await pg.waitForFunction(() => window.__pp && window.__pp.st, null, { timeout: 60000 }); await sleep(2500);
  await pg.touchscreen.tap(W * 0.5, H * 0.5); await sleep(500);
  await pg.evaluate(() => { window.PPSfx.log.length = 0; window.PPSfx.resetShards(); });
  let tid = 50; const touch = (type, id, x, y) => pg.evaluate(([type, id, x, y]) => { const cv = document.querySelector('canvas'); const t = { identifier: id, pageX: x, pageY: y, clientX: x, clientY: y, target: cv };
    const e = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'changedTouches', { value: [t] }); Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [t] }); cv.dispatchEvent(e); }, [type, id, x, y]);
  const swipe = async (a) => { const id = ++tid, cx = W * 0.5, cy = H * 0.55, d = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[a]; await touch('touchstart', id, cx, cy);
    for (let k = 1; k <= 6; k++) { await touch('touchmove', id, cx + d[0] * 18 * k, cy + d[1] * 18 * k); await sleep(16); } await touch('touchend', id, cx + d[0] * 108, cy + d[1] * 108); };
  const def = CH[5].levels[0]; const r = analyze(def); const route = r.win.filter((t) => t !== 'w' && !t.endsWith('>dead')).map((t) => t.split('>')[0]);
  console.log('6-1 route', route.join(' '));
  for (const a of route) { if (a === 'TAP') continue; await swipe(a); for (let k = 0; k < 40; k++) { await sleep(150); const m = await pg.evaluate(() => window.__pp.st.mode); if (m === 'stuck' || m === 'exit') break; } }
  await sleep(1800);
  const log = await pg.evaluate(() => ({ s: window.__pp.state, log: window.PPSfx.log.slice(), newRec: window.__pp.newRec }));
  console.log('6-1 end state', log.s, 'sfx log:', log.log.join(' '));
  ok(log.s === 'clear', '6-1 solved with touch swipes (state ' + log.s + ')');
  for (const n of ['swipe', 'wall_hit', 'clear', 'record']) ok(log.log.includes(n), 'gameplay triggered ' + n);
  const ci = log.log.indexOf('clear'), ri = log.log.indexOf('record'); ok(ci >= 0 && ri === ci + 1, 'record follows clear');
  await pg.screenshot({ path: path.join(outdir, 'game_clear.png') });
  // ---- 6. synthetic sim events through the real handler: every event type maps to its sound, no page errors
  await pg.goto(url + '/?unlock&nointro&ch=6&level=1', { waitUntil: 'load' }); await pg.waitForFunction(() => window.__pp && window.__pp.st, null, { timeout: 60000 }); await sleep(2500);
  await pg.touchscreen.tap(W * 0.5, H * 0.5);
  const map = { stick: 'wall_hit', shard: 'shard', deflect: 'ice_clink', clink: 'ice_clink', snowbreak: 'snow_break', mirror: 'prism_chime', prism: 'prism_chime', swallow: 'hazard_hit', burn: 'hazard_hit', rock: 'hazard_hit', crevasse: 'hazard_hit', boost: 'swipe' };
  const got = {};
  for (const [t, snd] of Object.entries(map)) {
    got[t] = await pg.evaluate(async ([t]) => { const G = window.__pp; G.st.events.length = 0; window.PPSfx.log.length = 0; try { G.state = 'play'; G.st.events.push({ type: t, x: G.st.x, y: G.st.y, i: G.st.i, j: G.st.j, k: 0, c: 'r', dir: 'R', side: 'R', impact: 200, mover: -1, fromX: G.st.x, fromY: G.st.y }); } catch (e) {}
      await new Promise((r) => setTimeout(r, 120)); G.st.events.length = 0; const out = window.PPSfx.log.slice(); return out; }, [t]);
    await pg.evaluate(() => { const G = window.__pp; G.st.events.length = 0; G.state = 'play'; G.dieT = 0; }); await sleep(260);
  }
  for (const [t, snd] of Object.entries(map)) ok(got[t].includes(snd), `event ${t} -> ${snd} (${got[t].join(',') || 'none'})`);
  // ---- 7. HUD: mute vs back / restart / level label / timer / shard counter, in the actual gameplay scene
  await pg.goto(url + '/?unlock&nointro&ch=6&level=8', { waitUntil: 'load' }); await pg.waitForFunction(() => window.__pp && window.__pp.st, null, { timeout: 60000 }); await sleep(3500);
  const hud = await pg.evaluate(() => { const G = window.__pp, C = window.__ppC; const R = (o) => ({ l: o.getX(), r: o.getX() + o.getWidth(), t: o.getY(), b: o.getY() + o.getHeight() });
    const Bn = (b) => ({ l: b.x - 52 * b.scale, r: b.x + 52 * b.scale, t: b.y - 52 * b.scale, b: b.y + 52 * b.scale });
    return { UW: C.UW, mute: Bn(G.btnMute), back: Bn(G.btnBack), restart: Bn(G.btnRestart), level: R(G.ui.level), timer: R(G.ui.timer), shards: R(G.ui.shards), timerTxt: G.ui.timer.getString && G.ui.timer.getString() }; });
  console.log('HUD rects', JSON.stringify(hud));
  const ov = (a, c) => a.l < c.r && a.r > c.l && a.t < c.b && a.b > c.t;
  for (const k of ['back', 'restart', 'level', 'timer', 'shards']) ok(!ov(hud.mute, hud[k]), 'gameplay HUD: mute does not overlap ' + k);
  // worst case for every level: widest level label of all chapters + a long timer
  const worst = await pg.evaluate(() => { const G = window.__pp, C = window.__ppC, LIB = window.__PPLib; let w = 0, name = ''; const old = G.ui.level.getString ? G.ui.level.getString() : '';
    LIB.CHAPTERS.forEach((ch, c) => ch.levels.forEach((d, n) => { G.ui.level.setString((c + 1) + '-' + (n + 1) + '   ' + (n === ch.levels.length - 1 && ch.finale ? 'FINALE: ' : '') + d.name.toUpperCase()); const x = G.ui.level.getWidth(); if (x > w) { w = x; name = G.ui.level.getString(); } }));
    G.ui.level.setString(old); G.ui.timer.setString('99:59.9'); const tw = G.ui.timer.getWidth(); return { w, name, tw, UW: C.UW, muteLeft: G.btnMute.x - 52 * G.btnMute.scale, backRight: G.btnBack.x + 52 * G.btnBack.scale }; });
  console.log('widest label', JSON.stringify(worst));
  ok(worst.UW / 2 + worst.w / 2 < worst.muteLeft - 4 && worst.UW / 2 - worst.w / 2 > worst.backRight + 4, 'widest level label of all 45+ levels clears mute and back');
  await pg.screenshot({ path: path.join(outdir, 'game_hud.png') });
  // mute inside gameplay: click via real tap, then play -> logged but no audio output, pp_muted updates
  const q = await tapBtn('mute'); ms = await mutedState(); ok(ms.ls === '1' && ms.alt, 'gameplay: speaker tap -> pp_muted=1'); await pg.screenshot({ path: path.join(outdir, 'game_hud_muted.png') });
  await tapBtn('mute'); ms = await mutedState(); ok(ms.ls === '0' && !ms.alt, 'gameplay: speaker tap again -> pp_muted=0');
  // ui_click on restart / back
  await pg.evaluate(() => { window.PPSfx.log.length = 0; }); await tapBtn('restart'); await sleep(200);
  ok((await pg.evaluate(() => window.PPSfx.log)).includes('ui_click'), 'restart button tap plays ui_click');
  // visibilitychange resume
  const vis = await pg.evaluate(async () => { const c = window.PPSfx.ctx; try { await c.suspend(); } catch (e) {} const s0 = c.state; document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 400)); return [s0, c.state]; });
  ok(vis[1] === 'running', 'visibilitychange resumes a suspended context (' + vis.join('->') + ')');
  console.log('errors:', JSON.stringify(errs), 'http>=400:', JSON.stringify(bad));
  ok(errs.length === 0, 'zero console errors / pageerrors'); ok(bad.length === 0, 'no failed HTTP requests');
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('CRASH', e); process.exit(2); });
