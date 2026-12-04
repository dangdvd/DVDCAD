// Đợt 178 (nhánh L, W4 lô tiếp): trình bày / xuất bản còn lại của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web178L: sheetFrame, sheetFrames, sheetPlan,
// sheetList, sheetNumbers, sheetExport) + API DVDCAD v6u (DVDCAD.layouts, DVDCAD.pdfWindows). Gọi từ run.mjs (--l178): l178Tests(ctx).
// DVDKHUNGTEN (ngang + dải đứng), DVDGHICHU › KhungTen, DVDDANTRANG (sao chép / dời), DVDDANHMUCBV (+ CSV), DVDSOTO, DVDXUATLAYOUT, DVDXUATPDF, ribbon; lưu DXF / DWG → mở lại.

const PAGE = `(() => { if (window.__l) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  window.__ldl = []; { const d0 = DVDCAD.download; DVDCAD.download = (name, data, mime) => { window.__ldl.push({ name, mime, data }); }; }
  const L = () => window.__dvdrebarL178;
  window.__l = {
    async waitPrompt(re, ms = 30000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (DVDAcad.busy() && re.test((window.__prompt || '') + ' ' + DVDAcad.promptHTML().replace(/<[^>]+>/g, ''))) return true; await __e.w(60); } return false; },
    async dlg(re, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(__e.dlgText())) return true; await __e.w(80); } return false; },
    set(k, v) { const el = document.querySelector('.overlay [data-n="' + k + '"]'); if (!el) return false; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); return true; },
    async done(ms = 60000) { await __e.w(120); await __e.idle(ms); await __dvdrebarBridge.idle(); await __e.w(150); },
    frames() { return L().frames(null); },
    att(f, t) { return f.att[t] ? String(f.att[t].text) : null; },
    last() { return L().L.last; }, undoN() { return editUndoStack.length; },
    log(n = 12) { return (window.__clog || []).slice(-n).join(' ¶ '); },
    kv(e) { const x = DVDCAD.xdata.get(e, 'DVDRebar') || []; const o = {}; for (let i = 0; i + 1 < x.length; i += 2) if (x[i][0] === 1000) o[String(x[i][1]).toUpperCase()] = x[i + 1][1]; return o; },
    inside(b, a, tol = 1) { return b.x0 >= a.x0 - tol && b.y0 >= a.y0 - tol && b.x1 <= a.x1 + tol && b.y1 <= a.y1 + tol; },
    bb(L) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const e of L) { let b = null; try { b = entBBox(e); } catch (_) { } if (!b) continue; x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } return { x0, y0, x1, y1 }; },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    async pdfInfo(blob) { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { size: u.length, head: s.slice(0, 5), pages: (s.match(/\\/Type\\s*\\/Page(?![s\\w])/g) || []).length, media: (s.match(/\\/MediaBox\\s*\\[[^\\]]*\\]/g) || []).slice(0, 4) }; }
  }; return 1; })()`;

