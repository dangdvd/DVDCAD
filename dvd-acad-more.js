/* DVDCAD — bổ sung kiểu AutoCAD (v4b)
   Lệnh: LINETYPE LTSCALE CELTSCALE LWEIGHT PICKSTYLE QSELECT MLEADER QLEADER ALIGN
   Giao diện: chú thích (tooltip) ribbon kiểu AutoCAD, gợi ý thuộc tính khi rê chuột lên đối tượng */
(function(){
  'use strict';
  const A = window.DVDAcad; if(!A || A._more || !window.DVDCmd) return; A._more = true;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const say = m => { try{ toast(m); }catch(_){} };
  const log = m => A.log(m);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const deep = e => JSON.parse(JSON.stringify(e));
  const copyOf = e => { const w = deep(e); delete w.userAdded; return w; };
  const cmd = (keys, desc, fn) => DVDCmd.register(keys, desc, () => A.run(keys[0], fn), { engine: true });
  const plain = (keys, desc, fn) => DVDCmd.register(keys, desc, fn, {});
  const hasDoc = () => { try{ return A.hasDoc ? A.hasDoc() : entities.length > 0; }catch(_){ return false; } };
  const TYPE_VN = { LINE: 'Đường thẳng', CIRCLE: 'Đường tròn', ARC: 'Cung tròn', POLYLINE: 'Đa tuyến', TEXT: 'Chữ', ELLIPSE: 'Elip', SOLID: 'Vùng tô', HATCH: 'Hatch', POINT: 'Điểm', XLINE: 'Đường dựng' };
  const NOLT = { TEXT: 1, HATCH: 1, SOLID: 1, POINT: 1 };

  /* ===================== KIỂU NÉT / BỀ RỘNG ===================== */
  plain(['LINETYPE', 'LT', 'LTYPE', 'DDLTYPE'], 'Quản lý kiểu nét (nét đứt, nét tâm…), LTSCALE', () => { if(A.openLinetypes) A.openLinetypes(); });
  plain(['LWEIGHT', 'LW', 'LINEWEIGHT'], 'Cài đặt bề rộng nét (hiện LWT, bề rộng hiện hành)', () => { if(A.openLweight) A.openLweight(); });
  cmd(['LTSCALE', 'LTS'], 'Tỉ lệ kiểu nét toàn cục', async () => {
    const r = await A.getNum('Nhập hệ số tỉ lệ kiểu nét mới', { def: +(+LTSCALE).toPrecision(6) }); if(r.num == null) return;
    if(!(r.num > 0)){ log('Tỉ lệ phải > 0.'); return; } A.setLTScale(r.num); log('LTSCALE = ' + r.num + ' — đang dựng lại hình.');
  });
  cmd(['CELTSCALE'], 'Tỉ lệ kiểu nét cho đối tượng mới', async () => {
    const r = await A.getNum('Nhập giá trị mới cho CELTSCALE', { def: A.LS.celts || 1 }); if(r.num == null) return;
    if(!(r.num > 0)){ log('Tỉ lệ phải > 0.'); return; } A.setCELTS(r.num); log('CELTSCALE = ' + r.num);
  });
  plain(['PICKSTYLE'], 'Bật/tắt chọn cả nhóm/khối (Ctrl+Shift+A)', () => A.toggle('pickGroup'));

  /* ===================== QSELECT (chọn nhanh theo thuộc tính) ===================== */
  const PROPS = [
    ['layer', 'Lớp', e => e.layer || '0'],
    ['color', 'Màu', e => e.bl ? 'ByLayer' : String(e.col || '').toLowerCase()],
    ['lt', 'Kiểu nét', e => NOLT[e.type] ? '' : (e.lt || 'ByLayer')],
    ['lw', 'Bề rộng nét (mm)', e => e.lw > 0 ? (e.lw / 100).toFixed(2) : 'ByLayer'],
    ['blk', 'Thuộc khối', e => e.blk ? String(e.blk).replace(/^\*/, '') : ''],
    ['text', 'Nội dung chữ', e => e.type === 'TEXT' ? String(e.text || '') : ''],
    ['h', 'Cao chữ', e => e.type === 'TEXT' ? +(e.h || 0) : NaN],
    ['len', 'Chiều dài', e => { try{ const c = A.G.curveOf(e); return c ? (c.kind === 'arc' ? c.u1 * e.r : c.len) : NaN; }catch(_){ return NaN; } }],
    ['r', 'Bán kính', e => (e.type === 'CIRCLE' || e.type === 'ARC') ? e.r : NaN]
  ];
  function qselect(){
    if(!hasDoc()){ say('Mở bản vẽ trước.'); return; }
    const src = () => { const pre = selEnts.size ? [...selEnts] : null; return pre; };
    const types = {}; for(const e of modelEntities) types[e.type] = (types[e.type] || 0) + 1;
    const opt = (v, t, s) => '<option value="' + esc(v) + '"' + (s ? ' selected' : '') + '>' + esc(t) + '</option>';
    // bố cục như Quick Select của AutoCAD: danh sách thuộc tính dạng listbox, cách áp dụng bằng nút chọn
    const R = (l, c) => '<label class="dvd-frow"><span>' + l + '</span><span class="v">' + c + '</span></label>';
    const html = '<div style="width:400px">' + R('Áp dụng cho:', '<select id="qsScope">' + opt('all', 'Toàn bản vẽ', !selEnts.size) + (selEnts.size ? opt('sel', 'Tập đang chọn (' + selEnts.size + ')', true) : '') + '</select>') +
      R('Loại đối tượng:', '<select id="qsType">' + opt('*', 'Nhiều loại (' + modelEntities.length + ')') + Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => opt(t, (TYPE_VN[t] || t) + ' (' + n + ')')).join('') + '</select>') +
      '<label class="dvd-frow" style="align-items:flex-start"><span>Thuộc tính:</span><span class="v"><select id="qsProp" size="7" style="height:auto">' + PROPS.map((p, i) => opt(p[0], p[1], i === 0)).join('') + '</select></span></label>' +
      R('Toán tử:', '<select id="qsOp">' + opt('=', '= Bằng') + opt('!=', '<> Khác') + opt('>', '> Lớn hơn') + opt('<', '< Nhỏ hơn') + opt('~', '* Chứa') + opt('*', 'Chọn tất cả') + '</select>') +
      R('Giá trị:', '<input id="qsVal" list="qsList"><datalist id="qsList"></datalist>') +
      '<fieldset class="acw-grp" style="margin-top:8px"><legend>Cách áp dụng</legend><label class="acw-ck"><input type="radio" name="qsHow" value="in" checked><span>Đưa vào tập chọn mới</span></label><br><label class="acw-ck"><input type="radio" name="qsHow" value="out"><span>Loại khỏi tập chọn mới</span></label></fieldset>' +
      '<label class="acw-ck" style="margin-top:4px"><input type="checkbox" id="qsAppend"><span>Gộp vào tập đang chọn</span></label></div>';
    A.dialog({ title: 'Chọn nhanh', help: 'QSELECT', html,
      onOpen: root => {
        const fill = () => { const pk = root.querySelector('#qsProp').value, ty = root.querySelector('#qsType').value; const P = PROPS.find(p => p[0] === pk); const vals = new Map();
          const base = root.querySelector('#qsScope').value === 'sel' ? [...selEnts] : modelEntities;
          for(const e of base){ if(ty !== '*' && e.type !== ty) continue; let v = P[2](e); if(v === '' || (typeof v === 'number' && !isFinite(v))) continue; if(typeof v === 'number') v = +v.toPrecision(6); vals.set(String(v), (vals.get(String(v)) || 0) + 1); if(vals.size > 400) break; }
          const arr = [...vals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 200);
          root.querySelector('#qsList').innerHTML = arr.map(([v, n]) => '<option value="' + esc(v) + '">' + n + ' đối tượng</option>').join('');
          const inp = root.querySelector('#qsVal'); if(!inp.value && arr.length) inp.value = arr[0][0]; };
        ['#qsProp', '#qsType', '#qsScope'].forEach(id => root.querySelector(id).addEventListener('change', () => { root.querySelector('#qsVal').value = ''; fill(); }));
        fill(); },
      ok: root => {
        const g = id => root.querySelector(id).value; const P = PROPS.find(p => p[0] === g('#qsProp')); const ty = g('#qsType'), op = g('#qsOp'), how = (root.querySelector('input[name=qsHow]:checked') || { value: 'in' }).value; const raw = g('#qsVal').trim(); const vn = parseFloat(raw.replace(',', '.'));
        const base = (g('#qsScope') === 'sel' ? [...selEnts] : A.selectable ? A.selectable() : modelEntities).filter(e => !A.isLocked(e));
        const test = e => { if(ty !== '*' && e.type !== ty) return false; if(op === '*') return true; const v = P[2](e);
          if(typeof v === 'number'){ if(!isFinite(v)) return false; if(op === '=') return Math.abs(v - vn) <= Math.max(1e-6, Math.abs(vn) * 1e-6); if(op === '!=') return Math.abs(v - vn) > Math.max(1e-6, Math.abs(vn) * 1e-6); if(op === '>') return v > vn; if(op === '<') return v < vn; return String(v).includes(raw); }
          const a = String(v).toLowerCase(), b = raw.toLowerCase(); if(op === '=') return a === b; if(op === '!=') return a !== b; if(op === '~') return a.includes(b); const x = parseFloat(a); if(!isFinite(x) || !isFinite(vn)) return false; return op === '>' ? x > vn : x < vn; };
        const hit = base.filter(e => (ty === '*' || e.type === ty) ? (how === 'in' ? test(e) : !test(e)) : false);
        if(!root.querySelector('#qsAppend').checked) selEnts.clear();
        for(const e of hit) selEnts.add(e);
        try{ refreshPanSel(); }catch(_){} A.paint(); log('Chọn nhanh: ' + hit.length + ' đối tượng' + (selEnts.size !== hit.length ? ' (tổng ' + selEnts.size + ')' : ''));
        say('Đã chọn ' + selEnts.size + ' đối tượng');
      } });
  }
  plain(['QSELECT', 'QSE'], 'Chọn nhanh theo loại & thuộc tính (lớp, màu, kiểu nét, chữ…)', () => { if(A.busy()) A.cancel(true); qselect(); });

  /* ===================== MLEADER / QLEADER (ghi chú có mũi tên) ===================== */
  function txtH(){ try{ const m = A.MLS; if(m && m.th > 0) return m.th; }catch(_){} try{ const d = A.DS; if(d && d.txt > 0) return d.txt; }catch(_){} try{ return +defaultTextH().toPrecision(3); }catch(_){ return 2.5; } }
  A.leaderEnts = (pts, text, h) => leaderEnts(pts, text, h);   // dùng cho ô xem trước của Multileader Style Manager
  function leaderEnts(pts, text, h){
    const out = []; const M = A.MLS || {}; const s = M.asz > 0 ? M.asz : h * ((A.DS && A.DS.asz) || 1); const ak = M.arrow || 'closed';
    const a = pts[0], b = pts[1]; const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    let bx = a.x + ux * s, by = a.y + uy * s; const nx = -uy * s / 6, ny = ux * s / 6;
    if(ak === 'closed') out.push({ type: 'SOLID', pts: [{ x: a.x, y: a.y }, { x: bx + nx, y: by + ny }, { x: bx - nx, y: by - ny }, { x: bx - nx, y: by - ny }] });
    else if(ak === 'open') out.push({ type: 'POLYLINE', vertices: [{ x: bx + nx, y: by + ny }, { x: a.x, y: a.y }, { x: bx - nx, y: by - ny }], closed: false });
    else if(ak === 'dot'){ out.push({ type: 'HATCH', loops: [Array.from({ length: 16 }, (_, i) => ({ x: a.x + s / 4 * Math.cos(i * Math.PI / 8), y: a.y + s / 4 * Math.sin(i * Math.PI / 8) }))], solid: true }); bx = a.x + ux * s / 4; by = a.y + uy * s / 4; }
    else if(ak === 'tick'){ const t = s / 2; out.push({ type: 'LINE', x1: a.x - (ux + nx / s * 6) * t * 0.7, y1: a.y - (uy + ny / s * 6) * t * 0.7, x2: a.x + (ux + nx / s * 6) * t * 0.7, y2: a.y + (uy + ny / s * 6) * t * 0.7 }); bx = a.x; by = a.y; }
    else { bx = a.x; by = a.y; }
    out.push({ type: 'POLYLINE', vertices: [{ x: bx, y: by }].concat(pts.slice(1).map(p => ({ x: p.x, y: p.y }))), closed: false });
    const last = pts[pts.length - 1], prev = pts[pts.length - 2]; const dir = last.x >= prev.x ? 1 : -1; const land = h * (M.land > 0 ? M.land : 1.2);
    const lx = last.x + dir * land; out.push({ type: 'LINE', x1: last.x, y1: last.y, x2: lx, y2: last.y });
    if(text){ out.push({ type: 'TEXT', x: lx + dir * h * 0.4, y: last.y, h, rot: 0, text, ha: dir > 0 ? 'left' : 'right', va: 'middle', mt: true });
      if(M.frame){ const lines = String(text).split('\n'); const w = Math.max(...lines.map(l => [...l].length)) * h * 0.72 + h * 0.8, hh = lines.length * h * 1.5 + h * 0.4; const x0 = dir > 0 ? lx : lx - w, y0 = last.y - hh / 2; out.push({ type: 'POLYLINE', vertices: [{ x: x0, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + hh }, { x: x0, y: y0 + hh }], closed: true }); } }
    return out;
  }
  A.leaderEnts = leaderEnts; A.leaderTxtH = txtH;
  // kind: false = MLEADER (2 điểm), true = QLEADER (tối đa 3 điểm + bề rộng chữ), 'L' = LEADER cổ điển (điểm tới khi Enter)
  async function leaderCmd(multi){
    const h = txtH(); const lisp = !!(A.fromLisp && A.fromLisp()), classic = multi === 'L';
    const r1 = await A.getPoint('Chỉ định vị trí đầu mũi tên'); if(!r1.pt) return;
    const pts = [r1.pt];
    for(;;){
      const r = await A.getPoint(pts.length === 1 ? 'Chỉ định vị trí đường dẫn (gờ chữ)' : 'Chỉ định điểm tiếp theo (Enter = viết chữ)', { base: pts[pts.length - 1], preview: (g, p) => g.ents(leaderEnts(pts.concat([p]), '', h)) });
      if(r.none){ if(pts.length >= 2) break; return; }
      if(!r.pt) return; pts.push(r.pt);
      if(!multi && pts.length >= 2) break;
      if(multi === true && lisp && pts.length >= 3) break;
      if(pts.length >= (classic ? 50 : 6)) break;
    }
    let text = null;
    // gọi từ LISP / script: chữ nhập ở dòng lệnh từng dòng, dòng trống = xong (như AutoCAD)
    if(lisp || classic){
      if(multi === true && lisp) await A.getNum('Chỉ định bề rộng chữ', { def: 0 });
      const lines = [];
      for(;;){ const r = await A.getStr(lines.length ? 'Nhập dòng chữ tiếp theo' : 'Nhập dòng chữ đầu tiên'); const t = r.str == null ? '' : String(r.str); if(!t) break; lines.push(t); if(!lisp && !classic) break; }
      text = lines.join('\n');
    }
    else { try{ text = await askText({ title: 'Nội dung ghi chú', value: '', multiline: true }); }catch(_){ text = prompt('Nội dung ghi chú', ''); } }
    if(text == null) return;
    const ents = leaderEnts(pts, String(text).replace(/\r/g, ''), h); const gid = A.newGroupId('L');
    for(const e of ents){ A.newProps(e); delete e.lt; e.grp = gid; e.blk = '*LEADER'; if(e.type === 'TEXT') e.ldp = pts.map(p => ({ x: p.x, y: p.y })); }   // ldp: các điểm đường dẫn (để MLEADEREDIT / ALIGN / COLLECT dựng lại)
    A.commit({ add: ents }, 'Đã thêm ghi chú dẫn');
  }
  cmd(['MLEADER', 'MLD'], 'Ghi chú có mũi tên (multileader)', () => leaderCmd(false));
  cmd(['LEADER', 'LEAD'], 'Đường dẫn ghi chú: các điểm, Enter, rồi gõ chữ từng dòng (dòng trống = xong)', () => leaderCmd('L'));
  cmd(['QLEADER', 'LE'], 'Ghi chú dẫn nhiều đoạn', () => leaderCmd(true));

  /* ===================== ALIGN ===================== */
  cmd(['ALIGN', 'AL'], 'Căn chỉnh: dời + xoay (+ tỉ lệ) theo 2 cặp điểm', async () => {
    const s = await A.getSel('Chọn đối tượng cần căn chỉnh'); const sel = (s.sel || []).filter(e => !A.isLocked(e)); if(!sel.length) return;
    const s1 = await A.getPoint('Chỉ định điểm nguồn thứ nhất'); if(!s1.pt) return;
    const d1 = await A.getPoint('Chỉ định điểm đích thứ nhất', { base: s1.pt, preview: (g, p) => g.xform(sel, w => translateEnt(w, p.x - s1.pt.x, p.y - s1.pt.y)) }); if(!d1.pt) return;
    const s2 = await A.getPoint('Chỉ định điểm nguồn thứ hai (Enter = chỉ dời)');
    const dx = d1.pt.x - s1.pt.x, dy = d1.pt.y - s1.pt.y;
    if(!s2.pt){ A.commit({ rep: sel.map(e => { const w = copyOf(e); translateEnt(w, dx, dy); return [e, w]; }) }, 'Đã dời'); return; }
    const d2 = await A.getPoint('Chỉ định điểm đích thứ hai', { base: d1.pt }); if(!d2.pt) return;
    const a0 = Math.atan2(s2.pt.y - s1.pt.y, s2.pt.x - s1.pt.x), a1 = Math.atan2(d2.pt.y - d1.pt.y, d2.pt.x - d1.pt.x);
    const L0 = Math.hypot(s2.pt.x - s1.pt.x, s2.pt.y - s1.pt.y), L1 = Math.hypot(d2.pt.x - d1.pt.x, d2.pt.y - d1.pt.y);
    let scale = false;
    if(L0 > 1e-12 && Math.abs(L1 / L0 - 1) > 1e-9){ const k = await A.getKw('Tỉ lệ đối tượng theo điểm căn chỉnh?', { kw: [{ k: 'Y', t: 'Có' }, { k: 'N', t: 'Không' }], def: 'N' }); scale = k.kw === 'Y'; }
    const rep = sel.map(e => { const w = copyOf(e); translateEnt(w, dx, dy); rotateEnt(w, (a1 - a0) * R2D, d1.pt); if(scale && L0 > 1e-12) scaleEnt(w, L1 / L0, d1.pt); return [e, w]; });
    A.commit({ rep }, 'Đã căn chỉnh ' + sel.length + ' đối tượng');
  });

  /* ===================== TOOLTIP RIBBON KIỂU AUTOCAD ===================== */
  const CSS = `
  .ac-tip{position:fixed;z-index:4000;max-width:300px;background:#f3f5f8;color:#1b2027;border:1px solid #9aa4b2;border-radius:3px;box-shadow:0 6px 20px rgba(0,0,0,.45);padding:8px 10px 6px;font:12px system-ui,sans-serif;pointer-events:none}
  .ac-tip b{display:block;font-size:13px;margin-bottom:3px}
  .ac-tip .d{color:#333b46;line-height:1.35}
  .ac-tip .c{margin-top:6px;padding-top:5px;border-top:1px solid #c9d0da;color:#4e5866;font-size:11px;display:flex;justify-content:space-between;gap:12px}
  .ac-tip .c code{font:600 11px ui-monospace,Menlo,monospace;color:#1b2027}
  .ac-roll{position:fixed;z-index:3500;background:rgba(36,41,50,.96);color:#e6eaf0;border:1px solid #4a5363;border-radius:4px;box-shadow:0 4px 14px rgba(0,0,0,.45);padding:6px 9px;font:12px system-ui,sans-serif;pointer-events:none;min-width:170px}
  .ac-roll b{display:block;color:#fff;margin-bottom:3px;font-size:12.5px}
  .ac-roll div{display:flex;justify-content:space-between;gap:14px;line-height:1.5}
  .ac-roll span:first-child{color:#9aa4b2}
  .ac-roll .sw{display:inline-block;width:10px;height:10px;border:1px solid rgba(255,255,255,.5);margin-right:5px;vertical-align:-1px}
  `;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let tipEl = null, tipT = 0, tipFor = null;
  function hideTip(){ clearTimeout(tipT); tipFor = null; if(tipEl){ tipEl.remove(); tipEl = null; } }
  function cmdInfo(c){ const k = String(c || '').split('|')[0].toUpperCase(); return DVDCmd.commands.find(x => x.k.includes(k)) || null; }
  document.addEventListener('mouseover', e => {
    if(!document.documentElement.classList.contains('acad')) return;
    const b = e.target.closest && e.target.closest('#acadTop [data-c], #acadTop [data-q], #acadStatus button[data-k], #acadStatus button[data-x]');
    if(!b || b.dataset.tl != null){ if(tipFor) hideTip(); return; }
    if(b === tipFor) return; hideTip(); tipFor = b;
    if(b.title){ b.dataset.tip = b.title; b.removeAttribute('title'); }
    tipT = setTimeout(() => {
      if(tipFor !== b || !document.body.contains(b)) return;
      const raw = b.dataset.tip || ''; const c = b.dataset.c || ''; const info = c ? cmdInfo(c) : null;
      const name = raw.replace(/\s*\([A-Z0-9|]+\)\s*$/, '') || (info ? info.k[0] : '');
      let h = '<b>' + esc(name) + '</b>';
      if(info && info.d && info.d !== name) h += '<div class="d">' + esc(info.d) + '</div>';
      if(info) h += '<div class="c"><span>Lệnh: <code>' + esc(info.k[0]) + '</code>' + (info.k.length > 1 ? ' · tắt: <code>' + esc(info.k.slice(1, 3).join(', ')) + '</code>' : '') + '</span><span>F1 = trợ giúp</span></div>';
      tipEl = document.createElement('div'); tipEl.className = 'ac-tip'; tipEl.innerHTML = h; document.body.appendChild(tipEl);
      const r = b.getBoundingClientRect(), tr = tipEl.getBoundingClientRect();
      let x = r.left, y = r.bottom + 6; if(b.closest('#acadStatus')) y = r.top - tr.height - 6;
      tipEl.style.left = Math.max(4, Math.min(x, innerWidth - tr.width - 6)) + 'px'; tipEl.style.top = Math.max(4, y) + 'px';
    }, 650);
  }, true);
  document.addEventListener('pointerdown', hideTip, true);
  window.addEventListener('blur', hideTip);

  /* ===================== GỢI Ý THUỘC TÍNH KHI RÊ CHUỘT (rollover tooltip) ===================== */
  let rollEl = null, rollT = 0, rollFor = null;
  function hideRoll(){ clearTimeout(rollT); rollFor = null; if(rollEl){ rollEl.remove(); rollEl = null; } }
  A.onHover = (e, m) => {
    if(!e || !m || A.SET.rollover === false || !document.documentElement.classList.contains('acad')){ hideRoll(); return; }
    if(e === rollFor){ if(rollEl){ const r = cv.getBoundingClientRect(); rollEl.style.left = Math.min(r.left + m.x + 16, innerWidth - rollEl.offsetWidth - 6) + 'px'; rollEl.style.top = Math.min(r.top + m.y + 18, innerHeight - rollEl.offsetHeight - 6) + 'px'; } return; }
    hideRoll(); rollFor = e;
    rollT = setTimeout(() => {
      if(rollFor !== e) return;
      const ly = e.layer || '0', col = e.col || '#ffffff';
      let ttl = TYPE_VN[e.type] || e.type;
      if(e.blk){ const b = String(e.blk); ttl = b.startsWith('*DIM') ? 'Kích thước' : b === '*LEADER' ? 'Ghi chú dẫn' : 'Khối: ' + b.replace(/^\*/, ''); }
      const row = (k, v) => '<div><span>' + esc(k) + '</span><span>' + v + '</span></div>';
      let h = '<b>' + esc(ttl) + '</b>' + row('Màu', '<i class="sw" style="background:' + esc(col) + '"></i>' + (e.bl ? 'ByLayer' : esc(col))) + row('Lớp', esc(ly));
      if(!NOLT[e.type]) h += row('Kiểu nét', esc(e.lt ? e.lt : 'ByLayer'));
      if(e.type === 'TEXT' && !e.blk) h += row('Cao chữ', esc(A.fmt ? A.fmt(e.h || 0) : e.h));
      if(e.dimv != null || (e.dimd && e.type === 'TEXT')) h += row('Giá trị', esc(e.text || ''));
      rollEl = document.createElement('div'); rollEl.className = 'ac-roll'; rollEl.innerHTML = h; document.body.appendChild(rollEl);
      const r = cv.getBoundingClientRect(); rollEl.style.left = Math.min(r.left + m.x + 16, innerWidth - rollEl.offsetWidth - 6) + 'px'; rollEl.style.top = Math.min(r.top + m.y + 18, innerHeight - rollEl.offsetHeight - 6) + 'px';
    }, 900);
  };
  cv.addEventListener('pointerdown', hideRoll, true);
  window.addEventListener('wheel', hideRoll, { passive: true, capture: true });

  /* ===================== PLOT (in theo khổ giấy & tỉ lệ như AutoCAD) ===================== */
  const PAPERS = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189] };
  // khổ giấy như DWG To PDF.pc3 (mm, theo chiều dọc) + tên chuẩn của AutoCAD (canonical media name)
  // danh sách như DWG To PDF.pc3: ISO A / B / C, ISO full bleed (không lề), ISO expand (lề hẹp), ANSI, ARCH (+ full bleed / expand), JIS, Legal
  // mg: lề in mặc định (mm) của khổ — chọn khổ trong hộp PLOT thì đặt lại ô Lề; media: tên chuẩn của AutoCAD (mã 4 của PLOTSETTINGS)
  const IN = 25.4, PAPER_SIZES = {}, f2 = v => (+v).toFixed(2);
  const addP = (key, w, h, label, grp, pre, nm, mg, inch) => { PAPER_SIZES[key] = { w, h, label, grp, mg, inch, media: pre + nm + '_(' + (inch ? f2(Math.max(...inch)) + '_x_' + f2(Math.min(...inch)) + '_Inches)' : f2(Math.max(w, h)) + '_x_' + f2(Math.min(w, h)) + '_MM)') }; };
  const ISO_A = [['4A0', 1682, 2378], ['2A0', 1189, 1682], ['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148]];
  const ISO_B = [['B0', 1000, 1414], ['B1', 707, 1000], ['B2', 500, 707], ['B3', 353, 500], ['B4', 250, 353], ['B5', 176, 250]];
  const ISO_C = [['C0', 917, 1297], ['C1', 648, 917], ['C2', 458, 648], ['C3', 324, 458], ['C4', 229, 324], ['C5', 162, 229], ['C6', 114, 162]];
  const ANSI = [['A', 8.5, 11], ['B', 11, 17], ['C', 17, 22], ['D', 22, 34], ['E', 34, 44], ['F', 28, 40]], ARCH = [['A', 9, 12], ['B', 12, 18], ['C', 18, 24], ['D', 24, 36], ['E', 36, 48], ['E1', 30, 42], ['E2', 26, 38], ['E3', 27, 39]];
  for(const [k, w, h] of [...ISO_A, ...ISO_B, ...ISO_C]) addP(k, w, h, 'ISO ' + k, 'ISO', 'ISO_', k, 5);
  for(const [k, w, h] of [...ISO_A, ...ISO_B, ...ISO_C]) if(k !== 'A6') addP('FB_' + k, w, h, 'ISO full bleed ' + k, 'ISO full bleed', 'ISO_full_bleed_', k, 0);
  for(const [k, w, h] of ISO_A.slice(2, 7)) addP('EX_' + k, w, h, 'ISO expand ' + k, 'ISO expand', 'ISO_expand_', k, 3);
  for(const [T, L] of [['ANSI', ANSI], ['ARCH', ARCH]]){
    for(const [k, w, h] of L) addP(T + '_' + k, w * IN, h * IN, T + ' ' + k, T, T + '_', k, 6.35, [w, h]);
    for(const [k, w, h] of L) addP(T + '_FB_' + k, w * IN, h * IN, T + ' full bleed ' + k, T + ' full bleed', T + '_full_bleed_', k, 0, [w, h]);
    for(const [k, w, h] of L) if(k !== 'F' && !/E\d/.test(k)) addP(T + '_EX_' + k, w * IN, h * IN, T + ' expand ' + k, T + ' expand', T + '_expand_', k, 3, [w, h]); }
  addP('JIS_B4', 257, 364, 'JIS B4', 'Khổ khác', 'JIS_', 'B4', 5); addP('JIS_B5', 182, 257, 'JIS B5', 'Khổ khác', 'JIS_', 'B5', 5); addP('LEGAL', 8.5 * IN, 14 * IN, 'Legal', 'Khổ khác', '', 'Legal', 6.35, [8.5, 14]);
  const paperName = () => PS.paper === 'custom' ? 'tự chọn' : ((PAPER_SIZES[PS.paper] || {}).label || PS.paper).replace(/^ISO /, '');
  // nhãn như AutoCAD: "ISO A3 (420.00 x 297.00 MM)", "ANSI D (34.00 x 22.00 Inches)" — cạnh dài trước, hướng chọn riêng
  const paperLabel = k => { const P = PAPER_SIZES[k]; if(!P) return k; return P.label + (P.inch ? ' (' + f2(Math.max(...P.inch)) + ' x ' + f2(Math.min(...P.inch)) + ' Inches)' : ' (' + f2(Math.max(P.w, P.h)) + ' x ' + f2(Math.min(P.w, P.h)) + ' MM)'); };
  // tên khổ của AutoCAD (mã 4 của PLOTSETTINGS), theo hướng ngang như DWG To PDF
  A.paperMedia = (k, cw, ch) => { const P = PAPER_SIZES[k]; if(!P){ const W = Math.max(cw || 420, ch || 297), H = Math.min(cw || 420, ch || 297); return 'User_(' + f2(W) + '_x_' + f2(H) + '_MM)'; } return P.media; };
  // tên khổ AutoCAD → khổ DVDCAD (so phần tên trước kích thước, không phân biệt hoa thường)
  A.paperFromMedia = m => { const b = x => String(x || '').toLowerCase().replace(/_\(.*$/, '').replace(/^(iso|ansi|arch|jis)_/, '$1_'); const t = b(m); if(!t) return null; for(const k in PAPER_SIZES) if(b(PAPER_SIZES[k].media) === t) return k; return null; };
  A.paperLabel = paperLabel;
  A.PAPER_SIZES = PAPER_SIZES;
  const SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000, 2000, 5000];
  const PS = Object.assign({ paper: 'A3', land: true, area: 'extents', fit: true, scale: 100, center: true, style: 'mono', lw: true, margin: 5, win: null, fmt: 'pdf' }, (() => { try{ return JSON.parse(localStorage.getItem('dvd:plot') || '{}'); }catch(_){ return {}; } })());
  PS.win = null;
  // thiết lập trang có tên (Page Setup) theo bản vẽ — PLOT chọn / thêm; PSETUPIN nhập từ bản vẽ khác
  const PSU_KEYS = ['paper', 'land', 'area', 'fit', 'scale', 'center', 'style', 'lw', 'margin', 'dev', 'ud', 'cw', 'ch', 'tp', 'ps', 'slw'];
  const psuKey = () => 'dvd:psetups::' + ((typeof currentName === 'string' && currentName) || '');
  A.pageSetups = () => { try{ return JSON.parse(localStorage.getItem(psuKey()) || '{}') || {}; }catch(_){ return {}; } };
  A.pageSetupsSave = o => { try{ if(o && Object.keys(o).length) localStorage.setItem(psuKey(), JSON.stringify(o)); else localStorage.removeItem(psuKey()); }catch(_){} };
  A.pageSetupOf = () => { const o = {}; for(const k of PSU_KEYS) if(PS[k] !== undefined) o[k] = PS[k]; return o; };
  A.pageSetupApply = o => { for(const k of PSU_KEYS) if(o && o[k] !== undefined) PS[k] = o[k]; psSave(); };
  const psSave = () => { try{ const o = Object.assign({}, PS); delete o.win; localStorage.setItem('dvd:plot', JSON.stringify(o)); }catch(_){} };
  const mmPerUnit = () => { try{ return unitToMM() || 1; }catch(_){ return 1; } };   // không rõ đơn vị: coi là mm
  const LYT = () => { try{ const U = A.curUserLayout && A.curUserLayout(); return U ? U.def : null; }catch(_){ return null; } };   // layout giấy do người dùng tạo
  function plotArea(){
    const D = LYT(); if(D) return { x0: 0, y0: 0, x1: D.size[0], y1: D.size[1] };
    if(PS.area === 'window' && PS.win) return PS.win;
    if(PS.area === 'display'){ const b = viewWorldAABB(); return { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY }; }
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for(const e of entities){ if(A.isHiddenE(e)) continue; const bb = entBBox(e); if(!bb) continue; if(bb.x0 < a) a = bb.x0; if(bb.y0 < b) b = bb.y0; if(bb.x1 > c) c = bb.x1; if(bb.y1 > d) d = bb.y1; }
    if(!isFinite(a)){ const v = viewWorldAABB(); return { x0: v.minX, y0: v.minY, x1: v.maxX, y1: v.maxY }; }
    return { x0: a, y0: b, x1: c, y1: d };
  }
  function paperMM(){ const D = LYT(); if(D) return [D.size[0], D.size[1]]; const P0 = PAPER_SIZES[PS.paper]; const p = P0 ? [P0.w, P0.h] : PS.paper === 'custom' && PS.cw > 0 && PS.ch > 0 ? [Math.min(PS.cw, PS.ch), Math.max(PS.cw, PS.ch)] : PAPERS.A3; return PS.land ? [p[1], p[0]] : [p[0], p[1]]; }
  // tỉ lệ thực: mm giấy trên 1 đơn vị bản vẽ
  function plotK(area, pw, ph){
    if(LYT()) return 1;
    const aw = Math.max(1e-9, area.x1 - area.x0), ah = Math.max(1e-9, area.y1 - area.y0);
    if(PS.fit) return Math.min(pw / aw, ph / ah);
    return mmPerUnit() / (PS.scale || 1);
  }
  // vec = true: ghi thành trang PDF vector (A.PdfCtx) thay cho ảnh; chữ nhỏ vẫn vẽ thành chữ (không thay bằng vạch) để phóng to đọc được
  function plotRender(dpi, forPreview, vec){
    const [Wmm, Hmm] = paperMM(); const mg = LYT() ? 0 : Math.max(0, +PS.margin || 0); const pw = Wmm - 2 * mg, ph = Hmm - 2 * mg;
    const area = plotArea(); const k = plotK(area, pw, ph);
    const kind = vec === 'svg' && A.SvgCtx ? 'svg' : vec === 'xps' && A.XpsCtx ? 'xps' : vec && A.PdfCtx ? 'pdf' : null; vec = !!kind; const CSS_PER_MM = 96 / 25.4;
    const pxPerMM = vec ? CSS_PER_MM : dpi / 25.4; let pxW = Math.round(Wmm * pxPerMM), pxH = Math.round(Hmm * pxPerMM);
    const MAX = forPreview ? 400000 : 30000000; let sc = 1; if(!vec && pxW * pxH > MAX){ sc = Math.sqrt(MAX / (pxW * pxH)); pxW = Math.round(pxW * sc); pxH = Math.round(pxH * sc); }
    const realPxPerMM = vec ? CSS_PER_MM : pxW / Wmm, dpr = vec ? 1 : realPxPerMM / CSS_PER_MM;
    const VQ = kind === 'svg' && A.plotVecQuant ? A.plotVecQuant(CSS_PER_MM * 0.254) : null;   // máy in giảm màu: màu bảng máy in + chấm dither vector (ô 0,254 mm)
    const out = kind === 'xps' ? new A.XpsCtx(Wmm * CSS_PER_MM, Hmm * CSS_PER_MM, { flip: !!PS.ud, imgMax: 16e6 }).canvas : kind === 'svg' ? new A.SvgCtx(Wmm * CSS_PER_MM, Hmm * CSS_PER_MM, { flip: !!PS.ud, imgMax: 4e6, q: VQ }).canvas : kind ? new A.PdfCtx(Wmm * CSS_PER_MM, Hmm * CSS_PER_MM, 72 / 25.4 / CSS_PER_MM, { flip: !!PS.ud, imgMax: PS.dev === 'pdfsm' || PS.dev === 'pdfwm' ? 1.5e6 : 16e6 }).canvas : document.createElement('canvas'); if(!vec){ out.width = pxW; out.height = pxH; }
    const octx = out.getContext('2d'); let mask = null;
    const aw = area.x1 - area.x0, ah = area.y1 - area.y0;
    // vị trí vùng in trên giấy (mm, gốc trên-trái)
    let ox = mg, oy = mg; if(PS.center || PS.fit){ ox = (Wmm - aw * k) / 2; oy = (Hmm - ah * k) / 2; } else { oy = Hmm - mg - ah * k; }
    const sv = { ctx, rtw: _RTW, rth: _RTH, dpr: window.devicePixelRatio, plot: plotMode, lw: showLW, style: _plotStyle, cpm: _plotCssPerMM, v: { scale: view.scale, offsetX: view.offsetX, offsetY: view.offsetY, rot: view.rot }, grid: window.drawGrid, sb: window.drawScaleBar };
    _exporting = true; ctx = octx; _RTW = Wmm * CSS_PER_MM; _RTH = Hmm * CSS_PER_MM; view.rot = 0; plotMode = true;
    // In theo kiểu in (tắt = in đúng màu bản vẽ), co giãn bề rộng nét theo tỉ lệ in, in độ trong suốt
    const slw = PS.slw && !PS.fit && !LYT() ? Math.max(0.01, Math.min(100, k / mmPerUnit())) : 1, _tp = TPDISPLAY;
    _plotStyle = PS.style === 'color' || PS.ps === false ? '' : PS.style; showLW = !!PS.lw; _plotCssPerMM = PS.lw ? CSS_PER_MM * slw : 0; TPDISPLAY = PS.tp !== false;
    window.drawGrid = () => { try{ if(!LYT() && A.geomapPlotDraw) A.geomapPlotDraw(); }catch(_){} }; window.drawScaleBar = () => {}; const _tm = [window.__txtMax, window.__txtBar, window.__txtSkip]; if(vec){ window.__txtMax = 1e7; window.__txtBar = 0; window.__txtSkip = 0.02; }   // không in lưới; bản đồ nền (GEOMAP) đã chụp cho vùng in thì in dưới bản vẽ
    const _oh = OBJ_HIDE; if(LYT()){ const h = new Set(OBJ_HIDE || []); for(const e of entities) if(e.vpf) h.add(e); OBJ_HIDE = h; }   // khung nhìn & mép giấy: không in
    try{
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      view.scale = k * CSS_PER_MM; view.offsetX = ox * CSS_PER_MM - area.x0 * view.scale; view.offsetY = (oy + ah * k) * CSS_PER_MM + area.y0 * view.scale;
      window.__plotClear = !vec && !!(A.plotDepth && A.plotDepth(PS.dev) !== 'tc');   // giảm màu: vẽ lên nền trong suốt (alpha = độ phủ, bỏ khử răng cưa như máy vẽ)
      bbDirty = true; buildBBoxCache(); if(VQ) VQ.begin(); try{ draw(); } finally { if(VQ) VQ.end(); }
      // cắt bỏ phần ngoài vùng in (như AutoCAD)
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.fillStyle = '#ffffff';
      const X0 = ox * realPxPerMM - 2, Y0 = oy * realPxPerMM - 2, X1 = (ox + aw * k) * realPxPerMM + 2, Y1 = (oy + ah * k) * realPxPerMM + 2;
      octx.fillRect(0, 0, pxW, Math.max(0, Y0)); octx.fillRect(0, Y1, pxW, pxH - Y1); octx.fillRect(0, 0, Math.max(0, X0), pxH); octx.fillRect(X1, 0, pxW - X1, pxH);
      // giảm màu (256 màu / đen trắng) với bảng .ctb có màu tắt dither: vẽ thêm lượt mặt nạ cho biết điểm ảnh nào không dither
      const MK = !vec && A.plotDitherMask && A.plotDitherMask();
      if(MK){ mask = document.createElement('canvas'); mask.width = pxW; mask.height = pxH; ctx = mask.getContext('2d'); MK.begin(); try{ bbDirty = true; draw(); } finally { MK.end(); } }
    } finally {
      window.__plotClear = false; [window.__txtMax, window.__txtBar, window.__txtSkip] = _tm; TPDISPLAY = _tp; OBJ_HIDE = _oh; ctx = sv.ctx; _RTW = sv.rtw; _RTH = sv.rth; _exporting = false; plotMode = sv.plot; showLW = sv.lw; _plotStyle = sv.style; _plotCssPerMM = sv.cpm;
      view.scale = sv.v.scale; view.offsetX = sv.v.offsetX; view.offsetY = sv.v.offsetY; view.rot = sv.v.rot; window.drawGrid = sv.grid; window.drawScaleBar = sv.sb;
      Object.defineProperty(window, 'devicePixelRatio', { value: sv.dpr, configurable: true }); bbDirty = true;
    }
    const R = { canvas: out, pagePt: [Wmm * 72 / 25.4, Hmm * 72 / 25.4], k, area, Wmm, Hmm, ox, oy }; if(kind === 'pdf') R.pdf = octx;
    const ud = PS.ud; if(vec){ PS.ud = false; if(ud) octx.unflip(); }   // PDF: lộn ngược đã đặt trong ma trận trang (dấu in vẽ sau thì đứng thẳng)
    try{ if(A.plotPost) A.plotPost(R, forPreview); }catch(err){ console.warn('plotPost', err); } finally { PS.ud = ud; }
    if(kind === 'svg') R.svg = octx.toSVG(Wmm, Hmm); if(kind === 'xps') R.xps = octx;   // sau dấu in   // dấu in (PLOTSTAMP), in lộn ngược
    try{ if(!vec && A.plotQuantize) A.plotQuantize(R, mask); }catch(err){ console.warn('plotQuantize', err); }   // độ sâu màu của máy vẽ + dither theo kiểu in
    return R;
  }
  A.plotRender = plotRender; A.PS = PS;
  // PDF vector của thiết lập in hiện tại (PLOT / PUBLISH): trả Blob
  A.plotPDF = async (title) => { const r = plotRender(0, false, true); return A.pdfBuild([{ ctx: r.pdf }], { title: title || ((typeof currentName === 'string' && currentName) || ''), version: A.version || '' }); };
  /* v6u (G178): PDF vector nhiều trang từ cửa sổ của Model (khung tên của add-in) — pages: [{ x0, y0, x1, y1 (đơn vị bản vẽ), W, H (mm giấy), scale (1:scale) }],
     o: { title, mono (mặc định true: đen trắng như kiểu in của PLOT), files: true → mỗi trang một Blob }. Thiết lập in của người dùng (PLOT) không đổi. Trả Blob | [Blob]. */
  A.pdfWindows = async (pages, o) => { o = o || {}; const keep = Object.assign({}, PS), back = (typeof currentLayout !== 'undefined') ? currentLayout : -1, out = [];
    try{ if(A.layoutsSwitch) A.layoutsSwitch(null);
      for(const p of pages || []){ const W = Math.max(+p.W, +p.H), H = Math.min(+p.W, +p.H);
        Object.assign(PS, { paper: 'custom', cw: +p.W, ch: +p.H, land: +p.W >= +p.H, area: 'window', win: { x0: +p.x0, y0: +p.y0, x1: +p.x1, y1: +p.y1 }, fit: false, scale: +p.scale || 1, center: true, margin: 0, ud: false, style: o.mono === false ? 'color' : (keep.style && keep.style !== 'color' ? keep.style : 'mono') });
        void W; void H; const r = plotRender(0, false, true); out.push({ ctx: r.pdf }); } }
    finally{ for(const k of Object.keys(PS)) if(!(k in keep)) delete PS[k]; Object.assign(PS, keep); PS.win = keep.win || null; try{ if(back >= 0 && back !== currentLayout && typeof switchLayout === 'function') switchLayout(back); }catch(_){} }
    const meta = { title: o.title || ((typeof currentName === 'string' && currentName) || ''), version: A.version || '' };
    if(o.files) return Promise.all(out.map(pg => A.pdfBuild([pg], meta)));
    return A.pdfBuild(out, meta); };
  // khổ giấy, vùng in, tỉ lệ (mm giấy / đơn vị) và vị trí vùng in (mm từ góc trên trái) — như plotRender, không vẽ (máy vẽ HPGL/2)
  A.plotGeom = () => { const [Wmm, Hmm] = paperMM(); const mg = LYT() ? 0 : Math.max(0, +PS.margin || 0); const area = plotArea(); const k = plotK(area, Wmm - 2 * mg, Hmm - 2 * mg);
    const aw = area.x1 - area.x0, ah = area.y1 - area.y0; let ox = mg, oy = mg; if(PS.center || PS.fit){ ox = (Wmm - aw * k) / 2; oy = (Hmm - ah * k) / 2; } else { oy = Hmm - mg - ah * k; } return { Wmm, Hmm, area, k, ox, oy }; };
  function plotInfo(){ const [Wmm, Hmm] = paperMM(); const mg = +PS.margin || 0; const area = plotArea(); const k = plotK(area, Wmm - 2 * mg, Hmm - 2 * mg); const N = mmPerUnit() / k;
    const fits = (area.x1 - area.x0) * k <= Wmm - 2 * mg + 0.01 && (area.y1 - area.y0) * k <= Hmm - 2 * mg + 0.01;
    return { N, fits, wmm: (area.x1 - area.x0) * k, hmm: (area.y1 - area.y0) * k }; }
  function printCanvas(canvas, Wmm, Hmm){
    const url = canvas.toDataURL('image/png'); const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'; document.body.appendChild(fr);
    const d = fr.contentWindow.document; d.open(); d.write('<!doctype html><html><head><meta charset="utf-8"><style>@page{size:' + Wmm + 'mm ' + Hmm + 'mm;margin:0}html,body{margin:0;padding:0}img{width:' + Wmm + 'mm;height:' + Hmm + 'mm;display:block}</style></head><body><img src="' + url + '"></body></html>'); d.close();
    const fire = () => { try{ fr.contentWindow.focus(); fr.contentWindow.print(); }catch(_){ say('Trình duyệt không cho in trực tiếp — hãy xuất PDF.'); } setTimeout(() => { try{ fr.remove(); }catch(_){} }, 2000); };
    const im = d.querySelector('img'); if(im.complete) setTimeout(fire, 150); else im.onload = () => setTimeout(fire, 120);
  }
  const svgPage = (svg, Wmm, Hmm) => '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:' + Wmm + 'mm ' + Hmm + 'mm;margin:0}html,body{margin:0;padding:0}svg{display:block;width:' + Wmm + 'mm;height:' + Hmm + 'mm}</style></head><body>' + svg + '</body></html>';
  function printSVG(svg, Wmm, Hmm){
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'; document.body.appendChild(fr);
    const d = fr.contentWindow.document; d.open(); d.write(svgPage(svg, Wmm, Hmm)); d.close();
    A._lastPrintSVG = svg;
    setTimeout(() => { try{ fr.contentWindow.focus(); fr.contentWindow.print(); }catch(_){ say('Trình duyệt không cho in trực tiếp — hãy xuất PDF.'); } setTimeout(() => { try{ fr.remove(); }catch(_){} }, 2000); }, 200);
  }
  // bản đồ nền đang hiện (GEOMAP, Model): tải ô bản đồ cho vùng in trước khi vẽ (độ phân giải ~200 dpi trên giấy, tối đa 4096 điểm ảnh)
  async function mapPrep(){ if(LYT() || !A.geomapPlotPrep) return false; try{ const G = A.plotGeom(), mm = Math.max(G.area.x1 - G.area.x0, G.area.y1 - G.area.y0) * G.k; return await A.geomapPlotPrep(G.area, Math.round(mm / 25.4 * 200)); }catch(_){ return false; } }
  A.plotMapPrep = mapPrep;
  async function doPlot(fmt){
    say('Đang tạo bản in…'); await new Promise(r => setTimeout(r, 40));
    if(fmt === 'plt'){ try{ const txt = A.hpglPlot ? A.hpglPlot() : null; if(!txt){ say('Không tạo được tệp HPGL/2.'); return; } const nm = ((typeof exportFilename === 'function') ? exportFilename('pdf') : 'banve.pdf').replace(/\.pdf$/i, '.plt');
        await shareOrDownload(new Blob([txt.data], { type: 'application/vnd.hp-hpgl' }), nm, 'application/vnd.hp-hpgl'); log('Đã in ra ' + nm + ' (HPGL/2, ' + txt.pens + ' bút, khổ ' + PS.paper + ').'); }catch(err){ console.error(err); say('Không tạo được tệp HPGL/2.'); } return; }
    try{
      await mapPrep();
      const name = (typeof exportFilename === 'function') ? exportFilename(fmt === 'png' ? 'png' : 'pdf') : 'banve.' + fmt;
      if(fmt === 'pdf' && A.pdfBuild && !PS.pdfRaster){   // DWG To PDF: PDF vector (đường nét + chữ nhúng phông), phóng to vẫn sắc nét
        const blob = await A.plotPDF(); await shareOrDownload(blob, name, 'application/pdf'); const I = blob.dvdInfo || {};
        log('Đã in PDF vector: khổ ' + PS.paper + (PS.land ? ' ngang' : ' dọc') + ', tỉ lệ ' + (PS.fit ? 'khít giấy' : '1:' + PS.scale) + (I.fonts && I.fonts.length ? ', phông nhúng: ' + [...new Set(I.fonts)].join(', ') : '') + (I.rasterText ? ' (' + I.rasterText + ' đoạn chữ thiếu phông vẽ thành ảnh)' : '') + '.'); return; }
      // máy in Windows: in nét vector (SVG — đường nét và chữ sắc nét, tệp in nhỏ); máy in giảm màu: màu theo bảng máy in, dither = mẫu chấm vector
      if(fmt === 'print' && A.SvgCtx && !PS.printRaster){ const rs = plotRender(0, false, 'svg'); printSVG(rs.svg, rs.Wmm, rs.Hmm); log('Đã gửi bản in vector ra máy in: khổ ' + paperName() + (PS.land ? ' ngang' : ' dọc') + ', tỉ lệ ' + (PS.fit ? 'khít giấy' : '1:' + PS.scale) + '.'); return; }
      // DWFx ePlot: trang XPS vector (chữ nhúng phông) + phần mô tả DWF — mở bằng trình xem XPS của Windows / trình xem DWF
      if(fmt === 'dwfx' && A.dwfxBuild){ const rs = plotRender(0, false, 'xps'); const blob = await A.dwfxBuild([{ ctx: rs.xps, Wmm: rs.Wmm, Hmm: rs.Hmm, title: layTitle() }], { title: ((typeof currentName === 'string' && currentName) || '').replace(/\.[^.]+$/, '') });
        const nm = name.replace(/\.pdf$/i, '.dwfx'); await shareOrDownload(blob, nm, 'model/vnd.dwfx+xps'); const I = blob.dvdInfo || {};
        log('Đã in DWFx: ' + nm + ' — khổ ' + paperName() + (PS.land ? ' ngang' : ' dọc') + ', tỉ lệ ' + (PS.fit ? 'khít giấy' : '1:' + PS.scale) + (I.fonts && I.fonts.length ? ', phông nhúng: ' + [...new Set(I.fonts)].join(', ') : '') + '.'); return; }
      if(fmt === 'sys' && A.SvgCtx){ const rs = plotRender(0, false, 'svg'), D = window.dvdDesktop, name = /^sys:/.test(PS.dev) ? PS.dev.slice(4) : '', cp = Math.max(1, Math.min(999, PS.copies | 0 || 1));
        if(!D || !D.printSVG){ printSVG(rs.svg, rs.Wmm, rs.Hmm); log('Đã mở hộp in (vector): khổ ' + paperName() + '.'); return; }
        const po = A.plotPrnOpts ? A.plotPrnOpts(PS.dev) : {}, res = await D.printSVG({ html: svgPage(rs.svg, rs.Wmm, rs.Hmm), wmm: rs.Wmm, hmm: rs.Hmm, deviceName: name, copies: cp, silent: true, color: po.color !== 0, duplex: po.duplex, dpi: po.dpi, collate: po.collate !== 0 });
        if(res && res.ok) log('Đã in vector ra máy in ' + (name ? '"' + name + '"' : 'mặc định của Windows') + ': khổ ' + paperName() + (PS.land ? ' ngang' : ' dọc') + ', ' + cp + ' bản, tỉ lệ ' + (PS.fit ? 'khít giấy' : '1:' + PS.scale) + '.');
        else say('Máy in báo lỗi: ' + ((res && res.error) || 'không rõ') + '.'); return; }
      const r = plotRender(fmt === 'png' || fmt === 'jpg' ? 200 : 300, false);
      if(fmt === 'pdf'){ const blob = await canvasToPDFPaper(r.canvas, r.pagePt); await shareOrDownload(blob, name, 'application/pdf'); }
      else if(fmt === 'jpg'){ const blob = await new Promise(res => r.canvas.toBlob(res, 'image/jpeg', 0.92)); await shareOrDownload(blob, name.replace(/\.pdf$/i, '.jpg'), 'image/jpeg'); }
      else if(fmt === 'png'){ const blob = r.q && A.pngIndexed ? await A.pngIndexed(r.q, r.canvas.width / r.Wmm * 25.4) : await new Promise(res => r.canvas.toBlob(res, 'image/png')); await shareOrDownload(blob, name, 'image/png'); }
      else printCanvas(r.canvas, r.Wmm, r.Hmm);
      log('Đã in: khổ ' + PS.paper + (PS.land ? ' ngang' : ' dọc') + ', tỉ lệ ' + (PS.fit ? 'khít giấy (≈1:' + (+(mmPerUnit() / r.k).toPrecision(4)) + ')' : '1:' + PS.scale));
    }catch(err){ console.error(err); say('Không tạo được bản in.'); }
  }
  // máy in / máy vẽ như danh sách của AutoCAD (.pc3)
  const DEVICES = [['pdf', 'DWG To PDF.pc3'], ['pdfgd', 'AutoCAD PDF (General Documentation).pc3'], ['pdfhq', 'AutoCAD PDF (High Quality Print).pc3'], ['pdfsm', 'AutoCAD PDF (Smallest File).pc3'], ['pdfwm', 'AutoCAD PDF (Web and Mobile).pc3'], ['dwfx', 'DWFx ePlot (XPS Compatible).pc3'],
    ['defprn', 'Default Windows System Printer.pc3'], ['print', 'Máy in Windows (hộp in hệ thống)'], ['png', 'PublishToWeb PNG.pc3'], ['jpg', 'PublishToWeb JPG.pc3'], ['plt', 'HP DesignJet (HPGL/2).pc3']];
  A.PLOT_DEVICES = DEVICES;
  // máy in Windows đã cài (bản desktop): "sys:<tên máy in>" — in thẳng bằng nét vector như chọn máy in trong hộp Plot của AutoCAD
  const isPrn = d => d === 'print' || d === 'defprn' || /^sys:/.test(d || '');
  A.plotIsPrinter = isPrn;
  A.sysPrinters = async () => { const D = window.dvdDesktop; if(!D || !D.printers) return []; try{ return A._sysPrn = await D.printers() || []; }catch(_){ return A._sysPrn || []; } };
  const devFmt = (d, toFile) => /^pdf/.test(d) || (isPrn(d) && toFile) ? 'pdf' : d === 'defprn' || /^sys:/.test(d) ? 'sys' : d;   // máy in Windows + In ra file → tệp PDF
  const layTitle = () => { try{ const L = dwgLayouts[currentLayout]; return !L || L.isModel ? 'Model' : L.name; }catch(_){ return 'Model'; } };
  const layName = () => { try{ const L = dwgLayouts[currentLayout]; return !L || L.isModel ? 'Model' : 'layout "' + L.name + '"'; }catch(_){ return 'Model'; } };
  const layKey = () => { let n = 'Model'; try{ const L = dwgLayouts[currentLayout]; if(L && !L.isModel) n = L.name; }catch(_){} return 'dvd:lplot::' + ((typeof currentName === 'string' && currentName) || '') + '::' + n; };
  const lsGetL = k => { try{ return JSON.parse(localStorage.getItem(k) || 'null'); }catch(_){ return null; } }, lsSetL = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(_){} };
  function openPlot(){
    if(!hasDoc()){ say('Mở bản vẽ trước.'); return; }
    const opt = (v, t, s) => '<option value="' + esc(v) + '"' + (s ? ' selected' : '') + '>' + esc(t) + '</option>';
    // bố cục như hộp "Plot - Model" của AutoCAD: Page setup, Printer/plotter, Paper size, Plot area / offset / scale, Plot style table, Plot options, Drawing orientation
    const F = (t, h, st) => '<fieldset class="acw-grp"' + (st ? ' style="' + st + '"' : '') + '><legend>' + t + '</legend>' + h + '</fieldset>', R = (l, c) => '<label class="dvd-frow"><span>' + l + '</span><span class="v">' + c + '</span></label>';
    const dev = PS.dev || 'pdf';
    const html = '<div class="pl-wrap"><div class="pl-left">' +
      F('Thiết lập trang', R('Tên:', '<select id="plSetup" style="min-width:120px;max-width:180px">' + opt('', '<Không>', true) + Object.keys(A.pageSetups()).map(n => opt(n, n, false)).join('') + '</select> <button type="button" class="acw-btn" id="plSetupAdd">Thêm…</button> <button type="button" class="acw-btn" id="plSetupIn" title="Nhập thiết lập trang từ bản vẽ khác (PSETUPIN)">Nhập…</button>')) +
      F('Máy in / máy vẽ', R('Tên:', '<select id="plDev" style="max-width:250px">' + DEVICES.map(([v, t]) => opt(v, t, dev === v)).join('') + (/^sys:/.test(dev) ? '<optgroup label="Máy in Windows" id="plSys">' + opt(dev, dev.slice(4), true) + '</optgroup>' : '') + '</select>') +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><div class="acw-note" id="plDevN" style="margin:0 0 2px"></div><button type="button" class="acw-btn" id="plDevP" title="Trình sửa cấu hình máy vẽ: độ sâu màu">Thuộc tính…</button></div><label class="acw-ck"><input type="checkbox" id="plFile"' + (PS.toFile ? ' checked' : '') + '><span>In ra file</span></label>') +
      '<div style="display:flex;gap:8px">' + F('Khổ giấy', '<select id="plPaper" style="width:100%">' + [...new Set(Object.values(PAPER_SIZES).map(P => P.grp))].map(gr => '<optgroup label="' + esc(gr) + '">' + Object.keys(PAPER_SIZES).filter(k => PAPER_SIZES[k].grp === gr).map(k => opt(k, paperLabel(k), k === PS.paper)).join('') + '</optgroup>').join('') + opt('custom', 'Khổ tự chọn…', PS.paper === 'custom') + '</select>' +
          '<div id="plCus" style="display:' + (PS.paper === 'custom' ? 'flex' : 'none') + ';gap:4px;align-items:center;margin-top:4px">Rộng <input id="plCw" inputmode="decimal" style="width:60px" value="' + esc(PS.cw || 420) + '"> × Cao <input id="plCh" inputmode="decimal" style="width:60px" value="' + esc(PS.ch || 297) + '"> mm</div>', 'flex:1') +
        F('Số bản', '<input type="number" id="plCopies" min="1" max="999" value="' + (PS.copies | 0 || 1) + '" style="width:60px" title="Số bản in (máy in Windows)">', 'flex:0 0 auto') + '</div>' +
      '<div style="display:flex;gap:8px">' + F('Vùng in', R('In gì:', '<select id="plArea">' + opt('extents', 'Phạm vi (Extents)', PS.area === 'extents') + opt('display', 'Màn hình (Display)', PS.area === 'display') + opt('window', 'Khung (Window)', PS.area === 'window') + '</select>') +
          '<button type="button" class="acw-btn" id="plWin">Khung&lt;</button>', 'flex:1') +
        F('Tỉ lệ in', '<label class="acw-ck"><input type="checkbox" id="plFit"' + (PS.fit ? ' checked' : '') + '><span>Khít khổ giấy</span></label>' +
          R('Tỉ lệ 1 :', '<input id="plScale" list="plScales" inputmode="decimal" style="width:80px" value="' + esc(PS.scale) + '"><datalist id="plScales">' + SCALES.map(v => '<option value="' + v + '">').join('') + '</datalist>') +
          '<label class="acw-ck"><input type="checkbox" id="plSlw"' + (PS.slw ? ' checked' : '') + '><span>Co giãn bề rộng nét</span></label>', 'flex:1') + '</div>' +
      F('Dời gốc in (gốc = vùng in được)', '<div style="display:flex;gap:10px;align-items:center">' + R('Lề (mm):', '<input id="plMargin" inputmode="decimal" style="width:60px" value="' + esc(PS.margin) + '">') + '<label class="acw-ck"><input type="checkbox" id="plCenter"' + (PS.center ? ' checked' : '') + '><span>Căn giữa bản in</span></label></div>') +
      '</div><div class="pl-right">' +
      F('Bảng kiểu in (gán bút)', '<select id="plStyle" style="width:calc(100% - 40px)">' + opt('mono', 'monochrome.ctb', PS.style === 'mono') + opt('color', 'Không (in theo màu bản vẽ)', PS.style === 'color') + opt('gray', 'grayscale.ctb', PS.style === 'gray') + '</select>') +
      F('Tuỳ chọn in', '<label class="acw-ck dis"><input type="checkbox" disabled><span>In nền</span></label><br><label class="acw-ck"><input type="checkbox" id="plLw"' + (PS.lw ? ' checked' : '') + '><span>In bề rộng nét của đối tượng</span></label><br>' +
        '<label class="acw-ck"><input type="checkbox" id="plTp"' + (PS.tp !== false ? ' checked' : '') + '><span>In độ trong suốt</span></label><br><label class="acw-ck"><input type="checkbox" id="plPs"' + (PS.ps !== false ? ' checked' : '') + '><span>In theo kiểu in</span></label><br>' +
        '<label class="acw-ck"><input type="checkbox" id="plStamp"' + (PS.stamp ? ' checked' : '') + '><span>Bật dấu in</span></label><button type="button" class="acw-btn" id="plStampB" title="Cài đặt dấu in (PLOTSTAMP)" style="min-width:0;padding:0 6px;height:20px">⚙</button>') +
      F('Hướng bản vẽ', '<label class="acw-ck"><input type="radio" name="plLand" value="0"' + (!PS.land ? ' checked' : '') + '><span>Dọc (Portrait)</span></label><br><label class="acw-ck"><input type="radio" name="plLand" value="1"' + (PS.land ? ' checked' : '') + '><span>Ngang (Landscape)</span></label><br><label class="acw-ck"><input type="checkbox" id="plUd"' + (PS.ud ? ' checked' : '') + '><span>In lộn ngược</span></label>') +
      '<div class="pl-prev"><canvas id="plPrev"></canvas></div><div class="pl-info" id="plInfo"></div></div></div>';
    const d = A.dialog({ title: 'In — Model', wide: true, help: 'PLOT', html, okText: 'OK', left: '<button type="button" class="acw-btn" id="plPv">Xem trước…</button><button type="button" class="acw-btn" id="plApply" title="Lưu các thiết lập này cho layout hiện hành (lần sau mở PLOT tự dùng lại)">Áp cho layout</button>',
      ok: () => { read(); if(PS.area === 'window' && !PS.win){ say('Chưa chọn khung in.'); return false; } const f = g('plDev').value; setTimeout(() => doPlot(devFmt(f, PS.toFile)), 0); } });
    const root = d.root; root.querySelector('.modal').classList.add('pl-modal');
    const g = id => root.querySelector('#' + id);
    let lastFD = null; const read = () => { PS.paper = g('plPaper').value; PS.land = (root.querySelector('input[name=plLand]:checked') || { value: PS.land ? '1' : '0' }).value === '1'; PS.dev = g('plDev').value; const dep = A.plotDepth ? A.plotDepth(PS.dev) : 'tc', depT = dep === 'tc' ? '' : ' · ' + ((A.PLOT_DEPTHS || []).find(x => x[0] === dep) || ['', dep])[1]; g('plDevP').disabled = !(PS.dev === 'png' || PS.dev === 'pdf' || isPrn(PS.dev)); const dsk = !!(window.dvdDesktop && window.dvdDesktop.printSVG);
      g('plDevN').textContent = /^pdf/.test(PS.dev) ? (PS.dev === 'pdfsm' || PS.dev === 'pdfwm' ? 'PDF vector, ảnh nén nhỏ' : 'PDF vector — đường nét và chữ, phóng to vẫn sắc nét') : PS.dev === 'jpg' ? 'Xuất ảnh JPG' + depT : PS.dev === 'png' ? 'Xuất ảnh PNG' + depT : PS.dev === 'plt' ? 'Tệp HPGL/2 (.plt) cho máy vẽ — số bút / bút ảo theo bảng kiểu in' : PS.dev === 'dwfx' ? 'Tệp DWFx vector (XPS) — mở bằng trình xem XPS / DWF' : PS.dev !== 'print' && dsk ? 'In thẳng nét vector ra ' + (PS.dev === 'defprn' ? 'máy in mặc định của Windows' : 'máy in này') + depT : 'Mở hộp in của hệ điều hành (in vector)' + depT; PS.area = g('plArea').value; PS.fit = g('plFit').checked; const sc = parseFloat(String(g('plScale').value).replace(',', '.')); if(sc > 0) PS.scale = sc; PS.center = g('plCenter').checked; const m = parseFloat(g('plMargin').value); PS.margin = m >= 0 ? Math.min(m, 40) : 5; PS.style = g('plStyle').value; PS.lw = g('plLw').checked; PS.stamp = g('plStamp').checked; PS.ud = g('plUd').checked; g('plScale').disabled = PS.fit;
      PS.tp = g('plTp').checked; PS.ps = g('plPs').checked; g('plStyle').disabled = !PS.ps; PS.slw = g('plSlw').checked; g('plSlw').disabled = PS.fit || !!LYT();
      const cw = parseFloat(String(g('plCw').value).replace(',', '.')), ch = parseFloat(String(g('plCh').value).replace(',', '.')); if(cw >= 10 && cw <= 10000) PS.cw = cw; if(ch >= 10 && ch <= 10000) PS.ch = ch; g('plCus').style.display = PS.paper === 'custom' ? 'flex' : 'none';
      const fileDev = !isPrn(PS.dev); g('plFile').disabled = fileDev; if(fileDev) g('plFile').checked = true; else { if(lastFD) g('plFile').checked = false; PS.toFile = g('plFile').checked; } lastFD = fileDev;   // đổi từ thiết bị ra tệp sang máy in: bỏ In ra file
      const cp = parseInt(g('plCopies').value, 10); PS.copies = cp >= 1 ? Math.min(cp, 999) : 1; g('plCopies').disabled = !(isPrn(PS.dev) && PS.dev !== 'print' && !PS.toFile && dsk); psSave(); };
    g('plStampB').onclick = () => { try{ DVDCmd.run('PLOTSTAMP'); }catch(_){} };
    // thiết lập trang: chọn → điền các ô; Thêm… → lưu giá trị đang chọn thành thiết lập có tên
    const fillSetup = o => { if(!o) return; if(o.paper && g('plPaper').querySelector('option[value="' + o.paper + '"]')) g('plPaper').value = o.paper; if(o.dev && g('plDev').querySelector('option[value="' + CSS.escape(o.dev) + '"]')) g('plDev').value = o.dev; if(o.area) g('plArea').value = o.area; if(o.fit != null) g('plFit').checked = !!o.fit; if(o.scale) g('plScale').value = o.scale;
      if(o.cw) g('plCw').value = o.cw; if(o.ch) g('plCh').value = o.ch; if(o.tp != null) g('plTp').checked = !!o.tp; if(o.ps != null) g('plPs').checked = !!o.ps; if(o.slw != null) g('plSlw').checked = !!o.slw;
      if(o.center != null) g('plCenter').checked = !!o.center; if(o.margin != null) g('plMargin').value = o.margin; if(o.style) g('plStyle').value = o.style; if(o.lw != null) g('plLw').checked = !!o.lw; if(o.land != null){ const r0 = root.querySelector('input[name=plLand][value="' + (o.land ? '1' : '0') + '"]'); if(r0) r0.checked = true; } preview(); };
    g('plSetup').onchange = () => { const n = g('plSetup').value; if(n) fillSetup(A.pageSetups()[n]); };
    // Áp cho layout: thiết lập in riêng của layout hiện hành (Model / tên layout), mở PLOT lần sau tự dùng lại như AutoCAD
    g('plApply').onclick = () => { read(); lsSetL(layKey(), A.pageSetupOf()); say('Đã áp thiết lập in cho ' + layName() + '.'); log('PLOT: thiết lập in đã lưu cho ' + layName() + '.'); };
    { const own = lsGetL(layKey()); if(own) fillSetup(own); }
    const setupList = sel => { const L = A.pageSetups(); g('plSetup').innerHTML = opt('', '<Không>', !sel) + Object.keys(L).map(n => opt(n, n, n === sel)).join(''); };
    g('plSetupAdd').onclick = () => { read(); A.dialog({ title: 'Thiết lập trang mới', html: '<div class="acw" style="width:320px"><label class="dvd-frow"><span>Tên thiết lập:</span><span class="v"><input id="psuN" value="Thiết lập ' + (Object.keys(A.pageSetups()).length + 1) + '"></span></label></div>',
      ok: r => { const n = r.querySelector('#psuN').value.trim(); if(!n) return false; const L = A.pageSetups(); L[n] = A.pageSetupOf(); A.pageSetupsSave(L); setupList(n); log('Đã lưu thiết lập trang "' + n + '".'); } }); };
    g('plSetupIn').onclick = async () => { if(!A.psetupIn) return; const r = await A.psetupIn(); if(r && r.length) setupList(r[0]); };
    g('plDevP').onclick = () => { read(); if(A.plotterProps) A.plotterProps(PS.dev, () => { psSave(); preview(); }); };
    // máy in Windows đã cài (bản desktop): thêm vào danh sách như AutoCAD (tên máy in của hệ thống)
    A.sysPrinters().then(L => { if(!L.length || !g('plDev')) return; const cur = g('plDev').value; let G = g('plSys'); if(G) G.remove();
      G = document.createElement('optgroup'); G.label = 'Máy in Windows'; G.id = 'plSys'; G.setAttribute('translate', 'no'); G.innerHTML = L.map(q => opt('sys:' + q.name, (q.display || q.name) + (q.isDefault ? ' (mặc định)' : ''), cur === 'sys:' + q.name)).join('');
      g('plDev').appendChild(G); if(/^sys:/.test(cur) && !L.some(q => 'sys:' + q.name === cur)) g('plDev').value = 'pdf'; else g('plDev').value = cur; read(); });
    // đổi khổ giấy: lề in theo khổ (full bleed = 0, expand = lề hẹp) như vùng in được của DWG To PDF.pc3
    g('plPaper').addEventListener('change', () => { const P = PAPER_SIZES[g('plPaper').value]; if(P && P.mg != null) g('plMargin').value = P.mg; });
    let pvT = 0;
    const preview = () => { clearTimeout(pvT); pvT = setTimeout(() => {
      read(); const c = g('plPrev'); if(!c) return; const [Wmm, Hmm] = paperMM(); const box = 300; const s = Math.min(box / Wmm, (box * 0.78) / Hmm);
      try{ const r = plotRender(Math.max(20, s * 25.4 * 1.6), true); c.width = Math.round(Wmm * s * 1.6); c.height = Math.round(Hmm * s * 1.6); c.style.width = Math.round(Wmm * s) + 'px'; c.style.height = Math.round(Hmm * s) + 'px';
        const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(r.canvas, 0, 0, c.width, c.height);
        const mg = +PS.margin || 0; cx.strokeStyle = 'rgba(30,120,220,.55)'; cx.setLineDash([4, 3]); cx.strokeRect(mg * s * 1.6, mg * s * 1.6, (Wmm - 2 * mg) * s * 1.6, (Hmm - 2 * mg) * s * 1.6);
        mapPrep().then(v => { if(v === 2) preview(); });   // bản đồ nền vừa tải xong → vẽ lại bản xem trước
        const inf = plotInfo(); if(LYT()){ g('plInfo').innerHTML = 'Đang in <b>layout "' + esc(LYT().name) + '"</b>: khổ ' + LYT().paper + ' ' + Wmm + '×' + Hmm + ' mm, tỉ lệ 1:1 trên giấy (tỉ lệ khung nhìn đặt trong layout).'; return; } g('plInfo').innerHTML = 'Khổ ' + paperName() + ' ' + (PS.land ? 'ngang' : 'dọc') + ' · ' + Wmm + '×' + Hmm + ' mm<br>Tỉ lệ ' + (PS.fit ? 'khít giấy ≈ <b>1:' + (+inf.N.toPrecision(4)) + '</b>' : '<b>1:' + PS.scale + '</b>') + ' · hình in ' + Math.round(inf.wmm) + '×' + Math.round(inf.hmm) + ' mm' + (!inf.fits ? '<br><span style="color:#ffb347">⚠ Hình lớn hơn khổ giấy — sẽ bị cắt. Chọn tỉ lệ nhỏ hơn hoặc khổ lớn hơn.</span>' : '') + (mmPerUnit() === 1 && !unitToMM() ? '<br><span style="color:#8f99a8">Bản vẽ không ghi đơn vị — coi 1 đơn vị = 1 mm.</span>' : '');
      }catch(err){ console.warn(err); }
    }, 60); };
    root.querySelectorAll('select,input').forEach(el => { el.addEventListener('change', preview); el.addEventListener('input', preview); });
    g('plScale').disabled = PS.fit;
    g('plWin').onclick = () => { read(); d.close(); pickWindow(); };
    // Xem trước… → cửa sổ Plot Preview (nét vector, zoom / dời như AutoCAD); nút In trong đó = OK của hộp này
    g('plPv').onclick = () => { read(); plotPreview(() => { read(); if(PS.area === 'window' && !PS.win){ say('Chưa chọn khung in.'); return; } const f = g('plDev').value; d.close(); setTimeout(() => doPlot(devFmt(f, PS.toFile)), 0); }); };
    g('plPrev').title = 'Bấm để mở cửa sổ xem trước (phóng to / dời được)'; g('plPrev').style.cursor = 'zoom-in'; g('plPrev').onclick = () => g('plPv').click();
    preview();
  }
  function pickWindow(){
    A.run('PLOTWIN', async () => {
      const a = await A.getPoint('Chỉ định góc thứ nhất của khung in'); if(!a.pt){ openPlot(); return; }
      const b = await A.getPoint('Chỉ định góc đối diện', { base: a.pt, rubber: false, preview: (g, p) => g.poly([a.pt, { x: p.x, y: a.pt.y }, p, { x: a.pt.x, y: p.y }], true, '#ffcf33', [6, 4]) });
      if(b.pt) { PS.win = { x0: Math.min(a.pt.x, b.pt.x), y0: Math.min(a.pt.y, b.pt.y), x1: Math.max(a.pt.x, b.pt.x), y1: Math.max(a.pt.y, b.pt.y) }; PS.area = 'window'; }
      setTimeout(openPlot, 30);
    });
  }
  A.openPlot = openPlot;
  /* Plot Preview như AutoCAD: trang in vẽ bằng nét vector (SVG, đổi viewBox khi zoom nên phóng to bao nhiêu vẫn sắc nét)
     lăn chuột: phóng to / thu nhỏ quanh con trỏ · kéo chuột trái (Dời) hoặc chuột giữa: dời · Zoom: kéo lên / xuống · Zoom Window: kéo khung
     Zoom Original: vừa trang · chuột phải: menu Thoát / In / Dời / Zoom / Zoom Window / Zoom Original · Esc / Enter: thoát · chạm hai ngón: zoom */
  async function plotPreview(onPlot){
    if(A._pv) A._pv.close();   // chỉ một cửa sổ xem trước
    if(!hasDoc()){ say('Mở bản vẽ trước.'); return; }
    if(!A.SvgCtx){ say('Không dựng được bản xem trước.'); return; }
    if(PS.area === 'window' && !PS.win && !LYT()){ say('Chưa chọn khung in.'); return; }
    await mapPrep(); let rs; try{ rs = plotRender(0, false, 'svg'); }catch(err){ console.error(err); say('Không dựng được bản xem trước.'); return; }
    const W = rs.Wmm * 96 / 25.4, H = rs.Hmm * 96 / 25.4;
    const BT = [['plot', 'In', 'In với thiết lập này (như OK)'], ['pan', 'Pan', 'Dời hình (Pan) — kéo chuột'], ['zoom', 'Zoom', 'Zoom thời gian thực — kéo lên / xuống'], ['zwin', 'Zoom Window', 'Kéo khung để phóng to'], ['zorg', 'Zoom Original', 'Vừa trang giấy'], ['close', 'Đóng', 'Đóng cửa sổ xem trước (Esc)']].filter(b => b[0] !== 'plot' || onPlot);
    const ov = document.createElement('div'); ov.className = 'pv-ov'; ov.tabIndex = -1;
    ov.innerHTML = '<div class="pv-bar"><b>Xem trước bản in</b>' + BT.map(([k, t, h]) => '<button type="button" class="acw-btn" data-k="' + k + '" title="' + esc(h) + '">' + esc(t) + '</button>').join('') + '<span class="pv-inf" translate="no"></span></div><div class="pv-stage" translate="no"></div><div class="pv-st">Nhấn ESC hoặc ENTER để thoát, hoặc bấm chuột phải để hiện menu.</div>';
    document.body.appendChild(ov); const stage = ov.querySelector('.pv-stage'), inf = ov.querySelector('.pv-inf');
    stage.innerHTML = rs.svg; const svg = stage.querySelector('svg'), NS = 'http://www.w3.org/2000/svg';
    svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%'); svg.setAttribute('preserveAspectRatio', 'none'); svg.style.display = 'block';
    const mk = (t, a) => { const e = document.createElementNS(NS, t); for(const k in a) e.setAttribute(k, a[k]); return e; }, d0 = Math.max(W, H) * 0.004;
    const first = svg.querySelector('defs') ? svg.querySelector('defs').nextSibling : svg.firstChild;
    svg.insertBefore(mk('rect', { x: d0, y: d0, width: W, height: H, fill: 'rgba(0,0,0,.45)' }), first); svg.insertBefore(mk('rect', { x: 0, y: 0, width: W, height: H, fill: '#fff' }), first);
    let sw = 1, sh = 1, cam = { x: 0, y: 0, s: 1 }, fitS = 1, mode = 'pan', raf = 0;
    const size = () => { const r = stage.getBoundingClientRect(); sw = Math.max(1, r.width); sh = Math.max(1, r.height); };
    const apply = () => { if(raf) return; raf = requestAnimationFrame(() => { raf = 0; svg.setAttribute('viewBox', [cam.x, cam.y, sw / cam.s, sh / cam.s].map(v => +v.toFixed(4)).join(' ')); inf.textContent = rs.Wmm + '×' + rs.Hmm + ' mm · ' + Math.round(cam.s * 100) + '%'; }); };
    const fit = () => { size(); fitS = Math.min((sw - 40) / W, (sh - 40) / H); cam = { s: fitS, x: W / 2 - sw / 2 / fitS, y: H / 2 - sh / 2 / fitS }; apply(); };
    const zoomAt = (px, py, f) => { const u = cam.x + px / cam.s, v = cam.y + py / cam.s; cam.s = Math.max(fitS * 0.25, Math.min(fitS * 2000, cam.s * f)); cam.x = u - px / cam.s; cam.y = v - py / cam.s; apply(); };
    const zoomRect = (x0, y0, x1, y1) => { const a = Math.min(x0, x1), b = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0); if(w < 4 || h < 4) return; const u = cam.x + (a + w / 2) / cam.s, v = cam.y + (b + h / 2) / cam.s; cam.s = Math.min(fitS * 2000, cam.s * Math.min(sw / w, sh / h)); cam.x = u - sw / 2 / cam.s; cam.y = v - sh / 2 / cam.s; apply(); };
    const setMode = m => { mode = m; stage.dataset.m = m; ov.querySelectorAll('.pv-bar button').forEach(b => b.classList.toggle('on', b.dataset.k === m)); };
    const loc = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let menu = null; const unmenu = () => { if(menu){ menu.remove(); menu = null; } };
    const close = () => { unmenu(); cancelAnimationFrame(raf); removeEventListener('resize', onRs); document.removeEventListener('keydown', onKey, true); ov.remove(); A._pv = null; };
    const act = k => { unmenu(); if(k === 'close') close(); else if(k === 'plot'){ close(); onPlot(); } else if(k === 'zorg') fit(); else setMode(k); };
    ov.querySelector('.pv-bar').addEventListener('click', e => { const b = e.target.closest('button'); if(b) act(b.dataset.k); });
    stage.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = loc(e); zoomAt(x, y, Math.exp(-Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0018)); }, { passive: false });
    const P = new Map(); let drag = null, box = null;
    stage.addEventListener('pointerdown', e => { unmenu(); if(e.button === 2) return; stage.setPointerCapture(e.pointerId); const p = loc(e); P.set(e.pointerId, p);
      if(P.size === 2){ const [a, b] = [...P.values()]; drag = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; if(box){ box.remove(); box = null; } return; }
      const k = e.button === 1 ? 'pan' : mode; drag = { k, p, c: { ...cam } }; if(e.button === 1) e.preventDefault();
      if(k === 'zwin'){ box = document.createElement('div'); box.className = 'pv-box'; stage.appendChild(box); } });
    stage.addEventListener('pointermove', e => { if(!drag || !P.has(e.pointerId)) return; const p = loc(e); P.set(e.pointerId, p);
      if(drag.k === 'pinch' && P.size === 2){ const [a, b] = [...P.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; cam.x -= (m[0] - drag.m[0]) / cam.s; cam.y -= (m[1] - drag.m[1]) / cam.s; zoomAt(m[0], m[1], dd / Math.max(1, drag.d)); drag.d = dd; drag.m = m; return; }
      if(drag.k === 'pan'){ cam.x = drag.c.x - (p[0] - drag.p[0]) / cam.s; cam.y = drag.c.y - (p[1] - drag.p[1]) / cam.s; apply(); }
      else if(drag.k === 'zoom'){ cam = { ...drag.c }; zoomAt(drag.p[0], drag.p[1], Math.exp(-(p[1] - drag.p[1]) * 0.01)); }
      else if(drag.k === 'zwin' && box){ const a = Math.min(p[0], drag.p[0]), b = Math.min(p[1], drag.p[1]); Object.assign(box.style, { left: a + 'px', top: b + 'px', width: Math.abs(p[0] - drag.p[0]) + 'px', height: Math.abs(p[1] - drag.p[1]) + 'px' }); } });
    const up = e => { if(!P.has(e.pointerId)) return; P.delete(e.pointerId); if(!drag) return; if(drag.k === 'zwin'){ const p = loc(e); if(box){ box.remove(); box = null; } zoomRect(drag.p[0], drag.p[1], p[0], p[1]); setMode('pan'); } drag = null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('auxclick', e => { if(e.button === 1) e.preventDefault(); });
    stage.addEventListener('dblclick', e => { const [x, y] = loc(e); zoomAt(x, y, 2); });
    ov.addEventListener('contextmenu', e => { e.preventDefault(); unmenu(); menu = document.createElement('div'); menu.className = 'pv-menu';
      menu.innerHTML = [['close', 'Thoát'], ...(onPlot ? [['plot', 'In']] : []), ['pan', 'Pan'], ['zoom', 'Zoom'], ['zwin', 'Zoom Window'], ['zorg', 'Zoom Original']].map(([k, t]) => '<div data-k="' + k + '"' + (k === mode ? ' class="on"' : '') + '>' + esc(t) + '</div>').join('');
      menu.style.left = Math.min(e.clientX, innerWidth - 170) + 'px'; menu.style.top = Math.min(e.clientY, innerHeight - 170) + 'px'; ov.appendChild(menu);
      menu.addEventListener('click', ev => { const it = ev.target.closest('[data-k]'); if(it) act(it.dataset.k); }); });
    const onKey = e => { if(e.key === 'Escape' || e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); if(menu) unmenu(); else close(); }
      else if(e.key === '+' || e.key === '='){ e.preventDefault(); zoomAt(sw / 2, sh / 2, 1.5); } else if(e.key === '-'){ e.preventDefault(); zoomAt(sw / 2, sh / 2, 1 / 1.5); } else if(e.key === 'Home' || e.key === '0'){ e.preventDefault(); fit(); } };
    document.addEventListener('keydown', onKey, true);
    const onRs = () => { const cx = cam.x + sw / 2 / cam.s, cy = cam.y + sh / 2 / cam.s; size(); cam.x = cx - sw / 2 / cam.s; cam.y = cy - sh / 2 / cam.s; apply(); }; addEventListener('resize', onRs);
    setMode('pan'); fit(); ov.focus();
    A._pv = { get cam(){ return { ...cam }; }, get fitS(){ return fitS; }, svg, zoomAt, zoomRect, fit, close, act, W, H };
    log('Xem trước bản in: lăn chuột để phóng to / thu nhỏ, kéo để dời, chuột phải để hiện menu, Esc để thoát.'); }
  A.plotPreview = () => plotPreview(() => doPlot(devFmt(PS.dev || 'pdf', PS.toFile)));
  plain(['PLOT', 'PRINT'], 'In bản vẽ theo khổ giấy & tỉ lệ (PDF / máy in / PNG) — Ctrl+P', () => { if(A.busy()) A.cancel(true); if(A.deskUI && A.deskUI()) openPlot(); else { const b = document.getElementById('exportBtn'); if(b) b.click(); } });
  const plotCSS = document.createElement('style'); plotCSS.textContent = `
  .pl-modal{max-width:840px !important;width:min(840px,calc(100vw - 24px))}
  .pl-wrap{display:flex;gap:16px;flex-wrap:wrap}
  .pl-left{flex:1 1 320px;min-width:280px}
  .pl-right{flex:0 0 320px;display:flex;flex-direction:column;gap:0}
  .pl-sec{font:700 11px system-ui,sans-serif;color:#8f99a8;text-transform:uppercase;margin:8px 0 4px;letter-spacing:.03em}
  .pl-prev{background:#3a414d;border-radius:2px;min-height:170px;display:grid;place-items:center;padding:8px}
  .pl-prev canvas{position:static !important;box-shadow:0 3px 12px rgba(0,0,0,.5);background:#fff}
  .pl-info{font:12px system-ui,sans-serif;color:#cfd6e0;line-height:1.5}
  .pl-btns{display:flex;gap:6px;flex-wrap:wrap}
  .pl-btns button{flex:1;padding:9px 10px}
  .pv-ov{position:fixed;inset:0;z-index:100000;background:#4a505a;display:flex;flex-direction:column;outline:none;font:12px system-ui,sans-serif;color:#dfe5ee}
  .pv-bar{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#2b3038;border-bottom:1px solid #1c2026;flex:0 0 auto;flex-wrap:wrap}
  .pv-bar b{margin-right:8px;font-weight:600}
  .pv-bar button.on{background:#3d6fb6;border-color:#5b8ad0;color:#fff}
  .pv-inf{margin-left:auto;color:#9aa6ba}
  .pv-stage{position:relative;flex:1 1 auto;overflow:hidden;touch-action:none;cursor:grab;user-select:none}
  .pv-stage[data-m=zoom]{cursor:ns-resize}.pv-stage[data-m=zwin]{cursor:crosshair}
  .pv-box{position:absolute;border:1px dashed #1e78dc;background:rgba(30,120,220,.12);pointer-events:none}
  .pv-st{flex:0 0 auto;padding:4px 10px;background:#2b3038;color:#9aa6ba;border-top:1px solid #1c2026}
  .pv-menu{position:fixed;z-index:100001;background:#2b3038;border:1px solid #1c2026;box-shadow:0 4px 14px rgba(0,0,0,.5);padding:3px 0;min-width:150px}
  .pv-menu div{padding:5px 14px;cursor:default}.pv-menu div:hover{background:#3d6fb6;color:#fff}.pv-menu div.on::before{content:'✓ ';margin-left:-10px}`;
  document.head.appendChild(plotCSS);

  /* ===================== CÔ LẬP / ẨN ĐỐI TƯỢNG (ISOLATEOBJECTS / HIDEOBJECTS) ===================== */
  function setObjHide(set, msg){ OBJ_HIDE = set && set.size ? set : null; try{ for(const e of [...selEnts]) if(OBJ_HIDE && OBJ_HIDE.has(e)) selEnts.delete(e); refreshPanSel(); }catch(_){} try{ invalidateSnap(); }catch(_){} draw(); A.paint(); if(msg) log(msg); if(A.onIsolate) A.onIsolate(); }
  async function pickSet(prompt){ const s = await A.getSel(prompt); return s.sel || []; }
  cmd(['ISOLATEOBJECTS', 'ISOLATE'], 'Chỉ hiện các đối tượng đã chọn (tạm thời)', async () => {
    const sel = await pickSet('Chọn đối tượng cần cô lập'); if(!sel.length) return; const keep = new Set(sel);
    const hide = new Set(); for(const e of entities) if(!keep.has(e)) hide.add(e); if(OBJ_HIDE) for(const e of OBJ_HIDE) hide.add(e);
    setObjHide(hide, 'Đã cô lập ' + sel.length + ' đối tượng — UNISOLATEOBJECTS để hiện lại');
  });
  cmd(['HIDEOBJECTS', 'HIDEOBJ'], 'Ẩn tạm thời các đối tượng đã chọn', async () => {
    const sel = await pickSet('Chọn đối tượng cần ẩn'); if(!sel.length) return; const hide = new Set(OBJ_HIDE || []); for(const e of sel) hide.add(e);
    setObjHide(hide, 'Đã ẩn ' + sel.length + ' đối tượng — UNISOLATEOBJECTS để hiện lại');
  });
  plain(['UNISOLATEOBJECTS', 'UNISOLATE', 'UNHIDE'], 'Hiện lại các đối tượng đã ẩn / cô lập', () => { const n = OBJ_HIDE ? OBJ_HIDE.size : 0; setObjHide(null, n ? 'Đã hiện lại ' + n + ' đối tượng' : 'Không có đối tượng nào đang bị ẩn'); });
  A.objIsolated = () => !!OBJ_HIDE;
  const _afterLoadIso = A.onLoad; A.onLoad = function(){ OBJ_HIDE = null; if(_afterLoadIso) _afterLoadIso.apply(this, arguments); if(A.onIsolate) A.onIsolate(); };

  /* ===================== OVERKILL (xoá nét trùng / chồng) ===================== */
  cmd(['OVERKILL', 'OK'], 'Xoá đối tượng trùng nhau và gộp đoạn thẳng chồng lên nhau', async () => {
    const s = await A.getSel('Chọn đối tượng (ALL = tất cả)'); const sel = (s.sel || []).filter(e => !A.isLocked(e)); if(!sel.length) return;
    const bb = A.bboxOf ? A.bboxOf(sel) : null; const span = bb ? Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) : 1; const tol = Math.max(span * 1e-9, 1e-6);
    const seen = new Map(), del = [];
    for(const e of sel){ if(e.grp) continue; const k = e.type + '|' + (e.layer || '0') + '|' + entSig(e, tol); if(seen.has(k)) del.push(e); else seen.set(k, e); }
    // đoạn thẳng thẳng hàng chồng nhau -> gộp
    const dset = new Set(del); const lines = sel.filter(e => e.type === 'LINE' && !e.grp && !dset.has(e));
    const groups = new Map(); const at = tol * 10;
    for(const L of lines){ let dx = L.x2 - L.x1, dy = L.y2 - L.y1; const len = Math.hypot(dx, dy); if(len < tol) continue; dx /= len; dy /= len; if(dx < -1e-12 || (Math.abs(dx) < 1e-12 && dy < 0)){ dx = -dx; dy = -dy; }
      const c = -dy * L.x1 + dx * L.y1; const key = (L.layer || '0') + '|' + Math.round(Math.atan2(dy, dx) * 1e6) + '|' + Math.round(c / at); let gL = groups.get(key); if(!gL){ gL = { dx, dy, list: [] }; groups.set(key, gL); } gL.list.push(L); }
    const rep = [];
    for(const gL of groups.values()){ if(gL.list.length < 2) continue; const { dx, dy } = gL;
      const items = gL.list.map(L => { const t1 = L.x1 * dx + L.y1 * dy, t2 = L.x2 * dx + L.y2 * dy; return { L, a: Math.min(t1, t2), b: Math.max(t1, t2) }; }).sort((p, q) => p.a - q.a);
      let cur = null;
      const flush = () => { if(!cur || cur.members.length < 2) return; const base = cur.members[0].L; const w = copyOf(base); const o = { x: base.x1 - (base.x1 * dx + base.y1 * dy) * dx, y: base.y1 - (base.x1 * dx + base.y1 * dy) * dy };
        w.x1 = o.x + dx * cur.a; w.y1 = o.y + dy * cur.a; w.x2 = o.x + dx * cur.b; w.y2 = o.y + dy * cur.b; rep.push([base, w]); for(const m of cur.members.slice(1)) del.push(m.L); };
      for(const it of items){ if(cur && it.a <= cur.b + at){ cur.b = Math.max(cur.b, it.b); cur.members.push(it); } else { flush(); cur = { a: it.a, b: it.b, members: [it] }; } }
      flush(); }
    if(!del.length && !rep.length){ log('Không có đối tượng trùng.'); return; }
    A.commit({ del, rep }, 'OVERKILL: xoá ' + del.length + ' đối tượng trùng/chồng');
    log('Đã xoá ' + del.length + ' đối tượng trùng hoặc chồng' + (rep.length ? ', gộp ' + rep.length + ' đoạn' : ''));
  });

  /* ===================== BOUNDARY / DONUT ===================== */
  cmd(['BOUNDARY', 'BO', 'BPOLY'], 'Tạo đa tuyến kín theo vùng kín (bấm điểm bên trong)', async () => {
    let n = 0;
    for(;;){
      const r = await A.getPoint('Chọn điểm bên trong vùng kín (Enter để xong)'); if(!r.pt) break;
      const b = A.findBoundary ? A.findBoundary(r.pt) : null;
      if(!b || !b.loops || !b.loops.length){ log('Không tìm thấy vùng kín bao quanh điểm này (phóng tới vùng cần lấy rồi thử lại).'); continue; }
      const add = b.loops.map(lp => mkE('POLYLINE', { vertices: lp.map(p => ({ x: p.x, y: p.y })), closed: true }));
      A.commit({ add }); n += add.length; log('Đã tạo ' + add.length + ' đường biên.');
    }
    if(n) say('Đã tạo ' + n + ' đường biên kín');
  });
  function mkE(type, props){ return A.newProps(Object.assign({ type }, props)); }
  cmd(['DONUT', 'DO', 'DOUGHNUT'], 'Vẽ vành khuyên / chấm tròn đặc', async () => {
    const MEM = A.MEM || {};
    const r1 = await A.getDist('Đường kính trong', { def: MEM.dnI != null ? MEM.dnI : 0 }); const di = r1.num != null ? r1.num : (MEM.dnI || 0);
    const r2 = await A.getDist('Đường kính ngoài', { def: MEM.dnO || 10 }); const dO = r2.num != null ? r2.num : (MEM.dnO || 10); if(!(dO > 0)) return;
    MEM.dnI = di; MEM.dnO = dO;
    const ring = (c) => { const R = dO / 2, ri = Math.max(0, Math.min(di, dO) / 2), N = 48; const outer = [], inner = []; for(let i = 0; i < N; i++){ const a = i / N * Math.PI * 2; outer.push({ x: c.x + R * Math.cos(a), y: c.y + R * Math.sin(a) }); if(ri > 0) inner.push({ x: c.x + ri * Math.cos(a), y: c.y + ri * Math.sin(a) }); } return mkE('HATCH', { loops: ri > 0 ? [outer, inner.reverse()] : [outer], pat: 'SOLID', solid: true }); };
    for(;;){ const p = await A.getPoint('Chỉ định tâm vành khuyên (Enter để xong)', { preview: (g, q) => g.ents([ring(q)]) }); if(!p.pt) break; A.commit({ add: [ring(p.pt)] }); }
  });

  /* ===================== ĐO NHANH (MEASUREGEOM - Quick) ===================== */
  function rayHits(p){
    const vb = viewWorldAABB(); const L = Math.max(vb.maxX - vb.minX, vb.maxY - vb.minY) * 2; const e1 = 2 / view.scale;
    const res = {};
    const dirs = { r: [1, 0], l: [-1, 0], u: [0, 1], d: [0, -1] };
    const hb = A.queryBox(vb.minX, p.y - e1, vb.maxX, p.y + e1, 4000), vbx = A.queryBox(p.x - e1, vb.minY, p.x + e1, vb.maxY, 4000);
    for(const [k, [dx, dy]] of Object.entries(dirs)){
      const ray = { t: 's', ax: p.x, ay: p.y, bx: p.x + dx * L, by: p.y + dy * L, u0: 0, u1: 1 }; let best = null;
      for(const e of (dy === 0 ? hb : vbx)){ if(e.type === 'TEXT' || e.type === 'HATCH') continue; let c; try{ c = A.G.curveOf(e); }catch(_){ c = null; } if(!c) continue;
        for(const pc of c.pieces){ for(const q of A.G.xPieces(ray, pc)){ const t = q.fa * L; if(t > 1e-7 * L && (!best || t < best.t)) best = { t, x: q.x, y: q.y }; } } }
      if(best) res[k] = best;
    }
    return res;
  }
  // MEASUREGEOM như AutoCAD 2027: mặc định Đo nhanh; [Khoảng cách/Bán kính/Góc/Diện tích/Nhanh/Thoát]
  async function mgRadius(lbl){ const r = await A.getEnt('Chọn cung hoặc đường tròn', { filter: e => e.type === 'CIRCLE' || e.type === 'ARC' }); if(!r.ent) return; const m = 'Bán kính = ' + lbl(r.ent.r) + ', Đường kính = ' + lbl(2 * r.ent.r); log(m); try{ toast(m); }catch(_){} }
  async function mgAngle(){
    const r = await A.getEnt('Chọn cung, đường tròn, đường thẳng, hoặc <chỉ định đỉnh>', { filter: e => /^(LINE|ARC|CIRCLE|POLYLINE)$/.test(e.type), allowNone: true }); let deg = null;
    const segAng = (e, p) => { if(e.type === 'LINE') return Math.atan2(e.y2 - e.y1, e.x2 - e.x1); const c = A.G.curveOf(e); let best = null, bd = Infinity; for(const q of c.pieces){ if(q.t !== 's') continue; const n = A.G.nearOnPiece(q, p); const d = Math.hypot(n.x - p.x, n.y - p.y); if(d < bd){ bd = d; best = q; } } return best ? Math.atan2(best.by - best.ay, best.bx - best.ax) : null; };
    if(r.ent && r.ent.type === 'ARC'){ deg = (((r.ent.a2 - r.ent.a1) % 360) + 360) % 360; }
    else if(r.ent && r.ent.type === 'CIRCLE'){ const c = { x: r.ent.cx, y: r.ent.cy }; const p2 = await A.getPoint('Chỉ định điểm thứ hai của góc', { base: c }); if(!p2.pt) return; deg = (((Math.atan2(p2.pt.y - c.y, p2.pt.x - c.x) - Math.atan2(r.pt.y - c.y, r.pt.x - c.x)) * 180 / Math.PI) % 360 + 360) % 360; }
    else if(r.ent){ const a1 = segAng(r.ent, r.pt); const r2 = await A.getEnt('Chọn đường thứ hai', { filter: e => e.type === 'LINE' || e.type === 'POLYLINE' }); if(!r2.ent) return; const a2 = segAng(r2.ent, r2.pt); if(a1 == null || a2 == null) return; deg = (((a2 - a1) * 180 / Math.PI) % 180 + 180) % 180; }
    else { const v = await A.getPoint('Chỉ định đỉnh của góc'); if(!v.pt) return; const p1 = await A.getPoint('Chỉ định điểm đầu của góc', { base: v.pt }); if(!p1.pt) return; const p2 = await A.getPoint('Chỉ định điểm cuối của góc', { base: v.pt }); if(!p2.pt) return;
      deg = (((Math.atan2(p2.pt.y - v.pt.y, p2.pt.x - v.pt.x) - Math.atan2(p1.pt.y - v.pt.y, p1.pt.x - v.pt.x)) * 180 / Math.PI) % 360 + 360) % 360; if(deg > 180) deg = 360 - deg; }
    if(deg != null){ const m = 'Góc = ' + (+deg.toFixed(4)) + '°'; log(m); try{ toast(m); }catch(_){} }
  }
  cmd(['MEASUREGEOM', 'MEA', 'QUICKMEASURE'], 'Đo: rê chuột đo nhanh; D = khoảng cách, R = bán kính, A = góc, AR = diện tích', async () => {
    const lbl = v => { try{ return formatDist(v); }catch(_){ return (A.fmt ? A.fmt(v) : String(v)); } };
    for(;;){
      const r = await A.getPoint('Rê chuột để đo nhanh, hoặc', { rubber: false, kw: [{ k: 'D', t: 'Khoảng cách' }, { k: 'R', t: 'Bán kính' }, { k: 'A', t: 'Góc' }, { k: 'AR', t: 'Diện tích' }, { k: 'Q', t: 'Nhanh' }, { k: 'X', t: 'Thoát' }], def: 'Thoát', preview: (g, p) => {
        const h = rayHits(p); const C = '#ff9f1a';
        if(h.l && h.r){ g.line({ x: h.l.x, y: p.y }, { x: h.r.x, y: p.y }, C); g.label({ x: (h.l.x + h.r.x) / 2, y: p.y }, lbl(h.r.x - h.l.x), C); }
        else { for(const k of ['l', 'r']) if(h[k]){ g.line(p, h[k], C, [4, 3]); g.label(h[k], lbl(h[k].t), C); } }
        if(h.u && h.d){ g.line({ x: p.x, y: h.d.y }, { x: p.x, y: h.u.y }, '#5fd3ff'); g.label({ x: p.x, y: (h.d.y + h.u.y) / 2 }, lbl(h.u.y - h.d.y), '#5fd3ff'); }
        else { for(const k of ['u', 'd']) if(h[k]){ g.line(p, h[k], '#5fd3ff', [4, 3]); g.label(h[k], lbl(h[k].t), '#5fd3ff'); } }
        for(const k of ['l', 'r', 'u', 'd']) if(h[k]) g.dot(h[k], k === 'l' || k === 'r' ? C : '#5fd3ff');
      } });
      if(r.kw === 'Q') continue;
      if(r.kw === 'D' || r.kw === 'AR'){ setTimeout(() => DVDCmd.run(r.kw === 'D' ? 'DIST' : 'AREA'), 0); return; }
      if(r.kw === 'R'){ await mgRadius(lbl); continue; }
      if(r.kw === 'A'){ await mgAngle(); continue; }
      if(!r.pt) return;
      const h = rayHits(r.pt); const parts = []; if(h.l && h.r) parts.push('Ngang = ' + lbl(h.r.x - h.l.x)); if(h.u && h.d) parts.push('Dọc = ' + lbl(h.u.y - h.d.y)); if(parts.length) log(parts.join(' · '));
    }
  });

  /* ===================== KIỂU CHỮ (STYLE) ===================== */
  const FONTS = ['Arial', 'Times New Roman', 'Tahoma', 'Verdana', 'Segoe UI', 'Calibri', 'Arial Narrow', 'Courier New', 'Cambria', 'Georgia'];
  const FONT_FILE = { 'Arial': 'arial.ttf', 'Times New Roman': 'times.ttf', 'Tahoma': 'tahoma.ttf', 'Verdana': 'verdana.ttf', 'Segoe UI': 'segoeui.ttf', 'Calibri': 'calibri.ttf', 'Arial Narrow': 'arialn.ttf', 'Courier New': 'cour.ttf', 'Cambria': 'cambria.ttc', 'Georgia': 'georgia.ttf' };
  A.FONT_FILE = FONT_FILE;
  const TS = A.TS = (() => { let o = null; try{ o = JSON.parse(localStorage.getItem('dvd:tstyle') || 'null'); }catch(_){} if(!o || !o.list || !o.list.Standard) o = { cur: 'Standard', list: { Standard: { font: 'Arial', wf: 1 } } }; if(!o.list[o.cur]) o.cur = 'Standard'; return o; })();
  const tsSave = () => { try{ localStorage.setItem('dvd:tstyle', JSON.stringify(TS)); }catch(_){} if(A.onTStyle) A.onTStyle(); };
  A.tsSave = tsSave; A.FONTS = FONTS;
  // hệ số rộng có dấu: âm = chữ ngược (Backwards)
  const stXs = st => (st.wf > 0 ? st.wf : 1) * (st.bk ? -1 : 1);
  A.tsSetCur = name => { if(!TS.list[name]) return false; TS.cur = name; tsSave(); return true; };
  A.tsApply = (w, name) => { const st = TS.list[name]; if(!st) return; w.style = name; w.ff = st.font; if(st.big && /\.shx$/i.test(st.font || '')) w.ffb = st.big; else delete w.ffb; const xs = stXs(st); if(Math.abs(xs - 1) > 1e-3) w.xs = xs; else delete w.xs; if(st.ud) w.ud = 1; else delete w.ud; if(st.obl) w.obl = st.obl; else delete w.obl; };
  const _np = A.newProps;
  A.newProps = function(e){ const r = _np.apply(this, arguments); if(e && e.type === 'TEXT' && e.ff == null){ const st = TS.list[TS.cur]; if(st){ e.style = TS.cur; e.ff = st.font; if(st.big && /\.shx$/i.test(st.font || '')) e.ffb = st.big; const xs = stXs(st); if(Math.abs(xs - 1) > 1e-3 && e.xs == null) e.xs = xs; } } return r; };
  function openStyles(){
    let sel = TS.cur;
    const d = A.dialog({ title: 'Kiểu chữ (Text Style)', wide: true, okText: 'Đóng', noCancel: true,
      html: '<div class="lm-bar"><button data-a="new">＋ Kiểu mới</button><button data-a="cur">✓ Đặt hiện hành</button><button data-a="del">✕ Xoá</button></div>' +
        '<div style="display:flex;gap:14px;flex-wrap:wrap"><div class="lm-tbl" style="flex:1 1 200px;min-width:180px"><table><thead><tr><th>HH</th><th>Kiểu chữ</th></tr></thead><tbody id="tsList"></tbody></table></div>' +
        '<div style="flex:2 1 300px"><label class="dvd-frow"><span>Font</span><span class="v"><select id="tsFont">' + FONTS.map(f => '<option>' + esc(f) + '</option>').join('') + '</select></span></label>' +
        '<label class="dvd-frow"><span>Hệ số rộng (width factor)</span><span class="v"><input id="tsWf" inputmode="decimal" style="width:90px"></span></label>' +
        '<div id="tsPrev" style="margin-top:8px;height:64px;border:1px solid var(--line);border-radius:6px;background:#1b2028;display:grid;place-items:center;overflow:hidden;font-size:28px;color:#e6eaf0;white-space:nowrap">AaBb Việt Nam 123</div>' +
        '<label class="dvd-frow" style="margin-top:6px"><span>Áp cho chữ đang chọn</span><span class="v"><button type="button" class="btn-ghost" id="tsApply" style="padding:5px 10px">Áp dụng</button></span></label></div></div>' +
        '<p style="margin:8px 0 0">Kiểu hiện hành dùng cho TEXT, MTEXT, ghi chú dẫn và chữ kích thước mới. Kiểu chữ được lưu khi xuất DXF (font TrueType).</p>' });
    const root = d.root, g = id => root.querySelector('#' + id);
    const render = () => {
      g('tsList').innerHTML = Object.keys(TS.list).map(n => '<tr data-n="' + esc(n) + '" class="' + (n === TS.cur ? 'cur' : '') + '" style="cursor:pointer;' + (n === sel ? 'outline:1px solid #3d9ae8' : '') + '"><td>' + (n === TS.cur ? '<b style="color:#7ee787">✓</b>' : '') + '</td><td>' + esc(n) + '</td></tr>').join('');
      const st = TS.list[sel] || TS.list.Standard; g('tsFont').value = st.font; g('tsWf').value = st.wf || 1;
      g('tsPrev').style.fontFamily = '"' + st.font + '",sans-serif'; g('tsPrev').style.transform = 'scaleX(' + (st.wf || 1) + ')';
    };
    render();
    g('tsList').addEventListener('click', e => { const tr = e.target.closest('tr[data-n]'); if(!tr) return; sel = tr.dataset.n; render(); });
    g('tsList').addEventListener('dblclick', e => { const tr = e.target.closest('tr[data-n]'); if(!tr) return; TS.cur = tr.dataset.n; sel = TS.cur; tsSave(); render(); });
    g('tsFont').onchange = () => { TS.list[sel].font = g('tsFont').value; tsSave(); render(); };
    g('tsWf').onchange = () => { const v = parseFloat(String(g('tsWf').value).replace(',', '.')); if(v > 0.1 && v < 10){ TS.list[sel].wf = v; tsSave(); } render(); };
    g('tsApply').onclick = () => { const t = [...selEnts].filter(e => e.type === 'TEXT' && !A.isLocked(e)); if(!t.length){ say('Chọn chữ trên bản vẽ trước.'); return; } A.commit({ rep: t.map(e => { const w = copyOf(e); A.tsApply(w, sel); return [e, w]; }) }, 'Đã áp kiểu ' + sel + ' cho ' + t.length + ' chữ'); };
    root.querySelector('.lm-bar').addEventListener('click', async e => { const b = e.target.closest('button[data-a]'); if(!b) return; const a = b.dataset.a;
      if(a === 'new'){ let i = 1; while(TS.list['Style' + i]) i++; const nm = await askText({ title: 'Tên kiểu chữ mới', value: 'Style' + i }); if(nm == null) return; const n = nm.trim(); if(!n || TS.list[n]){ say('Tên trống hoặc đã có.'); return; } TS.list[n] = Object.assign({}, TS.list[sel]); sel = n; tsSave(); render(); }
      if(a === 'cur'){ TS.cur = sel; tsSave(); render(); }
      if(a === 'del'){ if(sel === 'Standard' || sel === TS.cur){ say('Không xoá được Standard hoặc kiểu hiện hành.'); return; } delete TS.list[sel]; sel = TS.cur; tsSave(); render(); } });
  }
  A.openStyles = openStyles;
  plain(['STYLE', 'ST', 'DDSTYLE'], 'Kiểu chữ: font, hệ số rộng, kiểu hiện hành', () => openStyles());

  try{ DVDCmd.refresh && DVDCmd.refresh(); }catch(_){}
})();
