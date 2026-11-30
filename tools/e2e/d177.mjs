// Đợt 177 (nhánh D, W4 các lô sau): panel Dự Án của add-in addins/dvdrebar.js với lõi DVD Rebar thật — DVDLUOITRUC (Ve / Ve lại giữ gốc / Lay / Xoa) và DVDTANG
// (hộp Tầng dự án: nhập nhanh, thêm, chèn, điển hình, sửa ô; áp cho cột của bản vẽ). Gọi từ run.mjs (--d177 <thư mục D_files>): d177Tests(ctx).
//   mỗi lệnh chạy như người dùng (gõ lệnh, từ khoá, hộp thoại, điểm), kiểm NOD DVDRebar (FLOORS / GRID — XML như DwgStore của AutoCAD), XDATA DVDGRID của lưới, một U trả lại;
//   lưu DWG → mở lại giữ NOD + XDATA; ghi D177_dvdcad1.dwg (+ .d177.txt mong đợi) cho bài AutoCAD "Đợt 177 D"; mở D177_acad.dwg (bài AutoCAD ghi) → DVDTANG / DVDLUOITRUC
//   đọc đúng số liệu AutoCAD, Xoa xoá đúng mọi đối tượng lưới AutoCAD vẽ.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__d) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 300) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge;
  window.__d = {
    D() { return window.__dvdrebar177D; },
    kv(L) { const o = {}; L = L || []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    nod(k) { const L = DVDCAD.dictionary('DVDRebar') || []; const n = L.find(x => String(x.name).toUpperCase() === k); return n ? n.items.filter(i => i[0] === 1).map(i => String(i[1])).join('') : null; },
    grid() { const seen = new Set(), out = []; for (const e of modelEntities) { const k = e.grp || e; if (seen.has(k)) continue; const x = this.kv(DVDCAD.xdata.get(e, 'DVDRebar')); if (x.TYPE !== 'DVDGRID') continue; seen.add(k); out.push({ role: x.ROLE, name: x.NAME, type: e.grp ? (e.dimd || modelEntities.some(y => y.grp === e.grp && y.dimd) ? 'DIM' : 'INSERT') : e.type }); } return out; },
    roles() { const m = {}; for (const g of this.grid()) m[g.role] = (m[g.role] || 0) + 1; return m; },
    axes(xml, tag) { const m = new RegExp('<' + tag + '>([\\\\s\\\\S]*?)</' + tag + '>').exec(xml || ''); return m ? [...m[1].matchAll(/Name="([^"]*)" Offset="([^"]*)"/g)].map(x => x[1] + '@' + x[2]) : []; },
    tag(xml, t) { const m = new RegExp('<' + t + '>([^<]*)</' + t + '>').exec(xml || ''); return m ? m[1] : null; },
    floors(xml) { return [...String(xml || '').matchAll(/<ProjectFloor ([^>]*)\\/>/g)].map(x => { const a = {}; for (const y of x[1].matchAll(/(\\w+)="([^"]*)"/g)) a[y[1]] = y[2]; return a; }); },
    async waitPrompt(re, ms = 30000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (DVDAcad.busy() && re.test(window.__prompt || DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) return true; await __e.w(60); } return false; },
    async waitDlg(re, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(__e.dlgText())) return true; await __e.w(80); } return false; },
    async answer(x) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); },
    async done(ms = 60000) { await __e.idle(ms); await B().idle(); await __e.w(150); },
    undoN() { return editUndoStack.length; },
    log(n) { return (window.__clog || []).slice(-(n || 8)).join(' ¶ '); }
  }; return 1; })()`;

// DVDLUOITRUC Ve trong hộp: đặt thông số, chờ xem trước, bấm Vẽ, trả lời điểm gốc (chuỗi "x,y" hoặc '' = Enter giữ gốc cũ)
const GRID_VE = (params, at) => `(async () => { DVDCmd.run('DVDLUOITRUC'); if (!(await __d.waitPrompt(/Lưới trục/))) return 'không hỏi Ve/Lay/Xoa';
  await __d.answer('Ve'); if (!(await __d.waitDlg(/Lưới trục/))) return 'không thấy hộp Lưới trục';
  await __e.w(300); const g = __d.D().gridDlg; for (const [k, v] of Object.entries(${JSON.stringify(params)})) g.set(k, v); await __e.w(900);
  if (!(await __e.clickOk('Vẽ', 20000))) return 'không bấm được Vẽ';
  if (!(await __d.waitPrompt(/Điểm gốc lưới/))) return 'không hỏi điểm gốc: ' + __e.dlgText().slice(0, 200);
  await __d.answer(${JSON.stringify(at)}); await __d.done(); return 'ok'; })()`;

export async function d177Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR }) {
    await ev(PAGE);
    const stepD = (n, f) => step("D177", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("__d.log(14)")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); return 1; })()");

    // ---------- DVDLUOITRUC Ve
    await stepD("DVDLUOITRUC Ve: hộp Lưới trục (4200 6000x2 / 5000x2, xem trước của lõi) → điểm gốc 1000,2000 → 42 đối tượng XDATA DVDGRID (7 AXIS, 28 BUBBLE, 7 DIM) + NOD GRID (4 × 3 trục, Drawn); một U gỡ cả hình lẫn NOD", async () => {
        const u0 = await ev("__d.undoN()");
        const r0 = await ev(GRID_VE({ SpacingX: "4200 6000x2", NamesX: "1", SpacingY: "5000x2", NamesY: "A" }, "1000,2000"), 180000);
        const r = await ev(`(() => { const x = __d.nod('GRID'); return { r0: ${JSON.stringify(r0)}, n: __d.grid().length, roles: __d.roles(), ax: __d.axes(x, 'AxesX'), ay: __d.axes(x, 'AxesY'), x0: __d.tag(x, 'X0'), y0: __d.tag(x, 'Y0'), drawn: __d.tag(x, 'Drawn'), cnt: (__d.D().last || {}).res && __d.D().last.res.count, du: __d.undoN() - ${u0}, msg: __d.log(2) }; })()`);
        const u = await ev("(async () => { undoEdit(); await __e.w(300); const a = { n: __d.grid().length, nod: __d.nod('GRID') }; redoEdit(); await __e.w(300); return Object.assign(a, { n2: __d.grid().length, nod2: !!__d.nod('GRID') }); })()");
        const ok = r.r0 === "ok" && r.n === 42 && r.roles.AXIS === 7 && r.roles.BUBBLE === 28 && r.roles.DIM === 7 && r.cnt === 42 && r.ax.join() === "1@0,2@4200,3@10200,4@16200" && r.ay.join() === "A@0,B@5000,C@10000"
            && r.x0 === "1000" && r.y0 === "2000" && r.drawn === "true" && r.du === 1 && u.n === 0 && u.nod === null && u.n2 === 42 && u.nod2 && /Đã vẽ lưới trục: dọc 4 trục 1…4/.test(r.msg);
        return { ok, detail: JSON.stringify(r) + " · U/REDO " + JSON.stringify(u) };
    });
    // ---------- Ve lại (Enter = giữ gốc cũ), góc 30°
    await stepD("DVDLUOITRUC Ve lại: hộp mở với thông số cũ (GridParams.From), góc 30°, Enter giữ gốc cũ → thay lưới cũ (không còn đối tượng cũ), NOD Angle 30, gốc 1000,2000, '(thay lưới cũ)'", async () => {
        const r0 = await ev(GRID_VE({ Angle: "30" }, ""), 180000);
        const r = await ev(`(() => { const x = __d.nod('GRID'); return { r0: ${JSON.stringify(r0)}, n: __d.grid().length, ang: __d.tag(x, 'Angle'), x0: __d.tag(x, 'X0'), ax: __d.axes(x, 'AxesX').length, msg: __d.log(2),
          lines: modelEntities.filter(e => e.type === 'LINE' && __d.kv(DVDCAD.xdata.get(e, 'DVDRebar')).ROLE === 'AXIS').map(e => Math.round(Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180 / Math.PI)) }; })()`);
        const angs = [...new Set(r.lines.map(a => ((a % 180) + 180) % 180))].sort((a, b) => a - b).join();
        return { ok: r.r0 === "ok" && r.n === 42 && r.ang === "30" && r.x0 === "1000" && r.ax === 4 && angs === "30,120" && /thay lưới cũ/.test(r.msg), detail: JSON.stringify(Object.assign({}, r, { lines: angs })) };
    });
    // ---------- Xoa
    await stepD("DVDLUOITRUC Xoa: xoá mọi đối tượng lưới DVD Rebar vẽ + NOD GRID = lưới rỗng (như AutoCAD lưu GridSystem rỗng); một U trả lại", async () => {
        const r = await ev(`(async () => { const n0 = __d.grid().length; DVDCmd.run('DVDLUOITRUC'); await __d.waitPrompt(/Lưới trục/); await __d.answer('Xoa'); await __d.done();
          const a = { n0, n: __d.grid().length, x: __d.nod('GRID'), msg: __d.log(1) }; undoEdit(); await __e.w(300); a.back = __d.grid().length; a.ang = __d.tag(__d.nod('GRID'), 'Angle'); return a; })()`, 120000);
        return { ok: r.n0 === 42 && r.n === 0 && /<GridSystem/.test(r.x || "") && __emptyAxes(r.x) && /Đã xóa lưới trục \(42 đối tượng/.test(r.msg) && r.back === 42 && r.ang === "30", detail: JSON.stringify(Object.assign({}, r, { x: (r.x || "").slice(0, 80) })) };
    });
    // ---------- Lay
    await stepD("DVDLUOITRUC Lay: đường trục + vòng tròn + chữ có sẵn (3 trục dọc 1/2/3, 2 trục ngang A/B, một polyline 3 đỉnh 'D', một đường ngắn) → chọn → NOD GRID (Drawn false) tên / khoảng cách đúng; lưới DVD Rebar vẽ trước đó được thay", async () => {
        const r = await ev(`(async () => { await __e.fresh();
          const E = [], lab = (x, y, t) => { E.push({ type: 'CIRCLE', cx: x, cy: y, r: 400 }); E.push({ type: 'TEXT', x: x - 100, y: y - 150, h: 300, text: t }); };
          for (const [x, t] of [[0, '1'], [6000, '2'], [12000, '3']]) { E.push({ type: 'LINE', x1: x, y1: 0, x2: x, y2: 12000 }); lab(x, -500, t); }
          for (const [y, t] of [[1000, 'A'], [9000, 'B']]) { E.push({ type: 'LINE', x1: 500, y1: y, x2: 14000, y2: y }); lab(-100, y, t); }
          E.push({ type: 'POLYLINE', vertices: [{ x: 500, y: 13000 }, { x: 7000, y: 13000 }, { x: 14000, y: 13000 }], closed: false }); lab(-100, 13000, 'D');
          E.push({ type: 'LINE', x1: 20000, y1: 0, x2: 20500, y2: 0 });
          DVDCAD.add(E.map(e => Object.assign({ layer: '0' }, e))); await __e.w(200);
          selEnts.clear(); for (const e of modelEntities) selEnts.add(e);
          DVDCmd.run('DVDLUOITRUC'); await __d.waitPrompt(/Lưới trục/); await __d.answer('Lay'); await __d.done();
          const x = __d.nod('GRID'); return { ax: __d.axes(x, 'AxesX'), ay: __d.axes(x, 'AxesY'), drawn: __d.tag(x, 'Drawn'), ang: __d.tag(x, 'Angle'), x0: __d.tag(x, 'X0'), y0: __d.tag(x, 'Y0'), msg: __d.log(3), n: __d.grid().length }; })()`, 120000);
        return { ok: r.ax.join() === "1@0,2@6000,3@12000" && r.ay.join() === "A@0,B@8000,D@12000" && r.drawn === "false" && r.ang === "0" && r.x0 === "0" && r.y0 === "1000" && /Đã lấy lưới trục/.test(r.msg) && r.n === 0, detail: JSON.stringify(r) };
    });

    // ---------- DVDTANG không có cột: nhập nhanh, thêm tầng trên, điển hình, sửa chiều cao → Lưu
    await stepD("DVDTANG: hộp Tầng dự án (3 tầng mặc định) → nhập nhanh 3900 3600x4 → thêm tầng trên → điển hình Tầng 3–5 → chiều cao Tầng 2 = 3300 → Lưu → NOD FLOORS 6 tầng (cao độ liên tục, CopyOf), dòng báo như AutoCAD; một U gỡ NOD", async () => {
        const r = await ev(`(async () => { await __e.fresh(); const u0 = __d.undoN(); DVDCmd.run('DVDTANG'); if (!(await __d.waitDlg(/Tầng dự án/))) return { err: 'không thấy hộp' };
          await __e.w(400); const F = __d.D().floorsDlg; const n0 = F.st.table.length;
          await F.edit('quick', { spec: '3900 3600x4' }); await F.edit('addTop'); await F.edit('typical', { rows: [2, 3, 4] }); await F.edit('cell', { i: 1, col: 'Height', text: '3300' });
          const rows = [...F.root().querySelectorAll('tbody tr')].length, roof = F.root().querySelector('.roof').textContent;
          F.ok(); await __d.done(); const x = __d.nod('FLOORS'); const fl = __d.floors(x);
          const a = { n0, rows, roof, fl, msg: __d.log(6), du: __d.undoN() - u0 }; undoEdit(); await __e.w(300); a.after = __d.nod('FLOORS'); redoEdit(); await __e.w(300); a.redo = __d.floors(__d.nod('FLOORS')).length; return a; })()`, 120000);
        if (r.err) return { ok: false, detail: r.err };
        const names = r.fl.map(f => f.Name).join(), lv = r.fl.map(f => f.Level).join(), cp = r.fl.map(f => f.CopyOf || "").join("|");
        return { ok: r.n0 === 3 && r.rows === 6 && names === "Tầng 1,Tầng 2,Tầng 3,Tầng 4,Tầng 5,Tầng 6" && lv === "0,3.9,7.2,10.8,14.4,18" && cp === "|||Tầng 3|Tầng 3|" && /Điển hình/.test(r.roof)
            && /Bảng tầng dự án: 6 tầng/.test(r.msg) && r.du === 1 && r.after === null && r.redo === 6, detail: JSON.stringify(Object.assign({}, r, { names, lv, cp })) };
    });
    // ---------- DVDTANG với cột của bản vẽ: bảng lấy từ cột, chèn tầng → áp cho cột (XML cột đổi số tầng)
    await stepD("DVDTANG + cột: DVDVECOT C1 rời → DVDTANG (bảng từ cột) → chèn tầng trên tầng 2 → Lưu: cột C1 thêm tầng (dữ liệu từng tầng đi theo tầng), 'Bảng cột: 1 cột theo …', U trả XML cột", async () => {
        const r0 = await ev(`(async () => { await __e.fresh(); DVDCmd.run('DVDVECOT'); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại'; const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
          await __e.w(250); DVDCmd.run('0,0'); await __d.done(); return 'ok'; })()`, 240000);
        const r = await ev(`(async () => { const B = window.__dvdrebarBridge; const c = B.db.members.find(m => m.kind === 'column'); if (!c) return { err: 'không có cột' }; const x0 = c.xml, nf0 = (x0.match(/<FloorDef[ >]/g) || []).length;
          DVDCmd.run('DVDTANG'); if (!(await __d.waitDlg(/Tầng dự án/))) return { err: 'không thấy hộp' }; await __e.w(400); const F = __d.D().floorsDlg; const t0 = F.st.table.map(f => f.name);
          F.st.cur = 1; await F.edit('insert', { i: 1 }); const st = F.st.status; F.ok(); await __d.done();
          const c2 = B.db.members.find(m => m.kind === 'column'); const nf1 = (c2.xml.match(/<FloorDef[ >]/g) || []).length; const fl = __d.floors(__d.nod('FLOORS')).map(f => f.Name);
          const a = { t0, st, nf0, nf1, fl, msg: __d.log(8), changed: c2.xml !== x0 }; undoEdit(); await __e.w(300); a.back = B.db.members.find(m => m.kind === 'column').xml === x0; redoEdit(); await __e.w(300); a.redo = __d.floors(__d.nod('FLOORS')).length; return a; })()`, 120000);
        if (r.err) return { ok: false, detail: r0 + " · " + r.err };
        return { ok: r0 === "ok" && r.t0.length >= 2 && r.nf1 === r.nf0 + 1 && r.fl.length === r.t0.length + 1 && /Đã chèn/.test(r.st) && /Bảng cột: 1 cột theo/.test(r.msg) && r.changed && r.back, detail: JSON.stringify(r) };
    });

    // ---------- lưu DWG → mở lại; ghi D177_dvdcad1.dwg cho AutoCAD
    await stepD("lưu DWG 2018 (bảng tầng + lưới vẽ) → mở lại: NOD FLOORS / GRID từng ký tự, 42 đối tượng XDATA DVDGRID; ghi D177_dvdcad1.dwg + .d177.txt cho bài AutoCAD 'Đợt 177 D'", async () => {
        const r0 = await ev(GRID_VE({ SpacingX: "4200 6000x2", NamesX: "1", SpacingY: "5000x2", NamesY: "A", Angle: "0" }, "1000,2000"), 180000);
        const r = await ev(`(async () => { const f0 = __d.nod('FLOORS'), g0 = __d.nod('GRID'), n0 = __d.grid().length; const u8 = __e.dwg('R2018'); window.__d177 = __e.b64(u8); await __e.openDwg(u8, 'D177_dvdcad1.dwg'); await __e.w(800);
          const fl = __d.floors(__d.nod('FLOORS')).length, g = __d.nod('GRID');
          return { n0, n1: __d.grid().length, sameF: __d.nod('FLOORS') === f0, sameG: g === g0, fl, gx: __d.axes(g, 'AxesX').length, gy: __d.axes(g, 'AxesY').length }; })()`, 180000);
        const b64 = await getBig("window.__d177");
        let file = "";
        if (DIR) { file = join(DIR, "D177_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); writeFileSync(file + ".d177.txt", `FLOORS=${r.fl};GRIDX=${r.gx};GRIDY=${r.gy};ENTS=${r.n1}`); }
        return { ok: r0 === "ok" && r.n0 === 42 && r.n1 === 42 && r.sameF && r.sameG && r.fl >= 3 && r.fl === r.fl, detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });

    // ---------- mở D177_acad.dwg của AutoCAD
    const acad = DIR ? join(DIR, "D177_acad.dwg") : null;
    if (acad && existsSync(acad)) await stepD("mở D177_acad.dwg (AutoCAD 'Đợt 177 D' ghi): DVDTANG đọc 5 tầng + điển hình từ NOD FLOORS; DVDLUOITRUC báo 'đang có 4 trục dọc, 3 trục ngang' + gốc; Xoa xoá đúng mọi đối tượng lưới AutoCAD vẽ", async () => {
        const want = existsSync(acad + ".d177.txt") ? readFileSync(acad + ".d177.txt", "utf8") : "";
        const ents = +((/ENTS=(\d+)/.exec(want) || [])[1] || -1);
        await ev("window.__d177a = " + JSON.stringify(readFileSync(acad).toString("base64")) + "; 1");
        const r = await ev(`(async () => { await __e.fresh(); const u = __e.unb64(window.__d177a); await __e.openDwg(u, 'D177_acad.dwg'); await __e.w(1500); await __d.done();
          for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(200);
          const B = window.__dvdrebarBridge; const fi = await B.call('floorsInit', { xml: __d.nod('FLOORS') }); const gi = await B.call('gridInit', { xml: __d.nod('GRID') });
          const n0 = __d.grid().length; DVDCmd.run('DVDLUOITRUC'); await __d.waitPrompt(/Lưới trục/); const pr = DVDAcad.promptHTML().replace(/<[^>]+>/g, ''); await __d.answer('Xoa'); await __d.done();
          return { fromFile: fi.fromFile, names: fi.table.map(f => f.name), roof: fi.roof, state: gi.state, origin: gi.origin, n0, n1: __d.grid().length, pr }; })()`, 180000);
        return { ok: r.fromFile && r.names.length === 5 && /Điển hình/.test(r.roof) && /đang có 4 trục dọc, 3 trục ngang/.test(r.state) && r.origin.join() === "1000,2000" && r.n0 === ents && r.n0 > 0 && r.n1 === 0 && /đang có 4 trục dọc/.test(r.pr),
            detail: JSON.stringify(r) + " · mong đợi " + want };
    });
    else await step("D177", "mở D177_acad.dwg (AutoCAD) — chưa có tệp (chạy bài AutoCAD 'Đợt 177 D' trước, thư mục --d177)", async () => ({ ok: true, detail: acad || "không có --d177" }));

    // ---------- ribbon + DVDCHUACOWEB
    await stepD("ribbon DVD Rebar › Dự Án › Studio ▾ có Tầng dự án (DVDTANG) / Lưới trục (DVDLUOITRUC); DVDCHUACOWEB không còn liệt kê hai lệnh này", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon; const t = R && R.RIB && R.RIB.dvdrebar; const p = t && t.panels.find(x => x.id === 'dvdr-project'); const menu = p ? p.items.flatMap(i => (i.menu || []).filter(Boolean).map(m => m[0])) : [];
          DVDCmd.run('DVDCHUACOWEB'); return { menu, cmds: ['DVDTANG', 'DVDLUOITRUC'].map(c => DVDCmd.commands.some(x => x.k.includes(c))) }; })()`);
        await sleep(400);
        const t = await ev("(() => { const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); return t; })()");
        return { ok: r.menu.includes("DVDTANG") && r.menu.includes("DVDLUOITRUC") && r.cmds.every(Boolean) && !/Tầng dự án|Lưới trục/.test(t), detail: JSON.stringify(r) + " · " + t.slice(0, 200) };
    });
}

// NOD GRID của lưới rỗng (DVDLUOITRUC Xoa): không có GridAxis
function __emptyAxes(x) { return !/<GridAxis /.test(x || ""); }
