/* DVDCAD v6p — API add-in (tiếp dvd-addins.js): sự kiện bản vẽ, XDATA từng đối tượng, nhóm (GROUP), handle
   · DVDCAD.on(tên, fn) / off / once — 'appended' 'modified' 'erased' 'commandWillStart' 'commandEnded' 'grip' 'doubleclick' 'undo' 'redo'
     gom theo lệnh: mọi thay đổi trong một lệnh (kể cả lệnh lồng, (command …) của LISP) báo một lần khi lệnh kết thúc;
     thay đổi ngoài lệnh (API, kéo nắm trên điện thoại…) báo ngay sau bước đó. Dựa cùng chỗ với reactor LISP (A.run, bước UNDO).
   · Mỗi đối tượng có mã bền e._oid (không ghi ra tệp): bản sao do COPY / MIRROR / ARRAY / kéo-chép tạo ra được nhận ra và báo kèm đối tượng nguồn.
   · DVDCAD.xdata.get / set / remove / apps — XDATA chính thức của từng đối tượng (khối chèn / kích thước: của INSERT / DIMENSION), một bước UNDO.
   · DVDCAD.group.add / remove / get / members / list — nhóm (GROUP) như AutoCAD, ghi ra DXF / DWG.
   · DVDCAD.handleOf(e) — handle của đối tượng trong tệp vừa mở / vừa lưu (DVDCAD đánh lại handle khi lưu; XDATA 1005 trỏ đối tượng được đổi theo).
   Xem ADDIN-API.md mục "Sự kiện, XDATA, nhóm (v6p)". */
