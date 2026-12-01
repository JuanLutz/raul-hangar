/* Admin: editor del catálogo. Escritorio: secciones | lista | formulario. Teléfono: sección arriba,
   lista y al tocar un ítem el formulario (con "Volver"). Todo cambio se aplica en vivo.
   Campos: data-path = ruta dentro del ítem, data-kind = cómo se lee el valor. */
(function (R) {
  'use strict';
  const { $, esc, clone, uid, byId, num, fmt, sv, getPath, setPath, domId } = R.util;
  const st = R.state, S = st.S, C = R.C, rules = R.rules, art = R.art;
  const A = R.admin = {};
  let pendingImport = null;

  const SECS = [
    { id: 'chasis', name: 'Chasis', list: () => S.cat.chassis, label: 'chasis', art: x => ['ch:' + x.id, 'tok:' + x.id] },
    { id: 'modulos', name: 'Módulos', list: () => S.cat.modules, label: 'módulo', art: x => ['mod:' + x.id] },
    { id: 'opciones', name: 'Opciones', list: () => S.cat.options, label: 'grupo de opciones', art: () => [] },
    { id: 'terreno', name: 'Terreno', list: () => S.cat.terrain, label: 'tipo de terreno', art: x => ['ter:' + x.id] },
    { id: 'atributos', name: 'Atributos' },
    { id: 'tipos', name: 'Tipos y clases' },
    { id: 'ajustes', name: 'Ajustes' },
    { id: 'datos', name: 'Datos' }
  ];
  const sec = () => SECS.find(s => s.id === S.ui.admin) || SECS[0];
  function item() {
    const s = sec(); if (!s.list) return null;
    const list = s.list(); const it = byId(list, S.ui.adminSel[s.id]) || list[0] || null;
    if (it) S.ui.adminSel[s.id] = it.id;
    return it;
  }
  const usedBy = pred => S.builds.filter(pred).length;

  /* ---------- campos ---------- */
  const fText = (label, path, v, extra) => `<label class="field"><span class="lbl">${label}</span><input type="text" data-path="${path}" data-kind="text" value="${esc(v)}" ${extra || ''}></label>`;
  const fNum = (label, path, v, step, extra) => `<label class="field"><span class="lbl">${label}</span><input type="number" inputmode="decimal" step="${step || 'any'}" data-path="${path}" data-kind="num" value="${esc(num(v))}" ${extra || ''}></label>`;
  const fArea = (label, path, v) => `<label class="field"><span class="lbl">${label}</span><textarea rows="2" data-path="${path}" data-kind="text">${esc(v)}</textarea></label>`;
  const fSel = (label, path, v, opts, extra) => `<label class="field"><span class="lbl">${label}</span><select data-path="${path}" data-kind="text" ${extra || ''}>${opts.map(o => `<option value="${esc(o.id)}" ${o.id === v ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`;
  const fList = (label, path, v) => `<label class="field"><span class="lbl">${label}</span><input type="text" data-path="${path}" data-kind="list" value="${esc((v || []).join(', '))}" placeholder="Separados por coma"></label>`;
  const fBool = (label, path, v, extra) => `<label class="check"><input type="checkbox" data-path="${path}" data-kind="bool" ${v ? 'checked' : ''} ${extra || ''}><span>${label}</span></label>`;
  function fCls(label, path, v) {
    const isMap = v && typeof v === 'object';
    const tg = `<button type="button" class="linkbtn" data-act="clsToggle" data-path="${path}">${isMap ? 'Un solo valor' : 'Por clase'}</button>`;
    if (!isMap) { const id = domId('f', path); return `<div class="field"><div class="ftop"><label class="lbl" for="${id}">${label}</label>${tg}</div><input type="number" inputmode="decimal" step="any" id="${id}" data-path="${path}" data-kind="num" value="${esc(num(v))}"></div>`; }
    return `<fieldset class="field"><div class="ftop"><legend class="lbl">${label} por clase</legend>${tg}</div><div class="clsrow">${S.cat.classes.map(c => `<label><span class="sr-only">${esc(c.name)}</span><span class="cl" aria-hidden="true">${esc(c.name.slice(0, 3))}</span><input type="number" inputmode="decimal" step="any" data-path="${path}" data-kind="cls" data-cls="${esc(c.id)}" value="${v[c.id] == null ? '' : esc(v[c.id])}" placeholder="0"></label>`).join('')}</div></fieldset>`;
  }
  const fChips = (label, path, sel, opts) => `<fieldset class="field"><legend class="lbl" style="margin-bottom:6px">${label} <span class="muted" style="text-transform:none;letter-spacing:0">· ninguno = todos</span></legend><div class="chips">${opts.map(o => `<label class="chk"><input type="checkbox" data-path="${path}" data-kind="arr" data-v="${esc(o.id)}" ${sel.includes(o.id) ? 'checked' : ''}><span>${esc(o.name)}</span></label>`).join('')}</div></fieldset>`;
  const statGrid = (path, obj, kind) => `<div class="sgrid">${S.cat.stats.map(s => { const v = obj ? obj[s.id] : null; const show = v != null && (kind === 'num' || num(v) !== 0); return `<label class="field"><span class="lbl" title="${esc(s.name)}">${esc(s.short)}<span class="sr-only"> ${esc(s.name)}</span></span><input type="number" inputmode="decimal" step="any" data-path="${path}.${esc(s.id)}" data-kind="${kind}" value="${show ? esc(v) : ''}" placeholder="0"></label>`; }).join('')}</div>`;
  const block = (title, html) => `<section class="fb"><h3 class="lbl">${title}</h3>${html}</section>`;
  /** Selector de imagen. factory = ruta del arte de fábrica que se usa mientras no haya imagen propia. */
  function artPick(key, label, fallback, hint, max, factory) {
    const src = art.src(key);
    const prev = src ? art.img(src, '') : factory ? art.img(factory, '') : fallback;
    const state = src ? 'Imagen propia.' : factory ? 'Usando el arte de fábrica.' : 'Usando la figura provisoria.';
    return `<div class="artpick"><div class="artpick-prev">${prev}</div><div class="artpick-b"><b>${label}</b><p class="muted">${state} ${hint}</p><div class="row"><label class="btn sm file">${art.icon('upload')}${src ? 'Cambiar' : 'Subir'}<input type="file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp" data-change="artFile" data-key="${esc(key)}" data-max="${max || 512}" aria-label="${label}"></label>${src ? `<button type="button" class="btn sm ghost" data-act="artRemove" data-key="${esc(key)}">Quitar</button>` : ''}</div></div></div>`;
  }
  const delCtl = usage => S.ui.confirm === 'adel'
    ? `<span class="confirm" role="alert">${usage ? esc(usage) + ' ' : ''}¿Eliminar?<button type="button" class="btn sm danger" data-act="adelOk">Sí</button><button type="button" class="btn sm" data-act="cancel">No</button></span>`
    : `<button type="button" class="btn sm danger" data-act="adel" aria-label="Eliminar">${art.icon('trash')}<span class="lab">Eliminar</span></button>`;
  const rowDel = (key, usage, name) => S.ui.confirm === key
    ? `<span class="confirm" role="alert">${usage ? esc(usage) + ' ' : ''}<button type="button" class="btn sm danger" data-act="rowDelOk" data-k="${esc(key)}">Quitar</button><button type="button" class="btn sm" data-act="cancel">No</button></span>`
    : `<button type="button" class="iconbtn" data-act="rowDel" data-k="${esc(key)}" aria-label="Quitar ${esc(name)}">${art.icon('trash')}</button>`;

  /* ---------- render ---------- */
  A.render = function () {
    const s = sec(), it = item();
    const hasList = !!s.list;
    const pane = hasList ? (S.ui.admPane === 'form' ? 'form' : 'list') : 'form';
    const ro = R.sync.mode === 'db' && R.sync.ro ? '<p class="ro">Solo lectura: los cambios no se guardan en la base compartida.</p>' : '';
    $('#view-admin').innerHTML = `<div class="ad ${hasList ? 'has-list' : ''} pane-${pane}">
      <nav class="panel ad-nav" data-frame="octagon" aria-label="Secciones del catálogo">
        <div class="ad-sel"><label class="sr-only" for="ad-sec">Sección</label><select id="ad-sec" data-change="asec">${SECS.map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${x.name}${x.list ? ' · ' + x.list().length : ''}</option>`).join('')}</select></div>
        <ul class="ad-links scroll">${SECS.map(x => `<li><a href="#admin" data-act="asecLink" data-s="${x.id}" aria-current="${x.id === s.id ? 'page' : 'false'}">${x.name}${x.list ? `<span class="muted">${x.list().length}</span>` : ''}</a></li>`).join('')}</ul>
        ${ro}
      </nav>
      ${hasList ? `<section class="panel ad-list" data-frame="octagon" aria-labelledby="adl-h">
        <div class="ph"><h2 id="adl-h">${s.name}</h2><span class="meta">${s.list().length}</span></div>
        <div class="ad-tools"><button type="button" class="btn primary sm" data-act="anew">${art.icon('plus')}Nuevo</button><label class="sr-only" for="a-search">Buscar</label><input type="search" id="a-search" data-input="asearch" placeholder="Buscar" value="${esc(S.ui.aq)}" autocomplete="off"></div>
        <ul class="ad-items scroll" id="alist">${listItems()}</ul>
      </section>` : ''}
      <section class="panel ad-form" data-frame="octagon" aria-labelledby="adf-h">${hasList ? (it ? formFor(s, it) : `<div class="empty"><p>Todavía no hay ${esc(s.label)}s. Creá el primero.</p></div>`) : paneFor(s)}</section>
    </div>`;
  };
  function itemSub(s, x) {
    if (s.id === 'chasis') return `${(st.typeOf(x.typeId) || { name: '?' }).name} · ${(st.classOf(x.classId) || { name: '?' }).name} · ${fmt(x.slots)} ran. · ${fmt(x.tons)} t`;
    if (s.id === 'modulos') return `${C.CAT1[x.cat]} · ${fmt(x.slots)} ran.${x.weapon ? ' · ' + (x.weapon.melee ? 'CaC' : fmt(x.weapon.range) + st.unit()) : ''}`;
    if (s.id === 'terreno') return [x.impassable ? 'infranqueable' : '', x.los ? 'tapa visión' : '', x.difficult ? 'difícil' : '', x.cover !== 'none' ? C.COVER[x.cover].toLowerCase() : ''].filter(Boolean).join(' · ') || 'sin efectos';
    return `${x.choices.length} alternativas · ${x.types.length ? x.types.map(t => (st.typeOf(t) || { name: t }).name).join(', ') : 'todos'}`;
  }
  function listItems() {
    const s = sec(); const q = (S.ui.aq || '').toLowerCase(); const cur = item();
    const items = s.list().filter(x => !q || x.name.toLowerCase().includes(q));
    if (!items.length) return `<li class="muted" style="padding:12px">${q ? 'Sin resultados.' : 'Vacío.'}</li>`;
    const row = x => {
      const ico = s.id === 'modulos' ? art.modIcon(x) : s.id === 'terreno' ? `<span class="swatch" style="background:${esc(x.color)}"></span>` : '';
      return `<li><button type="button" class="ali" data-act="asel" data-id="${esc(x.id)}" id="${esc(domId('ali', x.id))}" aria-current="${!!(cur && cur.id === x.id)}">${ico}<span><b>${esc(x.name || 'Sin nombre')}</b><small>${esc(itemSub(s, x))}</small></span></button></li>`;
    };
    if (s.id === 'modulos') return C.CATS.map(c => { const xs = items.filter(m => m.cat === c.id); return xs.length ? `<li class="grp lbl">${c.name}</li>` + xs.map(row).join('') : ''; }).join('');
    return items.map(row).join('');
  }
  function head(it, usage) {
    return `<div class="ph ad-head"><button type="button" class="iconbtn back" data-act="aback" aria-label="Volver a la lista">${art.icon('back')}</button><h2 id="adf-h">${esc(it.name || 'Sin nombre')}</h2><div class="row">${S.ui.confirm === 'adel' ? '' : `<button type="button" class="btn sm" data-act="adup" aria-label="Duplicar">${art.icon('layers')}<span class="lab">Duplicar</span></button>`}${delCtl(usage)}</div></div>`;
  }
  function formFor(s, it) {
    if (s.id === 'chasis') {
      const n = usedBy(b => b.chassisId === it.id), u = st.unit().trim();
      const r = rules.compute({ chassisId: it.id, options: {}, modules: [] });
      const ph = art.placeholder((st.typeOf(it.typeId) || {}).shape || 'mecha', '');
      return head(it, n ? `Lo usan ${n} unidades.` : '') + `<div class="scroll af">
        ${block('General', `<div class="grid2">${fText('Nombre', 'name', it.name, 'maxlength="40"')}${fSel('Tipo', 'typeId', it.typeId, S.cat.types)}${fSel('Clase', 'classId', it.classId, S.cat.classes)}${fNum('Capacidad (t)', 'tons', it.tons)}${fNum('Ranuras', 'slots', it.slots, 1)}${fNum(`Base (${esc(u)})`, 'base', it.base, 0.05)}</div>`)}
        ${block('Atributos base', statGrid('stats', it.stats, 'num'))}
        ${block('Imágenes', `<div class="artgrid">${artPick('ch:' + it.id, 'Imagen del hangar', r.ch ? art.placeholder(r.type ? r.type.shape : 'mecha', '') : ph, 'SVG o PNG, idealmente con fondo transparente.', 512, art.builtin('units', it.id))}${artPick('tok:' + it.id, 'Miniatura de la mesa', ph, 'Vista desde arriba; se recorta en círculo.', 320, art.builtin('tokens', it.id))}</div>`)}
        ${block('Descripción', fArea('Descripción', 'desc', it.desc))}
      </div>`;
    }
    if (s.id === 'modulos') {
      const n = usedBy(b => b.modules.includes(it.id)), w = it.weapon;
      return head(it, n ? `Lo tienen ${n} unidades.` : '') + `<div class="scroll af">
        ${block('General', `<div class="grid2">${fText('Nombre', 'name', it.name, 'maxlength="48"')}${fSel('Categoría', 'cat', it.cat, C.CATS.map(c => ({ id: c.id, name: C.CAT1[c.id] })))}${fNum('Ranuras (0 = mejora sin ranura)', 'slots', it.slots, 1)}${fCls('Toneladas', 'tons', it.tons)}</div>`)}
        ${block('Compatibilidad', fChips('Tipos de unidad', 'types', it.types, S.cat.types) + fChips('Clases', 'classes', it.classes, S.cat.classes) + fBool('Único: solo uno por unidad', 'unique', it.unique))}
        ${block('Arma', `<label class="check"><input type="checkbox" id="w-toggle" data-change="weaponToggle" ${w ? 'checked' : ''}><span>Es un arma</span></label>${w ? `${fBool('Cuerpo a cuerpo', 'weapon.melee', w.melee)}<div class="grid2">${w.melee ? `<p class="muted" style="align-self:end">Alcance de cuerpo a cuerpo: ${esc(fmt(S.cat.meta.meleeReach) + st.unit())} (Ajustes).</p>` : fNum(`Alcance (${esc(st.unit().trim())})`, 'weapon.range', w.range, 1)}${fCls('Daño', 'weapon.damage', w.damage)}</div>` : ''}`)}
        ${block('Modificadores de atributos', statGrid('stats', it.stats, 'mod'))}
        ${block('Rasgos y descripción', fList('Rasgos', 'traits', it.traits) + fArea('Descripción', 'desc', it.desc))}
        ${block('Ícono', artPick('mod:' + it.id, 'Ícono del módulo', art.icon(art.catIcon(it), 'c-' + it.cat), 'SVG o PNG cuadrado. Se ve en las ranuras.', 128, art.builtin('modules', it.id)))}
      </div>`;
    }
    if (s.id === 'terreno') {
      return head(it, '') + `<div class="scroll af">
        ${block('General', `<div class="grid2">${fText('Nombre', 'name', it.name, 'maxlength="32"')}<label class="field"><span class="lbl">Color</span><input type="color" data-path="color" data-kind="text" value="${esc(it.color)}"></label>${fSel('Forma inicial', 'shape', it.shape, [{ id: 'rect', name: 'Rectángulo' }, { id: 'ellipse', name: 'Elipse' }])}${fSel('Cobertura', 'cover', it.cover, Object.keys(C.COVER).map(k => ({ id: k, name: C.COVER[k] })))}${fNum(`Ancho inicial (${esc(st.unit().trim())})`, 'w', it.w, 0.5)}${fNum(`Profundidad inicial (${esc(st.unit().trim())})`, 'h', it.h, 0.5)}</div>`)}
        ${block('Reglas en la mesa', fBool('Tapa la línea de visión', 'los', it.los) + fBool('Terreno difícil: cuesta el doble moverse dentro', 'difficult', it.difficult) + fBool('Infranqueable: no se puede atravesar caminando', 'impassable', it.impassable))}
        ${block('Textura', artPick('ter:' + it.id, 'Imagen del terreno', `<span class="swatch" style="width:64px;height:64px;background:${esc(it.color)}"></span>`, 'Se recorta a la forma de cada pieza.', 512, art.builtin('terrain', it.id)))}
      </div>`;
    }
    // opciones
    const open = S.ui.choiceOpen == null ? -1 : S.ui.choiceOpen;
    const cls0 = (S.cat.classes[0] || {}).id;
    return head(it, '') + `<div class="scroll af">
      ${block('General', `<div class="grid2">${fText('Nombre', 'name', it.name, 'maxlength="40"')}${fText('Descripción', 'desc', it.desc, 'maxlength="80"')}</div>` + fChips('Se aplica a', 'types', it.types, S.cat.types))}
      ${block('Alternativas · la primera es la predeterminada', `<ul class="choices">${it.choices.map((c, i) => `<li class="choice ${open === i ? 'open' : ''}">
        <button type="button" class="choice-h" data-act="chOpen" data-i="${i}" aria-expanded="${open === i}"><b>${esc(c.name)}</b><small>${esc(rules.effParts(c, cls0).join(' · ') || 'sin cambios')}</small>${art.icon('down')}</button>
        ${open === i ? `<div class="choice-b"><div class="grid2">${fText('Nombre', `choices.${i}.name`, c.name, 'maxlength="32"')}${fNum('Ranuras', `choices.${i}.slots`, c.slots, 1)}${fCls('Toneladas', `choices.${i}.tons`, c.tons)}${fSel('Figura (mechas)', `choices.${i}.visual`, c.visual, C.VISUALS)}</div><p class="lbl">Modificadores</p>${statGrid(`choices.${i}.stats`, c.stats, 'mod')}${fList('Rasgos', `choices.${i}.traits`, c.traits)}<div class="row"><button type="button" class="btn sm" data-act="chMove" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''}>Subir</button><button type="button" class="btn sm" data-act="chMove" data-i="${i}" data-d="1" ${i === it.choices.length - 1 ? 'disabled' : ''}>Bajar</button><button type="button" class="btn sm danger" data-act="chDel" data-i="${i}" ${it.choices.length < 2 ? 'disabled' : ''}>Quitar</button></div></div>` : ''}
      </li>`).join('')}</ul><div class="row"><button type="button" class="btn sm" data-act="chAdd">${art.icon('plus')}Agregar alternativa</button></div>`)}
    </div>`;
  }
  function paneFor(s) {
    const R0 = 'data-root="cat"';
    if (s.id === 'atributos') {
      const m = S.cat.meta;
      return `<div class="ph"><h2 id="adf-h">Atributos</h2><button type="button" class="btn sm" data-act="statAdd">${art.icon('plus')}Atributo</button></div><div class="scroll af">
        <p class="muted">"Distancia" muestra el valor en ${esc(st.unit().trim())}. "Daño" permite descontarlo en la mesa.</p>
        <div class="tblwrap"><table class="tbl atable"><caption class="sr-only">Atributos</caption><thead><tr><th scope="col">Nombre</th><th scope="col">Abrev.</th><th scope="col">Tope</th><th scope="col">Distancia</th><th scope="col">Daño</th><th scope="col"><span class="sr-only">Quitar</span></th></tr></thead><tbody>
        ${S.cat.stats.map((x, i) => { const sys = x.id === m.moveStat || x.id === m.jumpStat; return `<tr><td><input type="text" ${R0} data-path="stats.${i}.name" data-kind="text" value="${esc(x.name)}" maxlength="24" aria-label="Nombre"></td><td><input type="text" ${R0} data-path="stats.${i}.short" data-kind="text" value="${esc(x.short)}" maxlength="4" aria-label="Abreviatura de ${esc(x.name)}" class="w4"></td><td><input type="number" ${R0} data-path="stats.${i}.max" data-kind="num" value="${esc(x.max)}" aria-label="Tope de barra de ${esc(x.name)}" class="w4"></td><td><input type="checkbox" class="cb" ${R0} data-path="stats.${i}.dist" data-kind="bool" ${x.dist ? 'checked' : ''} aria-label="${esc(x.name)} es distancia"></td><td><input type="checkbox" class="cb" ${R0} data-path="stats.${i}.track" data-kind="bool" ${x.track ? 'checked' : ''} aria-label="${esc(x.name)} se descuenta"></td><td>${sys ? '<span class="muted" title="Lo usa la mesa">—</span>' : rowDel('stat:' + x.id, '', x.name)}</td></tr>`; }).join('')}
        </tbody></table></div></div>`;
    }
    if (s.id === 'tipos') {
      const c = S.cat;
      return `<div class="ph"><h2 id="adf-h">Tipos y clases</h2></div><div class="scroll af">
        ${block('Tipos de unidad', `<ul class="trows">${c.types.map((t, i) => { const n = c.chassis.filter(x => x.typeId === t.id).length; return `<li class="trow">${artPick('type:' + t.id, esc(t.name), art.placeholder(t.shape, ''), 'Imagen por defecto de este tipo.', 512)}<div class="grid2"><label class="field"><span class="lbl">Nombre</span><input type="text" ${R0} data-path="types.${i}.name" data-kind="text" value="${esc(t.name)}" maxlength="24"></label><label class="field"><span class="lbl">Figura provisoria</span><select ${R0} data-path="types.${i}.shape" data-kind="text">${Object.keys(C.SHAPE_NAMES).map(k => `<option value="${k}" ${t.shape === k ? 'selected' : ''}>${C.SHAPE_NAMES[k]}</option>`).join('')}</select></label></div>${rowDel('type:' + t.id, n ? `Lo usan ${n} chasis.` : '', t.name)}</li>`; }).join('')}</ul><div class="row"><button type="button" class="btn sm" data-act="typeAdd">${art.icon('plus')}Tipo</button></div>`)}
        ${block('Clases de tamaño · de menor a mayor', `<ul class="trows">${c.classes.map((k, i) => { const n = c.chassis.filter(x => x.classId === k.id).length; return `<li class="trow small"><input type="text" ${R0} data-path="classes.${i}.name" data-kind="text" value="${esc(k.name)}" maxlength="20" aria-label="Nombre de la clase ${i + 1}"><button type="button" class="iconbtn" data-act="clsMove" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(k.name)}">↑</button><button type="button" class="iconbtn" data-act="clsMove" data-i="${i}" data-d="1" ${i === c.classes.length - 1 ? 'disabled' : ''} aria-label="Bajar ${esc(k.name)}">↓</button>${rowDel('class:' + k.id, n ? `Lo usan ${n} chasis.` : '', k.name)}</li>`; }).join('')}</ul><div class="row"><button type="button" class="btn sm" data-act="classAdd">${art.icon('plus')}Clase</button></div>`)}
      </div>`;
    }
    if (s.id === 'ajustes') {
      const m = S.cat.meta, sts = S.cat.stats.map(x => ({ id: x.id, name: x.name }));
      return `<div class="ph"><h2 id="adf-h">Ajustes</h2></div><div class="scroll af">
        ${block('Juego', `<div class="grid2">${fText('Nombre del juego', 'meta.gameName', m.gameName, R0 + ' maxlength="24"')}${fSel('Unidad de medida', 'meta.unit', m.unit, [{ id: '″', name: 'Pulgadas (″)' }, { id: ' cm', name: 'Centímetros (cm)' }], R0)}</div><p class="muted">La última letra del nombre se acopla como módulo en el logo.</p>`)}
        ${block('Mesa', `<div class="grid2">${fNum('Ancho', 'meta.tableW', m.tableW, 1, R0)}${fNum('Profundidad', 'meta.tableH', m.tableH, 1, R0)}${fNum('Zona de despliegue', 'meta.deployDepth', m.deployDepth, 0.5, R0)}${fNum('Alcance cuerpo a cuerpo', 'meta.meleeReach', m.meleeReach, 0.1, R0)}${fSel('Atributo de movimiento', 'meta.moveStat', m.moveStat, sts, R0)}${fSel('Atributo de salto', 'meta.jumpStat', m.jumpStat, sts, R0)}</div><p class="muted">Movimiento y salto se miden desde el centro de la base; las armas, de borde a borde.</p>`)}
        ${block('Interfaz', `<label class="check"><input type="checkbox" id="snd" data-change="sound" ${R.fx.sound ? 'checked' : ''}><span>Sonidos de interfaz</span></label>`)}
      </div>`;
    }
    const P = R.sync, pi = pendingImport;
    const mode = P.mode === 'db' ? (P.ro ? 'Base compartida en modo solo lectura: los cambios no se guardan.' : 'El catálogo, las unidades y las imágenes se guardan en la base compartida: quien abra la consola ve lo mismo.') : 'Todo se guarda en este navegador. Exportá para pasarlo a otra máquina.';
    return `<div class="ph"><h2 id="adf-h">Datos</h2></div><div class="scroll af">
      <p class="muted">${mode}</p>
      ${block('Exportar', `<p class="muted">JSON listo para el motor del juego o para otra copia de la consola. Incluye las imágenes.</p><div class="row"><button type="button" class="btn sm" data-act="exp" data-k="catalogo">Catálogo</button><button type="button" class="btn sm" data-act="exp" data-k="todo">Catálogo y unidades</button></div><div id="exp-box"></div>`)}
      ${block('Importar', `<label class="field"><span class="lbl">Pegá un JSON exportado</span><textarea id="imp-text" rows="3" placeholder='{"catalog": { … }}'></textarea></label><div class="row"><label class="btn sm file">${art.icon('upload')}Elegir archivo<input type="file" id="imp-file" data-change="impFile" accept=".json,application/json"></label><button type="button" class="btn sm" data-act="impCheck">Revisar</button></div><div id="imp-box" aria-live="polite">${pi ? (pi.error ? `<p class="msg bad">${esc(pi.error)}</p>` : `<p class="msg ok">${pi.catalog.chassis.length} chasis, ${pi.catalog.modules.length} módulos, ${pi.catalog.options.length} opciones${pi.builds ? `, ${pi.builds.length} unidades` : ''}${pi.art ? `, ${Object.keys(pi.art).length} imágenes` : ''}. Reemplaza lo actual.</p><div class="row"><button type="button" class="btn sm primary" data-act="impApply" data-k="catalogo">Reemplazar catálogo</button>${pi.builds ? '<button type="button" class="btn sm" data-act="impApply" data-k="todo">Catálogo y unidades</button>' : ''}<button type="button" class="btn sm ghost" data-act="impCancel">Cancelar</button></div>`) : ''}</div>`)}
      ${block('Restaurar', `<div class="row">${S.ui.confirm === 'reset' ? `<span class="confirm" role="alert">Se pierde el catálogo actual.<button type="button" class="btn sm danger" data-act="resetOk">Sí, restaurar</button><button type="button" class="btn sm" data-act="cancel">No</button></span>` : '<button type="button" class="btn sm danger" data-act="reset">Restaurar catálogo de fábrica</button>'}<button type="button" class="btn sm" data-act="loadEx">Cargar unidades de ejemplo</button></div>`)}
    </div>`;
  }

  function soft() {
    const al = $('#alist'); if (al) al.innerHTML = listItems();
    const it = item(), h = $('#adf-h'); if (h && it) h.textContent = it.name || 'Sin nombre';
    R.app.renderLogo();
  }
  const rerender = () => { R.sync.catalogChanged(); R.app.withFocus(A.render); };

  A.bind = function (el, evType) {
    const root = el.dataset.root === 'cat' ? S.cat : item(); if (!root) return;
    const path = el.dataset.path, kind = el.dataset.kind;
    const structural = el.tagName === 'SELECT' || el.type === 'checkbox';
    if (structural && evType === 'input') return;
    if (kind === 'cls') {
      let cur = getPath(root, path); if (!cur || typeof cur !== 'object') { cur = {}; setPath(root, path, cur); }
      if (el.value === '') delete cur[el.dataset.cls]; else cur[el.dataset.cls] = num(el.value);
    } else if (kind === 'mod') {
      const i = path.lastIndexOf('.'); let obj = getPath(root, path.slice(0, i));
      if (!obj || typeof obj !== 'object') { obj = {}; setPath(root, path.slice(0, i), obj); }
      const key = path.slice(i + 1); if (el.value === '' || num(el.value) === 0) delete obj[key]; else obj[key] = num(el.value);
    } else if (kind === 'arr') {
      const arr = Array.isArray(getPath(root, path)) ? getPath(root, path) : [];
      const v = el.dataset.v, j = arr.indexOf(v);
      if (el.checked && j < 0) arr.push(v); if (!el.checked && j >= 0) arr.splice(j, 1);
      setPath(root, path, arr);
    } else {
      let v;
      if (kind === 'num') v = el.value === '' ? 0 : num(el.value);
      else if (kind === 'bool') v = el.checked;
      else if (kind === 'list') v = el.value.split(',').map(x => x.trim()).filter(Boolean);
      else v = el.value;
      setPath(root, path, v);
    }
    R.sync.catalogChanged();
    if (structural || (el.type === 'color' && evType === 'change')) { R.app.renderLogo(); R.app.withFocus(A.render); } else soft();
  };

  /* ---------- exportar / importar ---------- */
  async function doExport(kind) {
    const data = { format: 'raul-hangar', version: 2, catalog: S.cat, art: S.art };
    if (kind === 'todo') data.builds = S.builds;
    const text = JSON.stringify(data, null, 2);
    const name = (String(S.cat.meta.gameName || 'raul').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-') || 'raul') + (kind === 'todo' ? '-catalogo-y-unidades.json' : '-catalogo.json');
    const P = R.sync;
    if (P.dl) { try { await P.dl.save({ filename: name, data: text }); R.app.toast('Archivo listo.'); return; } catch (e) { if (e && e.code === 'declined') return; } }
    else if (!window.claude) {
      try { const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); R.app.toast('Archivo descargado.'); return; } catch (e) { /* sigue */ }
    }
    const box = $('#exp-box'); if (!box) return;
    box.innerHTML = `<label class="field"><span class="lbl">Copiá el texto y guardalo como ${esc(name)}</span><textarea id="exp-text" rows="5" readonly></textarea></label><div class="row"><button type="button" class="btn sm" data-act="copyExp">Copiar</button></div>`;
    $('#exp-text').value = text; $('#exp-text').focus();
  }
  function parseImport(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return { error: 'El texto no es un JSON válido.' }; }
    const cat = o && o.catalog ? o.catalog : o;
    if (!cat || typeof cat !== 'object' || !Array.isArray(cat.chassis) || !Array.isArray(cat.modules)) return { error: 'No encontré un catálogo (faltan "chassis" y "modules").' };
    let artMap = null;
    if (o.art && typeof o.art === 'object') { artMap = {}; Object.keys(o.art).forEach(k => { const v = o.art[k]; if (v && typeof v.src === 'string' && /^data:image\//.test(v.src) && /^[A-Za-z0-9_\-.~:@+]{1,200}$/.test(k)) artMap[k] = { src: v.src, name: String(v.name || '') }; }); }
    return { catalog: st.normCat(clone(cat)), builds: Array.isArray(o.builds) ? o.builds.map(b => st.normBuild(clone(b))).filter(b => b.id) : null, art: artMap };
  }

  /* ---------- acciones ---------- */
  function goSec(id) { S.ui.admin = id; S.ui.confirm = null; S.ui.aq = ''; S.ui.admPane = 'list'; S.ui.choiceOpen = null; st.saveUI(); R.app.withFocus(A.render); }
  Object.assign(R.actions, {
    asecLink: el => { goSec(el.dataset.s); const a = $(`[data-act="asecLink"][data-s="${el.dataset.s}"]`); if (a) a.focus(); },
    asel: el => { S.ui.adminSel[S.ui.admin] = el.dataset.id; S.ui.confirm = null; S.ui.admPane = 'form'; S.ui.choiceOpen = null; st.saveUI(); A.render(); R.fx.mount($('#view-admin')); const h = $('#adf-h'); if (h && !window.matchMedia('(min-width: 720px)').matches) { h.setAttribute('tabindex', '-1'); h.focus(); } else { const b = document.getElementById(domId('ali', el.dataset.id)); if (b) b.focus(); } },
    aback: () => { S.ui.admPane = 'list'; S.ui.confirm = null; A.render(); R.fx.mount($('#view-admin')); const b = $('#alist [aria-current="true"]'); if (b) b.focus(); },
    anew: () => {
      const s = sec(); let it;
      if (s.id === 'chasis') { const t0 = S.cat.types[0], c0 = S.cat.classes[0], sts = {}; S.cat.stats.forEach(x => { sts[x.id] = 0; }); it = { id: uid('ch'), name: 'Chasis nuevo', typeId: t0 ? t0.id : '', classId: c0 ? c0.id : '', tons: 12, slots: 3, base: 1.25, stats: sts, desc: '' }; }
      else if (s.id === 'modulos') it = { id: uid('mod'), name: 'Módulo nuevo', cat: 'sistema', slots: 1, tons: 1, types: [], classes: [], unique: false, stats: {}, traits: [], weapon: null, desc: '' };
      else if (s.id === 'opciones') it = { id: uid('opt'), name: 'Opción nueva', types: [], desc: '', choices: [{ id: uid('c'), name: 'Estándar', slots: 0, tons: 0, stats: {}, traits: [], visual: '' }] };
      else if (s.id === 'terreno') it = { id: uid('ter'), name: 'Terreno nuevo', color: '#8fa8c8', shape: 'rect', w: 5, h: 4, los: false, cover: 'light', difficult: false, impassable: false };
      if (!it) return;
      s.list().push(it); S.ui.adminSel[s.id] = it.id; S.ui.aq = ''; S.ui.admPane = 'form';
      R.sync.catalogChanged(); A.render(); R.fx.mount($('#view-admin'));
      const f = $('#view-admin .ad-form input[data-path="name"]'); if (f) { f.focus(); f.select(); }
    },
    adup: () => {
      const s = sec(), list = s.list(), it = item(); if (!it) return;
      const n = clone(it); n.id = uid(s.id.slice(0, 3)); n.name = it.name + ' (copia)';
      if (n.choices) n.choices.forEach(c => { c.id = uid('c'); });
      list.splice(list.indexOf(it) + 1, 0, n); S.ui.adminSel[s.id] = n.id; rerender();
      R.app.toast(`Copia creada: ${n.name}.`);
    },
    adel: () => { S.ui.confirm = 'adel'; R.app.withFocus(A.render); const x = $('[data-act="adelOk"]'); if (x) x.focus(); },
    adelOk: () => {
      const s = sec(), list = s.list(), it = item(); if (!it) return;
      const i = list.indexOf(it); list.splice(i, 1);
      s.art(it).forEach(k => { if (S.art[k]) art.set(k, null); });
      S.ui.adminSel[s.id] = (list[i] || list[i - 1] || {}).id; S.ui.confirm = null; S.ui.admPane = 'list';
      R.sync.catalogChanged(); A.render(); R.fx.mount($('#view-admin'));
      R.app.toast(`${it.name} eliminado.`);
    },
    clsToggle: el => {
      const it = item(); if (!it) return;
      const p = el.dataset.path, v = getPath(it, p);
      if (v && typeof v === 'object') setPath(it, p, num(S.cat.classes.map(c => v[c.id]).find(x => x != null)));
      else { const o = {}; S.cat.classes.forEach(c => { o[c.id] = num(v); }); setPath(it, p, o); }
      rerender();
    },
    chOpen: el => { const i = num(el.dataset.i); S.ui.choiceOpen = S.ui.choiceOpen === i ? null : i; R.app.withFocus(A.render); },
    chAdd: () => { const g = item(); if (!g) return; g.choices.push({ id: uid('c'), name: 'Alternativa ' + (g.choices.length + 1), slots: 0, tons: 0, stats: {}, traits: [], visual: '' }); S.ui.choiceOpen = g.choices.length - 1; rerender(); },
    chDel: el => { const g = item(); if (!g || g.choices.length < 2) return; g.choices.splice(num(el.dataset.i), 1); S.ui.choiceOpen = null; rerender(); },
    chMove: el => { const g = item(); if (!g) return; const i = num(el.dataset.i), j = i + num(el.dataset.d); if (j < 0 || j >= g.choices.length) return; const t = g.choices[i]; g.choices[i] = g.choices[j]; g.choices[j] = t; S.ui.choiceOpen = j; rerender(); },
    statAdd: () => { S.cat.stats.push({ id: uid('at'), name: 'Atributo nuevo', short: 'NUE', max: 10, dist: false, track: false }); rerender(); },
    typeAdd: () => { S.cat.types.push({ id: uid('tp'), name: 'Tipo nuevo', shape: 'mecha' }); rerender(); },
    classAdd: () => { S.cat.classes.push({ id: uid('cl'), name: 'Clase nueva' }); rerender(); },
    clsMove: el => { const a = S.cat.classes, i = num(el.dataset.i), j = i + num(el.dataset.d); if (j < 0 || j >= a.length) return; const t = a[i]; a[i] = a[j]; a[j] = t; rerender(); },
    rowDel: el => { S.ui.confirm = el.dataset.k; R.app.withFocus(A.render); const x = $('[data-act="rowDelOk"]'); if (x) x.focus(); },
    rowDelOk: el => {
      const k = el.dataset.k, i = k.indexOf(':'), kind = k.slice(0, i), id = k.slice(i + 1);
      if (kind === 'stat') S.cat.stats = S.cat.stats.filter(x => x.id !== id);
      if (kind === 'type') { S.cat.types = S.cat.types.filter(x => x.id !== id); if (S.art['type:' + id]) art.set('type:' + id, null); }
      if (kind === 'class') S.cat.classes = S.cat.classes.filter(x => x.id !== id);
      S.ui.confirm = null; rerender();
    },
    artRemove: el => { art.set(el.dataset.key, null); R.app.withFocus(A.render); },
    exp: el => doExport(el.dataset.k),
    copyExp: () => { const t = $('#exp-text'); if (!t) return; const fb = () => { t.focus(); t.select(); R.app.toast('Texto seleccionado: copialo con Ctrl+C.'); }; try { navigator.clipboard.writeText(t.value).then(() => R.app.toast('Copiado.'), fb); } catch (e) { fb(); } },
    impCheck: () => { const t = $('#imp-text'); pendingImport = parseImport(t ? t.value : ''); R.app.withFocus(A.render); },
    impCancel: () => { pendingImport = null; R.app.withFocus(A.render); },
    impApply: el => {
      const pi = pendingImport; if (!pi || pi.error) return;
      S.cat = pi.catalog; R.sync.catalogChanged();
      if (pi.art) { Object.keys(S.art).forEach(k => { if (!pi.art[k]) art.set(k, null); }); Object.keys(pi.art).forEach(k => art.set(k, pi.art[k])); }
      if (el.dataset.k === 'todo' && pi.builds) {
        const keep = new Set(pi.builds.map(b => b.id));
        S.builds.filter(b => !keep.has(b.id)).forEach(b => { S.builds = S.builds.filter(x => x !== b); R.sync.buildDeleted(b.id); });
        S.builds = pi.builds; S.builds.forEach(b => R.sync.buildChanged(b.id));
      }
      pendingImport = null; R.app.renderLogo(); R.app.withFocus(A.render); R.app.toast('Importación aplicada.');
    },
    reset: () => { S.ui.confirm = 'reset'; R.app.withFocus(A.render); const x = $('[data-act="resetOk"]'); if (x) x.focus(); },
    resetOk: () => { S.cat = st.normCat(clone(R.FACTORY.catalog)); S.ui.confirm = null; R.sync.catalogChanged(); R.app.renderLogo(); R.app.withFocus(A.render); R.app.toast('Catálogo de fábrica restaurado.'); }
  });
  Object.assign(R.changes, {
    asec: el => goSec(el.value),
    weaponToggle: () => { const it = item(); if (!it) return; if (it.weapon) it.weapon = null; else { it.weapon = { melee: false, range: 12, damage: 3 }; it.cat = 'arma'; } rerender(); },
    sound: el => { R.fx.setSound(el.checked); },
    artFile: async el => {
      const f = el.files && el.files[0]; if (!f) return;
      try { const v = await art.read(f, { max: num(el.dataset.max, 512) }); art.set(el.dataset.key, v); R.app.withFocus(A.render); R.app.toast('Imagen actualizada.'); }
      catch (e) { R.app.toast(e.message || 'No se pudo leer la imagen.'); }
    },
    impFile: el => {
      const f = el.files && el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { pendingImport = parseImport(String(rd.result || '')); R.app.withFocus(A.render); };
      rd.onerror = () => { pendingImport = { error: 'No se pudo leer el archivo.' }; R.app.withFocus(A.render); };
      rd.readAsText(f);
    }
  });
  Object.assign(R.inputs, {
    asearch: el => { S.ui.aq = el.value; const al = $('#alist'); if (al) al.innerHTML = listItems(); }
  });
})(window.Raul = window.Raul || {});
