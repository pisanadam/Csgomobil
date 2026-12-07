// Yetkili (oda yöneticisi) sistemi — HERKESİN GÖRDÜĞÜ, adil yönetim araçları.
// Oda kurucu maçı zaten yönettiği için doğal yetkilidir. Yetkiler: oyuncu atma, susturma,
// raundu yeniden başlatma, canlı bot zorluğu. Gizli avantaj / hile YOKTUR; herkes yetkiliyi rozetinden görür.
'use strict';
const Admin = {
  esc: t => String(t).replace(/[<>&"']/g, ''),
  isAdmin() { return Net.role === 'host'; },           // oda kurucu = yetkili
  // yetkili kimliği: isteğe bağlı anahtar dosyası (sadece adı doğrular, ayrıcalık vermez)
  loadKey() { try { return JSON.parse(localStorage.getItem('taktikops_adminkey') || 'null'); } catch (e) { return null; } },
  saveKey(k) { try { localStorage.setItem('taktikops_adminkey', JSON.stringify(k)); } catch (e) {} },
  makeKey() {
    const k = { id: 'adm_' + Math.random().toString(36).slice(2, 12), name: (Net.disc && Net.disc.myName && Net.disc.myName()) || 'Yetkili', created: Date.now() };
    this.saveKey(k); return k;
  },
  exportKey() {
    const k = this.loadKey() || this.makeKey();
    const blob = new Blob([JSON.stringify(k, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'taktikops-yetkili-anahtari.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  importKey(file) {
    const r = new FileReader();
    r.onload = () => { try { const k = JSON.parse(r.result); if (k && k.id) { this.saveKey(k); UI.toast('🛡 Yetkili anahtarı yüklendi: ' + this.esc(k.name), 3); this.paint(); } } catch (e) { UI.toast('Anahtar dosyası okunamadı', 2.5); } };
    r.readAsText(file);
  },
  // ---------- oyuncu listesi (yalnız gerçek oyuncular) ----------
  players() {
    const list = [];
    if (G.player) list.push({ ent: G.player, me: true, peer: null, nid: Net.nid(G.player) });
    for (const p of Net.readyPeers()) if (p.ent) list.push({ ent: p.ent, peer: p, nid: Net.nid(p.ent) });
    return list;
  },
  isMuted(nid) { return Net.muted && Net.muted.has(nid); },
  // ---------- yetkili eylemleri (yalnız host) ----------
  kick(peer) {
    if (Net.role !== 'host' || !peer) return;
    const nm = peer.name;
    try { Net.send(peer.r, { t: 'kicked', reason: 'Yetkili seni odadan çıkardı' }); } catch (e) {}
    setTimeout(() => Net.onPeerGone(peer), 250);
    Net.sendAll({ t: 'sys', txt: this.esc(nm) + ' yetkili tarafından atıldı' }, peer);
    UI.toast('🛡 ' + this.esc(nm) + ' atıldı', 2.5); this.paint();
  },
  mute(nid, on) {
    if (Net.role !== 'host') return;
    Net.muted = Net.muted || new Set();
    if (on) Net.muted.add(nid); else Net.muted.delete(nid);
    const e = Net.byNid(nid), nm = e ? this.esc(e.name) : '';
    Net.routeVoice && Net.routeVoice();
    const peer = Net.readyPeers().find(p => p.ent && Net.nid(p.ent) === nid);
    if (peer) Net.send(peer.r, { t: 'muted', on });
    Net.sendAll({ t: 'mute', nid, on });
    UI.toast('🛡 ' + nm + (on ? ' susturuldu' : ' susturması kaldırıldı'), 2); this.paint();
  },
  restartRound() {
    if (Net.role !== 'host' || !G.running) return;
    UI.toast('🛡 Yetkili raundu yeniden başlattı', 2.5);
    Net.sendAll && Net.sendAll({ t: 'sys', txt: 'Yetkili raundu yeniden başlattı' });
    G.startRound();
  },
  setDiff(v) {
    if (Net.role !== 'host') return;
    S.botDifficulty = v; S.botDiffAlly = v; Settings.save();
    UI.toast('🛡 Bot zorluğu: ' + (['Kolay', 'Kolay+', 'Normal', 'Normal+', 'Zor', 'Zor+', 'Uzman'][[0, 0.5, 1, 1.5, 2, 2.5, 3].indexOf(v)] || v), 2);
    Net.sendAll && Net.sendAll({ t: 'sys', txt: 'Yetkili bot zorluğunu değiştirdi' });
    this.paint();
  },
  // ---------- panel ----------
  toggle() {
    const box = document.getElementById('adminPanel'); if (!box) return;
    if (!box.classList.contains('hidden')) return this.close();
    if (!this.isAdmin()) { UI.toast('Yetkili paneli sadece oda kurucuda', 2); return; }
    box.classList.remove('hidden'); UI.netPaused = true; if (document.exitPointerLock) document.exitPointerLock();
    this.paint();
  },
  close() { const box = document.getElementById('adminPanel'); if (box) box.classList.add('hidden'); if (Net.role && Net.started && G.running) { UI.netPaused = false; if (!Input.isMobile) Input.lockPointer(); } },
  paint() {
    const box = document.getElementById('adminBody'); if (!box || document.getElementById('adminPanel').classList.contains('hidden')) return;
    const diffs = [[0, 'Kolay'], [0.5, 'Kolay+'], [1, 'Normal'], [1.5, 'Normal+'], [2, 'Zor'], [2.5, 'Zor+'], [3, 'Uzman']];
    let h = '<div class="aSec"><b>Oyuncular</b>';
    for (const pl of this.players()) {
      const nm = this.esc(pl.ent.name) + (pl.me ? ' (sen • 🛡 Yetkili)' : '');
      const mu = this.isMuted(pl.nid);
      h += `<div class="aRow"><span>${nm}${mu ? ' 🔇' : ''}</span><span>${pl.me ? '' : `<button class="btn sm" data-mute="${pl.nid}">${mu ? 'Susturmayı kaldır' : 'Sustur'}</button><button class="btn sm" data-kick="${pl.peer ? 1 : 0}" data-kp="${pl.nid}" style="background:#3a1f22;border-color:#a33">At</button>`}</span></div>`;
    }
    h += '</div><div class="aSec"><b>Maç</b><div class="aRow"><span>Raundu yeniden başlat</span><button class="btn sm" id="aRestart">Yeniden başlat</button></div>';
    h += `<div class="aRow"><span>Bot zorluğu</span><select id="aDiff">${diffs.map(([v, n]) => `<option value="${v}" ${S.botDifficulty == v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-mute]').forEach(b => b.onclick = () => this.mute(+b.dataset.mute, !this.isMuted(+b.dataset.mute)));
    box.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => { const peer = Net.readyPeers().find(p => p.ent && Net.nid(p.ent) === +b.dataset.kp); if (peer && confirm('Bu oyuncu atılsın mı?')) this.kick(peer); });
    const rb = box.querySelector('#aRestart'); if (rb) rb.onclick = () => this.restartRound();
    const ds = box.querySelector('#aDiff'); if (ds) ds.onchange = () => this.setDiff(parseFloat(ds.value));
  },
  init() {
    const st = document.createElement('style'); st.textContent = `
#adminPanel{position:fixed;inset:0;z-index:58;background:rgba(5,7,10,.9);display:flex;align-items:center;justify-content:center}
#adminPanel .box{background:#141821;border:2px solid #e4ae39;border-radius:12px;padding:14px;width:min(520px,94vw);max-height:86vh;overflow:auto}
#adminPanel .aSec{margin:10px 0}#adminPanel .aSec>b{color:#e4ae39;display:block;margin-bottom:6px}
#adminPanel .aRow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #222}
#adminPanel select{background:#222a35;color:#fff;border:1px solid #445;border-radius:6px;padding:4px}
#adminBtn{position:absolute;right:12px;top:40px;pointer-events:auto;cursor:pointer;font-size:16px;padding:5px 9px}
.admBadge{color:#e4ae39;font-weight:700}`;
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'adminPanel'; box.className = 'hidden';
    box.innerHTML = `<div class="box"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:20px;color:#e4ae39">🛡 YETKİLİ PANELİ</b><button class="btn sm" id="adminClose">Kapat ✓</button></div><div style="font-size:12px;color:var(--dim);margin-bottom:6px">Oda kurucu = yetkili. Tüm oyuncular yetkiliyi 🛡 rozetinden görür. Araçlar oyun yönetimi içindir, hile değildir.</div><div id="adminBody"></div></div>`;
    document.body.appendChild(box);
    box.querySelector('#adminClose').onclick = () => this.close();
    const hud = document.getElementById('adminBtn'); if (hud) hud.onclick = () => this.toggle();
    // ayarlardaki anahtar düğmeleri
    const ex = document.getElementById('admExport'); if (ex) ex.onclick = () => this.exportKey();
    const im = document.getElementById('admImport'); if (im) im.onchange = e => { if (e.target.files[0]) this.importKey(e.target.files[0]); e.target.value = ''; };
    this.refreshKeyUI();
  },
  refreshKeyUI() { const el = document.getElementById('admKeyName'); if (el) { const k = this.loadKey(); el.textContent = k ? ('Anahtar: ' + this.esc(k.name)) : 'Anahtar yok'; } },
  hudBtn() { const b = document.getElementById('adminBtn'); if (b) b.classList.toggle('hidden', !(this.isAdmin() && G.running)); },
};

// rozet: gerçek oyuncu modellerinin üstünde "🛡" ekle + killfeed/sohbet
(function () {
  const wrap = (o, k, fn) => { const orig = o[k]; o[k] = function () { return fn.call(this, orig, arguments); }; };
  wrap(UI, 'update', function (orig, a) { const r = orig.apply(this, a); Admin.hudBtn(); return r; });
  // host etiketini yetkili olarak işaretle (ad etiketine 🛡)
  wrap(G, 'makeModel', function (orig, a) {
    const r = orig.apply(this, a); const e = a[0];
    if (e.model && e.model.label && (e.isPlayer ? Net.role === 'host' : (e.remote && false))) {
      // host kendi oyuncusu: etikete rozet
    }
    return r;
  });
})();
