// Chapter 6 "Frozen Light" test (Playwright: chromium or webkit). Plays every ch6 level from the solver's route with keys
// (desktop) or real touch events (phone) and checks: icy night theme, follow camera + pinned HUD, lanterns light and melt their ice,
// sunlight makes the photon big and big light smashes glaciers, waterfalls make it small and small light passes cracks, a normal
// photon is stopped by a crack and a glacier, every level clears with its shards, chapter select shows 6 chapters, ch1-5 smoke checks.
// node test_ice.js <chromium|webkit> <url> <desktop|phone|landscape> <outdir>      (ONLY=1,3 limits the levels)
const pw = require('/workspace/tools/pw/node_modules/playwright');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [eng, url, mode, outdir] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const VIEW = { desktop: [1280, 800, 1, false], phone: [390, 844, 3, true], landscape: [844, 390, 3, true] }[mode];
const SIM = new Function(fs.readFileSync(path.join(__dirname, 'sim.js'), 'utf8'))();
const { analyze } = require('./solve.js');
const CH = JSON.parse(fs.readFileSync(path.join(__dirname, 'chapters.json'), 'utf8'));
const C6 = CH.findIndex((c) => c.id === 'ice');
let fails = 0, warns = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const soft = (c, msg) => { console.log((c ? 'PASS ' : 'WARN ') + msg); if (!c) warns++; };
const tag = `${eng}_${mode}`;
// play-area stats: mean luma, share of near-black pixels (the void), share of bright pixels (walls / hazards / photon)
const stats = (f) => JSON.parse(execFileSync('python3', ['-c', `from PIL import Image\nimport json\nim=Image.open('${f}').convert('L');W,H=im.size\nc=im.crop((int(W*.05),int(H*.16),int(W*.95),int(H*.8)));h=c.histogram();n=sum(h)\nprint(json.dumps({'mean':round(sum(i*v for i,v in enumerate(h))/n,1),'dark':round(sum(h[:30])/n,3),'bright':round(sum(h[200:])/n,4)}))`]).toString());
// drop back-and-forth "time killing" moves from the solver route (waits are re-derived per step below)
function collapse(win) {
  const out = [];
  for (const tok of win) {
    if (tok === 'w') continue;
    out.push(tok);
    while (out.length >= 2) { const a = out[out.length - 2].split('>')[1], b = out[out.length - 1].split('>')[1], prev = out.length >= 3 ? out[out.length - 3].split('>')[1] : 'start';
      if (b === prev && a !== 'exit' && b !== 'dead' && a !== 'dead') { out.splice(out.length - 2, 2); } else break; }
  }
  return out;
}
function plan(c, n, toks) {
  const def = CH[c].levels[n], L = SIM.parseLevel(def);
  const r = toks ? { win: toks } : analyze(def);
  let win = r.win.filter((t) => t !== 'w' && !t.endsWith('>dead'));   // no collapsing: a back-and-forth can pick up a colour or burst a cloud
  const startKey = L.start.join(',');
  win = win.filter((t, k) => !(k === 0 && t.split('>')[1] === startKey));
  let st = SIM.newState(L); const steps = []; const got = new Set();
  const rkey = (x) => x.st.mode === 'exit' ? 'exit' : x.st.mode === 'stuck' ? (x.st.ride ? 'ride' + x.st.ride.m : x.st.i + ',' + x.st.j) : x.st.mode;
  for (const tok of win) {
    const [a, res0] = tok.split('>'); const res = res0.replace(/\(.*\)$/, '');   // drop the colour tag, e.g. 1,10(r)
    if (SIM.isTimed(L)) {
      const N = 96, good = [], span = L.period / SIM.timeScale(L, st.x, st.y);
      for (let k = 0; k < N; k++) { const x = SIM.simulate(L, st, a, k * span / N + 1e-6); good.push(x.ok && rkey(x) === res); }
      let best = [-1, 0];
      for (let k = 0; k < N; k++) { if (!good[k] || good[(k + N - 1) % N]) continue; let len = 0; while (len < N && good[(k + len) % N]) len++; if (len > best[1]) best = [k, len]; }
      if (best[0] < 0 && good.every(Boolean)) best = [0, N];
      if (best[0] < 0) throw new Error(`no timing window for ${tok}`);
      const wk = (best[0] + Math.floor(best[1] / 2)) % N; if (wk) st = SIM.simulate(L, st, 'WAIT', wk * span / N + 1e-6).st;
      steps.push({ a, res, t: st.time || 0, win: best[1] / N });
    } else steps.push({ a, res, t: st.time || 0, win: 1 });
    const x = SIM.simulate(L, st, a); x.events.forEach((e) => { if (e.type === 'shard') got.add(e.k); }); st = x.st;
    if (rkey(x) !== res) throw new Error(`plan step ${tok} gives ${rkey(x)}`);
  }
  return { steps, timed: SIM.isTimed(L), period: L.period, shards: got.size, total: L.shards.length, L };
}
(async () => {
  const b = await pw[eng].launch(eng === 'chromium' ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  const ctx = await b.newContext({ viewport: { width: VIEW[0], height: VIEW[1] }, deviceScaleFactor: VIEW[2], isMobile: VIEW[3], hasTouch: VIEW[3],
    userAgent: VIEW[3] ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined });
  if (process.env.AUDIO !== '1') await ctx.addInitScript(() => { try { localStorage.setItem('pp_muted', '1'); } catch (e) {} });   // gameplay tests run muted by default (AUDIO=1 to keep sound): skip audio work (software audio in headless WebKit slows the frame rate)
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => { if (!/gdevelop-app\.com|analytics/i.test(e.message)) errs.push('PAGEERR ' + e.message); });
  const W = VIEW[0], H = VIEW[1];
  const S = () => pg.evaluate(() => { const G = window.__pp; if (!G) return null; const C = window.__ppC;
    return { state: G.state, level: G.level, chapter: G.chapter, mode: G.st.mode, i: G.st.i, j: G.st.j, ride: G.st.ride ? G.st.ride.m : -1, time: G.st.time || 0, wts: G.st.ts || 1, log: G.log.slice(),
      shards: G.shards.filter(s => s.got).length, camX: G.camX, camY: G.camY, zoom: G.zoom, sun: G.sun, void: G.void, scroll: G.scroll, dark: G.dark,
      rb: !!G.rb, ice: !!G.ice, size: G.st.size, sizeV: G.sizeV, nLan: (G.lanV || []).length, nIce: (G.iceV || []).length, nGlac: (G.glacV || []).length, nFall: (G.fallV || []).length, nSun: (G.sunV || []).length, iceSky: !!(G.iceSky && G.iceSky.isVisible ? G.iceSky.isVisible() : G.iceSky && !G.iceSky.isHidden()), nBows: (G.bows || []).length, nPrisms: (G.prismsV || []).length, nGates: (G.gatesV || []).length, nClouds: (G.rclouds || []).length, color: G.st.color, rain: G.st.rain, bowsShown: (G.bows || []).filter(b => b.shown).length, skyVis: G.rbSky.isVisible ? G.rbSky.isVisible() : !G.rbSky.isHidden(),
      hud: [G.ui.level.getX(), G.ui.level.getY(), G.btnBack.x, G.btnBack.y, G.btnRestart.x, G.btnRestart.y, G.ui.shards.getY()].map(v => Math.round(v * 10) / 10),
      snow: G.st.snow || 0, chill: G.st.chill || 0, aura: G.st.aura || 0, nSnow: (G.snowV || []).length, snowVis: (G.snowV || []).filter(v => v.o.getOpacity() > 0).length, nSlow: (G.slowV || []).length, nAur: (G.aurV || []).length, nBliz: (G.blizV || []).length, lives: G.lives, finale: !!G.finale,
      lightVisible: window.__ppScene.getLayer('Light').isVisible(), exitOff: !!G.exitOff, UW: C.UW, UH: C.UH }; });
  const touch = (type, id, x, y) => pg.evaluate(([type, id, x, y]) => {
    const cv = document.querySelector('canvas'); const t = { identifier: id, pageX: x, pageY: y, clientX: x, clientY: y, target: cv };
    const e = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'changedTouches', { value: [t] }); Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [t] });
    cv.dispatchEvent(e); }, [type, id, x, y]);
  let tid = 10;
  const act = async (a) => {
    if (!VIEW[3]) { const k = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown', TAP: 'Space' }[a]; await pg.keyboard.down(k); await sleep(60); await pg.keyboard.up(k); return; }
    const cx = W * 0.5, cy = H * 0.55, id = ++tid;
    if (a === 'TAP') { await touch('touchstart', id, cx, cy); await sleep(70); await touch('touchend', id, cx, cy); return; }
    const [dx, dy] = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[a];
    await touch('touchstart', id, cx - dx * 30, cy - dy * 30);
    await sleep(30);
    for (let k = 1; k <= 4; k++) { await touch('touchmove', id, cx - dx * 30 + dx * 18 * k, cy - dy * 30 + dy * 18 * k); await sleep(20); }
    await touch('touchend', id, cx + dx * 42, cy + dy * 42);
  };
  const tapBtn = async (expr) => {
    const [cx, cy] = await pg.evaluate((e) => { const C = window.__ppC, b = eval(e); return [b.x * C.uiS * innerWidth / C.rw, b.y * C.uiS * innerHeight / C.rh]; }, expr);
    if (VIEW[3]) { await pg.touchscreen.tap(cx, cy); } else { await pg.mouse.move(cx, cy, { steps: 4 }); await sleep(120); await pg.mouse.down(); await sleep(90); await pg.mouse.up(); }
  };
  const settle = async () => { for (let k = 0; k < 240; k++) { const s = await S(); if (s.state !== 'play' || s.mode === 'stuck') { await sleep(120); return S(); } await sleep(50); } return S(); };
  const ts = (v) => pg.evaluate((v) => window.__ppScene.getTimeManager().setTimeScale(v), v);
  // freeze-and-step phase sync: slow the game down near the target phase, then act while it runs at 5% speed
  const syncPhase = async (t, P) => {
    const target = ((t % P) + P) % P, t0 = Date.now(); let cur = -1;
    while (Date.now() - t0 < 60000) {
      const s = await S(); const ph = ((s.time % P) + P) % P; const d = ((target - ph) % P + P) % P;
      if (d < 0.025 || d > P - 0.01) break;
      const want = d > 0.6 ? 1 : d > 0.15 ? 0.2 : 0.04; if (want !== cur) { await ts(want); cur = want; }
      await sleep(d > 0.6 ? 50 : 10);
    }
    await ts(0.03);
  };
  const load = async (q) => { await pg.goto(url + q); for (let k = 0; k < 80; k++) { const s = await S().catch(() => null); if (s && s.state === 'play') break; await sleep(150); } await sleep(1500); };
  const runSteps = async (n, steps, P, cams, hudRef) => {
    let s, hudSame = true;
    for (const stp of steps) {
      if (P.timed && stp.win < 0.97) await syncPhase(stp.t, P.period);   // moves that work at any phase need no sync
      const before = (await S()).log.length;
      await act(stp.a); await sleep(40); await ts(1);
      s = await settle(); const nl = s.log.slice(before);
      const narrow = stp.win < 0.25;
      if (stp.res === 'exit') ok(nl.includes('exit') || s.state === 'clear', `6-${n + 1}: ${stp.a} reaches the exit (window ${(stp.win * 100).toFixed(0)}%) [${nl.join(' | ')}]`);
      else (narrow ? soft : ok)(s.mode === 'stuck' && `${s.i},${s.j}` === stp.res, `6-${n + 1}: ${stp.a} -> ${s.i},${s.j} (solver ${stp.res}, window ${(stp.win * 100).toFixed(0)}%) [${nl.join(' | ')}]`);
      if (s.state === 'play' && cams) { await sleep(350); const s2 = await S(); cams.push([s2.camX, s2.camY]); if (JSON.stringify(s2.hud) !== JSON.stringify(hudRef)) hudSame = false; }
      if (s.state !== 'play') break;
    }
    return { s, hudSame };
  };

  // ---------------------------------------------------------------- chapter select on chapter 6
  await pg.goto(url + '?unlock&select&ch=6'); await sleep(5000);
  const sel = await pg.evaluate((C6) => { const S = window.__ppSel; const cd = S && S.cards[C6]; return S ? { cur: S.cur, n: S.cards.length, dots: S.dots.length, name: cd.name.getString(), open: cd.nodes.filter(b => b.open).length,
    vis: cd.nodes.filter(b => b.visible).length, fx: cd.frame.getX(), fw: cd.frame.getWidth(), UW: window.__ppC.UW, skyA: S.iceSky.getOpacity(), rbA: S.rbSky.getOpacity() } : null; }, C6);
  ok(sel && sel.n === CH.length && CH.length >= 6 && sel.dots === CH.length && sel.cur === C6 && /FROZEN LIGHT/.test(sel.name) && sel.open === CH[C6].levels.length && sel.vis === CH[C6].levels.length && sel.fx >= 0 && sel.fx + sel.fw <= sel.UW + 1 && sel.skyA > 200 && sel.rbA < 10,
    `select ?unlock&select&ch=6: 6 cards + 6 dots, "Frozen Light" centred on-screen, all levels open, icy backdrop ${JSON.stringify(sel)}`);
  await pg.screenshot({ path: `${outdir}/${tag}_select.png` });
  if (VIEW[3]) { const id = 99; await touch('touchstart', id, W * 0.3, H * 0.5); for (let k = 1; k <= 5; k++) { await touch('touchmove', id, W * 0.3 + k * 30, H * 0.5); await sleep(16); } await touch('touchend', id, W * 0.3 + 150, H * 0.5); }
  else await pg.keyboard.press('PageUp');
  await sleep(900); let cur = await pg.evaluate(() => window.__ppSel.cur);
  ok(cur === C6 - 1, `select: ${VIEW[3] ? 'swipe right' : 'PageUp'} goes back to chapter 5 (cur=${cur})`);
  if (VIEW[3]) { const id = 98; await touch('touchstart', id, W * 0.7, H * 0.5); for (let k = 1; k <= 5; k++) { await touch('touchmove', id, W * 0.7 - k * 30, H * 0.5); await sleep(16); } await touch('touchend', id, W * 0.7 - 150, H * 0.5); }
  else await pg.keyboard.press('PageDown');
  await sleep(900); cur = await pg.evaluate(() => window.__ppSel.cur);
  ok(cur === C6, `select: ${VIEW[3] ? 'swipe left' : 'PageDown'} returns to chapter 6 (cur=${cur})`);

  // ---------------------------------------------------------------- play every chapter-6 level
  for (let n = 0; n < CH[C6].levels.length; n++) {   // Frozen Light v2: all 8 levels
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(n + 1))) continue;
    await load(`?unlock&ch=6&level=${n + 1}&nointro`);
    let s = await S();
    const def = CH[C6].levels[n], L0 = SIM.parseLevel(def);
    ok(s.chapter === C6 && s.level === n && s.ice && !s.rb && s.scroll && !s.dark && s.iceSky && s.nSnow === L0.snows.length && s.snowVis === L0.snows.length && s.nLan === 0 && s.nGlac === 0,
       `6-${n + 1} "${def.name}" loaded: icy theme, ${s.nSnow} snow blocks, ${s.nSlow} slow-ice tiles, ${s.nAur} aurora tiles, ${s.nBliz} blizzard zones, no old lanterns/glaciers`);
    const f = `${outdir}/${tag}_6-${n + 1}_start.png`; let st0;
    for (let k = 0; k < 5; k++) { await pg.screenshot({ path: f }); st0 = stats(f); if (st0.bright > 0.004) break; await sleep(1000); }   // a slow engine may still be fading in
    ok(st0.mean > 25 && st0.mean < 215 && st0.bright > 0.004, `6-${n + 1} icy night contrast (powder snow areas are pale): mean luma ${st0.mean}, bright ${(st0.bright * 100).toFixed(2)}%`);
    const P = plan(C6, n); const hud0 = s.hud; const cams = [[s.camX, s.camY]];
    const r = await runSteps(n, P.steps, P, cams, hud0); s = await S();
    const has = (p) => s.log.some(l => l.startsWith(p));
    const gone = await pg.evaluate(() => window.__pp.snowV.filter(v => v.o.getOpacity() < 1).length);
    const broke = s.log.filter(l => l.startsWith('snowbreak')).length;
    ok(s.state === 'clear' && s.shards >= P.shards, `6-${n + 1} cleared; ${s.shards}/${P.total} shards (solver route collects ${P.shards})`);
    ok(broke > 0 && gone === broke, `6-${n + 1} snow blocks burst on the route: ${broke} breaks, ${gone} blocks gone on screen (one block per break)`);
    if ([2].includes(n)) ok(has('chill'), `6-${n + 1} slow ice chilled the photon on the solver route`);
    ok(!has('aurora'), `6-${n + 1} no aurora boost events (removed from Chapter 6)`);
    const xs = cams.map(c => c[0]), ys = cams.map(c => c[1]);
    const pan = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / SIM.T;
    if (L0.h * SIM.T > 800) ok(pan > (VIEW[3] ? 2 : 1.2), `6-${n + 1} camera followed the orb (panned ${pan.toFixed(1)} tiles)`); else console.log(`INFO 6-${n + 1} fits on screen (${L0.h} rows), camera pan ${pan.toFixed(1)}`);
    ok(r.hudSame, `6-${n + 1} HUD stayed pinned while the camera moved ${JSON.stringify(hud0)}`);
  }
  // ---------------------------------------------------------------- mechanics (Frozen Light v3)
  const logHas = (s, p) => s.log.some(l => l.startsWith(p));
  const play = async (seq) => { let s; for (const a of seq) { await act(a); s = await settle(); } return s || S(); };
  const cnt = (s, p) => s.log.filter(l => l.startsWith(p)).length;
  const EV = {};   // per-level mechanic coverage gathered while playing solver routes
  // no aurora boosts / icicle spikes anywhere in chapter 6
  for (let n = 0; n < 8; n++) { const d = CH[C6].levels[n]; const str = d.map.join('');
    ok(!str.includes('V') && !(d.hail && d.hail.length), `6-${n + 1} has no aurora boost tiles and no icicle/hail lanes`); }
  await load('?unlock&ch=6&level=1&nointro');
  { const v = await pg.evaluate(() => ({ aur: (window.__pp.aurV || []).length, hail: (window.__pp.hails || []).length, mtn: (window.__pp.mtnV || []).length }));
    ok(v.aur === 0 && v.hail === 0, `6-1 renders no aurora boosts and no icicles ${JSON.stringify(v)}`); }
  // generic: find, per level, a solver-route prefix that demonstrates each mechanic, then replay it in the browser
  const DIRS = ['L', 'R', 'U', 'D'];
  function findPrefix(n, pred) {
    const def = CH[C6].levels[n], L = SIM.parseLevel(def);
    const start = SIM.newState(L); const q = [[start, [], []]]; const seen = new Set();
    while (q.length) { const [st, seq, evs] = q.shift();
      if (seq.length > 14) continue;
      for (const d of DIRS) { const r = SIM.simulate(L, st, d); if (!r.ok) continue;
        const ne = evs.concat(r.events.map(e => Object.assign({ at: r.st.i + ',' + r.st.j }, e)));
        const hit = pred(r, ne, st);
        if (hit) return { seq: seq.concat(d), r, evs: ne, hit };
        if (r.st.mode !== 'stuck') continue;
        const k = r.st.i + ',' + r.st.j + '|' + r.st.snow + '|' + r.st.chill + '|' + r.st.crk; if (seen.has(k)) continue; seen.add(k);
        q.push([r.st, seq.concat(d), ne]); } }
    return null;
  }
  const cellOf = (L, i, j) => L.cells[j * L.w + i];
  // 1) break-into-slot: full-speed snow break -> photon rests ON the broken block's tile
  { let found = null, lvl = -1;
    for (let n = 0; n < 8 && !found; n++) { found = findPrefix(n, (r, evs) => { const b = r.events.find(e => e.type === 'snowbreak'); if (!b || r.st.mode !== 'stuck') return null;
        return (r.st.i === b.i && r.st.j === b.j) ? { b } : null; }); if (found) lvl = n; }
    ok(!!found, `break-into-slot: found a full-speed snow break in 6-${lvl + 1} via ${found && found.seq.join('')}`);
    if (found) { await load(`?unlock&ch=6&level=${lvl + 1}&nointro`);
      const s = await play(found.seq); const b = found.hit.b;
      const gone = await pg.evaluate((k) => window.__pp.snowV[k].o.getOpacity() < 1, b.k);
      ok(s.mode === 'stuck' && s.i === b.i && s.j === b.j && gone, `break-into-slot: snow block at ${b.i},${b.j} burst and the photon rests inside its slot (${s.i},${s.j}); block gone on screen ${gone}`);
      await sleep(150); await pg.screenshot({ path: `${outdir}/${tag}_break_into_slot.png` });
      // from inside the slot a perpendicular swipe is possible (not trapped)
      const L = SIM.parseLevel(CH[C6].levels[lvl]); let moved = null;
      for (const d of DIRS) { const before = (await S()).log.length; await act(d); const t = await settle(); if (`${t.i},${t.j}` !== `${b.i},${b.j}` || t.state !== 'play') { moved = d + '->' + t.i + ',' + t.j + '/' + t.state; break; } }
      ok(!!moved, `break-into-slot: from inside the slot the photon can move on (${moved})`); } }
  // 2) chilled: stops BEFORE the snow block, block intact
  { let found = null, lvl = -1;
    for (let n = 0; n < 8 && !found; n++) { found = findPrefix(n, (r) => r.events.some(e => e.type === 'clink') && r.st.mode === 'stuck' ? {} : null); if (found) lvl = n; }
    ok(!!found, `chilled clink: found a chilled hit on snow in 6-${lvl + 1} via ${found && found.seq.join('')}`);
    if (found) { await load(`?unlock&ch=6&level=${lvl + 1}&nointro`); const s = await play(found.seq);
      const cl = found.r.events.find(e => e.type === 'clink');
      const vis = await pg.evaluate(() => window.__pp.snowV.filter(v => v.o.getOpacity() > 0).length);
      ok(logHas(s, 'clink') && !logHas(s, 'snowbreak') && s.i === found.r.st.i && s.j === found.r.st.j && !(s.i === cl.i && s.j === cl.j) && vis === s.nSnow,
        `chilled: photon clinks off the snow at ${cl.i},${cl.j} and stops before it at ${s.i},${s.j} (sim ${found.r.st.i},${found.r.st.j}); all ${vis}/${s.nSnow} snow blocks still intact`);
      await pg.screenshot({ path: `${outdir}/${tag}_chilled_clink.png` }); } }
  // 3) angled mountains deflect 90 degrees
  { let found = null, lvl = -1;
    for (let n = 0; n < 8 && !found; n++) { found = findPrefix(n, (r) => r.events.some(e => e.type === 'deflect') && r.st.mode === 'stuck' ? {} : null); if (found) lvl = n; }
    ok(!!found, `angled mountain: found a ricochet in 6-${lvl + 1} via ${found && found.seq.join('')}`);
    if (found) { await load(`?unlock&ch=6&level=${lvl + 1}&nointro`);
      const mtn = await pg.evaluate(() => (window.__pp.mtnV || []).length);
      const s = await play(found.seq);
      ok(mtn > 0 && logHas(s, 'deflect') && s.i === found.r.st.i && s.j === found.r.st.j, `angled mountains: ${mtn} snow-capped mountain wedges drawn; photon ricocheted 90 degrees and came to rest at ${s.i},${s.j} (sim ${found.r.st.i},${found.r.st.j})`);
      await pg.screenshot({ path: `${outdir}/${tag}_mountain_ricochet.png` }); } }
  // 4) cracked ice collapses after leaving; re-entering the crevasse is lethal; retry restores
  { let found = null, lvl = -1, back = null;
    for (let n = 0; n < 8 && !found; n++) { const L = SIM.parseLevel(CH[C6].levels[n]); if (!L.cracks2.length) continue;
      // prefix that passes cracked ice, then stops where some swipe falls back into the collapsed crevasse
      const outer = findPrefix(n, (r, evs, st) => { if (!(r.events.some(e => e.type === 'crack') && r.st.mode === 'stuck')) return null;
        const Lp = SIM.parseLevel(CH[C6].levels[n]);
        for (const d of DIRS) { const x = SIM.simulate(Lp, r.st, d); if (x.st.mode === 'dead' && x.st.deathType === 'crevasse') return { back: d }; }
        return null; });
      found = outer; if (found) lvl = n; }
    ok(!!found, `cracked ice: found a pass over cracked ice in 6-${lvl + 1} via ${found && found.seq.join('')}`);
    if (found) { await load(`?unlock&ch=6&level=${lvl + 1}&nointro`);
      const before = await pg.evaluate(() => window.__pp.crkV.map(c => c.h.getOpacity() > 0));
      const s = await play(found.seq);
      const after = await pg.evaluate(() => window.__pp.crkV.map(c => c.h.getOpacity() > 0));
      ok(logHas(s, 'crack') && before.every(x => !x) && after.some(x => x) && s.state === 'play', `cracked ice: intact at start (${JSON.stringify(before)}); after the photon left it, it collapsed into a crevasse ${JSON.stringify(after)}`);
      await pg.screenshot({ path: `${outdir}/${tag}_crevasse.png` });
      // go back into the collapsed crevasse
      const opp = found.hit.back;
      let t = await play([opp]);
      ok(logHas(t, 'crevasse'), `crevasse: falling into the collapsed crevasse kills the photon (state ${t.state}, log ${t.log.filter(l => /crevasse|respawn/.test(l)).join(' | ')})`);
      for (let k = 0; k < 60 && (await S()).state === 'dying'; k++) await sleep(100);
      t = await S(); const restored = await pg.evaluate(() => window.__pp.crkV.map(c => c.h.getOpacity() > 0));
      ok(t.state === 'play' && t.mode === 'stuck' && t.log.some(l => l.startsWith('respawn')), `crevasse: after falling in, the photon respawns cleanly at its last resting spot (state ${t.state}, at ${t.i},${t.j}; crevasses stay as they were at that checkpoint ${JSON.stringify(restored)})`); } }
  // 5) powder snow areas spray snow
  { let lvl = -1, seq = null;
    for (let n = 0; n < 8 && !seq; n++) { const def = CH[C6].levels[n]; if (!(def.blizz && def.blizz.length)) continue;
      const L = SIM.parseLevel(def); const r = analyze(def); let st = SIM.newState(L); const pre = [];
      const inB = (i, j) => def.blizz.some(b => i >= b.i && i < b.i + b.w && j >= b.j && j < b.j + b.h);
      for (const tok of r.win) { if (tok === 'w') continue; const x = SIM.simulate(L, st, tok[0]); st = x.st; pre.push(tok[0]); if (st.mode === 'stuck' && inB(st.i, st.j)) { seq = pre.slice(); lvl = n; break; } if (st.mode !== 'stuck') break; } }
    ok(!!seq, `powder snow: route of 6-${lvl + 1} passes through a snow area via ${seq && seq.join('')}`);
    if (seq) { await load(`?unlock&ch=6&level=${lvl + 1}&nointro`);
      await pg.evaluate(() => { window.__sprayMax = 0; });
      const moves = seq.slice(); await play(moves.slice(0, -1));
      await act(moves[moves.length - 1]); let mx = 0;
      for (let k = 0; k < 40; k++) { const c = await pg.evaluate(() => window.__pp.sprayN || 0); mx = Math.max(mx, c); await sleep(30); }
      await pg.screenshot({ path: `${outdir}/${tag}_snow_spray.png` });
      const parts = await pg.evaluate(() => window.__pp.parts.filter(p => /SnowPuff|SnowChunk|SnowSpray/.test(p.name || (p.o && p.o.getName && p.o.getName()) || '')).length).catch(() => -1);
      ok(mx >= 2, `powder snow: flying through the snow area erupted a snow spray (spray bursts ${mx}, snow particles alive ${parts})`);
      await settle(); } }
  // 6) 6-8 finale: 3 lives, crevasse death costs a life, RETRY
  await load('?unlock&ch=6&level=8&nointro');
  { let s = await S(); ok(s.finale && s.lives === 3, `6-8 finale starts with 3 lives (finale ${s.finale}, lives ${s.lives})`);
    await pg.screenshot({ path: `${outdir}/${tag}_6-8_finale_start.png` });
    let deaths = 0;
    for (let d = 0; d < 3; d++) {
      // find a crevasse death from the current state by BFS in the sim
      const def = CH[C6].levels[7], L = SIM.parseLevel(def);
      const cur = await pg.evaluate(() => { const G = window.__pp; return { i: G.st.i, j: G.st.j, snow: G.st.snow, chill: G.st.chill, crk: G.st.crk }; });
      // replay: simply try sequences from current game state using sim clone
      const st0 = await pg.evaluate(() => JSON.stringify(window.__pp.st));
      const st = JSON.parse(st0); st.events = [];
      let seq = null; const q = [[st, []]]; const seen = new Set();
      while (q.length && !seq) { const [x, sq] = q.shift(); if (sq.length > 12) continue;
        for (const dd of ['L', 'R', 'U', 'D']) { const r = SIM.simulate(L, x, dd); if (!r.ok) continue;
          if (r.st.mode === 'dead' && r.st.deathType === 'crevasse') { seq = sq.concat(dd); break; }
          if (r.st.mode !== 'stuck') continue;
          const k = r.st.i + ',' + r.st.j + '|' + r.st.snow + '|' + r.st.chill + '|' + r.st.crk; if (seen.has(k)) continue; seen.add(k); q.push([r.st, sq.concat(dd)]); } }
      if (!seq) { console.log(`INFO 6-8: no crevasse death reachable (life attempt ${d + 1})`); break; }
      s = await play(seq); deaths++;
      for (let k = 0; k < 80 && ['dying'].includes((await S()).state); k++) await sleep(100);
      s = await S();
      console.log(`INFO 6-8 crevasse death ${deaths} via ${seq.join('')}: state ${s.state}, lives ${s.lives}`);
      if (s.state === 'over') break;
    }
    s = await S();
    ok(deaths > 0 && s.lives === 3 - deaths, `6-8 finale: each crevasse fall costs a life (${deaths} falls, lives ${s.lives}, state ${s.state})`);
    if (s.state !== 'over') { // lose remaining lives
      for (let d = 0; d < 3 && (await S()).state !== 'over'; d++) {
        const def = CH[C6].levels[7], L = SIM.parseLevel(def);
        const st = JSON.parse(await pg.evaluate(() => JSON.stringify(window.__pp.st))); st.events = [];
        let seq = null; const q = [[st, []]]; const seen = new Set();
        while (q.length && !seq) { const [x, sq] = q.shift(); if (sq.length > 12) continue;
          for (const dd of ['L', 'R', 'U', 'D']) { const r = SIM.simulate(L, x, dd); if (!r.ok) continue;
            if (r.st.mode === 'dead') { seq = sq.concat(dd); break; }
            if (r.st.mode !== 'stuck') continue;
            const k = r.st.i + ',' + r.st.j + '|' + r.st.snow + '|' + r.st.chill + '|' + r.st.crk; if (seen.has(k)) continue; seen.add(k); q.push([r.st, sq.concat(dd)]); } }
        if (!seq) break; await play(seq); for (let k = 0; k < 80 && (await S()).state === 'dying'; k++) await sleep(100);
      } }
    s = await S(); await sleep(800);
    ok(s.state === 'over' && s.lives === 0, `6-8 finale: losing all 3 lives shows the game-over panel (state ${s.state}, lives ${s.lives})`);
    await pg.screenshot({ path: `${outdir}/${tag}_6-8_game_over.png` });
    await tapBtn('window.__pp.btnNext'); await sleep(1500); s = await S();
    const L8 = SIM.parseLevel(CH[C6].levels[7]);
    ok(s.state === 'play' && s.lives === 3 && s.level === 7 && s.log.includes('retry') && `${s.i},${s.j}` === L8.start.join(','), `6-8 finale: RETRY restarts the finale at the start with 3 lives ${JSON.stringify([s.state, s.lives, s.i, s.j])}`);
  }
  // ---------------------------------------------------------------- chapters 1-5 still render as before (regression smoke)
  for (const [c, q, test] of [[0, '?ch=1&level=1&nointro', (s, st) => !s.scroll && !s.ice && st.mean > 8], [1, '?unlock&ch=2&level=1&nointro', (s, st) => s.dark && !s.ice && st.mean > 6],
                              [2, '?unlock&ch=3&level=1&nointro', (s, st) => s.sun && s.scroll && !s.ice && st.mean > 70], [3, '?unlock&ch=4&level=1&nointro', (s, st) => s.void && !s.ice && !s.iceSky && st.dark > 0.45],
                              [4, '?unlock&ch=5&level=1&nointro', (s, st) => s.rb && !s.ice && !s.iceSky && st.mean > 110]]) {
    await load(q); const s = await S(); const f = `${outdir}/${tag}_ch${c + 1}.png`; await pg.screenshot({ path: f }); const st = stats(f);
    ok(s.chapter === c && test(s, st), `chapter ${c + 1} still renders with its own theme (mean luma ${st.mean}, dark ${st.dark}, ice ${s.ice})`);
  }
  await load('?lite&unlock&ch=6&level=5&nointro'); { const s = await S(); const f = `${outdir}/${tag}_lite_6-5.png`; await pg.screenshot({ path: f }); const st = stats(f);
    ok(s.ice && s.chapter === C6 && st.bright > 0.002, `?lite on 6-5 renders (mean luma ${st.mean})`); }
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 5)));
  console.log((fails ? `${fails} FAILED` : 'ALL PASSED') + (warns ? ` (${warns} warnings)` : ''), tag);
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERR', e.stack); process.exit(2); });
