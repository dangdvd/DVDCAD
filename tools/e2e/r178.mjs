// Đợt 178 (nhánh R): nhóm Cài đặt của add-in addins/dvdrebar.js với lõi DVD Rebar thật (RPC Web178R: settingsGet / settingsReload / settingsSave, shopVn, drawStyle,
// configStamp, templateStd). Gọi từ run.mjs (--r178 <thư mục R_files>): r178Tests(ctx).
//   lệnh chạy như người dùng (gõ lệnh, từ khoá); hộp chọn mục Shop VN / hộp Cài đặt tắt bằng window.__dvdrebarR178.state.quiet (kết quả đọc từ state.last).
//   R178_acad.json (bài AutoCAD 'Đợt 178 R'): mã cấu hình mặc định / Shop VN AutoCAD tính — so với mã lõi web tính trong trình duyệt (SHA-256 WASM).
//   R178_acad.dwg: dấu cấu hình "R178 AutoCAD" (D1, C1) — DVDCAUHINHBV đọc, GhiLai, lưu R178_dvdcad1.dwg cho bài AutoCAD đọc lại.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = `(() => { if (window.__r) return 1;
  if (!window.__clog) { window.__clog = []; const o = DVDCmd.log; DVDCmd.log = m => { try { window.__clog.push(Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.nt).join('') : String(m)); if (window.__clog.length > 200) window.__clog.shift(); } catch (_) { } return o(m); }; }
  const B = () => window.__dvdrebarBridge, R = () => window.__dvdrebarR178;
  window.__r = {
    last() { return R().state.last; }, call(m, p) { return B().call(m, p || {}); },
    members() { return B().db.members.map(r => r.kind + ':' + r.name); },
    xmlOf(name) { const r = B().db.members.find(m => m.name === name); return r ? r.xml : ''; },
    log(n) { return (window.__clog || []).slice(-(n || 6)).join(' ¶ '); },
    nod() { return R().nod(); },
    texts(key) { const L = R().nod() || []; const x = L.find(n => n.name === key); return x ? (x.items || []).filter(i => i[0] === 1).map(i => i[1]) : null; },
    async waitCore(ms = 60000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
    async run(...xs) { for (const x of xs) { const s0 = DVDAcad.reqSeq || 0; DVDCmd.run(x); const t0 = Date.now(); while (DVDAcad.busy() && (DVDAcad.reqSeq || 0) === s0 && Date.now() - t0 < 60000) await __e.w(40); await __e.w(60); } await __e.idle(120000); return this.waitCore(); },
    async draw(cmd, at) { DVDCmd.run(cmd); if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000); if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); return 'ok'; },
    undoN() { return editUndoStack.length; }
  }; return 1; })()`;

export async function r178Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR }) {
    await ev(PAGE);
    const stepR = (n, f) => step("R178", n, async () => { const r = await f(); if (r && !r.ok) r.detail = (r.detail || "") + " ‖ dòng lệnh: " + String(await ev("(window.__clog || []).slice(-14).join(' ¶ ')")).replace(/\s+/g, " ").slice(-900); return r; });
    const accFile = DIR ? join(DIR, "R178_acad.json") : null;
    const acc = accFile && existsSync(accFile) ? JSON.parse(readFileSync(accFile, "utf8")) : null;
    await ev("(async () => { await __e.fresh(); window.__dvdrebarR178.state.quiet = true; return 1; })()");

    await stepR("ribbon: Cài Đặt ▾ của panel Hệ Thống có Cấu hình của bản vẽ, Bộ thông số Shop VN, Shop / thiết kế, Load template, Cấu hình add-in; DVDCHUACOWEB không còn các mục này", async () => {
        const r = await ev(`(() => { const T = DVDAcad.ribbon.RIB.dvdrebar; const sy = T.panels.find(p => p.id === 'dvdr-system'); const it = sy.items.find(x => x.cmd === 'DVDCAIDAT'); const menu = (it.menu || []).filter(Array.isArray).map(x => x[0]);
          const need = ['DVDCAIDAT', 'DVDCAUHINHBV', 'DVDSHOPVN', 'DVDKIEUVE', 'DVDTEMPLATE', 'DVDCAUHINHADDIN']; const miss = need.filter(c => !menu.includes(c)), noCmd = need.filter(c => !DVDCmd.commands.some(x => x.k.includes(c)));
          window.__dvdrebarR178.prune(); DVDCmd.run('DVDCHUACOWEB'); const txt = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove();
          const still = ['Cấu hình bản vẽ', 'Shop VN', 'Kiểu vẽ', 'Template'].filter(s => txt.includes(s));
          return { menu, miss, noCmd, still, mau: txt.includes('Mẫu Excel'), lop: txt.includes('Lớp') }; })()`);
        return { ok: r.miss.length === 0 && r.noCmd.length === 0 && r.still.length === 0 && r.mau, detail: JSON.stringify(r) };
    });

    await stepR("settingsSave { defaults } → cài đặt mặc định: mã cấu hình lõi web (SHA-256 trong trình duyệt) = mã AutoCAD (R178_acad.json)", async () => {
        const r = await ev(`(async () => { const a = await __r.call('settingsSave', { defaults: true }); const b = await __r.call('settingsGet'); return { hash: b.hash, name: b.name, scale: b.scale, mode: b.drawMode, from: a.fromStore }; })()`, 120000);
        return { ok: /^2\.[0-9A-F]{12}$/.test(r.hash) && r.name === "Mặc định" && (!acc || r.hash === acc.defaults), detail: JSON.stringify(r) + " · AutoCAD " + JSON.stringify(acc) };
    });

    await stepR("DVDSHOPVN DanhSach → ApDung (mọi mục) → mã = mã Shop VN của AutoCAD; HoanTac → về mã mặc định; ApDung lại", async () => {
        const r = await ev(`(async () => { await __r.run('DVDSHOPVN', 'DanhSach'); const L = __r.last(); const n = L.res.changes, rows = L.res.rows.length;
          await __r.run('DVDSHOPVN', 'ApDung'); const A1 = __r.last(); const h1 = (await __r.call('settingsGet')).hash;
          await __r.run('DVDSHOPVN', 'HoanTac'); const U = __r.last(); const h2 = (await __r.call('settingsGet')).hash;
          await __r.run('DVDSHOPVN', 'ApDung'); const h3 = (await __r.call('settingsGet')).hash;
          await __r.run('DVDSHOPVN', 'DanhSach'); const n2 = __r.last().res.changes;
          return { n, rows, changed: A1.res.changed.length, msg: A1.res.message, h1, undo: U.res.message, restored: U.res.restored, h2, h3, n2 }; })()`, 240000);
        const okAcc = !acc || (r.h1 === acc.shopvn && r.h2 === acc.defaults && r.changed === acc.shopvnKeys);
        return { ok: r.n > 10 && r.changed === r.n && /Đã áp \d+ ô của bộ Shop VN/.test(r.msg) && r.restored === r.n && r.h2 !== r.h1 && r.h3 === r.h1 && r.n2 === 0 && okAcc, detail: JSON.stringify(r) };
    });

    await stepR("DVDTEMPLATE: lớp DVD Rebar, kiểu chữ, kiểu kích thước DVD_1-<tỉ lệ> (hiện hành), khối tag theo Cài đặt", async () => {
        const r = await ev(`(async () => { await __e.fresh(); const l0 = DVDCAD.layers().length; await __r.run('DVDTEMPLATE'); const a = __r.last(); const st = a.res.t.standards;
          const lays = DVDCAD.layers(); const need = st.layers.map(l => l.name); const miss = need.filter(n => !lays.includes(n));
          return { l0, l1: lays.length, miss, made: a.res.made.length, cur: a.res.cur, dim: a.res.t.dimStyle, tag: !!(window._dvdBlocks || {})[st.tagBlock.name], msg: __r.log(1) }; })()`, 120000);
        return { ok: r.miss.length === 0 && r.made > 0 && r.cur && /^DVD_1-/.test(r.dim) && r.tag && /Đã nạp template/.test(r.msg), detail: JSON.stringify(r) };
    });

    await stepR("DVDKIEUVE: D1 + C1 vẽ (rời) → đổi sang kiểu kia cho cả 2 cấu kiện (XML), 'Kiểu bản vẽ mặc định' lưu; một U trả XML; đổi lại", async () => {
        const a = await ev("__r.draw('DVDVEDAM', '0,0')", 200000), b = await ev("__r.draw('DVDVECOT', '40000,0')", 200000);
        const r = await ev(`(async () => { const g = await __r.call('settingsGet'); const to = g.drawMode === 'Vẽ thiết kế' ? 'Shop' : 'ThietKe', back = to === 'Shop' ? 'ThietKe' : 'Shop';
          const x0 = __r.xmlOf('D1'), u0 = __r.undoN(); await __r.run('DVDKIEUVE', to, 'Co'); const L = __r.last(); const g2 = await __r.call('settingsGet');
          const x1 = __r.xmlOf('D1'), du = __r.undoN() - u0; undoEdit(); await __e.w(300); const xb = __r.xmlOf('D1'); redoEdit(); await __e.w(300);
          await __r.run('DVDKIEUVE', back, 'Co'); const L2 = __r.last(); const g3 = await __r.call('settingsGet');
          return { m: __r.members(), from: g.drawMode, to: g2.drawMode, total: L.res.total, changed: L.changed, msg: L.res.message, du, sameAfterUndo: xb === x0, changedXml: x1 !== x0, back: g3.drawMode, changed2: L2.changed }; })()`, 240000);
        return { ok: a === "ok" && b === "ok" && r.total === 2 && r.changed === 2 && r.from !== r.to && r.changedXml && r.sameAfterUndo && r.du === 1 && /Kiểu bản vẽ:/.test(r.msg) && r.back === r.from && r.changed2 === 2, detail: a + " / " + b + " · " + JSON.stringify(r) };
    });

    await stepR("DVDCAUHINHBV bản vẽ chưa có dấu → GhiLai: NOD DVDR_CAUHINH từ điển BANVE = V2 | Mặc định | mã | ngày | web; U gỡ, REDO trả", async () => {
        const r = await ev(`(async () => { await __e.fresh(); await __r.run('DVDCAUHINHBV', 'GhiLai'); const L = __r.last(); const t = __r.texts('BANVE'); const g = await __r.call('settingsGet');
          undoEdit(); await __e.w(300); const gone = !__r.nod(); redoEdit(); await __e.w(300); return { no: L.res.noStamp, t, hash: g.hash, gone, back: !!__r.texts('BANVE'), msg: __r.log(1) }; })()`, 120000);
        return { ok: /chưa có dấu cấu hình/.test(r.no || "") && r.t && r.t[0] === "V2" && r.t[1] === "Mặc định" && r.t[2] === r.hash && /^\d{4}-\d\d-\d\d$/.test(r.t[3]) && r.t[4] === "web" && r.gone && r.back, detail: JSON.stringify(r) };
    });

    const acadDwg = DIR ? join(DIR, "R178_acad.dwg") : null;
    if (acadDwg && existsSync(acadDwg)) await stepR("mở R178_acad.dwg (AutoCAD): DVDCAUHINHBV đọc cấu hình \"R178 AutoCAD\" + 2 cấu kiện (mã Shop VN = đang dùng) → GhiLai giữ M_D1 / M_C1; lưu DWG 2018 → mở lại: từ điển còn đủ; ghi R178_dvdcad1.dwg", async () => {
        await ev("window.__r178a = " + JSON.stringify(readFileSync(acadDwg).toString("base64")) + "; 1");
        const r = await ev(`(async () => { await __e.fresh(); await __e.openDwg(__e.unb64(window.__r178a), 'R178_acad.dwg'); { const t0 = Date.now(); while (!(DVDCAD.namedObjects && DVDCAD.namedObjects().some(n => n.name === 'DVDR_CAUHINH')) && Date.now() - t0 < 15000) await __e.w(150); } await __e.w(1200); await __e.idle(30000);
          for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel && DVDAcad.cancel(true); await __e.w(200);
          const raw0 = JSON.stringify(DVDCAD.dictionary('DVDR_CAUHINH')).slice(0, 400), nodNames = (DVDCAD.namedObjects ? DVDCAD.namedObjects() : []).map(n => n.name + ':' + n.type);
          await __r.run('DVDCAUHINHBV', 'GhiLai'); const L = __r.last(); const keys0 = (__r.nod() || []).map(n => n.name).sort();
          const u8 = __e.dwg('R2018'); window.__r178 = __e.b64(u8); await __e.openDwg(u8, 'R178_dvdcad1.dwg'); await __e.w(800);
          const keys1 = (__r.nod() || []).map(n => n.name).sort(); const t = __r.texts('BANVE');
          return { raw0, nodNames, log: __r.log(8), profile: L.res.profile, hash: L.res.hash, current: L.res.current, lines: L.res.lines, keys0, keys1, t }; })()`, 180000);
        const b64 = await getBig("window.__r178");
        let file = "";
        if (DIR) { file = join(DIR, "R178_dvdcad1.dwg"); writeFileSync(file, Buffer.from(b64, "base64")); }
        const okH = !acc || r.hash === acc.shopvn;
        return { ok: r.profile === "R178 AutoCAD" && r.hash === r.current && okH && /2 cấu kiện có dấu, 0 cấu kiện khác/.test(r.lines[0]) && /cùng cấu hình/.test(r.lines[1])
                && r.keys0.length === 3 && r.keys0.join() === r.keys1.join() && r.t && r.t[1] === "Mặc định" && r.t[4] === "web", detail: JSON.stringify(r) + (file ? " → " + file : "") };
    });
    else await step("R178", "mở R178_acad.dwg (AutoCAD) — chưa có tệp (chạy bài AutoCAD 'Đợt 178 R' trước, thư mục --r178)", async () => ({ ok: true, detail: acadDwg || "không có --r178" }));

    await stepR("DVDCAIDAT: hộp Cài đặt = trang /cai-dat của DVD Rebar web (iframe) + nút Cấu hình add-in; đóng → lõi nạp lại cài đặt đã lưu (settingsReload); đổi tỉ lệ (settingsSave) → lõi đọc lại tỉ lệ 50 / DVD_1-50 từ kho trình duyệt", async () => {
        const r = await ev(`(async () => { for (const o of document.querySelectorAll('.overlay')) o.remove(); try { DVDAcad.cancel && DVDAcad.cancel(true); } catch (_) { } await __e.idle(20000); const S = window.__dvdrebarR178.state; S.quiet = false; DVDCmd.run('DVDCAIDAT'); const t0 = Date.now(); while (!S.frame && Date.now() - t0 < 30000) await __e.w(100);
          const src = S.frame ? S.frame.getAttribute('src') : null; { const t2 = Date.now(); while (!S.frameLoaded && Date.now() - t2 < 30000) await __e.w(150); } const loaded = !!S.frameLoaded;
          const addin = !!document.querySelector('button[data-addin]'); S.last = null; const okd = await __e.clickOk('Đóng', 10000); const t1 = Date.now(); while (!(S.last && S.last.cmd === 'DVDCAIDAT') && Date.now() - t1 < 30000) await __e.w(100); await __r.waitCore(); S.quiet = true; const L1 = __r.last();
          const g = await __r.call('settingsGet'); const x = g.xml.replace(/<Scale>[^<]*<\\/Scale>/, '<Scale>50</Scale>');
          await __r.call('settingsSave', { xml: x }); const rl = await __r.call('settingsReload'); await __r.run('DVDCAIDAT'); const L2 = __r.last();
          await __r.call('settingsSave', { xml: g.xml }); await __r.run('DVDCAIDAT');
          return { src, loaded, addin, okd, unchanged: !!(L1 && L1.after && L1.after.xml === L1.before.xml), msg1: __r.log(3), scale: rl.scale, dim: rl.dimStyle, fromStore: rl.fromStore, l2: L2 && L2.after && L2.after.scale }; })()`, 180000);
        return { ok: /\/cai-dat$/.test(r.src || "") && r.loaded && r.addin && r.unchanged && r.scale === 50 && r.dim === "DVD_1-50" && r.fromStore, detail: JSON.stringify(r) };
    });
    await ev("(async () => { window.__dvdrebarR178.state.quiet = false; try { await window.__dvdrebarBridge.call('settingsSave', { defaults: true }); } catch (_) { } return 1; })()", 60000);
}
