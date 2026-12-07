// Arkadaşlarla birlikte oyna (aynı Wi-Fi / internet): WebRTC, sunucusuz.
// Oda kurucu (host) maçı, botları, raunt/bomba/ekonomi mantığını yürütür. Katılanlar (client) kendi oyuncularını
// yerelde oynar (hareket, ateş), host'a durum + isabet bildirir; host herkesin durumunu geri yayınlar.
// Bağlantı kodu elle (kopyala-yapıştır) değiştirilir, bu yüzden internetsiz yerel ağda da çalışır.
'use strict';
const Net = {
  role: null,            // null | 'host' | 'client'
  peers: [],             // host: katılımcılar {id,name,pc,r,u,ready,ent}
  link: null,            // client: {pc,r,u}
  myName: 'Oyuncu', started: false, acc: 0, tick: 0,
  pendingStart: null, savedS: null, listeners: [],
  stunOn: true,
  // ---------- imza (signaling) ----------
  turnOn: true,
  newPC() {
    // STUN: farklı ağlardaki cihazların adresini öğrenir. TURN (röle): doğrudan bağlanamayan zor ağlarda trafiği aktarır (herkese açık ücretsiz sunucu).
    const ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
    if (this.turnOn) ice.push({ urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' });
    return new RTCPeerConnection({ iceServers: this.stunOn ? ice : [], iceCandidatePoolSize: 2 });
  },
  waitIce(pc, ms) {
    return new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      let done = false; const fin = () => { if (done) return; done = true; clearTimeout(t); pc.removeEventListener('icegatheringstatechange', ch); res(); };
      const ch = () => { if (pc.iceGatheringState === 'complete') fin(); };
      const t = setTimeout(fin, ms || 5000);
      pc.addEventListener('icegatheringstatechange', ch);
    });
  },
  async pack(desc) {
    const raw = new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp }));
    let bytes = raw, pre = 'R';
    if (typeof CompressionStream !== 'undefined') {
      try { const cs = new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))); bytes = new Uint8Array(await cs.arrayBuffer()); pre = 'Z'; } catch (e) { bytes = raw; pre = 'R'; }
    }
    let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
    return 'TO1' + pre + btoa(bin);
  },
  async unpack(code) {
    code = String(code).replace(/\s+/g, '');
    if (!code.startsWith('TO1')) throw new Error('Geçersiz kod');
    const pre = code[3], bin = atob(code.slice(4));
    let bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (pre === 'Z') { const ds = new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))); bytes = new Uint8Array(await ds.arrayBuffer()); }
    const o = JSON.parse(new TextDecoder().decode(bytes));
    return { type: o.t, sdp: o.s };
  },
  // ---------- host ----------
  async hostInvite(discId) {
    this.role = 'host'; this.paintMenu();
    const p = { id: ++this.idc, name: 'Arkadaş', pc: this.newPC(), r: null, u: null, ready: false, ent: null, joinCode: '', discId };
    p.r = p.pc.createDataChannel('r');
    p.u = p.pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
    for (let i = 0; i < 5; i++) p.pc.addTransceiver('audio', { direction: 'sendrecv' });   // sesli sohbet yuvaları
    p.pc.ontrack = ev => this.onTrackHost(p, ev);
    p.r.onopen = () => { p.ready = true; this.onPeerOpen(p); };
    p.r.binaryType = 'arraybuffer';
    p.r.onmessage = ev => { p.lastRx = performance.now(); if (typeof ev.data === 'string') this.onMsgHost(p, JSON.parse(ev.data)); else this.onBin(ev.data, p); };
    p.u.onmessage = ev => { p.lastRx = performance.now(); if (typeof ev.data === 'string') this.onMsgHost(p, JSON.parse(ev.data)); };
    p.created = performance.now(); p.lastRx = p.created;
    p.pc.onconnectionstatechange = () => {
      const st = p.pc.connectionState; clearTimeout(p.dcT);
      if (st === 'failed' || st === 'closed') this.onPeerGone(p);
      else if (st === 'disconnected' && p.ready) p.dcT = setTimeout(() => { if (p.pc.connectionState !== 'connected') this.onPeerGone(p); }, 7000);   // kısa kopmalarda bekle
    };
    this.peers.push(p); this.startBeat();
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await this.waitIce(p.pc);
    p.joinCode = await this.pack(p.pc.localDescription);
    return p;
  },
  async hostAccept(p, answerCode) {
    const d = await this.unpack(answerCode);
    if (d.type !== 'answer') throw new Error('Bu bir "cevap" kodu değil');
    await p.pc.setRemoteDescription(d);
  },
  idc: 0,
  readyPeers() { return this.peers.filter(p => p.ready); },
  onPeerOpen(p) { this.lobbyBroadcast(); this.paintMenu(); },
  onPeerGone(p) {
    const i = this.peers.indexOf(p); if (i < 0) return;
    this.peers.splice(i, 1); try { p.pc.close(); } catch (e) {}
    if (p.ent && G.running && p.ent.alive) { G.onKill(p.ent, null, { name: 'bağlantı koptu' }, false); }
    if (p.ent) p.ent.remote = null;
    if (G.running && typeof UI !== 'undefined') UI.toast(`${p.name} oyundan ayrıldı`, 2.5);
    this.lobbyBroadcast(); this.paintMenu();
  },
  lobbyBroadcast() { const rn = i => (i >= 0 ? Rank.NAMES[i] : 'sıralamasız'); const names = [(this.hostName || 'Oda kurucu') + ' (' + rn(Rank.myIdx()) + ')'].concat(this.readyPeers().map(p => p.name + ' (' + rn(p.rk === undefined ? -1 : p.rk) + ')')); this.sendAll({ t: 'lobby', names, cheats: this.cheatCats() }); },
  // ---------- client ----------
  async join(offerCode, name) {
    if (this.role === 'host') throw new Error('Önce odanı kapat');
    this.myName = String(name || 'Oyuncu').replace(/[<>&"']/g, '').slice(0, 14) || 'Oyuncu'; this.role = 'client';
    const d = await this.unpack(offerCode);
    if (d.type !== 'offer') throw new Error('Bu bir "davet" kodu değil');
    const pc = this.newPC(); const L = this.link = { pc, r: null, u: null, open: false };
    pc.ondatachannel = ev => {
      const ch = ev.channel; L[ch.label] = ch;
      ch.binaryType = 'arraybuffer';
      ch.onmessage = e => { L.lastRx = performance.now(); if (typeof e.data === 'string') this.onMsgClient(JSON.parse(e.data)); else this.onBin(e.data, L); };
      if (ch.label === 'r') ch.onopen = () => { L.open = true; this.send(L.r, { t: 'hello', name: this.myName, rating: Rank.data.rating, rk: Rank.myIdx() }); this.paintMenu(); };
    };
    L.lastRx = performance.now();
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState; clearTimeout(L.dcT);
      if (st === 'failed' || st === 'closed') this.onHostGone();
      else if (st === 'disconnected' && L.open) L.dcT = setTimeout(() => { if (pc.connectionState !== 'connected') this.onHostGone(); }, 7000);
    };
    this.startBeat();
    pc.ontrack = ev => this.onTrackClient(ev);
    await pc.setRemoteDescription(d);
    pc.getTransceivers().forEach(t => { try { t.direction = 'sendrecv'; } catch (e) {} });
    await pc.setLocalDescription(await pc.createAnswer());
    await this.waitIce(pc);
    return await this.pack(pc.localDescription);
  },
  onHostGone() {
    if (this.role !== 'client' || !this.link) return;
    this.kicked = true;   // zorunlu çıkış: rütbe cezası yok
    const was = G.running; this.leave();
    if (was) { UI.quit(); }
    alert('Oda kurucu ile bağlantı koptu.');
  },
  leave() {
    try { this.sendAll({ t: 'bye' }); } catch (e) {}
    for (const p of this.peers) { try { p.pc.close(); } catch (e) {} if (p.ent) p.ent.remote = null; }
    this.peers = [];
    if (this.link) { try { this.link.pc.close(); } catch (e) {} this.link = null; }
    this.removeLimits(); this.stopBeat(); this.ackKey = null; Voice.stopAll(); this.muted = new Set(); this.iMuted = false;
    if (this.role === 'client') this.restoreS();
    this.role = null; this.started = false; this.pendingStart = null;
    this.paintMenu();
  },
  restoreS() { if (this.savedS) { Object.assign(S, this.savedS); this.savedS = null; } },
  // ---------- gönderme ----------
  send(ch, o) { try { if (ch && ch.readyState === 'open') ch.send(JSON.stringify(o)); } catch (e) {} },
  sendAll(o, except) { for (const p of this.peers) if (p.ready && p !== except) this.send(p.r, o); },
  sendAllU(o) { for (const p of this.peers) if (p.ready) this.send(p.u, o); },
  toHost(o, unrel) { if (this.link) this.send(unrel ? this.link.u : this.link.r, o); },
  // Çok oyunculuda yardımlar en fazla "orta" düzeyde: nişan/tarama yardımı <= 2, hile simülasyonu sınırlı
  assist(v) { return (this.role && this.started) ? Math.min(v, 2) : v; },
  // Hileli oda: oda kurucu açıkça izin verirse ve herkes onaylarsa seçilen hile grupları serbest kalır; aksi halde hepsi kapalı
  CATS: { aim: ['aimbot', 'trigger', 'aimWalls'], esp: ['esp', 'chams', 'radar', 'espLines'], move: ['speed', 'god', 'spin', 'third'], weapon: ['norecoil', 'nospread', 'ammo'] },
  CAT_N: { aim: 'Nişan (aimbot/trigger)', esp: 'Görsel (ESP/wallhack/radar)', move: 'Oyuncu (hız/ölümsüzlük/spinbot/3. şahıs)', weapon: 'Silah (geri tepme/dağılma/mermi)' },
  allowed: new Set(),
  cheatCats() { return S.netCheats === 'on' ? (S.netCheatCats || []).filter(c => this.CATS[c]) : []; },
  setAllowed(cats) { this.allowed = new Set(); (cats || []).forEach(c => (this.CATS[c] || []).forEach(k => this.allowed.add(k))); },
  catNames(cats) { return (cats || []).map(c => this.CAT_N[c] || c).join(', '); },
  applyLimits() {
    if (this.savedC) return;
    this.savedC = Object.assign({}, Cheats.c);
    const had = Cheats.any();
    this.enforceLimits();
    if (this.allowed.size) UI.toast('🧪 HİLELİ ODA — serbest: ' + this.catNames(this.cheatCatsActive), 6, 'warn');
    else if (had) UI.toast('Çok oyunculu maçta hile kullanılamaz: tüm hileler kapatıldı', 4);
  },
  removeLimits() { if (this.savedC) { this._restoring = true; Object.assign(Cheats.c, this.savedC); this.savedC = null; Cheats.save(); this._restoring = false; } this.allowed = new Set(); this.cheatCatsActive = []; },
  limited() { return !!(this.role && this.started && G.running && !G.matchOver && !this._restoring); },
  // maç sırasında hile menüsünden açılsa bile yasak seçenekler hemen kapatılır
  enforceLimits() {
    const c = Cheats.c;
    for (const cat in this.CATS) for (const k of this.CATS[cat]) if (!this.allowed.has(k)) c[k] = false;
  },
  nid(e) { return e.nid !== undefined ? e.nid : e.id; },
  byNid(n) { return G.entities.find(e => this.nid(e) === n); },
  // ---------- host: maça oyuncu ekle (G.startMatch içinden çağrılır) ----------
  // Parti modları: coop = hepsi kurucu ile aynı takımda botlara karşı; teams = arkadaşlar iki takıma bölünür;
  // duel = 1v1 (kurucu ve ilk arkadaş, botsuz); ffa = herkes herkese ölüm kalım
  hostAddPlayers(names) {
    const peers = this.readyPeers();
    let mode = S.netMode || 'coop', bots = S.netBots !== false;
    if (mode === 'duel') { bots = false; if (peers.length > 1) mode = 'teams'; }
    if (mode === 'teams' || mode === 'ffa') { /* bots ayarı geçerli */ }
    if (mode === 'coop') bots = true;
    const humans = [0 /* kurucu: grup 0 */];
    peers.forEach((p, i) => {
      const g = mode === 'coop' ? 0 : (mode === 'duel' ? 1 : (i % 2 === 0 ? 1 : 0));
      const side = G.sideOfGroup[g];
      const e = new Entity(p.name, side, false); e.group = g; e.remote = p; e.protectUntil = 0; e.rating = p.rating; e.rk = p.rk; p.ent = e;
      G.entities.push(e); humans.push(g);
    });
    // botları yerleştir: her tarafta (takım boyutu - insan sayısı) bot kalır; botsuz modda hiç kalmaz
    for (const g of [0, 1]) {
      const side = G.sideOfGroup[g], nh = humans.filter(x => x === g).length;
      const mine = G.entities.filter(x => !x.isPlayer && !x.remote && x.bot && x.team === side);
      const keep = bots ? Math.max(0, Math.min(mine.length, (g === 0 ? S.teamSize : S.teamSize) - nh)) : 0;
      for (const old of mine.slice(keep)) { G.entities.splice(G.entities.indexOf(old), 1); G.bots.splice(G.bots.indexOf(old.bot), 1); }
    }
    for (const e of G.entities) e.nid = e.id;
  },
  // ---------- şarkı paylaşımı (katalog dışı yüklenen müzik) ----------
  songs: new Map(), songQ: Promise.resolve(),
  async mySong() {
    if (!Music.url) return null;
    try {
      const blob = await (await fetch(Music.url)).blob();
      if (blob.size > 8e6) { UI.toast('Müzik dosyan 8 MB\'tan büyük, arkadaşlara gönderilmedi', 3); return null; }
      return { blob, name: Music.name || 'müzik', start: S.mvpStart || 0, len: S.mvpLen || 9 };
    } catch (e) { return null; }
  },
  sendSongTo(ch, owner, rec) {
    this.songQ = this.songQ.then(async () => {
      if (!ch || ch.readyState !== 'open') return;
      ch.send(JSON.stringify({ t: 'songh', o: owner, name: rec.name, size: rec.blob.size, start: rec.start, len: rec.len }));
      const buf = new Uint8Array(await rec.blob.arrayBuffer());
      for (let i = 0; i < buf.length; i += 16000) { while (ch.bufferedAmount > 1e6) await new Promise(r => setTimeout(r, 25)); ch.send(buf.slice(i, i + 16000)); }
      ch.send(JSON.stringify({ t: 'songe', o: owner }));
    }).catch(() => {});
  },
  async shareMySong() {
    const rec = await this.mySong(); if (!rec) return;
    if (this.role === 'host') { const me = Net.nid(G.player); this.songs.set(me, Object.assign({ url: URL.createObjectURL(rec.blob) }, rec)); for (const p of this.readyPeers()) this.sendSongTo(p.r, me, rec); }
    else if (this.role === 'client' && this.link) this.sendSongTo(this.link.r, this.myNid, rec);
  },
  onBin(buf, holder) { if (holder.rx) { holder.rx.chunks.push(buf); holder.rx.got += buf.byteLength; } },
  songHeader(holder, m) { holder.rx = { kind: 'song', o: m.o, name: m.name, size: m.size, start: m.start, len: m.len, chunks: [], got: 0 }; },
  songDone(holder, m, from) {
    const rx = holder.rx; holder.rx = null; if (!rx || rx.kind !== 'song' || rx.o !== m.o || rx.got !== rx.size) return;
    if (from && from.ent && from.ent.nid !== rx.o) return;       // sahte sahip
    const blob = new Blob(rx.chunks, { type: 'audio/mpeg' });
    const old = this.songs.get(rx.o); if (old && old.url) URL.revokeObjectURL(old.url);
    const rec = { blob, name: rx.name, start: rx.start, len: rx.len, url: URL.createObjectURL(blob) };
    this.songs.set(rx.o, rec);
    if (this.role === 'host') for (const p of this.readyPeers()) if (p !== from) this.sendSongTo(p.r, rx.o, rec);   // diğer arkadaşlara ilet
  },
  afterStartMatch() {
    if (G.player) G.player.admin = true;
    if (S.voice === 'open') setTimeout(() => Voice.set(true), 500);
    this.started = true; this.cheatCatsActive = this.cheatCats(); this.setAllowed(this.cheatCatsActive); this.applyLimits();
    const ents = G.entities.map(e => ({ n: e.nid, name: e.isPlayer ? (this.hostName || 'Oda kurucu') : e.name, team: e.team, g: e.group, human: !!e.remote || e.isPlayer, adm: e.isPlayer, r: e.isPlayer ? Rank.data.rating : e.rating, rk: e.isPlayer ? Rank.myIdx() : e.rk }));
    const cfg = { map: MAP.current, mode: S.mode, maxRounds: S.maxRounds, dmTime: S.dmTime, teamSize: S.teamSize, friendlyFire: !!S.friendlyFire, c4Time: S.c4Time, roundTime: S.roundTime, freezeTime: S.freezeTime, startMoney: S.startMoney, cheats: this.cheatCats() };
    for (const p of this.readyPeers()) {
      this.send(p.r, { t: 'start', cfg, ents, me: p.ent.nid, sog: G.sideOfGroup, dm: G.dm, FREEZE: G.FREEZE, ROUND_TIME: G.ROUND_TIME, BOMB_TIME: G.BOMB_TIME, start: ECON.start });
    }
    this.sendRound(false);
    this.shareMySong(); this.shareMySkins();
  },
  sendRound(swap) {
    const R = G.round, B = G.bomb;
    const es = G.entities.map(e => [e.nid, +e.pos.x.toFixed(2), +e.pos.z.toFixed(2), +e.yaw.toFixed(3), e.team, e.inv.bomb ? 1 : 0]);
    this.sendAll({ t: 'round', num: R.num, phase: R.phase, timer: R.timer, tl: R.timeLeft, bl: R.buyLeft, plan: R.plan, score: G.score, sog: G.sideOfGroup, swap: !!swap, es, dm: G.dm, pistol: R.num === 1 || R.num === G.halfRounds() + 1, ls: G.lossStreak });
  },
  // ---------- yerdeki silahlar (oda kurucu yönetir) ----------
  pkId: 0, pkSet: new Set(),
  skinKey(owner, wid) { return 'n' + owner + ':' + wid; },
  pkSkinKey(ow, wid) { const me = this.role === 'host' ? this.nid(G.player) : this.myNid; return ow === me ? wid : this.skinKey(ow, wid); },
  applyPickupSkin(pk) {
    if (pk.ow === null || pk.ow === undefined) return;
    const wid = pk.w.def.id, key = this.pkSkinKey(pk.ow, wid);
    if (Skins.has(key)) Skins.apply(pk.mesh, key);
  },
  onPickup(pk, ownerEnt) {
    if (this.role === 'host') {
      pk.id = ++this.pkId; pk.ow = ownerEnt ? this.nid(ownerEnt) : null;
      if (this.started && this.readyPeers().length) { this.pkSet.add(pk.id); this.sendAll({ t: 'pk', id: pk.id, w: pk.w.def.id, mag: pk.w.mag, reserve: pk.w.reserve, x: +pk.pos.x.toFixed(2), z: +pk.pos.z.toFixed(2), ow: pk.ow, d: Math.max(0, pk.t - G.now) }); }
    } else if (this.role === 'client' && pk.id === undefined) return;
    if (ownerEnt && this.role !== 'client' && ownerEnt.isPlayer) { if (Skins.has(pk.w.def.id)) Skins.apply(pk.mesh, pk.w.def.id); }
    else this.applyPickupSkin(pk);
  },
  pkDelete(id) {
    const i = G.pickups.findIndex(x => x.id === id); if (i < 0) return null;
    const pk = G.pickups[i]; G.scene.remove(pk.mesh); G.pickups.splice(i, 1); return pk;
  },
  // ---------- skin paylaşımı ----------
  sendSkinTo(ch, owner, wid, blob) {
    this.songQ = this.songQ.then(async () => {
      if (!ch || ch.readyState !== 'open') return;
      ch.send(JSON.stringify({ t: 'skh', o: owner, w: wid, size: blob.size }));
      const buf = new Uint8Array(await blob.arrayBuffer());
      for (let i = 0; i < buf.length; i += 16000) { while (ch.bufferedAmount > 1e6) await new Promise(r => setTimeout(r, 25)); ch.send(buf.slice(i, i + 16000)); }
      ch.send(JSON.stringify({ t: 'ske', o: owner, w: wid }));
    }).catch(() => {});
  },
  async shareMySkins() {
    const ids = Object.keys(Skins.canvases).filter(k => k[0] !== 'n' || k.indexOf(':') < 0).slice(0, 10);
    for (const id of ids) {
      const blob = await new Promise(r => Skins.canvases[id].toBlob(r, 'image/png')); if (!blob || blob.size > 500000) continue;
      if (this.role === 'host') { const me = this.nid(G.player); for (const p of this.readyPeers()) this.sendSkinTo(p.r, me, id, blob); }
      else if (this.role === 'client' && this.link) this.sendSkinTo(this.link.r, this.myNid, id, blob);
    }
  },
  skinHeader(holder, m) { holder.rx = { kind: 'skin', o: m.o, w: m.w, size: m.size, chunks: [], got: 0 }; },
  skinDone(holder, m, from) {
    const rx = holder.rx; holder.rx = null; if (!rx || rx.kind !== 'skin' || rx.o !== m.o || rx.w !== m.w || rx.got !== rx.size) return;
    if (from && from.ent && from.ent.nid !== rx.o) return;
    const blob = new Blob(rx.chunks, { type: 'image/png' });
    const url = URL.createObjectURL(blob), img = new Image();
    img.onload = () => {
      const key = this.skinKey(rx.o, rx.w), c = Skins.ensure(key);
      c.getContext('2d').clearRect(0, 0, c.width, c.height); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); Skins.textures[key].needsUpdate = true; URL.revokeObjectURL(url);
      const e = this.byNid(rx.o); if (e && e.model && !e.isPlayer && (e.cw || (e.def && e.def.id)) === rx.w) Models.setCharGun(e.model, WEAPONS[rx.w]);   // elindeki silah: skini yenile
      for (const pk of G.pickups) if (pk.ow === rx.o && pk.w.def.id === rx.w) this.applyPickupSkin(pk);
    };
    img.src = url;
    if (this.role === 'host') for (const p of this.readyPeers()) if (p !== from) this.sendSkinTo(p.r, rx.o, rx.w, blob);
  },
  // ---------- sesli sohbet yönlendirme ----------
  onTrackHost(p, ev) { const i = p.pc.getTransceivers().indexOf(ev.transceiver); if (i === 0) { p.vtrack = ev.track; this.routeVoice(); } },
  onTrackClient(ev) { if (!this.link) return; const i = this.link.pc.getTransceivers().indexOf(ev.transceiver); if (S.voice !== 'off') Voice.play('s' + i, ev.track); },
  routeVoice() {
    if (this.role !== 'host') return;
    const peers = this.readyPeers().slice(0, 4), me = G.running ? G.player : null;
    for (const p of peers) if (p.vtrack) { if (S.voice !== 'off' && Voice.allowed(p.ent, me) && !this.muted.has(Net.nid(p.ent))) Voice.play('p' + p.id, p.vtrack); else Voice.stop('p' + p.id); }
    for (const q of peers) {
      const tr = q.pc.getTransceivers(); if (tr.length < 5) continue;
      tr[0].sender.replaceTrack(Voice.on && Voice.track && Voice.allowed(me, q.ent) ? Voice.track : null).catch(() => {});
      peers.forEach((p, i) => { if (p !== q) tr[1 + i].sender.replaceTrack(p.vtrack && Voice.allowed(p.ent, q.ent) && !this.muted.has(Net.nid(p.ent)) ? p.vtrack : null).catch(() => {}); });
    }
  },
  // mermi görselleri (iz, çarpma, kan): ateş eden cihaz diğerlerine bildirir
  fxOut(sh, k, p, n, mat, head) {
    const m = { t: 'fx', o: this.nid(sh), k, p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], n: n ? [+n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2)] : null, m: mat, h: head ? 1 : 0 };
    if (this.role === 'host' && this.started) { for (const q of this.readyPeers()) if (q !== sh.remote) this.send(q.u, m); }
    else if (this.role === 'client' && sh.isPlayer) this.toHost(m, true);
  },
  applyFx(m) {
    const e = this.byNid(m.o); if (!e || e === G.player) return;
    const pt = { x: m.p[0], y: m.p[1], z: m.p[2] }, mz = G.muzzleWorld(e);
    FX.tracer(mz, pt);
    if (m.k === 'b') { const d = { x: pt.x - mz.x, y: pt.y - mz.y, z: pt.z - mz.z }, L = Math.hypot(d.x, d.y, d.z) || 1; FX.blood(pt, { x: d.x / L, y: d.y / L, z: d.z / L }, !!m.h); }
    else if (m.n) { const nn = { x: m.n[0], y: m.n[1], z: m.n[2] }; Audio3.impact(pt, m.m || 'ground'); FX.impact(pt, nn, m.m || 'ground'); FX.hole(pt, nn); }
  },
  // ---------- host: gelen mesajlar ----------
  onMsgHost(p, m) {
    const e = p.ent;
    switch (m.t) {
      case 'skh': this.skinHeader(p, m); break;
      case 'ske': this.skinDone(p, m, p); break;
      case 'pkdrop': if (e && e.alive && G.running && WEAPONS[m.w]) G.spawnPickup({ def: WEAPONS[m.w], mag: m.mag, reserve: m.reserve }, { x: m.x, z: m.z }, e, null, 0.7); break;
      case 'pkreq': if (e && e.alive && G.running) { const pk = G.pickups.find(x => x.id === m.id); if (pk && dist2(e.pos, pk.pos) < 3.2) { this.pkDelete(m.id); this.pkSet.delete(m.id); this.sendAll({ t: 'pkdel', id: m.id }); this.send(p.r, { t: 'pkgive', w: pk.w.def.id, mag: pk.w.mag, reserve: pk.w.reserve }); } } break;
      case 'songh': this.songHeader(p, m); break;
      case 'songe': this.songDone(p, m, p); break;
      case 'ping': this.send(p.r, { t: 'pong', ts: m.ts }); break;
      case 'pong': p.rtt = performance.now() - m.ts; break;
      case 'chat': if (e && !this.muted.has(e.nid)) { const txt = String(m.txt || '').slice(0, 120); Chat.recv(e, txt, !!m.all); this.sendAll({ t: 'chat', n: e.nid, txt, all: !!m.all }, p); } break;
      case 'vox': if (e && !this.muted.has(e.nid)) { Voice.setTalk(e.nid, !!m.on); this.sendAll({ t: 'vox', n: e.nid, on: !!m.on }, p); } break;
      case 'hello': p.rating = Math.max(100, Math.min(4000, +m.rating || 1000)); p.rk = Number.isInteger(m.rk) && m.rk >= -1 && m.rk < 18 ? m.rk : -1; p.name = String(m.name || 'Arkadaş').replace(/[<>&"']/g, '').slice(0, 14); this.send(p.r, { t: 'welcome', id: p.id }); this.lobbyBroadcast(); this.paintMenu(); break;
      case 'st': if (e && G.running) this.applyRemoteState(e, m); break;
      case 'shot': if (e && e.alive && G.running) { const def = WEAPONS[m.w]; if (def) { e.lastShot = G.now; G.onShot(e, def); } } break;
      case 'hit': this.hostHit(p, m); break;
      case 'fx': if (G.running) { this.applyFx(m); for (const q of this.readyPeers()) if (q !== p) this.send(q.u, m); } break;
      case 'selfdmg': if (e && e.alive && G.running) { e.takeDamage(m.d, null, null, 'fall', null, G.now); if (!e.alive) G.onKill(e, e, null, false); } break;
      case 'nade': if (e && e.alive && G.running) { const nd = this.spawnNade(e, m.id, m.p, m.v); this.sendAll({ t: 'nade', o: e.nid, id: m.id, p: m.p, v: m.v }, p); } break;
      case 'plant': if (e && e.alive && e.team === 'T' && G.round.phase === 'live' && G.bomb.state !== 'planted') { e.inv.bomb = true; G.plantBomb(e); } break;
      case 'defuse': if (e && e.alive && e.team === 'CT' && G.bomb.state === 'planted' && G.round.phase !== 'end') {
        const B = G.bomb; B.state = 'defused'; B.defuser = null; G.addMoney(e, ECON.defuseReward); B.defusedBy = e; Audio3.defused(B.pos); G.endRound('CT', 'defuse');
      } break;
      case 'dropbomb': if (e && e.inv.bomb) { e.inv.bomb = false; G.bomb.state = 'dropped'; G.bomb.carrier = null; G.bomb.pos = { x: m.x, y: 0, z: m.z }; G.bombMesh.visible = true; G.bombMesh.position.set(m.x, 0.07, m.z); } break;
    }
  },
  applyRemoteState(e, m) {
    if (!e.alive) return;
    this.pushSnap(e, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch });
    e.vel.x = m.vx; e.vel.z = m.vz; e.vel.y = 0; e.onGround = !!m.g;
    e.crouchT = m.c; e.armor = m.a; e.helmet = !!m.h; e.kit = !!m.k; e.money = m.m; e.input.walk = !!m.wk;
    e.plantT = m.pl ? 1 : 0;
    if (G.now > (e.bombSync || 0)) e.inv.bomb = !!m.b;
    if (e.cw !== m.w && WEAPONS[m.w]) {
      e.cw = m.w; const def = WEAPONS[m.w];
      if (def.slot === 'primary' || def.slot === 'secondary') e.inv[def.slot] = { def, mag: def.mag, reserve: def.reserve, sil: true, burst: false };
      if (def.slot === 'grenade') e.inv.grenades = [def.id];
      e.slot = def.slot === 'knife' ? 'knife' : def.slot;
      if (e.model) Models.setCharGun(e.model, def);
    }
  },
  hostHit(p, m) {
    const att = p.ent, v = this.byNid(m.v);
    if (!att || !att.alive || !v || !v.alive || v === att || !G.running) return;
    if (G.ally(v, att) && !S.friendlyFire) return;
    if (G.round.phase === 'freeze') return;
    const def = WEAPONS[m.w] || WEAPONS.knife;
    const dmg = Math.max(0, Math.min(999, +m.d || 0));
    const wasAlive = v.alive;
    const dir = { x: 0, y: 0, z: 0 };
    v.takeDamage(dmg, att, def, m.g, dir, G.now);
    FX.blood({ x: v.pos.x, y: v.pos.y + v.height * 0.7, z: v.pos.z }, dir, m.g === 'head');
    if (v.bot) v.bot.onDamaged(att, G.now);
    if (!v.isPlayer && !v.remote && v.alive) Audio3.voice(v.pos, 'pain', v.id * 0.37);
    if (v.isPlayer) G.onPlayerHurt(att, dmg);
    if (wasAlive && !v.alive) G.onKill(v, att, def, m.g === 'head', !!m.wb);
  },
  spawnNade(owner, id, pos, vel) {
    const def = WEAPONS[id]; if (!def) return null;
    const mesh = Models.gun(def); mesh.scale.set(1.3, 1.3, 1.3);
    mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    G.scene.add(mesh);
    const nd = { def, owner: owner, team: owner.team, t: 0, mesh, still: 0, pos: { x: pos.x, y: pos.y, z: pos.z }, vel: { x: vel.x, y: vel.y, z: vel.z } };
    G.nades.push(nd); Audio3.nadeThrow(owner.isPlayer ? null : owner.pos);
    return nd;
  },
  // ---------- client: gelen mesajlar ----------
  onMsgClient(m) {
    switch (m.t) {
      case 'welcome': this.paintMenu(); break;
      case 'lobby': {
        this.lobbyNames = m.names; this.paintMenu();
        const key = JSON.stringify(m.cheats || []);
        if (m.cheats && m.cheats.length && this.ackKey !== key) {      // hileli oda: katılan onaylamalı
          this.ackKey = key;
          if (!confirm('⚠ Bu oda HİLEYE İZİN VERİYOR.\nSerbest: ' + this.catNames(m.cheats) + '\n\nHerkes bu gruplardaki hileleri kullanabilir. Odada kalmak istiyor musun?')) { this.leave(); UI.toast('Odadan ayrıldın', 2); }
        } else if (!(m.cheats && m.cheats.length)) this.ackKey = '[]';
        break;
      }
      case 'skh': this.skinHeader(this.link, m); break;
      case 'ske': this.skinDone(this.link, m, null); break;
      case 'pk': if (G.running && WEAPONS[m.w]) G.spawnPickup({ def: WEAPONS[m.w], mag: m.mag, reserve: m.reserve }, null, null, m, m.d); break;
      case 'pkdel': if (G.running) this.pkDelete(m.id); break;
      case 'pkgive': if (G.running && G.player && G.player.alive && WEAPONS[m.w]) {
        const p = G.player, def = WEAPONS[m.w], slot = def.slot, old = p.inv[slot], f = dirFromAngles(p.yaw, 0);
        if (old) G.spawnPickup(old, { x: p.pos.x + f.x * 1.2, z: p.pos.z + f.z * 1.2 }, p, null, 0.7);
        p.inv[slot] = { def, mag: m.mag, reserve: m.reserve, sil: true, burst: false }; p.switchTo(slot, true); UI.toast(def.name + ' alındı', 1.2); Audio3.click(null, 1200);
      } break;
      case 'ping': this.toHost({ t: 'pong', ts: m.ts }); break;
      case 'chat': Chat.recv(this.byNid(m.n), m.txt, !!m.all); break;
      case 'sys': UI.toast('🛡 ' + String(m.txt || '').slice(0, 80), 3); break;
      case 'kicked': { this.kicked = true; const was = G.running; this.leave(); if (was) UI.quit(); alert(String(m.reason || 'Yetkili seni odadan çıkardı')); break; }
      case 'muted': { this.iMuted = !!m.on; UI.toast(m.on ? '🔇 Yetkili seni susturdu' : '🔊 Susturman kaldırıldı', 2.5); if (m.on && typeof Voice !== 'undefined') Voice.set(false); break; }
      case 'mute': { m.on ? this.muted.add(m.nid) : this.muted.delete(m.nid); break; }
      case 'vox': Voice.setTalk(m.n, !!m.on); break;
      case 'gg': if (G.player) { const p = G.player; p.ggLevel = m.lv; if (p.alive) GG.give(p); if (m.msg) UI.toast(m.msg, 2, 'warn'); else { Audio3.ui(1500); UI.toast(`⬆ Seviye ${m.lv + 1}/${GG.LADDER.length}: ${WEAPONS[GG.wid(p)].name}`, 1.6, 'money'); } } break;
      case 'ggwin': { const R = G.round; R.phase = 'end'; R.timer = G.END_TIME; const mine = m.n === this.myNid; UI.message(`<span style="color:${mine ? 'var(--ok)' : 'var(--accent)'}">${mine ? 'SEN' : String(m.name).replace(/[<>&"']/g, '')} SİLAH YARIŞINI KAZANDI!</span>`, 5, 'Son silah: bıçak'); Audio3.roundEnd(mine); break; }
      case 'pong': this.rtt = performance.now() - m.ts; break;
      case 'songh': this.songHeader(this.link, m); break;
      case 'songe': this.songDone(this.link, m, null); break;
      case 'bye': { this.kicked = true; const was = G.running; this.leave(); if (was) UI.quit(); alert('Oda kapatıldı.'); break; }
      case 'start': this.pendingStart = m; if (!G.running || G.matchOver) UI.play(); else UI.play(); break;
      case 'round': if (G.running) this.applyRound(m); break;
      case 's': if (G.running && m.q > this.lastQ) { this.lastQ = m.q; this.applySnap(m); } break;
      case 'kill': if (G.running) this.applyKill(m); break;
      case 'hurt': if (G.running) this.applyHurt(m); break;
      case 'money': { const p = G.player; if (p) p.money = Math.max(0, Math.min(ECON.max, p.money + m.d)); break; }
      case 'shot': if (G.running) this.applyShot(m); break;
      case 'fx': if (G.running) this.applyFx(m); break;
      case 'nade': if (G.running) { const o = this.byNid(m.o); if (o && o !== G.player) this.spawnNade(o, m.id, m.p, m.v); } break;
      case 'respawn': if (G.running && G.player) { const p = G.player; G.respawn(p); } break;
      case 'give': if (G.player && m.bomb) { G.player.inv.bomb = true; UI.toast('Bombayı aldın', 1.5); } break;
      case 'end': if (G.running) this.applyEnd(m); break;
      case 'matchend': { const st = m.st || []; for (const a of st) { const e = this.byNid(a[0]); if (e) e.stats = a[1]; } G.score = m.score; G.running = false; G.matchOver = true; UI.matchEnd(m.score[0], m.score[1]); break; }
      case 'ace': { UI.toast(`★ ${m.n === this.myNid ? 'SEN' : m.name} ACE yaptı!`, 3.5, 'money'); if (m.n === this.myNid && Music.playAce()) G.aceUntil = G.now + (S.aceLen || 16); break; }
      case 'boom': FX.explosion(G.bomb.pos, true); Audio3.explosion(G.bomb.pos, true); G.bombMesh.visible = false; G.shake = 1.5; break;
    }
  },
  clientStart(m) {
    // host ayarlarını geçici uygula (maç bitince geri yüklenir)
    const chs = m.cfg.cheats || []; delete m.cfg.cheats;
    if (!this.savedS) { this.savedS = {}; for (const k in m.cfg) this.savedS[k] = S[k]; }
    Object.assign(S, m.cfg);
    for (const e of G.entities) if (e.model) G.disposeModel(e.model);
    for (const p of G.pickups) G.scene.remove(p.mesh);
    G.entities = []; G.bots = []; G.pickups = []; G.nades.forEach(n => G.scene.remove(n.mesh)); G.nades = [];
    G.aim = false; Trainer.cleanup();
    G.loadMap(m.cfg.map);
    G.sideOfGroup = m.sog; G.score = [0, 0]; G.lossStreak = { T: 0, CT: 0 };
    G.dm = m.dm; G.ffa = m.dm; G.FREEZE = m.FREEZE; G.ROUND_TIME = m.ROUND_TIME; G.BOMB_TIME = m.BOMB_TIME; ECON.start = m.start;
    document.body.classList.toggle('hudclassic', S.hudStyle === 'classic');
    G.gg = m.cfg.mode === 'gg'; if (S.voice === 'open') setTimeout(() => Voice.set(true), 500);
    this.kicked = false; this.myNid = m.me; this.cheatCatsActive = chs; this.setAllowed(chs); this.applyLimits();
    for (const d of m.ents) {
      const mine = d.n === m.me;
      const e = new Entity(mine ? this.myName : d.name, d.team, mine); e.group = d.g; e.nid = d.n; e.human = d.human; e.admin = !!d.adm; if (d.human && !mine) { e.rating = d.r; e.rk = d.rk; }
      G.entities.push(e); if (mine) G.player = e;
    }
    for (const e of G.entities) G.makeModel(e);
    G.round.num = 0; G.running = true; G.paused = false; G.matchOver = false; this.started = true;
    UI.onMatchStart(); Audio3.ambStart(MAP.info.theme);
    G.bomb = { state: 'none', carrier: null, pos: { x: 0, y: -100, z: 0 }, timer: 0, defuser: null, beepT: 0, site: null };
    this.lastBombState = 'none'; this.snapT = 0; G.now = 0; this.lastQ = 0;
    this.songs.clear(); this.shareMySong(); this.shareMySkins();
  },
  applyRound(m) {
    const R = G.round;
    R.num = m.num; R.phase = m.phase; R.timer = m.timer; R.timeLeft = m.tl; R.buyLeft = m.bl; R.plan = m.plan; R.endReason = null; R.winner = null;
    G.score = m.score; G.sideOfGroup = m.sog; G.lossStreak = m.ls || G.lossStreak;
    FX.clearAll();
    for (const p of G.pickups) G.scene.remove(p.mesh); G.pickups = [];
    for (const n of G.nades) G.scene.remove(n.mesh); G.nades = [];
    G.know.T.clear(); G.know.CT.clear();
    if (m.swap) {
      for (const e of G.entities) { e.team = G.sideOfGroup[e.group]; if (e.isPlayer) { e.money = ECON.start; } e.resetForDeath(); G.makeModel(e); }
      if (G.vm) G.vm.team = null;
      UI.toast('DEVRE ARASI — Taraflar değişti', 3);
    }
    for (const a of m.es) {
      const e = this.byNid(a[0]); if (!e) continue;
      e.team = a[4];
      e.pos.x = a[1]; e.pos.y = 0; e.pos.z = a[2]; e.vel.x = e.vel.y = e.vel.z = 0; e.yaw = a[3]; e.pitch = 0; e._buf = null;
      e.alive = true; e.hp = 100; e.deathT = 0; e.flashT = 0; e.crouch = 0; e.height = STAND_H; e.plantT = 0; e.defuseT = 0;
      e.recoilIdx = 0; e.fireInacc = 0; e.punch.x = e.punch.y = 0; e.scoped = 0; e.reloadT = 0; e.zoomed = false; e.burstLeft = 0; e.nextFire = 0; e.roundKills = 0;
      e.dmgBy.clear(); e.trig = false; e.bought = []; e.protectUntil = 0;
      if (e.isPlayer) {
        e.inv.bomb = !!a[5];
        if (!e.inv.secondary) e.giveWeapon(e.team === 'T' ? 'glock' : 'usp');
        for (const s of ['primary', 'secondary']) { const w = e.inv[s]; if (w) { w.mag = w.def.mag; w.reserve = w.def.reserve; } }
        e.slot = e.bestSlot(); e.deployT = 0; e.onEquip();
      } else { e.cw = null; e.inv = { primary: null, secondary: null, knife: { def: WEAPONS.knife }, grenades: [], bomb: false }; }
      if (e.model) { e.model.root.rotation.set(0, e.yaw, 0); e.model.root.visible = !e.isPlayer; }
    }
    if (m.dm) { G.bomb = { state: 'none', carrier: null, pos: { x: 0, y: -100, z: 0 }, timer: 0, defuser: null, beepT: 0, site: null }; G.bombMesh.visible = false; G.bombLight.intensity = 0; G.dmLoadout(G.player); G.player.protectUntil = 0; }
    else { G.bomb = { state: 'carried', carrier: null, pos: { x: 0, y: 0, z: 0 }, timer: G.BOMB_TIME, defuser: null, beepT: 0, site: null }; G.bombMesh.visible = false; G.bombLight.intensity = 0; }
    this.lastBombState = G.bomb.state;
    G.spec = null; UI.cache.slots = null;
    UI.onRoundStart(m.num, m.pistol); Audio3.roundStart();
  },
  applyEnd(m) {
    const R = G.round; R.phase = 'end'; R.timer = G.END_TIME; R.winner = m.win; R.endReason = m.reason; G.score = m.score;
    const mvp = m.mvp !== undefined && m.mvp !== null ? this.byNid(m.mvp) : null;
    const pw = m.win === G.player.team;
    const ms = m.ms; let played = false;
    if (ms && S.mvpWhen !== 'off' && !(G.aceUntil > G.now)) {
      if (ms.o !== undefined) { if (ms.o === this.myNid) played = Music.play(); else { const r = this.songs.get(ms.o); if (r) played = Music.play(r.len, r.url, r.start); } }
      else if (ms.a && S.botMusic !== 'off') { BotSongs.resolve(ms.a, ms.t).then(info => { if (info) Music.play(10, info.url, 4); }); played = true; }
    }
    if (!played && !(G.aceUntil > G.now)) Audio3.roundEnd(pw);
    UI.roundEnd(m.win, m.reason, pw, mvp, m.why || '', null);
  },
  applyShot(m) {
    const e = this.byNid(m.n); if (!e || e === G.player || !e.alive) return;
    const def = WEAPONS[m.w]; if (!def) return;
    Audio3.shot(def, e.eye(), !!m.sil); FX.muzzleFlash3P(G.muzzleWorld(e)); e.lastShot = G.now;
  },
  applyHurt(m) {
    const p = G.player; if (!p || !p.alive) return;
    p.hp = m.hp; p.armor = m.ar;
    const att = m.a !== undefined && m.a !== null ? this.byNid(m.a) : null;
    G._netHurt = true; G.onPlayerHurt(att, m.d); G._netHurt = false;
  },
  applyKill(m) {
    const v = this.byNid(m.v), k = m.k !== undefined && m.k !== null ? this.byNid(m.k) : null;
    if (!v) return;
    if (m.sv) v.stats = m.sv; if (k && m.sk) k.stats = m.sk;
    const def = (m.w && WEAPONS[m.w]) || (m.wn ? { name: m.wn } : null);
    if (k && k.isPlayer && k !== v && !(!G.ffa && k.team === v.team)) Inv.onKill(def, true);
    v.alive = false; v.hp = 0; v.deathDir = Math.random() < 0.5 ? 1 : -1; v.plantT = 0; v.defuseT = 0;
    if (!v.isPlayer) Audio3.death(v.pos);
    UI.killfeed(k && k !== v ? k : null, v, def, !!m.hs, !!m.wb);
    v.resetForDeath(); if (v.model) Models.setCharGun(v.model, null);
    if (v.isPlayer) { UI.onPlayerDeath(k); G.spec = null; }
  },
  applySnap(m) {
    const R = G.round, B = G.bomb;
    if (R.phase !== m.ph) { if (m.ph === 'live') UI.message('', 0); R.phase = m.ph; }
    R.timer = m.tm; R.timeLeft = m.tl; R.buyLeft = m.bl; G.score = m.sc;
    const b = m.bs;
    if (b.st !== this.lastBombState) {
      if (b.st === 'planted') { G.bombMesh.visible = true; G.bombMesh.position.set(b.x, b.y + 0.07, b.z); UI.toast('BOMBA KURULDU!', 3, 'warn'); Audio3.beep({ x: b.x, y: b.y, z: b.z }, true); B.beepT = 0; }
      else if (b.st === 'dropped') { G.bombMesh.visible = true; G.bombMesh.position.set(b.x, 0.07, b.z); }
      else if (b.st === 'carried' || b.st === 'none') G.bombMesh.visible = false;
      else if (b.st === 'defused') { G.bombMesh.visible = true; Audio3.defused({ x: b.x, y: b.y, z: b.z }); }
      this.lastBombState = b.st;
    }
    B.state = b.st; B.pos.x = b.x; B.pos.y = b.y; B.pos.z = b.z; B.timer = b.tm; B.defuser = b.df ? this.byNid(b.df) : null;
    const now = G.now;
    for (const a of m.e) {
      const e = this.byNid(a[0]); if (!e || e === G.player) continue;
      this.pushSnap(e, { x: a[1], y: a[2], z: a[3], yaw: a[4], pitch: a[5] });
      e.vel.x = a[6]; e.vel.z = a[7]; e.crouchT = a[8]; e.alive = !!a[9]; e.hp = a[10];
      if (a[11] && e.cw !== a[11] && WEAPONS[a[11]]) { e.cw = a[11]; if (e.model && e.alive) Models.setCharGun(e.model, WEAPONS[a[11]]); }
      if (a[12]) e.spottedUntil = Math.max(e.spottedUntil, now + 0.3);
      e.team = a[13];
    }
    if (m.st) for (const a of m.st) { const e = this.byNid(a[0]); if (e && e !== G.player) e.stats = a[1]; else if (e) e.stats = a[1]; }
  },
  // ---------- döngü kancaları ----------
  // host: her kare (G.update sonunda)
  hostTick(dt) {
    if (!this.started) return;
    this.acc += dt; if (this.acc < 0.033) return; this.acc = 0; this.tick++;
    const R = G.round, B = G.bomb;
    const es = G.entities.map(e => [this.nid(e), +e.pos.x.toFixed(2), +e.pos.y.toFixed(2), +e.pos.z.toFixed(2), +e.yaw.toFixed(3), +e.pitch.toFixed(3), +e.vel.x.toFixed(2), +e.vel.z.toFixed(2), +e.crouch.toFixed(2), e.alive ? 1 : 0, Math.round(e.hp), e.alive ? e.def.id : 0, e.spottedUntil > G.now ? 1 : 0, e.team]);
    const msg = { t: 's', q: ++this.seq, ph: R.phase, tm: +R.timer.toFixed(2), tl: +R.timeLeft.toFixed(2), bl: +R.buyLeft.toFixed(2), sc: G.score, e: es, bs: { st: B.state, x: B.pos.x, y: B.pos.y || 0, z: B.pos.z, tm: +B.timer.toFixed(2), df: B.defuser ? this.nid(B.defuser) : 0 } };
    for (const id of [...this.pkSet]) if (!G.pickups.some(x => x.id === id)) { this.pkSet.delete(id); this.sendAll({ t: 'pkdel', id }); }
    if (this.tick % 20 === 0) msg.st = G.entities.map(e => [this.nid(e), e.stats]);
    this.sendAllU(msg);
  },
  // ---------- akıcılık: görüntü tamponu (100 ms geriden, iki paket arası yumuşak geçiş) ----------
  pushSnap(e, s) {
    const b = e._buf || (e._buf = []); s.t = performance.now(); b.push(s); if (b.length > 14) b.shift();
    if (b.length === 1) { e.pos.x = s.x; e.pos.y = s.y; e.pos.z = s.z; e.yaw = s.yaw; e.pitch = s.pitch; }
  },
  interp(e) {
    const b = e._buf; if (!b || !b.length) return;
    const rt = performance.now() - 100;
    let i = b.length - 1; while (i > 0 && b[i].t > rt) i--;
    const a = b[i], c = b[Math.min(i + 1, b.length - 1)];
    if (c === a || c.t <= a.t) {                    // paket gecikti: kısa süre hızla ileri tahmin et
      const ex = Math.min(0.25, Math.max(0, (rt - a.t) / 1000));
      e.pos.x = a.x + e.vel.x * ex; e.pos.y = a.y; e.pos.z = a.z + e.vel.z * ex; e.yaw = a.yaw; e.pitch = a.pitch;
    } else {
      const f = Math.max(0, Math.min(1, (rt - a.t) / (c.t - a.t)));
      e.pos.x = a.x + (c.x - a.x) * f; e.pos.y = a.y + (c.y - a.y) * f; e.pos.z = a.z + (c.z - a.z) * f;
      e.yaw = a.yaw + angDiff(a.yaw, c.yaw) * f; e.pitch = a.pitch + (c.pitch - a.pitch) * f;
    }
  },
  // ---------- bağlantı sağlığı: nabız (ping/pong), gecikme, zaman aşımı ----------
  rtt: 0, beatT: null, seq: 0, lastQ: 0, muted: new Set(),
  startBeat() {
    if (this.beatT) return;
    this.beatT = setInterval(() => {
      const now = performance.now();
      if (this.role === 'host') {
        for (const p of this.peers.slice()) {
          if (p.ready) { this.send(p.r, { t: 'ping', ts: now }); if (now - p.lastRx > 10000) { p.pc.close && this.onPeerGone(p); } }
          else if (now - p.created > 70000) { try { p.pc.close(); } catch (e) {} this.peers.splice(this.peers.indexOf(p), 1); }   // yarım kalan davetleri temizle
        }
      } else if (this.role === 'client' && this.link && this.link.open) {
        this.toHost({ t: 'ping', ts: now });
        if (now - this.link.lastRx > 10000) this.onHostGone();
      }
      this.paintPing();
    }, 2000);
  },
  stopBeat() { clearInterval(this.beatT); this.beatT = null; this.rtt = 0; this.paintPing(); },
  paintPing() {
    const el = document.getElementById('pingBox'); if (!el) return;
    const on = this.role && this.started && G.running;
    el.classList.toggle('hidden', !on); if (!on) return;
    const r = this.role === 'host' ? Math.max(0, ...this.readyPeers().map(p => p.rtt || 0)) : this.rtt;
    el.textContent = (this.allowed.size ? '🧪 Hileli oda  ' : '') + '📶 ' + Math.round(r) + ' ms'; el.style.color = r < 60 ? '#7f7' : r < 130 ? '#fd6' : '#f77';
  },
  // host: uzak oyuncu eşitleme (hareket yumuşatma + adım sesi)
  hostRemote(e, dt) {
    this.interp(e);
    this.crouchSync(e, dt);
    const hs = e.hspeed();
    if (e.onGround && hs > 3.0 && !e.input.walk && e.crouch < 0.5) { e.stepAcc += hs * dt; if (e.stepAcc > 2.3) { e.stepAcc = 0; G.onFootstep(e); } }
  },
  crouchSync(e, dt) { const t = e.crouchT === undefined ? 0 : e.crouchT; e.crouch += (t - e.crouch) * Math.min(1, dt * 14); e.height = STAND_H - (STAND_H - CROUCH_H) * e.crouch; },
  // client: tüm döngü (G.update yerine)
  clientUpdate(dt) {
    G.now += dt; const now = G.now, R = G.round, p = G.player;
    if (R.phase === 'freeze') { R.timer -= dt; R.buyLeft -= dt; }
    else if (R.phase === 'live' || R.phase === 'planted') { R.buyLeft -= dt; if (R.phase === 'live') R.timeLeft -= dt; }
    else if (R.phase === 'end') R.timer -= dt;
    const frozen = R.phase === 'freeze';
    for (const e of G.entities) {
      if (e === p) {
        if (!e.alive) { G.animateDeath(e, dt); continue; }
        if (frozen) { e.input.fwd = e.input.side = 0; e.input.jump = false; e.trig = false; }
        e.updateMovement(dt); e.updateWeapon(dt, now); G.updatePlantDefuse(e, dt); G.updateModel(e, dt);
        continue;
      }
      if (!e.alive) { G.animateDeath(e, dt); continue; }
      this.interp(e);
      this.crouchSync(e, dt);
      const hs = e.hspeed();
      if (hs > 3.0 && e.crouch < 0.5 && !e.input.walk) { e.stepAcc += hs * dt; if (e.stepAcc > 2.3) { e.stepAcc = 0; Audio3.footstep(e.pos, G.ally(e, p) ? 0.5 : 1); } }
      if (e.flashT > 0) e.flashT -= dt;
      G.updateModel(e, dt);
    }
    // boş yuvaya yakındaki silahı otomatik al (oda kurucudan onay ister)
    if (p.alive) for (const pk of G.pickups) { if (!pk.id || now - pk.t < 0.8 || (pk.rq && now - pk.rq < 1) || dist2(p.pos, pk.pos) > 1.1 || p.inv[pk.w.def.slot]) continue; pk.rq = now; this.toHost({ t: 'pkreq', id: pk.id }); }
    G.updateNades(dt);
    // bomba bip sesi (görsel)
    const B = G.bomb;
    if (B.state === 'planted' && R.phase !== 'end') {
      B.timer -= dt; B.beepT -= dt;
      if (B.beepT <= 0) { B.beepT = Math.max(0.12, Math.min(1.0, B.timer / 40)); Audio3.beep(B.pos, B.timer < 10); G.bombLight.position.set(B.pos.x, B.pos.y + 0.4, B.pos.z); G.bombLight.intensity = 2; } else G.bombLight.intensity *= 0.85;
    } else G.bombLight.intensity = 0;
    G.updatePlayerAssist(dt);
    if (!p.alive && (!G.spec || !G.spec.alive)) G.spec = G.entities.find(e => e.alive && e !== p && G.ally(e, p)) || G.entities.find(e => e.alive) || null;
    // kendi durumunu host'a yolla (20 Hz)
    this.acc += dt; if (this.acc >= 0.033) {
      this.acc = 0;
      const w = p.alive ? p.def.id : 0;
      this.toHost({ t: 'st', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), vx: +p.vel.x.toFixed(2), vz: +p.vel.z.toFixed(2), c: +p.crouch.toFixed(2), g: p.onGround ? 1 : 0, w, a: Math.round(p.armor), h: p.helmet ? 1 : 0, k: p.kit ? 1 : 0, m: p.money, wk: p.input.walk ? 1 : 0, pl: p.plantT > 0 ? 1 : 0, b: p.inv.bomb ? 1 : 0 }, true);
    }
  },
  // ---------- menü paneli ----------
  lobbyNames: [],
  paintMenu() {
    const st = document.getElementById('netState'); if (!st) return;
    let txt = 'Bağlı değilsin';
    if (this.role === 'host') txt = `Oda kurucusun • bağlı arkadaş: ${this.readyPeers().length}`;
    else if (this.role === 'client') txt = this.link && this.link.open ? `Odaya bağlısın (${(this.lobbyNames || []).join(', ')}) — oda kurucunun maçı başlatmasını bekle` : 'Bağlanılıyor… (cevap kodunu oda kurucuya gönderdin mi?)';
    st.textContent = txt;
    const play = document.getElementById('btnPlay');
    if (play) { play.disabled = this.role === 'client'; play.textContent = this.role === 'client' ? '⏳ Oda kurucu bekleniyor' : '▶ OYNA'; }
  },
};

