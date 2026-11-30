// Đợt 176 (nhánh C, W4 lô 1): lệnh panel Thép / Kiểm tra của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web176C: renumberBars, refreshBars, tagBars,
// assignMember, groupBars, ungroupBars, arrayBar, findBars, parseTitle). Gọi từ run.mjs (--w176c): w176cTests(ctx).
//   mỗi lệnh chạy như người dùng (gõ lệnh, từ khoá, điểm, chọn), kiểm XDATA DVDRebar sau lệnh, một U trả lại; cuối: lưu DXF / DWG → mở lại giữ XDATA / 1005.

const PAGE = `(() => { if (window.__c) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge;
  window.__c = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    objs() { return B().rebarObjs(); }, h(e) { return B().hOf(e); }, byH(h) { return B().byH(h); },
    bars(member) { return this.objs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    counted(member) { return this.bars(member).filter(e => +this.kv(e).DETAIL !== 1); },
    tags() { return this.objs().filter(e => this.kv(e).TYPE === 'TAG'); },
    tagsOf(bar) { const h = this.h(bar); return this.tags().filter(e => String(this.kv(e).REBAR || '').toUpperCase() === h); },
    att(t, a) { const p = modelEntities.find(x => x.grp === t.grp && x.att === a); return p ? String(p.text) : null; },
    // tag nào hiện số hiệu khác số hiệu (XDATA MARK) của thanh nó trỏ tới
    tagWrong() { return this.tags().filter(t => { const b = this.byH(this.kv(t).REBAR); return b && this.att(t, 'MARK') != null && this.att(t, 'MARK') !== String(this.kv(b).MARK || ''); }).length; },
    dists() { return this.objs().filter(e => this.kv(e).TYPE === 'DIST'); },
    sel(list) { selEnts.clear(); for (const e of list) for (const p of (e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e])) selEnts.add(p); },
    async waitCore(ms = 40000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
    // chạy lệnh + các câu trả lời (điểm "x,y", từ khoá, chuỗi rỗng = Enter); mỗi câu chờ lời nhắc mới
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(60); } await __e.idle(60000); return this.waitCore(); },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    undoN() { return editUndoStack.length; },
    last() { return B().c176 ? B().c176.last : null; }
  }; return 1; })()`;

