/* Persistencia. Siempre guarda en este navegador (localStorage).
   Si la consola está publicada como Artifact de Claude con base compartida,
   además sincroniza catálogo y unidades para todos los que la abren.
   La mesa de guerra queda siempre local: es un banco de pruebas personal. */
(function (R) {
  'use strict';
  const { $, clone, num, LS } = R.util;
  const st = R.state;
  const S = st.S, K = st.K;

  const P = R.sync = {
    mode: 'local', db: null, dl: null, ro: false, state: 'local',
    ct: 0, cf: 0, bt: {}, bf: {}, del: new Set(), chains: {}, gotC: false, gotB: false, loadTimer: 0
  };
  const SYNC = {
    local: ['Local', 'Guardado en este navegador. Exportá en Admin › Datos para pasarlo a otra máquina.'],
    link: ['Enlazando', 'Conectando con la base compartida.'],
    ok: ['Sincronizado', 'Guardado en la base compartida: quien abra esta consola ve lo mismo.'],
    saving: ['Guardando', 'Enviando cambios a la base compartida.'],
    ro: ['Solo lectura', 'Podés probar cambios, pero no se guardan en la base compartida.'],
    slow: ['Sin señal', 'La base compartida no responde. Lo que ves puede estar desactualizado.'],
    err: ['Error', 'No se pudo guardar el último cambio. Probá de nuevo en un rato.']
  };
  function setSync(s) {
    P.state = s;
    const el = $('#sync'); if (!el) return;
    el.dataset.s = s;
    el.querySelector('span').textContent = SYNC[s][0];
    el.title = SYNC[s][1];
    el.setAttribute('aria-label', 'Estado de guardado: ' + SYNC[s][0] + '. ' + SYNC[s][1]);
  }
  P.setSync = setSync;
  P.describe = () => SYNC[P.state] ? SYNC[P.state][1] : '';

  /* Una escritura a la vez por documento, con un reintento si la base está ocupada. */
  function chain(path, fn) { const prev = P.chains[path] || Promise.resolve(); const next = prev.then(fn, fn); P.chains[path] = next.catch(() => {}); return next; }
  async function retry(fn) {
    try { return await fn(); }
    catch (e) { if (e && e.code === 'unavailable') { await new Promise(res => setTimeout(res, 400 + Math.random() * 700)); return fn(); } throw e; }
  }
  const idle = () => !P.ct && !P.cf && !Object.keys(P.bt).length && !Object.values(P.bf).some(v => v > 0) && !Object.keys(P.art.t).length && !Object.values(P.art.f).some(v => v > 0);
  const doneSaving = () => { if (P.mode === 'db' && idle()) setSync(P.ro ? 'ro' : 'ok'); };
  function writeErr(e) {
    const code = e && e.code;
    if (code === 'invalid_argument') { P.ro = true; setSync('ro'); R.app.toast('No tenés permiso para guardar en la base compartida. Tus cambios quedan solo en esta pestaña.'); }
    else if (code === 'quota_exceeded') { setSync('err'); R.app.toast('La base compartida está llena. Borrá unidades que no uses e intentá de nuevo.'); }
    else if (code === 'revoked') { P.mode = 'local'; setSync('local'); }
    else setSync('err');
  }

  P.catalogChanged = function () {
    LS.set(K.cat, S.cat);
    if (P.mode !== 'db' || P.ro) return;
    clearTimeout(P.ct); setSync('saving');
    P.ct = setTimeout(async () => {
      P.ct = 0; P.cf++;
      const data = { catalog: clone(S.cat), savedAt: Date.now() };
      try { await chain('config/catalog', () => retry(() => P.db.doc('config/catalog').set(data))); }
      catch (e) { writeErr(e); }
      finally { P.cf--; doneSaving(); }
    }, 700);
  };
  P.buildChanged = function (id) {
    LS.set(K.builds, S.builds);
    if (P.mode !== 'db' || P.ro) return;
    clearTimeout(P.bt[id]); setSync('saving');
    P.bt[id] = setTimeout(async () => {
      delete P.bt[id];
      const b = S.builds.find(x => x.id === id); if (!b) { doneSaving(); return; }
      P.bf[id] = (P.bf[id] || 0) + 1;
      const data = clone(b);
      try { await chain('builds/' + id, () => retry(() => P.db.doc('builds/' + id).set(data))); }
      catch (e) { writeErr(e); }
      finally { P.bf[id]--; doneSaving(); }
    }, 600);
  };
  P.buildDeleted = function (id) {
    LS.set(K.builds, S.builds);
    if (P.mode !== 'db' || P.ro) return;
    clearTimeout(P.bt[id]); delete P.bt[id];
    P.del.add(id); setSync('saving');
    chain('builds/' + id, () => retry(() => P.db.doc('builds/' + id).delete()))
      .catch(writeErr)
      .finally(() => { setTimeout(() => P.del.delete(id), 4000); doneSaving(); });
  };
  P.saveMesa = () => LS.set(K.mesa, S.mesa);

  /* Imágenes del catálogo (arte de chasis, íconos, miniaturas, terreno): un documento por imagen. */
  P.art = { t: {}, f: {}, del: new Set() };
  P.artChanged = function (key) {
    LS.set(K.art, S.art);
    if (P.mode !== 'db' || P.ro) return;
    const A = P.art;
    clearTimeout(A.t[key]); setSync('saving');
    A.t[key] = setTimeout(async () => {
      delete A.t[key];
      A.f[key] = (A.f[key] || 0) + 1;
      const v = S.art[key];
      try {
        if (v) await chain('art/' + key, () => retry(() => P.db.doc('art/' + key).set({ src: v.src, name: v.name || '', savedAt: Date.now() })));
        else { A.del.add(key); await chain('art/' + key, () => retry(() => P.db.doc('art/' + key).delete())); }
      } catch (e) { writeErr(e); }
      finally { A.f[key]--; setTimeout(() => A.del.delete(key), 4000); doneSaving(); }
    }, 300);
  };

  /* Arranque de la base compartida (solo existe dentro del visor de Artifacts). */
  P.boot = async function () {
    const cl = window.claude;
    if (!cl || typeof cl.use !== 'function') { setSync('local'); return; }
    setSync('link');
    cl.use('downloads').then(d => { P.dl = d; }).catch(() => {});
    let db = null;
    try { db = await cl.use('db'); } catch (e) { db = null; }
    if (!db) { setSync('local'); return; }
    P.db = db; P.mode = 'db';
    try {
      const user = await cl.use('user');
      if (user) { const can = await user.can('data.write'); if (can === false) P.ro = true; }
    } catch (e) { /* sin datos de permisos: decide la primera escritura */ }
    P.loadTimer = setTimeout(() => { if (!(P.gotC && P.gotB)) setSync('slow'); }, 10000);
    const ready = () => { if (P.gotC && P.gotB) { clearTimeout(P.loadTimer); if (idle()) setSync(P.ro ? 'ro' : 'ok'); } };
    const fail = e => {
      clearTimeout(P.loadTimer);
      if (e && /revoked|not_granted|capability_disabled|capability_removed/.test(e.code)) { P.mode = 'local'; setSync('local'); }
      else setSync('slow');
    };
    db.doc('config/catalog').onSnapshot(snap => {
      if (!P.ct && !P.cf) {
        const d = snap.exists ? snap.data() : null;
        const next = d && d.catalog ? st.normCat(clone(d.catalog)) : st.normCat(clone(R.FACTORY.catalog));
        if (JSON.stringify(next) !== JSON.stringify(S.cat)) { S.cat = next; LS.set(K.cat, S.cat); R.app.softRerender(); }
      }
      if (!snap.metadata.fromCache) { P.gotC = true; ready(); }
    }, fail);
    db.collection('builds').onSnapshot(qs => {
      const map = new Map();
      qs.docs.forEach(d => { const b = clone(d.data() || {}); b.id = d.id; map.set(d.id, b); });
      S.builds.forEach(b => { if (P.bt[b.id] || P.bf[b.id] > 0) map.set(b.id, b); });
      P.del.forEach(id => map.delete(id));
      const next = Array.from(map.values()).map(st.normBuild).sort((a, b) => num(a.order) - num(b.order) || String(a.id).localeCompare(String(b.id)));
      if (JSON.stringify(next) !== JSON.stringify(S.builds)) { S.builds = next; LS.set(K.builds, S.builds); R.app.softRerender(); }
      if (!qs.metadata.fromCache) { P.gotB = true; ready(); }
    }, fail);
    db.collection('art').onSnapshot(qs => {
      const A = P.art; const next = {};
      qs.docs.forEach(d => { const v = d.data() || {}; if (typeof v.src === 'string' && /^data:image\//.test(v.src)) next[d.id] = { src: v.src, name: String(v.name || '') }; });
      Object.keys(S.art).forEach(k => { if (A.t[k] || A.f[k] > 0) { if (S.art[k]) next[k] = S.art[k]; else delete next[k]; } });
      A.del.forEach(k => delete next[k]);
      if (JSON.stringify(next) !== JSON.stringify(S.art)) { S.art = next; LS.set(K.art, S.art); R.app.softRerender(); }
    }, fail);
  };
})(window.Raul = window.Raul || {});