// ---------- G / UI sarmalayıcıları (host yayını, client istekleri) ----------
(function () {
  const wrap = (o, k, fn) => { const orig = o[k]; o[k] = function () { return fn.call(this, orig, arguments); }; };
  const hostOn = () => Net.role === 'host' && Net.started && Net.readyPeers().length > 0;
  wrap(G, 'startMatch', function (orig, a) {
    Net.started = false;
    const modeBefore = S.mode; const force = Net.role === 'host' && Net.readyPeers().length && S.netMode === 'ffa' && S.mode !== 'aim';
    if (force) S.mode = 'dm';
    let r; try { r = orig.apply(this, a); } finally { if (force) { Net._modeRestore = modeBefore; } }
    if (Net.role === 'host' && !this.aim && Net.readyPeers().length) { Net.lastSog0 = G.sideOfGroup[0]; Net.afterStartMatch(); }
    if (Net._modeRestore) { S.mode = Net._modeRestore; Net._modeRestore = null; }
    return r;
  });
  wrap(G, 'startRound', function (orig, a) {
    const r = orig.apply(this, a);
    if (hostOn()) {
      const swap = Net.lastSog0 !== G.sideOfGroup[0]; Net.lastSog0 = G.sideOfGroup[0];
      Net.pkSet.clear();
      for (const p of Net.readyPeers()) if (p.ent) p.ent.bombSync = G.now + 1.0;
      Net.sendRound(swap);
    }
    return r;
  });
  wrap(G, 'onKill', function (orig, a) {
    const r = orig.apply(this, a);
    if (hostOn()) {
      const [v, k, def, hs, wb] = a;
      Net.sendAll({ t: 'kill', v: Net.nid(v), k: k && k !== v ? Net.nid(k) : null, w: def && def.id, wn: def && !def.id ? def.name : null, hs: !!hs, wb: !!wb, sv: v.stats, sk: k && k !== v ? k.stats : null });
    }
    return r;
  });
  wrap(G, 'addMoney', function (orig, a) {
    const e = a[0], b = e.money; const r = orig.apply(this, a);
    if (e.remote && hostOn() && e.money !== b) Net.send(e.remote.r, { t: 'money', d: e.money - b });
    return r;
  });
  wrap(G, 'respawn', function (orig, a) {
    const r = orig.apply(this, a);
    if (hostOn() && a[0].remote) Net.send(a[0].remote.r, { t: 'respawn' });
    return r;
  });
  wrap(G, 'onShot', function (orig, a) {
    const r = orig.apply(this, a);
    const e = a[0], def = a[1];
    if (hostOn()) Net.sendAll({ t: 'shot', n: Net.nid(e), w: def.id, sil: e.isSilenced() ? 1 : 0 }, e.remote || undefined);
    else if (Net.role === 'client' && e.isPlayer) Net.toHost({ t: 'shot', w: def.id });
    return r;
  });
  wrap(G, 'throwGrenade', function (orig, a) {
    const n0 = G.nades.length, e = a[0]; const r = orig.apply(this, a);
    if (G.nades.length > n0) {
      const nd = G.nades[G.nades.length - 1];
      const pl = { id: nd.def.id, p: { x: +nd.pos.x.toFixed(2), y: +nd.pos.y.toFixed(2), z: +nd.pos.z.toFixed(2) }, v: { x: +nd.vel.x.toFixed(2), y: +nd.vel.y.toFixed(2), z: +nd.vel.z.toFixed(2) } };
      if (hostOn()) Net.sendAll(Object.assign({ t: 'nade', o: Net.nid(e) }, pl));
      else if (Net.role === 'client' && e.isPlayer) Net.toHost(Object.assign({ t: 'nade' }, pl));
    }
    return r;
  });
  wrap(UI, 'roundEnd', function (orig, a) {
    if (hostOn()) {
      const [win, reason, pw, mvp, why, song] = a; const cs = Net.curSong; Net.curSong = null;
      let ms = null;
      if (cs) ms = cs; else if (song && song.own) ms = { o: Net.nid(G.player) }; else if (song && mvp && mvp.song) ms = { a: mvp.song.a, t: mvp.song.t };
      Net.sendAll({ t: 'end', win, reason, mvp: mvp ? Net.nid(mvp) : null, why, score: G.score, ms });
    }
    return orig.apply(this, a);
  });
  wrap(UI, 'matchEnd', function (orig, a) {
    if (hostOn()) Net.sendAll({ t: 'matchend', score: G.score, st: G.entities.map(e => [Net.nid(e), e.stats]) });
    return orig.apply(this, a);
  });
  wrap(G, 'detonate', function (orig, a) {
    const n = a[0];
    if (hostOn() && n.def.nade === 'he') { /* HE hasarı host'ta */ }
    return orig.apply(this, a);
  });
  wrap(G, 'updateBomb', function (orig, a) {
    const B = this.bomb, was = B.state; const r = orig.apply(this, a);
    if (hostOn() && was === 'planted' && B.state === 'exploded') Net.sendAll({ t: 'boom' });
    return r;
  });
  wrap(UI, 'quit', function (orig, a) {
    if (Net.role) Net.removeLimits();
    if (Net.role === 'client' && !G.matchOver) Net.leave();
    else if (Net.role === 'host' && Net.started && !G.matchOver) Net.leave();
    return orig.apply(this, a);
  });
  wrap(UI, 'pause', function (orig, a) {
    if (Net.role && Net.started && G.running) {   // çok oyunculuda oyun durmaz, sadece menü açılır
      const on = a[0]; UI.netPaused = !!on; $('pause').classList.toggle('hidden', !on);
      if (on) { Input.fireHeld = false; if (document.exitPointerLock) document.exitPointerLock(); } else Input.lockPointer();
      return;
    }
    return orig.apply(this, a);
  });
  // menü bağlantıları
  Net.bindUI = function () {
    const $ = id => document.getElementById(id);
    const copy = (txt, btn) => { try { navigator.clipboard.writeText(txt); btn.textContent = 'Kopyalandı ✔'; setTimeout(() => btn.textContent = 'Kopyala', 1500); } catch (e) { alert('Kopyalanamadı, kutudaki yazıyı elle seç ve kopyala'); } };
    $('btnNet').onclick = () => { $('mainMenu').classList.add('hidden'); $('netPanel').classList.remove('hidden'); this.paintMenu(); };
    $('netClose').onclick = () => { $('netPanel').classList.add('hidden'); $('mainMenu').classList.remove('hidden'); };
    const nameEl = $('netName'); try { nameEl.value = localStorage.getItem('to_netname') || ''; } catch (e) {}
    nameEl.oninput = () => { try { localStorage.setItem('to_netname', nameEl.value); } catch (e) {} };
    const myName = () => (nameEl.value || 'Oyuncu').trim().slice(0, 14);
    // host
    $('netInvite').onclick = async () => {
      this.hostName = myName(); $('netInvite').disabled = true;
      const holder = document.createElement('div'); holder.className = 'netSlot'; holder.textContent = 'Kod hazırlanıyor…'; $('netSlots').appendChild(holder);
      try {
        const p = await this.hostInvite();
        holder.innerHTML = `<b>Arkadaş ${this.peers.length}</b>
          <div class="netStep">1) Bu <b>davet kodunu</b> arkadaşına gönder (WhatsApp vb.):</div>
          <textarea readonly rows="3" class="netTa"></textarea><button class="btn sm nCopy">Kopyala</button>
          <div class="netStep">2) Arkadaşın sana bir <b>cevap kodu</b> gönderecek, buraya yapıştır:</div>
          <textarea rows="3" class="netTa nAns" placeholder="Cevap kodunu buraya yapıştır"></textarea><button class="btn sm pri nGo">Bağlan</button> <span class="nSt"></span>`;
        holder.querySelector('.netTa').value = p.joinCode;
        holder.querySelector('.nCopy').onclick = ev => copy(p.joinCode, ev.currentTarget);
        holder.querySelector('.nGo').onclick = async () => {
          const st = holder.querySelector('.nSt');
          try { await this.hostAccept(p, holder.querySelector('.nAns').value); st.textContent = 'Bağlanıyor…'; const t0 = Date.now(); const iv = setInterval(() => { if (p.ready) { st.textContent = '✔ Bağlandı: ' + p.name; clearInterval(iv); } else if (Date.now() - t0 > 20000) { st.textContent = '✖ Bağlanamadı (aynı ağda mısınız?)'; clearInterval(iv); } }, 400); }
          catch (e) { st.textContent = '✖ ' + e.message; }
        };
      } catch (e) { holder.textContent = 'Hata: ' + e.message; }
      $('netInvite').disabled = false;
    };
    $('netLeave').onclick = () => { this.leave(); $('netSlots').innerHTML = ''; $('netReply').classList.add('hidden'); this.paintMenu(); };
    // client
    $('netJoin').onclick = async () => {
      const st = $('netJoinSt'); st.textContent = 'Cevap kodu hazırlanıyor…';
      try {
        const reply = await this.join($('netOffer').value, myName());
        $('netReplyTa').value = reply; $('netReply').classList.remove('hidden'); st.textContent = 'Aşağıdaki cevap kodunu oda kurucuya gönder.';
        $('netReplyCopy').onclick = ev => copy(reply, ev.currentTarget);
        this.paintMenu();
      } catch (e) { st.textContent = '✖ ' + e.message; this.role = null; this.link = null; }
    };
    $('netStun').onchange = ev => { this.stunOn = ev.target.checked; };
    if ($('netTurn')) $('netTurn').onchange = ev => { this.turnOn = ev.target.checked; };
    this.paintMenu();
  };
})();


