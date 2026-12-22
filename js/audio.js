// Gerçekçi ses motoru (WebAudio): konumsal ses, ses hızı gecikmesi, hava sönümü, duvar arkası boğuklaşma,
// ortama göre yankı (reverb), malzemeye göre ayak sesi, ortam sesi. Silah, şarjör, ayak, patlama ve insan sesleri
// GERÇEK KAYITTIR (js/sfxdata.js, CC0; kaynaklar SESLER.md). Osilatör yalnızca C4 bipi ve flaş çınlamasında kullanılır.
'use strict';
const Audio3 = {
  ctx: null, master: null, dry: null, rev: null, revSend: null, noise: null, irs: {}, env: { ir: 'open', wet: 0.2, tail: 0.26 }, theme: 'desert',
  listener: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, hrtfActive: 0,
  amb: null, lastImpact: 0, shotCount: 0, shotWin: 0, voiceT: new Map(), buf: {}, lastV: {}, ready: false, loading: false, want: true, voices: [], MAX: 32, guns: new Map(), steps: new Map(), reloads: [], longs: [], hitT: -9, hurtT: -9, whizT: -9, lat: 0, builtAt: -1e9, ran: false, stalled: false, hb: {}, fx: null,
  init() {
    this.load();
    if (this.ctx) { if (!G.paused && this.ctx.state !== 'running') this.resume(); return; }
    this.want = true; this.build(); if (!this.hbTimer) this.hbTimer = setInterval(() => this.health(), 250);
  },
  build() {
    const mob = typeof Input !== 'undefined' && Input.isMobile; this.builtAt = performance.now(); this.MAX = mob ? 22 : 32; this.maxHrtf = mob ? 6 : 14;
    if (!this.lat && mob) this.lat = 0.05;      // telefonda en küçük tampon (10 ms) ses tuşuna basınca / yük binince takılıyordu
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.session();
      let c; try { c = new AC(this.lat ? { latencyHint: this.lat } : undefined); } catch (e) { c = new AC(); } this.ctx = c;
      c.onstatechange = () => this.sync();
      this.master = c.createGain(); this.master.gain.value = S.volume;
      // yalnızca tepe sınırlayıcı: sesi kendiliğinden alçaltıp yükseltmez, sadece patlamayı önler
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = -4; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
      this.ear = c.createBiquadFilter(); this.ear.type = 'lowpass'; this.ear.frequency.value = 20000; this.ear.Q.value = 0.3;      // flaştan sonra kulak boğuklaşması
      // fx: bütün oyun sesleri buradan geçer; müzik çalarken kapanır (müzik bu yolun dışındadır)
      this.fx = c.createGain(); let out = this.ear; this.master.connect(this.ear);
      if (mob) {      // telefon hoparlörü derin bası çalamaz, ses açılınca titreyip bütün sesi bozar: bası hafiflet
        const hp = c.createBiquadFilter(), ls = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75; hp.Q.value = 0.6; ls.type = 'lowshelf'; ls.frequency.value = 190; ls.gain.value = S.audio3d === 'stereo' ? -6 : -3; out.connect(hp); hp.connect(ls); out = ls;
      }
      out.connect(this.fx); this.fx.connect(lim); lim.connect(c.destination);
      this.dry = c.createGain(); this.dry.connect(this.master);
      // gürültü tamponu
      const len = c.sampleRate * 2;
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // yankı
      this.rev = c.createConvolver(); this.revSend = c.createGain(); this.revSend.gain.value = 1;
      this.revSend.connect(this.rev); this.rev.connect(this.master);
      this.setEnv(this.theme);
    } catch (e) { this.ctx = null; }
  },
  setVolume(v) { if (this.master) this.master.gain.value = v; if (typeof Music !== 'undefined') Music.setVol(); },
  // iPhone: sessiz anahtarı açıkken de oyun ve müzik duyulsun; mikrofon açıkken kayıt oturumuna geç
  session(mic) { try { if (navigator.audioSession) navigator.audioSession.type = mic || (typeof Mic !== 'undefined' && Mic.stream) || (typeof Voice !== 'undefined' && Voice.track && Voice.track.readyState === 'live') ? 'play-and-record' : 'playback'; } catch (e) {} },
  // müzik t0..t1 arasında çalarken oyun seslerini kapat, son saniyede yumuşakça geri aç
  mute(t0, t1) { if (!this.fx) return; const p = this.fx.gain, v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, t0); p.linearRampToValueAtTime(0, t0 + 0.2); p.setValueAtTime(0, Math.max(t0 + 0.21, t1 - 0.8)); p.linearRampToValueAtTime(1, Math.max(t0 + 0.3, t1)); },
  unmute() { if (!this.fx) return; const p = this.fx.gain, v = p.value, t = this.ctx.currentTime; p.cancelScheduledValues(0); p.setValueAtTime(v, t); p.linearRampToValueAtTime(1, t + 0.15); },
  // ---------- çıkış denetimi ----------
  // Telefonun sesi açılıp kısılınca, kulaklık takılınca vb. ses çıkışı donabiliyor: motor "çalışıyor" der ama saati ilerlemez.
  // Donunca yeni ses biriktirme; 1 sn içinde kendine gelmezse motoru baştan kur.
  health() {
    const c = this.ctx, h = this.hb, r = performance.now(); if (!c) return;
    if (document.hidden || !this.want) { h.r = h.off = h.bad = 0; this.stalled = false; return; }
    if (c.state !== 'running') {
      h.r = 0; if (!this.ran) return; h.off = h.off || r;
      if (r - h.off > 600 && r - (h.tr || 0) > 900) { h.tr = r; this.resume(); }
      if (r - h.off > 2500) this.rebuild(); return;
    }
    this.ran = true; h.off = 0; const ps = c.playbackStats, ur = ps ? ps.underrunDuration || 0 : 0;
    if (!h.r) { h.r = r; h.t = c.currentTime; h.ur = ur; h.bad = 0; return; }
    const dr = (r - h.r) / 1000; if (dr < 0.24) return; const k = (c.currentTime - h.t) / dr, cr = (ur - h.ur) / dr; h.r = r; h.t = c.currentTime; h.ur = ur;
    if (k < 0.5) {
      h.bad += dr; if (!this.stalled) { this.stalled = true; for (const v of this.voices.slice()) this.cut(v.s, c.currentTime, 0.01); }
      if (h.bad > 0.7) this.rebuild();
    } else { h.bad = 0; this.stalled = false; }
    // tarayıcı çıtırtı (tampon boşalması) bildiriyorsa daha büyük tamponla kur
    h.cr = cr > 0.04 ? (h.cr || 0) + 1 : Math.max(0, (h.cr || 0) - 0.5);
    if (h.cr >= 5 && this.lat < 0.12) { this.lat = Math.min(0.12, (this.lat || 0.02) * 2); this.rebuild(); }
  },
  rebuild() {
    if (performance.now() - this.builtAt < 4000) return; const old = this.ctx, amb = !!this.amb, oldT = old.currentTime;
    old.onstatechange = null; try { const p = old.close(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    this.ctx = this.fx = this.amb = this.ambTok = null; this.voices = []; this.reloads = []; this.longs = []; this.guns.clear(); this.steps.clear(); this.voiceT.clear(); this.hrtfActive = 0;
    this.hitT = this.hurtT = this.whizT = -9; this.lastImpact = this.shotWin = this.uiT = 0; this.stalled = this.ran = false; this.hb = {};
    this.build(); if (!this.ctx) return; this.sync();
    if (amb) this.ambStart(this.theme); if (typeof Music !== 'undefined') Music.rebind(oldT); if (typeof Mic !== 'undefined' && Mic.stream) Mic.attach();
  },
  suspend() { this.want = false; this.sync(); },
  resume() { this.want = true; if (this.ctx) { try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } },
  // motorun durumu istenenle uyuşmuyorsa düzelt: telefon sesi kendiliğinden kesebilir (arama, bildirim, kulaklık değişimi);
  // hızlı duraklat/devam et yapılınca da motor uykuda kalabiliyordu
  sync() {
    const c = this.ctx; if (!c || c.state === 'closed') return; const run = c.state === 'running';
    if (this.want && !run && !document.hidden) this.resume();
    else if (!this.want && run) { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); }
  },
  // ses motoru uykudayken (duraklatma, arka plan, ilk dokunuştan önce) hiçbir ses kuyruğa girmez; yoksa uyanınca hepsi birden çalar
  on() { return !!(this.ctx && this.want && !this.stalled && this.ctx.state === 'running'); },
  // ---------- kayıtlar ----------
  load() {
    if (this.loading || typeof SFX_DATA === 'undefined') return; this.loading = true;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OC(1, 44100, 44100), jobs = [];
    for (const n in SFX_DATA) {
      this.buf[n] = [];
      SFX_DATA[n].forEach((b64, i) => jobs.push(new Promise(res => {
        const s = atob(b64), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
        const ok = b => {      // mp3 kodlayıcının başa eklediği sessizliği atla (tarayıcıya göre değişir)
          const d = b.getChannelData(0); let pk = 0; for (let k = 0; k < d.length; k += 3) { const a = Math.abs(d[k]); if (a > pk) pk = a; }
          let o = 0; while (o < d.length && Math.abs(d[o]) < pk * 0.03) o++;
          this.buf[n][i] = { b, off: Math.max(0, o / b.sampleRate - 0.0015) }; res();
        };
        try { const p = c.decodeAudioData(u.buffer, ok, () => res()); if (p && p.catch) p.catch(() => res()); } catch (e) { res(); }
      })));
    }
    this.loaded = Promise.all(jobs).then(() => { this.ready = true; });
  },
  // kaydı çal: aynı varyant art arda gelmez. o: { rate, v (varyant), pr (önem çarpanı), ch (kanal adı), skip (baştan atla, yumuşak giriş) }
  // Ses sınırı dolunca yeni ses ATILMAZ: o an en az duyulan (en kısık veya bitmek üzere olan) ses susturulup yerine geçer.
  play(name, dest, t, gain, o) {
    const L = this.buf[name]; if (!L || !dest || !(gain > 0.0005)) return null; o = o || {};
    let v = o.v; if (v === undefined) { const n = L.length; v = Math.floor(Math.random() * n); if (n > 1 && v === this.lastV[name]) v = (v + 1) % n; this.lastV[name] = v; }
    const r = L[v % L.length]; if (!r) return null;
    const c = this.ctx, now = c.currentTime, own = dest === this.dry || dest.own, score = gain * (dest.lv === undefined ? 1 : dest.lv) * (o.pr || 1) * (own ? 8 : 1);
    if (this.voices.length >= this.MAX && !this.steal(score, now)) return null;
    const s = c.createBufferSource(), g = c.createGain(), at = Math.max(t, now), off = r.off + (o.skip || 0), rate = o.rate || (0.97 + Math.random() * 0.06);
    s.buffer = r.b; s.playbackRate.value = rate; if (o.skip) { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + 0.07); } else g.gain.value = gain;
    s.connect(g); g.connect(dest); s.start(at, off); s.vol = g; dest.refs = (dest.refs || 0) + 1;
    const vo = s.vo = { s, score, ch: o.ch, t0: at, end: at + Math.max(0.05, (r.b.duration - off) / rate) }; this.voices.push(vo);
    s.onended = () => { this.free(vo); try { g.disconnect(); } catch (e) {} this.drop(dest); };
    return s;
  },
  drop(n) { if (n && n.off && --n.refs <= 0) n.off(); },      // konum düğümünü kullanan son ses de bitti: düğümü sök (birikip ses işlemcisini yormasın)
  free(vo) { const i = this.voices.indexOf(vo); if (i >= 0) this.voices.splice(i, 1); },
  steal(score, now) {
    let best = null, bs = score;
    for (const v of this.voices) { if (now > v.end + 0.2) { best = v; bs = -1; break; } const left = now < v.t0 ? 1 : Math.max(0.05, 1 - (now - v.t0) / (v.end - v.t0)), k = v.score * left * left; if (k < bs) { bs = k; best = v; } }
    if (!best) return false; this.cut(best.s, now, 0.006); this.free(best); return true;
  },
  // bir sesi yumuşakça kes
  cut(s, t, tau) { if (!s || (s.cutTau && s.cutTau <= tau)) return; s.cutTau = tau; if (s.vo) s.vo.score *= 0.1; try { s.vol.gain.cancelScheduledValues(t); s.vol.gain.setTargetAtTime(0, t, tau); s.stop(t + tau * 6); } catch (e) {} },
  key(e, pos) { return e ? e.id : pos ? Math.round(pos.x / 2) + ',' + Math.round(pos.z / 2) : 'p'; },
  stopLongs() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const s of this.longs) this.cut(s, t, 0.05); this.longs = []; for (const h of this.reloads) this.cutReload(h); this.reloads = []; },
  cutReload(h) { const t = this.ctx.currentTime; for (const s of h.src) this.cut(s, t, 0.015); },
  // şarjör değiştirme yarıda kaldıysa (silah değişti, öldü, ateş etti) kalan sesleri sustur
  watch() {
    if (!this.reloads.length || !this.ctx) return; const t = this.ctx.currentTime;
    this.reloads = this.reloads.filter(h => { if (t > h.end) return false; const e = h.e, w = e.weapon && e.weapon(); if (!e.alive || !w || w.def !== h.def || (e.reloadT <= 0 && t < h.end - 0.45)) { this.cutReload(h); return false; } return true; });
  },
  // ---------- yankı (impulse response) ----------
  makeIR(sec, decay, damp, taps) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n, a = Math.max(0.04, 1 - t * damp);        // zamanla yüksek frekans sönümü
        y += a * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.pow(1 - t, decay) * 0.6;
      }
      for (const [tt, g] of taps || []) { const i = Math.floor((tt + ch * 0.007) * c.sampleRate); if (i < n) d[i] += g * (ch ? -1 : 1); }
    }
    return buf;
  },
  setEnv(theme) {
    this.theme = theme || 'desert';
    const E = { desert: { ir: 'open', wet: 0.2, tail: 0.26 }, harbor: { ir: 'hall', wet: 0.26, tail: 0.3 }, snow: { ir: 'dead', wet: 0.12, tail: 0.12 }, town: { ir: 'open', wet: 0.24, tail: 0.3 }, range: { ir: 'hall', wet: 0.26, tail: 0.1 } };
    this.env = E[this.theme] || E.desert;
    if (!this.ctx) return;
    if (!this.irs[this.env.ir]) this.irs[this.env.ir] = this.env.ir === 'open' ? this.makeIR(1.1, 3.2, 1.2, []) : this.env.ir === 'hall' ? this.makeIR(1.6, 2.6, 1.6, []) : this.makeIR(0.45, 3.5, 2.2, []);
    this.rev.buffer = this.irs[this.env.ir];
  },
  // ---------- konumsal ses düğümü ----------
  // dönüş: { node, vol, t (başlangıç zamanı, ses hızı gecikmeli), d, occ }
  spatial(pos, maxDist, o) {
    const c = this.ctx; o = o || {};
    const L = this.listener;
    let vol = 1, pan = 0, d = 0, occ = false, behind = false;
    if (pos) {
      const py = pos.y === undefined ? 1.4 : pos.y;
      const dx = pos.x - L.x, dz = pos.z - L.z, dy = py - L.y;
      d = Math.sqrt(dx * dx + dz * dz + dy * dy);
      vol = Math.pow(Math.max(0, 1 - d / (maxDist || 60)), 1.6);
      if (d > 0.5) {
        const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw), fx = -Math.sin(L.yaw), fz = -Math.cos(L.yaw);
        pan = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * 0.9;
        behind = (dx * fx + dz * fz) / d < -0.2;
      }
      if (vol > 0.004 && typeof Phys !== 'undefined' && !o.noOcc && d > 1.5) { try { occ = Phys.blocked({ x: L.x, y: L.y, z: L.z }, { x: pos.x, y: py, z: pos.z }); } catch (e) { occ = false; } }
    }
    if (occ) vol *= 0.5;
    if (pos && vol < 0.003) return { node: null, vol: 0, t: c.currentTime, d, occ };      // duyulmayacak ses için düğüm kurma
    const g = c.createGain(); g.gain.value = vol; g.lv = vol; g.own = !pos;
    // hava sönümü + duvar arkası boğuklaşma + arkadan gelen sesin kafa gölgesi
    let cut = 16000;
    if (pos) { cut = Math.max(1400, 14000 - d * 190); if (occ) cut = Math.min(cut, o.occ || 900); if (behind) cut *= 0.72; }
    let head = g;
    if (pos && (cut < 15000)) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; g.connect(f); head = f; }
    let tail = head;
    // 3B kulaklık sesi: tarayıcının HRTF motoru (yön, mesafe ve yükseklik ipuçları). Çok fazla eşzamanlı ses varsa / çok uzaktaysa stereoya düşer.
    if (pos && S.audio3d !== 'stereo' && c.createPanner && this.hrtfActive < this.maxHrtf && d < 70) {
      const pn = c.createPanner();
      pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 1; pn.maxDistance = 10000; pn.rolloffFactor = 0;   // mesafe düşüşünü kendimiz yapıyoruz
      const py = pos.y === undefined ? 1.4 : pos.y;
      if (pn.positionX) { pn.positionX.value = pos.x; pn.positionY.value = py; pn.positionZ.value = pos.z; } else pn.setPosition(pos.x, py, pos.z);
      head.connect(pn); tail = pn; this.hrtfActive++; g.hr = true;
    } else if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; head.connect(p); tail = p; }
    tail.connect(this.dry);
    // yankı gönderimi: uzaktaki ve kapalı alandaki sesler daha ıslak
    let wet = (this.env.wet || 0.3) * (pos ? (0.35 + Math.min(1, d / 55) * 0.65) : 0.25) * (o.wet === undefined ? 1 : o.wet);
    if (pos && typeof MAP !== 'undefined' && MAP.zoneAt) { try { if (MAP.zoneAt(pos.x, pos.z) === 'u' || MAP.zoneAt(L.x, L.z) === 'u') wet *= 1.7; } catch (e) {} }
    if (wet > 0.01 && this.rev) { const s = c.createGain(); s.gain.value = wet; tail.connect(s); s.connect(this.revSend); }
    g.refs = 0; g.off = () => { g.off = null; try { tail.disconnect(); } catch (e) {} if (g.hr && this.ctx === c) this.hrtfActive = Math.max(0, this.hrtfActive - 1); };
    setTimeout(() => { if (g.off && g.refs <= 0) g.off(); }, 60);      // hiç ses bağlanmadıysa
    // ses hızı gecikmesi (yalnızca uzaktaki büyük sesler)
    const delay = (pos && o.delay) ? Math.min(0.7, d / 343) : 0;
    return { node: g, vol, t: c.currentTime + delay + 0.005, d, occ };
  },
  // dinleyici (kafa) konumu ve bakış yönü: HRTF için gerekli
  setListener(x, y, z, yaw, pitch) {
    const L = this.listener; L.x = x; L.y = y; L.z = z; L.yaw = yaw; L.pitch = pitch || 0;
    const c = this.ctx; if (!c || !c.listener) return; this.watch();
    const cp = Math.cos(L.pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(L.pitch), fz = -Math.cos(yaw) * cp;
    const l = c.listener;
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(x, y, z); l.setOrientation(fx, fy, fz, 0, 1, 0); }
  },
  // 3B ses testi: kafanın etrafında dönen ayak sesleri (ön → sağ → arka → sol → yukarı → aşağı)
  test3d() {
    if (!this.ctx) this.init(); if (!this.ctx) return;
    const saved = Object.assign({}, this.listener), surf = this.surfaceAt;
    this.setListener(0, 1.6, 0, 0, 0); this.surfaceAt = () => 'tile';
    const dirs = [[0, -1, 0], [1, -1, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [-1, 1, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];   // x(sağ), z(ön -), y(yukarı)
    const seq = [[0, 0, -4], [4, 0, -4], [4, 0, 0], [4, 0, 4], [0, 0, 4], [-4, 0, 4], [-4, 0, 0], [-4, 0, -4], [0, 0, -4], [0, 3, -3], [0, -1.2, -3]];
    seq.forEach((p, i) => setTimeout(() => {
      this.footstep({ x: p[0], y: p[1], z: p[2] }, 1.6); setTimeout(() => this.footstep({ x: p[0], y: p[1], z: p[2] }, 1.6), 260);
    }, i * 760));
    setTimeout(() => { this.listener = saved; this.surfaceAt = surf; }, seq.length * 760 + 800);
  },
  // ---------- sentez yardımcıları (gürültü: mermi vızıltısı; ton: yalnızca C4 bipi ve flaş çınlaması) ----------
  nb(dest, t, dur, type, f, q, gain, sweep, att) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(20, sweep), t + dur);
    const g = c.createGain(), a = att || 0.002;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(fl); fl.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05); dest.refs = (dest.refs || 0) + 1; src.onended = () => this.drop(dest);
  },
  tn(dest, t, dur, f0, f1, gain, type, att) {
    const c = this.ctx, o = c.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
    const g = c.createGain(), a = att || 0.002;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); dest.refs = (dest.refs || 0) + 1; o.onended = () => this.drop(dest);
  },
  click(pos, f) {
    if (!this.on()) return; const sp = this.spatial(pos, 14, { noOcc: !pos }); if (sp.vol < 0.01) return;
    this.play('click', sp.node, sp.t, 0.4, { rate: Math.max(0.8, Math.min(1.25, (f || 1300) / 1300)) });
  },
  // ---------- SİLAH ATIŞI ----------
  // silah -> [kayıt, hız]; listede yoksa türüne göre
  GUNS: { ak47: ['ak', 1], galil: ['sks', 1.06], famas: ['rif', 1.08], m4a4: ['m4', 1], m4a1s: ['m4', 0.98], aug: ['rif', 1], sg553: ['m4', 0.93], glock: ['pis', 1.04], usp: ['p45', 1.04], p2000: ['pis', 0.98], p250: ['pis', 0.93], p228: ['pis', 0.96], tmp: ['pps', 1.05], fiveseven: ['pis', 1.1], tec9: ['smg', 1.05], cz75: ['pis', 1.07], elite: ['p45', 1.1], deagle: ['mag', 0.98], r8: ['mag', 1.04],
    mp5: ['smg', 1], mp7: ['smg', 1.12], mp9: ['pps', 1.06], mac10: ['pps', 0.94], ump45: ['p45', 0.95], p90: ['pps', 1], bizon: ['pps', 1.03], awp: ['awp', 0.95], ssg08: ['sct', 1], scar20: ['sks', 0.92], g3sg1: ['sks', 0.95], sg550: ['rif', 0.92], m249: ['ak', 1.06], negev: ['rif', 0.95] },
  shot(def, pos, sil, e) {
    if (!this.on()) return;
    if (sil === undefined) sil = def.silenced;
    const ty = def.type; if (ty === 'knife') return;
    const now = this.ctx.currentTime;
    // aynı anda çok fazla atış varsa uzak olanları atla (performans)
    if (now - this.shotWin > 0.1) { this.shotWin = now; this.shotCount = 0; }
    this.shotCount++;
    if (pos && this.shotCount > 8 && Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z) > 35) return;
    const sp = this.spatial(pos, sil ? 34 : 150, { delay: true, occ: 1500 }); if (sp.vol < 0.004) return;
    const t = sp.t, d = sp.node, far = sp.d, own = !pos, key = own ? 'p' : this.key(e, pos), old = this.guns.get(key), G0 = this.GUNS[def.id] || [ty === 'pistol' ? 'pis' : ty === 'smg' ? 'smg' : ty === 'shotgun' ? 'sho' : ty === 'sniper' ? 'sct' : ty === 'lmg' ? 'ak' : 'm4', 1], rate = G0[1] * (0.985 + Math.random() * 0.03), src = [], next = [];
    // her silahın tek kanalı var: yeni atış, aynı kişinin önceki atışının kuyruğunu keser (kişi hareket etse de)
    if (old) for (const s of old.src) this.cut(s, t + 0.01, now - old.t < 0.25 ? 0.04 : 0.08);
    if (this.guns.size > 40) this.guns.clear();
    if (sil) src.push(this.play(ty === 'pistol' ? 'silP' : 'silR', d, t, 0.6, { rate }));
    else {
      // tek atış = tek kayıt. 30 m'ye kadar yakın kayıt, ötesinde gerçekten uzaktan kaydedilmiş ses (ikisi birden çalınca çift atış gibi duyuluyordu)
      const fk = ty === 'sniper' || ty === 'shotgun' ? 'farS' : ty === 'pistol' || ty === 'smg' ? 'farP' : 'farR';
      if (far < 30) src.push(this.play(G0[0], d, t, 0.72, { rate })); else src.push(this.play(fk, d, t, 0.95, { rate }));
      if (own && this.env.tail) src.push(this.play(fk, d, t + 0.05, this.env.tail * (ty === 'sniper' ? 1.5 : 1), { rate: rate * 0.94, skip: 0.16, pr: 0.2 }));   // çevreden dönen yankı: yalnızca kuyruk, ikinci bir "pat" yok
    }
    // yere düşen kovan: yalnızca çok yakında, kısık
    if (far < 7 && ty !== 'shotgun' && Math.random() < 0.6) this.play('casing', d, t + 0.38 + Math.random() * 0.2, pos ? 0.12 : 0.1, { rate: 0.9 + Math.random() * 0.2, pr: 0.2 });
    if (far < 25 && ty === 'shotgun' && !def.auto) next.push(this.play('pump', d, t + 0.36, 0.5));
    if (far < 25 && def.bolt) next.push(this.play('bolt', d, t + 0.5, 0.45, { v: 1, rate: 0.92 }));
    this.guns.set(key, { t: now, src, next });
  },
  // ---------- ŞARJÖR / ÇEKME ----------
  reload(pos, def, e) {
    if (!this.on()) return;
    const sp = this.spatial(pos, 16, { noOcc: !pos }); if (sp.vol < 0.012) return;
    const d = sp.node, t0 = sp.t, ty = def ? def.type : 'rifle', total = Math.max(1.2, (def && def.reload) || 2.5), src = [], P = (n, f, g, v, r) => src.push(this.play(n, d, t0 + f, g, { v, rate: r, pr: n === 'cloth' ? 0.3 : 1 }));
    if (def && def.shellReload) { P('cloth', 0, 0.2); P('shell', 0.1, 0.45); }
    else if (ty === 'pistol') { P('magout', total * 0.12, 0.45, 1); P('cloth', total * 0.2, 0.18); P('magin', total * 0.5, 0.5, 1); P('slide', Math.min(total * 0.74, total - 0.42), 0.5, 0); }
    else {
      const r = ty === 'lmg' ? 0.85 : ty === 'smg' ? 1.08 : 1; P('magout', total * 0.12, 0.45, 0, r); P('cloth', total * 0.24, 0.22); P('magin', total * 0.52, 0.55, 0, r); if (ty === 'lmg') P('cloth', total * 0.36, 0.3);
      P('bolt', Math.min(total * 0.76, total - 0.36), 0.5, ty === 'sniper' ? 1 : 0, r);
    }
    const S0 = src.filter(Boolean); if (e) { for (const h of this.reloads) if (h.e === e) this.cutReload(h); this.reloads = this.reloads.filter(h => h.e !== e); this.reloads.push({ e, def, src: S0, end: t0 + (def && def.shellReload ? 0.5 : total) + 0.1 }); }
  },
  shell(pos) { if (!this.on()) return; const sp = this.spatial(pos, 16, { noOcc: !pos }); if (sp.vol < 0.012) return; this.play('shell', sp.node, sp.t, 0.45); },
  draw(def, pos, e) {
    if (!this.on()) return; const g = this.guns.get(pos ? this.key(e, pos) : 'p'); if (g) { for (const s of g.next) this.cut(s, this.ctx.currentTime, 0.01); g.next = []; }      // silah değişti: yarım kalan sürgü sesi sussun
    const sp = this.spatial(pos, 10, { noOcc: !pos }); if (sp.vol < 0.02) return; const d = sp.node, t = sp.t;
    this.play('cloth', d, t, 0.28);
    if (def && def.type !== 'knife' && def.type !== 'grenade' && def.mag) this.play('magin', d, t + 0.16, 0.2, { v: def.type === 'pistol' ? 1 : 0, rate: 1.1 });
  },
  knife(pos) {
    if (!this.on()) return; const sp = this.spatial(pos, 15); if (sp.vol < 0.01) return; const t = sp.t;
    this.nb(sp.node, t, 0.17, 'bandpass', 900, 1.1, 0.3, 2400, 0.05); this.play('cloth', sp.node, t, 0.12, { rate: 1.2 });
  },
  stab(pos) { if (!this.on()) return; const sp = this.spatial(pos, 18); if (sp.vol < 0.02) return; this.play('body', sp.node, sp.t, 0.75, { rate: 0.9 }); },
  nadeThrow(pos) {
    if (!this.on()) return; const sp = this.spatial(pos, 14); if (sp.vol < 0.02) return; const t = sp.t, d = sp.node;
    this.play('pin', d, t, 0.4); this.play('cloth', d, t + 0.05, 0.3); this.nb(d, t + 0.1, 0.2, 'bandpass', 700, 1, 0.16, 1700, 0.06);
  },
  // ---------- AYAK SESLERİ ----------
  surfaceAt(pos) {
    if (!pos || typeof MAP === 'undefined') return 'concrete';
    let z = '.'; try { z = MAP.zoneAt(pos.x, pos.z); } catch (e) {}
    const th = this.theme;
    if (th === 'desert') return (z === 'A' || z === 'B' || z === 'u') ? 'tile' : z === 'C' ? 'concrete' : 'sand';
    if (th === 'harbor') return z === 'u' ? 'metal' : 'concrete';
    if (th === 'snow') return z === 'u' ? 'tile' : z === 'C' ? 'concrete' : 'snow';
    if (th === 'town') return (z === 'A' || z === 'B' || z === 'C') ? 'tile' : 'stone';
    return 'concrete';
  },
  // herkesin tek ayak kanalı var: yeni adım öncekini keser, aynı anda iki adım çalmaz
  footstep(pos, loud, sneak, e) {
    if (!this.on()) return; const now = this.ctx.currentTime, key = pos ? this.key(e, pos) : 'p', old = this.steps.get(key);
    if (old && (e || !pos) && now - old.t < 0.15) return;
    const sp = this.spatial(pos, 30); if (sp.vol < 0.01) return;
    const surf = this.surfaceAt(pos || { x: this.listener.x, z: this.listener.z }), t = sp.t, d = sp.node, L = (loud === undefined ? 1 : loud) * (sneak ? 0.5 : 1), src = [], P = (n, g, r) => src.push(this.play(n, d, t, g, { rate: r, pr: pos ? 3 : 1 }));
    if (old) for (const s of old.src) this.cut(s, t, 0.03);
    if (this.steps.size > 40) this.steps.clear();
    if (surf === 'sand') P('sand', 0.6 * L, 0.9 + Math.random() * 0.12);
    else if (surf === 'snow') P('snow', 0.62 * L, 0.95 + Math.random() * 0.12);
    else if (surf === 'metal') { P('metal', 0.5 * L, 0.8 + Math.random() * 0.1); P('stone', 0.35 * L, 0.85); }
    else P('stone', 0.65 * L, (surf === 'tile' ? 1.05 : surf === 'stone' ? 0.98 : 0.9) + Math.random() * 0.08);
    if (L > 0.3 && Math.random() < 0.35) src.push(this.play('cloth', d, t + 0.03, 0.1 * L, { rate: 1.15, pr: 0.2 }));                                   // teçhizat hışırtısı
    this.steps.set(key, { t: now, src });
  },
  land(pos, e) { if (!this.on()) return; const sp = this.spatial(pos, 26); if (sp.vol < 0.01) return; this.play('fall', sp.node, sp.t, pos ? 0.6 : 0.4, { rate: 1.05 }); this.footstep(pos, pos ? 1.2 : 0.6, false, e); },
  // ---------- İSABET / ACI / SES (insan sesi) ----------
  // pompalıda her saçma ayrı isabet bildirir: aynı andaki isabetler tek ses olur
  hit(headshot) {
    if (!this.on()) return; const t = this.ctx.currentTime, d = this.dry, dup = t - this.hitT < 0.05;
    if (!dup) { this.hitT = t; this.hitHead = false; this.play('body', d, t, headshot ? 0.3 : 0.42); }
    if (headshot && !this.hitHead) { this.hitHead = true; this.play('head', d, t, 0.5); }
  },
  hurt(dmg) {
    if (!this.on()) return; const t = this.ctx.currentTime, d = this.dry, g = Math.min(1, 0.5 + (dmg || 20) / 60); if (t - this.hurtT < 0.05) return; this.hurtT = t;
    this.play('body', d, t, 0.6 * g, { rate: 0.8 }); if (Math.random() < 0.6) this.voice(null, 'pain', 0.4);
  },
  voice(pos, kind, seed, e) {
    if (!this.on()) return; const death = kind === 'death', key = pos ? this.key(e, pos) : 'p', now = this.ctx.currentTime, old = this.voiceT.get(key);
    if (!death && ((old && now - old.t < 1.1) || this.voices.filter(v => v.ch === 'voice').length >= 3)) return;
    const sp = this.spatial(pos, 34); if (sp.vol < 0.02) return;
    if (old) this.cut(old.s, now, 0.02); if (this.voiceT.size > 40) this.voiceT.clear();      // aynı kişi iki sesle birden bağırmaz
    this.voiceT.set(key, { t: now, s: this.play(death ? 'death' : 'pain', sp.node, sp.t, death ? 0.42 : 0.34, { ch: 'voice', rate: 0.8 + (((seed || Math.random()) * 7.3) % 1) * 0.2 }) });      // herkesin ses tonu biraz farklı
  },
  death(pos, e) { if (!this.on()) return; if (Math.random() < 0.7) this.voice(pos, 'death', Math.random(), e); if (pos) { const sp = this.spatial(pos, 25); if (sp.vol > 0.03) { this.play('fall', sp.node, sp.t + 0.42, 0.6, { rate: 0.85 }); this.play('cloth', sp.node, sp.t + 0.3, 0.3, { pr: 0.3 }); } } },
  // ---------- MERMİ ETKİLERİ ----------
  whiz(o, d, maxT, supers) {
    if (!this.on()) return;
    const L = this.listener, ey = L.y;
    const rx = L.x - o.x, ry = ey - o.y, rz = L.z - o.z;
    let tt = rx * d.x + ry * d.y + rz * d.z; if (tt < 1 || tt > maxT) return;
    const px = o.x + d.x * tt - L.x, py = o.y + d.y * tt - ey, pz = o.z + d.z * tt - L.z, dist = Math.hypot(px, py, pz);
    if (dist > 2.8) return;
    const c = this.ctx, t = c.currentTime + 0.003; if (t - this.whizT < 0.05) return; this.whizT = t; const k = 1 - dist / 2.8;
    const side = Math.max(-1, Math.min(1, (px * Math.cos(L.yaw) + pz * -Math.sin(L.yaw)) / Math.max(0.2, dist)));
    const g = c.createGain(); g.gain.value = 0.9 * k; let tail = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = side * 0.8; g.connect(p); tail = p; }
    tail.connect(this.dry);
    this.nb(g, t, 0.14, 'bandpass', 4200, 1.8, 0.55, 1700); this.nb(g, t, 0.025, 'highpass', 3500, 0.7, 0.6);        // vıziltı + süpersonik çatlak
  },
  impact(point, kind) {
    if (!this.on()) return; const now = this.ctx.currentTime; if (now - this.lastImpact < 0.04) return; this.lastImpact = now;
    const sp = this.spatial(point, 28, { noOcc: true }); if (sp.vol < 0.03) return; const d = sp.node, t = sp.t + 0.002, r = 0.9 + Math.random() * 0.35;
    if (kind === 'crate' || kind === 'crate2') this.play('wood', d, t, 0.4, { rate: r }); else if (kind === 'ground') this.play('sand', d, t, 0.35, { rate: 1.2 * r }); else this.play('wall', d, t, 0.32, { rate: r });
  },
  // ---------- BOMBALAR / PATLAMA ----------
  bounce(pos) { if (!this.on()) return; const sp = this.spatial(pos, 26); if (sp.vol < 0.02) return; this.play('nade', sp.node, sp.t, 0.45, { rate: 1.1 + Math.random() * 0.25 }); this.play('stone', sp.node, sp.t, 0.2, { rate: 1.3 }); },
  explosion(pos, big) {
    if (!this.on()) return; const sp = this.spatial(pos, big ? 320 : 130, { delay: true, occ: 1800, wet: big ? 1.3 : 1 }); if (sp.vol < 0.003) return;
    const t = sp.t, d = sp.node, f = Math.max(0, Math.min(1, (sp.d - 20) / 40));
    this.play(big ? 'boomBig' : 'boom', d, t, (big ? 1.6 : 1.3) * (1 - f * 0.7), { rate: big ? 0.88 : 1 }); if (f > 0.05 || big) this.play('boomFar', d, t + 0.03, big ? 1.1 : 0.9 * f, { rate: 0.95 });
    if (sp.d < 30) for (let i = 0; i < 6; i++) this.play(i % 2 ? 'sand' : 'wall', d, t + 0.35 + Math.random() * 1.1, 0.06 + Math.random() * 0.12, { pr: 0.3, rate: 0.9 + Math.random() * 0.5 });      // yağan enkaz
  },
  smokePop(pos) { if (!this.on()) return; const sp = this.spatial(pos, 42); if (sp.vol < 0.01) return; this.play('smoke', sp.node, sp.t, 0.7); },
  flashBang(pos) {
    if (!this.on()) return; const sp = this.spatial(pos, 80, { delay: true, occ: 1800 }); if (sp.vol < 0.01) return; const t = sp.t, d = sp.node;
    this.play('sho', d, t, 0.95, { rate: 1.2 }); this.play('boom', d, t, 0.4, { rate: 1.5 });
  },
  // flaş: kulaklar boğulur, yavaşça açılır; arkada çok hafif bir çınlama kalır
  ring(intensity) {
    if (!this.on()) return; const t = this.ctx.currentTime, I = Math.max(0.2, Math.min(1, intensity || 1)), f = this.ear.frequency;
    f.cancelScheduledValues(t); f.setValueAtTime(20000 - 19400 * I, t); f.setValueAtTime(20000 - 19400 * I, t + 0.7 * I); f.exponentialRampToValueAtTime(20000, t + 3.6 * I);
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 3600; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * I, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0004, t + 3 * I); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + 3.1 * I);
  },
  fire(pos) {
    if (!this.on()) return; const sp = this.spatial(pos, 34); if (sp.vol < 0.01) return; const t = sp.t, d = sp.node;
    this.play('glass', d, t, 0.6); this.longs.push(this.play('fire', d, t + 0.1, 0.9, { rate: 1 }), this.play('fire', d, t + 3.2, 0.7, { rate: 0.94 }));
    this.longs = this.longs.filter(Boolean).slice(-12);
  },
  // ---------- C4 ----------
  // gerçekte de elektronik bir uyarı: oyunda kalan tek "bip". Yumuşatılmış ve yalnızca bombaya yakınken duyulur.
  beep(pos, hi) {
    if (!this.on()) return; const sp = this.spatial(pos, 42); if (sp.vol < 0.01) return; const f = hi ? 2300 : 1950;
    this.tn(sp.node, sp.t, 0.075, f, f, 0.13, 'sine', 0.004); this.tn(sp.node, sp.t, 0.06, f * 2.01, f * 2.01, 0.018, 'sine', 0.004);
  },
  plantKey(pos) { if (!this.on()) return; const sp = this.spatial(pos, 22); if (sp.vol < 0.01) return; this.play('click', sp.node, sp.t, 0.5, { rate: 1.1 + Math.random() * 0.2 }); },
  defused(pos) { if (!this.on()) return; const sp = this.spatial(pos, 40); if (sp.vol < 0.01) return; this.play('pin', sp.node, sp.t, 0.6); this.play('click', sp.node, sp.t + 0.2, 0.5, { rate: 0.85 }); },
  // ---------- ARAYÜZ ----------
  ui(f) { if (!this.on()) return; const t = this.ctx.currentTime; if (t - (this.uiT || 0) < 0.035) return; this.uiT = t; this.play('click', this.dry, t, 0.16, { v: 0, rate: Math.max(0.85, Math.min(1.3, 0.85 + (f || 880) / 4500)) }); },
  roundStart() { this.stopLongs(); if (!this.on()) return; const t = this.ctx.currentTime; this.play('cloth', this.dry, t, 0.3); this.play('slide', this.dry, t + 0.25, 0.22); },
  roundEnd() { if (!this.on()) return; const t = this.ctx.currentTime; this.play('fall', this.dry, t, 0.45, { rate: 0.6 }); this.play('cloth', this.dry, t + 0.1, 0.25); },
  // ---------- ORTAM SESİ ----------
  // kayıttan sabit seviyeli, kısık rüzgâr. Kendiliğinden yükselip alçalmaz, uğultu tonu yoktur.
  ambStart(theme) {
    if (!this.ctx) return; this.ambStop(); const th = theme || this.theme, tok = this.ambTok = {}; if (!this.loaded) return;
    this.loaded.then(() => {
      if (this.ambTok !== tok || this.amb || !this.buf.wind || !this.buf.wind[0]) return;
      const c = this.ctx, P = { desert: [0.16, 1500], snow: [0.3, 2600], harbor: [0.2, 1100], town: [0.11, 1300], range: [0.05, 700] }[th] || [0.12, 1200];
      const src = c.createBufferSource(); src.buffer = this.windLoop(); src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P[1];
      const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(P[0], c.currentTime + 1.5); src.connect(lp); lp.connect(g); g.connect(this.master); src.start(); this.amb = { nodes: [src], g };
    });
  },
  // döngü ek yeri duyulmasın: sonu başa yumuşakça bindirilir
  windLoop() {
    if (this._wl) return this._wl; const r = this.buf.wind[0], d = r.b.getChannelData(0), sr = r.b.sampleRate, a = Math.floor((r.off + 0.05) * sr), x = Math.floor(sr * 0.8), n = Math.min(Math.floor(9.6 * sr), d.length - a - Math.floor(0.1 * sr)) - x;
    const b = this.ctx.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) { let v = d[a + i]; if (i < x) { const k = i / x * Math.PI / 2; v = v * Math.sin(k) + d[a + n + i] * Math.cos(k); } o[i] = v; }
    return (this._wl = b);
  },
  ambStop() { this.ambTok = null; this.stopLongs(); if (this.amb) { this.amb.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); this.amb = null; } },
};
if (typeof SFX_DATA !== 'undefined') setTimeout(() => Audio3.load(), 300);      // kayıtlar ilk atıştan önce hazır olsun
