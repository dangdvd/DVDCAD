// Đợt 176 T (W3) — bài hai chiều AutoCAD ↔ DVDCAD của add-in addins/dvdrebar.js ở trang chủ DVD Rebar web (/cad/ + bảng neo, lõi thật proto 2 có redrawKeep).
// Gọi từ run.mjs khi có --t176 <thư mục> (cùng --cad-dir bản dựng có bảng neo, --dvdrebar-root gói web, --lic …): thư mục chứa T176_acad.dwg (+ .t176.txt) do bài tự kiểm
// AutoCAD "Đợt 176 T" ghi (d126\selftest.ps1 -Parts "Đợt 176 T", DVDRebar_T176 = thư mục này). Mỗi vòng k (1: T176_acad.dwg, 2: T176_acad2.dwg…):
//   mở DWG của AutoCAD ở /cad/ → tự nạp (không hỏi) → D1 trong bảng Dự án, liên kết hình gốc, thống kê thanh trên bản vẽ = thống kê AutoCAD từng Φ
//   → (vòng 1) sửa Φ một thanh của hình gốc bằng bảng Thuộc tính (editBar); (vòng ≥ 2) thanh sửa ở vòng trước còn sau khi AutoCAD vẽ lại
//   → sửa thông số ở bảng Thuộc tính → Lưu · vẽ lại: hình gốc xoá, thép rời tại chỗ (nhóm BEAMDRAW, điểm gốc của AutoCAD), thanh sửa tay GIỮ (redrawKeep), một U trả lại
//   → lưu DWG 2018 → T176_dvdcad<k>.dwg + .t176.txt + .BEAMS.xml (cho AutoCAD đọc lại, sửa tiếp, lưu T176_acad<k+1>.dwg) → mở lại ở DVDCAD: dữ liệu + XDATA + nhóm còn đủ.
// Thêm (--dwg "Mat bang ket cau.dwg"): bản vẽ thật của bản AutoCAD → tự nạp, sửa thông số D1 ở bảng → thép rời tại chỗ (giữ sửa tay khi so được), lưu–mở DWG giữ cấu kiện.
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, basename } from "node:path";

const T176H = `(() => { if (window.__t) return 1;
  const B = () => window.__dvdrebarBridge;
  window.__t = {
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    mem(n) { return B().db.members.find(m => String(m.name).toUpperCase() === String(n).toUpperCase()) || null; },
    ents(r) { return !r ? [] : r.loose ? B().looseEnts(r) : B().srcEnts(r); },
    uniq(L) { const s = new Set(), o = []; for (const e of L) { const k = e.grp || e; if (!s.has(k)) { s.add(k); o.push(e); } } return o; },
    bars(L) { return this.uniq(L || B().rebarObjs()).filter(e => this.kv(e).TYPE === 'REBAR'); },
    counted(L) { return this.bars(L).filter(e => String(this.kv(e).DETAIL || '0') === '0'); },
    nDia(L, d) { return this.counted(L).filter(e => Math.abs(+this.kv(e).DIA - d) < 1e-9).length; },
    item(e) { return { handle: B().hOf(e), xdata: DVDCAD.xdata.get(e, 'DVDRebar'), geom: B().geomOf(e) }; },
    async sched(L) { const s = await B().call('scheduleBars', { items: this.bars(L).map(e => this.item(e)), title: 'T176' }); return { kg: +s.totalKg, byDia: (s.byDia || []).map(d => [+d.dia, +d.bars, Math.round(+d.kg * 100) / 100]) }; },
    grp(name) { const g = DVDCAD.groups().find(x => String(x.name).toUpperCase() === String(name).toUpperCase()); if (!g) return null; const xd = (g.xd || []).find(x => /^DVDRebar$/i.test(x[0]));
      const o = {}; const L = xd ? xd[1] : []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1];
      return { name: g.name, handle: g.handle, n: new Set(DVDCAD.group.members(g.name).map(e => e.grp || e)).size, type: o.TYPE, x: +o.X, y: +o.Y, a1: o.A1H != null }; },
    dangling() { let n = 0; for (const e of B().rebarObjs()) for (const it of DVDCAD.xdata.get(e, 'DVDRebar') || []) if (it[0] === 1005 && it[1] && String(it[1]) !== '0' && !B().byH(it[1])) n++; return n; }
  }; return 1; })()`;

