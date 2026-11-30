/* DVDCAD v6s — bảng neo (docked panel) cho add-in + sự kiện chọn đối tượng (tiếp dvd-addins.js / dvd-addins-ev.js)
   · DVDCAD.dock(id, { side: 'left' | 'right' | 'bottom', url | html, title, width | height, min, collapsed, open })
     → bảng neo chứa iframe (cùng nguồn, hoặc nguồn khai báo trong DVDCAD.dockOrigins / DVD_HOST.dockOrigins);
     kéo thanh chia để đổi cỡ, thu gọn / đóng; nút trên thanh trạng thái + lệnh DOCKPANELS (thẻ Xem › Bảng ▾) để bật lại.
     Bố cục (cỡ, mở / đóng, thu gọn) nhớ trong localStorage theo id ('dvd:dock:<id>').
   · DVDCAD.undock(id) · DVDCAD.docks() · DVDCAD.dockFrame(id) → contentWindow của iframe (kênh postMessage do add-in tự lo).
   · Vùng vẽ co lại đúng (canvas đổi cỡ, giữ tâm khung nhìn), không che dòng lệnh / thanh trạng thái; màn hình hẹp (≤ 900 px): ngăn trượt.
   · Sự kiện 'selectionChanged' (gom theo lệnh / theo lần nhấp), 'dockChanged', 'themeChanged'; DVDCAD.selectionInfo(), DVDCAD.setSelection(ds).
   · Giao diện tối / sáng (theo nền bản vẽ, nút ◐) áp cho khung bảng (thanh tiêu đề, viền); nội dung iframe tự lo.
   · v6t (G176): DVDCAD.propSection(id, { title, url, match, whenEmpty, … }) — mục của add-in trong bảng Thuộc tính (trên Chung / Hình học), cao theo nội dung ('dvdcad.propHeight').
   Xem ADDIN-API.md mục "Bảng neo (v6s)" và "Mục trong bảng Thuộc tính (v6t)". */
