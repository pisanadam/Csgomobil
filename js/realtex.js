// Gerçekçi yüzeyler: her malzeme için renk + kabartma (normal) + pürüzlülük piksel piksel üretilir (harici görsel yok)
//  - Grafik Düşük : ışık/kabartma dokuya "pişirilir", ucuz Lambert malzeme
//  - Orta / Yüksek: MeshStandard + normal harita; Yüksek'te 1024 px doku ve çevre yansıması
'use strict';
const RealTex = (function () {
  const Q = () => (typeof S !== 'undefined' ? S.graphics : 1);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  // her girdi ayrı ayrı karıştırılır (yoksa ardışık sayılar çizgi hâlinde dizilir)
  function hash(a, b, c) { let h = 0x9e3779b9 | 0; h = Math.imul(h ^ (a | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h ^ (b | 0), 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h ^ ((c || 0) | 0), 0x27d4eb2f); h ^= h >>> 13; h = Math.imul(h, 0x165667b1); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

  // ---------- döşenebilir gürültü alanları (önbellekli) ----------
  const fields = new Map();
  function octave(out, N, cx, cy, seed, amp) {
    const gx = new Int32Array(N), gx1 = new Int32Array(N), fx = new Float32Array(N);
    for (let x = 0; x < N; x++) { const u = x / N * cx, i = Math.floor(u), f = u - i; gx[x] = i % cx; gx1[x] = (i + 1) % cx; fx[x] = f * f * (3 - 2 * f); }
    const g = new Float32Array(cx * cy); for (let i = 0; i < g.length; i++) g[i] = hash(i, seed, 7);
    for (let y = 0; y < N; y++) {
      const v = y / N * cy, j = Math.floor(v), f0 = v - j, f = f0 * f0 * (3 - 2 * f0), a = (j % cy) * cx, b = ((j + 1) % cy) * cx, o = y * N;
      for (let x = 0; x < N; x++) {
        const i0 = gx[x], i1 = gx1[x], t = fx[x];
        const p = g[a + i0] + (g[a + i1] - g[a + i0]) * t, q = g[b + i0] + (g[b + i1] - g[b + i0]) * t;
        out[o + x] += (p + (q - p) * f) * amp;
      }
    }
  }
  // cx, cy: ilk oktavdaki hücre sayısı (farklı verilirse uzamış desen: akıntı, ahşap damarı)
  function fbm(N, cx, cy, oct, seed, gain) {
    const k = [N, cx, cy, oct, seed, gain].join(); if (fields.has(k)) return fields.get(k);
    const o = new Float32Array(N * N); let a = 1, tot = 0; gain = gain || 0.5;
    for (let i = 0; i < oct; i++) { const nx = cx << i, ny = cy << i; if (nx > N || ny > N) break; octave(o, N, nx, ny, seed * 31 + i, a); tot += a; a *= gain; }
    // 0..1 aralığına yay (ortalama ~0.5)
    let lo = 1e9, hi = -1e9; for (let i = 0; i < o.length; i++) { o[i] /= tot; if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; }
    const s = 1 / (hi - lo); for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) * s;
    fields.set(k, o); return o;
  }

  // ---------- yüzey tamponu ----------
  function surf(N, base, rough) {
    const n = N * N, s = { N, H: new Float32Array(n), R: new Float32Array(n), G: new Float32Array(n), B: new Float32Array(n), A: new Float32Array(n).fill(rough === undefined ? 0.9 : rough) };
    if (base) { s.R.fill(base[0]); s.G.fill(base[1]); s.B.fill(base[2]); }
    return s;
  }
  const mul = (s, i, k) => { s.R[i] *= k; s.G[i] *= k; s.B[i] *= k; };
  const lerpC = (s, i, c, t) => { s.R[i] += (c[0] - s.R[i]) * t; s.G[i] += (c[1] - s.G[i]) * t; s.B[i] += (c[2] - s.B[i]) * t; };
  // taş/çakıl serp
  function pebbles(s, count, r0, r1, seed, cols, hs) {
    const N = s.N;
    for (let k = 0; k < count; k++) {
      const cx = hash(k, seed, 1) * N, cy = hash(k, seed, 2) * N, q = hash(k, seed, 3), r = r0 + (r1 - r0) * q * q * q, e = 0.65 + hash(k, seed, 4) * 0.35, an = hash(k, seed, 5) * 3.14, ca = Math.cos(an), sa = Math.sin(an);
      const c = cols[Math.floor(hash(k, seed, 6) * cols.length)], t = 0.8 + hash(k, seed, 8) * 0.4, R = Math.ceil(r) + 1;
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const a = (x * ca + y * sa) / r, b = (-x * sa + y * ca) / (r * e), d = a * a + b * b, i = ((Math.floor(cy) + y + N) % N) * N + (Math.floor(cx) + x + N) % N;
        if (d < 1) { const h = Math.sqrt(1 - d); s.H[i] += h * hs * r; const m = sm(0, 0.35, h); s.R[i] = mix(s.R[i], c[0] * t, m); s.G[i] = mix(s.G[i], c[1] * t, m); s.B[i] = mix(s.B[i], c[2] * t, m); }
        else if (d < 1.7) mul(s, i, 0.8 + 0.2 * (d - 1) / 0.7);
      }
    }
  }
  // örgü (taş blok, tuğla, plaka): her pikselin blok kimliği ve kenara uzaklığı
  function courses(N, rows, wMin, wMax, seed, warp, warpAmt) {
    const id = new Int32Array(N * N), ed = new Float32Array(N * N), bh = N / rows, J = [];
    for (let r = 0; r < rows; r++) {
      const w = []; let t = 0;
      if (wMin === wMax) { const n = Math.round(rows / wMin); for (let i = 0; i < n; i++) w.push(1); t = n; }
      else while (t < rows) { const q = wMin + hash(r, w.length, seed) * (wMax - wMin); w.push(q); t += q; }
      const off = wMin === wMax ? (r % 2 ? 0.5 / w.length : 0) * N : hash(r, 99, seed) * N, row = { i: new Int16Array(N), d: new Float32Array(N) };
      let x0 = 0; w.forEach((q, k) => { const x1 = x0 + q / t * N; for (let x = Math.ceil(x0); x < x1; x++) { const xx = Math.floor(x + off) % N; row.i[xx] = k; row.d[xx] = Math.min(x - x0, x1 - x); } x0 = x1; });
      J.push(row);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, k = warp ? (warp[i] - 0.5) * warpAmt : 0, k2 = warp ? (warp[(i + N * 37 + 91) % (N * N)] - 0.5) * warpAmt : 0;
      const yy = (y + k + N) % N, xx = Math.floor(x + k2 + N) % N, r = Math.min(rows - 1, Math.floor(yy / bh)), fy = yy - r * bh;
      id[i] = r * 64 + J[r].i[xx]; ed[i] = Math.min(fy, bh - fy, J[r].d[xx]);
    }
    return { id, ed };
  }
  function cracks(s, seed, dens, depth, w) {
    const N = s.N, a = fbm(N, 4, 4, 5, seed, 0.55), b = fbm(N, 3, 3, 3, seed + 5);
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - 0.5), m = sm(1 - dens, 1 - dens + 0.12, b[i]); if (d < w && m > 0) { const t = (1 - d / w) * m; s.H[i] -= t * depth; mul(s, i, 1 - 0.55 * t); } }
  }

  // ---------- yüzeyler ----------
  const P = {
    // kumtaşı blok duvar
    blocks(N, o) {
      const s = surf(N, null, 0.92), base = hex(o.base), mort = hex(o.mortar), n = fbm(N, 6, 6, 6, o.seed), f = fbm(N, 32, 32, 4, o.seed + 2, 0.6), st = fbm(N, 3, 3, 4, o.seed + 3), dr = fbm(N, 24, 3, 4, o.seed + 4), px = N / 512;
      const { id, ed } = courses(N, o.rows, o.wMin, o.wMax, o.seed, f, 5 * px);
      for (let i = 0; i < n.length; i++) {
        const t = hash(id[i], o.seed, 3), t2 = hash(id[i], o.seed, 4), e = ed[i] / px - 1.2, chip = sm(0.62, 0.8, n[(i * 7 + id[i] * 331) % n.length]) * sm(16, 3, e);
        const h = sm(0, o.bevel || 5, e - chip * 7);
        s.H[i] = h * (5 + t2 * 2.2) + (f[i] - 0.5) * 2.6 * h + (n[i] - 0.5) * 2.4 - chip * 1.5;
        const k = (0.8 + 0.36 * t) * (0.82 + 0.34 * n[i]) * (0.9 + 0.2 * f[i]);
        s.R[i] = base[0] * k * (1 + (t2 - 0.5) * 0.06); s.G[i] = base[1] * k; s.B[i] = base[2] * k * (1 - (t2 - 0.5) * 0.1);
        lerpC(s, i, mort, (1 - h) * 0.75); mul(s, i, 1 - 0.13 * sm(0.45, 0.9, st[i]) * (0.5 + dr[i])); if (chip > 0.3) mul(s, i, 1.1);
      }
      if (o.crack !== 0) cracks(s, o.seed + 8, 0.35, 3, 0.006);
      return s;
    },
    // sıva: yer yer dökülmüş, altından tuğla görünür
    plaster(N, o) {
      const s = surf(N, null, 0.93), base = hex(o.base), brick = hex(o.brick || 0x9a5a3e), mort = hex(0x9c8f7c), px = N / 1024;      // bu doku 8 m'yi kaplar (tekrar daha az görünür)
      const n = fbm(N, 6, 6, 6, o.seed), f = fbm(N, 80, 80, 3, o.seed + 1, 0.6), m = fbm(N, 5, 5, 6, o.seed + 2, 0.52), dr = fbm(N, 80, 4, 4, o.seed + 3), sw = fbm(N, 20, 52, 3, o.seed + 6);
      const { id, ed } = courses(N, 40, 2, 2, o.seed, f, 4 * px), th = o.bare === undefined ? 0.7 : o.bare;
      for (let i = 0; i < n.length; i++) {
        const k = (0.84 + 0.28 * n[i]) * (0.95 + 0.1 * f[i]) * (1 - 0.24 * sm(0.55, 0.95, dr[i]) * n[i]), a = sm(th, th + 0.012, m[i]);
        const pr = base[0] * k, pg = base[1] * k * (1 - 0.03 * dr[i]), pb = base[2] * k * (1 - 0.07 * dr[i]);
        if (a <= 0) { s.R[i] = pr; s.G[i] = pg; s.B[i] = pb; s.H[i] = 9 + (sw[i] - 0.5) * 2.2 + (f[i] - 0.5) * 0.9; const nr = sm(th - 0.05, th, m[i]); mul(s, i, 1 - 0.12 * nr); }
        else {
          const h = sm(0.6, 3.5, ed[i] / px), t = hash(id[i], o.seed, 9), kb = (0.7 + 0.5 * t) * (0.8 + 0.4 * f[i]);
          const br = mix(mort[0], brick[0] * kb, h), bg = mix(mort[1], brick[1] * kb, h), bb = mix(mort[2], brick[2] * kb, h);
          s.R[i] = mix(pr, br, a); s.G[i] = mix(pg, bg, a); s.B[i] = mix(pb, bb, a); s.H[i] = mix(9, 1 + h * 3 + f[i], a);
        }
      }
      cracks(s, o.seed + 8, 0.5, 2.5, 0.0045);
      return s;
    },
    brick(N, o) {
      const s = surf(N, null, 0.9), base = hex(o.base), mort = hex(o.mortar || 0xa59a8a), px = N / 512, f = fbm(N, 36, 36, 4, o.seed, 0.6), n = fbm(N, 4, 4, 5, o.seed + 1), dr = fbm(N, 28, 2, 4, o.seed + 4);
      const { id, ed } = courses(N, 32, 2, 2, o.seed, f, 3 * px);
      for (let i = 0; i < f.length; i++) {
        const h = sm(0.5, 2.6, ed[i] / px + (f[i] - 0.5)), t = hash(id[i], o.seed, 1), t2 = hash(id[i], o.seed, 2), k = (0.62 + 0.55 * t) * (0.82 + 0.36 * f[i]);
        s.R[i] = base[0] * k * (1 + (t2 - 0.5) * 0.16); s.G[i] = base[1] * k; s.B[i] = base[2] * k * (1 + (t2 - 0.5) * 0.2);
        lerpC(s, i, mort, (1 - h) * 0.85); s.H[i] = h * (2.6 + t2 * 1.2) + (f[i] - 0.5) * 1.4; mul(s, i, (0.86 + 0.26 * n[i]) * (1 - 0.22 * sm(0.55, 0.95, dr[i])));
      }
      return s;
    },
    sand(N, o) {
      const s = surf(N, null, 0.97), base = hex(o.base), dark = hex(o.dark), n = fbm(N, 4, 4, 6, o.seed), w = fbm(N, 3, 3, 3, o.seed + 1), g = fbm(N, 128, 128, 2, o.seed + 2, 0.8), px = N / 512;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, rp = Math.sin((y / N * 26 + w[i] * 5) * 6.2832) * sm(0.35, 0.75, n[i]);
        s.H[i] = n[i] * 9 + rp * (o.ripple === undefined ? 0.55 : o.ripple) + (g[i] - 0.5) * 1.1;
        const k = (0.86 + 0.22 * n[i]) * (0.9 + 0.2 * g[i]) * (1 + rp * 0.03), t = sm(0.62, 0.25, w[i]) * 0.55;
        s.R[i] = mix(base[0], dark[0], t) * k; s.G[i] = mix(base[1], dark[1], t) * k; s.B[i] = mix(base[2], dark[2], t) * k;
      }
      pebbles(s, o.stones === undefined ? 420 : o.stones, 1 * px, 5.5 * px, o.seed, (o.cols || [0x9a8462, 0x7c6a50, 0xb8a27c, 0x6f6252]).map(hex), 0.75);
      return s;
    },
    // taş döşeme
    paving(N, o) {
      const s = surf(N, null, 0.8), base = hex(o.base), fill = hex(o.fill), px = N / 512, n = fbm(N, 5, 5, 6, o.seed), f = fbm(N, 40, 40, 3, o.seed + 1, 0.6), m = fbm(N, 3, 3, 4, o.seed + 2);
      const { id, ed } = courses(N, o.rows, o.wMin || 1, o.wMax || 1.9, o.seed, f, (o.warp || 4) * px);
      for (let i = 0; i < n.length; i++) {
        const t = hash(id[i], o.seed, 1), t2 = hash(id[i], o.seed, 2), e = ed[i] / px - 1.5, h = sm(0, 5, e), k = (0.78 + 0.36 * t) * (0.84 + 0.32 * n[i]) * (0.93 + 0.14 * f[i]);
        s.R[i] = base[0] * k * (1 + (t2 - 0.5) * 0.08); s.G[i] = base[1] * k; s.B[i] = base[2] * k * (1 - (t2 - 0.5) * 0.08);
        const du = sm(0.55, 0.8, m[i]) * 0.55; lerpC(s, i, fill, Math.max((1 - h) * 0.85, du)); s.A[i] = mix(0.72 + 0.2 * n[i], 0.96, Math.max(1 - h, du));
        s.H[i] = h * (3.6 + t2 * 1.8) + (n[i] - 0.5) * 2 * h + (f[i] - 0.5) * 0.7;
      }
      cracks(s, o.seed + 8, 0.45, 2.2, 0.005); pebbles(s, 90, px, 3 * px, o.seed + 1, [fill, base], 0.6);
      return s;
    },
    concrete(N, o) {
      const s = surf(N, null, 0.88), base = hex(o.base), n = fbm(N, 4, 4, 7, o.seed), f = fbm(N, 64, 64, 3, o.seed + 1, 0.7), dr = fbm(N, 26, 2, 4, o.seed + 2), m = fbm(N, 2, 2, 5, o.seed + 3), px = N / 512, c = o.seam ? N / o.seam : 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, k = (0.78 + 0.4 * n[i]) * (0.94 + 0.12 * f[i]) * (o.floor ? 1 : 1 - 0.3 * sm(0.55, 0.95, dr[i])) * (1 - 0.2 * sm(0.6, 0.85, m[i]));
        s.R[i] = base[0] * k; s.G[i] = base[1] * k; s.B[i] = base[2] * k; s.H[i] = 5 + (n[i] - 0.5) * 3 + (f[i] - 0.5) * 1.1;
        if (c) { const dx = Math.min(x % c, c - x % c), dy = Math.min(y % c, c - y % c), d = Math.min(dx, dy) / px, h = sm(0.8, 3, d); s.H[i] -= (1 - h) * 4; mul(s, i, 0.55 + 0.45 * h); }
        if (o.wet) s.A[i] = mix(0.9, 0.32, sm(0.55, 0.72, m[i]));
      }
      for (let k = 0; k < 160; k++) { const cx = Math.floor(hash(k, o.seed, 1) * N), cy = Math.floor(hash(k, o.seed, 2) * N), r = (0.7 + hash(k, o.seed, 3) * 1.8) * px, R = Math.ceil(r); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y < r * r) { const i = ((cy + y + N) % N) * N + (cx + x + N) % N; s.H[i] -= 2; mul(s, i, 0.7); } }   // hava kabarcıkları
      cracks(s, o.seed + 8, 0.5, 3, 0.005);
      return s;
    },
    // ahşap: yatay tahtalar (u = damar yönü)
    wood(N, o) {
      const s = surf(N, null, 0.78), a = hex(o.light), b = hex(o.dark), g = fbm(N, 2, 48, 4, o.seed, 0.62), f = fbm(N, 4, 160, 2, o.seed + 1, 0.7), n = fbm(N, 3, 3, 5, o.seed + 2), bh = N / o.planks, px = N / 512;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, p = Math.floor(y / bh), fy = y - p * bh, d = Math.min(fy, bh - fy) / px, sh = Math.floor(hash(p, o.seed, 1) * N), j = y * N + (x + sh) % N, t = hash(p, o.seed, 2);
        const ring = Math.abs(((g[j] * 7 + (fy / bh) * 1.6) % 1) - 0.5) * 2, w = clamp(ring * 0.55 + f[j] * 0.5, 0, 1), h = sm(0.4, 3, d), k = (0.76 + 0.4 * t) * (0.82 + 0.3 * n[i]);
        s.R[i] = mix(b[0], a[0], w) * k; s.G[i] = mix(b[1], a[1], w) * k; s.B[i] = mix(b[2], a[2], w) * k; mul(s, i, 0.35 + 0.65 * h);
        s.H[i] = h * 3.5 + w * 1.3 + t * 0.8; s.A[i] = 0.68 + 0.22 * (1 - w);
      }
      return s;
    },
    // oluklu sac: boya + pas
    sheet(N, o) {
      const s = surf(N, null, 0.5), base = hex(o.base), rust = hex(0x6b3a1e), rust2 = hex(0x3d2416), n = fbm(N, 4, 4, 7, o.seed, 0.56), dr = fbm(N, 48, 3, 4, o.seed + 1), f = fbm(N, 64, 64, 3, o.seed + 2), px = N / 512, W = N / (o.ribs || 14);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, u = (x % W) / W, tr = sm(0.06, 0.2, u) * sm(0.62, 0.48, u), r = sm(0.6, 0.74, n[i] * 0.72 + dr[i] * 0.34), k = (0.88 + 0.2 * n[i]) * (0.96 + 0.08 * f[i]);
        s.H[i] = tr * W * 0.16 / px * 1.2 + (f[i] - 0.5) * (0.3 + r * 2) - r * 0.8; s.R[i] = base[0] * k; s.G[i] = base[1] * k; s.B[i] = base[2] * k;
        lerpC(s, i, f[i] > 0.5 ? rust : rust2, r * 0.9); mul(s, i, 1 - 0.18 * sm(0.5, 0.9, dr[i])); s.A[i] = mix(0.42 + 0.2 * n[i], 0.95, r);
      }
      return s;
    },
    snow(N, o) {
      const s = surf(N, null, 0.85), a = hex(o.base), b = hex(o.shade), n = fbm(N, 3, 3, 6, o.seed, 0.45), g = fbm(N, 128, 128, 2, o.seed + 1, 0.8), w = fbm(N, 5, 9, 4, o.seed + 2);
      for (let i = 0; i < n.length; i++) { const t = clamp(n[i] * 0.7 + w[i] * 0.4, 0, 1), k = 0.96 + 0.06 * g[i]; s.R[i] = mix(b[0], a[0], t) * k; s.G[i] = mix(b[1], a[1], t) * k; s.B[i] = mix(b[2], a[2], t) * k; s.H[i] = n[i] * 13 + w[i] * 5 + g[i] * 0.8; s.A[i] = 0.8 - 0.25 * sm(0.9, 1, g[i]); }
      if (o.dirt) { const m = fbm(N, 2, 2, 5, o.seed + 5), d = hex(o.dirt); for (let i = 0; i < n.length; i++) { const t = sm(0.62, 0.78, m[i]); lerpC(s, i, d, t * 0.8); s.H[i] -= t * 3; } }
      return s;
    },
    roof(N, o) {
      const s = surf(N, null, 0.85), base = hex(o.base), n = fbm(N, 4, 4, 5, o.seed), f = fbm(N, 48, 48, 3, o.seed + 1), c = N / 12, r = N / 10;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, u = (x % c) / c, v = (y % r) / r, t = hash(Math.floor(x / c), Math.floor(y / r), o.seed), h = Math.sin(u * Math.PI) * 9 + (1 - v) * 5, k = (0.7 + 0.45 * t) * (0.8 + 0.3 * n[i]) * (0.6 + 0.4 * sm(0, 0.12, v)); s.R[i] = base[0] * k; s.G[i] = base[1] * k; s.B[i] = base[2] * k; s.H[i] = h + f[i] * 1.2; }
      return s;
    },
  };

  // ---------- tampon -> doku ----------
  function tex(data, N, srgb) {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Q() >= 2 ? 8 : 4;
    if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t;
  }
  function build(kind, o) {
    const q = Q(), N = (q >= 2 && !o.small) || (q >= 1 && kind === 'plaster') ? 1024 : 512, s = P[kind](N, o), n = N * N, hs = (o.str || 1) * (N / 512) * 0.42;
    const alb = new Uint8Array(n * 4), nor = q >= 1 ? new Uint8Array(n * 4) : null; let avg = 0;
    // alçak bölgelere kir/gölge (kavite)
    for (let y = 0; y < N; y++) {
      const ym = ((y - 1 + N) % N) * N, yp = ((y + 1) % N) * N, y0 = y * N, ym4 = ((y - 5 + N) % N) * N, yp4 = ((y + 5) % N) * N;
      for (let x = 0; x < N; x++) {
        const i = y0 + x, xm = (x - 1 + N) % N, xp = (x + 1) % N, h = s.H[i];
        const dx = (s.H[y0 + xm] - s.H[y0 + xp]) * hs, dy = (s.H[ym + x] - s.H[yp + x]) * hs, l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const cav = (s.H[ym4 + x] + s.H[yp4 + x] + s.H[y0 + (x - 5 + N) % N] + s.H[y0 + (x + 5) % N]) * 0.25 - h; let k = 1 - clamp(cav * 0.055, -0.1, 0.4);
        if (!nor) k *= clamp(0.55 + 0.45 * ((dx * 0.35 + dy * 0.6 + 0.75) * l) / 0.75, 0.45, 1.35);     // düşük kalite: ışığı dokuya pişir
        const j = i * 4, r = clamp(s.R[i] * k, 0, 1), g = clamp(s.G[i] * k, 0, 1), b = clamp(s.B[i] * k, 0, 1);
        alb[j] = r * 255; alb[j + 1] = g * 255; alb[j + 2] = b * 255; alb[j + 3] = nor ? clamp(s.A[i], 0.05, 1) * 255 : 255; avg += r * r * 0.3 + g * g * 0.5 + b * b * 0.2;
        if (nor) { nor[j] = (dx * l * 0.5 + 0.5) * 255; nor[j + 1] = (dy * l * 0.5 + 0.5) * 255; nor[j + 2] = (l * 0.5 + 0.5) * 255; nor[j + 3] = 255; }
      }
    }
    return { map: tex(alb, N, true), normalMap: nor ? tex(nor, N, false) : null, avg: avg / n };
  }

  // ---------- malzemeler ----------
  const envMats = new Set(); let envTex = null;
  function regEnv(m, k) { m.envMapIntensity = k === undefined ? 1 : k; m.envMap = envTex; envMats.add(m); return m; }
  function forget(m) { envMats.delete(m); }
  function setEnv(t) { envTex = t; for (const m of envMats) { if (!m.envMap !== !t) m.needsUpdate = true; m.envMap = t; } if (typeof Skins !== 'undefined') for (const k in Skins.mats) { const m = Skins.mats[k]; if (m.isMeshStandardMaterial) { if (!m.envMap !== !t) m.needsUpdate = true; m.envMap = t; } } }
  // dokunun alfa kanalı pürüzlülüktür; uzaktan tekrar deseni görünmesin diye aynı doku çok büyük ölçekte ikinci kez karıştırılır
  function patch(m, avg) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uAvg = { value: Math.sqrt(avg) };
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uAvg;\nvoid main() {')
        .replace('#include <map_fragment>', `vec4 tx = texture2D( map, vUv ); float rTex = tx.a; tx = mapTexelToLinear( tx );
          vec3 mc = texture2D( map, vUv * 0.137 + 0.31, 1.0 ).rgb; float ml = clamp( dot( mc, vec3( 0.34 ) ) / uAvg, 0.55, 1.5 );
          diffuseColor.rgb *= tx.rgb * mix( 1.0, ml, 0.55 );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rTex;')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= clamp( vColor.g * vColor.g, 0.0, 1.0 );');   // karanlık köşe/tünel gökyüzünü yansıtmasın
    };
    m.customProgramCacheKey = () => 'realsurf';
    return m;
  }
  function material(kind, o) {
    const t = build(kind, o), q = Q();
    if (q < 1) return new THREE.MeshLambertMaterial({ map: t.map, vertexColors: true });
    const m = patch(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, vertexColors: true, roughness: o.rough || 1, metalness: o.metal || 0 }), t.avg);
    const ns = o.nScale || 1; m.normalScale.set(ns, ns);
    if (q >= 2 || o.metal) regEnv(m, q >= 2 ? 0.55 : 0.9);
    return m;
  }
  // desensiz, köşe renkli malzeme (dekor)
  function plain(o) {
    const q = Q(), p = Object.assign({ vertexColors: true }, o.extra || {});
    if (q < 1) return new THREE.MeshLambertMaterial(p);
    const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: o.rough === undefined ? 0.75 : o.rough, metalness: o.metal || 0 }, p));
    if (q >= 2 || o.metal || o.rough < 0.4) regEnv(m, o.env === undefined ? 0.7 : o.env);
    return m;
  }

  // ---------- gökyüzü: bulutlar, güneş, ufuk pusu ----------
  function sky(o, sun) {
    const W = Q() >= 1 ? 1024 : 512, Hh = W / 2, N = 512, c1 = fbm(N, 3, 3, 7, o.seed, 0.55), c2 = fbm(N, 5, 5, 6, o.seed + 3, 0.5), d = new Uint8Array(W * Hh * 4);
    const top = hex(o.top), mid = hex(o.mid), hor = hex(o.hor), gr = hex(o.ground), cl = hex(o.cloud || 0xffffff), cs = hex(o.cloudShade || 0x9aa7b8), sl = Math.hypot(sun.x, sun.y, sun.z), sx = sun.x / sl, sy = sun.y / sl, sz = sun.z / sl;
    const smp = (f, u, v) => { u = ((u % 1) + 1) % 1 * N; v = ((v % 1) + 1) % 1 * N; const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, x1 = (x0 + 1) % N, y1 = (y0 + 1) % N; return mix(mix(f[y0 % N * N + x0 % N], f[y0 % N * N + x1], fx), mix(f[y1 * N + x0 % N], f[y1 * N + x1], fx), fy); };
    for (let y = 0; y < Hh; y++) {
      const v = (y + 0.5) / Hh, th = (1 - v) * Math.PI, Y = Math.cos(th), sT = Math.sin(th);       // satır 0 = alt
      for (let x = 0; x < W; x++) {
        const ph = (x + 0.5) / W * Math.PI * 2, X = -Math.cos(ph) * sT, Z = Math.sin(ph) * sT, j = (y * W + x) * 4; let r, g, b;
        if (Y <= 0) { const t = sm(0, -0.12, Y); r = mix(hor[0], gr[0], t); g = mix(hor[1], gr[1], t); b = mix(hor[2], gr[2], t); }
        else {
          const t = Math.pow(Y, 0.55), a = sm(0, 0.42, t), e = sm(0.4, 1, t); r = mix(mix(hor[0], mid[0], a), top[0], e); g = mix(mix(hor[1], mid[1], a), top[1], e); b = mix(mix(hor[2], mid[2], a), top[2], e);
          const sd = Math.max(0, X * sx + Y * sy + Z * sz), gl = Math.pow(sd, 260) * 0.9 + Math.pow(sd, 12) * 0.2 * (o.glow === undefined ? 1 : o.glow);
          const k = 1 / (Y + 0.12), u = X * k * 0.115 + 0.2, w = Z * k * 0.115 + 0.4, n = smp(c1, u, w), n2 = smp(c2, u * 2.3, w * 2.3), den = n * 0.72 + n2 * 0.28, cov = o.cover;
          let ca = sm(cov, cov + o.soft, den) * sm(0.015, 0.2, Y);
          const lit = clamp(0.5 + (smp(c1, u, w) - smp(c1, u + sx * 0.012, w + sz * 0.012)) * 7 + sd * 0.25, 0, 1);
          r += gl; g += gl * 0.95; b += gl * 0.82; ca *= o.op || 0.92;
          r = mix(r, mix(cs[0], cl[0], lit) + gl * 0.3, ca); g = mix(g, mix(cs[1], cl[1], lit) + gl * 0.28, ca); b = mix(b, mix(cs[2], cl[2], lit) + gl * 0.24, ca);
          if (o.disc !== false && sd > 0.99965) { const q = sm(0.99965, 0.9999, sd) * (1 - ca * 0.8); r = mix(r, 1, q); g = mix(g, 1, q); b = mix(b, 0.96, q); }
        }
        d[j] = clamp(r, 0, 1) * 255; d[j + 1] = clamp(g, 0, 1) * 255; d[j + 2] = clamp(b, 0, 1) * 255; d[j + 3] = 255;
      }
    }
    const t = new THREE.DataTexture(d, W, Hh, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t;
  }
  // gökyüzünden yansıma haritası (metal, cam, silahlar için)
  const envCache = {};
  function makeEnv(renderer, key, skyTex, sun, ground) {
    if (envCache[key]) return envCache[key];
    const sc = new THREE.Scene(), a = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })); sc.add(a);
    const l = Math.hypot(sun.x, sun.y, sun.z), sp = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 27, 22) })); sp.position.set(sun.x / l * 42, sun.y / l * 42, sun.z / l * 42); sc.add(sp);
    // çevredeki duvarların kabaca yansıması: metal yüzeyde koyu/açık bantlar oluşturur
    const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(ground).convertSRGBToLinear().multiplyScalar(0.75), side: THREE.DoubleSide }), gd = new THREE.Mesh(new THREE.CircleGeometry(48, 24), gm); gd.rotation.x = -Math.PI / 2; gd.position.y = -4; sc.add(gd);
    const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(ground).convertSRGBToLinear().multiplyScalar(0.28) }); for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(13 + (i % 3) * 6, 9 + (i % 2) * 7, 2), wm), an = i * 1.05 + 0.3; w.position.set(Math.cos(an) * 26, 1, Math.sin(an) * 26); w.lookAt(0, 1, 0); sc.add(w); }
    const pm = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping, ac = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
    const rt = pm.fromScene(sc, 0.02, 0.1, 100); renderer.toneMapping = tm; renderer.autoClear = ac; pm.dispose();
    return (envCache[key] = rt.texture);
  }
  function freeFields() { fields.clear(); }
  return { material, plain, sky, makeEnv, setEnv, regEnv, forget, freeFields, get env() { return envTex; }, hash, hex, sm, mix, clamp };
})();
