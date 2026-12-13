
// ------------------------------------------------------------------ CHAPTER INTRO PREVIEW (polish): juicy themed 4s card when a chapter begins
const INTRO_SUB = ['AWAKEN THE LIGHT', 'DARE THE DARKNESS', 'RIDE THE SOLAR WINDS', 'BRAVE THE COSMIC STORM', 'CHASE THE RAINBOW', 'BRAVE THE HEART OF WINTER'];
const INTRO_TH = [
  { bg: '3;8;26', acc: '120;240;255', acc2: '255;90;210', title: '170;245;255' },
  { bg: '5;3;16', acc: '190;130;255', acc2: '255;150;80', title: '220;190;255' },
  { bg: '64;26;8', acc: '255;205;90', acc2: '255;140;60', title: '255;230;150' },
  { bg: '4;5;12', acc: '255;160;90', acc2: '255;230;190', title: '255;215;170' },
  { bg: '70;40;128', acc: '255;130;230', acc2: '120;235;255', title: '255;255;255' },
  { bg: '3;10;30', acc: '110;255;200', acc2: '185;125;255', title: '205;255;240' },
];
const INTRO_DUR = 4.0, INTRO_SKIP_AT = 0.8, INTRO_OUT = 0.4;
function ip(th, name, x, y, z, blend) { const o = mk(name, 'UI', x, y, z, blend !== false); o.__ip = true; th.objs.push(o); return o; }
function startIntro(c) {
  const th = INTRO_TH[c] || INTRO_TH[0], lite = LIB.lite;
  const I = G.intro = { c, t: 0, out: 0, skip: false, objs: [], fx: [], th, done: {} };
  G.introCount = (G.introCount || 0) + 1; G.log.push('intro-start ' + (c + 1));
  I.bg = ip(I, 'Flash', 0, 0, 210, false); I.bg.setColor(th.bg);
  I.glowA = ip(I, 'Soft', 0, 0, 211); I.glowA.setColor(th.acc);
  I.glowB = ip(I, 'Soft', 0, 0, 211); I.glowB.setColor(th.acc2);
  const N = lite ? 0.5 : 1;
  if (c === 0) {          // Awakening: neon grid + cyan photon streaks
    I.grid = []; const gx = 9, gy = 16;
    for (let k = 0; k <= gx; k++) { const o = ip(I, 'Flash', 0, 0, 212); o.setColor(k % 3 ? th.acc : th.acc2); I.grid.push({ o, v: true, k: k / gx }); }
    for (let k = 0; k <= gy; k++) { const o = ip(I, 'Flash', 0, 0, 212); o.setColor(k % 3 ? th.acc : th.acc2); I.grid.push({ o, v: false, k: k / gy }); }
    I.streaks = []; for (let k = 0; k < Math.round(16 * N); k++) { const o = ip(I, 'Beam', 0, 0, 213); o.setColor(k % 4 === 0 ? '255;255;255' : k % 3 ? th.acc : th.acc2);
      I.streaks.push({ o, y: Math.random(), ph: Math.random(), sp: rand(0.55, 1.1), w: rand(0.5, 1.4) }); }
    I.core = ip(I, 'OrbHalo', 0, 0, 214); I.core.setColor(th.acc); I.orb = ip(I, 'Orb', 0, 0, 215);
    I.rings = [0, 1, 2].map(() => { const o = ip(I, 'RingW', 0, 0, 213); o.setColor(th.acc); return o; });
  } else if (c === 1) {   // The Abyss: void, burning star, black-hole vortex rings
    I.stars = []; for (let k = 0; k < Math.round(40 * N); k++) { const o = ip(I, 'SparkW', 0, 0, 212); o.setColor('220;220;255'); I.stars.push({ o, x: Math.random(), y: Math.random(), ph: rand(0, 6.28), s: rand(0.2, 0.5) }); }
    I.bhGlow = ip(I, 'BhGlow', 0, 0, 213); I.bhGlow.setColor('190;120;255');
    I.rings = [0, 1, 2].map((k) => { const o = ip(I, k === 2 ? 'BhRange' : 'BhSwirl', 0, 0, 214); o.setColor(k === 1 ? '255;150;210' : '170;130;255'); return o; });
    I.disk = ip(I, 'BhDisk', 0, 0, 215); I.core = ip(I, 'BhCore', 0, 0, 216, false);
    I.starGlow = ip(I, 'StarGlow', 0, 0, 213); I.starGlow.setColor('255;170;80');
    I.star = ip(I, 'StarDisc', 0, 0, 214, false);
    I.corona = ip(I, 'StarCorona', 0, 0, 213); I.corona.setColor('255;150;70');
  } else if (c === 2) {   // Solar Winds: golden sunbeams, wind chevrons, embers
    I.sun = ip(I, 'SunGlow', 0, 0, 212); I.sun.setColor('255;220;130');
    I.rays = []; for (let k = 0; k < 12; k++) { const o = ip(I, 'SunShaft', 0, 0, 212); o.setColor(k % 2 ? '255;215;120' : '255;180;80'); I.rays.push(o); }
    I.chevs = []; for (let k = 0; k < Math.round(18 * N) + 4; k++) { const o = ip(I, 'WindChev', 0, 0, 213); o.setColor(k % 3 ? '255;220;130' : '255;255;230');
      I.chevs.push({ o, x: Math.random(), y: Math.random(), sp: rand(0.35, 0.8), s: rand(0.35, 0.7) }); }
    I.embers = []; for (let k = 0; k < Math.round(34 * N); k++) { const o = ip(I, 'SparkW', 0, 0, 214); o.setColor(k % 2 ? '255;190;80' : '255;240;180');
      I.embers.push({ o, x: Math.random(), y: Math.random(), sp: rand(0.08, 0.22), ph: rand(0, 6.28), s: rand(0.25, 0.6) }); }
  } else if (c === 3) {   // Rocks from Space: drifting asteroids, meteor streaks, stardust
    I.stars = []; for (let k = 0; k < Math.round(50 * N); k++) { const o = ip(I, 'PinStar', 0, 0, 212); I.stars.push({ o, x: Math.random(), y: Math.random(), ph: rand(0, 6.28) }); }
    I.rocks = []; for (let k = 0; k < 7; k++) { const o = ip(I, 'Asteroid', 0, 0, 213, false); o.setAnimation(k % 3); I.rocks.push({ o, x: Math.random(), y: Math.random(), sp: rand(0.03, 0.09), rot: rand(-40, 40), a: rand(0, 360), s: rand(0.18, 0.42) }); }
    I.mets = []; for (let k = 0; k < Math.round(9 * N) + 2; k++) { const o = ip(I, 'Beam', 0, 0, 214); o.setColor(k % 3 ? '255;190;110' : '255;255;240'); o.setAngle(125);
      const hd = ip(I, 'Soft', 0, 0, 214); hd.setColor('255;220;160');
      I.mets.push({ o, hd, ph: Math.random(), sp: rand(0.45, 0.8), x: Math.random() }); }
  } else if (c === 4) {   // Song of Rainbows: rainbow arcs, prism refraction, rain shimmer
    I.bows = [0, 1].map((k) => { const o = ip(I, 'Bow', 0, 0, 212); o.setAnimation(k ? 5 : 0); return o; });
    I.prism = ip(I, 'Prism', 0, 0, 214, false);
    I.beams = RBSEQ.map((col) => { const o = ip(I, 'Beam', 0, 0, 213); o.setColor(col); return o; });
    I.inBeam = ip(I, 'Beam', 0, 0, 213); I.inBeam.setColor('255;255;255');
    I.rain = []; for (let k = 0; k < Math.round(46 * N); k++) { const o = ip(I, 'RainDrop', 0, 0, 213); o.setColor(RBSEQ[k % 6]); o.setAngle(12);
      I.rain.push({ o, x: Math.random(), y: Math.random(), sp: rand(0.5, 1.0), s: rand(0.5, 1.0) }); }
    I.spark = []; for (let k = 0; k < Math.round(24 * N); k++) { const o = ip(I, 'SparkW', 0, 0, 214); o.setColor(RBSEQ[k % 6]); I.spark.push({ o, x: Math.random(), y: Math.random(), ph: rand(0, 6.28) }); }
  } else {                // Frozen Light: aurora curtains, blizzard snow, crystal glints
    I.aur = []; for (let k = 0; k < 4; k++) { const o = ip(I, 'Aurora', 0, 0, 212); o.setColor(k % 2 ? '180;120;255' : '90;255;190'); I.aur.push({ o, k }); }
    I.mist = []; for (let k = 0; k < 5; k++) { const o = ip(I, 'Mist', 0, 0, 213, false); o.setColor('210;230;255'); I.mist.push({ o, k }); }
    I.snow = []; for (let k = 0; k < Math.round(60 * N); k++) { const o = ip(I, 'Snowflake', 0, 0, 214); I.snow.push({ o, x: Math.random(), y: Math.random(), sp: rand(0.12, 0.3), ph: rand(0, 6.28), s: rand(0.3, 0.8) }); }
    I.glints = []; for (let k = 0; k < Math.round(16 * N); k++) { const o = ip(I, 'SparkW', 0, 0, 215); o.setColor(k % 2 ? '200;240;255' : '255;255;255'); I.glints.push({ o, x: Math.random(), y: Math.random(), ph: rand(0, 6.28) }); }
    I.boost = ip(I, 'AuroraBoost', 0, 0, 213); I.boost.setColor('120;255;200');
  }
  I.sweep = ip(I, 'Beam', 0, 0, 220); I.sweep.setColor('255;255;255');
  I.flash = ip(I, 'Flash', 0, 0, 226, false); I.flash.setColor('255;255;255');
  I.tCh = ip(I, 'HeadText', 0, 0, 222, false); I.tCh.setString('CHAPTER ' + (c + 1)); I.tCh.setColor(th.acc);
  I.tTitle = ip(I, 'ChapterText', 0, 0, 222, false); I.tTitle.setString(LIB.CHAPTERS[c].name.toUpperCase()); I.tTitle.setColor(th.title);
  I.tGlow = ip(I, 'ChapterText', 0, 0, 221); I.tGlow.setString(LIB.CHAPTERS[c].name.toUpperCase()); I.tGlow.setColor(th.acc);
  I.tSub = ip(I, 'SubText', 0, 0, 222, false); I.tSub.setString(INTRO_SUB[c] || ''); I.tSub.setColor('235;245;255');
  I.line = ip(I, 'Flash', 0, 0, 222); I.line.setColor(th.acc);
  I.tSkip = ip(I, 'SubText', 0, 0, 222, false); I.tSkip.setString('TAP TO SKIP'); I.tSkip.setColor('220;230;255');
  for (const o of I.objs) o.setOpacity(0);
}
function skipIntro() { const I = G.intro; if (!I || I.skip || I.t < INTRO_SKIP_AT) return; I.skip = true; G.log.push('intro-skip ' + I.t.toFixed(2)); }
function endIntro() {
  const I = G.intro; if (!I) return;
  for (const o of I.objs) del(o);
  G.intro = null; G.log.push('intro-end'); G.flash = Math.max(G.flash, 0.35);
  if (!G.timerOn && G.state === 'play') { G.timerOn = true; G.log.push('timer-start'); }
}
function introTapCheck() {
  const I = G.intro; if (!I) return;
  if (C.ptr.released && C.ptr.moved < 30 && !C.ptr.introUsed) skipIntro();
}
function updateIntro() {
  const I = G.intro; if (!I) return;
  const UW = C.UW, UH = C.UH, cx = UW / 2, cy = UH / 2, lite = LIB.lite;
  I.t += rdt; const t = I.t, c = I.c;
  if (I.skip) I.out += rdt;
  if (t >= INTRO_DUR) I.out += rdt;
  if (I.out >= INTRO_OUT) { endIntro(); return; }
  const fadeIn = clamp01(t / 0.3), outA = 1 - clamp01(I.out / INTRO_OUT), A = fadeIn * outA;
  const full = (o, x, y, w, h) => { o.setPosition(x, y); o.setWidth(w); o.setHeight(h); };
  full(I.bg, -20, -20, UW + 40, UH + 40); I.bg.setOpacity(245 * Math.min(1, t / 0.25) * outA);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  I.glowA.setPosition(cx - UW * 0.25, cy - UH * 0.18); I.glowA.setScaleX(UW / 256 * 1.6); I.glowA.setScaleY(UH / 256 * 0.9); I.glowA.setOpacity((50 + 40 * pulse) * A);
  I.glowB.setPosition(cx + UW * 0.25, cy + UH * 0.2); I.glowB.setScaleX(UW / 256 * 1.5); I.glowB.setScaleY(UH / 256 * 0.8); I.glowB.setOpacity((40 + 40 * (1 - pulse)) * A);
  const set = (o, x, y, sx, sy, a, ang) => { o.setPosition(x, y); o.setScaleX(sx); if (sy !== undefined) o.setScaleY(sy); o.setOpacity(a * A); if (ang !== undefined) o.setAngle(ang); };
  const burst = (t0) => clamp01((t - t0) / 0.6);
  if (c === 0) {
    const gx = 9;
    for (const g of I.grid) { const wave = 0.5 + 0.5 * Math.sin(t * 3 - g.k * 8);
      if (g.v) full(g.o, g.k * UW - 1.5, 0, 3, UH); else full(g.o, 0, g.k * UH - 1.5, UW, 3);
      g.o.setOpacity((18 + 70 * wave * wave) * A); }
    for (const s of I.streaks) { const u = (s.ph + t * s.sp) % 1.3 - 0.15; set(s.o, -UW * 0.2 + u * UW * 1.4, s.y * UH, s.w * 1.2, 0.25, 200 * Math.sin(Math.PI * clamp01(u)), -8); }
    const b = ease(burst(0.15)), by = cy - UH * 0.2;
    set(I.core, cx, by, 0.9 * b * (1 + 0.08 * pulse), 0.9 * b * (1 + 0.08 * pulse), 200 * b);
    set(I.orb, cx, by, 0.55 * b, 0.55 * b, 255 * b);
    I.rings.forEach((o, k) => { const u = ((t * 0.8 + k / 3) % 1); set(o, cx, by, 0.2 + u * 2.4, 0.2 + u * 2.4, 200 * (1 - u) * b); });
    if (t > 0.15 && !I.done.burst) { I.done.burst = 1; C.shake = Math.max(C.shake, 6); }
  } else if (c === 1) {
    for (const s of I.stars) set(s.o, s.x * UW, s.y * UH, s.s, s.s, 120 + 100 * Math.sin(t * 2 + s.ph));
    const by = cy - UH * 0.21, b = ease(burst(0.1));
    set(I.bhGlow, cx, by, 0.9 * b, 0.9 * b, 150 * b);
    I.rings.forEach((o, k) => set(o, cx, by, (0.42 + k * 0.16) * b, (0.42 + k * 0.16) * b * (k === 2 ? 1 : 0.8), (190 - k * 40) * b, t * (k % 2 ? -40 : 55) + k * 60));
    set(I.disk, cx, by, 0.5 * b, 0.5 * b, 230 * b, t * 70);
    set(I.core, cx, by, 0.55 * b, 0.55 * b, 255 * b);
    const sx = cx + UW * 0.33, sy = by - UH * 0.1, fl = 0.5 + 0.5 * Math.sin(t * 5);
    set(I.starGlow, sx, sy, 0.55 + 0.08 * fl, 0.55 + 0.08 * fl, 170 * b);
    set(I.corona, sx, sy, 0.32 + 0.04 * fl, 0.32 + 0.04 * fl, 200 * b, t * 10);
    set(I.star, sx, sy, 0.42 * b, 0.42 * b, 255 * b);
  } else if (c === 2) {
    const sx = cx, sy = cy - UH * 0.24, b = ease(burst(0.05));
    set(I.sun, sx, sy, 3.2 * b, 3.2 * b, 220 * b);
    I.rays.forEach((o, k) => { const a = k * 30 + t * 14, r = 90; set(o, sx + Math.cos(a * Math.PI / 180) * r * 0, sy, 0.7, 1.3 * b, (70 + 50 * Math.sin(t * 2 + k)) * b, a + 180); o.setPosition(sx, sy); });
    for (const v of I.chevs) { const u = (v.x + t * v.sp) % 1.2 - 0.1; set(v.o, u * UW, v.y * UH, v.s, v.s, 190, 90); }
    for (const e of I.embers) { const y = 1 - ((e.y + t * e.sp) % 1.1); set(e.o, e.x * UW + Math.sin(t * 1.5 + e.ph) * 30, y * UH, e.s, e.s, 200); }
  } else if (c === 3) {
    for (const s of I.stars) set(s.o, s.x * UW, s.y * UH, 0.6, 0.6, 120 + 100 * Math.sin(t * 3 + s.ph));
    for (const r of I.rocks) { const u = (r.x + t * r.sp) % 1.2 - 0.1; set(r.o, u * UW, r.y * UH, r.s, r.s, 255, r.a + t * r.rot); }
    for (const m of I.mets) { const u = (m.ph + t * m.sp) % 1.4 - 0.2, x = m.x * UW * 1.3 - u * UW * 0.7, y = -UH * 0.1 + u * UH * 1.2;
      set(m.o, x, y, 1.1, 0.3, 230 * Math.sin(Math.PI * clamp01(u)), 125); set(m.hd, x - 40, y + 55, 0.25, 0.25, 230 * Math.sin(Math.PI * clamp01(u))); }
  } else if (c === 4) {
    const b = ease(burst(0.05));
    I.bows.forEach((o, k) => { const u = ease(clamp01((t - 0.1 - k * 0.25) / 0.9)); set(o, cx + (k ? UW * 0.05 : -UW * 0.05), cy - UH * 0.2 + (1 - u) * 80, (k ? 0.55 : 0.75) * (0.6 + 0.4 * u), (k ? 0.55 : 0.75) * (0.6 + 0.4 * u), (k ? 150 : 235) * u, k ? 180 : 0); });
    const px = cx, py = cy - UH * 0.2;
    set(I.prism, px, py, 0.9 * b * (1 + 0.05 * pulse), 0.9 * b, 255 * b, t * 20);
    set(I.inBeam, px - UW * 0.32, py, 1.3 * b, 0.35, 220 * b, 0);
    I.beams.forEach((o, k) => { const a = -25 + k * 10; set(o, px + 30, py, 1.3 * b, 0.18, 230 * b, a); });
    for (const r of I.rain) { const y = (r.y + t * r.sp) % 1.1 - 0.05; set(r.o, r.x * UW + y * UH * 0.2, y * UH, r.s, r.s, 190); }
    for (const s of I.spark) set(s.o, s.x * UW, s.y * UH, 0.5, 0.5, 80 + 160 * Math.max(0, Math.sin(t * 4 + s.ph)));
  } else {
    const b = ease(burst(0.05));
    I.aur.forEach(({ o, k }) => { const sway = Math.sin(t * 0.9 + k * 1.3) * UW * 0.06; set(o, cx + (k - 1.5) * UW * 0.22 + sway, cy - UH * 0.3 + Math.sin(t * 1.3 + k) * 20, UW / 768 * 0.75, UH / 320 * 0.75, (120 + 60 * Math.sin(t * 1.7 + k)) * b, Math.sin(t * 0.7 + k) * 6); });
    I.mist.forEach(({ o, k }) => set(o, ((k / 5 + t * 0.03) % 1.2 - 0.1) * UW, UH * (0.2 + 0.15 * k), 2.2, 1.6, 50 * b));
    for (const s of I.snow) { const y = (s.y + t * s.sp) % 1.1 - 0.05; set(s.o, s.x * UW + Math.sin(t * 1.2 + s.ph) * 25 + y * UW * 0.25, y * UH, s.s, s.s, 220, t * 40 + s.ph * 50); }
    for (const g of I.glints) { const q = Math.max(0, Math.sin(t * 3 + g.ph)); set(g.o, g.x * UW, g.y * UH, 0.3 + 0.7 * q, 0.3 + 0.7 * q, 255 * q, 45); }
    set(I.boost, cx, cy - UH * 0.2, 1.3 * b * (1 + 0.06 * pulse), 1.3 * b * (1 + 0.06 * pulse), 200 * b, t * 25);
  }
  // light sweep across the title as it lands
  const sw = clamp01((t - 0.75) / 0.7);
  set(I.sweep, -UW * 0.2 + sw * UW * 1.4, cy + UH * 0.07, 1.6, 6, sw > 0 && sw < 1 ? 150 * Math.sin(Math.PI * sw) : 0, 80);
  // flash on entrance of the title
  const fl = t > 0.55 && t < 0.95 ? 1 - (t - 0.55) / 0.4 : 0;
  full(I.flash, -20, -20, UW + 40, UH + 40); I.flash.setOpacity(Math.max(120 * fl, I.out > 0 ? 200 * Math.sin(Math.PI * clamp01(I.out / INTRO_OUT)) * (I.skip ? 0.6 : 1) : 0) * fadeIn);
  if (t > 0.55 && !I.done.flash) { I.done.flash = 1; C.shake = Math.max(C.shake, 5); }
  // typography
  const ty = cy + UH * 0.07, W1 = Math.min(UW - 50, 680);
  const inCh = ease(clamp01((t - 0.2) / 0.5)), inT = LIB.easeBack(clamp01((t - 0.5) / 0.6)), inS = ease(clamp01((t - 1.0) / 0.5));
  const fit = (o, maxW, base) => { o.setScale(base); const w = o.getWidth(); if (w > maxW) o.setScale(base * maxW / w); };
  fit(I.tCh, W1, 1.0); I.tCh.setPosition(cx - I.tCh.getWidth() / 2, ty - 110 - (1 - inCh) * 40); I.tCh.setOpacity(255 * inCh * A);
  fit(I.tTitle, W1, 1.25 * (0.7 + 0.3 * inT)); fit(I.tGlow, W1, 1.25 * (0.7 + 0.3 * inT) * 1.03);
  I.tTitle.setPosition(cx - I.tTitle.getWidth() / 2, ty - 40); I.tTitle.setOpacity(255 * clamp01(inT) * A);
  I.tGlow.setPosition(cx - I.tGlow.getWidth() / 2, ty - 40); I.tGlow.setOpacity((110 + 70 * pulse) * clamp01(inT) * A);
  const lw = W1 * 0.7 * ease(clamp01((t - 0.9) / 0.6)); full(I.line, cx - lw / 2, ty + 62, lw, 3); I.line.setOpacity(220 * A);
  fit(I.tSub, W1, 1.25); I.tSub.setPosition(cx - I.tSub.getWidth() / 2, ty + 80 + (1 - inS) * 20); I.tSub.setOpacity(240 * inS * A);
  const sk = clamp01((t - INTRO_SKIP_AT) / 0.4) * (0.55 + 0.25 * pulse);
  I.tSkip.setScale(0.9); I.tSkip.setPosition(cx - I.tSkip.getWidth() / 2, UH - 110); I.tSkip.setOpacity(255 * sk * A * (I.skip ? 0 : 1));
}