export async function w176cTests({ step, ev, waitFor, click, B, sleep, saveText, saveB64, getBig }) {
    await ev(PAGE);
    const stepC = (g, n, f) => step(g, n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); return 1; })()");
    const msg = async () => ev("(window.__clog || []).slice(-8).join(' ¶ ')");
    // ---------- chuẩn bị: D1 rời tại 0,0
    await stepC("W176C", "chuẩn bị: DVDVEDAM D1 chèn rời (thép mang XDATA DVDRebar, tag có số hiệu)", async () => {
        const r0 = await ev("__c.draw('DVDVEDAM', '0,0')", 200000);
        const r = await ev("(() => ({ bars: __c.bars('D1').length, counted: __c.counted('D1').length, tags: __c.tags().length, dists: __c.dists().length, wrong: __c.tagWrong() }))()");
        return { ok: r0 === "ok" && r.counted >= 4 && r.tags >= 2 && r.wrong === 0, detail: r0 + " · " + JSON.stringify(r) };
    });
    // ---------- DVDSOHIEU TatCa: xoá số hiệu một thanh → TatCa → mọi thanh có số, tag theo số; U trả lại
    await stepC("W176C", "DVDSOHIEU TatCa / KhuyetSo / chọn thanh → renumberBars: mọi thanh có số hiệu, tag hiện đúng số; một U trả lại", async () => {
        const r = await ev(`(async () => { const b = __c.counted('D1').find(x => __c.tagsOf(x).length) || __c.counted('D1')[0], h = __c.h(b), m0 = String(__c.kv(b).MARK);
          const L = DVDCAD.xdata.get(b, 'DVDRebar').map(x => x.slice()); const i = L.findIndex(x => x[0] === 1000 && String(x[1]).toUpperCase() === 'MARK'); L[i + 1][1] = ''; DVDCAD.xdata.set(b, 'DVDRebar', L);
          const blank = String(__c.kv(__c.byH(h)).MARK || ''); const u0 = __c.undoN();
          await __c.run('DVDSOHIEU', 'KhuyetSo'); const m1 = String(__c.kv(__c.byH(h)).MARK || ''), u1 = __c.undoN(), w1 = __c.tagWrong();
          const marks = () => __c.counted('D1').map(x => __c.h(x) + '=' + __c.kv(x).MARK).join(',');
          const before = marks(); await __c.run('DVDSOHIEU', 'TatCa'); const after = marks(), w2 = __c.tagWrong(), empty = __c.counted('D1').filter(x => !String(__c.kv(x).MARK || '')).length;
          // chọn 2 thanh → đánh lại số các thanh chọn
          const two = __c.counted('D1').slice(0, 2); __c.sel(two); await __c.run('DVDSOHIEU'); const w3 = __c.tagWrong();
          undoEdit(); const back = String(__c.kv(__c.byH(h)).MARK || ''); redoEdit();
          return { m0, blank, m1, du: u1 - u0, w1, w2, w3, empty, same: before === after, back }; })()`, 240000);
        return { ok: r.blank === "" && r.m1 !== "" && r.du === 1 && r.w1 === 0 && r.w2 === 0 && r.w3 === 0 && r.empty === 0, detail: JSON.stringify(r) };
    });
    // ---------- DVDTAG nhiều thanh + TungThanh
    await stepC("W176C", "DVDTAG: chọn 2 thanh → điểm đặt → 2 tag mới (MARK = số hiệu thanh); TungThanh → 1 tag tại điểm chọn; một U gỡ", async () => {
        const r = await ev(`(async () => { const two = __c.counted('D1').slice(-2), t0 = __c.tags().length, hs = two.map(x => __c.h(x)), u0 = __c.undoN();
          __c.sel(two); await __c.run('DVDTAG', '-5000,5000'); const t1 = __c.tags().length, mine = __c.tags().slice(t0);
          const ok1 = mine.filter(t => hs.includes(String(__c.kv(t).REBAR).toUpperCase()) && __c.att(t, 'MARK') === String(__c.kv(__c.byH(__c.kv(t).REBAR)).MARK)).length;
          const b = two[0], V = b.vertices || [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }], p = V[0];
          const s = __e.scr(p.x, p.y); window.__p176 = p; const u1 = __c.undoN();
          return { t0, t1, ok1, du: u1 - u0, hs, p }; })()`, 120000);
        // TungThanh: chọn thanh bằng chuột thật (pick) rồi gõ điểm đặt
        const one = await ev(`(async () => { const b = __c.counted('D1').slice(-1)[0], h = __c.h(b); const t0 = __c.tags().length;
          DVDCmd.run('DVDTAG'); await __e.w(200); DVDCmd.run('TungThanh'); await __e.w(300);
          return { h, t0, prompt: DVDAcad.promptHTML ? DVDAcad.promptHTML().replace(/<[^>]+>/g, '') : '' }; })()`, 60000);
        const sp = await ev(`(async () => { const b = __c.byH(${JSON.stringify(one.h)}); const V = b.vertices || [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }]; let best = null;
          for (let i = 1; i < V.length; i++) { const L = Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); if (!best || L > best.L) best = { a: V[i - 1], b: V[i], L }; }
          const m = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }; __e.zoomTo(m.x - 300, m.y - 300, m.x + 300, m.y + 300); await __e.w(80);
          for (const f of [0.5, 0.4, 0.6, 0.3, 0.7]) { const q = { x: best.a.x + (best.b.x - best.a.x) * f, y: best.a.y + (best.b.y - best.a.y) * f }; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === b) return __e.scr(q.x, q.y); }
          return __e.scr(m.x, m.y); })()`);
        await click(sp); await sleep(300);
        const r2 = await ev(`(async () => { const t0 = __c.tags().length; DVDCmd.run('2500,-4000'); const t1 = Date.now(); while (__c.tags().length === t0 && Date.now() - t1 < 30000) await __e.w(100); await __e.w(300); DVDAcad.cancel && DVDAcad.cancel(true); await __e.idle(5000); await __c.waitCore(5000);
          const n = __c.tags().length - ${one.t0}; const t = __c.tags().slice(-1)[0]; return { n, rebar: t && String(__c.kv(t).REBAR).toUpperCase(), mark: t && __c.att(t, 'MARK'), barMark: String(__c.kv(__c.byH(${JSON.stringify(one.h)})).MARK) }; })()`, 60000);
        return { ok: r.t1 - r.t0 === 2 && r.ok1 === 2 && r.du === 1 && r2.n === 1 && r2.rebar === one.h && r2.mark === r2.barMark, detail: JSON.stringify({ r, one: { h: one.h, prompt: one.prompt.slice(0, 80) }, r2 }) };
    });
    // ---------- DVDRAITHEP a200 TatCa: đường rải mới, SPACING / DISTLEN, thanh thể hiện; U trả
    await stepC("W176C", "DVDRAITHEP: thanh D1 → a = 200, vùng rải 1000 mm, TatCa → đường rải (DIST → thanh), SPACING 200 / DISTLEN 1000, 5 thanh thể hiện (DETAIL, SRC); một U trả", async () => {
        const r = await ev(`(async () => { const b = __c.counted('D1').find(x => x.type === 'LINE') || __c.counted('D1')[0], h = __c.h(b), n0 = __c.objs().length, d0 = __c.dists().length, u0 = __c.undoN();
          selEnts.clear(); const s0 = DVDAcad.reqSeq || 0; DVDCmd.run('DVDRAITHEP'); const t0 = Date.now(); while ((DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 20000) await __e.w(50); await __e.w(150);
          return { h, n0, d0, u0, prompt: DVDAcad.promptHTML ? DVDAcad.promptHTML().replace(/<[^>]+>/g, '') : '' }; })()`, 60000);
        // chọn thanh: nhấp chuột thật lên thanh
        const sp = await ev(`(async () => { const b = __c.byH(${JSON.stringify(r.h)}); const V = b.vertices || [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }]; let best = null;
          for (let i = 1; i < V.length; i++) { const L = Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); if (!best || L > best.L) best = { a: V[i - 1], b: V[i], L }; }
          const m = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }; __e.zoomTo(m.x - 300, m.y - 300, m.x + 300, m.y + 300); await __e.w(80);
          for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) { const q = { x: best.a.x + (best.b.x - best.a.x) * f, y: best.a.y + (best.b.y - best.a.y) * f }; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === b) return __e.scr(q.x, q.y); }
          return __e.scr(m.x, m.y); })()`);
        await click(sp); await sleep(300);
        const r2 = await ev(`(async () => { const s = []; for (const x of ['200', '20000,3000', '21000,3000', 'TatCa']) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); }
          await __e.idle(60000); await __c.waitCore(); const b = __c.byH(${JSON.stringify(r.h)}), k = __c.kv(b);
          const ds = __c.dists().filter(d => String(__c.kv(d).REBAR).toUpperCase() === ${JSON.stringify(r.h)});
          const det = __c.bars().filter(x => +__c.kv(x).DETAIL === 1 && String(__c.kv(x).SRC || '').toUpperCase() === ${JSON.stringify(r.h)});
          const u1 = __c.undoN(); undoEdit(); const back = { sp: __c.kv(__c.byH(${JSON.stringify(r.h)})).SPACING, det: __c.bars().filter(x => +__c.kv(x).DETAIL === 1 && String(__c.kv(x).SRC || '').toUpperCase() === ${JSON.stringify(r.h)}).length }; redoEdit();
          return { sp: +k.SPACING, len: +k.DISTLEN, dist: k.DIST ? String(k.DIST).toUpperCase() : '', dists: ds.map(d => __c.h(d)), det: det.length, du: u1 - ${r.u0}, back, mark: k.MARK }; })()`, 120000);
        return { ok: r2.sp === 200 && r2.len === 1000 && r2.dists.length === 1 && r2.dist === r2.dists[0] && r2.det - r2.back.det >= 5 && r2.du === 1, detail: JSON.stringify({ prompt: r.prompt.slice(0, 60), r2 }) };
    });
    // ---------- DVDCAPNHAT: kéo đường rải dài thêm → DISTLEN theo đường rải; DVDCAPNHATTATCA: + số thiếu + bảng thống kê
    await stepC("W176C", "DVDCAPNHAT: đường rải kéo dài 500 mm → DISTLEN của thanh theo đường rải, số thanh + tag theo; DVDCAPNHATTATCA: thanh mất số hiệu được đánh số", async () => {
        const r = await ev(`(async () => { const d = __c.dists().find(x => __c.byH(__c.kv(x).REBAR)); if (!d) return { err: 'không có đường rải' }; const b = __c.byH(__c.kv(d).REBAR), h = __c.h(b), len0 = +__c.kv(b).DISTLEN;
          const w = JSON.parse(JSON.stringify(d)); delete w.wq; if (w.type === 'LINE') { const L = Math.hypot(w.x2 - w.x1, w.y2 - w.y1); w.x2 += (w.x2 - w.x1) / L * 500; w.y2 += (w.y2 - w.y1) / L * 500; } else { const V = w.vertices, a = V[V.length - 2], z = V[V.length - 1], L = Math.hypot(z.x - a.x, z.y - a.y); z.x += (z.x - a.x) / L * 500; z.y += (z.y - a.y) / L * 500; if (Array.isArray(w.bv) && w.bv.length) { const q = w.bv[w.bv.length - 1]; q.x = z.x; q.y = z.y; } }
          DVDAcad.commit({ rep: [[d, w]] }, 'kéo đường rải (bài kiểm)'); await __e.w(100); await __c.waitCore();
          const len1 = +__c.kv(__c.byH(h)).DISTLEN; const dn = __c.dists().find(x => String(__c.kv(x).REBAR).toUpperCase() === h); const dg = dn ? JSON.stringify(__dvdrebarBridge.geomOf(dn).pts) : null, dh = dn ? __c.h(dn) : null, dtype = d.type; await __c.run('DVDCAPNHAT'); const len2 = +__c.kv(__c.byH(h)).DISTLEN, w2 = __c.tagWrong();
          // TATCA: xoá số hiệu một thanh khác → DVDCAPNHATTATCA đánh số lại
          const o = __c.counted('D1').find(x => __c.h(x) !== h); const L = DVDCAD.xdata.get(o, 'DVDRebar').map(x => x.slice()); const i = L.findIndex(x => x[0] === 1000 && String(x[1]).toUpperCase() === 'MARK'); L[i + 1][1] = ''; DVDCAD.xdata.set(o, 'DVDRebar', L);
          const oh = __c.h(o); await __c.run('DVDCAPNHATTATCA'); const om = String(__c.kv(__c.byH(oh)).MARK || '');
          return { len0, len1, len2, w2, om, dg, dh, dtype, dist: __c.kv(__c.byH(h)).DIST }; })()`, 180000);
        return { ok: !r.err && Math.abs(r.len2 - r.len1 - 500) < 1.5 && r.w2 === 0 && r.om !== "", detail: JSON.stringify(r) };
    });
    // ---------- DVDLINKTK: bảng thống kê đã chèn → đổi Φ một thanh → bảng dựng lại tại chỗ, tổng đổi
    await stepC("W176C", "DVDLINKTK: chèn bảng thống kê (DVDTHONGKE) → sửa Φ một thanh → DVDLINKTK dựng lại bảng tại chỗ (cùng khối, cùng điểm, tổng kg mới); một U trả", async () => {
        await ev("(async () => { DVDCmd.run('DVDTHONGKE'); return 1; })()");
        const t = await waitFor("(() => { const t = __e.dlgText(); return /Tổng khối lượng thép/.test(t) ? t : null; })()", 120000);
        if (!t) return { ok: false, detail: "không thấy hộp thống kê" };
        await ev("__e.clickOk('Chèn bảng')");
        await waitFor("DVDAcad.busy() && /Góc trên trái/.test(window.__prompt || '')", 60000);
        await ev("(async () => { DVDCmd.run('-40000,10000'); await __e.idle(30000); return 1; })()");
        const r = await ev(`(async () => { const tab = () => { const P = modelEntities.filter(e => e.bm && /^DVDR_TK_/.test(e.bm.name)); const tx = P.filter(e => e.type === 'TEXT').map(e => String(e.text)); return { n: P.length, blk: P[0] && P[0].bm.name, at: P[0] && [P[0].bm.e, P[0].bm.f], kg: tx.filter(s => /^[\\d.,]+$/.test(s)).slice(-1)[0], texts: tx.length }; };
          const t0 = tab(); const b = __c.counted('D1').find(x => +__c.kv(x).DIA !== 25); const h = __c.h(b);
          const L = DVDCAD.xdata.get(b, 'DVDRebar').map(x => x.slice()); const i = L.findIndex(x => x[0] === 1000 && String(x[1]).toUpperCase() === 'DIA'); L[i + 1][1] = 25; DVDCAD.xdata.set(b, 'DVDRebar', L);
          const u0 = __c.undoN(); await __c.run('DVDLINKTK'); const t1 = tab(), u1 = __c.undoN(); undoEdit(); const t2 = tab(); redoEdit();
          return { t0, t1, t2, du: u1 - u0 }; })()`, 180000);
        return { ok: r.t0.n > 20 && r.t1.n > 20 && r.t1.blk === r.t0.blk && JSON.stringify(r.t1.at) === JSON.stringify(r.t0.at) && r.t1.kg !== r.t0.kg && r.du === 1 && r.t2.kg === r.t0.kg, detail: JSON.stringify(r) };
    });
    // ---------- DVDGANCK Nhap + tiêu đề chữ
    await stepC("W176C", "DVDGANCK: tiêu đề chữ \"DẦM DX9 (SL=3)\" (parseTitle) → chọn 2 thanh → MEMBER = DX9, MEMBERCOUNT = 3, tag theo; Nhap → tên gõ tay", async () => {
        const r = await ev(`(async () => { DVDCAD.addText({ x: -20000, y: -20000 }, 'DẦM DX9 (SL=3)', 250); await __e.w(100); const t = modelEntities.filter(e => e.type === 'TEXT' && /DX9/.test(e.text)).pop(); if (!t) return { err: 'không có chữ tiêu đề' };
          const two = __c.counted('D1').slice(0, 2), hs = two.map(x => __c.h(x)); __c.sel(two); DVDCmd.run('DVDGANCK'); await __e.w(250);
          __e.zoomTo(t.x - 500, t.y - 500, t.x + 6000, t.y + 1500); await __e.w(80); return { hs, at: __e.scr(t.x + 300, t.y + 100) }; })()`, 60000);
        if (r.err) return { ok: false, detail: r.err };
        await click(r.at); await sleep(500);
        const r2 = await ev(`(async () => { await __e.w(300); const hs = ${JSON.stringify(r.hs)}; await __e.idle(30000); await __c.waitCore();
          const got = hs.map(h => { const k = __c.kv(__c.byH(h)); return k.MEMBER + '×' + k.MEMBERCOUNT; });
          const o = __c.counted('D1')[2]; const oh = __c.h(o); __c.sel([o]); await __c.run('DVDGANCK', 'Nhap', 'DY7', '2'); const k2 = __c.kv(__c.byH(oh));
          return { got, nhap: k2.MEMBER + '×' + k2.MEMBERCOUNT }; })()`, 120000);
        return { ok: r2.got.every(x => x === "DX9×3") && r2.nhap === "DY7×2", detail: JSON.stringify(r2) + " · " + (await msg()).slice(-300) };
    });
    // ---------- DVDNHOMTHEP / DVDHUYNHOM: 2 thanh giống nhau (chép thống kê) → nhóm → bản thể hiện + COUNT tổng → hủy nhóm
    await stepC("W176C", "DVDNHOMTHEP: thanh + bản chép thống kê → nhóm (thanh chính COUNT = tổng, bản kia DETAIL / SRC); DVDHUYNHOM → hai thanh đếm riêng", async () => {
        const r = await ev(`(async () => { const b = __c.counted().find(x => x.type === 'LINE' && !__c.kv(x).DIST && !+__c.kv(x).SPACING) || __c.counted().find(x => !__c.kv(x).DIST), h = __c.h(b), c0 = +__c.kv(b).COUNT;
          const n0 = __c.bars().length; window.__prompt = ''; __c.sel([b]); DVDCmd.run('DVDCHEPTHEP'); await __e.w(150); DVDCmd.run('ThongKe');
          const t0 = Date.now(); while (!(DVDAcad.busy() && /điểm gốc/i.test(window.__prompt || '')) && Date.now() - t0 < 15000) await __e.w(80); DVDCmd.run('0,0'); await __e.w(90); DVDCmd.run('0,-25000'); await __e.w(90); DVDCmd.run(''); await __e.idle(); await __c.waitCore();
          const cp = __c.bars().slice(n0).find(x => +__c.kv(x).DETAIL !== 1); if (!cp) return { err: 'không chép được thanh thống kê' }; const ch = __c.h(cp);
          __c.sel([b, cp]); DVDCmd.run('DVDNHOMTHEP'); await __e.w(200); return { h, ch, c0 }; })()`, 120000);
        if (r.err) return { ok: false, detail: r.err };
        // thanh chính: nhấp chuột thật
        const sp = await ev(`(async () => { const b = __c.byH(${JSON.stringify(r.h)}); const p = b.type === 'LINE' ? { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 } : b.vertices[0]; __e.zoomTo(p.x - 300, p.y - 300, p.x + 300, p.y + 300); await __e.w(80);
          for (const f of [0.5, 0.45, 0.55, 0.35, 0.65]) { const q = b.type === 'LINE' ? { x: b.x1 + (b.x2 - b.x1) * f, y: b.y1 + (b.y2 - b.y1) * f } : p; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === b) return __e.scr(q.x, q.y); } return __e.scr(p.x, p.y); })()`);
        await click(sp); await sleep(300);
        const r2 = await ev(`(async () => { await __e.idle(30000); await __c.waitCore(); const k = __c.kv(__c.byH(${JSON.stringify(r.h)})), kc = __c.kv(__c.byH(${JSON.stringify(r.ch)}));
          const g = { count: +k.COUNT, grp: +(k.GROUP || 0), cdet: +kc.DETAIL, csrc: String(kc.SRC || '').toUpperCase() };
          __c.sel([__c.byH(${JSON.stringify(r.ch)})]); await __c.run('DVDHUYNHOM'); const k2 = __c.kv(__c.byH(${JSON.stringify(r.h)})), kc2 = __c.kv(__c.byH(${JSON.stringify(r.ch)}));
          return { g, u: { count: +k2.COUNT, cdet: +kc2.DETAIL, ccount: +kc2.COUNT, cmark: kc2.MARK } }; })()`, 120000);
        return { ok: r2.g.count === 2 * r.c0 && r2.g.cdet === 1 && r2.g.csrc === r.h && r2.u.count === r.c0 && r2.u.cdet === 0 && r2.u.ccount === r.c0, detail: JSON.stringify({ r, r2 }) };
    });
    // ---------- DVDTIMTHEP / DVDLOC
    await stepC("W176C", "DVDTIMTHEP: cấu kiện D1, Φ 10-30 → findBars: dòng thép (số thanh, kg) → Chọn thép chọn đúng thanh; DVDLOC Tag → chọn mọi tag", async () => {
        const r = await ev(`(async () => { selEnts.clear(); DVDCmd.run('DVDTIMTHEP'); const t0 = Date.now(); while (!document.querySelector('.overlay [data-k=member]') && Date.now() - t0 < 30000) await __e.w(80);
          const set = (k, v) => { const i = document.querySelector('.overlay [data-k=' + k + ']'); if (i) i.value = v; }; set('member', 'D1'); set('mark', '*'); set('dia', '10-30'); await __e.clickOk('Tìm');
          const t1 = Date.now(); while (!__e.okBtn('Chọn thép') && Date.now() - t1 < 60000) await __e.w(100); const txt = __e.dlgText(); await __e.clickOk('Chọn thép'); await __e.idle(); await __e.w(300);
          const sel = [...new Set([...selEnts].map(e => e.grp || e))]; const want = __c.counted('D1').filter(x => +__c.kv(x).DIA >= 10 && +__c.kv(x).DIA <= 30);
          const okSel = want.every(w => [...selEnts].includes(w)) && sel.every(e => __c.kv(e).TYPE === 'REBAR');
          selEnts.clear(); DVDCmd.run('DVDLOC'); const t2 = Date.now(); while (!document.querySelector('.overlay [data-k=TAG]') && Date.now() - t2 < 30000) await __e.w(80);
          for (const i of document.querySelectorAll('.overlay [data-k]')) i.checked = i.dataset.k === 'TAG'; await __e.clickOk('Làm'); await __e.idle(); await __e.w(300);
          const tags = new Set([...selEnts].filter(e => __c.kv(e).TYPE === 'TAG').map(e => e.grp || e)).size;
          return { rows: (txt.match(/\\n/g) || []).length, head: txt.replace(/\\s+/g, ' ').slice(0, 200), sel: sel.length, want: want.length, okSel, tags, allTags: __c.tags().length }; })()`, 120000);
        return { ok: r.okSel && r.sel === r.want && r.tags === r.allTags && r.tags > 0, detail: JSON.stringify(r) };
    });
    // ---------- thẻ ribbon: nút mới trỏ lệnh có thật, panel Kiểm Tra
    await stepC("W176C", "ribbon DVD Rebar: Thép (Tag, Rải, Gán CK, Nhóm, Cập nhật ▾), Kiểm Tra (Tìm thép, Lọc), Thống kê ▾ Link thống kê — mọi nút trỏ lệnh có thật; DVDCHUACOWEB không còn liệt kê", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const flat = []; for (const p of T.panels) for (const it of p.items) for (const x of it.t === 'col' ? it.items : [it]) { flat.push(x.cmd); for (const m of x.menu || []) if (m) flat.push(m[0]); }
          const want = ['DVDTAG', 'DVDRAITHEP', 'DVDSOHIEU', 'DVDCAPNHAT', 'DVDCAPNHATTATCA', 'DVDLINKTK', 'DVDGANCK', 'DVDNHOMTHEP', 'DVDHUYNHOM', 'DVDTIMTHEP', 'DVDLOC'];
          const has = c => DVDCmd.commands.some(x => x.k.includes(c)); return { miss: want.filter(c => !flat.includes(c)), dead: [...new Set(flat)].filter(c => !has(c)), panels: T.panels.map(p => p.vi) }; })()`);
        return { ok: !r.miss.length && !r.dead.length && r.panels.includes("Kiểm Tra"), detail: JSON.stringify(r) };
    });
    // ---------- lưu–mở
    await stepC("W176C", "lưu DXF 2018 + DWG 2018 sau các lệnh → mở lại: số đối tượng thép theo loại, 1005 trỏ được, tag đúng số hiệu", async () => {
        const r = await ev(`(async () => { const st = () => { const t = {}, badK = {}; let ok = 0, bad = 0; for (const e of __c.objs()) { const k = __c.kv(e).TYPE; t[k] = (t[k] || 0) + 1; const L = DVDCAD.xdata.get(e, 'DVDRebar') || []; for (let i = 0; i < L.length; i++) { const it = L[i]; if (it[0] === 1005 && String(it[1]) !== '0') { if (__c.byH(it[1])) ok++; else { bad++; const key = k + '.' + (L[i - 1] ? L[i - 1][1] : '?'); badK[key] = (badK[key] || 0) + 1; } } } } return { t, ok, bad, badK, wrong: __c.tagWrong() }; };
          const s0 = st(); const t = __e.dxf(); window.__w1 = t; await __e.openDxf(t, 'w176c.dxf'); await __e.w(400); const s1 = st(); const u8 = __e.dwg('R2018'); window.__w2 = __e.b64(u8); await __e.openDwg(u8, 'w176c.dwg'); await __e.w(500); const s2 = st();
          return { s0, s1, s2 }; })()`, 240000);
        saveText("w176c_r2018.dxf", await getBig("window.__w1")); saveB64("w176c_r2018.dwg", await getBig("window.__w2"));
        const same = (a, b) => JSON.stringify(Object.entries(a.t).sort()) === JSON.stringify(Object.entries(b.t).sort()) && a.ok === b.ok;
        return { ok: same(r.s0, r.s1) && same(r.s0, r.s2) && r.s1.bad === r.s0.bad && r.s2.wrong === 0, detail: JSON.stringify(r).slice(0, 700) };
    });
}
