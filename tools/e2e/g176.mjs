// Đợt 176 G — "Thuộc tính DVD Rebar" là MỤC trong bảng Thuộc tính (Properties) của DVDCAD (DVDCAD.propSection), không còn bảng neo phải riêng.
// Gọi từ run.mjs khi có --g176 [thư mục ảnh] (cùng --w2 --cad-dir <bản dựng có bảng neo> --dvdrebar-root <gói web> --lic …), lõi DVD Rebar thật:
//   chọn thanh thép → mục "DVD Rebar" hiện TRÊN mục Chung, sửa Φ trong mục → vẽ lại (một U); chọn đường thường → không có mục;
//   chọn cấu kiện → ParamSheet trong mục, Lưu · vẽ lại; không chọn → mục ở chế độ "không chọn"; cao theo nội dung;
//   tải lại trang → nhớ thu gọn mục / bảng Thuộc tính mở; lần đầu sau bản mới mở lại bảng Thuộc tính một lần; giao diện sáng / tối.
import { join } from "node:path";
import { mkdirSync } from "node:fs";

const G176H = `(() => { if (window.__g) return 1; window.__g = {
    pal() { return document.getElementById('dvdProps'); },
    sec() { return document.querySelector('#dvdPropX [data-sec=dvdrebar]'); },
    doc() { const w = DVDCAD.propSectionFrame('dvdrebar'); try { return w && w.document; } catch (_) { return null; } },
    txt() { const d = this.doc(); return d && d.body ? d.body.innerText : ''; },
    R(el) { const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; },
    geo() { const p = this.pal(), s = this.sec(), g = [...p.querySelectorAll('.bd .grp')].find(x => /^Chung$/i.test(x.textContent.trim())), sum = p.querySelector('.sum .grp');
      const vis = !!s && p.classList.contains('show') && getComputedStyle(s).display !== 'none', fr = s && s.querySelector('iframe'), d = this.doc(), sh = d && d.querySelector('.shell');
      return { palOn: p.classList.contains('show'), vis, sec: vis ? this.R(s) : null, chung: g ? this.R(g) : null, sum: sum ? sum.textContent : '', fh: fr ? Math.round(fr.getBoundingClientRect().height) : 0, shell: sh ? Math.round(sh.getBoundingClientRect().height) : 0,
        shut: !!s && s.classList.contains('shut'), info: (DVDCAD.propSections().find(x => x.id === 'dvdrebar') || null) }; },
    kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; }
  }; return 1; })()`;

