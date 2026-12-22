// Başlatıcı & ana döngü
'use strict';
(function () {
  G.init();
  Input.init();
  UI.init();
  Cheats.init();
  document.getElementById('test3d').onclick = () => { Audio3.init(); Audio3.test3d(); };
  Mic.init(); Net.bindUI(); Inv.init(); Chat.bind(); Voice.bind(); Admin.init();
  Skins.loadAll(); Music.bind(); Music.init(); BotSongs.bind(); BotSongs.init().then(() => Catalog.render()); Catalog.bind(); Music.fillAceSel();
  UI.applySettings();
  let last = performance.now(), fpsAcc = 0, fpsN = 0, arT = 0, arN = 0, arCool = 3;
  function frame(t) {
    requestAnimationFrame(frame);
    let dt = (t - last) / 1000; last = t;
    if (dt > 0.05) dt = 0.05; if (dt <= 0) dt = 0.001;
    fpsAcc += dt; fpsN++;
    // otomatik çözünürlük: gerçek kare süresine göre
    if (S.autoRes !== false && G.running && !G.paused && !document.hidden) {
      arT += (t - (frame.prev || t)) / 1000; arN++;
      if (arT > 1.5) {
        const fps = arN / arT; arT = 0; arN = 0; arCool -= 1.5;
        if (arCool <= 0) {
          if (fps < 40 && G.resScale > 0.55) { G.resScale = Math.max(0.55, G.resScale - 0.12); G.applyGraphics(); arCool = 3; }
          else if (fps > 57 && G.resScale < 1) { G.resScale = Math.min(1, G.resScale + 0.06); G.applyGraphics(); arCool = 6; }
        }
      }
    }
    frame.prev = t;
    if (fpsAcc > 0.5) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    if (G.running && !G.paused) {
      Input.apply(dt);
      // fizik alt adımları (kararlı hareket)
      const steps = dt > 0.025 ? 2 : 1;
      for (let i = 0; i < steps; i++) G.update(dt / steps);
      UI.update(dt);
    }
    G.render(G.running && !G.paused ? dt : 0);
  }
  // menü arka planı: kamerayı haritada gezdir
  G.menuCam = true;
  const origRender = G.render.bind(G);
  G.render = function (dt) {
    if (Skins.editing) { Skins.render(); return; }
    if (!this.running && !this.matchOver || !this.player) {
      const tt = performance.now() / 1000;
      this.camera.position.set(Math.sin(tt * 0.05) * 25, 14, Math.cos(tt * 0.05) * 25);
      this.camera.rotation.set(-0.35, tt * 0.05 + 0, 0);
      FX.update(0.016, this.camera.position);
      this.renderer.clear(); this.renderer.render(this.scene, this.camera);
      return;
    }
    origRender(dt);
  };
  requestAnimationFrame(frame);
  // görünürlük değişince duraklat; öne dönünce telefonun kestiği sesi geri aç
  document.addEventListener('visibilitychange', () => { if (!document.hidden) Audio3.sync(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.paused && !(Net.role && Net.started)) UI.pause(true); });
})();
