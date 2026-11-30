// Đợt 177 (nhánh M): lệnh Cấu kiện còn lại / Kiểm tra / Hệ thống của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web177M: checkDrawing, clashCheck, model3d,
// exportIfc, cleanupScan, copyMember, searchCommands, library, beamSection). Gọi từ run.mjs (--m177): m177Tests(ctx).
//   lệnh chạy như người dùng (gõ lệnh, từ khoá, điểm, nhấp chọn); hộp thoại báo cáo tắt bằng window.__dvdrebarM177.state.quiet (kết quả đọc từ state.last).

const PAGE = `(() => { if (window.__m) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge, M = () => window.__dvdrebarM177;
  window.__m = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    objs() { return B().rebarObjs(); }, h(e) { return B().hOf(e); }, byH(h) { return B().byH(h); },
    bars(member) { return this.objs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    counted(member) { return this.bars(member).filter(e => +this.kv(e).DETAIL !== 1); },
    tags() { return this.objs().filter(e => this.kv(e).TYPE === 'TAG'); },
    members() { return B().db.members.map(r => r.kind + ':' + r.name); },
    last() { return M().state.last; },
    async waitCore(ms = 60000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 60000) await __e.w(40); await __e.w(60); } await __e.idle(120000); return this.waitCore(); },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    // điểm màn hình trên đoạn dài nhất của một đối tượng thuộc cấu kiện (nhấp chọn được bằng pickEntity)
    async screenOn(e) { const V = e.vertices || [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]; let best = null;
      for (let i = 1; i < V.length; i++) { const L = Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); if (!best || L > best.L) best = { a: V[i - 1], b: V[i], L }; }
      const m = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }; __e.zoomTo(m.x - 1500, m.y - 1500, m.x + 1500, m.y + 1500); await __e.w(100);
      for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) { const q = { x: best.a.x + (best.b.x - best.a.x) * f, y: best.a.y + (best.b.y - best.a.y) * f }; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === e) return Object.assign(__e.scr(q.x, q.y), { wx: q.x, wy: q.y }); }
      return Object.assign(__e.scr(m.x, m.y), { wx: m.x, wy: m.y }); },
    undoN() { return editUndoStack.length; }
  }; return 1; })()`;

