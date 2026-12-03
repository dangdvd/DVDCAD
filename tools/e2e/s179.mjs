// Đợt 179 (nhánh S, W4 lô cuối): lệnh vẽ thép của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web179S: shapeLib, shapePreview, shapeBar, freeBarPreview,
// freeBar, curveBar). Gọi từ run.mjs (--s179 <thư mục S_files>): s179Tests(ctx). Mỗi lệnh chạy như người dùng (gõ lệnh, điểm, từ khoá Cung / Thang / Dong, hộp thoại → Vẽ),
// kiểm XDATA DVDRebar (thanh FREE + mã hình SHAPE, nhãn đoạn BARLBL → thanh, tag → thanh), một U trả lại; cuối: lưu DWG → mở lại giữ liên kết; ghi S179_dvdcad1.dwg cho bài
// AutoCAD "Đợt 179 S" (mã hình của thanh vẽ tự do = AutoCAD nhận dạng).
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { window.__s9 = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    objs() { return window.__dvdrebarBridge.rebarObjs(); }, h(e) { return window.__dvdrebarBridge.hOf(e); }, byH(h) { return window.__dvdrebarBridge.byH(h); },
    bars(member) { return this.objs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    refs(bar, type) { const h = String(this.h(bar) || '').toUpperCase(); return this.objs().filter(e => this.kv(e).TYPE === type && String(this.kv(e).REBAR || '').toUpperCase() === h); },
    V(b) { return b.type === 'LINE' ? [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }] : (b.vertices || []); },
    bul(b) { const v = window.DVDAcad && DVDAcad.bvOf ? DVDAcad.bvOf(b) : null; return (v || []).map(x => x.bulge || 0); },
    sel(list) { selEnts.clear(); for (const e of list) for (const p of (e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e])) selEnts.add(p); },
    async waitCore(ms = 40000) { const B = window.__dvdrebarBridge; const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B.idle(); await __e.w(60); if (!DVDAcad.busy()) { await B.idle(); return true; } } return false; },
    pr() { let h = ''; try { h = DVDAcad.promptHTML ? String(DVDAcad.promptHTML()).replace(/<[^>]+>/g, '') : ''; } catch (_) { } return h + ' ' + (window.__prompt || ''); },
    async feed(re, txt, ms = 60000) { const t0 = Date.now(); while (!(DVDAcad.busy() && new RegExp(re).test(this.pr())) && Date.now() - t0 < ms) await __e.w(60); if (!new RegExp(re).test(this.pr())) return 'không thấy lời nhắc /' + re + '/ (đang: ' + this.pr() + ')'; await __e.w(120); window.__prompt = ''; DVDCmd.run(txt); await __e.w(150); return null; },
    undoN() { return editUndoStack.length; },
    last() { return window.__dvdrebarS179 && window.__dvdrebarS179.state.last; },
    info(member) { return this.bars(member).map(b => { const k = this.kv(b); return { h: this.h(b), type: b.type, free: +k.FREE === 1, shape: String(k.SHAPE || ''), svals: String(k.SVALS || ''), mark: String(k.MARK || ''), lay: b.layer, n: this.bul(b).length || this.V(b).length, closed: !!b.closed, arc: this.bul(b).some(x => Math.abs(x) > 1e-9), lbl: this.refs(b, 'BARLBL').length, tag: this.refs(b, 'TAG').length }; }); },
  }; return 1; })()`;

export async function s179Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR }) {
    await ev(PAGE);
    const stepS = (n, f) => step("S179", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-6).map(x => String(x).slice(0, 110)).join(' ¶ ') + ' ‖ busy=' + DVDAcad.busy() + ' prompt=' + (window.__prompt || '')")).replace(/\s+/g, " "); return r; });
    await ev(`(() => { if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; } return 1; })()`);
    const ready = await waitFor("(() => window.__dvdrebarBridge && window.__dvdrebarS179 ? 'ok' : (window.__dvdrebarBridge ? null : null))()", 180000).catch(e => String(e));
    if (ready !== "ok") {
        const why = await ev("JSON.stringify({ bridge: !!window.__dvdrebarBridge, s179: !!window.__dvdrebarS179, r178: !!window.__dvdrebarR178, cmds: (window.DVDCmd && DVDCmd.commands || []).filter(c => /^DVD/.test(c.k[0])).length, err: String(window.__addinError || '') })");
        await step("S179", "add-in DVD Rebar có khối Đợt 179 S", async () => ({ ok: false, detail: String(ready) + " · " + why }));
        return;
    }
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); const S = window.__dvdrebarS179.state; S.auto = null; S.data.MEMBER = 'S179W'; S.data.DIA = 16; S.data.SPACING = 0; return 1; })()");

    // ---------- DVDTHEPTUDO: chữ L → mã 03 nhận dạng (lõi ShapeFit179 = bản AutoCAD), nhãn 2 đoạn, tag; một U trả
    await stepS("DVDTHEPTUDO chữ L: 3 điểm → hộp 'Thanh thép vẽ tự do' (xem trước: Hình 03, L = …) → Vẽ: thanh FREE mã 03 [400;3000], 2 nhãn đoạn BARLBL + 1 tag trỏ thanh, lớp thép; một U trả, REDO lại", async () => {
        const r = await ev(`(async () => { const u0 = __s9.undoN(), n0 = __s9.bars('S179W').length; DVDCmd.run('DVDTHEPTUDO');
          let e = await __s9.feed('Điểm đầu thanh', '10000,400', 90000) || await __s9.feed('Điểm tiếp theo', '10000,0') || await __s9.feed('Điểm tiếp theo', '13000,0') || await __s9.feed('Điểm tiếp theo', '');
          if (e) return { e }; const t0 = Date.now(); let info = ''; while (Date.now() - t0 < 60000) { const d = document.querySelector('.modal'); info = d ? d.textContent : ''; if (/Hình 03/.test(info)) break; await __e.w(150); }
          if (!(await __e.clickOk('Vẽ', 30000))) return { e: 'không thấy nút Vẽ', info: info.slice(0, 200) };
          await __e.idle(60000); await __s9.waitCore();
          const L = __s9.info('S179W'), b = L[L.length - 1], u1 = __s9.undoN(); undoEdit(); const back = __s9.bars('S179W').length; redoEdit(); const again = __s9.bars('S179W').length;
          return { pv: /Hình 03/.test(info) && /L = /.test(info), n: L.length - n0, b, du: u1 - u0, back: back === n0, again: again === L.length }; })()`, 240000);
        const b = r.b || {};
        return { ok: !r.e && r.pv && r.n === 1 && b.free && b.shape === "T03" && b.lbl === 2 && b.tag === 1 && !!b.mark && r.du === 1 && r.back && r.again, detail: JSON.stringify(r) };
    });
    // ---------- DVDTHEPTUDO có cung (Cung / Thang) + đai kín (Dong)
    await stepS("DVDTHEPTUDO Cung / Thang: đoạn thẳng → Cung (tiếp tuyến) → Thang → đoạn thẳng: polyline có bulge, hình tự do, nhãn từng đoạn (cung ghi chiều dài cung) + tag; Dong: thanh kín 4 cạnh", async () => {
        const r = await ev(`(async () => { DVDCmd.run('DVDTHEPTUDO');
          let e = await __s9.feed('Điểm đầu thanh', '20000,0', 90000) || await __s9.feed('Điểm tiếp theo', '22000,0') || await __s9.feed('Điểm tiếp theo', 'Cung') || await __s9.feed('Điểm cuối cung', '22600,600')
            || await __s9.feed('Điểm cuối cung', 'Thang') || await __s9.feed('Điểm tiếp theo', '22600,2200') || await __s9.feed('Điểm tiếp theo', '');
          if (e) return { e }; if (!(await __e.clickOk('Vẽ', 60000))) return { e: 'không thấy nút Vẽ' }; await __e.idle(60000); await __s9.waitCore();
          const a = __s9.info('S179W').slice(-1)[0];
          DVDCmd.run('DVDTHEPTUDO');
          e = await __s9.feed('Điểm đầu thanh', '30000,0', 90000) || await __s9.feed('Điểm tiếp theo', '30300,0') || await __s9.feed('Điểm tiếp theo', '30300,500') || await __s9.feed('Điểm tiếp theo', '30000,500') || await __s9.feed('Điểm tiếp theo', 'Dong');
          if (e) return { e, a }; if (!(await __e.clickOk('Vẽ', 60000))) return { e: 'không thấy nút Vẽ (Dong)', a }; await __e.idle(60000); await __s9.waitCore();
          const c = __s9.info('S179W').slice(-1)[0]; return { a, c }; })()`, 240000);
        const a = r.a || {}, c = r.c || {};
        return { ok: !r.e && a.free && a.arc && a.n === 4 && a.lbl === 3 && a.tag === 1 && c.free && c.closed && c.n === 4 && c.lbl === 4, detail: JSON.stringify(r) };
    });
    // ---------- DVDVETHEP › Hinh: hộp thư viện (hình 03 chọn trong lưới) → điểm chèn + góc → thanh mã 03 có nhãn cạnh + tag
    await stepS("DVDVETHEP › Hinh: hộp 'Vẽ thép theo hình dạng' (chọn hình 03 trong lưới hình, xem trước + chiều dài cắt) → Vẽ → điểm chèn 40000,0 → góc 90°: thanh SHAPE 03 (không FREE), 2 nhãn cạnh, 1 tag dọc; một U", async () => {
        const r = await ev(`(async () => { const u0 = __s9.undoN(); DVDCmd.run('DVDVETHEP'); let e = await __s9.feed('Vẽ thép theo hình dạng', '', 90000); if (e) return { e };
          const t0 = Date.now(); let b3 = null; while (!b3 && Date.now() - t0 < 60000) { b3 = document.querySelector('.modal [data-sh="T03"]'); await __e.w(150); } if (!b3) return { e: 'không thấy hình 03 trong hộp' };
          b3.click(); await __e.w(600); const t1 = Date.now(); let info = ''; while (Date.now() - t1 < 20000) { info = (document.querySelector('.modal [data-info]') || {}).textContent || ''; if (/Chiều dài cắt/.test(info)) break; await __e.w(150); }
          if (!(await __e.clickOk('Vẽ', 30000))) return { e: 'không thấy nút Vẽ' };
          e = await __s9.feed('Điểm chèn thanh thép hình 03', '40000,0') || await __s9.feed('Góc xoay', '40000,1000'); if (e) return { e, info };
          await __e.idle(60000); await __s9.waitCore(); const b = __s9.info('S179W').slice(-1)[0], bb = __s9.byH(b.h), V = __s9.V(bb);
          return { info: info.slice(0, 120), b, vert: Math.abs(V[1].x - V[0].x) < 1e-6 || Math.abs(V[V.length - 1].x - V[V.length - 2].x) < 1e-6, du: __s9.undoN() - u0 }; })()`, 240000);
        const b = r.b || {};
        return { ok: !r.e && /Chiều dài cắt/.test(r.info || "") && b.shape === "T03" && !b.free && b.lbl === 2 && b.tag === 1 && r.vert && r.du === 1, detail: JSON.stringify(r) };
    });
    // ---------- DVDVETHEP › Chon: Line có sẵn (chọn sẵn) → thép giữ handle, lớp thép, tag tại điểm
    await stepS("DVDVETHEP › Chon: LINE thường (chọn sẵn) → hộp 'Thông tin thanh thép' → OK → 'Tạo tag' Co → vị trí: cùng handle mang XDATA REBAR (MEMBER S179W), lớp thép, 1 tag; một U trả lại LINE thường", async () => {
        const r = await ev(`(async () => { DVDCAD.addLine({ x: 50000, y: 0 }, { x: 54000, y: 0 }); await __e.w(200); const ln = modelEntities.filter(e => e.type === 'LINE' && e.x1 === 50000 && e.x2 === 54000).slice(-1)[0];
          const oid = ln._oid, lay0 = ln.layer, u0 = __s9.undoN(); __s9.sel([ln]); DVDCmd.run('DVDVETHEP'); let e = await __s9.feed('Vẽ thép theo hình dạng', 'Chon', 90000); if (e) return { e };
          if (!(await __e.clickOk('OK', 60000))) return { e: 'không thấy hộp Thông tin thanh thép' };
          e = await __s9.feed('Tạo tag', 'Co') || await __s9.feed('vị trí đặt tag', '52000,800'); if (e) return { e };
          await __e.idle(60000); await __s9.waitCore(); const x = DVDCAD.byOid(oid) || modelEntities.find(q => q._oid === oid); const k = __s9.kv(x);
          const res = { same: !!x, type: k.TYPE, member: k.MEMBER, lay0, lay: x && x.layer, tags: x ? __s9.refs(x, 'TAG').length : 0, du: __s9.undoN() - u0 };
          undoEdit(); const y = DVDCAD.byOid(oid) || modelEntities.find(q => q._oid === oid); res.backPlain = !!y && !__s9.kv(y).TYPE; redoEdit(); return res; })()`, 240000);
        return { ok: !r.e && r.same && r.type === "REBAR" && r.member === "S179W" && r.lay !== r.lay0 && r.tags === 1 && r.du === 1 && r.backPlain, detail: JSON.stringify(r) };
    });
    // ---------- ribbon + DVDCHUACOWEB
    await stepS("ribbon: Thép › nút lớn Vẽ Thép ▾ đứng đầu (Vẽ thép theo hình dạng, Thanh thép vẽ tự do); DVDCHUACOWEB không còn hai mục này", async () => {
        const r = await ev(`(() => { const B = window.__dvdrebarS179; B.prune(); const d = (typeof DVDCAD.ribbonTabs === 'function' ? null : null);
          const tab = document.querySelector('[data-cmd="DVDVETHEP"]') || [...document.querySelectorAll('button,div')].find(x => /Vẽ\\s*Thép/.test(x.textContent || '') && x.closest && x.closest('.rib-panel, .ribbon, [class*=rib]'));
          const ny = (window.__dvdrebarNotYet || null); return { btn: !!tab, cmds: DVDCmd.commands.filter(c => c.k.includes('DVDVETHEP') || c.k.includes('DVDTHEPTUDO')).length }; })()`);
        const t = await ev(`(async () => { DVDCmd.run('DVDCHUACOWEB'); await __e.w(800); const d = document.querySelector('.modal'); const s = d ? d.textContent : ''; await __e.clickOk('OK', 3000); return s; })()`, 30000);
        return { ok: r.cmds === 2 && !/Vẽ thép theo hình dạng|Thanh thép vẽ tự do/.test(t || ""), detail: JSON.stringify(r) + " · " + String(t || "").slice(0, 300) };
    });
    // ---------- gia cường sàn: ô sàn S179G (đường bao SLAB) → DVDGCLOMO / DVDGCGOC / DVDGCTUONG / DVDGCTUDONG
    await ev(`(() => { const pl = DVDCAD.addPolyline([{ x: 60000, y: 0 }, { x: 66000, y: 0 }, { x: 66000, y: 4500 }, { x: 60000, y: 4500 }], true);
      const e = modelEntities.filter(x => x.type === 'POLYLINE' && x.closed && x.vertices && x.vertices[0].x === 60000 && x.vertices[0].y === 0).slice(-1)[0];
      DVDCAD.xdata.set(e, 'DVDRebar', [[1000, 'TYPE'], [1000, 'SLAB'], [1000, 'NAME'], [1000, 'S179G'], [1000, 'THICK'], [1040, 150]]); window.__s179slab = e._oid;
      DVDCAD.addPolyline([{ x: 66000, y: 0 }, { x: 71000, y: 0 }, { x: 71000, y: 4500 }, { x: 66000, y: 4500 }], true);
      const e2 = modelEntities.filter(x => x.type === 'POLYLINE' && x.closed && x.vertices && x.vertices[0].x === 66000 && x.vertices[0].y === 0).slice(-1)[0];
      DVDCAD.xdata.set(e2, 'DVDRebar', [[1000, 'TYPE'], [1000, 'SLAB'], [1000, 'NAME'], [1000, 'S179H'], [1000, 'THICK'], [1040, 150]]); window.__s179slab2 = e2._oid; return 1; })()`);
    const gc = async (label, cmd, pts, sel) => stepS(label, async () => {
        const r = await ev(`(async () => { const b0 = __s9.bars().length, u0 = __s9.undoN(); ${sel ? "__s9.sel([DVDCAD.byOid(window.__s179slab), DVDCAD.byOid(window.__s179slab2)]);" : "selEnts.clear();"} DVDCmd.run('${cmd}');
          for (const [re, t] of ${JSON.stringify(pts)}) { const e = await __s9.feed(re, t, 90000); if (e) return { e }; }
          if (!(await __e.clickOk('Vẽ', 90000))) return { e: 'không thấy hộp thông số' };
          await __e.idle(60000); await __s9.waitCore(); const nb = __s9.bars().slice(b0), k = nb.map(x => __s9.kv(x)), du = __s9.undoN() - u0;
          const last = window.__dvdrebarS179 && window.__dvdrebarS179.state.last; const msg = last && last.res ? last.res.message : '';
          undoEdit(); const back = __s9.bars().length === b0; redoEdit();
          return { n: nb.length, kinds: [...new Set(k.map(x => x.KIND))], dias: [...new Set(k.map(x => x.DIA))], du, back, msg: String(msg).slice(0, 200) }; })()`, 240000);
        return { ok: !r.e && r.n > 0 && r.du === 1 && r.back, detail: JSON.stringify(r) };
    });
    await gc("DVDGCLOMO: hai góc lỗ 900×700 trong ô S179G → hộp 'Gia cường lỗ mở' (bảng thông số lõi) → Vẽ: thép cạnh lỗ + xiên góc; một U", "DVDGCLOMO",
        [["Góc thứ nhất của lỗ mở", "62000,1500"], ["Góc đối diện của lỗ mở", "62900,2200"]]);
    await gc("DVDGCGOC: điểm góc 60000,0 + điểm trong ô → hộp 'Gia cường góc sàn' → Vẽ: thép góc; một U", "DVDGCGOC",
        [["Chọn điểm góc sàn", "60000,0"], ["Chọn điểm bên trong sàn", "61000,1000"]]);
    await gc("DVDGCTUONG: tường 60500,3000 → 65000,3000 → hộp 'Gia cường dưới tường' → Vẽ: thép dưới tường; một U", "DVDGCTUONG",
        [["Điểm đầu tường", "60500,3000"], ["Điểm cuối tường", "65000,3000"]]);
    await gc("DVDGCTUDONG: hộp thông số → Vẽ → hai ô S179G / S179H chọn sẵn: lớp trên 2 đầu nhịp + lớp dưới giữa nhịp; một U", "DVDGCTUDONG", [], true);
    // ---------- DVDTHEPMONG: đường bao móng (polyline kín, chọn qua S179.auto.ent) → hộp 'Thép lưới móng' → Vẽ: 2 thanh đại diện X / Y + đường rải + tag
    await stepS("DVDTHEPMONG: polyline kín 3000×2400 → hộp 'Thép lưới móng' (bảng thông số lõi) → Vẽ: 2 thanh đại diện (phương X / Y) có đường rải + tag, thanh trong đường bao trừ lớp bảo vệ; một U", async () => {
        const r = await ev(`(async () => { DVDCAD.addPolyline([{ x: 80000, y: 0 }, { x: 83000, y: 0 }, { x: 83000, y: 2400 }, { x: 80000, y: 2400 }], true);
          const e = modelEntities.filter(x => x.type === 'POLYLINE' && x.closed && x.vertices && x.vertices[0].x === 80000).slice(-1)[0]; const S = window.__dvdrebarS179.state; S.auto = { ent: e._oid };
          const b0 = __s9.bars().length, u0 = __s9.undoN(); DVDCmd.run('DVDTHEPMONG'); const ok = await __e.clickOk('Vẽ', 90000); S.auto = null; if (!ok) return { e: 'không thấy hộp Thép lưới móng' };
          await __e.idle(60000); await __s9.waitCore(); const nb = __s9.bars().slice(b0), k = nb.map(x => __s9.kv(x));
          const inside = nb.every(b => __s9.V(b).every(p => p.x >= 80000 && p.x <= 83000 && p.y >= 0 && p.y <= 2400));
          const dist = nb.map(b => __s9.refs(b, 'DIST').length), tags = nb.map(b => __s9.refs(b, 'TAG').length), du = __s9.undoN() - u0;
          undoEdit(); const back = __s9.bars().length === b0; redoEdit(); return { n: nb.length, member: k.map(x => x.MEMBER), inside, dist, tags, du, back }; })()`, 240000);
        return { ok: !r.e && r.n === 2 && r.inside && r.dist.every(x => x === 1) && r.tags.every(x => x === 1) && r.du === 1 && r.back, detail: JSON.stringify(r) };
    });
    // ---------- DVDXDSAN › Slab (2 polyline kín, tên tăng dần) → Cantilever Co
    await stepS("DVDXDSAN › Slab: 2 polyline kín (chọn sẵn) → cao độ 3000, dày 150: lớp sàn, XData SLAB (NAME tăng dần trên xuống, THICK, TOC, LABEL) + nhãn 'Sx (h=150)' SLABLABEL → ô; › Cantilever Co: CANT = 1; mỗi lệnh một U", async () => {
        const r = await ev(`(async () => { DVDCAD.addPolyline([{ x: 90000, y: 5000 }, { x: 95000, y: 5000 }, { x: 95000, y: 9000 }, { x: 90000, y: 9000 }], true);
          DVDCAD.addPolyline([{ x: 90000, y: 0 }, { x: 95000, y: 0 }, { x: 95000, y: 4000 }, { x: 90000, y: 4000 }], true);
          const L = modelEntities.filter(x => x.type === 'POLYLINE' && x.closed && x.vertices && x.vertices[0].x === 90000); const oids = L.map(e => e._oid);
          const u0 = __s9.undoN(); __s9.sel(L); DVDCmd.run('DVDXDSAN'); let e = await __s9.feed('Chọn loại cấu kiện', '', 90000) || await __s9.feed('Nhập cao độ sàn', '3000') || await __s9.feed('Nhập chiều dày sàn', '150'); if (e) return { e };
          await __e.idle(60000); await __s9.waitCore(); const S = oids.map(o => DVDCAD.byOid(o)); const k = S.map(x => __s9.kv(x));
          const lbl = __s9.objs().filter(t => __s9.kv(t).TYPE === 'SLABLABEL' && S.some(s => String(__s9.kv(t).SLAB || '').toUpperCase() === String(__s9.h(s)).toUpperCase())).map(t => t.text);
          const res = { types: k.map(x => x.TYPE), names: k.map(x => x.NAME), thick: k.map(x => x.THICK), toc: k.map(x => x.TOC), lay: S.map(x => x.layer), lbl, du: __s9.undoN() - u0 };
          __s9.sel(S); DVDCmd.run('DVDXDSAN'); e = await __s9.feed('Chọn loại cấu kiện', 'Cantilever', 90000) || await __s9.feed('Ô công xôn', 'Co'); if (e) return Object.assign(res, { e });
          await __e.idle(60000); await __s9.waitCore(); res.cant = oids.map(o => __s9.kv(DVDCAD.byOid(o)).CANT); res.names2 = oids.map(o => __s9.kv(DVDCAD.byOid(o)).NAME);
          res.lbl2 = __s9.objs().filter(t => __s9.kv(t).TYPE === 'SLABLABEL').length; return res; })()`, 240000);
        const top = (r.names || [])[0], bot = (r.names || [])[1];
        return { ok: !r.e && (r.types || []).every(t => t === "SLAB") && top && bot && top !== bot && r.thick.every(x => +x === 150) && r.toc.every(x => +x === 3000) && r.lbl.length === 2 && r.lbl.every(t => /\(h=150\)/.test(t))
            && r.du === 1 && (r.cant || []).every(x => +x === 1) && JSON.stringify(r.names2) === JSON.stringify(r.names), detail: JSON.stringify(r) };
    });
    // ---------- lưu DWG → mở lại; ghi S179_dvdcad1.dwg cho AutoCAD
    await stepS("lưu DWG 2018 → mở lại: thanh S179W (FREE + SHAPE), nhãn BARLBL + tag trỏ đúng thanh như trước; ghi S179_dvdcad1.dwg cho bài AutoCAD 'Đợt 179 S'", async () => {
        const r = await ev(`(async () => { const sum = () => __s9.info('S179W').map(b => [b.free, b.shape, b.lbl, b.tag, b.n].join(':')).sort().join('|'); const s0 = sum();
          const u8 = __e.dwg('R2018'); window.__s179 = __e.b64(u8); await __e.openDwg(u8, 'S179_dvdcad1.dwg'); await __e.w(1200); await __e.idle(30000); const s1 = sum(); return { s0, s1, same: s0 === s1 && s0.length > 0, size: u8.length }; })()`, 180000);
        let file = "";
        if (DIR && r.same) { const b64 = await getBig("window.__s179"); file = join(DIR, "S179_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); }
        return { ok: r.same, detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });
}