(function(){
  'use strict';
  const A = window.DVDAcad, API = window.DVDCAD; if(!A || !API || A._dock) return; A._dock = true;
  const emit = (n, ev) => { try{ if(A._addinEmit) A._addinEmit(n, ev); }catch(_){} return ev; };
  const has = n => !!(A._addinHas && A._addinHas(n));
  const ME = () => (typeof modelEntities !== 'undefined' ? modelEntities : []);
  const SEL = () => { try{ return selEnts; }catch(_){ return new Set(); } };
  const SIDES = { left: 1, right: 1, bottom: 1 };
  const HDR = 26, STRIP = 26, NARROW = 900;
  const LSK = id => 'dvd:dock:' + id;
  const loadLS = id => { try{ return JSON.parse(localStorage.getItem(LSK(id)) || 'null'); }catch(_){ return null; } };
  const saveLS = d => { try{ localStorage.setItem(LSK(d.id), JSON.stringify({ w: Math.round(d.w), h: Math.round(d.h), open: !!d.open, collapsed: !!d.collapsed })); }catch(_){} };
  const D = new Map();   // id → bảng
  let row = null, mid = null, C = {}, sbg = null, scrim = null, mq = null, drawer = null;

  /* ---------------- giao diện tối / sáng ---------------- */
  const theme = () => { try{ return plotMode ? 'light' : 'dark'; }catch(_){ return 'dark'; } };
  let curTheme = theme();
  function syncTheme(){ const t = theme(); if(row) row.dataset.theme = t; if(sbg) sbg.dataset.theme = t; { const p = document.getElementById('dvdProps'); if(p) p.dataset.theme = t; } if(t === curTheme) return; curTheme = t; emit('themeChanged', { theme: t }); }
  API.theme = theme;
  if(typeof window.syncDisplayToggles === 'function'){ const f0 = window.syncDisplayToggles; window.syncDisplayToggles = function(){ try{ return f0.apply(this, arguments); } finally { try{ syncTheme(); }catch(_){} } }; }
  for(const id of ['themeBtn', 'togPlot']){ const b = document.getElementById(id); if(b) b.addEventListener('click', () => setTimeout(syncTheme, 0)); }

  /* ---------------- CSS ---------------- */
  const css = document.createElement('style'); css.id = 'dvdDockCss';
  css.textContent = [
    '#dvdDockRow{flex:1 1 auto;min-height:0;display:flex;position:relative;overflow:hidden}',
    '#dvdDockRow,#dvdDockSB{--dk-bg:#2b313b;--dk-hd:#323946;--dk-line:#3f4754;--dk-ink:#dfe5ee;--dk-dim:#9aa4b2;--dk-hov:#3a4250;--dk-body:#1f242c}',
    '#dvdDockRow[data-theme=light],#dvdDockSB[data-theme=light]{--dk-bg:#e6eaf0;--dk-hd:#f5f7fa;--dk-line:#c3cad4;--dk-ink:#1d2530;--dk-dim:#5b6675;--dk-hov:#dde3ea;--dk-body:#ffffff}',
    '#dvdDockMid{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;position:relative}',
    '#dvdDockMid>.stage{flex:1 1 auto;min-height:0}',
    // dòng lệnh nổi luôn nằm trọn trong vùng vẽ (vùng vẽ hẹp lại khi có bảng neo + bảng Thuộc tính)
    'html.acad.dvd-props-on #dvdDockMid #dvdCmd:not(.dock){width:min(760px,calc(100% - 330px))}',
    '.dvd-dside{flex:0 0 auto;display:none;position:relative;background:var(--dk-bg);color:var(--dk-ink);box-sizing:border-box}',
    '.dvd-dside.has{display:flex}',
    '#dvdDockL,#dvdDockR{flex-direction:column;width:var(--dw,300px)}',
    '#dvdDockL{border-right:1px solid var(--dk-line)} #dvdDockR{border-left:1px solid var(--dk-line)}',
    '#dvdDockB{flex-direction:row;height:var(--dh,220px);border-top:1px solid var(--dk-line)}',
    '.dvd-dock{display:flex;flex-direction:column;min-width:0;min-height:0;flex:1 1 0;background:var(--dk-bg);color:var(--dk-ink);box-sizing:border-box}',
    '.dvd-dside>.dvd-dock+.dvd-dock{border-top:1px solid var(--dk-line)} #dvdDockB>.dvd-dock+.dvd-dock{border-top:none;border-left:1px solid var(--dk-line)}',
    '.dvd-dock.closed{display:none}',
    '.dvd-dock-h{flex:0 0 ' + HDR + 'px;height:' + HDR + 'px;display:flex;align-items:center;gap:2px;padding:0 3px 0 8px;background:var(--dk-hd);border-bottom:1px solid var(--dk-line);font:600 12px system-ui,"Segoe UI",sans-serif;user-select:none;cursor:default;box-sizing:border-box;overflow:hidden}',
    '.dvd-dock-h .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dvd-dock-h button{flex:0 0 auto;width:22px;height:20px;border:1px solid transparent;border-radius:3px;background:none;color:var(--dk-dim);cursor:pointer;font:600 12px system-ui,sans-serif;padding:0;display:grid;place-items:center;line-height:1}',
    '.dvd-dock-h button:hover{background:var(--dk-hov);border-color:var(--dk-line);color:var(--dk-ink)}',
    '.dvd-dock-b{flex:1 1 auto;min-height:0;position:relative;background:var(--dk-body)}',
    '.dvd-dock-b iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;display:block}',
    '.dvd-dock.col{flex:0 0 auto}',
    '.dvd-dock.col .dvd-dock-b{display:none}',
    '.dvd-dock.col .dvd-dock-h{cursor:pointer}',
    // cả cạnh thu gọn: dải đứng, tiêu đề dọc
    '#dvdDockL.allcol,#dvdDockR.allcol{--dw:' + STRIP + 'px !important}',
    '#dvdDockL.allcol .dvd-dock-h,#dvdDockR.allcol .dvd-dock-h{writing-mode:vertical-rl;flex:1 1 auto;height:auto;width:' + STRIP + 'px;padding:8px 0 3px;border-bottom:none;justify-content:flex-start}',
    '#dvdDockL.allcol .dvd-dock.col,#dvdDockR.allcol .dvd-dock.col{flex:1 1 0}',
    '#dvdDockB.allcol{--dh:' + HDR + 'px !important}',
    '#dvdDockB.allcol .dvd-dock.col{flex:1 1 0}',
    '#dvdDockB:not(.allcol) .dvd-dock.col{width:' + STRIP + 'px}',
    '#dvdDockB:not(.allcol) .dvd-dock.col .dvd-dock-h{writing-mode:vertical-rl;flex:1 1 auto;height:auto;width:' + STRIP + 'px;padding:8px 0 3px;border-bottom:none}',
    '.dvd-dock.col .dvd-dock-h [data-a=close]{display:none}',
    // thanh chia (kéo đổi cỡ)
    '.dvd-dsplit{position:absolute;z-index:3;background:transparent;touch-action:none}',
    '.dvd-dsplit:hover,#dvdDockRow.dragging .dvd-dsplit.act{background:rgba(61,154,232,.45)}',
    '#dvdDockL>.dvd-dsplit{top:0;bottom:0;right:-3px;width:6px;cursor:col-resize}',
    '#dvdDockR>.dvd-dsplit{top:0;bottom:0;left:-3px;width:6px;cursor:col-resize}',
    '#dvdDockB>.dvd-dsplit{left:0;right:0;top:-3px;height:6px;cursor:row-resize}',
    '.dvd-dside.allcol>.dvd-dsplit{display:none}',
    '#dvdDockRow.dragging iframe{pointer-events:none}',
    '#dvdDockRow.dragging{cursor:col-resize;user-select:none} #dvdDockRow.dragging.rows{cursor:row-resize}',
    // màn hình hẹp: ngăn trượt
    '#dvdDockScrim{display:none;position:absolute;inset:0;z-index:44;background:rgba(0,0,0,.35)}',
    '#dvdDockRow.narrow.drawer-on #dvdDockScrim{display:block}',
    '#dvdDockRow.narrow .dvd-dside{position:absolute;z-index:45;box-shadow:0 0 24px rgba(0,0,0,.45);transition:transform .18s ease-out;display:flex;visibility:hidden}',
    '#dvdDockRow.narrow .dvd-dside.drawer{visibility:visible;transform:none !important}',
    '#dvdDockRow.narrow #dvdDockL{left:0;top:0;bottom:0;width:min(86vw,var(--dw,300px));transform:translateX(-105%)}',
    '#dvdDockRow.narrow #dvdDockR{right:0;top:0;bottom:0;width:min(86vw,var(--dw,300px));transform:translateX(105%)}',
    '#dvdDockRow.narrow #dvdDockB{left:0;right:0;bottom:0;height:min(60%,var(--dh,220px));transform:translateY(105%)}',
    '#dvdDockRow.narrow .dvd-dock:not(.drawer){display:none}',
    '#dvdDockRow.narrow .dvd-dock.drawer{display:flex;flex:1 1 auto}',
    '#dvdDockRow.narrow .dvd-dock.drawer .dvd-dock-b{display:block}',
    '#dvdDockRow.narrow .dvd-dock.drawer .dvd-dock-h{writing-mode:horizontal-tb;width:auto;height:' + HDR + 'px;flex:0 0 ' + HDR + 'px;padding:0 3px 0 8px}',
    '#dvdDockRow.narrow .dvd-dsplit,#dvdDockRow.narrow [data-a=min]{display:none}',
    // nút trên thanh trạng thái
    '#dvdDockSB{display:flex;align-items:center;gap:1px;margin-right:4px}',
    '#dvdDockSB:empty{display:none}',
    '#dvdDockSB button{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#dvdDockSB.float{position:absolute;left:6px;bottom:6px;z-index:9;background:var(--dk-bg);border:1px solid var(--dk-line);border-radius:6px;padding:2px}',
    '#dvdDockSB.float button{height:24px;padding:0 8px;border-radius:4px;border:1px solid transparent;background:none;color:var(--dk-dim);font:600 11px system-ui,sans-serif;cursor:pointer}',
    '#dvdDockSB.float button.on{color:#5fb3ff}'
  ].join('\n');

  /* ---------------- khung: [trái][giữa: vùng vẽ + dưới][phải] ---------------- */
  const narrow = () => !!(mq && mq.matches);
  function ensureRow(){
    if(row) return;
    const stage = document.querySelector('.stage'); if(!stage) throw new Error('DVDCAD.dock: chưa có vùng vẽ');
    document.head.appendChild(css);
    row = document.createElement('div'); row.id = 'dvdDockRow';
    mid = document.createElement('div'); mid.id = 'dvdDockMid';
    const mk = (id, side) => { const c = document.createElement('div'); c.id = id; c.className = 'dvd-dside'; c.dataset.side = side;
      const sp = document.createElement('div'); sp.className = 'dvd-dsplit'; sp.title = 'Kéo để đổi cỡ bảng'; c.appendChild(sp); splitter(sp, side); return c; };
    C.left = mk('dvdDockL', 'left'); C.right = mk('dvdDockR', 'right'); C.bottom = mk('dvdDockB', 'bottom');
    scrim = document.createElement('div'); scrim.id = 'dvdDockScrim'; scrim.addEventListener('click', () => setDrawer(null));
    stage.parentNode.insertBefore(row, stage);
    mid.appendChild(stage); mid.appendChild(C.bottom);
    row.appendChild(C.left); row.appendChild(mid); row.appendChild(C.right); row.appendChild(scrim);
    // nút bật lại trên thanh trạng thái (không có thanh trạng thái: nhóm nút nổi góc vùng vẽ)
    sbg = document.createElement('span'); sbg.id = 'dvdDockSB';
    const sb = document.querySelector('#acadStatus .ac-sb');
    if(sb){ sb.insertBefore(sbg, sb.firstChild); } else { sbg.className = 'float'; mid.appendChild(sbg); }
    sbg.addEventListener('click', e => { const b = e.target.closest('[data-dock]'); if(b) sbClick(b.dataset.dock); });
    mq = window.matchMedia('(max-width: ' + NARROW + 'px)');
    const onMQ = () => apply(() => { row.classList.toggle('narrow', narrow()); setDrawer(null, true); });
    if(mq.addEventListener) mq.addEventListener('change', onMQ); else if(mq.addListener) mq.addListener(onMQ);
    row.classList.toggle('narrow', narrow());
    syncTheme(); addRibbonItem();
  }

  /* ---------------- cỡ, giữ tâm khung nhìn ---------------- */
  const cvW = () => { try{ return W(); }catch(_){ return 0; } }, cvH = () => { try{ return H(); }catch(_){ return 0; } };
  function keepCenter(w0, h0){
    try{ resize(); }catch(_){}
    const dw = cvW() - w0, dh = cvH() - h0;
    if((dw || dh) && w0 > 1 && h0 > 1){ try{ view.offsetX += dw / 2; view.offsetY += dh / 2; draw(); }catch(_){} }
  }
  function apply(fn){ const w0 = cvW(), h0 = cvH(); if(fn) fn(); layout(); keepCenter(w0, h0); }
  const maxW = () => Math.max(160, (row ? row.clientWidth : innerWidth) * 0.6);
  const maxH = () => Math.max(80, (mid ? mid.clientHeight : innerHeight) * 0.7);
  const clampW = (v, mn) => Math.round(Math.max(mn, Math.min(maxW(), v)));
  const clampH = (v, mn) => Math.round(Math.max(mn, Math.min(maxH(), v)));
  const onSide = s => [...D.values()].filter(d => d.side === s);
  function layout(){
    if(!row) return;
    for(const s of Object.keys(SIDES)){
      const c = C[s], all = onSide(s), vis = all.filter(d => d.open), exp = vis.filter(d => !d.collapsed);
      c.classList.toggle('has', vis.length > 0);
      c.classList.toggle('allcol', !narrow() && vis.length > 0 && !exp.length);
      for(const d of all){ d.el.classList.toggle('closed', !d.open); d.el.classList.toggle('col', !!d.collapsed); d.el.classList.toggle('drawer', drawer === d.id);
        const mb = d.el.querySelector('[data-a=min]'); mb.textContent = d.collapsed ? '□' : '–'; mb.title = d.collapsed ? 'Mở rộng' : 'Thu gọn'; }
      const dr = drawer && D.get(drawer);
      c.classList.toggle('drawer', !!(dr && dr.side === s));
      const ref = dr && dr.side === s ? [dr] : exp;
      const mn = Math.max(0, ...ref.map(d => d.min));
      if(s === 'bottom'){ if(ref.length) c.style.setProperty('--dh', clampH(Math.max(...ref.map(d => d.h)), mn) + 'px'); }
      else if(ref.length) c.style.setProperty('--dw', clampW(Math.max(...ref.map(d => d.w)), mn) + 'px');
    }
    row.classList.toggle('drawer-on', !!drawer);
    syncSB();
  }

  /* ---------------- thanh chia ---------------- */
  function splitter(sp, side){
    let drag = null;
    sp.addEventListener('pointerdown', e => {
      if(e.button !== 0 || narrow()) return; e.preventDefault(); e.stopPropagation();
      const exp = onSide(side).filter(d => d.open && !d.collapsed); if(!exp.length) return;
      try{ sp.setPointerCapture(e.pointerId); }catch(_){}
      drag = { id: e.pointerId, exp }; sp.classList.add('act'); row.classList.add('dragging'); row.classList.toggle('rows', side === 'bottom');
    });
    sp.addEventListener('pointermove', e => {
      if(!drag || e.pointerId !== drag.id) return;
      const r = C[side].getBoundingClientRect(), mn = Math.max(...drag.exp.map(d => d.min));
      apply(() => { for(const d of drag.exp){ if(side === 'left') d.w = clampW(e.clientX - r.left, mn); else if(side === 'right') d.w = clampW(r.right - e.clientX, mn); else d.h = clampH(r.bottom - e.clientY, mn); } });
    });
    const end = e => { if(!drag || (e && e.pointerId !== drag.id)) return; const ex = drag.exp; drag = null; sp.classList.remove('act'); row.classList.remove('dragging', 'rows');
      for(const d of ex){ saveLS(d); changed(d, 'resize'); } };
    sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end); sp.addEventListener('lostpointercapture', end);
  }

  /* ---------------- trạng thái ---------------- */
  const info = d => ({ id: d.id, side: d.side, title: d.title, url: d.url, open: !!d.open, collapsed: !!d.collapsed, width: Math.round(d.w), height: Math.round(d.h), drawer: drawer === d.id,
    size: (() => { const r = d.el.getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height) }; })() });
  function changed(d, reason){ emit('dockChanged', Object.assign(info(d), { reason })); }
  function setOpen(d, v){ v = !!v; if(d.open === v && !(v && d.collapsed)) return; apply(() => { d.open = v; if(v) d.collapsed = false; if(!v && drawer === d.id) drawer = null; }); saveLS(d); changed(d, v ? 'open' : 'close'); }
  function setCol(d, v){ v = !!v; if(d.collapsed === v && d.open) return; apply(() => { d.collapsed = v; d.open = true; }); saveLS(d); changed(d, v ? 'collapse' : 'expand'); }
  function setDrawer(id, quiet){ const d = id && D.get(id); if(d && !d.open){ d.open = true; saveLS(d); }
    const prev = drawer; drawer = d ? d.id : null; if(prev === drawer) { layout(); return; } layout(); if(!quiet){ if(d) changed(d, 'drawer'); else if(prev && D.get(prev)) changed(D.get(prev), 'drawer'); } }
  function sbClick(id){ const d = D.get(id); if(!d) return;
    if(narrow()){ setDrawer(drawer === id ? null : id); return; }
    if(!d.open) setOpen(d, true); else if(d.collapsed) setCol(d, false); else setOpen(d, false); }
  function syncSB(){
    if(!sbg) return;
    const all = [...D.values()];
    const want = all.map(d => d.id).join('\u0001'); if(sbg.dataset.k !== want){ sbg.dataset.k = want; sbg.innerHTML = '';
      for(const d of all){ const b = document.createElement('button'); b.type = 'button'; b.dataset.dock = d.id; sbg.appendChild(b); } }
    for(const b of sbg.querySelectorAll('[data-dock]')){ const d = D.get(b.dataset.dock); if(!d) continue;
      b.textContent = d.title; b.title = 'Bảng neo: ' + d.title + (narrow() ? '' : d.open ? (d.collapsed ? ' (đang thu gọn — bấm để mở rộng)' : ' (bấm để đóng)') : ' (bấm để mở)');
      b.classList.toggle('on', narrow() ? drawer === d.id : !!d.open); }
  }

  /* ---------------- nguồn của iframe ---------------- */
  API.dockOrigins = [];
  const allowed = () => [].concat(API.dockOrigins || [], (window.DVD_HOST && window.DVD_HOST.dockOrigins) || []).map(o => { try{ return new URL(o).origin; }catch(_){ return null; } }).filter(Boolean);
  function resolveUrl(u){
    let url; try{ url = new URL(String(u), document.baseURI); }catch(_){ throw new Error('DVDCAD.dock: địa chỉ không hợp lệ: ' + u); }
    if(url.href === 'about:blank') return url.href;
    if(url.protocol === 'file:' && location.protocol === 'file:') return url.href;
    if(!/^https?:$/.test(url.protocol)) throw new Error('DVDCAD.dock: chỉ nhận http(s): ' + url.protocol);
    if(url.origin !== location.origin && !allowed().includes(url.origin)) throw new Error('DVDCAD.dock: nguồn ' + url.origin + ' chưa khai báo — thêm vào DVDCAD.dockOrigins (hoặc DVD_HOST.dockOrigins) trước khi neo');
    return url.href;
  }
  function navigate(d, o){
    if(o.html != null){ d.url = null; d.fr.removeAttribute('src'); d.fr.srcdoc = String(o.html); return; }
    if(o.url == null) return;
    const href = resolveUrl(o.url); if(href === d.url) return;
    d.fr.removeAttribute('srcdoc'); d.url = href; d.fr.src = href;
  }

  /* ---------------- dựng một bảng ---------------- */
  function build(d){
    const el = document.createElement('section'); el.className = 'dvd-dock'; el.dataset.dock = d.id; el.setAttribute('role', 'complementary');
    const h = document.createElement('div'); h.className = 'dvd-dock-h';
    const t = document.createElement('span'); t.className = 't'; h.appendChild(t);
    const bMin = document.createElement('button'); bMin.type = 'button'; bMin.dataset.a = 'min'; h.appendChild(bMin);
    const bX = document.createElement('button'); bX.type = 'button'; bX.dataset.a = 'close'; bX.textContent = '✕'; bX.title = 'Đóng (bật lại ở thanh trạng thái)'; h.appendChild(bX);
    const b = document.createElement('div'); b.className = 'dvd-dock-b';
    const fr = document.createElement('iframe'); fr.setAttribute('allow', 'clipboard-read; clipboard-write; fullscreen'); fr.setAttribute('allowfullscreen', ''); b.appendChild(fr);
    el.appendChild(h); el.appendChild(b);
    h.addEventListener('click', e => { const a = e.target.closest('[data-a]'); const dd = D.get(d.id); if(!dd) return;
      if(a && a.dataset.a === 'close'){ if(narrow()) setDrawer(null); else setOpen(dd, false); return; }
      if(a && a.dataset.a === 'min'){ setCol(dd, !dd.collapsed); return; }
      if(dd.collapsed && !narrow()) setCol(dd, false); });
    h.addEventListener('dblclick', e => { if(e.target.closest('[data-a]') || narrow()) return; const dd = D.get(d.id); if(dd) setCol(dd, !dd.collapsed); });
    d.el = el; d.fr = fr; d.tEl = t;
    setTitle(d, d.title);
    C[d.side].appendChild(el);
  }
  function setTitle(d, s){ d.title = String(s == null || s === '' ? d.id : s); d.tEl.textContent = d.title; d.tEl.title = d.title; d.fr.title = d.title; }
  function handle(d){
    return { id: d.id, get side(){ return d.side; }, get el(){ return d.el; }, get frame(){ return d.fr; }, get window(){ return d.fr.contentWindow; },
      get open(){ return !!d.open; }, get collapsed(){ return !!d.collapsed; },
      show(){ if(D.get(d.id) !== d) return this; if(narrow()) setDrawer(d.id); else setOpen(d, true); return this; }, hide(){ if(D.get(d.id) === d){ if(drawer === d.id) setDrawer(null); setOpen(d, false); } return this; },
      collapse(v){ if(D.get(d.id) === d) setCol(d, v !== false); return this; },
      resize(o){ if(D.get(d.id) !== d || !o) return this; apply(() => { if(o.width) d.w = +o.width; if(o.height) d.h = +o.height; }); saveLS(d); changed(d, 'resize'); return this; },
      setTitle(s){ setTitle(d, s); syncSB(); return this; },
      navigate(u){ navigate(d, typeof u === 'object' && u ? u : { url: u }); return this; },
      info(){ return info(d); }, remove(){ return API.undock(d.id); } };
  }

  API.dock = (id, o) => {
    id = String(id == null ? '' : id).trim();
    if(!/^[\w.-]{1,64}$/.test(id)) throw new Error('DVDCAD.dock: id chỉ gồm chữ, số, _ . - (≤ 64 ký tự)');
    let d = D.get(id);
    if(o == null){ if(d) return d.hd; throw new Error('DVDCAD.dock: chưa có bảng ' + id); }
    if(typeof o !== 'object') throw new Error('DVDCAD.dock: cần { side, url, title, … }');
    const side = o.side || (d && d.side) || 'right';
    if(!SIDES[side]) throw new Error('DVDCAD.dock: side là left / right / bottom');
    if(o.url != null) resolveUrl(o.url);   // kiểm nguồn trước khi dựng
    ensureRow();
    let reason = 'update';
    if(d && d.side !== side){ D.delete(id); d.el.remove(); if(drawer === id) drawer = null; d = null; }   // đổi cạnh: dựng lại (iframe nạp lại)
    if(!d){
      const sv = loadLS(id) || {}, bottom = side === 'bottom';
      d = { id, side, title: o.title || id, url: null, min: Math.max(bottom ? 60 : 120, +o.min || (bottom ? 80 : 160)),
        w: +sv.w || +o.width || 300, h: +sv.h || +o.height || 220,
        open: sv.open != null ? !!sv.open : o.open !== false, collapsed: sv.collapsed != null ? !!sv.collapsed : !!o.collapsed };
      build(d); d.hd = handle(d); d.def = { w: +o.width || 300, h: +o.height || 220, collapsed: !!o.collapsed, open: o.open !== false };
      D.set(id, d); reason = 'create';
    } else {
      if(o.title != null) setTitle(d, o.title);
      if(o.min) d.min = +o.min;
      if(o.open === true && !d.open){ d.open = true; d.collapsed = false; }
      else if(o.open === false) d.open = false;
    }
    navigate(d, o);
    apply(); saveLS(d); changed(d, reason);
    return d.hd;
  };
  API.undock = id => { const d = D.get(String(id)); if(!d) return false;
    apply(() => { D.delete(d.id); d.el.remove(); if(drawer === d.id) drawer = null; });
    emit('dockChanged', { id: d.id, side: d.side, title: d.title, url: d.url, open: false, collapsed: !!d.collapsed, width: Math.round(d.w), height: Math.round(d.h), drawer: false, reason: 'remove' });
    return true; };
  API.docks = () => [...D.values()].map(info);
  API.dockFrame = id => { const d = D.get(String(id)); return d ? d.fr.contentWindow : null; };
  API.resetDockLayout = id => { for(const d of [...D.values()].filter(x => id == null || x.id === String(id))){ try{ localStorage.removeItem(LSK(d.id)); }catch(_){}
    apply(() => { d.w = d.def.w; d.h = d.def.h; d.collapsed = d.def.collapsed; d.open = d.def.open; }); changed(d, 'reset'); } };
  A.docks = { get row(){ return row; }, layout: () => apply(), drawer: id => setDrawer(id || null) };

  /* ---------------- lệnh DOCKPANELS (thẻ Xem › Bảng ▾) ---------------- */
  function dockMenu(){
    const all = [...D.values()];
    if(!all.length){ A.log('Chưa có bảng neo nào (add-in tạo bằng DVDCAD.dock).'); return; }
    const items = all.map(d => ({ t: (d.open ? '✓ ' : '   ') + d.title + (d.open && d.collapsed ? ' (thu gọn)' : ''), fn: () => sbClick(d.id) }))
      .concat([{ sep: 1 }, { t: 'Đặt lại bố cục bảng neo', fn: () => API.resetDockLayout() }]);
    const r = (sbg && sbg.getBoundingClientRect && sbg.firstChild) ? sbg.getBoundingClientRect() : { left: innerWidth / 2 - 100, top: innerHeight / 2 };
    if(A.menu) A.menu(r.left, r.top - 30 - items.length * 26, items); else A.log(all.map(d => d.id + (d.open ? ' (mở)' : ' (đóng)')).join(', '));
  }
  try{ if(window.DVDCmd && DVDCmd.register) DVDCmd.register(['DOCKPANELS', 'BANGNEO'], 'Bảng neo của add-in: bật / tắt, đặt lại bố cục', dockMenu, {}); }catch(_){}
  function addRibbonItem(){
    try{ const R = A.ribbon; if(!R || !R.RIB) return; let done = false;
      for(const t of Object.values(R.RIB)) for(const p of (t && t.panels) || []) if(p && p.id === 'pal'){
        p.more = p.more || []; if(!p.more.some(x => x && x.cmd === 'DOCKPANELS')) p.more.push({ t: 'sm', cmd: 'DOCKPANELS', en: 'Docked Panels', vi: 'Bảng neo', icon: 'PROPS' }); done = true; }
      if(done && R.render) R.render(); }catch(_){}
  }

  /* ---------------- sự kiện chọn: gom theo lệnh / theo lần nhấp ---------------- */
  const MAXI = 5000;
  const typeOf = e => e.grp ? (String(e.blk || '').startsWith('*DIM') || String(e.grp).startsWith('D') && !e.bm ? 'DIMENSION' : 'INSERT') : (e.type === 'POLYLINE' ? 'LWPOLYLINE' : e.type);
  function selInfo(list){
    const ents = list ? [...list] : [...SEL()], m = new Map();
    for(const e of ents){ if(!e) continue; const k = e.grp ? 'G:' + e.grp : e; let o = m.get(k);
      if(!o){ o = { id: e.grp || API.oidOf(e), type: typeOf(e), block: (e.bm && e.bm.name) || (e.grp ? e.blk || null : null), entities: [] }; m.set(k, o); } o.entities.push(e); }
    const objects = [...m.values()];
    const items = objects.slice(0, MAXI).map(o => { const e = o.entities[0]; let xd = null; try{ xd = API.xdata(e); }catch(_){}
      return { id: o.id, type: o.type, layer: e.layer || '0', block: o.block, handle: API.handleOf(e), xdata: xd ? JSON.parse(JSON.stringify(xd)) : [] }; });
    return { count: objects.length, entities: ents, objects, items, truncated: objects.length > MAXI };
  }
  API.selectionInfo = () => Object.assign(selInfo(), { reason: 'query', command: null });
  API.setSelection = list => { const S = SEL(); S.clear();
    for(const x of [].concat(list || [])){ const e = typeof x === 'string' ? (API.byOid(x) || API.byHandle(x) || ME().find(y => y.grp === x)) : x; if(!e) continue;
      if(e.grp){ for(const y of ME()) if(y.grp === e.grp) S.add(y); } else S.add(e); }
    try{ A.expandGroups(S); }catch(_){}
    try{ if(A.onSelChange) A.onSelChange(); }catch(_){} try{ A.paint(); }catch(_){} schedule(); return S.size; };
  let lastSet = new Set(SEL()), selT = 0, pendCmd = '';
  function schedule(){ if(!selT) selT = setTimeout(selCheck, 30); }
  function selCheck(){
    selT = 0; const S = SEL();
    if(A.busy && A.busy()){ pendCmd = (A.cmdName && A.cmdName()) || pendCmd || '?'; selT = setTimeout(selCheck, 120); return; }   // gom theo lệnh: báo khi lệnh xong
    let same = S.size === lastSet.size; if(same) for(const e of S) if(!lastSet.has(e)){ same = false; break; }
    const cmd = pendCmd; pendCmd = '';
    if(same) return;
    lastSet = new Set(S);
    if(!has('selectionChanged')) return;
    emit('selectionChanged', Object.assign(selInfo(), { reason: cmd ? 'command' : 'pick', command: cmd && cmd !== '?' ? cmd : null }));
  }
  { const f0 = A.onSelChange; A.onSelChange = function(){ let r; if(f0) r = f0.apply(this, arguments); schedule(); return r; }; }
  { const p0 = A.paint; if(typeof p0 === 'function') A.paint = function(){ const r = p0.apply(this, arguments); schedule(); return r; }; }
  // mở bản vẽ: tập chọn cũ không còn; nền có thể đổi (không dùng DVDCAD.on để khỏi bật gom sự kiện thường trực)
  A.onLoad = (prev => function(){ if(prev) prev.apply(this, arguments); try{ lastSet = new Set(); schedule(); setTimeout(syncTheme, 0); }catch(_){} })(A.onLoad);

  /* ---------------- G176: mục của add-in trong bảng Properties (Thuộc tính) của DVDCAD ----------------
     DVDCAD.propSection(id, { title, url | html, order, match(info) → bool, whenEmpty, height, min, max, collapsed }) → tay cầm.
     Mỗi mục là một <iframe> nằm TRÊN các mục chung (Chung / Hình học…) của bảng Thuộc tính, chỉ hiện khi tập chọn khớp `match`
     (chưa chọn gì: hiện nếu `whenEmpty`). Khung mục không bao giờ dựng lại / dời chỗ (iframe sống suốt phiên, kể cả khi mục ẩn,
     thu gọn hay bảng Thuộc tính đóng). Cao theo nội dung: trang trong mục gửi { type: 'dvdcad.propHeight', height } cho cửa sổ cha. */
  const PS = new Map(), PSK = id => 'dvd:psec:' + id;
  const psLoad = id => { try{ return JSON.parse(localStorage.getItem(PSK(id)) || 'null'); }catch(_){ return null; } };
  const psSave = p => { try{ localStorage.setItem(PSK(p.id), JSON.stringify({ collapsed: !!p.collapsed })); }catch(_){} };
  let psCss = null, psLast = [];
  function psStyle(){ if(psCss) return; psCss = document.createElement('style'); psCss.id = 'dvdPropSecCss'; psCss.textContent = [
    '#dvdPropX:empty{display:none}',
    '#dvdPropX .dvd-psec.off{display:none}',
    '#dvdPropX .dvd-psec-h{display:flex;align-items:center;gap:4px;padding:7px 12px 3px;color:var(--ink-faint);font-size:10.5px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;cursor:pointer;user-select:none}',
    '#dvdPropX .dvd-psec-h::before{content:"\\25BE";display:inline-block;width:12px;font-size:10px}',
    '#dvdPropX .dvd-psec.shut .dvd-psec-h::before{content:"\\25B8"}',
    '#dvdPropX .dvd-psec-h .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#dvdPropX .dvd-psec-b{position:relative;border-bottom:1px solid var(--line)}',
    '#dvdPropX .dvd-psec.shut .dvd-psec-b{display:none}',
    '#dvdPropX .dvd-psec-b iframe{display:block;width:100%;border:0;background:transparent}'
  ].join('\n'); document.head.appendChild(psCss); }
  const psHost = () => document.getElementById('dvdPropX');
  const psInfo = p => ({ id: p.id, title: p.title, url: p.url, order: p.order, visible: !!p.visible, collapsed: !!p.collapsed, height: Math.round(p.h), whenEmpty: !!p.whenEmpty });
  function psEmit(p, reason){ emit('propSectionChanged', Object.assign(psInfo(p), { reason })); }
  function psHeight(p, h){ h = +h || 0; if(!(h > 0)) return; h = Math.round(Math.max(p.min, Math.min(p.max, h))); if(Math.abs(h - p.h) < 1) return;   /* 0 = trang đo lúc mục đang ẩn → bỏ qua */ p.h = h; p.fr.style.height = h + 'px'; }
  function psCollapse(p, v){ v = !!v; if(p.collapsed === v) return; p.collapsed = v; p.el.classList.toggle('shut', v); psSave(p); psEmit(p, v ? 'collapse' : 'expand'); }
  function psShow(p, v){ v = !!v; if(p.visible === v) return; p.visible = v; p.el.classList.toggle('off', !v); psEmit(p, v ? 'show' : 'hide'); }
  // tập chọn đổi (bảng Thuộc tính đang mở) → mỗi mục hiện / ẩn theo match / whenEmpty
  function psEval(p, ents){ let v = false;
    if(!ents.length) v = !!p.whenEmpty;
    else if(typeof p.match === 'function'){ try{ v = !!p.match(selInfo(ents)); }catch(err){ v = false; try{ A.log('propSection ' + p.id + ': match lỗi — ' + (err && err.message || err)); }catch(_){} } }
    psShow(p, v); }
  window.DVDPropSecHook = ents => { psLast = (ents || []).slice(); for(const p of PS.values()) psEval(p, psLast); };
  function psBuild(p){
    const host = psHost(); if(!host) throw new Error('DVDCAD.propSection: chưa có bảng Thuộc tính');
    psStyle();
    const el = document.createElement('section'); el.className = 'dvd-psec off'; el.dataset.sec = p.id; el.setAttribute('aria-label', p.title);
    const h = document.createElement('div'); h.className = 'dvd-psec-h'; const t = document.createElement('span'); t.className = 't'; h.appendChild(t);
    const b = document.createElement('div'); b.className = 'dvd-psec-b';
    const fr = document.createElement('iframe'); fr.setAttribute('allow', 'clipboard-read; clipboard-write'); fr.style.height = Math.round(p.h) + 'px'; b.appendChild(fr);
    el.appendChild(h); el.appendChild(b);
    h.addEventListener('click', () => { const q = PS.get(p.id); if(q) psCollapse(q, !q.collapsed); });
    p.el = el; p.fr = fr; p.tEl = t; psTitle(p, p.title);
    if(p.collapsed) el.classList.add('shut');
    // chèn đúng chỗ theo order một lần (dời iframe = nạp lại trang)
    const next = [...host.children].find(x => { const q = PS.get(x.dataset.sec); return q && q.order > p.order; });
    host.insertBefore(el, next || null);
  }
  function psTitle(p, s){ p.title = String(s == null || s === '' ? p.id : s); p.tEl.textContent = p.title; p.tEl.title = p.title + ' — bấm để thu gọn / mở'; p.fr.title = p.title; }
  function psNav(p, o){
    if(o.html != null){ p.url = null; p.fr.removeAttribute('src'); p.fr.srcdoc = String(o.html); return; }
    if(o.url == null) return; const href = resolveUrl(o.url); if(href === p.url) return; p.fr.removeAttribute('srcdoc'); p.url = href; p.fr.src = href;
  }
  function psHandle(p){
    return { id: p.id, get el(){ return p.el; }, get frame(){ return p.fr; }, get window(){ return p.fr.contentWindow; }, get visible(){ return !!p.visible; }, get collapsed(){ return !!p.collapsed; },
      collapse(v){ if(PS.get(p.id) === p) psCollapse(p, v !== false); return this; }, setHeight(h){ if(PS.get(p.id) === p) psHeight(p, h); return this; },
      setTitle(s){ psTitle(p, s); return this; }, navigate(u){ psNav(p, typeof u === 'object' && u ? u : { url: u }); return this; },
      refresh(){ if(PS.get(p.id) === p) psEval(p, psLast); return this; }, info(){ return psInfo(p); }, remove(){ return API.removePropSection(p.id); } };
  }
  API.propSection = (id, o) => {
    id = String(id == null ? '' : id).trim();
    if(!/^[\w.-]{1,64}$/.test(id)) throw new Error('DVDCAD.propSection: id chỉ gồm chữ, số, _ . - (≤ 64 ký tự)');
    let p = PS.get(id);
    if(o == null){ if(p) return p.hd; throw new Error('DVDCAD.propSection: chưa có mục ' + id); }
    if(typeof o !== 'object') throw new Error('DVDCAD.propSection: cần { title, url | html, match, … }');
    if(o.url != null) resolveUrl(o.url);   // kiểm nguồn trước khi dựng
    let reason = 'update';
    if(!p){
      const sv = psLoad(id) || {};
      p = { id, title: o.title || id, url: null, order: +o.order || 0, match: o.match, whenEmpty: !!o.whenEmpty, min: Math.max(16, +o.min || 40), max: Math.max(60, +o.max || 4000),
        h: 0, visible: false, collapsed: sv.collapsed != null ? !!sv.collapsed : !!o.collapsed };
      p.h = Math.max(p.min, Math.min(p.max, +o.height || 160));
      PS.set(id, p);
      try{ psBuild(p); }catch(err){ PS.delete(id); throw err; }
      p.hd = psHandle(p); reason = 'create';
    } else {
      if(o.title != null) psTitle(p, o.title);
      if('match' in o) p.match = o.match;
      if('whenEmpty' in o) p.whenEmpty = !!o.whenEmpty;
      if(o.min) p.min = Math.max(16, +o.min); if(o.max) p.max = Math.max(60, +o.max);
    }
    psNav(p, o);
    psEmit(p, reason);
    try{ if(window.DVDCmd && DVDCmd.refreshPalette) DVDCmd.refreshPalette(); }catch(_){}   // đánh giá lại match ngay (bảng đang mở)
    if(!psLast.length) psEval(p, psLast);
    return p.hd;
  };
  API.removePropSection = id => { const p = PS.get(String(id)); if(!p) return false; PS.delete(p.id); p.el.remove(); psEmit(p, 'remove'); return true; };
  API.propSections = () => [...PS.values()].map(psInfo);
  API.propSectionFrame = id => { const p = PS.get(String(id)); return p ? p.fr.contentWindow : null; };
  // mở / đóng bảng Thuộc tính của DVDCAD (true / false); bỏ trống: chỉ hỏi — trả trạng thái đang muốn mở
  API.propertiesPalette = v => { try{ if(v != null) DVDCmd.togglePalette(!!v); return !!DVDCmd.isPaletteOn(); }catch(_){ return false; } };
  // cao theo nội dung: chỉ nhận từ đúng khung của mục, nguồn cùng DVDCAD hoặc đã khai báo (dockOrigins)
  window.addEventListener('message', e => { const d = e.data; if(!d || typeof d !== 'object' || d.type !== 'dvdcad.propHeight') return;
    for(const p of PS.values()) if(p.fr.contentWindow === e.source){ if(e.origin === location.origin || e.origin === 'null' || allowed().includes(e.origin)) psHeight(p, d.height); return; } });
  try{ syncTheme(); }catch(_){}
})();
