/* Cascarón: navegación, hojas emergentes, menús, foco, avisos accesibles, eventos y arranque. */
(function (R) {
  'use strict';
  const { $, $$, esc } = R.util;
  const st = R.state, S = st.S, art = R.art;
  const VIEWS = ['hangar', 'mesa', 'admin'];
  const TITLES = { hangar: 'Hangar', mesa: 'Mesa de guerra', admin: 'Admin' };
  const app = R.app = { pendingRender: false };

  /* ---------- avisos ---------- */
  app.toast = function (msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(app.toast.t); app.toast.t = setTimeout(() => t.classList.remove('show'), 3400);
  };
  app.announce = function (msg) {
    const el = $('#sr-live'); if (!el || !msg) return;
    el.textContent = ''; clearTimeout(app.announce.t);
    app.announce.t = setTimeout(() => { el.textContent = msg; }, 50);
  };
  app.renderLogo = function () {
    const n = String(S.cat.meta.gameName || '').trim() || 'Raul', up = n.toUpperCase();
    $('#logo-word').textContent = up.length > 1 ? up.slice(0, -1) : up;
    $('#logo-mod').textContent = up.length > 1 ? up.slice(-1) : '';
    $('#logo-slot').hidden = up.length < 2;
    $('#logo-name').textContent = n;
  };

  /* ---------- foco ---------- */
  app.captureFocus = function () {
    const a = document.activeElement;
    if (!a || a === document.body || !a.closest('#stage, #sheet')) return null;
    let start = null, end = null; try { start = a.selectionStart; end = a.selectionEnd; } catch (e) { /* n/a */ }
    return { id: a.id, act: a.dataset.act || '', path: a.dataset.path || '', cls: a.dataset.cls || '', root: a.dataset.root || '', v: a.dataset.v || '', start, end };
  };
  app.restoreFocus = function (f) {
    if (!f) return;
    let el = f.id ? document.getElementById(f.id) : null;
    if (!el && f.path) el = $$('[data-path]').find(x => x.dataset.path === f.path && (x.dataset.cls || '') === f.cls && (x.dataset.root || '') === f.root && (x.dataset.v || '') === f.v);
    if (!el || el.disabled || el === document.activeElement) return;
    el.focus({ preventScroll: true });
    try { if (f.start != null && el.setSelectionRange) el.setSelectionRange(f.start, f.end); } catch (e) { /* n/a */ }
  };
  app.withFocus = function (fn) { const f = app.captureFocus(); fn(); R.fx.mount(document); app.restoreFocus(f); };

  /* ---------- hojas emergentes ---------- */
  app.sheetHead = (title, sub) => `<div class="ph sheet-ph"><div style="min-width:0"><h2 id="sheet-h">${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</div><button type="button" class="iconbtn" data-act="closeSheet" aria-label="Cerrar">${art.icon('close')}</button></div>`;
  app.renderSheet = function () {
    const host = $('#sheet'), shell = $('#app'), sp = S.ui.sheet;
    if (!sp) { host.hidden = true; host.innerHTML = ''; shell.inert = false; return; }
    const html = R.sheets[sp.kind] ? R.sheets[sp.kind](sp) : '';
    if (!html) { S.ui.sheet = null; app.renderSheet(); return; }
    host.hidden = false; shell.inert = true;
    host.innerHTML = `<div class="sheet-wrap"><div class="sheet-back" data-act="closeSheet"></div><div class="panel sheet ${sp.kind === 'newUnit' ? 'wide' : ''}" data-frame="octagon" role="dialog" aria-modal="true" aria-labelledby="sheet-h">${html}</div></div>`;
    R.fx.mount(host);
  };
  app.openSheet = function (spec, opener) {
    closeMenus();
    S.ui.sheet = spec; app._opener = opener || null;
    app.renderSheet();
    const first = $('#sheet .scroll input:not([type=radio]), #sheet .scroll input:checked, #sheet .pk-item:not(:disabled), #sheet .scroll .btn, #sheet .scroll button') || $('#sheet [data-act="closeSheet"].iconbtn');
    if (first) first.focus();
  };
  app.closeSheet = function (restore) {
    if (!S.ui.sheet) return;
    S.ui.sheet = null; if (S.ui.confirm === 'delBuild') S.ui.confirm = null;
    app.renderSheet();
    if (restore !== false && app._opener) {
      const o = app._opener;
      const el = o.isConnected ? o : (o.id ? document.getElementById(o.id) : null);
      if (el) el.focus({ preventScroll: true });
    }
  };
  function closeMenus(except) { $$('details.dd[open]').forEach(d => { if (d !== except) d.removeAttribute('open'); }); }

  /* ---------- render y navegación ---------- */
  app.render = function () {
    const f = app.captureFocus();
    $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + S.ui.view; });
    $$('.tab').forEach(t => t.setAttribute('aria-current', t.dataset.v === S.ui.view ? 'page' : 'false'));
    document.title = `${TITLES[S.ui.view]} · Hangar ${String(S.cat.meta.gameName || 'Raul').trim() || 'Raul'}`;
    if (S.ui.view === 'hangar') R.hangar.render(); else if (S.ui.view === 'mesa') R.mesa.render(); else R.admin.render();
    R.fx.mount(document);
    app.restoreFocus(f);
    st.saveUI();
  };
  app.softRerender = function () {
    if (R.mesa.isDragging()) { app.pendingRender = true; return; }
    app.renderLogo(); app.render();
    if (S.ui.sheet) app.withFocus(app.renderSheet);
  };
  app.go = function (v) {
    if (!VIEWS.includes(v)) return;
    const changed = v !== S.ui.view;
    S.ui.view = v; S.ui.confirm = null;
    if (S.ui.sheet) { S.ui.sheet = null; app.renderSheet(); }
    try { if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); } catch (e) { /* sin historial */ }
    if (changed) R.fx.enterNext = true;
    app.render();
    if (changed) { const m = $('#stage'); if (m) m.focus({ preventScroll: true }); app.announce(TITLES[v]); }
  };

  Object.assign(R.actions, {
    view: el => app.go(el.dataset.v),
    cancel: () => { S.ui.confirm = null; app.render(); },
    closeSheet: () => app.closeSheet()
  });

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const dd = e.target.closest('details.dd');
    closeMenus(dd);
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled) return;
    const fn = R.actions[a.dataset.act]; if (!fn) return;
    if (a.tagName === 'A' || a.tagName === 'BUTTON') e.preventDefault();
    fn(a, e);
  });
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.dd') && e.target.open) closeMenus(e.target); }, true);
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.change && R.changes[el.dataset.change]) { R.changes[el.dataset.change](el, e); return; }
    if (el.dataset && el.dataset.path && el.closest('#view-admin')) R.admin.bind(el, 'change');
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset && el.dataset.input && R.inputs[el.dataset.input]) { R.inputs[el.dataset.input](el, e); return; }
    if (el.dataset && el.dataset.path && el.closest('#view-admin')) R.admin.bind(el, 'input');
  });
  document.addEventListener('keydown', e => {
    const tab = e.target.closest && e.target.closest('[role="tab"]');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const tabs = $$('[role="tab"]', tab.parentElement), i = tabs.indexOf(tab);
      tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click(); e.preventDefault(); return;
    }
    const tr = e.target.closest && e.target.closest('tr[data-act]');
    if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); R.actions[tr.dataset.act](tr, e); return; }
    if (e.key === 'Escape') {
      const open = $('details.dd[open]');
      if (open) { open.removeAttribute('open'); const s = open.querySelector('summary'); if (s) s.focus(); return; }
      if (S.ui.sheet) { app.closeSheet(); return; }
      if (S.ui.confirm) { S.ui.confirm = null; app.render(); return; }
      if (S.ui.view === 'mesa' && R.mesa.isWide()) R.mesa.escape();
      return;
    }
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (S.ui.view === 'mesa' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); R.mesa.undo(); }
  });
  document.addEventListener('mouseover', e => { const tr = e.target.closest && e.target.closest('tr[data-tgt]'); if (tr) R.mesa.setHover(tr.dataset.tgt); });
  document.addEventListener('mouseout', e => { const tr = e.target.closest && e.target.closest('tr[data-tgt]'); if (tr && !(e.relatedTarget && tr.contains(e.relatedTarget))) R.mesa.setHover(null); });
  document.addEventListener('focusin', e => { const tr = e.target.closest && e.target.closest('tr[data-tgt]'); R.mesa.setHover(tr ? tr.dataset.tgt : null); });
  let rsT = 0, wasWide = R.mesa.isWide();
  window.addEventListener('resize', () => {
    clearTimeout(rsT);
    rsT = setTimeout(() => {
      const wide = R.mesa.isWide();
      if (S.ui.view === 'mesa') { if (wide !== wasWide) app.render(); else R.mesa.resize(); }
      wasWide = wide;
    }, 120);
  });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h) && h !== S.ui.view) app.go(h); });

  /* ---------- arranque ---------- */
  document.documentElement.lang = 'es-AR';
  const h0 = (location.hash || '').slice(1);
  if (VIEWS.includes(h0)) S.ui.view = h0;
  if (!VIEWS.includes(S.ui.view)) S.ui.view = 'hangar';
  app.renderLogo();
  app.render();
  R.sync.boot();
  if (R.arwes) R.fx.attach();
})(window.Raul = window.Raul || {});
