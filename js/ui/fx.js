/* Efectos sci-fi con Arwes (arwes.dev): marcos SVG de los paneles, texto que se descifra
   y un fondo de puntos. Arwes se carga como módulo desde jsDelivr en index.html; si no carga,
   todo funciona igual con el estilo base. También: sonidos de interfaz (apagados por defecto). */
(function (R) {
  'use strict';
  const { LS } = R.util;
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = new Set();
  const FX = R.fx = { A: null, enterNext: true, sound: !!LS.get(R.state.K.sound, false) };

  const FRAMES = {
    octagon: F => F.createFrameOctagonSettings({ styled: true, animated: false, squareSize: 10, strokeWidth: 1, leftBottom: false, rightTop: false }),
    corners: F => F.createFrameCornersSettings({ styled: true, animated: false, strokeWidth: 1.5, cornerLength: 12 })
  };

  FX.mount = function (root) {
    if (!FX.A) return;
    const F = FX.A.frames;
    live.forEach(x => { if (!x.svg.isConnected) { try { if (typeof x.frame.cancel === 'function') x.frame.cancel(); } catch (e) { /* liberado */ } live.delete(x); } });
    const enter = FX.enterNext && !reduce();
    FX.enterNext = false;
    (root || document).querySelectorAll('[data-frame]:not(.fx-on)').forEach(el => {
      const make = FRAMES[el.dataset.frame]; if (!make) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'fx-frame'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
      el.prepend(svg); el.classList.add('fx-on');
      try {
        const frame = F.createFrame(svg, make(F));
        live.add({ svg, frame });
        if (enter) F.animateFrameAssembler({ element: svg, duration: 0.6, isEntering: true });
      } catch (e) { svg.remove(); el.classList.remove('fx-on'); }
    });
  };
  FX.decipher = function (el, duration) {
    if (!FX.A || !el || reduce()) return;
    const content = el.querySelector('.dc'); if (!content) return;
    try { FX.A.text.animateTextDecipher({ rootElement: el, contentElement: content, duration: duration || 0.5 }); } catch (e) { /* sin efecto */ }
  };
  FX.background = function () {
    if (!FX.A) return;
    const dots = document.getElementById('bg-dots');
    try { if (dots) FX.A.bgs.createBackgroundDots({ canvas: dots, settingsRef: { current: { color: 'rgba(92, 242, 255, 0.07)', type: 'box', distance: 32, size: 1.5, origin: 'top' } } }); } catch (e) { /* sin fondo */ }
  };

  let ac = null;
  FX.bleep = function (kind) {
    if (!FX.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      const f = kind === 'error' ? 196 : kind === 'ok' ? 1046 : kind === 'remove' ? 520 : 880;
      o.type = kind === 'error' ? 'square' : 'sine';
      o.frequency.setValueAtTime(f, t);
      if (kind === 'ok') o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.09);
      if (kind === 'remove') o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === 'error' ? 0.035 : 0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.15);
    } catch (e) { /* sin audio */ }
  };
  FX.setSound = function (on) { FX.sound = !!on; LS.set(R.state.K.sound, FX.sound); if (FX.sound) FX.bleep('ok'); };

  function attach() {
    if (!R.arwes || FX.A) return;
    FX.A = R.arwes;
    document.documentElement.classList.add('arwes');
    FX.enterNext = true;
    FX.mount(document);
    FX.background();
  }
  window.addEventListener('raul:arwes', attach);
  FX.attach = attach;
})(window.Raul = window.Raul || {});
