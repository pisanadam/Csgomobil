// Gerçekçi harita görseli: ızgaradan ayrıntılı geometri üretir. ÇARPIŞMA DEĞİŞMEZ (M.boxes aynen kalır);
// buradaki her şey görseldir: gövde hizasında duvardan en fazla birkaç cm taşar, büyük parçalar baş üstündedir.
'use strict';
const RealMap = (function () {
  const TH = {
    desert: {
      sun: [62, 74, 36], sunCol: 0xffe3b8, sunI: 2.7, hemiSky: 0xa9c8ee, hemiGr: 0xa89478, hemiI: 0.62, fog: 0xd9c7a6, fogN: 55, fogF: 340, exp: 0.98,
      sky: { seed: 5, top: 0x2f69b3, mid: 0x7fb0dc, hor: 0xe3d6bb, ground: 0xb59a6c, cover: 0.56, soft: 0.3, op: 0.8, cloudShade: 0xb4b9c4 },
      mats: {
        wall0: ['blocks', { seed: 11, base: 0xc4a274, mortar: 0x8d6f49, rows: 9, wMin: 1.1, wMax: 2.3 }], wall1: ['plaster', { seed: 22, base: 0xd3bb92, brick: 0xa5714a, bare: 0.71 }],
        wall2: ['blocks', { seed: 33, base: 0xb08d61, mortar: 0x7a5f3e, rows: 14, wMin: 1.5, wMax: 2.6, bevel: 3.5 }],
        sand: ['sand', { seed: 44, base: 0xc7a674, dark: 0xa4845a }], tsand: ['sand', { seed: 55, base: 0xbd9b69, dark: 0x967750, stones: 900 }],
        tiles: ['paving', { seed: 66, base: 0xa2937a, fill: 0xb8976a, rows: 5 }], tunnelFloor: ['paving', { seed: 77, base: 0x9b8f7a, fill: 0x6f6350, rows: 8, small: 1 }], concrete: ['paving', { seed: 88, base: 0xa39a86, fill: 0x9c8460, rows: 4, wMin: 1, wMax: 1 }],
        low: ['sand', { seed: 122, base: 0xb09a70, dark: 0x8f7a55, stones: 0, ripple: 0, small: 1 }], trim: ['concrete', { seed: 131, base: 0xc0a57c, small: 1 }],
      },
      woodL: 0xb48f60, woodD: 0x735332, woodL2: 0x97754c, woodD2: 0x5a4028, accents: [0x3f6f86, 0x5b8a7a, 0x8d4a2f, 0x6b5a3a], cloth: [0x9c3f2c, 0x2f6480, 0xc08a3a, 0x7a5c86], glass: 0x18222a, bags: true, trees: 'palm', drift: 0.2, band: 0x6d93a0,
    },
    harbor: {
      sun: [50, 68, 48], sunCol: 0xfff0dc, sunI: 2.0, hemiSky: 0xb7c6d8, hemiGr: 0x6a6a68, hemiI: 0.72, fog: 0xb6c0c9, fogN: 50, fogF: 300, exp: 0.98,
      sky: { seed: 9, top: 0x4b6d93, mid: 0x93acc4, hor: 0xcfd5d9, ground: 0x707578, cover: 0.42, soft: 0.28, op: 0.95, cloudShade: 0x7d8894 },
      mats: {
        wall0: ['concrete', { seed: 11, base: 0x9d9f9f, seam: 2 }], wall1: ['sheet', { seed: 21, base: 0x5d7a8c, ribs: 14, metal: 0.35 }], wall2: ['brick', { seed: 33, base: 0x87574a, mortar: 0x8f8a82 }],
        sand: ['concrete', { seed: 44, base: 0x7d7c79, seam: 1, floor: 1, wet: 1 }], tsand: ['concrete', { seed: 55, base: 0x8a867d, seam: 1, floor: 1 }],
        tiles: ['paving', { seed: 66, base: 0x949592, fill: 0x5e605f, rows: 5, wMin: 1, wMax: 1 }], tunnelFloor: ['concrete', { seed: 77, base: 0x6d6d6b, floor: 1, wet: 1, small: 1 }], concrete: ['concrete', { seed: 88, base: 0x8c8e90, seam: 2, floor: 1 }],
        low: ['concrete', { seed: 122, base: 0xa8a59c, small: 1 }], trim: ['concrete', { seed: 131, base: 0x85878a, small: 1 }],
      },
      woodL: 0x9b7c55, woodD: 0x5a4229, woodL2: 0x2f6a96, woodD2: 0x1e4663, accents: [0x4a5a66, 0x8d3a2c, 0xb98d2b], cloth: [0x365a78], glass: 0x1a262e, metalCrate: true, trees: 'crane', drift: 0,
    },
    snow: {
      sun: [46, 52, 40], sunCol: 0xfff1de, sunI: 1.55, hemiSky: 0xcfdcee, hemiGr: 0xaab4c2, hemiI: 0.85, fog: 0xd2dce6, fogN: 32, fogF: 230, exp: 0.86,
      sky: { seed: 13, top: 0x8aa6c4, mid: 0xb9cadb, hor: 0xdfe6ec, ground: 0xdfe6ec, cover: 0.34, soft: 0.34, op: 0.95, cloudShade: 0xa9b5c3, glow: 1.4, disc: false },
      mats: {
        wall0: ['concrete', { seed: 11, base: 0xa7abb0, seam: 2 }], wall1: ['brick', { seed: 22, base: 0x7d5548, mortar: 0xa39f9a }], wall2: ['sheet', { seed: 33, base: 0x6f7f74, ribs: 16, metal: 0.3 }],
        sand: ['snow', { seed: 44, base: 0xeef3f9, shade: 0xc3d0e2 }], tsand: ['snow', { seed: 55, base: 0xe8eef5, shade: 0xb9c7da, dirt: 0x6b655c }],
        tiles: ['paving', { seed: 66, base: 0x8f979f, fill: 0xdfe7ef, rows: 5, wMin: 1, wMax: 1 }], tunnelFloor: ['concrete', { seed: 77, base: 0x7d838a, floor: 1, wet: 1, small: 1 }], concrete: ['snow', { seed: 88, base: 0xe4ebf3, shade: 0xb4c1d3, dirt: 0x77756f }],
        low: ['concrete', { seed: 122, base: 0x9aa0a6, small: 1 }], trim: ['concrete', { seed: 131, base: 0x8d9298, small: 1 }],
      },
      woodL: 0x8c7050, woodD: 0x4c3825, woodL2: 0x56655a, woodD2: 0x2f3a32, accents: [0x4e5b50, 0x7a3b30, 0x3f566c], cloth: [0x4e5b50], glass: 0x222c36, metalCrate: true, trees: 'pine', drift: 0.3, snowcap: true,
    },
    town: {
      sun: [58, 70, 40], sunCol: 0xffecc8, sunI: 2.45, hemiSky: 0xb3cdf0, hemiGr: 0x86805f, hemiI: 0.66, fog: 0xc6d3dd, fogN: 60, fogF: 330, exp: 0.96,
      sky: { seed: 17, top: 0x2b67b5, mid: 0x7eb1e0, hor: 0xd6e0e4, ground: 0x7d8a5c, cover: 0.47, soft: 0.16, op: 1, cloudShade: 0x95a3b8 },
      mats: {
        wall0: ['brick', { seed: 11, base: 0xa5573f, mortar: 0xb0a593 }], wall1: ['plaster', { seed: 22, base: 0xdccdaa, brick: 0xa55b42, bare: 0.75 }], wall2: ['plaster', { seed: 37, base: 0xc99f72, brick: 0x9c5a44, bare: 0.77 }],
        sand: ['paving', { seed: 44, base: 0x8f877b, fill: 0x5f594d, rows: 13, wMin: 1, wMax: 1.5, warp: 6 }], tsand: ['paving', { seed: 55, base: 0x867d70, fill: 0x5a5347, rows: 13, wMin: 1, wMax: 1.5, warp: 6 }],
        tiles: ['paving', { seed: 66, base: 0xb0a48e, fill: 0x716853, rows: 5 }], tunnelFloor: ['paving', { seed: 77, base: 0x7d766b, fill: 0x4e483f, rows: 10, small: 1 }], concrete: ['paving', { seed: 88, base: 0x9b9384, fill: 0x635b4d, rows: 7 }],
        low: ['blocks', { seed: 122, base: 0x9b9080, mortar: 0x6d6457, rows: 10, wMin: 1.2, wMax: 2.4, small: 1 }], trim: ['concrete', { seed: 131, base: 0xc2b498, small: 1 }],
      },
      woodL: 0x96714a, woodD: 0x523822, woodL2: 0x8d6d49, woodD2: 0x54391f, accents: [0x3c6b4c, 0x35597a, 0x7e3530, 0x5a4a34], cloth: [0x2f6b3a, 0x8a2b2b, 0xd0c4a4], glass: 0x1b2833, trees: 'leaf', drift: 0, roof: 0xa4553a,
    },
  };
  const hx = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
  const sc3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  // ---------- geometri toplayıcı ----------
  class RB {
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
    v(P, N, u, v, C) { this.p.push(P[0], P[1], P[2]); this.n.push(N[0], N[1], N[2]); this.u.push(u, v); if (typeof C === 'number') this.c.push(C, C, C); else this.c.push(C[0], C[1], C[2]); }
    quad(a, b, c, d, N, ua, ub, uc, ud, ca, cb, cc, cd) { this.v(a, N, ua[0], ua[1], ca); this.v(b, N, ub[0], ub[1], cb); this.v(c, N, uc[0], uc[1], cc); this.v(a, N, ua[0], ua[1], ca); this.v(c, N, uc[0], uc[1], cc); this.v(d, N, ud[0], ud[1], cd); }
    tri(a, b, c, C, Cb, Cc) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(N[0], N[1], N[2]) || 1; N[0] /= l; N[1] /= l; N[2] /= l; this.v(a, N, 0, 0, C); this.v(b, N, 1, 0, Cb || C); this.v(c, N, 0.5, 1, Cc || C); }
    // ts: doku kaç metrede bir tekrar eder; g: damar ekseni; c0/c1: alt/üst renk; uo,vo: kaydırma
    box(x0, y0, z0, x1, y1, z1, ts, c0, c1, g, uo, vo) {
      const s = 1 / ts; uo = uo || 0; vo = vo || 0; if (c1 === undefined || c1 === null) c1 = c0;
      const X = g === 'y' ? (y, z) => [y * s + uo, z * s + vo] : (y, z) => [z * s + uo, y * s + vo], Z = g === 'y' ? (y, x) => [y * s + uo, x * s + vo] : (y, x) => [x * s + uo, y * s + vo], Y = g === 'z' ? (x, z) => [z * s + uo, x * s + vo] : (x, z) => [x * s + uo, z * s + vo];
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], X(y0, z1), X(y0, z0), X(y1, z0), X(y1, z1), c0, c0, c1, c1);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], X(y0, z0), X(y0, z1), X(y1, z1), X(y1, z0), c0, c0, c1, c1);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], Z(y0, x0), Z(y0, x1), Z(y1, x1), Z(y1, x0), c0, c0, c1, c1);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], Z(y0, x1), Z(y0, x0), Z(y1, x0), Z(y1, x1), c0, c0, c1, c1);
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], Y(x0, z1), Y(x1, z1), Y(x1, z0), Y(x0, z0), c1, c1, c1, c1);
      if (y0 > 0.05) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], Y(x0, z0), Y(x1, z0), Y(x1, z1), Y(x0, z1), c0, c0, c0, c0);
    }
    geo(g, m4, col, us) {
      g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m4); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; us = us || 1;
      for (let i = 0; i < P.count; i++) { const c = typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i), i) : col; this.v([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], U ? U.getX(i) * us : 0, U ? U.getY(i) * us : 0, c); }
      g.dispose();
    }
    // iki nokta arası silindir
    rod(a, b, r0, r1, seg, col, us) {
      const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      this.geo(new THREE.CylinderGeometry(r1, r0, L, seg, 1), new THREE.Matrix4().compose(A.add(Bv).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), col, us);
    }
    mesh(mat) {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
    }
  }

  function build(X) {      // X: harita iç işlevleri { M, W, H, cell, c2w, letterFaces }
    const { M, W, H, cell, c2w } = X, theme = M.info.theme, T = TH[theme] || TH.desert, q = S.graphics, hi = q >= 2, h2 = RealTex.hash, CY = M.CEIL_Y;
    const B = {}, get = k => B[k] || (B[k] = new RB());
    const open = (c, r) => { const ch = cell(c, r); return ch !== '#' && ch !== undefined && ch !== null && ch !== ''; }, isU = (c, r) => cell(c, r) === 'u';
    // hücre -> duvar kutusu
    const bx = new Array(W * H).fill(null), o0 = c2w(0, 0);
    for (const b of M.boxes) if (b.kind === 'wall') { const c0 = Math.round((b.min.x + 1.5 - o0.x) / 3), c1 = Math.round((b.max.x - 1.5 - o0.x) / 3), r = Math.round((b.min.z + 1.5 - o0.z) / 3); for (let c = c0; c <= c1; c++) bx[r * W + c] = b; }
    const wallAt = (c, r) => (c < 0 || r < 0 || c >= W || r >= H) ? null : bx[r * W + c], hAt = (c, r) => { const b = wallAt(c, r); return b ? b.max.y : 0; };

    // ---- tünel karanlığı: açık havaya uzaklık + lambalar ----
    const dist = new Float32Array(W * H).fill(99), que = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (open(c, r) && !isU(c, r)) { dist[r * W + c] = 0; que.push([c, r]); }
    for (let k = 0; k < que.length; k++) { const [c, r] = que[k], d = dist[r * W + c]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cc = c + a, rr = r + b; if (cc >= 0 && rr >= 0 && cc < W && rr < H && isU(cc, rr) && dist[rr * W + cc] > d + 1) { dist[rr * W + cc] = d + 1; que.push([cc, rr]); } } }
    const lamps = [];
    for (let r = 0; r < H; r++) { let c = 0; while (c < W) { if (isU(c, r)) { let c1 = c; while (c1 + 1 < W && isU(c1 + 1, r)) c1++; if (r % 4 === 1) for (let k = c + ((c1 - c) % 5 >> 1); k <= c1; k += 5) { const p = c2w(k, r); if (dist[r * W + k] >= 1) lamps.push([p.x, p.z]); } c = c1 + 1; } else c++; } }
    const cellL = (c, r) => !open(c, r) ? -1 : isU(c, r) ? Math.max(0.2, 0.66 - 0.14 * dist[r * W + c]) : 1;
    const cornerL = (c, r) => { let s = 0, n = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const v = cellL(c + a, r + b); if (v >= 0) { s += v; n++; } } return n ? s / n : 1; };
    const lampCol = hx(0xffdcae);
    function lightAt(x, z) {
      const u = (x - o0.x + 1.5) / 3, v = (z - o0.z + 1.5) / 3, c = Math.floor(u), r = Math.floor(v), fx = u - c, fy = v - r;
      const l = (cornerL(c, r) * (1 - fx) + cornerL(c + 1, r) * fx) * (1 - fy) + (cornerL(c, r + 1) * (1 - fx) + cornerL(c + 1, r + 1) * fx) * fy; let g = 0;
      if (l < 0.99) for (const p of lamps) { const d2 = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d2 < 60) g += Math.exp(-d2 / 11) * 0.95; }
      return [l + g * lampCol[0], l + g * lampCol[1], l + g * lampCol[2]];
    }
    // ---- zemin temas gölgesi ----
    const REC = { x: [1.1, 1.1], X: [1.35, 1.35], w: [1.5, 0.7] };
    function occ(x, z) {
      const c0 = Math.round((x - o0.x) / 3), r0 = Math.round((z - o0.z) / 3); let k = 1;
      for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
        const ch = cell(c, r), e = ch === '#' ? [1.5, 1.5] : REC[ch]; if (!e) continue;
        const p = c2w(c, r), dx = Math.max(0, Math.abs(x - p.x) - e[0]), dz = Math.max(0, Math.abs(z - p.z) - e[1]), d = Math.hypot(dx, dz), str = ch === '#' ? 0.5 : 0.55;
        k *= 1 - str * Math.exp(-d / (ch === '#' ? 0.55 : 0.32));
      }
      return Math.max(0.3, k);
    }
    const tone = (x, z) => 0.95 + 0.05 * Math.sin(x * 0.21 + 1.3 * Math.sin(z * 0.13)) + 0.04 * Math.sin(z * 0.33 + x * 0.11);

    // ================= ZEMİN =================
    const cuts = q < 1 ? [0, 0.16, 0.84, 1] : hi ? [0, 0.06, 0.133, 0.28, 0.72, 0.867, 0.94, 1] : [0, 0.12, 0.3, 0.7, 0.88, 1];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = cell(c, r); if (!open(c, r)) continue;
      const p = c2w(c, r), k = ch === 'A' || ch === 'B' ? 'tiles' : ch === 'u' ? 'tunnelFloor' : ch === 'T' ? 'tsand' : ch === 'C' ? 'concrete' : 'sand', b = get(k), s = 1 / (k === 'tiles' ? 4.5 : 4);
      let near = ch === 'u' || REC[ch]; for (let a = -1; a <= 1 && !near; a++) for (let e = -1; e <= 1; e++) { const z = cell(c + a, r + e); if (z === '#' || REC[z] || z === 'u') near = true; }
      const cu = near ? cuts : [0, 1], n = cu.length, col = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = p.x - 1.5 + cu[i] * 3, z = p.z - 1.5 + cu[j] * 3; col.push(sc3(lightAt(x, z), (near ? occ(x, z) : 1) * tone(x, z))); }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const x0 = p.x - 1.5 + cu[i] * 3, x1 = p.x - 1.5 + cu[i + 1] * 3, z0 = p.z - 1.5 + cu[j] * 3, z1 = p.z - 1.5 + cu[j + 1] * 3;
        b.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], [x0 * s, -z1 * s], [x1 * s, -z1 * s], [x1 * s, -z0 * s], [x0 * s, -z0 * s], col[(j + 1) * n + i], col[(j + 1) * n + i + 1], col[j * n + i + 1], col[j * n + i]);
      }
    }

    // ================= DUVARLAR =================
    const letters = new Set(X.letterFaces().map(f => f.join())), white = [1, 1, 1];
    const wood = hx(0xffffff), accents = T.accents.map(hx), cloths = T.cloth.map(hx), glassC = hx(T.glass), dark = hx(0x1c1e20), steel = hx(0x8d9094), band = T.band ? hx(T.band) : null;
    const DIR = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    // yüz çerçevesi: t = sağa, y = yukarı, d = duvardan dışarı
    function frame(c, r, dc, dr, h) { const p = c2w(c, r); return { c, r, dc, dr, h, x: p.x + dc * 1.5, z: p.z + dr * 1.5, tx: dr, tz: -dc, nx: dc, nz: dr }; }
    const pt = (f, t, y, d) => [f.x + f.tx * t + f.nx * d, y, f.z + f.tz * t + f.nz * d];
    function fb(f, t0, t1, y0, y1, d0, d1, key, ts, c0, c1, g, uo, vo) {
      const a = pt(f, t0, y0, d0), b = pt(f, t1, y1, d1); if (g === 't') g = f.tx ? 'x' : 'z';
      get(key).box(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), ts, c0, c1, g, uo, vo);
    }
    // yüz düzleminde dışbükey çokgen levha
    function slab(f, P, d0, d1, key, ts, col, along) {
      const b = get(key), s = 1 / ts, N = [f.nx, 0, f.nz], ang = along || 0, ca = Math.cos(ang), sa = Math.sin(ang), U = p => [(p[0] * ca + p[1] * sa) * s, (-p[0] * sa + p[1] * ca) * s];
      for (let i = 1; i < P.length - 1; i++) { b.v(pt(f, P[0][0], P[0][1], d1), N, ...U(P[0]), col); b.v(pt(f, P[i][0], P[i][1], d1), N, ...U(P[i]), col); b.v(pt(f, P[i + 1][0], P[i + 1][1], d1), N, ...U(P[i + 1]), col); }
      for (let i = 0; i < P.length; i++) { const a = P[i], e = P[(i + 1) % P.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, nt = (e[1] - a[1]) / l, ny = -(e[0] - a[0]) / l, M2 = [f.tx * nt, ny, f.tz * nt]; b.quad(pt(f, a[0], a[1], d0), pt(f, e[0], e[1], d0), pt(f, e[0], e[1], d1), pt(f, a[0], a[1], d1), M2, U(a), U(e), U(e), U(a), col, col, col, col); }
    }
    const windowsOn = (f, y0, w, hh, lit) => {
      const a = accents[Math.floor(h2(f.c * 3 + f.dc, f.r * 3 + f.dr, 21) * accents.length)], sh = 0.8 + 0.3 * h2(f.c, f.r, 22), y1 = y0 + hh, t = w / 2;
      get('glass').quad(pt(f, -t, y0, 0.012), pt(f, t, y0, 0.012), pt(f, t, y1, 0.012), pt(f, -t, y1, 0.012), [f.nx, 0, f.nz], [0, 0], [1, 0], [1, 1], [0, 1], glassC, glassC, sc3(glassC, 1.8), sc3(glassC, 1.8));
      if (lit) fb(f, -t + 0.05, t - 0.05, y0 + 0.05, y1 - 0.05, 0.005, 0.014, 'glow', 1, hx(0xffb35a));
      fb(f, -t - 0.11, t + 0.11, y1, y1 + 0.16, 0, 0.1, 'trim', 2, 0.95); fb(f, -t - 0.16, t + 0.16, y0 - 0.1, y0, 0, 0.17, 'trim', 2, 0.8, 1);           // lento, denizlik
      fb(f, -t - 0.11, -t, y0, y1, 0, 0.07, 'trim', 2, 0.92); fb(f, t, t + 0.11, y0, y1, 0, 0.07, 'trim', 2, 0.92);
      const fr = theme === 'town' ? hx(0xe4ddcc) : sc3(a, sh * 0.8); fb(f, -0.025, 0.025, y0, y1, 0.01, 0.045, 'paint', 1, fr); fb(f, -t, t, y0 + hh * 0.58, y0 + hh * 0.58 + 0.045, 0.01, 0.045, 'paint', 1, fr);
      if (T.snowcap) fb(f, -t - 0.18, t + 0.18, y0, y0 + 0.08, 0.02, 0.2, 'snowcap', 2, 1);
      if (theme === 'harbor' || theme === 'snow') { if (hi || q === 1) for (let i = 1; i < 5; i++) fb(f, -t + i * w / 5 - 0.01, -t + i * w / 5 + 0.01, y0, y1, 0.05, 0.07, 'metal', 1, dark); return; }     // demir parmaklık
      for (const s of [-1, 1]) {                                                                                     // ahşap kepenk
        const c0 = s * (t + 0.13), c1 = s * (t + 0.13 + w * 0.5), lo = Math.min(c0, c1), up = Math.max(c0, c1), k = sc3(a, sh);
        fb(f, lo, up, y0 + 0.02, y1 - 0.02, 0.005, 0.03, 'paint', 1, sc3(k, 0.6)); fb(f, lo, lo + 0.06, y0, y1, 0.005, 0.055, 'paint', 1, k); fb(f, up - 0.06, up, y0, y1, 0.005, 0.055, 'paint', 1, k);
        const n = q >= 1 ? 9 : 3; for (let i = 0; i < n; i++) { const st = (hh - 0.04) / n, yy = y0 + 0.02 + st * i, N = [f.nx * 0.8, 0.6, f.nz * 0.8], z = [0, 0]; get('paint').quad(pt(f, lo + 0.06, yy, 0.05), pt(f, up - 0.06, yy, 0.05), pt(f, up - 0.06, yy + st * 0.92, 0.03), pt(f, lo + 0.06, yy + st * 0.92, 0.03), N, z, z, z, z, k, k, sc3(k, 0.62), sc3(k, 0.62)); }
      }
      if (theme === 'town' && h2(f.c, f.r, 23) < 0.5) { fb(f, -t, t, y0 - 0.02, y0 + 0.17, 0.05, 0.26, 'paint', 1, hx(0x7a4a30)); const lf = get('leaf'); for (let i = 0; i < (hi ? 26 : 12); i++) { const tt = -t + h2(i, f.c, 24) * w, d = 0.06 + h2(i, f.r, 25) * 0.18, y = y0 + 0.16, e = h2(i, f.c + f.r, 26), col = e < 0.45 ? hx([0xd8433b, 0xe6b23c, 0xd977a8][i % 3]) : hx(0x4b7a35), z = 0.07 + e * 0.06; lf.tri(pt(f, tt - z, y, d), pt(f, tt + z, y, d + 0.05), pt(f, tt + (e - 0.5) * 0.1, y + 0.12 + e * 0.12, d + 0.06), col); } }
    };
    const doorOn = f => {
      const a = accents[Math.floor(h2(f.c, f.r, 31) * accents.length)], w = 0.62, y1 = 2.25, metal = theme === 'harbor' || theme === 'snow';
      fb(f, -w - 0.16, -w, 0, y1, 0, 0.065, 'trim', 2, 0.6, 1); fb(f, w, w + 0.16, 0, y1, 0, 0.065, 'trim', 2, 0.6, 1); fb(f, -w - 0.22, w + 0.22, y1, y1 + 0.24, 0, 0.09, 'trim', 2, 1); fb(f, -w - 0.1, w + 0.1, 0, 0.05, 0, 0.16, 'trim', 2, 0.7);
      if (metal) { fb(f, -w, w, 0.03, y1, 0, 0.012, 'paint', 1, sc3(a, 0.55), a); for (const y of [0.25, 1.25]) fb(f, -w + 0.12, w - 0.12, y, y + 0.75, 0.01, 0.02, 'paint', 1, sc3(a, 0.8)); }
      else { const n = 6; for (let i = 0; i < n; i++) fb(f, -w + i * 2 * w / n + 0.006, -w + (i + 1) * 2 * w / n - 0.006, 0.03, y1, 0, 0.012 + 0.004 * (i % 2), 'beam', 1.2, sc3([0.9, 0.85, 0.8], 0.55), 1, 'y', i * 0.37 + f.c * 0.21, i * 0.16); for (const y of [0.35, 1.75]) fb(f, -w + 0.03, w - 0.03, y, y + 0.09, 0.012, 0.028, 'metal', 1, dark); }
      const k = pt(f, w - 0.13, 1.08, 0.05); get('metal').geo(new THREE.SphereGeometry(0.035, 8, 6), new THREE.Matrix4().makeTranslation(k[0], k[1], k[2]), hx(0xb08a45));
    };
    const cornerH = (gx, gz) => T.drift * (0.45 + 0.75 * h2(gx, gz, 41));

    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const b = wallAt(c, r); if (!b) continue;
      const h = b.max.y, key = 'wall' + b.mat, wb = get(key), p = c2w(c, r), tn = 0.9 + 0.18 * h2(Math.round(b.min.x), Math.round(b.min.z), 5), s = T.mats[key][0] === 'plaster' ? 1 / 8 : 1 / 4, bh = h2(Math.round(b.min.x), Math.round(b.min.z), 6);
      // üst yüz
      get('trim').quad([p.x - 1.5, h, p.z + 1.5], [p.x + 1.5, h, p.z + 1.5], [p.x + 1.5, h, p.z - 1.5], [p.x - 1.5, h, p.z - 1.5], [0, 1, 0], [p.x / 2 - 0.75, -p.z / 2], [p.x / 2 + 0.75, -p.z / 2], [p.x / 2 + 0.75, 1.5 - p.z / 2], [p.x / 2 - 0.75, 1.5 - p.z / 2], 0.95, 0.95, 0.95, 0.95);
      if (T.snowcap) { let e = [0, 0, 0, 0]; DIR.forEach(([a, d], i) => { if (hAt(c + a, r + d) < h - 0.3) e[i] = 0.13; }); get('snowcap').box(p.x - 1.5 - e[3], h + 0.16, p.z - 1.5 - e[1], p.x + 1.5 + e[2], h + 0.34 + 0.12 * h2(c, r, 7), p.z + 1.5 + e[0], 4, 0.88, 1); }
      for (const [dc, dr] of DIR) {
        const nc = c + dc, nr = r + dr, no = open(nc, nr), nh = no ? 0 : hAt(nc, nr); if (nh >= h - 0.01) continue;
        const f = frame(c, r, dc, dr, h), u = no && isU(nc, nr);
        // iç köşe karartması: açık hücrenin yanındaki hücre de duvarsa
        const L = no && !open(nc - f.tx, nr - f.tz), R = no && !open(nc + f.tx, nr + f.tz), oL = no && open(c - f.tx, r - f.tz), oR = no && open(c + f.tx, r + f.tz);
        const ts = [-1.5]; if (L) ts.push(-0.95); if (R) ts.push(0.95); ts.push(1.5);
        const painted = band && b.mat === 1 && bh < 0.55 && no && !u, ys = no ? (u ? [0, 0.5, 1.7, CY, CY + 0.6, h] : painted ? [0, 0.5, 1.35, h] : [0, 0.5, 1.9, h]) : [nh, h];
        const ay = y => !no ? 1 : y < 0.01 ? 0.5 : y < 0.6 ? 0.8 : y < 1.6 ? 0.96 : 1;
        for (let j = 0; j < ys.length - 1; j++) {
          const y0 = ys[j], y1 = ys[j + 1]; if (y1 <= y0) continue; const inU = u && y1 <= CY + 0.01;
          for (let i = 0; i < ts.length - 1; i++) {
            const col = (t, y) => { const cr = (t < -1.4 && L) || (t > 1.4 && R) ? 0.66 : 1; let k = tn * ay(y) * cr; if (inU) { const w = pt(f, t, 0, 0.4); return sc3(lightAt(w[0], w[2]), k * (y > 3 ? 0.7 : 1)); } if (painted && y1 <= 1.36) return sc3(band, k * 1.5); return [k, k, k]; };
            const uu = t => (f.x * f.tx + f.z * f.tz + t) * s;
            wb.quad(pt(f, ts[i], y0, 0), pt(f, ts[i + 1], y0, 0), pt(f, ts[i + 1], y1, 0), pt(f, ts[i], y1, 0), [dc, 0, dr], [uu(ts[i]), y0 * s], [uu(ts[i + 1]), y0 * s], [uu(ts[i + 1]), y1 * s], [uu(ts[i]), y1 * s], col(ts[i], y0), col(ts[i + 1], y0), col(ts[i + 1], y1), col(ts[i], y1));
          }
        }
        // saçak / harpuşta
        const eL = oL || (hAt(c - f.tx, r - f.tz) < h - 0.2) ? 0.12 : 0, eR = oR || (hAt(c + f.tx, r + f.tz) < h - 0.2) ? 0.12 : 0;
        if (T.roof && b.mat !== 0 && no) { const N = [f.nx * 0.45, 0.89, f.nz * 0.45], a = -1.5 - eL * 2, e = 1.5 + eR * 2; get('roof').quad(pt(f, a, h - 0.04, 0.42), pt(f, e, h - 0.04, 0.42), pt(f, e, h + 0.34, -0.5), pt(f, a, h + 0.34, -0.5), N, [a / 2, 0], [e / 2, 0], [e / 2, 0.5], [a / 2, 0.5], 0.9, 0.9, 1, 1); fb(f, a, e, h - 0.14, h - 0.05, -0.02, 0.36, 'beam', 1.2, 0.5, 0.6, 't'); }
        else { fb(f, -1.5 - eL, 1.5 + eR, h - 0.03, h + 0.17, -0.32, 0.12, 'trim', 2, 0.82, 1); fb(f, -1.5 - eL * 0.6, 1.5 + eR * 0.6, h - 0.12, h - 0.03, -0.02, 0.06, 'trim', 2, 0.75); }
        if (!no) continue;
        // süpürgelik
        const pl = (t) => { const w = pt(f, t, 0, 0.3); return u ? lightAt(w[0], w[2])[0] : 1; };
        fb(f, -1.5 - (oL ? 0.055 : 0), 1.5 + (oR ? 0.055 : 0), 0, 0.3, 0, 0.055, 'trim', 2, 0.5 * pl(0), 0.88 * pl(0));
        if (u) continue;
        // kum / kar birikintisi
        if (T.drift && q >= 1) {
          const gc = t => { const w = pt(f, t, 0, 0); return cornerH(Math.round(w[0]), Math.round(w[2])); }, a = oL ? 0 : gc(-1.5), e = oR ? 0 : gc(1.5), m = T.drift * (0.4 + 0.8 * h2(c * 5 + dc, r * 5 + dr, 42)), k = cell(nc, nr) === 'T' ? 'tsand' : 'sand', sb = get(k), wd = T.drift * 2.3, P2 = [[-1.5, a], [-0.5, (a + 2 * m) / 3], [0.5, (e + 2 * m) / 3], [1.5, e]];
          for (let i = 0; i < 3; i++) { const [t0, h0] = P2[i], [t1, h1] = P2[i + 1], uv = (t, d) => { const w = pt(f, t, 0, d); return [w[0] * 0.25, -w[2] * 0.25]; }, d0 = wd * (0.4 + h0 / T.drift), d1 = wd * (0.4 + h1 / T.drift), N = [f.nx * 0.42, 0.907, f.nz * 0.42]; sb.quad(pt(f, t0, 0.004, d0), pt(f, t1, 0.004, d1), pt(f, t1, h1, 0), pt(f, t0, h0, 0), N, uv(t0, d0), uv(t1, d1), uv(t1, 0), uv(t0, 0), 0.92, 0.92, 0.78, 0.78); }
        }
        if (letters.has([c, r, dc, dr].join())) continue;
        // ---- süslemeler (hücreye bağlı sabit rastgelelik) ----
        const R1 = h2(c * 7 + dc * 3, r * 7 + dr * 3, 51), R2 = h2(c * 7 + dc * 3, r * 7 + dr * 3, 52), R3 = h2(c * 7 + dc * 3, r * 7 + dr * 3, 53), sheet = T.mats[key][0] === 'sheet', step = (f.tx ? c : r) % 2 === 0;
        if (!sheet && step && R1 < 0.6 && h >= 6) { if (h >= 8.8 && R2 < 0.8) windowsOn(f, 6.3, 0.95, 1.35, T.snowcap && R3 < 0.25); windowsOn(f, h >= 7 ? 3.75 : 3.45, 1.0, h >= 7 ? 1.45 : 1.25, T.snowcap && R3 > 0.75); }
        else if (sheet) { fb(f, -1.54, -1.42, 0, h, 0, 0.07, 'metal', 1, sc3(steel, 0.35), sc3(steel, 0.6)); fb(f, -1.5, 1.5, h * 0.5, h * 0.5 + 0.12, 0, 0.06, 'metal', 1, sc3(steel, 0.5)); }
        if (R2 > 0.93 && !sheet) doorOn(f);
        else if (q >= 1 && R3 < (theme === 'harbor' || theme === 'snow' ? 0.2 : 0.09)) { const m = get('metal'), tt = R1 < 0.5 ? -1.32 : 1.32, pc = theme === 'desert' ? hx(0x7a6a52) : sc3(steel, 0.6), ho = h - 0.4; m.rod(pt(f, tt, 0.06, 0.075), pt(f, tt, ho, 0.075), 0.048, 0.048, hi ? 10 : 7, pc); for (let y = 0.9; y < ho; y += 1.8) fb(f, tt - 0.07, tt + 0.07, y, y + 0.05, 0, 0.13, 'metal', 1, sc3(pc, 0.8)); }
        else if (!step && R1 > 0.86) { fb(f, -0.42, 0.42, 4.15, 4.72, 0.05, 0.4, 'paint', 1, hx(0xa9aaa4), hx(0xd6d5cc)); fb(f, -0.36, 0.1, 4.2, 4.66, 0.4, 0.41, 'paint', 1, dark); for (let i = 0; i < 5; i++) fb(f, -0.36, 0.1, 4.24 + i * 0.085, 4.26 + i * 0.085, 0.41, 0.418, 'paint', 1, hx(0x9c9d98)); fb(f, -0.36, -0.3, 4.0, 4.15, 0, 0.34, 'metal', 1, dark); fb(f, 0.3, 0.36, 4.0, 4.15, 0, 0.34, 'metal', 1, dark); }   // klima
        else if (!step && R1 > 0.76) { const a = pt(f, 0, 3.15, 0), e = pt(f, 0, 3.25, 0.32); get('metal').rod(a, e, 0.018, 0.018, 6, dark); get('metal').rod([e[0], e[1] + 0.06, e[2]], [e[0], e[1] - 0.06, e[2]], 0.05, 0.12, 8, dark); get('glow').geo(new THREE.SphereGeometry(0.05, 8, 6), new THREE.Matrix4().makeTranslation(e[0], e[1] - 0.09, e[2]), hx(0xffd9a0)); }   // duvar lambası
        if (theme === 'desert' && b.mat !== 0 && bh > 0.35) for (let i = 0; i < 3; i++) get('beam').rod(pt(f, -1 + i, h - 0.62, -0.05), pt(f, -1 + i, h - 0.64, 0.38), 0.075, 0.07, hi ? 9 : 6, 0.85, 0.5);     // çatı kirişleri
      }
    }

    // ================= TAVAN / TÜNEL =================
    for (const b of M.boxes) if (b.kind === 'ceil') {
      get('trim').box(b.min.x, b.min.y + 0.001, b.min.z, b.max.x, b.max.y, b.max.z, 2, 0.55, 0.95);
      const n = Math.round((b.max.x - b.min.x) / 3);
      for (let i = 0; i < n; i++) { const x0 = b.min.x + i * 3, x1 = x0 + 3, z0 = b.min.z, z1 = b.max.z, y = b.min.y, L = (x, z) => sc3(lightAt(x, z), 0.5); get('trim').quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [x0 / 2, z0 / 2], [x1 / 2, z0 / 2], [x1 / 2, z1 / 2], [x0 / 2, z1 / 2], L(x0, z0), L(x1, z0), L(x1, z1), L(x0, z1)); }
      const kb = sc3(lightAt((b.min.x + b.max.x) / 2, b.min.z), 0.8); get(T.metalCrate ? 'metal' : 'beam').box(b.min.x, b.min.y - 0.17, b.min.z - 0.11, b.max.x, b.min.y, b.min.z + 0.11, 1.2, T.metalCrate ? sc3(steel, 0.4) : kb, null, 'x', 0, b.min.z * 0.13);
    }
    for (const [x, z] of lamps) { get('metal').rod([x, CY, z], [x, CY - 0.28, z], 0.012, 0.012, 5, dark); get('metal').rod([x, CY - 0.24, z], [x, CY - 0.36, z], 0.05, 0.17, 10, dark); get('glow').geo(new THREE.SphereGeometry(0.075, 8, 6), new THREE.Matrix4().makeTranslation(x, CY - 0.4, z), hx(0xffd9a0)); }

    // ================= SANDIK / ALÇAK DUVAR =================
    const boxFaces = b => { const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([nx, nz]) => ({ x: nx > 0 ? b.max.x : nx < 0 ? b.min.x : cx, z: nz > 0 ? b.max.z : nz < 0 ? b.min.z : cz, tx: nz, tz: -nx, nx, nz, w: nz ? (b.max.x - b.min.x) / 2 : (b.max.z - b.min.z) / 2 })); };
    for (const b of M.boxes) {
      const x0 = b.min.x, y0 = b.min.y, z0 = b.min.z, x1 = b.max.x, y1 = b.max.y, z1 = b.max.z, sd = h2(Math.round(x0 * 3), Math.round(z0 * 3), 61), lo = y0 < 0.1 ? 0.5 : 0.75;
      if (b.kind === 'crate' || b.kind === 'crate2') {
        const big = b.kind === 'crate2', metal = big && T.metalCrate, key = big ? 'crate2' : 'crate', i = 0.045, bw = big ? 0.17 : 0.15, tn = 0.85 + sd * 0.25;
        if (metal) {
          get(key).box(x0 + i, y0, z0 + i, x1 - i, y1 - 0.02, z1 - i, 2.2, lo * tn, tn); const mc = sc3(hx(T.woodD2), 0.9), m = 'metal';
          for (const [ax, az] of [[x0, z0], [x1 - 0.12, z0], [x0, z1 - 0.12], [x1 - 0.12, z1 - 0.12]]) get(m).box(ax, y0, az, ax + 0.12, y1, az + 0.12, 1, sc3(mc, lo), mc);
          for (const y of [y0, y1 - 0.1]) { get(m).box(x0, y, z0, x1, y + 0.1, z0 + 0.09, 1, mc); get(m).box(x0, y, z1 - 0.09, x1, y + 0.1, z1, 1, mc); get(m).box(x0, y, z0, x0 + 0.09, y + 0.1, z1, 1, mc); get(m).box(x1 - 0.09, y, z0, x1, y + 0.1, z1, 1, mc); }
        } else {
          get(key).box(x0 + i, y0, z0 + i, x1 - i, y1 - i, z1 - i, 1.25, lo * 0.8 * tn, 0.9 * tn, null, sd, sd * 3);
          for (const f of boxFaces(b)) {
            const w = f.w, F = (t0, t1, a, e, g, o) => fb(f, t0, t1, a, e, -i, 0, key, 1.25, lo * 1.05 * tn + (a - y0) / (y1 - y0) * (1 - lo) * tn, (lo + (1 - lo) * (e - y0) / (y1 - y0)) * 1.08 * tn, g, o, o * 2.3);
            F(-w, -w + bw, y0, y1, 'y', sd + 0.1); F(w - bw, w, y0, y1, 'y', sd + 0.35); F(-w + bw, w - bw, y0, y0 + bw, 't', sd + 0.6); F(-w + bw, w - bw, y1 - bw, y1, 't', sd + 0.8);
            const a = [-w + bw, y0 + bw], e = [w - bw, y1 - bw], l = Math.hypot(e[0] - a[0], e[1] - a[1]), nx = -(e[1] - a[1]) / l * bw * 0.45, ny = (e[0] - a[0]) / l * bw * 0.45; slab(f, [[a[0] - nx * 0.2, a[1] - ny * 0.9 + 0.02], [e[0] - nx, e[1] - ny], [e[0] + nx * 0.2, e[1] + ny * 0.9 - 0.02], [a[0] + nx, a[1] + ny]], -i, -0.01, key, 1.25, 0.86 * tn, Math.atan2(e[1] - a[1], e[0] - a[0]));
            if (hi) for (const [t, y] of [[-w + bw / 2, y0 + 0.07], [w - bw / 2, y0 + 0.07], [-w + bw / 2, y1 - 0.07], [w - bw / 2, y1 - 0.07]]) fb(f, t - 0.013, t + 0.013, y - 0.013, y + 0.013, 0, 0.006, 'metal', 1, dark);
          }
          const g = get(key); g.box(x0 + bw, y1 - i, z0, x1 - bw, y1, z0 + bw, 1.25, tn, tn, 'x', sd); g.box(x0 + bw, y1 - i, z1 - bw, x1 - bw, y1, z1, 1.25, tn, tn, 'x', sd + 0.3); g.box(x0, y1 - i, z0, x0 + bw, y1, z1, 1.25, tn, tn, 'z', sd); g.box(x1 - bw, y1 - i, z0, x1, y1, z1, 1.25, tn, tn, 'z', sd + 0.4);
        }
        if (T.snowcap) get('snowcap').box(x0 - 0.02, y1, z0 - 0.02, x1 + 0.02, y1 + 0.07, z1 + 0.02, 4, 0.9, 1);
      } else if (b.kind === 'lowwall') {
        if (T.bags && q >= 1) {                                                          // kum torbası siperi
          const rows = 5, rh = (y1 - y0) / rows, g = get('low'), dseg = hi ? [10, 8] : [8, 6];
          for (let j = 0; j < rows; j++) for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) {
            const e = h2(i + j * 7, k + Math.round(x0), 63), bwid = (x1 - x0) / 5.5, cx = x0 + bwid * (0.5 + i * 0.9 + (j % 2) * 0.45), cz = z0 + (z1 - z0) * (0.26 + 0.48 * k), G = new THREE.SphereGeometry(1, dseg[0], dseg[1]), P = G.attributes.position;
            for (let v = 0; v < P.count; v++) { const f = a => Math.sign(a) * Math.pow(Math.abs(a), 0.55); P.setXYZ(v, f(P.getX(v)), f(P.getY(v)), f(P.getZ(v))); } G.computeVertexNormals();
            const cxx = Math.min(x1 - bwid * 0.53, Math.max(x0 + bwid * 0.53, cx)), ck = (0.6 + 0.4 * (j + 1) / rows) * (0.82 + 0.3 * e);
            g.geo(G, new THREE.Matrix4().compose(new THREE.Vector3(cxx, y0 + rh * (j + 0.5), cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (e - 0.5) * 0.14, (e - 0.5) * 0.06)), new THREE.Vector3(bwid * 0.53, rh * 0.57, (z1 - z0) * 0.27)), (x, y) => ck * (0.72 + 0.34 * Math.min(1, Math.max(0, (y - (y0 + rh * j)) / rh))), 0.6);
          }
        } else {
          const i = 0.05; get('low').box(x0 + i, y0, z0 + i, x1 - i, y1 - 0.14, z1 - i, 2.4, 0.5, 0.95); get('trim').box(x0, y1 - 0.14, z0, x1, y1, z1, 2, 0.9, 1);
          if (theme === 'harbor') for (const f of boxFaces(b)) if (f.w > 1) for (let k = 0; k < 6; k++) slab(f, [[-1.35 + k * 0.46, 0.55], [-1.13 + k * 0.46, 0.55], [-0.95 + k * 0.46, 0.8], [-1.17 + k * 0.46, 0.8]], -i, -i + 0.004, 'paint', 1, hx(0xd2a326));
          if (T.snowcap) get('snowcap').box(x0 - 0.02, y1, z0 - 0.02, x1 + 0.02, y1 + 0.09, z1 + 0.02, 4, 0.9, 1);
        }
      }
    }

    // ================= TENTELER, KABLOLAR =================
    if (T.cloth && (theme === 'desert' || theme === 'town')) {
      let n = 0; for (let r = 1; r < H - 1 && n < (q >= 1 ? 9 : 5); r++) for (let c = 1; c < W - 1; c++) {
        if (!(cell(c, r) === '.' && cell(c, r - 1) === '#' && cell(c - 1, r) === '.' && cell(c + 1, r) === '.' && h2(c, r, 71) < 0.09)) continue;
        const f = frame(c, r - 1, 0, 1, 6), a = cloths[n % cloths.length], lt = hx(0xd9cdb0), cl = get('cloth'), seg = 10, y0 = 3.32, y1 = 2.72, dp = 1.5; n++;
        for (let i = 0; i < seg; i++) for (let k = 0; k < 4; k++) { const t = j => -1.7 + 3.4 * j / seg, col = i % 2 ? a : lt, g = j => j / 4, Y = (j, i2) => y0 + (y1 - y0) * g(j) - Math.sin(g(j) * Math.PI) * 0.09 - (i2 % 2 ? 0.02 : 0), N = [0, 0.93, 0.37]; cl.quad(pt(f, t(i), Y(k + 1, i), dp * g(k + 1)), pt(f, t(i + 1), Y(k + 1, i + 1), dp * g(k + 1)), pt(f, t(i + 1), Y(k, i + 1), dp * g(k)), pt(f, t(i), Y(k, i), dp * g(k)), N, [0, 0], [1, 0], [1, 1], [0, 1], col, col, col, col); }
        for (let i = 0; i < seg; i++) { const t0 = -1.7 + 0.34 * i, col = i % 2 ? a : lt; cl.quad(pt(f, t0, y1 - 0.2, dp + 0.01), pt(f, t0 + 0.34, y1 - 0.2, dp + 0.01), pt(f, t0 + 0.34, y1, dp), pt(f, t0, y1, dp), [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1], sc3(col, 0.9), sc3(col, 0.9), col, col); }
        for (const t of [-1.68, 1.68]) get('metal').rod(pt(f, t, 2.35, 0.03), pt(f, t, y1, dp), 0.016, 0.016, 5, dark); get('metal').rod(pt(f, -1.7, y1, dp), pt(f, 1.7, y1, dp), 0.018, 0.018, 5, dark);
      }
    }
    if (q >= 1) {
      let n = 0; for (let r = 2; r < H - 2 && n < 16; r++) for (let c = 1; c < W - 2; c++) {
        if (!(wallAt(c, r) && open(c + 1, r) && h2(c, r, 73) < 0.16)) continue; let e = c + 1; while (open(e, r) && e < W) e++; if (e - c < 2 || e - c > 7 || !wallAt(e, r)) continue; if (isU(c + 1, r)) continue;
        const y0 = hAt(c, r) - 0.7, y1 = hAt(e, r) - 0.9, a = c2w(c, r), b = c2w(e, r), x0 = a.x + 1.5, x1 = b.x - 1.5, z = a.z + (h2(c, r, 74) - 0.5) * 2, sag = 0.12 * (x1 - x0) * 0.5 + 0.15, N = 10, P = i => [x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N - Math.sin(i / N * Math.PI) * sag, z]; n++;
        for (let i = 0; i < N; i++) get('metal').rod(P(i), P(i + 1), 0.014, 0.014, 4, dark);
        if ((theme === 'desert' || theme === 'town') && h2(c, r, 75) < 0.55) for (let i = 1; i < N; i++) { const p = P(i), k = cloths[(i + n) % cloths.length], w = 0.17; get('cloth').tri([p[0] - w, p[1], z], [p[0] + w, p[1], z], [p[0], p[1] - 0.36, z + 0.03], k); }
        else if (h2(c, r, 75) > 0.75) for (let i = 1; i < N; i += 2) { const p = P(i); get('glow').geo(new THREE.SphereGeometry(0.045, 6, 5), new THREE.Matrix4().makeTranslation(p[0], p[1] - 0.05, z), hx(0xffd9a0)); }
      }
    }

    // ================= OYUN ALANI DIŞI: arka binalar, ağaçlar, ufuk =================
    const solid = (c, r) => c >= 0 && r >= 0 && c < W && r < H && !open(c, r) && !wallAt(c, r), bldH = (c, r) => { if (!solid(c, r)) return 0; const g = c >> 1, k = r >> 1, v = h2(g, k, 81); return v < 0.5 ? 8.5 + v * 11 : 0; };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const h = bldH(c, r); if (!h) continue; const m = 'wall' + Math.floor(h2(c >> 1, r >> 1, 82) * 3), p = c2w(c, r);
      get('trim').box(p.x - 1.5, h - 0.02, p.z - 1.5, p.x + 1.5, h, p.z + 1.5, 2, 0.95);
      for (const [dc, dr] of DIR) { if (bldH(c + dc, r + dr) >= h) continue; const f = frame(c, r, dc, dr, h), s = T.mats[m][0] === 'plaster' ? 0.125 : 0.25, uu = t => (f.x * f.tx + f.z * f.tz + t) * s; get(m).quad(pt(f, -1.5, 3, 0), pt(f, 1.5, 3, 0), pt(f, 1.5, h, 0), pt(f, -1.5, h, 0), [dc, 0, dr], [uu(-1.5), 3 * s], [uu(1.5), 3 * s], [uu(1.5), h * s], [uu(-1.5), h * s], 0.95, 0.95, 1, 1); fb(f, -1.5, 1.5, h - 0.02, h + 0.2, -0.3, 0.12, 'trim', 2, 0.85, 1); if (q >= 1 && h > 9 && h2(c + dc, r + dr, 83) < 0.6 && T.mats[m][0] !== 'sheet') windowsOn(f, h - 2.4, 0.95, 1.3, false); if (T.snowcap) fb(f, -1.5, 1.5, h + 0.18, h + 0.34, -0.4, 0.14, 'snowcap', 4, 1); }
    }
    // ağaç yerleri
    const spots = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (solid(c, r) && !bldH(c, r) && h2(c, r, 85) < 0.3 && spots.every(s => Math.abs(s[0] - c) + Math.abs(s[1] - r) > 3)) spots.push([c, r]);
    const tree = (x, z, sd, big) => {
      const e = k => h2(Math.round(sd * 1e4), k, 91);
      if (T.trees === 'palm') {
        const g = get('beam'), H0 = (9 + e(1) * 4.5) * (big || 1), an = e(2) * 6.28, bend = 0.6 + e(3) * 1.4, N = 9, P = i => { const t = i / N; return [x + Math.cos(an) * bend * t * t, H0 * t, z + Math.sin(an) * bend * t * t]; };
        for (let i = 0; i < N; i++) g.rod(P(i), P(i + 1), 0.2 - 0.09 * i / N + 0.02, 0.2 - 0.09 * (i + 1) / N, 7, 0.62 + 0.2 * (i % 2), 1);
        const top = P(N), lf = get('leaf'), nf = hi ? 15 : 11;
        for (let k = 0; k < nf; k++) {
          const a = k / nf * 6.283 + e(k + 5) * 0.5, L = 2.9 + e(k + 25) * 1.1, up = 0.15 + e(k + 45) * 0.9, seg = hi ? 13 : 9, R = i => { const t = i / seg, d = L * t; return [top[0] + Math.cos(a) * d, top[1] + up * Math.sin(t * 2.2) * 1.3 - t * t * 2.5, top[2] + Math.sin(a) * d]; }, sx = -Math.sin(a), sz = Math.cos(a);
          for (let i = 0; i < seg; i++) { const p = R(i), nx = R(i + 1), t = i / seg, w = 0.62 * Math.sin(Math.min(1, t * 1.15 + 0.18) * 2.7) + 0.08, gr = sc3(hx([0x55762f, 0x6a8a3a, 0x48682a][k % 3]), 0.75 + 0.5 * e(i * 3 + k)); for (const s of [-1, 1]) lf.tri(p, nx, [nx[0] + sx * s * w + Math.cos(a) * 0.25, nx[1] - 0.22 - 0.25 * t, nx[2] + sz * s * w + Math.sin(a) * 0.25], sc3(gr, 0.7), gr, sc3(gr, 1.25)); }
        }
      } else if (T.trees === 'pine') {
        const H0 = 9 + e(1) * 6; get('beam').rod([x, 0, z], [x, H0 * 0.5, z], 0.22, 0.12, 7, 0.6, 1); const gr = hx(0x2f4a38), wh = [0.95, 0.98, 1.02];
        for (let k = 0; k < 6; k++) { const y0 = H0 * (0.16 + k * 0.135), R = (2.3 - k * 0.33) * (H0 / 12), n = hi ? 13 : 9, lf = get('leaf'), hh = H0 * 0.24; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283 + k, a1 = (i + 1) / n * 6.283 + k, am = (a0 + a1) / 2, rr = R * (0.8 + 0.4 * e(k * 13 + i)), tp = [x, y0 + hh, z], a = [x + Math.cos(a0) * R * 0.62, y0 + 0.12, z + Math.sin(a0) * R * 0.62], b = [x + Math.cos(a1) * R * 0.62, y0 + 0.12, z + Math.sin(a1) * R * 0.62], m = [x + Math.cos(am) * rr, y0 - 0.2, z + Math.sin(am) * rr], s = e(k * 7 + i) < 0.6 ? wh : sc3(gr, 1.5); lf.tri(tp, m, a, sc3(gr, 1.2), s, gr); lf.tri(tp, b, m, sc3(gr, 1.2), gr, s); } }
      } else if (T.trees === 'leaf') {
        const H0 = 6.5 + e(1) * 3; get('beam').rod([x, 0, z], [x + 0.2, H0, z], 0.26, 0.14, 7, 0.6, 1);
        const lf = get('leaf');
        for (let k = 0; k < 7; k++) {
          const a = e(k + 13) * 6.28, rr = k ? 1.35 : 0, R = 1.25 + e(k + 3) * 0.6, cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr, cy = H0 + (e(k + 23) - 0.3) * 1.7, gr = hx([0x4c6b33, 0x587a3a, 0x3f5c2c][k % 3]);
          lf.geo(new THREE.IcosahedronGeometry(R * 0.82, 1), new THREE.Matrix4().makeTranslation(cx, cy, cz), sc3(gr, 0.3));
          for (let i = 0, n = hi ? 210 : 120; i < n; i++) {
            const E = q => h2(i, k * 7 + q, Math.round(sd * 1e4)), u = E(1) * 6.283, v = Math.acos(1 - 2 * E(2)), d = R * (0.82 + 0.3 * E(3)), n0 = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], p = [cx + n0[0] * d, cy + n0[1] * d * 0.86, cz + n0[2] * d], z1 = 0.2 + E(4) * 0.2, r3 = q => (E(q) - 0.5) * 2 * z1, c = sc3(gr, 0.55 + 0.55 * (n0[1] * 0.5 + 0.5) + 0.5 * E(5));
            const A = [p[0] + r3(6), p[1] + r3(7), p[2] + r3(8)], B2 = [p[0] + r3(9), p[1] + r3(10), p[2] + r3(11)], C2 = [p[0] - r3(6) * 0.9, p[1] - r3(7) * 0.9 + z1 * 0.4, p[2] - r3(9) * 0.9], N = [n0[0] * 0.8, n0[1] * 0.8 + 0.35, n0[2] * 0.8]; for (const w of [A, B2, C2]) lf.v(w, N, 0, 0, c);
          }
        }
      }
    };
    spots.slice(0, q >= 1 ? 26 : 12).forEach(([c, r]) => { const p = c2w(c, r); tree(p.x, p.z, h2(c, r, 86)); });
    const ex = W * 1.5, ez = H * 1.5, ring = (i, n, pad) => { const a = i / n * 6.283 + h2(i, n, 87) * 0.2, k = 1 / Math.max(Math.abs(Math.cos(a)) / ex, Math.abs(Math.sin(a)) / ez), d = k + pad; return [Math.cos(a) * d + o0.x + ex - 1.5, Math.sin(a) * d + o0.z + ez - 1.5]; };
    if (T.trees === 'crane') {
      for (let k = 0; k < 4; k++) {     // liman vinçleri
        const [x, z] = ring(k, 4, 24), g = get('metal'), y = hx([0xc99a26, 0xb4472c][k % 2]), s = 3.2, Hc = 30; for (const [a, b] of [[-s, -s], [s, -s], [-s, s], [s, s]]) g.rod([x + a, 0, z + b], [x + a, Hc * 0.7, z + b], 0.35, 0.35, 5, y);
        for (let j = 1; j <= 3; j++) { const yy = Hc * 0.7 * j / 3; for (const [a, b, c, d] of [[-s, -s, s, -s], [-s, s, s, s], [-s, -s, -s, s], [s, -s, s, s]]) { g.rod([x + a, yy, z + b], [x + c, yy, z + d], 0.2, 0.2, 4, y); g.rod([x + a, yy - Hc * 0.23, z + b], [x + c, yy, z + d], 0.12, 0.12, 4, y); } }
        const dx = -Math.sign(x) || 1; for (const b of [-1.2, 1.2]) { g.rod([x - dx * 14, Hc * 0.74, z + b], [x + dx * 26, Hc * 0.74, z + b], 0.3, 0.3, 4, y); } for (let j = 0; j < 12; j++) g.rod([x - dx * 14 + dx * j * 3.4, Hc * 0.74, z - 1.2], [x - dx * 14 + dx * (j + 0.5) * 3.4, Hc * 0.74, z + 1.2], 0.1, 0.1, 4, y);
        g.rod([x, Hc * 0.7, z], [x, Hc, z], 0.3, 0.3, 5, y); g.rod([x, Hc, z], [x + dx * 20, Hc * 0.74, z], 0.08, 0.08, 4, dark); g.rod([x, Hc, z], [x - dx * 12, Hc * 0.74, z], 0.08, 0.08, 4, dark); get('paint').box(x - 1.2, Hc * 0.66, z - 1.2, x + 1.2, Hc * 0.74, z + 1.2, 1, hx(0xd8d8d0));
      }
      for (let k = 0; k < 40; k++) { const [x, z] = ring(k, 40, 5 + 14 * h2(k, 1, 88)), n = 2 + Math.floor(h2(k, 2, 88) * 4), al = h2(k, 3, 88) < 0.5; for (let j = 0; j < n; j++) { const col = hx([0x2f6a96, 0x9c3f2c, 0x3f7a55, 0xc08a2e, 0x7b8087][Math.floor(h2(k, j, 89) * 5)]), a = al ? 6 : 1.25, b = al ? 1.25 : 6; get('contain').box(x - a, j * 2.6, z - b, x + a, j * 2.6 + 2.55, z + b, 2.2, sc3(col, 1.7)); } }
    } else {
      for (let k = 0; k < 64; k++) { const [x, z] = ring(k, 64, 8 + 44 * h2(k, 1, 88)), hh = 6 + h2(k, 2, 88) * 8, a = 3 + h2(k, 3, 88) * 5, b = 3 + h2(k, 4, 88) * 5, m = 'wall' + (theme === 'snow' ? 0 : k % 3); get(m).box(x - a, 0, z - b, x + a, hh, z + b, T.mats[m][0] === 'plaster' ? 8 : 4, 0.95); get('trim').box(x - a - 0.15, hh, z - b - 0.15, x + a + 0.15, hh + 0.3, z + b + 0.15, 2, 1); if (T.snowcap) get('snowcap').box(x - a - 0.2, hh + 0.3, z - b - 0.2, x + a + 0.2, hh + 0.6, z + b + 0.2, 4, 1); }
      for (let k = 0; k < (q >= 1 ? 26 : 10); k++) { const [x, z] = ring(k, 26, 5 + 26 * h2(k, 5, 88)); tree(x, z, h2(k, 6, 88), 1.1); }
      if (theme === 'desert' || theme === 'town') for (let k = 0; k < 2; k++) {      // minare / çan kulesi
        const [x, z] = ring(k * 2 + 0.35, 4, 22 + k * 14), g = get('wall0'), us = 3; const col = 1.02;
        if (theme === 'desert') { g.rod([x, 0, z], [x, 20, z], 1.7, 1.45, 14, col, us); get('trim').rod([x, 20, z], [x, 20.8, z], 1.6, 2.3, 14, 0.95, us); get('trim').rod([x, 20.8, z], [x, 21.7, z], 2.3, 2.3, 14, 1, us); g.rod([x, 21.7, z], [x, 26, z], 1.05, 1, 12, col, us); get('paint').geo(new THREE.SphereGeometry(1.35, 16, 10, 0, 6.283, 0, 1.65), new THREE.Matrix4().makeTranslation(x, 26, z).multiply(new THREE.Matrix4().makeScale(1, 1.5, 1)), hx(0x4f8578)); get('metal').rod([x, 27.9, z], [x, 29.4, z], 0.07, 0.03, 6, hx(0xc9a24a)); }
        else { get('wall1').box(x - 2.4, 0, z - 2.4, x + 2.4, 20, z + 2.4, 8, 1); get('trim').box(x - 2.7, 20, z - 2.7, x + 2.7, 20.6, z + 2.7, 2, 1); const t = [x, 28, z], C = [[x - 2.8, 20.6, z - 2.8], [x + 2.8, 20.6, z - 2.8], [x + 2.8, 20.6, z + 2.8], [x - 2.8, 20.6, z + 2.8]]; for (let i = 0; i < 4; i++) get('paint').tri(C[(i + 1) % 4], C[i], t, hx(0x7a3b2c)); }
      }
    }
    // uzak tepeler (tek ağ, pusla solan)
    const hills = new RB(), hc = hx(({ desert: 0xb89a70, harbor: 0x6f7c86, snow: 0xe6edf4, town: 0x6d8754 })[theme]), rock = hx(({ desert: 0x96754e, harbor: 0x59666f, snow: 0x7f8b98, town: 0x55703f })[theme]), nh = 72, rows = 5, amp = { desert: 26, harbor: 14, snow: 62, town: 34 }[theme];
    const hp = (i, j) => { const a = (i % nh) / nh * 6.283, t = j / (rows - 1), n = Math.sin(a * 3 + 1) * 0.3 + Math.sin(a * 7 + 2) * 0.22 + Math.sin(a * 17) * 0.13 + 0.7 + (h2(i % nh, j, 97) - 0.5) * 0.35, d = 190 + t * 95; return [Math.cos(a) * d, -2 + Math.pow(t, 1.25) * amp * Math.max(0.12, n), Math.sin(a) * d]; };
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nh; i++) { const a = hp(i, j), b = hp(i + 1, j), c = hp(i + 1, j + 1), d = hp(i, j + 1), k1 = h2(i, j, 98) < 0.45 ? rock : hc, k2 = h2(i, j, 99) < 0.45 ? rock : hc; hills.tri(b, a, d, k1); hills.tri(b, d, c, k2); }

    // ================= MALZEMELER & AĞLAR =================
    const group = new THREE.Group(), mk = {}, needs = k => {
      if (T.mats[k]) return RealTex.material(T.mats[k][0], T.mats[k][1]);
      switch (k) {
        case 'crate': return RealTex.material('wood', { seed: 99, light: T.woodL, dark: T.woodD, planks: 5, small: 1 });
        case 'crate2': return T.metalCrate ? RealTex.material('sheet', { seed: 111, base: T.woodL2, ribs: 10, metal: 0.4, small: 1 }) : RealTex.material('wood', { seed: 111, light: T.woodL2, dark: T.woodD2, planks: 5, small: 1 });
        case 'beam': return RealTex.material('wood', { seed: 141, light: T.trees === 'palm' ? 0x9a7c55 : 0x7d6247, dark: 0x4a3522, planks: 4, small: 1 });
        case 'roof': return RealTex.material('roof', { seed: 151, base: T.roof || 0xa4553a, small: 1 });
        case 'contain': return RealTex.material('sheet', { seed: 161, base: 0x9a9a9a, ribs: 10, metal: 0.3, small: 1 });
        case 'snowcap': return RealTex.material('snow', { seed: 171, base: 0xf1f5fa, shade: 0xd3deeb, small: 1 });
        case 'paint': return RealTex.plain({ rough: 0.62 });
        case 'metal': return RealTex.plain({ rough: 0.42, metal: 0.75, env: 0.9 });
        case 'glass': return RealTex.plain({ rough: 0.08, metal: 0.55, env: 1 });
        case 'leaf': return RealTex.plain({ rough: 0.8, extra: { side: THREE.DoubleSide } });
        case 'cloth': return RealTex.plain({ rough: 0.95, extra: { side: THREE.DoubleSide } });
        case 'glow': return new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      }
      return RealTex.plain({});
    };
    const NOCAST = { sand: 1, tsand: 1, tiles: 1, tunnelFloor: 1, concrete: 1, glow: 1, glass: 1 };
    for (const k in B) { const m = B[k].mesh(needs(k)); m.name = k; m.receiveShadow = k !== 'glow'; m.castShadow = !NOCAST[k]; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); mk[k] = m.material; }
    const hm = hills.mesh(q >= 1 ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }) : new THREE.MeshLambertMaterial({ vertexColors: true })); group.add(hm);
    // oyun alanı dışındaki zemin
    const og = new THREE.PlaneGeometry(760, 760); og.rotateX(-Math.PI / 2); { const U = og.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 190, U.getY(i) * 190); og.setAttribute('color', new THREE.BufferAttribute(new Float32Array(U.count * 3).fill(0.95), 3)); }
    const om = new THREE.Mesh(og, theme === 'town' ? new THREE.MeshLambertMaterial({ color: hx3(0x74834f) }) : mk.sand || mk.tsand); om.position.y = -0.06; group.add(om);
    const sun = { x: T.sun[0], y: T.sun[1], z: T.sun[2] }, st = RealTex.sky(T.sky, sun);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); sky.renderOrder = -10; sky.name = 'sky'; group.add(sky);
    if (T.snowcap && q >= 1) group.add(snowfall(hi ? 2600 : 1300));
    RealTex.freeFields();
    return { group, T, skyTex: st, sun };
  }
  const hx3 = h => new THREE.Color(h).convertSRGBToLinear();
  // kar yağışı: kamera etrafında sarmalanan noktalar (tamamen GPU'da)
  function snowfall(n) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 36; p[i * 3 + 1] = Math.random() * 18; p[i * 3 + 2] = Math.random() * 36; s[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, h: { value: 600 } },
      vertexShader: 'attribute float sd; uniform float t,h; uniform vec3 c; varying float a; void main(){ vec3 B=vec3(36.,18.,36.); vec3 q=position; q.y-=t*(1.1+sd); q.x+=sin(t*.6+sd*30.)*.5+t*.35; q.z+=cos(t*.5+sd*20.)*.4; q=mod(q-c+B*.5,B)-B*.5+c; vec4 mv=modelViewMatrix*vec4(q,1.); float d=-mv.z; a=smoothstep(18.,6.,d)*smoothstep(.4,1.6,d); gl_PointSize=clamp((.022+.02*sd)*h/max(.1,d),1.,9.); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,r)*a*.85); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.name = 'snowfall'; o.onBeforeRender = (r, sc, cam) => { m.uniforms.t.value = performance.now() / 1000 % 3600; m.uniforms.c.value.setFromMatrixPosition(cam.matrixWorld); m.uniforms.h.value = r.domElement.height; }; return o;
  }
  return { build, TH };
})();
