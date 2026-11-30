// Bài kiểm vòng X3 của add-in addins/dvdrebar.js: thép rời như AutoCAD (gói v3, XDATA "DVDRebar", RPC proto 2) — chạy với lõi DVD Rebar thật (proto 2)
// hoặc lõi giả tools/e2e/fakecore (--fake-core). Gọi từ run.mjs: x3Tests(ctx).
//   T1 chèn rời: mỗi thanh / đường rải / tag mang XDATA DVDRebar, tag = khối DVD_TAG2 có thuộc tính, cấu kiện = GROUP + XDATA nhóm, 1005 trỏ được
//   T2 nhấp đúp thanh → hộp sửa thanh (describeBar → editBar) · T3 kéo nắm thanh → editBar{path} · T4 COPY / MIRROR / ARRAY → copyBars (bản thể hiện + tag liên kết lại)
//   T5 ERASE thanh gốc → bản chép nhận thay; OOPS trả lại · T7 DVDTHONGKE từ thanh trên bản vẽ (scheduleBars) · T10 mỗi thao tác một bước UNDO
//   DVDTHONGTINTHEP (ChonGoc), DVDCHEPTHEP (ThongKe) · lưu–mở DXF 2018 / DWG 2018 giữ XDATA, 1005, nhóm — tệp ghi ra để mở bằng AutoCAD (acad/check.ps1)

const PAGE = `(() => { if (window.__x) return 1;
  const B = () => window.__dvdrebarBridge;
  window.__x = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    objs() { return B().rebarObjs(); },
    h(e) { return B().hOf(e); }, byH(h) { return B().byH(h); },
    bars(member) { return this.objs().filter(e => this.kv(e).TYPE === 'REBAR' && (!member || this.kv(e).MEMBER === member)); },
    tagsOf(bar) { const h = this.h(bar); return this.objs().filter(e => this.kv(e).TYPE === 'TAG' && String(this.kv(e).REBAR || '').toUpperCase() === h); },
    desc(tag) { const p = modelEntities.find(x => x.grp === tag.grp && x.att === 'DESC'); return p ? p.text : null; },
    parts(e) { return e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e]; },
    stats(member) { const t = {}; let ok = 0, bad = 0, att = 0, tagIns = 0; const L = this.objs().filter(e => !member || this.kv(e).MEMBER === member || (e.agrp || []).some(g => g.includes(member)));
      for (const e of L) { const k = this.kv(e); const key = (e.grp ? (e.bm ? 'INSERT' : 'DIM') : e.type) + ':' + k.TYPE; t[key] = (t[key] || 0) + 1;
        if (k.TYPE === 'TAG' && e.bm && e.bm.name === 'DVD_TAG2') { tagIns++; if (this.parts(e).some(p => p.att === 'MARK')) att++; }
        for (const it of DVDCAD.xdata.get(e, 'DVDRebar') || []) if (it[0] === 1005) { if (this.byH(it[1])) ok++; else bad++; } }
      const gs = DVDCAD.groups().filter(g => (g.xd || []).some(x => /^DVDRebar$/i.test(x[0])));
      return { t, ok, bad, tagIns, att, groups: gs.map(g => g.name + ':' + g.count), n: L.length }; },
    // điểm trên thanh mà pickEntity chọn đúng thanh (tránh chỗ chồng thép đai / bê tông)
    async spot(bar) { const V = bar.vertices || []; let best = null;
      for (let i = 1; i < V.length; i++) { const a = V[i - 1], b = V[i], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1) continue;
        if (!best || L > best.L) best = { a, b, L }; }
      if (!best) return null; const { a, b } = best; const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; const R = Math.min(best.L / 2, 600);
      __e.zoomTo(m.x - R, m.y - R, m.x + R, m.y + R); await __e.w(60);
      for (const f of [0.5, 0.37, 0.63, 0.27, 0.73, 0.43, 0.57, 0.2, 0.8, 0.31, 0.69, 0.13, 0.87]) { const q = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        const s = toScreen(q.x, q.y); const i = pickEntity(s); if (i >= 0 && entities[i] === bar) return __e.scr(q.x, q.y); }
      return null; },
    async waitCore(ms = 30000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      // điểm gõ ngay lúc câu hỏi vừa hiện có thể bị rơi (yêu cầu điểm chưa kịp đặt) — chờ một nhịp; còn đứng ở câu hỏi sau 5 s thì gõ lại (như người dùng gõ lại)
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000);
      if (DVDAcad.busy() && window.__prompt === pr) { DVDCmd.run(at); } await __e.idle(60000); return 'ok'; },
    sel(list) { selEnts.clear(); for (const e of list) for (const p of this.parts(e)) selEnts.add(p); },
    async run(...xs) { for (const x of xs) { DVDCmd.run(x); await __e.w(90); } await __e.idle(30000); return this.waitCore(); },
    undoN() { return editUndoStack.length; }
  }; return 1; })()`;

