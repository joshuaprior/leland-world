// A simple list menu for shops, upgrades, skills and the pause screen.
// Mouse: click. Keyboard: W/S or arrows + E/Enter, Esc/Q to close. Controller: D-pad/stick + ✕, ○ to close.
(() => {
  const M = LW.menu = { isOpen: false, sel: 0, items: [], cfg: null, stack: [] };
  // money with icons, so prices are easy to read: "🔩 25 scrap + ⚙️ 2 parts"
  const ICON_SCRAP = '🔩', ICON_PARTS = '⚙️';
  M.money = (t) => String(t).replace(/(\d+)\s+scrap\b/gi, ICON_SCRAP + ' $1 scrap').replace(/(\d+)\s+(parts?)\b/gi, ICON_PARTS + ' $1 $2');
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  // Opening a menu while another is open makes it a sub-menu: closing it (Esc, ○) goes back.
  M.open = (cfg) => {
    if (M.isOpen && M.cfg) M.stack.push({ cfg: M.cfg, sel: M.sel });
    else M.stack = [];
    M.cfg = cfg; M.isOpen = true;
    M.sel = cfg.items.findIndex((i) => !i.header && !i.disabled);
    if (M.sel < 0) M.sel = Math.max(0, cfg.items.findIndex((i) => !i.header));
    LW.weapons.firing = false; LW.weapons.drawing = false;
    M.render();
    $('menu').style.display = 'flex';
    if (document.pointerLockElement) { LW.menuUnlock = true; document.exitPointerLock(); }
  };
  M.refresh = () => { if (M.isOpen && M.cfg.rebuild) { M.cfg.items = M.cfg.rebuild(); } M.render(); };
  M.close = () => {
    if (!M.isOpen) return;
    if (M.cfg && M.cfg.onClose) M.cfg.onClose();
    if (M.stack.length) { // back to the parent menu
      const prev = M.stack.pop();
      M.cfg = prev.cfg; M.sel = prev.sel;
      M.refresh();
      return;
    }
    M.isOpen = false; $('menu').style.display = 'none';
    if (LW.relock) LW.relock();
  };
  M.render = () => {
    const c = M.cfg;
    const P = LW.player;
    let html = `<h2>${esc(c.title)}</h2>`;
    if (c.subtitle) html += `<p class="msub">${esc(typeof c.subtitle === 'function' ? c.subtitle() : c.subtitle)}</p>`;
    html += `<p class="mwallet">${ICON_SCRAP} Scrap ${P.scrap} · ${ICON_PARTS} Parts ${P.parts}${LW.prog.points ? ' · Skill points ' + LW.prog.points : ''}</p><ul>`;
    c.items.forEach((it, i) => {
      if (it.header) { html += `<li class="mhead">${esc(it.header)}</li>`; return; }
      html += `<li data-i="${i}" class="${i === M.sel ? 'sel' : ''} ${it.disabled ? 'off' : ''}"><b>${esc(M.money(it.label))}</b>${it.desc ? `<span>${esc(M.money(it.desc))}</span>` : ''}</li>`;
    });
    html += `</ul><p class="mhelp">${LW.usingPad ? (M.stack.length ? '✕ choose · ○ back' : '✕ choose · ○ close') : (M.stack.length ? 'Click or E to choose · Esc / Q to go back' : 'Click or E to choose · Esc / Q to close')}</p>`;
    $('menu').querySelector('.panel').innerHTML = html;
    $('menu').querySelectorAll('li[data-i]').forEach((li) => {
      li.onclick = (e) => { e.stopPropagation(); M.sel = +li.dataset.i; M.choose(); };
      li.onmouseenter = () => { M.sel = +li.dataset.i; M.highlight(); };
    });
  };
  M.highlight = () => $('menu').querySelectorAll('li[data-i]').forEach((li) => li.classList.toggle('sel', +li.dataset.i === M.sel));
  M.move = (d) => {
    const n = M.cfg.items.length;
    for (let k = 0; k < n; k++) {
      M.sel = (M.sel + d + n) % n;
      if (!M.cfg.items[M.sel].header) break;
    }
    M.highlight();
  };
  M.choose = () => {
    const it = M.cfg.items[M.sel];
    if (!it || it.header) return;
    if (it.disabled) { LW.audio.play('empty'); return; }
    const r = it.act();
    if (r === 'close') M.close();
    else M.refresh();
  };
  M.key = (code) => {
    if (code === 'KeyW' || code === 'ArrowUp') M.move(-1);
    else if (code === 'KeyS' || code === 'ArrowDown') M.move(1);
    else if (code === 'KeyE' || code === 'Enter' || code === 'Space') M.choose();
    else if (code === 'Escape' || code === 'KeyQ' || code === 'Tab') M.close();
  };
  // spend helper used by shops: returns true if paid
  M.pay = (scrap, parts = 0) => {
    const P = LW.player;
    if (P.scrap < scrap || P.parts < parts) { LW.hud.toast(`Need ${scrap} scrap${parts ? ' and ' + parts + ' parts' : ''}`); LW.audio.play('empty'); return false; }
    P.scrap -= scrap; P.parts -= parts; LW.audio.play('repair');
    return true;
  };
})();
