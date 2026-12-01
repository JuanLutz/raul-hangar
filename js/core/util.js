/* Utilidades sin dependencias. Todo cuelga de window.Raul para que funcione
   abriendo index.html con doble clic (sin servidor ni build). */
(function (R) {
  'use strict';
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const num = (v, d = 0) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : d; };
  const fmt = n => (Math.round(num(n) * 10) / 10).toLocaleString('es-AR', { maximumFractionDigits: 1 });

  R.util = {
    $: (s, r) => (r || document).querySelector(s),
    $$: (s, r) => Array.from((r || document).querySelectorAll(s)),
    /** Escapa texto para HTML/SVG. Todo dato del catálogo pasa por acá. */
    esc: v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ESC[c]),
    clone: o => JSON.parse(JSON.stringify(o)),
    uid: p => p + '-' + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-4),
    byId: (a, id) => (a || []).find(x => x && x.id === id),
    num,
    fmt,
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    r2: v => Math.round(v * 100) / 100,
    /** Valor "por clase": número fijo u objeto { L: 2, M: 3, ... }. */
    sv: (v, cls) => (v && typeof v === 'object') ? num(v[cls]) : num(v),
    sgn: n => (n > 0 ? '+' : '−') + fmt(Math.abs(n)),
    tns: n => (n < 0 ? '−' + fmt(-n) : fmt(n)) + ' t',
    domId: (...parts) => parts.join('-').replace(/[^a-zA-Z0-9_-]/g, '_'),
    getPath: (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o),
    setPath: (o, p, v) => {
      const ks = p.split('.');
      const last = ks.pop();
      const t = ks.reduce((a, k) => (a[k] == null || typeof a[k] !== 'object' ? (a[k] = {}) : a[k]), o);
      t[last] = v;
    },
    LS: {
      get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento no disponible */ } }
    }
  };
})(window.Raul = window.Raul || {});
