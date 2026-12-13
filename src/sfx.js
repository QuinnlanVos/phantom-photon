/* Phantom Photon sound manager (Web Audio). Loaded as a plain <script> by patch_html.py -> window.PPSfx. Never throws.
 * play(name, {vol, rate, jitter}); unlock on first touch/click/key (iOS + Edge WebKit); mute persisted in localStorage 'pp_muted'. */
(function () {
  'use strict';
  var NAMES = ['swipe', 'wall_hit', 'shard', 'clear', 'record', 'ui_click', 'hazard_hit', 'snow_break', 'ice_clink', 'ice_crack', 'powder_snow', 'prism_chime'];
  var Ctx = null; try { Ctx = window.AudioContext || window.webkitAudioContext; } catch (e) {}
  var cs = null; try { cs = document.currentScript; } catch (e) {}
  var ver = ''; try { var m = /[?&]v=([\w]+)/.exec((cs && cs.src) || ''); ver = m ? '?v=' + m[1] : ''; } catch (e) {}
  var base = 'sfx/'; try { if (cs && cs.src) base = cs.src.replace(/[^\/]*$/, '').replace(/\?.*$/, '') + 'sfx/'; } catch (e) {}
  var S = { names: NAMES, supported: !!Ctx, ctx: null, master: null, raw: {}, buf: {}, failed: {}, log: [], count: 0, unlocked: false, shardN: 0, last: {}, voices: 0 };
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  S.muted = lsGet('pp_muted') === '1';

  // pre-fetch the compressed files right away (no AudioContext needed); decode once a context exists
  function prefetch() {
    NAMES.forEach(function (n) {
      try {
        var x = new XMLHttpRequest(); x.open('GET', base + n + '.mp3' + ver, true); x.responseType = 'arraybuffer';
        x.onload = function () { if ((x.status === 200 || x.status === 0) && x.response && x.response.byteLength) { S.raw[n] = x.response; decodeOne(n); } else S.failed[n] = 'http ' + x.status; };
        x.onerror = function () { S.failed[n] = 'network'; };
        x.send();
      } catch (e) { S.failed[n] = String(e); }
    });
  }
  // decode with an OfflineAudioContext right away (works without a user gesture, so the first tap already has sound); falls back to the live context
  var OCtx = null; try { OCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext; } catch (e) {}
  function decodeOne(n, viaLive) {
    var dc = null;
    if (!viaLive && OCtx) { try { dc = S.dctx || (S.dctx = new OCtx(1, 1, 44100)); } catch (e) { dc = null; } }
    if (!dc) dc = S.ctx;
    if (!dc || !S.raw[n] || S.buf[n] || (S.decoding && S.decoding[n] === (viaLive ? 2 : 1))) return;
    (S.decoding = S.decoding || {})[n] = viaLive || !OCtx ? 2 : 1;
    var data = S.raw[n].slice(0), done = false;
    function ok(b) { if (!done) { done = true; S.buf[n] = b; } }
    function bad(e) { if (!done) { done = true; if (dc !== S.ctx) { S.ofail = S.ofail || {}; S.ofail[n] = 1; if (S.ctx) decodeOne(n, true); } else S.failed[n] = 'decode ' + e; } }
    try { var p = dc.decodeAudioData(data, ok, bad); if (p && p.then) p.then(ok, bad); } catch (e) { bad(e); }   // callback form for old WebKit, promise form for new
  }
  function decodeAll() { NAMES.forEach(function (n) { if (!S.buf[n] && ((S.ofail && S.ofail[n]) || !OCtx)) decodeOne(n, true); }); }

  function ensure() {
    if (!Ctx) return null;
    if (!S.ctx) {
      try { S.ctx = new Ctx(); S.master = S.ctx.createGain(); S.master.gain.value = 0.9; S.master.connect(S.ctx.destination); decodeAll(); } catch (e) { S.ctx = null; S.supported = false; return null; }
    }
    return S.ctx;
  }
  function silent(c) { try { var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start ? s.start(0) : s.noteOn(0); } catch (e) {} }
  function resume() {
    var c = S.ctx; if (!c) return;
    try { if (c.state !== 'running') { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
  }
  function unlock() {
    try {
      var c = ensure(); if (!c) return;
      resume(); silent(c);
      if (c.state === 'running') S.unlocked = true;
    } catch (e) {}
  }
  S.unlock = unlock;
  ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'click', 'keydown'].forEach(function (ev) { try { window.addEventListener(ev, unlock, { capture: true, passive: true }); } catch (e) { try { window.addEventListener(ev, unlock, true); } catch (e2) {} } });
  try { document.addEventListener('visibilitychange', function () { if (!document.hidden) { resume(); } else { /* iOS suspends on its own */ } }); window.addEventListener('pageshow', resume); window.addEventListener('focus', resume); } catch (e) {}

  S.setMuted = function (m) { S.muted = !!m; lsSet('pp_muted', S.muted ? '1' : '0'); try { if (S.master) S.master.gain.value = S.muted ? 0 : 0.9; } catch (e) {} return S.muted; };
  S.toggleMute = function () { return S.setMuted(!S.muted); };
  S.resetShards = function () { S.shardN = 0; };
  S.ready = function () { var n = 0; for (var k in S.buf) n++; return n; };

  // play(name, {vol: 0..1.5, rate: playback rate (pitch), jitter: +-fraction random pitch, minGap: ms rate limit})
  S.play = function (name, o) {
    try {
      o = o || {}; var now = Date.now();
      if (o.minGap && S.last[name] && now - S.last[name] < o.minGap) return false;
      S.log.push(name); if (S.log.length > 300) S.log.shift(); S.count++;     // logged even when muted/locked so tests can see what the game asked for
      if (S.muted) return false;
      var c = S.ctx; if (!c) return false;
      if (c.state !== 'running') resume();
      var b = S.buf[name]; if (!b) { if (S.raw[name]) decodeOne(name); return false; }
      if (S.voices > 14) return false;
      S.last[name] = now;
      var src = c.createBufferSource(); src.buffer = b;
      var r = (o.rate || 1) * (o.jitter ? 1 + (Math.random() * 2 - 1) * o.jitter : 1);
      src.playbackRate.value = Math.max(0.25, Math.min(4, r));
      var g = c.createGain(); g.gain.value = o.vol === undefined ? 1 : o.vol;
      src.connect(g); g.connect(S.master);
      S.voices++; src.onended = function () { S.voices = Math.max(0, S.voices - 1); try { g.disconnect(); } catch (e) {} };
      src.start ? src.start(0) : src.noteOn(0);
      return true;
    } catch (e) { return false; }
  };
  // shard pickups: pitch climbs 1.0, 1.08, 1.16, 1.25, 1.34 ... per consecutive shard in the level
  var SHARD_STEPS = [1.0, 1.08, 1.16, 1.25, 1.34, 1.44, 1.54, 1.65];
  S.shard = function () { var n = S.shardN++; return S.play('shard', { rate: SHARD_STEPS[Math.min(n, SHARD_STEPS.length - 1)], vol: 0.9 }); };
  // level clear fanfare, and the record sting ~220 ms later on a NEW RECORD
  S.clear = function (newRecord) { var ok = S.play('clear', { vol: 0.9 }); if (newRecord) setTimeout(function () { S.play('record', { vol: 0.85 }); }, 220); return ok; };
  S.recordLater = function () { setTimeout(function () { S.play('record', { vol: 0.85 }); }, 220); };

  window.PPSfx = S;
  prefetch();
})();
