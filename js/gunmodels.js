// Ayrıntılı silah modelleri: yan profilden (silüet) kalınlık verilerek üretilir + silindirik parçalar
// Koordinat: u = ileri (namlu yönü), v = yukarı. Namlu ekseni v = 0. Kabza/tetik u ≈ 0.
'use strict';
const GunModels = (function () {
  const mc = {};
  // Gerçekçi stil: metal yansıması, polimer dokusu, ahşap damarı ve kenar aşınması gölgelendiricide (nesne uzayında) hesaplanır
  const REAL = typeof Tex !== 'undefined' && Tex.REAL && S.graphics >= 1, SEG = REAL ? (S.graphics >= 2 ? 2 : 1.5) : 1;
  const GLSL = `
    varying highp vec3 vObj; uniform float uKind;
    float gh( highp vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
    float gn( highp vec3 x ) { highp vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( mix( gh( i ), gh( i + vec3( 1, 0, 0 ) ), f.x ), mix( gh( i + vec3( 0, 1, 0 ) ), gh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( gh( i + vec3( 0, 0, 1 ) ), gh( i + vec3( 1, 0, 1 ) ), f.x ), mix( gh( i + vec3( 0, 1, 1 ) ), gh( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
    float gRough, gMetal, gWear;`;
  // köşe rengi: r = aşınma (kenar), g = oyuk gölgesi. mapGLSL verilirse (skin) taban renginin üstüne karıştırılır.
  function patch(sh, kind, mapGLSL) {
    sh.uniforms.uKind = { value: kind };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <map_fragment>', mapGLSL ? '' : '#include <map_fragment>')
      .replace('#include <color_fragment>', `
        float fw = length( fwidth( vObj ) ), nA = gn( vObj * 26.0 + 3.0 ), nB = mix( gn( vObj * 190.0 ), 0.5, smoothstep( 0.002, 0.006, fw ) ), scr = gn( vec3( vObj.x * 40.0, vObj.y * 260.0 + vObj.z * 30.0, vObj.z * 9.0 ) );
        gRough = 0.0; gMetal = 0.0;
        if ( uKind > 1.5 ) { float ring = gn( vec3( vObj.x * 70.0, vObj.y * 95.0 + nA * 2.2, vObj.z * 6.0 ) ), fib = gn( vec3( vObj.x * 300.0, vObj.y * 420.0, vObj.z * 16.0 ) ); diffuseColor.rgb *= mix( vec3( 0.34, 0.24, 0.17 ), vec3( 1.18, 1.06, 0.9 ), clamp( ring * 0.75 + fib * 0.35 - 0.05, 0.0, 1.0 ) ) * ( 0.85 + 0.3 * nA ); gRough = ( fib - 0.5 ) * 0.25; }
        else { diffuseColor.rgb *= 0.82 + 0.36 * nA; gRough = ( nA - 0.5 ) * 0.26 + ( scr - 0.5 ) * ( uKind < 0.5 ? 0.2 : 0.06 ) + ( nB - 0.5 ) * 0.1; }
        ${mapGLSL || ''}
        gWear = clamp( vColor.r * smoothstep( 0.3, 0.72, nB * 0.55 + nA * 0.6 ), 0.0, 1.0 ) * ( uKind < 0.5 ? 0.85 : 0.35 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uKind < 0.5 ? vec3( 0.42, 0.42, 0.43 ) : diffuseColor.rgb * 2.4 + 0.03, gWear ) * vColor.g; gMetal = uKind < 0.5 ? gWear * 0.3 : 0.0; gRough -= gWear * 0.08;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp( roughnessFactor + gRough, 0.12, 1.0 );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = clamp( metalnessFactor + gMetal, 0.0, 1.0 );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if ( uKind > 0.5 && fw < 0.004 ) { highp vec3 q = uKind > 1.5 ? vObj * vec3( 260.0, 340.0, 14.0 ) : vec3( dot( vObj, vec3( 0.62, 0.55, 0.56 ) ), dot( vObj, vec3( -0.68, 0.73, 0.04 ) ), dot( vObj, vec3( -0.39, -0.4, 0.83 ) ) ) * 1150.0; float n0 = gn( q ); vec3 gd = vec3( gn( q + vec3( 0.6, 0, 0 ) ), gn( q + vec3( 0, 0.6, 0 ) ), gn( q + vec3( 0, 0, 0.6 ) ) ) - n0; normal = normalize( normal - ( viewMatrix * vec4( gd, 0.0 ) ).xyz * ( 1.0 - smoothstep( 0.0008, 0.004, fw ) ) * ( uKind > 1.5 ? 0.3 : 0.26 ) ); }`);
  }
  function realMat(color, kind, rough, metal) {      // kind: 0 metal, 1 polimer/boya, 2 ahşap
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true });
    m.userData.gun = kind; m.onBeforeCompile = sh => patch(sh, kind); m.customProgramCacheKey = () => 'gunreal'; RealTex.regEnv(m, 1); return m;
  }
  function M(color, kind) {
    const k = color + (kind || 'p');
    if (mc[k]) return mc[k];
    // renkler sRGB olarak verilir; doğrusal uzaya çevrilir (aksi halde soluk/gri görünür)
    const col = new THREE.Color(color).convertSRGBToLinear();
    if (REAL) { const l = (col.r + col.g + col.b) / 3; return (mc[k] = kind === 'matte' ? realMat(l > 0.04 && l < 0.4 ? col.multiplyScalar(0.62) : col, 1, 0.6, 0) : realMat(l < 0.1 ? col.multiplyScalar(2.6) : col, 0, l < 0.1 ? 0.4 : 0.3, l < 0.1 ? 0.72 : 0.9)); }
    if (kind === 'matte') mc[k] = new THREE.MeshLambertMaterial({ color: col });
    else mc[k] = new THREE.MeshPhongMaterial({ color: col, specular: 0x222222, shininess: 30 });
    return mc[k];
  }
  let woodTex = null;
  function wood(tint) {
    const k = 'wood' + tint; if (mc[k]) return mc[k];
    if (REAL) { const m = (mc[k] = realMat(new THREE.Color(0x7c4a2b).convertSRGBToLinear().multiply(new THREE.Color(tint)), 2, 0.42, 0)); m.userData.wood = 1; return m; }
    if (!woodTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#8a5a2c'; x.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${40 + Math.random() * 50},${20 + Math.random() * 25},5,${0.25 + Math.random() * 0.3})`; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * 64; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(20, y + (Math.random() - 0.5) * 6, 44, y + (Math.random() - 0.5) * 6, 64, y); x.stroke(); }
      woodTex = new THREE.CanvasTexture(c); woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(5, 3); woodTex.encoding = THREE.sRGBEncoding;
      if (typeof Tex !== 'undefined' && Tex.RETRO) { woodTex.magFilter = THREE.NearestFilter; }
    }
    mc[k] = new THREE.MeshPhongMaterial({ map: woodTex, color: new THREE.Color(tint), specular: 0x120c06, shininess: 14 });
    return mc[k];
  }
  // silüetten kalınlıklı parça; pah (bevel) yüzeyleri "aşınma" olarak işaretlenir
  // köşeleri r yarıçapla yuvarlayan yol (p[2] verilirse o köşeye özel yarıçap)
  function path(pts, r, P) {
    const n = pts.length, at = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(0.42, d / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    pts.forEach((p, i) => { const R = p[2] === undefined ? r : p[2], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; if (R > 0) { const q = at(p, a, R), w = at(p, b, R); i ? P.lineTo(q[0], q[1]) : P.moveTo(q[0], q[1]); P.quadraticCurveTo(p[0], p[1], w[0], w[1]); } else i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]); });
    P.closePath(); return P;
  }
  function ext(pts, depth, m, bevel, holes, r) {
    bevel = bevel === undefined ? 0.004 : bevel;
    const sh = new THREE.Shape();
    if (REAL) { path(pts, r === undefined ? (bevel >= 0.002 ? 0.007 : 0) : r, sh); (holes || []).forEach(h => sh.holes.push(path(h, 0.008, new THREE.Path()))); }
    else pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
    const d = Math.max(0.001, depth - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: REAL && bevel >= 0.005 ? 2 : 1, steps: 1, curveSegments: REAL ? 5 : 3 });
    g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2);
    if (REAL) {
      const P = g.attributes.position, c = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i += 3) { const a = [0, 1, 2].map(k => Math.abs(P.getX(i + k))), w = Math.max(...a) - Math.min(...a) > bevel * 0.25 && Math.min(...a) > d / 2 - 1e-5 ? 1 : 0; for (let k = 0; k < 3; k++) { c[(i + k) * 3] = w; c[(i + k) * 3 + 1] = 1; } }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    return new THREE.Mesh(g, m);
  }
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  // pahlı silindir (kenar halkası aşınır)
  function chamfer(r0, r1, len, seg) {
    const c = Math.min(0.0016, len * 0.2, Math.min(r0, r1) * 0.25), p = [], n = [], col = [], R = [[r0 - c, -len / 2], [r0, -len / 2 + c], [r1, len / 2 - c], [r1 - c, len / 2]];
    const A = (r, y, a, nr, ny, w) => { const l = Math.hypot(nr, ny) || 1; p.push(Math.cos(a) * r, y, -Math.sin(a) * r); n.push(Math.cos(a) * nr / l, ny / l, -Math.sin(a) * nr / l); col.push(w, 1, 0); };
    for (let i = 0; i < seg; i++) {
      const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319;
      for (let k = 0; k < 3; k++) { const [ra, ya] = R[k], [rb, yb] = R[k + 1], nr = yb - ya, ny = ra - rb, w = k === 1 ? 0 : 1; A(ra, ya, a, nr, ny, w); A(ra, ya, b, nr, ny, w); A(rb, yb, b, nr, ny, w); A(ra, ya, a, nr, ny, w); A(rb, yb, b, nr, ny, w); A(rb, yb, a, nr, ny, w); }
      A(0, -len / 2, 0, 0, -1, 0); A(R[0][0], -len / 2, b, 0, -1, 0); A(R[0][0], -len / 2, a, 0, -1, 0); A(0, len / 2, 0, 0, 1, 0); A(R[3][0], len / 2, a, 0, 1, 0); A(R[3][0], len / 2, b, 0, 1, 0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }
  const cylG = (rt, rb, len, seg) => REAL ? chamfer(rb, rt, len, Math.max(seg, Math.round(seg * SEG))) : new THREE.CylinderGeometry(rt, rb, len, seg);
  function cyl(r0, r1, len, m, uc, v, seg, x) {
    const mesh = new THREE.Mesh(cylG(r1, r0, len, seg || 10), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(x || 0, v || 0, -uc); return mesh;
  }
  function bx(w, h, len, m, uc, v, x) {
    const mn = Math.min(w, h, len); let mesh;
    if (REAL && mn > 0.0045 && m.userData.gun !== undefined) { mesh = ext(rect(-len / 2, len / 2, -h / 2, h / 2).map(p => [p[0] * (1 - 2 * mn * 0.12 / len), p[1] * (1 - 2 * mn * 0.12 / h)]), w, m, mn * 0.12, null, 0); }
    else mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), m);
    mesh.position.set(x || 0, v, -uc); return mesh;
  }
  function vcyl(r, h, m, uc, v, x, seg) { const mesh = new THREE.Mesh(cylG(r, r, h, seg || 8), m); mesh.position.set(x || 0, v, -uc); return mesh; }
  function xcyl(r, len, m, uc, v, x) { const mesh = new THREE.Mesh(cylG(r, r, len, 8), m); mesh.rotation.z = Math.PI / 2; mesh.position.set(x || 0, v, -uc); return mesh; }

  // ---- gerçekçi stilde ek ayrıntılar (düşük stillerde boş geçer) ----
  let lensM = null; const lens = () => lensM || (lensM = REAL ? RealTex.regEnv(new THREE.MeshStandardMaterial({ color: 0x1a0c2c, roughness: 0.05, metalness: 0.95 }), 1.6) : M(C.glass));
  const CK = () => M(0x0b0b0c, 'matte');
  // gövde: kovan atma penceresi + sürgü, pimler, emniyet mandalı. w = gövde kalınlığı
  function rcv(g, w, o) {
    if (!REAL) return; o = o || {}; const p = o.port || [0.03, 0.1, 0.014], st = M(C.steel), hw = w / 2;
    if (o.port !== null) { g.add(bx(0.0012, 0.02, p[1] - p[0], CK(), (p[0] + p[1]) / 2, p[2], hw)); g.add(bx(0.003, 0.012, (p[1] - p[0]) * 0.62, M(0xb4b7bb), (p[0] + p[1]) / 2 - (p[1] - p[0]) * 0.14, p[2], hw - 0.0005)); g.add(bx(0.003, 0.0022, p[1] - p[0] + 0.006, st, (p[0] + p[1]) / 2, p[2] - 0.0115, hw)); }
    for (const [u, v] of o.pins || [[-0.03, -0.012], [0.022, -0.012]]) g.add(xcyl(0.0032, w + 0.0024, M(C.grey), u, v));
    if (o.sel !== null) { const s2 = o.sel || [-0.012, -0.004]; for (const x of [-hw - 0.001, hw + 0.001]) { g.add(xcyl(0.0052, 0.003, st, s2[0], s2[1], x)); const l = ext(rect(-0.003, 0.02, -0.0022, 0.0022), 0.003, st, 0.0006); l.position.set(x, s2[1], -s2[0]); g.add(l); } }
  }
  // şarjör gövdesindeki preslenmiş oluklar
  function ribs(g, pts, w, m) { if (!REAL) return; for (const [a, b] of pts) for (const x of [-w / 2, w / 2]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = ext(rect(-L / 2, L / 2, -0.0016, 0.0016), 0.0022, m, 0.0007); k.position.set(x, (a[1] + b[1]) / 2, -(a[0] + b[0]) / 2); k.rotation.x = Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(k); } }
  // el kundağı üstünde yanlamasına oluk/havalandırma
  function vents(g, us, v, h, len, w, m) { if (!REAL) return; for (const u of us) g.add(ext([[u - len / 2, v - h / 2], [u + len / 2, v - h / 2], [u + len / 2, v + h / 2], [u - len / 2, v + h / 2]], w, m || CK(), 0.0006)); }
  const C = { steel: 0x212326, dark: 0x17181a, poly: 0x1c1d20, grey: 0x55585c, silver: 0x9a9da2, olive: 0x4a5a36, tan: 0x8b7a55, woodA: 0xb9793a, woodD: 0x7a4a22, od: 0x3a4030, glass: 0x1a2a3a };

  // ---- ortak parçalar ----
  function grip(g, m, u, slant, len) {
    const s = slant === undefined ? 0.035 : slant, L = len || 0.1;
    if (!REAL) { g.add(ext([[u - 0.012, -0.03], [u + 0.03, -0.03], [u + 0.03 - s, -0.03 - L], [u - 0.02 - s, -0.03 - L]], 0.032, m, 0.006)); return; }
    const F = t => u + 0.03 - s * t + 0.0035 * Math.cos(t * 6.283 * 2.6), P = [[u - 0.02, -0.026], [u + 0.032, -0.028]]; for (let i = 1; i <= 9; i++) P.push([F(i / 9), -0.03 - L * i / 9]); P.push([u - 0.022 - s, -0.034 - L]); P.push([u - 0.017 - s * 0.6, -0.03 - L * 0.55]); P.push([u - 0.012, -0.045]);
    g.add(ext(P, 0.033, m, 0.0085)); for (let i = 0; i < 7; i++) { const t = 0.2 + i * 0.1, k = ext([[u - 0.008 - s * t, -0.03 - L * t], [u + 0.02 - s * t, -0.03 - L * t], [u + 0.02 - s * t, -0.0275 - L * t], [u - 0.008 - s * t, -0.0275 - L * t]], 0.0342, m, 0.0005); g.add(k); }
  }
  function triggerGuard(g, m, u0, u1, v) {
    g.add(bx(0.008, 0.005, u1 - u0, m, (u0 + u1) / 2, v)); g.add(bx(0.008, Math.abs(v) - 0.028, 0.005, m, u1, (v - 0.03) / 2 - 0.001));
    if (REAL) { const a = u0 + (u1 - u0) * 0.42; g.add(ext([[a - 0.004, -0.03], [a + 0.004, -0.03], [a + 0.0035, -0.042], [a + 0.007, -0.055], [a + 0.003, -0.056], [a - 0.002, -0.044]], 0.007, M(C.grey), 0.001)); }
    else g.add(bx(0.005, 0.022, 0.006, m, u0 + (u1 - u0) * 0.45, -0.042));
  }
  function scope(g, u, v, len, r, m) {
    const mm = m || M(C.dark);
    g.add(cyl(r * 0.62, r * 0.62, len, mm, u, v, 12));
    g.add(cyl(r * 0.62, r, len * 0.22, mm, u + len * 0.5, v, 12)); g.add(cyl(r, r, len * 0.12, mm, u + len * 0.67, v, 12));
    g.add(cyl(r * 0.85, r * 0.62, len * 0.16, mm, u - len * 0.5, v, 12)); g.add(cyl(r * 0.85, r * 0.85, len * 0.1, mm, u - len * 0.62, v, 12));
    g.add(cyl(r * 0.9, r * 0.9, 0.004, lens(), u + len * 0.735, v, 12)); g.add(cyl(r * 0.75, r * 0.75, 0.004, lens(), u - len * 0.675, v, 12));
    g.add(vcyl(r * 0.42, r * 0.9, mm, u, v + r * 0.75)); g.add(xcyl(r * 0.42, r * 1.0, mm, u, v, r * 0.7));
    for (const du of [-len * 0.28, len * 0.28]) { g.add(bx(r * 1.5, v - 0.03, 0.018, mm, u + du, (v + 0.03) / 2 - r * 0.15)); if (REAL) { g.add(cyl(r * 0.76, r * 0.76, 0.017, mm, u + du, v, 14)); for (const x of [-r * 0.8, r * 0.8]) g.add(vcyl(0.0026, r * 0.9, M(C.grey), u + du, v, x, 6)); } }
    if (REAL) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.add(bx(0.0022, r * 0.5, 0.0022, M(C.steel), u + Math.sin(a) * r * 0.42, v + r * 0.95, Math.cos(a) * r * 0.42)); } for (let i = 0; i < 3; i++) g.add(cyl(r * 0.88, r * 0.88, 0.003, M(C.steel), u - len * (0.46 + i * 0.035), v, 14)); }
  }
  function suppressor(g, u, len, r) { g.add(cyl(r, r, len, M(C.dark), u + len / 2, 0, 12)); g.add(cyl(r * 0.75, r * 0.75, 0.012, M(C.steel), u + 0.004, 0, 10)); if (REAL) { for (let i = 0; i < 3; i++) g.add(cyl(r * 1.02, r * 1.02, 0.003, M(C.steel), u + 0.02 + i * 0.009, 0, 14)); g.add(cyl(r * 1.02, r * 1.02, 0.006, M(C.steel), u + len - 0.008, 0, 14)); g.add(cyl(r * 0.45, r * 0.45, 0.002, CK(), u + len, 0, 10)); } return u + len; }
  function flashHider(g, u, r) {
    g.add(cyl(r, r, 0.045, M(C.dark), u + 0.02, 0, 8));
    if (REAL) { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3, b = bx(0.0034, 0.0016, 0.024, CK(), u + 0.027, Math.sin(a) * r, Math.cos(a) * r); b.rotation.z = Math.PI / 2 + a; g.add(b); } g.add(cyl(r * 0.62, r * 0.62, 0.002, CK(), u + 0.0432, 0, 10)); g.add(cyl(r * 1.12, r * 1.12, 0.005, M(C.steel), u + 0.001, 0, 10)); }
    return u + 0.045;
  }
  function rail(g, u0, u1, v) { g.add(bx(0.022, 0.008, u1 - u0, M(C.dark), (u0 + u1) / 2, v)); const n = Math.floor((u1 - u0) / 0.025); for (let i = 0; i < n; i++) g.add(bx(0.024, 0.004, 0.008, M(C.steel), u0 + 0.012 + i * 0.025, v + 0.005)); }

  // ---- UZUN SİLAHLAR ----
  const B = {};
  B.ak47 = (g, o) => {
    const st = M(C.steel), w = wood(o && o.wood || 0xffffff);
    g.add(ext([[-0.11, -0.03], [0.17, -0.03], [0.17, 0.02], [0.13, 0.036], [-0.09, 0.036], [-0.11, 0.02]], 0.046, st));         // gövde + toz kapağı
    g.add(ext([[-0.11, 0.022], [-0.11, -0.028], [-0.2, -0.045], [-0.36, -0.085], [-0.375, -0.08], [-0.375, 0.0], [-0.34, 0.012]], 0.04, w, 0.007)); // dipçik
    g.add(ext([[0.17, -0.034], [0.37, -0.03], [0.37, 0.004], [0.17, 0.006]], 0.046, w, 0.007));                                  // alt el kundağı
    g.add(ext([[0.19, 0.012], [0.35, 0.012], [0.35, 0.038], [0.19, 0.04]], 0.036, w, 0.007));                                    // üst (gaz tüpü) kundağı
    g.add(cyl(0.008, 0.008, 0.2, st, 0.45, 0.026, 8));                                                                           // gaz tüpü
    g.add(cyl(0.0095, 0.0095, 0.36, st, 0.52, 0, 10));                                                                           // namlu
    g.add(bx(0.022, 0.05, 0.022, st, 0.55, 0.018)); g.add(bx(0.006, 0.05, 0.006, st, 0.64, 0.03)); g.add(bx(0.03, 0.012, 0.012, st, 0.64, 0.058)); // gaz bloğu & arpacık
    g.add(bx(0.02, 0.012, 0.07, st, 0.2, 0.046));                                                                                // gez
    g.add(ext([[0.085, -0.03], [0.14, -0.03], [0.165, -0.1], [0.215, -0.2], [0.165, -0.225], [0.115, -0.13]], 0.03, st, 0.004)); // muz şarjör
    grip(g, w, 0.0, 0.03, 0.1); triggerGuard(g, st, 0.015, 0.08, -0.068);
    g.add(xcyl(0.006, 0.03, st, 0.1, 0.012, 0.032));                                                                             // kurma kolu
    if (REAL) {
      rcv(g, 0.046, { port: [0.035, 0.125, 0.021], sel: null, pins: [[-0.03, -0.008], [0.012, -0.01], [0.026, 0.004]] });
      for (const u of [-0.055, -0.03, -0.005, 0.02]) g.add(ext([[u, 0.0355], [u + 0.007, 0.0355], [u + 0.007, 0.0375], [u, 0.0375]], 0.038, st, 0.0008));     // toz kapağı kaburgaları
      { const l = ext([[-0.055, 0.004], [0.075, 0.0], [0.092, 0.006], [0.092, 0.0], [0.07, -0.0075], [-0.05, -0.006]], 0.0028, st, 0.0007); l.position.x = 0.0245; g.add(l); }                                  // emniyet kolu
      for (const [u, v] of [[-0.095, 0.004], [-0.095, -0.018], [0.155, -0.018], [0.155, 0.004], [0.06, -0.022]]) g.add(xcyl(0.0036, 0.0485, M(C.grey), u, v));      // perçinler
      ribs(g, [[[0.1, -0.045], [0.129, -0.13]], [[0.129, -0.13], [0.176, -0.212]], [[0.122, -0.045], [0.147, -0.115]], [[0.147, -0.115], [0.194, -0.2]]], 0.03, st);
      g.add(ext([[0.158, -0.223], [0.212, -0.196], [0.216, -0.204], [0.162, -0.232]], 0.034, st, 0.0015));                       // şarjör tabanı
      vents(g, [0.215, 0.25, 0.285, 0.32], 0.026, 0.007, 0.02, 0.0372); for (const v of [-0.024, -0.016, -0.008]) g.add(ext(rect(0.19, 0.35, v, v + 0.0022), 0.0475, w, 0.0005));
      g.add(ext(rect(0.168, 0.182, -0.036, 0.041), 0.049, st, 0.002)); g.add(ext(rect(0.366, 0.38, -0.033, 0.037), 0.044, st, 0.002)); g.add(cyl(0.0032, 0.0032, 0.29, st, 0.5, -0.0165, 6)); g.add(ext([[-0.378, -0.083], [-0.374, -0.083], [-0.374, 0.002], [-0.378, 0.002]], 0.038, st, 0.001));
      g.add(bx(0.014, 0.01, 0.004, st, 0.168, 0.054)); for (const x of [-0.009, 0.009]) g.add(bx(0.0035, 0.024, 0.01, st, 0.64, 0.066, x)); g.add(xcyl(0.004, 0.03, st, 0.4, -0.024)); g.add(xcyl(0.004, 0.044, st, -0.3, -0.052));
    }
    return flashHider(g, 0.7, 0.011);
  };
  B.galil = (g) => {
    const st = M(C.steel), p = M(C.poly, 'matte');
    g.add(ext([[-0.11, -0.03], [0.17, -0.03], [0.17, 0.024], [0.13, 0.038], [-0.1, 0.038], [-0.11, 0.02]], 0.046, st));
    g.add(cyl(0.012, 0.012, 0.24, st, -0.23, 0.01, 8)); g.add(ext([[-0.33, 0.03], [-0.36, 0.03], [-0.365, -0.07], [-0.335, -0.07]], 0.03, p)); g.add(bx(0.01, 0.01, 0.22, st, -0.23, -0.05)); // iskelet dipçik
    g.add(ext([[0.17, -0.036], [0.38, -0.032], [0.38, 0.03], [0.17, 0.034]], 0.05, p, 0.008));
    g.add(cyl(0.0095, 0.0095, 0.32, st, 0.52, 0, 10)); g.add(bx(0.006, 0.05, 0.006, st, 0.6, 0.03)); g.add(bx(0.02, 0.012, 0.05, st, -0.05, 0.046));
    g.add(ext([[0.085, -0.03], [0.14, -0.03], [0.16, -0.12], [0.2, -0.24], [0.15, -0.26], [0.11, -0.14]], 0.03, st, 0.004));
    grip(g, p, 0.0, 0.03, 0.1); triggerGuard(g, st, 0.015, 0.08, -0.068);
    rcv(g, 0.046, { port: [0.035, 0.125, 0.018] }); ribs(g, [[[0.1, -0.045], [0.127, -0.15]], [[0.127, -0.15], [0.165, -0.245]], [[0.122, -0.045], [0.146, -0.14]]], 0.03, st); vents(g, [0.21, 0.245, 0.28, 0.315, 0.35], 0.012, 0.008, 0.02, 0.0512);
    return flashHider(g, 0.68, 0.011);
  };
  function ar15(g, o) {
    const st = M(C.steel), p = M(C.poly, 'matte');
    g.add(ext([[-0.1, -0.03], [0.15, -0.03], [0.15, 0.034], [-0.1, 0.034]], 0.044, st));                    // alt/üst gövde
    g.add(ext([[0.02, -0.03], [0.08, -0.03], [0.08, -0.05], [0.03, -0.05]], 0.044, st));                    // şarjör yuvası çıkıntısı
    g.add(cyl(0.014, 0.014, 0.2, st, -0.2, 0.012, 10));                                                     // tampon borusu
    g.add(ext([[-0.2, 0.034], [-0.325, 0.034], [-0.335, -0.085], [-0.3, -0.085], [-0.27, -0.025], [-0.2, -0.015]], 0.042, p, 0.006)); // teleskopik dipçik
    const hgL = o.hg || 0.24;
    g.add(cyl(0.026, 0.026, hgL, p, 0.15 + hgL / 2, 0.002, 10));                                           // yuvarlak el kundağı
    rail(g, -0.08, 0.14, 0.04);
    if (!o.scope) { g.add(ext([[-0.07, 0.044], [0.08, 0.044], [0.07, 0.078], [0.03, 0.082], [-0.05, 0.082]], 0.022, st, 0.004)); g.add(bx(0.012, 0.012, 0.11, M(C.dark), 0.01, 0.062)); } // taşıma kulpu
    const bl = o.barrel || 0.2, b0 = 0.15 + hgL;
    g.add(cyl(0.0085, 0.0085, bl, st, b0 + bl / 2, 0, 10));
    g.add(ext([[b0 + 0.01, 0.0], [b0 + 0.05, 0.0], [b0 + 0.036, 0.078], [b0 + 0.024, 0.078]], 0.02, st, 0.003)); // A-çerçeve arpacık
    g.add(ext([[0.045, -0.03], [0.1, -0.03], [0.125, -0.19], [0.075, -0.2]], 0.026, M(C.grey), 0.004));      // STANAG şarjör
    grip(g, p, 0.0, 0.035, 0.1); triggerGuard(g, st, 0.015, 0.075, -0.066);
    g.add(xcyl(0.007, 0.012, st, 0.06, 0.012, 0.027));
    if (REAL) {
      rcv(g, 0.044, { port: [0.025, 0.098, 0.014], pins: [[-0.065, -0.016], [0.13, -0.016], [-0.018, -0.02], [0.012, -0.02]], sel: [-0.04, -0.006] });
      { const d = ext(rect(0.025, 0.098, -0.006, 0.0025), 0.003, st, 0.0008); d.position.x = 0.0235; g.add(d); const f = ext([[0.02, 0.0], [0.024, 0.0], [0.013, 0.026], [0.002, 0.026], [0.0, 0.018]], 0.005, st, 0.001); f.position.x = 0.0225; g.add(f); }           // toz kapağı, kovan saptırıcı
      const fa = xcyl(0.0065, 0.016, st, -0.018, 0.016, 0.024); fa.rotation.y = 0.5; g.add(fa); g.add(xcyl(0.005, 0.005, st, 0.108, -0.012, 0.0235)); { const b = ext(rect(0.06, 0.066, -0.016, 0.006), 0.004, st, 0.0008); b.position.x = -0.0235; g.add(b); }    // ileri itici, şarjör mandalı, sürgü tutucu
      g.add(ext([[-0.112, 0.028], [-0.092, 0.028], [-0.092, 0.036], [-0.112, 0.036]], 0.05, st, 0.0015)); g.add(ext(rect(0.144, 0.158, -0.031, 0.031), 0.058, st, 0.004));                    // kurma kolu, delta halkası
      for (let i = 0; i < 9; i++) g.add(cyl(0.0268, 0.0268, 0.0045, p, 0.175 + i * (hgL - 0.045) / 8, 0.002, 12)); vents(g, [0, 1, 2, 3, 4, 5].map(i => 0.19 + i * (hgL - 0.08) / 5), 0.002, 0.007, 0.014, 0.0538); g.add(cyl(0.028, 0.028, 0.006, st, 0.15 + hgL - 0.003, 0.002, 14));
      ribs(g, [[[0.062, -0.055], [0.086, -0.18]], [[0.082, -0.055], [0.106, -0.178]]], 0.026, M(C.grey)); g.add(ext([[0.07, -0.197], [0.127, -0.187], [0.129, -0.195], [0.071, -0.206]], 0.03, CK(), 0.0015));
      for (let i = 0; i < 4; i++) g.add(cyl(0.0148, 0.0148, 0.003, CK(), -0.13 - i * 0.017, 0.012, 12)); g.add(ext([[-0.337, -0.086], [-0.331, -0.086], [-0.321, 0.035], [-0.327, 0.035]], 0.044, CK(), 0.001)); g.add(xcyl(0.005, 0.046, st, -0.29, -0.07));
      g.add(xcyl(0.0035, 0.023, M(C.grey), b0 + 0.02, 0.01)); g.add(xcyl(0.0035, 0.023, M(C.grey), b0 + 0.04, 0.01));
    }
    const tip = b0 + bl;
    return o.supp ? suppressor(g, tip - 0.02, 0.2, 0.019) : flashHider(g, tip, 0.011);
  }
  B.m4a4 = g => ar15(g, { hg: 0.24, barrel: 0.2 });
  B.m4a1s = g => ar15(g, { hg: 0.26, barrel: 0.1, supp: true });
  B.famas = (g) => {
    const p = M(0x2a2e2b, 'matte'), st = M(C.steel);
    g.add(ext([[-0.33, -0.05], [-0.1, -0.045], [0.2, -0.035], [0.3, -0.02], [0.3, 0.03], [-0.33, 0.03]], 0.05, p, 0.008));           // bullpup gövde
    g.add(ext([[-0.12, 0.03], [-0.1, 0.085], [0.22, 0.085], [0.26, 0.03]], 0.018, p, 0.004)); g.add(bx(0.012, 0.03, 0.3, M(C.dark), 0.07, 0.045)); // uzun taşıma kulpu
    g.add(cyl(0.0085, 0.0085, 0.2, st, 0.4, 0, 10));
    g.add(ext([[-0.21, -0.048], [-0.16, -0.047], [-0.15, -0.2], [-0.2, -0.2]], 0.026, st, 0.004));                                    // arkada düz şarjör
    grip(g, p, 0.0, 0.03, 0.095); triggerGuard(g, p, 0.01, 0.1, -0.075);
    rcv(g, 0.05, { port: [-0.2, -0.13, 0.01], pins: [[-0.28, 0.0], [0.05, -0.01], [0.17, -0.008]] }); vents(g, [-0.02, 0.03, 0.08, 0.13, 0.18], 0.058, 0.018, 0.03, 0.0195); ribs(g, [[[-0.195, -0.06], [-0.187, -0.19]], [[-0.172, -0.06], [-0.165, -0.19]]], 0.026, st);
    return flashHider(g, 0.5, 0.012);
  };
  B.aug = (g) => {
    const p = M(0x4b5a44, 'matte'), st = M(C.steel);
    g.add(ext([[-0.36, -0.07], [-0.14, -0.06], [-0.05, -0.03], [0.24, -0.028], [0.24, 0.03], [-0.36, 0.03]], 0.05, p, 0.009));
    g.add(ext([[-0.26, -0.06], [-0.2, -0.058], [-0.17, -0.2], [-0.23, -0.21]], 0.028, M(0x3a3f33, 'matte'), 0.004));                  // yarı saydam şarjör
    g.add(cyl(0.0095, 0.0095, 0.3, st, 0.39, 0, 10));
    g.add(ext([[0.25, -0.01], [0.28, -0.01], [0.3, -0.11], [0.27, -0.11]], 0.026, p, 0.006));                                         // katlanır ön kabza
    scope(g, 0.03, 0.075, 0.2, 0.02); grip(g, p, 0.0, 0.03, 0.1); g.add(ext([[0.02, -0.04], [0.11, -0.04], [0.1, -0.13], [0.0, -0.13]], 0.012, p, 0.003));
    rcv(g, 0.05, { port: [-0.26, -0.18, 0.004], pins: [[-0.1, 0.0], [0.19, 0.0]] }); ribs(g, [0, 1, 2, 3].map(i => [[-0.245 + i * 0.007, -0.08 - i * 0.03], [-0.19 + i * 0.007, -0.08 - i * 0.03]]), 0.028, M(0x2c3126, 'matte')); vents(g, [0.17, 0.195, 0.22], 0.004, 0.016, 0.008, 0.0512);
    return flashHider(g, 0.54, 0.012);
  };
  B.sg553 = (g) => {
    const p = M(0x33372f, 'matte'), st = M(C.steel);
    g.add(ext([[-0.11, -0.03], [0.17, -0.03], [0.17, 0.034], [-0.11, 0.034]], 0.046, st));
    g.add(ext([[-0.11, 0.03], [-0.34, 0.03], [-0.35, -0.08], [-0.31, -0.08], [-0.28, -0.02], [-0.11, -0.02]], 0.036, p, 0.006));      // katlanır iskelet dipçik
    g.add(ext([[0.17, -0.036], [0.37, -0.03], [0.37, 0.032], [0.17, 0.036]], 0.05, p, 0.008));
    g.add(cyl(0.009, 0.009, 0.24, st, 0.49, 0, 10)); g.add(bx(0.006, 0.045, 0.006, st, 0.56, 0.028));
    g.add(ext([[0.08, -0.03], [0.135, -0.03], [0.15, -0.12], [0.18, -0.2], [0.13, -0.22], [0.1, -0.13]], 0.03, M(0x4a4f45, 'matte'), 0.004));
    scope(g, 0.03, 0.078, 0.2, 0.02); grip(g, p, 0.0, 0.03, 0.1); triggerGuard(g, st, 0.015, 0.075, -0.066);
    rcv(g, 0.046, { port: [0.03, 0.11, 0.014] }); vents(g, [0.21, 0.245, 0.28, 0.315, 0.35], 0.0, 0.014, 0.012, 0.0512); ribs(g, [[[0.098, -0.045], [0.12, -0.14]], [[0.122, -0.045], [0.14, -0.13]]], 0.03, M(0x3a3f35, 'matte'));
    return flashHider(g, 0.61, 0.011);
  };
  // ---- KESKİN NİŞANCI ----
  B.awp = (g) => {
    const gr = M(0x47603a, 'matte'), st = M(C.steel);
    g.add(ext([[-0.42, -0.1], [-0.4, 0.03], [-0.16, 0.035], [-0.1, 0.012], [0.34, 0.0], [0.36, -0.03], [0.1, -0.045], [0.03, -0.04], [-0.02, -0.14], [-0.075, -0.14], [-0.07, -0.06], [-0.2, -0.05], [-0.33, -0.11]], 0.052, gr, 0.009)); // başparmak delikli kundak
    g.add(ext([[-0.38, 0.03], [-0.2, 0.034], [-0.2, 0.06], [-0.37, 0.058]], 0.04, M(C.poly, 'matte'), 0.006));                          // yanak desteği
    g.add(ext([[-0.12, 0.0], [0.16, 0.0], [0.16, 0.04], [-0.12, 0.04]], 0.04, st));                                                      // mekanizma
    g.add(cyl(0.014, 0.011, 0.5, st, 0.59, 0.018, 12));                                                                                  // ağır namlu
    g.add(cyl(0.02, 0.02, 0.06, st, 0.87, 0.018, 10)); g.add(bx(0.044, 0.01, 0.012, M(C.dark), 0.87, 0.018));                            // namlu freni
    g.add(ext([[0.03, -0.045], [0.1, -0.045], [0.095, -0.1], [0.035, -0.1]], 0.03, st, 0.004));                                          // şarjör
    g.add(xcyl(0.006, 0.05, st, -0.04, 0.03, 0.04)); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), M(C.dark)); kn.position.set(0.065, 0.03, 0.04); g.add(kn); // sürgü kolu
    scope(g, 0.03, 0.095, 0.3, 0.027);
    if (REAL) {
      rcv(g, 0.04, { port: [0.02, 0.115, 0.022], pins: [], sel: [-0.085, 0.02] }); rail(g, -0.1, 0.14, 0.042); const gd = M(0x33472a, 'matte');
      for (const [u, v] of [[-0.35, -0.02], [-0.24, 0.0], [-0.13, 0.0], [0.06, -0.02], [0.2, -0.014], [0.3, -0.016], [-0.35, -0.08]]) { g.add(xcyl(0.0045, 0.0535, M(C.grey), u, v)); g.add(xcyl(0.0022, 0.054, CK(), u, v)); }
      g.add(ext([[-0.424, -0.102], [-0.414, -0.102], [-0.394, 0.03], [-0.404, 0.03]], 0.054, CK(), 0.002)); for (let i = 0; i < 6; i++) g.add(ext(rect(0.14 + i * 0.03, 0.155 + i * 0.03, -0.03, -0.026), 0.053, gd, 0.0006));
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(bx(0.0035, 0.0035, 0.32, CK(), 0.56, 0.018 + Math.sin(a) * 0.0112, Math.cos(a) * 0.0112)); }                                                           // yivli namlu
      for (const du of [-0.012, 0.004, 0.018]) vents(g, [0.87 + du], 0.018, 0.016, 0.006, 0.0405); g.add(cyl(0.008, 0.008, 0.002, CK(), 0.9005, 0.018, 10));
      for (const x of [-0.014, 0.014]) { const L = cyl(0.0055, 0.0055, 0.2, st, 0.42, -0.034, 8, x); L.rotation.x = -Math.PI / 2 + 0.05; g.add(L); g.add(cyl(0.0075, 0.0075, 0.022, CK(), 0.525, -0.04, 8, x)); } g.add(bx(0.045, 0.02, 0.022, st, 0.325, -0.036)); triggerGuard(g, st, 0.0, 0.05, -0.075);
    }
    g.userData.bore = 0.018; return 0.9;
  };
  B.ssg08 = (g) => {
    const p = M(0x2a2f33, 'matte'), st = M(C.steel);
    g.add(ext([[-0.4, -0.085], [-0.39, 0.028], [-0.12, 0.03], [0.3, 0.0], [0.32, -0.028], [0.08, -0.04], [0.03, -0.038], [0.0, -0.13], [-0.05, -0.13], [-0.04, -0.045], [-0.2, -0.04], [-0.33, -0.09]], 0.044, p, 0.008));
    g.add(ext([[-0.11, 0.0], [0.14, 0.0], [0.14, 0.036], [-0.11, 0.036]], 0.036, st));
    g.add(cyl(0.009, 0.0075, 0.46, st, 0.53, 0.016, 10));
    g.add(ext([[0.03, -0.04], [0.085, -0.04], [0.08, -0.085], [0.035, -0.085]], 0.026, st, 0.003));
    g.add(xcyl(0.005, 0.045, st, -0.04, 0.026, 0.035));
    scope(g, 0.02, 0.085, 0.26, 0.022);
    if (REAL) { rcv(g, 0.036, { port: [0.02, 0.1, 0.02], pins: [], sel: [-0.08, 0.018] }); rail(g, -0.09, 0.12, 0.038); for (const [u, v] of [[-0.33, -0.02], [-0.14, 0.0], [0.05, -0.02], [0.2, -0.014]]) g.add(xcyl(0.004, 0.0455, M(C.grey), u, v)); g.add(ext([[-0.404, -0.087], [-0.394, -0.087], [-0.384, 0.028], [-0.394, 0.028]], 0.046, CK(), 0.002)); triggerGuard(g, st, 0.0, 0.045, -0.07); for (let i = 0; i < 5; i++) g.add(ext(rect(0.12 + i * 0.032, 0.137 + i * 0.032, -0.028, -0.0245), 0.045, p, 0.0006)); }
    g.userData.bore = 0.016; return 0.76;
  };
  function autoSniper(g, o) {
    const p = M(o.col, 'matte'), st = M(C.steel);
    g.add(ext([[-0.12, -0.035], [0.2, -0.035], [0.2, 0.036], [-0.12, 0.036]], 0.046, st));
    if (o.skeleton) { g.add(ext([[-0.12, 0.034], [-0.38, 0.034], [-0.39, -0.09], [-0.35, -0.09], [-0.32, -0.02], [-0.12, -0.02]], 0.036, p, 0.006)); }
    else g.add(ext([[-0.12, 0.034], [-0.12, -0.03], [-0.36, -0.09], [-0.39, -0.085], [-0.39, 0.03]], 0.042, p, 0.008));
    g.add(ext([[0.2, -0.035], [0.48, -0.028], [0.48, 0.028], [0.2, 0.036]], 0.046, p, 0.008));
    g.add(cyl(0.0105, 0.0095, 0.3, st, 0.63, 0, 10));
    g.add(o.curved ? ext([[0.07, -0.035], [0.13, -0.035], [0.145, -0.12], [0.17, -0.19], [0.12, -0.2], [0.09, -0.12]], 0.03, M(0x4a4f45, 'matte'), 0.004)
      : ext([[0.07, -0.035], [0.13, -0.035], [0.135, -0.17], [0.08, -0.17]], 0.03, st, 0.004));
    grip(g, p, 0.0, 0.03, 0.1); triggerGuard(g, st, 0.015, 0.07, -0.068);
    scope(g, 0.04, 0.085, 0.27, 0.023);
    rcv(g, 0.046, { port: [0.05, 0.14, 0.014] }); vents(g, [0.24, 0.285, 0.33, 0.375, 0.42], 0.0, 0.014, 0.018, 0.0475);
    return flashHider(g, 0.78, 0.012);
  }
  B.g3sg1 = g => autoSniper(g, { col: 0x3a3b30 });
  B.sg550 = g => autoSniper(g, { col: 0x30332c, skeleton: true, curved: true });
  // ---- SMG ----
  B.mp5 = (g) => {
    const st = M(C.steel), p = M(C.poly, 'matte');
    g.add(ext([[-0.1, -0.03], [0.12, -0.03], [0.12, 0.012], [-0.1, 0.012]], 0.04, st)); g.add(cyl(0.02, 0.02, 0.3, st, 0.03, 0.022, 10)); // gövde + üst tüp
    g.add(ext([[-0.1, 0.03], [-0.1, -0.03], [-0.3, -0.07], [-0.32, -0.065], [-0.32, 0.03]], 0.036, p, 0.007));
    g.add(ext([[0.12, -0.04], [0.28, -0.034], [0.28, 0.0], [0.12, 0.004]], 0.044, p, 0.008));
    g.add(cyl(0.0085, 0.0085, 0.16, st, 0.26, 0.0, 8)); g.add(cyl(0.016, 0.016, 0.012, st, 0.3, 0.035, 10)); g.add(bx(0.008, 0.03, 0.01, st, 0.3, 0.02));
    g.add(ext([[0.055, -0.03], [0.1, -0.03], [0.12, -0.11], [0.155, -0.2], [0.11, -0.21], [0.075, -0.12]], 0.024, st, 0.003));
    g.add(bx(0.02, 0.014, 0.03, st, -0.07, 0.05));
    grip(g, p, 0.0, 0.03, 0.1); triggerGuard(g, p, 0.012, 0.07, -0.066);
    rcv(g, 0.04, { port: [0.03, 0.09, 0.02], pins: [[-0.07, -0.01], [0.02, -0.018], [0.105, -0.012]], sel: [-0.02, -0.012] }); ribs(g, [[[0.072, -0.04], [0.092, -0.12]], [[0.092, -0.12], [0.126, -0.2]]], 0.024, st); vents(g, [0.15, 0.18, 0.21, 0.24], -0.017, 0.004, 0.02, 0.0452); if (REAL) { g.add(xcyl(0.005, 0.022, st, 0.17, 0.024, -0.026)); g.add(ext([[-0.326, -0.067], [-0.318, -0.067], [-0.318, 0.031], [-0.326, 0.031]], 0.038, CK(), 0.0015)); }
    g.userData.bore = 0.0; return 0.34;
  };
  B.ump45 = (g) => {
    const p = M(0x242528, 'matte'), st = M(C.steel);
    g.add(ext([[-0.1, -0.035], [0.26, -0.035], [0.26, 0.04], [-0.1, 0.04]], 0.046, p, 0.007));
    g.add(ext([[-0.1, 0.035], [-0.3, 0.035], [-0.31, -0.085], [-0.27, -0.085], [-0.24, -0.01], [-0.1, -0.01]], 0.03, p, 0.005));
    g.add(ext([[0.06, -0.035], [0.11, -0.035], [0.115, -0.22], [0.065, -0.22]], 0.03, st, 0.004));
    g.add(cyl(0.01, 0.01, 0.07, st, 0.29, 0, 8)); rail(g, -0.06, 0.2, 0.046); g.add(bx(0.006, 0.03, 0.006, st, 0.23, 0.066));
    grip(g, p, 0.0, 0.03, 0.1); triggerGuard(g, p, 0.012, 0.055, -0.066);
    rcv(g, 0.046, { port: [0.04, 0.11, 0.018], pins: [[-0.07, -0.01], [0.14, -0.012], [0.22, -0.012]] }); ribs(g, [0, 1, 2].map(i => [[0.073 + i * 0.012, -0.05], [0.078 + i * 0.012, -0.21]]), 0.03, st); vents(g, [0.16, 0.19, 0.22], 0.0, 0.012, 0.014, 0.0472);
    return 0.325;
  };
  B.p90 = (g) => {
    const p = M(0x24262a, 'matte'), tn = M(0x55604a, 'matte');
    g.add(ext([[-0.26, -0.11], [-0.25, 0.03], [0.1, 0.035], [0.2, 0.02], [0.22, -0.02], [0.16, -0.035], [0.13, -0.12], [0.08, -0.13], [0.06, -0.06], [0.0, -0.06], [-0.02, -0.14], [-0.08, -0.14], [-0.08, -0.07], [-0.16, -0.06], [-0.2, -0.115]], 0.05, p, 0.01)); // bullpup gövde, çift delik
    g.add(ext([[-0.2, 0.036], [0.1, 0.04], [0.1, 0.062], [-0.2, 0.058]], 0.04, M(0x6b6f5c, 'matte'), 0.006));                            // üstte yatay şarjör
    g.add(ext([[0.02, 0.062], [0.14, 0.062], [0.13, 0.09], [0.03, 0.09]], 0.02, M(C.dark), 0.004));                                      // optik
    g.add(cyl(0.011, 0.011, 0.07, M(C.steel), 0.25, 0, 8));
    if (REAL) { for (let i = 0; i < 12; i++) g.add(ext(rect(-0.188 + i * 0.024, -0.184 + i * 0.024, 0.04, 0.056), 0.0412, M(0x54584a, 'matte'), 0.0005)); g.add(cyl(0.007, 0.007, 0.003, lens(), 0.141, 0.076, 10)); g.add(xcyl(0.012, 0.052, M(C.dark), 0.03, -0.04)); for (const u of [-0.22, 0.17]) g.add(xcyl(0.004, 0.0515, M(C.grey), u, -0.005)); g.add(ext(rect(-0.263, -0.257, -0.11, 0.03), 0.05, CK(), 0.0015)); }
    g.userData.noGrip = true; return 0.285;
  };
  B.mac10 = (g) => {
    const st = M(0x2c2d2f);
    g.add(ext([[-0.09, -0.03], [0.13, -0.03], [0.13, 0.04], [-0.09, 0.04]], 0.05, st, 0.004));
    g.add(ext([[-0.02, -0.03], [0.03, -0.03], [0.02, -0.22], [-0.03, -0.22]], 0.03, M(C.dark), 0.004));                                  // kabza içi uzun şarjör
    g.add(cyl(0.011, 0.011, 0.05, st, 0.155, 0.005, 8)); g.add(bx(0.012, 0.01, 0.2, st, -0.19, 0.03)); g.add(bx(0.012, 0.08, 0.012, st, -0.29, -0.005)); // tel dipçik
    g.add(vcyl(0.008, 0.016, st, 0.04, 0.048)); triggerGuard(g, st, 0.03, 0.085, -0.066);
    rcv(g, 0.05, { port: [0.02, 0.075, 0.024], pins: [[-0.07, -0.012], [0.11, -0.012]], sel: [0.075, -0.018] }); ribs(g, [[[0.01, -0.09], [-0.002, -0.205]], [[-0.004, -0.09], [-0.016, -0.205]]], 0.03, st);
    g.userData.bore = 0.005; return 0.18;
  };
  function compactSmg(g, o) {
    const p = M(o.col || 0x26272a, 'matte'), st = M(C.steel);
    g.add(ext([[-0.09, -0.032], [0.2, -0.032], [0.2, 0.036], [-0.09, 0.036]], 0.044, p, 0.007));
    g.add(ext([[o.magU, -0.032], [o.magU + 0.045, -0.032], [o.magU + 0.05, -0.19], [o.magU + 0.005, -0.19]], 0.026, st, 0.003));
    if (o.fore) g.add(ext([[0.14, -0.032], [0.18, -0.032], [0.19, -0.12], [0.15, -0.12]], 0.028, p, 0.006));
    if (o.stock) { g.add(bx(0.01, 0.01, 0.2, st, -0.19, 0.02)); g.add(ext([[-0.28, 0.03], [-0.3, 0.03], [-0.305, -0.07], [-0.285, -0.07]], 0.03, p, 0.004)); }
    g.add(cyl(0.01, 0.01, 0.05, st, 0.225, 0, 8)); rail(g, -0.05, 0.16, 0.042);
    if (o.magU > 0.03) grip(g, p, 0.0, 0.03, 0.095);
    triggerGuard(g, p, 0.015, 0.06, -0.066);
    rcv(g, 0.044, { port: [0.03, 0.085, 0.014], pins: [[-0.07, -0.014], [0.12, -0.014], [0.185, -0.014]] }); ribs(g, [[[o.magU + 0.014, -0.05], [o.magU + 0.018, -0.18]], [[o.magU + 0.03, -0.05], [o.magU + 0.034, -0.18]]], 0.026, st);
    let tip = 0.25; if (o.supp) tip = suppressor(g, 0.24, 0.13, 0.018);
    return tip;
  }
  B.mp7 = g => compactSmg(g, { magU: -0.02, fore: true, stock: true });
  B.mp9 = g => compactSmg(g, { magU: 0.07, fore: true, stock: true, col: 0x303236 });
  B.tmp = g => compactSmg(g, { magU: 0.07, fore: true, supp: true });
  // ---- POMPALI ----
  function shotgun(g, o) {
    const st = M(C.steel), p = M(o.col || C.poly, 'matte');
    g.add(ext([[-0.12, -0.035], [0.16, -0.035], [0.16, 0.03], [-0.1, 0.03]], 0.046, st));
    g.add(ext([[-0.12, 0.028], [-0.12, -0.03], [-0.34, -0.09], [-0.37, -0.085], [-0.37, 0.005], [-0.3, 0.02]], 0.04, p, 0.008));
    g.add(cyl(0.011, 0.011, 0.52, st, 0.42, 0.012, 10));                                                    // namlu
    g.add(cyl(0.012, 0.012, 0.4, st, 0.36, -0.016, 10));                                                    // tüp şarjör
    if (o.pump) { g.add(cyl(0.022, 0.022, 0.15, p, 0.34, -0.014, 10)); for (let i = 0; i < 5; i++) g.add(cyl(0.0235, 0.0235, 0.008, M(C.dark), 0.28 + i * 0.03, -0.014, 10)); }
    else g.add(ext([[0.16, -0.04], [0.42, -0.034], [0.42, 0.0], [0.16, 0.0]], 0.046, p, 0.008));
    if (o.rail) rail(g, -0.06, 0.14, 0.036);
    g.add(bx(0.006, 0.014, 0.006, st, 0.66, 0.03));
    grip(g, p, 0.0, 0.035, 0.1); triggerGuard(g, st, 0.012, 0.07, -0.068);
    rcv(g, 0.046, { port: [0.02, 0.1, 0.0], pins: [[-0.05, -0.018], [0.13, -0.018]], sel: null }); if (REAL) { g.add(ext([[-0.374, -0.088], [-0.364, -0.088], [-0.364, 0.004], [-0.374, 0.004]], 0.042, CK(), 0.002)); g.add(bx(0.026, 0.05, 0.012, st, 0.55, -0.003)); g.add(cyl(0.014, 0.014, 0.02, st, 0.565, -0.016, 12)); g.add(cyl(0.0085, 0.0085, 0.002, CK(), 0.6805, 0.012, 12)); if (o.pump) for (const x of [-0.008, 0.008]) g.add(bx(0.003, 0.006, 0.14, M(C.grey), 0.22, -0.016, x)); }
    g.userData.bore = 0.012; return 0.68;
  }
  B.nova = g => shotgun(g, { pump: true, col: 0x232427 });
  B.m3 = g => shotgun(g, { pump: true, col: 0x1b1b1c });
  B.xm1014 = g => shotgun(g, { rail: true, col: 0x202124 });
  // ---- MAKİNELİ ----
  function lmg(g, o) {
    const st = M(C.steel), p = M(o.col, 'matte');
    g.add(ext([[-0.14, -0.045], [0.24, -0.045], [0.24, 0.045], [-0.14, 0.045]], 0.055, st));
    g.add(ext([[-0.1, 0.045], [0.2, 0.045], [0.18, 0.062], [-0.08, 0.062]], 0.05, st, 0.003));                                         // besleme kapağı
    g.add(ext([[-0.14, 0.04], [-0.38, 0.04], [-0.39, -0.09], [-0.34, -0.09], [-0.3, -0.01], [-0.14, -0.02]], 0.042, p, 0.007));
    g.add(ext([[0.24, -0.04], [0.46, -0.034], [0.46, 0.02], [0.24, 0.03]], 0.05, p, 0.008));
    g.add(cyl(0.012, 0.011, 0.36, st, 0.6, 0.0, 10));
    g.add(ext([[0.03, -0.045], [0.2, -0.045], [0.19, -0.17], [0.04, -0.17]], 0.075, M(0x3c4234, 'matte'), 0.008));                     // şerit kutusu
    g.add(ext([[-0.02, 0.062], [0.12, 0.062], [0.1, 0.1], [0.0, 0.1]], 0.012, st, 0.003));                                              // taşıma kulpu
    for (const s of [-1, 1]) { const leg = bx(0.007, 0.007, 0.24, st, 0.56, -0.04, s * 0.02); leg.rotation.x = 0.12; g.add(leg); }      // katlı çatal ayak
    grip(g, p, -0.03, 0.03, 0.1); triggerGuard(g, st, -0.015, 0.035, -0.07);
    if (REAL) { rcv(g, 0.055, { port: [0.04, 0.13, -0.01], pins: [[-0.1, -0.02], [0.2, -0.02], [-0.02, -0.025]] }); vents(g, [0.28, 0.32, 0.36, 0.4, 0.44], -0.006, 0.014, 0.016, 0.0515); for (let i = 0; i < 6; i++) g.add(ext(rect(0.05 + i * 0.022, 0.056 + i * 0.022, -0.16, -0.055), 0.0765, M(0x2e3328, 'matte'), 0.0006)); for (let i = 0; i < 7; i++) { const x = -0.04 - i * 0.0016, k = cyl(0.0052, 0.0052, 0.05, M(0xc79a3e), 0.06 + i * 0.013, 0.03 - i * 0.007, 8, x); k.rotation.set(0, 0, Math.PI / 2 - 0.35); g.add(k); } g.add(bx(0.006, 0.05, 0.006, st, 0.7, 0.028)); }
    return flashHider(g, 0.78, 0.013);
  }
  B.m249 = g => lmg(g, { col: 0x202124 });
  B.negev = g => lmg(g, { col: 0x2c3027 });
  // ---- TABANCALAR ----
  function pistol(g, o) {
    const sl = M(o.slide || C.steel), fr = M(o.frame || C.poly, 'matte');
    const L = o.len || 0.19, h = o.h || 0.034;
    g.add(ext([[-0.045, 0.0], [L - 0.05, 0.0], [L - 0.045, 0.008], [L - 0.045, h], [-0.04, h], [-0.048, h * 0.5]], o.w || 0.028, sl, 0.004)); // sürgü
    for (let i = 0; i < 5; i++) g.add(bx((o.w || 0.028) + 0.002, h * 0.7, 0.003, M(C.dark), -0.03 + i * 0.008, h * 0.5));                    // sürgü tırtıkları
    g.add(ext([[-0.04, 0.0], [L - 0.06, 0.0], [L - 0.06, -0.022], [0.06, -0.026], [0.05, -0.05], [0.015, -0.052], [0.0, -0.02], [-0.02, -0.02], [-0.055, -0.125], [-0.095, -0.118], [-0.06, -0.01]], (o.w || 0.028) - 0.002, fr, 0.005)); // gövde + kabza + tetik korkuluğu
    g.add(bx(0.004, 0.02, 0.005, M(C.dark), 0.03, -0.03));                                                                                   // tetik
    g.add(bx(0.006, 0.008, 0.008, M(C.dark), L - 0.06, h + 0.004)); g.add(bx(0.012, 0.008, 0.008, M(C.dark), -0.035, h + 0.004));          // nişangâhlar
    g.add(cyl(0.0065, 0.0065, 0.02, M(C.grey), L - 0.045, h * 0.55, 8));
    if (o.hammer) g.add(bx(0.006, 0.016, 0.01, M(C.dark), -0.052, h * 0.75));
    if (REAL) {
      const W0 = o.w || 0.028, st = M(C.grey), br = M(0xa8abb0);
      for (let i = 0; i < 4; i++) g.add(bx(W0 + 0.0015, h * 0.55, 0.0025, M(C.dark), L - 0.075 + i * 0.006, h * 0.5));                         // ön tırtıklar
      g.add(ext(rect(0.028, 0.07, h * 0.5, h + 0.0006), W0 * 0.72, CK(), 0.0008)); g.add(ext(rect(0.031, 0.067, h * 0.52, h + 0.0012), W0 * 0.56, br, 0.0014)); g.add(bx(0.0016, h * 0.42, 0.042, CK(), 0.049, h * 0.74, W0 / 2));      // kovan penceresi, fişek yatağı
      g.add(cyl(0.0042, 0.0042, 0.002, CK(), L - 0.0345, h * 0.55, 10)); g.add(cyl(0.0035, 0.0035, 0.003, st, L - 0.044, -0.008, 8));
      { const l = ext([[-0.005, 0.0], [0.036, 0.0], [0.036, -0.0055], [0.012, -0.0045], [-0.005, -0.004]], 0.0026, st, 0.0006); l.position.set(-W0 / 2, -0.003, 0); g.add(l); } g.add(xcyl(0.0034, W0 + 0.001, st, 0.055, -0.013)); g.add(xcyl(0.0022, W0, st, -0.03, -0.028));
      for (let i = 0; i < 3; i++) g.add(ext(rect(L - 0.09 + i * 0.009, L - 0.086 + i * 0.009, -0.0245, -0.0205), W0 - 0.004, CK(), 0.0005));                          // aksesuar rayı
      for (let i = 0; i < 9; i++) { const v = -0.035 - i * 0.0085, u = -0.0355 - (-0.02 - v) * 0.36; g.add(ext(rect(u - 0.014, u + 0.013, v, v + 0.0032), W0 - 0.0006, fr, 0.0006)); }                                                              // kabza dokusu
      g.add(ext([[-0.1, -0.1175], [-0.05, -0.1255], [-0.049, -0.1315], [-0.1, -0.1235]], W0 + 0.001, CK(), 0.0014)); { const m2 = xcyl(0.0042, W0 + 0.003, st, -0.017, -0.032); g.add(m2); }
      const wd = M(0xe8e8e0, 'matte'); g.add(cyl(0.0014, 0.0014, 0.001, wd, L - 0.0645, h + 0.0055, 6)); for (const x of [-0.0042, 0.0042]) g.add(cyl(0.0014, 0.0014, 0.001, wd, -0.0395, h + 0.0045, 6, x));
      if (o.supp) { for (let i = 0; i < 3; i++) g.add(cyl(0.0164, 0.0164, 0.0025, M(C.steel), L - 0.025 + i * 0.008, h * 0.55, 14)); g.add(cyl(0.007, 0.007, 0.002, CK(), L + 0.1152, h * 0.55, 10)); }
    }
    g.userData.bore = h * 0.55;
    let tip = L - 0.035;
    if (o.supp) { g.add(cyl(0.016, 0.016, 0.15, M(C.dark), tip + 0.075, h * 0.55, 12)); tip += 0.15; }
    return tip;
  }
  B.glock = g => pistol(g, { len: 0.19, slide: 0x232427, frame: 0x1a1b1d });
  B.usp = g => pistol(g, { len: 0.2, slide: 0x2e3034, frame: 0x1c1d20, supp: true, hammer: true });
  B.p2000 = g => pistol(g, { len: 0.185, slide: 0x2b2d30, frame: 0x1c1d20, hammer: true });
  B.p228 = g => pistol(g, { len: 0.185, slide: 0x3a3c40, frame: 0x26272a, hammer: true });
  B.p250 = g => pistol(g, { len: 0.185, slide: 0x4a463e, frame: 0x26272a, hammer: true });
  B.fiveseven = g => pistol(g, { len: 0.21, slide: 0x5f6266, frame: 0x26272a, h: 0.036 });
  B.elite = g => pistol(g, { len: 0.21, slide: 0x9b9ea3, frame: 0x8a8d92, hammer: true });
  B.deagle = (g) => {
    const tip = pistol(g, { len: 0.26, slide: 0xa4a7ab, frame: 0x8f9296, h: 0.046, w: 0.034, hammer: true });
    g.add(ext([[0.06, 0.046], [0.2, 0.046], [0.2, 0.054], [0.06, 0.054]], 0.014, M(0x8f9296), 0.002));                                     // üst rampa
    g.add(ext([[-0.058, -0.03], [-0.02, -0.022], [-0.05, -0.12], [-0.088, -0.115]], 0.036, M(0x1a1a1a, 'matte'), 0.004));                  // siyah kabza paneli
    return tip;
  };
  B.tec9 = (g) => {
    const st = M(0x2a2b2e), p = M(C.poly, 'matte');
    g.add(ext([[-0.06, -0.02], [0.12, -0.02], [0.12, 0.03], [-0.06, 0.03]], 0.036, st));
    g.add(cyl(0.017, 0.017, 0.15, st, 0.195, 0.008, 10)); for (let i = 0; i < 4; i++) g.add(cyl(0.0175, 0.0175, 0.012, M(C.dark), 0.15 + i * 0.03, 0.008, 10)); // delikli namlu gömleği
    g.add(ext([[0.05, -0.02], [0.09, -0.02], [0.095, -0.2], [0.055, -0.2]], 0.022, M(C.dark), 0.003));                                     // öne yerleşik şarjör
    g.add(ext([[-0.05, -0.02], [-0.01, -0.02], [-0.04, -0.12], [-0.08, -0.115]], 0.03, p, 0.005));
    triggerGuard(g, st, -0.005, 0.045, -0.05); rcv(g, 0.036, { port: [0.02, 0.07, 0.014], pins: [[-0.04, -0.008], [0.1, -0.01]], sel: null }); ribs(g, [[[0.065, -0.04], [0.068, -0.19]], [[0.078, -0.04], [0.081, -0.19]]], 0.022, M(C.dark));
    g.userData.bore = 0.008; return 0.275;
  };
  // ---- BIÇAK / BOMBALAR ----
  B.knife = (g) => {
    g.add(ext([[-0.11, -0.016], [0.0, -0.018], [0.0, 0.016], [-0.11, 0.014]], 0.024, M(0x1c1d1f, 'matte'), 0.007));                        // sap
    for (let i = 0; i < 4; i++) g.add(bx(0.026, 0.004, 0.006, M(0x0c0c0d), -0.085 + i * 0.022, -0.012));
    g.add(bx(0.012, 0.052, 0.01, M(C.steel), 0.004, 0.0));                                                                                 // balçak
    g.add(ext([[0.008, -0.017], [0.13, -0.017], [0.175, 0.006], [0.14, 0.017], [0.1, 0.02], [0.008, 0.017]], 0.005, M(0xc3c7cc), 0.002));  // kıvrık uçlu namlu
    g.add(ext([[0.02, 0.008], [0.11, 0.008], [0.11, 0.012], [0.02, 0.012]], 0.006, M(0x8a8d92), 0.0005));                                  // kan oluğu
    if (REAL) { for (let i = 0; i < 8; i++) g.add(ext([[0.02 + i * 0.009, 0.0165], [0.027 + i * 0.009, 0.0165], [0.0205 + i * 0.009, 0.0215]], 0.0045, M(0x9a9da2), 0.0005)); for (const u of [-0.085, -0.02]) g.add(xcyl(0.0035, 0.0255, M(C.silver), u, 0.002)); g.add(ext([[-0.118, -0.017], [-0.11, -0.018], [-0.11, 0.016], [-0.118, 0.014]], 0.022, M(C.steel), 0.002)); }
    g.userData.bore = 0; return 0.18;
  };
  function lathe(pts, m, seg) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || 12), m); }
  function nadeTop(g, y) {
    const st = M(C.grey);
    g.add(vcyl(0.012, 0.022, st, 0, y + 0.011)); g.add(bx(0.014, 0.012, 0.014, M(C.steel), 0, y + 0.026));
    const lever = ext([[0, 0], [0.012, 0], [0.03, -0.05], [0.026, -0.085], [0.02, -0.085], [0.022, -0.05]], 0.012, st, 0.001); lever.rotation.y = Math.PI / 2; lever.position.set(0, y + 0.03, 0); g.add(lever);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.002, 4, 10), M(C.silver)); ring.position.set(-0.018, y + 0.028, 0); g.add(ring);
  }
  B.he = (g) => { g.add(lathe([[0, -0.045], [0.022, -0.042], [0.033, -0.02], [0.034, 0.012], [0.026, 0.036], [0.014, 0.045], [0, 0.045]], M(0x3f5a2a, 'matte'))); for (const y of [-0.015, 0.012]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0345, 0.002, 4, 14), M(0x2c401d, 'matte')); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); } nadeTop(g, 0.045); };
  B.flash = (g) => { g.add(vcyl(0.026, 0.1, M(0x8e939b), 0, 0, 0, 6)); for (const y of [-0.03, 0, 0.03]) g.add(vcyl(0.0265, 0.008, M(0x44474c), 0, y, 0, 6)); g.add(vcyl(0.028, 0.008, M(0x3b6ea8, 'matte'), 0, 0.044, 0, 6)); nadeTop(g, 0.05); };
  B.smoke = (g) => { g.add(vcyl(0.029, 0.125, M(0x55606a, 'matte'), 0, 0, 0, 12)); g.add(vcyl(0.0295, 0.016, M(0xd8d8d0, 'matte'), 0, 0.03, 0, 12)); g.add(vcyl(0.0295, 0.008, M(0x2a2e33, 'matte'), 0, -0.05, 0, 12)); nadeTop(g, 0.0625); };
  B.incendiary = (g) => { g.add(vcyl(0.029, 0.12, M(0x7a2f22, 'matte'), 0, 0, 0, 12)); g.add(vcyl(0.0295, 0.014, M(0xe0b040, 'matte'), 0, 0.02, 0, 12)); nadeTop(g, 0.06); };
  B.molotov = (g) => {
    g.add(lathe([[0, -0.07], [0.03, -0.068], [0.032, 0.01], [0.026, 0.035], [0.011, 0.055], [0.011, 0.095], [0.013, 0.1], [0, 0.1]], new THREE.MeshPhongMaterial({ color: 0x5f7f2e, transparent: true, opacity: 0.8, shininess: 80, specular: 0x999999 })));
    g.add(vcyl(0.027, 0.06, M(0xb07a1e, 'matte'), 0, -0.035, 0, 10));                                                                       // içindeki sıvı
    g.add(vcyl(0.0325, 0.03, M(0xd9d2c0, 'matte'), 0, -0.02, 0, 10));                                                                       // etiket
    const rag = ext([[0, 0], [0.02, 0], [0.03, 0.05], [0.012, 0.07], [0.004, 0.04]], 0.012, M(0xd8cfbc, 'matte'), 0.002); rag.position.set(0, 0.095, 0); g.add(rag);
  };
  B.c4 = (g) => {
    const tan = M(0xb49a6a, 'matte');
    for (const x of [-0.065, 0, 0.065]) g.add(bx(0.058, 0.045, 0.13, tan, 0, 0, x));                                                        // üç kalıp
    g.add(bx(0.2, 0.012, 0.03, M(0x1a1a1a, 'matte'), 0.035, 0.02)); g.add(bx(0.2, 0.012, 0.03, M(0x1a1a1a, 'matte'), -0.035, 0.02));       // bantlar
    g.add(bx(0.11, 0.022, 0.085, M(0x2a2c2f), 0, 0.034, 0.01));                                                                             // kontrol kutusu
    g.add(bx(0.05, 0.004, 0.022, new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 0.022, 0.046, -0.012));                                 // ekran
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.add(bx(0.01, 0.004, 0.01, M(0x9a9da2), -0.022 + j * 0.014, 0.046, 0.022 + i * 0.016));
    for (const [c, x] of [[0xc0392b, -0.05], [0x2e6fd0, -0.062], [0xd8c020, -0.074]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0025, 4, 10, Math.PI), M(c, 'matte')); w.position.set(x, 0.03, 0.0); w.rotation.y = Math.PI / 2; g.add(w); }
  };

  // =============== GERÇEKÇİ STİL: yeniden çizilen ana silahlar ===============
  // merkez çizgisi kıvrılan şarjör: (u,v) üst orta, açı = ilk eğim, bend = toplam kıvrılma
  function curvedMag(g, u, v, len, w0, w1, a0, bend, th, m, rib) {
    const n = 9, F = [], K = [], C2 = []; let x = u, y = v;
    for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + bend * t, w = (w0 + (w1 - w0) * t) / 2, dx = Math.sin(a), dy = -Math.cos(a); F.push([x - dy * w, y + dx * w, i && i < n ? 0 : 0.002]); K.push([x + dy * w, y - dx * w, i && i < n ? 0 : 0.002]); C2.push([x, y, -dy, dx, w]); x += dx * len / n; y += dy * len / n; }
    g.add(ext(F.concat(K.reverse()), th, m, 0.0035, null, 0)); for (const o of rib || [0.45, -0.35]) ribs(g, C2.slice(1).map((c, i) => [[C2[i][0] + C2[i][2] * o * C2[i][4], C2[i][1] + C2[i][3] * o * C2[i][4]], [c[0] + c[2] * o * c[4], c[1] + c[3] * o * c[4]]]), th, m);
    const e = C2[n], a = a0 + bend, q = (s2, d) => [e[0] + e[2] * e[4] * s2 + Math.sin(a) * d, e[1] + e[3] * e[4] * s2 - Math.cos(a) * d]; g.add(ext([q(-1.12, -0.001), q(1.12, -0.001), q(1.12, 0.007), q(-1.12, 0.007)], th + 0.004, m, 0.0018, null, 0.002));
  }
  // üçgen kesitli bıçak: sırt düz, ağız bilenmiş
  function blade(g, U, top, grind, edge, t, m, mE) {
    const mk = (A, Bq, ta, tb, mat, w) => { const p = [], n = [], c = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); for (const sd of [1, -1]) for (let i = 0; i < U.length - 1; i++) { const P = [[sd * ta(i), A[i], -U[i]], [sd * ta(i + 1), A[i + 1], -U[i + 1]], [sd * tb(i + 1), Bq[i + 1], -U[i + 1]], [sd * tb(i), Bq[i], -U[i]]], I = sd > 0 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]; a.fromArray(P[I[1]]).sub(v.fromArray(P[I[0]])); b.fromArray(P[I[2]]).sub(v); a.cross(b); if (a.lengthSq() < 1e-16) { a.fromArray(P[I[4]]).sub(v); b.fromArray(P[I[5]]).sub(v); a.cross(b); } a.normalize(); for (const k of I) { p.push(...P[k]); n.push(a.x, a.y, a.z); c.push(w, 1, 0); } } const G2 = new THREE.BufferGeometry(); G2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G2.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G2.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.add(new THREE.Mesh(G2, mat)); };
    const T = i => t / 2 * Math.min(1, (U.length - 1 - i) / 3 + 0.05); mk(top, grind, T, T, m, 0); mk(grind, edge, T, () => 0.0001, mE, 0.5); mk(top.map((y, i) => y + (T(i) > 0.0008 ? 0.0006 : 0)), top, () => 0.0001, T, m, 1);
  }
  if (REAL) {
    B.ak47 = (g, o) => {
      const st = M(C.steel), w = wood(o && o.wood || 0xffffff), gr = M(C.grey);
      g.add(ext([[-0.115, -0.031], [0.172, -0.031], [0.172, 0.014], [-0.115, 0.014]], 0.04, st, 0.002, null, 0.004));                                                   // gövde
      g.add(ext([[-0.112, 0.012], [0.128, 0.012], [0.122, 0.034], [0.1, 0.041], [-0.09, 0.041], [-0.108, 0.032]], 0.037, st, 0.0085, null, 0.012));                          // toz kapağı
      for (const u of [-0.07, -0.045, -0.02, 0.005]) g.add(ext(rect(u, u + 0.009, 0.0355, 0.0425), 0.03, st, 0.0014, null, 0));
      g.add(ext(rect(0.128, 0.182, -0.032, 0.034), 0.043, st, 0.003, null, 0.004));                                                                                           // namlu yatağı
      g.add(ext([[-0.112, 0.015], [-0.112, -0.03], [-0.16, -0.036], [-0.235, -0.055], [-0.355, -0.098, 0.012], [-0.372, -0.092, 0.01], [-0.372, 0.004, 0.01], [-0.345, 0.012], [-0.2, 0.014]], 0.038, w, 0.0115, null, 0.03));     // dipçik
      g.add(ext(rect(-0.3775, -0.371, -0.092, 0.004), 0.037, st, 0.002, null, 0.004)); g.add(xcyl(0.0045, 0.0385, gr, -0.3, -0.05));
      g.add(ext([[0.184, -0.031], [0.21, -0.037], [0.3, -0.037], [0.366, -0.03], [0.366, -0.001], [0.184, -0.001]], 0.043, w, 0.0125, null, 0.018));                          // alt kundak
      g.add(ext([[0.196, 0.008], [0.352, 0.008], [0.352, 0.038], [0.196, 0.041]], 0.033, w, 0.0125, null, 0.008)); vents(g, [0.225, 0.262, 0.299], 0.024, 0.0075, 0.021, 0.0338);
      for (const v of [-0.026, -0.017]) g.add(ext(rect(0.205, 0.345, v, v + 0.003), 0.0438, w, 0.0008));
      g.add(ext(rect(0.364, 0.379, -0.032, 0.039), 0.036, st, 0.004, null, 0.01)); g.add(cyl(0.0088, 0.0088, 0.16, st, 0.455, 0.0255, 10)); g.add(cyl(0.0095, 0.0085, 0.36, st, 0.52, 0, 12));
      g.add(ext([[0.532, -0.012], [0.556, -0.012], [0.562, 0.012], [0.545, 0.036], [0.522, 0.036], [0.524, 0.012]], 0.018, st, 0.004)); g.add(ext([[0.628, -0.012], [0.652, -0.012], [0.65, 0.02], [0.646, 0.05], [0.634, 0.05], [0.63, 0.02]], 0.014, st, 0.003));   // gaz bloğu, arpacık
      for (const x of [-0.0078, 0.0078]) { const k = ext([[0.633, 0.046], [0.648, 0.046], [0.647, 0.07], [0.635, 0.07]], 0.003, st, 0.0008); k.position.x = x; g.add(k); } g.add(vcyl(0.0016, 0.022, st, 0.64, 0.056, 0, 6));
      g.add(cyl(0.0028, 0.0028, 0.29, gr, 0.5, -0.017, 6)); g.add(ext([[0.13, 0.034], [0.18, 0.034], [0.18, 0.042], [0.168, 0.056], [0.13, 0.05]], 0.024, st, 0.002)); g.add(bx(0.017, 0.012, 0.004, st, 0.134, 0.056));               // gez
      curvedMag(g, 0.108, -0.026, 0.205, 0.06, 0.056, 0.14, 0.62, 0.028, st, [0.55, 0.0, -0.5]); g.add(ext([[0.062, -0.031], [0.078, -0.031], [0.07, -0.056], [0.064, -0.056]], 0.012, st, 0.001));
      grip(g, w, -0.008, 0.04, 0.095); triggerGuard(g, st, 0.012, 0.066, -0.066);
      g.add(bx(0.0014, 0.017, 0.088, CK(), 0.076, 0.02, 0.0225)); g.add(bx(0.004, 0.0125, 0.052, M(0xb4b7bb), 0.06, 0.0195, 0.0215)); g.add(xcyl(0.0042, 0.03, M(0xa0a3a8), 0.094, 0.02, 0.035)); { const k = ext([[0.088, 0.0165], [0.1, 0.0165], [0.105, 0.03], [0.096, 0.031]], 0.006, M(0xa0a3a8), 0.0015); k.position.x = 0.049; g.add(k); }     // sürgü ve kurma kolu
      { const l = ext([[-0.06, 0.005], [0.07, 0.0], [0.09, 0.007], [0.09, 0.0015], [0.068, -0.007], [-0.05, -0.005]], 0.0028, st, 0.0007); l.position.x = 0.0218; g.add(l); g.add(xcyl(0.006, 0.004, st, -0.052, 0.0, 0.0218)); }
      for (const [u, v] of [[-0.098, 0.003], [-0.098, -0.02], [0.162, -0.02], [0.162, 0.003], [0.055, -0.023], [-0.02, -0.006], [0.014, -0.008]]) g.add(xcyl(0.0032, 0.0425, gr, u, v)); g.add(bx(0.0015, 0.012, 0.07, gr, 0.15, -0.012, 0.02));
      return flashHider(g, 0.7, 0.0105);
    };
    ar15 = (g, o) => {
      const st = M(C.steel), p = M(C.poly, 'matte'), hgL = o.hg || 0.24, bl = o.barrel || 0.2, b0 = 0.15 + hgL;
      g.add(ext([[-0.106, -0.002], [0.15, -0.002], [0.15, 0.032], [0.12, 0.036], [-0.09, 0.036], [-0.106, 0.026]], 0.04, st, 0.0045, null, 0.008));                              // üst gövde
      g.add(ext([[-0.106, -0.003], [0.14, -0.003], [0.14, -0.022], [0.116, -0.028], [0.108, -0.056], [0.034, -0.05], [0.036, -0.03], [-0.04, -0.03], [-0.085, -0.026], [-0.11, -0.012]], 0.037, st, 0.004, null, 0.007));    // alt gövde + şarjör yuvası
      g.add(cyl(0.0135, 0.0135, 0.19, st, -0.2, 0.012, 14)); for (let i = 0; i < 5; i++) g.add(cyl(0.0141, 0.0141, 0.003, CK(), -0.118 - i * 0.014, 0.012, 14)); g.add(cyl(0.017, 0.017, 0.008, st, -0.108, 0.012, 14));
      g.add(ext([[-0.176, 0.034], [-0.325, 0.034], [-0.337, 0.028], [-0.349, -0.09, 0.008], [-0.336, -0.095, 0.008], [-0.312, -0.09], [-0.26, -0.03, 0.03], [-0.18, -0.016]], 0.036, p, 0.0095, [[[-0.262, -0.012], [-0.322, -0.012], [-0.33, -0.07], [-0.318, -0.07]]], 0.012));       // teleskopik dipçik
      g.add(ext([[-0.353, -0.094], [-0.346, -0.094], [-0.332, 0.032], [-0.339, 0.032]], 0.037, CK(), 0.003)); g.add(ext([[-0.21, -0.018], [-0.25, -0.026], [-0.25, -0.032], [-0.21, -0.025]], 0.012, st, 0.001));
      const n = 11; g.add(cyl(0.0235, 0.021, hgL, p, 0.15 + hgL / 2, 0.002, 18)); for (let i = 0; i < n; i++) g.add(cyl(0.0256 - i * 0.0002, 0.0256 - i * 0.0002, 0.0085, p, 0.166 + i * (hgL - 0.034) / (n - 1), 0.002, 18));      // boğumlu el kundağı
      for (let i = 0; i < 5; i++) for (const v of [0.026, -0.022]) g.add(bx(0.007, 0.002, 0.012, CK(), 0.176 + i * 0.041, v)); g.add(cyl(0.0275, 0.0245, 0.012, st, 0.156, 0.002, 18)); g.add(cyl(0.0245, 0.0225, 0.007, st, b0, 0.002, 18));
      if (!o.scope) { g.add(ext([[-0.084, 0.034], [0.09, 0.034], [0.084, 0.05], [0.066, 0.08], [0.044, 0.086], [-0.05, 0.088], [-0.075, 0.078], [-0.084, 0.055]], 0.016, st, 0.0045, [[[-0.05, 0.047], [0.056, 0.047], [0.044, 0.069], [-0.038, 0.071]]], 0.012)); g.add(ext([[-0.078, 0.076], [-0.046, 0.076], [-0.046, 0.094], [-0.056, 0.097], [-0.078, 0.092]], 0.026, st, 0.003)); g.add(xcyl(0.0075, 0.032, st, -0.06, 0.084)); g.add(cyl(0.0035, 0.0035, 0.004, CK(), -0.08, 0.087, 8)); }      // taşıma kulpu + gez
      g.add(cyl(0.0088, 0.0082, bl, st, b0 + bl / 2, 0, 12)); g.add(cyl(0.0035, 0.0035, 0.05, st, b0 + 0.02, 0.018, 8));
      g.add(ext([[b0 + 0.004, -0.011], [b0 + 0.058, -0.011], [b0 + 0.056, 0.011], [b0 + 0.036, 0.076], [b0 + 0.024, 0.076], [b0 + 0.006, 0.011]], 0.012, st, 0.003, [[[b0 + 0.018, 0.016], [b0 + 0.043, 0.016], [b0 + 0.031, 0.054]]], 0.006)); for (const x of [-0.006, 0.006]) { const k = ext([[b0 + 0.022, 0.072], [b0 + 0.038, 0.072], [b0 + 0.036, 0.086], [b0 + 0.024, 0.086]], 0.0028, st, 0.0007); k.position.x = x; g.add(k); } g.add(vcyl(0.0013, 0.014, st, b0 + 0.03, 0.079, 0, 6));
      curvedMag(g, 0.074, -0.046, 0.142, 0.058, 0.056, 0.06, 0.2, 0.0235, M(C.grey), [0.5, 0.05, -0.45]);
      grip(g, p, -0.004, 0.036, 0.092); triggerGuard(g, st, 0.01, 0.045, -0.06);
      g.add(bx(0.0014, 0.017, 0.07, CK(), 0.052, 0.0155, 0.0202)); g.add(bx(0.0028, 0.011, 0.044, M(0xb4b7bb), 0.046, 0.0155, 0.02)); { const d = ext(rect(0.018, 0.09, -0.004, 0.0055), 0.0026, st, 0.0008); d.position.x = 0.0222; g.add(d); const f = ext([[0.014, 0.002], [0.018, 0.002], [0.012, 0.028], [-0.002, 0.028], [0.0, 0.016]], 0.006, st, 0.0016); f.position.x = 0.0215; g.add(f); }
      { const fa = cyl(0.0062, 0.0062, 0.02, st, -0.03, 0.02, 10, 0.024); fa.rotation.z = -0.5; g.add(fa); const cap = cyl(0.0078, 0.0078, 0.004, st, -0.041, 0.02, 10, 0.0268); g.add(cap); } g.add(xcyl(0.0055, 0.005, st, 0.108, -0.014, 0.0205)); { const b = ext([[0.02, -0.02], [0.028, -0.02], [0.03, 0.004], [0.018, 0.004]], 0.004, st, 0.001); b.position.x = -0.0205; g.add(b); }
      g.add(ext([[-0.126, 0.024], [-0.1, 0.022], [-0.1, 0.032], [-0.126, 0.032]], 0.052, st, 0.002)); for (const [u, v] of [[-0.088, -0.014], [0.13, -0.013], [-0.02, -0.018], [0.006, -0.018]]) g.add(xcyl(0.0036, 0.0385, M(C.grey), u, v)); for (const x of [-0.02, 0.02]) { g.add(xcyl(0.0058, 0.003, st, -0.05, -0.013, x)); const l = ext(rect(-0.003, 0.02, -0.0022, 0.0022), 0.003, st, 0.0007); l.position.set(x * 1.06, -0.013, 0.05); g.add(l); }
      const tip = b0 + bl; return o.supp ? suppressor(g, tip - 0.02, 0.2, 0.0185) : flashHider(g, tip, 0.0108);
    };
    B.awp = (g) => {
      const gr = M(0x4d5a37, 'matte'), st = M(C.steel);
      g.add(ext([[-0.415, -0.105, 0.012], [-0.4, 0.004, 0.012], [-0.33, 0.016], [-0.17, 0.018], [-0.13, 0.006], [0.33, 0.004], [0.358, -0.012], [0.35, -0.034], [0.18, -0.045], [0.115, -0.05], [0.03, -0.05], [-0.002, -0.058], [-0.03, -0.14, 0.012], [-0.074, -0.14, 0.012], [-0.09, -0.115], [-0.16, -0.075, 0.03], [-0.34, -0.108]], 0.044, gr, 0.011, [[[-0.085, -0.012], [-0.15, -0.014], [-0.168, -0.045], [-0.118, -0.068], [-0.075, -0.045]]], 0.02));             // başparmak delikli kundak
      g.add(ext([[-0.425, -0.106], [-0.413, -0.106], [-0.397, 0.005], [-0.409, 0.005]], 0.045, CK(), 0.004)); g.add(ext([[-0.37, 0.014], [-0.19, 0.016], [-0.2, 0.034], [-0.36, 0.036]], 0.032, M(C.poly, 'matte'), 0.008)); for (const u of [-0.32, -0.24]) g.add(xcyl(0.006, 0.05, st, u, 0.002));
      g.add(ext(rect(-0.13, 0.155, 0.002, 0.038), 0.03, st, 0.0095, null, 0.006)); rail(g, -0.1, 0.135, 0.044); g.add(bx(0.0014, 0.017, 0.095, CK(), 0.062, 0.026, 0.0152)); g.add(cyl(0.0085, 0.0085, 0.075, M(0xa8abb0), 0.055, 0.024, 10, 0.0062));
      g.add(cyl(0.0155, 0.0115, 0.5, st, 0.4, 0.018, 16)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(bx(0.0034, 0.0034, 0.26, CK(), 0.46, 0.018 + Math.sin(a) * 0.0118, Math.cos(a) * 0.0118)); } g.add(cyl(0.0115, 0.0112, 0.22, st, 0.74, 0.018, 14));
      g.add(ext([[0.838, 0.002], [0.9, 0.002], [0.9, 0.034], [0.838, 0.034]], 0.032, st, 0.006, null, 0.008)); vents(g, [0.852, 0.868, 0.884], 0.018, 0.018, 0.0065, 0.0328); g.add(cyl(0.0078, 0.0078, 0.002, CK(), 0.9005, 0.018, 12));
      g.add(ext([[0.04, -0.046], [0.106, -0.046], [0.103, -0.092], [0.043, -0.092]], 0.027, st, 0.003)); ribs(g, [[[0.058, -0.055], [0.058, -0.088]], [[0.073, -0.055], [0.073, -0.088]], [[0.088, -0.055], [0.088, -0.088]]], 0.027, st);
      g.add(xcyl(0.0055, 0.05, M(0x9a9da2), -0.07, 0.02, 0.036)); { const k = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 14, 10), M(C.dark)); k.position.set(0.064, 0.012, 0.074); g.add(k); } g.add(cyl(0.011, 0.011, 0.04, st, -0.148, 0.024, 12));
      for (const [u, v] of [[-0.13, -0.004], [0.16, -0.018], [0.28, -0.016], [-0.36, -0.03], [-0.36, -0.08]]) { g.add(xcyl(0.0048, 0.0448, M(C.grey), u, v)); g.add(xcyl(0.0024, 0.0453, CK(), u, v)); } for (let i = 0; i < 7; i++) g.add(ext(rect(0.12 + i * 0.028, 0.134 + i * 0.028, -0.036, -0.03), 0.0436, CK(), 0.0006));
      for (let i = 0; i < 8; i++) g.add(ext(rect(-0.062 - i * 0.003, -0.022 - i * 0.003, -0.079 - i * 0.0065, -0.0765 - i * 0.0065), 0.0445, gr, 0.0007)); triggerGuard(g, st, -0.002, 0.034, -0.078);
      for (const x of [-0.013, 0.013]) { const L = cyl(0.0055, 0.005, 0.2, st, 0.43, -0.03, 8, x); L.rotation.x = -Math.PI / 2 + 0.03; g.add(L); g.add(cyl(0.0075, 0.0075, 0.024, CK(), 0.535, -0.033, 10, x)); } g.add(ext(rect(0.318, 0.344, -0.042, -0.018), 0.03, st, 0.003));
      scope(g, 0.03, 0.098, 0.31, 0.027); g.userData.bore = 0.018; return 0.9;
    };
    pistol = (g, o) => {
      const big = o.deagle ? 1.2 : 1, sl = M(o.slide || C.steel), fr = o.metal ? M(o.frame) : M(o.frame || C.poly, 'matte'), L = o.len || 0.19, h = o.h || 0.034, W0 = o.w || 0.027, e = L - 0.045, st = M(C.grey), br = M(0xb0b3b8), dk = CK();
      const F = p => p.map(q => q[2] === undefined ? [q[0] * big, q[1] * big] : [q[0] * big, q[1] * big, q[2]]);
      // gövde: kabza + gerçek tetik korkuluğu boşluğu
      g.add(ext([...F([[-0.056, -0.001], [-0.0585, -0.009, 0.003], [-0.047, -0.021], [-0.0475, -0.04], [-0.06, -0.07], [-0.0845, -0.121, 0.003], [-0.043, -0.128, 0.003], [-0.03, -0.098], [-0.0275, -0.084], [-0.0175, -0.066], [-0.0115, -0.05], [-0.001, -0.0535], [0.05, -0.053], [0.0615, -0.0455], [0.0605, -0.021]]), [e - 0.012, -0.0185], [e - 0.006, -0.001]], W0 - 0.0035, fr, 0.0045, [F([[-0.0025, -0.0225], [0.052, -0.0235], [0.0535, -0.0425], [0.046, -0.0475], [0.004, -0.0475], [-0.006, -0.04]])], 0.009));
      const gp = (k, d) => F([[-0.0455 - k, -0.043], [-0.0155 + k, -0.047], [-0.0315 + k, -0.09], [-0.0445 + k, -0.121], [-0.0785 - k, -0.115], [-0.0585 - k, -0.075]]); g.add(ext(gp(0), W0 + 0.0006, o.panel ? M(o.panel, 'matte') : fr, 0.003, null, 0.006)); for (let i = 0; i < 13; i++) { const v = -0.05 - i * 0.0052, u = -0.031 - (-0.045 - v) * 0.42 * 1; g.add(ext(F([[u - 0.0115, v], [u + 0.0125, v], [u + 0.0125, v + 0.0024], [u - 0.0115, v + 0.0024]]), W0 + 0.0014, o.panel ? M(o.panel, 'matte') : fr, 0.0005)); }
      g.add(ext(F([[-0.0885, -0.121], [-0.041, -0.1285], [-0.0395, -0.1345], [-0.089, -0.1265]]), W0 + 0.0008, dk, 0.002, null, 0.003));
      { const t = F([[0.006, -0.02], [0.0145, -0.02], [0.0135, -0.03], [0.018, -0.0415], [0.0145, -0.0435], [0.0085, -0.036]]); g.add(ext(t, 0.0065, o.metal ? st : dk, 0.0012, null, 0.004)); }
      // sürgü
      if (o.deagle) {
        g.add(ext([[-0.066, 0.001], [0.052, 0.001], [0.052, h - 0.004], [0.03, h + 0.003], [-0.05, h + 0.003], [-0.066, h - 0.008]], W0 - 0.002, sl, 0.0055, null, 0.006)); g.add(ext([[0.0535, 0.001], [e, 0.001], [e + 0.001, h - 0.012], [e - 0.01, h + 0.001], [0.0535, h + 0.003]], W0 - 0.003, sl, 0.0085, null, 0.006)); g.add(ext([[0.056, h + 0.001], [e - 0.004, h - 0.001], [e - 0.006, h + 0.008], [0.056, h + 0.009]], 0.012, sl, 0.0015)); for (let i = 0; i < 11; i++) g.add(bx(0.0125, 0.0016, 0.003, dk, 0.068 + i * 0.011, h + 0.0088));
        g.add(bx(0.0016, h * 0.42, 0.05, dk, 0.018, h * 0.68, W0 / 2 - 0.0008)); g.add(cyl(0.0085, 0.0085, 0.048, br, 0.018, h * 0.68, 12, W0 / 2 - 0.0078));
      } else {
        g.add(ext([[-0.0555, 0.0], [e - 0.002, 0.0], [e, 0.006], [e, h - 0.006], [e - 0.007, h], [-0.052, h], [-0.0565, h - 0.007]], W0 - 0.001, sl, 0.0042, null, 0.004)); g.add(ext(rect(0.018, 0.058, h - 0.012, h + 0.0004), W0 * 0.7, dk, 0.0004, null, 0)); g.add(bx(0.0016, h * 0.36, 0.04, dk, 0.038, h * 0.76, W0 / 2 - 0.0003)); g.add(ext(rect(0.0195, 0.0565, h * 0.62, h * 0.985), W0 + 0.0012, br, 0.0032, null, 0.004));
      }
      for (let i = 0; i < 7; i++) g.add(ext([[-0.049 + i * 0.0046, h * 0.14], [-0.0474 + i * 0.0046, h * 0.14], [-0.0454 + i * 0.0046, h * 0.82], [-0.047 + i * 0.0046, h * 0.82]], W0 + 0.0006, dk, 0.0003, null, 0)); if (!o.deagle) for (let i = 0; i < 5; i++) g.add(ext([[e - 0.034 + i * 0.0046, h * 0.2], [e - 0.0324 + i * 0.0046, h * 0.2], [e - 0.0304 + i * 0.0046, h * 0.78], [e - 0.032 + i * 0.0046, h * 0.78]], W0 + 0.0006, dk, 0.0003, null, 0));
      const by = h * 0.55; g.add(cyl(0.0072 * big, 0.0072 * big, 0.004, br, e + 0.0012, by, 16)); g.add(cyl(0.0048 * big, 0.0048 * big, 0.002, dk, e + 0.0026, by, 14)); if (!o.deagle) g.add(cyl(0.0035, 0.0035, 0.003, st, e - 0.004, -0.008, 10));
      const top = h + (o.deagle ? 0.009 : 0); g.add(ext([[e - 0.016, top - 0.001], [e - 0.007, top - 0.001], [e - 0.0085, top + 0.006], [e - 0.013, top + 0.006]], 0.0042, dk, 0.0008)); for (const x of [-0.0058, 0.0058]) { const r = ext([[-0.0525, h - 0.001], [-0.039, h - 0.001], [-0.041, top + 0.0062], [-0.0525, top + 0.0062]], 0.0066, dk, 0.0008, null, 0.002); r.position.x = x; g.add(r); }
      const wd = M(0xf0f0e8, 'matte'); g.add(cyl(0.0014, 0.0014, 0.001, wd, e - 0.0142, top + 0.0035, 8)); for (const x of [-0.0058, 0.0058]) g.add(cyl(0.0013, 0.0013, 0.001, wd, -0.053, top + 0.0035, 8, x));
      { const l = ext(F([[-0.004, -0.0015], [0.034, -0.0015], [0.034, -0.0065], [0.012, -0.0055], [-0.004, -0.0045]]), 0.0026, st, 0.0007); l.position.x = -W0 / 2; g.add(l); } for (const [u, v] of [[0.034, -0.011], [-0.036, -0.03], [-0.01, -0.0125]]) g.add(xcyl(0.0026, W0 - 0.0028, st, u * big, v * big)); g.add(xcyl(0.0042, W0 + 0.003, st, -0.0185 * big, -0.047 * big));
      if (!o.metal) for (let i = 0; i < 3; i++) g.add(ext(rect(e - 0.042 + i * 0.009, e - 0.038 + i * 0.009, -0.0195, -0.0155), W0 - 0.004, dk, 0.0005));
      if (o.hammer) g.add(ext(F([[-0.056, 0.004], [-0.064, 0.012], [-0.069, 0.022], [-0.063, 0.0245], [-0.056, 0.016]]), 0.0075, st, 0.0015, null, 0.004));
      g.userData.bore = by; let tip = L - 0.035; if (o.supp) { const c = CK(); g.add(cyl(0.0085, 0.0085, 0.012, st, e + 0.006, by, 12)); const sp = cyl(0.0158, 0.0158, 0.15, M(C.dark), tip + 0.075, by, 18); g.add(sp); for (let i = 0; i < 4; i++) g.add(cyl(0.0162, 0.0162, 0.0022, c, tip + 0.008 + i * 0.006, by, 18)); g.add(cyl(0.0162, 0.0162, 0.004, M(C.steel), tip + 0.144, by, 18)); g.add(cyl(0.006, 0.006, 0.002, c, tip + 0.1502, by, 12)); tip += 0.15; } return tip;
    };
    B.deagle = g => pistol(g, { len: 0.27, slide: 0xa4a7ab, frame: 0x94979c, h: 0.045, w: 0.034, hammer: true, metal: true, deagle: true, panel: 0x161617 });
    B.elite = g => pistol(g, { len: 0.21, slide: 0x9b9ea3, frame: 0x8a8d92, hammer: true, metal: true, panel: 0x1a1918 });
    B.knife = (g) => {
      const hd = M(0x1c1d1f, 'matte'), n = 16, U = [], t = [], gd = [], ed = []; for (let i = 0; i <= n; i++) { const k = i / n, u = 0.008 + 0.182 * k; U.push(u); t.push(k < 0.55 ? 0.0155 : 0.0155 - 0.011 * Math.pow((k - 0.55) / 0.45, 1.3)); ed.push(k < 0.6 ? -0.0165 + 0.001 * k : -0.0159 + 0.0204 * Math.pow((k - 0.6) / 0.4, 2)); gd.push(Math.min(t[i], ed[i] + 0.0125 * (1 - 0.75 * Math.max(0, (k - 0.6) / 0.4)))); }
      blade(g, U, t, gd, ed, 0.0046, M(0x7d8187), M(0xd2d5d9)); for (let i = 0; i < 9; i++) g.add(ext([[0.02 + i * 0.0085, 0.015], [0.0268 + i * 0.0085, 0.015], [0.0205 + i * 0.0085, 0.0205]], 0.0042, M(0x7d8187), 0.0004, null, 0));
      g.add(ext(rect(0.03, 0.105, 0.0055, 0.0085), 0.0049, CK(), 0.0004, null, 0.001));
      g.add(ext([[0.003, -0.0165], [-0.012, -0.0145], [-0.026, -0.018], [-0.042, -0.0145], [-0.058, -0.018], [-0.074, -0.0145], [-0.094, -0.0195], [-0.114, -0.02, 0.004], [-0.116, 0.013, 0.004], [-0.08, 0.0165], [-0.03, 0.0155], [0.003, 0.0145]], 0.015, hd, 0.0062, null, 0.012));
      for (let i = 0; i < 12; i++) g.add(ext(rect(-0.098 + i * 0.0078, -0.0948 + i * 0.0078, -0.0125, 0.011), 0.0232, hd, 0.0006, null, 0)); for (const u of [-0.102, -0.004]) g.add(xcyl(0.0032, 0.0238, M(C.silver), u, 0.0)); g.add(ext([[0.0, -0.031], [0.0085, -0.029], [0.0085, 0.021], [0.0, 0.023]], 0.013, M(C.steel), 0.003, null, 0.004)); g.add(ext(rect(-0.1235, -0.114, -0.018, 0.012), 0.016, M(C.steel), 0.004, null, 0.004)); g.userData.bore = 0; return 0.19;
    };
  }

  function build(def) {
    const fn = B[def.id]; if (!fn) return null;
    const g = new THREE.Group();
    const tip = fn(g);
    const isNade = def.type === 'grenade' || def.type === 'bomb';
    const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle';
    muzzle.position.set(0, g.userData.bore || 0, -(tip || 0.1) - 0.01);
    g.add(muzzle);
    // namlu eksenini eski modellerle aynı yüksekliğe getir (kabza/eller uyumu)
    if (!isNade) { const inner = new THREE.Group(); while (g.children.length) inner.add(g.children[0]); inner.position.y = def.type === 'knife' ? 0 : 0.045; g.add(inner); }
    g.userData = {};
    bakeUV(g);
    return merge(g);
  }
  // aynı malzemeli parçaları tek ağda birleştir (silah başına 20-60 çizim -> 2-5) ve noktaları silah uzayına taşı
  function merge(g) {
    g.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let mz = null;
    g.traverse(o => { if (o.isMesh) { const L = by.get(o.material) || []; L.push(o); by.set(o.material, L); } else if (o.name === 'muzzle') mz = o; });
    for (const [mat, L] of by) {
      const p = [], n = [], u = [], c = [];
      for (const o of L) {
        const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv, K = q.attributes.color; nm.getNormalMatrix(o.matrixWorld);
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); u.push(U.getX(i), U.getY(i)); if (K) c.push(K.getX(i), K.getY(i), 0); else c.push(0, 1, 0); }
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (REAL) b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); b.computeBoundingSphere(); out.add(new THREE.Mesh(b, mat));
    }
    if (mz) { v.setFromMatrixPosition(mz.matrixWorld); const m = new THREE.Object3D(); m.name = 'muzzle'; m.position.copy(v); out.add(m); }
    return out;
  }
  // Skin için düzlemsel (yandan) UV: u = namlu yönü, v = yükseklik; tüm parçalar tek dokuyu paylaşır
  function bakeUV(g) {
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const u0 = -box.max.z - 0.005, u1 = -box.min.z + 0.005, v0 = box.min.y - 0.005, v1 = box.max.y + 0.005;
    const v = new THREE.Vector3();
    g.traverse(o => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position, uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); uv[i * 2] = (-v.z - u0) / (u1 - u0); uv[i * 2 + 1] = (v.y - v0) / (v1 - v0); }
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    });
  }
  return { build, patch, REAL };
})();
