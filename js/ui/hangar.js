/* Hangar: la unidad se arma tocando sus ranuras. Cada ranura abre un selector para instalar,
   cambiar o quitar módulos. Las opciones (locomoción, estructura…) van en la ficha. */
(function (R) {
  'use strict';
  const { $, esc, clone, uid, byId, num, clamp, fmt, sv, sgn, domId } = R.util;
  const st = R.state, S = st.S, C = R.C, rules = R.rules, art = R.art;
  const H = R.hangar = {};
  let fresh = null;

  function cur() { const b = byId(S.builds, S.ui.sel) || S.builds[0] || null; if (b) S.ui.sel = b.id; return b; }
  H.curBuild = cur;
  function nextName() { const used = new Set(S.builds.map(b => b.name)); return C.CALLSIGNS.find(n => !used.has(n)) || ('Unidad ' + (S.builds.length + 1)); }
  const changed = b => R.sync.buildChanged(b.id);

  /** Reparte opciones y módulos en las ranuras del chasis. */
  function slotModel(r) {
    const N = Math.max(0, Math.round(num(r.ch.slots)));
    const cells = [];
    r.opts.forEach(o => { for (let j = 0; j < Math.round(num(o.choice.slots)); j++) cells.push({ kind: 'opt', o }); });
    r.mods.forEach(e => { if (e.missing) return; const k = Math.round(e.slots); for (let j = 0; j < k; j++) cells.push({ kind: j ? 'link' : 'mod', e }); });
    while (cells.length < N) cells.push({ kind: 'empty' });
    cells.forEach((c, i) => { c.i = i; c.over = i >= N; });
    return { cells, upgrades: r.mods.filter(e => !e.missing && Math.round(e.slots) <= 0), missing: r.mods.filter(e => e.missing) };
  }
  function slotSub(m, cls) {
    const u = st.unit();
    if (m.weapon) return m.weapon.melee ? `CaC · ${fmt(sv(m.weapon.damage, cls))} daño` : `${fmt(m.weapon.range)}${u} · ${fmt(sv(m.weapon.damage, cls))} daño`;
    const p = rules.effParts(Object.assign({}, m, { slots: 0, tons: 0 }), cls);
    return p.slice(0, 2).join(' · ') || C.CAT1[m.cat];
  }

  /* ---------- render ---------- */
  H.render = function () {
    const root = $('#view-hangar');
    const b = cur();
    if (!b) {
      root.innerHTML = `<div class="hg">${unitsPanel()}<section class="panel hg-bay" data-frame="octagon"><div class="empty"><h2>Hangar vacío</h2><p>Creá tu primera unidad o cargá las de ejemplo.</p><div class="row"><button type="button" class="btn primary" data-act="new">${art.icon('plus')}Nueva unidad</button><button type="button" class="btn" data-act="loadEx">Cargar ejemplos</button></div></div></section></div>`;
      return;
    }
    const r = rules.compute(b);
    root.innerHTML = `<div class="hg">${unitsPanel()}${bayPanel(r)}${r.ch ? sheetPanel(r) : ''}</div>`;
    fresh = null;
  };

  function unitRow(b, act) {
    const r = rules.compute(b); const on = b.id === S.ui.sel;
    return `<li><button type="button" data-act="${act}" data-id="${esc(b.id)}" id="${esc(domId(act, b.id))}" aria-current="${on}"><span class="dot ${r.valid ? 'ok' : 'bad'}" aria-hidden="true"></span><b>${esc(b.name)}</b><small>${r.ch ? esc(r.ch.name) : 'Sin chasis'}${r.valid ? '' : ' · revisar'}</small></button></li>`;
  }
  function unitsPanel() {
    return `<aside class="panel hg-units" data-frame="octagon" aria-labelledby="units-h">
      <div class="ph"><h2 id="units-h">Unidades</h2><span class="meta">${S.builds.length}</span></div>
      <ul class="ulist scroll">${S.builds.map(b => unitRow(b, 'sel')).join('')}</ul>
      <div class="pfoot"><button type="button" class="btn primary wide" data-act="new">${art.icon('plus')}Nueva unidad</button></div>
    </aside>`;
  }
  function chassisOptions(b) {
    const grp = S.cat.types.map(t => {
      const xs = S.cat.chassis.filter(c => c.typeId === t.id);
      return xs.length ? `<optgroup label="${esc(t.name)}">${xs.map(c => `<option value="${esc(c.id)}" ${c.id === b.chassisId ? 'selected' : ''}>${esc(c.name)} · ${esc((st.classOf(c.classId) || {}).name || '')}</option>`).join('')}</optgroup>` : '';
    }).join('');
    return (byId(S.cat.chassis, b.chassisId) ? '' : '<option value="" selected>Elegí un chasis</option>') + grp;
  }
  function bayPanel(r) {
    const b = r.b;
    const top = `<div class="bay-top">
      <button type="button" class="iconbtn uswitch" data-act="units" aria-label="Cambiar de unidad">${art.icon('list')}</button>
      <div class="bay-id">
        <input type="text" id="bay-name" class="bay-name" data-input="name" value="${esc(b.name)}" maxlength="32" spellcheck="false" autocomplete="off" aria-label="Nombre de la unidad">
        <select id="bay-chassis" class="bay-ch" data-change="chassis" aria-label="Chasis">${chassisOptions(b)}</select>
      </div>
      <span class="state ${r.valid ? 'ok' : 'bad'}">${r.valid ? 'Lista' : 'Revisar'}</span>
      <button type="button" class="iconbtn" id="bay-menu" data-act="menu" aria-haspopup="dialog" aria-label="Más acciones">${art.icon('dots')}</button>
    </div>`;
    if (!r.ch) return `<section class="panel hg-bay" data-frame="octagon" aria-label="Unidad">${top}<div class="empty"><p>El chasis de esta unidad ya no existe. Elegí otro arriba.</p></div></section>`;
    const ch = r.ch, sm = slotModel(r);
    const half = Math.ceil(sm.cells.length / 2);
    const upgAvail = S.cat.modules.some(m => m.slots <= 0 && (!m.types.length || m.types.includes(ch.typeId)));
    const upgN = sm.upgrades.length + sm.missing.length;
    const upg = (upgAvail || upgN) ? `<button type="button" class="slot upg ${sm.missing.length ? 'bad' : ''}" id="slot-upg" data-act="upg" aria-label="Mejoras sin ranura: ${upgN} instaladas">${art.icon('stack', 'c-blindaje')}<span class="slot-t"><b>Mejoras${upgN ? ' · ' + upgN : ''}</b><small>${upgN ? esc(sm.upgrades.map(e => e.m.name).concat(sm.missing.map(() => 'borrado')).join(', ')) : 'Sin ranura'}</small></span></button>` : '';
    const N = ch.slots;
    const segs = Array.from({ length: Math.min(Math.max(N, r.slotsUsed), 24) }, (_, i) => `<i class="${i < r.slotsUsed ? (i < N ? 'on' : 'over') : ''}"></i>`).join('');
    const tp = ch.tons > 0 ? clamp(r.tonsUsed / ch.tons * 100, 0, 100) : (r.tonsUsed > 0 ? 100 : 0);
    const sOver = r.slotsUsed > N, tOver = r.tonsUsed > ch.tons + 1e-9;
    return `<section class="panel hg-bay" data-frame="octagon" aria-label="Unidad ${esc(b.name)}">
      ${top}
      <div class="rig" role="group" aria-label="Ranuras">
        <div class="slot-col l">${sm.cells.slice(0, half).map(c => slotCard(c, ch.classId)).join('')}</div>
        <figure class="art">${art.unit(r, b.name)}</figure>
        <div class="slot-col r">${sm.cells.slice(half).map(c => slotCard(c, ch.classId)).join('')}${upg}</div>
      </div>
      <div class="caps">
        <div class="cap ${sOver ? 'over' : ''}"><div class="cap-top"><span class="lbl">Ranuras</span><span class="v">${fmt(r.slotsUsed)}<small> / ${fmt(N)}</small></span></div><div class="segs" aria-hidden="true">${segs || '<i></i>'}</div></div>
        <div class="cap ${tOver ? 'over' : ''}"><div class="cap-top"><span class="lbl">Tonelaje</span><span class="v">${fmt(r.tonsUsed)}<small> / ${fmt(ch.tons)} t</small></span></div><div class="meter ${tOver ? 'over' : ''}" aria-hidden="true"><i style="width:${tp.toFixed(1)}%"></i></div></div>
      </div>
      ${r.issues.length ? `<p class="issues">${esc(r.issues.join(' · '))}</p>` : ''}
    </section>`;
  }
  function slotCard(c, cls) {
    const n = c.i + 1, ov = c.over ? ' over' : '';
    if (c.kind === 'empty') return `<button type="button" class="slot empty${ov}" id="slot-${c.i}" data-act="slot" data-i="${c.i}" aria-label="Ranura ${n} libre. Instalar módulo">${art.icon('plus')}<span class="slot-t"><b>Libre</b><small>Ranura ${n}</small></span></button>`;
    if (c.kind === 'opt') { const g = c.o.g, o = c.o.choice; return `<button type="button" class="slot locked${ov}" id="slot-${c.i}" data-act="optFocus" data-g="${esc(g.id)}" aria-label="Ranura ${n}: ${esc(o.name)}, ocupada por ${esc(g.name)}. Cambiar opción">${art.icon('lock')}<span class="slot-t"><b>${esc(o.name)}</b><small>${esc(g.name)}</small></span></button>`; }
    const e = c.e, m = e.m, bad = e.problems.length ? ' bad' : '';
    if (c.kind === 'link') return `<button type="button" class="slot link${ov}${bad}" id="slot-${c.i}" data-act="slot" data-i="${c.i}" data-idx="${e.idx}" aria-label="Ranura ${n}: continuación de ${esc(m.name)}">${art.icon('link')}<span class="slot-t"><b>${esc(m.name)}</b><small>Ocupa 2 ranuras</small></span></button>`;
    return `<button type="button" class="slot${ov}${bad}${fresh === e.idx ? ' fresh' : ''}" id="slot-${c.i}" data-act="slot" data-i="${c.i}" data-idx="${e.idx}" aria-label="Ranura ${n}: ${esc(m.name)}. Cambiar o quitar">${art.modIcon(m)}<span class="slot-t"><b>${esc(m.name)}</b><small>${esc(slotSub(m, cls))}</small></span></button>`;
  }
  function sheetPanel(r) {
    const tab = S.ui.sheetTab || 'stats';
    const tabs = [['stats', 'Atributos'], ['opts', 'Opciones'], ['arms', 'Armas']];
    const pane = (k, title, html) => `<div class="pane ${tab === k ? 'on' : ''}" id="pane-${k}" role="tabpanel" aria-labelledby="tab-${k}"><h3 class="pane-h lbl">${title}</h3>${html}</div>`;
    return `<section class="panel hg-sheet" data-frame="octagon" aria-label="Ficha de ${esc(r.b.name)}">
      <div class="tabs3" role="tablist" aria-label="Ficha">${tabs.map(([k, n]) => `<button type="button" role="tab" id="tab-${k}" aria-controls="pane-${k}" aria-selected="${tab === k}" tabindex="${tab === k ? 0 : -1}" data-act="stab" data-t="${k}">${n}</button>`).join('')}</div>
      <div class="scroll">${pane('stats', 'Atributos', statsHTML(r))}${pane('opts', 'Opciones', optsHTML(r))}${pane('arms', 'Armamento', armsHTML(r))}</div>
    </section>`;
  }
  function statsHTML(r) {
    const u = st.unit();
    return `<ul class="stats">${S.cat.stats.map(s => {
      const v = num(r.stats[s.id]), bv = num(r.base[s.id]), d = v - bv, mx = Math.max(num(s.max, 10), v, bv, 1);
      const dir = d > 0 ? 'up' : d < 0 ? 'down' : '';
      return `<li><span>${esc(s.name)}</span><span class="v">${esc(fmt(v))}${s.dist ? esc(u) : ''}</span><span class="d ${dir}">${d ? `${esc(sgn(d))}<span class="sr-only"> sobre la base de ${esc(fmt(bv))}</span>` : ''}</span><span class="meter ${dir}" aria-hidden="true"><i style="width:${(v / mx * 100).toFixed(1)}%"></i><b style="left:calc(${(bv / mx * 100).toFixed(1)}% - 1px)"></b></span></li>`;
    }).join('')}</ul>`;
  }
  function optsHTML(r) {
    const b = r.b, groups = st.groupsFor(r.ch.typeId);
    if (!groups.length) return '<p class="muted">Este tipo de unidad no tiene opciones.</p>';
    return groups.map(g => {
      const curC = (byId(g.choices, b.options[g.id]) || g.choices[0] || {}).id;
      const id = domId('opt', g.id);
      return `<div class="ofield"><label for="${esc(id)}">${esc(g.name)}</label><select id="${esc(id)}" data-change="opt" data-g="${esc(g.id)}">${g.choices.map(c => { const p = rules.effParts(c, r.ch.classId); return `<option value="${esc(c.id)}" ${c.id === curC ? 'selected' : ''}>${esc(c.name)}${p.length ? ' (' + esc(p.join(', ')) + ')' : ''}</option>`; }).join('')}</select></div>`;
    }).join('');
  }
  function armsHTML(r) {
    const u = st.unit();
    return (r.weapons.length
      ? `<ul class="wlist">${r.weapons.map(w => `<li><span>${esc(w.name)}</span><span class="num">${w.melee ? 'CaC' : esc(fmt(w.range) + u)} · ${esc(fmt(w.damage))} daño</span></li>`).join('')}</ul>`
      : '<p class="muted">Sin armas. Tocá una ranura libre para sumar una.</p>')
      + (r.traits.length ? `<div class="traits" style="margin-top:var(--s3)">${r.traits.map(t => `<span class="trait">${esc(t)}</span>`).join('')}</div>` : '')
      + (r.ch.desc ? `<p class="desc">${esc(r.ch.desc)}</p>` : '');
  }

  /* ---------- hojas ---------- */
  R.sheets.picker = function (sp) {
    const b = cur(); if (!b) return '';
    const r = rules.compute(b), ch = r.ch; if (!ch) return '';
    const upg = sp.mode === 'upg';
    const curM = sp.idx != null ? byId(S.cat.modules, b.modules[sp.idx]) : null;
    const pool = S.cat.modules.filter(m => (!m.types.length || m.types.includes(ch.typeId)) && (upg ? m.slots <= 0 : m.slots > 0));
    const cats = C.CATS.filter(c => pool.some(m => m.cat === c.id));
    const filt = cats.some(c => c.id === sp.f) ? sp.f : 'todos';
    const repl = curM ? { s: num(curM.slots), t: sv(curM.tons, ch.classId) } : { s: 0, t: 0 };
    const slotsLeft = ch.slots - r.slotsUsed + repl.s, tonsLeft = ch.tons - r.tonsUsed + repl.t;
    const items = pool.filter(m => filt === 'todos' || m.cat === filt).map(m => {
      const clsOk = !m.classes.length || m.classes.includes(ch.classId);
      const same = curM && curM.id === m.id;
      const uniq = m.unique && b.modules.includes(m.id) && !same;
      const t = sv(m.tons, ch.classId);
      const tag = same ? 'Instalado' : !clsOk ? 'Solo ' + m.classes.map(c => (st.classOf(c) || { name: c }).name).join(', ') : uniq ? 'Ya instalado' : (m.slots > slotsLeft || t > tonsLeft + 1e-9) ? 'Excede capacidad' : '';
      return `<li><button type="button" class="pk-item" data-act="pick" data-m="${esc(m.id)}" ${(!clsOk || uniq || same) ? 'disabled' : ''}>${art.modIcon(m)}<b>${esc(m.name)}</b><small>${esc(rules.effParts(m, ch.classId).join(' · ') || C.CAT1[m.cat])}</small>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</button></li>`;
    }).join('');
    let body = '';
    if (curM && !upg) body += `<div class="pk-cur">${art.modIcon(curM)}<span><span class="lbl">Instalado</span><br><b>${esc(curM.name)}</b></span><button type="button" class="btn danger sm" data-act="pickRemove">${art.icon('trash')}Quitar</button></div><p class="lbl">Cambiar por</p>`;
    if (upg) {
      const sm = slotModel(r);
      body += sm.upgrades.length || sm.missing.length
        ? `<ul class="pk-list">${sm.upgrades.map(e => `<li class="pk-cur">${art.modIcon(e.m)}<span><b>${esc(e.m.name)}</b><br><small class="muted">${esc(rules.effParts(e.m, ch.classId).join(' · '))}</small></span><button type="button" class="btn danger sm" data-act="upgRemove" data-idx="${e.idx}" aria-label="Quitar ${esc(e.m.name)}">${art.icon('trash')}Quitar</button></li>`).join('')}${sm.missing.map(e => `<li class="pk-cur"><span><b class="t-bad">Módulo borrado del catálogo</b></span><button type="button" class="btn danger sm" data-act="upgRemove" data-idx="${e.idx}">${art.icon('trash')}Quitar</button></li>`).join('')}</ul><p class="lbl">Agregar</p>`
        : '<p class="muted">Las mejoras no usan ranuras: solo suman tonelaje.</p>';
    }
    if (cats.length > 1) body += `<fieldset class="seg wrap"><legend class="sr-only">Filtrar</legend>${[{ id: 'todos', name: 'Todo' }].concat(cats).map(c => `<label><input type="radio" name="pkf" id="pkf-${c.id}" value="${c.id}" data-change="pkFilter" ${filt === c.id ? 'checked' : ''}><span class="opt">${c.name}</span></label>`).join('')}</fieldset>`;
    body += `<ul class="pk-list">${items || '<li class="muted">No hay módulos de este tipo para esta unidad.</li>'}</ul>`;
    const title = upg ? 'Mejoras' : curM ? `Ranura ${sp.i + 1}` : `Ranura ${sp.i + 1} libre`;
    return R.app.sheetHead(title, `${esc(b.name)} · quedan ${fmt(slotsLeft - repl.s)} ranuras y ${fmt(tonsLeft - repl.t)} t`) + `<div class="scroll">${body}</div>`;
  };
  R.sheets.units = function () {
    return R.app.sheetHead('Unidades', `${S.builds.length} en el hangar`) + `<div class="scroll"><ul class="ulist">${S.builds.map(b => unitRow(b, 'selSheet')).join('')}</ul></div><div class="sheet-foot"><button type="button" class="btn primary wide" data-act="new">${art.icon('plus')}Nueva unidad</button></div>`;
  };
  R.sheets.menu = function () {
    const b = cur(); if (!b) return '';
    const confirm = S.ui.confirm === 'delBuild';
    return R.app.sheetHead(b.name, 'Acciones') + `<div class="scroll"><div class="menu-list">
      <button type="button" class="btn" data-act="toMesa">${art.icon('mesa')}Llevar a la mesa</button>
      <button type="button" class="btn" data-act="dup">${art.icon('layers')}Duplicar</button>
      ${confirm ? `<p class="confirm" role="alert">¿Borrar ${esc(b.name)}? No se puede deshacer.</p><div class="row"><button type="button" class="btn danger" data-act="delOk">Sí, borrar</button><button type="button" class="btn" data-act="cancelDel">No</button></div>` : `<button type="button" class="btn danger" data-act="del">${art.icon('trash')}Borrar unidad</button>`}
    </div></div>`;
  };
  R.sheets.newUnit = function (sp) {
    const types = S.cat.types.filter(t => S.cat.chassis.some(c => c.typeId === t.id));
    if (!types.some(t => t.id === sp.typeId)) sp.typeId = types[0] ? types[0].id : null;
    const chs = S.cat.chassis.filter(c => c.typeId === sp.typeId);
    if (!chs.some(c => c.id === sp.chassisId)) sp.chassisId = chs[0] ? chs[0].id : null;
    if (!types.length) return R.app.sheetHead('Nueva unidad') + '<div class="scroll"><p>No hay chasis en el catálogo. Creá uno en Admin › Chasis.</p></div>';
    return R.app.sheetHead('Nueva unidad') + `<div class="scroll">
      <div class="field"><label class="lbl" for="nu-name">Nombre</label><input type="text" id="nu-name" data-input="nuName" maxlength="32" value="${esc(sp.name)}" autocomplete="off" spellcheck="false"></div>
      <fieldset class="seg wrap"><legend class="lbl" style="margin-bottom:6px">Tipo</legend>${types.map(t => `<label><input type="radio" name="nu-type" id="${esc(domId('nt', t.id))}" value="${esc(t.id)}" data-change="nuType" ${t.id === sp.typeId ? 'checked' : ''}><span class="opt">${esc(t.name)}</span></label>`).join('')}</fieldset>
      <fieldset><legend class="lbl" style="margin-bottom:6px">Chasis</legend><div class="ch-grid">${chs.map(c => { const r = rules.compute({ chassisId: c.id, options: {}, modules: [] }); return `<label class="chc"><input type="radio" name="nu-ch" id="${esc(domId('nc', c.id))}" value="${esc(c.id)}" data-change="nuCh" ${c.id === sp.chassisId ? 'checked' : ''}><span class="chc-in">${art.unit(r, '')}<b>${esc(c.name)}</b><small>${esc((st.classOf(c.classId) || {}).name || '')} · ${esc(fmt(c.slots))} ran. · ${esc(fmt(c.tons))} t</small></span></label>`; }).join('')}</div></fieldset>
    </div><div class="sheet-foot"><button type="button" class="btn" data-act="closeSheet">Cancelar</button><button type="button" class="btn primary" data-act="nuCreate" ${sp.chassisId ? '' : 'disabled'}>Crear unidad</button></div>`;
  };

  /* ---------- acciones ---------- */
  function summary(b, prefix) {
    const r = rules.compute(b);
    if (!r.ch) return prefix;
    return `${prefix} Ranuras ${fmt(r.slotsUsed)} de ${fmt(r.ch.slots)}, tonelaje ${fmt(r.tonsUsed)} de ${fmt(r.ch.tons)}.${r.valid ? '' : ' A revisar: ' + r.issues[0]}`;
  }
  Object.assign(R.actions, {
    sel: el => { S.ui.sel = el.dataset.id; R.fx.bleep('tap'); R.app.render(); },
    selSheet: el => { S.ui.sel = el.dataset.id; R.app.closeSheet(false); R.app.render(); const n = $('#bay-name'); if (n) n.focus(); },
    units: el => R.app.openSheet({ kind: 'units' }, el),
    menu: el => { S.ui.confirm = null; R.app.openSheet({ kind: 'menu' }, el); },
    new: el => { R.app.openSheet({ kind: 'newUnit', typeId: null, chassisId: null, name: nextName() }, el, true); },
    nuCreate: () => {
      const sp = S.ui.sheet; if (!sp || !sp.chassisId) return;
      const b = st.normBuild({ id: uid('u'), name: (sp.name || '').trim() || nextName(), chassisId: sp.chassisId, options: {}, modules: [], notes: '', order: Date.now() });
      S.builds.push(b); S.ui.sel = b.id; changed(b);
      R.app.closeSheet(false); R.app.render(); R.fx.bleep('ok');
      R.app.toast(`${b.name} entró al hangar. Tocá una ranura para armarla.`);
      const s = $('#slot-0') || $('#bay-name'); if (s) s.focus();
    },
    slot: el => R.app.openSheet({ kind: 'picker', mode: 'slot', i: num(el.dataset.i), idx: el.dataset.idx != null ? num(el.dataset.idx) : null, f: 'todos' }, el),
    upg: el => R.app.openSheet({ kind: 'picker', mode: 'upg', i: 0, idx: null, f: 'todos' }, el),
    pick: el => {
      const sp = S.ui.sheet, b = cur(); if (!sp || !b) return;
      const m = byId(S.cat.modules, el.dataset.m);
      if (sp.idx != null) b.modules[sp.idx] = el.dataset.m; else b.modules.push(el.dataset.m);
      fresh = sp.idx != null ? sp.idx : b.modules.length - 1;
      changed(b);
      if (sp.mode === 'upg') { R.app.withFocus(R.app.renderSheet); R.app.render(); }
      else { R.app.closeSheet(); R.app.render(); }
      const r = rules.compute(b);
      R.fx.bleep(r.valid ? 'ok' : 'error');
      R.app.announce(summary(b, `${m ? m.name : 'Módulo'} instalado.`));
    },
    pickRemove: () => {
      const sp = S.ui.sheet, b = cur(); if (!sp || !b || sp.idx == null) return;
      const m = byId(S.cat.modules, b.modules[sp.idx]);
      b.modules.splice(sp.idx, 1); changed(b);
      R.app.closeSheet(); R.app.render(); R.fx.bleep('remove');
      R.app.announce(summary(b, `${m ? m.name : 'Módulo'} quitado.`));
    },
    upgRemove: el => {
      const b = cur(); if (!b) return;
      const i = num(el.dataset.idx); const m = byId(S.cat.modules, b.modules[i]);
      b.modules.splice(i, 1); changed(b);
      R.app.render(); R.app.withFocus(R.app.renderSheet); R.fx.bleep('remove');
      R.app.announce(summary(b, `${m ? m.name : 'Mejora'} quitada.`));
    },
    optFocus: el => {
      S.ui.sheetTab = 'opts'; st.saveUI(); R.app.render();
      const s = document.getElementById(domId('opt', el.dataset.g)); if (s) s.focus();
    },
    stab: el => { S.ui.sheetTab = el.dataset.t; st.saveUI(); R.app.render(); const t = $('#tab-' + el.dataset.t); if (t) t.focus(); },
    dup: () => {
      const b = cur(); if (!b) return;
      const n = clone(b); n.id = uid('u'); n.name = nextName(); n.order = Date.now();
      S.builds.splice(S.builds.indexOf(b) + 1, 0, n); S.ui.sel = n.id; changed(n);
      R.app.closeSheet(false); R.app.render(); R.app.toast(`Copia creada: ${n.name}.`);
    },
    del: () => { S.ui.confirm = 'delBuild'; R.app.withFocus(R.app.renderSheet); const x = $('[data-act="delOk"]'); if (x) x.focus(); },
    cancelDel: () => { S.ui.confirm = null; R.app.renderSheet(); },
    delOk: () => {
      const b = cur(); if (!b) return;
      const i = S.builds.indexOf(b);
      S.builds.splice(i, 1);
      S.mesa.deps = S.mesa.deps.filter(d => d.buildId !== b.id); R.sync.saveMesa();
      S.ui.sel = (S.builds[i] || S.builds[i - 1] || {}).id || null; S.ui.confirm = null;
      R.sync.buildDeleted(b.id);
      R.app.closeSheet(false); R.app.render(); R.app.toast(`${b.name} salió del hangar.`);
    },
    toMesa: () => { const b = cur(); if (!b) return; R.app.closeSheet(false); R.mesa.deploy(b.id, S.ui.deploySide); R.app.go('mesa'); R.app.toast(`${b.name} desplegada en la mesa.`); },
    loadEx: () => {
      clone(R.FACTORY.builds).forEach(fb => { const i = S.builds.findIndex(b => b.id === fb.id); if (i >= 0) S.builds[i] = st.normBuild(fb); else S.builds.push(st.normBuild(fb)); R.sync.buildChanged(fb.id); });
      S.builds.sort((a, b) => num(a.order) - num(b.order));
      if (!byId(S.builds, S.ui.sel)) S.ui.sel = S.builds[0].id;
      R.app.render(); R.app.toast('Unidades de ejemplo cargadas.');
    }
  });
  Object.assign(R.changes, {
    opt: el => { const b = cur(); if (!b) return; b.options[el.dataset.g] = el.value; changed(b); R.app.render(); R.fx.bleep('tap'); R.app.announce(summary(b, 'Opción aplicada.')); },
    chassis: el => { const b = cur(); if (!b || !el.value) return; b.chassisId = el.value; changed(b); R.app.render(); R.app.announce(summary(b, 'Chasis cambiado.')); },
    pkFilter: el => { if (S.ui.sheet) { S.ui.sheet.f = el.value; R.app.withFocus(R.app.renderSheet); } },
    nuType: el => { const sp = S.ui.sheet; sp.typeId = el.value; sp.chassisId = null; R.app.withFocus(R.app.renderSheet); },
    nuCh: el => { S.ui.sheet.chassisId = el.value; R.app.withFocus(R.app.renderSheet); }
  });
  Object.assign(R.inputs, {
    name: el => {
      const b = cur(); if (!b) return;
      b.name = el.value;
      const row = $('.hg-units [aria-current="true"] b'); if (row) row.textContent = el.value || '—';
      changed(b);
    },
    nuName: el => { if (S.ui.sheet) S.ui.sheet.name = el.value; }
  });
})(window.Raul = window.Raul || {});
