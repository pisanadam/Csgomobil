// Ekstralar: silah skinleri (hazır desenler + 3D model üzerinde çizim) ve Raundun Oyuncusu müziği
'use strict';
// ====================== SKİNLER ======================
const Skins = {
  W: 512, H: 256,
  canvases: {}, textures: {}, mats: {}, editing: false,
  key: id => 'taktikops_skin_' + id,
  has(id) { return !!this.canvases[id]; },
  ensure(id) {
    if (!this.canvases[id]) {
      const c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
      this.canvases[id] = c;
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      this.textures[id] = t;
    }
    return this.canvases[id];
  },
  loadAll() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!k || k.indexOf('taktikops_skin_') !== 0) continue;
        const id = k.slice(15); if (!WEAPONS[id]) continue;
        const img = new Image();
        img.onload = () => { if (typeof Inv !== 'undefined' && Inv.isEq(id)) return; const c = this.ensure(id); c.getContext('2d').drawImage(img, 0, 0, this.W, this.H); this.textures[id].needsUpdate = true; };
        img.src = localStorage.getItem(k);
      }
    } catch (e) {}
  },
  save(id) {
    try { localStorage.setItem(this.key(id), this.canvases[id].toDataURL('image/png')); return true; }
    catch (e) { return false; }
  },
  remove(id) {
    try { localStorage.removeItem(this.key(id)); } catch (e) {}
    delete this.canvases[id]; if (this.textures[id]) { this.textures[id].dispose(); delete this.textures[id]; }
  },
  // temel malzeme + skin dokusu: boyanan yerde skin, boyanmayan yerde silahın kendi rengi
  matFor(base, id) {
    const k = base.uuid + ':' + id; if (this.mats[k]) return this.mats[k];
    const m = base.clone();
    const gk = base.userData.gun;      // gerçekçi silah malzemesi: skin + kenar aşınması + metal/polimer dokusu
    if (gk !== undefined) { m.map = this.textures[id]; if (gk === 2) m.color.setRGB(0.3, 0.12, 0.035); if (base.isMeshStandardMaterial) { m.roughness = Math.min(base.roughness, 0.42); m.metalness = base.metalness * 0.35; } m.onBeforeCompile = sh => GunModels.patch(sh, Math.min(gk, 1), 'vec4 skT = mapTexelToLinear( texture2D( map, vUv ) ); diffuseColor.rgb = mix( diffuseColor.rgb, skT.rgb, skT.a );'); m.customProgramCacheKey = () => 'skinmix'; this.mats[k] = m; return m; }
    if (base.map) { m.color = new THREE.Color(0x8a5a2c).convertSRGBToLinear(); } // ahşap: düz kahverengi zemin
    m.map = this.textures[id];
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
        '#ifdef USE_MAP\n vec4 skT = texture2D( map, vUv ); skT = mapTexelToLinear( skT ); diffuseColor.rgb = mix( diffuseColor.rgb, skT.rgb, skT.a );\n#endif');
    };
    m.customProgramCacheKey = () => 'skinmix';
    this.mats[k] = m; return m;
  },
  apply(group, id) {
    if (!group || !this.has(id)) return;
    group.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial !== true && !o.material.transparent) o.material = this.matFor(o.material, id); });
  },
  // ---------- hazır desenler ----------
  presets: {
    camo: { name: 'Kamuflaj', fn(x, W, H) { x.fillStyle = '#5b6b3a'; x.fillRect(0, 0, W, H); const cols = ['#3d4a26', '#7a7648', '#2a2f1c', '#8a9a5a']; for (let i = 0; i < 90; i++) { x.fillStyle = cols[i % 4]; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 12 + Math.random() * 40, 8 + Math.random() * 22, Math.random() * 3, 0, 7); x.fill(); } } },
    tiger: { name: 'Kaplan', fn(x, W, H) { x.fillStyle = '#e08a1e'; x.fillRect(0, 0, W, H); x.fillStyle = '#16120c'; for (let i = 0; i < 26; i++) { const px = i * W / 24 + (Math.random() - 0.5) * 14; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + 22, H * 0.3, px - 26, H * 0.6, px + 8, H); x.lineTo(px + 14 + Math.random() * 12, H); x.bezierCurveTo(px - 12, H * 0.6, px + 34, H * 0.3, px + 8 + Math.random() * 8, 0); x.fill(); } } },
    fade: { name: 'Gökkuşağı', fn(x, W, H) { const g = x.createLinearGradient(0, 0, W, H * 0.4); ['#7a2bd6', '#e23aa8', '#ff8a3a', '#ffe14a', '#3ad6c8'].forEach((c, i) => g.addColorStop(i / 4, c)); x.fillStyle = g; x.fillRect(0, 0, W, H); } },
    carbon: { name: 'Karbon', fn(x, W, H) { x.fillStyle = '#16171a'; x.fillRect(0, 0, W, H); for (let j = 0; j < H; j += 8) for (let i = 0; i < W; i += 8) { x.fillStyle = ((i + j) / 8) % 2 ? '#2a2c31' : '#0e0f11'; x.fillRect(i, j, 8, 4); x.fillStyle = ((i + j) / 8) % 2 ? '#0e0f11' : '#24262b'; x.fillRect(i, j + 4, 8, 4); } } },
    gold: { name: 'Altın', fn(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff0a0'); g.addColorStop(0.45, '#e0a820'); g.addColorStop(0.55, '#b07a10'); g.addColorStop(1, '#f2c94c'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,255,230,${Math.random() * 0.5})`; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); } } },
    digital: { name: 'Dijital', fn(x, W, H) { const cols = ['#3a4654', '#5a6a7c', '#1f2730', '#8a98a8']; for (let j = 0; j < H; j += 12) for (let i = 0; i < W; i += 12) { x.fillStyle = cols[Math.floor(Math.random() * 4)]; x.fillRect(i, j, 12, 12); } } },
    lava: { name: 'Lav', fn(x, W, H) { x.fillStyle = '#1a0a06'; x.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { const px = Math.random() * W, py = Math.random() * H, r = 10 + Math.random() * 40; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,220,80,.9)'); g.addColorStop(0.4, 'rgba(255,90,10,.7)'); g.addColorStop(1, 'rgba(120,10,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); } } },
    ice: { name: 'Buz', fn(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e8f6ff'); g.addColorStop(0.5, '#6ec0f2'); g.addColorStop(1, '#1f5fa8'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 40; i++) { x.lineWidth = 1 + Math.random() * 2; x.beginPath(); let px = Math.random() * W, py = Math.random() * H; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (Math.random() - 0.5) * 80; py += (Math.random() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } } },
  },
  applyPreset(id, key) {
    const c = this.ensure(id), x = c.getContext('2d');
    x.globalCompositeOperation = 'source-over'; this.presets[key].fn(x, this.W, this.H);
    this.textures[id].needsUpdate = true;
  },
  // ====================== EDİTÖR ======================
  ed: { id: 'ak47', mode: 'paint', color: '#e23a3a', size: 14, erase: false, undo: [], rotY: -Math.PI / 2 + 0.3, rotX: 0.1, dist: 1.4, ptr: new Map(), last: null },
  open() {
    if (G.running) return;
    const E = this.ed;
    if (!this.scene) {
      this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x2b3038);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 0.75));
      const d = new THREE.DirectionalLight(0xffffff, 0.8); d.position.set(2, 3, 4); this.scene.add(d);
      this.cam = new THREE.PerspectiveCamera(35, 1, 0.01, 20);
      this.pivot = new THREE.Group(); this.scene.add(this.pivot);
      this.ray = new THREE.Raycaster();
      this.bindUI();
    }
    this.editing = true; document.body.classList.add('skinning');
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('skinEditor').classList.remove('hidden');
    this.setWeapon(E.id);
  },
  close() {
    this.editing = false; document.body.classList.remove('skinning');
    document.getElementById('skinEditor').classList.add('hidden');
    document.getElementById('mainMenu').classList.remove('hidden');
    G.resize();
  },
  setWeapon(id) {
    const E = this.ed; E.id = id; E.undo = [];
    while (this.pivot.children.length) this.pivot.remove(this.pivot.children[0]);
    this.hadSkin = this.has(id);
    this.ensure(id);
    const g = Models.gun(WEAPONS[id]);
    // editörde her zaman skin malzemesi
    g.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial !== true && !o.material.transparent) o.material = this.matFor(o.material, id); });
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    g.position.sub(c); this.pivot.add(g); this.gun = g;
    E.dist = Math.max(0.5, Math.max(s.z, s.y * 2.2) * 1.9);
    E.rotY = -Math.PI / 2 + 0.3; E.rotX = 0.1;
    document.getElementById('skWeapon').value = id;
  },
  render() {
    const r = G.renderer, E = this.ed;
    const w = window.innerWidth, h = window.innerHeight;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.cam.position.set(0, 0, E.dist); this.cam.lookAt(0, 0, 0);
    this.pivot.rotation.set(E.rotX, E.rotY, 0);
    r.clear(); r.render(this.scene, this.cam);
  },
  pushUndo() {
    const E = this.ed, c = this.canvases[E.id];
    E.undo.push(c.getContext('2d').getImageData(0, 0, this.W, this.H)); if (E.undo.length > 12) E.undo.shift();
  },
  undo() {
    const E = this.ed; const d = E.undo.pop(); if (!d) return;
    this.canvases[E.id].getContext('2d').putImageData(d, 0, 0); this.textures[E.id].needsUpdate = true;
  },
  uvAt(cx, cy) {
    const v = document.getElementById('skView').getBoundingClientRect();
    const nx = ((cx - v.left) / v.width) * 2 - 1, ny = -(((cy - v.top) / v.height) * 2 - 1);
    // görünüm tüm ekranı kaplar; kamera da tüm ekran
    this.ray.setFromCamera({ x: (cx / window.innerWidth) * 2 - 1, y: -((cy / window.innerHeight) * 2 - 1) }, this.cam);
    this.pivot.updateMatrixWorld(true);
    const hit = this.ray.intersectObject(this.gun, true)[0];
    return hit && hit.uv ? { u: hit.uv.x, v: hit.uv.y } : null;
  },
  stroke(a, b) {
    const E = this.ed, c = this.canvases[E.id], x = c.getContext('2d');
    x.globalCompositeOperation = E.erase ? 'destination-out' : 'source-over';
    x.strokeStyle = x.fillStyle = E.color; x.lineWidth = E.size; x.lineCap = 'round'; x.lineJoin = 'round';
    const ax = a.u * this.W, ay = (1 - a.v) * this.H, bx2 = b.u * this.W, by = (1 - b.v) * this.H;
    if (Math.hypot(bx2 - ax, by - ay) > 90) { x.beginPath(); x.arc(bx2, by, E.size / 2, 0, 7); x.fill(); }   // farklı parçaya atlama: çizgi çekme
    else { x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx2, by); x.stroke(); }
    x.globalCompositeOperation = 'source-over';
    this.textures[E.id].needsUpdate = true;
  },
  bindUI() {
    const E = this.ed, $$ = id => document.getElementById(id);
    const sel = $$('skWeapon');
    for (const id in WEAPONS) { const d = WEAPONS[id]; if (d.type === 'bomb') continue; const o = document.createElement('option'); o.value = id; o.textContent = d.name; sel.appendChild(o); }
    sel.onchange = () => this.setWeapon(sel.value);
    const ps = $$('skPreset');
    for (const k in this.presets) { const o = document.createElement('option'); o.value = k; o.textContent = this.presets[k].name; ps.appendChild(o); }
    ps.onchange = () => { if (!ps.value) return; this.pushUndo(); this.applyPreset(E.id, ps.value); ps.value = ''; };
    const setMode = m => { E.mode = m; $$('skPaint').classList.toggle('sel', m === 'paint' && !E.erase); $$('skErase').classList.toggle('sel', m === 'paint' && E.erase); $$('skRotate').classList.toggle('sel', m === 'rotate'); };
    $$('skPaint').onclick = () => { E.erase = false; setMode('paint'); };
    $$('skErase').onclick = () => { E.erase = true; setMode('paint'); };
    $$('skRotate').onclick = () => setMode('rotate');
    $$('skColor').oninput = e => { E.color = e.target.value; E.erase = false; setMode('paint'); };
    document.querySelectorAll('#skSwatches i').forEach(s => s.onclick = () => { E.color = s.dataset.c; $$('skColor').value = E.color; E.erase = false; setMode('paint'); });
    $$('skSize').oninput = e => { E.size = +e.target.value; };
    $$('skFill').onclick = () => { this.pushUndo(); const x = this.canvases[E.id].getContext('2d'); x.globalCompositeOperation = 'source-over'; x.fillStyle = E.color; x.fillRect(0, 0, this.W, this.H); this.textures[E.id].needsUpdate = true; };
    $$('skClear').onclick = () => { this.pushUndo(); this.canvases[E.id].getContext('2d').clearRect(0, 0, this.W, this.H); this.textures[E.id].needsUpdate = true; };
    $$('skUndo').onclick = () => this.undo();
    $$('skSave').onclick = () => { const ok = this.save(E.id); this.hadSkin = true; $$('skMsg').textContent = ok ? `✓ ${WEAPONS[E.id].name} skini kaydedildi ve kuşanıldı` : '✗ Kaydedilemedi (depolama dolu olabilir)'; setTimeout(() => $$('skMsg').textContent = '', 2500); };
    $$('skRemove').onclick = () => { this.remove(E.id); this.setWeapon(E.id); this.hadSkin = false; $$('skMsg').textContent = 'Skin kaldırıldı'; setTimeout(() => $$('skMsg').textContent = '', 2000); };
    $$('skClose').onclick = () => { if (!this.hadSkin) { delete this.canvases[E.id]; } this.close(); };
    // 3D görünüm: boya / döndür / yakınlaştır
    const view = $$('skView');
    view.addEventListener('pointerdown', ev => {
      ev.preventDefault(); view.setPointerCapture && view.setPointerCapture(ev.pointerId);
      E.ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (E.ptr.size === 1 && E.mode === 'paint') { const p = this.uvAt(ev.clientX, ev.clientY); if (p) { this.pushUndo(); this.stroke(p, p); E.last = p; } else E.last = null; }
    });
    view.addEventListener('pointermove', ev => {
      const prev = E.ptr.get(ev.pointerId); if (!prev) return;
      ev.preventDefault();
      if (E.ptr.size >= 2) { // iki parmak: yakınlaştır + döndür
        const others = [...E.ptr.entries()].filter(([k]) => k !== ev.pointerId)[0][1];
        const d0 = Math.hypot(prev.x - others.x, prev.y - others.y), d1 = Math.hypot(ev.clientX - others.x, ev.clientY - others.y);
        if (d0 > 5) E.dist = Math.max(0.25, Math.min(4, E.dist * d0 / d1));
        E.rotY += (ev.clientX - prev.x) * 0.004; E.rotX += (ev.clientY - prev.y) * 0.004;
        E.last = null;
      } else if (E.mode === 'rotate') { E.rotY += (ev.clientX - prev.x) * 0.008; E.rotX = Math.max(-1.4, Math.min(1.4, E.rotX + (ev.clientY - prev.y) * 0.008)); }
      else { const p = this.uvAt(ev.clientX, ev.clientY); if (p) { if (!E.last) this.pushUndo(); this.stroke(E.last || p, p); } E.last = p; }
      prev.x = ev.clientX; prev.y = ev.clientY;
    });
    const up = ev => { E.ptr.delete(ev.pointerId); E.last = null; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', ev => { ev.preventDefault(); E.dist = Math.max(0.25, Math.min(4, E.dist * (ev.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  },
};

// ====================== RAUNDUN OYUNCUSU MÜZİĞİ ======================
const Music = {
  url: null, name: '', audio: null, src: null, fadeT: null, tok: 0, cache: new Map(), dur: 0, peaks: null, waveFor: null,
  // ---- çalınacak bölüm seçimi (dalga formu) ----
  fmt(t) { t = Math.max(0, t); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); },
  clampSel() {
    const d = this.dur; if (!d) return;
    S.mvpLen = Math.max(1, Math.min(S.mvpLen || 10, d, 30));
    S.mvpStart = Math.max(0, Math.min(S.mvpStart || 0, d - S.mvpLen));
    const a = document.querySelector('input[data-set="mvpStart"]'), l = document.querySelector('input[data-set="mvpLen"]');
    if (a) { a.max = Math.max(0, d - S.mvpLen).toFixed(1); a.value = S.mvpStart; }
    if (l) { l.max = Math.min(30, d).toFixed(1); l.value = S.mvpLen; }
  },
  async ensureWave() {
    if (!this.url) { this.peaks = null; this.dur = 0; this.refreshUI(); return; }
    if (this.waveFor === this.url && this.peaks) { this.drawWave(); return; }
    this.waveFor = this.url;
    try {
      const ab = await (await fetch(this.url)).arrayBuffer();
      const buf = await this.decode(ab);
      const ch = buf.getChannelData(0), N = 360, step = Math.floor(ch.length / N) || 1, pk = new Float32Array(N);
      for (let i = 0; i < N; i++) { let m = 0; const s0 = i * step; for (let j = s0; j < s0 + step && j < ch.length; j += 8) { const v = Math.abs(ch[j]); if (v > m) m = v; } pk[i] = m; }
      let mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, pk[i]); if (mx > 0) for (let i = 0; i < N; i++) pk[i] /= mx;
      this.peaks = pk; this.dur = buf.duration;
    } catch (e) { this.peaks = null; this.dur = 0; }
    this.clampSel(); this.drawWave();
  },
  drawWave() {
    const cv = document.getElementById('mvpWave'); if (!cv) return;
    const lab = document.getElementById('mvpSel'), d = this.dur;
    const w = cv.clientWidth || 300, h = 64, dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    if (!d || !this.peaks) { x.fillStyle = '#9aa3ad'; x.font = '12px Arial'; x.fillText(this.url ? 'Dalga formu çıkarılamadı — başlangıç/süre kaydırıcılarını kullan' : '', 8, 36); if (lab) lab.textContent = ''; return; }
    const N = this.peaks.length, bw = w / N, s = S.mvpStart / d * w, e = (S.mvpStart + S.mvpLen) / d * w;
    x.fillStyle = 'rgba(240,180,60,.22)'; x.fillRect(s, 0, e - s, h);
    for (let i = 0; i < N; i++) { const inside = (i + 0.5) * bw >= s && (i + 0.5) * bw <= e, ph = Math.max(2, this.peaks[i] * (h - 8)); x.fillStyle = inside ? '#f0b43c' : '#5b6572'; x.fillRect(i * bw, (h - ph) / 2, Math.max(1, bw - 1), ph); }
    x.fillStyle = '#fff'; x.fillRect(s - 1, 0, 2, h); x.fillRect(e - 1, 0, 2, h);
    if (lab) lab.textContent = `Çalınacak bölüm: ${this.fmt(S.mvpStart)} – ${this.fmt(S.mvpStart + S.mvpLen)}  (${(+S.mvpLen).toFixed(1)} sn)  •  toplam ${this.fmt(d)}`;
  },
  waveBind() {
    const cv = document.getElementById('mvpWave'); if (!cv) return;
    let drag = false;
    const set = ev => { if (!this.dur) return; const r = cv.getBoundingClientRect(); S.mvpStart = ((ev.clientX - r.left) / r.width) * this.dur - S.mvpLen / 2; this.clampSel(); this.drawWave(); UI.refreshSettings(); };
    cv.addEventListener('pointerdown', ev => { ev.preventDefault(); drag = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) {} set(ev); });
    cv.addEventListener('pointermove', ev => { if (drag) { ev.preventDefault(); set(ev); } });
    const up = () => { if (drag) { drag = false; Settings.save(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    window.addEventListener('resize', () => this.drawWave());
  },
  db() {
    return new Promise((res, rej) => {
      try { const r = indexedDB.open('taktikops', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
      catch (e) { rej(e); }
    });
  },
  async init() {
    try {
      const db = await this.db();
      const rec = await new Promise((res, rej) => { const q = db.transaction('files').objectStore('files').get('mvp'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      if (rec && rec.blob) { this.url = URL.createObjectURL(rec.blob); this.name = rec.name || 'müzik'; }
    } catch (e) {}
    this.refreshUI();
  },
  isVideo(f) { return /^video\//.test(f.type) || /\.(mp4|m4v|mov|3gp|mkv|avi)$/i.test(f.name); },
  status(t) { const el = document.getElementById('mvpName'); if (el) el.textContent = t; },
  // Videonun (MP4 vb.) ses kanalını çöz, MP3'e çevir (tarayıcı içinde, internet gerekmez)
  async toMp3(file) {
    if (typeof lamejs === 'undefined' || !lamejs.Mp3Encoder) throw new Error('MP3 kodlayıcı yok');
    this.status('⏳ MP4 okunuyor…');
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let buf;
    try { buf = await ctx.decodeAudioData(await file.arrayBuffer()); }
    finally { if (ctx.close) ctx.close(); }
    const MAXS = 6 * 60;                                    // en fazla 6 dakika (dosya boyutu / hız için)
    const rate = buf.sampleRate, ch = Math.min(2, buf.numberOfChannels), n = Math.min(buf.length, Math.floor(rate * MAXS));
    const enc = new lamejs.Mp3Encoder(ch, rate, 128);
    const L = buf.getChannelData(0), R = ch > 1 ? buf.getChannelData(1) : L;
    const toI16 = (src, a, b) => { const o = new Int16Array(b - a); for (let i = a; i < b; i++) { const v = Math.max(-1, Math.min(1, src[i])); o[i - a] = v < 0 ? v * 32768 : v * 32767; } return o; };
    const parts = []; const BLK = 1152 * 20; let t0 = performance.now();
    for (let i = 0; i < n; i += BLK) {
      const e = Math.min(n, i + BLK);
      const l = toI16(L, i, e), r = ch > 1 ? toI16(R, i, e) : null;
      const out = ch > 1 ? enc.encodeBuffer(l, r) : enc.encodeBuffer(l);
      if (out.length) parts.push(new Uint8Array(out));
      if (performance.now() - t0 > 40) { this.status(`⏳ MP3'e çevriliyor… %${Math.round(i / n * 100)}`); await new Promise(r2 => setTimeout(r2, 0)); t0 = performance.now(); }
    }
    const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
    return new Blob(parts, { type: 'audio/mpeg' });
  },
  // ---- Apple Music (iTunes Search API): şarkı ara, 30 sn'lik önizlemeyi seç ----
  prev: null,
  async search(q) {
    q = (q || '').trim(); if (!q) return;
    const box = document.getElementById('amResults'); box.innerHTML = '<div class="amMsg">Aranıyor…</div>';
    try {
      const r = await fetch('https://itunes.apple.com/search?media=music&entity=song&limit=12&country=TR&term=' + encodeURIComponent(q));
      if (!r.ok) throw new Error('http ' + r.status);
      const j = await r.json();
      const list = (j.results || []).filter(x => x.previewUrl);
      if (!list.length) { box.innerHTML = '<div class="amMsg">Sonuç bulunamadı</div>'; return; }
      box.innerHTML = '';
      const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      list.forEach(x => {
        const row = document.createElement('div'); row.className = 'amRow';
        row.innerHTML = `<img src="${esc(x.artworkUrl60 || x.artworkUrl100)}" alt=""><div class="amT"><b>${esc(x.trackName)}</b><span>${esc(x.artistName)} • ${esc(x.collectionName)}</span></div><button class="btn sm amP">▶</button><button class="btn sm pri amS">Seç (30 sn)</button>`;
        row.querySelector('.amP').onclick = ev => { ev.stopPropagation(); this.previewToggle(x.previewUrl, row.querySelector('.amP')); };
        row.querySelector('.amS').onclick = ev => { ev.stopPropagation(); this.pickApple(x); };
        box.appendChild(row);
      });
    } catch (e) { box.innerHTML = '<div class="amMsg">Arama yapılamadı (internet bağlantısını kontrol et)</div>'; }
  },
  previewToggle(url, btn) {
    if (this.prev) { this.prev.pause(); this.prev = null; document.querySelectorAll('.amP').forEach(b => b.textContent = '▶'); if (btn.dataset.on === url) { btn.dataset.on = ''; return; } }
    document.querySelectorAll('.amP').forEach(b => b.dataset.on = '');
    const a = this.prev = new Audio(url); a.volume = Math.min(1, S.volume * 0.9);
    btn.textContent = '■'; btn.dataset.on = url;
    a.onended = () => { btn.textContent = '▶'; btn.dataset.on = ''; this.prev = null; };
    const p = a.play(); if (p && p.catch) p.catch(() => { btn.textContent = '▶'; });
  },
  async pickApple(x) {
    if (this.prev) { this.prev.pause(); this.prev = null; }
    document.querySelectorAll('.amP').forEach(b => b.textContent = '▶');
    this.status('⏳ 30 saniyelik önizleme indiriliyor…');
    try {
      const r = await fetch(x.previewUrl); if (!r.ok) throw new Error('http');
      const blob = await r.blob();
      const safe = (x.artistName + ' - ' + x.trackName).replace(/[\\/:*?"<>|]/g, '').slice(0, 60);
      let file = new File([blob], safe + '.m4a', { type: 'audio/mp4' });
      try { const mp3 = await this.toMp3(file); file = new File([mp3], safe + ' (30sn).mp3', { type: 'audio/mpeg' }); } catch (e) { /* çevrilemezse m4a olarak kalır */ }
      await this.set(file);
    } catch (e) { this.status('✗ Önizleme indirilemedi'); }
  },
  async set(file) {
    if (!file) return;
    if (this.isVideo(file)) {
      try {
        const mp3 = await this.toMp3(file);
        const base = file.name.replace(/\.[^.]+$/, '');
        file = new File([mp3], base + '.mp3', { type: 'audio/mpeg' });
        this.converted = true;
      } catch (e) {
        // çözülemezse videoyu olduğu gibi sakla (tarayıcı sesini çalabilir)
        this.converted = false;
        this.status('⚠ MP3\'e çevrilemedi, dosya olduğu gibi kullanılacak');
        await new Promise(r => setTimeout(r, 1200));
      }
    }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(file); this.name = file.name;
    S.mvpStart = 0; Settings.save(); this.peaks = null; this.dur = 0;
    this.refreshUI(); this.ensureWave();
    try { const db = await this.db(); db.transaction('files', 'readwrite').objectStore('files').put({ blob: file, name: file.name }, 'mvp'); } catch (e) { /* kalıcı olmaz, bu oturumda çalışır */ }
  },
  async clear() {
    this.stop(); if (this.url) URL.revokeObjectURL(this.url); this.url = null; this.name = ''; this.peaks = null; this.dur = 0;
    this.refreshUI();
    try { const db = await this.db(); db.transaction('files', 'readwrite').objectStore('files').delete('mvp'); } catch (e) {}
  },
  // ---- çalma: şarkı çözülüp oyunun kendi ses motorundan verilir (telefon ayrı oynatıcıyı dokunuş olmadan başlatmıyordu, müzik duyulmuyordu) ----
  decode(ab) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OC(2, 44100, 44100);
    return new Promise((ok, no) => { try { const p = c.decodeAudioData(ab, ok, e => no(e || new Error('çözülemedi'))); if (p && p.catch) p.catch(no); } catch (e) { no(e); } });
  },
  // çözülmüş parça + başlangıç. Uzun dosyalardan yalnızca çalınacak bölüm bellekte tutulur.
  load(src, at, own) {
    const key = src + '|' + at; if (this.cache.has(key)) return this.cache.get(key);
    const p = (async () => {
      const b = await this.decode(await (await fetch(src)).arrayBuffer()), off = b.duration > at + (own ? 0.5 : 6) ? at : 0; if (b.duration < 45) return { b, off };
      const sr = b.sampleRate, a = Math.floor(off * sr), n = Math.min(b.length - a, Math.floor(31 * sr)), o = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(b.numberOfChannels, n, sr).createBuffer(b.numberOfChannels, n, sr);
      for (let ch = 0; ch < b.numberOfChannels; ch++) o.getChannelData(ch).set(b.getChannelData(ch).subarray(a, a + n)); return { b: o, off: 0 };
    })();
    this.cache.set(key, p); p.catch(() => this.cache.delete(key)); while (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value); return p;
  },
  // kendi müziğin raunt sonunda beklemeden başlasın diye maç başında hazırlanır
  prep() { if (this.url && S.mvpWhen !== 'off') this.load(this.url, S.mvpStart || 0, true).catch(() => {}); },
  gain() { return Math.max(0, Math.min(1, S.volume * (S.musicVol === undefined ? 0.8 : S.musicVol))); },
  setVol() { if (this.src && this.src.v && Audio3.ctx) this.src.v.gain.setTargetAtTime(this.gain(), Audio3.ctx.currentTime, 0.03); },
  // Kullanıcının şarkısı: seçilen bölüm (başlangıç + süre); botların şarkısı: urlOverride + startAt
  play(seconds, urlOverride, startAt) {
    const src = urlOverride || this.url;
    if (!src) return false;
    this.stop(); this.stopPreviews();
    const own = !urlOverride;
    if (own) { if (seconds === undefined) seconds = S.mvpLen || 9; if (startAt === undefined) startAt = S.mvpStart || 0; }
    const tk = this.tok, dur = seconds || 9, T = performance.now(); Audio3.init();
    if (G.running && G.paused) { this.hold = true; Audio3.resume(); }      // duraklatma menüsünden deneme: motor yalnızca şarkı bitene kadar açılır
    this.load(src, startAt || 0, own).then(r => { if (tk === this.tok && performance.now() - T < 6000) { if (Audio3.ctx) this.begin(r.b, r.off, dur, 0); else this.playEl(src, dur, startAt); } }, () => { if (tk === this.tok) this.playEl(src, dur, startAt); });
    return true;
  },
  // past: şarkının çoktan çalınmış kısmı (ses motoru yeniden kurulunca kaldığı yerden sürer)
  begin(b, off, dur, past) {
    const c = Audio3.ctx, t = c.currentTime + 0.02, D = Math.min(dur, b.duration - off), left = D - past; if (left < 0.3) { this.stop(); return; }
    const s = c.createBufferSource(), g = c.createGain(), v = c.createGain(), fo = Math.min(2, D * 0.3, left * 0.8); s.buffer = b; v.gain.value = this.gain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.2); g.gain.setValueAtTime(1, Math.max(t + 0.21, t + left - fo)); g.gain.linearRampToValueAtTime(0, t + left);
    s.connect(g); g.connect(v); v.connect(c.destination); s.start(t, off + past); s.stop(t + left + 0.05);
    const cur = this.src = { s, g, v, b, off, dur, past, t }; s.onended = () => { if (this.src === cur) this.stop(); };
    if (this.gain() > 0.01) Audio3.mute(t, t + left);
  },
  rebind(oldT) { const m = this.src; if (m) this.begin(m.b, m.off, m.dur, m.past + Math.max(0, oldT - m.t)); },
  // yedek yol: şarkı çözülemezse tarayıcının kendi oynatıcısı
  playEl(src, dur, startAt) {
    const a = this.audio = new Audio(src), vol = this.gain(), fo = Math.min(2, dur * 0.3); let t0 = 0; a.volume = 0;
    if (startAt) a.addEventListener('loadedmetadata', () => { if (a.duration > startAt + 6) a.currentTime = startAt; }, { once: true });
    a.addEventListener('playing', () => { if (t0 || this.audio !== a) return; t0 = performance.now(); if (vol > 0.01 && Audio3.ctx) Audio3.mute(Audio3.ctx.currentTime, Audio3.ctx.currentTime + dur); });
    const p = a.play(); if (p && p.catch) p.catch(() => { if (this.audio === a) this.stop(); });
    this.fadeT = setInterval(() => { if (!t0) return; const t = (performance.now() - t0) / 1000; a.volume = Math.max(0, Math.min(1, vol * Math.min(t / 0.25, 1, (dur - t) / fo))); if (t >= dur || a.ended) this.stop(); }, 50);
  },
  // ACE şarkısı: seçilen katalog şarkısı / yüklediğin müzik / rastgele; S.aceLen sn çalar
  playAce() {      // dönüş: şarkı gerçekten çalacak mı (çalmayacaksa raunt sonu müziği susturulmaz)
    if (S.aceMode === 'off') return false;
    const len = S.aceLen || 16, sel = S.aceSong || 'random';
    if (sel === 'mvp' && this.url) { this.play(len); return true; }
    let a, t;
    if (sel !== 'random' && sel !== 'mvp' && sel.indexOf('|') > 0) { const i = sel.indexOf('|'); a = sel.slice(0, i); t = sel.slice(i + 1); }
    else {
      const all = [].concat(BotSongs.LIST.tr, BotSongs.LIST.en, BotSongs.LIST.xx);
      const pool = BotSongs.embedded ? all.filter(s => BotSongs.embedded[BotSongs.key(s[0], s[1])]) : navigator.onLine ? all : all.filter(s => BotSongs.saved.has(BotSongs.key(s[0], s[1])));
      if (!pool.length) { if (this.url) { this.play(len); return true; } return false; }
      const s = pool[Math.floor(Math.random() * pool.length)]; a = s[0]; t = s[1];
    }
    const start = len > 24 ? 0 : 4;
    const tk = this.tok; BotSongs.resolve(a, t).then(info => { if (tk !== this.tok) return; if (info) this.play(len, info.url, start); else if (this.url) this.play(len); });      // bu arada maç bitti / başka müzik başladıysa çalma
    return true;
  },
  fillAceSel() {
    const el = document.getElementById('aceSel'); if (!el) return;
    const all = [].concat(BotSongs.LIST.tr, BotSongs.LIST.en, BotSongs.LIST.xx).slice().sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1]));
    el.innerHTML = '<option value="random">🎲 Rastgele (katalogdan)</option><option value="mvp">📁 Yüklediğim müzik</option>' + all.map(s => `<option value="${(s[0] + '|' + s[1]).replace(/"/g, '&quot;')}">${s[0].replace(/</g, '')} — ${s[1].replace(/</g, '')}</option>`).join('');
    el.value = S.aceSong || 'random'; if (el.value !== (S.aceSong || 'random')) el.value = 'random';
    el.onchange = () => { S.aceSong = el.value; Settings.save(); };
    const tb = document.getElementById('aceTry'); if (tb) tb.onclick = () => { Audio3.init(); this.playAce(); };
  },
  // menüdeki şarkı önizlemeleri maça veya başka bir müziğin üstüne taşmasın
  stopPreviews() { if (typeof Catalog !== 'undefined' && Catalog.playing) Catalog.stopPreview(); if (this.prev) { try { this.prev.pause(); } catch (e) {} this.prev = null; document.querySelectorAll('.amP').forEach(b => { b.textContent = '▶'; b.dataset.on = ''; }); } },
  stop() {
    this.tok++; const m = this.src; this.src = null; const was = m || this.audio;
    if (m) { try { const t = Audio3.ctx.currentTime; m.g.gain.cancelScheduledValues(0); m.g.gain.setTargetAtTime(0, t, 0.02); m.s.stop(t + 0.15); } catch (e) {} }
    if (was) Audio3.unmute(); if (this.hold) { this.hold = false; if (G.running && G.paused) Audio3.suspend(); }
    if (this.fadeT) { clearInterval(this.fadeT); this.fadeT = null; } if (this.audio) { try { this.audio.pause(); } catch (e) {} this.audio = null; }
  },
  refreshUI() { const el = document.getElementById('mvpName'); if (el) el.textContent = this.url ? '♪ ' + this.name : 'Yüklü müzik yok'; const tr = document.getElementById('mvpTrim'); if (tr) tr.classList.toggle('hidden', !this.url); },
  bind() {
    const f = document.getElementById('mvpFile');
    f.onchange = () => { if (f.files && f.files[0]) this.set(f.files[0]); f.value = ''; };
    const q = document.getElementById('amQuery'), go = () => this.search(q.value);
    document.getElementById('amGo').onclick = go; q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } e.stopPropagation(); };
    q.onkeyup = q.onkeypress = e => e.stopPropagation();
    const dl = document.getElementById('mvpSave');
    if (dl) dl.onclick = () => { if (!this.url) return; const a = document.createElement('a'); a.href = this.url; a.download = this.name || 'muzik.mp3'; document.body.appendChild(a); a.click(); a.remove(); };
    document.getElementById('mvpPick').onclick = () => f.click();
    this.waveBind();
    document.getElementById('mvpTest').onclick = () => { Audio3.init(); if (!this.play()) UI.toast && (document.getElementById('mvpName').textContent = 'Önce bir müzik dosyası seç'); };
    document.getElementById('mvpStop').onclick = () => this.stop();
    document.getElementById('mvpClear').onclick = () => this.clear();
  },
};

// ====================== BOTLARIN ŞARKILARI (Apple Music 30 sn önizleme) ======================
// Her bota Türkçe/İngilizce bir şarkı atanır; bot raundun oyuncusu olunca şarkısı çalar.
// Şarkılar bir kez indirilip cihazda (IndexedDB) saklanır; sonrasında internetsiz de çalar.
const BotSongs = {
  LIST: { tr: [["Tarkan","Kuzu Kuzu"],["Tarkan","Şımarık"],["Sezen Aksu","Hadi Bakalım"],["Sertab Erener","Everyway That I Can"],["Hadise","Düm Tek Tek"],["Mabel Matiz","Aşk Bu Mu"],["Duman","Her Şeyi Yak"],["Mor ve Ötesi","Bir Derdim Var"],["Teoman","Paramparça"],["Athena","Senden Daha Güzel"],["maNga","Fly to Stay Alive"],["Ceza","Neyim Var Ki"],["Ezhel","Geceler"],["Murat Boz","Aşkı Bulamam"],["Hande Yener","Kış Güneşi"],["Barış Manço","Gülpembe"],["Kenan Doğulu","Shake It Up Şekerim"],["Şebnem Ferah","Sil Baştan"],["Yüksek Sadakat","Belki Üstümüzden Bir Kuş Geçer"],["Emre Aydın","Beni Biraz Anla"],["Müslüm Gürses","Nilüfer"],["Sagopa Kajmer","Bir Pesimistin Gözyaşları"],["Sıla","Yolun Sonu"],["Cem Adrian","Sen Aşkı Bana Sor"],["Kolpa","Aşkın Nur Hali"],["Norm Ender","Bi Dakika"],["Mustafa Sandal","Araba"],["Tarkan","Dudu"],["Sezen Aksu","Firuze"],["Ajda Pekkan","Bambaşka Biri"],["Barış Manço","Can Bedenden Çıkmayınca"],["Cem Karaca","Resimdeki Gözyaşları"],["Gülşen","Bangır Bangır"],["Hadise","Superman"],["Reynmen","Ela"],["Edis","Martılar"],["Haluk Levent","Elfida"],["Teoman","İstanbul'da Sonbahar"],["Mor ve Ötesi","Cambaz"],["Duman","Köprüaltı"],["Ezhel","Müptezel"],["Sezen Aksu","Şarkı Söylemek Lazım"]], en: [["Queen","We Will Rock You"],["Eminem","Lose Yourself"],["Daft Punk","Harder, Better, Faster, Stronger"],["The Weeknd","Blinding Lights"],["Survivor","Eye of the Tiger"],["Linkin Park","In the End"],["AC/DC","Thunderstruck"],["Imagine Dragons","Believer"],["Rick Astley","Never Gonna Give You Up"],["Kendrick Lamar","HUMBLE."],["Dua Lipa","Levitating"],["Metallica","Enter Sandman"],["Michael Jackson","Beat It"],["Lady Gaga","Bad Romance"],["Coldplay","Viva La Vida"],["Skrillex","Scary Monsters and Nice Sprites"],["Rage Against the Machine","Killing in the Name"],["Guns N' Roses","Sweet Child O' Mine"],["Britney Spears","Toxic"],["Kanye West","Stronger"],["Foo Fighters","Everlong"],["Nirvana","Smells Like Teen Spirit"],["Gorillaz","Feel Good Inc."],["Avicii","Wake Me Up"],["Post Malone","Rockstar"],["Travis Scott","SICKO MODE"],["Billie Eilish","bad guy"],["Pharrell Williams","Happy"],["Bon Jovi","It's My Life"],["Red Hot Chili Peppers","Can't Stop"],["Ed Sheeran","Shape of You"],["Adele","Rolling in the Deep"],["Taylor Swift","Shake It Off"],["Harry Styles","As It Was"],["Olivia Rodrigo","drivers license"],["Rihanna","Umbrella"],["Beyoncé","Crazy in Love"],["Ariana Grande","7 rings"],["Miley Cyrus","Flowers"],["The Killers","Mr. Brightside"],["Oasis","Wonderwall"],["ABBA","Dancing Queen"],["Bee Gees","Stayin' Alive"],["Journey","Don't Stop Believin'"],["a-ha","Take On Me"],["Toto","Africa"],["Dua Lipa","Don't Start Now"],["Lil Nas X","Old Town Road"],["50 Cent","In da Club"],["OutKast","Hey Ya!"],["Martin Garrix","Animals"],["Günther","Ding Dong Song"],["SVNTØN","Miguel Phonk"]], xx: [["Luis Fonsi","Despacito","es"],["Shakira","La Tortura","es"],["Bad Bunny","Tití Me Preguntó","es"],["Enrique Iglesias","Bailando","es"],["Daddy Yankee","Gasolina","es"],["Maluma","Felices los 4","es"],["J Balvin","Mi Gente","es"],["Karol G","TUSA","es"],["Los del Río","Macarena","es"],["Manu Chao","Me gustas tú","es"],["PSY","Gangnam Style","ko"],["BLACKPINK","How You Like That","ko"],["BTS","Fire","ko"],["TWICE","TT","ko"],["Girls' Generation","Gee","ko"],["NewJeans","Hype Boy","ko"],["Stromae","Papaoutai","fr"],["Édith Piaf","La Vie en rose","fr"],["Aya Nakamura","Djadja","fr"],["Zaz","Je veux","fr"],["Rammstein","Du hast","de"],["Nena","99 Luftballons","de"],["Kraftwerk","Das Model","de"],["Tokio Hotel","Durch den Monsun","de"],["Måneskin","Zitti e buoni","it"],["Laura Pausini","La solitudine","it"],["Eros Ramazzotti","Più bella cosa","it"],["Gigi D'Agostino","L'amour toujours","it"],["Khaled","Aïcha","ar"],["Amr Diab","Nour El Ain","ar"],["Nancy Ajram","Ya Tabtab","ar"],["Khaled","Didi","ar"],["Arijit Singh","Tum Hi Ho","hi"],["Badshah","Genda Phool","hi"],["Sukhwinder Singh","Chaiyya Chaiyya","hi"],["Michel Teló","Ai Se Eu Te Pego","pt"],["Sergio Mendes","Mas Que Nada","pt"],["Anitta","Envolver","pt"],["Kyu Sakamoto","Sukiyaki","ja"],["Kenshi Yonezu","Lemon","ja"],["t.A.T.u.","All the Things She Said","ru"],["Zivert","Life","ru"]] },
  cache: {}, loaded: false, saved: new Map(), urls: new Map(), prefetching: new Set(),
  embedded: (typeof SONG_DATA !== 'undefined') ? SONG_DATA : null,
  embUrl(k) {
    const e = this.embedded && this.embedded[k]; if (!e) return null;
    if (!this.urls.has('emb:' + k)) {
      const bin = atob(e.d), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      this.urls.set('emb:' + k, URL.createObjectURL(new Blob([u8], { type: 'audio/mp4' })));
    }
    return this.urls.get('emb:' + k);
  },
  async init() {
    if (this.loaded) return; this.loaded = true;
    try { this.cache = JSON.parse(localStorage.getItem('taktikops_songcache') || '{}'); } catch (e) { this.cache = {}; }
    try {
      const db = await Music.db();
      await new Promise(res => {
        const st = db.transaction('files').objectStore('files'), q = st.openCursor();
        q.onsuccess = () => { const c = q.result; if (!c) return res(); if (String(c.key).indexOf('song:') === 0 && c.value && c.value.blob) this.saved.set(String(c.key).slice(5), { title: c.value.title, artist: c.value.artist, size: c.value.blob.size, blob: c.value.blob }); c.continue(); };
        q.onerror = () => res();
      });
    } catch (e) {}
    this.refreshUI();
  },
  persist() { try { localStorage.setItem('taktikops_songcache', JSON.stringify(this.cache)); } catch (e) {} },
  key(a, t) { return a + '|' + t; },
  blobUrl(k) { const r = this.saved.get(k); if (!r) return null; if (!this.urls.has(k)) this.urls.set(k, URL.createObjectURL(r.blob)); return this.urls.get(k); },
  async search(a, t) {
    const k = this.key(a, t), c = this.cache[k];
    if (c && Date.now() - c.at < 6 * 24 * 3600 * 1000) return c.info;
    const r = await fetch('https://itunes.apple.com/search?media=music&entity=song&limit=6&country=TR&term=' + encodeURIComponent(a + ' ' + t));
    if (!r.ok) throw new Error('http');
    const first = a.toLowerCase().replace(/'/g, '').split(' ')[0];
    const res = ((await r.json()).results || []).filter(x => x.previewUrl && x.artistName.toLowerCase().replace(/'/g, '').indexOf(first) >= 0);
    if (!res.length) return null;
    const x = res[0], info = { url: x.previewUrl, title: x.trackName, artist: x.artistName };
    this.cache[k] = { at: Date.now(), info }; this.persist();
    return info;
  },
  // indirip cihaza kaydet
  async download(a, t) {
    const k = this.key(a, t); if (this.saved.has(k)) return true;
    try {
      const info = await this.search(a, t); if (!info) return false;
      const r = await fetch(info.url); if (!r.ok) return false;
      const blob = await r.blob();
      const db = await Music.db();
      await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put({ blob, title: info.title, artist: info.artist }, 'song:' + k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      this.saved.set(k, { title: info.title, artist: info.artist, size: blob.size, blob });
      return true;
    } catch (e) { return false; }
  },
  // çalınacak bilgi: önce cihazdaki kopya (internetsiz), yoksa Apple bağlantısı
  async resolve(a, t) {
    const k = this.key(a, t);
    if (this.embedded && this.embedded[k]) { const e = this.embedded[k]; return { url: this.embUrl(k), title: e.t, artist: e.a, local: true }; }
    const u = this.blobUrl(k); if (u) { const r = this.saved.get(k); return { url: u, title: r.title, artist: r.artist, local: true }; }
    if (!navigator.onLine) return null;
    try { return await this.search(a, t); } catch (e) { return null; }
  },
  // bot varlıklarına şarkı ata
  assign(entities) {
    const mode = S.botMusic || 'both';
    for (const e of entities) e.song = null;
    if (mode === 'off') return;
    const pool = [];
    if (mode === 'tr' || mode === 'both' || mode === 'all') this.LIST.tr.forEach(s => pool.push(s));
    if (mode === 'en' || mode === 'both' || mode === 'all') this.LIST.en.forEach(s => pool.push(s));
    if (mode === 'all') this.LIST.xx.forEach(s => pool.push(s));
    // internet yoksa yalnızca cihazdaki şarkılardan seç
    let use = this.embedded ? pool.filter(s => this.embedded[this.key(s[0], s[1])])
      : navigator.onLine ? pool : pool.filter(s => this.saved.has(this.key(s[0], s[1])));
    if (!use.length) return;
    // indirilmiş şarkıları tercih et (daha hızlı, veri harcamaz)
    use = use.slice().sort(() => Math.random() - 0.5);
    if (navigator.onLine) use.sort((x, y) => (this.saved.has(this.key(y[0], y[1])) ? 1 : 0) - (this.saved.has(this.key(x[0], x[1])) ? 1 : 0) + (Math.random() - 0.5) * 1.2);
    let i = 0;
    for (const e of entities) {
      if (e.isPlayer) continue;
      const s = use[i++ % use.length]; e.song = { a: s[0], t: s[1], info: null };
      this.resolve(s[0], s[1]).then(info => { if (e.song && e.song.a === s[0]) e.song.info = info; });
      // arka planda cihaza kaydet (bir sonraki sefer internetsiz çalsın)
      if (!this.embedded && navigator.onLine && !this.saved.has(this.key(s[0], s[1])) && !this.prefetching.has(this.key(s[0], s[1]))) {
        const kk = this.key(s[0], s[1]); this.prefetching.add(kk);
        this.download(s[0], s[1]).then(() => { this.prefetching.delete(kk); this.refreshUI(); });
      }
    }
  },
  // ---- ayarlar ekranı ----
  total() { return this.LIST.tr.length + this.LIST.en.length + this.LIST.xx.length; },
  refreshUI() {
    const el = document.getElementById('songStat'); if (!el) return;
    if (this.embedded) { el.textContent = `Oyuna gömülü: ${Object.keys(this.embedded).length} şarkı — internet gerekmez`; return; }
    let mb = 0; this.saved.forEach(r => { mb += r.size; });
    el.textContent = `Cihazda: ${this.saved.size}/${this.total()} şarkı (${(mb / 1048576).toFixed(1)} MB)`;
  },
  async downloadAll() {
    const btn = document.getElementById('songDl'), el = document.getElementById('songStat');
    if (this.busy) return; this.busy = true; btn.disabled = true;
    const all = [].concat(this.LIST.tr, this.LIST.en, this.LIST.xx); let done = 0, fail = 0;
    for (const s of all) {
      if (!navigator.onLine) { el.textContent = '✗ İnternet yok'; break; }
      if (!this.saved.has(this.key(s[0], s[1]))) { const ok = await this.download(s[0], s[1]); if (!ok) fail++; }
      done++; el.textContent = `⏳ İndiriliyor… ${done}/${all.length}` + (fail ? ` (${fail} bulunamadı)` : '');
    }
    this.busy = false; btn.disabled = false; this.refreshUI();
  },
  async clearAll() {
    try { const db = await Music.db(); await new Promise(res => { const tx = db.transaction('files', 'readwrite'), st = tx.objectStore('files'); this.saved.forEach((_, k) => st.delete('song:' + k)); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {}
    this.urls.forEach(u => URL.revokeObjectURL(u)); this.urls.clear(); this.saved.clear(); this.refreshUI();
  },
  bind() {
    const d = document.getElementById('songDl'), c = document.getElementById('songClear'); if (!d) return;
    d.onclick = () => this.downloadAll(); c.onclick = () => this.clearAll();
  },
};

// ====================== HAZIR KATALOG: kendi raundun oyuncusu müziğini listeden seç ======================
const Catalog = {
  filter: 'all', q: '', playing: null, audio: null,
  all() { const o = []; BotSongs.LIST.tr.forEach(s => o.push({ a: s[0], t: s[1], l: 'tr', c: 'TR' })); BotSongs.LIST.en.forEach(s => o.push({ a: s[0], t: s[1], l: 'en', c: 'EN' })); BotSongs.LIST.xx.forEach(s => o.push({ a: s[0], t: s[1], l: 'xx', c: (s[2] || '??').toUpperCase() })); return o; },
  has(s) { const k = BotSongs.key(s.a, s.t); return !!(BotSongs.embedded && BotSongs.embedded[k]) || BotSongs.saved.has(k); },
  title(s) { const k = BotSongs.key(s.a, s.t), e = BotSongs.embedded && BotSongs.embedded[k], r = BotSongs.saved.get(k); return e ? { t: e.t, a: e.a } : r ? { t: r.title, a: r.artist } : { t: s.t, a: s.a }; },
  async urlFor(s) {
    const info = await BotSongs.resolve(s.a, s.t);
    if (info) return info.url;
    return null;
  },
  async blobFor(s) {
    const k = BotSongs.key(s.a, s.t);
    if (BotSongs.embedded && BotSongs.embedded[k]) { const u = BotSongs.embUrl(k); return (await fetch(u)).blob(); }
    if (!BotSongs.saved.has(k)) { if (!(await BotSongs.download(s.a, s.t))) return null; }
    const r = BotSongs.saved.get(k); return r ? r.blob : null;
  },
  stopPreview() { if (this.audio) { try { this.audio.pause(); } catch (e) {} this.audio = null; } this.playing = null; document.querySelectorAll('.ctP').forEach(b => b.textContent = '▶'); },
  async preview(s, btn) {
    const key = BotSongs.key(s.a, s.t);
    if (this.playing === key) { this.stopPreview(); return; }
    this.stopPreview(); Music.stop();
    btn.textContent = '…';
    const url = await this.urlFor(s);
    if (!url) { btn.textContent = '✗'; document.getElementById('ctMsg').textContent = 'Şarkı bulunamadı (internet gerekebilir)'; return; }
    const a = this.audio = new Audio(url); a.volume = Math.min(1, S.volume);
    this.playing = key; btn.textContent = '■';
    a.onended = () => this.stopPreview();
    const p = a.play(); if (p && p.catch) p.catch(() => this.stopPreview());
  },
  async pick(s) {
    const msg = document.getElementById('ctMsg'); this.stopPreview();
    msg.textContent = '⏳ Seçiliyor…';
    const blob = await this.blobFor(s);
    if (!blob) { msg.textContent = '✗ İndirilemedi (internet gerekebilir)'; return; }
    const tt = this.title(s);
    const name = `${tt.a} - ${tt.t} (30sn).m4a`.replace(/[\\/:*?"<>|]/g, '');
    await Music.set(new File([blob], name, { type: 'audio/mp4' }));
    msg.textContent = `✓ Seçildi: ${tt.a} — ${tt.t}`; this.render();
  },
  render() {
    const box = document.getElementById('ctList'); if (!box) return;
    const q = this.q.trim().toLowerCase();
    const list = this.all().filter(s => (this.filter === 'all' || s.l === this.filter) && (!q || (s.t + ' ' + s.a).toLowerCase().includes(q)));
    box.innerHTML = '';
    const cur = Music.name || '';
    list.forEach(s => {
      const tt = this.title(s), row = document.createElement('div'); row.className = 'amRow';
      const chosen = cur && cur.indexOf(tt.t) >= 0 && cur.indexOf(tt.a) >= 0;
      row.innerHTML = `<div class="ctTag ${s.l}">${s.c}</div><div class="amT"><b></b><span></span></div><button class="btn sm ctP">▶</button><button class="btn sm ${chosen ? '' : 'pri'} ctS">${chosen ? '✓ Seçili' : 'Seç'}</button>`;
      row.querySelector('b').textContent = tt.t; row.querySelector('span').textContent = tt.a + (this.has(s) ? '' : ' • internetten');
      row.querySelector('.ctP').onclick = ev => { ev.stopPropagation(); this.preview(s, ev.currentTarget); };
      row.querySelector('.ctS').onclick = ev => { ev.stopPropagation(); this.pick(s); };
      box.appendChild(row);
    });
    if (!list.length) box.innerHTML = '<div class="amMsg">Sonuç yok</div>';
  },
  bind() {
    const q = document.getElementById('ctQuery'); if (!q) return;
    q.oninput = () => { this.q = q.value; this.render(); }; q.onkeydown = q.onkeyup = q.onkeypress = e => e.stopPropagation();
    document.querySelectorAll('#ctTabs button').forEach(b => b.onclick = () => { this.filter = b.dataset.f; document.querySelectorAll('#ctTabs button').forEach(x => x.classList.toggle('sel', x === b)); this.render(); });
    const ob = document.getElementById('ctOpen'); if (ob) ob.textContent = `📚 Hazır katalogdan seç (${BotSongs.total()} popüler şarkı, her dilden)`;
    document.getElementById('ctOpen').onclick = () => { const w = document.getElementById('ctWrap'); w.classList.toggle('hidden'); if (!w.classList.contains('hidden')) this.render(); else this.stopPreview(); };
  },
};

// ---------- Mikrofon: konuşma/gürültü seviyesi botlara 'duyma' olayı olarak gider ----------
const Mic = {
  stream: null, an: null, buf: null, level: 0, lastHear: 0, timer: null,
  async start() {
    const st = document.getElementById('micStat');
    if (this.stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { if (st) st.textContent = 'Bu tarayıcı mikrofonu desteklemiyor (HTTPS/dosya gerekir).'; return false; }
    try {
      Audio3.session(true); this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      Audio3.init(); if (!G.paused) Audio3.resume(); this.attach();
      this.timer = setInterval(() => this.tick(), 90);
      if (st) st.textContent = 'Mikrofon açık ✔ — konuş ya da ses çıkar, çubuk dolsun.';
      return true;
    } catch (e) { this.stream = null; Audio3.session(); if (st) st.textContent = 'Mikrofon izni verilmedi / bulunamadı.'; S.micMode = 'off'; if (typeof UI !== 'undefined') UI.refreshSettings && UI.refreshSettings(); return false; }
  },
  attach() {
    const c = Audio3.ctx, src = c.createMediaStreamSource(this.stream); this.an = c.createAnalyser(); this.an.fftSize = 1024; src.connect(this.an);   // çıkışa bağlı DEĞİL (geri besleme yok)
    this.buf = new Float32Array(this.an.fftSize);
  },
  stop() {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; Audio3.session(); } this.an = null; this.level = 0;
    const b = document.getElementById('micBar'); if (b) b.style.width = '0';
  },
  tick() {
    if (!this.an) return;
    this.an.getFloatTimeDomainData(this.buf);
    let s = 0; for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(s / this.buf.length);
    // dB'ye göre 0..1 (−60 dB sessiz, −10 dB bağırma); hassasiyet eşiği kaydırır
    const db = 20 * Math.log10(rms + 1e-6), gain = 0.5 + S.micSens;       // 0.6..1.5
    this.level = Math.max(0, Math.min(1, ((db + 60) / 50) * gain));
    const bar = document.getElementById('micBar'); if (bar) bar.style.width = Math.round(this.level * 100) + '%';
    if (this.level < 0.35 || !G.running || G.paused || !G.player || !G.player.alive) return;
    const now = G.now; if (now - this.lastHear < 0.5) return; this.lastHear = now;
    const range = 8 + this.level * this.level * 70;                    // fısıltı ~8 m, bağırma ~70 m
    const p = G.player;
    for (const b of G.bots) {
      if (!b.e.alive || G.ally(b.e, p)) continue;
      const d = dist2(b.e.pos, p.pos);
      let r = range; if (Phys.blocked(b.e.eye(), p.eye())) r *= 0.55;   // duvar arkasından daha az duyulur
      if (d < r) b.hear(p.pos, now, 'voice');
    }
    p.spottedUntil = Math.max(p.spottedUntil || 0, now + 0.2);
    if (this.level > 0.6) { const h = document.getElementById('micHud'); if (h) { h.classList.remove('hidden'); clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.add('hidden'), 800); } }
  },
  sync() { if (S.micMode === 'on') this.start(); else this.stop(); this.paint(); },
  toggle() {
    S.micMode = S.micMode === 'on' ? 'off' : 'on'; Settings.save();
    if (typeof UI !== 'undefined' && UI.refreshSettings) UI.refreshSettings();
    this.sync();
    if (G.running && typeof UI !== 'undefined' && UI.toast) UI.toast(S.micMode === 'on' ? '🎤 Mikrofon açık' : '🎤 Mikrofon kapalı');
  },
  paint() { const b = document.getElementById('micBtn'); if (!b) return; const on = S.micMode === 'on'; b.textContent = Input.isMobile ? (on ? '🎤 Açık' : '🎤') : (on ? '🎤 Açık (M)' : '🎤 Kapalı (M)'); b.style.color = on ? '#6f6' : '#aaa'; },
  init() {
    document.querySelectorAll('[data-set="micMode"] button, [data-set="micMode"] .opt').forEach(b => b.addEventListener('click', () => setTimeout(() => this.sync(), 0)));
    const seg = document.querySelector('[data-set="micMode"]'); if (seg) seg.addEventListener('click', () => setTimeout(() => this.sync(), 0));
    const mb = document.getElementById('micBtn'); if (mb) { mb.onclick = e => { e.stopPropagation(); this.toggle(); }; mb.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); }
    if (S.micMode === 'on') this.start(); this.paint();
  },
};
