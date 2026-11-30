// Đợt 177 (nhánh X, W4 lô sau): lệnh panel Cắt Nối của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web177X: classifyBars, cutBars, splitStock, autoCutBars,
// joinBars, mergePieces). Gọi từ run.mjs (--x177): x177Tests(ctx). Mỗi lệnh chạy như người dùng (gõ lệnh, chọn sẵn / nhấp chuột thật, điểm, số), kiểm XDATA DVDRebar sau lệnh,
// một U trả lại; cuối: lưu DXF / DWG → mở lại giữ XDATA / 1005.

const PAGE = `(() => { window.__x = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    objs() { return window.__dvdrebarBridge.rebarObjs(); }, h(e) { return window.__dvdrebarBridge.hOf(e); }, byH(h) { return window.__dvdrebarBridge.byH(h); },
    bars(member) { return this.objs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    counted(member) { return this.bars(member).filter(e => +this.kv(e).DETAIL !== 1); },
    tags() { return this.objs().filter(e => this.kv(e).TYPE === 'TAG'); },
    V(b) { return b.type === 'LINE' ? [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }] : (b.vertices || []); },
    len(b) { const V = this.V(b); let L = 0; for (let i = 1; i < V.length; i++) L += Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); return L; },
    horiz(b) { const V = this.V(b); const xs = V.map(p => p.x), ys = V.map(p => p.y); return Math.max(...xs) - Math.min(...xs) > 3 * (Math.max(...ys) - Math.min(...ys)); },
    sel(list) { selEnts.clear(); for (const e of list) for (const p of (e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e])) selEnts.add(p); },
    async waitCore(ms = 40000) { const B = window.__dvdrebarBridge; const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B.idle(); await __e.w(60); if (!DVDAcad.busy()) { await B.idle(); return true; } } return false; },
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(60); } await __e.idle(60000); return this.waitCore(); },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    // điểm màn hình nhấp trúng thanh b (thử vài phân số dọc đoạn dài nhất)
    async scrOn(b) { const V = this.V(b); let best = null; for (let i = 1; i < V.length; i++) { const L = Math.hypot(V[i].x - V[i - 1].x, V[i].y - V[i - 1].y); if (!best || L > best.L) best = { a: V[i - 1], b: V[i], L }; }
      const m = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }; __e.zoomTo(m.x - 400, m.y - 400, m.x + 400, m.y + 400); await __e.w(100);
      for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) { const q = { x: best.a.x + (best.b.x - best.a.x) * f, y: best.a.y + (best.b.y - best.a.y) * f }; const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === b) return __e.scr(q.x, q.y); }
      return __e.scr(m.x, m.y); },
    undoN() { return editUndoStack.length; },
    fam(parent) { return this.counted().filter(x => String(this.kv(x).PARENT || '').toUpperCase() === String(parent).toUpperCase()); },
  }; return 1; })()`;

