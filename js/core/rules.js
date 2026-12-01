/* Reglas: calcula la ficha final de una unidad a partir del catálogo.
   Es la única fuente de verdad para hangar y mesa: si cambia una regla, cambia acá. */
(function (R) {
  'use strict';
  const { byId, num, fmt, sv, sgn, tns } = R.util;
  const st = R.state;

  /**
   * @param {object} b  unidad { chassisId, options: {grupo: alternativa}, modules: [ids] }
   * @returns ficha con atributos finales, ranuras/toneladas usadas, armas, rasgos y problemas.
   */
  function compute(b) {
    const S = st.S, c = S.cat;
    const r = { b, issues: [], weapons: [], traits: [], mods: [], opts: [], slotsUsed: 0, tonsUsed: 0, stats: {}, base: {}, visual: '' };
    const ch = byId(c.chassis, b.chassisId);
    r.ch = ch;
    if (!ch) { r.issues.push('El chasis de esta unidad ya no existe en el catálogo.'); r.valid = false; return r; }
    const cls = ch.classId;
    r.cls = st.classOf(cls);
    r.type = st.typeOf(ch.typeId);
    c.stats.forEach(s => { r.stats[s.id] = num(ch.stats[s.id]); });
    r.base = Object.assign({}, r.stats);
    const addStats = x => { const m = x.stats || {}; Object.keys(m).forEach(k => { if (k in r.stats) r.stats[k] += num(m[k]); }); };

    st.groupsFor(ch.typeId).forEach(g => {
      const choice = byId(g.choices, (b.options || {})[g.id]) || g.choices[0];
      if (!choice) return;
      r.opts.push({ g, choice });
      r.slotsUsed += num(choice.slots);
      r.tonsUsed += sv(choice.tons, cls);
      addStats(choice);
      choice.traits.forEach(t => r.traits.push(t));
      if (choice.visual) r.visual = choice.visual;
    });

    const seen = {};
    (b.modules || []).forEach((mid, i) => {
      const m = byId(c.modules, mid);
      if (!m) { r.issues.push('Hay un módulo instalado que ya no existe en el catálogo.'); r.mods.push({ missing: true, idx: i, id: mid, problems: ['borrado del catálogo'] }); return; }
      const e = { m, idx: i, slots: num(m.slots), tons: sv(m.tons, cls), problems: [] };
      if (m.types.length && !m.types.includes(ch.typeId)) e.problems.push('no es compatible con ' + (r.type ? r.type.name : 'este tipo'));
      if (m.classes.length && !m.classes.includes(cls)) e.problems.push('no va en clase ' + (r.cls ? r.cls.name : cls));
      if (m.unique && seen[m.id]) e.problems.push('es único (uno por unidad)');
      seen[m.id] = true;
      e.problems.forEach(p => r.issues.push(m.name + ' ' + p + '.'));
      r.slotsUsed += e.slots;
      r.tonsUsed += e.tons;
      addStats(m);
      if (m.weapon) r.weapons.push({ name: m.name, idx: i, melee: !!m.weapon.melee, range: m.weapon.melee ? 0 : num(m.weapon.range), damage: sv(m.weapon.damage, cls), traits: m.traits });
      else m.traits.forEach(t => r.traits.push(t));
      r.mods.push(e);
    });

    if (r.slotsUsed > ch.slots) r.issues.push(`Ranuras excedidas: ${fmt(r.slotsUsed)} de ${fmt(ch.slots)}.`);
    if (r.tonsUsed > ch.tons + 1e-9) r.issues.push(`Tonelaje excedido: ${fmt(r.tonsUsed)} de ${fmt(ch.tons)} t.`);
    Object.keys(r.stats).forEach(k => { r.stats[k] = Math.max(0, r.stats[k]); });
    r.valid = r.issues.length === 0;
    return r;
  }

  /** Resumen legible del efecto de un módulo o alternativa para una clase. */
  function effParts(x, cls) {
    const u = st.unit();
    const p = [];
    if (x.weapon) p.push(x.weapon.melee ? `CaC · daño ${fmt(sv(x.weapon.damage, cls))}` : `${fmt(x.weapon.range)}${u} · daño ${fmt(sv(x.weapon.damage, cls))}`);
    const sl = num(x.slots); if (sl) p.push(`${fmt(sl)} ran.`);
    const t = sv(x.tons, cls); if (t) p.push(tns(t));
    st.S.cat.stats.forEach(s => { const v = num((x.stats || {})[s.id]); if (v) p.push(`${sgn(v)} ${s.short}`); });
    return p;
  }

  R.rules = { compute, effParts };
})(window.Raul = window.Raul || {});
