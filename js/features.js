// Ek özellikler: yazılı sohbet, sesli sohbet (çok oyunculu), Silah Yarışı modu, ölüm kamerası
'use strict';
const esc = t => String(t).replace(/[<>&"']/g, '');

// ================= YAZILI SOHBET =================
const Chat = {
  open_: false, all: true, last: 0,
  open(all) {
    if (!G.running || this.open_) return;
    this.open_ = true; this.all = all;
    const el = document.getElementById('chatIn');
    el.placeholder = (all ? '[HERKESE] ' : '[TAKIMA] ') + 'mesaj yaz — Enter gönder, Esc iptal';
    el.classList.remove('hidden'); el.value = ''; Input.keys = {}; Input.fireHeld = false;
    setTimeout(() => el.focus(), 0);
  },
  close() { const el = document.getElementById('chatIn'); el.classList.add('hidden'); el.blur(); this.open_ = false; },
  send(txt) {
    txt = String(txt || '').trim().slice(0, 120); if (!txt || !G.player) return;
    const now = performance.now(); if (now - this.last < 700) return; this.last = now;
    if (Net.iMuted) { UI.toast('🔇 Susturuldun, mesaj gönderilemez', 2); return; }
    const all = this.all || G.ffa;
    UI.chat(G.player, txt, all);
    if (Net.role === 'host' && Net.started) Net.sendAll({ t: 'chat', n: Net.nid(G.player), txt, all });
    else if (Net.role === 'client') Net.toHost({ t: 'chat', txt, all });
  },
  recv(e, txt, all) { if (e) { UI.chat(e, String(txt).slice(0, 120), all); if (!e.isPlayer) Audio3.ui(1300); } },
  bind() {
    const el = document.getElementById('chatIn'); if (!el) return;
    el.addEventListener('keydown', ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter') { this.send(el.value); this.close(); ev.preventDefault(); }
      else if (ev.key === 'Escape') { this.close(); ev.preventDefault(); }
    });
    el.addEventListener('keyup', ev => ev.stopPropagation());
    const b = document.getElementById('chatBtn'); if (b) b.onclick = ev => { ev.stopPropagation(); this.open(true); };
  },
};

// ================= SESLİ SOHBET =================
// Her bağlantıda 5 ses yuvası: 0 = karşı tarafın sesi, 1-4 = oda kurucunun ilettiği diğer arkadaşlar.
// Takım modlarında ses sadece takım arkadaşlarına gider (herkes herkese modunda herkese).
const Voice = {
  stream: null, track: null, on: false, els: new Map(), talking: new Map(),
  allowed(a, b) { if (!a || !b) return true; return G.ffa || a.team === b.team; },
  async ensure() {
    if (this.track && this.track.readyState === 'live') return this.track;
    Audio3.session(true); this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.track = this.stream.getAudioTracks()[0]; return this.track;
  },
  async set(on) {
    if (S.voice === 'off' || !Net.role) on = false;
    if (on === this.on) return;
    this.on = on;
    if (on) { try { await this.ensure(); } catch (e) { this.on = false; UI.toast('Sesli sohbet için mikrofon izni gerekli', 2.5); return; } }
    if (Net.role === 'host') Net.routeVoice();
    else if (Net.role === 'client' && Net.link) { const t = Net.link.pc.getTransceivers()[0]; if (t) t.sender.replaceTrack(this.on ? this.track : null).catch(() => {}); }
    const me = G.player ? Net.nid(G.player) : -1;
    if (Net.role === 'host') { Net.sendAll({ t: 'vox', n: me, on: this.on }); this.setTalk(me, this.on); }
    else if (Net.role === 'client') { Net.toHost({ t: 'vox', on: this.on }); this.setTalk(me, this.on); }
  },
  key(down) { if (Net.iMuted) return; if (S.voice === 'open') { if (down) this.set(!this.on); } else this.set(down); },
  play(key, track) {
    let el = this.els.get(key);
    if (!el) { el = new Audio(); el.autoplay = true; this.els.set(key, el); }
    if (!el.srcObject || el.srcObject.getTracks()[0] !== track) el.srcObject = new MediaStream([track]);
    el.volume = Math.max(0, Math.min(1, (S.voiceVol === undefined ? 1 : S.voiceVol) * Math.max(0.3, S.volume)));
    const p = el.play(); if (p && p.catch) p.catch(() => {});
  },
  stop(key) { const el = this.els.get(key); if (el) { el.srcObject = null; this.els.delete(key); } },
  stopAll() { for (const k of [...this.els.keys()]) this.stop(k); this.talking.clear(); this.on = false; if (this.track) { this.track.stop(); this.track = null; Audio3.session(); } this.hud(); },
  setTalk(n, on) { if (on) this.talking.set(n, true); else this.talking.delete(n); this.hud(); },
  hud() {
    const box = document.getElementById('voxList'); if (!box) return;
    const names = [];
    for (const n of this.talking.keys()) { const e = Net.byNid(n); if (e && (e === G.player || this.allowed(e, G.player))) names.push((e === G.player ? 'Sen' : esc(e.name))); }
    box.innerHTML = names.map(n => `<div>🔊 ${n}</div>`).join('');
    box.classList.toggle('hidden', !names.length);
    const vb = document.getElementById('vBtn'); if (vb) { vb.classList.toggle('hidden', !(Net.role && Net.started && G.running && S.voice !== 'off')); vb.classList.toggle('on', this.on); }
  },
  bind() {
    const vb = document.getElementById('vBtn'); if (!vb) return;
    const dn = ev => { ev.preventDefault(); ev.stopPropagation(); this.key(true); }, up = ev => { ev.preventDefault(); ev.stopPropagation(); if (S.voice !== 'open') this.key(false); };
    vb.addEventListener('touchstart', dn, { passive: false }); vb.addEventListener('touchend', up, { passive: false });
    vb.addEventListener('mousedown', dn); vb.addEventListener('mouseup', up);
  },
};

// ================= SİLAH YARIŞI (Arms Race) =================
const GG = {
  LADDER: ['mac10', 'mp9', 'p90', 'ump45', 'nova', 'famas', 'galil', 'm4a1s', 'ak47', 'ssg08', 'awp', 'deagle', 'glock', 'knife'],
  wid(e) { return this.LADDER[Math.min(this.LADDER.length - 1, e.ggLevel || 0)]; },
  give(e) {
    e.inv.primary = null; e.inv.secondary = null; e.inv.grenades = [];
    const id = this.wid(e);
    if (id !== 'knife') e.giveWeapon(id);
    e.slot = e.bestSlot(); e.reloadT = 0; e.scoped = 0; e.zoomed = false; e.deployT = 0.25; e.onEquip();
  },
  loadout(e) {
    e.resetForDeath(); e.armor = 100; e.helmet = true; e.money = 0;
    this.give(e);
  },
  onKill(v, k, def) {
    if (!k || k === v || (!G.ffa && k.team === v.team)) return;
    // bıçakla öldürülen bir seviye düşer
    if (def && def.id === 'knife' && (v.ggLevel || 0) > 0) { v.ggLevel--; if (v.isPlayer) UI.toast('Bıçaklandın! Bir seviye düştün', 2, 'warn'); if (v.remote && Net.started) Net.send(v.remote.r, { t: 'gg', lv: v.ggLevel, msg: 'Bıçaklandın! Bir seviye düştün' }); }
    const last = this.LADDER.length - 1;
    if ((k.ggLevel || 0) >= last) { this.win(k); return; }
    k.ggLevel = (k.ggLevel || 0) + 1;
    if (k.alive) this.give(k);
    if (k.isPlayer) { Audio3.ui(1500); UI.toast(`⬆ Seviye ${k.ggLevel + 1}/${this.LADDER.length}: ${WEAPONS[this.wid(k)].name}`, 1.6, 'money'); }
    if (k.remote && Net.started) Net.send(k.remote.r, { t: 'gg', lv: k.ggLevel });
  },
  win(k) {
    const R = G.round; if (R.phase === 'end') return;
    R.phase = 'end'; R.timer = G.END_TIME; R.endReason = 'gg';
    const txt = `${k.isPlayer ? 'SEN' : esc(k.name)} SİLAH YARIŞINI KAZANDI!`;
    UI.message(`<span style="color:${k.isPlayer ? 'var(--ok)' : 'var(--accent)'}">${txt}</span>`, 5, 'Son silah: bıçak');
    Audio3.roundEnd(k.isPlayer); UI.toggleBuy(false);
    if (Net.role === 'host' && Net.started) Net.sendAll({ t: 'ggwin', n: Net.nid(k), name: k.name });
  },
  hud() {
    const el = document.getElementById('ggInfo'); if (!el) return;
    const p = G.player, on = G.running && G.gg && p;
    el.classList.toggle('hidden', !on); if (!on) return;
    const lv = p.ggLevel || 0, nx = this.LADDER[lv + 1];
    const t = `🔫 Seviye ${lv + 1}/${this.LADDER.length}${nx ? ' • sıradaki: ' + WEAPONS[nx].name : ' • SON: bıçakla öldür!'}`;
    if (el.textContent !== t) el.textContent = t;
  },
};

// ================= ÖLÜM KAMERASI =================
const Killcam = {
  buf: [], act: null, lastRec: 0,
  record() {
    const t = performance.now(); if (t - this.lastRec < 33) return; this.lastRec = t;
    this.buf.push({ t, s: G.entities.map(e => [e.pos.x, e.pos.y, e.pos.z, e.yaw, e.pitch, e.crouch, e.alive ? 1 : 0]) });
    while (this.buf.length && t - this.buf[0].t > 6000) this.buf.shift();
  },
  start(k) {
    if (S.killcam === 'off' || G.aim || !k || k === G.player || !G.running) return;
    const ki = G.entities.indexOf(k); if (ki < 0 || this.buf.length < 10) return;
    const now = performance.now();
    this.act = { ki, k, t0: now - 3200, tEnd: now + 200, start: now + 900, wname: k.def ? k.def.name : '' };
  },
  stop() { this.act = null; const b = document.getElementById('kcBox'); if (b) b.classList.add('hidden'); },
  frame(ft) { const B = this.buf; let best = B[0]; for (const f of B) { if (f.t <= ft) best = f; else break; } return best; },
};

// ================= OYUNA BAĞLAMA =================
(function () {
  const wrap = (o, k, fn) => { const orig = o[k]; o[k] = function () { return fn.call(this, orig, arguments); }; };
  // Silah Yarışı
  wrap(G, 'dmLoadout', function (orig, a) { if (this.gg) return GG.loadout(a[0]); return orig.apply(this, a); });
  wrap(G, 'canBuy', function (orig, a) { if (this.gg) return false; return orig.apply(this, a); });
  wrap(G, 'onKill', function (orig, a) {
    const r = orig.apply(this, a);
    if (this.gg && this.round.phase !== 'end' && Net.role !== 'client') GG.onKill(a[0], a[1], a[2]);
    return r;
  });
  wrap(G, 'startMatch', function (orig, a) { for (const e of this.entities) e.ggLevel = 0; Killcam.buf = []; Killcam.stop(); return orig.apply(this, a); });
  wrap(UI, 'onRoundStart', function (orig, a) {
    const r = orig.apply(this, a);
    if (G.gg) this.message('SİLAH YARIŞI', 3.5, `${GG.LADDER.length} silah • her öldürmede yeni silah • son silah bıçak • bıçaklanan seviye kaybeder`);
    if (Net.role === 'host') Net.routeVoice();
    return r;
  });
  wrap(UI, 'update', function (orig, a) { const r = orig.apply(this, a); GG.hud(); return r; });
  // Ölüm kamerası
  wrap(UI, 'onPlayerDeath', function (orig, a) { const r = orig.apply(this, a); Killcam.start(a[0]); return r; });
  wrap(G, 'render', function (orig, a) {
    if (!this.running || !this.player) return orig.apply(this, a);
    Killcam.record();
    const K = Killcam.act, now = performance.now();
    if (!K || now < K.start) return orig.apply(this, a);
    const ft = K.t0 + (now - K.start);
    if (ft > K.tEnd || this.player.alive || this.round.phase === 'end' && now - K.start > 6000) { Killcam.stop(); return orig.apply(this, a); }
    const f = Killcam.frame(ft), saved = [];
    this.entities.forEach((e, i) => {
      const s = f.s[i]; if (!s) return;
      saved.push([e, e.pos.x, e.pos.y, e.pos.z, e.yaw, e.pitch, e.crouch, e.alive]);
      e.pos.x = s[0]; e.pos.y = s[1]; e.pos.z = s[2]; e.yaw = s[3]; e.pitch = s[4]; e.crouch = s[5]; e.alive = !!s[6] || i === K.ki;
      if (e.model) { e.model.root.position.set(s[0], s[1], s[2]); e.model.root.rotation.set(0, s[3], 0); }
    });
    const spec = this.spec; this.spec = K.k;
    let r; try { r = orig.apply(this, a); } finally {
      this.spec = spec;
      for (const [e, x, y, z, yw, pt, c, al] of saved) { e.pos.x = x; e.pos.y = y; e.pos.z = z; e.yaw = yw; e.pitch = pt; e.crouch = c; e.alive = al; }
    }
    const b = document.getElementById('kcBox');
    if (b) { b.classList.remove('hidden'); const t = `🎥 ÖLÜM KAMERASI — ${esc(K.k.name)}${K.wname ? ' • ' + K.wname : ''} • kalan can ${Math.max(0, Math.round(K.k.hp))}  (Boşluk: geç)`; if (b.textContent !== t) b.textContent = t; }
    return r;
  });
  window.addEventListener('keydown', e => { if (Killcam.act && e.code === 'Space') Killcam.stop(); }, true);
  window.addEventListener('mousedown', () => { if (Killcam.act && performance.now() > Killcam.act.start + 400) Killcam.stop(); }, true);
})();
