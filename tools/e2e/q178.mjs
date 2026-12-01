// Đợt 178 (nhánh Q, W4 lô tiếp): panel Dự Án › Lấy Dữ Liệu ▾ của add-in addins/dvdrebar.js với lõi DVD Rebar thật — DVDETABS (Nhập ETABS .e2k), DVDNHAPIFC (Nhập IFC).
// Gọi từ run.mjs (--q178 <thư mục Q_files>): q178Tests(ctx). Thư mục có Q178_mau.e2k / Q178_mau.ifc + Q178_expect.json do bài AutoCAD "Đợt 178 Q" ghi (kết quả AutoCAD:
// NOD FLOORS / GRID, XML từng cấu kiện, mô tả từng đối tượng — lớp, toạ độ 0,1 mm, chữ, XData). Mỗi lệnh chạy như người dùng (gõ lệnh, điểm đặt gốc), so với AutoCAD; một U
// trả lại; lưu DWG → mở lại giữ NOD + XDATA; ghi Q178_dvdcad1.dwg (ETABS) / Q178_dvdcad2.dwg (IFC) + .q178.txt cho bài AutoCAD đọc lại.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// XML của XmlSerializer: .NET Framework (AutoCAD) xuống dòng CRLF và khai xmlns:xsd trước xmlns:xsi; .NET trên WebAssembly LF, xmlns:xsi trước — so sau khi bỏ hai khác
// biệt hình thức này (nội dung phần tử / thuộc tính so từng ký tự)
const nl = s => String(s == null ? "" : s).replace(/\r\n/g, "\n").replace(/ xmlns:xs[di]="[^"]*"/g, "");

const PAGE = `(() => { if (window.__q) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 300) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const n1 = v => { const r = Math.sign(v) * Math.round(Math.abs(v) * 10) / 10; return String(r === 0 ? 0 : r); };
  const f6 = v => { const r = Math.sign(v) * Math.round(Math.abs(v) * 1e6) / 1e6; return String(r === 0 ? 0 : r); };
  window.__q = {
    Q() { return window.__dvdrebar178Q.state; },
    nod(k) { const L = DVDCAD.dictionary('DVDRebar') || []; const n = L.find(x => String(x.name).toUpperCase() === k); return n ? n.items.filter(i => i[0] === 1).map(i => String(i[1])).join('') : null; },
    xd(e) { const L = DVDCAD.xdata.get(e, 'DVDRebar') || []; let type = null; const pairs = [];
      for (let i = 0; i + 1 < L.length; i += 2) { if (L[i][0] !== 1000) continue; const k = String(L[i][1]), c = L[i + 1][0], v = L[i + 1][1]; if (k === 'TYPE') { type = String(v); continue; }
        pairs.push([k, c === 1005 ? 'H' : c === 1040 ? f6(+v) : String(v)]); }
      if (type == null) return ''; pairs.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); return type + ':' + pairs.map(p => p[0] + '=' + p[1]).join(';'); },
    desc(e) { const x = this.xd(e), L = e.layer || '0';
      if (x.startsWith('DVDGRID:')) return 'GRID|' + L + '|' + x;
      if (e.type === 'LINE') return 'LINE|' + L + '|' + n1(e.x1) + ',' + n1(e.y1) + ' ' + n1(e.x2) + ',' + n1(e.y2) + '||' + x;
      if (e.type === 'POLYLINE') return 'LWPOLYLINE|' + L + '|' + (e.closed ? 'C' : '') + (e.vertices || []).map(v => n1(v.x) + ',' + n1(v.y)).join(' ') + '||' + x;
      if (e.type === 'TEXT') return 'TEXT|' + L + '||' + (e.text || '') + '|' + x;
      if (e.type === 'CIRCLE') return 'CIRCLE|' + L + '|' + n1(e.cx) + ',' + n1(e.cy) + '|' + n1(e.r) + '|' + x;
      return String(e.type || '?') + '|' + L + '|||' + x; },
    snap() { return new Set(modelEntities); },
    descs(before) { const out = [], seen = new Set(); for (const e of modelEntities) { if (before && before.has(e)) continue; const k = e.grp || e; if (seen.has(k)) continue; seen.add(k); out.push(this.desc(e)); } return out.sort(); },
    count(t) { let n = 0; for (const e of modelEntities) { if (e.grp) continue; if (this.xd(e).startsWith(t + ':')) n++; } return n; },
    gridN() { const seen = new Set(); for (const e of modelEntities) { const k = e.grp || e; if (seen.has(k)) continue; if (this.xd(e).startsWith('DVDGRID:')) seen.add(k); } return seen.size; },
    mem(kind, name) { const r = window.__dvdrebarBridge.db.members.find(m => m.kind === kind && String(m.name).toUpperCase() === String(name).toUpperCase()); return r ? r.xml : null; },
    memN(kind) { return window.__dvdrebarBridge.db.members.filter(m => m.kind === kind).length; },
    async done(ms = 60000) { await __e.idle(ms); await window.__dvdrebarBridge.idle(); await __e.w(150); },
    undoN() { return editUndoStack.length; },
    log(n) { return (window.__clog || []).slice(-(n || 8)).join(' ¶ '); },
    /** chạy lệnh nhập: tệp (không mở hộp chọn tệp), điểm đặt gốc, phần ghi mặc định (không mở hộp chọn phần) */
    async run(cmd, file, text, at) { const Q = this.Q(); Q.quiet = true; Q.opts = null; Q.nextFile = { name: file, text }; Q.last = null;
      const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(cmd); const t0 = Date.now();
      while (!(DVDAcad.busy() && /Điểm đặt gốc/.test(window.__prompt || DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) && Date.now() - t0 < 60000) await __e.w(60);
      DVDCmd.run(at); await this.done(180000); Q.quiet = false; return Q.last; }
  }; return 1; })()`;

