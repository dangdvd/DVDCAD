// Kiểm đầu–cuối DVDCAD trong Edge / Chromium headless (CDP). Không cần cài gói: Node >= 22.
//
//   node tools/e2e/run.mjs                       # bài bộ máy (sự kiện, XDATA, nhóm, khối lồng, kiểu kích thước, lưu–mở DXF / DWG)
//   node tools/e2e/run.mjs --only "XDATA|Nhóm"   # chỉ các bài khớp biểu thức
//   node tools/e2e/run.mjs --out <thư mục>       # nơi ghi kết quả (mặc định tools/e2e/out, không commit)
//
// Bài add-in DVD Rebar (addins/dvdrebar.js) — cần lõi DVD Rebar bản web + máy chủ bản quyền thử (không có trong repo này):
//   --dvdrebar-root <wwwroot bản web>  phục vụ ở --dvdrebar-port (mặc định 5319; máy chủ bản quyền phải cho phép nguồn này)
//   --dvdrebar-url <địa chỉ>           hoặc dùng bản web đang chạy sẵn (vd http://localhost:5288)
//   --lic <máy chủ bản quyền thử> --acct <tệp tài khoản thử JSON> --email <tài khoản> --keys <tệp khoá công khai thử JSON>
//   --dwg <bản vẽ DVD Rebar AutoCAD>    cho bài DVDNAPBANVE (vd "Mat bang ket cau.dwg")
//   --fake-core [--fixtures <thư mục>]  lõi giả tools/e2e/fakecore (giao thức proto 2, không cần bản quyền); <thư mục>/beam.json, column.json, pile_cap.json = gói hình mẫu
//   --x3                               bài vòng X3 (thép rời, sửa từng thanh) với lõi thật — lõi giả luôn chạy các bài này
//   --cad-dir <bản dựng tools/build-cad.ps1>   bài /cad/: DVDCAD trong thư mục con của trang lõi (cùng nguồn, tiêu đề tools/cad-headers.txt)
//   --s176 <thư mục DvdWebTest s176>   Đợt 176 S: bài sàn với mẫu tường + cột + lỗ (bài sàn DVDTHEPSAN / DVDSANPHANG chạy khi có lõi thật)
//   --r178 <thư mục>                   Đợt 178 R: nhóm Cài đặt của add-in (tools/e2e/r178.mjs) — đọc R178_acad.json / .dwg, ghi R178_dvdcad1.dwg trong thư mục
//   --s179 <thư mục>                   Đợt 179 S: vẽ thép của add-in (tools/e2e/s179.mjs) — DVDTHEPTUDO / DVDVETHEP, ghi S179_dvdcad1.dwg trong thư mục
//   --b179 <thư mục>                   Đợt 179 B: DVDMAQR, DVDSUADOI, DVDTKBETONG, DVDSOSANHTK (tools/e2e/b179.mjs) — đọc B179_acad.json / .dwg, ghi B179_dvdcad1.dwg trong thư mục
//   --d177 <thư mục>                   Đợt 177 D: lệnh DVDTANG / DVDLUOITRUC của add-in (tools/e2e/d177.mjs) — đọc D177_acad.dwg, ghi D177_dvdcad1.dwg trong thư mục
//   --e178 <thư mục>                   Đợt 178 E: lệnh DVDVEMB / DVDMAUCK của add-in (tools/e2e/e178.mjs) — đọc E178_acad.dwg, ghi E178_dvdcad1.dwg trong thư mục
//   --q178 <thư mục>                   Đợt 178 Q: DVDETABS / DVDNHAPIFC của add-in (tools/e2e/q178.mjs) — đọc Q178_mau.e2k / .ifc + Q178_expect.json, ghi Q178_dvdcad*.dwg trong thư mục
//   --f179 <thư mục>                   Đợt 179 F: DVDLAYMONG của add-in (tools/e2e/f179.mjs) — đọc nhaxe.dwg / nsx.dwg + F179_expect.json, ghi F179_dvdcad1.dwg trong thư mục
//   --n179 <thư mục>                   Đợt 179 N: DVDTOADOCOC / DVDTHEPCHO / DVDBOTRICOC / DVDMBTHEPCHO của add-in (tools/e2e/n179.mjs) — đọc N179_acad.dwg + N179_expect.json, ghi N179_dvdcad1.dwg
//   --g176 [thư mục ảnh]               Đợt 176 G (cùng --w2): mục DVD Rebar trong bảng Thuộc tính của DVDCAD (tools/e2e/g176.mjs); bài bộ máy "Mục Thuộc tính" luôn chạy
//   --l178                             Đợt 178 L: tờ bản vẽ (DVDKHUNGTEN, DVDDANTRANG, DVDXUATLAYOUT, DVDXUATPDF, DVDDANHMUCBV, DVDSOTO, DVDGHICHU › KhungTen — tools/e2e/l178.mjs)
//   --p177                             Đợt 177 P: lệnh panel Xuất Bản (DVDTKCK, DVDTONGHOP, DVDLINKTK, DVDXUATEXCEL, DVDBVBS, DVDPHOITHEP, DVDVESHOP, DVDDONGBO — tools/e2e/p177.mjs)
// Tệp DXF / DWG do bài kiểm ghi ra nằm trong <out>/files — dùng để mở bằng AutoCAD (AUDIT) nếu có.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic, launch, sleep, parseHeaders } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..", "..");
const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg("--out", join(here, "out"))); const FILES = join(OUT, "files"), SHOTS = join(OUT, "shots");
for (const d of [OUT, FILES, SHOTS]) mkdirSync(d, { recursive: true });
const ONLY = arg("--only") ? new RegExp(arg("--only"), "i") : null;
const PORT = +arg("--port", 5390), CDP = +arg("--cdp", 9392), WPORT = +arg("--dvdrebar-port", 5319);
const logFile = join(OUT, "e2e.log"); writeFileSync(logFile, "");
const log = s => { console.log(s); try { writeFileSync(logFile, s + "\n", { flag: "a" }); } catch { } };

// ------------------------------------------------------------------ máy chủ + trình duyệt
const srv = await serveStatic(repo, PORT, arg("--dwg") ? { mounts: { "/__f/": dirname(resolve(arg("--dwg"))) } } : {});   // /__f/: thư mục bản vẽ thử ngoài repo
let wsrv = null, WURL = arg("--dvdrebar-url");
if (arg("--dvdrebar-root")) { wsrv = await serveStatic(arg("--dvdrebar-root"), WPORT, { spa: true }); WURL = `http://127.0.0.1:${WPORT}`; }
const FAKE = process.argv.includes("--fake-core"), FIX = arg("--fixtures") ? resolve(arg("--fixtures")) : null, CADDIR = arg("--cad-dir") ? resolve(arg("--cad-dir")) : null, after = [];
if (FAKE && !WURL) { wsrv = await serveStatic(join(here, "fakecore"), WPORT, FIX ? { mounts: { "/__fix/": FIX } } : {}); WURL = `http://127.0.0.1:${WPORT}`; }
const B = await launch({ port: CDP, profile: join(OUT, "profile"), log });
const BASE = `http://127.0.0.1:${PORT}/index.html`;
const ev = B.ev, waitFor = B.waitFor;

const HELP = `(() => { if (window.__e) return 1; const A = DVDAcad;
  window.confirm = () => true; { const gp = A.getPoint; A.getPoint = function(p){ window.__prompt = String(p); return gp.apply(this, arguments); }; } window.alert = m => { (window.__alerts = window.__alerts || []).push(String(m)); };
  window.__e = {
    w: ms => new Promise(r => setTimeout(r, ms)),
    async idle(ms = 30000) { const t0 = Date.now(); while (A.busy() && Date.now() - t0 < ms) await this.w(50); return !A.busy(); },
    async cmd(...xs) { try { selEnts.clear(); } catch (_) { } for (const x of xs) { DVDCmd.run(x); await this.w(70); } await this.w(150); },
    async fresh() { A.cancel(true); for (const o of document.querySelectorAll('.overlay')) o.remove(); A.newDrawing(); await this.w(350); },
    dxf() { return A.dxfR2000(modelEntities); },
    async openDxf(t, name) { loadDXF(t, name || 'e2e.dxf'); await this.w(500); },
    dwg(ver) { return A.dwgNative(modelEntities, { version: ver || 'R2018', layouts: true }); },
    async openDwg(u8, name) { await loadDWG(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength), name || 'e2e.dwg'); await this.w(600); },
    b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
    unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
    okBtn(text) { return [...document.querySelectorAll('.overlay .dvd-ok')].find(b => b.getClientRects().length && (!text || b.textContent.includes(text))); },
    async clickOk(text, ms = 60000) { const t0 = Date.now(); for (;;) { const b = this.okBtn(text); if (b) { b.click(); await this.w(150); return true; } if (Date.now() - t0 > ms) return false; await this.w(100); } },
    dlgText() { return [...document.querySelectorAll('.overlay')].filter(o => o.getClientRects().length).map(o => o.innerText).join(' | '); },
    cmdLog(n = 30) { const el = document.getElementById('cmdHist') || document.querySelector('.cmd-hist, #cmdlog, .dvd-cmdlog'); return el ? el.innerText.split('\\n').slice(-n).join('\\n') : ''; },
    count(pred) { return modelEntities.filter(pred).length; },
    types(list) { const m = {}; for (const e of list || modelEntities) { const k = e.grp ? (String(e.blk || '').startsWith('*DIM') ? 'DIM' : 'BLK') + ':' + e.type : e.type; m[k] = (m[k] || 0) + 1; } return m; },
    scr(x, y) { const c = document.getElementById('cv').getBoundingClientRect(), p = toScreen(x, y); return { x: c.left + p.x, y: c.top + p.y }; },
    zoomTo(x0, y0, x1, y1) { const m = Math.max(x1 - x0, y1 - y0) * 0.2; zoomToWorldRect(x0 - m, y0 - m, x1 + m, y1 + m); draw(); }
  }; return 1; })()`;

async function openCad() {
    await B.go(BASE);
    const ok = await waitFor("!!(window.DVDAcad && window.DVDCAD && window.DVDCmd && window.DVDLisp && window.DVDCAD.on) && document.readyState === 'complete'", 90000);
    if (!ok) throw new Error("DVDCAD không nạp được");
    await sleep(800); await ev(HELP); await ev("__e.fresh()");
}
const mouse = async (type, p, extra = {}) => B.send("Input.dispatchMouseEvent", Object.assign({ type, x: p.x, y: p.y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }, extra));
async function click(p, n = 1) { await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y }); for (let k = 1; k <= n; k++) { await mouse("mousePressed", p, { clickCount: k }); await mouse("mouseReleased", p, { clickCount: k }); } await sleep(120); }

// ------------------------------------------------------------------ bài kiểm
const results = [];
async function step(group, name, fn) {
    if (ONLY && !ONLY.test(group + " " + name)) return;
    const t0 = Date.now(); let r;
    try { r = await fn(); } catch (e) { r = { ok: false, detail: "ngoại lệ: " + (e && e.message || e) }; }
    const ms = Date.now() - t0; r = r || { ok: false };
    if (!r.ok) { try { await Promise.race([B.shot(join(SHOTS, (group + "_" + name).replace(/[^\w]+/g, "_").slice(0, 80) + ".png")), sleep(10000)]); } catch { } }
    results.push({ group, name, ok: !!r.ok, ms, detail: String(r.detail ?? "").slice(0, 600) });
    log(`${r.ok ? "ĐẠT" : "LỖI"} [${group}] ${name} (${(ms / 1000).toFixed(1)} s) — ${String(r.detail ?? "").slice(0, 400)}`);
    try { await ev("DVDAcad.cancel(true); for (const o of document.querySelectorAll('.overlay')) o.remove(); window.__prompt = ''; 1", 5000); } catch { }
}
const saveText = (name, text) => { writeFileSync(join(FILES, name), text); return name; };
// chuỗi lớn trong trang (DXF vài MB): lấy từng khúc 512 KB — CDP trả một giá trị lớn rất chậm
async function getBig(expr) { const n = await ev(`(window.__big = ${expr}, window.__big.length)`, 120000); let out = ""; for (let i = 0; i < n; i += 524288) out += await ev(`window.__big.slice(${i}, ${i + 524288})`, 60000); await ev("window.__big = null, 1"); return out; }
const saveB64 = (name, b64) => { writeFileSync(join(FILES, name), Buffer.from(b64, "base64")); return name; };

await openCad();

// ---------- 1. Sự kiện: gom theo lệnh, bản sao kèm nguồn, xoá, hoàn tác
await step("Sự kiện", "appended / modified / erased / commandEnded gom theo lệnh; COPY / MIRROR / ARRAY báo nguồn; undo", async () => {
    const r = await ev(`(async () => { await __e.fresh(); const L = []; const on = n => DVDCAD.on(n, e => L.push({ n, c: e.command, k: (e.entities || e.appended || []).length, src: (e.copies || []).filter(x => x.source).length, p: (e.pairs || []).length }));
      for (const n of ['appended', 'modified', 'erased', 'commandWillStart', 'commandEnded', 'undo', 'redo']) on(n);
      await __e.cmd('LINE', '0,0', '100,0', ''); await __e.cmd('COPY', 'L', '', '0,0', '0,50', ''); await __e.cmd('MIRROR', 'L', '', '0,0', '100,100', 'N');
      await __e.cmd('ARRAY', 'L', '', 'R', '3', '1', '30', ''); await __e.w(200); DVDAcad.cancel(true); const nArr = modelEntities.length;
      await __e.cmd('ERASE', 'ALL', ''); const nErase = modelEntities.length; undoEdit(); const nUndo = modelEntities.length; redoEdit(); undoEdit();
      // ngoài lệnh: API add → báo ngay (microtask)
      const got = []; const f = e => got.push(e.entities.length); DVDCAD.on('appended', f); DVDCAD.add([{ type: 'CIRCLE', cx: 0, cy: 0, r: 5 }]); await __e.w(20); DVDCAD.off('appended', f);
      return { L, nArr, nErase, nUndo, outside: got }; })()`);
    const by = (n, c) => r.L.filter(x => x.n === n && (!c || x.c === c));
    const ok = by("appended", "LINE")[0]?.k === 1 && by("appended", "COPY")[0]?.src === 1 && by("appended", "MIRROR")[0]?.src === 1 && (by("appended", "ARRAY")[0]?.src || 0) >= 2
        && by("erased", "ERASE")[0]?.k === r.nArr && r.nErase === 0 && r.nUndo === r.nArr && by("undo").length === 2 && by("undo")[0].k === r.nArr && by("redo").length === 1
        && by("commandEnded").length >= 5 && by("appended", "LINE").length === 1 && r.outside[0] === 1;
    return { ok, detail: `LINE→${by("appended", "LINE")[0]?.k} · COPY nguồn ${by("appended", "COPY")[0]?.src} · MIRROR nguồn ${by("appended", "MIRROR")[0]?.src} · ARRAY ${by("appended", "ARRAY")[0]?.k} (nguồn ${by("appended", "ARRAY")[0]?.src}) · ERASE ${by("erased", "ERASE")[0]?.k}/${r.nArr} · undo trả ${r.nUndo} · sự kiện undo ${by("undo").length}, redo ${by("redo").length} · ngoài lệnh ${r.outside}` };
});

// ---------- 2. Kéo nắm (grip) bằng chuột thật → sự kiện 'grip' + 'modified' (trước / sau)
await step("Sự kiện", "kéo nắm (grip) bằng chuột → 'grip' có đối tượng trước / sau", async () => {
    await ev(`(async () => { await __e.fresh(); await __e.cmd('LINE', '0,0', '100,0', ''); __e.zoomTo(0, -20, 100, 20); window.__g = []; DVDCAD.on('grip', e => __g.push(e.pairs.map(p => [p.before.x2, p.after.x2, p.before === p.after]))); DVDCAD.on('modified', e => __g.push('m:' + e.command)); return 1; })()`);
    const mid = await ev("__e.scr(50, 0)"), end = await ev("__e.scr(100, 0)"), to = await ev("__e.scr(120, 30)");
    await click(mid); await sleep(200);   // chọn đường → hiện nắm
    // kéo nắm đầu mút (nhấn – rê – thả) tới điểm mới
    await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x, y: end.y }); await sleep(60); await mouse("mousePressed", end); await sleep(60);
    for (let k = 1; k <= 6; k++) { await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x + (to.x - end.x) * k / 6, y: end.y + (to.y - end.y) * k / 6, button: "left", buttons: 1 }); await sleep(40); }
    await mouse("mouseReleased", to); await sleep(400);
    const r = await ev(`({ g: __g, e: modelEntities.map(e => [e.x2, e.y2]) })`);
    const g = r.g.find(x => Array.isArray(x));
    return { ok: !!g && Math.abs(g[0][0] - 100) < 1e-6 && Math.abs(g[0][1] - 120) < 1 && r.g.includes("m:GRIP"), detail: JSON.stringify(r) };
});

// ---------- 3. Nhấp đúp: add-in nhận trước, chặn được hành vi mặc định
await step("Sự kiện", "nhấp đúp → 'doubleclick' (đối tượng + XDATA), preventDefault bỏ sửa chữ mặc định", async () => {
    await ev(`(async () => { await __e.fresh(); await __e.cmd('TEXT', '0,0', '10', '0', 'ABC', ''); await __e.w(200); DVDAcad.cancel(true); const t = modelEntities.find(e => e.type === 'TEXT'); if (t) DVDCAD.xdata.set(t, 'E2E', [[1000, 'nhan']]); __e.zoomTo(-5, -5, 40, 15);
      window.__d = []; DVDCAD.on('doubleclick', e => { __d.push([e.entity.type, JSON.stringify(e.xdata)]); e.preventDefault(); }); return 1; })()`);
    const p = await ev("(() => { const t = modelEntities.find(e => e.type === 'TEXT'); return __e.scr(t.x + 3, t.y + 4); })()");
    await click(p, 2); await sleep(400);
    const r = await ev(`({ d: __d, editor: !!document.querySelector('textarea.inline-edit, .te-inline, #inlineText, .dvd-te') && [...document.querySelectorAll('textarea')].some(t => t.offsetParent), n: modelEntities.length })`);
    return { ok: r.d.length === 1 && r.d[0][0] === "TEXT" && /nhan/.test(r.d[0][1]) && !r.editor, detail: JSON.stringify(r) };
});

// ---------- 4. XDATA: set / get / UNDO / COPY / khối chèn / DXF + DWG (1005 đổi theo handle mới)
await step("XDATA", "set / get, một bước UNDO, COPY chép theo, lỗi mã sai", async () => {
    const r = await ev(`(async () => { await __e.fresh(); await __e.cmd('LINE', '0,0', '100,0', ''); const e = modelEntities[0];
      const w = DVDCAD.xdata.set(e, 'E2E_APP', [[1000, 'Phần tử Ø16'], [1070, 7], [1071, 123456], [1040, 2.5], [1010, [1, 2, 3]], [1002, '{'], [1000, 'x'], [1002, '}']])[0];
      const g1 = DVDCAD.xdata.get(w, 'E2E_APP'); undoEdit(); const g0 = DVDCAD.xdata.get(modelEntities[0], 'E2E_APP'); redoEdit();
      await __e.cmd('COPY', 'L', '', '0,0', '0,40', ''); const cps = modelEntities.map(x => DVDCAD.xdata.get(x, 'E2E_APP') ? 1 : 0);
      let bad = null; try { DVDCAD.xdata.set(modelEntities[0], 'E2E_APP', [[1001, 'x']]); } catch (err) { bad = err.message; }
      return { g1, g0, cps, bad, apps: DVDCAD.xdata.apps(modelEntities[0]) }; })()`);
    return { ok: r.g1?.length === 8 && r.g1[0][1] === "Phần tử Ø16" && r.g0 === null && r.cps.join() === "1,1" && /1001/.test(r.bad || "") && r.apps.includes("E2E_APP"), detail: JSON.stringify(r).slice(0, 400) };
});

await step("XDATA", "lưu–mở DXF 2018 + DWG 2018: XDATA đối tượng + khối chèn, 1005 trỏ đúng đối tượng sau khi đổi handle", async () => {
    const r = await ev(`(async () => { await __e.fresh(); await __e.cmd('LINE', '0,0', '100,0', ''); await __e.cmd('CIRCLE', '50,50', '10');
      // khối chèn: BLOCK từ đường tròn rồi XDATA lên INSERT
      await __e.cmd('-BLOCK', 'BK1', '50,50', 'L', ''); await __e.cmd('-INSERT', 'BK1', '200,0', '1', '1', '0'); await __e.w(200);
      const ln = modelEntities.find(e => e.type === 'LINE' && !e.grp), ins = modelEntities.find(e => e.grp && e.bm);
      if (!ins) return { err: 'không tạo được khối', types: __e.types() };
      DVDCAD.xdata.set(ins, 'E2E_BLK', [[1000, 'khối'], [1070, 2]]);
      let t = __e.dxf(); await __e.openDxf(t, 'x1.dxf');   // lần 1: có handle
      const l1 = modelEntities.find(e => e.type === 'LINE' && !e.grp), i1 = modelEntities.find(e => e.grp && e.bm);
      DVDCAD.xdata.set(l1, 'E2E_APP', [[1000, 'trỏ khối'], [1005, DVDCAD.handleOf(i1)]]);
      // thêm đối tượng phía trước để handle đổi khi lưu lại
      for (let k = 0; k < 5; k++) DVDCAD.addLine({ x: 0, y: 10 * k + 100 }, { x: 50, y: 10 * k + 100 });
      t = __e.dxf(); const hInsDxf = DVDCAD.handleOf(modelEntities.find(e => e.grp && e.bm)); window.__x2 = t; await __e.openDxf(t, 'x2.dxf');
      const l2 = modelEntities.find(e => DVDCAD.xdata.get(e, 'E2E_APP')), ref2 = DVDCAD.xdata.get(l2, 'E2E_APP')[1][1], tgt2 = DVDCAD.byHandle(ref2);
      const blk2 = DVDCAD.xdata.get(modelEntities.find(e => e.grp && e.bm), 'E2E_BLK');
      const u8 = __e.dwg('R2018'); window.__x3 = __e.b64(u8); await __e.openDwg(u8, 'x3.dwg');
      const l3 = modelEntities.find(e => DVDCAD.xdata.get(e, 'E2E_APP')), ref3 = l3 && DVDCAD.xdata.get(l3, 'E2E_APP')[1][1], tgt3 = ref3 && DVDCAD.byHandle(ref3);
      const blk3 = DVDCAD.xdata.get(modelEntities.find(e => e.grp && e.bm) || {}, 'E2E_BLK');
      return { hInsDxf, ref2, tgt2: tgt2 && tgt2.bm && tgt2.bm.name, blk2, ref3, tgt3: tgt3 && tgt3.bm && tgt3.bm.name, blk3, n: modelEntities.length }; })()`);
    if (r.err) return { ok: false, detail: JSON.stringify(r) };
    saveText("xdata_r2018.dxf", await ev("window.__x2")); saveB64("xdata_r2018.dwg", await ev("window.__x3"));
    return { ok: r.ref2 === r.hInsDxf && r.tgt2 === "BK1" && r.blk2?.[0]?.[1] === "khối" && r.tgt3 === "BK1" && r.blk3?.[1]?.[1] === 2, detail: JSON.stringify(r) };
});