export async function l178Tests({ step, ev, waitFor, click, sleep, saveText, saveB64, getBig }) {
    await ev(PAGE);
    const stepL = (n, f) => step("L178", n, async () => { let r; try { r = await f(); } catch (err) { r = { ok: false, detail: "lỗi: " + (err && err.message || err) }; } if (r && !r.ok) r.detail = (r.detail || "") + " ‖ localStorage: " + (await ev("(() => { let n = 0, u = 0; for (const k of Object.keys(localStorage)) { const s = (localStorage.getItem(k) || '').length + k.length; n += s; if (k.startsWith('ulay::')) u += s; } return Math.round(n / 1024) + ' KB (ulay:: ' + Math.round(u / 1024) + ' KB)'; })()")) + " ‖ dòng lệnh: " + String(await ev("__l.log(14)")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); return 1; })()");

    await stepL("ribbon: Xuất Bản › Dàn Trang ▾ (DVDDANTRANG, DVDXUATLAYOUT, DVDKHUNGTEN, DVDGHICHU, DVDDANHMUCBV, DVDSOTO) + nút Xuất PDF; DVDCHUACOWEB không còn Dàn trang / Xuất Layout / Danh mục / Đánh số tờ / Xuất PDF", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon && DVDAcad.ribbon.RIB && DVDAcad.ribbon.RIB.dvdrebar; if (!R) return { err: 'không có thẻ' }; const p = R.panels.find(x => x.id === 'dvdr-publish');
          const big = p.items.find(x => x.t === 'big' && x.cmd === 'DVDDANTRANG'); const col = p.items.find(x => x.t === 'col' && x.items.some(s => s.cmd === 'DVDXUATPDF'));
          const cmds = ['DVDKHUNGTEN', 'DVDDANTRANG', 'DVDXUATLAYOUT', 'DVDXUATPDF', 'DVDDANHMUCBV', 'DVDSOTO'].filter(c => DVDCmd.commands.some(x => x.k.includes(c)));
          const ny = (window.__dvdrebarL178.prune(), 1); return { menu: big ? big.menu.filter(Boolean).map(m => m[0]) : null, pdf: !!col, cmds }; })()`);
        const ny = await ev(`(() => { DVDCmd.run('DVDCHUACOWEB'); return 1; })()`); void ny; await sleep(600);
        const t = await ev("__e.dlgText()"); await ev("(() => { for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel(true); return 1; })()");
        const row = (t.match(/Xuất Bản — [^|]*/) || [""])[0];
        const ok = r.menu && ["DVDDANTRANG", "DVDXUATLAYOUT", "DVDKHUNGTEN", "DVDGHICHU", "DVDDANHMUCBV", "DVDSOTO"].every(c => r.menu.includes(c)) && r.pdf && r.cmds.length === 6
            && !/Dàn trang|Xuất Layout|Danh mục|Đánh số tờ|Xuất PDF/.test(row);
        return { ok, detail: JSON.stringify(r) + " · NOT_YET: " + row.slice(0, 200) };
    });

    await stepL("DVDKHUNGTEN mặc định (ngang A3, 4 khung): khối DVD_KHUNG2_A3 (15 thuộc tính) × 4 trên lớp khung tên, SOBV KC-01…KC-04, TOSO / TONGTO, tỉ lệ 1:25; một U gỡ, REDO lại", async () => {
        const r = await ev(`(async () => { const u0 = __l.undoN(); DVDCmd.run('DVDKHUNGTEN'); if (!(await __l.dlg(/DVDKHUNGTEN/))) return { err: 'không thấy hộp' };
          __l.set('paper', 'A3'); __l.set('frameStyle', 'Ngang 180×45'); __l.set('count', 4); __l.set('columns', 4); __l.set('scale', 25); await __e.clickOk('Dàn');
          if (!(await __l.waitPrompt(/góc trên trái khung đầu tiên/))) return { err: 'không hỏi điểm' }; DVDCmd.run('0,0'); await __l.done();
          const F = __l.frames().filter(f => f.name === 'DVD_KHUNG2_A3'); const def = (window._dvdBlocks || {})['DVD_KHUNG2_A3'];
          const out = { n: F.length, atts: F[0] ? Object.keys(F[0].att).length : 0, defAtts: def ? def.entities.filter(e => e.att).length : 0, defN: def ? def.entities.length : 0,
            sobv: F.map(f => __l.att(f, 'SOBV')).sort(), toso: F.map(f => __l.att(f, 'TOSO') + '/' + __l.att(f, 'TONGTO')).sort(), tyle: F[0] && __l.att(F[0], 'TYLE'), lay: F[0] && F[0].bm.lay, sc: F[0] && F[0].scale,
            w: F[0] ? Math.round(F[0].box.x1 - F[0].box.x0) : 0, du: __l.undoN() - u0, last: __l.last() };
          undoEdit(); out.afterU = __l.frames().length; redoEdit(); out.afterRedo = __l.frames().length; return out; })()`, 180000);
        return { ok: !r.err && r.n === 4 && r.atts === 15 && r.defAtts === 15 && r.sobv.join() === "KC-01,KC-02,KC-03,KC-04" && r.toso.join() === "1/4,2/4,3/4,4/4" && r.tyle === "1:25" && r.sc === 25 && Math.abs(r.w - 420 * 25) < 30 && r.du === 1 && r.afterU === 0 && r.afterRedo === 4, detail: JSON.stringify(r) };
    });

    await stepL("DVDKHUNGTEN dải đứng A1 (2 khung): khối DVD_KHUNGD_A1 — ô GHI CHÚ / MẶT BẰNG ĐỊNH VỊ, thuộc tính các bên; chữ chủ đầu tư dài thu hẹp vừa ô", async () => {
        const r = await ev(`(async () => { DVDCmd.run('DVDKHUNGTEN'); if (!(await __l.dlg(/DVDKHUNGTEN/))) return { err: 'không thấy hộp' };
          __l.set('paper', 'A1'); __l.set('frameStyle', 'Dải đứng nhiều bên'); __l.set('count', 2); __l.set('columns', 2); __l.set('scale', 50); __l.set('owner', 'CÔNG TY CỔ PHẦN ĐẦU TƯ XÂY DỰNG VÀ PHÁT TRIỂN ĐÔ THỊ RẤT DÀI'); await __e.clickOk('Dàn');
          if (!(await __l.waitPrompt(/góc trên trái khung đầu tiên/))) return { err: 'không hỏi điểm' }; DVDCmd.run('0,-60000'); await __l.done();
          const F = __l.frames().filter(f => /^DVD_KHUNGD_/.test(f.name)); const o = F[0] && F[0].att.CHUDAUTU; let b = null; try { b = entBBox(o); } catch (_) { }
          return { n: F.length, name: F[0] && F[0].name, atts: F[0] ? Object.keys(F[0].att).sort().join(',') : '', owner: o && o.text, xs: o && o.xs, ow: b ? b.x1 - b.x0 : null, sobv: F.map(f => __l.att(f, 'SOBV')) }; })()`, 180000);
        const strip = 45 * 1.4 * 50, pad = 1.2 * 1.4 * 50;
        return { ok: !r.err && r.n === 2 && /^DVD_KHUNGD_(SN_)?A1$/.test(r.name) && /CHUDAUTU/.test(r.atts) && /TVGIAMSAT/.test(r.atts) && /NHATHAU/.test(r.atts) && r.xs < 0.8 && r.ow <= strip - 2 * pad + 5, detail: JSON.stringify(Object.assign(r, { maxW: strip - 2 * pad })) };
    });

    await stepL("DVDGHICHU › KhungTen: chọn khung dải đứng (nhấp chuột) → MText ghi chú (XDATA GHICHU + KHUNG) nằm trong ô GHI CHÚ; chạy lại thay ghi chú cũ; một U trả lại", async () => {
        const fr = await ev(`(() => { const f = __l.frames().find(f => /^DVD_KHUNGD_/.test(f.name)); const L = f.parts.filter(e => e.type === 'LINE').sort((a, b) => Math.abs(b.y2 - b.y1) - Math.abs(a.y2 - a.y1))[0];
          __e.zoomTo(f.box.x0, f.box.y0, f.box.x1, f.box.y1); return { box: f.box, x: L.x1, y: (L.y1 + L.y2) / 2 }; })()`);
        const pickFrame = async () => { await ev(`(async () => { DVDCmd.run('DVDGHICHU'); if (!(await __l.waitPrompt(/TuDo|KhungTen/))) return 0; DVDCmd.run('KhungTen'); return await __l.waitPrompt(/khung tên dải đứng/) ? 1 : 0; })()`, 60000);
            await sleep(300); await click(await ev(`__e.scr(${fr.x}, ${fr.y})`)); await sleep(300); await ev("__l.done()", 60000); };
        const u0 = await ev("__l.undoN()");
        await pickFrame();
        const a = await ev(`(() => { const N = modelEntities.filter(e => e.type === 'TEXT' && e.mt && __l.kv(e).TYPE === 'GHICHU'); const m = N[0]; return { n1: N.length, last: __l.last(), khung: m && __l.kv(m).KHUNG, x: m && m.x, y: m && m.y }; })()`);
        await pickFrame();
        const r = await ev(`(() => { const n2 = modelEntities.filter(e => e.type === 'TEXT' && e.mt && __l.kv(e).TYPE === 'GHICHU').length, du = __l.undoN() - ${u0}; undoEdit(); return { n2, du, afterU: modelEntities.filter(e => e.type === 'TEXT' && e.mt && __l.kv(e).TYPE === 'GHICHU').length }; })()`);
        const b = fr.box;
        return { ok: a.n1 === 1 && r.n2 === 1 && a.last && a.last.inFrame && !!a.khung && a.x > b.x0 && a.x < b.x1 && a.y < b.y1 && a.y > b.y0 && r.afterU === 1 && (await ev("__l.frames().length")) === 6, detail: JSON.stringify({ a, r, frame: fr }) };
    });
    await stepL("DVDXUATLAYOUT TatCa → DenTrang: mỗi khung một Layout tên theo số (khổ theo khung, khung nhìn tỉ lệ khung, tâm = tâm khung); chạy lại ThayThe thay, BoQua bỏ qua", async () => {
        const r = await ev(`(async () => { DVDCmd.run('DVDXUATLAYOUT'); await __l.waitPrompt(/khung tên cần tạo Layout/); DVDCmd.run('TatCa'); await __l.waitPrompt(/DenTrang/); DVDCmd.run('DenTrang'); await __l.done();
          const L1 = DVDCAD.layouts.list(); const a = __l.last();
          DVDCmd.run('DVDXUATLAYOUT'); await __l.waitPrompt(/khung tên cần tạo Layout/); DVDCmd.run('TatCa'); await __l.waitPrompt(/ThayThe/); DVDCmd.run('BoQua'); await __l.waitPrompt(/DenTrang/); DVDCmd.run('DenTrang'); await __l.done(); const b = __l.last();
          DVDCmd.run('DVDXUATLAYOUT'); await __l.waitPrompt(/khung tên cần tạo Layout/); DVDCmd.run('TatCa'); await __l.waitPrompt(/ThayThe/); DVDCmd.run('ThayThe'); await __l.waitPrompt(/DenTrang/); DVDCmd.run('DenTrang'); await __l.done(); const c = __l.last();
          const F = __l.frames(); const k1 = L1.find(x => x.name === 'KC-01'); const fA3 = F.find(f => f.name === 'DVD_KHUNG2_A3' && __l.att(f, 'SOBV') === 'KC-01');
          return { names: L1.map(x => x.name), made: a.made.length, skippedB: b.skipped.length, replacedC: c.replaced.length, k1: k1 && { paper: k1.paper, size: k1.size, vp: k1.vps[0] }, fc: fA3 && [(fA3.box.x0 + fA3.box.x1) / 2, (fA3.box.y0 + fA3.box.y1) / 2] }; })()`, 180000);
        const vp = r.k1 && r.k1.vp;
        return { ok: r.made === 6 && r.skippedB === 6 && r.replacedC === 6 && r.names.includes("KC-01") && r.names.includes("KC-01 (2)") && r.k1.paper === "A3" && vp && Math.abs(vp.n - 25) < 1e-6 && Math.abs(vp.w - 420) < 0.5 && Math.abs(vp.cx - r.fc[0]) < 1 && Math.abs(vp.cy - r.fc[1]) < 1, detail: JSON.stringify(r) };
    });

    await stepL("DVDXUATPDF TatCa → MotTep → DenTrang: một tệp PDF 6 trang (khổ theo khung); MoiKhung → 6 tệp tên theo số bản vẽ", async () => {
        const r = await ev(`(async () => { window.__ldl.length = 0; DVDCmd.run('DVDXUATPDF'); await __l.waitPrompt(/khung tên cần xuất PDF/); DVDCmd.run('TatCa'); await __l.waitPrompt(/MotTep/); DVDCmd.run('MotTep'); await __l.waitPrompt(/DenTrang/); DVDCmd.run('DenTrang'); await __l.done(90000);
          const d1 = window.__ldl.slice(); const i1 = d1[0] ? await __l.pdfInfo(d1[0].data) : null;
          window.__ldl.length = 0; DVDCmd.run('DVDXUATPDF'); await __l.waitPrompt(/khung tên cần xuất PDF/); DVDCmd.run('TatCa'); await __l.waitPrompt(/MotTep/); DVDCmd.run('MoiKhung'); await __l.waitPrompt(/DenTrang/); DVDCmd.run('Mau'); await __l.done(90000);
          const d2 = window.__ldl.slice(); const i2 = d2[0] ? await __l.pdfInfo(d2[0].data) : null;
          return { n1: d1.length, name1: d1[0] && d1[0].name, i1, n2: d2.length, names2: d2.map(x => x.name), i2, model: DVDCAD.layouts.list().every(x => !x.current) }; })()`, 300000);
        return { ok: r.n1 === 1 && /\.pdf$/.test(r.name1) && r.i1 && r.i1.head === "%PDF-" && r.i1.pages === 6 && r.n2 === 6 && r.names2.includes("KC-01.pdf") && r.i2.pages === 1 && r.model, detail: JSON.stringify(r) };
    });

    await stepL("DVDSOTO TatCa → tiền tố S-, số đầu 5: SOBV S-05…S-10 theo vị trí (hàng trên xuống, trái sang), TOSO 1…6 / 6; Layout KC-xx đổi tên theo số mới; một U trả số cũ", async () => {
        const r = await ev(`(async () => { const u0 = __l.undoN(); DVDCmd.run('DVDSOTO'); await __l.waitPrompt(/đánh số tờ/); DVDCmd.run('TatCa'); if (!(await __l.dlg(/DVDSOTO/))) return { err: 'không thấy hộp' };
          __l.set('prefix', 'S-'); __l.set('start', 5); __l.set('digits', 2); await __e.clickOk('Ghi'); await __l.done();
          const F = __l.frames(); const byPos = F.slice().sort((a, b) => Math.abs(a.box.y1 - b.box.y1) > 1 ? b.box.y1 - a.box.y1 : a.box.x0 - b.box.x0);
          const out = { sobv: byPos.map(f => __l.att(f, 'SOBV')), toso: byPos.map(f => __l.att(f, 'TOSO') + '/' + __l.att(f, 'TONGTO')), lays: DVDCAD.layouts.list().map(x => x.name), last: __l.last() && { values: __l.last().values, renamed: __l.last().renamed }, du: __l.undoN() - u0 };
          undoEdit(); out.afterU = __l.frames().map(f => __l.att(f, 'SOBV')).sort(); redoEdit(); return out; })()`, 120000);
        return { ok: !r.err && r.sobv.join() === "S-05,S-06,S-07,S-08,S-09,S-10" && r.toso.join() === "1/6,2/6,3/6,4/6,5/6,6/6" && r.lays.includes("S-05") && !r.lays.includes("KC-03") && r.du === 1 && r.afterU.includes("KC-01"), detail: JSON.stringify(r) };
    });

    await stepL("DVDDANHMUCBV → Vẽ + CSV: bảng DANH MỤC BẢN VẼ (khung bao XDATA DANHMUCBV SOTO = 6, số hiệu S-05…S-10 theo tờ số), tệp CSV UTF-8 BOM 7 dòng", async () => {
        const r = await ev(`(async () => { window.__ldl.length = 0; const n0 = modelEntities.length; DVDCmd.run('DVDDANHMUCBV'); if (!(await __l.dlg(/DVDDANHMUCBV/))) return { err: 'không thấy hộp' }; __l.set('scale', 25); __l.set('csv', true); await __e.clickOk('Vẽ');
          if (!(await __l.waitPrompt(/góc trên trái bảng danh mục/))) return { err: 'không hỏi điểm' }; DVDCmd.run('-30000,20000'); await __l.done();
          const nn = modelEntities.slice(n0); const box = nn.find(e => e.type === 'POLYLINE' && __l.kv(e).TYPE === 'DANHMUCBV'); const tx = nn.filter(e => e.type === 'TEXT').map(e => e.text);
          const csv = window.__ldl.find(x => /\\.csv$/.test(x.name)); return { n: nn.length, soto: box && __l.kv(box).SOTO, title: tx.find(s => /DANH MỤC BẢN VẼ/.test(s)), nums: tx.filter(s => /^S-\\d+$/.test(s)), csv: csv && { name: csv.name, bom: String(csv.data).charCodeAt(0) === 0xfeff, lines: String(csv.data).split('\\r\\n').filter(Boolean).length, head: String(csv.data).slice(1, 60) } }; })()`, 120000);
        return { ok: !r.err && r.soto === 6 && !!r.title && r.nums.join() === "S-05,S-06,S-07,S-08,S-09,S-10" && r.csv && r.csv.bom && r.csv.lines === 7, detail: JSON.stringify(r) };
    });

    await stepL("lưu DXF 2018 + DWG 2018 → mở lại: khung (khối + thuộc tính), bảng danh mục XDATA, Layout S-05… (khung nhìn) còn đủ", async () => {
        const r = await ev(`(async () => { const sig = () => ({ frames: __l.frames().map(f => f.name + ':' + __l.att(f, 'SOBV')).sort().join(','), list: modelEntities.filter(e => __l.kv(e).TYPE === 'DANHMUCBV').length, lays: DVDCAD.layouts.list().map(x => x.name + ':' + x.vps.length).sort().join(',') });
          const s0 = sig(); const t = __e.dxf(); window.__l1 = t; await __e.openDxf(t, 'L178.dxf'); await __e.w(600); const s1 = sig();
          const u8 = __e.dwg('R2018'); window.__l2 = __e.b64(u8); await __e.openDwg(u8, 'L178.dwg'); await __e.w(800); const s2 = sig();
          return { s0, s1, s2, attdef: (t.match(/\\nATTDEF\\r?\\n/g) || []).length, layout: /\\nLAYOUT\\r?\\n/.test(t) }; })()`, 240000);
        saveText("L178.dxf", await getBig("window.__l1")); saveB64("L178.dwg", await ev("window.__l2"));
        return { ok: r.s0.frames === r.s1.frames && r.s1.frames === r.s2.frames && r.s0.list === 1 && r.s1.list === 1 && r.s2.list === 1 && r.attdef >= 15 && /S-05/.test(r.s1.lays) && /S-05/.test(r.s2.lays), detail: JSON.stringify(r) + " → files/L178.dxf / .dwg" };
    });

    await stepL("DVDDANTRANG TatCa (D1 + C1 + bảng): khung A2 dải đứng tỉ lệ 50 sao chép — bản sao (không XDATA DVDRebar) trong vùng vẽ khung, bản gốc giữ nguyên, TENBV ghi tên bản vẽ; một U gỡ hết", async () => {
        await ev("(async () => { await __e.fresh(); return 1; })()");
        const a = await ev("__l.draw('DVDVEDAM', '0,0')", 200000);
        const b = await ev("__l.draw('DVDVECOT', '30000,0')", 200000);
        const r = await ev(`(async () => { const n0 = modelEntities.length, bars0 = modelEntities.filter(e => __l.kv(e).TYPE === 'REBAR').length, u0 = __l.undoN();
          DVDCmd.run('DVDDANTRANG'); await __l.waitPrompt(/bản vẽ cần dàn trang/); DVDCmd.run('TatCa'); if (!(await __l.dlg(/DVDDANTRANG/))) return { err: 'không thấy hộp' };
          const list = [...document.querySelectorAll('.overlay [data-d]')].map(c => c.parentElement.textContent.trim());
          __l.set('paper', 'A2'); __l.set('style', 'Dải đứng nhiều bên'); __l.set('scale', 50); __l.set('placement', 'copy'); __l.set('optimal', 'false'); await __e.clickOk('Dàn');
          if (!(await __l.waitPrompt(/góc trên trái khung đầu tiên/))) return { err: 'không hỏi điểm', list }; DVDCmd.run('0,-80000'); await __l.done(90000);
          const F = __l.frames(); const L = __l.last(); const bars1 = modelEntities.filter(e => __l.kv(e).TYPE === 'REBAR').length;
          const fresh = modelEntities.slice(n0).filter(e => !F.some(f => f.grp === e.grp));
          const inside = F.length ? fresh.filter(e => { let bb = null; try { bb = entBBox(e); } catch (_) { } return bb && F.some(f => __l.inside(bb, f.box)); }).length : 0;
          const out = { list, frames: F.length, names: F.map(f => f.name), tenbv: F.map(f => __l.att(f, 'TENBV')), last: L, bars0, bars1, fresh: fresh.length, inside, xd: fresh.filter(e => DVDCAD.xdata.get(e, 'DVDRebar')).length, du: __l.undoN() - u0 };
          undoEdit(); out.afterU = { frames: __l.frames().length, n: modelEntities.length - n0 }; redoEdit(); return out; })()`, 300000);
        return { ok: a === "ok" && b === "ok" && !r.err && r.frames >= 1 && /^DVD_KHUNGD_(SN_)?A2$/.test(r.names[0]) && r.tenbv.some(s => /DẦM D1/.test(s)) && r.bars1 === r.bars0 && r.fresh > 20 && r.inside === r.fresh && r.xd === 0 && r.du === 1 && r.afterU.frames === 0 && r.afterU.n === 0, detail: JSON.stringify(r) };
    });

    await stepL("DVDDANTRANG dời bản gốc (A1 ngang, tối ưu): thép D1 / C1 dời vào khung (XDATA còn), điểm đặt cấu kiện rời (r.loose.at, vẽ lại tại chỗ) dời đúng độ dời của hình", async () => {
        const r = await ev(`(async () => { await __l.done(); const b0 = __l.bb(modelEntities.filter(e => __l.kv(e).MEMBER === 'D1')), at0 = __dvdrebarBridge.db.members.find(m => m.name === 'D1').loose.at.slice();
          DVDCmd.run('DVDDANTRANG'); await __l.waitPrompt(/bản vẽ cần dàn trang/);
          const keep = modelEntities.filter(e => !__l.frames().some(f => f.grp === e.grp) && (__l.kv(e).MEMBER === 'D1' || __l.kv(e).MEMBER === 'C1'));
          selEnts.clear(); for (const e of keep) selEnts.add(e); DVDCmd.run('TatCa'); if (!(await __l.dlg(/DVDDANTRANG/))) return { err: 'không thấy hộp' };
          const boxes = [...document.querySelectorAll('.overlay [data-d]')]; for (const c of boxes) c.checked = /DẦM D1|CỘT C1/.test(c.parentElement.textContent);
          __l.set('paper', 'A1'); __l.set('style', 'Ngang 180×45'); __l.set('scale', 50); __l.set('placement', 'move'); __l.set('optimal', 'true'); await __e.clickOk('Dàn');
          if (!(await __l.waitPrompt(/góc trên trái khung đầu tiên/))) return { err: 'không hỏi điểm' }; DVDCmd.run('200000,0'); await __l.done(90000);
          const F = __l.frames().filter(f => f.name === 'DVD_KHUNG2_A1'); const b1 = __l.bb(modelEntities.filter(e => __l.kv(e).MEMBER === 'D1')); const at1 = __dvdrebarBridge.db.members.find(m => m.name === 'D1').loose.at.slice();
          const inF = F.some(f => __l.inside(b1, f.box, 5));
          return { frames: F.length, b0, b1, at0, at1, inF, dAt: [at1[0] - at0[0], at1[1] - at0[1]], dB: [b1.x0 - b0.x0, b1.y1 - b0.y1], last: __l.last() }; })()`, 300000);
        const same = r.dAt && Math.abs(r.dAt[0] - r.dB[0]) < 1 && Math.abs(r.dAt[1] - r.dB[1]) < 1;
        return { ok: !r.err && r.frames >= 1 && r.inF && same && Math.abs(r.dB[0]) > 1000, detail: JSON.stringify(r) };
    });

    await stepL("localStorage đầy (QuotaExceeded): DVDCAD.layouts.put vẫn tạo Layout (giữ trong phiên), danh sách có, đổi tên được; dọn bộ đệm thử", async () => {
        const r = await ev(`(async () => { const keys = []; let filled = 0; const chunk = 'x'.repeat(256 * 1024);
          try { for (let i = 0; i < 200; i++) { const k = '__e2e_fill_' + i; localStorage.setItem(k, chunk); keys.push(k); filled++; } } catch (_) { }
          let small = 0; try { for (let i = 0; i < 4000; i++) { const k = '__e2e_fs_' + i; localStorage.setItem(k, 'x'.repeat(1024)); keys.push(k); small++; } } catch (_) { }
          let full = false; try { localStorage.setItem('__e2e_probe', 'x'.repeat(64 * 1024)); localStorage.removeItem('__e2e_probe'); } catch (_) { full = true; }
          let res = null, lays = [], ren = false; try { res = DVDCAD.layouts.put([{ name: 'Q-01', paper: 'A3' }, { name: 'Q-02', paper: 'A4' }]); lays = DVDCAD.layouts.list().map(x => x.name); ren = DVDCAD.layouts.rename('Q-02', 'Q-03'); lays.push('|', ...DVDCAD.layouts.list().map(x => x.name)); }
          finally { for (const k of keys) localStorage.removeItem(k); }
          DVDCAD.layouts.remove('Q-01'); DVDCAD.layouts.remove('Q-03');
          return { filledKB: filled * 256 + small, full, made: res && res.made, lays, ren }; })()`, 120000);
        return { ok: r.full && r.made && r.made.length === 2 && r.lays.includes("Q-01") && r.lays.includes("Q-02") && r.ren && r.lays.includes("Q-03"), detail: JSON.stringify(r) };
    });
}