(function(){
  'use strict';
  const A = window.DVDAcad, API = window.DVDCAD; if(!A || !API || A._addinEv) return; A._addinEv = true;
  const ME = () => (typeof modelEntities !== 'undefined' ? modelEntities : []);
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  let oseq = 0; const newOid = () => 'o' + Date.now().toString(36) + (++oseq).toString(36);
  A.newOid = newOid;

  /* ---------------- người nghe ---------------- */
  const NAMES = ['appended', 'modified', 'erased', 'commandWillStart', 'commandEnded', 'commandCancelled', 'grip', 'doubleclick', 'undo', 'redo', 'drawingLoaded', 'selectionChanged', 'dockChanged', 'themeChanged', 'beforeSaveNod', 'propSectionChanged', 'layoutChanged'];   // selectionChanged / dockChanged / themeChanged / propSectionChanged (G176): dvd-addins-dock.js (W1); beforeSaveNod: dvd-acad-dxf.js (W2)
  const L = new Map(NAMES.map(n => [n, []]));
  const norm = n => { const k = NAMES.find(x => x.toLowerCase() === String(n || '').toLowerCase()); if(!k) throw new Error('Sự kiện không có: ' + n + ' (có: ' + NAMES.join(', ') + ')'); return k; };
  const emit = (name, ev) => { const a = L.get(name); if(!a || !a.length) return ev; for(const f of a.slice()){ try{ f(ev); }catch(err){ console.error('DVDCAD.on(' + name + ')', err); try{ A.log('Add-in lỗi trong sự kiện ' + name + ': ' + (err && err.message || err)); }catch(_){} } } return ev; };
  API.on = (name, fn) => { if(typeof fn !== 'function') throw new Error('DVDCAD.on: cần hàm'); L.get(norm(name)).push(fn); return fn; };
  API.off = (name, fn) => { const a = L.get(norm(name)); const i = a.indexOf(fn); if(i >= 0) a.splice(i, 1); return i >= 0; };
  API.once = (name, fn) => { const w = ev => { API.off(name, w); fn(ev); }; return API.on(name, w); };
  const listening = () => { for(const a of L.values()) if(a.length) return true; return false; };
  A._addinEmit = emit; A._addinHas = name => !!(L.get(name) || []).length;   // cho mô-đun khác (bảng neo, sự kiện chọn)

  /* ---------------- đối tượng logic: khối chèn / kích thước (cùng grp) hay một đối tượng ---------------- */
  const keyOf = e => e.grp ? 'G:' + e.grp : 'E:' + (e._oid || '');
  const typeOf = e => e.grp ? (String(e.blk || '').startsWith('*DIM') || String(e.grp).startsWith('D') && !e.bm ? 'DIMENSION' : 'INSERT') : (e.type === 'POLYLINE' ? 'LWPOLYLINE' : e.type);
  function objects(list){ const m = new Map();
    for(const e of list){ if(!e) continue; const k = keyOf(e); let o = m.get(k); if(!o){ o = { id: e.grp || e._oid || null, type: typeOf(e), block: (e.bm && e.bm.name) || (e.grp ? e.blk || null : null), entities: [] }; m.set(k, o); } o.entities.push(e); }
    return [...m.values()]; }
  API.objectOf = e => { if(!e) return null; if(!e.grp) return objects([e])[0]; return objects(ME().filter(x => x.grp === e.grp))[0] || objects([e])[0]; };

  /* ---------------- gom thay đổi ---------------- */
  // lô hiện tại: added (đối tượng sống, mới), mod (Map sau → { before, after }), erased (bản gốc đã xoá), src (Map đối tượng mới → nguồn)
  let B = null, depth = 0, cmdStack = [], flushT = 0;
  const newBatch = () => ({ added: [], mod: new Map(), erased: [], src: new Map(), grip: false });
  const batch = () => { if(!B) B = newBatch(); if(!depth && !flushT){ flushT = 1; Promise.resolve().then(() => { flushT = 0; if(!depth) flush(null); }); } return B; };
  function noteAdd(e, src){ const b = batch(); b.added.push(e); if(src) b.src.set(e, src); }
  function noteRep(o, w){ const b = batch(); const ia = b.added.indexOf(o);
    if(ia >= 0){ b.added[ia] = w; if(b.src.has(o)){ b.src.set(w, b.src.get(o)); b.src.delete(o); } return; }
    const m = b.mod.get(o); if(m){ b.mod.delete(o); m.after = w; b.mod.set(w, m); return; }
    b.mod.set(w, { before: o, after: w }); }
  function noteDel(e){ const b = batch(); const ia = b.added.indexOf(e); if(ia >= 0){ b.added.splice(ia, 1); b.src.delete(e); return; }
    const m = b.mod.get(e); if(m){ b.mod.delete(e); b.erased.push(m.before); return; } b.erased.push(e); }
  function flush(command, extra){
    const b = B; B = null; const ev0 = Object.assign({ command: command || null }, extra || {});
    if(!b){ if(command) emit('commandEnded', Object.assign(ev0, { appended: [], modified: [], erased: [], copies: [] })); return; }
    const copies = b.added.filter(e => b.src.has(e)).map(e => ({ entity: e, source: b.src.get(e) }));
    const mods = [...b.mod.values()];
    if(b.added.length) emit('appended', Object.assign({}, ev0, { entities: b.added.slice(), objects: objects(b.added), copies, sourceOf: e => b.src.get(e) || null }));
    if(mods.length) emit('modified', Object.assign({}, ev0, { pairs: mods, entities: mods.map(m => m.after), objects: objects(mods.map(m => m.after)) }));
    if(b.erased.length) emit('erased', Object.assign({}, ev0, { entities: b.erased.slice(), objects: objects(b.erased) }));
    if(b.grip && mods.length) emit('grip', Object.assign({}, ev0, { pairs: mods }));
    if(command) emit('commandEnded', Object.assign(ev0, { appended: b.added.slice(), modified: mods, erased: b.erased.slice(), copies }));
  }

  // mọi thay đổi bản vẽ đi qua pushUndo (A.commit, kéo nắm, kéo-chép, xoá nhanh…): đọc bước UNDO để biết thêm / sửa / xoá
  function walk(a, fn){ if(!a) return; if(a.op === 'multi'){ for(const s of a.steps || []) walk(s, fn); return; } fn(a); }
  function noteOp(a){ walk(a, s => {
    if(s.op === 'add') noteAdd(s.ent, srcOf(s.ent));
    else if(s.op === 'arrayAdd') for(const e of s.ents || []) noteAdd(e, srcOf(e));
    else if(s.op === 'del') noteDel(s.ent);
    else if(s.op === 'delMulti') for(const it of s.items || []) noteDel(it.ent);
    else if(s.op === 'replace') noteRep(s.orig, s.work);
    else if(s.op === 'batchReplace') for(const it of s.items || []) noteRep(it.orig, it.work);
    else if(s.op === 'corner'){ for(const it of s.orig || []) noteRep(it.ent, it.work); if(s.added) noteAdd(s.added, null); } }); }
  // bản sao: mang _oid của một đối tượng khác còn trên bản vẽ (JSON chép nguyên) → nguồn = đối tượng đó; bản sao nhận _oid mới, bỏ handle tệp
  // nguồn chỉ là đối tượng có từ trước bước này (không phải đối tượng cùng được thêm, vd các mảnh của BREAK / TRIM cùng mã); mã trùng trong cùng bước → mã mới
  let oidIdx = null, opAdded = null, opIds = null;
  function srcOf(e){ if(!e) return null; const id = e._oid; let src = null;
    if(id){ if(!oidIdx){ oidIdx = new Map(); for(const x of ME()) if(x && x._oid){ const a = oidIdx.get(x._oid); if(a) a.push(x); else oidIdx.set(x._oid, [x]); } }
      const a = oidIdx.get(id) || []; src = a.find(x => x !== e && !(opAdded && opAdded.has(x))) || null; }
    if(src || !id || (opIds && opIds.has(id))){ e._oid = newOid(); if(src){ delete e.hnd; delete e.bhnd; } }
    if(opIds) opIds.add(e._oid);
    return src; }
  // gán mã cho đối tượng chưa có (đối tượng của tệp, đối tượng mới) — trước khi chúng bị chép
  const stamp = list => { for(const e of list) if(e && !e._oid) e._oid = newOid(); };
  if(typeof window.pushUndo === 'function'){
    const pu0 = window.pushUndo;
    window.pushUndo = function(a){ const r = pu0.apply(this, arguments); try{ if(a && a.op !== 'fn'){ oidIdx = null; opAdded = new Set(); opIds = new Set(); walk(a, q => { if(q.op === 'add' && q.ent) opAdded.add(q.ent); else if(q.op === 'arrayAdd') for(const x of q.ents || []) opAdded.add(x); else if(q.op === 'corner' && q.added) opAdded.add(q.added); }); noteOp(a); oidIdx = null; opAdded = null; opIds = null;
          walk(a, s => { if(s.op === 'replace' && s.work && !s.work._oid) s.work._oid = (s.orig && s.orig._oid) || newOid(); if(s.op === 'batchReplace') for(const it of s.items || []) if(it.work && !it.work._oid) it.work._oid = (it.orig && it.orig._oid) || newOid(); }); } }catch(err){ console.warn('DVDCAD ev', err); } return r; };
  }
  // thay thế giữ mã của bản gốc (A.commit: rep) — gán trước khi pushUndo đọc
  { const c0 = A.commit; A.commit = function(ch){ try{ if(ch){ stamp((ch.rep || []).map(x => x[0])); for(const [o, w] of ch.rep || []) if(w && o && !w._oid) w._oid = o._oid; stamp(ch.del || []); } }catch(_){} const r = c0.apply(this, arguments);
      // chọn "Cuối" (L) đi theo đối tượng vừa sửa (XDATA, đổi lớp…) như AutoCAD
      try{ if(r !== false && ch && ch.rep && A.lastAdded && A.lastAdded.length) A.lastAdded = A.lastAdded.map(e => { const f = ch.rep.find(x => x[0] === e); return f ? f[1] : e; }); }catch(_){}
      return r; }; }
  // lệnh: gom tới khi lệnh ngoài cùng kết thúc
  // lệnh bị huỷ (A.cancel) mà hàm của nó không bao giờ kết thúc (vd hộp thoại bị gỡ khỏi trang): không lệnh nào đang chạy → bỏ các khung lệnh cũ (epoch),
  // để lệnh sau không bị coi là lệnh lồng (không báo commandEnded, không nhận chọn sẵn)
  let epoch = 0;
  { const run0 = A.run; A.run = async function(name){ const N = String(name || '').toUpperCase().replace(/^[-_.]+/, m => m.includes('-') ? '-' : '');
      if(depth && !A.busy()){ epoch++; depth = 0; cmdStack = []; }
      if(!depth && B){ flush(null); } depth++; cmdStack.push(N); if(N === 'GRIP') batch().grip = true; const my = epoch;
      emit('commandWillStart', { command: N, nested: depth > 1 });
      try{ stamp(ME()); return await run0.apply(this, arguments); }
      finally{ if(my === epoch){ depth--; cmdStack.pop(); if(!depth) flush(N); else if(N === 'GRIP' && B) B.grip = true; } } }; }
  A.cmdBatching = () => depth > 0;
  // kéo nắm kiểu cảm ứng (index.html: replaceEntity) → sự kiện 'grip'
  if(typeof window.replaceEntity === 'function'){ const re0 = window.replaceEntity; window.replaceEntity = function(o, w){ if(!depth) batch().grip = true; return re0.apply(this, arguments); }; }
  // hoàn tác / làm lại: báo bước bị đảo (đối tượng thêm lại / gỡ đi)
  const undoInfo = (a, fwd) => { const add = [], del = [], mod = []; walk(a, s => {
      const A1 = l => (fwd ? add : del).push(...l), D1 = l => (fwd ? del : add).push(...l);
      if(s.op === 'add') A1([s.ent]); else if(s.op === 'arrayAdd') A1(s.ents || []); else if(s.op === 'del') D1([s.ent]); else if(s.op === 'delMulti') D1((s.items || []).map(i => i.ent));
      else if(s.op === 'replace') mod.push(fwd ? { before: s.orig, after: s.work } : { before: s.work, after: s.orig });
      else if(s.op === 'batchReplace') for(const it of s.items || []) mod.push(fwd ? { before: it.orig, after: it.work } : { before: it.work, after: it.orig }); });
    return { appended: add, erased: del, modified: mod }; };
  for(const [fnName, evName, fwd] of [['undoEdit', 'undo', false], ['redoEdit', 'redo', true]]){
    if(typeof window[fnName] !== 'function') continue; const f0 = window[fnName];
    window[fnName] = function(){ let a = null; try{ const st = fwd ? redoStack : editUndoStack; a = st[st.length - 1] || null; }catch(_){} const r = f0.apply(this, arguments); try{ if(a && listening()) emit(evName, undoInfo(a, fwd)); }catch(_){} return r; };
  }
  // nhấp đúp một đối tượng (không chạy lệnh): add-in nhận trước, ev.preventDefault() = bỏ hành vi mặc định (sửa chữ / bảng thuộc tính / sửa khối)
  { const d0 = A.onDblEnt; A.onDblEnt = function(e){ if((L.get('doubleclick') || []).length){ let stop = false; const ev = { entity: e, object: API.objectOf(e), xdata: A.xdataOf ? A.xdataOf(e) : null, preventDefault(){ stop = true; }, get defaultPrevented(){ return stop; } };
        emit('doubleclick', ev); if(stop) return true; }
      return d0 ? d0.apply(this, arguments) : false; }; }
  // mở bản vẽ: gán mã đối tượng
  A.onLoad = (prev => function(){ if(prev) prev.apply(this, arguments); try{ if(depth === 0) B = null; stamp(ME()); emit('drawingLoaded', { name: (typeof currentName !== 'undefined' && currentName) || '' }); }catch(_){} })(A.onLoad);

  /* ---------------- một bước UNDO gồm thay đổi hình + thao tác dữ liệu ---------------- */
  function commitWith(ch, fnStep, msg){
    const n0 = (typeof editUndoStack !== 'undefined') ? editUndoStack.length : -1;
    const ok = ch ? A.commit(ch, msg) : false;
    if(!fnStep) return ok;
    fnStep.redo();
    if(ok && n0 >= 0 && editUndoStack.length === n0 + 1){ const a = editUndoStack.pop(); editUndoStack.push({ op: 'multi', steps: [a, { op: 'fn', undo: fnStep.undo, redo: fnStep.redo }] }); }
    else if(typeof window.pushUndo === 'function') window.pushUndo({ op: 'fn', undo: fnStep.undo, redo: fnStep.redo });
    try{ if(typeof updateUndoRedoBtns === 'function') updateUndoRedoBtns(); }catch(_){}
    return true; }

  /* ---------------- XDATA ---------------- */
  const APPRE = /^[A-Za-z0-9_$\-]{1,255}$/;
  function cleanItems(items){ if(!Array.isArray(items)) throw new Error('XDATA: cần mảng [[mã, giá trị]…]'); let size = 0;
    const out = items.map((it, i) => { if(!Array.isArray(it) || it.length < 2) throw new Error('XDATA mục ' + i + ': cần [mã, giá trị]'); const c = it[0] | 0; let v = it[1];
      if(c === 1001 || c < 1000 || c > 1071 || (c > 1005 && c < 1010) || (c > 1013 && c < 1040) || (c > 1042 && c < 1070)) throw new Error('XDATA mục ' + i + ': mã ' + c + ' không dùng được (1000–1005, 1010–1013, 1040–1042, 1070, 1071)');
      if(c >= 1010 && c <= 1013){ const q = Array.isArray(v) ? v : v && typeof v === 'object' ? [v.x, v.y, v.z] : null; if(!q) throw new Error('XDATA mục ' + i + ': điểm cần [x, y, z]'); v = [+q[0] || 0, +q[1] || 0, +q[2] || 0]; size += 25; }
      else if(c >= 1040 && c <= 1042){ v = +v; if(!isFinite(v)) throw new Error('XDATA mục ' + i + ': cần số'); size += 9; }
      else if(c === 1070){ v = Math.round(+v); if(!(v >= -32768 && v <= 32767)) throw new Error('XDATA mục ' + i + ': 1070 cần số nguyên 16 bit'); size += 3; }
      else if(c === 1071){ v = Math.round(+v); if(!(v >= -2147483648 && v <= 2147483647)) throw new Error('XDATA mục ' + i + ': 1071 cần số nguyên 32 bit'); size += 5; }
      else if(c === 1002){ v = String(v).trim() === '}' ? '}' : '{'; size += 2; }
      else if(c === 1005){ v = String(v).trim().toUpperCase(); if(!/^[0-9A-F]{1,16}$/.test(v)) throw new Error('XDATA mục ' + i + ': 1005 cần handle hex'); size += 9; }
      else if(c === 1004){ v = String(v).trim().toUpperCase(); if(!/^([0-9A-F]{2})*$/.test(v) || v.length > 254) throw new Error('XDATA mục ' + i + ': 1004 cần chuỗi hex ≤ 127 byte'); size += 2 + v.length / 2; }
      else { v = String(v == null ? '' : v); if(v.length > 255) throw new Error('XDATA mục ' + i + ': chuỗi dài quá 255 ký tự (chia thành nhiều mục 1000)'); size += 3 + v.length; }
      return [c, v]; });
    if(size > 16000) throw new Error('XDATA quá 16 KB cho một ứng dụng');
    return out; }
  // đối tượng mang XDATA: khối chèn / kích thước = mọi thành phần cùng grp (e.bxd), còn lại chính nó (e.xd)
  // đối tượng cũ (đã bị thay bởi lệnh sửa trước đó) → đối tượng đang sống cùng mã _oid
  const live = e => { if(!e) return null; const L0 = ME(); if(L0.includes(e)) return e; return (e._oid && L0.find(x => x._oid === e._oid)) || null; };
  API.live = live;
  // ô nắm của add-in (thoi cam) trên đối tượng đang chọn: DVDCAD.gripProvider(id, { grips(sel) → [{ x, y, dir, tip }], drag(g, to), preview?(gfx, g, to) }) — null = gỡ;
  // DVDCAD.refreshGrips() vẽ lại khi dữ liệu ô nắm của add-in vừa có (tính bất đồng bộ). Xem ADDIN-API.md "Ô nắm của add-in".
  API.gripProvider = (id, o) => { if(!A.setGripProvider) throw new Error('DVDCAD.gripProvider: bản DVDCAD này chưa có ô nắm add-in'); if(!/^[\w.-]{1,64}$/.test(String(id || ''))) throw new Error('DVDCAD.gripProvider: id chỉ gồm chữ, số, _ . -');
    A.setGripProvider(id, o || null); };
  API.refreshGrips = () => { try{ A.paint(); }catch(_){} };
  API.grips = () => (A.xGrips ? A.xGrips() : []);
  // thanh thẻ của add-in trên vùng vẽ (v6w): DVDCAD.viewBar(id, { items: [{ id, text, title, on, disabled }], onClick(itemId, rect) }) — null = gỡ. Nút nổi giữa mép trên
  // vùng vẽ (như thẻ Xem trước / Thống kê / 3D của một ứng dụng), không co vùng vẽ; nhiều add-in → mỗi add-in một nhóm. Xem ADDIN-API.md "Thanh thẻ trên vùng vẽ".
  const VB = new Map();
  function vbEl(){ let el = document.getElementById('acadVB'); if(el) return el; const st = document.querySelector('.stage'); if(!st) return null;
    if(!document.getElementById('acadVBcss')){ const s = document.createElement('style'); s.id = 'acadVBcss'; s.textContent =
      '#acadVB{position:absolute;top:5px;left:50%;transform:translateX(-50%);z-index:7;display:flex;gap:8px;font:12px system-ui,sans-serif;pointer-events:none;max-width:calc(100% - 330px);overflow:hidden}' +
      '#acadVB .vbg{display:flex;gap:1px;pointer-events:auto;background:rgba(20,25,33,.82);border:1px solid #3d4654;border-radius:5px;padding:2px}' +
      '#acadVB button{font:inherit;color:#c4ccd8;background:transparent;border:0;border-radius:3px;padding:3px 10px;cursor:pointer;white-space:nowrap}' +
      '#acadVB button:hover:not(:disabled){background:rgba(70,82,100,.9);color:#fff}#acadVB button.on{background:#2f6fd6;color:#fff}#acadVB button:disabled{opacity:.45;cursor:default}' +
      '#acadVB.lt .vbg{background:rgba(246,248,251,.92);border-color:#c5ccd6}#acadVB.lt button{color:#2b3340}#acadVB.lt button:hover:not(:disabled){background:#dfe5ee;color:#000}#acadVB.lt button.on{background:#2f6fd6;color:#fff}';
      document.head.appendChild(s); }
    el = document.createElement('div'); el.id = 'acadVB'; st.appendChild(el);
    el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('mousedown', e => e.stopPropagation()); el.addEventListener('wheel', e => e.stopPropagation());
    el.addEventListener('click', e => { const b = e.target.closest('button[data-vb]'); if(!b || b.disabled) return; e.stopPropagation(); const o = VB.get(b.dataset.vb);
      if(o && o.onClick) try{ o.onClick(b.dataset.it, b.getBoundingClientRect()); }catch(err){ console.error('DVDCAD.viewBar(' + b.dataset.vb + ')', err); } });
    return el; }
  function vbRender(){ const el = vbEl(); if(!el) return; const q = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    el.innerHTML = [...VB].map(([id, o]) => '<span class="vbg">' + o.items.map(it => '<button data-vb="' + q(id) + '" data-it="' + q(it.id) + '"' + (it.on ? ' class="on"' : '') + (it.disabled ? ' disabled' : '') + (it.title ? ' title="' + q(it.title) + '"' : '') + '>' + q(it.text) + '</button>').join('') + '</span>').join('');
    el.style.display = VB.size ? '' : 'none'; let lt = false; try{ lt = API.theme && API.theme() === 'light'; }catch(_){} el.classList.toggle('lt', !!lt); }
  API.viewBar = (id, def) => { id = String(id || ''); if(!/^[\w.-]{1,64}$/.test(id)) throw new Error('DVDCAD.viewBar: id chỉ gồm chữ, số, _ . -');
    if(!def) VB.delete(id);
    else VB.set(id, { items: (Array.isArray(def.items) ? def.items : []).slice(0, 16).filter(x => x && x.id != null).map(x => ({ id: String(x.id), text: String(x.text == null ? x.id : x.text), title: x.title ? String(x.title) : '', on: !!x.on, disabled: !!x.disabled })), onClick: typeof def.onClick === 'function' ? def.onClick : null });
    vbRender(); return true; };
  API.viewBars = () => [...VB].map(([id, o]) => ({ id, items: o.items.map(x => Object.assign({}, x)) }));
  API.on('themeChanged', () => { if(VB.size) vbRender(); });
  // layoutChanged (v6w): đổi giữa Model và layout giấy { name: tên layout | 'Model', model: true | false }
  if(typeof window.switchLayout === 'function'){ const _sl = window.switchLayout; window.switchLayout = function(){ const r = _sl.apply(this, arguments);
    try{ const Lc = (typeof dwgLayouts !== 'undefined' && typeof currentLayout !== 'undefined') ? dwgLayouts[currentLayout] : null; emit('layoutChanged', { name: Lc && !Lc.isModel ? Lc.name : 'Model', model: !Lc || !!Lc.isModel }); }catch(_){}
    return r; }; }
  API.currentLayout = () => { try{ const Lc = dwgLayouts[currentLayout]; return Lc && !Lc.isModel ? Lc.name : 'Model'; }catch(_){ return 'Model'; } };
  const holders = e => e.grp ? ME().filter(x => x.grp === e.grp) : [e];
  const listOf = (e, k) => e[k] || null;
  function setX(ents, app, items, msg){
    if(!APPRE.test(String(app || ''))) throw new Error('Tên ứng dụng XDATA không hợp lệ: ' + app);
    if(/^DVDCAD$/i.test(app)) throw new Error('"DVDCAD" là tên ứng dụng riêng của DVDCAD');
    const its = items == null ? null : cleanItems(items); const K = String(app).toUpperCase();
    const rep = [], seen = new Set();
    for(const e1 of [].concat(ents)){ if(!e1) continue; const e0 = live(e1); if(!e0) throw new Error('Đối tượng không còn trên bản vẽ');
      for(const e of holders(e0)){ if(seen.has(e)) continue; seen.add(e); const key = e.grp ? 'bxd' : 'xd'; const w = clone(e); delete w.userAdded;
        const L0 = (listOf(w, key) || []).filter(x => String(x[0]).toUpperCase() !== K); if(its) L0.push([String(app), its.map(x => x.slice())]);
        if(L0.length) w[key] = L0; else delete w[key]; rep.push([e, w]); } }
    if(!rep.length) return [];
    A.commit({ rep }, msg); return rep.map(x => x[1]); }
  const xget = (e, app) => A.xdataOf ? A.xdataOf(e, app) : null;
  const X = function(e, app){ return xget(e, app); };
  X.get = xget;
  X.set = (e, app, items) => setX(e, app, items);
  X.remove = (e, app) => setX(e, app, null);
  X.apps = e => ((e && (e.grp ? e.bxd : e.xd)) || (e && (e.xd || e.bxd)) || []).map(x => x[0]);
  X.find = (app, pred) => { const K = String(app).toUpperCase(), seen = new Set(), out = []; for(const e of ME()){ const k = keyOf(e); if(seen.has(k)) continue; const l = (e.grp ? e.bxd : e.xd) || []; const a = l.find(x => String(x[0]).toUpperCase() === K); if(!a) continue; seen.add(k); if(!pred || pred(clone(a[1]), e)) out.push(e); } return out; };
  API.xdata = X;
  if(A.xdataOf){ A.xdataSet = X.set; }

  /* ---------------- nhóm (GROUP) ---------------- */
  // bảng nhóm của bản vẽ: A._agroups = [{ name, desc, xd, sel (chọn được), anon, handle?, handles? }]; thành viên = đối tượng mang e.agrp chứa tên nhóm
  const gList = () => (A._agroups || (A._agroups = []));
  const gFind = n => gList().find(g => String(g.name).toUpperCase() === String(n).toUpperCase()) || null;
  const G = {
    list: () => { const cnt = new Map(); for(const e of ME()) for(const n of e.agrp || []){ const k = String(n).toUpperCase(); cnt.set(k, (cnt.get(k) || 0) + 1); }
      return clone(gList()).map(g => Object.assign(g, { count: cnt.get(String(g.name).toUpperCase()) || 0 })); },
    get: n => { const g = gFind(n); return g ? Object.assign(clone(g), { count: G.members(g.name).length }) : null; },
    members: n => { const K = String(n).toUpperCase(); return ME().filter(e => (e.agrp || []).some(x => String(x).toUpperCase() === K)); },
    add(name, ents, opt){ opt = opt || {}; name = String(name || '').trim();
      if(!name) name = '*A' + (gList().filter(g => /^\*A/.test(g.name)).length + 1);
      if(!/^\*A\d+$/.test(name) && !/^[^<>\\/":;?*|,=`]{1,255}$/.test(name)) throw new Error('Tên nhóm không hợp lệ: ' + name);
      if(gFind(name)) throw new Error('Đã có nhóm ' + name);
      const its = opt.xdata ? Object.entries(opt.xdata).map(([app, items]) => [app, cleanItems(items)]) : (opt.xd || null);
      const rec = { name, desc: String(opt.desc || opt.description || ''), xd: its && its.length ? its : null, sel: opt.selectable === false ? 0 : 1, anon: /^\*A/.test(name) ? 1 : 0 };
      const rep = [], seen = new Set();
      for(const e1 of [].concat(ents || [])){ const e0 = live(e1); if(!e0) throw new Error('Đối tượng không còn trên bản vẽ'); for(const e of holders(e0)){ if(seen.has(e)) continue; seen.add(e); const w = clone(e); delete w.userAdded; w.agrp = (w.agrp || []).filter(x => x !== name).concat([name]); rep.push([e, w]); } }
      commitWith(rep.length ? { rep } : null, { redo: () => { if(!gFind(name)) gList().push(rec); }, undo: () => { const i = gList().indexOf(rec); if(i >= 0) gList().splice(i, 1); } });
      return name; },
    remove(name){ const g = gFind(name); if(!g) return false; const K = String(name).toUpperCase();
      const rep = G.members(name).map(e => { const w = clone(e); delete w.userAdded; w.agrp = (w.agrp || []).filter(x => String(x).toUpperCase() !== K); if(!w.agrp.length) delete w.agrp; return [e, w]; });
      commitWith(rep.length ? { rep } : null, { redo: () => { const i = gList().indexOf(g); if(i >= 0) gList().splice(i, 1); }, undo: () => { if(!gList().includes(g)) gList().push(g); } });
      return true; },
    setXdata(name, app, items){ const g = gFind(name); if(!g) throw new Error('Không có nhóm ' + name); const K = String(app).toUpperCase(); const old = g.xd; const nx = (old || []).filter(x => String(x[0]).toUpperCase() !== K); if(items != null) nx.push([String(app), cleanItems(items)]);
      commitWith(null, { redo: () => { g.xd = nx.length ? nx : null; }, undo: () => { g.xd = old; } }); return true; }
  };
  API.group = G;
  // DVDCAD.groups() (đọc) giữ như cũ — thêm số thành viên hiện có
  API.groups = () => G.list();

  /* ---------------- handle trong tệp ---------------- */
  // e.hnd: handle của đối tượng (thành phần khối / kích thước: e.bhnd = handle của INSERT / DIMENSION) trong tệp vừa mở hoặc vừa lưu
  API.handleOf = e => !e ? null : (e.grp ? (e.bhnd || null) : (e.hnd || null));
  API.byHandle = h => { const k = String(h || '').toUpperCase(); if(!k) return null; return ME().find(e => (e.grp ? e.bhnd : e.hnd) === k) || null; };
  API.oidOf = e => e ? (e._oid || (e._oid = newOid())) : null;
  API.byOid = id => ME().find(e => e._oid === id) || null;
  API.commitWith = commitWith;
})();
