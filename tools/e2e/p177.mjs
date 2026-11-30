// Đợt 177 (nhánh P, W4 các lô sau): lệnh panel Xuất Bản của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web177P: pubTable, pubExport, pubBvbs, pubOptimize).
// Gọi từ run.mjs (--p177): p177Tests(ctx). Mỗi lệnh chạy như người dùng (gõ lệnh, từ khoá, điểm, hộp thoại), kiểm kết quả (khối bảng + XDATA, số liệu lưu, tệp tải về), một U trả lại;
// cuối: lưu DXF / DWG → mở lại giữ bảng + số liệu dòng (DVDCAD_DATA › dx › dvdrebar177p).

const PAGE = `(() => { if (window.__p) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge, P = () => window.__dvdrebarP177;
  if (!window.__dl) { window.__dl = []; const d0 = DVDCAD.download; DVDCAD.download = (name, data, mime) => { window.__dl.push({ name, mime, size: data && (data.length != null ? data.length : data.size), head: typeof data === 'string' ? data.slice(0, 4000) : Array.from(data.slice ? data.slice(0, 4) : []).join(','), bytes: typeof data === 'string' ? null : data, text: typeof data === 'string' ? data : null }); }; window.__dl0 = d0; }
  window.__p = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    bars(member) { return B().rebarObjs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    counted(member) { return this.bars(member).filter(e => +this.kv(e).DETAIL !== 1); },
    tabs() { return P().tables(); },
    pub() { return this.tabs().filter(t => t.kind !== 'main'); },
    tabTexts(t) { return t.parts.filter(e => e.type === 'TEXT' || e.type === 'MTEXT').map(e => String(e.text)); },
    sel(list) { selEnts.clear(); for (const e of list) for (const p of (e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e])) selEnts.add(p); },
    async waitCore(ms = 40000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
    // gõ lệnh / câu trả lời; mỗi câu chờ lời nhắc mới (hoặc hộp thoại)
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && !document.querySelector('.overlay') && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); } },
    async prompt(rx, ms = 8000) { const t0 = Date.now(); while (!(DVDAcad.busy() && rx.test(window.__prompt || '')) && Date.now() - t0 < ms) await __e.w(60); return rx.test(window.__prompt || ''); },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    undoN() { return editUndoStack.length; }, last() { return P().P.last; }, dl() { return window.__dl.slice(-1)[0] || null; },
    kg(s) { return +String(s).replace(/\\./g, '').replace(',', '.'); }
  }; return 1; })()`;

// "545.01" / "1,234.56" (lõi, số kiểu invariant) hoặc "1.234,56" → số
const kgOf = s => { s = String(s == null ? "" : s).trim(); return /,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s) ? +s.replace(/\./g, "").replace(",", ".") : +s.replace(/,/g, ""); };

