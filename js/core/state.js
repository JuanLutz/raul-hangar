/* Estado de la consola, constantes y normalización de datos guardados o importados. */
(function (R) {
  'use strict';
  const { clone, num, byId, LS } = R.util;
  const F = R.FACTORY;

  const K = { cat: 'raul.catalogo.v2', builds: 'raul.unidades.v2', mesa: 'raul.mesa.v2', ui: 'raul.ui.v2', art: 'raul.arte.v2', sound: 'raul.sonido.v2' };

  R.C = {
    CATS: [{ id: 'arma', name: 'Armas' }, { id: 'sistema', name: 'Sistemas' }, { id: 'blindaje', name: 'Blindaje' }, { id: 'soporte', name: 'Soporte' }],
    CAT1: { arma: 'Arma', sistema: 'Sistema', blindaje: 'Blindaje', soporte: 'Soporte' },
    SHAPE_NAMES: { mecha: 'Mecha', tanque: 'Vehículo', infanteria: 'Infantería', aereo: 'Aeronave' },
    VISUALS: [{ id: '', name: 'Sin cambio' }, { id: 'bipedo', name: 'Piernas' }, { id: 'orugas', name: 'Orugas' }, { id: 'multipata', name: 'Multípodo' }, { id: 'flotante', name: 'Flotante' }],
    COVER: { none: 'Sin cobertura', light: 'Cobertura liviana', heavy: 'Cobertura pesada' },
    SIDES: { azul: { name: 'Aliados' }, rojo: { name: 'Hostiles' } },
    WCOL: ['#ffb84d', '#b39bff', '#7dffc0', '#ff9a5c', '#ff7ac2', '#8fd9ff'],
    CALLSIGNS: ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Eco', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Julieta', 'Kilo', 'Lima', 'Mike', 'Noviembre', 'Oscar', 'Papa', 'Quebec', 'Romeo', 'Sierra', 'Tango', 'Uniforme', 'Víctor', 'Whiskey', 'Xray', 'Yankee', 'Zulu']
  };
  const C = R.C;
  const HEX = /^#[0-9a-f]{6}$/i;

  function normCat(c) {
    c = (c && typeof c === 'object') ? c : {};
    c.meta = Object.assign({}, F.catalog.meta, c.meta || {});
    ['classes', 'types', 'stats', 'chassis', 'modules', 'options'].forEach(k => { if (!Array.isArray(c[k])) c[k] = []; });
    if (!Array.isArray(c.terrain)) c.terrain = clone(F.catalog.terrain);
    c.classes.forEach(x => { x.id = String(x.id); x.name = x.name == null ? x.id : String(x.name); });
    c.types.forEach(t => { t.shape = C.SHAPE_NAMES[t.shape] ? t.shape : 'mecha'; t.name = t.name == null ? 'Tipo' : String(t.name); });
    c.stats.forEach(s => {
      s.name = s.name == null ? 'Atributo' : String(s.name);
      s.max = num(s.max, 10) || 10;
      s.short = s.short ? String(s.short) : s.name.slice(0, 3).toUpperCase();
      s.dist = !!s.dist; s.track = !!s.track;
    });
    c.chassis.forEach(ch => {
      ch.name = ch.name == null ? 'Sin nombre' : String(ch.name);
      if (!ch.stats || typeof ch.stats !== 'object') ch.stats = {};
      ch.tons = num(ch.tons); ch.slots = num(ch.slots); ch.base = num(ch.base, 1);
      ch.desc = ch.desc == null ? '' : String(ch.desc);
    });
    c.modules.forEach(m => {
      m.name = m.name == null ? 'Sin nombre' : String(m.name);
      if (!m.stats || typeof m.stats !== 'object') m.stats = {};
      if (!Array.isArray(m.types)) m.types = [];
      if (!Array.isArray(m.classes)) m.classes = [];
      if (!Array.isArray(m.traits)) m.traits = [];
      if (!C.CAT1[m.cat]) m.cat = 'sistema';
      if (m.weapon && typeof m.weapon !== 'object') m.weapon = null;
      if (m.weapon) { m.weapon.melee = !!m.weapon.melee; m.weapon.range = num(m.weapon.range); if (m.weapon.damage == null) m.weapon.damage = 0; }
      m.slots = num(m.slots); if (m.tons == null) m.tons = 0; m.unique = !!m.unique;
      m.desc = m.desc == null ? '' : String(m.desc);
    });
    c.options.forEach(g => {
      g.name = g.name == null ? 'Opción' : String(g.name);
      if (!Array.isArray(g.types)) g.types = [];
      if (!Array.isArray(g.choices)) g.choices = [];
      g.desc = g.desc == null ? '' : String(g.desc);
      g.choices.forEach(o => {
        o.name = o.name == null ? 'Alternativa' : String(o.name);
        if (!o.stats || typeof o.stats !== 'object') o.stats = {};
        if (!Array.isArray(o.traits)) o.traits = [];
        o.slots = num(o.slots); if (o.tons == null) o.tons = 0; o.visual = o.visual || '';
      });
    });
    c.terrain.forEach(t => {
      t.name = t.name == null ? 'Terreno' : String(t.name);
      t.color = HEX.test(t.color) ? t.color : '#8fa8c8';
      t.shape = t.shape === 'ellipse' ? 'ellipse' : 'rect';
      t.w = Math.max(0.25, num(t.w, 5)); t.h = Math.max(0.25, num(t.h, 4));
      t.los = !!t.los; t.difficult = !!t.difficult; t.impassable = !!t.impassable;
      t.cover = C.COVER[t.cover] ? t.cover : 'none';
    });
    return c;
  }
  function normBuild(b) {
    b = b && typeof b === 'object' ? b : {};
    b.name = b.name == null ? 'Unidad' : String(b.name);
    if (!b.options || typeof b.options !== 'object') b.options = {};
    if (!Array.isArray(b.modules)) b.modules = [];
    b.order = num(b.order);
    return b;
  }
  function normMesa(m) {
    m = m && typeof m === 'object' ? m : {};
    if (!Array.isArray(m.deps)) m.deps = [];
    if (!Array.isArray(m.terrain)) m.terrain = [];
    m.round = Math.max(1, Math.round(num(m.round, 1)));
    m.terrain.forEach(t => { t.shape = t.shape === 'ellipse' ? 'ellipse' : 'rect'; t.rot = num(t.rot); t.w = Math.max(0.25, num(t.w, 4)); t.h = Math.max(0.25, num(t.h, 4)); t.x = num(t.x); t.y = num(t.y); if (!t.type) t.type = t.kind || 'edificio'; });
    m.deps.forEach(d => { d.x = num(d.x); d.y = num(d.y); if (!d.dmg || typeof d.dmg !== 'object') d.dmg = {}; d.act = !!d.act; });
    if (!m.matFit) m.matFit = 'slice';
    return m;
  }

  const S = {
    cat: normCat(LS.get(K.cat, null) || clone(F.catalog)),
    builds: (LS.get(K.builds, null) || clone(F.builds)).map(normBuild),
    mesa: normMesa(LS.get(K.mesa, null) || clone(F.mesa)),
    art: LS.get(K.art, {}) || {},
    ui: Object.assign({
      view: 'hangar', sel: 'u-bravo', admin: 'chasis', adminSel: {}, admPane: 'list',
      mesaSel: 'd2', mesaKind: 'dep', mode: 'mov', sheetTab: 'stats', deploySide: 'azul', target: null
    }, LS.get(K.ui, {}))
  };
  S.ui.layers = Object.assign({ mov: true, salto: true, armas: true, rejilla: true, zonas: true }, S.ui.layers || {});
  if (!S.ui.adminSel || typeof S.ui.adminSel !== 'object') S.ui.adminSel = {};
  ['confirm', 'sheet', 'measure', 'plan', 'aq'].forEach(k => { S.ui[k] = k === 'aq' ? '' : null; });

  function saveUI() {
    const u = Object.assign({}, S.ui);
    ['confirm', 'sheet', 'measure', 'plan', 'aq'].forEach(k => delete u[k]);
    LS.set(K.ui, u);
  }

  R.actions = R.actions || {};
  R.changes = R.changes || {};
  R.inputs = R.inputs || {};
  R.sheets = R.sheets || {};

  R.state = {
    S, K, normCat, normBuild, normMesa, saveUI,
    unit: () => S.cat.meta.unit || '″',
    statOf: id => byId(S.cat.stats, id),
    statShort: id => { const s = byId(S.cat.stats, id); return s ? s.short : String(id).toUpperCase(); },
    typeOf: id => byId(S.cat.types, id),
    classOf: id => byId(S.cat.classes, id),
    terType: id => byId(S.cat.terrain, id) || S.cat.terrain[0] || { id: 'x', name: 'Terreno', color: '#8fa8c8', shape: 'rect', w: 4, h: 4, los: false, cover: 'none', difficult: false, impassable: false },
    groupsFor: typeId => S.cat.options.filter(g => !g.types.length || g.types.includes(typeId))
  };
})(window.Raul = window.Raul || {});
