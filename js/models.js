// Karakter ve silah modelleri (prosedürel low-poly)
'use strict';
const Models = (function () {
  const matCache = {};
  function mat(color, extra) {
    const k = color + (extra ? JSON.stringify(extra) : '');
    if (!matCache[k]) matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
    return matCache[k];
  }
  function box(w, h, d, m, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x || 0, y || 0, z || 0);
    return mesh;
  }
  function cyl(r, len, m, x, y, z, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 8), m);
    mesh.rotation.x = Math.PI / 2; mesh.position.set(x || 0, y || 0, z || 0);
    return mesh;
  }
  // ---------- SİLAH ----------
  // Silah modelleri önbellekte tutulur; her çağrı paylaşılan geometriyle kopya döndürür (bellek sızıntısını önler)
  const gunCache = {};
  function gun(def) {
    const key = def.id || 'x';
    if (!gunCache[key]) gunCache[key] = (typeof GunModels !== 'undefined' && GunModels.build(def)) || buildGun(def);
    const g = gunCache[key].clone();
    g.userData = {}; g.userData.muzzle = g.getObjectByName('muzzle');
    return g;
  }
  function buildGun(def) {
    const g = new THREE.Group();
    const M = def.model || { kind: 'pistol' };
    const body = mat(M.body || 0x2a2a2a), furn = mat(M.furn || M.body || 0x2a2a2a), dark = mat(0x151515), metal = mat(0x5a5a5a);
    const muzzle = new THREE.Object3D();
    const L = M.len || 0.9;
    switch (M.kind) {
      case 'rifle': case 'lmg': case 'smg': case 'sniper': case 'shotgun': {
        const isS = M.kind === 'smg';
        const rh = M.kind === 'lmg' ? 0.11 : (isS ? 0.075 : 0.085);
        const recLen = L * (M.bullpup ? 0.55 : 0.36);
        const recZ = M.bullpup ? 0.05 : -recLen / 2 + 0.06;
        g.add(box(0.055, rh, recLen, body, 0, 0.04, recZ));                 // gövde
        const frontZ = M.bullpup ? recZ - recLen / 2 : -recLen + 0.06;
        const hgLen = L * (M.bullpup ? 0.18 : 0.28);
        g.add(box(0.06, rh * 0.85, hgLen, furn, 0, 0.035, frontZ - hgLen / 2)); // el kundağı
        const barLen = L * (M.kind === 'sniper' ? 0.42 : 0.24);
        const bz = frontZ - hgLen - barLen / 2;
        g.add(cyl(M.kind === 'sniper' ? 0.013 : 0.011, barLen, dark, 0, 0.05, bz));
        let tip = bz - barLen / 2;
        if (M.silencer) { g.add(cyl(0.02, 0.17, dark, 0, 0.05, tip - 0.085)); tip -= 0.17; }
        muzzle.position.set(0, 0.05, tip);
        // kabza
        const grip = box(0.045, 0.1, 0.05, dark, 0, -0.04, M.bullpup ? -0.05 : 0.04); grip.rotation.x = 0.3; g.add(grip);
        // dipçik
        if (!M.bullpup && !(isS && L < 0.4)) {
          const st = box(0.045, M.kind === 'sniper' ? 0.11 : 0.08, L * 0.28, furn, 0, 0.01, 0.06 + L * 0.14);
          g.add(st);
        }
        // şarjör
        if (M.kind === 'lmg') g.add(box(0.1, 0.1, 0.12, mat(0x3a3f30), 0.02, -0.05, recZ - 0.02));
        else if (M.kind === 'shotgun') { g.add(cyl(0.013, L * 0.45, dark, 0, 0.015, frontZ - L * 0.2)); const pump = box(0.05, 0.05, 0.13, furn, 0, 0.015, frontZ - 0.1); g.add(pump); }
        else {
          const magLen = isS ? 0.14 : 0.17;
          const mg = box(0.035, magLen, 0.06, dark, 0, -0.02 - magLen / 2, M.bullpup ? 0.12 : -0.06);
          if (M.curvedMag) mg.rotation.x = -0.35;
          g.add(mg);
        }
        // nişangah / dürbün
        if (M.kind === 'sniper' || M.scope) {
          g.add(cyl(0.024, 0.26, dark, 0, 0.13, -0.05));
          g.add(box(0.02, 0.05, 0.03, dark, 0, 0.09, -0.02)); g.add(box(0.02, 0.05, 0.03, dark, 0, 0.09, -0.12));
        } else {
          g.add(box(0.012, 0.03, 0.012, dark, 0, 0.1, frontZ - hgLen + 0.02));
          g.add(box(0.03, 0.025, 0.04, dark, 0, 0.095, 0.0));
        }
        if (M.kind === 'lmg') { const bp = box(0.15, 0.01, 0.01, dark, 0, -0.02, bz + 0.05); g.add(bp); }
        break;
      }
      case 'pistol': {
        g.add(box(0.035, 0.045, L, body, 0, 0.055, -L / 2 + 0.04));
        const grip = box(0.032, 0.12, 0.05, mat(M.grip || 0x1a1a1a), 0, -0.01, 0.02); grip.rotation.x = 0.25; g.add(grip);
        let tip = -L + 0.04;
        if (M.silencer) { g.add(cyl(0.017, 0.14, dark, 0, 0.055, tip - 0.07)); tip -= 0.14; }
        muzzle.position.set(0, 0.055, tip);
        break;
      }
      case 'knife': {
        g.add(box(0.025, 0.035, 0.11, mat(0x1d1d1d), 0, 0, 0.02));
        const bl = box(0.006, 0.035, 0.17, mat(0xb8bcc2), 0, 0.006, -0.12); g.add(bl);
        g.add(box(0.05, 0.012, 0.012, mat(0x333333), 0, 0, -0.035));
        muzzle.position.set(0, 0, -0.2);
        break;
      }
      case 'nade': {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 10), mat(M.color || 0x445533));
        g.add(b); g.add(box(0.015, 0.06, 0.02, metal, 0.03, 0.03, 0)); g.add(cyl(0.012, 0.01, metal, 0, 0.06, 0));
        break;
      }
      case 'molotov': {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 10), mat(0x5d7a2e, { transparent: true, opacity: 0.85 }));
        g.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.08, 8), mat(0x5d7a2e)); n.position.y = 0.1; g.add(n);
        g.add(box(0.03, 0.05, 0.03, mat(0xd8d0c0), 0, 0.15, 0));
        break;
      }
      case 'bomb': {
        g.add(box(0.2, 0.08, 0.13, mat(0x5a4a32), 0, 0, 0));
        g.add(box(0.07, 0.015, 0.06, mat(0x222222), 0.03, 0.045, 0));
        g.add(box(0.05, 0.01, 0.02, mat(0xff2a2a, { emissive: 0xaa0000 }), -0.05, 0.045, -0.02));
        [-0.06, 0, 0.06].forEach(x => g.add(cyl(0.015, 0.13, mat(0xaa8855), x, -0.045, 0)));
        break;
      }
    }
    muzzle.name = 'muzzle'; g.userData.muzzle = muzzle; g.add(muzzle);
    return g;
  }

  // ---------- KARAKTER ----------
  const TEAM_LOOK = {
    T: { shirt: ['#5b4a32', '#7a6440', '#3e3222'], pants: ['#8a7550', '#6f5c3c', '#a08a60'], vest: 0x3b3326, head: 0x2b2420, skin: 0xb98a65, accent: 0x8a2a1a },
    CT: { shirt: ['#2e3b4f', '#3e4f68', '#1f2836'], pants: ['#3a4556', '#2b3442', '#4e5a6c'], vest: 0x1d232b, head: 0x23272d, skin: 0xd4a582, accent: 0x2a5a9a },
  };
  const camoCache = {};
  function camoMat(key, cols, seed) {
    if (!camoCache[key]) camoCache[key] = new THREE.MeshLambertMaterial({ map: Tex.camo(seed, cols) });
    return camoCache[key];
  }
  function character(team) {
    const cq = typeof S !== 'undefined' && S.charQ !== undefined ? S.charQ : 1;
    if (cq >= 1) return characterHQ(team, cq);
    const L = TEAM_LOOK[team];
    const shirt = camoMat(team + 's', L.shirt, team === 'T' ? 5 : 9), pants = camoMat(team + 'p', L.pants, team === 'T' ? 6 : 10);
    const vest = mat(L.vest), skin = mat(L.skin), dark = mat(0x161616), boots = mat(0x2a2218), headM = mat(L.head);
    const root = new THREE.Group();
    const parts = {};
    // bacaklar (kalça pivotu)
    const mkLeg = (x) => {
      const hip = new THREE.Group(); hip.position.set(x, 0.88, 0);
      const thigh = box(0.17, 0.46, 0.19, pants, 0, -0.23, 0); hip.add(thigh);
      const knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
      knee.add(box(0.155, 0.36, 0.17, pants, 0, -0.18, 0));
      knee.add(box(0.17, 0.08, 0.27, boots, 0, -0.38, -0.04));
      hip.userData.knee = knee;
      root.add(hip); return hip;
    };
    parts.legL = mkLeg(-0.11); parts.legR = mkLeg(0.11);
    // gövde (üst gövde pivotu bel)
    const upper = new THREE.Group(); upper.position.set(0, 0.92, 0); root.add(upper); parts.upper = upper;
    upper.add(box(0.4, 0.22, 0.23, pants, 0, 0.06, 0));                 // kalça/bel
    upper.add(box(0.44, 0.42, 0.26, shirt, 0, 0.36, 0));                // gövde
    upper.add(box(0.46, 0.34, 0.3, vest, 0, 0.38, 0));                  // yelek
    upper.add(box(0.12, 0.08, 0.06, mat(0x3a3426), -0.12, 0.3, -0.17)); // cep
    upper.add(box(0.12, 0.08, 0.06, mat(0x3a3426), 0.12, 0.3, -0.17));
    // kafa
    const head = new THREE.Group(); head.position.set(0, 0.68, 0); upper.add(head); parts.head = head;
    head.add(box(0.11, 0.08, 0.11, skin, 0, -0.02, 0));               // boyun
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), team === 'T' ? headM : skin);
    skull.position.y = 0.12; skull.scale.set(0.95, 1.08, 1.0); head.add(skull);
    if (team === 'T') {
      head.add(box(0.2, 0.05, 0.03, skin, 0, 0.14, -0.11));             // göz bandı (yüz açıklığı)
      head.add(box(0.2, 0.025, 0.02, dark, 0, 0.145, -0.125));
      head.add(box(0.26, 0.05, 0.26, mat(L.accent), 0, 0.2, 0));         // bandana
    } else {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2d3542));
      helm.position.y = 0.15; head.add(helm);
      head.add(box(0.2, 0.05, 0.04, mat(0x101010), 0, 0.15, -0.115));   // gözlük
      head.add(box(0.18, 0.06, 0.03, mat(0x1d2128), 0, 0.06, -0.11));   // maske
    }
    // kollar (omuz pivotu) - tüfek tutar pozisyonda
    const mkArm = (x) => {
      const sh = new THREE.Group(); sh.position.set(x, 0.52, 0); upper.add(sh);
      sh.add(box(0.12, 0.3, 0.13, shirt, 0, -0.14, 0));
      const el = new THREE.Group(); el.position.set(0, -0.28, 0); sh.add(el);
      el.add(box(0.11, 0.28, 0.12, shirt, 0, -0.13, 0));
      el.add(box(0.1, 0.09, 0.1, dark, 0, -0.3, 0));
      sh.userData.el = el; return sh;
    };
    parts.armR = mkArm(0.27); parts.armL = mkArm(-0.27);
    parts.armR.rotation.set(1.2, 0, -0.38); parts.armR.userData.el.rotation.x = 0.35;
    parts.armL.rotation.set(1.38, 0, 0.62); parts.armL.userData.el.rotation.x = 0.2;
    // silah tutucu
    const gunHolder = new THREE.Group(); gunHolder.position.set(0.08, 0.42, -0.38); upper.add(gunHolder); parts.gun = gunHolder;
    // gölge: sadece büyük parçalar gölge düşürür (küçük parçalar fark edilmez, çizim sayısı yarıya iner)
    root.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 0.1) { o.castShadow = true; o.userData.sh = 1; } } });
    return { root, parts };
  }
  function setCharGun(ch, def) {
    const h = ch.parts.gun;
    while (h.children.length) h.remove(h.children[0]);
    if (!def) return;
    const g = gun(def);
    if (def.type === 'pistol' || def.type === 'knife' || def.type === 'grenade' || def.type === 'bomb') g.position.set(0, -0.02, 0.08);
    g.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 0.12) { o.castShadow = true; o.userData.sh = 1; } } });
    h.add(g); h.userData.model = g;
  }

  // ---------- BİRİNCİ ŞAHIS KOLLARI ----------
  function viewArms(team) {
    const cq = typeof S !== 'undefined' && S.charQ !== undefined ? S.charQ : 1;
    if (cq >= 1) return viewArmsHQ(team, cq);
    const L = TEAM_LOOK[team];
    const sleeve = camoMat(team + 's', L.shirt, team === 'T' ? 5 : 9);
    const glove = mat(team === 'T' ? 0x3b3020 : 0x1a1d22);
    const arms = new THREE.Group();
    const mk = (x, y, z, rx, ry) => {
      const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.set(rx, ry, 0);
      a.add(box(0.075, 0.075, 0.38, sleeve, 0, 0, 0.19));
      a.add(box(0.07, 0.065, 0.11, glove, 0, 0, -0.04));
      arms.add(a); return a;
    };
    arms.userData.R = mk(0.0, -0.06, 0.06, 0.15, 0.08);
    arms.userData.L = mk(-0.07, -0.02, -0.25, 0.2, -0.45);
    return arms;
  }

  // =====================================================================
  // ---------- YÜKSEK DETAYLI KARAKTER (Orta / Yüksek kalite) ----------
  // Aynı iskelet (kalça→diz, bel→gövde→kafa, omuz→dirsek, silah tutucu) korunur; animasyonlar aynen çalışır.
  // Her kemikteki parçalar malzemeye göre TEK geometride birleştirilir (az çizim çağrısı).
  // Şablon takım+kalite başına bir kez kurulur, karakterler paylaşılan geometriyle kopyalanır.
  // =====================================================================
  const hqMatCache = {};
  function hmat(key, q, opt) {
    const k = key + ':' + q; if (hqMatCache[k]) return hqMatCache[k];
    const o = Object.assign({}, opt); const rough = o.rough === undefined ? 0.85 : o.rough, metal = o.metal || 0; delete o.rough; delete o.metal;
    if (o.color !== undefined) o.color = new THREE.Color(o.color).convertSRGBToLinear();   // koyu tonlar gerçekten koyu görünsün
    if (o.emissive !== undefined) o.emissive = new THREE.Color(o.emissive).convertSRGBToLinear();
    const rl = Tex.REAL && S.graphics >= 1, m = q >= 2 || rl ? new THREE.MeshStandardMaterial(Object.assign({ roughness: rough, metalness: metal }, o)) : new THREE.MeshLambertMaterial(o);
    if (rl) RealTex.regEnv(m, 0.85);
    return (hqMatCache[k] = m);
  }
  // yuvarlatılmış kutu (normaller kavise göre)
  function rboxG(w, h, d, r, seg) {
    seg = seg || 3; r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal;
    const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
      v.sub(c); if (v.lengthSq() < 1e-12) v.fromBufferAttribute(n, i); v.normalize();
      n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  }
  // konik kapsül (üst yarıçap r1, alt r2), tepe noktası y=0, aşağı uzanır
  function limbG(r1, r2, len, seg) {
    const pts = [], hs = 5;
    for (let i = 0; i <= hs; i++) { const a = -Math.PI / 2 + (i / hs) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r2, -len + r2 + Math.sin(a) * r2)); }
    for (let i = 0; i <= hs; i++) { const a = (i / hs) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -r1 + Math.sin(a) * r1)); }
    pts[0].x = 0.0001; pts[pts.length - 1].x = 0.0001;
    return new THREE.LatheGeometry(pts, seg);
  }
  function sphG(r, seg, sx, sy, sz) { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.75 | 0)); if (sx) g.scale(sx, sy, sz); return g; }
  function cylG(r1, r2, h, seg) { return new THREE.CylinderGeometry(r1, r2, h, seg); }
  // parça listesi -> malzeme başına birleştirilmiş mesh'ler
  function P(geo, matKey, x, y, z, rx, ry, rz) { return { geo, matKey, x: x || 0, y: y || 0, z: z || 0, rx: rx || 0, ry: ry || 0, rz: rz || 0 }; }
  function bake(group, parts, M) {
    const byMat = {}; const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    for (const pt of parts) {
      let g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      e.set(pt.rx, pt.ry, pt.rz); q4.setFromEuler(e); pos.set(pt.x, pt.y, pt.z); m4.compose(pos, q4, one); g.applyMatrix4(m4);
      (byMat[pt.matKey] = byMat[pt.matKey] || []).push(g); pt.geo.dispose();
    }
    for (const k in byMat) {
      const list = byMat[k]; let n = 0; list.forEach(g => n += g.attributes.position.count);
      const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), U2 = new Float32Array(n * 2); let o = 0;
      for (const g of list) { P3.set(g.attributes.position.array, o * 3); N3.set(g.attributes.normal.array, o * 3); U2.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(P3, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); bg.setAttribute('uv', new THREE.BufferAttribute(U2, 2));
      bg.computeBoundingSphere(); bg.userData.shared = true;
      const mesh = new THREE.Mesh(bg, M[k]);
      if (bg.boundingSphere.radius > 0.1) { mesh.castShadow = true; mesh.userData.sh = 1; }
      group.add(mesh);
    }
  }
  const HQ_LOOK = {
    T: { shirt: ['#5a4b34', '#706046', '#3f3426', '#4e4230'], pants: ['#6a5c44', '#524632', '#7c6c50'], gear: 0x3a3428, gear2: 0x4b4232, skin: 0xb98a65, bala: 0x1c1b19, accent: 0x6a2016, helm: 0x3a3428, glove: 0x2a241a, boot: 0x2b2116 },
    CT: { shirt: ['#30363f', '#3e4550', '#23282f', '#474f5b'], pants: ['#2e343d', '#23282f', '#3d4450'], gear: 0x1e242c, gear2: 0x2c343f, skin: 0xd4a582, bala: 0x14171b, accent: 0x2d5f9e, helm: 0x2b333d, glove: 0x15181c, boot: 0x16181b },
  };
  const hqTemplates = {};
  function buildHQ(team, q) {
    const L = HQ_LOOK[team], s = q >= 2 ? 14 : 9, rs = q >= 2 ? 3 : 2;   // yuvarlaklık segmentleri
    const camo = (k, cols, seed) => { const t = Tex.camo(seed, cols); return t; };
    const M = {
      shirt: hmat(team + 'hqs', q, { map: camo('s', L.shirt, team === 'T' ? 15 : 19), rough: 0.95 }),
      pants: hmat(team + 'hqp', q, { map: camo('p', L.pants, team === 'T' ? 16 : 20), rough: 0.95 }),
      gear: hmat(team + 'hqg', q, { color: L.gear, rough: 0.8 }), gear2: hmat(team + 'hqg2', q, { color: L.gear2, rough: 0.75 }),
      skin: hmat(team + 'hqk', q, { color: L.skin, rough: 0.6 }), bala: hmat(team + 'hqb', q, { color: L.bala, rough: 0.95 }),
      black: hmat('hqblack', q, { color: 0x0e0f10, rough: 0.35, metal: 0.2 }), glove: hmat(team + 'hqgl', q, { color: L.glove, rough: 0.7 }),
      boot: hmat(team + 'hqbt', q, { color: L.boot, rough: 0.6 }), accent: hmat(team + 'hqa', q, { color: L.accent, rough: 0.9 }),
      helm: hmat(team + 'hqh', q, { color: L.helm, rough: 0.55, metal: 0.1 }), lens: hmat('hqlens', q, { color: 0x223040, rough: 0.15, metal: 0.6, emissive: 0x050a10 }),
    };
    const root = new THREE.Group();
    // ---- bacaklar ----
    const mkLeg = (x, nm) => {
      const hip = new THREE.Group(); hip.name = nm; hip.position.set(x, 0.88, 0);
      const T = [P(limbG(0.105, 0.085, 0.5, s), 'pants', 0, 0.02, 0)];                                    // uyluk
      T.push(P(rboxG(0.08, 0.13, 0.05, 0.02, rs), 'gear', x < 0 ? -0.1 : 0.1, -0.2, -0.01, 0, 0, 0));      // yan cep
      if (q >= 2 && x > 0) { T.push(P(rboxG(0.07, 0.16, 0.13, 0.025, rs), 'black', 0.1, -0.15, 0.02)); T.push(P(cylG(0.11, 0.11, 0.03, s), 'gear', 0, -0.12, 0)); }   // bel tabancası kılıfı + bacak bandı
      bake(hip, T, M);
      const knee = new THREE.Group(); knee.name = nm + 'K'; knee.position.set(0, -0.46, 0); hip.add(knee);
      const K = [P(limbG(0.085, 0.065, 0.36, s), 'pants', 0, 0.01, 0)];                                    // baldır
      K.push(P(rboxG(0.13, 0.14, 0.07, 0.03, rs), 'gear2', 0, -0.02, -0.075, -0.15));                     // dizlik
      K.push(P(rboxG(0.13, 0.1, 0.26, 0.04, rs), 'boot', 0, -0.37, -0.035));                              // bot
      K.push(P(limbG(0.075, 0.07, 0.12, s), 'boot', 0, -0.25, 0));                                       // bot konçu
      if (q >= 2) K.push(P(rboxG(0.135, 0.025, 0.27, 0.01, rs), 'black', 0, -0.415, -0.035));              // taban
      bake(knee, K, M);
      hip.userData.knee = knee; root.add(hip); return hip;
    };
    mkLeg(-0.11, 'legL'); mkLeg(0.11, 'legR');
    // ---- gövde ----
    const upper = new THREE.Group(); upper.name = 'upper'; upper.position.set(0, 0.92, 0); root.add(upper);
    const U = [
      P(rboxG(0.38, 0.2, 0.22, 0.07, rs), 'pants', 0, 0.06, 0),                       // kalça
      P(rboxG(0.42, 0.44, 0.24, 0.1, rs), 'shirt', 0, 0.36, 0),                        // gövde
      P(rboxG(0.34, 0.1, 0.18, 0.05, rs), 'shirt', 0, 0.6, 0),                        // omuz/yaka
      P(rboxG(0.42, 0.05, 0.25, 0.02, rs), 'black', 0, 0.16, 0),                      // kemer
      P(rboxG(0.44, 0.34, 0.29, 0.06, rs), 'gear', 0, 0.38, 0),                       // plaka taşıyıcı
      P(rboxG(0.07, 0.05, 0.03, 0.015, rs), 'gear2', 0, 0.16, -0.13),                  // toka
    ];
    // şarjör cepleri (ön)
    for (let i = -1; i <= 1; i++) U.push(P(rboxG(0.095, 0.13, 0.06, 0.02, rs), 'gear2', i * 0.11, 0.3, -0.165));
    // omuz askıları, yan cepler, telsiz
    U.push(P(rboxG(0.07, 0.03, 0.3, 0.012, rs), 'gear', -0.13, 0.56, 0)); U.push(P(rboxG(0.07, 0.03, 0.3, 0.012, rs), 'gear', 0.13, 0.56, 0));
    U.push(P(rboxG(0.06, 0.12, 0.12, 0.02, rs), 'gear2', -0.24, 0.3, 0.02)); U.push(P(rboxG(0.06, 0.12, 0.12, 0.02, rs), 'gear2', 0.24, 0.3, 0.02));
    U.push(P(rboxG(0.06, 0.1, 0.04, 0.012, rs), 'black', 0.13, 0.48, -0.16));       // telsiz
    if (q >= 2) {
      U.push(P(cylG(0.006, 0.006, 0.16, 5), 'black', 0.15, 0.6, -0.16));                    // anten
      U.push(P(rboxG(0.3, 0.32, 0.12, 0.05, rs), 'gear2', 0, 0.38, 0.19));                   // sırt çantası (su)
      U.push(P(rboxG(0.12, 0.07, 0.01, 0.01, 2), 'accent', -0.12, 0.47, -0.152));           // takım arması
      U.push(P(rboxG(0.1, 0.09, 0.06, 0.02, rs), 'gear2', 0.15, 0.13, 0.11));               // bel çantası
      for (let i = -1; i <= 1; i += 2) U.push(P(rboxG(0.02, 0.32, 0.02, 0.008, 2), 'black', i * 0.2, 0.38, -0.148)); // yan kayışlar
    }
    if (team === 'T') U.push(P(new THREE.TorusGeometry(0.1, 0.035, 6, s), 'accent', 0, 0.66, -0.01, Math.PI / 2)); // boyun atkısı
    bake(upper, U, M);
    // ---- kafa ----
    const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.68, 0); upper.add(head);
    const H = [P(cylG(0.055, 0.065, 0.1, s), 'bala', 0, -0.01, 0)];                         // boyun
    H.push(P(sphG(0.118, s, 0.95, 1.1, 1.02), 'bala', 0, 0.12, 0));                          // kafa (balaklava)
    H.push(P(rboxG(0.15, 0.045, 0.04, 0.018, rs), 'skin', 0, 0.145, -0.1));                 // göz açıklığı
    H.push(P(sphG(0.009, 6, 1.3, 0.8, 0.6), 'black', -0.034, 0.146, -0.12)); H.push(P(sphG(0.009, 6, 1.3, 0.8, 0.6), 'black', 0.034, 0.146, -0.12)); // gözler
    if (team === 'CT') {
      H.push(P(new THREE.SphereGeometry(0.145, s, Math.max(6, s * 0.6 | 0), 0, Math.PI * 2, 0, Math.PI * 0.52), 'helm', 0, 0.15, 0.005)); // kask
      H.push(P(rboxG(0.2, 0.06, 0.05, 0.022, rs), 'black', 0, 0.152, -0.118));              // gözlük
      H.push(P(rboxG(0.17, 0.035, 0.012, 0.01, 2), 'lens', 0, 0.152, -0.143));              // cam
      H.push(P(rboxG(0.05, 0.08, 0.06, 0.02, rs), 'helm', -0.135, 0.11, 0)); H.push(P(rboxG(0.05, 0.08, 0.06, 0.02, rs), 'helm', 0.135, 0.11, 0)); // kulaklık
      if (q >= 2) { H.push(P(rboxG(0.05, 0.04, 0.05, 0.012, rs), 'black', 0, 0.255, -0.11)); H.push(P(rboxG(0.24, 0.015, 0.03, 0.006, 2), 'gear', 0, 0.2, 0.0)); H.push(P(rboxG(0.025, 0.06, 0.09, 0.01, 2), 'gear', -0.15, 0.2, 0.0)); H.push(P(rboxG(0.025, 0.06, 0.09, 0.01, 2), 'gear', 0.15, 0.2, 0.0)); } // NVG yuvası + raylar
    } else {
      H.push(P(new THREE.SphereGeometry(0.128, s, Math.max(6, s * 0.6 | 0), 0, Math.PI * 2, 0, Math.PI * 0.45), 'accent', 0, 0.14, 0.004)); // bere/bandana
      H.push(P(rboxG(0.19, 0.05, 0.05, 0.02, rs), 'black', 0, 0.225, -0.085, -0.4));        // alına kaldırılmış gözlük
      H.push(P(rboxG(0.16, 0.03, 0.012, 0.01, 2), 'lens', 0, 0.232, -0.107, -0.4));
      if (q >= 2) H.push(P(rboxG(0.2, 0.012, 0.012, 0.005, 2), 'gear', 0, 0.2, 0.06, 0.3));
    }
    bake(head, H, M);
    // ---- kollar ----
    const mkArm = (x, nm) => {
      const sh = new THREE.Group(); sh.name = nm; sh.position.set(x, 0.52, 0); upper.add(sh);
      const A = [P(sphG(0.075, s), 'shirt', 0, -0.01, 0), P(limbG(0.068, 0.058, 0.3, s), 'shirt', 0, -0.01, 0)];
      A.push(P(rboxG(0.13, 0.08, 0.14, 0.035, rs), 'gear', 0, 0.01, 0));                       // omuz koruması
      if (q >= 2) A.push(P(rboxG(0.06, 0.05, 0.012, 0.008, 2), 'accent', x > 0 ? 0.066 : -0.066, -0.1, 0, 0, Math.PI / 2)); // kol arması
      bake(sh, A, M);
      const el = new THREE.Group(); el.name = nm + 'E'; el.position.set(0, -0.28, 0); sh.add(el);
      const E = [P(limbG(0.058, 0.048, 0.25, s), 'shirt', 0, 0.01, 0)];
      E.push(P(limbG(0.05, 0.05, 0.05, s), 'glove', 0, -0.21, 0));                                // eldiven bilekliği
      E.push(P(rboxG(0.085, 0.1, 0.1, 0.035, rs), 'glove', 0, -0.3, -0.005));                   // el
      if (q >= 2) E.push(P(rboxG(0.03, 0.06, 0.03, 0.012, 2), 'glove', x > 0 ? -0.045 : 0.045, -0.29, -0.04)); // başparmak
      bake(el, E, M);
      sh.userData.el = el; return sh;
    };
    const aR = mkArm(0.27, 'armR'), aL = mkArm(-0.27, 'armL');
    aR.rotation.set(1.2, 0, -0.38); aR.userData.el.rotation.x = 0.35;
    aL.rotation.set(1.38, 0, 0.62); aL.userData.el.rotation.x = 0.2;
    const gunHolder = new THREE.Group(); gunHolder.name = 'gun'; gunHolder.position.set(0.08, 0.42, -0.38); upper.add(gunHolder);
    return root;
  }
  function characterHQ(team, q) {
    const key = team + q;
    if (!hqTemplates[key]) hqTemplates[key] = buildHQ(team, q);
    const root = hqTemplates[key].clone();
    const by = n => root.getObjectByName(n);
    const parts = { legL: by('legL'), legR: by('legR'), upper: by('upper'), head: by('head'), armR: by('armR'), armL: by('armL'), gun: by('gun') };
    parts.legL.userData.knee = by('legLK'); parts.legR.userData.knee = by('legRK');
    parts.armR.userData.el = by('armRE'); parts.armL.userData.el = by('armLE');
    return { root, parts };
  }
  // ---------- birinci şahıs kolları (yuvarlak, eldivenli) ----------
  const vmTemplates = {};
  function viewArmsHQ(team, q) {
    const key = team + q;
    if (!vmTemplates[key]) {
      const L = HQ_LOOK[team], s = q >= 2 ? 14 : 10, rs = q >= 2 ? 3 : 2;
      const M = {
        shirt: hmat(team + 'hqs', q, { map: Tex.camo(team === 'T' ? 15 : 19, L.shirt), rough: 0.95 }),
        glove: hmat(team + 'hqgl', q, { color: L.glove, rough: 0.7 }), gear: hmat(team + 'hqg', q, { color: L.gear, rough: 0.8 }),
        black: hmat('hqblack', q, { color: 0x0e0f10, rough: 0.35, metal: 0.2 }), skin: hmat(team + 'hqk', q, { color: L.skin, rough: 0.6 }),
      };
      const arms = new THREE.Group();
      const mk = (nm, side) => {
        const a = new THREE.Group(); a.name = nm;
        // Rx(-90°): kapsülün -Y ekseni +Z'ye döner → kol elden (z≈0) geriye, dirseğe doğru uzanır
        const A = [P(limbG(0.04, 0.046, 0.42, s), 'shirt', 0, 0, 0.02, -Math.PI / 2)];                  // kol
        A.push(P(limbG(0.042, 0.042, 0.05, s), 'black', 0, 0, 0.0, -Math.PI / 2));                      // bileklik
        A.push(P(rboxG(0.075, 0.06, 0.1, 0.022, rs), 'glove', 0, 0, -0.04));                            // el sırtı
        for (let f = 0; f < 4; f++) A.push(P(rboxG(0.016, 0.018, 0.055, 0.007, 2), 'glove', -0.027 + f * 0.018, -0.008, -0.105, 0.35));   // parmaklar
        A.push(P(rboxG(0.02, 0.02, 0.05, 0.008, 2), 'glove', side * 0.04, -0.01, -0.05, 0, side * 0.6));  // başparmak
        if (q >= 2) { A.push(P(rboxG(0.05, 0.015, 0.06, 0.006, 2), 'gear', 0, 0.033, -0.04)); A.push(P(cylG(0.05, 0.05, 0.03, s), 'gear', 0, 0, 0.22, Math.PI / 2)); }    // eldiven koruması + kol bandı
        bake(a, A, M); arms.add(a); return a;
      };
      const R = mk('R', -1), Lh = mk('L', 1);
      R.position.set(0.0, -0.06, 0.06); R.rotation.set(0.15, 0.08, 0);
      Lh.position.set(-0.07, -0.02, -0.25); Lh.rotation.set(0.2, -0.45, 0);
      vmTemplates[key] = arms;
    }
    const arms = vmTemplates[key].clone();
    arms.userData = { R: arms.getObjectByName('R'), L: arms.getObjectByName('L') };
    return arms;
  }

  return { gun, character, setCharGun, viewArms, mat, box };
})();