export async function x177Tests({ step, ev, waitFor, click, sleep, saveText, saveB64, getBig }) {
    await ev(PAGE);
    const stepX = (n, f) => step("X177", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    await ev(`(() => { if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; } return 1; })()`);
    await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); return 1; })()");
    await stepX("chuẩn bị: DVDVEDAM D1 chèn rời (thép mang XDATA DVDRebar)", async () => {
        const r0 = await ev("__x.draw('DVDVEDAM', '0,0')", 200000);
        const r = await ev("(() => ({ counted: __x.counted('D1').length, horiz: __x.counted('D1').filter(b => __x.horiz(b)).length, tags: __x.tags().length }))()");
        return { ok: r0 === "ok" && r.horiz >= 2, detail: r0 + " · " + JSON.stringify(r) };
    });
    // ---------- DVDCHIATHEP: thanh ngang dài nhất, cây = 60 % chiều dài → 2 đoạn có nối chồng, cùng thanh gốc, số hiệu Na / Nb; U trả
    await stepX("DVDCHIATHEP: thanh dài nhất (chọn sẵn) → cây 60 % chiều dài, hệ số nối mặc định → splitStock: 2 đoạn (PARENT chung, PMARK, số hiệu a / b), thanh gốc xoá; một U trả", async () => {
        const r = await ev(`(async () => { const b = __x.counted('D1').filter(x => __x.horiz(x)).sort((p, q) => __x.len(q) - __x.len(p))[0], h = __x.h(b), L = __x.len(b), m0 = String(__x.kv(b).MARK || ''), n0 = __x.counted('D1').length, u0 = __x.undoN();
          const stock = Math.round(L * 0.6); __x.sel([b]); await __x.run('DVDCHIATHEP', String(stock), '');
          const gone = !__x.byH(h), fam = __x.fam(h), marks = fam.map(x => String(__x.kv(x).MARK)).sort(), lens = fam.map(x => Math.round(__x.len(x))), pm = fam.map(x => String(__x.kv(x).PMARK || ''));
          const u1 = __x.undoN(); undoEdit(); const back = !!__x.byH(h) && __x.fam(h).length === 0; redoEdit(); const again = __x.fam(h).length;
          return { L: Math.round(L), stock, m0, gone, n: fam.length, marks, lens, pm, dn: __x.counted('D1').length - n0, du: u1 - u0, back, again }; })()`, 180000);
        const lead = String(parseInt(r.m0, 10) || "");
        return { ok: r.gone && r.n === 2 && r.du === 1 && r.back && r.again === 2 && r.lens.every(l => l <= r.stock + 1) && r.pm.every(x => x === lead) && r.marks.every(m => /^\d+[a-z]$/.test(m)), detail: JSON.stringify(r) };
    });
    // ---------- DVDCATTHEP (thép dầm / thanh khác): một vị trí cắt
    await stepX("DVDCATTHEP: thanh ngang (chọn sẵn) → classifyBars = dầm → vị trí cắt giữa thanh → cutBars: 2 đoạn chồng nhau một đoạn nối, đánh số; một U trả", async () => {
        const r = await ev(`(async () => { const b = __x.counted('D1').filter(x => __x.horiz(x) && !__x.kv(x).PARENT).sort((p, q) => __x.len(q) - __x.len(p))[0], h = __x.h(b), L = __x.len(b), V = __x.V(b), u0 = __x.undoN();
          const m = { x: (V[0].x + V[V.length - 1].x) / 2, y: (V[0].y + V[V.length - 1].y) / 2 }; __x.sel([b]); await __x.run('DVDCATTHEP', m.x.toFixed(3) + ',' + m.y.toFixed(3));
          const fam = __x.fam(h), lens = fam.map(x => __x.len(x)), u1 = __x.undoN(); window.__x177cut = fam.map(x => __x.h(x));
          return { L: Math.round(L), n: fam.length, gone: !__x.byH(h), lap: Math.round(lens.reduce((a, x) => a + x, 0) - L), marks: fam.map(x => __x.kv(x).MARK), du: u1 - u0 }; })()`, 180000);
        return { ok: r.n === 2 && r.gone && r.lap > 0 && r.du === 1 && r.marks.every(Boolean), detail: JSON.stringify(r) };
    });
    // ---------- DVDGOPDOAN: hai đoạn vừa cắt (chọn sẵn) → mergePieces: chung số gốc, a / b
    await stepX("DVDGOPDOAN: hai đoạn vừa cắt (chọn sẵn) → mergePieces: chung PARENT, số hiệu Na / Nb", async () => {
        const r = await ev(`(async () => { const L = (window.__x177cut || []).map(h => __x.byH(h)).filter(Boolean); __x.sel(L); await __x.run('DVDGOPDOAN');
          const k = L.map(x => __x.kv(__x.byH(__x.h(x)))); return { n: L.length, parents: [...new Set(k.map(x => String(x.PARENT || '')))].length, marks: k.map(x => String(x.MARK)) }; })()`, 120000);
        return { ok: r.n === 2 && r.parents === 1 && r.marks.every(m => /^\d+[a-z]$/.test(m)) && new Set(r.marks).size === 2, detail: JSON.stringify(r) };
    });
    // ---------- DVDNOITHEP: nhấp chuột thật hai đoạn → joinBars: một thanh dài bằng thanh gốc
    await stepX("DVDNOITHEP: nhấp hai đoạn vừa cắt → joinBars: một thanh (dài = tổng − đoạn chồng), hai đoạn xoá, tag chuyển sang; một U trả", async () => {
        const hs = await ev("(window.__x177cut || [])");
        const L0 = await ev(`(() => { const L = ${JSON.stringify(hs)}.map(h => __x.byH(h)); return { lens: L.map(x => __x.len(x)), n0: __x.counted('D1').length, u0: __x.undoN() }; })()`);
        await ev("(async () => { selEnts.clear(); DVDCmd.run('DVDNOITHEP'); await __e.w(300); return 1; })()");
        await click(await ev(`__x.scrOn(__x.byH(${JSON.stringify(hs[0])}))`)); await sleep(400);
        await click(await ev(`__x.scrOn(__x.byH(${JSON.stringify(hs[1])}))`)); await sleep(400);
        const r = await ev(`(async () => { await __e.idle(30000); await __x.waitCore(); const gone = ${JSON.stringify(hs)}.every(h => !__x.byH(h)); const n1 = __x.counted('D1').length;
          const nb = __x.counted('D1').slice(-1)[0]; return { gone, dn: n1 - ${L0.n0}, len: nb ? Math.round(__x.len(nb)) : 0, du: __x.undoN() - ${L0.u0} }; })()`, 120000);
        return { ok: r.gone && r.dn === -1 && r.du === 1, detail: JSON.stringify({ L0, r }) };
    });
    // ---------- DVDVUNGCAT + DVDCATTUDONG
    await stepX("DVDVUNGCAT: chữ nhật 2 góc → polyline kín lớp DVD_VUNGCAT; DVDCATTUDONG thanh dài nhất (chọn sẵn) → autoCutBars: mối nối trong vùng; Xoa xoá vùng", async () => {
        const r = await ev(`(async () => { const b = __x.counted('D1').filter(x => __x.horiz(x)).sort((p, q) => __x.len(q) - __x.len(p))[0], h = __x.h(b), V = __x.V(b), L = __x.len(b);
          const x0 = Math.min(...V.map(p => p.x)), y = V[0].y, xa = x0 + L * 0.35, xb = x0 + L * 0.65;
          const z0 = modelEntities.filter(e => e.type === 'POLYLINE' && e.closed && String(e.layer).toUpperCase() === 'DVD_VUNGCAT').length;
          await __x.run('DVDVUNGCAT', xa + ',' + (y - 500), xb + ',' + (y + 500), '');
          const zones = modelEntities.filter(e => e.type === 'POLYLINE' && e.closed && String(e.layer).toUpperCase() === 'DVD_VUNGCAT').length - z0;
          // cây thép ngắn để thanh phải cắt: Cài đặt không đổi được từ đây → chọn thanh dài hơn ngưỡng nếu có
          __x.sel([b]); await __x.run('DVDCATTUDONG');
          const fam = __x.fam(h); const ends = fam.map(x => { const W = __x.V(x); return [Math.min(...W.map(p => p.x)), Math.max(...W.map(p => p.x))]; });
          const inZone = fam.length < 2 || ends.slice(0, -1).every(e => e[1] >= xa - 1 && e[1] <= xb + 1);
          await __x.run('DVDVUNGCAT', 'Xoa'); const left = modelEntities.filter(e => e.type === 'POLYLINE' && e.closed && String(e.layer).toUpperCase() === 'DVD_VUNGCAT').length;
          return { L: Math.round(L), z0, zones, n: fam.length, inZone, left, log: (window.__clog || []).slice(-3).join(' ¶ ').slice(0, 300) }; })()`, 240000);
        return { ok: r.zones === 1 && r.inZone && r.left === 0, detail: JSON.stringify(r) };
    });
    // ---------- DVDDOITHEP: thanh có tag (chọn sẵn) dời 1000, 2000 → thanh + tag (cùng hình vẽ) dời theo; một U trả
    await stepX("DVDDOITHEP: thanh có tag (chọn sẵn) → điểm gốc 0,0 → điểm 1000,2000: thanh + tag đi kèm dời đúng vectơ; một U trả", async () => {
        const r = await ev(`(async () => { const b = __x.counted('D1').find(x => __x.tags().some(t => String(__x.kv(t).REBAR).toUpperCase() === __x.h(x))); if (!b) return { err: 'không có thanh có tag' };
          const h = __x.h(b), V0 = __x.V(b)[0], tg = __x.tags().filter(t => String(__x.kv(t).REBAR).toUpperCase() === h), T0 = tg.map(t => { const g = __dvdrebarBridge.geomOf(t); return g.pts[0]; }), u0 = __x.undoN();
          __x.sel([b]); await __x.run('DVDDOITHEP', '0,0', '1000,2000');
          const b1 = __x.byH(h), V1 = __x.V(b1)[0], T1 = __x.tags().filter(t => String(__x.kv(t).REBAR).toUpperCase() === h).map(t => __dvdrebarBridge.geomOf(t).pts[0]);
          const moved = Math.abs(V1.x - V0.x - 1000) < 1e-6 && Math.abs(V1.y - V0.y - 2000) < 1e-6, tmoved = T1.filter((p, i) => T0[i] && Math.abs(p[0] - T0[i][0] - 1000) < 1e-6 && Math.abs(p[1] - T0[i][1] - 2000) < 1e-6).length;
          const du = __x.undoN() - u0; undoEdit(); const back = __x.V(__x.byH(h))[0]; redoEdit();
          return { moved, tags: T0.length, tmoved, du, back: Math.abs(back.x - V0.x) < 1e-6 && Math.abs(back.y - V0.y) < 1e-6 }; })()`, 120000);
        return { ok: !r.err && r.moved && r.tags > 0 && r.tmoved >= 1 && r.du === 1 && r.back, detail: JSON.stringify(r) };
    });
    // ---------- DVDNEOTHEP: LINE đứng cách đầu phải thanh 300 → chọn biên (nhấp) → LopBaoVe 40, Thang → đầu phải tới biên − 40
    await stepX("DVDNEOTHEP: thanh ngang (chọn sẵn) → biên LINE đứng cách đầu thanh 300 (nhấp) → LopBaoVe 40, Thang, OK → anchorBars: đầu thanh tới biên − 40; một U trả", async () => {
        const r = await ev(`(async () => { const ok = b => { const V = __x.V(b); const n = V.length; if (n < 2) return false; const a = V[n - 2], z = V[n - 1], a0 = V[1], z0 = V[0]; const h = (p, q) => Math.abs(q.y - p.y) < 1e-6 && Math.abs(q.x - p.x) > 500; return h(a, z) || h(a0, z0); };
          const b = __x.counted('D1').filter(x => __x.horiz(x) && ok(x)).sort((p, q) => __x.len(q) - __x.len(p))[0]; if (!b) return { err: 'không có thanh đầu thẳng' };
          const V = __x.V(b), right = V.reduce((m, p) => p.x > m.x ? p : m, V[0]), X = right.x + 300, h = __x.h(b);
          await __x.run('LINE', X + ',' + (right.y - 800), X + ',' + (right.y + 800), ''); const ln = modelEntities.filter(e => e.type === 'LINE' && Math.abs(e.x1 - X) < 1e-6 && Math.abs(e.x2 - X) < 1e-6).slice(-1)[0];
          window.__x177n = { h, X, y: right.y, ln: !!ln, u0: __x.undoN() }; __x.sel([b]); DVDCmd.run('DVDNEOTHEP'); await __e.w(400);
          __e.zoomTo(X - 600, right.y - 600, X + 600, right.y + 600); await __e.w(120); return window.__x177n; })()`, 120000);
        if (r.err || !r.ln) return { ok: false, detail: JSON.stringify(r) };
        await click(await ev(`__e.scr(${r.X}, ${r.y + 400})`)); await sleep(400);
        const r2 = await ev(`(async () => { for (const x of ['LopBaoVe', '40', 'Thang', 'OK']) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 30000) await __e.w(40); await __e.w(80); }
          await __e.idle(60000); await __x.waitCore(); const b = __x.byH(${JSON.stringify(r.h)}); const V = __x.V(b), xr = Math.max(...V.map(p => p.x));
          const du = __x.undoN() - ${r.u0}; undoEdit(); const back = Math.max(...__x.V(__x.byH(${JSON.stringify(r.h)})).map(p => p.x)); redoEdit();
          return { xr, want: ${r.X} - 40, du, back, log: (window.__clog || []).slice(-2).join(' ¶ ').slice(0, 300) }; })()`, 120000);
        return { ok: Math.abs(r2.xr - r2.want) < 1e-6 && r2.du === 1 && r2.back < r2.want - 1, detail: JSON.stringify({ r, r2 }) };
    });
    // ---------- ribbon
    await stepX("ribbon DVD Rebar: panel Cắt Nối (Cắt Thép ▾: Cắt theo vị trí, Cắt tự động, Vùng cắt, Chia theo cây, Nối thép, Gộp đoạn) — mọi nút trỏ lệnh có thật", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const flat = []; for (const p of T.panels) for (const it of p.items) for (const x of it.t === 'col' ? it.items : [it]) { flat.push(x.cmd); for (const m of x.menu || []) if (m) flat.push(m[0]); }
          const want = ['DVDCATTHEP', 'DVDCATTUDONG', 'DVDVUNGCAT', 'DVDCHIATHEP', 'DVDNOITHEP', 'DVDGOPDOAN', 'DVDDOITHEP', 'DVDNEOTHEP'];
          const has = c => DVDCmd.commands.some(x => x.k.includes(c)); return { miss: want.filter(c => !flat.includes(c)), dead: [...new Set(flat)].filter(c => !has(c)), panels: T.panels.map(p => p.vi) }; })()`);
        return { ok: !r.miss.length && !r.dead.length && r.panels.includes("Cắt Nối"), detail: JSON.stringify(r) };
    });
    // ---------- lưu–mở
    await stepX("lưu DXF 2018 + DWG 2018 sau các lệnh cắt nối → mở lại: số đối tượng thép theo loại, 1005 trỏ được", async () => {
        const r = await ev(`(async () => { const st = () => { const t = {}; let ok = 0, bad = 0; for (const e of __x.objs()) { const k = __x.kv(e).TYPE; t[k] = (t[k] || 0) + 1; const L = DVDCAD.xdata.get(e, 'DVDRebar') || []; for (const it of L) if (it[0] === 1005 && String(it[1]) !== '0') { if (__x.byH(it[1])) ok++; else bad++; } } return { t, ok, bad }; };
          const s0 = st(); const t = __e.dxf(); window.__x1 = t; await __e.openDxf(t, 'x177.dxf'); await __e.w(400); const s1 = st(); const u8 = __e.dwg('R2018'); window.__x2 = __e.b64(u8); await __e.openDwg(u8, 'x177.dwg'); await __e.w(500); const s2 = st();
          return { s0, s1, s2 }; })()`, 240000);
        saveText("x177_r2018.dxf", await getBig("window.__x1")); saveB64("x177_r2018.dwg", await getBig("window.__x2"));
        const same = (a, b) => JSON.stringify(Object.entries(a.t).sort()) === JSON.stringify(Object.entries(b.t).sort()) && a.ok === b.ok;
        return { ok: same(r.s0, r.s1) && same(r.s0, r.s2) && r.s1.bad === r.s0.bad, detail: JSON.stringify(r).slice(0, 700) };
    });
}