export async function p177Tests({ step, ev, waitFor, sleep, saveText, saveB64, getBig }) {
    await ev(PAGE);
    const stepP = (n, f) => step("P177", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); return 1; })()");
    // tổng kg của DVDTHONGKE (lõi) để đối chiếu
    const totalKg = async () => ev("(async () => { const s = await __dvdrebarBridge.schedData(); return s.s ? s.s.totalKg : null; })()", 120000);
    await stepP("chuẩn bị: DVDVEDAM D1 + DVDVECOT C1 chèn rời (thép mang XDATA DVDRebar)", async () => {
        const a = await ev("__p.draw('DVDVEDAM', '0,0')", 200000);
        const b = await ev("__p.draw('DVDVECOT', '30000,0')", 200000);
        const r = await ev("(() => ({ d1: __p.counted('D1').length, c1: __p.counted('C1').length, members: __dvdrebarBridge.db.members.map(x => x.name) }))()");
        return { ok: a === "ok" && b === "ok" && r.d1 > 3 && r.c1 > 3, detail: a + " " + b + " " + JSON.stringify(r) };
    });
    const kg0 = await totalKg();
    // ---------- DVDTKCK
    await stepP("DVDTKCK TatCa → xem trước → Vẽ → góc trên trái: khối DVDR_TK_n (XDATA pubtable / member), bảng 'BẢNG TỔNG HỢP THÉP THEO CẤU KIỆN' có D1, C1; tổng = DVDTHONGKE; số liệu dòng lưu; một U gỡ", async () => {
        const r = await ev(`(async () => { const u0 = __p.undoN(), n0 = __p.pub().length; selEnts.clear(); DVDCmd.run('DVDTKCK'); await __p.prompt(/Chọn các đối tượng/); DVDCmd.run('TatCa');
          const t0 = Date.now(); while (!/THỐNG KÊ THEO CẤU KIỆN|Thống kê theo cấu kiện/i.test(__e.dlgText()) && Date.now() - t0 < 120000) await __e.w(100); const dlg = __e.dlgText();
          await __e.clickOk('Vẽ'); await __p.prompt(/góc trên trái/i); DVDCmd.run('-60000,20000'); await __e.idle(30000); await __p.waitCore();
          const t = __p.pub().slice(-1)[0]; if (!t) return { err: 'không có bảng', dlg: dlg.slice(0, 300) }; const tx = __p.tabTexts(t), rec = __dvdrebarP177.P.tabs[t.name];
          const out = { n: __p.pub().length - n0, name: t.name, kind: t.kind, at: [t.bm.e, t.bm.f], title: tx.some(s => /THEO CẤU KIỆN/.test(s)), d1: tx.includes('D1'), c1: tx.includes('C1'), rows: rec ? rec.rows.split('\\n').filter(l => l[0] === 'R').length : 0, last: __p.last(), du: __p.undoN() - u0 };
          undoEdit(); out.afterU = { n: __p.pub().length - n0, rec: !!__dvdrebarP177.P.tabs[t.name] }; redoEdit(); out.afterRedo = { n: __p.pub().length - n0, rec: !!__dvdrebarP177.P.tabs[t.name] }; return out; })()`, 240000);
        const kg = r.last ? kgOf(r.last.totalText) : null;
        return { ok: !r.err && r.n === 1 && r.kind === "member" && r.title && r.d1 && r.c1 && r.rows > 4 && Math.abs(kg - kg0) < 0.02 && r.du === 1 && r.afterU.n === 0 && !r.afterU.rec && r.afterRedo.n === 1 && r.afterRedo.rec, detail: JSON.stringify(Object.assign(r, { kg, kg0 })) };
    });
    // ---------- DVDTONGHOP từ bảng + TuThep Doc
    await stepP("DVDTONGHOP: chọn bảng DVDTKCK → Ngang → Vẽ: bảng tổng hợp (pubtable / summary, nguồn = bảng) tổng = bảng nguồn; TuThep TatCa Doc → bảng dọc Φ + mác", async () => {
        const r = await ev(`(async () => { const src = __p.pub().find(t => t.kind === 'member'); __p.sel(src.parts.slice(0, 1)); const n0 = __p.pub().length;
          DVDCmd.run('DVDTONGHOP'); await __e.w(400); if (!/Bảng ngang/i.test(window.__prompt || '')) { await __p.prompt(/Bảng ngang/i, 20000); } DVDCmd.run('Ngang');
          const t0 = Date.now(); while (!/Tổng hợp cốt thép/i.test(__e.dlgText()) && Date.now() - t0 < 120000) await __e.w(100);
          await __e.clickOk('Vẽ'); await __p.prompt(/điểm vẽ bảng/i); DVDCmd.run('-60000,-20000'); await __e.idle(30000); await __p.waitCore();
          const t = __p.pub().slice(-1)[0], rec = __dvdrebarP177.P.tabs[t.name], l1 = __p.last();
          selEnts.clear(); DVDCmd.run('DVDTONGHOP'); await __p.prompt(/block thống kê/i); DVDCmd.run('TuThep'); await __p.prompt(/Chọn các đối tượng/); DVDCmd.run('TatCa'); await __p.prompt(/Bảng ngang/i); DVDCmd.run('Doc');
          const t1 = Date.now(); while (!/Tổng hợp cốt thép/i.test(__e.dlgText()) && Date.now() - t1 < 120000) await __e.w(100);
          await __e.clickOk('Vẽ'); await __p.prompt(/điểm vẽ bảng/i); DVDCmd.run('-30000,-20000'); await __e.idle(30000); await __p.waitCore();
          const t2 = __p.pub().slice(-1)[0], rec2 = __dvdrebarP177.P.tabs[t2.name], tx2 = __p.tabTexts(t2);
          return { n: __p.pub().length - n0, k1: t.kind, src: rec.src, sources: rec.sources, from: src.name, kg1: l1.totalText, tables: l1.tables, k2: t2.kind, src2: rec2.src, layout2: rec2.layout, doc: tx2.some(s => /MÁC THÉP/.test(s)), kg2: __p.last().totalText }; })()`, 300000);
        const kg = kgOf;
        return { ok: r.n === 2 && r.k1 === "summary" && r.src === "tables" && r.sources[0] === r.from && r.tables === 1 && Math.abs(kg(r.kg1) - kg0) < 0.02 && r.src2 === "bars" && r.layout2 === "DOC" && r.doc && Math.abs(kg(r.kg2) - kg0) < 0.02, detail: JSON.stringify(Object.assign(r, { kg0 })) };
    });
    // ---------- DVDLINKTK dựng lại bảng theo cấu kiện / tổng hợp
    await stepP("DVDLINKTK sau khi đổi Φ một thanh D1: bảng theo cấu kiện + bảng tổng hợp (từ bảng) + bảng TuThep dựng lại tại chỗ, tổng mới = DVDTHONGKE; một U trả lại", async () => {
        const r = await ev(`(async () => { const before = __p.pub().map(t => ({ name: t.name, at: [t.bm.e, t.bm.f], rows: __dvdrebarP177.P.tabs[t.name].rows }));
          const b = __p.counted('D1').find(x => +__p.kv(x).DIA !== 28); const L = DVDCAD.xdata.get(b, 'DVDRebar').map(x => x.slice()); const i = L.findIndex(x => x[0] === 1000 && String(x[1]).toUpperCase() === 'DIA'); L[i + 1][1] = 28; DVDCAD.xdata.set(b, 'DVDRebar', L);
          const u0 = __p.undoN(); DVDCmd.run('DVDLINKTK'); await __e.w(300); await __e.idle(60000); await __p.waitCore(); await __e.w(300);
          const after = __p.pub().map(t => ({ name: t.name, at: [t.bm.e, t.bm.f], rows: __dvdrebarP177.P.tabs[t.name].rows }));
          const s = await __dvdrebarBridge.schedData(); const changed = after.filter(a => { const o = before.find(x => x.name === a.name); return o && o.rows !== a.rows; }).length;
          const same = after.every(a => { const o = before.find(x => x.name === a.name); return o && o.at[0] === a.at[0] && o.at[1] === a.at[1]; });
          const du = __p.undoN() - u0; undoEdit(); const back = __p.pub().map(t => __dvdrebarP177.P.tabs[t.name].rows).filter((x, k) => x === before[k].rows).length; redoEdit();
          return { n: after.length, changed, same, du, back, kg: s.s.totalKg, has28: after.every(a => /\\t28\\t/.test(a.rows)) }; })()`, 300000);
        return { ok: r.n === 3 && r.changed === 3 && r.same && r.has28 && r.back === 3, detail: JSON.stringify(r) };
    });
    // ---------- DVDXUATEXCEL
    await stepP("DVDXUATEXCEL: TatCa Xlsx → tệp <bản vẽ>_ThongKeThep.xlsx (zip, sheet Thong_ke / To_hop_thep / Kho_thep / Theo_cau_kien); Csv → dòng đầu như bản AutoCAD; TuBang (bảng theo cấu kiện) → _BangThongKe.xlsx", async () => {
        const r = await ev(`(async () => { const n0 = __dl.length; selEnts.clear(); DVDCmd.run('DVDXUATEXCEL'); await __p.prompt(/Chọn các đối tượng/); DVDCmd.run('TatCa'); await __p.prompt(/Kiểu tệp/); DVDCmd.run('Xlsx');
          const t0 = Date.now(); while (__dl.length === n0 && Date.now() - t0 < 120000) await __e.w(100); const x = __dl[__dl.length - 1];
          const u = x.bytes || new Uint8Array(); let dec = ''; for (let i = 0; i < u.length; i += 8192) dec += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); const sheets = (dec.match(/xl\\/worksheets\\/sheet\\d+\\.xml/g) || []).filter((v, i, a) => a.indexOf(v) === i).length;
          window.__xlsx = x.bytes ? btoa(dec) : '';
          selEnts.clear(); DVDCmd.run('DVDXUATEXCEL'); await __p.prompt(/Chọn các đối tượng/); DVDCmd.run('TatCa'); await __p.prompt(/Kiểu tệp/); DVDCmd.run('Csv');
          const t1 = Date.now(); while (__dl.length === n0 + 1 && Date.now() - t1 < 120000) await __e.w(100); const c = __dl[__dl.length - 1];
          __p.sel(__p.pub().find(t => t.kind === 'member').parts.slice(0, 1)); DVDCmd.run('DVDXUATEXCEL'); await __p.prompt(/Kiểu tệp/); DVDCmd.run('Xlsx');
          const t2 = Date.now(); while (__dl.length === n0 + 2 && Date.now() - t2 < 120000) await __e.w(100); const y = __dl[__dl.length - 1];
          return { x: { name: x.name, size: x.size, pk: x.head, sheets }, c: { name: c.name, head: (c.text || '').split('\\n')[0], lines: (c.text || '').split('\\n').length, d1: /\\nD1,/.test(c.text || '') }, y: { name: y && y.name, size: y && y.size }, last: __p.last() }; })()`, 300000);
        try { saveB64("p177_ThongKeThep.xlsx", await getBig("window.__xlsx")); } catch (_) { }
        return { ok: /_ThongKeThep\.xlsx$/.test(r.x.name) && r.x.pk === "80,75,3,4" && r.x.sheets >= 4 && /_ThongKeThep\.csv$/.test(r.c.name) && /^﻿?Cấu kiện,Số lượng CK,Số hiệu,Hình dạng \(mm\)/.test(r.c.head) && r.c.d1 && /_BangThongKe\.xlsx$/.test(r.y.name || ""), detail: JSON.stringify(r) };
    });
    // ---------- DVDBVBS
    await stepP("DVDBVBS: chọn thép D1 → tệp <bản vẽ>_BVBS.abs: mỗi số hiệu một dòng BF2D@…@C<checksum>, số dòng = số vị trí", async () => {
        const r = await ev(`(async () => { const n0 = __dl.length; __p.sel(__p.counted('D1')); DVDCmd.run('DVDBVBS'); await __e.w(200); await __e.idle(1000);
          const t0 = Date.now(); while (__dl.length === n0 && Date.now() - t0 < 120000) await __e.w(100); const a = __dl[__dl.length - 1];
          const lines = String(a.text || '').split('\\r\\n').filter(Boolean); return { name: a.name, n: lines.length, bf: lines.filter(l => /^BF[23]D@/.test(l) && /@C\\d+@$/.test(l)).length, first: lines[0] && lines[0].slice(0, 80), last: __p.last() }; })()`, 180000);
        return { ok: /_BVBS\.abs$/.test(r.name) && r.n > 2 && r.bf === r.n && r.last && r.last.positions === r.n, detail: JSON.stringify(r) };
    });
    // ---------- DVDPHOITHEP
    await stepP("DVDPHOITHEP: Enter (cả bản vẽ) → cây 11700 → bảng hướng dẫn cắt (số cây, hao hụt) → Xuất Excel → <bản vẽ>_PhoiThep.xlsx", async () => {
        const r = await ev(`(async () => { const n0 = __dl.length; selEnts.clear(); DVDCmd.run('DVDPHOITHEP'); await __p.prompt(/cần phối/i); DVDCmd.run('');
          const t0 = Date.now(); while (!document.querySelector('.overlay [data-f=stock]') && Date.now() - t0 < 60000) await __e.w(80); document.querySelector('.overlay [data-f=stock]').value = '11700'; await __e.clickOk('Phối thép');
          const t1 = Date.now(); while (!/HƯỚNG DẪN CẮT|hướng dẫn cắt/i.test(__e.dlgText()) && Date.now() - t1 < 120000) await __e.w(100); const txt = __e.dlgText(); await __e.clickOk('Xuất Excel');
          const t2 = Date.now(); while (__dl.length === n0 && Date.now() - t2 < 120000) await __e.w(100); const x = __dl[__dl.length - 1];
          return { last: __p.last(), dlg: txt.replace(/\\s+/g, ' ').slice(0, 240), file: x && x.name, pk: x && x.head }; })()`, 240000);
        return { ok: r.last && r.last.cmd === "DVDPHOITHEP" && r.last.bars > 0 && r.last.demands > 0 && /_PhoiThep\.xlsx$/.test(r.file || "") && r.pk === "80,75,3,4", detail: JSON.stringify(r) };
    });
    // ---------- DVDVESHOP / DVDDONGBO
    await stepP("DVDVESHOP: cấu kiện D2 chưa vẽ (dữ liệu chép D1) → hộp chọn sẵn D2 → Vẽ: D2 chèn rời ở vùng trống bên phải bản vẽ (không chồng hình có sẵn), dấu dữ liệu lúc vẽ", async () => {
        const r = await ev(`(async () => { const B = __dvdrebarBridge; const d1 = B.db.members.find(x => x.name === 'D1'); const ext0 = (() => { let x1 = -Infinity; for (const e of modelEntities) { try { const b = entBBox(e); if (b && isFinite(b.x1)) x1 = Math.max(x1, b.x1); } catch (_) { } } return x1; })();
          B.db.members.push({ kind: d1.kind, catalog: d1.catalog, name: 'D2', xml: d1.xml.replace('>D1<', '>D2<'), block: 'DVDR_beam_D2', base: null, mod: null });
          const st = __dvdrebarP177.state().list.map(x => x.r.name + ':' + x.st).join(',');
          DVDCmd.run('DVDVESHOP'); const t0 = Date.now(); while (!document.querySelector('.overlay [data-i]') && Date.now() - t0 < 60000) await __e.w(80);
          const pre = [...document.querySelectorAll('.overlay [data-i]')].filter(c => c.checked).length; await __e.clickOk('Vẽ'); await __e.w(300); await __e.idle(60000); await __p.waitCore(); await __e.w(500);
          const d2 = B.db.members.find(x => x.name === 'D2'), le = d2.loose ? (DVDCAD.group ? DVDCAD.group.members(d2.loose.group) : []) : [];
          let x0 = Infinity; for (const e of le) { try { const b = entBBox(e); if (b) x0 = Math.min(x0, b.x0); } catch (_) { } }
          return { st, pre, n: le.length, right: x0 >= ext0, x0, ext0, xh: !!(d2.loose && d2.loose.xh), st2: __dvdrebarP177.state().list.map(x => x.r.name + ':' + x.st).join(','), last: __p.last() }; })()`, 300000);
        return { ok: /D2:new/.test(r.st) && r.pre === 1 && r.n > 10 && r.right && r.xh && /D2:ok/.test(r.st2), detail: JSON.stringify(r) };
    });
    await stepP("DVDDONGBO: sửa dữ liệu D2 (không vẽ lại) → lỗi thời; xoá dữ liệu cấu kiện C1 → bản vẽ mồ côi; Vẽ lại / vẽ mới (đánh dấu gỡ mồ côi): D2 vẽ lại tại chỗ, nhóm C1 gỡ, bản vẽ đồng bộ", async () => {
        const r = await ev(`(async () => { const B = __dvdrebarBridge; const d2 = B.db.members.find(x => x.name === 'D2'); const at0 = JSON.stringify(d2.loose.at);
          d2.xml = d2.xml.replace(/\\s*$/, '') + '\\n<!-- p177 -->'; const changed = __dvdrebarP177.xh(d2.xml) !== d2.loose.xh;
          const c1 = B.db.members.find(x => x.name === 'C1'), cg = c1.loose.group; B.db.members.splice(B.db.members.indexOf(c1), 1);
          const S = __dvdrebarP177.state(); const st = S.list.map(x => x.r.name + ':' + x.st).join(','), orph = S.orphans.map(g => g.name);
          DVDCmd.run('DVDDONGBO'); const t0 = Date.now(); while (!document.querySelector('.overlay [data-i]') && Date.now() - t0 < 60000) await __e.w(80);
          for (const c of document.querySelectorAll('.overlay [data-o]')) c.checked = true; await __e.clickOk('Vẽ lại'); await __e.w(300); await __e.idle(60000); await __p.waitCore(); await __e.w(500);
          const S2 = __dvdrebarP177.state(); const nC = () => modelEntities.filter(e => (e.agrp || []).includes(cg)).length; const cAfter = nC(); undoEdit(); const cU = nC(); redoEdit(); return { cAfter, cU, cRedo: nC(), changed, st, orph, cg, st2: S2.list.map(x => x.r.name + ':' + x.st).join(','), orph2: S2.orphans.length, cLeft: (DVDCAD.group ? DVDCAD.group.members(cg) : []).length, left: (DVDCAD.group ? DVDCAD.group.members(cg) : []).slice(0, 3).map(e => e.type + (e.grp ? '/grp' : '') + (modelEntities.includes(e) ? '/in' : '/out') + ':' + e.layer + ':lock=' + (DVDAcad.isLocked ? DVDAcad.isLocked(e) : '?') + ':' + JSON.stringify(e.agrp || null) + ':h=' + (e.hassoc ? 1 : 0)),  at: JSON.stringify(d2.loose.at) === at0, last: __p.last() }; })()`, 300000);
        return { ok: r.changed && /D2:stale/.test(r.st) && r.orph.includes(r.cg) && /D2:ok/.test(r.st2) && r.orph2 === 0 && r.cLeft === 0 && r.cU > 0 && r.cRedo === 0 && r.at && r.last.redrawn === 1 && r.last.removed === 1, detail: JSON.stringify(r) };
    });
    // ---------- DVDGHICHU
    await stepP("DVDGHICHU: hộp thông số (mặc định theo Cài đặt) → Vẽ → góc trên trái: MText 'GHI CHÚ:' (XDATA DVDRebar TYPE GHICHU) có các dòng ký hiệu thép / bê tông / cốt thép theo Φ của thép đã vẽ; một U gỡ", async () => {
        const r = await ev(`(async () => { selEnts.clear(); const n0 = modelEntities.length, u0 = __p.undoN(); DVDCmd.run('DVDGHICHU'); const t0 = Date.now(); while (!document.querySelector('.overlay [data-n=barNotation]') && Date.now() - t0 < 60000) await __e.w(80);
          const prev = (document.querySelector('.overlay [data-prev]') || {}).innerText || ''; const ex = document.querySelector('.overlay [data-n=extra]'); if (ex) ex.value = 'DÒNG THÊM P177'; await __e.clickOk('Vẽ');
          await __p.prompt(/góc trên trái khung ghi chú/i); DVDCmd.run('-60000,-60000'); await __e.idle(20000); await __p.waitCore();
          const e = modelEntities.find(x => x.type === 'TEXT' && x.mt && __p.kv(x).TYPE === 'GHICHU'); const out = { n: modelEntities.length - n0, has: !!e, text: e ? String(e.text) : '', h: e && e.h, mw: e && e.mw, du: __p.undoN() - u0, prev: prev.slice(0, 160), last: __p.last() && __p.last().items };
          undoEdit(); out.afterU = modelEntities.filter(x => x.type === 'TEXT' && x.mt && __p.kv(x).TYPE === 'GHICHU').length; redoEdit(); return out; })()`, 120000);
        const ok = r.has && /GHI CHÚ/.test(r.text) && /KÝ HIỆU THÉP/.test(r.text) && /CỐT THÉP/.test(r.text) && /DÒNG THÊM P177/.test(r.text) && r.du === 1 && r.afterU === 0 && r.h > 0 && r.mw > 0; r.text = r.text.slice(0, 300);
        return { ok, _: r.has && /GHI CHÚ/.test(r.text) && /KÝ HIỆU THÉP/.test(r.text) && /CỐT THÉP/.test(r.text) && /DÒNG THÊM P177/.test(r.text) && r.du === 1 && r.afterU === 0 && r.h > 0 && r.mw > 0, detail: JSON.stringify(r) };
    });    // ---------- ribbon + DVDCHUACOWEB
    await stepP("ribbon DVD Rebar › Xuất Bản: Thống Kê ▾ (Theo cấu kiện, Tổng hợp, BVBS), Vẽ Shop Hàng Loạt ▾ (Vẽ cấu kiện chưa vẽ, Đồng bộ), Xuất Excel, Phối Thép — mọi nút trỏ lệnh có thật; DVDCHUACOWEB không còn các lệnh này", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const pub = T.panels.find(p => p.id === 'dvdr-publish'); const flat = []; for (const it of pub.items) for (const x of it.t === 'col' ? it.items : [it]) { flat.push(x.cmd); for (const m of x.menu || []) if (m) flat.push(m[0]); }
          const want = ['DVDTHONGKE', 'DVDTKCK', 'DVDTONGHOP', 'DVDBVBS', 'DVDVESHOP', 'DVDDONGBO', 'DVDXUATEXCEL', 'DVDPHOITHEP', 'DVDGHICHU'];
          const has = c => DVDCmd.commands.some(x => x.k.includes(c)); DVDCmd.run('DVDCHUACOWEB'); const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove();
          return { miss: want.filter(c => !flat.includes(c)), dead: [...new Set(flat)].filter(c => !has(c)), still: ['Thống kê theo cấu kiện', 'Tổng hợp thép', 'BVBS', 'Vẽ cấu kiện chưa vẽ', 'Đồng bộ bản vẽ', 'Phối thép', 'Ghi chú'].filter(s => t.includes(s)) }; })()`);
        return { ok: !r.miss.length && !r.dead.length && !r.still.length, detail: JSON.stringify(r) };
    });
    // ---------- lưu–mở
    await stepP("lưu DXF 2018 + DWG 2018 → mở lại: bảng DVDTKCK / DVDTONGHOP (XDATA pubtable) + số liệu dòng (dx › dvdrebar177p) còn đủ; DVDTONGHOP đọc lại bảng sau khi mở", async () => {
        const r = await ev(`(async () => { const st = () => ({ tabs: __p.pub().map(t => t.name + ':' + t.kind).sort().join(','), rows: __p.pub().map(t => (__dvdrebarP177.P.tabs[t.name] || {}).rows || '').map(s => s.length).sort().join(',') });
          const s0 = st(); const t = __e.dxf(); window.__p1 = t; await __e.openDxf(t, 'p177.dxf'); await __e.w(500); const s1 = st();
          const u8 = __e.dwg('R2018'); window.__p2 = __e.b64(u8); await __e.openDwg(u8, 'p177.dwg'); await __e.w(700); const s2 = st(); return { s0, s1, s2, app: (t.match(/\\npubtable\\r?\\n/g) || []).length, dx: /dvdrebar177p/.test(t) }; })()`, 240000);
        saveText("p177_r2018.dxf", await getBig("window.__p1")); saveB64("p177_r2018.dwg", await getBig("window.__p2"));
        return { ok: r.s0.tabs && r.s0.tabs === r.s1.tabs && r.s0.tabs === r.s2.tabs && r.s0.rows === r.s1.rows && r.s0.rows === r.s2.rows && !/(^|,)0(,|$)/.test(r.s2.rows) && r.dx, detail: JSON.stringify(r) };
    });
    await ev("window.__dl0 && (DVDCAD.download = window.__dl0), 1");
}
