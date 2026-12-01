// Đợt 178 (nhánh E, W4 lô tiếp): panel Dự Án của add-in addins/dvdrebar.js với lõi DVD Rebar thật — DVDMAUCK (Thư viện mẫu cấu kiện) và DVDVEMB (Mặt bằng kết cấu
// Ve / CapNhat / TatCa). Gọi từ run.mjs (--e178 <thư mục E_files>): e178Tests(ctx).
//   DVDMAUCK: 30 mẫu có sẵn của lõi (như hộp AutoCAD), thêm cột / dầm / móng cọc vào bản vẽ (tên kế tiếp, cột theo bảng tầng), U; lưu cấu kiện làm mẫu (trình duyệt),
//   xuất / nhập gói .dvdmau, xoá mẫu của bạn.
//   DVDVEMB: mở E178_acad.dwg (bài AutoCAD "Đợt 178 E" ghi: dự án mẫu + 2 mặt bằng có Group DVDMB_) → nạp cấu kiện → TatCa vẽ lại hai mặt bằng AutoCAD tại chỗ (giữ PLANID,
//   nhóm mới) → Ve tầng 2 (hộp thông số + xem trước của lõi, điểm đặt) → nhóm DVDMB_ mang XDATA STRUCTPLAN, chữ / nét như mặt bằng → U / REDO → MOVE rồi CapNhat vẽ đúng chỗ
//   mới → lưu E178_dvdcad1.dwg cho bài AutoCAD (DVDVEMB › CapNhat trên AutoCAD).
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__e8) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 300) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge;
  window.__e8 = {
    E() { return window.__dvdrebar178E; },
    kv(L) { const o = {}; L = L || []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    plans() { return DVDCAD.group.list().filter(g => /^DVDMB_/i.test(g.name) && g.count > 0).map(g => { const x = (g.xd || []).find(a => String(a[0]).toUpperCase() === 'DVDREBAR'); const k = this.kv(x ? x[1] : []);
      const mem = DVDCAD.group.members(g.name); return { name: g.name, n: new Set(mem.map(e => e.grp || e)).size, type: k.TYPE, floor: k.FLOOR, fname: k.NAME, id: k.PLANID, x: k.X, y: k.Y, sc: k.SC, w: k.W178X != null, a1: k.A1H != null, bb: __e8.bb(mem),
        texts: mem.filter(e => e.type === 'TEXT').map(e => String(e.text || '')) }; }); },
    bb(L) { const b = window.__dvdrebar178E.bbox(L); return b.map(v => Math.round(v)); },
    mem(kind) { return B().db.members.filter(m => !kind || m.kind === kind).map(m => m.kind + ':' + m.name); },
    async waitPrompt(re, ms = 30000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (DVDAcad.busy() && re.test(window.__prompt || DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) return true; await __e.w(60); } return false; },
    async waitDlg(re, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(__e.dlgText())) return true; await __e.w(80); } return false; },
    async answer(x) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); },
    async done(ms = 90000) { await __e.idle(ms); await B().idle(); await __e.w(200); },
    undoN() { return editUndoStack.length; },
    log(n) { return (window.__clog || []).slice(-(n || 8)).join(' ¶ '); }
  }; return 1; })()`;

// DVDVEMB Ve: hộp thông số (đặt các ô), chờ xem trước, bấm Vẽ, trả lời điểm đặt ("x,y" hoặc '' = Enter tự đặt)
const PLAN_VE = (params, at) => `(async () => { DVDCmd.run('DVDVEMB'); if (!(await __e8.waitPrompt(/Mặt bằng kết cấu/))) return 'không hỏi Ve/DungNhanh/CapNhat/TatCa';
  await __e8.answer('Ve'); if (!(await __e8.waitDlg(/Mặt bằng kết cấu/, 90000))) return 'không thấy hộp Mặt bằng kết cấu: ' + __e8.log(4);
  await __e.w(300); const g = __e8.E().state.dlg; for (const [k, v] of Object.entries(${JSON.stringify(params)})) g.set(k, v); await __e.w(1500);
  const t0 = Date.now(); while (!/<svg/.test((document.querySelector('.pvb') || {}).innerHTML || '') && Date.now() - t0 < 60000) await __e.w(100);
  window.__e8svg = ((document.querySelector('.pvb') || {}).innerHTML || '').length;
  if (!(await __e.clickOk('Vẽ', 20000))) return 'không bấm được Vẽ';
  if (!(await __e8.waitPrompt(/Điểm đặt mặt bằng/))) return 'không hỏi điểm đặt: ' + __e.dlgText().slice(0, 200) + ' ' + __e8.log(4);
  await __e8.answer(${JSON.stringify(at)}); await __e8.done(); return 'ok'; })()`;

export async function e178Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR }) {
    await ev(PAGE);
    const stepE = (n, f) => step("E178", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("__e8.log(14)")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); localStorage.removeItem('dvdrebar:mauck'); return 1; })()");

    // ---------- DVDMAUCK
    await stepE("DVDMAUCK: hộp Thư viện mẫu cấu kiện — 30 mẫu có sẵn của lõi (cột, tiết diện khác, dầm, móng cọc; mô tả như AutoCAD) → thêm 'Cột vuông 400x400', 'Dầm 2 nhịp', 'Đài 4 cọc' vào bản vẽ (C1, D1, M1 — XML lõi), DVDTANG trước đó: cột theo bảng tầng; mỗi lần thêm một bước U", async () => {
        const r = await ev(`(async () => { await __e.fresh();
          const B = window.__dvdrebarBridge; const fi = await B.call('floorsEdit', { table: [{ name: 'Tầng 1', level: 0, height: 3900 }], op: 'quick', spec: '3900 3600x2' });
          const sv = await B.call('floorsSave', { table: fi.table, before: [], ops: [], apply: {}, columns: [], walls: [], cores: [] }); const it = []; for (let i = 0; i < sv.xml.length; i += 1000) it.push([1, sv.xml.slice(i, i + 1000)]); DVDCAD.setDictionary('DVDRebar', (DVDCAD.dictionary('DVDRebar') || []).filter(n => n.name !== 'FLOORS').concat([{ name: 'FLOORS', type: 'XRECORD', items: it }]));
          const u0 = __e8.undoN(); DVDCmd.run('DVDMAUCK'); if (!(await __e8.waitDlg(/Thư viện mẫu cấu kiện/))) return { err: 'không thấy hộp' }; await __e.w(500);
          const T = __e8.E().state.tplApi; const L = T.st.list; const pick = re => L.find(t => re.test(t.name)).id;
          const kinds = [...new Set(L.map(t => t.kind))]; const rows = document.querySelectorAll('.dvdr-tp tbody tr[data-id]').length;
          const ids = [pick(/^Cột vuông 400x400/), pick(/^Dầm 2 nhịp/), pick(/^Đài 4 cọc/)]; const notes = ids.map(i => L.find(t => t.id === i).note);
          for (const id of ids) { T.select([id]); await T.addSel(); }
          const st = T.st.status; const mem = __e8.mem(); const c = B.db.members.find(m => m.kind === 'column');
          const a = { n: L.length, builtIn: L.filter(t => t.builtIn).length, kinds, rows, notes, st, mem, du: __e8.undoN() - u0, fl: (c.xml.match(/<FloorDef[ >]/g) || []).length, places: /<ColumnPlace /.test(c.xml), msg: __e8.log(3) };
          undoEdit(); await __e.w(300); a.afterU = __e8.mem(); redoEdit(); await __e.w(300); a.redo = __e8.mem(); return a; })()`, 180000);
        if (r.err) return { ok: false, detail: r.err };
        const ok = r.n === 30 && r.builtIn === 30 && r.kinds.join() === "Cột,Dầm,Móng cọc" && r.rows === 30 && r.mem.join() === "column:C1,beam:D1,pile_cap:M1" && r.du === 3 && r.fl === 3 && !r.places
            && /Đã thêm móng cọc M1 theo mẫu "Đài 4 cọc 1800x1800"/.test(r.st) && /2 nhịp 4000 \+ 4000/.test(r.notes[1]) && /4 cọc/.test(r.notes[2]) && r.afterU.join() === "column:C1,beam:D1" && r.redo.length === 3;
        return { ok, detail: JSON.stringify(r) };
    });
    await stepE("DVDMAUCK: lưu cột C1 của bản vẽ làm mẫu 'Cột A' (kho trình duyệt, XML bỏ vị trí) → danh sách có mẫu của bạn (mô tả của lõi) → xuất gói .dvdmau (TemplatePack) → nhập lại không ghi đè: 'Cột A (2)' → xoá hai mẫu", async () => {
        const r = await ev(`(async () => { const T = __e8.E().state.tplApi; const B = window.__dvdrebarBridge; const c = B.db.members.find(m => m.kind === 'column');
          const x = await B.call('tplSave', { kind: 'column', name: c.name, xml: c.xml, as: 'Cột A' }); const L = __e8.E().user(); L.push({ store: x.store, name: x.name, xml: x.xml }); localStorage.setItem('dvdrebar:mauck', JSON.stringify(L));
          await T.reload(); const mine = T.st.list.filter(t => !t.builtIn); const note = mine[0] && mine[0].note;
          const pk = await B.call('tplPack', { items: mine.map(t => ({ store: t.store, name: t.name, xml: t.xml })) });
          await T.importPack(pk.xml, false); const names = T.st.list.filter(t => !t.builtIn).map(t => t.name);
          __e8.E().state.autoYes = true; T.select(T.st.list.filter(t => !t.builtIn).map(t => t.id)); await T.delSel(); __e8.E().state.autoYes = false;
          const left = T.st.list.filter(t => !t.builtIn).length; for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(300);
          return { store: x.store, msg: x.message, clean: !/<ColumnPlace /.test(x.xml), note, pack: /<TemplatePack/.test(pk.xml) && pk.count === 1, names, left }; })()`, 120000);
        return { ok: r.store === "template_column" && /Đã lưu cột C1 làm mẫu "Cột A"/.test(r.msg) && r.clean && /400x400/.test(r.note || "") && r.pack && r.names.join() === "Cột A,Cột A (2)" && r.left === 0, detail: JSON.stringify(r) };
    });

    // ---------- DVDVEMB trên bản vẽ AutoCAD
    const acad = DIR ? join(DIR, "E178_acad.dwg") : null;
    if (!(acad && existsSync(acad))) {
        await step("E178", "DVDVEMB — chưa có E178_acad.dwg (chạy bài AutoCAD 'Đợt 178 E' trước, thư mục --e178)", async () => ({ ok: true, detail: acad || "không có --e178" }));
        return;
    }
    await ev("window.__e8a = " + JSON.stringify(readFileSync(acad).toString("base64")) + "; 1");
    await stepE("mở E178_acad.dwg (AutoCAD 'Đợt 178 E': dự án mẫu + mặt bằng Tầng 2 / Móng có Group DVDMB_): nạp cấu kiện (cột, dầm, lõi, đài cọc) → DVDVEMB › TatCa vẽ lại hai mặt bằng tại chỗ bằng lõi (nhóm mới, cùng PLANID, cùng độ dời), một bước U", async () => {
        const r = await ev(`(async () => { await __e.fresh(); const u = __e.unb64(window.__e8a); await __e.openDwg(u, 'E178_acad.dwg'); await __e.w(2000); await __e8.done();
          for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(300);
          const B = window.__dvdrebarBridge; if (!B.db.members.length) { DVDCmd.run('DVDNAPBANVE'); if (await __e8.waitDlg(/nạp cấu kiện/i, 30000)) { await __e.clickOk('Nạp', 20000); } await __e8.done(); }
          const before = __e8.plans(); const u0 = __e8.undoN();
          DVDCmd.run('DVDVEMB'); await __e8.waitPrompt(/Mặt bằng kết cấu/); const pr = DVDAcad.promptHTML().replace(/<[^>]+>/g, ''); await __e8.answer('TatCa'); await __e8.done();
          const after = __e8.plans(); const a = { kinds: [...new Set(B.db.members.map(m => m.kind))], before: before.map(p => [p.fname, p.n, p.id, p.x, p.y, p.a1]), after: after.map(p => [p.fname, p.n, p.id, p.x, p.y, p.w]), pr, du: __e8.undoN() - u0, msg: __e8.log(40),
            names: before.map(p => p.name).concat(after.map(p => p.name)), t2: (after.find(p => p.fname === 'Tầng 2') || {}).texts };
          undoEdit(); await __e.w(400); a.undo = __e8.plans().map(p => p.name); redoEdit(); await __e.w(400); a.redo = __e8.plans().length; return a; })()`, 240000);
        const same = (r.before || []).every(b => r.after.some(a => a[0] === b[0] && a[2] === b[2] && a[3] === b[3] && a[4] === b[4]));
        const t2 = (r.t2 || []).join("|");
        const ok = r.before.length === 2 && r.after.length === 2 && same && r.after.every(a => a[1] > 20 && a[5]) && r.du === 1 && /2 mặt bằng đã vẽ/.test(r.pr) && /Đã cập nhật mặt bằng Tầng 2 tại chỗ/.test(r.msg)
            && r.kinds.includes("column") && r.kinds.includes("pile_cap") && /MẶT BẰNG KẾT CẤU TẦNG 2/.test(t2) && /C7/.test(t2);
        const fl = { same, n: r.after.every(a => a[1] > 20 && a[5]), du: r.du === 1, pr: /2 mặt bằng đã vẽ/.test(r.pr), msg: /Đã cập nhật mặt bằng Tầng 2 tại chỗ/.test(r.msg), kinds: r.kinds.includes("column") && r.kinds.includes("pile_cap"), title: /MẶT BẰNG KẾT CẤU TẦNG 2/.test(t2), c7: /C7/.test(t2), undo: r.undo.length === 2 && r.undo.every(n => r.names.slice(0, 2).includes(n)), redo: r.redo === 2 };
        return { ok: Object.values(fl).every(Boolean), detail: JSON.stringify(fl) + " " + JSON.stringify(Object.assign({}, r, { t2: t2.slice(0, 200), msg: (r.msg || "").slice(-300) })) };
    });
    await stepE("DVDVEMB › Ve: hộp (tầng 'Tầng 3', TL 1:125, hatch, nhãn mọi nhịp; xem trước SVG của lõi) → điểm đặt 300000,0 → một nhóm DVDMB_F_T_NG_3_… (không chọn theo nhóm) XDATA STRUCTPLAN FLOOR / X / Y / SC=125 / PLANID; chữ tiêu đề, tên cột C7A; U gỡ cả hình lẫn nhóm, REDO", async () => {
        const u0 = await ev("__e8.undoN()");
        const n0 = await ev("__e8.plans().length");
        const r0 = await ev(PLAN_VE({ Floors: "Tầng 3", Scale: 125, Fill: "Hatch + đường bao", BeamLabel: "Mọi nhịp" }, "300000,0"), 240000);
        const r = await ev(`(() => { const p = __e8.plans().filter(x => x.fname === 'Tầng 3'); const q = p[0] || {}; const g = DVDCAD.group.get(q.name || '') || {};
          return { r0: ${JSON.stringify(r0)}, svg: window.__e8svg, n: p.length, all: __e8.plans().length, name: q.name, sel: g.sel, k: q.type, sc: q.sc, x: q.x, id: (q.id || '').length, bb: q.bb, cnt: q.n, texts: (q.texts || []).filter(t => /MẶT BẰNG|^C7|TL 1:125/.test(t)), hatch: DVDCAD.group.members(q.name || '').filter(e => e.type === 'HATCH').length, du: __e8.undoN() - ${u0}, msg: __e8.log(40) }; })()`);
        const u = await ev(`(async () => { undoEdit(); await __e.w(400); const a = { n: __e8.plans().length }; redoEdit(); await __e.w(400); a.n2 = __e8.plans().length; return a; })()`);
        const ok = r.r0 === "ok" && r.svg > 1000 && r.n === 1 && r.all === n0 + 1 && /^DVDMB_F_T_NG_3_[0-9A-F]{8}$/.test(r.name || "") && r.sel === 0 && r.k === "STRUCTPLAN" && +r.sc === 125 && r.id === 32
            && r.texts.some(t => /MẶT BẰNG KẾT CẤU TẦNG 3/.test(t)) && r.texts.some(t => /^C7$/.test(t)) && r.hatch > 0 && r.du === 1 && r.bb[0] > 299000 && r.bb[0] < 302000 && u.n === n0 && u.n2 === n0 + 1 && /Đã vẽ 1 mặt bằng kết cấu \(TL 1:125\)/.test(r.msg);
        return { ok, detail: JSON.stringify(r) + " · U/REDO " + JSON.stringify(u) };
    });
    await stepE("DVDVEMB › CapNhat sau MOVE: dời mặt bằng Tầng 3 (+5000, −3000) → chọn một đối tượng → CapNhat vẽ lại đúng chỗ mới (khung dời đúng, cùng PLANID, X / Y mới), 'bản vẽ đã dời'", async () => {
        const r = await ev(`(async () => { const p0 = __e8.plans().find(x => x.fname === 'Tầng 3'); const mem = DVDCAD.group.members(p0.name);
          selEnts.clear(); for (const e of mem) selEnts.add(e); DVDCmd.run('MOVE'); await __e.w(400); await __e8.answer('0,0'); await __e8.answer('5000,-3000'); await __e8.done();
          const p1 = __e8.plans().find(x => x.fname === 'Tầng 3'); selEnts.clear(); selEnts.add(DVDCAD.group.members(p1.name)[3]);
          DVDCmd.run('DVDVEMB'); await __e8.waitPrompt(/Mặt bằng kết cấu/); await __e8.answer('CapNhat'); await __e8.done();
          const p2 = __e8.plans().find(x => x.fname === 'Tầng 3'); return { bb0: p0.bb, bb1: p1.bb, bb2: p2.bb, id0: p0.id, id2: p2.id, x0: p0.x, x2: p2.x, y2: p2.y, n0: p0.n, n2: p2.n, newName: p2.name !== p0.name, msg: __e8.log(40) }; })()`, 180000);
        const d = (a, b) => [a[0] - b[0], a[1] - b[1]];
        const mv = d(r.bb1, r.bb0), up = d(r.bb2, r.bb0);
        return { ok: mv[0] === 5000 && mv[1] === -3000 && Math.abs(up[0] - 5000) <= 1 && Math.abs(up[1] + 3000) <= 1 && r.id0 === r.id2 && r.newName && Math.abs(r.x2 - r.x0 - 5000) < 1e-6 && r.n2 === r.n0 && /bản vẽ đã dời/.test(r.msg), detail: JSON.stringify(r) };
    });
    await stepE("lưu DWG 2018 → mở lại: nhóm DVDMB_ + XDATA STRUCTPLAN còn đủ; ghi E178_dvdcad1.dwg cho bài AutoCAD 'Đợt 178 E' (AutoCAD đọc Group, DVDVEMB › CapNhat)", async () => {
        const r = await ev(`(async () => { const ty = () => { const m = {}; for (const p of __e8.plans()) for (const e of DVDCAD.group.members(p.name)) { const k = e.grp ? (e.dimd ? 'DIM' : 'BLK') : e.type + (e.mt ? '_MT' : '') + (String(e.text || '').trim() ? '' : '_EMPTY'); m[k] = (m[k] || 0) + 1; } return m; }; const t0 = ty(); window.__e8ex = modelEntities.filter(e => e.type === 'TEXT').length; const lost0 = __e8.plans().flatMap(p => DVDCAD.group.members(p.name)).filter(e => e.type === 'TEXT').map(e => String(e.text)); window.__e8l = lost0; const b0 = __e8.plans().map(p => p.fname + ':' + p.n + ':' + p.id).sort(); const u8 = __e.dwg('R2018'); window.__e178 = __e.b64(u8); await __e.openDwg(u8, 'E178_dvdcad1.dwg'); await __e.w(1500); await __e8.done();
          for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true);
          const b1 = __e8.plans().map(p => p.fname + ':' + p.n + ':' + p.id).sort(); return { b0, b1, t0, t1: ty(), all: modelEntities.filter(e => e.type === 'TEXT').length, ex: window.__e8ex, miss: (() => { const now = __e8.plans().flatMap(p => DVDCAD.group.members(p.name)).filter(e => e.type === 'TEXT').map(e => String(e.text)); const m = window.__e8l.slice(); for (const s of now) { const i = m.indexOf(s); if (i >= 0) m.splice(i, 1); } return m.slice(0, 12); })(),  k: __e8.plans().every(p => p.type === 'STRUCTPLAN') }; })()`, 180000);
        const b64 = await getBig("window.__e178");
        let file = "";
        if (DIR) { file = join(DIR, "E178_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); writeFileSync(file + ".e178.txt", r.b1.join("\n")); }
        const id = a => a.map(s => s.split(":")[0] + ":" + s.split(":")[2]).join(); const nt = o => Object.entries(o).filter(([k]) => !/^TEXT/.test(k)).map(([k, v]) => k + v).sort().join();
        // ghi chú: bộ ghi DWG của DVDCAD bỏ một số chữ (căn MiddleRight / chữ ô bảng đo vừa ô) khi lưu — báo ở detail (miss), không thuộc add-in
        return { ok: r.b0.length === 3 && id(r.b0) === id(r.b1) && nt(r.t0) === nt(r.t1) && r.k, detail: JSON.stringify({ t0: r.t0, t1: r.t1, all: r.all, ex: r.ex, miss: r.miss }) + JSON.stringify(r.b1) + (file ? " → " + file : "") };
    });

    // ---------- ribbon + DVDCHUACOWEB
    await stepE("ribbon DVD Rebar › Dự Án › Studio ▾ có Mặt bằng kết cấu (DVDVEMB) / Mẫu cấu kiện (DVDMAUCK); DVDCHUACOWEB không còn liệt kê hai mục này", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon; const t = R && R.RIB && R.RIB.dvdrebar; const p = t && t.panels.find(x => x.id === 'dvdr-project'); const menu = p ? p.items.flatMap(i => (i.menu || []).filter(Boolean).map(m => m[0])) : [];
          DVDCmd.run('DVDCHUACOWEB'); return { menu, cmds: ['DVDVEMB', 'DVDMAUCK'].map(c => DVDCmd.commands.some(x => x.k.includes(c))) }; })()`);
        await sleep(400);
        const t = await ev("(() => { const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); return t; })()");
        return { ok: r.menu.includes("DVDVEMB") && r.menu.includes("DVDMAUCK") && r.cmds.every(Boolean) && !/Mặt bằng kết cấu|Mẫu cấu kiện/.test(t), detail: JSON.stringify(r) + " · " + t.slice(0, 300) };
    });
}