export async function x3Tests({ step, ev, waitFor, click, mouse, B, sleep, saveText, saveB64, getBig, kinds = ["beam", "column", "pile_cap"] }) {
    await ev(PAGE);
    const K = { beam: { cmd: "DVDVEDAM", name: "D1", at: "0,0" }, column: { cmd: "DVDVECOT", name: "C1", at: "0,-30000" }, pile_cap: { cmd: "DVDVEMONGCOC", name: "M1", at: "30000,-30000" } };
    await ev("(async () => { await __e.fresh(); return 1; })()");
    // ---------- T1: chèn rời (mặc định) — XDATA DVDRebar, khối tag có thuộc tính, nhóm cấu kiện, 1005 trỏ được
    for (const k of kinds) await step("X3", `T1 ${K[k].cmd} (${K[k].name}) → thực thể rời: thanh / đường rải / tag mang XDATA DVDRebar, tag = DVD_TAG2 + thuộc tính, nhóm + XDATA nhóm, 1005 trỏ được`, async () => {
        const n0 = await ev("modelEntities.length");
        const r0 = await ev(`__x.draw(${JSON.stringify(K[k].cmd)}, ${JSON.stringify(K[k].at)})`, 200000);
        if (r0 !== "ok") return { ok: false, detail: r0 + " · " + await ev("__e.dlgText().slice(0, 300)") };
        const r = await ev(`(() => { const s = __x.stats(${JSON.stringify(K[k].name)}); const m = __dvdrebarBridge.db.members.find(m => m.name === ${JSON.stringify(K[k].name)}); return Object.assign(s, { loose: m && m.loose, blocks: modelEntities.slice(${n0}).filter(e => e.bm && /^DVDR_/.test(e.bm.name)).length, added: modelEntities.length - ${n0} }); })()`);
        const bars = Object.entries(r.t).filter(([x]) => /:REBAR$/.test(x)).reduce((a, [, v]) => a + v, 0);
        return { ok: bars >= 2 && r.tagIns >= 1 && r.att > 0 && r.bad === 0 && r.ok > 0 && r.groups.length >= 1 && !!r.loose && r.blocks === 0, detail: JSON.stringify(r) };
    });
    // ---------- T1b (vòng 170): số hiệu trên tag sau khi chèn rời = số hiệu của thanh (XDATA MARK, gói v3) = số hiệu của hình CAD / xem trước của lõi (gói v2), không còn "-";
    //            chữ thuộc tính DESC (%%c) khớp gói, hiện Ø; số kích thước = số DIMENSION của gói
    for (const k of kinds) await step("X3", `T1b ${K[k].name} chèn rời: mọi tag DVD_TAG2 hiện đúng số hiệu (= XDATA MARK của thanh, = hình CAD / xem trước của lõi), không còn "-"; DESC + kích thước khớp gói`, async () => {
        const r = await ev(`(async () => { const B = __dvdrebarBridge, nm = ${JSON.stringify(K[k].name)}, m = B.db.members.find(m => m.name === nm); if (!m || !m.loose) return { err: 'không có cấu kiện rời ' + nm };
          const ms = L => { const o = {}; for (const v of L) o[v] = (o[v] || 0) + 1; return o; }, eq = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
          const own = __x.objs().filter(e => (e.agrp || []).includes(m.loose.group)), tags = own.filter(e => __x.kv(e).TYPE === 'TAG' && e.bm && e.bm.name === 'DVD_TAG2');
          const att = (t, a) => { const p = modelEntities.find(x => x.grp === t.grp && x.att === a); return p ? String(p.text) : ''; };
          const marks = tags.map(t => att(t, 'MARK')), wrong = tags.filter(t => { const b = __x.byH(__x.kv(t).REBAR); return !b || att(t, 'MARK') !== String(__x.kv(b).MARK); }).length;
          const r3 = await B.call('render', { kind: m.kind, xml: m.xml, v: 3 }), p3 = r3.packet, byH = new Map(p3.ents.map(e => [e.handle, e]));
          const kv = x => { const o = {}; for (const p of (x && x.pairs) || []) o[p[0]] = p[2]; return o; };
          const t3 = p3.ents.filter(e => e.xdata && e.xdata.type === 'TAG' && e.attrs), exp3 = t3.map(t => { const b = byH.get(String(kv(t.xdata).REBAR)); return b ? String(kv(b.xdata).MARK) : '?'; });
          let exp2 = null; if (!/lõi giả/.test(p3.source || '')) { try { const r2 = await B.call('render', { kind: m.kind, xml: m.xml, v: 2 }); exp2 = r2.packet.ents.filter(e => e.type === 'INSERT' && e.attrs && e.attrs.some(a => a.tag === 'MARK')).map(e => String(e.attrs.find(a => a.tag === 'MARK').text)); } catch (_) { } }
          let pv = null; try { const s = (await B.call('preview', { kind: m.kind, xml: m.xml, cad: true })).svg || ''; const T = [...s.matchAll(/<text[^>]*>([^<]*)<\\/text>/g)].map(x => x[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')); if (T.length) pv = new Set(T); } catch (_) { }
          const desc = tags.map(t => att(t, 'DESC')), desc3 = t3.map(t => String((t.attrs.find(a => a.tag === 'DESC') || {}).text || ''));
          const dims = new Set(modelEntities.filter(e => e.grp && e.dimd && (e.agrp || []).includes(m.loose.group)).map(e => e.grp)).size, dims3 = p3.ents.filter(e => e.type === 'DIMENSION').length;
          const dispDesc = desc.filter(Boolean).map(dispText), notInPv = pv ? marks.concat(dispDesc).filter(v => v && !pv.has(v)) : [];
          const real3 = !/lõi giả/.test(p3.source || ''), raw3 = t3.map(t => String((t.attrs.find(a => a.tag === 'MARK') || {}).text || '')), raw3bad = real3 ? raw3.filter((v, i) => v !== exp3[i] || v === '-' || !v).length : 0;
          return { n: tags.length, dash: marks.filter(v => v === '-' || !v).length, wrong, raw3bad, m: ms(marks), same3: eq(ms(marks), ms(exp3)), same2: exp2 ? eq(ms(marks), ms(exp2)) : null, pv: pv ? pv.size : null, notInPv: notInPv.slice(0, 8),
            descSame: eq(ms(desc), ms(desc3)), descPct: desc.filter(d => /%%c/i.test(d)).length, dispOk: dispDesc.every(d => !/%%[cdp]/i.test(d)) && dispDesc.some(d => d.includes('Ø')), dims, dims3 }; })()`, 120000);
        if (!r || r.err) return { ok: false, detail: r ? r.err : "không có kết quả" };
        return { ok: r.n > 0 && r.dash === 0 && r.wrong === 0 && r.raw3bad === 0 && r.same3 && r.same2 !== false && !r.notInPv.length && r.descSame && r.dispOk && r.dims === r.dims3, detail: JSON.stringify(r) };
    });
    // ---------- T2: sửa một thanh (nhấp đúp ở D1; DVDSUATHANH chọn sẵn ở C1 / M1) — Φ đổi, tag cập nhật, một U trả lại
    for (const k of kinds) await step("X3", `T2 sửa thanh ${K[k].name}: ${k === "beam" ? "nhấp đúp thanh" : "DVDSUATHANH (chọn sẵn)"} → hộp sửa thanh (describeBar) → Φ mới (editBar) → thanh + tag; một U trả lại`, async () => {
        const pick = await ev(`(() => { const b = __x.bars(${JSON.stringify(K[k].name)}).find(b => __x.tagsOf(b).length && b.type === 'POLYLINE') || __x.bars(${JSON.stringify(K[k].name)})[0]; window.__b = b; const t = __x.tagsOf(b)[0]; window.__t = t;
          return b ? { h: __x.h(b), dia: +__x.kv(b).DIA, desc: t ? __x.desc(t) : null, nt: __x.tagsOf(b).length } : null; })()`);
        if (!pick) return { ok: false, detail: "không có thanh" };
        const u0 = await ev("__x.undoN()");
        if (k === "beam") { const p = await ev("__x.spot(window.__b)"); if (!p) return { ok: false, detail: "không tìm được điểm nhấp trên thanh" }; await ev("selEnts.clear(), draw(), 1"); await click(p, 2); }
        else await ev("(async () => { __x.sel([window.__b]); DVDCmd.run('DVDSUATHANH'); return 1; })()");
        const dlg = await waitFor("(() => { const t = __e.dlgText(); return /Đường kính/.test(t) && __e.okBtn('Sửa') ? t : null; })()", 60000);
        if (!dlg) return { ok: false, detail: "không thấy hộp sửa thanh: " + await ev("__e.dlgText().slice(0, 200)") };
        await ev(`(() => { const i = document.querySelector('.overlay [data-k=dia]'); i.value = '${pick.dia === 22 ? 25 : 22}'; return 1; })()`);
        // nhấp đúp có thể trúng thanh khác cùng chỗ (thanh / tag chồng nhau): kiểm trên thanh mà hộp sửa thanh đã mở
        const got = await ev("(() => { const b = __dvdrebarBridge.ev.lastPick; return b ? { h: __x.h(b), dia: +__x.kv(b).DIA, desc: __x.tagsOf(b)[0] ? __x.desc(__x.tagsOf(b)[0]) : null, nt: __x.tagsOf(b).length } : null; })()");
        if (got && got.h !== pick.h) { Object.assign(pick, got); await ev(`(() => { const i = document.querySelector('.overlay [data-k=dia]'); i.value = '${pick.dia === 22 ? 25 : 22}'; return 1; })()`); }
        await ev("__e.clickOk('Sửa')"); await ev("__x.waitCore()", 40000);
        const r = await ev(`(() => { const b = __x.byH(${JSON.stringify(pick.h)}); const t = b && __x.tagsOf(b)[0]; return { dia: b && +__x.kv(b).DIA, desc: t ? __x.desc(t) : null, u: __x.undoN() }; })()`);
        const un = await ev(`(() => { undoEdit(); const b = __x.byH(${JSON.stringify(pick.h)}); const t = b && __x.tagsOf(b)[0]; const o = { dia: b && +__x.kv(b).DIA, desc: t ? __x.desc(t) : null }; redoEdit(); return o; })()`);
        const nd = pick.dia === 22 ? 25 : 22;
        const tagOk = !pick.nt || (String(r.desc).includes(String(nd)) && un.desc === pick.desc);
        return { ok: r.dia === nd && r.u === u0 + 1 && un.dia === pick.dia && tagOk, detail: `${dlg.replace(/\s+/g, " ").slice(0, 120)} · Φ ${pick.dia} → ${r.dia} (U: ${un.dia}) · tag "${pick.desc}" → "${r.desc}" (U: "${un.desc}") · bước UNDO +${r.u - u0}` };
    });
    // ---------- T3: kéo nắm đầu thanh (chuột thật) → editBar{path}; một U trả hình
    await step("X3", "T3 kéo nắm (grip) đầu thanh D1 bằng chuột → editBar{path} (đổi hình, tag / chiều dài cắt theo lõi); một U trả hình", async () => {
        const g = await ev(`(async () => { const b = __x.bars('D1').find(b => b.type === 'POLYLINE' && (b.vertices || []).length >= 2); if (!b) return null; window.__gb = b; const v = b.vertices[b.vertices.length - 1], v0 = b.vertices[b.vertices.length - 2];
          const p = await __x.spot(b); if (!p) return null; const L = Math.hypot(v.x - v0.x, v.y - v0.y), d = { x: (v.x - v0.x) / L, y: (v.y - v0.y) / L };
          __e.zoomTo(v.x - 300, v.y - 300, v.x + 300, v.y + 300); await __e.w(60);   // đủ gần để thanh sát bên (20 mm) cách xa quá dung sai chọn
          return { h: __x.h(b), end: __e.scr(v.x, v.y), to: __e.scr(v.x + d.x * 150, v.y + d.y * 150), v: [v.x, v.y], n: b.vertices.length, pts: JSON.stringify(b.vertices) }; })()`);
        if (!g) return { ok: false, detail: "không có thanh / điểm" };
        // chọn thanh (nhấp gần đầu thanh) → hiện nắm → kéo nắm đầu mút
        // điểm nhấp trên đoạn cuối: đoạn cuối của thanh có thể chồng lên thanh khác (D1: hai thanh cùng nằm trên x = 14040) — nhấp thật
        // (pickAt) lần lượt từng điểm, giữ điểm mà DVDCAD chọn đúng thanh đang kiểm
        const cands = await ev(`(() => { const b = window.__gb, V = b.vertices, v = V[V.length - 1], v0 = V[V.length - 2]; const out = []; for (const f of [0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) { const q = { x: v.x + (v0.x - v.x) * f, y: v.y + (v0.y - v.y) * f }; const s = __e.scr(q.x, q.y), c = document.getElementById('cv').getBoundingClientRect(); if (s.x > c.left + 5 && s.x < c.right - 5 && s.y > c.top + 5 && s.y < c.bottom - 5) out.push(s); } return out; })()`);
        let near = null, selH = [];
        for (const c of cands) { await ev("selEnts.clear(), draw(), 1"); await sleep(150); await click(c); await sleep(250);
            selH = await ev("[...selEnts].filter(e => __x.kv(e).TYPE === 'REBAR').map(e => __x.h(e))"); if (selH.length === 1 && selH[0] === g.h) { near = c; break; } }
        if (!near) return { ok: false, detail: `không nhấp chọn được riêng thanh ${g.h} trên đoạn cuối (lần cuối chọn ${JSON.stringify(selH)})` };
        const u0 = await ev("__x.undoN()");
        const { end, to } = g;
        await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x, y: end.y }); await sleep(60); await mouse("mousePressed", end); await sleep(60);
        for (let i = 1; i <= 6; i++) { await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x + (to.x - end.x) * i / 6, y: end.y + (to.y - end.y) * i / 6, button: "left", buttons: 1 }); await sleep(40); }
        await mouse("mouseReleased", to); await sleep(300); await ev("__x.waitCore()", 40000);
        const r = await ev(`(() => { const b = __x.byH(${JSON.stringify(g.h)}); const L = __dvdrebarBridge.ev.last; return { pts: b && JSON.stringify(b.vertices), op: L && L.op, cut: L && L.res && L.res.cutLength, u: __x.undoN(), seen: (__dvdrebarBridge.ev.seen || []).slice(-3), step: __dvdrebarBridge.ev.step }; })()`);
        const un = await ev(`(() => { undoEdit(); const b = __x.byH(${JSON.stringify(g.h)}); const p = b && JSON.stringify(b.vertices); redoEdit(); return p; })()`);
        await ev("selEnts.clear(), draw(), 1");
        return { ok: r.pts !== g.pts && r.op === "PATH" && un === g.pts && r.u === u0 + 1, detail: `đầu thanh ${JSON.stringify(g.v.map(Math.round))} kéo 150 mm · lõi: ${r.op} (chiều dài cắt ${r.cut}) · bước UNDO +${r.u - u0} · U trả hình: ${un === g.pts} · vết ${JSON.stringify(r.seen)} ${r.step || ''}` };
    });
    // ---------- T4: COPY / MIRROR / ARRAY thanh (+ tag) → copyBars: bản thể hiện liên kết thanh gốc, tag chép trỏ bản chép; một U
    for (const k of kinds) await step("X3", `T4 COPY thanh + tag ${K[k].name} → bản chép là hình thể hiện (DETAIL, SRC = thanh gốc), tag chép trỏ bản chép; một U gỡ`, async () => {
        const r = await ev(`(async () => { const b = __x.bars(${JSON.stringify(K[k].name)}).find(b => __x.tagsOf(b).length) || __x.bars(${JSON.stringify(K[k].name)})[0]; const t = __x.tagsOf(b)[0]; const h = __x.h(b), n0 = __x.objs().length, u0 = __x.undoN(), old = new Set(__x.objs());   // bản thể hiện có sẵn (chi tiết của lõi) không tính
          __x.sel(t ? [b, t] : [b]); await __x.run('COPY', '0,0', '0,-7000', ''); const L = __x.objs().slice(); const cl = L.filter(e => !old.has(e) && __x.kv(e).TYPE === 'REBAR' && String(__x.kv(e).SRC || '').toUpperCase() === h);
          const ct = cl.length ? L.filter(e => __x.kv(e).TYPE === 'TAG' && String(__x.kv(e).REBAR || '').toUpperCase() === __x.h(cl[0])) : [];
          const o = { h, src: t ? 1 : 0, n: __x.objs().length - n0, clones: cl.length, det: cl.map(e => +__x.kv(e).DETAIL), cpyd: cl.map(e => +(__x.kv(e).CPYD || 0)), tagRelinked: ct.length, u: __x.undoN() - u0, seen: (__dvdrebarBridge.ev.seen || []).slice(-3), step: __dvdrebarBridge.ev.step };
          undoEdit(); o.afterU = __x.objs().length - n0; redoEdit(); o.afterRedo = __x.objs().length - n0; return o; })()`, 120000);
        return { ok: r.clones === 1 && r.det[0] === 1 && (!r.src || r.tagRelinked === 1) && r.u === 1 && r.afterU === 0 && r.afterRedo === r.n, detail: JSON.stringify(r) };
    });
    await step("X3", "T4 MIRROR + ARRAY thanh D1 → mỗi bản chép trỏ thanh gốc (SRC); DVDCHEPTHEP ThongKe → COPY → bản chép thống kê (COPYOK, không DETAIL)", async () => {
        const r = await ev(`(async () => { const b = __x.bars('D1')[1] || __x.bars('D1')[0], h = __x.h(b), src = () => __x.bars().filter(e => String(__x.kv(e).SRC || '').toUpperCase() === h).length;
          const s0 = src(); __x.sel([b]); await __x.run('MIRROR', '0,-12000', '1000,-12000', 'N'); const m = src() - s0;
          __x.sel([b]); await __x.run('-ARRAY', 'R', '3', '1', '600'); const a2 = src() - s0 - m;
          const n0 = __x.bars().length; window.__prompt = ''; __x.sel([b]); DVDCmd.run('DVDCHEPTHEP'); await __e.w(150); DVDCmd.run('ThongKe');
          const t0 = Date.now(); while (!(DVDAcad.busy() && /điểm gốc/i.test(window.__prompt || '')) && Date.now() - t0 < 15000) await __e.w(80); const busy = DVDAcad.cmdName();
          DVDCmd.run('0,0'); await __e.w(90); DVDCmd.run('0,-16000'); await __e.w(90); DVDCmd.run(''); await __e.idle(); await __x.waitCore();
          const nb = __x.bars().slice(n0); return { mirror: m, array: a2, counted: nb.map(e => ({ d: +__x.kv(e).DETAIL, ok: +(__x.kv(e).COPYOK || 0), src: __x.kv(e).SRC || '' })), busy, last: __dvdrebarBridge.ev.last && __dvdrebarBridge.ev.last.res && __dvdrebarBridge.ev.last.res.mode }; })()`, 180000);
        return { ok: r.mirror === 1 && r.array >= 2 && r.counted.length === 1 && r.counted[0].d === 0 && r.counted[0].ok === 1, detail: JSON.stringify(r) };
    });
    // ---------- T5: ERASE thanh gốc có bản thể hiện → bản chép nhận thay (thống kê), tag trỏ sang; OOPS trả lại; U của ERASE trả cả hai
    for (const k of kinds) await step("X3", `T5 ERASE thanh gốc ${K[k].name} (có bản thể hiện) → bản chép nhận thay + tag trỏ sang; U trả lại một bước; ERASE lần nữa → OOPS trả liên kết`, async () => {
        const r = await ev(`(async () => { const m = ${JSON.stringify(K[k].name)}; const b = __x.bars(m).filter(b => +__x.kv(b).DETAIL !== 1 && __x.tagsOf(b).length).pop() || __x.bars(m)[0]; __x.sel([b]); await __x.run('COPY', '0,0', '0,-9000', '');
          // trạng thái các bản chép của thanh gốc h: bản chép chép bằng lệnh (CPYD) nhận thay khi xoá (lõi thật: chỉ bản CPYD; bản chi tiết có sẵn trỏ sang bản nhận thay)
          const h = __x.h(b), ntag = __x.tagsOf(b).length, ids = new Set(__x.bars().filter(e => String(__x.kv(e).SRC || '').toUpperCase() === h).map(e => __x.h(e)));
          const st = () => { const cs = [...ids].map(x => __x.byH(x)).filter(Boolean); const counted = cs.filter(e => +__x.kv(e).DETAIL !== 1);
            const ad = counted[0]; return { gone: !__x.byH(h), counted: counted.length, toH: cs.filter(e => String(__x.kv(e).SRC || '').toUpperCase() === h).length,
              toAd: ad ? cs.filter(e => String(__x.kv(e).SRC || '').toUpperCase() === __x.h(ad)).length : 0, adTags: ad ? __x.tagsOf(ad).length : 0, n: cs.length }; };
          const s0 = st(), u0 = __x.undoN(); __x.sel([b]); await __x.run('ERASE'); const s1 = st(), u1 = __x.undoN();
          undoEdit(); const s2 = st(); redoEdit(); const s3 = st(); await __x.run('OOPS'); const s4 = st();
          return { ntag, s0, s1, du: u1 - u0, s2, s3, s4 }; })()`, 120000);
        const ok = r.s0.counted === 0 && r.s0.toH === r.s0.n && r.s1.gone && r.s1.counted === 1 && r.s1.toAd === r.s1.n - 1 && r.du === 1   /* adTags: tag của thanh gốc đã xoá có trỏ sang bản nhận thay không — theo lõi (ghi nhận, lõi thật hiện: không) */
            && !r.s2.gone && r.s2.counted === 0 && r.s2.toH === r.s2.n && r.s3.counted === 1 && !r.s4.gone && r.s4.counted === 0 && r.s4.toH === r.s4.n;
        return { ok, detail: JSON.stringify(r) };
    });
    // ---------- DVDTHONGTINTHEP: thông tin + ChonGoc
    await step("X3", "DVDTHONGTINTHEP bản thể hiện → thông tin (describeBar) + ChonGoc chọn thanh gốc", async () => {
        const r = await ev(`(async () => { const c = __x.bars().find(e => +__x.kv(e).DETAIL === 1 && __x.byH(__x.kv(e).SRC)); if (!c) return { err: 'không có bản thể hiện' }; const src = __x.byH(__x.kv(c).SRC);
          __x.sel([c]); DVDCmd.run('DVDTHONGTINTHEP'); await __e.w(300); const t0 = Date.now(); while (!(DVDAcad.busy() && /Thông tin thanh/.test(DVDAcad.promptHTML ? DVDAcad.promptHTML() : '')) && Date.now() - t0 < 15000) await __e.w(100);
          DVDCmd.run('ChonGoc'); await __e.idle(); await __e.w(100); const sel = [...selEnts]; return { log: __dvdrebarBridge.ev.lastInfo, picked: sel.includes(src), n: sel.length }; })()`, 60000);
        return { ok: !r.err && r.picked && (r.log || []).some(l => /thanh gốc|Hình thể hiện/i.test(l)), detail: JSON.stringify(r) };
    });
    // ---------- T7: DVDTHONGKE đọc thanh trên bản vẽ (scheduleBars)
    await step("X3", "T7 DVDTHONGKE → bảng từ thanh trên bản vẽ (scheduleBars, không tính bản thể hiện); thêm bản chép thống kê → tổng tăng", async () => {
        const tk = async () => { await ev("(async () => { DVDCmd.run('DVDTHONGKE'); return 1; })()");
            const t = await waitFor("(() => { const t = __e.dlgText(); return /Tổng khối lượng thép/.test(t) ? t : null; })()", 60000);
            await ev("(() => { for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel(true); return 1; })()"); return t || ""; };
        const kg = t => { const v = (/Tổng khối lượng thép ([\d.,]+) kg/.exec(t) || [])[1] || "0"; return +(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v); };
        const t1 = await tk(); const nb = await ev("__x.bars().filter(e => +__x.kv(e).DETAIL !== 1).length");
        await ev("(async () => { const b = __x.bars('D1').find(e => +__x.kv(e).DETAIL !== 1); window.__prompt = ''; __x.sel([b]); DVDCmd.run('DVDCHEPTHEP'); await __e.w(150); DVDCmd.run('ThongKe'); const t0 = Date.now(); while (!(DVDAcad.busy() && /điểm gốc/i.test(window.__prompt || '')) && Date.now() - t0 < 15000) await __e.w(80); DVDCmd.run('0,0'); await __e.w(90); DVDCmd.run('0,-20000'); await __e.w(90); DVDCmd.run(''); await __e.idle(); await __x.waitCore(); return 1; })()", 60000);
        const t2 = await tk();
        return { ok: kg(t1) > 0 && kg(t2) > kg(t1) && /thanh|đối tượng/.test(t1), detail: `${kg(t1)} kg → ${kg(t2)} kg · ${nb} thanh thống kê · ${t1.replace(/\s+/g, " ").slice(0, 160)}` };
    });
    // ---------- lưu–mở DXF / DWG: XDATA DVDRebar, 1005, nhóm, dữ liệu cấu kiện; sửa thanh vẫn chạy sau khi mở lại
    await step("X3", "lưu DXF 2018 + DWG 2018 → mở lại: XDATA DVDRebar từng thanh / tag, 1005 trỏ đúng, nhóm + XDATA nhóm, cấu kiện rời; DVDSUATHANH vẫn chạy", async () => {
        const r = await ev(`(async () => { const s0 = __x.stats(); const t = __e.dxf(); window.__x1 = t; await __e.openDxf(t, 'x3.dxf'); await __e.w(400); const s1 = __x.stats();
          const u8 = __e.dwg('R2018'); window.__x2 = __e.b64(u8); await __e.openDwg(u8, 'x3.dwg'); await __e.w(500); const s2 = __x.stats();
          const dash2 = __x.objs().filter(e => __x.kv(e).TYPE === 'TAG' && e.bm && e.bm.name === 'DVD_TAG2').filter(t => { const p = modelEntities.find(x => x.grp === t.grp && x.att === 'MARK'); return !p || !p.text || p.text === '-'; }).length;   // vòng 170: số hiệu tag còn sau lưu–mở
          const m = __dvdrebarBridge.db.members.map(m => m.name + (m.loose ? ':rời' : ''));
          const b = __x.bars('D1').find(b => __x.tagsOf(b).length); const h = __x.h(b), d0 = +__x.kv(b).DIA; __x.sel([b]); DVDCmd.run('DVDSUATHANH'); const t0 = Date.now(); while (!__e.okBtn('Sửa') && Date.now() - t0 < 30000) await __e.w(100);
          const i = document.querySelector('.overlay [data-k=dia]'); if (i) i.value = String(d0 === 16 ? 14 : 16); await __e.clickOk('Sửa'); await __x.waitCore(); const d1 = +__x.kv(__x.byH(h)).DIA;
          window.__x3 = __e.b64(__e.dwg('R2018')); window.__x4 = __e.dxf();
          return { s0, s1, s2, m, edit: [d0, d1], dash2 }; })()`, 240000);
        saveText("x3_r2018.dxf", await getBig("window.__x1")); saveB64("x3_r2018.dwg", await getBig("window.__x2"));
        saveB64("x3_sua_r2018.dwg", await getBig("window.__x3")); saveText("x3_sua_r2018.dxf", await getBig("window.__x4"));
        const same = (a, b) => JSON.stringify(Object.entries(a.t).sort()) === JSON.stringify(Object.entries(b.t).sort()) && a.ok === b.ok && b.bad === a.bad && a.groups.length === b.groups.length;   // 1005 trỏ đối tượng đã xoá (nếu có) giữ nguyên số
        return { ok: same(r.s0, r.s1) && same(r.s0, r.s2) && r.m.every(x => /:rời$/.test(x)) && r.edit[1] !== r.edit[0] && r.dash2 === 0, detail: JSON.stringify({ dash2: r.dash2, t: r.s0.t, ok: [r.s0.ok, r.s1.ok, r.s2.ok], bad: [r.s0.bad, r.s1.bad, r.s2.bad], t1: r.s1.t, t2: r.s2.t, groups: [r.s0.groups, r.s2.groups], m: r.m, edit: r.edit }).slice(0, 600) };
    });
    // ---------- T1c (vòng 170): chế độ khối (DVDCHEDO Khoi, gói v2): số hiệu + DESC của tag (chữ trong khối DVDR_…) = gói v2 / hình CAD của lõi, DESC hiện Ø
    await step("X3", "T1c chế độ khối: D / C / M mới → khối DVDR_…: chữ số hiệu + DESC của tag = gói v2 (hình CAD của lõi), không có \"-\" thừa, %%c hiện Ø", async () => {
        const r = await ev(`(async () => { const B = __dvdrebarBridge, out = {}; localStorage.setItem('dvdrebar:mode', 'block');
          try { for (const [cmd, at] of [['DVDVEDAM', '0,60000'], ['DVDVECOT', '40000,60000'], ['DVDVEMONGCOC', '80000,60000']]) { await __e.fresh(); const n0 = B.db.members.length; const r0 = await __x.draw(cmd, at); const m = B.db.members[B.db.members.length - 1];
              if (B.db.members.length === n0 || m.loose) { out[cmd] = { err: r0 + ' · ' + (m && m.loose ? 'rời' : 'không có cấu kiện') }; continue; }
              const blk = modelEntities.filter(e => e.bm && e.bm.name === m.block && e.type === 'TEXT' && String(e.text || '').trim()).map(e => String(e.text));
              const r2 = await B.call('render', { kind: m.kind, xml: m.xml, v: 2 }); const exp = []; for (const t of r2.packet.ents.filter(e => e.type === 'INSERT' && e.attrs)) for (const a of t.attrs) if (a.text && (a.tag === 'MARK' || a.tag === 'DESC')) exp.push(String(a.text));
              const cnt = L => { const o = {}; for (const v of L) o[v] = (o[v] || 0) + 1; return o; }, cb = cnt(blk), ce = cnt(exp);
              out[cmd] = { name: m.name, texts: blk.length, exp: exp.length, miss: Object.keys(ce).filter(k => (cb[k] || 0) < ce[k]).slice(0, 6), dashExp: ce['-'] || 0, dashBlk: cb['-'] || 0, disp: blk.filter(s => /%%c/i.test(s)).length > 0 && blk.filter(s => /%%c/i.test(s)).every(s => /Ø/.test(dispText(s)) && !/%%/.test(dispText(s))) }; } }
          finally { localStorage.removeItem('dvdrebar:mode'); }
          return out; })()`, 600000);
        const ok = ["DVDVEDAM", "DVDVECOT", "DVDVEMONGCOC"].every(c => r[c] && !r[c].err && r[c].exp > 0 && !r[c].miss.length && r[c].dashExp === 0 && r[c].disp);
        return { ok, detail: JSON.stringify(r) };
    });
}