export async function g176Tests(ctx) {
    const { step, ev, waitFor, sleep, HELP, W2H, CBASE, B, SHOTS } = ctx;
    mkdirSync(SHOTS, { recursive: true });
    const prep = async () => { await ev(HELP); await ev(W2H); await ev(G176H); };
    const ready = "(() => { const B = window.__dvdrebarBridge; return window.DVDAcad && window.DVDCAD && B && B.core.ready && B.dk.peers['dvdrebar-duan'] && B.dk.peers['dvdrebar-duan'].ready && DVDCAD.propSectionFrame && DVDCAD.propSectionFrame('dvdrebar') ? 1 : 0; })()";
    const goCad = async () => { await B.go(CBASE + "/cad/"); await waitFor(ready, 150000); await sleep(1200); await prep(); };
    const ensure = async () => { const here = await ev(ready).catch(() => 0); if (!here) await goCad(); else await prep(); };
    const shot = async n => { try { await B.shot(join(SHOTS, "g176_" + n + ".png")); } catch { } };
    // ParamSheet / thanh trong mục: chờ trang Thuộc tính (trong mục) nhận gói chọn của add-in
    const waitSec = (cond, ms = 30000) => waitFor(`(() => { const d = __g.doc(); return d && d.body && (${cond}) ? 1 : 0; })()`, ms);

    await step("G176", "trang chủ: không còn bảng neo phải \"Thuộc tính DVD Rebar\"; bảng Thuộc tính của DVDCAD mở, có mục DVD Rebar (kiêm lõi ?nhung=bang&muc=1); vẽ D1 (DVDVEDAM, thép rời)", async () => {
        await ensure();
        await ev("__e.fresh()");
        await ev("(async () => { localStorage.removeItem('dvdrebar:mode'); window.__prompt = ''; DVDCmd.run('DVDVEDAM'); return 1; })()");
        const okd = await ev("__e.clickOk('Vẽ', 120000)", 130000);
        if (!okd) return { ok: false, detail: "không thấy hộp thoại DVDVEDAM: " + await ev("__e.dlgText().slice(0, 200)") };
        await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); __e.zoomTo(-1000, -3000, 16000, 2000); return 1; })()", 70000);
        const r = await ev(`({ docks: DVDCAD.docks().map(d => d.id), secs: DVDCAD.propSections().map(s => s.id + ':' + s.url), core: __dvdrebarBridge.core.url, coreIsSec: __dvdrebarBridge.core.frame === __g.sec().querySelector('iframe'),
          pal: DVDCAD.propertiesPalette(), bars: __dvdrebarBridge.rebarObjs().length, mem: __w2.mem(), sb: [...document.querySelectorAll('#dvdDockSB [data-dock]')].map(b => b.textContent) })`);
        return { ok: !r.docks.includes("dvdrebar-thuoctinh") && r.secs.some(s => /^dvdrebar:.*nhung=bang.*muc=1/.test(s)) && r.coreIsSec && r.pal && r.bars > 10 && r.mem.includes("D1") && r.sb.length === 2, detail: JSON.stringify(r) };
    });

    await step("G176", "chọn một thanh thép → bảng Thuộc tính: mục DVD Rebar TRÊN mục Chung, thông tin thanh; sửa Φ trong mục → Sửa thanh → vẽ lại (XDATA DIA, một U)", async () => {
        await ensure();
        const h = await ev(`(() => { const B = __dvdrebarBridge; const b = B.rebarObjs().find(e => B.barOf(e) === e && !e.grp); if (!b) return null; window.__gb = { h: B.hOf(b), u: editUndoStack.length }; DVDCAD.setSelection([b]); return B.hOf(b); })()`);
        if (!h) return { ok: false, detail: "không có thanh" };
        const okb = await waitSec("/Thanh/.test(d.body.innerText) && !!d.querySelector('.pal-form input')");
        await sleep(900);
        const g = await ev("__g.geo()");
        await shot("thanh");
        if (!okb) return { ok: false, detail: "mục không hiện thanh: " + await ev("__g.txt().slice(0, 200)") + " · " + JSON.stringify(g) };
        const d0 = await ev(`(() => { const i = __g.doc().querySelector('.pal-form input'); const v = +i.value; __w2.setVal(i, String(v === 22 ? 25 : 22)); return v; })()`);
        await ev("__w2.btn(__g.doc(), /Sửa thanh/).click(), 1");
        const nd = d0 === 22 ? 25 : 22;
        const ok1 = await waitFor(`(() => { const b = __dvdrebarBridge.byH(__gb.h); return b && +__g.kv(b).DIA === ${nd} && !DVDAcad.busy() ? 1 : 0; })()`, 60000);
        await sleep(900);
        const u = await ev("editUndoStack.length - __gb.u"), g2 = await ev("__g.geo()");
        await shot("thanh_sua");
        const ok = g.vis && g.sec && g.chung && g.sec.b <= g.chung.t + 1 && g.fh > 60 && Math.abs(g.fh - g.shell) <= 2 && !!ok1 && u === 1 && g2.vis;
        return { ok, detail: `thanh ${h}: mục ${g.sec && g.sec.t}–${g.sec && g.sec.b} / Chung ${g.chung && g.chung.t} · dòng loại "${g.sum}" · cao khung ${g.fh} = trang ${g.shell} · Φ ${d0} → ${nd} (${!!ok1}) · U +${u} · sau sửa vẫn hiện ${g2.vis}` };
    });

    await step("G176", "chọn một đường thường (không phải thép / cấu kiện) → bảng Thuộc tính không có mục DVD Rebar; bỏ chọn → mục ở chế độ \"không chọn\"", async () => {
        await ensure();
        await ev("(() => { DVDCAD.add([{ type: 'LINE', x1: -800, y1: -800, x2: 800, y2: -800 }]); const l = modelEntities[modelEntities.length - 1]; DVDCAD.setSelection([l]); return 1; })()");
        await sleep(1300);
        const g1 = await ev("__g.geo()");
        await shot("duong_thuong");
        await ev("DVDCAD.setSelection([]), 1");
        const e = await waitSec("/Chọn một cấu kiện/.test(d.body.innerText)", 15000); await sleep(900);
        const g2 = await ev("__g.geo()");
        await shot("khong_chon");
        return { ok: g1.palOn && !g1.vis && /Đường thẳng/.test(g1.sum) && !!e && g2.vis && /Không chọn/.test(g2.sum) && Math.abs(g2.fh - g2.shell) <= 2, detail: `đường: mục ${g1.vis} ("${g1.sum}") · không chọn: mục ${g2.vis} ("${g2.sum}", cao ${g2.fh}/${g2.shell})` };
    });

    await step("G176", "chọn cấu kiện D1 (bảng Dự án) → mục DVD Rebar: ParamSheet; sửa một ô → Lưu · vẽ lại → dữ liệu + hình đổi, một U", async () => {
        await ensure();
        await ev("(() => { const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); if (it) it.click(); return !!it; })()");
        let card = await waitSec("/D1/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0", 30000);
        await sleep(900);
        const g = await ev("__g.geo()");
        await shot("cau_kien");
        if (!card) return { ok: false, detail: "mục không hiện ParamSheet: " + await ev("__g.txt().slice(0, 200)") };
        const pick = await ev(`(() => { const d = __g.doc(); const ins = [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox' && !i.disabled && !i.readOnly && /^\\d{3,4}$/.test(i.value));
          const i = ins[0]; if (!i) return null; const v0 = i.value; window.__gx = { xml: __dvdrebarBridge.db.members.find(m => m.name === 'D1').xml, u: editUndoStack.length }; __w2.setVal(i, String(+v0 + 50)); return { v0 }; })()`);
        if (!pick) return { ok: false, detail: "không có ô số để sửa" };
        const can = await waitFor("(() => { const b = __w2.btn(__g.doc(), /^Lưu/); return b ? 1 : 0; })()", 15000);
        if (!can) return { ok: false, detail: "nút Lưu không bật: " + await ev("__g.txt().slice(0, 300)") };
        await ev("__w2.btn(__g.doc(), /^Lưu/).click(), 1");
        const done = await waitFor("(() => { const m = __dvdrebarBridge.db.members.find(m => m.name === 'D1'); return m && m.xml !== __gx.xml && !DVDAcad.busy() ? 1 : 0; })()", 60000);
        await waitFor("!/●/.test(__g.txt()) ? 1 : 0", 8000);
        const u = await ev("editUndoStack.length - __gx.u");
        await sleep(600); await shot("cau_kien_luu");
        return { ok: g.vis && g.sec && g.chung && g.sec.b <= g.chung.t + 1 && !!done && u === 1, detail: `mục ${g.sec && g.sec.t}–${g.sec && g.sec.b} (cao ${g.fh}) / Chung ${g.chung && g.chung.t} · "${g.sum}" · ô ${pick.v0} → ${+pick.v0 + 50} · vẽ lại ${!!done} · U +${u}` };
    });

    await step("G176", "thu gọn mục DVD Rebar → tải lại trang → nhớ thu gọn + bảng Thuộc tính mở; mở lại mục; lần đầu sau bản mới (dvdrebar:g176props chưa có) mở lại bảng Thuộc tính một lần", async () => {
        await ensure();
        await ev("(() => { const b = __dvdrebarBridge; const x = b.rebarObjs().find(e => b.barOf(e) === e && !e.grp); DVDCAD.setSelection([x]); return 1; })()"); await sleep(1200);
        await ev("(() => { const s = __g.sec(); if (!s.classList.contains('shut')) s.querySelector('.dvd-psec-h').click(); return 1; })()");
        const a = await ev("({ shut: __g.sec().classList.contains('shut'), ls: localStorage.getItem('dvd:psec:dvdrebar') })");
        await goCad();
        // tải lại: trang Bắt đầu (chưa có bản vẽ) — bảng Thuộc tính "muốn mở", mục nhớ thu gọn; mở bản vẽ mới → bảng hiện, mục (không chọn) thu gọn
        const b0 = await ev("({ want: DVDCAD.propertiesPalette(), shut: __g.sec().classList.contains('shut') })");
        await ev("__e.fresh()"); await sleep(1300);
        const b = Object.assign(await ev("__g.geo()"), b0);
        await shot("thu_gon");
        await ev("(() => { __g.sec().querySelector('.dvd-psec-h').click(); return 1; })()"); await sleep(300);
        const c = await ev("({ shut: __g.sec().classList.contains('shut') })");
        // người dùng đã đóng bảng Thuộc tính (bản cũ) + chưa có cờ G176 → mở lại một lần; đóng lần nữa → tải lại vẫn đóng
        await ev("localStorage.setItem('dvd:props', '0'); localStorage.removeItem('dvdrebar:g176props'); 1");
        await goCad(); const d1 = await ev("({ pal: DVDCAD.propertiesPalette(), flag: localStorage.getItem('dvdrebar:g176props') })");
        await ev("DVDCAD.propertiesPalette(false), 1");
        await goCad(); const d2 = await ev("({ pal: DVDCAD.propertiesPalette() })");
        await ev("DVDCAD.propertiesPalette(true), 1");
        const ok = a.shut && /"collapsed":true/.test(a.ls || "") && b.want && b.palOn && b.shut && b.vis && !c.shut && d1.pal === true && d1.flag === "1" && d2.pal === false;
        return { ok, detail: JSON.stringify({ a, b: { want: b.want, palOn: b.palOn, shut: b.shut, vis: b.vis, sum: b.sum }, c, d1, d2 }) };
    });

    await step("G176", "giao diện sáng (nút ◐): bảng Thuộc tính + trang trong mục DVD Rebar sáng; trở lại tối", async () => {
        await ensure();
        // bản vẽ có thép (bài trước tải lại trang → bản vẽ mới trống): vẽ D1 lại rồi chọn một thanh
        if (!(await ev("__dvdrebarBridge.rebarObjs().length"))) {
            await ev("(async () => { await __e.fresh(); window.__prompt = ''; DVDCmd.run('DVDVEDAM'); return 1; })()");
            await ev("__e.clickOk('Vẽ', 120000)", 130000); await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
            await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); __e.zoomTo(-1000, -3000, 16000, 2000); return 1; })()", 70000);
        }
        await ev("(() => { const b = __dvdrebarBridge; const x = b.rebarObjs().find(e => b.barOf(e) === e && !e.grp); DVDCAD.setSelection([x]); return 1; })()"); await sleep(1300);
        const th = () => ev("({ pal: __g.pal().dataset.theme, bg: getComputedStyle(__g.pal()).backgroundColor, sec: __g.doc().documentElement.getAttribute('data-theme'), sbg: getComputedStyle(__g.doc().body).backgroundColor })");
        const a = await th(); await ev("document.getElementById('themeBtn').click(), 1"); await sleep(700);
        const b = await th(); await shot("sang");
        await ev("document.getElementById('themeBtn').click(), 1"); await sleep(500);
        const c = await th();
        return { ok: a.pal === "dark" && a.sec === "dark" && b.pal === "light" && b.sec === "light" && a.bg !== b.bg && a.sbg !== b.sbg && c.pal === "dark" && c.sec === "dark", detail: JSON.stringify([a, b, c]) };
    });
}