// ---------- 5. Nhóm (GROUP): tạo, XDATA nhóm, UNDO, lưu–mở DXF / DWG
await step("Nhóm", "DVDCAD.group.add / remove + UNDO; lưu–mở DXF 2018 + DWG 2018 giữ nhóm, thành viên, XDATA nhóm", async () => {
    const r = await ev(`(async () => { await __e.fresh(); await __e.cmd('LINE', '0,0', '100,0', ''); await __e.cmd('CIRCLE', '50,50', '10'); await __e.cmd('DIMLINEAR', '0,0', '100,0', '50,-20'); await __e.w(200);
      const ln = modelEntities.find(e => e.type === 'LINE' && !e.grp), ci = modelEntities.find(e => e.type === 'CIRCLE'), dm = modelEntities.find(e => e.grp && e.dimd);
      DVDCAD.group.add('DVDDAM_E2E', [ln, dm], { desc: 'Dầm thử', xdata: { E2E_APP: [[1000, 'TYPE'], [1000, 'BEAMDRAW'], [1040, 12.5]] } });
      DVDCAD.group.add('', [ci]);
      const g0 = DVDCAD.group.list().map(g => g.name + ':' + g.count); undoEdit(); const gU = DVDCAD.group.list().map(g => g.name); redoEdit();
      const t = __e.dxf(); window.__g1 = t; await __e.openDxf(t, 'g1.dxf');
      const g1 = DVDCAD.groups().map(g => [g.name, g.count, g.desc, JSON.stringify(g.xd), g.anon]);
      const u8 = __e.dwg('R2018'); window.__g2 = __e.b64(u8); await __e.openDwg(u8, 'g2.dwg');
      const g2 = DVDCAD.groups().map(g => [g.name, g.count, g.desc, JSON.stringify(g.xd), g.anon]);
      const rm = DVDCAD.group.remove('DVDDAM_E2E'); const g3 = DVDCAD.group.list().map(g => g.name);
      return { g0, gU, g1, g2, rm, g3 }; })()`);
    saveText("group_r2018.dxf", await ev("window.__g1")); saveB64("group_r2018.dwg", await ev("window.__g2"));
    const n0 = +String(r.g0.find(x => x.startsWith("DVDDAM_E2E:")) || ":0").split(":")[1];
    const okG = gs => { const a = gs.find(g => g[0] === "DVDDAM_E2E"); return a && n0 > 1 && a[1] === n0 && a[2] === "Dầm thử" && /BEAMDRAW/.test(a[3]) && /12\.5/.test(a[3]) && gs.some(g => /^\*A/.test(g[0]) && g[1] === 1 && g[4]); };
    return { ok: r.g0.length === 2 && r.gU.length === 1 && okG(r.g1) && okG(r.g2) && r.rm && r.g3.length === 1, detail: JSON.stringify(r).slice(0, 600) };
});

// ---------- 6. Khối lồng: đọc DXF có khối lồng + thuộc tính → lưu DXF / DWG → mở lại vẫn lồng
const NESTED = ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1015", "9", "$INSUNITS", "70", "4", "0", "ENDSEC", "0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LAYER", "70", "2",
    "0", "LAYER", "2", "0", "70", "0", "62", "7", "6", "CONTINUOUS", "0", "LAYER", "2", "THEP", "70", "0", "62", "1", "6", "CONTINUOUS", "0", "ENDTAB", "0", "ENDSEC",
    "0", "SECTION", "2", "BLOCKS",
    "0", "BLOCK", "8", "0", "2", "TAG_E2E", "70", "2", "10", "0", "20", "0", "30", "0", "3", "TAG_E2E", "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "30", "0", "40", "4",
    "0", "ATTDEF", "8", "0", "10", "0", "20", "0", "30", "0", "40", "2.5", "1", "", "3", "Số hiệu", "2", "MARK", "70", "0", "72", "1", "11", "0", "21", "0", "31", "0", "74", "2", "0", "ENDBLK", "8", "0",
    "0", "BLOCK", "8", "0", "2", "DAM_E2E", "70", "0", "10", "0", "20", "0", "30", "0", "3", "DAM_E2E", "0", "LINE", "8", "THEP", "10", "0", "20", "0", "30", "0", "11", "100", "21", "0", "31", "0",
    "0", "INSERT", "8", "THEP", "66", "1", "2", "TAG_E2E", "10", "30", "20", "10", "30", "0", "0", "ATTRIB", "8", "0", "10", "30", "20", "10", "30", "0", "40", "2.5", "1", "1", "2", "MARK", "70", "0", "72", "1", "11", "30", "21", "10", "31", "0", "74", "2", "0", "SEQEND", "8", "0",
    "0", "INSERT", "8", "THEP", "66", "1", "2", "TAG_E2E", "10", "70", "20", "10", "30", "0", "50", "90", "0", "ATTRIB", "8", "0", "10", "70", "20", "10", "30", "0", "40", "2.5", "1", "2", "2", "MARK", "70", "0", "72", "1", "11", "70", "21", "10", "31", "0", "74", "2", "0", "SEQEND", "8", "0",
    "0", "ENDBLK", "8", "0", "0", "ENDSEC",
    "0", "SECTION", "2", "ENTITIES", "0", "INSERT", "8", "0", "2", "DAM_E2E", "10", "1000", "20", "500", "30", "0", "50", "30", "0", "INSERT", "8", "0", "2", "DAM_E2E", "10", "1000", "20", "800", "30", "0",
    "0", "ENDSEC", "0", "EOF", ""].join("\r\n");
await step("Khối lồng", "DXF có khối lồng (+ thuộc tính) → lưu DXF / DWG 2018 → mở lại: INSERT trong khối, thuộc tính đúng", async () => {
    const r = await ev(`(async () => { await __e.fresh(); await __e.openDxf(${JSON.stringify(NESTED)}, 'nested.dxf');
      const sum = () => { const ins = new Set(modelEntities.filter(e => e.grp).map(e => e.grp)); const nb = modelEntities.filter(e => e.nb && e.nb.length).length; const att = modelEntities.filter(e => e.att).map(e => e.text + '@' + (e.nb && e.nb[0] && e.nb[0].n)).sort().join(','); return { ins: ins.size, nb, att, n: modelEntities.length }; };
      const s0 = sum(); const t = __e.dxf(); window.__n1 = t;
      const blk = t.split('\\r\\n'); const iB = blk.indexOf('DAM_E2E'); const defs = []; for (let i = 0; i < blk.length - 1; i++) if (blk[i] === '0' && blk[i + 1] === 'BLOCK') defs.push(blk[i + 7] === 'AcDbBlockBegin' ? blk[i + 9] : blk.slice(i, i + 14).join('|'));
      const nestedIns = (t.match(/\\r\\nINSERT\\r\\n/g) || []).length;
      await __e.openDxf(t, 'nested2.dxf'); const s1 = sum();
      const u8 = __e.dwg('R2018'); window.__n2 = __e.b64(u8); await __e.openDwg(u8, 'nested3.dwg'); const s2 = sum();
      return { s0, s1, s2, defs, nestedIns }; })()`);
    saveText("nested_r2018.dxf", await ev("window.__n1")); saveB64("nested_r2018.dwg", await ev("window.__n2"));
    const same = (a, b) => a.ins === b.ins && a.nb === b.nb && a.att === b.att && a.n === b.n;
    return { ok: r.s0.ins === 2 && r.s0.nb === 8 && r.s0.att === "1@TAG_E2E,1@TAG_E2E,2@TAG_E2E,2@TAG_E2E" && same(r.s0, r.s1) && same(r.s0, r.s2) && r.nestedIns === 4, detail: JSON.stringify(r).slice(0, 600) };
});

// ---------- 7. Kiểu kích thước: kiểu có tên → DXF / DWG giữ kiểu + kích thước trỏ đúng kiểu
await step("Kiểu kích thước", "kiểu có tên (vạch xiên, DIMSCALE 25) → DXF / DWG 2018 có bảng DIMSTYLE đủ + kích thước mang tên kiểu", async () => {
    const r = await ev(`(async () => { await __e.fresh(); const D = DVDAcad.dimStyles, lib = D.lib(); lib['DVD_1-25'] = Object.assign({}, D.values(), { txt: 2.5, scl: 25, arrow: 'tick', exo: 0.8, exe: 0.6, gap: 0.4, asz: 0.6, dec: 0 }); D.saveLib(lib); D.setCurrent('DVD_1-25');
      await __e.cmd('DIMLINEAR', '0,0', '3000,0', '1500,-800'); D.setCurrent('Standard', lib); await __e.cmd('DIMLINEAR', '0,0', '0,2000', '-800,1000'); await __e.w(200);
      const t = __e.dxf(); window.__s1 = t; const L = t.split('\\r\\n'); const names = []; for (let i = 0; i < L.length - 1; i++) if (L[i] === 'AcDbDimStyleTableRecord') names.push(L[i + 2]);
      const dimRefs = []; for (let i = 0; i < L.length - 1; i++) if (L[i] === 'DIMENSION' && L[i - 1] === '0') { for (let k = i; k < i + 60; k++) if (L[k] === '  3' || L[k] === '3') { dimRefs.push(L[k + 1]); break; } }
      const tick = t.includes('_ArchTick'); const ds = () => { let j = -1; for (let i = 0; i < L.length - 2; i++) if (L[i] === 'AcDbDimStyleTableRecord' && L[i + 2] === 'DVD_1-25') { j = i + 1; break; } const o = {}; for (let k = j; j > 0 && k < j + 120 && L[k].trim() !== '0'; k += 2) o[L[k].trim()] = L[k + 1]; return o; };
      await __e.openDxf(t, 'ds1.dxf'); const n1 = modelEntities.filter(e => e.dimd).map(e => e.dimd.s && e.dimd.s.name).sort();
      const u8 = __e.dwg('R2018'); window.__s2 = __e.b64(u8); await __e.openDwg(u8, 'ds2.dwg'); const n2 = modelEntities.filter(e => e.dimd).map(e => e.dimd.s && e.dimd.s.name).sort();
      return { names, dimRefs, tick, v: ds(), n1, n2, docDs: Object.keys(DVDAcad._docDimStyles || {}) }; })()`);
    saveText("dimstyle_r2018.dxf", await ev("window.__s1")); saveB64("dimstyle_r2018.dwg", await ev("window.__s2"));
    return { ok: r.names.includes("DVD_1-25") && r.names.includes("Standard") && r.dimRefs.includes("DVD_1-25") && r.tick && +r.v["40"] === 25 && Math.abs(+r.v["42"] - 2) < 1e-6 && r.n1.includes("DVD_1-25") && r.n2.includes("DVD_1-25"), detail: JSON.stringify(r).slice(0, 600) };
});

// ---------- 8. Hỗn hợp cho AutoCAD: mọi thứ trong một bản vẽ (DXF 2018 + DWG 2018 + DWG 2013 + DXF 2010) để mở bằng AutoCAD (AUDIT)
await step("AutoCAD", "bản vẽ tổng hợp (XDATA + nhóm + khối lồng + kiểu kích thước) → DXF / DWG cho AutoCAD", async () => {
    const r = await ev(`(async () => { await __e.fresh(); await __e.openDxf(${JSON.stringify(NESTED)}, 'mix.dxf');
      const D = DVDAcad.dimStyles, lib = D.lib(); D.setCurrent('DVD_1-25', lib); await __e.cmd('DIMLINEAR', '0,0', '3000,0', '1500,-800'); D.setCurrent('Standard', lib); await __e.w(150);
      await __e.cmd('LINE', '0,0', '3000,0', ''); const ln = modelEntities.find(e => e.type === 'LINE' && !e.grp); const ins = modelEntities.find(e => e.grp && e.bm && e.bm.name === 'DAM_E2E');
      DVDCAD.xdata.set(ln, 'E2E_APP', [[1000, 'TYPE'], [1000, 'BAR'], [1070, 16], [1040, 3000.5], [1010, [0, 0, 0]]]); DVDCAD.xdata.set(ins, 'E2E_BLK', [[1000, 'DAM'], [1071, 99]]);
      DVDCAD.group.add('DVDDAM_D1_E2E', [ln, ins, modelEntities.find(e => e.dimd)], { desc: 'Dầm D1', xdata: { E2E_APP: [[1000, 'TYPE'], [1000, 'BEAMDRAW'], [1000, 'X'], [1040, 0], [1000, 'Y'], [1040, 0]] } });
      let t = __e.dxf(); await __e.openDxf(t, 'mix2.dxf');   // handle từ tệp → 1005
      const l2 = modelEntities.find(e => DVDCAD.xdata.get(e, 'E2E_APP')); const i2 = modelEntities.find(e => e.grp && e.bm && e.bm.name === 'DAM_E2E');
      DVDCAD.xdata.set(l2, 'E2E_APP', DVDCAD.xdata.get(l2, 'E2E_APP').concat([[1005, DVDCAD.handleOf(i2)]]));
      const out = {}; for (const v of ['R2018', 'R2010']) { DVDAcad.setDxfVer(v); out['dxf' + v] = __e.dxf(); } DVDAcad.setDxfVer('R2018');
      for (const v of ['R2018', 'R2013', 'R2004', 'R2000']) out['dwg' + v] = __e.b64(__e.dwg(v));
      window.__mix = out; return { ok: 1, keys: Object.keys(out), sizes: Object.values(out).map(x => x.length) }; })()`);
    const o = await ev("window.__mix");
    for (const [k, v] of Object.entries(o)) { if (k.startsWith("dxf")) saveText(`mix_${k.slice(3)}.dxf`, v); else saveB64(`mix_${k.slice(3)}.dwg`, v); }
    return { ok: r.ok === 1, detail: JSON.stringify(r) };
});

// ---------- 9. Hồi quy: bản vẽ mẫu của repo (sample.dxf / sample.dwg) mở → lưu DXF / DWG → mở lại: cùng số đối tượng theo loại
for (const f of ["sample.dxf", "sample.dwg"]) await step("Hồi quy", `${f} → lưu DXF 2018 + DWG 2018 → mở lại: số đối tượng theo loại không đổi`, async () => {
    const r = await ev(`(async () => { await __e.fresh(); const u = new Uint8Array(await (await fetch('/' + ${JSON.stringify(f)})).arrayBuffer());
      if (${JSON.stringify(f)}.endsWith('.dwg')) await __e.openDwg(u, ${JSON.stringify(f)}); else await __e.openDxf(new TextDecoder().decode(u), ${JSON.stringify(f)});
      const sig = () => JSON.stringify(Object.entries(__e.types()).sort()); const s0 = sig(), n0 = modelEntities.length;
      const t = __e.dxf(); await __e.openDxf(t, 'r1.dxf'); const s1 = sig();
      const u8 = __e.dwg('R2018'); window.__r = { t, b: __e.b64(u8) }; await __e.openDwg(u8, 'r2.dwg'); const s2 = sig();
      return { n0, same1: s0 === s1, same2: s0 === s2, s0: s0.slice(0, 200), s1: s0 === s1 ? '' : s1.slice(0, 200), s2: s0 === s2 ? '' : s2.slice(0, 200) }; })()`, 180000);
    saveText("regress_" + f.replace(".", "_") + ".dxf", await getBig("window.__r.t")); saveB64("regress_" + f.replace(".", "_") + ".dwg", await getBig("window.__r.b"));
    return { ok: r.n0 > 10 && r.same1 && r.same2, detail: JSON.stringify(r) };
});

// ---------- 10. Mã %% của chữ (v6r): %%c / %%d / %%p / %%% hiện Ø ° ± % như AutoCAD (TEXT, thuộc tính, chữ có định dạng, phông nét LFF thiếu Ø), khung bao theo chữ hiện; chuỗi lưu giữ %%c
await step("Chữ", "mã %%c / %%d / %%p / %%% hiện Ø ° ± % (TEXT, thuộc tính, chữ có định dạng, phông nét LFF); khung bao theo chữ hiện; lưu DXF / DWG 2018 vẫn ghi %%c", async () => {
    const r = await ev(`(async () => { await __e.fresh(); const A = DVDAcad;
      const T = (text, o) => { const e = Object.assign({ type: 'TEXT', x: 0, y: 0, h: 100, text, rot: 0, ha: 'left', va: 'alphabetic' }, o || {}); A.newProps(e); delete e.lt; return e; };
      const t1 = T('2%%c18 a%%C200 45%%d %%p0.000 50%%%'), t2 = T('%%c8a100', { y: -300, att: 'DESC' }), t3 = T('%%c10a200', { y: -600, rt: [{ t: '%%c10', b: 1 }, { t: 'a200' }], rtx: '%%c10a200' });
      A.commit({ add: [t1, t2, t3] }, 'e2e chữ %%c'); __e.zoomTo(-200, -800, 3000, 200);
      const got = []; const P = CanvasRenderingContext2D.prototype, f0 = P.fillText; P.fillText = function(s){ got.push(String(s)); return f0.apply(this, arguments); };
      try { draw(); } finally { P.fillText = f0; }
      const disp = dispText(t1.text);
      await A.lffReady('italicc'); await A.lffReady('romans'); await __e.w(100);
      const st = (s, ff) => (A.shxStrokes(T(s, { ff })) || []).length;
      const lff = { ital: st('%%c', 'italic.shx'), italO: st('O', 'italic.shx'), italRaw: st('Ø', 'italic.shx'), romans: st('%%c', 'romans.shx'), deg: st('%%d', 'italic.shx'), pm: st('%%p', 'italic.shx') };
      const w = e => { const x = textExtent(e); return Math.round(x.xmax - x.xmin); };
      const ext = { raw: w(T('%%c8a100')), shown: w(T('Ø8a100')) };
      const dxf = __e.dxf(), u8 = __e.dwg('R2018');
      // DWG (nén): mở lại với bộ giải mã chữ tạm thời không đổi %% → chuỗi ghi trong tệp
      const dc0 = window.decodeCAD; let dwgTexts = []; window.decodeCAD = s => String(s == null ? '' : s); try { await __e.openDwg(u8, 'chu.dwg'); dwgTexts = modelEntities.filter(e => e.type === 'TEXT').map(e => e.text); } finally { window.decodeCAD = dc0; }
      return { disp, drawn: got.filter(s => /Ø|%%/.test(s)), store: [t1.text, t2.text, t3.text], lff, ext,
        dxfRaw: dxf.includes('2%%c18') && dxf.includes('%%c8a100'), dxfShown: dxf.includes('2Ø18') || dxf.includes('\\\\U+00D8'), dwgTexts, dwgRaw: dwgTexts.some(t => t.includes('2%%c18')) && !dwgTexts.some(t => t.includes('Ø')) }; })()`, 60000);
    const drawnOk = r.drawn.some(s => s.includes("2Ø18") && s.includes("45°") && s.includes("±0.000") && s.includes("50%") && !s.includes("%%")) && r.drawn.includes("Ø8a100") && r.drawn.includes("Ø10") && !r.drawn.some(s => s.includes("%%"));
    return { ok: r.disp === "2Ø18 aØ200 45° ±0.000 50%" && drawnOk && r.store[0].includes("%%c") && r.lff.ital > 0 && r.lff.ital === r.lff.italRaw && r.lff.ital === r.lff.italO + 1 && r.lff.romans > 0 && r.lff.deg > 0 && r.lff.pm > 0 && r.ext.raw === r.ext.shown && r.dxfRaw && !r.dxfShown && r.dwgRaw, detail: JSON.stringify(r) };
});