export async function m177Tests({ step, ev, waitFor, click, B, sleep, saveText }) {
    await ev(PAGE);
    const stepM = (n, f) => step("M177", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev("(async () => { await __e.fresh(); window.__dvdrebarM177.state.quiet = true; return 1; })()");
    await stepM("ribbon: nút Đợt 177 M trên thẻ DVD Rebar (Kiểm Tra, Mô Hình 3D, Mặt cắt / Chép dầm, Quản lý cột / vách / đặc biệt, Rải đai, Tìm lệnh, Thư viện thép, Có gì mới…) + đã bỏ khỏi DVDCHUACOWEB", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const cmds = new Set(); const walk = it => { if (!it) return; if (Array.isArray(it)) { if (typeof it[0] === 'string') cmds.add(it[0]); else it.forEach(walk); return; } if (it.cmd) cmds.add(it.cmd); for (const k of ['items', 'menu', 'panels']) if (it[k]) walk(it[k]); }; walk(T && T.panels);
          const need = ${JSON.stringify(["DVDKIEMTRA", "DVDVACHAM", "DVDDONDULIEU", "DVDMOHINH3D", "DVDXUATIFC", "DVDMATCAT", "DVDCHEPDAM", "DVDQLCOT", "DVDQLVACH", "DVDQLCKDB", "DVDRAIDAI", "DVDTIMLENH", "DVDKHOTHEP", "DVDCOGIMOI", "DVDBANMOI", "DVDDUANMAU"])};
          const miss = need.filter(c => !cmds.has(c)), noCmd = need.filter(c => !DVDCmd.commands.some(x => x.k.includes(c)));
          window.__dvdrebarM177.prune(); DVDCmd.run('DVDCHUACOWEB'); const txt = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove();
          const still = ['Kiểm tra bản vẽ', 'Va chạm thép', 'Dọn dữ liệu', 'Mô hình 3D', 'Tìm lệnh', 'Thư viện thép', 'Dự án mẫu', 'Chép dầm', 'Rải thép đai'].filter(s => txt.includes(s));
          return { miss, noCmd, still, etabs: txt.includes('Xuất ETABS'), n: cmds.size }; })()`);
        return { ok: r.miss.length === 0 && r.noCmd.length === 0 && r.still.length === 0 && r.etabs, detail: JSON.stringify(r) };
    });
    await stepM("chuẩn bị: DVDVEDAM D1 tại 0,0 + DVDVECOT C1 tại 40000,0 (chèn rời, lõi thật)", async () => {
        const a = await ev("__m.draw('DVDVEDAM', '0,0')", 200000), b = await ev("__m.draw('DVDVECOT', '40000,0')", 200000);
        const r = await ev("({ m: __m.members(), d1: __m.counted('D1').length, c1: __m.counted('C1').length, tags: __m.tags().length })");
        return { ok: a === "ok" && b === "ok" && r.d1 > 4 && r.c1 >= 2, detail: a + " / " + b + " · " + JSON.stringify(r) };
    });
    await stepM("DVDKIEMTRA: lõi DrawingCheckCore — bản vẽ vừa vẽ không lỗi; sửa Φ một thanh cùng số hiệu → lỗi 'Số hiệu' đúng handle", async () => {
        const r = await ev(`(async () => { await __m.run('DVDKIEMTRA'); const a = __m.last(); const s0 = a && a.res.summary, e0 = a ? a.res.items.filter(i => i.level === 'Lỗi').length : -1;
          const b = __m.counted('D1').find(x => __m.kv(x).MARK && __m.counted('D1').filter(y => __m.kv(y).MARK === __m.kv(x).MARK).length > 1) || __m.counted('D1')[0], h = __m.h(b);
          const L = DVDCAD.xdata.get(b, 'DVDRebar').map(x => x.slice()); const i = L.findIndex(x => x[0] === 1000 && String(x[1]).toUpperCase() === 'DIA'); L[i + 1][1] = +L[i + 1][1] + 6; DVDCAD.xdata.set(b, 'DVDRebar', L);
          await __m.run('DVDKIEMTRA'); const c = __m.last(); const err = c.res.items.filter(i => i.level === 'Lỗi' && i.group === 'Số hiệu');
          L[i + 1][1] = +L[i + 1][1] - 6; DVDCAD.xdata.set(b, 'DVDRebar', L);
          return { s0, e0, s1: c.res.summary, err: err.length, hit: err.some(i => [h].includes(String(i.handle).toUpperCase()) || !!__m.byH(i.handle)), bars: c.res.bars, members: c.res.members }; })()`, 240000);
        return { ok: !!r.s0 && r.e0 === 0 && r.err >= 1 && r.hit && r.bars > 10 && r.members === 2, detail: JSON.stringify(r) };
    });
    await stepM("DVDVACHAM TatCa: lõi ClashEngine trên mô hình 3D D1 + C1 (tóm tắt, quy tắc, mục va chạm)", async () => {
        const r = await ev(`(async () => { await __m.run('DVDVACHAM', 'TatCa'); const a = __m.last(); return a && a.cmd === 'DVDVACHAM' ? { s: a.res.summary, n: a.res.clashes.length, m: a.res.members, b: a.res.bars, rules: a.res.rules } : { err: JSON.stringify(a).slice(0, 200) }; })()`, 240000);
        return { ok: /^Va chạm thép:/.test(r.s || "") && r.m === 2 && r.b > 50, detail: JSON.stringify(r) };
    });
    await stepM("DVDMOHINH3D: mô hình 3D các cấu kiện (JSON khung xem 3D web) + DVDXUATIFC Co: IFC 2x3 có cấu kiện + thép", async () => {
        const r = await ev(`(async () => { await __m.run('DVDMOHINH3D'); const a = __m.last(); await __m.run('DVDXUATIFC', 'Co'); const b = __m.last(); return { m3d: a && a.res, ifc: b && b.res }; })()`, 300000);
        return { ok: r.m3d && r.m3d.members === 2 && r.m3d.size > 1000 && r.ifc && /^ISO-10303-21/.test(r.ifc.head) && r.ifc.elements === 2 && r.ifc.bars > 50, detail: JSON.stringify(r) };
    });
    await stepM("DVDTIMLENH: lõi CommandSearchCore trên lệnh add-in — 've dam' → DVDVEDAM, 'kiem tra' → DVDKIEMTRA, 'thu vien thep' → DVDKHOTHEP", async () => {
        const r = await ev(`(async () => { const F = window.__dvdrebarM177.find, C = { log: () => {} }; const a = await F(C, 've dam'), b = await F(C, 'kiem tra'), c = await F(C, 'thu vien thep'); return { a: a.hits.slice(0, 3), b: b.hits.slice(0, 3), c: c.hits.slice(0, 3) }; })()`, 120000);
        return { ok: r.a[0] === "DVDVEDAM" && r.b.includes("DVDKIEMTRA") && r.c[0] === "DVDKHOTHEP", detail: JSON.stringify(r) };
    });
    await stepM("DVDMATCAT Tao: nhấp trên mặt dọc D1 → lõi BeamSectionCore thêm mặt cắt tại đúng hoành độ → D1 vẽ lại tại chỗ (một U trả)", async () => {
        const pre = await ev(`(async () => { const b = __m.counted('D1').filter(x => x.type === 'LINE' || (x.vertices && x.vertices.length >= 2)).sort((p, q) => { const L = e => { const V = e.vertices || [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]; return Math.abs(V[V.length - 1].x - V[0].x); }; return L(q) - L(p); })[0];
          const s = await __m.screenOn(b); const u0 = __m.undoN(); DVDCmd.run('DVDMATCAT'); await __e.w(250); DVDCmd.run('Tao'); await __e.w(300); return { s, u0 }; })()`, 60000);
        await click(pre.s); await sleep(400);
        const r = await ev(`(async () => { await __e.idle(120000); await __m.waitCore(); const a = __m.last(); return a && a.cmd === 'DVDMATCAT' ? { msg: a.res.message, secs: a.res.sections.map(s => s.x), du: __m.undoN() - ${pre.u0}, d1: __m.counted('D1').length, text: a.x.text.slice(0, 120) } : { err: (window.__clog || []).slice(-4).join(' ¶ ') }; })()`, 180000);
        const near = (r.secs || []).some(x => Math.abs(x - pre.s.wx) < 600);
        return { ok: /thêm mặt cắt/.test(r.msg || "") && near && r.du === 1 && r.d1 > 4, detail: JSON.stringify(Object.assign({ wx: pre.s.wx }, r)) };
    });
    await stepM("DVDCHEPDAM DanhSach D1 → tên gợi ý D2 → điểm vẽ: dầm D2 mới (rời), D1 giữ nguyên", async () => {
        const r = await ev(`(async () => { const n0 = __m.members().length; await __m.run('DVDCHEPDAM', 'DanhSach', 'D1', '', '0,-40000'); return { n0, m: __m.members(), d2: __m.counted('D2').length, d1: __m.counted('D1').length, last: __m.last() }; })()`, 240000);
        return { ok: r.m.includes("beam:D2") && r.d2 > 4 && r.d1 > 4 && r.m.length === r.n0 + 1, detail: JSON.stringify(r) };
    });
    await stepM("DVDQLCOT / DVDQLVACH / DVDQLCKDB: danh sách theo loại (C1 / không vách / không cấu kiện đặc biệt) + DVDKHOTHEP / DVDCOGIMOI / DVDBANMOI", async () => {
        const r = await ev(`(async () => { const o = {}; for (const c of ['DVDQLCOT', 'DVDQLVACH', 'DVDQLCKDB', 'DVDKHOTHEP', 'DVDCOGIMOI', 'DVDBANMOI']) { await __m.run(c); o[c] = __m.last(); } return o; })()`, 180000);
        return { ok: r.DVDQLCOT.n === 1 && r.DVDQLCOT.names[0] === "C1" && r.DVDQLVACH.n === 0 && r.DVDQLCKDB.n === 0 && r.DVDKHOTHEP.res.sizes.length > 5 && r.DVDCOGIMOI.n >= 1 && r.DVDBANMOI.cmd === "DVDBANMOI",
            detail: JSON.stringify({ ql: [r.DVDQLCOT.names, r.DVDQLVACH.n, r.DVDQLCKDB.n], kho: r.DVDKHOTHEP.res.sizes.length, ban: r.DVDBANMOI }) };
    });
    await stepM("DVDDONDULIEU DonThua: xoá thanh có tag (tag mất thanh) → lõi CleanupCore → TatCa: xoá tag thừa; một U trả lại", async () => {
        const r = await ev(`(async () => { const t = __m.tags().find(x => __m.byH(__m.kv(x).REBAR)); const bar = __m.byH(__m.kv(t).REBAR), th = __m.h(t);
          selEnts.clear(); for (const p of (bar.grp ? modelEntities.filter(x => x.grp === bar.grp) : [bar])) selEnts.add(p); await __m.run('ERASE');
          const before = !!__m.byH(th); await __m.run('DVDDONDULIEU', 'DonThua', 'TatCa'); const a = __m.last(); const after = !!__m.byH(th);
          undoEdit(); const back = !!__m.byH(th); redoEdit();
          return { before, after, back, groups: a && a.res.groups && a.res.groups.filter(g => g.count).map(g => g.key + ':' + g.count), msg: a && a.res.message }; })()`, 240000);
        return { ok: r.before && !r.after && r.back && (r.groups || []).some(g => /^tags:/.test(g)), detail: JSON.stringify(r) };
    });
    await stepM("DVDDUANMAU: dự án mẫu (dầm, cột, móng cọc, móng đơn, cầu thang) vẽ rời từ một điểm", async () => {
        const r = await ev(`(async () => { const n0 = __m.members().length; await __m.run('DVDDUANMAU'); const a = __m.last(); return { n0, n1: __m.members().length, made: a && a.made }; })()`, 300000);
        return { ok: r.n1 - r.n0 === 5 && r.made && r.made.length === 5, detail: JSON.stringify(r) };
    });
    await ev("(() => { window.__dvdrebarM177.state.quiet = false; return 1; })()");
}
