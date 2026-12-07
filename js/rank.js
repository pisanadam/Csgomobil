// Rütbe sistemi: gizli puan (Elo), 18 rütbe, 3 sıralama maçı, profil istatistikleri.
// Yalnızca Rekabetçi (Bomba) maçları rütbeyi etkiler. Rakip gücü: bot zorluğu + (çok oyunculuda) arkadaşların puanı.
'use strict';
const Rank = {
  KEY: 'taktikops_rank', PLACE: 3,
  NAMES: ['Gümüş I', 'Gümüş II', 'Gümüş III', 'Gümüş IV', 'Gümüş Elit', 'Gümüş Elit Usta', 'Altın Yıldız I', 'Altın Yıldız II', 'Altın Yıldız III', 'Altın Yıldız Usta',
    'Usta Muhafız I', 'Usta Muhafız II', 'Usta Muhafız Elit', 'Seçkin Usta Muhafız', 'Efsanevi Kartal', 'Efsanevi Kartal Ustası', 'Yüce Birinci Sınıf Usta', 'Küresel Elit'],
  TH: [0, 820, 890, 960, 1030, 1100, 1170, 1240, 1310, 1380, 1450, 1520, 1590, 1660, 1740, 1820, 1900, 1990],
  DIFF_R: { 0: 800, 0.5: 950, 1: 1100, 1.5: 1250, 2: 1450, 2.5: 1650, 3: 1900 },
  data: null,
  load() {
    try { this.data = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) {}
    if (!this.data) this.data = { rating: 1000, placed: 0, matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, hs: 0, mvp: 0, dmg: 0, rounds: 0, best: -1, hist: [] };
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) {} },
  idx(r) { let i = 0; for (let k = 0; k < this.TH.length; k++) if (r >= this.TH[k]) i = k; return i; },
  tier(i) { return i < 6 ? 0 : i < 10 ? 1 : i < 14 ? 2 : i < 16 ? 3 : i < 17 ? 4 : 5; },
  COL: ['#b9c4cf', '#e4ae39', '#5aa0ff', '#a675ff', '#ff8a3a', '#ff3b5c'],
  ICO: ['◆', '★', '✪', '🦅', '✸', '🌐'],
  myIdx() { return this.data.placed < this.PLACE ? -1 : this.idx(this.data.rating); },
  // küçük rozet (skor tablosu vb.)
  tag(i, title) {
    if (i < 0) return `<span class="rkTag" style="--c:#667" title="Sıralamasız">?</span>`;
    const t = this.tier(i);
    return `<span class="rkTag" style="--c:${this.COL[t]}" title="${title || this.NAMES[i]}">${this.ICO[t]}</span>`;
  },
  // büyük rozet (menü, maç sonu)
  badge(i) {
    if (i < 0) return `<div class="rkBig" style="--c:#667"><b>?</b><span>Sıralamasız</span></div>`;
    const t = this.tier(i), chev = '❯'.repeat(1 + (i % 4));
    return `<div class="rkBig" style="--c:${this.COL[t]}"><b>${this.ICO[t]}</b><span>${this.NAMES[i]}</span><small>${chev}</small></div>`;
  },
  // bir varlığın görünen rütbesi
  of(e) {
    if (!e) return -1;
    if (e.isPlayer) return this.myIdx();
    if (e.rk !== undefined && e.rk !== null) return e.rk;
    if (e.human || e.remote) return -1;
    // bot: zorluğuna göre (kimliğe bağlı küçük oynama)
    const ally = !G.ffa && G.player && e.group === G.player.group;
    const lv = ally ? S.botDiffAlly : S.botDifficulty;
    return this.idx((this.DIFF_R[lv] || 1100) + ((e.id * 37) % 140) - 70);
  },
  ratingOf(e) {
    if (e.isPlayer) return this.data.rating;
    if (e.rating) return e.rating;
    const ally = !G.ffa && G.player && e.group === G.player.group;
    return this.DIFF_R[ally ? S.botDiffAlly : S.botDifficulty] || 1100;
  },
  // ---------- maç sonu ----------
  onMatchEnd(a, b) {
    if (G.dm || G.aim || G.ffa || !G.player) return null;
    const me = G.player, D = this.data;
    const allies = G.entities.filter(e => e.team === me.team), foes = G.entities.filter(e => e.team !== me.team);
    if (!foes.length) return null;
    const avg = l => l.reduce((s, e) => s + this.ratingOf(e), 0) / Math.max(1, l.length);
    let my = avg(allies), opp = avg(foes);
    opp += (foes.length - allies.length) * 70;                         // sayıca az olmak zorlaştırır
    const E = 1 / (1 + Math.pow(10, (opp - my) / 400));
    const won = a > b, draw = a === b, Sv = won ? 1 : draw ? 0.5 : 0;
    const K = D.placed < this.PLACE ? 80 : 32;
    const st = me.stats, kd = (st.kills + 0.5 * st.assists) / Math.max(1, st.deaths);
    const perf = Math.max(-0.12, Math.min(0.15, (kd - 1) * 0.06 + (st.mvp || 0) * 0.015));
    let delta = Math.round(K * (Sv - E) + K * perf * 0.5 + (a - b) * 0.6);
    if (won) delta = Math.max(5, delta); else if (!draw) delta = Math.min(-3, delta);
    const before = D.rating, bi = this.myIdx();
    D.rating = Math.max(100, D.rating + delta);
    D.matches++; if (won) D.wins++; else if (draw) D.draws++; else D.losses++;
    D.kills += st.kills; D.deaths += st.deaths; D.hs += st.hs; D.mvp += st.mvp || 0; D.dmg += st.dmg; D.rounds += a + b;
    const placing = D.placed < this.PLACE; D.placed++;
    const ai = this.myIdx(); if (ai > D.best) D.best = ai;
    D.hist.unshift({ t: Date.now(), r: won ? 'G' : draw ? 'B' : 'M', s: `${a}-${b}`, d: delta, k: st.kills, dd: st.deaths, map: MAP.current }); D.hist = D.hist.slice(0, 15);
    this.save();
    return { before, after: D.rating, delta, bi, ai, placing, placedNow: D.placed === this.PLACE };
  },
  abandon() {
    const D = this.data; if (D.placed < this.PLACE) return;
    D.rating = Math.max(100, D.rating - 15); D.matches++; D.losses++; this.save();
    UI.toast('Rekabetçi maçı terk ettin: -15 puan', 3, 'warn');
  },
  progress() {
    const D = this.data, i = this.idx(D.rating), lo = this.TH[i], hi = this.TH[i + 1];
    return hi ? Math.max(0, Math.min(1, (D.rating - lo) / (hi - lo))) : 1;
  },
  // ---------- arayüz ----------
  paintMenu() {
    const el = document.getElementById('rankBar'); if (!el) return;
    const D = this.data, i = this.myIdx();
    const sub = D.placed < this.PLACE ? `Sıralama maçları: ${D.placed}/${this.PLACE} — Rekabetçi maç oyna` : `Puan ${D.rating} • sonraki rütbeye %${Math.round(this.progress() * 100)}`;
    el.innerHTML = `${this.badge(i)}<div class="rkInfo"><div class="rkBarO"><div class="rkBarI" style="width:${i < 0 ? D.placed / this.PLACE * 100 : this.progress() * 100}%"></div></div><small>${sub}</small></div><button class="btn sm" id="rkProf">📊 Profil</button>`;
    el.querySelector('#rkProf').onclick = () => this.profile();
  },
  profile() {
    const D = this.data, i = this.myIdx(), m = document.createElement('div'); m.className = 'rkModal';
    const hsP = D.kills ? Math.round(D.hs / D.kills * 100) : 0, kd = (D.kills / Math.max(1, D.deaths)).toFixed(2), wr = D.matches ? Math.round(D.wins / D.matches * 100) : 0;
    const adr = D.rounds ? Math.round(D.dmg / D.rounds) : 0;
    m.innerHTML = `<div class="box"><div class="row" style="justify-content:space-between"><b style="font-size:20px">📊 PROFİL & RÜTBE</b><button class="btn sm" id="rkX">Kapat</button></div>
      <div style="display:flex;gap:14px;align-items:center;margin:10px 0">${this.badge(i)}<div><div>Puan: <b>${D.placed < this.PLACE ? 'sıralama maçında' : D.rating}</b></div><div>En yüksek: <b>${D.best >= 0 ? this.NAMES[D.best] : '-'}</b></div></div></div>
      <div class="rkStats"><div><b>${D.matches}</b><small>Maç</small></div><div><b>${D.wins}/${D.draws}/${D.losses}</b><small>G/B/M</small></div><div><b>%${wr}</b><small>Kazanma</small></div><div><b>${kd}</b><small>Ö/K</small></div><div><b>%${hsP}</b><small>Kafa</small></div><div><b>${adr}</b><small>Ort. hasar/raunt</small></div><div><b>${D.mvp}</b><small>MVP</small></div><div><b>${D.kills}</b><small>Öldürme</small></div></div>
      <b style="display:block;margin-top:10px">Son maçlar</b><div class="rkHist">${D.hist.length ? D.hist.map(h => `<div class="${h.r}"><span>${h.r === 'G' ? 'Galibiyet' : h.r === 'B' ? 'Beraberlik' : 'Mağlubiyet'} ${h.s}</span><span>${h.k}/${h.dd}</span><span>${h.d > 0 ? '+' : ''}${h.d}</span></div>`).join('') : '<small>Henüz rekabetçi maç yok</small>'}</div>
      <b style="display:block;margin-top:10px">Rütbeler</b><div class="rkLadder">${this.NAMES.map((n, k) => `<div class="${k === i ? 'me' : ''}">${this.tag(k)} ${n}</div>`).join('')}</div>
      <div style="font-size:11px;color:var(--dim);margin-top:8px">Sadece Rekabetçi (Bomba) maçları rütbeyi etkiler. Zor botlara karşı kazanmak daha çok puan verir; bireysel performans (Ö/K, MVP) ve raunt farkı da etkiler. Maçı yarıda bırakmak -15 puan.</div></div>`;
    document.body.appendChild(m);
    m.querySelector('#rkX').onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove(); };
  },
  showResult(r) {
    const sub = document.getElementById('meSub'); if (!sub || !r) return;
    const up = r.ai > r.bi && !r.placing, down = r.ai < r.bi && !r.placing;
    let h = `<div class="rkRes">${this.badge(r.ai)}<div>`;
    if (r.placing && !r.placedNow) h += `<b>Sıralama maçı ${this.data.placed}/${this.PLACE}</b><small>Rütben ${this.PLACE} maç sonra belli olacak</small>`;
    else if (r.placedNow) h += `<b style="color:#ffd23a">RÜTBEN BELLİ OLDU: ${this.NAMES[r.ai]}</b><small>Puan ${r.after}</small>`;
    else h += `<b style="color:${r.delta >= 0 ? 'var(--ok)' : 'var(--danger)'}">${r.delta >= 0 ? '+' : ''}${r.delta} puan</b><small>${r.before} → ${r.after}${up ? ' • ⬆ RÜTBE ATLADIN!' : down ? ' • ⬇ rütben düştü' : ''}</small>`;
    h += '</div></div>';
    sub.insertAdjacentHTML('afterend', `<div id="rkResBox">${h}</div>`);
    if (up || r.placedNow) { try { Audio3.ui(1200); setTimeout(() => Audio3.ui(1600), 140); setTimeout(() => Audio3.ui(2000), 280); } catch (e) {} }
  },
  init() {
    this.load();
    const st = document.createElement('style'); st.textContent = `
.rkTag{display:inline-block;min-width:16px;padding:0 3px;margin-right:4px;border-radius:4px;background:color-mix(in srgb,var(--c) 25%,transparent);border:1px solid var(--c);color:var(--c);font-size:10px;line-height:15px;text-align:center;vertical-align:middle}
.rkBig{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:92px;padding:6px 8px;border-radius:10px;border:2px solid var(--c);background:linear-gradient(180deg,color-mix(in srgb,var(--c) 30%,#111),#0d1015);color:var(--c);text-align:center}
.rkBig b{font-size:26px;line-height:1}.rkBig span{font-size:11px;font-weight:800;color:#fff;margin-top:2px}.rkBig small{font-size:10px;letter-spacing:-1px}
#rankBar{display:flex;gap:12px;align-items:center;margin:8px 0 4px;flex-wrap:wrap}#rankBar .rkInfo{flex:1;min-width:160px}
.rkBarO{height:8px;border-radius:4px;background:#222;overflow:hidden}.rkBarI{height:100%;background:linear-gradient(90deg,#e4ae39,#ffd23a)}
#rankBar small{color:var(--dim);font-size:12px}
.rkRes{display:flex;gap:12px;align-items:center;justify-content:center;margin:8px 0}.rkRes>div:last-child{display:flex;flex-direction:column;text-align:left}.rkRes small{color:var(--dim)}
.rkModal{position:fixed;inset:0;z-index:57;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center}
.rkModal .box{background:#141821;border:2px solid #444;border-radius:12px;padding:14px;width:min(620px,95vw);max-height:90vh;overflow:auto}
.rkStats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.rkStats div{background:#1b212b;border-radius:8px;padding:6px;text-align:center}.rkStats b{display:block;font-size:16px}.rkStats small{color:var(--dim);font-size:11px}
.rkHist div{display:flex;justify-content:space-between;padding:4px 6px;border-left:4px solid #555;margin:3px 0;background:#181d25;font-size:12px}.rkHist .G{border-color:#3c3}.rkHist .M{border-color:#d33}.rkHist .B{border-color:#cc3}
.rkLadder{display:grid;grid-template-columns:repeat(2,1fr);gap:2px;font-size:12px}.rkLadder .me{color:#ffd23a;font-weight:800}`;
    document.head.appendChild(st);
    const t = document.querySelector('#mainMenu .title');
    if (t && !document.getElementById('rankBar')) { const d = document.createElement('div'); d.id = 'rankBar'; const sub = t.parentNode.querySelector('.sub'); (sub || t).after(d); }
    this.paintMenu();
  },
};
// ---------- oyuna bağlama ----------
(function () {
  const wrap = (o, k, fn) => { const orig = o[k]; o[k] = function () { return fn.call(this, orig, arguments); }; };
  wrap(UI, 'matchEnd', function (orig, a) {
    const old = document.getElementById('rkResBox'); if (old) old.remove();
    const r = orig.apply(this, a);
    if (!G.aim) { const res = Rank.onMatchEnd(a[0], a[1]); Rank.showResult(res); Rank.paintMenu(); }
    return r;
  });
  wrap(UI, 'quit', function (orig, a) {
    if (G.running && !G.matchOver && !G.dm && !G.aim && G.round && G.round.num >= 2 && !Net.kicked) Rank.abandon();
    const r = orig.apply(this, a); Rank.paintMenu(); return r;
  });
  wrap(UI, 'scoreTable', function (orig, a) {
    let h = orig.apply(this, a);
    // satır adlarının önüne rütbe rozeti
    for (const e of G.entities) {
      const nm = (e.isPlayer ? '★ ' : '') + e.name;
      h = h.split(`<td style="text-align:left">${nm}`).join(`<td style="text-align:left">${Rank.tag(Rank.of(e))}${nm}`);
      h = h.split(`<td>${nm}`).join(`<td>${Rank.tag(Rank.of(e))}${nm}`);
    }
    return h;
  });
})();
