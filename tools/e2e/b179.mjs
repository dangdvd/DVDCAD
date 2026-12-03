// Đợt 179 (nhánh B): xuất bản / hệ thống còn lại của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web179B: qrCode179 / qrTemplate179, revision179,
// concrete179, compare179). Gọi từ run.mjs (--b179 <thư mục B_files>): b179Tests(ctx).
//   DVDMAQR (TatCa / Mau / Xoa, chỗ đặt = lõi, XDATA QR127), DVDSUADOI (TrangThai / LichSu / BangSuaDoi / XoaMay; NOD SHEETREV127 + DVDRebar_REV127 như AutoCAD),
//   DVDTKBETONG, DVDSOSANHTK (bảng ↔ thép hiện tại, hai bảng, Excel), ribbon + DVDCHUACOWEB.
//   B179_acad.dwg (bài AutoCAD 'Đợt 179 B'): 3 khung có trạng thái / lịch sử / bảng theo dõi sửa đổi / mã QR → DVDCAD đọc đúng (B179_acad.json), TrangThai PhatHanh +
//   BangSuaDoi + DVDMAQR, lưu DWG (handle khung / bảng / mã đổi theo tệp mới) → B179_dvdcad1.dwg cho bài AutoCAD đọc lại.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__bB) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  window.__bdl = []; { const d0 = DVDCAD.download; DVDCAD.download = (name, data, mime) => { window.__bdl.push({ name, mime, size: data && (data.length || data.size) || 0 }); }; }
  const B = () => window.__dvdrebarBridge, X = () => window.__dvdrebarB179, L = () => window.__dvdrebarL178;
  window.__bB = {
    last() { return X().state.last; }, call(m, p) { return B().call(m, p || {}); }, undoN() { return editUndoStack.length; },
    log(n = 8) { return (window.__clog || []).slice(-n).join(' ¶ '); },
    async screenOn(e) { const V = e.vertices || [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]; let best = null;
      for (let i = 1; i < V.length; i++) { const L = Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); if (!best || L > best.L) best = { a: V[i - 1], b: V[i], L }; }
      const m = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }; __e.zoomTo(m.x - 1500, m.y - 1500, m.x + 1500, m.y + 1500); await __e.w(100);
      for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) { const q = { x: best.a.x + (best.b.x - best.a.x) * f, y: best.a.y + (best.b.y - best.a.y) * f }; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === e) return __e.scr(q.x, q.y); }
      return __e.scr(m.x, m.y); },
    kv(e) { const x = DVDCAD.xdata.get(e, 'DVDRebar') || []; const o = {}; for (let i = 0; i + 1 < x.length; i += 2) if (x[i][0] === 1000) o[String(x[i][1]).toUpperCase()] = x[i + 1][1]; return o; },
    objs(type) { const m = new Map(); for (const e of modelEntities) { if (!e || !e.grp) continue; const k = this.kv(e); if (k.TYPE !== type) continue; if (!m.has(e.grp)) m.set(e.grp, { grp: e.grp, bm: e.bm, kv: k, parts: [] }); m.get(e.grp).parts.push(e); } return [...m.values()]; },
    frames() { return L().frames(null); }, att(f, t) { return f.att[t] ? String(f.att[t].text) : null; },
    store() { return X().store(); },
    async dlg(re, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(__e.dlgText())) return true; await __e.w(80); } return false; },
    async waitPrompt(re, ms = 30000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (DVDAcad.busy() && re.test((window.__prompt || '') + ' ' + DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) return true; await __e.w(60); } return false; },
    async done(ms = 60000) { await __e.w(120); await __e.idle(ms); await B().idle(); await __e.w(150); },
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 60000) await __e.w(40); await __e.w(80); } await this.done(120000); return 1; },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    async frames4() { DVDCmd.run('DVDKHUNGTEN'); if (!(await this.dlg(/DVDKHUNGTEN/))) return 'không thấy hộp';
      const set = (k, v) => { const el = document.querySelector('.overlay [data-n="' + k + '"]'); if (el) el.value = String(v); };
      set('paper', 'A3'); set('frameStyle', 'Ngang 180×45'); set('count', 3); set('columns', 3); set('scale', 25); await __e.clickOk('Dàn');
      if (!(await this.waitPrompt(/góc trên trái khung đầu tiên/))) return 'không hỏi điểm'; DVDCmd.run('0,0'); await this.done(); return 'ok'; }
  }; return 1; })()`;

export async function b179Tests({ step, ev, waitFor, click, sleep, saveText, getBig, DIR }) {
    await ev(PAGE);
    const stepB = (n, f) => step("B179", n, async () => { let r; try { r = await f(); } catch (err) { r = { ok: false, detail: "lỗi: " + (err && err.message || err) }; } if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    const accFile = DIR ? join(DIR, "B179_acad.json") : null;
    const acc = accFile && existsSync(accFile) ? JSON.parse(readFileSync(accFile, "utf8")) : null;
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); return 1; })()");

    await stepB("ribbon: Thống Kê ▾ có Bê tông, cốp pha + So sánh thống kê; Dàn Trang ▾ có Sửa đổi bản vẽ + Mã QR bản vẽ; 4 lệnh có thật; DVDCHUACOWEB không còn Sửa đổi / Mã QR / Bê tông / cốp pha", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const pub = T.panels.find(p => p.id === 'dvdr-publish');
          const tk = (pub.items.find(x => x.cmd === 'DVDTHONGKE').menu || []).filter(Array.isArray).map(x => x[0]), dt = (pub.items.find(x => x.cmd === 'DVDDANTRANG').menu || []).filter(Array.isArray).map(x => x[0]);
          const cmds = ['DVDMAQR', 'DVDSUADOI', 'DVDTKBETONG', 'DVDSOSANHTK', 'DVDDOICHUANLOP', 'DVDCOPYLAYER'].filter(c => DVDCmd.commands.some(x => x.k.includes(c)));
          const cd = (T.panels.find(p => p.id === 'dvdr-system').items.find(x => x.cmd === 'DVDCAIDAT').menu || []).filter(Array.isArray).map(x => x[0]);
          window.__dvdrebarB179.prune(); DVDCmd.run('DVDCHUACOWEB'); const txt = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove();
          return { tk, dt, cd, cmds, still: ['Sửa đổi,', 'Mã QR', 'Bê tông / cốp pha', 'So sánh / sửa', 'Template, Lớp', ', Lớp;'].filter(s => txt.includes(s)), rest: txt.includes('Sửa / chuyển bảng') }; })()`);
        return { ok: r.tk.includes("DVDTKBETONG") && r.tk.includes("DVDSOSANHTK") && r.dt.includes("DVDSUADOI") && r.dt.includes("DVDMAQR") && r.cd.includes("DVDCOPYLAYER") && r.cd.includes("DVDDOICHUANLOP") && r.cmds.length === 6 && r.still.length === 0 && r.rest, detail: JSON.stringify(r) };
    });

    await stepB("DVDMAQR (mẫu trống → hỏi, lưu vào Cài đặt) TatCa trên 3 khung A3 1:25: khối mã mang XDATA QR127 (TEXT = mẫu điền SOBV, VER / MASK / LOOPS, OWNER chưa có handle → bỏ như AutoCAD), ô đen = lõi, chỗ đặt = lõi (bên trái khung tên, tỉ lệ khung); mục lục SHEETREV127 có Qr; một U gỡ, REDO lại; chạy lại thay tại chỗ", async () => {
        const fr = await ev("__bB.frames4()", 180000);
        const r = await ev(`(async () => { await __bB.call('qrTemplate179', { template: '' }); const u0 = __bB.undoN();
          const g0 = await __bB.call('qrCode179', {}); let tpl0 = g0.template;
          await __bB.run('DVDMAQR', 'https://drive.congty.vn/{SOBV}.pdf', 'TatCa'); const g1 = await __bB.call('qrCode179', {});
          const Q = __bB.objs('QR127'), F = __bB.frames(); const du = __bB.undoN() - u0;
          const chk = []; for (const f of F) { const q = Q.find(x => x.kv.TEXT === 'https://drive.congty.vn/' + __bB.att(f, 'SOBV') + '.pdf'); if (!q) { chk.push('thiếu ' + __bB.att(f, 'SOBV')); continue; }
            const c = await __bB.call('qrCode179', { template: g1.template, attrs: { SOBV: __bB.att(f, 'SOBV') }, frame: f.name }); const sc = f.scale;
            const ex = f.bm.e + c.spot[0] * sc, ey = f.bm.f + c.spot[1] * sc; const h = q.parts.find(e => e.type === 'HATCH');
            if (Math.abs(q.bm.e - ex) > 1e-6 || Math.abs(q.bm.f - ey) > 1e-6 || Math.abs(q.bm.a - sc) > 1e-9) chk.push('chỗ ' + q.bm.e + ',' + q.bm.f + ' ≠ ' + ex + ',' + ey);
            if (!h || h.loops.length !== c.count || +q.kv.LOOPS !== c.count || +q.kv.VER !== c.version) chk.push('ô ' + (h && h.loops.length) + ' / ' + c.count); }
          const st = __bB.store(); undoEdit(); await __e.w(200); const afterU = __bB.objs('QR127').length, stU = __bB.store(); redoEdit(); await __e.w(200);
          await __bB.run('DVDMAQR', 'TatCa'); const Q2 = __bB.objs('QR127');
          return { tpl0, tpl: g1.template, n: Q.length, frames: F.length, chk, du, owner: Q.map(q => q.kv.OWNER || '').join(','), qrRefs: (st.match(/Qr="~/g) || []).length, afterU, stU: stU.length, afterRedo: __bB.objs('QR127').length, rerun: Q2.length, last: __bB.last() }; })()`, 240000);
        return { ok: fr === "ok" && r.tpl0 === "" && r.tpl === "https://drive.congty.vn/{SOBV}.pdf" && r.n === 3 && r.frames === 3 && r.chk.length === 0 && r.du === 1 && r.qrRefs === 3 && r.afterU === 0 && r.afterRedo === 3 && r.rerun === 3, detail: fr + " · " + JSON.stringify(r) };
    });

    await stepB("DVDSUADOI › TrangThai TatCa PhatHanh: 3 tờ 'Đã phát hành', mục lục Status=3 + mỗi tờ một dòng lịch sử 'Phát hành' (NOD DVDRebar_REV127 › tờ › dòng); U trả lại; LichSu: hộp lịch sử (thêm ghi chú) → dòng 'Ghi chú'; BangSuaDoi TatCa: khối REVTABLE trên mỗi tờ (chỗ = lõi, trên khung tên, rộng 180 mm giấy)", async () => {
        const r = await ev(`(async () => { const u0 = __bB.undoN(); await __bB.run('DVDSUADOI', 'TrangThai', 'TatCa', 'PhatHanh'); const L1 = __bB.last(); const st1 = __bB.store();
          const ents = window.__dvdrebarB179.entries(window.__dvdrebarL178.frames(null).map(f => window.__dvdrebarB179.refOf(f.parts)));
          const nEnt = Object.values(ents).map(a => a.length), issue = Object.values(ents).every(a => a.some(x => /Kind="Phát hành"/.test(x))); const du = __bB.undoN() - u0;
          undoEdit(); await __e.w(200); const stU = __bB.store(); redoEdit(); await __e.w(200);
          DVDCmd.run('DVDSUADOI'); await __e.w(200); DVDCmd.run('LichSu'); await __e.w(200); DVDCmd.run('TatCa'); const okd = await __bB.dlg(/Lịch sử sửa đổi/); const inp = document.querySelector('.overlay [data-n="0"]'); if (inp) inp.value = 'Ghi chú web e2e';
          await __e.clickOk('Ghi'); await __bB.done(); const L2 = __bB.last(); const ents2 = window.__dvdrebarB179.entries(window.__dvdrebarL178.frames(null).map(f => window.__dvdrebarB179.refOf(f.parts)));
          const note = Object.values(ents2).some(a => a.some(x => /Ghi chú web e2e/.test(x)));
          await __bB.run('DVDSUADOI', 'BangSuaDoi', 'TatCa'); const T = __bB.objs('REVTABLE'); const st3 = __bB.store(); const F = __bB.frames();
          const w = T.map(t => { let x0 = Infinity, x1 = -Infinity; for (const e of t.parts) { try { const b = entBBox(e); x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); } catch (_) { } } return Math.round((x1 - x0) / 25); });
          const pos = T.map(t => { const f = F.find(f => t.bm.e > f.box.x0 && t.bm.e < f.box.x1); return f ? Math.round((t.bm.e - f.bm.e) / 25) + ',' + Math.round((t.bm.f - f.bm.f) / 25) : '?'; });
          return { changed: L1.changed, s3: (st1.match(/Status="3"/g) || []).length, nEnt, issue, du, stU: (stU.match(/Status="3"/g) || []).length, okd, l2: L2, note, tables: T.length, tableRefs: (st3.match(/Table="~/g) || []).length, w, pos, msg: __bB.log(2) }; })()`, 300000);
        return { ok: r.changed === 3 && r.s3 === 3 && r.nEnt.join() === "1,1,1" && r.issue && r.du === 1 && r.stU === 0 && r.okd && r.l2.changed === 1 && r.note && r.tables === 3 && r.tableRefs === 3 && r.w.every(x => x === 180) && r.pos.every(p => p === "410,55"), detail: JSON.stringify(r) };
    });

    await stepB("DVDSUADOI › XoaMay TatCa: xóa đối tượng đám mây (XDATA REVCLOUD) — bản vẽ không có: 0; lịch sử giữ nguyên", async () => {
        const r = await ev(`(async () => { const ln = { type: 'LINE', x1: 0, y1: -500, x2: 900, y2: -500 }; DVDAcad.newProps(ln); const st0 = __bB.store(); DVDAcad.commit({ add: [ln] }, 'thử');
          DVDCAD.xdata.set(ln, 'DVDRebar', [[1000, 'TYPE'], [1000, 'REVCLOUD'], [1000, 'MEMBER'], [1000, 'beam|D1']]); await __e.w(100);
          await __bB.run('DVDSUADOI', 'XoaMay', 'TatCa'); const L = __bB.last(); return { removed: L.removed, left: __bB.objs('REVCLOUD').length + modelEntities.filter(e => __bB.kv(e).TYPE === 'REVCLOUD').length, same: __bB.store() === st0 }; })()`, 120000);
        return { ok: r.removed === 1 && r.left === 0 && r.same, detail: JSON.stringify(r) };
    });

    await stepB("DVDTKBETONG: D1 + C1 vẽ → bảng KHỐI LƯỢNG BÊ TÔNG, CỐP PHA (concrete179 — ConcreteNet / Formwork lõi): bê tông > 0, cốp pha > 0, chữ TỔNG CỘNG trên bản vẽ; một U gỡ", async () => {
        const a = await ev("__bB.draw('DVDVEDAM', '0,-40000')", 200000), b = await ev("__bB.draw('DVDVECOT', '40000,-40000')", 200000);
        const r = await ev(`(async () => { const n0 = modelEntities.length, u0 = __bB.undoN(); DVDCmd.run('DVDTKBETONG'); const okd = await __e.clickOk('Vẽ', 120000);
          if (!(await __bB.waitPrompt(/bảng khối lượng bê tông/))) return { okd, err: 'không hỏi điểm' }; DVDCmd.run('0,-80000'); await __bB.done(); const L = __bB.last();
          const tx = modelEntities.slice(n0).filter(e => e.type === 'TEXT').map(e => e.text); const du = __bB.undoN() - u0; undoEdit(); await __e.w(200); const back = modelEntities.length === n0; redoEdit();
          return { okd, last: L, total: tx.some(t => /TỔNG CỘNG/.test(t)), title: tx.some(t => /BÊ TÔNG/.test(t)), du, back }; })()`, 240000);
        return { ok: a === "ok" && b === "ok" && r.okd && r.last && r.last.rows >= 2 && r.last.concrete > 0 && r.last.formwork > 0 && r.total && r.title && r.du === 1 && r.back, detail: a + " / " + b + " · " + JSON.stringify(r) };
    });

    await stepB("DVDSOSANHTK: bảng DVDTKCK (TatCa) ↔ thép hiện tại (Enter) → không đổi; hai bảng cùng số liệu → không đổi; Xuất Excel (.xlsx) + CSV từ hộp kết quả", async () => {
        const prep = await ev(`(async () => { for (const at of ['0,-120000', '30000,-120000']) { DVDCmd.run('DVDTKCK'); await __e.w(200); DVDCmd.run('TatCa'); await __e.clickOk('Vẽ', 120000); if (!(await __bB.waitPrompt(/góc trên trái/))) return { err: 'DVDTKCK ' + at }; DVDCmd.run(at); await __bB.done(); }
          window.__btabs = [...new Set(modelEntities.filter(e => e.grp && /^DVDR_TK_/.test(String(e.bm && e.bm.name || ''))).map(e => e.grp))]; return { tabs: window.__btabs.length }; })()`, 300000);
        const pickTab = async i => { const s = await ev(`(async () => { const e = modelEntities.find(x => x.grp === window.__btabs[${i}] && (x.type === 'LINE' || (x.type === 'POLYLINE' && (x.vertices || []).length > 1))); return e ? await __bB.screenOn(e) : null; })()`); if (s) { await click(s); await sleep(350); } return !!s; };
        const res = {};
        await ev("(async () => { for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDCmd.run('DVDSOSANHTK'); await __bB.waitPrompt(/bảng thống kê cũ/); return 1; })()", 60000);
        res.p1 = await pickTab(0);
        res.a = await ev(`(async () => { DVDCmd.run(''); await __bB.waitPrompt(/bảng thống kê mới/); DVDCmd.run(''); const okd = await __bB.dlg(/So sánh bảng thống kê/); const L = Object.assign({}, __bB.last());
          window.__bdl.length = 0; const xb = document.querySelector('.overlay [data-act="xlsx"]'); if (xb) xb.click(); await __bB.done(); return { okd, L, dl: window.__bdl.map(x => x.name + ':' + x.size) }; })()`, 180000);
        await ev("(async () => { for (const o of document.querySelectorAll('.overlay')) o.remove(); await __bB.done(); DVDCmd.run('DVDSOSANHTK'); await __bB.waitPrompt(/bảng thống kê cũ/); return 1; })()", 60000);
        res.p2 = await pickTab(0);
        await ev("(async () => { DVDCmd.run(''); await __bB.waitPrompt(/bảng thống kê mới/); return 1; })()", 60000);
        res.p3 = await pickTab(1);
        res.b = await ev(`(async () => { DVDCmd.run(''); const okd = await __bB.dlg(/So sánh bảng thống kê/); const L = Object.assign({}, __bB.last());
          window.__bdl.length = 0; const cb = document.querySelector('.overlay [data-act="csv"]'); if (cb) cb.click(); await __bB.done(); return { okd, L, dl: window.__bdl.map(x => x.name + ':' + x.size) }; })()`, 180000);
        const same = x => x && x.added === 0 && x.removed === 0 && x.changed === 0;
        return { ok: !prep.err && prep.tabs >= 2 && res.p1 && res.p2 && res.p3 && res.a.okd && res.b.okd && same(res.a.L) && same(res.b.L) && res.a.L.tables === 1 && res.b.L.tables === 1
                 && res.a.dl.some(n => /_SoSanhThongKe\.xlsx:\d{4,}/.test(n)) && res.b.dl.some(n => /_SoSanhThongKe\.csv:\d+/.test(n)), detail: JSON.stringify({ prep, res }) };
    });
    await stepB("DVDDOICHUANLOP TiengAnh (D1 đã vẽ): lớp DVD Rebar của Cài đặt đổi tên / gộp sang S-… theo kế hoạch lõi (layerStd179 = Company130Layers.Plan), không còn lớp nguồn; Cài đặt giữ (Khong); đổi về CaiDat trả lại tên cũ", async () => {
        const r = await ev(`(async () => { await __e.fresh(); return 1; })()`, 60000);
        const d = await ev("__bB.draw('DVDVEDAM', '0,0')", 200000);
        const r2 = await ev(`(async () => { const L0 = DVDAcad.layerNames(); const plan = await __bB.call('layerStd179', { std: 'TiengAnh', layers: L0, answers: {} });
          const used0 = [...new Set(modelEntities.map(e => e.layer))].sort();
          await __bB.run('DVDDOICHUANLOP', 'TiengAnh', 'Khong'); const L1 = DVDAcad.layerNames(); const used1 = [...new Set(modelEntities.map(e => e.layer))].sort(); const last = Object.assign({}, __bB.last());
          const g = await __bB.call('settingsGet');
          DVDCmd.run('DVDDOICHUANLOP'); await __e.w(150); DVDCmd.run('CaiDat'); let asked = 0; for (let i = 0; i < 80; i++) { if (!(await __bB.waitPrompt(/không phải lớp DVD Rebar/, 4000))) break; DVDCmd.run('Co'); asked++; await __e.w(60); } await __bB.done(); const used2 = [...new Set(modelEntities.map(e => e.layer))].sort();
          return { asked, steps: plan.steps.length, pend: plan.pending.length, from: plan.steps.map(s => s.from), to: plan.steps.map(s => s.to), used0, used1, used2, last, keepSettings: !/S-REBR/.test(g.xml || ''),
            gone: plan.steps.filter(s => s.full).map(s => s.from).filter(n => used1.includes(n)), emptyLeft: plan.steps.filter(s => s.full).map(s => s.from).filter(n => L1.includes(n)).length }; })()`, 240000);
        const usedTo = new Set(r2.to || []);
        return { ok: d === "ok" && r2.steps > 0 && r2.pend === 0 && r2.gone.length === 0 && r2.used1.every(n => !(r2.from || []).includes(n)) && r2.used1.some(n => /^S-/.test(n)) && r2.keepSettings
                 && JSON.stringify(r2.used2) === JSON.stringify(r2.used0) && r2.last.steps === r2.steps, detail: JSON.stringify({ d, asked: r2.asked, steps: r2.steps, pend: r2.pend, gone: r2.gone, emptyLeft: r2.emptyLeft, used0: r2.used0, used1: r2.used1, used2: r2.used2, last: r2.last, keep: r2.keepSettings }) };
    });

    await stepB("DVDCOPYLAYER: tệp DXF có lớp LOP_A (đỏ), LOP_B (xanh lá, DASHED, 0.35) → chọn cả hai, GhiDe → hai lớp mới đúng màu / kiểu nét / nét in; chạy lại BoQua → bỏ qua 2", async () => {
        const r = await ev(`(async () => { const dxf = '0\\nSECTION\\n2\\nTABLES\\n0\\nTABLE\\n2\\nLAYER\\n0\\nLAYER\\n2\\nLOP_A\\n62\\n1\\n6\\nCONTINUOUS\\n0\\nLAYER\\n2\\nLOP_B\\n62\\n3\\n6\\nDASHED\\n370\\n35\\n0\\nENDTAB\\n0\\nENDSEC\\n0\\nEOF\\n';
          const S = window.__dvdrebarB179.state; S.pickFile = () => new File([dxf], 'lop.dxf'); S.pickLayers = names => names;
          await __bB.run('DVDCOPYLAYER', 'GhiDe'); const a = Object.assign({}, __bB.last()); const ok = ['LOP_A', 'LOP_B'].every(n => DVDAcad.layerNames().includes(n));
          const info = { ha: DVDAcad.layerHex('LOP_A'), hb: DVDAcad.layerHex('LOP_B'), lt: DVDAcad.layerLT('LOP_B'), lw: DVDAcad.layerLW('LOP_B') };
          await __bB.run('DVDCOPYLAYER', 'BoQua'); const b = Object.assign({}, __bB.last()); S.pickFile = null; S.pickLayers = null; return { a, b, ok, info }; })()`, 120000);
        return { ok: r.ok && r.a.made === 2 && r.b.skip === 2 && /^#ff0000$/i.test(r.info.ha) && /^#00ff00$/i.test(r.info.hb) && r.info.lt === "DASHED" && Math.abs(r.info.lw - 0.35) < 1e-9, detail: JSON.stringify(r) };
    });
    const acadDwg = DIR ? join(DIR, "B179_acad.dwg") : null;
    if (acadDwg && existsSync(acadDwg)) await stepB("mở B179_acad.dwg (AutoCAD): DVDSUADOI đọc mục lục / lịch sử / bảng / mã QR của AutoCAD (= B179_acad.json) → TrangThai TatCa PhatHanh + BangSuaDoi + DVDMAQR TatCa → lưu DWG 2018 → mở lại: khoá tờ / bảng / mã = handle của tệp mới, lịch sử đủ; ghi B179_dvdcad1.dwg", async () => {
        await ev("window.__b179a = " + JSON.stringify(readFileSync(acadDwg).toString("base64")) + "; 1");
        const r = await ev(`(async () => { await __e.fresh(); await __e.openDwg(__e.unb64(window.__b179a), 'B179_acad.dwg'); { const t0 = Date.now(); while (!(DVDCAD.namedObjects && DVDCAD.namedObjects().some(n => n.name === 'DVDRebar_REV127')) && Date.now() - t0 < 15000) await __e.w(150); } await __e.w(1200); await __e.idle(30000);
          for (const o of document.querySelectorAll('.overlay')) o.remove(); try { DVDAcad.cancel && DVDAcad.cancel(true); } catch (_) { } await __e.w(200);
          const X = window.__dvdrebarB179, F = __bB.frames(); const sheets = F.map(f => ({ key: X.refOf(f.parts), name: f.name, attrs: Object.fromEntries(Object.entries(f.att).map(([k, e]) => [k, String(e.text || '')])) }));
          const L = await __bB.call('revision179', { op: 'list', store: X.store(), entries: X.entries(sheets.map(s => s.key)), sheets });
          const read = L.sheets.map(s => ({ number: s.number, status: s.status, history: s.history.length, table: !!s.table && X.partsOf(s.table).length > 0, qr: s.qr ? (X.partsOf(s.qr).length ? __bB.kv(X.partsOf(s.qr)[0]).TEXT : '?') : null }));
          await __bB.run('DVDSUADOI', 'TrangThai', 'TatCa', 'PhatHanh'); await __bB.run('DVDSUADOI', 'BangSuaDoi', 'TatCa'); await __bB.run('DVDMAQR', 'TatCa');
          const u8 = __e.dwg('R2018'); window.__b179 = __e.b64(u8); await __e.openDwg(u8, 'B179_dvdcad1.dwg'); await __e.w(1000); await __e.idle(30000);
          for (const o of document.querySelectorAll('.overlay')) o.remove(); try { DVDAcad.cancel && DVDAcad.cancel(true); } catch (_) { } await __e.w(200);
          const F2 = __bB.frames(), st2 = X.store(); const keys2 = F2.map(f => X.refOf(f.parts));
          const sheets2 = F2.map((f, i) => ({ key: keys2[i], name: f.name, attrs: Object.fromEntries(Object.entries(f.att).map(([k, e]) => [k, String(e.text || '')])) }));
          const L2 = await __bB.call('revision179', { op: 'list', store: st2, entries: X.entries(keys2), sheets: sheets2 });
          const after = L2.sheets.map(s => ({ number: s.number, status: s.status, history: s.history.length, table: !!s.table && X.partsOf(s.table).length > 0 && !/^~/.test(s.table), qr: !!s.qr && X.partsOf(s.qr).length > 0 && !/^~/.test(s.qr) }));
          return { read, after, tilde: /"~/.test(st2), keys2, dict: (DVDCAD.dictionary('DVDRebar_REV127') || []).map(n => n.name) }; })()`, 300000);
        const b64 = await getBig("window.__b179");
        let file = "";
        if (DIR) { file = join(DIR, "B179_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); }
        const byNo = (L, n) => (L || []).find(s => s.number === n) || {};
        const okRead = !acc || acc.sheets.every(a => { const s = byNo(r.read, a.number); return s.status === a.status && s.history === a.history && s.table === a.table && (a.qr ? s.qr === a.qr : !s.qr); });
        const okAfter = r.after.length === 3 && r.after.every(s => s.status === 3 && s.table && s.qr && s.history >= 1) && !r.tilde && r.dict.every(k => r.keys2.map(x => x.toUpperCase()).includes(String(k).toUpperCase()));
        return { ok: okRead && okAfter, detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });
    else await step("B179", "mở B179_acad.dwg (AutoCAD) — chưa có tệp (chạy bài AutoCAD 'Đợt 179 B' trước, thư mục --b179)", async () => ({ ok: true, detail: acadDwg || "không có --b179" }));
}
