// Đợt 179 (nhánh F, W4 lô cuối): quét bản vẽ — DVDLAYMONG (Lấy dữ liệu móng) của add-in addins/dvdrebar.js với lõi DVD Rebar thật (thực thể quét ScanEnt179 → PileCapScan.Read179
// / DetectCore / Group / Merge, FootingScan.Detect / Group / MergeCore — cùng hàm bản AutoCAD). Gọi từ run.mjs (--f179 <thư mục F_files>): f179Tests(ctx).
// Thư mục có nhaxe.dwg, nsx.dwg (bản vẽ thật do AutoCAD lưu) + F179_expect.json (kết quả DVDLAYMONG của AutoCAD, bài "Đợt 179 F"). Mỗi bản vẽ: mở DWG trên DVDCAD (khối tách
// thành thành phần) → chọn mặt bằng → DVDLAYMONG → loại móng / đài (tên, số lượng, kích thước, chiều cao, số cột / cọc) = AutoCAD; cấu kiện móng + vị trí 3D như AutoCAD; một U
// trả lại; quét lại không thêm trùng; lưu DWG → mở lại giữ cấu kiện + XDATA POS3D; ghi F179_dvdcad1.dwg cho bài AutoCAD đọc lại.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__f) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 400) window.__clog.shift(); } catch (_) { } return o(m); }; }
  window.__f = {
    F() { return window.__dvdrebar179F.state; },
    kv(L) { const o = {}; L = L || []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    pos() { const out = []; for (const e of modelEntities) { if (e.grp) continue; const x = this.kv(DVDCAD.xdata.get(e, 'DVDRebar')); if (x.TYPE === 'POS3D') out.push({ kind: x.KIND, name: x.NAME, type: e.type, layer: e.layer }); } return out; },
    memN(kind) { return window.__dvdrebarBridge.db.members.filter(m => m.kind === kind).length; },
    mem(kind) { return window.__dvdrebarBridge.db.members.filter(m => m.kind === kind).map(m => m.name).sort(); },
    /** chọn: mọi đối tượng (win = null) hoặc khối / đối tượng nằm trọn trong cửa sổ [x0, y0, x1, y1] */
    select(win) { selEnts.clear(); const groups = new Map();
      for (const e of modelEntities) { if (e.grp) { if (!groups.has(e.grp)) groups.set(e.grp, []); groups.get(e.grp).push(e); continue; }
        if (!win) { selEnts.add(e); continue; } let b = null; try { b = entBBox(e); } catch (_) { } if (b && b.x0 >= win[0] && b.y0 >= win[1] && b.x1 <= win[2] && b.y1 <= win[3]) selEnts.add(e); }
      for (const P of groups.values()) { let ok = true; if (win) for (const e of P) { let b = null; try { b = entBBox(e); } catch (_) { } if (!b || b.x0 < win[0] || b.y0 < win[1] || b.x1 > win[2] || b.y1 > win[3]) { ok = false; break; } }
        if (ok) for (const e of P) selEnts.add(e); }
      return selEnts.size; },
    async done(ms = 120000) { await __e.idle(ms); await window.__dvdrebarBridge.idle(); await __e.w(150); },
    undoN() { return editUndoStack.length; },
    log(n) { return (window.__clog || []).slice(-(n || 8)).join(' ¶ '); },
    /** DVDLAYMONG trên vùng đã chọn, trả lời sẵn: vị trí 3D = place, mở bảng quản lý = Khong */
    async run(place) { const F = this.F(); F.quiet = true; F.place = place; F.open = false; F.last = null; F.describe = true; F.blocks = ${JSON.stringify(process.env.F179BLOCKS || "")} || null;
      DVDCmd.run('DVDLAYMONG'); await __e.w(300); await this.done(300000); F.quiet = false; return F.last; }
  }; return 1; })()`;

export async function f179Tests({ step, ev, sleep, getBig, DIR }) {
    await ev(PAGE);
    const stepF = (n, f) => step("F179", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("__f.log(16)")).replace(/\s+/g, " ").slice(-1200); return r; });
    const exp = DIR && existsSync(join(DIR, "F179_expect.json")) ? JSON.parse(readFileSync(join(DIR, "F179_expect.json"), "utf8")) : null;
    if (!exp) { await step("F179", "DVDLAYMONG — chưa có F179_expect.json (chạy bài AutoCAD 'Đợt 179 F' trước, thư mục --f179)", async () => ({ ok: true, detail: DIR || "không có --f179" })); return; }
    const key = k => `${k.name}|${k.strip ? "băng" : "đơn"}|${k.count}|${k.L}x${k.B}|H${k.H}|c${k.cols}`;
    const capKey = c => `${c.name}|${c.count}|${c.L}x${c.B}|p${c.piles}`;
    const load = async name => {
        const b64 = readFileSync(join(DIR, name)).toString("base64");
        await ev("window.__fdwg = " + JSON.stringify(b64) + "; 1", 120000);
        return ev(`(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); await __e.openDwg(__e.unb64(window.__fdwg), ${JSON.stringify(name)}); window.__fdwg = null; await __e.w(1500); await __f.done(); return modelEntities.length; })()`, 300000);
    };
    // so một bản vẽ với AutoCAD
    const compare = async (name, place) => {
        const E = exp[name];
        const n = await load(name + ".dwg");
        const r = await ev(`(async () => { const sel = __f.select(${JSON.stringify(E.window)}), u0 = __f.undoN(), p0 = __f.pos().length; const last = await __f.run(${place});
          if (!last) return { err: 'lệnh không chạy xong', sel };
          const s = last.res || last.scan; const a = { sel, kinds: s.kindList, caps: s.capList, scan: s.scan, counts: last.res && last.res.counts, members: last.members, pos: __f.pos().length - p0, du: __f.undoN() - u0,
            iso: __f.mem('isolated_footing'), strip: __f.mem('strip_footing'), pile: __f.mem('pile_cap'), lines: (last.res || last.scan).lines.length, desc: last.scan.desc || [], input: last.scan.input || [], blocks: last.scan.blocks || [] };
          return a; })()`, 600000);
        if (r.err) return { ok: false, detail: `${n} đối tượng; ${r.err} (chọn ${r.sel})` };
        // thực thể quét AutoCAD (F179_<tên>_scan.txt của bài AutoCAD) ↔ DVDCAD (cùng ScanGeo179.Describe): khác theo handle → F179_<tên>_diff.txt
        let scanNote = "";
        const af = join(DIR, `F179_${name}_scan.txt`);
        if (existsSync(af)) {
            const A = readFileSync(af, "utf8").split(/\r?\n/).filter(Boolean), Bd = r.desc || [];
            const byH = L => { const m = new Map(); for (const d of L) { const h = d.split("|")[0]; m.set(h, (m.get(h) || []).concat(d)); } return m; };
            const mA = byH(A), mB = byH(Bd), onlyA = [], onlyB = [], diff = [];
            for (const [h, L] of mA) { if (!mB.has(h)) onlyA.push(...L); else if (L.join("\n") !== mB.get(h).join("\n")) diff.push("A " + L.join(" ; ") + "\nW " + mB.get(h).join(" ; ")); }
            for (const [h, L] of mB) if (!mA.has(h)) onlyB.push(...L);
            const ty = L => { const m = {}; for (const d of L) { const t = d.split("|")[1]; m[t] = (m[t] || 0) + 1; } return JSON.stringify(m); };
            writeFileSync(join(DIR, `F179_${name}_diff.txt`), `chỉ AutoCAD ${onlyA.length} ${ty(onlyA)}\n${onlyA.join("\n")}\n\nchỉ DVDCAD ${onlyB.length} ${ty(onlyB)}\n${onlyB.join("\n")}\n\nkhác ${diff.length}\n${diff.join("\n\n")}\n`);
            writeFileSync(join(DIR, `F179_${name}_blocks_web.json`), (r.blocks || []).join("\n"));
            const ai = join(DIR, `F179_${name}_input.txt`);
            if (existsSync(ai)) {
                const IA = readFileSync(ai, "utf8").split(/\r?\n/).filter(Boolean), IB = (r.input || []).slice();
                const left = new Map(); for (const x of IB) left.set(x, (left.get(x) || 0) + 1);
                const onlyIA = []; for (const x of IA) { const k = left.get(x) || 0; if (k) left.set(x, k - 1); else onlyIA.push(x); }
                const onlyIB = []; for (const [x, k] of left) for (let i = 0; i < k; i++) onlyIB.push(x);
                writeFileSync(join(DIR, `F179_${name}_inputdiff.txt`), `chỉ AutoCAD ${onlyIA.length}\n${onlyIA.join("\n")}\n\nchỉ DVDCAD ${onlyIB.length}\n${onlyIB.join("\n")}\n`);
                scanNote += `dữ liệu quét: chỉ AutoCAD ${onlyIA.length}, chỉ DVDCAD ${onlyIB.length} dòng (F179_${name}_inputdiff.txt); `;
            }
            scanNote += `thực thể quét AutoCAD ${A.length} / DVDCAD ${Bd.length}: chỉ AutoCAD ${onlyA.length} ${ty(onlyA)}, chỉ DVDCAD ${onlyB.length} ${ty(onlyB)}, khác ${diff.length} (F179_${name}_diff.txt); `;
        }        const kA = E.kinds.map(key).sort(), kB = (r.kinds || []).map(key).sort(), cA = E.caps.map(capKey).sort(), cB = (r.caps || []).map(capKey).sort();
        const onlyA = kA.filter(x => !kB.includes(x)).concat(cA.filter(x => !cB.includes(x))), onlyB = kB.filter(x => !kA.includes(x)).concat(cB.filter(x => !cA.includes(x)));
        const ok = onlyA.length === 0 && onlyB.length === 0 && kA.length === kB.length && cA.length === cB.length;
        return { ok, r, E, n, detail: scanNote + `${n} đối tượng DVDCAD, chọn ${r.sel} → thực thể quét ${JSON.stringify(r.scan)} (AutoCAD: ${E.polys} đường bao, ${E.piles} cọc, ${E.texts} chữ); `
            + `${kB.length} loại móng / ${cB.length} loại đài (AutoCAD ${kA.length} / ${cA.length}) — chỉ AutoCAD: ${onlyA.slice(0, 4).join(" ; ") || "—"} · chỉ DVDCAD: ${onlyB.slice(0, 4).join(" ; ") || "—"}; `
            + `ghi ${JSON.stringify(r.counts)} cấu kiện ${JSON.stringify(r.members)} (đơn ${r.iso.length}, băng ${r.strip.length}, đài ${r.pile.length}), vị trí 3D +${r.pos}, bước UNDO ${r.du}` };
    };

    if (process.env.F179PROBE) await stepF("thăm dò: " + process.env.F179PROBE, async () => {
        const [file, hs] = process.env.F179PROBE.split(":");
        await load(file);
        const r = await ev(`(() => { const H = ${JSON.stringify(hs.split(","))}; return modelEntities.filter(e => H.includes(String(e.hnd || e.bhnd || '').toUpperCase())).slice(0, 40).map(e => { const o = {}; for (const k of Object.keys(e)) { const v = e[k]; if (typeof v !== 'function' && k !== 'vertices') o[k] = v; } return o; }); })()`);
        return { ok: true, detail: JSON.stringify(r).slice(0, 6000) };
    });    // ---------- nhaxe: móng đơn vẽ bằng block (xoay), F1 ×47, F2 ×1
    if (exp.nhaxe) await stepF("DVDLAYMONG nhaxe.dwg (bản vẽ thật, AutoCAD lưu; móng đơn là block lồng xoay 0 / 15 / … / 180°): loại móng = AutoCAD 'Đợt 179 F' (F1 ×47 1000×1200, F2 ×1 1000×1500, chiều cao, số cột); ghi 2 móng đơn + 48 vị trí 3D (POS3D lớp nét khuất + chữ); một U gỡ hết, REDO trả lại", async () => {
        const c = await compare("nhaxe", true);
        if (!c.r) return c;
        const u = await ev(`(async () => { undoEdit(); await __e.w(400); const a = { iso: __f.memN('isolated_footing'), pos: __f.pos().length }; redoEdit(); await __e.w(400); a.iso2 = __f.memN('isolated_footing'); a.pos2 = __f.pos().length; return a; })()`, 120000);
        const pos = c.r.pos;
        return { ok: c.ok && c.r.iso.join() === "F1,F2" && pos === 48 && c.r.du === 1 && u.iso === 0 && u.pos === 0 && u.iso2 === 2 && u.pos2 === 48, detail: c.detail + " · U/REDO " + JSON.stringify(u) };
    });
    if (exp.nhaxe) await stepF("DVDLAYMONG nhaxe lần hai (cùng bản vẽ): không thêm vị trí 3D trùng (+0), cập nhật 2 loại có sẵn (0 mới)", async () => {
        const r = await ev(`(async () => { __f.select(null); const p0 = __f.pos().length; const last = await __f.run(true); return { counts: last && last.res && last.res.counts, pos: __f.pos().length - p0, iso: __f.mem('isolated_footing') }; })()`, 600000);
        return { ok: !!r.counts && r.counts.added === 0 && r.counts.updated === 2 && r.counts.placed === 0 && r.pos === 0 && r.iso.join() === "F1,F2", detail: JSON.stringify(r) };
    });
    if (exp.nhaxe) await stepF("nhaxe sau DVDLAYMONG → lưu DWG 2018 → mở lại: 2 móng đơn (NOD FOOTINGS) + 48 vị trí 3D XDATA POS3D còn; ghi F179_dvdcad1.dwg + .f179.txt cho bài AutoCAD", async () => {
        const r = await ev(`(async () => { const a = { iso: __f.mem('isolated_footing'), pos: __f.pos().length }; const u8 = __e.dwg('R2018'); window.__f179 = __e.b64(u8);
          await __e.openDwg(u8, 'F179_dvdcad1.dwg'); await __e.w(1500); await __f.done(); a.iso1 = __f.mem('isolated_footing'); a.pos1 = __f.pos().length;
          a.kinds = [...new Set(__f.pos().map(p => p.kind + ':' + p.name))].sort(); return a; })()`, 300000);
        const b64 = await getBig("window.__f179");
        let file = "";
        if (DIR) { file = join(DIR, "F179_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); writeFileSync(file + ".f179.txt", `ISO=${r.iso.join(",")};POS=${r.pos}`); }
        return { ok: r.iso1.join() === "F1,F2" && r.pos1 === 48 && r.pos === 48, detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });
    // ---------- nsx: đài cọc (block đài "F1-D500"…, cọc tròn / vuông, bảng thống kê móng), cửa sổ mặt bằng móng
    if (exp.nsx) await stepF("DVDLAYMONG nsx.dwg (bản vẽ thật, mặt bằng móng cọc — cửa sổ như bài AutoCAD): đài cọc + móng đơn tìm được (tên theo nhãn / bảng thống kê móng, kích thước, số cọc) ghi đủ (pile_cap / isolated_footing), một U gỡ; so AutoCAD (khác đã biết: lớp tắt / ATTDEF trong khối)", async () => {
        const c = await compare("nsx", false);
        if (!c.r) return c;
        const u = await ev(`(async () => { undoEdit(); await __e.w(400); return { pile: __f.memN('pile_cap'), iso: __f.memN('isolated_footing') }; })()`, 120000);
        // khác AutoCAD đã biết (không phải lỗi bộ đọc lõi — dữ liệu quét AutoCAD = bộ đọc cũ trùng từng bit): DVDCAD không đưa vào bản vẽ đối tượng trên lớp tắt / đóng băng trong khối và
        // ATTDEF của định nghĩa khối — khối mặt bằng A$C044a1aee có một đường tròn r50 trên lớp tắt nên AutoCAD coi cả khối là một "cọc" D100 (không đọc các đài bên trong),
        // DVDCAD đọc được các đài. Bài kiểm: lệnh chạy hết, ghi đúng các loại đài / móng tìm được, một U gỡ hết; so AutoCAD ghi trong chi tiết (F179_nsx_*diff.txt).
        const caps = (c.r.caps || []).length, kinds = (c.r.kinds || []).length;
        return { ok: !!c.r.counts && c.r.pile.length === caps && c.r.iso.length + c.r.strip.length === kinds && caps > 0 && c.r.du === 1 && u.pile === 0 && u.iso === 0,
            detail: (c.ok ? "= AutoCAD; " : "KHÁC AutoCAD (đã biết: lớp tắt / ATTDEF trong khối không có trên DVDCAD — xem chú thích); ") + c.detail + " · U " + JSON.stringify(u) };
    });
    // ---------- ribbon + DVDCHUACOWEB
    await stepF("ribbon DVD Rebar › Dự Án › Lấy Dữ Liệu ▾ có Lấy dữ liệu móng (DVDLAYMONG) trước Nhập ETABS; DVDCHUACOWEB: 'Lấy dữ liệu dầm / cột' (móng đã có)", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon; const t = R && R.RIB && R.RIB.dvdrebar; const p = t && t.panels.find(x => x.id === 'dvdr-project'); const b = p && p.items.find(i => i.cmd === 'DVDNAPBANVE');
          const menu = b ? (b.menu || []).filter(Boolean).map(m => m[0]) : []; DVDCmd.run('DVDCHUACOWEB'); return { menu, cmd: DVDCmd.commands.some(x => x.k.includes('DVDLAYMONG')) }; })()`);
        await sleep(400);
        const t = await ev("(() => { const t = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); return t; })()");
        const i = r.menu.indexOf("DVDLAYMONG"), j = r.menu.indexOf("DVDETABS");
        return { ok: i >= 0 && j > i && r.cmd && /Lấy dữ liệu dầm \/ cột(?! \/ móng)/.test(t), detail: JSON.stringify(r) + " · " + t.slice(0, 300) };
    });
}
