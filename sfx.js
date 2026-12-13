/* Phantom Photon sound manager (Web Audio). Loaded as a plain <script> by patch_html.py -> window.PPSfx. Never throws.
 * play(name, {vol, rate, jitter, minGap}); mute persisted in localStorage 'pp_muted'.
 * iPhone/WebKit (Safari + Edge) notes:
 *  - a bare AudioContext uses the "ambient" audio session, which the hardware Silent switch mutes -> we set navigator.audioSession.type = 'playback'
 *    and also play a silent looping <audio> element inside the first gesture (older iOS) so the session becomes "playback";
 *  - buffers are decoded on the LIVE AudioContext (created synchronously in the gesture), never on an OfflineAudioContext;
 *  - the context can be 'suspended' or iOS-only 'interrupted' (calls, app switch): any state !== 'running' is resumed on every gesture / play / visibilitychange. */
(function () {
  'use strict';
  var NAMES = ['swipe', 'wall_hit', 'shard', 'clear', 'record', 'ui_click', 'hazard_hit', 'snow_break', 'ice_clink', 'ice_crack', 'powder_snow', 'prism_chime'];
  var FIRST = ['ui_click', 'swipe', 'wall_hit'];      // decoded first on the first gesture (the very first tap is usually a button)
  var Ctx = null; try { Ctx = window.AudioContext || window.webkitAudioContext; } catch (e) {}
  var cs = null; try { cs = document.currentScript; } catch (e) {}
  var ver = ''; try { var m = /[?&]v=([\w]+)/.exec((cs && cs.src) || ''); ver = m ? '?v=' + m[1] : ''; } catch (e) {}
  var base = 'sfx/'; try { if (cs && cs.src) base = cs.src.replace(/\?.*$/, '').replace(/[^\/]*$/, '') + 'sfx/'; } catch (e) {}
  var S = { names: NAMES, supported: !!Ctx, ctx: null, master: null, raw: {}, buf: {}, failed: {}, log: [], count: 0, unlocked: false, htmlUnlocked: false, shardN: 0, last: {}, voices: 0, pending: [], decoding: {}, el: null };
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  S.muted = lsGet('pp_muted') === '1';

  // ---- iOS audio session: "playback" ignores the Silent switch
  function session() { try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} }
  session();

  // ---- silent looping <audio> (tiny generated WAV): switches older iOS from ambient to playback inside the gesture
  function silentWavURI() {
    try {
      var n = 800, b = new Uint8Array(44 + n), d = new DataView(b.buffer), w = function (o, s) { for (var i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
      w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
      d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
      for (var i = 0; i < n; i++) b[44 + i] = 128;
      var s = ''; for (var j = 0; j < b.length; j++) s += String.fromCharCode(b[j]);
      return 'data:audio/wav;base64,' + btoa(s);
    } catch (e) { return ''; }
  }
  function htmlUnlock() {
    try {
      if (!S.el) {
        var a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.setAttribute('webkit-playsinline', ''); a.preload = 'auto'; a.loop = true; a.src = silentWavURI();
        a.volume = 0.01; S.el = a;      // not muted: a muted element does not switch the session
      }
      if (S.el.paused && !document.hidden) { var p = S.el.play(); if (p && p.then) p.then(function () { S.htmlUnlocked = true; }, function () { S.htmlUnlocked = false; }); else S.htmlUnlocked = true; }
      else if (!S.el.paused) S.htmlUnlocked = true;
    } catch (e) {}
  }

  // ---- fetch the compressed files right away (no gesture needed); decode as soon as the live context exists
  function prefetch() {
    NAMES.forEach(function (n) {
      try {
        var x = new XMLHttpRequest(); x.open('GET', base + n + '.mp3' + ver, true); x.responseType = 'arraybuffer';
        x.onload = function () { if ((x.status === 200 || x.status === 0) && x.response && x.response.byteLength) { S.raw[n] = x.response; if (S.ctx) { queue.push(n); if (!Object.keys(S.decoding).some(function (k) { return S.decoding[k] && !S.buf[k]; })) nextDecode(); } } else S.failed[n] = 'http ' + x.status; };
        x.onerror = function () { S.failed[n] = 'network'; };
        x.send();
      } catch (e) { S.failed[n] = String(e); }
    });
  }
  function decodeOne(n, fromQueue) {
    var c = S.ctx; if (!c || !S.raw[n] || S.buf[n] || S.decoding[n]) { if (fromQueue) nextDecode(); return; }
    S.decoding[n] = 1; var data = S.raw[n].slice(0), done = false;
    function ok(b) { if (done) return; done = true; S.buf[n] = b; flushPending(n); nextDecode(); }
    function bad(e) { if (done) return; done = true; S.decoding[n] = 0; S.failed[n] = 'decode ' + e; nextDecode(); }
    try { var p = c.decodeAudioData(data, ok, bad); if (p && p.then) p.then(ok, bad); } catch (e) { bad(e); }     // callback form (old WebKit) + promise form
  }
  // decode one file at a time, most urgent first (the tap that unlocked audio is usually a button), so the first sounds are ready ASAP even on a busy main thread
  var queue = [];
  function nextDecode() { while (queue.length) { var n = queue.shift(); if (S.raw[n] && !S.buf[n] && !S.decoding[n]) { decodeOne(n, true); return; } } }
  function decodeAll() { queue = FIRST.concat(NAMES.filter(function (n) { return FIRST.indexOf(n) < 0; })); nextDecode(); }
  function flushPending(n) {   // a sound requested before its buffer was ready plays now if it is still fresh (<= 400 ms)
    var now = Date.now(), keep = [];
    for (var i = 0; i < S.pending.length; i++) { var q = S.pending[i]; if (q.n === n) { if (now - q.t <= 400) S.play(n, q.o, true); } else keep.push(q); }
    S.pending = keep;
  }

  function htmlPlay(name, o) {
    try {
      var url = S.urls = S.urls || {}; if (!url[name]) url[name] = URL.createObjectURL(new Blob([S.raw[name]], { type: 'audio/mpeg' }));
      var a = new Audio(url[name]); a.setAttribute('playsinline', ''); try { a.volume = Math.max(0, Math.min(1, o.vol === undefined ? 1 : o.vol)); } catch (e) {}
      try { a.playbackRate = Math.max(0.5, Math.min(2, o.rate || 1)); } catch (e) {}
      var p = a.play(); if (p && p.catch) p.catch(function () {});
      S.started = (S.started || 0) + 1; S.htmlPlays = (S.htmlPlays || 0) + 1; return true;
    } catch (e) { return false; }
  }
  function ensure() {
    if (!Ctx) return null;
    if (!S.ctx) {
      try {
        S.ctx = new Ctx(); S.master = S.ctx.createGain(); S.master.gain.value = S.muted ? 0 : 1.0; S.master.connect(S.ctx.destination);
        try { S.ctx.onstatechange = function () { if (S.ctx.state === 'running') S.unlocked = true; }; } catch (e) {}
        decodeAll();
      } catch (e) { S.ctx = null; S.supported = false; return null; }
    }
    return S.ctx;
  }
  function silent(c) { try { var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(S.master || c.destination); s.start ? s.start(0) : s.noteOn(0); } catch (e) {} }
  function resume() {
    var c = S.ctx; if (!c) return;
    try { if (c.state !== 'running') { var p = c.resume(); if (p && p.then) p.then(function () { if (c.state === 'running') S.unlocked = true; }, function () {}); } } catch (e) {}   // 'suspended' and iOS 'interrupted'
  }
  // called inside every user gesture (touchstart/touchend/pointerdown/mousedown/click/keydown). Cheap once everything is running.
  function unlock() {
    try {
      session();
      var c = ensure(); if (!c) return;
      htmlUnlock();
      if (c.state !== 'running') { resume(); silent(c); }
      else { S.unlocked = true; if (!S.silentDone) { S.silentDone = true; silent(c); } }
    } catch (e) {}
  }
  S.unlock = unlock;
  ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'click', 'keydown'].forEach(function (ev) { try { window.addEventListener(ev, unlock, { capture: true, passive: true }); } catch (e) { try { window.addEventListener(ev, unlock, true); } catch (e2) {} } });
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { try { if (S.el && !S.el.paused) S.el.pause(); } catch (e) {} }
      else { session(); resume(); if (S.ctx && S.el) htmlUnlock(); }
    });
    window.addEventListener('pageshow', function () { session(); resume(); }); window.addEventListener('focus', resume);
  } catch (e) {}

  S.setMuted = function (m) { S.muted = !!m; lsSet('pp_muted', S.muted ? '1' : '0'); try { if (S.master) S.master.gain.value = S.muted ? 0 : 1.0; } catch (e) {} return S.muted; };
  S.toggleMute = function () { return S.setMuted(!S.muted); };
  S.resetShards = function () { S.shardN = 0; };
  S.ready = function () { var n = 0; for (var k in S.buf) n++; return n; };
  S.diag = function () {
    var as = 'n/a'; try { if (navigator.audioSession) as = navigator.audioSession.type; } catch (e) {}
    return { state: S.ctx ? S.ctx.state : 'none', audioSession: as, htmlUnlocked: S.htmlUnlocked, ready: S.ready(), muted: S.muted, failed: S.failed, sampleRate: S.ctx ? S.ctx.sampleRate : 0, started: S.started || 0 };
  };

  // play(name, {vol: 0..1.5, rate: playback rate (pitch), jitter: +-fraction random pitch, minGap: ms rate limit})
  S.play = function (name, o, replay) {
    try {
      o = o || {}; var now = Date.now();
      if (!replay) {
        if (o.minGap && S.last[name] && now - S.last[name] < o.minGap) return false;
        S.log.push(name); if (S.log.length > 300) S.log.shift(); S.count++;     // logged even when muted/locked so tests can see what the game asked for
      }
      if (S.muted) return false;
      var c = S.ctx; if (!c) return false;
      if (c.state !== 'running') resume();
      var b = S.buf[name];
      if (!b) {   // buffer still decoding (first moments after the unlock gesture): play through a tiny <audio> element so even the very first tap is audible
        if (S.raw[name]) { decodeOne(name); if (!replay && htmlPlay(name, o)) return true; }
        return false;
      }
      if (S.voices > 14) return false;
      S.last[name] = now;
      var src = c.createBufferSource(); src.buffer = b;
      var r = (o.rate || 1) * (o.jitter ? 1 + (Math.random() * 2 - 1) * o.jitter : 1);
      src.playbackRate.value = Math.max(0.25, Math.min(4, r));
      var g = c.createGain(); g.gain.value = o.vol === undefined ? 1 : o.vol;
      src.connect(g); g.connect(S.master);
      S.voices++; src.onended = function () { S.voices = Math.max(0, S.voices - 1); try { g.disconnect(); } catch (e) {} };
      src.start ? src.start(0) : src.noteOn(0);
      S.started = (S.started || 0) + 1;      // sources actually started (tests / diag)
      return true;
    } catch (e) { return false; }
  };
  // shard pickups: pitch climbs 1.0, 1.08, 1.16, 1.25, 1.34 ... per consecutive shard in the level
  var SHARD_STEPS = [1.0, 1.08, 1.16, 1.25, 1.34, 1.44, 1.54, 1.65];
  S.shard = function () { var n = S.shardN++; return S.play('shard', { rate: SHARD_STEPS[Math.min(n, SHARD_STEPS.length - 1)], vol: 0.9 }); };
  // level clear fanfare, and the record sting ~220 ms later on a NEW RECORD
  S.clear = function (newRecord) { var ok = S.play('clear', { vol: 0.9 }); if (newRecord) setTimeout(function () { S.play('record', { vol: 0.85 }); }, 220); return ok; };

  window.PPSfx = S;
  prefetch();
})();
