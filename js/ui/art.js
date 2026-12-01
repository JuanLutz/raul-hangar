/* Arte modular: imágenes reemplazables, figuras provisorias en SVG, íconos e imágenes del tapete.
   Claves del almacén de arte (S.art), todas editables desde Admin o la mesa:
     type:<tipo>    imagen por defecto de un tipo de unidad
     ch:<chasis>    imagen de un chasis en el hangar
     tok:<chasis>   miniatura vista desde arriba para la mesa
     mod:<módulo>   ícono de un módulo
     ter:<terreno>  textura de un tipo de terreno
   Sin imagen propia se usa la figura provisoria de abajo. */
(function (R) {
  'use strict';
  const { esc } = R.util;
  const st = R.state, S = st.S;
  const A = R.art = {};
  const SAFE = /^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i;

  /* ---------- íconos (24×24, trazo) ---------- */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    link: '<path d="M10 7H7a5 5 0 0 0 0 10h3M14 7h3a5 5 0 0 1 0 10h-3M8.5 12h7"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    dots: '<circle cx="5" cy="12" r="1.4" class="f"/><circle cx="12" cy="12" r="1.4" class="f"/><circle cx="19" cy="12" r="1.4" class="f"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    blade: '<path d="M19 3l-1.5 5L8 17.5 6.5 16 16 6.5z"/><path d="M5 15l4 4M4 20l2.5-2.5"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    antenna: '<path d="M12 12v9M8 21h8"/><circle cx="12" cy="10" r="2"/><path d="M8 6a6 6 0 0 0 0 8M16 6a6 6 0 0 1 0 8"/>',
    stack: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    undo: '<path d="M9 5L4 10l5 5"/><path d="M4 10h11a5 5 0 0 1 0 10h-3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
    unit: '<circle cx="12" cy="12" r="8"/><path d="M12 7l4 6h-8z"/>',
    terrain: '<path d="M3 19l6-9 4 6 3-4 5 7z"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6"/>',
    ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    round: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    hangar: '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-7h10v7"/>',
    mesa: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 14h18M9 4v16M15 4v16"/>',
    admin: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'
  };
  A.icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;

  /* ---------- almacén ---------- */
  A.src = key => { const v = S.art[key]; return v && SAFE.test(v.src) ? v.src : null; };
  A.img = (src, alt, cls) => `<img class="${cls || ''}" src="${esc(src)}" alt="${esc(alt || '')}" draggable="false" loading="lazy">`;
  A.has = key => !!A.src(key);
  A.set = (key, v) => { if (v) S.art[key] = v; else delete S.art[key]; R.sync.artChanged(key); };

  /* ---------- arte de fábrica (assets/, listado en assets/manifest.js) ---------- */
  const PACK = window.Raul.ASSETS || {};
  const entry = (group, name) => (Array.isArray(PACK[group]) ? PACK[group].find(x => (typeof x === 'string' ? x : x && x.id) === name) : null);
  /** Ruta de un archivo de fábrica, o null si no está en el manifiesto. */
  A.builtin = function (group, name) {
    const e = entry(group, name); if (!e) return null;
    return `assets/${group}/${typeof e === 'string' ? e + '.svg' : e.file}`;
  };
  A.mats = () => (Array.isArray(PACK.mats) ? PACK.mats.filter(m => m && m.id && m.file) : []);
  A.matFile = id => A.builtin('mats', id);
  /** Textura de un tipo de terreno: la subida en Admin o la de fábrica. */
  A.terrain = id => A.src('ter:' + id) || A.builtin('terrain', id);
  const legSuffix = (shape, visual) => (shape === 'mecha' && visual && visual !== 'bipedo' && LEGS[visual] ? '-' + visual : '');

  /* ---------- figuras provisorias (200×200) ---------- */
  const BODY = {
    mecha: '<rect x="86" y="24" width="28" height="18" rx="4"/><rect x="92" y="30" width="16" height="4" class="g"/>' +
      '<path d="M66 48h68l8 26-16 34H74L58 74z"/><circle cx="100" cy="76" r="9" class="c"/>' +
      '<rect x="40" y="48" width="22" height="20" rx="4"/><rect x="138" y="48" width="22" height="20" rx="4"/>' +
      '<rect x="44" y="72" width="14" height="42" rx="3"/><rect x="142" y="72" width="14" height="42" rx="3"/>' +
      '<path d="M80 110h40l-6 14H86z"/>',
    tanque: '<rect x="22" y="122" width="156" height="36" rx="18"/>' +
      '<circle cx="44" cy="140" r="9"/><circle cx="72" cy="140" r="9"/><circle cx="100" cy="140" r="9"/><circle cx="128" cy="140" r="9"/><circle cx="156" cy="140" r="9"/>' +
      '<path d="M18 122h160l8-16-24-14H36L18 106z"/><path d="M64 92h58l10-14-10-14H70L56 78z"/><rect x="88" y="70" width="18" height="4" class="g"/>' +
      '<rect x="132" y="74" width="50" height="7" rx="2"/>',
    infanteria: [62, 100, 138].map(x => `<circle cx="${x}" cy="74" r="11"/><rect x="${x - 7}" y="71" width="14" height="4" class="g"/><path d="M${x - 15} 92h30l-4 44h-22z"/><path d="M${x - 7} 136l-3 40M${x + 7} 136l3 40" class="l"/>`).join(''),
    aereo: '<path d="M100 22l14 48 62 34v16l-60-10-6 46 20 12v10l-30-6-30 6v-10l20-12-6-46-60 10v-16l62-34z"/><path d="M100 40l6 24h-12z" class="g"/>'
  };
  const LEGS = {
    bipedo: '<rect x="84" y="126" width="13" height="30" rx="2"/><rect x="103" y="126" width="13" height="30" rx="2"/><rect x="82" y="158" width="15" height="26" rx="2"/><rect x="103" y="158" width="15" height="26" rx="2"/><path d="M76 184h24v6H76zM100 184h24v6h-24z"/>',
    orugas: '<rect x="90" y="124" width="20" height="16"/><rect x="56" y="140" width="88" height="44" rx="22"/><circle cx="78" cy="162" r="9"/><circle cx="100" cy="162" r="9"/><circle cx="122" cy="162" r="9"/>',
    multipata: '<path d="M86 122L56 148L40 188M114 122L144 148L160 188M92 124L76 158L70 190M108 124L124 158L130 190" class="l"/>',
    flotante: '<path d="M82 126h36l20 24H62z"/><ellipse cx="100" cy="166" rx="36" ry="6" class="g"/><ellipse cx="100" cy="180" rx="22" ry="4" class="g"/>'
  };
  /** Figura genérica de un tipo: arte de fábrica si existe, si no el dibujo provisorio. */
  A.placeholder = function (shape, visual) {
    const b = A.builtin('units', 'type-' + shape + legSuffix(shape, visual)) || A.builtin('units', 'type-' + shape);
    return b ? A.img(b, '', 'art-img') : A.drawn(shape, visual);
  };
  A.drawn = function (shape, visual) {
    const body = BODY[shape] || BODY.mecha;
    const legs = shape === 'mecha' ? (LEGS[visual] || LEGS.bipedo) : '';
    return `<svg class="ph-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><ellipse cx="100" cy="194" rx="62" ry="5" class="b"/>${legs}${body}</svg>`;
  };
  /** Imagen de una unidad en el hangar: subida en Admin > arte de fábrica del chasis > figura del tipo. */
  A.unit = function (r, alt) {
    const ch = r.ch; if (!ch) return '';
    const src = A.src('ch:' + ch.id) || A.src('type:' + ch.typeId);
    if (src) return A.img(src, alt, 'art-img');
    const shape = r.type ? r.type.shape : 'mecha';
    const b = A.builtin('units', ch.id + legSuffix(shape, r.visual)) || A.builtin('units', ch.id);
    return b ? A.img(b, alt, 'art-img') : A.placeholder(shape, r.visual);
  };
  /** Miniatura de la mesa: foto subida > ficha cenital de fábrica > imagen del hangar (o null para el glifo). */
  A.token = ch => (ch ? (A.src('tok:' + ch.id) || A.builtin('tokens', ch.id) || A.src('ch:' + ch.id) || A.src('type:' + ch.typeId)) : null);
  A.catIcon = m => (m.weapon ? (m.weapon.melee ? 'blade' : 'crosshair') : ({ sistema: 'chip', blindaje: 'shield', soporte: 'antenna' }[m.cat] || 'chip'));
  A.modIcon = function (m, cls) {
    const src = A.src('mod:' + m.id) || A.builtin('modules', m.id);
    return src ? A.img(src, '', 'mod-img ' + (cls || '')) : A.icon(A.catIcon(m), 'c-' + m.cat + ' ' + (cls || ''));
  };

  /* ---------- carga y reducción de imágenes ---------- */
  const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('img')); im.src = src; });
  const asDataURL = file => new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result || '')); rd.onerror = () => rej(rd.error); rd.readAsDataURL(file); });
  async function shrink(src, max, q) {
    const im = await load(src);
    const s = Math.min(1, max / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
    const w = Math.max(1, Math.round((im.naturalWidth || 1) * s)), h = Math.max(1, Math.round((im.naturalHeight || 1) * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(im, 0, 0, w, h);
    let out = c.toDataURL('image/webp', q);
    if (!out.startsWith('data:image/webp')) out = c.toDataURL(q >= 1 ? 'image/png' : 'image/jpeg', Math.min(q, 0.92));
    return out;
  }
  /**
   * Lee un archivo de imagen. SVG se guarda tal cual (máx. 150 KB); las demás se reducen.
   * @param {File} file
   * @param {{max:number, budget:number}} o  lado máximo en px y tamaño máximo en caracteres
   */
  A.read = async function (file, o) {
    o = Object.assign({ max: 512, budget: 190000 }, o || {});
    if (!file) throw new Error('Elegí un archivo.');
    const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
    if (!isSvg && !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error('Usá un archivo SVG, PNG, JPG o WebP.');
    if (isSvg) {
      if (file.size > 150 * 1024) throw new Error(`El SVG pesa ${Math.round(file.size / 1024)} KB; el máximo es 150 KB.`);
      const d = await asDataURL(file);
      return { src: d.replace(/^data:[^;,]*/, 'data:image/svg+xml'), name: file.name };
    }
    const raw = await asDataURL(file);
    let max = o.max, q = 0.86, out = await shrink(raw, max, q);
    while (out.length > o.budget && (q > 0.5 || max > 256)) { if (q > 0.5) q -= 0.12; else max = Math.round(max * 0.8); out = await shrink(raw, max, q); }
    if (out.length > o.budget) throw new Error('La imagen es demasiado pesada aun reducida. Probá con otra.');
    return { src: out, name: file.name };
  };

  /* ---------- tapete: imagen grande, guardada solo en este navegador (IndexedDB) ---------- */
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try { const rq = indexedDB.open('raul-hangar', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('kv'); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); }
      catch (e) { res(null); }
    });
    return dbp;
  }
  A.kv = {
    async get(k) { const db = await idb(); if (!db) return null; return new Promise(res => { try { const rq = db.transaction('kv').objectStore('kv').get(k); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); } catch (e) { res(null); } }); },
    async set(k, v) { const db = await idb(); if (!db) return false; return new Promise(res => { try { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (e) { res(false); } }); },
    async del(k) { const db = await idb(); if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch (e) { /* nada */ } }
  };
  A.readMat = async function (file) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Usá una imagen (JPG, PNG o WebP).');
    const raw = await asDataURL(file);
    return { src: file.type === 'image/svg+xml' ? raw : await shrink(raw, 2400, 0.85), name: file.name };
  };
})(window.Raul = window.Raul || {});
