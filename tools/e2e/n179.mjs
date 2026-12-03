// Đợt 179 (nhánh N, W4 lô cuối): mặt bằng thép / cọc của add-in addins/dvdrebar.js với lõi DVD Rebar thật — DVDTOADOCOC (Tọa độ cọc: TatCa, VeLai, Excel), DVDTHEPCHO
// (Thép chờ cột), DVDBOTRICOC (Bố trí cọc), DVDMBTHEPCHO (Mặt bằng thép chờ vách / lõi). Gọi từ run.mjs (--n179 <thư mục N_files>): n179Tests(ctx).
//   Mở N179_acad.dwg (bài AutoCAD "Đợt 179 N" ghi: cọc tròn / vuông / block + đài M1 có đường bao, cột 400x600, vách V179 + đường vị trí 3D, lõi VL179) → so kết quả
//   từng lệnh với N179_expect.json (lõi trên bộ ghi trong AutoCAD, Cài đặt mặc định): tên cọc + vị trí chữ, chữ bảng tọa độ, thép (Φ, số lượng, cấu kiện), số đối tượng
//   theo loại XDATA, chữ — rồi U / REDO, VeLai sau MOVE, Excel, lưu N179_dvdcad1.dwg cho bài AutoCAD (NOD PILECOORDS, VeLai của AutoCAD, thép chờ đọc được).
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__n9) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 300) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge;
  window.__n9 = {
    N() { return window.__dvdrebar179N; },
    kv(e) { const L = DVDCAD.xdata(e, 'DVDRebar'); const o = {}; if (!Array.isArray(L)) return o; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    f(v) { return typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : v === true ? '1' : v === false ? '0' : String(v == null ? '' : v); },
    objs(L) { const seen = new Set(), out = []; for (const e of L) { const k = e.grp || e; if (seen.has(k)) continue; seen.add(k); out.push(e); } return out; },
    sig(L) { const bars = [], xt = {}, tx = [];
      for (const e of this.objs(L)) { const k = this.kv(e); const t = String(k.TYPE || ''); if (t) xt[t] = (xt[t] || 0) + 1; if (t === 'REBAR') bars.push(['DIA', 'COUNT', 'MEMBER', 'MEMBERCOUNT', 'DETAIL'].map(x => this.f(k[x])).join('|')); }
      for (const e of L) if (e.type === 'TEXT' && !e.grp && !e.mt && !e.att && String(e.text || '') !== '') tx.push(String(e.text));
      const so = a => a.sort((a, b) => a < b ? -1 : a > b ? 1 : 0); return { rebars: so(bars), xtypes: so(Object.entries(xt).map(([k, v]) => k + ':' + v)), texts: so(tx) }; },
    since(n) { return modelEntities.slice(n); },
    pickNext(e) { const A = DVDCAD.engine; const o = A.getEnt; A.getEnt = async () => { A.getEnt = o; return { ent: e, pt: { x: 0, y: 0 } }; }; },
    async waitPrompt(re, ms = 30000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (DVDAcad.busy() && (re.test(window.__prompt || '') || re.test(DVDAcad.promptHTML().replace(/<[^>]+>/g, '')))) return true; await __e.w(60); } return false; },
    async waitDlg(re, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(__e.dlgText())) return true; await __e.w(80); } return false; },
    async answer(x) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); },
    async ask(re, x) { if (!(await this.waitPrompt(re))) return 'không hỏi ' + re + ': ' + this.log(3); await this.answer(x); return ''; },
    async done(ms = 120000) { await __e.idle(ms); await B().idle(); await __e.w(250); },
    async dlgOk(re) { if (!(await this.waitDlg(re, 90000))) return 'không thấy hộp ' + re; await __e.w(300); const t0 = Date.now(); while (!/<svg/.test((document.querySelector('.pvb') || {}).innerHTML || '') && Date.now() - t0 < 60000) await __e.w(100);
      window.__n9svg = ((document.querySelector('.pvb') || {}).innerHTML || '').length; const d = this.N().state.dlg; if (!d) return 'không có hộp'; await d.idle(); d.ok(); await __e.w(300); return ''; },
    labels() { return modelEntities.filter(e => e.type === 'TEXT' && !e.grp && String(this.kv(e).TYPE) === 'PILENAME').map(e => String(e.text) + '@' + Math.round(e.x) + ',' + Math.round(e.y)).sort(); },
    tableTexts() { return modelEntities.filter(e => e.type === 'TEXT' && !e.grp && !e.mt && String(this.kv(e).TYPE) === 'PILETABLE').map(e => String(e.text)).sort(); },
    nod(k) { const n = (DVDCAD.dictionary('DVDRebar') || []).find(x => String(x.name).toUpperCase() === k); return n ? n.items.filter(it => it[0] === 1).map(it => String(it[1])).join('') : ''; },
    undoN() { return editUndoStack.length; },
    log(n) { return (window.__clog || []).slice(-(n || 8)).join(' ¶ '); }
  }; return 1; })()`;

const diffArr = (a, b) => { const ma = new Map(), mb = new Map(); for (const x of a) ma.set(x, (ma.get(x) || 0) + 1); for (const x of b) mb.set(x, (mb.get(x) || 0) + 1);
    const oa = [...ma].filter(([k, v]) => mb.get(k) !== v).slice(0, 4).map(([k, v]) => k + "×" + v), ob = [...mb].filter(([k, v]) => ma.get(k) !== v).slice(0, 4).map(([k, v]) => k + "×" + v);
    return oa.length || ob.length ? `web ${a.length} / AutoCAD ${b.length} — chỉ web: ${oa.join(" ; ")} · chỉ AutoCAD: ${ob.join(" ; ")}` : ""; };
const sameSig = (w, x) => { const d = ["rebars", "xtypes", "texts"].map(k => { const s = diffArr(w[k] || [], x[k] || []); return s ? k + ": " + s : ""; }).filter(Boolean); return { ok: d.length === 0, d: d.join(" ‖ ") }; };

export async function n179Tests({ step, ev, sleep, getBig, DIR }) {
    await ev(PAGE);
    const stepN = (n, f) => step("N179", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("__n9.log(14)")).replace(/\s+/g, " ").slice(-900); return r; });
    const acad = DIR ? join(DIR, "N179_acad.dwg") : null, expF = DIR ? join(DIR, "N179_expect.json") : null;
    if (!(acad && existsSync(acad) && existsSync(expF))) {
        await step("N179", "chưa có N179_acad.dwg / N179_expect.json (chạy bài AutoCAD 'Đợt 179 N' trước, thư mục --n179)", async () => ({ ok: false, detail: acad || "không có --n179" }));
        return;
    }
    const X = JSON.parse(readFileSync(expF, "utf8"));
    await ev("window.__n9a = " + JSON.stringify(readFileSync(acad).toString("base64")) + "; 1");
    await stepN("mở N179_acad.dwg (AutoCAD 'Đợt 179 N'): nạp cấu kiện đài cọc M1, vách V179, lõi VL179 (NOD DVDRebar); có đường vị trí 3D của V179", async () => {
        const r = await ev(`(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); await __e.openDwg(__e.unb64(window.__n9a), 'N179_acad.dwg'); await __e.w(1500); await __n9.done();
          for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(300);
          const B = window.__dvdrebarBridge; if (!B.db.members.length) { DVDCmd.run('DVDNAPBANVE'); if (await __n9.waitDlg(/nạp cấu kiện/i, 30000)) await __e.clickOk('Nạp', 20000); await __n9.done(); }
          return { mem: B.db.members.map(m => m.kind + ':' + m.name), pos3d: modelEntities.filter(e => String(__n9.kv(e).TYPE) === 'POS3D').length, n: modelEntities.length }; })()`, 120000);
        return { ok: ["pile_cap:M1", "wall:V179", "core_wall:VL179"].every(m => r.mem.includes(m)) && r.pos3d >= 1, detail: JSON.stringify(r) };
    });

    // ---------- DVDTOADOCOC (trước các lệnh vẽ khác — TatCa nhận mọi hình giống cọc của bản vẽ)
    await stepN("DVDTOADOCOC TatCa · Hang · P · 1 · bảng tại 40000,20000: tên cọc (chữ + vị trí) và chữ bảng tọa độ / thống kê = AutoCAD (lõi trên bộ ghi); NOD PILECOORDS; câu báo; một bước U", async () => {
        const r = await ev(`(async () => { __n9.N().state.exportAns = 'Khong'; const u0 = __n9.undoN(); DVDCmd.run('DVDTOADOCOC'); let e = '';
          e += await __n9.ask(/Chọn cọc cần đánh tên/, 'TatCa'); if (await __n9.waitPrompt(/cọc mẫu|Thứ tự đánh số/, 60000) && /cọc mẫu/.test(window.__prompt || DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) await __n9.answer(''); e += await __n9.ask(/Thứ tự đánh số/, 'Hang'); e += await __n9.ask(/Tiền tố tên cọc/, 'P'); e += await __n9.ask(/Số thứ tự bắt đầu/, '1');
          e += await __n9.ask(/góc trên trái bảng tọa độ cọc/, '40000,20000'); await __n9.done();
          const last = __n9.N().state.last || {}; return { e, labels: __n9.labels(), table: __n9.tableTexts(), nod: (__n9.nod('PILECOORDS').match(/<PileEntry>/g) || []).length, runs: (__n9.nod('PILECOORDS').match(/<PileRun>/g) || []).length,
            msg: last.res ? last.res.message : '', du: __n9.undoN() - u0 }; })()`, 180000);
        const l = diffArr(r.labels, X.piles.labels), t = diffArr(r.table, X.piles.table);
        const ok = !r.e && !l && !t && r.nod === X.piles.count && r.runs === 1 && r.msg === X.piles.message && r.du === 1;
        return { ok, detail: JSON.stringify({ e: r.e, n: r.labels.length, exp: X.piles.count, table: r.table.length, nod: r.nod, runs: r.runs, du: r.du, msg: r.msg }) + (l ? " ‖ tên: " + l : "") + (t ? " ‖ bảng: " + t : "") };
    });
    await stepN("DVDTOADOCOC: U gỡ tên + bảng + NOD PILECOORDS, REDO trả lại", async () => {
        const r = await ev(`(async () => { const a = { l0: __n9.labels().length }; undoEdit(); await __e.w(400); a.l1 = __n9.labels().length; a.t1 = __n9.tableTexts().length; a.nod1 = __n9.nod('PILECOORDS').length;
          redoEdit(); await __e.w(400); a.l2 = __n9.labels().length; a.nod2 = (__n9.nod('PILECOORDS').match(/<PileEntry>/g) || []).length; return a; })()`);
        return { ok: r.l0 === X.piles.count && r.l1 === 0 && r.t1 === 0 && r.nod1 === 0 && r.l2 === r.l0 && r.nod2 === X.piles.count, detail: JSON.stringify(r) };
    });
    await stepN("DVDTOADOCOC › VeLai sau MOVE một cọc tròn (+120, −40): chữ tên cọc đó dời theo, số chữ / bảng không đổi", async () => {
        const r = await ev(`(async () => { const c = modelEntities.find(e => e.type === 'CIRCLE' && Math.abs(e.cx - 1000) < 1 && Math.abs(e.cy) < 1); if (!c) return { err: 'không thấy cọc 1000,0' };
          const lab0 = __n9.labels(), t0 = __n9.tableTexts().length; selEnts.clear(); selEnts.add(c); DVDCmd.run('MOVE'); await __e.w(300); await __n9.answer('0,0'); await __n9.answer('120,-40'); await __e.idle(20000); await window.__dvdrebarBridge.idle(); DVDAcad.cancel && DVDAcad.cancel(true); selEnts.clear(); await __e.w(800); await window.__dvdrebarBridge.idle();
          const mv = modelEntities.some(e => e.type === 'CIRCLE' && Math.abs(e.cx - 1120) < 1 && Math.abs(e.cy + 40) < 1);
          DVDCmd.run('DVDTOADOCOC'); const e = await __n9.ask(/Chọn cọc cần đánh tên/, 'VeLai'); await __e.idle(60000); await window.__dvdrebarBridge.idle(); await __e.w(300); const lab1 = __n9.labels(); const last = __n9.N().state.last || {};
          return { e, mv, moved: lab1.filter(x => !lab0.includes(x)), gone: lab0.filter(x => !lab1.includes(x)), n: lab1.length, t0, t1: __n9.tableTexts().length, msg: last.res ? last.res.message : '', busy: DVDAcad.busy(), pr: DVDAcad.promptHTML().replace(/<[^>]+>/g, '') }; })()`, 150000);
        const ok = !r.err && !r.e && r.mv && r.moved.length === 1 && r.gone.length === 1 && r.n === X.piles.count && r.t1 === r.t0 && /^Đã vẽ lại tên \d+ cọc và bảng tọa độ\.$/.test(r.msg || "");
        return { ok, detail: JSON.stringify(r) };
    });
    await stepN("DVDTOADOCOC › Excel: tệp _ToaDoCoc.xlsx (lõi XlsxOf179, như bản AutoCAD)", async () => {
        const r = await ev(`(async () => { DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(200); DVDCmd.run('DVDTOADOCOC'); const e = await __n9.ask(/Chọn cọc cần đánh tên/, 'Excel'); await __e.idle(60000); await window.__dvdrebarBridge.idle(); await __e.w(300);
          const f = __n9.N().state.lastFile || {}; return { e, file: f.name, piles: f.piles, busy: DVDAcad.busy(), pr: DVDAcad.promptHTML().replace(/<[^>]+>/g, ''), msg: __n9.log(3) }; })()`, 120000);
        return { ok: !r.e && /_ToaDoCoc\.xlsx$/.test(r.file || "") && r.piles === X.piles.count, detail: JSON.stringify(r) };
    });
    // ---------- DVDTHEPCHO
    await stepN("DVDTHEPCHO: polyline cột 400x600 → hộp Thép chờ cột (xem trước SVG của lõi) → chân thanh chi tiết 31500,-1000 → thép (Φ, số lượng, cấu kiện) / XDATA / chữ = AutoCAD; một bước U", async () => {
        const r = await ev(`(async () => { const pl = modelEntities.find(e => e.type === 'POLYLINE' && !e.grp && (e.vertices || []).length === 4 && (e.vertices || []).every(v => v.x > 29999 && v.x < 30401 && v.y > -1 && v.y < 601)); if (!pl) return { err: 'không thấy cột' };
          const n0 = modelEntities.length, u0 = __n9.undoN(); __n9.pickNext(pl); DVDCmd.run('DVDTHEPCHO'); let e = await __n9.dlgOk(/Thép chờ cột/); e += await __n9.ask(/chi tiết thanh thép chờ/, '31500,-1000'); await __n9.done();
          const L = __n9.since(n0); const a = { e, svg: window.__n9svg, sig: __n9.sig(L), n: L.length, du: __n9.undoN() - u0, msg: __n9.log(3) }; undoEdit(); await __e.w(300); a.afterU = modelEntities.length - n0; redoEdit(); await __e.w(300); a.redo = modelEntities.length - n0; return a; })()`, 180000);
        if (r.err) return { ok: false, detail: r.err };
        const s = sameSig(r.sig, X.starter.sig);
        return { ok: !r.e && r.svg > 500 && s.ok && r.du === 1 && r.afterU === 0 && r.redo === r.n && /Đã vẽ thép chờ 8d20\. Dùng DVDSOHIEU/.test(r.msg), detail: JSON.stringify({ e: r.e, svg: r.svg, n: r.n, du: r.du, afterU: r.afterU, redo: r.redo, bars: r.sig.rebars.length, msg: r.msg }) + (s.d ? " ‖ " + s.d : "") };
    });
    // ---------- DVDBOTRICOC
    await stepN("DVDBOTRICOC: hộp Bố trí cọc mặc định (vuông 300, 2 × 3) → tâm 60000,1000 → cọc / dấu tâm / tên P1..P6 / kích thước = AutoCAD; số bắt đầu lần sau = 7", async () => {
        const r = await ev(`(async () => { const n0 = modelEntities.length, u0 = __n9.undoN(); DVDCmd.run('DVDBOTRICOC'); let e = await __n9.dlgOk(/Bố trí cọc/); e += await __n9.ask(/tâm nhóm cọc/, '60000,1000'); await __n9.done();
          const L = __n9.since(n0); return { e, svg: window.__n9svg, sig: __n9.sig(L), n: L.length, du: __n9.undoN() - u0, msg: __n9.log(2), next: /<StartNo>7<\\/StartNo>/.test(__n9.N().state.coc || '') }; })()`, 180000);
        const s = sameSig(r.sig, X.pileLayout.sig);
        return { ok: !r.e && r.svg > 500 && s.ok && r.du === 1 && r.next && /Đã bố trí 6 cọc \(P1\.\.P6\)\./.test(r.msg), detail: JSON.stringify({ e: r.e, svg: r.svg, n: r.n, du: r.du, next: r.next, msg: r.msg, texts: r.sig.texts }) + (s.d ? " ‖ " + s.d : "") };
    });
    // ---------- DVDMBTHEPCHO
    await stepN("DVDMBTHEPCHO V179 (trên đài M1 → mặt cắt đứng vẽ tham khảo), h 1500, đặt 50000,-10000: chỗ đặt theo đường vị trí 3D, thép / XDATA / chữ = AutoCAD; câu báo như AutoCAD", async () => {
        const r = await ev(`(async () => { const n0 = modelEntities.length, u0 = __n9.undoN(); DVDCmd.run('DVDMBTHEPCHO'); let e = await __n9.ask(/Tên vách \\/ lõi/, 'V179'); e += await __n9.ask(/Chiều cao móng tại chân vách/, '1500');
          e += await __n9.ask(/Điểm đặt mặt bằng thép chờ V179/, '50000,-10000'); await __n9.done(); const L = __n9.since(n0); return { e, sig: __n9.sig(L), n: L.length, du: __n9.undoN() - u0, msg: __n9.log(6) }; })()`, 180000);
        const s = sameSig(r.sig, X.wall.sig);
        const fdOk = !X.wall.fd || r.msg.includes("có ở " + X.wall.fd);
        return { ok: !r.e && s.ok && r.du === 1 && fdOk && /Đã vẽ mặt bằng thép chờ vách V179:/.test(r.msg), detail: JSON.stringify({ e: r.e, n: r.n, du: r.du, fd: X.wall.fd, msg: r.msg.slice(-500) }) + (s.d ? " ‖ " + s.d : "") };
    });
    await stepN("DVDMBTHEPCHO VL179 (lõi, không trên móng → thép thống kê, chưa có vị trí: không trục định vị), h 1200, đặt 80000,-10000: thép / XDATA / chữ = AutoCAD", async () => {
        const r = await ev(`(async () => { const n0 = modelEntities.length; DVDCmd.run('DVDMBTHEPCHO'); let e = await __n9.ask(/Tên vách \\/ lõi/, 'VL179'); e += await __n9.ask(/Chiều cao móng tại chân vách/, '1200');
          e += await __n9.ask(/Điểm đặt mặt bằng thép chờ VL179/, '80000,-10000'); await __n9.done(); const L = __n9.since(n0); return { e, sig: __n9.sig(L), n: L.length, msg: __n9.log(4) }; })()`, 180000);
        const s = sameSig(r.sig, X.core.sig);
        return { ok: !r.e && s.ok && r.sig.rebars.length > 0 && /Đã vẽ mặt bằng thép chờ vách lõi VL179:/.test(r.msg), detail: JSON.stringify({ e: r.e, n: r.n, bars: r.sig.rebars.length, msg: r.msg.slice(-400) }) + (s.d ? " ‖ " + s.d : "") };
    });
    // ---------- lưu / mở lại + tệp cho bài AutoCAD
    await stepN("lưu DWG 2018 → mở lại: chữ tên cọc / bảng / NOD PILECOORDS / thép còn đủ XDATA; ghi N179_dvdcad1.dwg cho bài AutoCAD 'Đợt 179 N' (VeLai của AutoCAD)", async () => {
        const r = await ev(`(async () => { const s0 = { l: __n9.labels().length, t: __n9.tableTexts().length, nod: __n9.nod('PILECOORDS').length, bars: __n9.objs(modelEntities).filter(e => String(__n9.kv(e).TYPE) === 'REBAR').length };
          const u8 = __e.dwg('R2018'); window.__n179 = __e.b64(u8); await __e.openDwg(u8, 'N179_dvdcad1.dwg'); await __e.w(800); await __n9.done();
          const s1 = { l: __n9.labels().length, t: __n9.tableTexts().length, nod: __n9.nod('PILECOORDS').length, bars: __n9.objs(modelEntities).filter(e => String(__n9.kv(e).TYPE) === 'REBAR').length }; DVDCmd.run('DVDTOADOCOC'); await __n9.ask(/Chọn cọc cần đánh tên/, 'VeLai'); await __e.idle(60000); await window.__dvdrebarBridge.idle(); await __e.w(300); const ve = ((__n9.N().state.last || {}).res || {}).message; return { s0, s1, ve, remap: __n9.N().state.saveRemap }; })()`, 180000);
        const b64 = await getBig("window.__n179");
        let file = "";
        if (DIR) { file = join(DIR, "N179_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); }
        return { ok: r.s0.l === X.piles.count && r.s1.l === r.s0.l && r.s1.t > 0 && r.s1.nod > 0 && r.remap > 0 && new RegExp('^Đã vẽ lại tên ' + X.piles.count + ' cọc và bảng tọa độ\\.$').test(r.ve || '') && r.s1.bars === r.s0.bars && r.s0.bars > 10, detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });
    // ---------- ribbon + DVDCHUACOWEB
    await stepN("ribbon DVD Rebar › Cấu Kiện: Cột / Vách ▾ có DVDMBTHEPCHO, Móng ▾ có DVDBOTRICOC / DVDTOADOCOC / DVDTHEPCHO; DVDCHUACOWEB không còn 'Thép chờ vách', 'Bố trí / tọa độ cọc', 'Thép chờ cột'", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon; const t = R && R.RIB && R.RIB.dvdrebar; const p = t && t.panels.find(x => x.id === 'dvdr-members'); const menu = c => { const it = p && p.items.find(i => i.cmd === c); return it ? (it.menu || []).filter(Boolean).map(m => m[0]) : []; };
          DVDCmd.run('DVDCHUACOWEB'); return { col: menu('DVDVECOT'), fd: menu('DVDVEMONGCOC'), cmds: ['DVDTHEPCHO', 'DVDMBTHEPCHO', 'DVDBOTRICOC', 'DVDTOADOCOC'].map(c => DVDCmd.commands.some(x => x.k.includes(c))) }; })()`);
        await sleep(400);
        const t = await ev("(() => { const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); return t; })()");
        const ok = r.col.includes("DVDMBTHEPCHO") && ["DVDBOTRICOC", "DVDTOADOCOC", "DVDTHEPCHO"].every(c => r.fd.includes(c)) && r.cmds.every(Boolean) && !/Thép chờ vách|Bố trí \/ tọa độ cọc|Thép chờ cột/.test(t);
        return { ok, detail: JSON.stringify(r) + " · " + t.slice(0, 400) };
    });
}