// ---------- 11. Bảng neo (v6s): DVDCAD.dock / undock / docks / dockFrame; selectionChanged, dockChanged, themeChanged; nhớ bố cục; màn hình hẹp
// Bảng R: trang thử cùng nguồn (tools/e2e/dock-panel.html); bảng B: cùng trang ở nguồn khác (localhost ≠ 127.0.0.1) khai báo trong DVDCAD.dockOrigins.
{
    const DOCKP = "/tools/e2e/dock-panel.html", XO = `http://localhost:${PORT}`;
    const RECT = `const R = s => { const el = typeof s === 'string' ? document.querySelector(s) : s; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };`;
    const dock3 = sized => `(() => { DVDCAD.dockOrigins.push(${JSON.stringify(XO)}); window.__dk = { ev: [], sel: [], th: [], msg: [] };
      DVDCAD.on('dockChanged', e => __dk.ev.push(e.id + ':' + e.reason));
      DVDCAD.on('selectionChanged', e => { __dk.sel.push({ n: e.count, reason: e.reason, cmd: e.command, items: e.items }); const f = DVDCAD.dockFrame('R'); if (f) f.postMessage({ type: 'sel', items: e.items }, '*'); });
      DVDCAD.on('themeChanged', e => __dk.th.push(e.theme));
      addEventListener('message', e => { if (e.source && (e.source === DVDCAD.dockFrame('B') || e.source === DVDCAD.dockFrame('R'))) __dk.msg.push(e.data); });
      DVDCAD.dock('L', { side: 'left', title: 'Dự án', html: '<body style="margin:0;background:#fff"><p>bảng trái</p></body>'${sized ? ", width: 260" : ""} });
      DVDCAD.dock('R', { side: 'right', title: 'Thuộc tính', url: '${DOCKP}?id=R'${sized ? ", width: 320" : ""} });
      DVDCAD.dock('B', { side: 'bottom', title: 'Thống kê thép', url: '${XO}${DOCKP}?id=B'${sized ? ", height: 180" : ""} }); return 1; })()`;
    // hình học chung: vùng vẽ / bảng / dòng lệnh / thanh trạng thái + tâm khung nhìn
    const GEO = `(() => { ${RECT} const S = R('.stage'), props = document.documentElement.classList.contains('dvd-props-on') ? 290 : 0, side = id => { const c = document.getElementById(id); return !c || getComputedStyle(c).display === 'none' ? null : R(c); };
      return { cv: R('#cv'), stage: S, L: side('dvdDockL'), Rt: side('dvdDockR'), B: side('dvdDockB'), cmd: R('#dvdCmd'), status: R('#acadStatus'), props, dpr: devicePixelRatio || 1, cvw: cv.width, cvh: cv.height,
        c: toWorld(W() / 2, H() / 2), docks: DVDCAD.docks().map(d => ({ id: d.id, open: d.open, col: d.collapsed, w: d.size.width, h: d.size.height })) }; })()`;
    const near = (a, b, t = 2) => Math.abs(a - b) <= t;
    const ctrOk = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5;
    let c0 = null;
    const drag = async (from, dx, dy) => {
        await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x, y: from.y }); await sleep(50); await mouse("mousePressed", from); await sleep(50);
        for (let k = 1; k <= 8; k++) { await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + dx * k / 8, y: from.y + dy * k / 8, button: "left", buttons: 1 }); await sleep(30); }
        await mouse("mouseReleased", { x: from.x + dx, y: from.y + dy }); await sleep(300);
    };
    const ctr = s => ev(`(() => { const r = document.querySelector(${JSON.stringify(s)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);

    await step("Bảng neo", "mở 3 bảng trái / phải / dưới: vùng vẽ co lại, giữ tâm, canvas vẽ đúng; dòng lệnh + thanh trạng thái không bị che; nguồn chưa khai báo bị từ chối", async () => {
        await openCad();
        const r = await ev(`(async () => { await __e.fresh(); for (const k of Object.keys(localStorage)) if (k.startsWith('dvd:dock:')) localStorage.removeItem(k);
          DVDCAD.add([{ type: 'CIRCLE', cx: 0, cy: 0, r: 100 }, { type: 'LINE', x1: -100, y1: 0, x2: 100, y2: 0 }]); __e.zoomTo(-100, -100, 100, 100);
          const g0 = ${GEO}; let bad = ''; try { DVDCAD.dock('X', { side: 'right', url: ${JSON.stringify(XO + "/x.html")} }); } catch (e) { bad = e.message; }
          ${dock3(true)}; await __e.w(500);
          const g1 = ${GEO};
          // canvas: điểm trên đường tròn (45°) khác nền, điểm trống trong đường tròn giống nền
          const g = cv.getContext('2d'), dpr = devicePixelRatio || 1;
          const pix = (x, y) => { const p = toScreen(x, y); return g.getImageData(Math.round(p.x * dpr) - 2, Math.round(p.y * dpr) - 2, 5, 5).data; };
          const bgd = pix(30, 50), bg = [bgd[48], bgd[49], bgd[50]];
          const diff = d => { let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2])); return m; };
          const onC = diff(pix(70.7107, 70.7107)), off = diff(pix(-30, -50));
          const t0 = Date.now(); while (__dk.msg.filter(m => m && m.type === 'ready').length < 2 && Date.now() - t0 < 8000) await __e.w(100);
          let pal = false; for (const t of Object.values(DVDAcad.ribbon.RIB)) for (const p of (t && t.panels) || []) if (p.id === 'pal' && (p.more || []).some(x => x.cmd === 'DOCKPANELS')) pal = true;
          return { g0, g1, bad, onC, off, ready: __dk.msg.filter(m => m && m.type === 'ready').map(m => m.id + '@' + m.origin), sb: [...document.querySelectorAll('#dvdDockSB [data-dock]')].map(b => b.textContent), pal, ev: __dk.ev }; })()`);
        const { g0, g1 } = r; c0 = g1.c;
        const right = g1.stage.r - g1.props;
        const ok = /chưa khai báo/.test(r.bad) && near(g1.L.r, g1.cv.l) && near(g1.Rt.l, g1.stage.r) && near(g1.B.t, g1.stage.b) && near(g1.cv.w, g0.cv.w - 260 - 320, 3)
            && near(g1.cvw, Math.round(g1.cv.w * g1.dpr), 1) && near(g1.cvh, Math.round(g1.cv.h * g1.dpr), 1) && ctrOk(g0.c, g1.c)
            && g1.cmd.l >= g1.stage.l && g1.cmd.r <= right && g1.cmd.b <= g1.stage.b && g1.status.t >= g1.B.b - 1 && g1.status.h > 20 && g1.status.b <= 951
            && r.onC > 200 && r.off < 120 && r.ready.length === 2   // nền có lưới mờ: điểm trống lệch nền ít, điểm trên nét tròn lệch nhiều && r.ready.includes("B@" + XO) && r.ready.includes("R@http://127.0.0.1:" + PORT) && r.sb.length === 3 && r.pal
            && ["L:create", "R:create", "B:create"].every(x => r.ev.includes(x));
        return { ok, detail: `canvas ${g0.cv.w}→${g1.cv.w} px (bộ đệm ${g1.cvw}) · L ${g1.L.w} R ${g1.Rt.w} B ${g1.B.h} · tâm ${JSON.stringify(g0.c)}→${JSON.stringify(g1.c)} · dòng lệnh [${g1.cmd.l},${g1.cmd.r}] trong [${g1.stage.l},${right}] · trạng thái y=${g1.status.t} · nét tròn ${r.onC}/nền ${r.off} · ready ${r.ready} · nút ${r.sb} · ribbon ${r.pal} · từ chối: ${r.bad.slice(0, 60)}` };
    });

    await step("Bảng neo", "kéo thanh chia bằng chuột (trái +120 px, dưới +60 px): bảng đổi cỡ, canvas co theo, giữ tâm, nhớ localStorage", async () => {
        const g0 = await ev(GEO);
        await drag(await ctr("#dvdDockL>.dvd-dsplit"), 120, 0);
        await drag(await ctr("#dvdDockB>.dvd-dsplit"), 0, -60);
        const g1 = await ev(GEO), r = await ev(`({ ev: __dk.ev.slice(-4), L: JSON.parse(localStorage.getItem('dvd:dock:L')), B: JSON.parse(localStorage.getItem('dvd:dock:B')) })`);
        const ok = near(g1.L.w, g0.L.w + 120) && near(g1.cv.w, g0.cv.w - 120) && near(g1.L.r, g1.cv.l) && near(g1.B.h, g0.B.h + 60) && near(g1.cv.h, g0.cv.h - 60) && near(g1.cvw, Math.round(g1.cv.w * g1.dpr), 1)
            && ctrOk(g0.c, g1.c) && near(r.L.w, g1.L.w, 3) && near(r.B.h, g1.B.h, 3) && r.ev.includes("L:resize") && r.ev.includes("B:resize");
        return { ok, detail: `L ${g0.L.w}→${g1.L.w} · B ${g0.B.h}→${g1.B.h} · canvas ${g0.cv.w}×${g0.cv.h}→${g1.cv.w}×${g1.cv.h} · tâm ${ctrOk(g0.c, g1.c)} · lưu ${JSON.stringify(r.L)} ${JSON.stringify(r.B)} · ${r.ev}` };
    });

    await step("Bảng neo", "thu gọn (nút –) / đóng (✕) / bật lại bằng nút thanh trạng thái; lệnh DOCKPANELS liệt kê bảng", async () => {
        const g0 = await ev(GEO);
        await click(await ctr("#dvdDockR .dvd-dock-h [data-a=min]")); await sleep(300);
        const g1 = await ev(GEO);
        await click(await ctr("#dvdDockB .dvd-dock-h [data-a=close]")); await sleep(300);
        const g2 = await ev(GEO);
        await click(await ctr("#dvdDockSB [data-dock=B]")); await sleep(300);
        const g3 = await ev(GEO);
        const m = await ev(`(async () => { DVDCmd.run('DOCKPANELS'); await __e.w(300); const p = document.querySelector('.ac-pop'); const t = p ? p.innerText : ''; if (p) p.remove(); return { t, ev: __dk.ev.slice(-3) }; })()`);
        const ok = near(g1.Rt.w, 26 + 1, 2) && g1.docks.find(d => d.id === "R").col && near(g1.cv.w, g0.cv.w + g0.Rt.w - g1.Rt.w, 3) && ctrOk(g0.c, g1.c)
            && g2.B === null && near(g2.stage.b, g2.status.t) && ctrOk(g0.c, g2.c) && !g2.docks.find(d => d.id === "B").open
            && g3.B && near(g3.B.h, g0.B.h) && g3.docks.find(d => d.id === "B").open && ctrOk(g0.c, g3.c)
            && /Dự án/.test(m.t) && /Thuộc tính/.test(m.t) && /Thống kê thép/.test(m.t) && /Đặt lại/.test(m.t) && m.ev.includes("B:open");
        return { ok, detail: `R thu gọn ${g0.Rt.w}→${g1.Rt.w} · B đóng: vùng vẽ tới y=${g2.stage.b} (trạng thái ${g2.status.t}) · bật lại B ${g3.B && g3.B.h} · menu "${m.t.replace(/\n/g, " / ")}" · ${m.ev}` };
    });

    await step("Bảng neo", "tải lại trang: neo lại cùng id (không cỡ) → nhớ cỡ, thu gọn, mở / đóng", async () => {
        const before = await ev(GEO);
        await openCad();
        await ev(`(async () => { await __e.fresh(); DVDCAD.add([{ type: 'CIRCLE', cx: 0, cy: 0, r: 100 }]); __e.zoomTo(-100, -100, 100, 100); ${dock3(false)}; await __e.w(500); return 1; })()`);
        const g = await ev(GEO);
        const d = id => g.docks.find(x => x.id === id), b = id => before.docks.find(x => x.id === id);
        const ok = near(g.L.w, before.L.w) && d("R").col && !b("L").col && near(g.Rt.w, before.Rt.w) && near(g.B.h, before.B.h) && d("B").open && d("L").open && near(g.cv.w, before.cv.w) && near(g.cv.h, before.cv.h);
        return { ok, detail: `trước ${JSON.stringify(before.docks)} · sau ${JSON.stringify(g.docks)} · canvas ${before.cv.w}×${before.cv.h} → ${g.cv.w}×${g.cv.h}` };
    });

    await step("Bảng neo", "selectionChanged: nhấp chuột chọn 1 đối tượng có XDATA → bảng (postMessage); gom theo lệnh; bỏ chọn; setSelection; ping nguồn khác", async () => {
        const r0 = await ev(`(async () => { await __e.fresh(); DVDCAD.add([{ type: 'LINE', x1: 0, y1: 0, x2: 100, y2: 0 }, { type: 'LINE', x1: 0, y1: 50, x2: 100, y2: 50 }]);
          const [a] = DVDCAD.xdata.set(modelEntities[0], 'E2E_DOCK', [[1000, 'dam-1'], [1070, 7]]); __e.zoomTo(0, -20, 100, 70); await __e.w(300); __dk.sel.length = 0; return 1; })()`);
        await click(await ev("__e.scr(50, 0)")); await sleep(500);
        const r1 = await ev(`({ sel: __dk.sel.slice(), fr: (DVDCAD.dockFrame('R').__msgs || []).filter(m => m.type === 'sel').slice(-1)[0] })`);
        const r2 = await ev(`(async () => { __dk.sel.length = 0; const [a, b] = modelEntities;
          await DVDAcad.run('E2ESEL', async () => { selEnts.clear(); selEnts.add(a); DVDAcad.onSelChange(); await __e.w(200); selEnts.add(b); DVDAcad.onSelChange(); await __e.w(200); });
          await __e.w(500); const cmd = __dk.sel.slice(); __dk.sel.length = 0;
          DVDCAD.setSelection([DVDCAD.oidOf(modelEntities[1])]); await __e.w(300); const ss = __dk.sel.slice(); const info = DVDCAD.selectionInfo(); __dk.sel.length = 0;
          clearSel(); await __e.w(300); const cl = __dk.sel.slice(); __dk.sel.length = 0;
          __dk.msg.length = 0; DVDCAD.dockFrame('B').postMessage({ type: 'ping' }, '*'); const t0 = Date.now(); while (!__dk.msg.some(m => m && m.type === 'pong') && Date.now() - t0 < 5000) await __e.w(50);
          let xo = null; try { xo = DVDCAD.dockFrame('B').__msgs; } catch (e) { xo = 'chặn: ' + e.name; }
          return { cmd, cl, ss, info: { n: info.count, reason: info.reason }, pong: __dk.msg.find(m => m && m.type === 'pong') || null, xo: String(xo).slice(0, 40) }; })()`);
        const s1 = r1.sel[0] || {}, x1 = (s1.items || [])[0] || {};
        const ok = r1.sel.length === 1 && s1.n === 1 && s1.reason === "pick" && x1.type === "LINE" && JSON.stringify(x1.xdata) === JSON.stringify([["E2E_DOCK", [[1000, "dam-1"], [1070, 7]]]])
            && r1.fr && r1.fr.items.length === 1 && r1.fr.items[0].xdata[0][0] === "E2E_DOCK"
            && r2.cmd.length === 1 && r2.cmd[0].reason === "command" && r2.cmd[0].cmd === "E2ESEL" && r2.cl.length === 1   // trong lệnh chọn 2 lần → 1 sự kiện khi lệnh xong (trạng thái cuối) && r2.cl[0].n === 0
            && r2.ss.length === 1 && r2.ss[0].n === 1 && r2.info.n === 1 && r2.pong && r2.pong.origin === XO && /chặn/.test(r2.xo);
        return { ok, detail: `nhấp: ${r1.sel.length} sự kiện ${JSON.stringify(r1.sel).slice(0, 160)} · bảng nhận ${r1.fr ? r1.fr.items.length : 0} · lệnh: ${JSON.stringify(r2.cmd.map(x => [x.n, x.reason, x.cmd]))} · bỏ chọn ${JSON.stringify(r2.cl.map(x => x.n))} · setSelection ${JSON.stringify(r2.ss.map(x => x.n))} · pong ${JSON.stringify(r2.pong)} · đọc thẳng iframe nguồn khác: ${r2.xo}` };
    });

    await step("Bảng neo", "giao diện tối / sáng (nút ◐) áp cho thanh tiêu đề, viền bảng; sự kiện themeChanged", async () => {
        const st = `(() => { const h = document.querySelector('#dvdDockL .dvd-dock-h'), c = document.getElementById('dvdDockL'); return { hd: getComputedStyle(h).backgroundColor, ink: getComputedStyle(h).color, line: getComputedStyle(c).borderRightColor, t: DVDCAD.theme(), sb: document.getElementById('dvdDockSB').dataset.theme }; })()`;
        const a = await ev(st); await ev("document.getElementById('themeBtn').click(), 1"); await sleep(200);
        const b = await ev(st); await ev("document.getElementById('themeBtn').click(), 1"); await sleep(200);
        const c = await ev(st), th = await ev("__dk.th.slice()");
        const lum = s => { const m = String(s).match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 3; };
        const ok = a.t === "dark" && b.t === "light" && c.t === "dark" && lum(a.hd) < 90 && lum(b.hd) > 200 && lum(b.ink) < 80 && lum(a.ink) > 180 && a.line !== b.line && b.sb === "light" && JSON.stringify(th) === '["light","dark"]';
        return { ok, detail: `tối ${a.hd}/${a.ink} · sáng ${b.hd}/${b.ink} · viền ${a.line} → ${b.line} · sự kiện ${JSON.stringify(th)}` };
    });

    await step("Bảng neo", "màn hình hẹp (800 px): bảng thành ngăn trượt, vùng vẽ giữ đủ rộng; nút thanh trạng thái mở ngăn, bấm nền tối đóng; rộng lại → bố cục cũ", async () => {
        const g0 = await ev(GEO);
        await B.send("Emulation.setDeviceMetricsOverride", { width: 800, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(700);
        const vis = `(() => { const c = document.getElementById('dvdDockL'), r = c.getBoundingClientRect(); return { narrow: document.getElementById('dvdDockRow').classList.contains('narrow'), l: Math.round(r.left), r: Math.round(r.right), v: getComputedStyle(c).visibility, scrim: getComputedStyle(document.getElementById('dvdDockScrim')).display, cv: Math.round(cv.getBoundingClientRect().width), stage: Math.round(document.querySelector('.stage').getBoundingClientRect().width), props: document.documentElement.classList.contains('dvd-props-on') ? 290 : 0 }; })()`;
        const n0 = await ev(vis);
        await ev("document.querySelector('#dvdDockSB [data-dock=L]').click(), 1"); await sleep(500);
        const n1 = await ev(vis);
        await click(await ev("({ x: 760, y: 500 })")); await sleep(500);
        const n2 = await ev(vis);
        await B.send("Emulation.setDeviceMetricsOverride", { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false }); await sleep(700);
        const g1 = await ev(GEO);
        const ok = n0.narrow && n0.r <= 0 && n0.v === "hidden" && (n0.cv === n0.stage || n0.cv === n0.stage - n0.props) && n0.stage === 800 && n1.l === 0 && n1.r > 200 && n1.v === "visible" && n1.scrim === "block" && n1.cv === n0.cv
            && n2.r <= 0 && n2.scrim === "none" && near(g1.L.w, g0.L.w) && near(g1.cv.w, g0.cv.w) && near(g1.B.h, g0.B.h);
        return { ok, detail: `hẹp: ${JSON.stringify(n0)} · mở ngăn: ${JSON.stringify(n1)} · đóng: ${JSON.stringify(n2)} · rộng lại L ${g1.L.w} canvas ${g1.cv.w}` };
    });

    await step("Bảng neo", "undock cả 3 → vùng vẽ về đủ rộng, giữ tâm; nút thanh trạng thái biến mất", async () => {
        const r = await ev(`(async () => { ${RECT} const c0 = toWorld(W() / 2, H() / 2); for (const id of ['L', 'R', 'B']) DVDCAD.undock(id); await __e.w(300); const c1 = toWorld(W() / 2, H() / 2);
          return { n: DVDCAD.docks().length, cv: R('#cv'), stage: R('.stage'), sb: document.querySelectorAll('#dvdDockSB [data-dock]').length, c0, c1, ev: __dk.ev.slice(-3), frame: DVDCAD.dockFrame('R') }; })()`);
        const ok = r.n === 0 && r.stage.l === 0 && r.stage.w === 1500 && r.sb === 0 && ctrOk(r.c0, r.c1) && r.ev.join() === "L:remove,R:remove,B:remove" && r.frame === null;
        await openCad();
        return { ok, detail: JSON.stringify(r) };
    });

    // ---------- 11b. Mục của add-in trong bảng Thuộc tính (v6t, G176): DVDCAD.propSection — hiện theo match, trên mục Chung, cao theo nội dung, thu gọn nhớ, iframe không nạp lại
    const SECH = `<body style="margin:0;font:12px sans-serif"><div id="c" style="height:230px;background:#456">mục thử</div><script>window.__id = Math.random(); window.__loads = (window.__loads || 0) + 1; const rep = () => parent.postMessage({ type: 'dvdcad.propHeight', height: document.getElementById('c').offsetHeight }, '*'); rep(); new ResizeObserver(rep).observe(document.documentElement);</script></body>`;
    const SECREG = `(() => { window.__ps = { ev: [] }; DVDCAD.on('propSectionChanged', e => __ps.ev.push(e.id + ':' + e.reason));
      DVDCAD.propSection('T', { title: 'Thử G176', html: ${JSON.stringify(SECH)}, height: 90, match: info => info.entities.some(e => DVDCAD.xdata.get(e, 'E2EAPP')) }); return 1; })()`;
    const SECGEO = `(() => { ${RECT} const p = document.getElementById('dvdProps'), s = p.querySelector('[data-sec=T]'), g = [...p.querySelectorAll('.bd .grp')].find(x => /Chung/i.test(x.textContent)), sum = p.querySelector('.sum .grp');
      const fr = s && s.querySelector('iframe'); let id = null; try { id = fr.contentWindow.__id; } catch (_) { }
      return { shown: p.classList.contains('show'), vis: !!s && getComputedStyle(s).display !== 'none', sec: s && getComputedStyle(s).display !== 'none' ? R(s) : null, chung: g ? R(g) : null, sum: sum ? sum.textContent : null, sumR: sum ? R(sum) : null, fh: fr ? Math.round(fr.getBoundingClientRect().height) : 0, id,
        info: DVDCAD.propSections(), shut: !!s && s.classList.contains('shut') }; })()`;
    await step("Mục Thuộc tính", "propSection: chọn đường có XDATA của add-in → mục hiện TRÊN mục Chung (dưới dòng loại đối tượng), cao theo nội dung (postMessage); chọn đường thường → ẩn; chưa chọn → ẩn (whenEmpty: false) / hiện (true); iframe không nạp lại", async () => {
        const r = await ev(`(async () => { await __e.fresh(); localStorage.removeItem('dvd:psec:T'); localStorage.removeItem('dvd:props-fold'); DVDCAD.propertiesPalette(true);
          DVDCAD.add([{ type: 'LINE', x1: 0, y1: 0, x2: 100, y2: 0 }, { type: 'LINE', x1: 0, y1: 50, x2: 100, y2: 50 }]); const L = modelEntities.slice(-2); DVDCAD.xdata.set(L[0], 'E2EAPP', [[1000, 'x']]);
          const a = modelEntities.find(e => DVDCAD.xdata.get(e, 'E2EAPP')), b = modelEntities.find(e => e.type === 'LINE' && !DVDCAD.xdata.get(e, 'E2EAPP'));
          ${SECREG}; await __e.w(400);
          DVDCAD.setSelection([a]); await __e.w(900); const g1 = ${SECGEO};
          DVDCAD.setSelection([b]); await __e.w(900); const g2 = ${SECGEO};
          DVDCAD.setSelection([]); await __e.w(900); const g3 = ${SECGEO};
          DVDCAD.propSection('T', { whenEmpty: true }); await __e.w(700); const g4 = ${SECGEO};
          DVDCAD.setSelection([a, b]); await __e.w(900); const g5 = ${SECGEO};
          return { g1, g2, g3, g4, g5, ev: __ps.ev.slice() }; })()`, 30000);
        const { g1, g2, g3, g4, g5 } = r;
        const ok = g1.shown && g1.vis && !!g1.sec && !!g1.chung && g1.sec.b <= g1.chung.t + 1 && g1.sumR && g1.sumR.b <= g1.sec.t + 1 && g1.fh === 230 && /Đường thẳng/.test(g1.sum)
            && !g2.vis && !g3.vis && g4.vis && g5.vis && /Đang chọn 2/.test(g5.sum) && g1.id != null && [g2, g3, g4, g5].every(g => g.id === g1.id)
            && ["T:create", "T:show", "T:hide"].every(x => r.ev.includes(x));
        return { ok, detail: `chọn XDATA: hiện ${g1.vis}, mục y ${g1.sec && g1.sec.t}–${g1.sec && g1.sec.b} / Chung y ${g1.chung && g1.chung.t} / dòng loại "${g1.sum}" · cao ${g1.fh} · đường thường ${g2.vis} · không chọn ${g3.vis} → whenEmpty ${g4.vis} · chọn 2 ${g5.vis} (${g5.sum}) · cùng iframe ${[g2, g3, g4, g5].every(g => g.id === g1.id)} · ${r.ev}` };
    });
    await step("Mục Thuộc tính", "thu gọn mục add-in + mục Chung bằng bấm tiêu đề → tải lại trang, đăng ký lại → nhớ trạng thái; giao diện sáng / tối áp cho bảng Thuộc tính", async () => {
        const a = await ev(`(async () => { const p = document.getElementById('dvdProps'); p.querySelector('[data-sec=T] .dvd-psec-h').click(); [...p.querySelectorAll('.bd .grp')].find(x => /Chung/i.test(x.textContent)).click(); await __e.w(300);
          const rows = g => { const out = []; let el = g.nextElementSibling; while (el && !el.classList.contains('grp')) { out.push(getComputedStyle(el).display); el = el.nextElementSibling; } return out; };
          const g = [...p.querySelectorAll('.bd .grp')].find(x => /Chung/i.test(x.textContent));
          return { shut: p.querySelector('[data-sec=T]').classList.contains('shut'), body: getComputedStyle(p.querySelector('[data-sec=T] .dvd-psec-b')).display, chung: rows(g), ls: localStorage.getItem('dvd:psec:T'), fold: localStorage.getItem('dvd:props-fold') }; })()`);
        await openCad();
        const b = await ev(`(async () => { DVDCAD.propertiesPalette(true); DVDCAD.add([{ type: 'LINE', x1: 0, y1: 0, x2: 100, y2: 0 }]); DVDCAD.xdata.set(modelEntities[modelEntities.length - 1], 'E2EAPP', [[1000, 'x']]);
          ${SECREG}; DVDCAD.setSelection([modelEntities[modelEntities.length - 1]]); await __e.w(1000); const g = ${SECGEO}; const p = document.getElementById('dvdProps');
          const gc = [...p.querySelectorAll('.bd .grp')].find(x => /Chung/i.test(x.textContent)); const hidden = gc && gc.classList.contains('shut') && getComputedStyle(gc.nextElementSibling).display === 'none';
          const bg = () => getComputedStyle(p).backgroundColor; const th0 = p.dataset.theme, bg0 = bg(); document.getElementById('themeBtn').click(); await __e.w(400); const th1 = p.dataset.theme, bg1 = bg();
          document.getElementById('themeBtn').click(); await __e.w(400);
          // bỏ thu gọn (bài sau thấy đủ)
          p.querySelector('[data-sec=T] .dvd-psec-h').click(); gc.click(); await __e.w(200); const open = !p.querySelector('[data-sec=T]').classList.contains('shut');
          DVDCAD.removePropSection('T'); return { g, hidden, th0, bg0, th1, bg1, th2: p.dataset.theme, open, gone: !p.querySelector('[data-sec=T]') && DVDCAD.propSectionFrame('T') === null }; })()`, 30000);
        const ok = a.shut && a.body === "none" && a.chung.length > 2 && a.chung.every(d => d === "none") && /"collapsed":true/.test(a.ls || "") && /Chung/.test(a.fold || "")
            && b.g.vis && b.g.shut && b.hidden && b.th0 === "dark" && b.th1 === "light" && b.bg0 !== b.bg1 && b.th2 === "dark" && b.open && b.gone;
        return { ok, detail: JSON.stringify({ a, b: Object.assign({}, b, { g: { vis: b.g.vis, shut: b.g.shut } }) }) };
    });
}

// ------------------------------------------------------------------ add-in DVD Rebar (X0) — cần lõi + máy chủ bản quyền thử
const LIC = arg("--lic"), ACCT = arg("--acct"), EMAIL = arg("--email"), KEYS = arg("--keys"), DWG = arg("--dwg");
async function login(base) {   // đăng nhập bản quyền thử trên trang DVD Rebar ở nguồn base (bộ nhớ trang theo nguồn)
        const pw = JSON.parse(readFileSync(ACCT, "utf8")).accounts.find(a => a.email === EMAIL)?.cadPassword, pem = JSON.parse(readFileSync(KEYS, "utf8")).JWT_PUBLIC_KEY;
        await B.go(base + "/dang-nhap");
        // G7b: đã đăng nhập (bước trước, cùng nguồn) → trang không có ô nhập mà có "Đã đăng nhập" — trả về ngay (trước đây chờ hết hạn 40 s)
        const st0 = await waitFor("document.readyState === 'complete' && (document.querySelector('input[type=email]') ? 'form' : document.querySelector('button.danger') && /Đã đăng nhập/.test(document.body.innerText) ? 'in' : null)", 90000);
        if (st0 === 'in') return 'Đã đăng nhập (sẵn).';
        await ev(`localStorage.setItem('dvdrebar.web.auth.dev', ${JSON.stringify(JSON.stringify({ server: LIC, publicKeyPem: pem }))}); 1`);
        for (let k = 0; k < 4; k++) {   // Đợt 176 T: trang đăng nhập có thể dựng lại giữa chừng (Blazor / gói AOT) — ô nhập mất ngay lúc điền → thử lại
          await B.go(base + "/dang-nhap"); await waitFor("!!document.querySelector('input[type=email]') && !!document.querySelector('input[type=password]')", 90000); await sleep(800 + 700 * k);
          const done = await ev(`(() => { const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
          const em = document.querySelector('input[type=email]'), pw = document.querySelector('input[type=password]'); if (!em || !pw) return 0; set(em, ${JSON.stringify(EMAIL)}); set(pw, ${JSON.stringify(pw || "")}); [...document.querySelectorAll('button[type=submit]')].find(b => b.innerText.includes('Đăng nhập'))?.click(); return 1; })()`).catch(() => 0);
          if (done) break; }
        const msg = await waitFor(`(() => { const t = [...document.querySelectorAll('.msg, .say, [role=status], [role=alert]')].map(e => e.innerText.trim()).filter(Boolean).join(' | '); if (/Đã đăng nhập/.test(t)) return t; const h = [...document.querySelectorAll('h2')].some(e => /Đã đăng nhập/.test(e.innerText)); return h && document.querySelector('button.danger') ? 'Đã đăng nhập (sẵn).' : null; })()`, 40000);
    return msg;
}
if (WURL) {
    await step("Add-in", FAKE ? "lõi giả (proto 2) + nạp add-in" : "đăng nhập bản quyền thử trên trang DVD Rebar web (cùng trình duyệt)", async () => {
        if (FAKE) { await openCad(); await ev(`localStorage.setItem('dvdrebar:url', ${JSON.stringify(WURL + "/?nhung=dvdcad")}); localStorage.setItem('dvdrebar:mode', 'block'); 1`);
            const code = readFileSync(join(repo, "addins", "dvdrebar.js"), "utf8"); await ev(`(async () => { await DVDAcad.addinAdd('dvdrebar.js', ${JSON.stringify(code)}, false); return 1; })()`, 60000);
            const cmds = await ev("['DVDVE','DVDSUA','DVDCHENCAD','DVDTHONGKE','DVDQUANLY','DVDNAPBANVE','DVDSUATHANH','DVDTHONGTINTHEP','DVDCHEPTHEP'].filter(k => DVDCmd.commands.some(c => c.k.includes(k)))");
            return { ok: cmds.length === 9, detail: "lõi giả " + WURL + " · lệnh " + cmds.join(",") }; }
        if (!LIC || !ACCT || !EMAIL || !KEYS) return { ok: false, detail: "thiếu --lic / --acct / --email / --keys" };
        const msg = await login(WURL);
        await openCad();
        await ev(`localStorage.setItem('dvdrebar:url', ${JSON.stringify(WURL + "/?nhung=dvdcad")}); localStorage.setItem('dvdrebar:mode', 'block'); 1`);   // bài X0 cũ: chế độ khối; bài X3 bật lại chèn rời
        const code = readFileSync(join(repo, "addins", "dvdrebar.js"), "utf8");
        await ev(`(async () => { await DVDAcad.addinAdd('dvdrebar.js', ${JSON.stringify(code)}, false); return 1; })()`, 60000);
        const cmds = await ev("['DVDVE','DVDSUA','DVDCHENCAD','DVDTHONGKE','DVDQUANLY','DVDNAPBANVE'].filter(k => DVDCmd.commands.some(c => c.k.includes(k)))");
        return { ok: !!msg && !/chưa có bản quyền/.test(msg) && cmds.length === 6, detail: (msg || "không thấy câu đăng nhập") + " · lệnh " + cmds.join(",") };
    });
    await step("Add-in", "DVDVEDAM (D1 mặc định) → khối DVDR_beam_D1 + XDATA DVDREBARWEB + dữ liệu bản vẽ", async () => {
        await ev("(async () => { await __e.fresh(); DVDCmd.run('DVDVEDAM'); return 1; })()");
        const ok1 = await ev("__e.clickOk('Vẽ', 120000)", 130000);
        if (!ok1) return { ok: false, detail: "không thấy hộp thoại: " + await ev("__e.dlgText().slice(0, 300)") };
        await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
        const r = await ev(`(() => { const B = window.__dvdrebarBridge; const ins = modelEntities.filter(e => e.bm && /^DVDR_beam_/.test(e.bm.name)); return { n: ins.length, blk: ins[0] && ins[0].bm.name, xd: ins[0] && JSON.stringify(DVDCAD.xdata(ins[0], 'DVDREBARWEB')), members: B.db.members.map(m => m.kind + ':' + m.name) }; })()`);
        await B.shot(join(SHOTS, "addin_dvdvedam.png"));
        return { ok: r.n > (FAKE ? 20 : 50) && /beam/.test(r.xd || "") && r.members.includes("beam:D1"), detail: JSON.stringify(r) };
    });
    await step("Add-in", "DVDSUA khối D1 → đổi nhịp → vẽ lại tại chỗ (một UNDO)", async () => {
        const before = await ev("modelEntities.filter(e => e.bm && /^DVDR_beam_/.test(e.bm.name)).length");
        await ev("(async () => { const e = modelEntities.find(e => e.bm && /^DVDR_beam_/.test(e.bm.name)); selEnts.clear(); DVDCmd.run('DVDSUA'); await __e.w(300); return 1; })()");
        await ev(`(async () => { const e = modelEntities.find(e => e.bm && /^DVDR_beam_/.test(e.bm.name)); const r = DVDAcad.cmdName(); return r; })()`);
        // chọn bằng điểm của một thành phần khối
        const p = await ev("(() => { const e = modelEntities.find(e => e.bm && /^DVDR_beam_/.test(e.bm.name) && e.type === 'LINE'); __e.zoomTo(Math.min(e.x1, e.x2) - 100, e.y1 - 100, Math.max(e.x1, e.x2) + 100, e.y1 + 100); return __e.scr((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2); })()");
        await click(p);
        const dlg = await waitFor("!!__e.okBtn('Vẽ lại')", 120000); if (!dlg) return { ok: false, detail: "không thấy hộp thoại sửa: " + await ev("__e.dlgText().slice(0, 300)") };
        const bbOf = "(() => { let x0 = Infinity, x1 = -Infinity; for (const e of modelEntities) if (e.bm && /^DVDR_beam_/.test(e.bm.name) && e.type === 'LINE') { x0 = Math.min(x0, e.x1, e.x2); x1 = Math.max(x1, e.x1, e.x2); } return Math.round(x1 - x0); })()";
        const bb0 = await ev(bbOf);
        const set = await ev(`(async () => { const row = [...document.querySelectorAll('.overlay tr, .overlay .row, .overlay label, .overlay div')].reverse().find(r => /Các nhịp L trục/.test(r.textContent) && r.querySelector('input')); const inp = row && row.querySelector('input'); if (!inp) return 'không thấy ô nhịp';
          inp.focus(); inp.value = '4200 6000 4800'; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.blur(); await __e.w(1500); return inp.value; })()`);
        await ev("__e.clickOk('Vẽ lại', 30000)", 40000);
        await ev("__e.idle(60000)", 70000);
        const after = await ev("modelEntities.filter(e => e.bm && /^DVDR_beam_/.test(e.bm.name)).length");
        const bb1 = await ev(bbOf);
        const un = await ev(`(() => { undoEdit(); const n = modelEntities.filter(e => e.bm && /^DVDR_beam_/.test(e.bm.name)).length, b = ${bbOf}; redoEdit(); return [n, b]; })()`);
        return { ok: before > 0 && after > 0 && set === "4200 6000 4800" && bb1 - bb0 > 1000 && un[0] === before && un[1] === bb0, detail: `nhịp ${set} · bề rộng hình ${bb0} → ${bb1} · đối tượng ${before} → ${after} · hoàn tác ${un.join(" / ")}` };
    });
    await step("Add-in", "DVDCHENCAD D1 → thực thể rời (DIMENSION / INSERT tag + thuộc tính)", async () => {
        const n0 = await ev("modelEntities.length");
        await ev("(async () => { window.__prompt = ''; DVDCmd.run('DVDCHENCAD'); await __e.w(300); DVDCmd.run('D1'); return 1; })()");
        await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 120000);
        await ev("(async () => { DVDCmd.run('0,-20000'); await __e.idle(60000); return 1; })()", 70000);
        const r = await ev(`(() => { const add = modelEntities.slice(${n0}); return { n: add.length, t: __e.types(add), dimst: [...new Set(add.filter(e => e.dimd).map(e => e.dimd.s && e.dimd.s.name))] }; })()`);
        return { ok: r.n > (FAKE ? 20 : 100) && (r.t["DIM:TEXT"] || 0) > (FAKE ? 1 : 5) && Object.keys(r.t).some(k => k.startsWith("BLK:")), detail: JSON.stringify(r) };
    });
    await step("Add-in", "DVDTHONGKE → bảng thống kê → Chèn bảng", async () => {
        const n0 = await ev("modelEntities.length");
        await ev("(async () => { DVDCmd.run('DVDTHONGKE'); return 1; })()");
        const t = await waitFor("(() => { const t = __e.dlgText(); return /Tổng khối lượng thép/.test(t) ? t.match(/Tổng khối lượng thép[^\\n|]*/)[0] : null; })()", 120000);
        if (!t) return { ok: false, detail: "không thấy bảng: " + await ev("__e.dlgText().slice(0, 300)") };
        await ev("__e.clickOk('Chèn bảng')");
        await waitFor("DVDAcad.busy() && /Góc trên trái/.test(window.__prompt || '')", 60000);
        await ev("(async () => { DVDCmd.run('-30000,0'); await __e.idle(30000); return 1; })()");
        const n1 = await ev("modelEntities.length");
        return { ok: n1 > n0 + (FAKE ? 10 : 20), detail: `${t} · thêm ${n1 - n0} đối tượng` };
    });
    await step("Add-in", "DVDQUANLY → danh sách cấu kiện", async () => {
        await ev("(async () => { DVDCmd.run('DVDQUANLY'); return 1; })()");
        const t = await waitFor("(() => { const t = __e.dlgText(); return /DVDQUANLY|cấu kiện trong bản vẽ/.test(t) ? t : null; })()", 30000);
        return { ok: !!t && /D1/.test(t), detail: (t || "").replace(/\s+/g, " ").slice(0, 300) };
    });
    // vòng 170: thẻ DVD Rebar như ribbon bản AutoCAD, ngay sau Trang chủ; lệnh không lặp ở Add-ins › Lệnh add-in; mọi nút / mục ▾ trỏ lệnh có thật; nhãn theo ngôn ngữ
    await step("Add-in", "thẻ ribbon DVD Rebar: panel như bản AutoCAD, ngay sau Trang chủ, mọi nút trỏ lệnh có thật, nhãn Việt / Anh; Add-ins › Lệnh add-in không lặp lệnh DVD Rebar", async () => {
        const r = await ev(`(async () => { const R = DVDAcad.ribbon, T = R.RIB.dvdrebar; if (!T) return { err: 'không có thẻ dvdrebar' };
          const flat = []; for (const p of T.panels) for (const it of p.items) for (const x of it.t === 'col' ? it.items : [it]) { flat.push(x.cmd); for (const m of x.menu || []) if (m) flat.push(m[0]); }
          const has = c => DVDCmd.commands.some(x => x.k.includes(String(c).split('|')[0]));
          const missing = [...new Set(flat)].filter(c => !has(c));
          const acm = (R.RIB.addins.panels.find(p => p.id === 'acmds') || { items: [] }).items.flatMap(c => c.items || [c]).map(x => x.cmd);
          const dup = acm.filter(c => /^DVD/.test(c) && flat.includes(c));
          const tabs = { draft: R.WS.draft.tabs.slice(0, 3), m3d: R.WS.m3d.tabs.slice(0, 3) };
          const lang0 = R.lang; R.setLang('vi'); document.querySelector('#acTabs [data-t="dvdrebar"]').click(); await __e.w(200);
          const vi = { tab: document.querySelector('#acTabs [data-t="dvdrebar"]').textContent, panels: [...document.querySelectorAll('#acRibbon .ac-ptitle')].map(x => x.textContent.trim()), btn: [...document.querySelectorAll('#acRibbon [data-c]')].map(b => b.dataset.c + '=' + b.textContent.replace(/\\s+/g, ' ').trim()) };
          R.setLang('en'); await __e.w(150); const en = { panels: [...document.querySelectorAll('#acRibbon .ac-ptitle')].map(x => x.textContent.trim()), beam: (document.querySelector('#acRibbon .ac-rbig[data-c="DVDVEDAM"]') || {}).textContent };
          R.setLang(lang0 || 'vi'); await __e.w(150);
          // bấm nút thật: Trợ Giúp → DVDHUONGDAN (hộp hướng dẫn liệt kê lệnh), ▾ Studio → danh sách mục
          document.querySelector('#acTabs [data-t="dvdrebar"]').click(); await __e.w(150);
          // Đợt 177: thẻ DVD Rebar đủ lệnh rộng hơn cửa sổ thử → DVDCAD thu gọn panel cuối (như AutoCAD) — mở panel Hệ Thống đã thu gọn rồi bấm nút
          let hb = document.querySelector('#acRibbon .ac-rbig[data-c="DVDHUONGDAN"]');
          if (!hb) { const cp = [...document.querySelectorAll('#acRibbon .ac-panel.collapsed .ac-rbig[data-panel]')].find(b => /Hệ Thống|System/i.test(b.dataset.tl || ''));
            if (cp) { cp.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1, clientY: 1 })); await __e.w(400); hb = document.querySelector('.ac-rbig[data-c="DVDHUONGDAN"]'); } }
          hb.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1, clientY: 1 })); await __e.w(500);
          const help = __e.dlgText(); for (const o of document.querySelectorAll('.overlay')) o.remove(); DVDAcad.cancel(true);
          return { missing, dup, acm, tabs, vi, en, help: /DVDVEDAM/.test(help) && /DVDLOMOVACH/.test(help), n: new Set(flat).size }; })()`, 30000);
        if (r.err) return { ok: false, detail: r.err };
        const P = ["Dự Án", "Cấu Kiện", "Thép", "Cắt Nối", "Kiểm Tra", "Xuất Bản", "Hệ Thống"];   // Đợt 176 C: panel Kiểm Tra (Tìm thép, Lọc); Đợt 177 X: panel Cắt Nối
        const ok = !r.missing.length && !r.dup.length && r.tabs.draft[0] === "home" && r.tabs.draft[1] === "dvdrebar" && r.tabs.m3d[1] === "dvdrebar" && JSON.stringify(r.vi.panels) === JSON.stringify(P)
            && r.vi.btn.some(b => /^DVDVEDAM=Dầm/.test(b)) && r.vi.btn.some(b => /^DVDVECOT=Cột \/ ?Vách/.test(b)) && /Beam/.test(r.en.beam || "") && r.en.panels.includes("Members") && r.help;
        return { ok, detail: JSON.stringify({ missing: r.missing, dup: r.dup, acm: r.acm, tabs: r.tabs, panels: r.vi.panels, en: r.en, help: r.help, n: r.n, btn: r.vi.btn.slice(0, 40) }) };
    });
    await step("Add-in", "lưu DXF 2018 + DWG 2018 → mở lại → dữ liệu cấu kiện + khối còn, DVDSUA vẫn nhận", async () => {
        const r = await ev(`(async () => { const P = () => modelEntities.filter(e => e.bm && /^DVDR_/.test(e.bm.name) && !(e.type === 'TEXT' && !String(e.text || '').trim())); const ty = () => { const m = {}; for (const e of P()) { const k = e.bm.name.replace(/_[^_]*$/, '') + ':' + e.type + (e.att ? '@' : ''); m[k] = (m[k] || 0) + 1; } return m; }; const df = (a, b) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[k] || 0) !== (b[k] || 0)) o[k] = [a[k] || 0, b[k] || 0]; return o; };
          const k0 = P().length, y0 = ty(); const TK = e => e.bm.name + '|' + Math.round(e.x) + ',' + Math.round(e.y); const t0 = P().filter(e => e.type === 'TEXT').map(e => [TK(e), JSON.stringify({ t: e.text, h: e.h, x: Math.round(e.x), y: Math.round(e.y), mt: e.mt, rt: !!e.rt, att: e.att, dimx: e.dimx, ha: e.ha, va: e.va, xs: e.xs })]); const t = __e.dxf(); window.__a1 = t; await __e.openDxf(t, 'addin.dxf'); await __e.w(500);
          const y1 = ty(); const c1 = new Map(); for (const e of P().filter(e => e.type === 'TEXT')) c1.set(TK(e), (c1.get(TK(e)) || 0) + 1); const lost = []; for (const [k, j] of t0){ const n = c1.get(k) || 0; if (n) c1.set(k, n - 1); else lost.push(j); } const B = window.__dvdrebarBridge; const m1 = B.db.members.map(m => m.name), k1 = modelEntities.filter(e => e.bm && /^DVDR_/.test(e.bm.name) && !(e.type === 'TEXT' && !String(e.text || '').trim())).length, h1 = !!B.hitOf(modelEntities.find(e => e.bm && /^DVDR_beam/.test(e.bm.name)));
          const u8 = __e.dwg('R2018'); window.__a2 = __e.b64(u8); await __e.openDwg(u8, 'addin.dwg'); await __e.w(500);
          const m2 = B.db.members.map(m => m.name), k2 = modelEntities.filter(e => e.bm && /^DVDR_/.test(e.bm.name) && !(e.type === 'TEXT' && !String(e.text || '').trim())).length, h2 = !!B.hitOf(modelEntities.find(e => e.bm && /^DVDR_beam/.test(e.bm.name)));
          return { k0, m1, k1, h1, m2, k2, h2, d01: df(y0, y1), d12: df(y1, ty()), lost: lost.slice(0, 8) }; })()`, 120000);
        saveText("addin_r2018.dxf", await ev("window.__a1")); saveB64("addin_r2018.dwg", await ev("window.__a2"));
        // số thành phần khối: chỉ ghi nhận (d01 / d12 / lost) — chữ ngắn trong khối DVDR_ đổi / mất khi DXF đi một vòng là hạn chế có sẵn của bộ ghi–đọc chữ (việc cho X3 / X4), không phải của dữ liệu cấu kiện
    const nonText = o => Object.keys(o || {}).filter(k => !/:TEXT$/.test(k)).length;
    return { ok: r.m1.includes("D1") && r.h1 && r.k1 > (FAKE ? 20 : 50) && r.k1 >= 0.95 * r.k0 && r.m2.includes("D1") && r.h2 && r.k2 >= 0.99 * r.k1 && !nonText(r.d01) && !nonText(r.d12), detail: JSON.stringify(r) + " (không tính chữ rỗng / chỉ có dấu cách; chênh chỉ ở TEXT — ghi nhận)" };
    });
    if (DWG && existsSync(DWG) && !FAKE) await step("Add-in", "DVDNAPBANVE trên bản vẽ DVD Rebar AutoCAD → cấu kiện + liên kết hình gốc", async () => {
        await ev(`(async () => { await __e.fresh(); const u = new Uint8Array(await (await fetch('/__f/' + encodeURIComponent(${JSON.stringify(basename(DWG))}))).arrayBuffer()); await __e.openDwg(u, ${JSON.stringify(basename(DWG))}); await __e.w(800); DVDCmd.run('DVDNAPBANVE'); return 1; })()`, 180000);
        const t = await waitFor("(() => { const t = __e.dlgText(); return /nạp cấu kiện/i.test(t) && __e.okBtn('Nạp') ? t : null; })()", 120000);
        if (!t) return { ok: false, detail: "không thấy hộp thoại nạp: " + await ev("__e.dlgText().slice(0, 300)") };
        await ev("__e.clickOk('Nạp')"); await ev("__e.idle(60000)", 70000);
        const r = await ev(`(() => { const B = window.__dvdrebarBridge; return { n: B.db.members.length, linked: B.db.members.filter(m => m.src && m.src.group).length, names: B.db.members.map(m => m.name).join(',') }; })()`);
        return { ok: r.n >= 10 && r.linked >= 8, detail: JSON.stringify(r) };
    });
}

// ------------------------------------------------------------------ X3: thép rời (lõi proto 2 — thật hoặc lõi giả)
if (WURL && (FAKE || process.argv.includes("--x3"))) {
    const { x3Tests } = await import("./x3.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    const p2 = await ev("(async () => { const B = window.__dvdrebarBridge; try { await B.call('hello'); } catch (_) { } return B.core.proto; })()", 120000);
    if (p2 >= 2) await x3Tests({ step, ev, waitFor, click, mouse, B, sleep, saveText, saveB64, getBig });
    else await step("X3", "lõi DVD Rebar có giao thức proto 2", async () => ({ ok: false, detail: "lõi trả proto " + p2 + " — chưa có copyBars / editBar / scheduleBars / describeBar" }));
}
// ---- Đợt 176 K (W5b): loại cấu kiện còn thiếu vẽ bằng lệnh cùng tên bản AutoCAD — lõi DVD Rebar thật (--k176, tools/e2e/k176.mjs)
if (WURL && !FAKE && process.argv.includes("--k176")) {
    const { k176Tests } = await import("./k176.mjs");
    await ev(HELP);
    await k176Tests({ step, ev, waitFor, sleep, saveText, getBig });
}

// ---- Đợt 176 C (W4 lô 1): lệnh panel Thép / Kiểm tra của add-in (lõi thật) — node tools/e2e/run.mjs … --w176c
if (WURL && !FAKE && process.argv.includes("--w176c")) {
    const { w176cTests } = await import("./w176c.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await w176cTests({ step, ev, waitFor, click, mouse, B, sleep, saveText, saveB64, getBig });
}
// ---- Đợt 177 X (W4 lô sau): lệnh panel Cắt Nối của add-in (lõi thật) — node tools/e2e/run.mjs … --x177 (tools/e2e/x177.mjs)
if (WURL && !FAKE && process.argv.includes("--x177")) {
    const { x177Tests } = await import("./x177.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await x177Tests({ step, ev, waitFor, click, sleep, saveText, saveB64, getBig });
}

// ---- Đợt 177 P (W4 các lô sau): lệnh panel Xuất Bản của add-in (lõi thật) — node tools/e2e/run.mjs … --p177 (tools/e2e/p177.mjs)
if (WURL && !FAKE && process.argv.includes("--p177")) {
    const { p177Tests } = await import("./p177.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await p177Tests({ step, ev, waitFor, sleep, saveText, saveB64, getBig });
}

// ---- Đợt 177 D: panel Dự Án (DVDTANG, DVDLUOITRUC) của add-in — lõi thật (--d177 <thư mục D_files: D177_acad.dwg của bài AutoCAD 'Đợt 177 D' / ghi D177_dvdcad1.dwg>, tools/e2e/d177.mjs)
if (WURL && !FAKE && process.argv.includes("--d177")) {
    const { d177Tests } = await import("./d177.mjs");
    await ev(HELP);
    const dd = arg("--d177");
    await d177Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR: dd && !dd.startsWith("--") ? resolve(dd) : null });
}

// ---- Đợt 178 E: panel Dự Án (DVDVEMB Mặt bằng kết cấu, DVDMAUCK Mẫu cấu kiện) của add-in — lõi thật (--e178 <thư mục E_files: E178_acad.dwg của bài AutoCAD 'Đợt 178 E' / ghi E178_dvdcad1.dwg>, tools/e2e/e178.mjs)
if (WURL && !FAKE && process.argv.includes("--e178")) {
    const { e178Tests } = await import("./e178.mjs");
    await ev(HELP);
    const de = arg("--e178");
    await e178Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR: de && !de.startsWith("--") ? resolve(de) : null });
}

// ---- Đợt 178 Q: Lấy Dữ Liệu ▾ (DVDETABS, DVDNHAPIFC) của add-in — lõi thật (--q178 <thư mục Q_files của bài AutoCAD 'Đợt 178 Q'>, tools/e2e/q178.mjs)
if (WURL && !FAKE && process.argv.includes("--q178")) {
    const { q178Tests } = await import("./q178.mjs");
    await ev(HELP);
    const qd = arg("--q178");
    await q178Tests({ step, ev, sleep, getBig, DIR: qd && !qd.startsWith("--") ? resolve(qd) : null });
}

// ---- Đợt 179 F: Lấy Dữ Liệu ▾ (DVDLAYMONG) của add-in — lõi thật (--f179 <thư mục F_files của bài AutoCAD 'Đợt 179 F'>, tools/e2e/f179.mjs)
if (WURL && !FAKE && process.argv.includes("--f179")) {
    const { f179Tests } = await import("./f179.mjs");
    await ev(HELP);
    const fd = arg("--f179");
    await f179Tests({ step, ev, sleep, getBig, DIR: fd && !fd.startsWith("--") ? resolve(fd) : null });
}

// ---- Đợt 177 M: lệnh Cấu kiện còn lại / Kiểm tra / Hệ thống của add-in (lõi thật) — node tools/e2e/run.mjs … --m177
if (WURL && !FAKE && process.argv.includes("--m177")) {
    const { m177Tests } = await import("./m177.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    await m177Tests({ step, ev, waitFor, click, B, sleep, saveText });
}

// ---- Đợt 178 L: trình bày / xuất bản còn lại (DVDKHUNGTEN, DVDDANTRANG, DVDXUATLAYOUT, DVDXUATPDF, DVDDANHMUCBV, DVDSOTO, DVDGHICHU › KhungTen) — lõi thật (--l178, tools/e2e/l178.mjs)
if (WURL && !FAKE && process.argv.includes("--l178")) {
    const { l178Tests } = await import("./l178.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    await l178Tests({ step, ev, waitFor, click, sleep, saveText, saveB64, getBig });
}

// ---- Đợt 178 R: nhóm Cài đặt của add-in (DVDCAIDAT, DVDCAUHINHBV, DVDSHOPVN, DVDKIEUVE, DVDTEMPLATE) — lõi thật (--r178 <thư mục R_files: R178_acad.json / .dwg của bài AutoCAD 'Đợt 178 R' / ghi R178_dvdcad1.dwg>, tools/e2e/r178.mjs)
if (WURL && !FAKE && process.argv.includes("--r178")) {
    const { r178Tests } = await import("./r178.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    const rd = arg("--r178");
    await r178Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR: rd && !rd.startsWith("--") ? resolve(rd) : null });
}
// ---- Đợt 179 N: mặt bằng thép / cọc (DVDTOADOCOC, DVDTHEPCHO, DVDBOTRICOC, DVDMBTHEPCHO) của add-in — lõi thật (--n179 <thư mục N_files: N179_acad.dwg + N179_expect.json của bài AutoCAD 'Đợt 179 N' / ghi N179_dvdcad1.dwg>, tools/e2e/n179.mjs)
if (WURL && !FAKE && process.argv.includes("--n179")) {
    const { n179Tests } = await import("./n179.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    const nd = arg("--n179");
    await n179Tests({ step, ev, sleep, getBig, DIR: nd && !nd.startsWith("--") ? resolve(nd) : null });
}

// ---- Đợt 179 S: vẽ thép (DVDTHEPTUDO, DVDVETHEP › Hinh / Ve / Chon) của add-in — lõi thật (--s179 <thư mục S_files: ghi S179_dvdcad1.dwg cho bài AutoCAD 'Đợt 179 S'>, tools/e2e/s179.mjs)
if (WURL && !FAKE && process.argv.includes("--s179")) {
    const { s179Tests } = await import("./s179.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    const sd = arg("--s179");
    await s179Tests({ step, ev, waitFor, sleep, saveText, getBig, DIR: sd && !sd.startsWith("--") ? resolve(sd) : null });
}
// ------------------------------------------------------------------ Đợt 176 S: sàn đầy đủ (DVDTHEPSAN / DVDSANPHANG) — lõi thật, chèn rời (gói v3: XDATA SLAB / SLABBEAM / SLABCOL / SLABHOLE + DVDSAN / DVDOSAN)

// ---- Đợt 179 B: xuất bản / hệ thống còn lại (DVDMAQR, DVDSUADOI, DVDTKBETONG, DVDSOSANHTK) — lõi thật (--b179 <thư mục B_files: B179_acad.json / .dwg của bài AutoCAD 'Đợt 179 B' / ghi B179_dvdcad1.dwg>, tools/e2e/b179.mjs)
if (WURL && !FAKE && process.argv.includes("--b179")) {
    const { b179Tests } = await import("./b179.mjs");
    await ev("localStorage.removeItem('dvdrebar:mode'), 1");
    await ev(HELP);
    const bd = arg("--b179");
    await b179Tests({ step, ev, waitFor, click, sleep, saveText, getBig, DIR: bd && !bd.startsWith("--") ? resolve(bd) : null });
}// ------------------------------------------------------------------ Đợt 176 S: sàn đầy đủ (DVDTHEPSAN / DVDSANPHANG) — lõi thật, chèn rời (gói v3: XDATA SLAB / SLABBEAM / SLABCOL / SLABHOLE + DVDSAN / DVDOSAN)
//   --s176 <thư mục ra của DvdWebTest s176>: mẫu tường + cột + lỗ (S176_cot_lo.xml); tệp DXF / DWG DVDCAD ghi ra (files/S176_*) cho phần DxfIn của bài AutoCAD "Đợt 176 S"
if (WURL && !FAKE) {
    const S176 = arg("--s176");
    await ev(`window.__s176 = { ty(e) { const x = DVDCAD.xdata(e, 'DVDRebar'); if (!Array.isArray(x)) return ''; for (let i = 0; i + 1 < x.length; i++) if (x[i][1] === 'TYPE') return String(x[i + 1][1]); return ''; },
      count() { const m = { SLAB: 0, SLABBEAM: 0, SLABCOL: 0, SLABHOLE: 0, REBAR: 0, DVDSAN: 0, DVDOSAN: 0 }; for (const e of modelEntities) { const t = this.ty(e); if (t in m) m[t]++; if (DVDCAD.xdata(e, 'DVDSAN')) m.DVDSAN++; if (DVDCAD.xdata(e, 'DVDOSAN')) m.DVDOSAN++; } return m; } }; 1`);
    await step("Sàn 176", "DVDTHEPSAN mặc định → hộp thông số (Mô hình sàn, Loại ô sàn, Sàn phẳng) → Vẽ → chèn rời: đường bao SLAB + thép mang cờ DVDSAN; sàn trong dữ liệu bản vẽ", async () => {
        await ev("(async () => { await __e.fresh(); localStorage.removeItem('dvdrebar:mode'); window.__prompt = ''; DVDCmd.run('DVDTHEPSAN'); return 1; })()");
        const dlg = await waitFor("(() => { const t = __e.dlgText(); return __e.okBtn('Vẽ') ? t : null; })()", 120000);
        if (!dlg) return { ok: false, detail: "không thấy hộp thoại: " + await ev("__e.dlgText().slice(0, 300)") + " · lệnh: " + await ev("__e.cmdLog(8)") + " · có DVDTHEPSAN: " + await ev("DVDCmd.commands.some(c => c.k.includes('DVDTHEPSAN'))") };
        const tabs = await ev("[...document.querySelectorAll('.overlay .tabs button, .overlay h4')].map(b => b.textContent.trim()).join(' · ')");
        await ev("__e.clickOk('Vẽ', 30000)", 40000);
        const pr = await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
        if (!pr) return { ok: false, detail: "không hỏi điểm chèn: " + await ev("__e.cmdLog(6)") };
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
        const c = await ev("__s176.count()"), m = await ev("window.__dvdrebarBridge.db.members.map(x => x.kind + ':' + x.name)");
        await B.shot(join(SHOTS, "s176_dvdthepsan.png"));
        return { ok: c.SLAB === 2 && c.REBAR > 10 && c.DVDSAN > 10 && m.some(x => /^slab:/.test(x)) && /Mô hình sàn/.test(tabs) && /Sàn phẳng/.test(tabs), detail: JSON.stringify({ c, m, tabs: tabs.slice(0, 300) }) };
    });
    await step("Sàn 176", "DVDSANPHANG → sàn phẳng (FlatSlab bật sẵn) → chèn rời: thép sàn phẳng mang DVDSAN", async () => {
        await ev("(async () => { await __e.fresh(); window.__prompt = ''; DVDCmd.run('DVDSANPHANG'); return 1; })()");
        const dlg = await waitFor("(() => __e.okBtn('Vẽ') ? __e.dlgText() : null)()", 120000);
        if (!dlg) return { ok: false, detail: "không thấy hộp thoại: " + await ev("__e.dlgText().slice(0, 300)") + " · lệnh: " + await ev("__e.cmdLog(8)") + " · có DVDTHEPSAN: " + await ev("DVDCmd.commands.some(c => c.k.includes('DVDTHEPSAN'))") };
        await ev("__e.clickOk('Vẽ', 30000)", 40000);
        const pr = await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
        if (!pr) return { ok: false, detail: "không hỏi điểm chèn: " + await ev("__e.cmdLog(6)") };
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
        const c = await ev("__s176.count()"), fx = await ev("(() => { const r = window.__dvdrebarBridge.db.members.find(x => x.kind === 'slab'); return r ? /<FlatSlab>true<\\/FlatSlab>/.test(r.xml) : null; })()");
        return { ok: fx === true && c.SLAB >= 1 && c.REBAR > 10 && c.DVDSAN > 10, detail: JSON.stringify({ c, flat: fx, log: await ev("__e.cmdLog(3)") }) };
    });
    if (S176 && existsSync(join(S176, "S176_cot_lo.xml"))) await step("Sàn 176", "mẫu tường + cột + lỗ (S176_cot_lo) → SLABBEAM 4, SLABCOL 1, SLABHOLE 3; lưu DXF 2018 + DWG 2018 → mở lại: XDATA ô / mô hình / DVDSAN còn đủ", async () => {
        const xml = readFileSync(join(S176, "S176_cot_lo.xml"), "utf8");
        await ev(`(async () => { await __e.fresh(); window.__prompt = ''; window.__dvdrebarBridge.dk.preset = { kind: 'slab', name: 'S176_cot_lo', xml: ${JSON.stringify(xml)} }; DVDCmd.run('DVDTHEPSAN'); return 1; })()`);
        const pr = await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 120000);
        if (!pr) return { ok: false, detail: "không hỏi điểm chèn: " + await ev("__e.cmdLog(6)") };
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
        const c0 = await ev("__s176.count()");
        const r = await ev(`(async () => { const t = __e.dxf(); window.__s1 = t; await __e.openDxf(t, 'S176_cot_lo.dxf'); await __e.w(500); const c1 = __s176.count();
          const u8 = __e.dwg('R2018'); window.__s2 = __e.b64(u8); await __e.openDwg(u8, 'S176_cot_lo.dwg'); await __e.w(500);
          return { c1, c2: __s176.count(), apps: ['DVDSAN', 'DVDOSAN'].map(a => t.split('\\r\\n').filter(l => l === a).length) }; })()`, 180000);
        saveText("S176_cot_lo.dxf", await getBig("window.__s1")); saveB64("S176_cot_lo.dwg", await ev("window.__s2"));
        const same = k => c0[k] === r.c1[k] && r.c1[k] === r.c2[k];
        return { ok: c0.SLAB === 1 && c0.SLABBEAM === 4 && c0.SLABCOL === 1 && c0.SLABHOLE === 3 && c0.DVDSAN > 10 && ["SLAB", "SLABBEAM", "SLABCOL", "SLABHOLE", "REBAR", "DVDSAN"].every(same),
            detail: JSON.stringify({ c0, c1: r.c1, c2: r.c2, apps: r.apps }) + " → files/S176_cot_lo.dxf / .dwg" };
    });
}

// ------------------------------------------------------------------ /cad/: DVDCAD đặt trong thư mục con của trang DVD Rebar (cùng nguồn) — bản dựng tools/build-cad.ps1
if (CADDIR) {
    const CPORT = +arg("--cad-port", 5318);
    const pkgH = arg("--dvdrebar-root") && existsSync(join(arg("--dvdrebar-root"), "_headers")) ? join(arg("--dvdrebar-root"), "_headers") : null;   // gói web có _headers (khối /cad/*) → dùng như Pages
    const hdr = parseHeaders(readFileSync(pkgH || join(here, "..", "cad-headers.txt"), "utf8"));
    const hdr0 = hdr; const hdrT = !pkgH || !LIC ? hdr : p => { const h = hdr0(p); for (const k of Object.keys(h)) if (/^content-security-policy$/i.test(k)) h[k] = h[k].replace(/connect-src /, "connect-src " + LIC + " "); return h; };   // chỉ máy thử: CSP của gói + máy chủ bản quyền thử (như srv.mjs --connect của bản web)
    const croot = arg("--dvdrebar-root") || join(here, "fakecore");
    const cm = { "/cad/": CADDIR }; if (FIX) cm["/__fix/"] = FIX;
    if (arg("--t176")) cm["/__t176/"] = resolve(arg("--t176")); if (arg("--t176") && DWG) cm["/__f/"] = dirname(resolve(DWG));   // Đợt 176 T: bản vẽ AutoCAD ↔ DVDCAD (t176.mjs)
    const csrv = await serveStatic(croot, CPORT, { mounts: cm, spa: !!arg("--dvdrebar-root"), headers: hdrT });
    const CBASE = `http://127.0.0.1:${CPORT}`;
    try { await B.send("Log.enable"); } catch { }
    const csp = () => B.events.filter(e => e.method === "Log.entryAdded" && /Content Security Policy|Refused to/i.test(e.params?.entry?.text || "")).map(e => e.params.entry.text.slice(0, 200));
    await step("/cad/", "mở " + CBASE + "/cad/ (CSP của tools/cad-headers.txt) → DVDCAD chạy, service worker phạm vi /cad/, bộ đệm riêng, nút về trang chủ, add-in DVD Rebar nạp sẵn", async () => {
        const n0 = csp().length;
        const lg = !FAKE && LIC ? await login(CBASE) : null;
        await B.go(CBASE + "/cad/");
        const ok = await waitFor("!!(window.DVDAcad && window.DVDCAD && window.DVDCmd && window.DVDCAD.on) && document.readyState === 'complete'", 90000);
        if (!ok) return { ok: false, detail: "DVDCAD không nạp được ở /cad/ · CSP: " + csp().slice(n0).join(" | ") };
        const cmd = await waitFor("DVDCmd.commands.some(c => c.k.includes('DVDVEDAM')) ? 1 : 0", 30000);
        await sleep(1500);
        const r = await ev(`(async () => { const reg = await navigator.serviceWorker.getRegistration(); const keys = await caches.keys();
          return { host: window.DVD_HOST, scope: reg && reg.scope, keys, home: !!document.querySelector('#dvdStart [data-a=home]') || DVDCmd.commands.some(c => c.k.includes('VETRANGCHU')),
            addins: DVDAddins.list().map(x => x.name + (x.host ? '(host)' : '')), url: localStorage.getItem('dvdrebar:url') }; })()`);
        const v = csp().slice(n0);
        return { ok: !!cmd && /\/cad\/$/.test(r.scope || "") && r.keys.every(k => !/^dvdcad-/.test(k) || /:\/cad\/$/.test(k)) && r.home && r.addins.includes("dvdrebar.js(host)") && !v.length,
            detail: (pkgH ? "tiêu đề: _headers của gói · " : "") + (lg ? lg.slice(0, 60) + " · " : "") + JSON.stringify(r) + " · CSP vi phạm: " + (v.length ? v.join(" | ") : "0") };
    });
    await step("/cad/", "DVDVEDAM ở /cad/ → lõi cùng nguồn (/?nhung=api, không cần nhập địa chỉ), chèn rời; gỡ add-in trong APPLOAD → mở lại không tự nạp", async () => {
        await ev(HELP); await ev("__e.fresh()");
        const n0 = csp().length;
        await ev("(async () => { DVDCmd.run('DVDVEDAM'); return 1; })()");
        const okd = await ev("__e.clickOk('Vẽ', 120000)", 130000);
        if (!okd) return { ok: false, detail: "không thấy hộp thoại: " + await ev("__e.dlgText().slice(0, 300)") + " · CSP: " + csp().slice(n0).join(" | ") };
        await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
        await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
        const r = await ev(`(() => { const B = window.__dvdrebarBridge; return { origin: B.core.origin, same: B.core.origin === location.origin, proto: B.core.proto, n: B.rebarObjs().length, members: B.db.members.map(m => m.name + (m.loose ? ':rời' : ':khối')) }; })()`);
        // gỡ add-in của trang chủ → tải lại → không tự nạp; bật lại → nạp
        const off = await ev(`(async () => { const l = DVDAddins.list(); const i = l.findIndex(x => x.name === 'dvdrebar.js'); const it = l.splice(i, 1)[0]; DVDAddins.save(l); if (it && it.host) DVDAcad.hostAddinOff(it.name, true); return !!(it && it.host); })()`);
        await B.go(CBASE + "/cad/"); await waitFor("!!(window.DVDAcad && window.DVDCmd) && document.readyState === 'complete'", 90000); await sleep(2500);
        const gone = await ev("!DVDCmd.commands.some(c => c.k.includes('DVDVEDAM')) && !DVDAddins.list().some(x => x.name === 'dvdrebar.js')");
        await ev("DVDAcad.hostAddinOff('dvdrebar.js', false), 1"); await B.go(CBASE + "/cad/"); await waitFor("!!(window.DVDAcad && window.DVDCmd) && document.readyState === 'complete'", 90000);
        const back = await waitFor("DVDCmd.commands.some(c => c.k.includes('DVDVEDAM')) ? 1 : 0", 30000);
        const v = csp().slice(n0);
        return { ok: r.same && r.n > 5 && r.members.some(x => /:rời$/.test(x) || /:khối$/.test(x)) && off && gone && !!back && !v.length, detail: JSON.stringify(r) + ` · gỡ: ${off}/${gone}, bật lại: ${!!back} · CSP vi phạm: ${v.length ? v.join(" | ") : 0}` };
    });
    // v6r2: trình duyệt còn lưu bản dvdrebar.js cũ (nạp tay / add-in mẫu, không cờ host) → mở /cad/ lấy bản của trang chủ, lệnh DVD Rebar không còn trong Add-in Commands
    await step("/cad/", "dvdrebar.js cũ đã lưu trong APPLOAD (không cờ host) → mở lại /cad/ chạy bản mới của trang chủ; Add-in Commands không có lệnh DVD Rebar", async () => {
        await ev(`(() => { const l = DVDAddins.list().filter(x => x.name !== 'dvdrebar.js'); l.push({ name: 'dvdrebar.js', type: 'js', code: "DVDCAD.addCommand('DVDVEDAM', 'ban cu', C => {}); DVDCAD.addCommand('DVDCUTHU', 'ban cu', C => {});", startup: true, added: 1, size: 10 }); DVDAddins.save(l); return 1; })()`);
        await B.go(CBASE + "/cad/"); await waitFor("!!(window.DVDAcad && window.DVDCmd) && document.readyState === 'complete'", 90000);
        const back = await waitFor("DVDCmd.commands.some(c => c.k.includes('DVDVEDAM')) && !!window.__dvdrebarBridge ? 1 : 0", 30000); await sleep(1500);
        const r = await ev(`(() => { const it = DVDAddins.list().find(x => x.name === 'dvdrebar.js'); const R = DVDAcad.ribbon && DVDAcad.ribbon.RIB, cmds = [];
          const walk = a => { for (const x of a || []) { if (x && x.cmd) cmds.push(x.cmd); if (x && x.items) walk(x.items); } };
          for (const t of Object.values(R || {})) for (const p of (t && t.panels) || []) if (p.id === 'acmds') walk(p.items);
          return { host: !!(it && it.host), fresh: !!(it && it.code.length > 1000), old: DVDCmd.commands.some(c => c.k.includes('DVDCUTHU')), acmds: cmds.filter(c => /^DVD(VE|SUA|THONG|QUAN|CHEN|CHEP|CHEDO|NAP|REBAR)/.test(c)), tab: !!(R && R.dvdrebar) }; })()`);
        return { ok: !!back && r.host && r.fresh && !r.old && !r.acmds.length && r.tab, detail: JSON.stringify(r) };
    });
    // ---------- W2 (30/11): trang chủ DVD Rebar web = DVDCAD + bảng neo (Dự án / Thuộc tính / Thống kê) — chạy với --w2 và --cad-dir là bản dựng có
    // DVD_HOST.config.dvdrebar.docks (build-cad.ps1 -AddinConfig '{"dvdrebar":{"url":"/?nhung=dvdcad","docks":true}}' -HomeUrl /du-an), gói web có trang /bang
    if (process.argv.includes("--w2")) {
        const W2H = `(() => { if (window.__w2) return 1; window.__w2 = {
          doc(id) { const w = id === 'dvdrebar-thuoctinh' && DVDCAD.propSectionFrame && DVDCAD.propSectionFrame('dvdrebar') || DVDCAD.dockFrame(id); try { return w && w.document; } catch (_) { return null; } },   // G176: Thuộc tính = mục "dvdrebar" của bảng Properties
          tt() { return this.doc('dvdrebar-thuoctinh'); }, da() { return this.doc('dvdrebar-duan'); }, tk() { return this.doc('dvdrebar-thongke'); },
          txt(id) { const d = this.doc(id); return d && d.body ? d.body.innerText : ''; },
          setVal(el, v) { const W = el.ownerDocument.defaultView; const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'); d.set.call(el, v); el.dispatchEvent(new W.Event('input', { bubbles: true })); el.dispatchEvent(new W.Event('change', { bubbles: true })); },
          btn(doc, re) { return [...doc.querySelectorAll('button')].find(b => re.test(b.textContent) && !b.disabled); },
          mem() { return __dvdrebarBridge.db.members.map(m => m.name); }
        }; return 1; })()`;
        const w2 = async () => { await ev(HELP); await ev(W2H); };
        await step("W2", "trang chủ / → DVDCAD (/cad/) với bảng neo Dự án + Thống kê và mục DVD Rebar trong bảng Thuộc tính (G176, kiêm lõi ?nhung=bang&muc=1); /du-an = giao diện cũ", async () => {
            const T0 = Date.now(), tm = {};
            const lg = !FAKE && LIC ? await login(CBASE) : null; tm.login = Date.now() - T0;
            await B.go(CBASE + "/du-an");
            const old = await waitFor("location.pathname === '/du-an' && !!document.querySelector('nav.navstrip') && /Dự án/.test(document.querySelector('nav.navstrip').innerText) ? 1 : 0", 90000);
            await B.go(CBASE + "/");
            const red = await waitFor("location.pathname === '/cad/' && !!(window.DVDAcad && window.DVDCAD && window.DVDCAD.docks) && document.readyState === 'complete' ? 1 : 0", 90000);
            tm.duan = Date.now() - T0;
            if (!red) return { ok: false, detail: "không chuyển sang /cad/: " + await ev("location.href") };
            tm.cad = Date.now() - T0;
            // chẩn đoán: số lần khung lõi (mục Thuộc tính) nạp lại, có service worker điều khiển không
            await ev(`(() => { window.__coreT = { t0: performance.now(), loads: [], sw: [] }; const hook = () => { const f = document.querySelector('iframe[src*="nhung=bang"]'); if (!f) { setTimeout(hook, 50); return; } if (f.__t7) return; f.__t7 = 1; f.addEventListener('load', () => { const c = (() => { try { return !!f.contentWindow.navigator.serviceWorker.controller; } catch (_) { return null; } })(); __coreT.loads.push(Math.round(performance.now() - __coreT.t0) + (c ? 'sw' : '')); }); }; hook(); return 1; })()`);
            const ready = await waitFor("(() => { const B = window.__dvdrebarBridge; return B && B.core.ready && B.core.dock && B.dk.peers['dvdrebar-duan'] && B.dk.peers['dvdrebar-duan'].ready ? 1 : 0; })()", 150000);
            // lần đầu mở /cad/ service worker của DVDCAD cài xong có thể tải lại trang: đọc lại tới khi trang ổn định (hàm trợ giúp cài lại sau mỗi lần nạp)
            const r = await waitFor(`(() => { const B = window.__dvdrebarBridge; if (!window.DVDCAD || !B || !B.core.ready || !(B.dk.peers['dvdrebar-duan'] || {}).ready) return null; ${W2H};
              const tt = __w2.txt('dvdrebar-thuoctinh'), da = __w2.txt('dvdrebar-duan'); if (!/Thuộc tính/i.test(tt) || !/DẦM/.test(da) || __w2.da().querySelectorAll('#tree .cat').length < 10) return null;   // G7: cây đủ loại khi lõi đã trả danh sách (mở thẳng bản vẽ gần nhất: cây có thể tới sau)
              return { docks: DVDCAD.docks().map(d => d.id + ':' + d.side + ':' + (d.open ? 'mở' : 'đóng')), secs: DVDCAD.propSections().map(s => s.id), pal: DVDCAD.propertiesPalette(), core: B.core.url, tt: tt.slice(0, 160), da: da.slice(0, 160), daOk: /DẦM/.test(da) && __w2.da().querySelectorAll('#tree .cat').length >= 10, home: DVD_HOST.home, cats: __w2.da().querySelectorAll('#tree .cat').length, kn: (B.core.kinds || []).length, g6: B.g6 && B.g6.start, daT: da.slice(-200), dbg: { kN: B.dk.kindsN, kP: !!B.dk.kindsP, peers: Object.keys(B.dk.peers || {}), ready: B.core.ready, stale: B.core.stale, cats: B.core.kinds && B.core.kinds.length }, sb: [...document.querySelectorAll('#dvdDockSB [data-dock]')].map(b => b.textContent) }; })()`, 120000) || {};
            tm.ready = ready ? Date.now() - T0 : null; tm.r = Date.now() - T0;
            const ct = await ev("JSON.stringify(window.__coreT || null)").catch(() => null);
            await w2();
            const ok = !!old && !!ready && !!r.docks && ["dvdrebar-duan:left:mở", "dvdrebar-thongke:bottom:mở"].every(x => r.docks.includes(x)) && !r.docks.some(x => /thuoctinh/.test(x)) && (r.secs || []).includes("dvdrebar") && r.pal === true
              && /nhung=bang/.test(r.core) && /muc=1/.test(r.core) && /Thuộc tính/i.test(r.tt) && r.daOk && r.home === "/du-an" && r.sb.length === 2;
            return { ok, detail: `thời gian ${JSON.stringify(tm)} · khung lõi ${ct} · cây ${!!r.daOk} (${r.cats} nhóm, lõi ${r.kn} loại, mở ${r.g6}, cuối bảng ${JSON.stringify(r.daT)}, add-in ${JSON.stringify(r.dbg)}) · home ${r.home} · thanh trạng thái ${JSON.stringify(r.sb)} · ` + (lg ? lg.slice(0, 50) + " · " : "") + `/du-an ${!!old} · lõi sẵn sàng ${!!ready} · ` + JSON.stringify(r) };
        });
        // G2 (05/12): "+" mở cấu kiện mới trong bảng Thuộc tính (cùng ParamSheet như /du-an), "Lưu · chèn…" mới hỏi điểm chèn
        await step("W2", "bảng Dự án › DẦM ＋ → bảng Thuộc tính (cấu kiện mới) → Huỷ bỏ được; ＋ lại → sửa b → Lưu · chèn… → điểm chèn → D1 trên bản vẽ + bảng Dự án", async () => {
            await w2(); await ev("__e.fresh()");
            const plus = `(() => { const b = __w2.da().querySelector('#tree button[data-new=beam]'); if (!b || b.disabled) return 0; b.click(); return 1; })()`;
            const form = "(() => { const d = __w2.tt(); return d && /\\(mới\\)/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 && __w2.btn(d, /^Lưu · chèn/) ? 1 : 0; })()";
            if (!await ev(plus)) return { ok: false, detail: "bảng Dự án chưa có danh sách loại: " + await ev("__w2.txt('dvdrebar-duan').slice(0, 200)") };
            if (!await waitFor(form, 30000)) return { ok: false, detail: "bảng Thuộc tính không mở cấu kiện mới: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 200)") + " · hộp: " + await ev("__e.dlgText().slice(0, 100)") };
            const noDlg = !(await ev("__e.dlgText()"));
            await ev("__w2.btn(__w2.tt(), /^Huỷ$/).click(), 1");
            const gone = await waitFor("(() => { const d = __w2.tt(); return d && !/\\(mới\\)/.test(d.body.innerText) ? 1 : 0; })()", 15000);
            await ev(plus);
            if (!await waitFor(form, 30000)) return { ok: false, detail: "＋ lần hai không mở" };
            const bIn = "(() => { const d = __w2.tt(); const lab = [...d.querySelectorAll('.ps-body *')].find(x => x.children.length === 0 && /^Bề rộng b/.test((x.textContent || '').trim())); let r = lab; while (r && !r.querySelector('input')) r = r.parentElement; return r ? r.querySelector('input') : null; })()";
            const b0 = await ev(`(() => { const i = ${bIn}; if (!i) return null; const v0 = i.value; __w2.setVal(i, '250'); return v0; })()`);
            await sleep(300);
            await ev("__w2.btn(__w2.tt(), /^Lưu · chèn/).click(), 1");
            const pr = await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '') ? 1 : 0", 60000);
            await ev("(async () => { DVDCmd.run('5000,3000'); await __e.idle(60000); return 1; })()", 70000);
            const da = await waitFor("[...__w2.da().querySelectorAll('#tree .it:not(.prj)')].some(x => /D1/.test(x.innerText)) ? __w2.txt('dvdrebar-duan') : null", 20000);
            const tt = await waitFor("(() => { const d = __w2.tt(); return d && /D1/.test(d.body.innerText) && !/\\(mới\\)/.test(d.body.innerText) && /Lưu · vẽ lại/.test(d.body.innerText) ? d.body.innerText.replace(/\\s+/g, ' ').slice(0, 100) : null; })()", 20000);
            const r = await ev("({ mem: __w2.mem(), bars: __dvdrebarBridge.rebarObjs().length, sel: selEnts.size })");
            r.b250 = await ev(`(() => { const i = ${bIn}; return i ? i.value : null; })()`) === "250";
            return { ok: noDlg && !!gone && !!pr && r.mem.includes("D1") && r.bars > 10 && !!da && r.b250 && r.sel > 0 && !!tt,
              detail: `không hộp thoại ${noDlg} · Huỷ ${!!gone} · b ${b0}→250 · hỏi điểm ${!!pr} · ` + JSON.stringify(r) + " · Thuộc tính: " + tt };
        });
        await step("W2", "nhấp D1 trong bảng Dự án → bản vẽ chọn + phóng tới; bảng Thuộc tính hiện thông số dầm (ParamSheet)", async () => {
            await w2();
            await ev("(() => { const it = __w2.da().querySelector('#tree .it:not(.prj)'); it.click(); return 1; })()");
            const tt = await waitFor("(() => { const d = __w2.tt(); return d && /D1/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 ? d.body.innerText : null; })()", 30000);
            const r = await ev("({ sel: selEnts.size, cards: __w2.tt().querySelectorAll('.ps-card').length, on: !!__w2.da().querySelector('#tree .it.on') })");
            return { ok: !!tt && r.sel > 0 && r.cards > 0 && r.on, detail: JSON.stringify(r) + " · " + String(tt || "").replace(/\s+/g, " ").slice(0, 200) };
        });
        await step("W2", "sửa một ô trong bảng Thuộc tính → Lưu · vẽ lại → dữ liệu + hình đổi, một U trả lại", async () => {
            await w2();
            const pick = await ev(`(() => { const d = __w2.tt(); const ins = [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox' && !i.disabled && !i.readOnly && /^\\d{3,4}$/.test(i.value));
              const i = ins[0]; if (!i) return null; const row = i.closest('.ps-row, label, tr, div'); const v0 = i.value; window.__w2x = { xml: __dvdrebarBridge.db.members[0].xml, u: editUndoStack.length, n: __dvdrebarBridge.rebarObjs().length };
              __w2.setVal(i, String(+v0 + 50)); return { v0, label: row ? row.innerText.slice(0, 40) : '' }; })()`);
            if (!pick) return { ok: false, detail: "không có ô số để sửa" };
            const can = await waitFor("(() => { const b = __w2.btn(__w2.tt(), /^Lưu/); return b ? 1 : 0; })()", 15000);
            if (!can) return { ok: false, detail: "nút Lưu không bật: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 300)") };
            await ev("__w2.btn(__w2.tt(), /^Lưu/).click(), 1");
            const done = await waitFor("__dvdrebarBridge.db.members[0].xml !== __w2x.xml && !DVDAcad.busy() ? 1 : 0", 60000);
            await waitFor("!/●/.test(__w2.txt('dvdrebar-thuoctinh')) ? 1 : 0", 8000);
            const r = await ev(`(() => { const x1 = __dvdrebarBridge.db.members[0].xml, u1 = editUndoStack.length; undoEdit(); const back = __dvdrebarBridge.db.members[0].xml === __w2x.xml; redoEdit(); return { u: u1 - __w2x.u, back, again: __dvdrebarBridge.db.members[0].xml === x1, dirty: /●/.test(__w2.txt('dvdrebar-thuoctinh')) }; })()`);
            return { ok: !!done && r.u === 1 && r.back && r.again && !r.dirty, detail: JSON.stringify(pick) + " · " + JSON.stringify(r) };
        });
        await step("W2", "chọn một thanh thép → bảng Thuộc tính: thông tin thanh (describeBar) → đổi Φ → Sửa thanh (editBar), một U", async () => {
            await w2();
            const h = await ev(`(() => { const B = __dvdrebarBridge; const b = B.rebarObjs().find(e => B.barOf(e) === e && !e.grp); if (!b) return null; window.__w2b = { h: B.hOf(b), u: editUndoStack.length }; DVDCAD.setSelection([b]); return B.hOf(b); })()`);
            if (!h) return { ok: false, detail: "không có thanh" };
            const tt = await waitFor("(() => { const d = __w2.tt(); return d && /Thanh/.test(d.body.innerText) && d.querySelector('.pal-form input') ? d.body.innerText : null; })()", 30000);
            if (!tt) return { ok: false, detail: "bảng không hiện thanh: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 200)") };
            const d0 = await ev(`(() => { const i = __w2.tt().querySelector('.pal-form input'); const v = +i.value; __w2.setVal(i, String(v === 22 ? 25 : 22)); return v; })()`);
            await ev("__w2.btn(__w2.tt(), /Sửa thanh/).click(), 1");
            const nd = d0 === 22 ? 25 : 22;
            const ok1 = await waitFor(`(() => { const b = __dvdrebarBridge.byH(__w2b.h); if (!b) return 0; const L = DVDCAD.xdata.get(b, 'DVDRebar') || []; const i = L.findIndex(x => x[1] === 'DIA'); return i >= 0 && +L[i + 1][1] === ${nd} && !DVDAcad.busy() ? 1 : 0; })()`, 60000);
            const u = await ev("editUndoStack.length - __w2b.u");
            return { ok: !!ok1 && u === 1, detail: `thanh ${h}: Φ ${d0} → ${nd} (${!!ok1}) · bước UNDO +${u} · ` + String(tt).replace(/\s+/g, " ").slice(0, 160) };
        });
        await step("W2", "bảng Thống kê (dưới, mở sẵn từ G7b; đóng thì mở bằng nút thanh trạng thái) → bảng thống kê thép của bản vẽ, tổng kg", async () => {
            await w2();
            await ev("(() => { const d = DVDCAD.docks().find(x => x.id === 'dvdrebar-thongke'); if (!d || !d.open || d.collapsed) document.querySelector('#dvdDockSB [data-dock=dvdrebar-thongke]').click(); return 1; })()");
            const t1 = await waitFor("(() => { const d = __w2.tk(); const t = d && d.getElementById('total'); return t && /kg/.test(t.textContent) ? t.textContent : null; })()", 60000);
            if (!t1) return { ok: false, detail: "chưa có thống kê: " + await ev("__w2.txt('dvdrebar-thongke').slice(0, 200)") };
            const rows = await ev("__w2.tk().querySelectorAll('tbody tr').length");
            return { ok: /kg/.test(t1) && rows > 3, detail: `${t1} · ${rows} dòng` };
        });
        await step("W2", "Dự án web: Ghi vào dự án (kho trình duyệt của /du-an); xoá D1 khỏi bản vẽ; Chèn D1 từ dự án web lại vào bản vẽ", async () => {
            await w2();
            await ev("__w2.da().getElementById('btnPut').click(), 1");
            const st = await waitFor("/Đã ghi/.test(__w2.da().getElementById('status').textContent) ? __w2.da().getElementById('status').textContent : null", 30000);
            const saved = await ev("(() => { const t = localStorage.getItem('dvdrebar.web.project.v1') || ''; return /D1/.test(t) ? t.length : 0; })()");
            await ev("(() => { const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.dispatchEvent(new (__w2.da().defaultView.MouseEvent)('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 200 })); const mb = __w2.da().querySelector('#menu [data-a=delete]'); mb.click(); return 1; })()");
            const del = await ev("__e.clickOk('Xoá', 30000)", 40000);
            await ev("__e.idle(30000)", 40000);
            const gone = await waitFor("!__w2.mem().includes('D1') ? 1 : 0", 20000);
            await ev("__w2.da().getElementById('btnReload').click(), 1");
            const can = await waitFor("(() => { const it = [...__w2.da().querySelectorAll('#tree .it.prj')].find(x => /D1/.test(x.innerText)); if (!it) return 0; it.dispatchEvent(new (__w2.da().defaultView.MouseEvent)('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 200 })); const mb = __w2.da().querySelector('#menu [data-a=projectInsert]'); const ok = mb && !mb.disabled ? 1 : 0; __w2.da().getElementById('menu').hidden = true; return ok; })()", 20000);
            if (!can) return { ok: false, detail: `ghi: ${st} · lưu ${saved} B · xoá ${del}/${!!gone} · không thấy D1 ở dự án web: ` + await ev("__w2.txt('dvdrebar-duan').slice(0, 300)") };
            await ev("(() => { const it = [...__w2.da().querySelectorAll('#tree .it.prj')].find(x => /D1/.test(x.innerText)); it.dispatchEvent(new (__w2.da().defaultView.MouseEvent)('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 200 })); const mb = __w2.da().querySelector('#menu [data-a=projectInsert]'); mb.click(); return 1; })()");
            await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
            await ev("(async () => { DVDCmd.run('7000,2000'); await __e.idle(60000); return 1; })()", 70000);
            const back = await waitFor("__w2.mem().includes('D1') ? 1 : 0", 20000);
            return { ok: !!st && saved > 0 && del && !!gone && !!back, detail: `ghi: ${st} · kho ${saved} B · xoá ${del}/${!!gone} · chèn lại từ dự án web: ${!!back}` };
        });
        // G1 (04/12): bảng Dự án là cây như /du-an — mọi loại + số đếm + "+", gộp bản vẽ / dự án web; thanh đầu: đổi tên, Xuất JSON, Mới, Mở JSON, Dự án đã lưu; nhấp đúp = Properties
        await step("W2", "G1 cây cấu kiện: đủ loại (DẦM 1, loại trống ghi Chưa có.) · đổi tên dự án · Xuất JSON có D1 · Mới (dự án trống) · Mở JSON lấy lại D1 · Dự án đã lưu · nhấp đúp D1 → Properties", async () => {
            await w2();
            const rpcT = (m, p) => ev(`new Promise(res => { const w = __w2.da().defaultView, id = 900000 + (++window.__g1n || (window.__g1n = 1)); const f = e => { const d = e.data; if (d && d.op === 'rpc' && d.id === id) { w.removeEventListener('message', f); res(d); } };
              w.addEventListener('message', f); w.dvdBang.send({ op: 'rpc', id, method: ${JSON.stringify(m)}, params: ${JSON.stringify(p || {})} }); setTimeout(() => res({ ok: false, error: 'hết giờ' }), 60000); })`, 70000);
            const tree = await ev(`(() => { const d = __w2.da(), cats = [...d.querySelectorAll('#tree .cat')].map(c => c.innerText.replace(/\\s+/g, ' ').trim());
              return { n: cats.length, beam: cats.find(c => /^DẦM\\b/.test(c)) || '', none: [...d.querySelectorAll('#tree .cat')].filter(c => +c.querySelector('.cc').textContent > 0 || (c.nextElementSibling && c.nextElementSibling.classList.contains('none'))).length - cats.length, add: d.querySelectorAll('#tree button[data-new]:not(:disabled)').length }; })()`);
            await ev(`(() => { const t = __w2.da().getElementById('title'); t.value = 'Dự án G1'; t.dispatchEvent(new (__w2.da().defaultView.Event)('change')); return 1; })()`);
            const ren = await waitFor("(() => { try { return JSON.parse(localStorage.getItem('dvdrebar.web.project.v1') || '{}').title === 'Dự án G1' ? 1 : 0; } catch (_) { return 0; } })()", 30000);
            const ex = await rpcT("projectExportJson");
            const exOk = !!(ex.ok && ex.result && /D1/.test(ex.result.json) && ex.result.title === "Dự án G1" && /\.json$/.test(ex.result.file));
            const nw = await rpcT("projectNew", { title: "Dự án trống" });
            await ev("__w2.da().getElementById('btnReload').click(), 1");
            const empty = await waitFor("(() => { const d = __w2.da(); return d.getElementById('title').value === 'Dự án trống' && !d.querySelector('#tree .it.prj') ? 1 : 0; })()", 20000);
            // Mở JSON: tệp vừa xuất đặt vào biến trang rồi gửi như bảng gửi
            await ev(`window.__g1json = ${JSON.stringify(ex.result ? ex.result.json : "")}, 1`);
            const op2 = await ev(`new Promise(res => { const w = __w2.da().defaultView, id = 800001; const f = e => { const d = e.data; if (d && d.op === 'rpc' && d.id === id) { w.removeEventListener('message', f); res(d); } };
              w.addEventListener('message', f); w.dvdBang.send({ op: 'rpc', id, method: 'projectOpenJson', params: { json: window.__g1json } }); setTimeout(() => res({ ok: false, error: 'hết giờ' }), 60000); })`, 70000);
            await ev("__w2.da().getElementById('btnReload').click(), 1");
            const back = await waitFor("(() => { const d = __w2.da(); return d.getElementById('title').value === 'Dự án G1' ? 1 : 0; })()", 20000);
            const sv = await rpcT("projectsSaved");
            await ev("(() => { try { DVDCAD.propertiesPalette(false); } catch (_) {} return 1; })()");
            await ev(`(() => { const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.dispatchEvent(new (__w2.da().defaultView.MouseEvent)('dblclick', { bubbles: true })); return 1; })()`);
            const pal = await waitFor("DVDCAD.propertiesPalette() === true && selEnts.size > 0 ? 1 : 0", 15000);
            const r = { tree, ren: !!ren, exOk, nw: nw.ok, empty: !!empty, open: op2.ok && op2.result && op2.result.total, back: !!back, saved: sv.ok && Array.isArray(sv.result.projects), pal: !!pal };
            return { ok: tree.n >= 10 && /^DẦM 1\b/.test(tree.beam) && tree.none === 0 && tree.add > 3 && r.ren && exOk && nw.ok && r.empty && r.open >= 1 && r.back && r.saved && r.pal, detail: JSON.stringify(r) };
        });
        await step("W2", "lưu DXF 2018 + DWG 2018 ở /cad → NOD DVDRebar (BEAMS) có D1, LinkGroup = handle mới của nhóm DVDR_beam_D1; mở lại DXF / DWG vẫn khớp", async () => {
            await w2();
            const ready = await waitFor("(() => { const N = __dvdrebarBridge.nod; return N && !N.dirty && N.nodes && N.nodes.some(n => n.name === 'BEAMS') ? 1 : 0; })()", 60000);
            if (!ready) return { ok: false, detail: "chưa dựng được mẫu NOD (storeNodes): " + await ev("JSON.stringify({ err: __dvdrebarBridge.nod.err, n: __dvdrebarBridge.nod.nodes })") };
            const r = await ev(`(async () => {
              const chk = () => { const d = DVDCAD.dictionary('DVDRebar') || []; const b = d.find(n => n.name === 'BEAMS'); const txt = b ? b.items.map(i => i[1]).join('') : '';
                const lg = (txt.match(/<LinkGroup>([^<]*)<\\/LinkGroup>/) || [])[1] || null; const g = DVDCAD.groups().find(x => /^DVDR_beam_D1$/i.test(x.name));
                return { keys: d.map(n => n.name), d1: /D1/.test(txt), ph: /DVDRG/.test(txt), lg, gh: g ? g.handle : null, len: txt.length }; };
              const t = __e.dxf(); const a = chk();
              // tệp mong đợi cho part "Đợt 175 W" của DVD Rebar AutoCAD (DVDSELFTEST, DVDRebar_W0DXF) — như DvdWebTest dxf: thực thể / XData của bản vẽ vừa lưu, nhóm, thống kê theo Φ
              const B = __dvdrebarBridge, sd = await B.schedData(), objs = new Map(); for (const e of modelEntities) { const k = e.grp || e; if (!objs.has(k)) objs.set(k, e); }
              let xd = 0; for (const e of objs.values()) if (DVDCAD.xdata.get(e, 'DVDRebar')) xd++;
              const r1 = B.db.members.find(m => m.name === 'D1'), g1 = r1 && r1.loose && DVDCAD.groups().find(x => x.name === r1.loose.group);
              const bx = ((DVDCAD.dictionary('DVDRebar') || []).find(n => n.name === 'BEAMS') || { items: [] }).items.map(i => i[1]).join('');
              const dias = sd.s ? sd.s.byDia : []; const T = String.fromCharCode(9), NL = String.fromCharCode(10);
              window.__w2x = { xml: bx, w0: ['file' + T + 'W0_cad_w2', 'xdata' + T + xd, 'ents' + T + objs.size, 'nod' + T + 'BEAMS' + T + '1',
                'member' + T + 'beam' + T + 'D1' + T + (g1 ? g1.name : '') + T + (g1 ? new Set(DVDCAD.group.members(g1.name).map(e => e.grp || e)).size : 0) + T + (r1.loose.at || [0, 0])[0] + T + (r1.loose.at || [0, 0])[1] + T + 'BEAMDRAW']
                .concat(dias.map(d => 'dia' + T + d.dia + T + d.bars + T + (+d.kg).toFixed(2)), ['kg' + T + dias.reduce((s, d) => s + (+d.kg), 0).toFixed(2)]).join(NL) + NL };
              const u8 = __e.dwg('R2018'); const a2 = chk(); window.__w2s = { t, b: __e.b64(u8) };
              await __e.openDxf(t, 'w2.dxf'); await __e.w(400); const b = chk(); const mb = __w2.mem();
              await __e.openDwg(__e.unb64(window.__w2s.b), 'w2.dwg'); await __e.w(400); const c = chk(); const mc = __w2.mem();
              return { a, a2, b, c, mb, mc }; })()`, 240000);
            saveText("w2_cad.dxf", await getBig("window.__w2s.t")); saveB64("w2_cad.dwg", await getBig("window.__w2s.b"));
            { const w0 = join(FILES, "w0"); mkdirSync(w0, { recursive: true }); writeFileSync(join(w0, "W0_cad_w2.dxf"), await getBig("window.__w2s.t")); writeFileSync(join(w0, "W0_cad_w2.dxf.w0.txt"), await ev("window.__w2x.w0"));
              writeFileSync(join(w0, "W0_cad_w2.dxf.BEAMS.xml"), await getBig("window.__w2x.xml")); }   // AutoCAD: d126\selftest.ps1 -Parts "Đợt 175 W" với DVDRebar_W0DXF=<out>\files\w0
            const good = x => x && x.d1 && !x.ph && !!x.lg && x.lg === x.gh;
            return { ok: good(r.a) && good(r.a2) && good(r.b) && good(r.c) && r.mb.includes("D1") && r.mc.includes("D1"), detail: JSON.stringify(r) };
        });
        // Đợt 176 T: mở bản vẽ có NOD DVDRebar ở trang chủ → tự nạp (không hỏi) vào bảng Dự án (trước: hộp DVDNAPBANVE hỏi một lần)
        await step("W2", "mở DXF chỉ có NOD DVDRebar (không có dữ liệu riêng của add-in) → tự nạp (DVDNAPBANVE, không hỏi) → D1 trong bảng Dự án", async () => {
            await w2();
            await ev("(async () => { const t = window.__w2s.t.replace(/\\x22dvdrebar\\x22\\s*:/g, '\\x22dvdrebaX\\x22:'); window.__w2nod = { n: (window.__w2s.t.match(/\\x22dvdrebar\\x22\\s*:/g) || []).length }; DVDAcad.cancel(true); await __e.openDxf(t, 'w2nod.dxf'); return 1; })()", 120000);
            const dlg = await waitFor("__w2.mem().includes('D1') && !DVDAcad.busy() ? 1 : 0", 60000);
            if (!dlg) return { ok: false, detail: "không tự nạp: " + await ev("JSON.stringify({ mem: __w2.mem(), nod: (DVDCAD.dictionary('DVDRebar') || []).map(n => n.name), dlg: __e.dlgText().slice(0, 200) })") };
            await ev("__e.idle(60000)", 70000);
            const da = await waitFor("[...__w2.da().querySelectorAll('#tree .it:not(.prj)')].some(x => /D1/.test(x.innerText)) ? 1 : 0", 30000);
            const r = await ev("({ mem: __w2.mem(), src: __dvdrebarBridge.db.members.map(m => m.name + (m.src ? ':gốc' : '')) })");
            return { ok: !!da && r.mem.includes("D1"), detail: JSON.stringify(r) };
        });
        // G2 (04/12): đóng bảng Properties → chọn cấu kiện (cây) → mở lại bảng → sửa → Lưu · vẽ lại phải xong (trước: treo "Đang vẽ lại…")
        await step("W2", "G2 bảng Properties đóng → chọn D1 → mở lại → sửa ô số → Lưu · vẽ lại xong (không treo)", async () => {
            await w2();
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.setSelection([]); DVDCAD.propertiesPalette(false); return 1; })()");
            await sleep(400);
            await ev("(() => { const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.click(); return 1; })()");
            await sleep(800);
            await ev("DVDCAD.propertiesPalette(true), 1");
            const card = await waitFor("(() => { const d = __w2.tt(); return d && /D1/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 ? 1 : 0; })()", 20000);
            if (!card) return { ok: false, detail: "bảng Thuộc tính không hiện D1: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 200)") };
            await sleep(500); await B.shot(join(SHOTS, "g2_properties_d1.png"));
            const pick = await ev(`(() => { const d = __w2.tt(); const i = [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox' && !i.disabled && !i.readOnly && /^\\d{3,4}$/.test(i.value))[0];
              if (!i) return null; window.__g2 = { xml: __dvdrebarBridge.db.members.find(m => m.name === 'D1').xml }; const v0 = i.value; __w2.setVal(i, String(+v0 + 50)); return v0; })()`);
            if (!pick) return { ok: false, detail: "không có ô số" };
            const can = await waitFor("__w2.btn(__w2.tt(), /^Lưu/) ? 1 : 0", 15000);
            if (!can) return { ok: false, detail: "nút Lưu không bật: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 300)") };
            await ev("__w2.btn(__w2.tt(), /^Lưu/).click(), 1");
            const done = await waitFor("(() => { const m = __dvdrebarBridge.db.members.find(m => m.name === 'D1'); return m && m.xml !== __g2.xml && !DVDAcad.busy() ? 1 : 0; })()", 30000);
            const diag = await ev("({ pend: __dvdrebarBridge.dk.pend ? __dvdrebarBridge.dk.pend.op : null, core: __dvdrebarBridge.core.pend.size, busy: DVDAcad.busy(), prompt: String(window.__prompt || '').slice(0, 80), tt: __w2.txt('dvdrebar-thuoctinh').replace(/\\s+/g, ' ').slice(0, 120), log: [...document.querySelectorAll('#cmdHist div, .cmd-hist div, #dvdCmdLog div')].slice(-4).map(x => x.textContent.slice(0, 100)) })");
            return { ok: !!done && !diag.pend && !diag.busy, detail: `${pick} → +50 · vẽ lại ${!!done} · ` + JSON.stringify(diag) };
        });
        // G2: gốc lỗi treo — bấm Lưu khi đang có lệnh khác chạy (hộp "sửa thanh", lệnh vẽ dở): DVDCmd.run đưa DVDBANGLUU vào lệnh đó như dòng nhập
        await step("W2", "G2 Lưu · vẽ lại khi đang có lệnh khác chạy (LINE dở) → huỷ lệnh đó, vẽ lại xong", async () => {
            await w2();
            const pick = await ev(`(() => { const d = __w2.tt(); const i = [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox' && !i.disabled && !i.readOnly && /^\\d{3,4}$/.test(i.value))[0];
              if (!i) return null; window.__g2 = { xml: __dvdrebarBridge.db.members.find(m => m.name === 'D1').xml }; const v0 = i.value; __w2.setVal(i, String(+v0 - 50)); return v0; })()`);
            if (!pick) return { ok: false, detail: "không có ô số: " + await ev("__w2.txt('dvdrebar-thuoctinh').slice(0, 200)") };
            const can = await waitFor("__w2.btn(__w2.tt(), /^Lưu/) ? 1 : 0", 15000);
            if (!can) return { ok: false, detail: "nút Lưu không bật" };
            await ev("DVDCmd.run('LINE'), 1"); await sleep(300);
            const busy0 = await ev("DVDAcad.busy()");
            await ev("__w2.btn(__w2.tt(), /^Lưu/).click(), 1");
            const done = await waitFor("(() => { const m = __dvdrebarBridge.db.members.find(m => m.name === 'D1'); return m && m.xml !== __g2.xml && !DVDAcad.busy() ? 1 : 0; })()", 30000);
            const diag = await ev("({ pend: __dvdrebarBridge.dk.pend ? __dvdrebarBridge.dk.pend.op : null, busy: DVDAcad.busy(), tt: __w2.txt('dvdrebar-thuoctinh').replace(/\\s+/g, ' ').slice(0, 120) })");
            return { ok: !!busy0 && !!done && !diag.pend, detail: `LINE đang chạy ${busy0} · ${pick} → −50 · vẽ lại ${!!done} · ` + JSON.stringify(diag) };
        });
        // G2: khung lõi (trang Thuộc tính) tự nạp lại (bản web mới kích hoạt…) → add-in bắt tay lại, lời gọi sau vẫn chạy
        await step("W2", "G2 lõi DVD Rebar nạp lại giữa phiên → add-in bắt tay lại, gọi lõi được", async () => {
            await w2();
            await ev("(() => { __dvdrebarBridge.core.frame.contentWindow.location.reload(); return 1; })()");
            await sleep(500);
            const back = await waitFor("__dvdrebarBridge.core.ready ? 1 : 0", 60000);
            const r = await ev("(async () => { try { const k = await __dvdrebarBridge.call('kinds', {}); return { ok: true, n: (k.kinds || k || []).length }; } catch (e) { return { ok: false, e: e.message }; } })()");
            return { ok: !!back && r.ok, detail: JSON.stringify(r) };
        });
        await step("W2", "giao diện tối / sáng của DVDCAD áp cho trang trong bảng neo (Thuộc tính, Dự án)", async () => {
            await w2();
            const th = () => ev("({ tt: __w2.tt().documentElement.getAttribute('data-theme'), da: __w2.da().documentElement.getAttribute('data-theme'), bg: getComputedStyle(__w2.da().body).backgroundColor })");
            const a = await th(); await ev("document.getElementById('themeBtn').click(), 1"); await sleep(400);
            const b = await th(); await ev("document.getElementById('themeBtn').click(), 1"); await sleep(400);
            const c = await th();
            return { ok: a.tt === "dark" && a.da === "dark" && b.tt === "light" && b.da === "light" && c.tt === "dark" && a.bg !== b.bg, detail: JSON.stringify([a, b, c]) };
        });
        // G3 (05/12): ô nắm theo thông số (thoi cam) trên cấu kiện đang chọn — gối dầm = L trục, đáy nhịp = H; nhấp đúp mở bảng Thuộc tính
        await step("W2", "G3 chọn D1 → ô nắm thoi cam ở gối / đáy nhịp (lõi grips180); kéo gối 2 (gõ 300) → L nhịp 1 +300, một U; kéo đáy nhịp 1 (gõ −100) → H +100", async () => {
            await w2();
            const selD1 = async () => { await ev("(() => { DVDAcad.cancel(true); DVDCAD.setSelection([]); const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.click(); return 1; })()");
                return waitFor("(() => { const g = DVDCAD.grips(); return g.length ? g : null; })()", 30000); };
            const g0 = await selD1();
            if (!g0) return { ok: false, detail: "không có ô nắm: " + await ev("JSON.stringify({ sel: !!__dvdrebarBridge.dk.sel, g3: { key: !!__dvdrebarBridge.g3.key, n: __dvdrebarBridge.g3.list.length, busy: !!__dvdrebarBridge.g3.busy }, m: __dvdrebarBridge.core.methods.includes('grips180') })") };
            await sleep(300); await B.shot(join(SHOTS, "g3_grips.png"));
            const lens = "(() => { const x = __dvdrebarBridge.db.members.find(m => m.name === 'D1').xml; return { L: [...x.matchAll(/<Length>([^<]*)<\\/Length>/g)].map(m => +m[1]), H: [...x.matchAll(/<H>([^<]*)<\\/H>/g)].map(m => +m[1]) }; })()";
            const a = await ev(lens), u0 = await ev("editUndoStack.length");
            const L = await ev("__dvdrebarBridge.g3.list.map(g => ({ id: g.id, x: g.x, y: g.y, dir: g.dir }))");
            const s1 = L.find(g => g.id === "sup:1"); if (!s1) return { ok: false, detail: "không có ô gối 2: " + JSON.stringify(L) };
            // nhấp ô gối 2 → DVDGRIP hỏi điểm mới → gõ 300 (dời 300 theo phương ngang)
            await click(await ev(`__e.scr(${s1.x}, ${s1.y})`));
            const pr = await waitFor("DVDAcad.busy() && /GỐI 2/.test(window.__prompt || '') ? window.__prompt : null", 15000);
            if (!pr) return { ok: false, detail: "nhấp ô nắm không mở DVDGRIP: " + await ev("String(window.__prompt || '')") };
            await ev("DVDCmd.run('300'), 1");
            const ch = await waitFor(`(() => { const m = __dvdrebarBridge.db.members.find(m => m.name === 'D1'); const L = [...m.xml.matchAll(/<Length>([^<]*)<\\/Length>/g)].map(m => +m[1]); return L[0] === ${a.L[0] + 300} && !DVDAcad.busy() ? 1 : 0; })()`, 60000);
            const b = await ev(lens), u1 = await ev("editUndoStack.length");
            const tt = await waitFor(`(() => { const d = __w2.tt(); return d && /D1/.test(d.body.innerText) && !/●/.test(d.body.innerText) ? 1 : 0; })()`, 15000);
            // ô nắm dời theo (lấy lại sau vẽ lại) → ô đáy nhịp 1: nhấp, rồi nhấp điểm thấp hơn 100
            const g1 = await waitFor(`(() => { const L = __dvdrebarBridge.g3.list; const s = L.find(g => g.id === 'sup:1'); return s && Math.abs(s.x - ${s1.x}) > 1 ? L.map(g => ({ id: g.id, x: g.x, y: g.y })) : null; })()`, 30000);
            const h0 = (g1 || []).find(g => g.id === "h:0"); let hOk = false, hDet = "không có ô đáy nhịp 1";
            if (h0) {
                await click(await ev(`__e.scr(${h0.x}, ${h0.y})`));
                const pr2 = await waitFor("DVDAcad.busy() && /ĐÁY NHỊP 1/.test(window.__prompt || '') ? 1 : 0", 15000);
                await ev("DVDCmd.run('-100'), 1");   // gõ số (nhấp chuột thì OSNAP có thể bắt điểm gần — như AutoCAD)
                const hc = await waitFor(`(() => { const x = __dvdrebarBridge.db.members.find(m => m.name === 'D1').xml; const H = [...x.matchAll(/<H>([^<]*)<\\/H>/g)].map(m => +m[1]); return JSON.stringify(H) !== ${JSON.stringify(JSON.stringify(b.H))} && !DVDAcad.busy() ? H : null; })()`, 60000);
                hOk = !!pr2 && !!hc && hc.some((v, i) => Math.abs(v - (b.H[i] || 0) - 100) < 1e-6); hDet = `H ${JSON.stringify(b.H)} → ${JSON.stringify(hc)}`;
            }
            const dup = L.length !== new Set(L.map(g => g.id + "@" + g.x + "," + g.y)).size || L.filter(g => g.id === "sup:1").length !== 1;
            const okL = !dup && !!ch && b.L[0] === a.L[0] + 300 && (a.L.length < 2 || b.L[1] === a.L[1] - 300);
            return { ok: okL && u1 - u0 === 1 && !!tt && !!g1 && hOk, detail: `ô nắm ${L.map(g => g.id).join(",")} · L ${JSON.stringify(a.L)} → ${JSON.stringify(b.L)} · U +${u1 - u0} · Thuộc tính ${!!tt} · ô dời ${!!g1} · ${hDet}` };
        });
        await step("W2", "G3 nhấp đúp nét khung D1 → bảng Thuộc tính (thông số dầm, không hộp thoại); nhấp đúp thanh thép → bảng hiện thanh", async () => {
            await w2();
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.setSelection([]); DVDCAD.propertiesPalette(false); return 1; })()");
            const pt = await ev(`(() => { const B = __dvdrebarBridge, r = B.db.members.find(m => m.name === 'D1'), L = B.looseEnts(r);
              const mid = e => e.type === 'LINE' ? { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 } : null;
              const fr = L.filter(e => !B.barOf(e) && e.type === 'LINE' && Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 300).sort((p, q) => Math.hypot(q.x2 - q.x1, q.y2 - q.y1) - Math.hypot(p.x2 - p.x1, p.y2 - p.y1))[0];
              const bb = L.map(e => entBBox(e)).filter(Boolean); const x0 = Math.min(...bb.map(b => b.x0)), y0 = Math.min(...bb.map(b => b.y0)), x1 = Math.max(...bb.map(b => b.x1)), y1 = Math.max(...bb.map(b => b.y1));
              __e.zoomTo(x0, y0, x1, y1); return fr ? mid(fr) : null; })()`);
            if (!pt) return { ok: false, detail: "không có nét khung" };
            await sleep(300);
            await click(await ev(`__e.scr(${pt.x}, ${pt.y})`), 2);
            const m = await waitFor("(() => { const d = __w2.tt(); return DVDCAD.propertiesPalette() === true && d && /D1/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 && selEnts.size > 0 ? 1 : 0; })()", 20000);
            const dlg1 = await ev("__e.dlgText()");
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.setSelection([]); return 1; })()"); await sleep(300);
            const bp = await ev(`(() => { const B = __dvdrebarBridge, r = B.db.members.find(m => m.name === 'D1'); const b = B.looseEnts(r).find(e => B.barOf(e) === e && (e.type === 'LINE' || (e.type === 'POLYLINE' && (e.vertices || []).length >= 2)));
              if (!b) return null; if (b.type === 'LINE') return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }; const v = b.vertices; return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2 }; })()`);
            let bar = null;
            if (bp) { await click(await ev(`__e.scr(${bp.x}, ${bp.y})`), 2);
                bar = await waitFor("(() => { const d = __w2.tt(); return d && /Thanh/.test(d.body.innerText) && d.querySelector('.pal-form input') ? d.body.innerText.replace(/\\s+/g, ' ').slice(0, 80) : null; })()", 20000); }
            const dlg2 = await ev("__e.dlgText()"); await ev("DVDAcad.cancel(true), 1");
            return { ok: !!m && !dlg1 && !!bar && !dlg2, detail: `khung → thông số ${!!m} (hộp: ${dlg1 ? dlg1.slice(0, 60) : "không"}) · thanh → ${bar} (hộp: ${dlg2 ? dlg2.slice(0, 60) : "không"})` };
        });
        // G5 (05/12): thanh thẻ trên vùng vẽ (DVDCAD.viewBar) — Bản vẽ · Xem trước 2D (layout "Xem trước" của cấu kiện đang chọn, tự dựng lại khi Lưu) · Thống kê thép · Mặt bằng · 3D · Kiểm lỗi
        await step("W2", "G5 thanh thẻ: chọn D1 → Xem trước 2D (layout 'Xem trước', khung nhìn vừa D1) → sửa L nhịp 1 +1000 · Lưu → layout tự dựng lại; Thống kê thép bật / tắt bảng dưới; Bản vẽ về Model; Kiểm lỗi chạy DVDKIEMTRA", async () => {
            await w2();
            const btn = id => `document.querySelector('#acadVB button[data-it=${id}]')`;
            const bar0 = await ev("(() => { const b = DVDCAD.viewBars().find(x => x.id === 'dvdrebar'); return b ? b.items.map(i => i.id + (i.on ? '*' : '') + (i.disabled ? '-' : '')) : null; })()");
            if (!bar0) return { ok: false, detail: "không có thanh thẻ: " + await ev("JSON.stringify(DVDCAD.viewBars ? DVDCAD.viewBars() : 'chưa có API')") };
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.layouts.switchTo(null); DVDCAD.setSelection([]); const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.click(); return 1; })()");
            const en = await waitFor(`(() => { const b = ${btn('prev')}; return b && !b.disabled ? 1 : 0; })()`, 20000);
            await ev(`${btn('prev')}.click(), 1`);
            const lay = await waitFor("DVDCAD.currentLayout() === 'Xem trước' ? JSON.stringify(DVDCAD.layouts.list().find(x => x.name === 'Xem trước').vps[0]) : null", 20000);
            await sleep(400); await B.shot(join(SHOTS, "g5_preview.png"));
            const on1 = await ev(`(() => { const b = ${btn('prev')}; return b ? b.className + ' ' + b.textContent : null; })()`);
            // sửa L nhịp 1 trong bảng Thuộc tính (đang ở layout) → Lưu → khung nhìn dựng lại theo hình mới
            const L0 = await ev("+(__dvdrebarBridge.db.members.find(m => m.name === 'D1').xml.match(/<Length>([^<]*)<\\/Length>/) || [])[1]");
            const k0 = await ev("__dvdrebarBridge.g5.key");
            const set = await ev(`(() => { const d = __w2.tt(); const i = [...d.querySelectorAll('.ps-body input')].find(i => i.type !== 'checkbox' && !i.disabled && (i.value.match(/\\d+/g) || []).includes(String(${L0}))); if (!i) return 0; __w2.setVal(i, i.value.replace(String(${L0}), String(${L0} + 1000))); return 1; })()`);
            const setDiag = set ? '' : await ev("(() => { const d = __w2.tt(); return d ? [...d.querySelectorAll('.ps-body input')].filter(i => i.type !== 'checkbox').slice(0, 12).map(i => i.value).join(' | ') + ' · ' + d.body.innerText.replace(/\\s+/g, ' ').slice(0, 120) : 'không có bảng'; })()");
            let rebuilt = null;
            if (set) { await waitFor("__w2.btn(__w2.tt(), /^Lưu/) ? 1 : 0", 15000); await ev("__w2.btn(__w2.tt(), /^Lưu/).click(), 1");
                rebuilt = await waitFor(`(() => { const G = __dvdrebarBridge.g5; return G.key && G.key !== ${JSON.stringify(k0)} && DVDCAD.currentLayout() === 'Xem trước' && !DVDAcad.busy() ? G.key : null; })()`, 60000); }
            // Thống kê thép bật / tắt
            const tk0 = await ev("!!(DVDCAD.docks().find(x => x.id === 'dvdrebar-thongke') || {}).open");
            const tkIs = open => `(() => { const d = DVDCAD.docks().find(x => x.id === 'dvdrebar-thongke'); const b = ${btn('tk')}; return d && !!d.open === ${open} && b && /on/.test(b.className) === ${open} ? 1 : 0; })()`;
            await ev(`${btn('tk')}.click(), 1`);
            const tkOn = await waitFor(tkIs(!tk0), 10000);
            await ev(`${btn('tk')}.click(), 1`);
            const tkOff = await waitFor(tkIs(tk0), 10000);
            await ev(`${btn('model')}.click(), 1`);
            const model = await waitFor(`DVDCAD.currentLayout() === 'Model' && /on/.test(${btn('model')}.className) ? 1 : 0`, 10000);
            await ev("(() => { window.__g5c = []; DVDCAD.on('commandWillStart', e => __g5c.push(e.command)); return 1; })()");
            await ev(`${btn('kt')}.click(), 1`);
            const kt = await waitFor("__g5c.includes('DVDKIEMTRA') ? 1 : 0", 15000);
            await sleep(800); await ev("(() => { DVDAcad.cancel(true); for (const o of document.querySelectorAll('.overlay')) { const b = [...o.querySelectorAll('button')].find(x => /Đóng|Huỷ|Hủy|OK/i.test(x.textContent)); if (b && o.getClientRects().length) b.click(); } return 1; })()");
            const r = { bar0, prevEnabled: !!en, layout: lay, on1, L0, set: !!set, setDiag, rebuilt: !!rebuilt, tk0, tkOn: !!tkOn, tkOff: !!tkOff, model: !!model, kt: !!kt };
            return { ok: bar0.length === 6 && bar0[0] === "model*" && !!en && !!lay && /on/.test(on1 || "") && !!set && !!rebuilt && !!tkOn && !!tkOff && !!model && !!kt, detail: JSON.stringify(r) };
        });
        // G4 (06/12): vẽ tay theo luật bản AutoCAD trong giao diện bảng neo — xoá thanh / kéo nắm đổi hình / COPY (hình thể hiện) / DVDTHEPTUDO → bảng Thống kê tự tính lại;
        // Lưu ở bảng Thuộc tính (đổi L nhịp 1) → vẽ lại GIỮ sửa tay (thanh đã xoá không sinh lại, hình kéo giữ nguyên, bản chép trỏ thanh mới, thép tự do không đụng tới)
        await step("W2", "G4 vẽ tay trong giao diện bảng neo: ERASE thanh D1 → Thống kê giảm; kéo nắm đầu thanh → đổi hình (editBar); COPY thanh → hình thể hiện, Thống kê không đổi; DVDTHEPTUDO → Thống kê tăng; sửa L nhịp 1 · Lưu → giữ sửa tay (thanh xoá không sinh lại, hình kéo giữ, bản chép trỏ thanh mới)", async () => {
            await w2();
            await ev(`(() => { if (window.__g4) return 1; const B = () => window.__dvdrebarBridge; window.__g4 = {
              kv(e) { const L = (e && DVDCAD.xdata.get(e, 'DVDRebar')) || []; const o = {}; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
              bars(m) { return B().rebarObjs().filter(e => this.kv(e).TYPE === 'REBAR' && (!m || this.kv(e).MEMBER === m)); },
              counted(m) { return this.bars(m).filter(e => +this.kv(e).DETAIL !== 1); },
              h(e) { return B().hOf(e); }, byH(h) { return B().byH(h); },
              sel(list) { selEnts.clear(); for (const e of list) for (const p of (e.grp ? modelEntities.filter(x => x.grp === e.grp) : [e])) selEnts.add(p); },
              async kg() { const s = await B().schedData(); return s && s.s ? +s.s.totalKg || 0 : 0; },
              panel() { const d = __w2.tk(); const t = d && d.getElementById('total'); return t ? t.textContent : null; },
              async idle(ms = 40000) { const t0 = Date.now(); await __e.w(80); while (Date.now() - t0 < ms) { await B().idle(); await __e.w(60); if (!DVDAcad.busy()) { await B().idle(); return true; } } return false; },
              async run(...xs) { for (const x of xs) { DVDCmd.run(x); await __e.w(90); } await __e.idle(30000); return this.idle(); },
              pr() { let h = ''; try { h = DVDAcad.promptHTML ? String(DVDAcad.promptHTML()).replace(/<[^>]+>/g, '') : ''; } catch (_) { } return h + ' ' + (window.__prompt || ''); },
              async feed(re, txt, ms = 60000) { const t0 = Date.now(); while (!(DVDAcad.busy() && new RegExp(re).test(this.pr())) && Date.now() - t0 < ms) await __e.w(60); if (!new RegExp(re).test(this.pr())) return 'không thấy lời nhắc /' + re + '/ (đang: ' + this.pr() + ')'; await __e.w(120); window.__prompt = ''; DVDCmd.run(txt); await __e.w(150); return null; }
            }; return 1; })()`);
            // bảng Thống kê mở, tự tính lại
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.layouts.switchTo(null); DVDCAD.setSelection([]); const d = DVDCAD.docks().find(x => x.id === 'dvdrebar-thongke'); if (!d || !d.open) document.querySelector('#dvdDockSB [data-dock=dvdrebar-thongke]').click(); __dvdrebarBridge.dk.auto = true; return 1; })()");
            const p0 = await waitFor("(() => { const t = __g4.panel(); return t && /kg/.test(t) ? t : null; })()", 60000);
            const kg0 = await ev("__g4.kg()", 60000);
            // panel đổi chữ sau mỗi thao tác (tự tính lại sau lệnh)
            const panelAfter = async prev => waitFor(`(() => { const t = __g4.panel(); return t && t !== ${JSON.stringify(prev)} ? t : null; })()`, 30000);
            // 1. ERASE một thanh thống kê của D1 (không có bản chép) → Thống kê giảm
            const er = await ev(`(async () => { try { const L = __g4.counted('D1').filter(b => !__g4.bars().some(x => +__g4.kv(x).CPYD === 1 && String(__g4.kv(x).SRC || '').toUpperCase() === __g4.h(b)));
              const b = L.find(b => b.type === 'LINE' || (b.type === 'POLYLINE' && (b.vertices || []).length === 2)) || L[0]; if (!b) return null; const h = __g4.h(b), k = __g4.kv(b);
              for (let t = 0; t < 2 && __g4.byH(h); t++) { await __g4.idle(); if (DVDAcad.busy()) { DVDAcad.cancel(true); await __e.w(200); } __g4.sel([b]); await __g4.run('ERASE'); }   /* G7c: bảng Thống kê mở sẵn tự tính lại → chờ rảnh, thử lại một lần */
              return { h, mark: k.MARK, gone: !__g4.byH(h) }; } catch (x) { return { err: String(x && x.stack || x).slice(0, 300) }; } })()`, 60000);
            if (!er || !er.gone) return { ok: false, detail: "ERASE không xoá được thanh: " + JSON.stringify(er) + " · " + JSON.stringify(await ev("(() => { try { const B = __dvdrebarBridge; const m = {}; for (const e of B.rebarObjs()) { const k = __g4.kv(e); const key = k.TYPE + ':' + k.MEMBER + ':' + (+k.DETAIL === 1 ? 'det' : 'cnt') + ':' + e.type; m[key] = (m[key] || 0) + 1; } return { g4: typeof __g4, m }; } catch (x) { return { err: String(x) }; } })()")) };
            const p1 = await panelAfter(p0); const kg1 = await ev("__g4.kg()", 60000);
            // 2. kéo nắm đầu thanh (chuột thật) → editBar{path}
            const g = await ev(`(async () => { const b = __g4.counted('D1').find(b => b.type === 'POLYLINE' && (b.vertices || []).length >= 3); if (!b) return null; window.__g4b = b; const V = b.vertices, v = V[V.length - 1], v0 = V[V.length - 2];
              const L = Math.hypot(v.x - v0.x, v.y - v0.y), d = { x: (v.x - v0.x) / L, y: (v.y - v0.y) / L };
              __e.zoomTo(v.x - 300, v.y - 300, v.x + 300, v.y + 300); await __e.w(80);
              const out = []; for (const f of [0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) { const q = { x: v.x + (v0.x - v.x) * f, y: v.y + (v0.y - v.y) * f }; const s = __e.scr(q.x, q.y), c = document.getElementById('cv').getBoundingClientRect(); if (s.x > c.left + 5 && s.x < c.right - 5 && s.y > c.top + 5 && s.y < c.bottom - 5) out.push(s); }
              return { h: __g4.h(b), end: __e.scr(v.x, v.y), to: __e.scr(v.x + d.x * 150, v.y + d.y * 150), cands: out, pts: JSON.stringify(b.vertices) }; })()`);
            if (!g) return { ok: false, detail: "không có thanh polyline để kéo nắm" };
            let near = null, selH = [];
            for (const c of g.cands) { await ev("selEnts.clear(), draw(), 1"); await sleep(150); await click(c); await sleep(250);
                selH = await ev("[...selEnts].filter(e => __g4.kv(e).TYPE === 'REBAR').map(e => __g4.h(e))"); if (selH.length === 1 && selH[0] === g.h) { near = c; break; } }
            if (!near) return { ok: false, detail: `không nhấp chọn được riêng thanh ${g.h} (lần cuối ${JSON.stringify(selH)})` };
            await sleep(300);
            const { end, to } = g;
            await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x, y: end.y }); await sleep(60); await mouse("mousePressed", end); await sleep(60);
            for (let i = 1; i <= 6; i++) { await B.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: end.x + (to.x - end.x) * i / 6, y: end.y + (to.y - end.y) * i / 6, button: "left", buttons: 1 }); await sleep(40); }
            await mouse("mouseReleased", to); await sleep(300); await ev("__g4.idle()", 40000);
            const sh = await ev(`(() => { const b = __g4.byH(${JSON.stringify(g.h)}); const L = __dvdrebarBridge.ev.last; return { changed: !!b && JSON.stringify(b.vertices) !== ${JSON.stringify(g.pts)}, op: L && L.op, pts: b ? JSON.stringify(b.vertices) : null }; })()`);
            await ev("(() => { selEnts.clear(); draw(); return 1; })()");
            const p2 = sh.changed ? await panelAfter(p1) : null;
            // 3. COPY một thanh thống kê → hình thể hiện (DETAIL, SRC), Thống kê không đổi
            const cp = await ev(`(async () => { const b = __g4.counted('D1').find(x => __g4.h(x) !== ${JSON.stringify(g.h)}); const h = __g4.h(b), old = new Set(__g4.bars()), kgA = await __g4.kg();
              __g4.sel([b]); await __g4.run('COPY', '0,0', '0,-6000', ''); const cl = __g4.bars().filter(e => !old.has(e) && String(__g4.kv(e).SRC || '').toUpperCase() === h);
              return { src: h, n: cl.length, det: cl.map(e => +__g4.kv(e).DETAIL), ch: cl.length ? __g4.h(cl[0]) : null, kgA, kgB: await __g4.kg() }; })()`, 120000);
            // 4. DVDTHEPTUDO (thép tự do chữ L) → Thống kê tăng
            const fb = await ev(`(async () => { const kgA = await __g4.kg(), n0 = __g4.bars().length; DVDCmd.run('DVDTHEPTUDO');
              const e = await __g4.feed('Điểm đầu thanh', '40000,400', 90000) || await __g4.feed('Điểm tiếp theo', '40000,0') || await __g4.feed('Điểm tiếp theo', '43000,0') || await __g4.feed('Điểm tiếp theo', '');
              if (e) return { e }; if (!(await __e.clickOk('Vẽ', 60000))) return { e: 'không thấy nút Vẽ' }; await __e.idle(60000); await __g4.idle();
              const nb = __g4.bars().filter(x => +__g4.kv(x).FREE === 1); const f = nb[nb.length - 1];
              return { n: __g4.bars().length - n0, h: f ? __g4.h(f) : null, kgA, kgB: await __g4.kg() }; })()`, 240000);
            const p4 = fb && !fb.e ? await panelAfter(p2 || p1) : null;
            // 5. sửa L nhịp 1 (+100) ở bảng Thuộc tính → Lưu · vẽ lại → giữ sửa tay
            await ev("(() => { DVDAcad.cancel(true); DVDCAD.setSelection([]); const it = [...__w2.da().querySelectorAll('#tree .it:not(.prj)')].find(x => /D1/.test(x.innerText)); it.click(); return 1; })()");
            await waitFor("(() => { const d = __w2.tt(); return d && /D1/.test(d.body.innerText) && d.querySelectorAll('.ps-card').length > 0 ? 1 : 0; })()", 30000);
            const L0 = await ev("+(__dvdrebarBridge.db.members.find(m => m.name === 'D1').xml.match(/<Length>([^<]*)<\\/Length>/) || [])[1]");
            const x0 = await ev("__dvdrebarBridge.db.members.find(m => m.name === 'D1').xml");
            const set = await ev(`(() => { const d = __w2.tt(); const i = [...d.querySelectorAll('.ps-body input')].find(i => i.type !== 'checkbox' && !i.disabled && (i.value.match(/[0-9]+/g) || []).includes(String(${L0}))); if (!i) return 0; __w2.setVal(i, i.value.replace(String(${L0}), String(${L0} + 100))); return 1; })()`);
            let kp = null;
            if (set) { await waitFor("__w2.btn(__w2.tt(), /^Lưu/) ? 1 : 0", 15000); await ev("__dvdrebarBridge.ev.lastKeep = null, __w2.btn(__w2.tt(), /^Lưu/).click(), 1");
                const done = await waitFor(`(() => { const m = __dvdrebarBridge.db.members.find(m => m.name === 'D1'); return m && m.xml !== ${JSON.stringify(x0)} && !DVDAcad.busy() ? 1 : 0; })()`, 90000);
                await ev("__g4.idle()", 40000);
                kp = await ev(`(() => { const K = __dvdrebarBridge.ev.lastKeep || {}; const cps = __g4.bars().filter(e => +__g4.kv(e).DETAIL === 1 && __g4.byH(${JSON.stringify(cp.ch)}) === e);
                  const c = __g4.byH(${JSON.stringify(cp.ch)}), src = c ? String(__g4.kv(c).SRC || '').toUpperCase() : null;
                  const marks = __g4.counted('D1').map(b => String(__g4.kv(b).MARK));
                  return { done: ${done ? "true" : "false"}, comparable: K.comparable, erased: K.erased | 0, shape: K.shape | 0, kept: K.kept | 0, lost: K.lost | 0, summary: K.summary || null,
                    copyLive: !!c, copySrcOk: !!src && !!__g4.byH(src) && src !== ${JSON.stringify(cp.src)} ? 'thanh mới' : (src === ${JSON.stringify(cp.src)} && __g4.byH(src) ? 'thanh cũ còn' : 'mất nguồn'),
                    free: !!__g4.byH(${JSON.stringify(fb && fb.h)}), erasedBack: marks.filter(m => m === String(${JSON.stringify(er.mark)})).length, nMarks: marks.length }; })()`);
            }
            const p5 = kp ? await panelAfter(p4 || p2 || p1) : null;
            await B.shot(join(SHOTS, "g4_manual.png"));
            const r = { kg0, er, kg1, p1: !!p1, shape: sh, p2: !!p2, copy: cp, free: fb, p4: !!p4, set: !!set, keep: kp, p5: !!p5 };
            const ok = !!p0 && kg1 < kg0 - 0.01 && !!p1 && sh.changed && sh.op === "PATH" && !!p2
                && cp.n === 1 && cp.det[0] === 1 && Math.abs(cp.kgB - cp.kgA) < 0.01
                && !!fb && !fb.e && fb.n >= 1 && !!fb.h && fb.kgB > fb.kgA + 0.01 && !!p4
                && !!kp && kp.done && kp.comparable && kp.erased >= 1 && kp.shape >= 1 && kp.copyLive && kp.copySrcOk !== "mất nguồn" && kp.free && !!p5;
            return { ok, detail: JSON.stringify(r) };
        });
        // G6 (06/12): mở trang — bản dựng có DVD_HOST.lang 'vi' + start 'recent' (build-cad.ps1 -Lang vi -Start recent)
        await step("W2", "G6 mở trang ở 1366×768, trình duyệt tiếng Anh: / → DVDCAD mở thẳng bản vẽ gần nhất (không trang Bắt đầu), giao diện tiếng Việt (DVD_HOST.lang); xoá hết bản vẽ gần đây + dự án web → / mở bản vẽ mới + \"Dự án mới\"; bảng Dự án + Thống kê luôn mở dù lần trước đã đóng (G7b); bảng không tràn màn hình", async () => {
            const ua = await ev("navigator.userAgent");
            await B.send("Network.enable").catch(() => { });
            await B.send("Network.setUserAgentOverride", { userAgent: ua, acceptLanguage: "en-US" });
            await B.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
            const host = await ev("JSON.stringify({ lang: (window.DVD_HOST || {}).lang, start: (window.DVD_HOST || {}).start })");
            const opened = `(() => { const B = window.__dvdrebarBridge; if (location.pathname !== '/cad/' || !window.DVDAcad || !B || !B.g6 || !B.g6.start || !B.core.ready || !(B.dk.peers['dvdrebar-duan'] || {}).ready) return null;
              let nm = ''; try { nm = currentName; } catch (_) { }
              const dk = id => { const d = DVDCAD.docks().find(x => x.id === id); return !!(d && d.open && !d.collapsed); };
              return { docksOpen: dk('dvdrebar-duan') && dk('dvdrebar-thongke'), start: B.g6.start, project: B.g6.project, shown: DVDAcad.startShown(), doc: DVDAcad.hasDoc(), name: nm, lang: DVDI18N.lang, rib: DVDAcad.ribbon.lang, nav: navigator.language, html: document.documentElement.lang,
                tabs: (document.getElementById('acTabs') || {}).innerText || '' }; })()`;
            try {
                // a) còn bản vẽ gần đây (các bước trước) → mở bản mới nhất
                await ev("localStorage.removeItem('dvd:riblang'); for (const id of ['dvdrebar-duan', 'dvdrebar-thongke']) localStorage.setItem('dvd:dock:' + id, JSON.stringify({ w: 270, h: 200, open: false, collapsed: false })); 1");   // G7b: lần trước người dùng đã đóng hai bảng
                const last = await ev("(async () => { const a = (await idbAll()).filter(f => f && f.name).sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0)); return a.length ? a[0].name : null; })()");
                await B.go(CBASE + "/");
                const a = await waitFor(opened, 150000); await sleep(1500);
                // b) không còn gì → bản vẽ mới + "Dự án mới" đi cùng
                await ev("(async () => { for (const f of await idbAll()) await idbDel(f.key); localStorage.removeItem('dvdrebar.web.project.v1'); localStorage.removeItem('dvd:riblang'); return 1; })()");
                await B.go(CBASE + "/");
                const b = await waitFor(opened, 150000);
                const proj = b ? await waitFor(`(() => { ${W2H}; const d = __w2.da(); const t = d && d.getElementById('title'); return t && t.value === 'Dự án mới' ? t.value : null; })()`, 60000) : null;
                await sleep(1200);
                // c) 1366×768: trang không cuộn, mọi bảng nằm trong màn hình, vùng vẽ còn đủ rộng, nội dung bảng Dự án không tràn ngang
                const fit = await ev(`(() => { ${W2H}; const iw = innerWidth, ih = innerHeight, de = document.documentElement, out = [];
                  const R = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
                  const vis = el => el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
                  const box = {};
                  for (const s of ['#cv', '#dvdDockL', '#dvdDockR', '#dvdDockB', '#dvdCmd', '#acadStatus', '.ac-ribbon', '.ac-tabs']) { const el = document.querySelector(s); if (!vis(el)) continue; const r = R(el); box[s] = r; if (r.l < -1 || r.t < -1 || r.r > iw + 1 || r.b > ih + 1) out.push(s); }
                  const dd = __w2.da(), dw = dd && dd.body ? { sw: dd.body.scrollWidth, cw: dd.body.clientWidth } : null;
                  return { iw, ih, sw: de.scrollWidth, sh: de.scrollHeight, out, cv: box['#cv'], L: box['#dvdDockL'], daw: dw }; })()`);
                await B.shot(join(SHOTS, "g6_open_1366.png"));
                const vn = x => !!x && x.lang === "vi" && x.rib === "vi" && x.html === "vi" && /^en/i.test(x.nav) && /[àáảãạăâđêôơưệồ]/i.test(x.tabs);
                const fitOk = fit.sw <= fit.iw + 1 && fit.sh <= fit.ih + 1 && !fit.out.length && !!fit.cv && fit.cv.w >= 500 && fit.cv.h >= 250 && (!fit.daw || fit.daw.sw <= fit.daw.cw + 2);
                const ok = /"vi"/.test(host) && /"recent"/.test(host) && !!a && a.docksOpen && b && b.docksOpen && a.start === "recent" && !a.shown && a.doc && (!last || a.name === last) && vn(a)
                    && !!b && b.start === "new" && b.project === true && !b.shown && b.doc && vn(b) && proj === "Dự án mới" && fitOk;
                return { ok, detail: `DVD_HOST ${host} · gần nhất ${last} → ${JSON.stringify(a && Object.assign({}, a, { tabs: a.tabs.slice(0, 60) }))} · trống → ${JSON.stringify(b && Object.assign({}, b, { tabs: b.tabs.slice(0, 60) }))} · bảng Dự án "${proj}" · 1366×768 ${JSON.stringify(fit)}` };
            } finally {
                await B.send("Network.setUserAgentOverride", { userAgent: ua, acceptLanguage: "vi-VN" }).catch(() => { });
                await B.send("Emulation.setDeviceMetricsOverride", { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false }).catch(() => { });
            }
        });
        // G7c (06/12): thẻ 3D / DVDMOHINH3D mở hộp thoại thật (bài m177 chạy im lặng nên không thấy khung 3D trống khi CSP /cad/ chặn three.js từ CDN)
        await step("W2", "G7c thẻ 3D: DVDMOHINH3D mở hộp thoại → khung 3D có canvas WebGL đủ lớn (three.js nạp được dưới CSP của /cad/), không lỗi CSP", async () => {
            await w2(); await ev("__e.fresh()");
            const n0 = csp().length;
            await ev("(async () => { DVDCmd.run('DVDVEDAM'); return 1; })()");
            if (!await ev("__e.clickOk('Vẽ', 120000)", 130000)) return { ok: false, detail: "không thấy hộp thoại DVDVEDAM: " + await ev("__e.dlgText().slice(0, 200)") };
            await waitFor("DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')", 60000);
            await ev("(async () => { DVDCmd.run('0,0'); await __e.idle(60000); return 1; })()", 70000);
            await ev("(() => { if (window.__dvdrebarM177) window.__dvdrebarM177.state.quiet = false; document.querySelector('[data-vb=\"3d\"], .dvd-vb [data-id=\"3d\"]'); DVDCmd.run('DVDMOHINH3D'); return 1; })()");
            const r = await waitFor(`(() => { const h = document.getElementById('dvdr3d177'); if (!h) return null; const c = h.querySelector('canvas'); const t = h.innerText.trim();
              if (!c && !t) return null; const b = (c || h).getBoundingClientRect(); return { canvas: !!c, w: Math.round(b.width), h: Math.round(b.height), text: t.slice(0, 200) }; })()`, 90000);
            await sleep(1500);
            await B.shot(join(SHOTS, "g7c_3d.png"));
            const v = csp().slice(n0);
            await ev("(() => { const b = [...document.querySelectorAll('.overlay.show button')].find(x => /^Đóng$/.test(x.textContent.trim())); if (b) b.click(); return 1; })()");
            return { ok: !!r && r.canvas && r.w > 400 && r.h > 250 && !v.length, detail: JSON.stringify(r) + " · CSP vi phạm: " + (v.length ? v.join(" | ") : 0) };
        });
        // ---- Đợt 176 T (W3): hai chiều AutoCAD ↔ DVDCAD, vẽ lại giữ sửa tay — --t176 <thư mục T176_acad.dwg của bài tự kiểm AutoCAD "Đợt 176 T"> (tools/e2e/t176.mjs)
        if (arg("--t176")) { const { t176Tests } = await import("./t176.mjs"); await t176Tests({ step, ev, waitFor, sleep, getBig, HELP, W2H, CBASE, login, LIC, FAKE, DIR: resolve(arg("--t176")), DWG, B }); }
        // ---- Đợt 176 G: Thuộc tính DVD Rebar = mục trong bảng Thuộc tính của DVDCAD (DVDCAD.propSection) — --g176 [thư mục ảnh g176_*.png] (tools/e2e/g176.mjs)
        if (process.argv.includes("--g176")) { const gd = arg("--g176"); const { g176Tests } = await import("./g176.mjs"); await g176Tests({ step, ev, waitFor, sleep, HELP, W2H, CBASE, B, SHOTS: gd && !gd.startsWith("--") ? resolve(gd) : SHOTS }); }
    }
    after.push(() => { csrv.closeAllConnections(); csrv.close(); });
}

// ------------------------------------------------------------------ kết quả
const pass = results.filter(r => r.ok).length;
writeFileSync(join(OUT, "e2e.json"), JSON.stringify({ when: new Date().toISOString(), pass, total: results.length, results }, null, 1));
const md = ["| Nhóm | Bài | Kết quả | Thời gian | Chi tiết |", "|---|---|---|---|---|"].concat(results.map(r => `| ${r.group} | ${r.name} | ${r.ok ? "đạt" : "**LỖI**"} | ${(r.ms / 1000).toFixed(1)} s | ${r.detail.replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 300)} |`));
writeFileSync(join(OUT, "e2e.md"), md.join("\n") + "\n");
log(`\n${pass}/${results.length} đạt — ${join(OUT, "e2e.md")}`);
const errs = B.console.filter(m => m.type === "exception" || m.type === "error");
if (errs.length) log(`console: ${errs.length} lỗi (đầu: ${String(errs[0].text).slice(0, 200)})`);
for (const f of after) try { f(); } catch { }
await B.close(); srv.closeAllConnections(); srv.close(); if (wsrv) { wsrv.closeAllConnections(); wsrv.close(); }
process.exit(pass === results.length ? 0 : 1);