// ---------- Minimal MQTT 3.1.1 istemcisi (yalnızca bağlan / abone ol / yayınla, QoS 0) ----------
Net.mqtt = function (D) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rl = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return o; };
  const str = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
  const pkt = (hdr, body) => { const u = new Uint8Array(1 + rl(body.length).length + body.length); u[0] = hdr; const r = rl(body.length); u.set(r, 1); u.set(body, 1 + r.length); return u; };
  const T = {
    ws: null, topic: null, cb: null, closed: false, bi: 0, buf: new Uint8Array(0), ping: null, ready: false, pid: 1, wait: [], retry: null, fail: 0,
    open(topic, cb) { this.topic = topic; this.cb = cb; this.closed = false; this.connect(); },
    connect() {
      if (this.closed) return;
      const url = D.brokers[this.bi % D.brokers.length];
      let ws; try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return this.next(); }
      ws.binaryType = 'arraybuffer'; this.ws = ws; this.ready = false; this.buf = new Uint8Array(0);
      const kill = setTimeout(() => { if (!this.ready) { try { ws.close(); } catch (e) {} } }, 6000);
      ws.onopen = () => {
        const cid = 'to' + Math.random().toString(36).slice(2, 10);
        ws.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str(cid)]));
      };
      ws.onmessage = ev => { const n = new Uint8Array(ev.data), m = new Uint8Array(this.buf.length + n.length); m.set(this.buf); m.set(n, this.buf.length); this.buf = m; this.parse(); };
      ws.onclose = () => { clearTimeout(kill); clearInterval(this.ping); this.ready = false; if (this.ws === ws) { this.fail++; this.next(); } };
      ws.onerror = () => {};
    },
    next() { if (this.closed) return; if (this.fail > 0) this.bi++; clearTimeout(this.retry); this.retry = setTimeout(() => this.connect(), Math.min(8000, 800 * (this.fail + 1))); },
    parse() {
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let mul = 1, len = 0, i = 1, d;
        do { if (i >= b.length) return; d = b[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (b.length < i + len) return;
        const type = b[0] >> 4, body = b.slice(i, i + len); this.buf = b.slice(i + len);
        if (type === 2) {                    // CONNACK
          if (body[1] !== 0) { try { this.ws.close(); } catch (e) {} return; }
          this.ready = true; this.fail = 0;
          this.ws.send(pkt(0x82, [this.pid >> 8, this.pid & 255, ...str(this.topic), 0])); this.pid++;
          this.ping = setInterval(() => { try { this.ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 20000);
          const q = this.wait; this.wait = []; q.forEach(o => this.publish(o[0], o[1]));
        } else if (type === 3) {             // PUBLISH
          const tl = (body[0] << 8) | body[1]; const off = 2 + tl + (((b[0] >> 1) & 3) ? 2 : 0);
          try { this.cb(JSON.parse(dec.decode(body.slice(off)))); } catch (e) {}
        }
      }
    },
    publish(topic, obj) {
      if (!this.ready || !this.ws || this.ws.readyState !== 1) { if (this.wait.length < 30) this.wait.push([topic, obj]); return; }
      try { this.ws.send(pkt(0x30, [...str(topic), ...enc.encode(JSON.stringify(obj))])); } catch (e) {}
    },
    close() { this.closed = true; clearTimeout(this.retry); clearInterval(this.ping); if (this.ws) { try { this.ws.close(); } catch (e) {} this.ws = null; } },
  };
  return T;
};

// ---------- Yakındaki cihazları bul (aynı IP'yi paylaşan cihazlar) ----------
// Aracı: herkese açık ücretsiz MQTT aracıları (WebSocket) üzerinden küçük mesajlar. Oda anahtarı = genel IP'nin özeti.
Net.disc = {
  id: Math.random().toString(36).slice(2, 8), topic: null, tr: null, list: new Map(), timer: null, hosting: false, wantHost: null, status: '',
  // taşıyıcı: {open(topic,onmsg), publish(topic,obj), close()}; testte değiştirilebilir
  // Taşıyıcı: herkese açık ücretsiz MQTT aracıları (WebSocket). Kota yok; küçük mesajlar (ad, bağlantı bilgisi) geçer.
  brokers: ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  mk() { return Net.mqtt(this); },
  async hash(txt) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return 'to' + Array.from(new Uint8Array(h)).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); },
  // 6 haneli oda kodu: kodun özeti ortak konu olur; oda kurucu ve katılan aynı konuda buluşur
  trRoom: null, topicRoom: null, code: null,
  async openRoom(code) {
    this.closeRoom(); this.code = code; this.topicRoom = await this.hash('taktikops-room|' + code);
    this.trRoom = this.mk(); this.trRoom.open(this.topicRoom, m => this.onMsg(m, 'room'));
  },
  closeRoom() { if (this.trRoom) { this.trRoom.close(); this.trRoom = null; } this.topicRoom = null; this.code = null; },
  newCode() { return String(Math.floor(Math.random() * 900000) + 100000); },
  async roomKey() {
    let ip = null;
    for (const u of ['https://api.ipify.org?format=json']) { try { const r = await fetch(u); const j = await r.json(); ip = j.ip; break; } catch (e) {} }
    if (!ip) throw new Error('İnternete ulaşılamadı');
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('taktikops-v1|' + ip));
    return 'to' + Array.from(new Uint8Array(h)).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
  },
  devLabel() {
    const u = navigator.userAgent;
    const os = /iPhone|iPad|iPod/.test(u) ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Cihaz';
    const br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Tarayıcı';
    return os + ' • ' + br;
  },
  myName() { const el = document.getElementById('netName'); return ((el && el.value) || 'Oyuncu').trim().slice(0, 14); },
  async start() {
    if (this.tr) return;
    this.status = 'Aranıyor…'; Net.paintList();
    try { this.topic = await this.roomKey(); } catch (e) { this.status = 'İnternet yok: cihazlar otomatik bulunamıyor. Aşağıdan "Elle bağlan" ile kodla bağlanabilirsin.'; Net.paintList(); return; }
    this.tr = this.mk(); this.tr.open(this.topic, m => this.onMsg(m, 'ip'));
    this.status = ''; this.announce(); this.timer = setInterval(() => this.announce(), 15000); this.pub({ k: 'who', id: this.id }); Net.paintList();
  },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; if (this.tr) { this.pub({ k: 'bye', id: this.id }); this.tr.close(); } this.tr = null; this.list.clear(); },
  pub(o, via) { if (via === 'room') { if (this.trRoom) this.trRoom.publish(this.topicRoom, o); } else if (this.tr && this.topic) this.tr.publish(this.topic, o); },
  announce() {
    this.pub({ k: 'hi', id: this.id, name: this.myName(), dev: this.devLabel(), host: !!this.hosting && Net.role === 'host' && !Net.started, n: Net.readyPeers().length });
    const now = Date.now(); for (const [id, d] of this.list) if (now - d.ts > 45000) this.list.delete(id);
    Net.paintList();
  },
  async onMsg(m, via) {
    if (!m || m.id === this.id) return;
    if (m.k === 'who') { setTimeout(() => this.announce(), Math.random() * 1500); return; }
    if (m.k === 'hi') { this.list.set(m.id, { id: m.id, name: m.name, dev: m.dev, host: !!m.host, n: m.n || 0, ts: Date.now() }); Net.paintList(); return; }
    if (m.k === 'bye') { this.list.delete(m.id); Net.paintList(); return; }
    if (m.to !== this.id && !(m.to === '*' && Net.role === 'host')) return;
    try {
      if (m.k === 'join' && Net.role === 'host' && !Net.started && Net.peers.length < 4) {          // ev sahibi: davet üret ve gönder
        const old = Net.peers.find(x => x.discId === m.id);
        if (old) { if (!old.ready && old.joinCode) this.pub({ k: 'offer', to: m.id, id: this.id, code: old.joinCode }, via); return; }   // tekrar gelen istek
        const p = await Net.hostInvite(m.id); p.name = String(m.name || 'Arkadaş').replace(/[<>&"']/g, '').slice(0, 14);
        this.pub({ k: 'offer', to: m.id, id: this.id, code: p.joinCode }, via);
      } else if (m.k === 'offer' && (this.wantHost === m.id || this.wantHost === '*') && Net.role !== 'host' && !Net.link) {
        this.wantHost = m.id;                // katılan: cevap üret ve gönder
        Net.paintMenu(); const reply = await Net.join(m.code, this.myName());
        this.pub({ k: 'answer', to: m.id, id: this.id, code: reply }, via);
      } else if (m.k === 'answer' && Net.role === 'host') {
        const p = Net.peers.find(x => x.discId === m.id); if (p) await Net.hostAccept(p, m.code);
      }
    } catch (e) { this.status = 'Bağlantı hatası: ' + e.message; Net.paintList(); }
  },
  join(hostId) {
    this.wantHost = hostId; this.status = 'Bağlanılıyor…';
    this.pub({ k: 'join', to: hostId, id: this.id, name: this.myName() });
    clearTimeout(this.jt); this.jt = setTimeout(() => { if (!(Net.link && Net.link.open)) { this.status = '✖ Bağlanamadı (aynı ağdasınız, oda hâlâ açık mı?)'; if (Net.role === 'client') Net.leave(); Net.paintList(); } }, 25000);
    Net.paintList();
  },
};
Net.disc.joinCode = async function (code) {
  code = String(code).replace(/\D/g, '');
  if (code.length !== 6) { this.status = 'Kod 6 haneli olmalı'; Net.paintList(); return; }
  this.status = 'Odaya bağlanılıyor…'; Net.paintList();
  await this.openRoom(code); this.wantHost = '*';
  const send = () => this.pub({ k: 'join', to: '*', id: this.id, name: this.myName() }, 'room');
  setTimeout(send, 600); const iv = setInterval(() => { if (Net.link || !this.trRoom) clearInterval(iv); else send(); }, 3000);
  clearTimeout(this.jt); this.jt = setTimeout(() => { clearInterval(iv); if (!(Net.link && Net.link.open)) { this.status = '✖ Bağlanamadı: kod doğru mu, oda kurucu odayı açtı mı?'; if (Net.role === 'client') Net.leave(); this.closeRoom(); Net.paintList(); } }, 30000);
};
Net.paintList = function () {
  const box = document.getElementById('netList'); if (!box) return;
  const D = this.disc, rows = [...D.list.values()];
  let h = '';
  if (D.status) h += `<div class="netEmpty">${D.status}</div>`;
  if (!rows.length && !D.status) h += '<div class="netEmpty">Yakında başka cihaz yok. Arkadaşların oyunu açıp bu paneli açınca burada görünür.</div>';
  for (const d of rows) {
    const esc = t => String(t).replace(/[<>&]/g, '');
    h += `<div class="netRow"><div><b>${esc(d.name)}</b><small>${esc(d.dev)}${d.host ? ' • 🏠 oda kurdu (' + (d.n + 1) + ' kişi)' : ''}</small></div>${d.host && this.role !== 'host' ? `<button class="btn sm pri" data-join="${d.id}">${this.role === 'client' && D.wantHost === d.id ? 'Bağlı ✔' : 'Katıl'}</button>` : ''}</div>`;
  }
  if (this._listHtml !== h) {   // aynıysa yeniden çizme (tıklama kaybolmasın)
    this._listHtml = h; box.innerHTML = h;
    box.querySelectorAll('[data-join]').forEach(b => b.onclick = () => D.join(b.dataset.join));
  }
  this.paintMenu();
};
(function () {
  const $ = id => document.getElementById(id);
  const orig = Net.bindUI;
  Net.bindUI = function () {
    orig.call(this);
    const nameEl = $('netName');
    if (!nameEl.value) { nameEl.value = this.disc.devLabel().split(' •')[0] + ' ' + this.disc.id.slice(0, 2); }
    const open = $('btnNet').onclick;
    $('btnNet').onclick = () => { open(); this.disc.start(); };
    const close = $('netClose').onclick;
    $('netClose').onclick = () => { close(); if (!this.role) this.disc.stop(); };
    $('netHost').onclick = async () => { this.hostName = this.disc.myName(); this.disc.hosting = true; this.role = 'host'; const c = this.disc.newCode(); await this.disc.openRoom(c); $('netCode').textContent = c.slice(0, 3) + ' ' + c.slice(3); $('netCodeBox').classList.remove('hidden'); this.disc.announce(); this.paintMenu(); this.paintList(); };
    $('netCodeJoin').onclick = () => this.disc.joinCode($('netCodeIn').value);
    $('netRescan').onclick = () => { this.disc.stop(); this.disc.start(); };
    const leave = $('netLeave').onclick;
    $('netLeave').onclick = () => { this.disc.hosting = false; this.disc.wantHost = null; this.disc.closeRoom(); $('netCodeBox').classList.add('hidden'); leave(); this.disc.announce(); this.paintList(); };
    nameEl.addEventListener('change', () => this.disc.announce());
  };
})();

// Üçüncü şahıs silah modeline arkadaşın skinini uygula
(function () {
  const sg = Models.setCharGun;
  Models.setCharGun = function (ch, def) {
    sg(ch, def);
    const e = ch && ch.ent;
    if (def && e && !e.isPlayer && (e.remote || e.human)) { const k = Net.skinKey(e.nid, def.id); if (Skins.has(k)) Skins.apply(ch.parts.gun.userData.model, k); }
  };
})();

// Hileli oda: grup onay kutuları
(function () {
  const init = () => {
    const box = document.getElementById('netCheatCats'); if (!box) return;
    box.querySelectorAll('[data-cat]').forEach(el => {
      el.checked = (S.netCheatCats || []).includes(el.dataset.cat);
      el.onchange = () => { const s = new Set(S.netCheatCats || []); el.checked ? s.add(el.dataset.cat) : s.delete(el.dataset.cat); S.netCheatCats = [...s]; Settings.save(); if (Net.role === 'host') Net.lobbyBroadcast(); };
    });
  };
  const o = Net.bindUI; Net.bindUI = function () { o.call(this); init(); };
})();
