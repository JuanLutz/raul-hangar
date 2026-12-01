/* Mesa de guerra: mesa completa a la vista, tapete propio, miniaturas con foto, terreno con reglas,
   planificador de movimiento por tramos con confirmación, línea de visión, rondas y daño.
   En teléfono muestra un aviso: la mesa es para tablet o compu. */
(function (R) {
  'use strict';
  const { $, esc, uid, byId, num, clamp, r2, fmt } = R.util;
  const st = R.state, S = st.S, C = R.C, rules = R.rules, art = R.art;
  const M = R.mesa = {};
  const undo = [];
  let drag = null, T = 0.6, hoverTgt = null, hoverPt = null, matSrc = null, matLoaded = false, nudgeT = 0;
  const COVR = { none: 0, light: 1, heavy: 2 };

  M.isWide = () => window.matchMedia('(min-width: 720px)').matches;
  M.isDragging = () => !!drag;
  const dims = () => { const m = S.cat.meta; return { W: clamp(num(m.tableW, 48), 6, 240), H: clamp(num(m.tableH, 36), 6, 240) }; };
  function depInfo(d) { const b = byId(S.builds, d.buildId); const r = b ? rules.compute(b) : null; const rad = r && r.ch ? Math.max(0.3, num(r.ch.base, 1) / 2) : 0.5; return { b, r, rad }; }
  const selDep = () => (S.ui.mesaKind === 'dep' ? byId(S.mesa.deps, S.ui.mesaSel) : null);
  const selTer = () => (S.ui.mesaKind === 'ter' ? byId(S.mesa.terrain, S.ui.mesaSel) : null);
  function selectMesa(kind, id) {
    if (!(kind === 'dep' && S.ui.plan && S.ui.plan.depId === id)) S.ui.plan = null;
    if (kind !== 'dep' || id !== S.ui.mesaSel) S.ui.target = null;
    S.ui.mesaKind = kind; S.ui.mesaSel = id;
  }
  const snapshot = () => JSON.stringify({ deps: S.mesa.deps, terrain: S.mesa.terrain, round: S.mesa.round });
  function pushUndo(s) { undo.push(s || snapshot()); if (undo.length > 50) undo.shift(); const b = $('#undo-btn'); if (b) b.disabled = false; }
  function limitFor(r, mode) { if (!r || !r.ch) return null; const m = S.cat.meta; return num(r.stats[mode === 'salto' ? m.jumpStat : m.moveStat]); }
  const sideOf = d => (C.SIDES[d.side] ? d.side : 'azul');
  /** Tapete activo: imagen propia (este navegador) o uno de fábrica elegido. */
  const curMat = () => matSrc || (S.mesa.matId ? art.matFile(S.mesa.matId) : null);
  const save = () => R.sync.saveMesa();

  /* ---------- geometría ---------- */
  function inPiece(t, px, py) {
    const a = num(t.rot) * Math.PI / 180, dx = px - t.x, dy = py - t.y;
    const lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a);
    const hw = t.w / 2, hh = t.h / 2;
    return t.shape === 'ellipse' ? (lx * lx) / (hw * hw) + (ly * ly) / (hh * hh) <= 1 : Math.abs(lx) <= hw && Math.abs(ly) <= hh;
  }
  function sample(a, b, step, fn) {
    const len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; fn(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, len / n); }
  }
  function legCost(a, b, mode) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (mode === 'salto') return { len, cost: len, dif: 0, imp: null };
    let extra = 0, imp = null;
    sample(a, b, 0.1, (x, y, s) => {
      let dif = false;
      S.mesa.terrain.forEach(t => { if (!inPiece(t, x, y)) return; const tt = st.terType(t.type); if (tt.impassable && !imp) imp = tt.name; if (tt.difficult) dif = true; });
      if (dif) extra += s;
    });
    return { len, cost: len + extra, dif: extra, imp };
  }
  function planInfo() {
    const p = S.ui.plan; if (!p) return null;
    const d = byId(S.mesa.deps, p.depId); if (!d) return null;
    const { r, rad, b } = depInfo(d);
    const lim = limitFor(r, p.mode);
    const pts = [{ x: d.x, y: d.y }].concat(p.pts);
    const legs = []; let total = 0, imp = null, dif = 0;
    for (let i = 0; i < pts.length - 1; i++) { const c = legCost(pts[i], pts[i + 1], p.mode); legs.push(c); total += c.cost; dif += c.dif; if (c.imp && !imp) imp = c.imp; }
    const end = pts[pts.length - 1];
    if (p.mode === 'salto') S.mesa.terrain.forEach(t => { const tt = st.terType(t.type); if (tt.impassable && inPiece(t, end.x, end.y)) imp = tt.name; });
    let overlap = null;
    S.mesa.deps.forEach(o => { if (o === d) return; const I = depInfo(o); if (Math.hypot(o.x - end.x, o.y - end.y) < rad + I.rad - 0.02) overlap = I.b ? I.b.name : 'otra unidad'; });
    return { d, r, rad, b, lim, pts, legs, total, dif, end, imp, overlap, over: lim != null && total > lim + 1e-6 };
  }
  function lineOfSight(a, b, ra, rb) {
    const A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    const skip = S.mesa.terrain.filter(t => inPiece(t, A.x, A.y) || inPiece(t, B.x, B.y));
    let blocked = null, cover = 'none';
    const better = c => { if (COVR[c] > COVR[cover]) cover = c; };
    sample(A, B, 0.1, (x, y) => {
      if (Math.hypot(x - A.x, y - A.y) < ra) return;
      S.mesa.terrain.forEach(t => {
        if (!inPiece(t, x, y)) return;
        const tt = st.terType(t.type);
        if (tt.los && !skip.includes(t) && !blocked) blocked = tt.name;
        better(tt.cover);
      });
    });
    S.mesa.terrain.forEach(t => { if (inPiece(t, B.x, B.y)) better(st.terType(t.type).cover); });
    return { blocked, cover };
  }

  /* ---------- render ---------- */
  M.render = function () {
    const root = $('#view-mesa');
    if (!M.isWide()) {
      root.innerHTML = `<section class="panel ms-note" data-frame="octagon" aria-labelledby="mn-h"><div class="scroll"><span class="lbl">Mesa de guerra</span><h2 id="mn-h">Abrila en una pantalla más grande</h2><p>La mesa está pensada para tablet o compu: necesita espacio para medir y mover con precisión. Hangar y Admin funcionan completos en el teléfono.</p><div class="row"><button type="button" class="btn primary" data-act="view" data-v="hangar">Ir al hangar</button></div></div></section>`;
      return;
    }
    const { W, H } = dims();
    root.innerHTML = `<div class="ms">
      <section class="panel" data-frame="octagon" aria-label="Mesa de ${esc(fmt(W))} por ${esc(fmt(H))}">
        <div class="tb" id="mesa-tb">${toolbar()}</div>
        <div class="board-area" id="board-area">
          <svg id="board" viewBox="-1 -1 ${W + 2} ${H + 2}" preserveAspectRatio="xMidYMid meet" tabindex="0" role="application" aria-roledescription="mesa de juego" aria-label="Mesa de ${esc(fmt(W))} por ${esc(fmt(H))}${esc(st.unit())}" aria-describedby="board-help">
            <defs><clipPath id="tableClip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
            <g id="L-static"></g><g id="L-ter"></g><g id="L-rings"></g><g id="L-plan"></g><g id="L-tok"></g><g id="L-over"></g>
          </svg>
        </div>
        <p id="board-help" class="sr-only">Elegí una unidad en el panel. Con el foco en la mesa, las flechas planifican su movimiento, Enter lo confirma y Escape lo cancela. Con un terreno elegido, las flechas lo mueven.</p>
      </section>
      <aside class="panel side" data-frame="octagon" aria-label="Panel de la mesa"><div class="scroll" id="mesa-side"></div></aside>
    </div>`;
    bindBoard($('#board'));
    calcT(); drawAll(); M.renderSide();
    if (!matLoaded) art.kv.get('mat').then(v => { matLoaded = true; matSrc = v && v.src ? v.src : null; if (matSrc && $('#board')) { drawStatic(); $('#mesa-tb').innerHTML = toolbar(); } });
  };
  function toolbar() {
    const L = S.ui.layers, { W, H } = dims();
    const lay = (k, n) => `<label class="chk"><input type="checkbox" id="lay-${k}" data-change="layer" data-l="${k}" ${L[k] ? 'checked' : ''}><span>${n}</span></label>`;
    const tprops = t => [t.impassable ? 'infranqueable' : '', t.los ? 'tapa visión' : '', t.difficult ? 'difícil' : '', t.cover !== 'none' ? C.COVER[t.cover].toLowerCase() : ''].filter(Boolean).join(' · ');
    return `<span class="round"><span class="lbl">Ronda</span><b>${S.mesa.round}</b></span>
      <button type="button" class="btn sm" data-act="newRound">${art.icon('round')}Nueva ronda</button>
      <span class="sep" aria-hidden="true"></span>
      <details class="dd"><summary class="btn sm">${art.icon('unit')}Unidad</summary><div class="dd-menu">
        <fieldset class="seg"><legend class="sr-only">Bando</legend>${Object.keys(C.SIDES).map(s => `<label><input type="radio" name="dep-side" id="ds-${s}" value="${s}" data-change="depSide" ${S.ui.deploySide === s ? 'checked' : ''}><span class="opt ${s}">${C.SIDES[s].name}</span></label>`).join('')}</fieldset>
        ${S.builds.length ? S.builds.map(b => { const r = rules.compute(b); return `<button type="button" class="dd-item" data-act="deploy" data-id="${esc(b.id)}">${esc(b.name)}<small>${esc(r.ch ? r.ch.name : 'sin chasis')}</small></button>`; }).join('') : '<p class="muted">Armá unidades en el hangar.</p>'}
      </div></details>
      <details class="dd"><summary class="btn sm">${art.icon('terrain')}Terreno</summary><div class="dd-menu">${S.cat.terrain.map(t => `<button type="button" class="dd-item" data-act="addTer" data-k="${esc(t.id)}"><span class="swatch" style="background:${esc(t.color)}"></span>${esc(t.name)}<small>${esc(tprops(t))}</small></button>`).join('')}</div></details>
      <details class="dd"><summary class="btn sm">${art.icon('image')}Tapete</summary><div class="dd-menu">
        ${art.mats().map(m => `<button type="button" class="dd-item" data-act="matPick" data-id="${esc(m.id)}" aria-pressed="${!matSrc && S.mesa.matId === m.id}">${!matSrc && S.mesa.matId === m.id ? art.icon('check') : '<span class="ico" aria-hidden="true"></span>'}${esc(m.name || m.id)}</button>`).join('')}${art.mats().length ? '<div class="dd-sep"></div>' : ''}
        <label class="btn sm file">${art.icon('upload')}${matSrc ? 'Cambiar mi imagen' : 'Subir mi imagen'}<input type="file" accept="image/*" data-change="matFile" aria-label="Imagen del tapete"></label>
        ${curMat() ? `<fieldset class="seg"><legend class="lbl" style="margin-bottom:4px">Ajuste</legend><label><input type="radio" name="mat-fit" value="slice" data-change="matFit" ${S.mesa.matFit !== 'none' ? 'checked' : ''}><span class="opt">Recortar</span></label><label><input type="radio" name="mat-fit" value="none" data-change="matFit" ${S.mesa.matFit === 'none' ? 'checked' : ''}><span class="opt">Estirar</span></label></fieldset><button type="button" class="btn sm danger" data-act="matRemove">${art.icon('trash')}Sin tapete</button>` : `<p class="muted">Foto o render del tapete. Se ajusta a ${esc(fmt(W))}×${esc(fmt(H))}${esc(st.unit())}. Tu imagen queda guardada en este navegador.</p>`}
      </div></details>
      <details class="dd"><summary class="btn sm">${art.icon('layers')}Capas</summary><div class="dd-menu">${lay('mov', 'Movimiento')}${lay('salto', 'Salto')}${lay('armas', 'Alcance de armas')}${lay('rejilla', 'Rejilla')}${lay('zonas', 'Zonas de despliegue')}</div></details>
      <span class="grow"></span>
      <button type="button" class="iconbtn" id="undo-btn" data-act="undo" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" ${undo.length ? '' : 'disabled'}>${art.icon('undo')}</button>
      ${S.ui.confirm === 'clearMesa' ? `<span class="confirm" role="alert">¿Vaciar?<button type="button" class="btn sm danger" data-act="clearMesaOk">Sí</button><button type="button" class="btn sm" data-act="cancel">No</button></span>` : `<button type="button" class="iconbtn" data-act="clearMesa" aria-label="Vaciar la mesa" title="Vaciar la mesa">${art.icon('trash')}</button>`}`;
  }
  function calcT() { const a = $('#board-area'); if (!a) return; const { W, H } = dims(); const rc = a.getBoundingClientRect(); const ppi = Math.min((rc.width || 800) / (W + 2), (rc.height || 600) / (H + 2)); T = clamp(12.5 / ppi, 0.4, 2); }
  M.resize = () => { if ($('#board')) { calcT(); drawAll(); } };
  function drawAll() { drawStatic(); drawTer(); drawRings(); drawPlan(); drawTok(); drawOver(); }

  function drawStatic() {
    const el = $('#L-static'); if (!el) return;
    const { W, H } = dims(), L = S.ui.layers, dd = clamp(num(S.cat.meta.deployDepth, 6), 0, H / 2);
    const mat = curMat();
    $('#board').classList.toggle('has-mat', !!mat);
    let g = `<rect class="felt" x="0" y="0" width="${W}" height="${H}"/>`;
    if (mat) g += `<image class="mat" href="${esc(mat)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="${S.mesa.matFit === 'none' ? 'none' : 'xMidYMid slice'}" clip-path="url(#tableClip)"/>`;
    if (L.zonas && dd > 0) g += `<rect class="zone-rojo" x="0" y="0" width="${W}" height="${dd}"/><rect class="zone-azul" x="0" y="${H - dd}" width="${W}" height="${dd}"/><text class="zone-l" x="0.4" y="${dd - 0.4}" font-size="${T * 0.8}">DESPLIEGUE HOSTIL</text><text class="zone-l" x="0.4" y="${H - dd + T * 1.1}" font-size="${T * 0.8}">DESPLIEGUE ALIADO</text>`;
    if (L.rejilla) {
      let p1 = '', p6 = '';
      for (let x = 1; x < W; x++) { if (x % 6) p1 += `M${x} 0V${H}`; else p6 += `M${x} 0V${H}`; }
      for (let y = 1; y < H; y++) { if (y % 6) p1 += `M0 ${y}H${W}`; else p6 += `M0 ${y}H${W}`; }
      g += `<path class="grid1" d="${p1}"/><path class="grid6" d="${p6}"/>`;
      for (let x = 6; x < W; x += 6) g += `<text class="gl" x="${x}" y="-0.25" font-size="${Math.min(T * 0.7, 0.7)}" text-anchor="middle">${x}</text>`;
    }
    g += `<rect class="edge" x="0" y="0" width="${W}" height="${H}"/>`;
    el.innerHTML = g;
  }
  function drawTer() {
    const el = $('#L-ter'); if (!el) return;
    el.innerHTML = S.mesa.terrain.map(t => {
      const tt = st.terType(t.type), sel = S.ui.mesaKind === 'ter' && S.ui.mesaSel === t.id;
      const src = art.terrain(tt.id);
      const hw = t.w / 2, hh = t.h / 2, cid = 'tc-' + t.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const shape = t.shape === 'ellipse' ? `<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}"/>` : `<rect x="${-hw}" y="${-hh}" width="${t.w}" height="${t.h}"/>`;
      const cls = ['ter', tt.impassable ? 'imp' : '', tt.difficult ? 'dif' : '', src ? 'img' : '', sel ? 'sel' : ''].join(' ');
      const hs = Math.max(0.45, T * 0.55);
      return `<g class="${cls}" data-ter="${esc(t.id)}" style="--tc:${esc(tt.color)}" transform="translate(${t.x} ${t.y}) rotate(${num(t.rot)})">
        ${src ? `<clipPath id="${cid}">${shape}</clipPath><image href="${esc(src)}" x="${-hw}" y="${-hh}" width="${t.w}" height="${t.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})"/>` : ''}
        ${shape.replace(/^<(\w+)/, '<$1 class="shape"')}
        ${t.h > T * 1.4 && t.w > T * 3 ? `<text x="0" y="0" font-size="${Math.min(T * 0.85, t.h * 0.4).toFixed(2)}" stroke-width="${(T * 0.18).toFixed(2)}">${esc(t.label || tt.name)}</text>` : ''}
        ${sel ? `<line class="hdl-line" x1="0" y1="${-hh}" x2="0" y2="${-hh - T * 1.6}"/><circle class="hdl rot" data-hdl="rot" cx="0" cy="${-hh - T * 1.6}" r="${hs * 0.6}"/><rect class="hdl size" data-hdl="size" x="${hw - hs / 2}" y="${hh - hs / 2}" width="${hs}" height="${hs}"/>` : ''}
      </g>`;
    }).join('');
  }
  function tokGlyph(shape) {
    switch (shape) {
      case 'tanque': return `<rect class="tok-g" x="-.48" y="-.3" width=".96" height=".62"/><line class="tok-g" x1="0" y1="-.05" x2="0" y2="-.7"/>`;
      case 'infanteria': return `<circle class="tok-g" cx="-.32" cy=".18" r=".15"/><circle class="tok-g" cx=".32" cy=".18" r=".15"/><circle class="tok-g" cx="0" cy="-.28" r=".15"/>`;
      case 'aereo': return `<path class="tok-g" d="M0 -.62 L.58 .36 L0 .14 L-.58 .36Z"/>`;
      default: return `<path class="tok-g" d="M0 -.56 L.44 -.12 L.44 .46 L0 .22 L-.44 .46 L-.44 -.12Z"/>`;
    }
  }
  function healthFrac(d, r) {
    if (!r || !r.ch) return 1;
    let tot = 0, dmg = 0;
    S.cat.stats.forEach(s => { if (!s.track) return; const mx = num(r.stats[s.id]); tot += mx; dmg += clamp(num((d.dmg || {})[s.id]), 0, mx); });
    return tot ? (tot - dmg) / tot : 1;
  }
  function drawTok() {
    const el = $('#L-tok'); if (!el) return;
    el.innerHTML = S.mesa.deps.map(d => {
      const { b, r, rad } = depInfo(d);
      const sel = S.ui.mesaKind === 'dep' && S.ui.mesaSel === d.id;
      const src = r && r.ch ? art.token(r.ch) : null;
      const cid = 'kc-' + d.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      return `<g class="tok side-${sideOf(d)} ${b && r.ch ? '' : 'gone'} ${sel ? 'sel' : ''} ${d.act ? 'act' : ''}" data-dep="${esc(d.id)}" transform="translate(${d.x} ${d.y})">
        ${sel ? `<circle class="tok-halo" r="${(rad + 0.35).toFixed(2)}"/>` : ''}
        <circle class="tok-base" r="${rad}"/>
        ${src ? `<clipPath id="${cid}"><circle r="${rad}"/></clipPath><image href="${esc(src)}" x="${-rad}" y="${-rad}" width="${rad * 2}" height="${rad * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})"/>` : `<g transform="scale(${(rad * 0.72).toFixed(3)})">${tokGlyph(r && r.type ? r.type.shape : 'mecha')}</g>`}
        <circle class="tok-ring" r="${rad}"/>
        <circle class="tok-hp" r="${(rad + 0.16).toFixed(2)}" pathLength="100" stroke-dasharray="${(healthFrac(d, r) * 100).toFixed(1)} 100" transform="rotate(-90)"/>
        <text class="tok-l" y="${(rad + T * 1.1).toFixed(2)}" font-size="${(T * 0.85).toFixed(2)}" stroke-width="${(T * 0.22).toFixed(2)}">${esc(b ? b.name : 'Unidad borrada')}</text>
      </g>`;
    }).join('');
  }
  function labelSpot(cx, cy, R0, i) {
    const { W, H } = dims();
    const base = Math.atan2(H / 2 - cy, W / 2 - cx) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.22;
    for (let k = 0; k < 30; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.12;
      const x = cx + R0 * Math.cos(a), y = cy + R0 * Math.sin(a);
      if (x > T * 3 && x < W - T * 3 && y > T * 1.2 && y < H - T * 0.4) return { x, y };
    }
    return null;
  }
  function drawRings() {
    const el = $('#L-rings'); if (!el) return;
    const d = selDep(); if (!d) { el.innerHTML = ''; return; }
    const { r, rad } = depInfo(d); if (!r || !r.ch) { el.innerHTML = ''; return; }
    const L = S.ui.layers, m = S.cat.meta, u = st.unit();
    const rings = [];
    const mv = limitFor(r, 'mov'), jp = limitFor(r, 'salto');
    if (L.mov && mv > 0) rings.push({ R: mv, cls: 'r-mov', c: '#5cf2ff', l: `${st.statShort(m.moveStat)} ${fmt(mv)}${u}`, hl: S.ui.mode !== 'salto' });
    if (L.salto && jp > 0) rings.push({ R: jp, cls: 'r-jump', c: '#eef6ff', l: `${st.statShort(m.jumpStat)} ${fmt(jp)}${u}`, hl: S.ui.mode === 'salto' });
    if (L.armas) {
      const groups = new Map();
      r.weapons.forEach(w => { const key = w.melee ? 'cac' : String(w.range); if (!groups.has(key)) groups.set(key, { R: rad + (w.melee ? num(m.meleeReach, 1) : w.range), names: [], melee: w.melee, range: w.range }); groups.get(key).names.push(w.name); });
      let wi = 0;
      Array.from(groups.values()).sort((a, b) => a.R - b.R).forEach(g => rings.push({ R: g.R, cls: g.melee ? 'r-melee' : 'r-w', c: g.melee ? '#ff5a9f' : C.WCOL[wi++ % C.WCOL.length], l: `${g.names.join(' / ')} ${g.melee ? 'CaC' : fmt(g.range) + u}` }));
    }
    el.innerHTML = rings.map((q, i) => {
      const sp = labelSpot(d.x, d.y, q.R, i);
      return `<g style="--c:${q.c}"><circle class="ring ${q.cls} ${q.hl ? 'hl' : ''}" cx="${d.x}" cy="${d.y}" r="${q.R.toFixed(2)}"/>${sp ? `<text class="ring-l" x="${sp.x.toFixed(2)}" y="${(sp.y + T * 0.3).toFixed(2)}" font-size="${(T * 0.8).toFixed(2)}" stroke-width="${(T * 0.25).toFixed(2)}">${esc(q.l)}</text>` : ''}</g>`;
    }).join('');
  }
  function tag(x, y, text, cls) {
    const w = text.length * T * 0.6 + T, h = T * 1.5, { W } = dims();
    x = clamp(x, w / 2 - 0.9, W + 0.9 - w / 2); y = Math.max(y, h / 2 - 0.9);
    return `<g class="tag ${cls || ''}"><rect x="${(x - w / 2).toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"/><text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${T.toFixed(2)}">${esc(text)}</text></g>`;
  }
  function drawPlan() {
    const el = $('#L-plan'); if (!el) return;
    const pi = planInfo(); if (!pi || pi.pts.length < 2) { el.innerHTML = ''; return; }
    const u = st.unit(), bad = pi.over || pi.imp ? 'over' : '';
    const poly = pi.pts.map(p => `${r2(p.x)},${r2(p.y)}`).join(' ');
    let g = `<polyline class="corridor ${bad}" points="${poly}" stroke-width="${(pi.rad * 2).toFixed(2)}"/><polyline class="route ${bad}" points="${poly}"/>`;
    pi.legs.forEach((l, i) => { if (pi.legs.length > 1) { const a = pi.pts[i], b = pi.pts[i + 1]; g += tag((a.x + b.x) / 2, (a.y + b.y) / 2 - T, `${fmt(l.cost)}${u}`, l.dif ? 'm' : ''); } });
    pi.pts.slice(1, -1).forEach((p, i) => { g += `<circle class="wp ${bad}" data-wp="${i}" cx="${p.x}" cy="${p.y}" r="${Math.max(0.3, T * 0.4)}"/>`; });
    const e = pi.end;
    g += `<circle class="ghost ${bad}" data-wp="${pi.pts.length - 2}" cx="${e.x}" cy="${e.y}" r="${pi.rad}"/>`;
    g += tag(e.x, e.y - pi.rad - T * 1.2, pi.lim != null ? `${fmt(pi.total)}${u} de ${fmt(pi.lim)}${u}` : `${fmt(pi.total)}${u}`, bad);
    el.innerHTML = g;
  }
  function drawOver() {
    const el = $('#L-over'); if (!el) return;
    const u = st.unit(); let o = '';
    const pi = planInfo();
    if (pi && hoverPt && !drag) {
      const a = pi.end, len = legCost(a, hoverPt, pi.d && S.ui.plan.mode).cost;
      o += `<line class="rubber" x1="${a.x}" y1="${a.y}" x2="${hoverPt.x}" y2="${hoverPt.y}"/>` + tag(hoverPt.x, hoverPt.y - T * 1.2, `+${fmt(len)}${u} = ${fmt(pi.total + len)}${u}`, pi.lim != null && pi.total + len > pi.lim ? 'over' : '');
    }
    const ms = drag && drag.kind === 'empty' && drag.moved ? drag : S.ui.measure;
    if (ms) {
      const len = Math.hypot(ms.bx - ms.ax, ms.by - ms.ay);
      if (len > 0.05) o += `<line class="measure" x1="${ms.ax}" y1="${ms.ay}" x2="${ms.bx}" y2="${ms.by}"/><circle class="mdot" cx="${ms.ax}" cy="${ms.ay}" r="${(T * 0.22).toFixed(2)}"/><circle class="mdot" cx="${ms.bx}" cy="${ms.by}" r="${(T * 0.22).toFixed(2)}"/>` + tag((ms.ax + ms.bx) / 2, (ms.ay + ms.by) / 2 - T * 1.2, `${fmt(len)}${u}`, 'm');
    }
    const sd = selDep(), tid = hoverTgt || S.ui.target, tg = tid ? byId(S.mesa.deps, tid) : null;
    if (sd && tg && tg !== sd && !(drag && drag.kind === 'unit')) {
      const A = depInfo(sd), B = depInfo(tg);
      const dx = tg.x - sd.x, dy = tg.y - sd.y, cd = Math.hypot(dx, dy) || 1, ux = dx / cd, uy = dy / cd;
      const ls = lineOfSight(sd, tg, A.rad, B.rad);
      const cls = ls.blocked ? 'blocked' : ls.cover !== 'none' ? 'cover' : 'clear';
      const x1 = sd.x + ux * A.rad, y1 = sd.y + uy * A.rad, x2 = tg.x - ux * B.rad, y2 = tg.y - uy * B.rad;
      const ed = Math.max(0, cd - A.rad - B.rad);
      o += `<line class="los ${cls}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>` + tag((x1 + x2) / 2, (y1 + y2) / 2 - T * 1.2, `${fmt(ed)}${u} · ${ls.blocked ? 'sin visión' : ls.cover !== 'none' ? C.COVER[ls.cover].toLowerCase() : 'visión libre'}`, cls);
    }
    el.innerHTML = o;
  }
  M.setHover = id => { if (hoverTgt !== id) { hoverTgt = id; drawOver(); } };

  /* ---------- interacción con la mesa ---------- */
  function bindBoard(svg) {
    if (!svg) return;
    const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const m = svg.getScreenCTM(); const q = m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; const { W, H } = dims(); return { x: clamp(q.x, 0, W), y: clamp(q.y, 0, H) }; };
    svg.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      closeDD();
      const p = pt(e);
      const hdl = e.target.closest('[data-hdl]'), wp = e.target.closest('[data-wp]'), tok = e.target.closest('[data-dep]'), ter = e.target.closest('[data-ter]');
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      S.ui.measure = null; S.ui.confirm = null; hoverPt = null;
      const planOn = !!S.ui.plan;
      let newSel = false;
      if (hdl) { const t = selTer(); if (t) drag = { kind: hdl.dataset.hdl, t, snap: snapshot(), changed: false }; }
      else if (wp && planOn) drag = { kind: 'wp', i: num(wp.dataset.wp), moved: false };
      else if (tok) {
        const d = byId(S.mesa.deps, tok.dataset.dep);
        if (d) { if (!(S.ui.mesaKind === 'dep' && S.ui.mesaSel === d.id)) { selectMesa('dep', d.id); newSel = true; } drag = { kind: 'unit', d, sx: p.x, sy: p.y, moved: false }; }
      }
      else if (ter && !planOn) { const t = byId(S.mesa.terrain, ter.dataset.ter); if (t) { selectMesa('ter', t.id); drag = { kind: 'ter', t, sx: p.x, sy: p.y, ox: t.x, oy: t.y, snap: snapshot(), changed: false }; } }
      else drag = { kind: 'empty', ax: p.x, ay: p.y, bx: p.x, by: p.y, moved: false };
      drawAll(); M.renderSide();
      if (newSel) R.fx.decipher($('#mesa-side h2'), 0.4);
      e.preventDefault();
      svg.dataset.pf = '1';
      svg.focus({ preventScroll: true });
    });
    svg.addEventListener('pointermove', e => {
      const p = pt(e);
      if (!drag) { if (S.ui.plan && e.pointerType === 'mouse') { hoverPt = p; drawOver(); } return; }
      if (drag.kind === 'unit') {
        if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 0.2) return;
        drag.moved = true;
        const d = drag.d;
        if (!S.ui.plan || S.ui.plan.depId !== d.id) S.ui.plan = { depId: d.id, pts: [], mode: S.ui.mode };
        S.ui.plan.pts = [{ x: r2(p.x), y: r2(p.y) }];
        drawPlan();
      } else if (drag.kind === 'wp') {
        if (S.ui.plan && S.ui.plan.pts[drag.i]) { S.ui.plan.pts[drag.i] = { x: r2(p.x), y: r2(p.y) }; drag.moved = true; drawPlan(); }
      } else if (drag.kind === 'ter') {
        drag.t.x = r2(drag.ox + p.x - drag.sx); drag.t.y = r2(drag.oy + p.y - drag.sy); drag.changed = true; drawTer();
      } else if (drag.kind === 'size') {
        const t = drag.t, a = num(t.rot) * Math.PI / 180, dx = p.x - t.x, dy = p.y - t.y;
        t.w = r2(Math.max(0.5, 2 * Math.abs(dx * Math.cos(a) + dy * Math.sin(a)))); t.h = r2(Math.max(0.5, 2 * Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)))); drag.changed = true; drawTer();
      } else if (drag.kind === 'rot') {
        const t = drag.t; let deg = Math.atan2(p.y - t.y, p.x - t.x) * 180 / Math.PI + 90; deg = Math.round(deg / 5) * 5; if (deg > 180) deg -= 360;
        t.rot = deg; drag.changed = true; drawTer();
      } else {
        drag.bx = p.x; drag.by = p.y;
        if (!drag.moved && Math.hypot(drag.bx - drag.ax, drag.by - drag.ay) > 0.2) drag.moved = true;
        if (drag.moved) drawOver();
      }
    });
    svg.addEventListener('pointerleave', () => { if (hoverPt) { hoverPt = null; drawOver(); } });
    const end = e => {
      if (!drag) return;
      const dr = drag; drag = null;
      if (e.type === 'pointercancel') { drawAll(); return; }
      if (dr.kind === 'unit' && dr.moved) announcePlan('Ruta planificada.');
      else if (dr.kind === 'wp' && dr.moved) announcePlan('Punto ajustado.');
      else if (['ter', 'size', 'rot'].includes(dr.kind) && dr.changed) { pushUndo(dr.snap); save(); }
      else if (dr.kind === 'empty') {
        if (dr.moved) { S.ui.measure = { ax: dr.ax, ay: dr.ay, bx: dr.bx, by: dr.by }; R.app.announce(`Medida: ${fmt(Math.hypot(dr.bx - dr.ax, dr.by - dr.ay))}${st.unit()}.`); }
        else if (S.ui.plan) { addPoint({ x: r2(dr.ax), y: r2(dr.ay) }); }
        else selectMesa(null, null);
      }
      if (R.app.pendingRender) { R.app.pendingRender = false; R.app.render(); return; }
      drawAll(); M.renderSide(); st.saveUI();
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('keydown', onKey);
  }
  function addPoint(p) {
    const pl = S.ui.plan; if (!pl) return;
    if (pl.mode === 'salto') pl.pts = [p]; else pl.pts.push(p);
    announcePlan('Tramo agregado.');
  }
  function announcePlan(prefix) {
    const pi = planInfo(); if (!pi) return;
    const u = st.unit();
    R.app.announce(`${prefix} ${pi.legs.length} tramos, ${fmt(pi.total)}${u}${pi.lim != null ? ` de ${fmt(pi.lim)}${u}` : ''}.${pi.over ? ' Excede el movimiento.' : ''}${pi.imp ? ` Atraviesa ${pi.imp}.` : ''} Enter para confirmar.`);
  }
  function onKey(e) {
    delete e.currentTarget.dataset.pf;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const k = dirs[e.key];
    const d = selDep(), t = selTer();
    if (e.key === 'Enter' && S.ui.plan) { e.preventDefault(); R.actions.planOk(); return; }
    if (e.key === 'Backspace' && S.ui.plan) { e.preventDefault(); R.actions.planBack(); return; }
    if (e.key === 'Delete' && (d || t)) { e.preventDefault(); if (d) R.actions.rmDep(); else R.actions.delTer(); return; }
    if (!k || (!d && !t)) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 0.5, { W, H } = dims();
    if (d) {
      if (!S.ui.plan || S.ui.plan.depId !== d.id) S.ui.plan = { depId: d.id, pts: [], mode: S.ui.mode };
      const pl = S.ui.plan; const last = pl.pts.length ? pl.pts[pl.pts.length - 1] : { x: d.x, y: d.y };
      const np = { x: r2(clamp(last.x + k[0] * step, 0, W)), y: r2(clamp(last.y + k[1] * step, 0, H)) };
      if (pl.pts.length) pl.pts[pl.pts.length - 1] = np; else pl.pts.push(np);
      drawPlan(); M.renderSide();
      clearTimeout(nudgeT); nudgeT = setTimeout(() => announcePlan(''), 400);
    } else {
      if (Date.now() - (onKey.last || 0) > 1500) pushUndo();
      onKey.last = Date.now();
      t.x = r2(t.x + k[0] * step); t.y = r2(t.y + k[1] * step); save(); drawTer();
    }
  }

  /* ---------- panel lateral ---------- */
  M.renderSide = function () {
    const el = $('#mesa-side'); if (!el) return;
    const f = R.app.captureFocus();
    const d = selDep(), t = selTer();
    el.innerHTML = d ? unitCard(d) : t ? terCard(t) : overview();
    R.app.restoreFocus(f);
  };
  function mini(d, r) {
    const src = r && r.ch ? art.token(r.ch) : null;
    return `<span class="mini ${sideOf(d)}">${src ? art.img(src, '') : `<svg viewBox="-1 -1 2 2" aria-hidden="true">${tokGlyph(r && r.type ? r.type.shape : 'mecha')}</svg>`}</span>`;
  }
  function unitCard(d) {
    const { b, r, rad } = depInfo(d); const u = st.unit();
    if (!b || !r.ch) return `<div class="ss"><h2 class="lbl">Unidad sin datos</h2><p class="sub">${!b ? 'Se borró del hangar.' : 'Su chasis ya no existe.'}</p><div class="row"><button type="button" class="btn sm danger" data-act="rmDep">Retirar de la mesa</button></div></div>`;
    const mv = limitFor(r, 'mov'), jp = limitFor(r, 'salto');
    if (S.ui.mode === 'salto' && jp <= 0) S.ui.mode = 'mov';
    const pi = S.ui.plan && S.ui.plan.depId === d.id ? planInfo() : null;
    const side = sideOf(d);
    let plan;
    if (pi) {
      const warn = [pi.over ? `Excede el ${S.ui.plan.mode === 'salto' ? 'salto' : 'movimiento'} por ${fmt(pi.total - pi.lim)}${u}.` : '', pi.imp ? `Atraviesa ${pi.imp}, que es infranqueable.` : '', pi.overlap ? `Termina encima de ${pi.overlap}.` : ''].filter(Boolean);
      plan = `<div class="plan ${warn.length ? 'over' : ''}" aria-live="polite">
        <div class="plan-total"><span class="lbl">${S.ui.plan.mode === 'salto' ? 'Salto' : 'Recorrido'}</span><span class="v">${fmt(pi.total)}${esc(u)} <small class="muted">de ${fmt(pi.lim)}${esc(u)}</small></span></div>
        ${pi.legs.length ? `<p class="plan-legs">${pi.legs.length} ${pi.legs.length === 1 ? 'tramo' : 'tramos'}: ${pi.legs.map(l => fmt(l.cost)).join(' + ')}${pi.dif ? ` · incluye +${fmt(pi.dif)}${esc(u)} por terreno difícil` : ''}</p>` : '<p class="plan-legs">Hacé clic en la mesa para marcar el destino.</p>'}
        ${warn.map(w => `<p class="plan-warn">${esc(w)}</p>`).join('')}
        <div class="row"><button type="button" class="btn primary sm" data-act="planOk" ${pi.legs.length ? '' : 'disabled'}>${art.icon('check')}Confirmar</button><button type="button" class="btn sm" data-act="planBack" ${pi.legs.length ? '' : 'disabled'}>Quitar tramo</button><button type="button" class="btn sm ghost" data-act="planCancel">Cancelar</button></div>
      </div>`;
    } else {
      plan = `<button type="button" class="btn primary wide" data-act="planStart">${art.icon('route')}Planificar movimiento</button><p class="sub">También podés arrastrar la unidad. Cada clic en la mesa suma un tramo; nada se mueve hasta que confirmes.</p>`;
    }
    const trk = S.cat.stats.filter(s => s.track);
    const others = S.mesa.deps.filter(x => x !== d).map(x => {
      const I = depInfo(x), ed = Math.max(0, Math.hypot(x.x - d.x, x.y - d.y) - rad - I.rad), ls = lineOfSight(d, x, rad, I.rad);
      const inR = ls.blocked ? 0 : r.weapons.filter(w => ed <= (w.melee ? num(S.cat.meta.meleeReach, 1) : w.range) + 1e-9).length;
      return { x, I, ed, ls, inR };
    }).sort((a, b) => a.ed - b.ed);
    return `<div class="ss">
        <div class="u-head">${mini(d, r)}<div style="min-width:0"><h2><span class="dc">${esc(b.name)}</span></h2><p class="sub">${esc(r.ch.name)} · ${esc(r.cls ? r.cls.name : '')}</p></div></div>
        <div class="row"><span class="state ${side}">${C.SIDES[side].name}</span>${d.act ? '<span class="state ok">Activada</span>' : ''}${r.valid ? '' : '<span class="state bad">Revisar</span>'}</div>
      </div>
      <div class="ss">
        <fieldset class="seg"><legend class="lbl" style="margin-bottom:6px">Modo</legend>${[['mov', 'Mover', mv], ['salto', 'Saltar', jp]].map(x => `<label><input type="radio" name="mode" id="mode-${x[0]}" value="${x[0]}" data-change="mode" ${S.ui.mode === x[0] ? 'checked' : ''} ${x[2] > 0 ? '' : 'disabled'}><span class="opt">${x[1]}<small>${esc(fmt(x[2]) + u)}</small></span></label>`).join('')}</fieldset>
        ${plan}
        ${d.lastMove ? `<p class="sub muted">Último ${d.lastMode === 'salto' ? 'salto' : 'movimiento'}: ${esc(fmt(d.lastMove) + u)}</p>` : ''}
      </div>
      <div class="ss">${trk.map(s => { const max = num(r.stats[s.id]), curV = Math.max(0, max - num(d.dmg[s.id])); return `<div class="trk"><span id="trk-${esc(s.id)}">${esc(s.name)}</span><button type="button" class="iconbtn" data-act="dmg" data-s="${esc(s.id)}" data-d="1" aria-label="Restar 1 de ${esc(s.name)}">−</button><span class="trk-v ${curV === 0 ? 'zero' : ''}" aria-live="polite">${esc(fmt(curV))}/${esc(fmt(max))}</span><button type="button" class="iconbtn" data-act="dmg" data-s="${esc(s.id)}" data-d="-1" aria-label="Sumar 1 a ${esc(s.name)}">+</button></div>`; }).join('')}
        <p class="kv">${S.cat.stats.filter(s => !s.track && s.id !== S.cat.meta.moveStat && s.id !== S.cat.meta.jumpStat).map(s => `<span><b>${esc(s.short)}</b>${esc(fmt(r.stats[s.id]))}</span>`).join('')}<span><b>BASE</b>${esc(fmt(r.ch.base) + u)}</span></p>
      </div>
      <div class="ss"><h3 class="lbl">Blancos</h3>${others.length ? `<div class="tblwrap"><table class="tbl dt"><caption class="sr-only">Distancia borde a borde, visión y armas en alcance</caption><thead><tr><th scope="col">Unidad</th><th scope="col">Dist.</th><th scope="col">Visión</th><th scope="col">Armas</th></tr></thead><tbody>${others.map(o => `<tr class="side-${sideOf(o.x)} ${S.ui.target === o.x.id ? 'on' : ''}" data-tgt="${esc(o.x.id)}" data-act="tgt" data-id="${esc(o.x.id)}" tabindex="0" aria-selected="${S.ui.target === o.x.id}"><td>${esc(o.I.b ? o.I.b.name : '—')}</td><td class="n">${esc(fmt(o.ed) + u)}</td><td class="${o.ls.blocked ? 't-bad' : o.ls.cover !== 'none' ? 't-warn' : 't-ok'}">${o.ls.blocked ? 'No' : o.ls.cover === 'heavy' ? 'Pesada' : o.ls.cover === 'light' ? 'Liviana' : 'Libre'}</td><td class="n ${o.inR ? 't-ok' : 'muted'}">${o.inR}/${r.weapons.length}</td></tr>`).join('')}</tbody></table></div>` : '<p class="sub muted">No hay otras unidades.</p>'}</div>
      <div class="ss"><div class="row">
        <button type="button" class="btn sm" data-act="toggleAct" aria-pressed="${d.act}">${d.act ? 'Liberar' : 'Marcar activada'}</button>
        <button type="button" class="btn sm" data-act="swapSide">Cambiar bando</button>
        <label class="btn sm file">${art.icon('image')}Miniatura<input type="file" accept="image/*" data-change="tokFile" data-ch="${esc(r.ch.id)}" aria-label="Foto de la miniatura de ${esc(r.ch.name)}"></label>
        ${art.has('tok:' + r.ch.id) ? `<button type="button" class="btn sm ghost" data-act="tokRemove" data-ch="${esc(r.ch.id)}">Quitar foto</button>` : ''}
        <button type="button" class="btn sm" data-act="openHangar" data-id="${esc(b.id)}">Ver en hangar</button>
        ${Object.keys(d.dmg).some(k => num(d.dmg[k])) ? '<button type="button" class="btn sm" data-act="repair">Reparar</button>' : ''}
        <button type="button" class="btn sm danger" data-act="rmDep">Retirar</button>
      </div></div>`;
  }
  function terCard(t) {
    const tt = st.terType(t.type), u = st.unit().trim();
    const props = [tt.impassable ? 'Infranqueable' : '', tt.los ? 'Tapa la visión' : '', tt.difficult ? 'Terreno difícil (×2)' : '', tt.cover !== 'none' ? C.COVER[tt.cover] : ''].filter(Boolean);
    return `<div class="ss">
        <div class="u-head"><span class="swatch" style="width:28px;height:28px;background:${esc(tt.color)}"></span><h2>${esc(t.label || tt.name)}</h2></div>
        <div class="ter-props">${props.map(p => `<span>${esc(p)}</span>`).join('') || '<span>Sin efectos</span>'}</div>
      </div>
      <div class="ss">
        <label class="field"><span class="lbl">Tipo</span><select data-change="terType">${S.cat.terrain.map(x => `<option value="${esc(x.id)}" ${x.id === t.type ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <fieldset class="seg"><legend class="lbl" style="margin-bottom:6px">Forma</legend><label><input type="radio" name="ter-shape" id="ts-rect" value="rect" data-change="terShape" ${t.shape !== 'ellipse' ? 'checked' : ''}><span class="opt">Rectángulo</span></label><label><input type="radio" name="ter-shape" id="ts-ell" value="ellipse" data-change="terShape" ${t.shape === 'ellipse' ? 'checked' : ''}><span class="opt">Elipse</span></label></fieldset>
        <div class="grid2"><label class="field"><span class="lbl">Ancho (${esc(u)})</span><input type="number" id="ter-w" data-input="terSize" data-k="w" min="0.5" step="0.5" value="${esc(t.w)}"></label><label class="field"><span class="lbl">Profundidad (${esc(u)})</span><input type="number" id="ter-h" data-input="terSize" data-k="h" min="0.5" step="0.5" value="${esc(t.h)}"></label></div>
        <label class="field"><span class="lbl">Rotación · <span id="rot-v">${esc(num(t.rot))}°</span></span><input type="range" id="ter-rot" data-input="terRot" min="-180" max="180" step="5" value="${esc(num(t.rot))}" style="accent-color:var(--holo)"></label>
        <label class="field"><span class="lbl">Etiqueta</span><input type="text" id="ter-label" data-input="terLabel" maxlength="24" value="${esc(t.label || '')}" placeholder="${esc(tt.name)}"></label>
        <div class="row"><button type="button" class="btn sm" data-act="dupTer">Duplicar</button><button type="button" class="btn sm danger" data-act="delTer">Quitar</button></div>
        <p class="sub muted">Arrastralo para moverlo; la esquina ámbar cambia el tamaño y el punto de arriba lo rota.</p>
      </div>`;
  }
  function overview() {
    const by = s => S.mesa.deps.filter(d => sideOf(d) === s);
    const list = s => by(s).map(d => { const { b, r } = depInfo(d); return `<li><button type="button" data-act="selDep" data-id="${esc(d.id)}"><span>${esc(b ? b.name : 'Unidad borrada')}${d.act ? ' · activada' : ''}</span><span class="muted">${esc(r && r.ch ? r.ch.name : '')}</span></button></li>`; }).join('');
    return `<div class="ss"><p class="sub">Elegí una unidad para ver alcances, planificar su movimiento y revisar la visión. Arrastrá sobre la mesa vacía para medir.</p></div>
      ${Object.keys(C.SIDES).map(s => `<div class="ss"><h3 class="lbl">${C.SIDES[s].name} · ${by(s).length}</h3>${by(s).length ? `<ul class="unit-list">${list(s)}</ul>` : '<p class="sub muted">Nadie desplegado. Usá “Unidad” arriba.</p>'}</div>`).join('')}
      <div class="ss"><h3 class="lbl">Referencias</h3><ul class="legend">
        <li><i style="color:var(--holo)"></i>Movimiento (desde el centro)</li>
        <li><i style="color:var(--amber);border-top-style:solid"></i>Armas (desde el borde)</li>
        <li><i style="color:var(--mint);border-top-style:solid"></i>Visión libre</li>
        <li><i style="color:var(--signal);border-top-style:dotted"></i>Sin visión / cuerpo a cuerpo</li>
      </ul></div>`;
  }

  /* ---------- operaciones ---------- */
  M.deploy = function (buildId, side) {
    const { W, H } = dims(), dd = clamp(num(S.cat.meta.deployDepth, 6), 1, H / 2);
    const same = S.mesa.deps.filter(d => d.side === side).length;
    const x = r2(clamp(4 + (same % 9) * 4.8, 1, W - 1));
    const y = r2(side === 'rojo' ? Math.min(dd / 2 + Math.floor(same / 9) * 2, H - 1) : Math.max(H - dd / 2 - Math.floor(same / 9) * 2, 1));
    pushUndo();
    const d = { id: uid('d'), buildId, side, x, y, dmg: {}, act: false };
    S.mesa.deps.push(d); selectMesa('dep', d.id); save(); st.saveUI();
  };
  M.undo = function () {
    const s = undo.pop(); if (!s) return;
    try { const o = JSON.parse(s); S.mesa.deps = o.deps; S.mesa.terrain = o.terrain; S.mesa.round = o.round || S.mesa.round; } catch (e) { return; }
    if (S.ui.mesaKind === 'dep' && !selDep()) selectMesa(null, null);
    if (S.ui.mesaKind === 'ter' && !selTer()) selectMesa(null, null);
    S.ui.plan = null; save();
    if (S.ui.view === 'mesa') R.app.render();
    R.app.announce('Deshecho.');
  };
  M.escape = function () {
    if (S.ui.plan) { S.ui.plan = null; hoverPt = null; drawAll(); M.renderSide(); R.app.announce('Movimiento cancelado.'); return true; }
    if (S.ui.measure) { S.ui.measure = null; drawOver(); return true; }
    if (S.ui.mesaKind) { selectMesa(null, null); drawAll(); M.renderSide(); return true; }
    return false;
  };
  const closeDD = () => document.querySelectorAll('#mesa-tb details[open]').forEach(x => x.removeAttribute('open'));

  Object.assign(R.actions, {
    undo: () => M.undo(),
    newRound: () => { pushUndo(); S.mesa.round++; S.mesa.deps.forEach(d => { d.act = false; }); save(); R.app.render(); R.app.toast(`Ronda ${S.mesa.round}. Todas las unidades quedan libres.`); },
    clearMesa: () => { S.ui.confirm = 'clearMesa'; $('#mesa-tb').innerHTML = toolbar(); const x = $('[data-act="clearMesaOk"]'); if (x) x.focus(); },
    clearMesaOk: () => { pushUndo(); S.mesa.deps = []; S.mesa.terrain = []; S.ui.confirm = null; selectMesa(null, null); save(); R.app.render(); R.app.toast('Mesa vacía. Podés deshacerlo.'); },
    deploy: el => { closeDD(); M.deploy(el.dataset.id, S.ui.deploySide); R.app.render(); R.fx.bleep('ok'); const b = byId(S.builds, el.dataset.id); R.app.announce(`${b ? b.name : 'Unidad'} desplegada con ${C.SIDES[S.ui.deploySide].name.toLowerCase()}.`); },
    addTer: el => {
      closeDD();
      const { W, H } = dims(), tt = st.terType(el.dataset.k), n = S.mesa.terrain.length;
      pushUndo();
      const t = { id: uid('t'), type: tt.id, shape: tt.shape, x: r2(W / 2 + (n % 4 - 1.5) * 2), y: r2(H / 2 + (n % 3 - 1) * 2), w: tt.w, h: tt.h, rot: 0, label: '' };
      S.mesa.terrain.push(t); selectMesa('ter', t.id); save(); R.app.render();
      R.app.announce(`${tt.name} agregado al centro de la mesa.`);
    },
    dupTer: () => { const t = selTer(); if (!t) return; pushUndo(); const n = Object.assign({}, t, { id: uid('t'), x: r2(t.x + 1.5), y: r2(t.y + 1.5) }); S.mesa.terrain.push(n); selectMesa('ter', n.id); save(); drawTer(); M.renderSide(); },
    delTer: () => { const t = selTer(); if (!t) return; pushUndo(); S.mesa.terrain = S.mesa.terrain.filter(x => x !== t); selectMesa(null, null); save(); drawAll(); M.renderSide(); },
    selDep: el => { selectMesa('dep', el.dataset.id); drawAll(); M.renderSide(); st.saveUI(); const s = $('#board'); if (s) s.focus({ preventScroll: true }); },
    tgt: el => { S.ui.target = S.ui.target === el.dataset.id ? null : el.dataset.id; drawOver(); M.renderSide(); },
    planStart: () => { const d = selDep(); if (!d) return; S.ui.plan = { depId: d.id, pts: [], mode: S.ui.mode }; drawAll(); M.renderSide(); const s = $('#board'); if (s) s.focus({ preventScroll: true }); R.app.announce('Planificando. Hacé clic en la mesa o usá las flechas para marcar el destino.'); },
    planBack: () => { if (!S.ui.plan) return; S.ui.plan.pts.pop(); drawAll(); M.renderSide(); announcePlan('Tramo quitado.'); },
    planCancel: () => { S.ui.plan = null; hoverPt = null; drawAll(); M.renderSide(); R.app.announce('Movimiento cancelado.'); },
    planOk: () => {
      const pi = planInfo(); if (!pi || !pi.legs.length) return;
      pushUndo();
      const d = pi.d; d.x = r2(pi.end.x); d.y = r2(pi.end.y); d.lastMove = r2(pi.total); d.lastMode = S.ui.plan.mode; d.act = true;
      S.ui.plan = null; hoverPt = null; save(); drawAll(); M.renderSide();
      R.fx.bleep(pi.over || pi.imp ? 'error' : 'ok');
      R.app.announce(`${pi.b ? pi.b.name : 'Unidad'} se movió ${fmt(pi.total)}${st.unit()}.`);
      const s = $('#board'); if (s) s.focus({ preventScroll: true });
    },
    dmg: el => { const d = selDep(); if (!d) return; const { r } = depInfo(d); const k = el.dataset.s, max = num(r && r.stats[k]); d.dmg[k] = clamp(num(d.dmg[k]) + num(el.dataset.d), 0, max); if (!d.dmg[k]) delete d.dmg[k]; save(); drawTok(); M.renderSide(); },
    repair: () => { const d = selDep(); if (!d) return; d.dmg = {}; save(); drawTok(); M.renderSide(); },
    toggleAct: () => { const d = selDep(); if (!d) return; d.act = !d.act; save(); drawTok(); M.renderSide(); },
    swapSide: () => { const d = selDep(); if (!d) return; d.side = d.side === 'rojo' ? 'azul' : 'rojo'; save(); drawTok(); M.renderSide(); },
    rmDep: () => { const d = selDep(); if (!d) return; pushUndo(); S.mesa.deps = S.mesa.deps.filter(x => x !== d); selectMesa(null, null); save(); drawAll(); M.renderSide(); R.app.announce('Unidad retirada. Podés deshacerlo.'); },
    openHangar: el => { S.ui.sel = el.dataset.id; R.app.go('hangar'); },
    tokRemove: el => { art.set('tok:' + el.dataset.ch, null); drawTok(); M.renderSide(); },
    matRemove: () => { art.kv.del('mat'); matSrc = null; S.mesa.matId = null; save(); drawStatic(); $('#mesa-tb').innerHTML = toolbar(); R.app.toast('Tapete quitado.'); },
    matPick: el => { art.kv.del('mat'); matSrc = null; S.mesa.matId = el.dataset.id; save(); drawStatic(); $('#mesa-tb').innerHTML = toolbar(); }
  });
  Object.assign(R.changes, {
    layer: el => { S.ui.layers[el.dataset.l] = el.checked; st.saveUI(); drawAll(); },
    depSide: el => { S.ui.deploySide = el.value; st.saveUI(); },
    mode: el => { S.ui.mode = el.value; if (S.ui.plan) { S.ui.plan.mode = el.value; if (el.value === 'salto' && S.ui.plan.pts.length > 1) S.ui.plan.pts = S.ui.plan.pts.slice(-1); } st.saveUI(); drawAll(); M.renderSide(); },
    terType: el => { const t = selTer(); if (!t) return; pushUndo(); t.type = el.value; save(); drawAll(); M.renderSide(); },
    terShape: el => { const t = selTer(); if (!t) return; pushUndo(); t.shape = el.value; save(); drawTer(); },
    matFit: el => { S.mesa.matFit = el.value; save(); drawStatic(); },
    matFile: async el => {
      const f = el.files && el.files[0]; if (!f) return;
      try { const v = await art.readMat(f); matSrc = v.src; matLoaded = true; S.mesa.matId = null; save(); const ok = await art.kv.set('mat', v); drawStatic(); $('#mesa-tb').innerHTML = toolbar(); R.app.toast(ok ? 'Tapete cargado.' : 'Tapete cargado solo por esta sesión: el navegador no permite guardarlo.'); }
      catch (e) { R.app.toast(e.message || 'No se pudo leer la imagen.'); }
    },
    tokFile: async el => {
      const f = el.files && el.files[0]; if (!f) return;
      try { const v = await art.read(f, { max: 320, budget: 120000 }); art.set('tok:' + el.dataset.ch, v); drawTok(); M.renderSide(); R.app.toast('Miniatura actualizada para todas las unidades de ese chasis.'); }
      catch (e) { R.app.toast(e.message || 'No se pudo leer la imagen.'); }
    }
  });
  Object.assign(R.inputs, {
    terSize: el => { const t = selTer(); if (!t) return; const v = num(el.value, 0); if (v < 0.5) return; t[el.dataset.k] = r2(v); save(); drawTer(); },
    terRot: el => { const t = selTer(); if (!t) return; t.rot = num(el.value); const o = $('#rot-v'); if (o) o.textContent = t.rot + '°'; save(); drawTer(); },
    terLabel: el => { const t = selTer(); if (!t) return; t.label = el.value; save(); drawTer(); }
  });
})(window.Raul = window.Raul || {});