function readWant(path) {
    const w = { dia: [], kg: 0, edited: null };
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
        const c = line.split("\t");
        if (c[0] === "member") Object.assign(w, { kind: c[1], name: c[2], group: c[3], count: +c[4], x: +c[5], y: +c[6], xtype: c[7] || "" });
        else if (c[0] === "dia") w.dia.push([+c[1], +c[2], +c[3]]);
        else if (c[0] === "kg") w.kg = +c[1];
        else if (c[0] === "edited") w.edited = { dia: +c[1], n: +c[2] };
    }
    return w;
}

const diaDiff = (got, want) => {
    const bad = [];
    for (const [d, n, kg] of want) { const g = got.find(x => Math.abs(x[0] - d) < 1e-9); if (!g || g[1] !== n || Math.abs(g[2] - kg) > 0.011) bad.push(`Φ${d}: ${g ? g[1] + " thanh " + g[2] : "không có"} / ${n} thanh ${kg} kg`); }
    for (const g of got) if (!want.some(x => Math.abs(x[0] - g[0]) < 1e-9)) bad.push(`Φ${g[0]} thừa (${g[1]} thanh)`);
    return bad;
};

export async function t176Tests(ctx) {
    const { step, ev, waitFor, sleep, getBig, HELP, W2H, CBASE, login, LIC, FAKE, DIR, DWG } = ctx;
    const prep = async () => { await ev(HELP); await ev(W2H); await ev(T176H); };
    // trang /cad/ có bảng neo + lõi sẵn sàng (chạy riêng --only T176: đăng nhập + mở trang)
    const ensure = async () => {
        const here = await ev("location.pathname === '/cad/' && !!(window.__dvdrebarBridge && window.__dvdrebarBridge.core.ready) ? 1 : 0").catch(() => 0);
        if (!here) {
            if (!FAKE && LIC) await login(CBASE);
            await ctx.B.go(CBASE + "/cad/");
            await waitFor("(() => { const B = window.__dvdrebarBridge; return window.DVDAcad && B && B.core.ready && B.dk.peers['dvdrebar-duan'] && B.dk.peers['dvdrebar-duan'].ready ? 1 : 0; })()", 150000);
        }
        await prep();
    };
    const openDwg = async (name, url) => {
        await ev("__e.fresh()");
        await ev(`(async () => { DVDAcad.cancel(true); for (const o of document.querySelectorAll('.overlay')) o.remove(); const u = new Uint8Array(await (await fetch(${JSON.stringify(url)})).arrayBuffer()); await __e.openDwg(u, ${JSON.stringify(name)}); return 1; })()`, 180000);
    };
    // sửa một ô số của bảng Thuộc tính cho cấu kiện tên n (như bài W2): nhấp cấu kiện trong bảng Dự án → ô số đầu tiên + 50 → Lưu · vẽ lại
    const panelEdit = async n => {
        await ev(`(() => { const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => new RegExp('\\\\b' + ${JSON.stringify(n)} + '\\\\b').test(x.innerText)); if (it) it.click(); return !!it; })()`);
        let card = 0;
        for (let i = 0; i < 4 && !card; i++) {   // bảng có thể chưa kịp nhận chọn (vừa mở bản vẽ): nhấp lại
            if (i) await ev(`(() => { DVDAcad.cancel(true); const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => new RegExp('\\\\b' + ${JSON.stringify(n)} + '\\\\b').test(x.innerText)); if (it) it.click(); return !!it; })()`);
            card = await waitFor(`(() => { const d = __w2.tt(); return d && new RegExp(${JSON.stringify(n)}).test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 ? 1 : 0; })()`, 10000);
        }
        if (!card) return { err: "bảng Thuộc tính không hiện " + n + ": " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 200)") };
        const pick = await ev(`(() => { const d = __w2.tt(); const ins = [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox' && !i.disabled && !i.readOnly && /^\\d{3,4}$/.test(i.value));
          const i = ins[0]; if (!i) return null; const row = i.closest('.ps-row, label, tr, div'); const v0 = i.value; window.__tx = { xml: __t.mem(${JSON.stringify(n)}).xml, u: editUndoStack.length };
          __w2.setVal(i, String(+v0 + 50)); return { v0, label: row ? row.innerText.replace(/\\s+/g, ' ').slice(0, 40) : '' }; })()`);
        if (!pick) return { err: "không có ô số để sửa" };
        const can = await waitFor("(() => { const b = __w2.btn(__w2.tt(), /^Lưu/); return b ? 1 : 0; })()", 15000);
        if (!can) return { err: "nút Lưu không bật: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 300)") };
        await ev("__w2.btn(__w2.tt(), /^Lưu/).click(), 1");
        const done = await waitFor(`(() => { const r = __t.mem(${JSON.stringify(n)}); return r && r.xml !== __tx.xml && !DVDAcad.busy() ? 1 : 0; })()`, 120000);
        await ev("__e.idle(30000)", 40000);
        return { pick, done: !!done };
    };

    for (let k = 1; k <= 3; k++) {
        const src = `T176_acad${k === 1 ? "" : k}.dwg`, dst = `T176_dvdcad${k === 1 ? "" : k}.dwg`;
        if (!existsSync(join(DIR, src)) || !existsSync(join(DIR, src + ".t176.txt"))) { if (k === 1) await step("T176", "có " + src, async () => ({ ok: false, detail: "chưa có " + join(DIR, src) + " — chạy bài tự kiểm AutoCAD \"Đợt 176 T\" trước" })); break; }
        const want = readWant(join(DIR, src + ".t176.txt"));
        const V = `vòng ${k}`;
        let ok1 = false;
        await step("T176", `${V}: mở ${src} (DVD Rebar AutoCAD) ở / → tự nạp D1 vào bảng Dự án, nối hình gốc; thống kê thanh trên bản vẽ = AutoCAD từng Φ`, async () => {
            await ensure();
            await openDwg(src, "/__t176/" + encodeURIComponent(src));
            const auto = await waitFor(`(() => { const r = __t.mem(${JSON.stringify(want.name)}); return r && (r.src && r.src.group || r.loose) && !DVDAcad.busy() ? 1 : 0; })()`, 120000);
            if (!auto) return { ok: false, detail: "không tự nạp: " + await ev("JSON.stringify({ mem: __w2.mem(), nod: (DVDCAD.dictionary('DVDRebar') || []).map(n => n.name), dlg: __e.dlgText().slice(0, 200) })") };
            const da = await waitFor(`[...__w2.da().querySelectorAll('#tree .it:not(.prj)')].some(x => /${want.name}/.test(x.innerText)) ? 1 : 0`, 30000);
            const r = await ev(`(async () => { const r = __t.mem(${JSON.stringify(want.name)}); const E = __t.ents(r); const s = await __t.sched(null);
              return { src: r.src ? { group: r.src.group, at: r.src.at } : null, loose: !!r.loose, n: __t.uniq(E).length, bars: __t.counted(E).length, s, dang: __t.dangling(),
                edited: ${want.edited ? `__t.nDia(E, ${want.edited.dia})` : "null"}, members: __w2.mem() }; })()`, 120000);
            const bad = diaDiff(r.s.byDia, want.dia);
            const at = r.src && r.src.at;
            ok1 = !!da && !!r.src && r.src.group === want.group && !!at && Math.abs(at[0] - want.x) < 1e-3 && Math.abs(at[1] - want.y) < 1e-3 && !bad.length && Math.abs(r.s.kg - want.kg) < 0.02
                && (!want.edited || r.edited >= want.edited.n);
            return { ok: ok1, detail: `D1: nhóm ${r.src && r.src.group} (AutoCAD ${want.group}), gốc ${at} / ${want.x},${want.y}, ${r.n} đối tượng (AutoCAD ${want.count}), ${r.bars} thanh thống kê`
                + ` · ${r.s.kg} / ${want.kg} kg` + (bad.length ? " · KHÁC: " + bad.join("; ") : "") + (want.edited ? ` · thanh Φ${want.edited.dia} sửa tay ở vòng trước còn ${r.edited} / ${want.edited.n}` : "")
                + ` · 1005 treo ${r.dang} · bảng Dự án ${JSON.stringify(r.members)}` };
        });
        if (!ok1) break;
        let edited = want.edited;
        if (k === 1) await step("T176", `${V}: sửa Φ một thanh của hình AutoCAD gốc (DVDSUATHANH chọn sẵn → hộp sửa thanh, editBar), một U`, async () => {
            await prep();
            const b = await ev(`(() => { const B = __dvdrebarBridge; const r = __t.mem('D1'); const b = __t.counted(B.srcEnts(r)).find(e => !e.grp && e.type === 'POLYLINE' && !e.closed && (e.vertices || []).length >= 2);
              if (!b) return null; const d = +__t.kv(b).DIA, nd = d === 22 ? 25 : 22; window.__tb = { h: B.hOf(b), d, nd, u: editUndoStack.length, c0: __t.nDia(B.srcEnts(r), nd) }; return __tb; })()`);
            if (!b) return { ok: false, detail: "không có thanh để sửa" };
            await ev("(() => { try { selEnts.clear(); } catch (_) { } selEnts.add(__dvdrebarBridge.byH(__tb.h)); DVDCmd.run('DVDSUATHANH'); return 1; })()");
            const dlg = await waitFor("!!__e.okBtn('Sửa') && !!document.querySelector('.overlay [data-k=dia]') ? 1 : 0", 60000);
            if (!dlg) return { ok: false, detail: "không thấy hộp sửa thanh: " + await ev("(__e.dlgText().slice(0, 200) + ' | ' + __e.cmdLog(6)).replace(/\\s+/g, ' ')")
              + " · " + JSON.stringify(await ev("({ busy: DVDAcad.busy(), prompt: String(window.__prompt || '').slice(0, 80), sel: selEnts.size, b: !!__dvdrebarBridge.byH(__tb.h), hist: [...document.querySelectorAll('#cmdHistory div, #cmdHist div, .hist div, #history div')].slice(-6).map(x => x.textContent.slice(0, 90)), newForm: !!__dvdrebarBridge.dk.newForm, pend: __dvdrebarBridge.dk.pend })")) };
            await ev(`(() => { const i = document.querySelector('.overlay [data-k=dia]'); i.value = '${b.nd}'; i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
            await ev("__e.clickOk('Sửa'), 1");
            const ok = await waitFor(`(() => { const e = __dvdrebarBridge.byH(__tb.h); return e && +__t.kv(e).DIA === ${b.nd} && !DVDAcad.busy() ? 1 : 0; })()`, 60000);
            const r = await ev("({ u: editUndoStack.length - __tb.u, c1: __t.nDia(__dvdrebarBridge.srcEnts(__t.mem('D1')), __tb.nd) })");
            edited = { dia: b.nd, n: r.c1 };
            if (!ok) r.why = await ev("(__e.dlgText().slice(0, 300) + ' | ' + __e.cmdLog(6)).replace(/\\s+/g, ' ')");
            return { ok: !!ok && r.u === 1 && r.c1 === b.c0 + 1, detail: `thanh ${b.h}: Φ${b.d} → Φ${b.nd} · thanh Φ${b.nd} ${b.c0} → ${r.c1} · bước UNDO +${r.u}` + (r.why ? " · " + r.why : "") };
        });
        let ok2 = false;
        await step("T176", `${V}: sửa thông số D1 ở bảng Thuộc tính → Lưu · vẽ lại: hình AutoCAD gốc → thép rời tại chỗ (nhóm BEAMDRAW, gốc AutoCAD), thanh sửa tay GIỮ (redrawKeep), một U`, async () => {
            await prep();
            const before = await ev(`(() => { const r = __t.mem('D1'); const E = __t.ents(r); return { n: __t.uniq(E).length, bars: __t.counted(E).length, ed: ${edited ? `__t.nDia(E, ${edited.dia})` : 0}, src: !!r.src && !r.loose }; })()`);
            const pe = await panelEdit("D1");
            if (pe.err) return { ok: false, detail: pe.err };
            const r = await ev(`(() => { const r = __t.mem('D1'); const E = __t.ents(r); const g = r.loose ? __t.grp(r.loose.group) : null; const K = __dvdrebarBridge.ev.lastKeep || {};
              return { loose: !!r.loose, at: r.loose && r.loose.at, src: __dvdrebarBridge.srcEnts(r).length, n: __t.uniq(E).length, bars: __t.counted(E).length, ed: ${edited ? `__t.nDia(E, ${edited.dia})` : 0},
                g, keep: { comparable: K.comparable, same: K.same, expected: K.expected, data: K.data, shape: K.shape, erased: K.erased, kept: K.kept, lost: K.lost, summary: K.summary }, dang: __t.dangling(), u: editUndoStack.length - __tx.u }; })()`);
            writeFileSync(join(DIR, `keep_report_${k}.json`), JSON.stringify(await ev("__dvdrebarBridge.ev.lastKeep || null"), null, 1));
            const un = await ev(`(() => { const r = __t.mem('D1'); undoEdit(); const a = { src: __dvdrebarBridge.srcEnts(__t.mem('D1')).length, xml: __t.mem('D1').xml === __tx.xml, loose: !!__t.mem('D1').loose }; redoEdit();
              const b = { loose: !!__t.mem('D1').loose, ed: ${edited ? `__t.nDia(__t.ents(__t.mem('D1')), ${edited.dia})` : 0} }; return { a, b }; })()`);
            const gOk = r.g && r.g.type === "BEAMDRAW" && r.g.a1 && Math.abs(r.g.x - want.x) < 1e-3 && Math.abs(r.g.y - want.y) < 1e-3;
            ok2 = pe.done && r.loose && r.src === 0 && gOk && r.keep.comparable && r.keep.lost === 0 && (!edited || (r.ed === before.ed && r.keep.data >= 1)) && r.dang === 0 && r.u === 1
                && un.a.xml && !un.a.loose && un.a.src > 0 && un.b.loose && un.b.ed === r.ed;
            return { ok: ok2, detail: `${JSON.stringify(pe.pick)} · trước ${JSON.stringify(before)} · sau ${JSON.stringify(r)} · U ${JSON.stringify(un)}` };
        });
        if (!ok2) break;
        await step("T176", `${V}: lưu DWG 2018 → ${dst} (+ .t176.txt, .BEAMS.xml cho AutoCAD "Đợt 176 T") → mở lại ở DVDCAD: dữ liệu + XDATA + nhóm + thanh sửa tay còn`, async () => {
            await prep();
            const ready = await waitFor("(() => { const N = __dvdrebarBridge.nod; return N && !N.dirty && N.nodes && N.nodes.some(n => n.name === 'BEAMS') && !DVDAcad.busy() ? 1 : 0; })()", 60000);
            if (!ready) return { ok: false, detail: "chưa dựng được mẫu NOD (storeNodes): " + await ev("JSON.stringify({ err: __dvdrebarBridge.nod.err })") };
            const r = await ev(`(async () => { const r = __t.mem('D1'); const g = __t.grp(r.loose.group); const s = await __t.sched(null); const E = __t.ents(r);
              const u8 = __e.dwg('R2018'); window.__td = __e.b64(u8);
              const bx = ((DVDCAD.dictionary('DVDRebar') || []).find(n => n.name === 'BEAMS') || { items: [] }).items.map(i => i[1]).join('');
              const lg = (bx.match(/<LinkGroup>([^<]*)<\\/LinkGroup>/) || [])[1] || null; const g2 = DVDCAD.groups().find(x => x.name === r.loose.group);
              const T = String.fromCharCode(9), NL = String.fromCharCode(10);
              window.__tw = ['member' + T + 'beam' + T + 'D1' + T + g.name + T + g.n + T + r.loose.at[0] + T + r.loose.at[1] + T + 'BEAMDRAW']
                .concat(s.byDia.map(d => 'dia' + T + d[0] + T + d[1] + T + d[2].toFixed(2)), ['kg' + T + s.kg.toFixed(2)], ${edited ? `['edited' + T + ${edited.dia} + T + __t.nDia(E, ${edited.dia})]` : "[]"}).join(NL) + NL;
              window.__tx2 = bx;
              return { g, kg: s.kg, lg, gh: g2 && g2.handle, len: bx.length, bars: __t.counted(E).length, ed: ${edited ? `__t.nDia(E, ${edited.dia})` : 0}, xd: __t.uniq(E).filter(e => DVDCAD.xdata.get(e, 'DVDRebar')).length }; })()`, 240000);
            writeFileSync(join(DIR, dst), Buffer.from(await getBig("window.__td"), "base64"));
            writeFileSync(join(DIR, dst + ".t176.txt"), await ev("window.__tw"));
            writeFileSync(join(DIR, dst + ".BEAMS.xml"), await getBig("window.__tx2"));
            // mở lại ở DVDCAD
            await openDwg(dst, "/__t176/" + encodeURIComponent(dst));
            await waitFor("(() => { const r = __t.mem('D1'); return r && !DVDAcad.busy() ? 1 : 0; })()", 60000); await sleep(1500); await ev("__e.idle(30000)", 40000);
            const b = await ev(`(() => { const r = __t.mem('D1'); const E = __t.ents(r); return { loose: !!r.loose, g: r.loose ? __t.grp(r.loose.group) : null, bars: __t.counted(E).length, ed: ${edited ? `__t.nDia(E, ${edited.dia})` : 0},
              xd: __t.uniq(E).filter(e => DVDCAD.xdata.get(e, 'DVDRebar')).length, dang: __t.dangling(), nod: (DVDCAD.dictionary('DVDRebar') || []).map(n => n.name) }; })()`);
            const ok = r.lg && r.lg === r.gh && b.loose && b.g && b.g.type === "BEAMDRAW" && b.g.a1 && b.bars === r.bars && b.ed === r.ed && b.xd === r.xd && b.dang === 0 && b.nod.includes("BEAMS");
            return { ok, detail: `lưu: ${JSON.stringify(r)} · mở lại: ${JSON.stringify(b)} · tệp ${join(DIR, dst)}` };
        });
    }

    // bản vẽ thật của DVD Rebar AutoCAD (Mat bang ket cau.dwg)
    if (DWG && existsSync(DWG)) await step("T176", `${basename(DWG)}: tự nạp → sửa thông số D1 ở bảng Thuộc tính → thép rời tại chỗ (hình gốc xoá) → lưu DWG → mở lại: cấu kiện + D1 thép rời còn`, async () => {
        await ensure();
        await openDwg(basename(DWG), "/__f/" + encodeURIComponent(basename(DWG)));
        const auto = await waitFor("(() => { const B = __dvdrebarBridge; return B.db.members.length >= 10 && !DVDAcad.busy() ? 1 : 0; })()", 120000);
        if (!auto) return { ok: false, detail: "không tự nạp: " + await ev("JSON.stringify(__w2.mem())") };
        const n0 = await ev("({ n: __dvdrebarBridge.db.members.length, linked: __dvdrebarBridge.db.members.filter(m => m.src && m.src.group).length, src: __dvdrebarBridge.srcEnts(__t.mem('D1')).length })");
        const pe = await panelEdit("D1");
        if (pe.err) return { ok: false, detail: pe.err };
        const r = await ev("(() => { const r = __t.mem('D1'); const K = __dvdrebarBridge.ev.lastKeep || {}; return { loose: !!r.loose, src: __dvdrebarBridge.srcEnts(r).length, n: __t.uniq(__t.ents(r)).length, g: r.loose ? __t.grp(r.loose.group) : null, keep: K.summary, comparable: K.comparable }; })()");
        const sv = await ev("(async () => { const u8 = __e.dwg('R2018'); window.__tm = __e.b64(u8); return u8.length; })()", 240000);
        writeFileSync(join(DIR, "T176_matbang_dvdcad.dwg"), Buffer.from(await getBig("window.__tm"), "base64"));
        await openDwg("T176_matbang_dvdcad.dwg", "/__t176/T176_matbang_dvdcad.dwg");
        await waitFor("(() => __dvdrebarBridge.db.members.length >= 10 && !DVDAcad.busy() ? 1 : 0)()", 60000); await sleep(1500);
        const b = await ev("(() => { const r = __t.mem('D1'); return { n: __dvdrebarBridge.db.members.length, loose: !!(r && r.loose), objs: r ? __t.uniq(__t.ents(r)).length : 0 }; })()");
        const ok = pe.done && r.loose && r.src === 0 && r.g && r.g.type === "BEAMDRAW" && b.n === n0.n && b.loose && b.objs === r.n;
        return { ok, detail: `trước ${JSON.stringify(n0)} · ${JSON.stringify(pe.pick)} · sau ${JSON.stringify(r)} · DWG ${sv} B · mở lại ${JSON.stringify(b)}` };
    });
}