export async function q178Tests({ step, ev, sleep, getBig, DIR }) {
    await ev(PAGE);
    const stepQ = (n, f) => step("Q178", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("__q.log(14)")).replace(/\s+/g, " ").slice(-900); return r; });
    const exp = DIR && existsSync(join(DIR, "Q178_expect.json")) ? JSON.parse(readFileSync(join(DIR, "Q178_expect.json"), "utf8")) : null;
    if (!exp) { await step("Q178", "DVDETABS / DVDNHAPIFC — chưa có Q178_expect.json (chạy bài AutoCAD 'Đợt 178 Q' trước, thư mục --q178)", async () => ({ ok: true, detail: DIR || "không có --q178" })); return; }
    const text = f => readFileSync(join(DIR, f), "utf8");

    // so một lần nhập với kết quả AutoCAD (NOD, cấu kiện, đối tượng, dòng báo) + một U trả lại
    const compare = async (fmt, cmd, file) => {
        const E = exp[fmt];
        await ev("window.__qtext = " + JSON.stringify(text(file)) + "; 1");
        const r = await ev(`(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); const before = __q.snap(), u0 = __q.undoN();
          const last = await __q.run(${JSON.stringify(cmd)}, ${JSON.stringify(file)}, window.__qtext, ${JSON.stringify(E.at.join(","))});
          if (!last) return { err: 'lệnh không chạy xong: ' + __q.log(6) };
          const E = ${JSON.stringify({ members: E.members.map(m => ({ kind: m.kind, name: m.name })) })};
          const mem = E.members.map(m => ({ kind: m.kind, name: m.name, xml: __q.mem(m.kind, m.name) }));
          const a = { lines: last.res.lines, floors: __q.nod('FLOORS'), grid: __q.nod('GRID'), mem, ents: __q.descs(before), du: __q.undoN() - u0, counts: last.res.counts, added: last.members };
          undoEdit(); await __e.w(400); a.undo = { ents: __q.descs(before).length, floors: __q.nod('FLOORS'), cols: __q.memN('column'), beams: __q.memN('beam') };
          redoEdit(); await __e.w(400); a.redo = { ents: __q.descs(before).length, floors: !!__q.nod('FLOORS') }; return a; })()`, 300000);
        if (r.err) return { ok: false, detail: r.err };
        const memBad = E.members.filter((m, i) => nl(r.mem[i].xml) !== nl(m.xml)).map(m => m.kind + " " + m.name);
        const fOk = nl(r.floors) === nl(E.floors), gOk = nl(r.grid) === nl(E.grid);
        const eA = E.ents.slice().sort(), eB = r.ents.slice().sort();
        const onlyA = eA.filter(x => !eB.includes(x)).slice(0, 3), onlyB = eB.filter(x => !eA.includes(x)).slice(0, 3);
        const linesOk = JSON.stringify(r.lines) === JSON.stringify(E.lines);
        const ok = fOk && gOk && memBad.length === 0 && onlyA.length === 0 && onlyB.length === 0 && eA.length === eB.length && linesOk
            && r.du === 1 && r.undo.ents === 0 && r.undo.floors === null && r.undo.cols === 0 && r.undo.beams === 0 && r.redo.ents === eB.length && r.redo.floors;
        return { ok, r, E, detail: `NOD FLOORS ${fOk ? "=" : "≠"} GRID ${gOk ? "=" : "≠"} AutoCAD (XML; bỏ khác xuống dòng / thứ tự xmlns của hai bản .NET); ${E.members.length} cấu kiện (khác XML: ${memBad.join(", ") || "không"}); `
            + `${eB.length}/${eA.length} đối tượng (chỉ AutoCAD: ${onlyA.join(" ; ") || "—"} · chỉ DVDCAD: ${onlyB.join(" ; ") || "—"}); dòng ${linesOk ? "=" : "≠ " + JSON.stringify(r.lines) + " ↔ " + JSON.stringify(E.lines)}; `
            + `UNDO ${JSON.stringify(r.undo)} REDO ${JSON.stringify(r.redo)} bước ${r.du}; ${JSON.stringify(r.counts)}`
            + (!fOk ? " · FLOORS web " + nl(r.floors).slice(0, 300) + " ↔ AutoCAD " + nl(E.floors).slice(0, 300) : "")
            + (memBad.length ? " · " + memBad[0] + ": web " + String((r.mem.find(x => x.kind + " " + x.name === memBad[0]) || {}).xml).slice(0, 400) : "") };
    };

    // ---------- DVDETABS
    await stepQ("DVDETABS Q178_mau.e2k (Dự án mẫu), gốc 5000,-3000, chọn hết: NOD FLOORS / GRID, cột / dầm (XML), lưới + 8 đường vị trí 3D + ô sàn + vách (lớp DVD_E_<tầng>, XData) và dòng báo = AutoCAD ('Đợt 178 Q'); một U gỡ hết, REDO trả lại", async () => {
        const c = await compare("e2k", "DVDETABS", "Q178_mau.e2k");
        return { ok: c.ok, detail: c.detail };
    });
    await stepQ("DVDETABS → lưu DWG 2018 → mở lại: NOD FLOORS / GRID từng ký tự, đối tượng XData (POS3D, SLAB, FREEMEMBER, DVDGRID) đủ; ghi Q178_dvdcad1.dwg + .q178.txt cho bài AutoCAD", async () => {
        const r = await ev(`(async () => { const f0 = __q.nod('FLOORS'), g0 = __q.nod('GRID'); const c0 = { pos: __q.count('POS3D'), slab: __q.count('SLAB'), wall: __q.count('FREEMEMBER'), grid: __q.gridN() };
          const B = window.__dvdrebarBridge; const cols = __q.memN('column'), beams = __q.memN('beam');
          const u8 = __e.dwg('R2018'); window.__q178 = __e.b64(u8); await __e.openDwg(u8, 'Q178_dvdcad1.dwg'); await __e.w(800); await __q.done();
          const c1 = { pos: __q.count('POS3D'), slab: __q.count('SLAB'), wall: __q.count('FREEMEMBER'), grid: __q.gridN() };
          const g = __q.nod('GRID'); return { c0, c1, sameF: __q.nod('FLOORS') === f0, sameG: g === g0, cols, beams, cols1: __q.memN('column'), beams1: __q.memN('beam'),
            fl: (String(f0).match(/<ProjectFloor /g) || []).length, gx: (String(g0).match(/<GridAxis /g) || []).length }; })()`, 180000);
        const b64 = await getBig("window.__q178");
        let file = "";
        if (DIR) { file = join(DIR, "Q178_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); writeFileSync(file + ".q178.txt", `FLOORS=${r.fl};COLS=${r.cols};BEAMS=${r.beams};MARKS=${r.c0.pos};SLABS=${r.c0.slab};WALLS=${r.c0.wall}`); }
        return { ok: r.sameF && r.sameG && JSON.stringify(r.c0) === JSON.stringify(r.c1) && r.c0.pos === 8 && r.c0.slab === 2 && r.c0.wall === 1 && r.c0.grid > 0 && r.cols1 === r.cols && r.beams1 === r.beams && r.cols > 0,
            detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });

    // ---------- DVDNHAPIFC
    await stepQ("DVDNHAPIFC Q178_mau.ifc (mẫu 'Đợt 155 M'), gốc 5000,-3000, phần chọn sẵn: NOD, cột / dầm / móng đơn (XML), lưới + vị trí 3D (dầm, móng đơn) + ô sàn + vách và dòng báo = AutoCAD; một U gỡ hết", async () => {
        const c = await compare("ifc", "DVDNHAPIFC", "Q178_mau.ifc");
        return { ok: c.ok, detail: c.detail };
    });
    await stepQ("DVDNHAPIFC lần hai trên cùng bản vẽ: mọi cấu kiện trùng dữ liệu có sẵn → không thêm gì ('Bỏ … cấu kiện trùng'), bảng tầng / lưới có sẵn giữ; ghi Q178_dvdcad2.dwg", async () => {
        const E = exp.ifc;
        const r = await ev(`(async () => { const before = __q.snap(), n0 = window.__dvdrebarBridge.db.members.length, f0 = __q.nod('FLOORS');
          const last = await __q.run('DVDNHAPIFC', 'Q178_mau.ifc', window.__qtext, ${JSON.stringify(E.at.join(","))});
          const a = { lines: last && last.res.lines, added: last && last.members, ents: __q.descs(before).length, n: window.__dvdrebarBridge.db.members.length - n0, sameF: __q.nod('FLOORS') === f0,
            iso: __q.memN('isolated_footing'), cols: __q.memN('column'), beams: __q.memN('beam'), pos: __q.count('POS3D'), slab: __q.count('SLAB'), wall: __q.count('FREEMEMBER'),
            fl: (String(f0).match(/<ProjectFloor /g) || []).length };
          const u8 = __e.dwg('R2018'); window.__q178b = __e.b64(u8); return a; })()`, 300000);
        const b64 = await getBig("window.__q178b");
        let file = "";
        if (DIR) { file = join(DIR, "Q178_dvdcad2.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); writeFileSync(file + ".q178.txt", `FLOORS=${r.fl};COLS=${r.cols};BEAMS=${r.beams};ISO=${r.iso};MARKS=${r.pos};SLABS=${r.slab};WALLS=${r.wall}`); }
        return { ok: Array.isArray(r.lines) && r.lines.length === 1 && /^Bỏ \d+ cấu kiện trùng dữ liệu có sẵn/.test(r.lines[0]) && r.ents === 0 && r.n === 0 && r.sameF && r.iso === 1,
            detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });

    // ---------- tệp không phải ETABS
    await stepQ("DVDETABS với tệp không có STORY: báo 'Tệp không có danh sách tầng (STORY)…' như AutoCAD, không ghi gì", async () => {
        const r = await ev(`(async () => { await __e.fresh(); const before = __q.snap(), u0 = __q.undoN(); await __q.run('DVDETABS', 'rong.e2k', '$ PROGRAM INFORMATION\\n', '0,0');
          return { n: __q.descs(before).length, du: __q.undoN() - u0, msg: __q.log(3) }; })()`, 120000);
        return { ok: r.n === 0 && r.du === 0 && /Tệp không có danh sách tầng \(STORY\)/.test(r.msg), detail: JSON.stringify(r) };
    });

    // ---------- ribbon + DVDCHUACOWEB
    await stepQ("ribbon DVD Rebar › Dự Án › Lấy Dữ Liệu ▾ có Nhập ETABS (DVDETABS) / Nhập IFC (DVDNHAPIFC); DVDCHUACOWEB không còn 'Nhập ETABS / IFC'", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon; const t = R && R.RIB && R.RIB.dvdrebar; const p = t && t.panels.find(x => x.id === 'dvdr-project'); const b = p && p.items.find(i => i.cmd === 'DVDNAPBANVE');
          const menu = b ? (b.menu || []).filter(Boolean).map(m => m[0]) : []; DVDCmd.run('DVDCHUACOWEB'); return { menu, cmds: ['DVDETABS', 'DVDNHAPIFC'].map(c => DVDCmd.commands.some(x => x.k.includes(c))) }; })()`);
        await sleep(400);
        const t = await ev("(() => { const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); return t; })()");
        return { ok: r.menu.includes("DVDETABS") && r.menu.includes("DVDNHAPIFC") && r.cmds.every(Boolean) && !/Nhập ETABS \/ IFC/.test(t) && /Quét mặt bằng/.test(t), detail: JSON.stringify(r) + " · " + t.slice(0, 300) };
    });
}
