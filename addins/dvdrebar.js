/* Add-in mẫu DVDCAD — cầu nối DVD Rebar (bản web)
   Bước 2 — DVD Rebar thành lệnh của DVDCAD (lõi DVD Rebar chạy ngầm trong một iframe ẩn, trả lời RPC qua postMessage):
   DVDVEDAM / DVDVECOT / DVDVEMONGCOC / DVDVE <loại> : hộp thoại thông số → điểm chèn → khối DVDR_<loại>_<tên> (một lần UNDO)
   DVDSUA      : chọn khối DVD Rebar → sửa thông số đã lưu → vẽ lại tại chỗ (giữ điểm chèn / góc của mọi bản chèn)
   DVDTHONGKE  : thống kê thép mọi cấu kiện có trên bản vẽ → chèn bảng / xuất CSV
   DVDQUANLY   : danh sách cấu kiện của bản vẽ (chọn / đổi tên / chép / xoá)
   Bước 3b:
   DVDNAPBANVE : nạp cấu kiện từ bản vẽ do DVD Rebar bản AutoCAD tạo (NOD › DVDRebar / DVDCAD) vào dữ liệu của bản vẽ, liên kết với hình AutoCAD sẵn có
                 (nhóm DVDDAM_… đọc lúc mở tệp) — DVDSUA trên hình gốc vẽ lại thành khối DVDR_…, DVDTHONGKE tính cả cấu kiện đã nạp.
   U / REDO sau mọi lệnh của add-in trả cả dữ liệu cấu kiện (DVDCAD_DATA › dx › dvdrebar) và định nghĩa khối về như trước.
   Bước 1 (giữ nguyên):
   DVDREBAR    : mở / đóng bảng nổi chứa trang DVD Rebar web (đăng nhập bản quyền ở đây) — chọn cấu kiện, bấm "Chèn vào bản vẽ" trong bảng
   DVDCHEN     : chèn lại hình nhận được lần cuối
   Add-in chỉ là cầu nối + giao diện DVDCAD: không chứa mã DVD Rebar. Dữ liệu cấu kiện (XML của DVD Rebar) lưu trong bản vẽ: DVDCAD_DATA › dx › dvdrebar;
   khối chèn mang XDATA ứng dụng DVDREBAR (loại, tên). Hướng dẫn + định dạng: addins/dvdrebar.md. API add-in: ADDIN-API.md. */

const A = DVDCAD.engine;
const KEY = { url: 'dvdrebar:url', last: 'dvdrebar:last', block: 'dvdrebar:block', box: 'dvdrebar:box', doc: 'dvdrebar:doc::', mode: 'dvdrebar:mode', copyMode: 'dvdrebar:copymode' };
// DVDCAD chạy nhúng trong trang DVD Rebar web (dvd-host.js: DVD_HOST.config.dvdrebar.url, vd '/?nhung=dvdcad' — cùng nguồn, dùng chung tài khoản đã đăng nhập) → địa chỉ đó;
// không thì bản chạy trên máy
const HOST_URL = (() => { try{ const c = window.DVD_HOST && DVD_HOST.config && DVD_HOST.config.dvdrebar; return c && c.url ? new URL(String(c.url), location.href).href : null; }catch(_){ return null; } })();
const DEF_URL = HOST_URL || 'http://localhost:5288/?nhung=dvdcad';
const MAX_ENTS = 200000;
// Ứng dụng XDATA của khối / hình liên kết. Tên ứng dụng (RegApp) của AutoCAD không phân biệt hoa thường: "DVDREBAR" của bước 2 trùng "DVDRebar" của chính
// DVD Rebar bản AutoCAD (bảng APPID ghi hai bản ghi cùng tên khi bản vẽ có cả hai) → bước 3b đổi sang DVDREBARWEB; khối bước 2 (XDATA "DVDREBAR" dạng loại, tên…)
// được đổi tên ứng dụng khi mở bản vẽ (APP_V1).
const APP = 'DVDREBARWEB', APP_V1 = 'DVDREBAR', STORE_V = 1, PROTO = 1, SRC_TAG = 'SRC';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = (k, d) => { try{ const v = localStorage.getItem(k); return v == null ? d : v; }catch(_){ return d; } };
const put = (k, v) => { try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; }catch(_){ return false; } };
const ME = () => (typeof modelEntities !== 'undefined' ? modelEntities : []);
const docName = () => (typeof currentName === 'string' && currentName) || '';
const say = m => { try{ DVDCAD.toast(m); }catch(_){} };

// nạp lại add-in (APPLOAD lần nữa): gỡ bảng / khung lõi / bộ nghe của lần nạp trước
if(window.__dvdrebarBridge){ try{ window.__dvdrebarBridge.dispose(); }catch(_){} }

const S = { panel: null, frame: null, origin: null, ready: false, timer: null, tries: 0, last: null, status: null };
try{ const t = get(KEY.last, null); if(t) S.last = JSON.parse(t); }catch(_){}

function urlOf(){ return get(KEY.url, DEF_URL); }
function originOf(u){ try{ const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.origin : null; }catch(_){ return null; } }
function apiUrlOf(){ try{ const x = new URL(urlOf(), location.href); x.searchParams.set('nhung', 'api'); x.hash = ''; return x.toString(); }catch(_){ return null; } }
function useBlock(){ return get(KEY.block, '1') !== '0'; }
function setStatus(t, bad){ if(S.status){ S.status.textContent = t; S.status.style.color = bad ? '#ff8080' : '#9aa4b2'; } }

/* ======================================================================= bảng nổi (bước 1) */
function openPanel(){
  if(S.panel){ S.panel.style.display = ''; return; }
  const u = urlOf(), o = originOf(u);
  if(!o){ DVDCAD.alert('Địa chỉ DVD Rebar không hợp lệ: ' + u + '\nĐặt lại bằng nút ⚙ trên bảng hoặc lệnh DVDREBAR › Địa chỉ.'); return; }
  let box = null; try{ box = JSON.parse(get(KEY.box, 'null')); }catch(_){}
  const W = Math.min(window.innerWidth - 16, box && box.w > 300 ? box.w : 470), H = Math.min(window.innerHeight - 100, box && box.h > 300 ? box.h : window.innerHeight - 200);
  const p = document.createElement('div');
  p.id = 'dvdrebar-panel';
  p.style.cssText = 'position:fixed;z-index:9000;display:flex;flex-direction:column;background:#1b2230;color:#dfe5ee;border:1px solid #3a4658;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.45);overflow:hidden;resize:both;min-width:320px;min-height:280px;font:12px system-ui,sans-serif;'
    + 'width:' + W + 'px;height:' + H + 'px;left:' + (box && box.x >= 0 ? Math.min(box.x, window.innerWidth - 120) : window.innerWidth - W - 8) + 'px;top:' + (box && box.y >= 0 ? Math.min(box.y, window.innerHeight - 60) : 140) + 'px';
  p.innerHTML = '<div data-h style="display:flex;align-items:center;gap:6px;padding:4px 6px;background:#232c3b;cursor:move;user-select:none">'
    + '<b style="flex:none">DVD Rebar</b><span data-st style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#9aa4b2">Đang mở…</span>'
    + '<button type="button" data-b="again" title="Chèn lại hình nhận lần cuối (DVDCHEN)" style="padding:0 6px">Chèn lại</button>'
    + '<button type="button" data-b="reload" title="Tải lại trang" style="padding:0 6px">⟳</button>'
    + '<button type="button" data-b="cfg" title="Địa chỉ / cách chèn" style="padding:0 6px">⚙</button>'
    + '<button type="button" data-b="close" title="Đóng (DVDREBAR để mở lại)" style="padding:0 6px">✕</button></div>';
  const f = document.createElement('iframe');
  f.src = u; f.title = 'DVD Rebar';
  f.setAttribute('referrerpolicy', 'no-referrer');
  f.style.cssText = 'flex:1;width:100%;border:0;background:#fff';
  p.appendChild(f); document.body.appendChild(p);
  S.panel = p; S.frame = f; S.origin = o; S.ready = false; S.status = p.querySelector('[data-st]');
  f.addEventListener('load', () => { S.ready = false; hello(); });
  p.querySelector('[data-b="close"]').onclick = () => { p.style.display = 'none'; CORE.stale = true; };   // có thể vừa đăng nhập trong bảng: lõi ngầm đọc lại tài khoản ở lệnh sau
  p.querySelector('[data-b="reload"]').onclick = () => { S.ready = false; setStatus('Đang tải lại…'); f.src = urlOf(); };
  p.querySelector('[data-b="cfg"]').onclick = () => settings();
  p.querySelector('[data-b="again"]').onclick = () => insertLast();
  // kéo thanh tiêu đề để dời; nhớ vị trí / cỡ
  const h = p.querySelector('[data-h]');
  h.addEventListener('pointerdown', ev => { if(ev.target.closest('button')) return; const sx = ev.clientX, sy = ev.clientY, r = p.getBoundingClientRect(); f.style.pointerEvents = 'none'; h.setPointerCapture(ev.pointerId);
    const mv = e2 => { p.style.left = Math.max(0, Math.min(window.innerWidth - 80, r.left + e2.clientX - sx)) + 'px'; p.style.top = Math.max(0, Math.min(window.innerHeight - 30, r.top + e2.clientY - sy)) + 'px'; };
    const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); f.style.pointerEvents = ''; remember(); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); });
  try{ new ResizeObserver(() => remember()).observe(p); }catch(_){}
}
function remember(){ if(!S.panel || S.panel.style.display === 'none') return; const r = S.panel.getBoundingClientRect(); put(KEY.box, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) })); }
function closePanel(){ if(S.timer){ clearInterval(S.timer); S.timer = null; } if(S.panel){ S.panel.remove(); } S.panel = S.frame = S.status = null; S.ready = false; }

// bắt tay: gửi dvdcad.hello (đích = nguồn của địa chỉ đã cấu hình, không bao giờ "*") tới khi trang trả dvdrebar.ready
function hello(){
  if(S.timer) clearInterval(S.timer); S.tries = 0; setStatus('Đang kết nối…');
  const send = () => { if(!S.frame || S.ready) { clearInterval(S.timer); S.timer = null; return; } if(++S.tries > 90){ clearInterval(S.timer); S.timer = null; setStatus('Không kết nối được ' + S.origin + ' (trang chưa chạy hoặc không hỗ trợ ?nhung=dvdcad).', true); return; }
    try{ S.frame.contentWindow.postMessage({ type: 'dvdcad.hello', v: 1, app: 'DVDCAD', version: String(DVDCAD.version || '') }, S.origin); }catch(_){} };
  send(); S.timer = setInterval(send, 700);
}

function onMessage(e){
  if(CORE.frame && e.source === CORE.frame.contentWindow){ if(e.origin === CORE.origin){ const d = e.data; if(d && d.type === 'dvdrebar.bang') onBang(DK.ids.tt, d); else onCoreMessage(d); } return; }   // lõi ngầm (W2: cũng là bảng Thuộc tính)
  if(e.data && e.data.type === 'dvdrebar.bang'){ const id = dockOfSource(e.source); if(id){ if(e.origin === DK.origin) onBang(id, e.data); return; } }   // W2: bảng neo tĩnh (Dự án, Thống kê)
  if(!S.frame || e.source !== S.frame.contentWindow || e.origin !== S.origin) return;   // chỉ nhận từ đúng khung, đúng nguồn đã cấu hình
  const d = e.data; if(!d || typeof d !== 'object' || typeof d.type !== 'string') return;
  if(d.type === 'dvdrebar.ready'){ if(!S.ready){ S.ready = true; setStatus('Đã kết nối ' + S.origin); } return; }
  if(d.type === 'dvdrebar.denied'){ const m = String(d.message || 'DVD Rebar từ chối chèn.').slice(0, 600); setStatus(m, true); DVDCAD.log('DVD Rebar: ' + m); DVDCAD.toast(m); return; }
  if(d.type === 'dvdrebar.insert'){
    const err = check(d); if(err){ DVDCAD.log('DVD Rebar: gói chèn không hợp lệ — ' + err); setStatus('Gói không hợp lệ: ' + err, true); return; }
    S.last = d; if(!put(KEY.last, JSON.stringify(d))) put(KEY.last, null);
    setStatus('Nhận ' + (d.name || '?') + ': ' + d.ents.length + ' đối tượng — chỉ điểm chèn trong bản vẽ');
    insertLast();
  }
}
window.addEventListener('message', onMessage);

/* ======================================================================= lõi chạy ngầm (bước 2): iframe ẩn ?nhung=api + RPC */
const CORE = { frame: null, origin: null, url: null, ready: false, stale: false, loading: null, timer: null, seq: 0, pend: new Map(), proto: 0, methods: [], kinds: null };
const CORE_LOAD_MS = 120000, CORE_AFTER_LOAD_MS = 40000, CALL_MS = 60000;
class CoreError extends Error { constructor(code, message){ super(message); this.code = code; } }

function onCoreMessage(d){
  if(!d || typeof d !== 'object' || typeof d.type !== 'string' || d.v !== 1) return;
  if(d.type === 'dvdrebar.ready' && d.api){
    if(!CORE.ready){ CORE.ready = true; CORE.proto = d.proto | 0; CORE.methods = Array.isArray(d.methods) ? d.methods : []; if(CORE.timer){ clearInterval(CORE.timer); CORE.timer = null; } if(CORE._res) CORE._res(); }
    return; }
  if(d.type === 'dvdrebar.rpc.result'){ const p = CORE.pend.get(String(d.id)); if(!p) return; CORE.pend.delete(String(d.id)); clearTimeout(p.t);
    if(d.ok) p.res(d.result); else p.rej(new CoreError((d.error && d.error.code) || 'error', String((d.error && d.error.message) || 'Lỗi không rõ.').slice(0, 2000))); }
}
function dropCore(){ if(CORE.timer){ clearInterval(CORE.timer); CORE.timer = null; } for(const p of CORE.pend.values()){ clearTimeout(p.t); p.rej(new CoreError('reset', 'Lõi DVD Rebar đã nạp lại.')); } CORE.pend.clear();
  if(CORE.frame && !CORE.dock) CORE.frame.remove(); CORE.frame = null; CORE.dock = false; CORE.ready = false; CORE.loading = null; CORE.kinds = null; CORE.stale = false; }   // W2: lõi là bảng neo Thuộc tính → giữ khung (bảng của DVDCAD)
// chờ một lời hứa, Esc = huỷ (lệnh không treo khi lõi chậm / mất mạng)
function escable(pr){ return new Promise((res, rej) => { const k = ev => { if(ev.key === 'Escape'){ cleanup(); rej(new CoreError('cancel', '*Huỷ*')); } }; const cleanup = () => window.removeEventListener('keydown', k, true);
  window.addEventListener('keydown', k, true); pr.then(v => { cleanup(); res(v); }, e => { cleanup(); rej(e); }); }); }
// W2: bảng neo bật → lõi là trang Thuộc tính (?nhung=bang) trong bảng neo bên phải; không thì iframe ẩn ?nhung=api như trước
// G176: DVDCAD có mục Properties của add-in (DVDCAD.propSection) → lõi là trang Thuộc tính trong mục "DVD Rebar" của bảng Properties (&muc=1); DVDCAD cũ: bảng neo phải như W2
function coreUrl(){ return docksOn() ? (hasSec() ? secUrl() : bangUrl('bang')) : apiUrlOf(); }
function core(){
  if(CORE.stale || (CORE.frame && CORE.url !== coreUrl())) dropCore();
  if(CORE.ready) return Promise.resolve();
  if(CORE.loading) return CORE.loading;
  const u = coreUrl(), o = u && originOf(u);
  if(!o) return Promise.reject(new CoreError('config', 'Địa chỉ DVD Rebar không hợp lệ: ' + urlOf() + ' (DVDREBAR › Địa chỉ).'));
  CORE.loading = new Promise((res, rej) => {
    let f;
    if(docksOn()){ f = ensureDocks(); CORE.dock = true; }
    if(!f){ f = document.createElement('iframe'); f.src = u; f.title = 'DVD Rebar (lõi)'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.setAttribute('referrerpolicy', 'no-referrer');
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:10px;height:10px;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(f); CORE.dock = false; }
    CORE.frame = f; CORE.origin = o; CORE.url = u; CORE.ready = false;
    const t0 = Date.now(); let loadedAt = 0, told = false;
    CORE._res = () => { CORE._res = null; CORE.loading = null; res(); };
    const send = () => { if(CORE.ready || CORE.frame !== f){ clearInterval(CORE.timer); CORE.timer = null; return; }
      const now = Date.now();
      if(!told && now - t0 > 2000){ told = true; DVDCAD.log('DVD Rebar: đang nạp lõi từ ' + o + '… (lần đầu có thể mất vài chục giây; Esc để huỷ)'); }
      // trang lỗi (máy chủ không chạy / mất mạng) vẫn báo "load" — sau khi tải xong mà lõi không trả lời trong CORE_AFTER_LOAD_MS thì thôi chờ
      if(now - t0 > CORE_LOAD_MS || (loadedAt && now - loadedAt > CORE_AFTER_LOAD_MS)){ clearInterval(CORE.timer); CORE.timer = null; const fr = CORE.frame; CORE.loading = null; CORE._res = null; if(fr === f){ if(!CORE.dock) f.remove(); CORE.frame = null; }
        rej(new CoreError('offline', 'Không nạp được lõi DVD Rebar từ ' + o + ' sau ' + Math.round((now - t0) / 1000) + ' s (mất mạng, máy chủ chưa chạy, hoặc trang chưa hỗ trợ ?nhung=api). Kiểm địa chỉ: DVDREBAR › Địa chỉ.')); return; }
      try{ f.contentWindow.postMessage({ type: 'dvdcad.hello', v: 1, app: 'DVDCAD', version: String(DVDCAD.version || ''), api: true }, o); }catch(_){} };
    // G2: khung lõi tự nạp lại sau khi đã bắt tay (bản web mới kích hoạt, trang tự tải lại…) → lõi mới chưa biết nguồn cha, lời gọi đang chờ / gọi sau đều treo
    // tới hết hạn → bỏ lõi cũ (huỷ lời gọi đang chờ) rồi bắt tay lại với chính khung đó
    // (một bộ nghe cho mỗi khung — khung bảng neo dùng lại qua nhiều lần core(): CORE.onLoad trỏ tới lần nạp hiện hành)
    CORE.onLoad = () => { loadedAt = Date.now(); if(CORE.ready){ dropCore();
        core().then(() => { if(!CORE.dock) return; try{ bangPost(DK.ids.tt, { op: 'theme', theme: theme() }); pushSelection([...selEnts]); }catch(_){} }).catch(() => {}); return; } send(); };
    if(!f.__dvdCoreLoad){ f.__dvdCoreLoad = true; f.addEventListener('load', () => { if(CORE.frame === f && CORE.onLoad) CORE.onLoad(); }); }
    CORE.timer = setInterval(send, 500);
  });
  return CORE.loading;
}
async function call(method, params, ms){
  // stale: vừa đăng nhập / bị chặn → nạp lại lõi để đọc tài khoản
  if(!CORE.ready || CORE.stale || (CORE.frame && CORE.url !== coreUrl())){ const t = Date.now(); await escable(core()); if(Date.now() - t > 1500) DVDCAD.log('DVD Rebar: đã nạp lõi (' + ((Date.now() - t) / 1000).toFixed(1) + ' s).'); }
  if(method === 'render' && (!params || params.v == null)) params = Object.assign({ v: CORE.proto >= 2 ? 3 : PACKET_V }, params || {});   // vòng 6: gói v2 (lõi cũ bỏ qua → v1); X3: v3 khi lõi proto 2
  if(CORE.methods.length && !CORE.methods.includes(method)) throw new CoreError('bad', 'Lõi DVD Rebar không có lệnh ' + method + ' (giao thức ' + CORE.proto + ').');
  const id = 'r' + (++CORE.seq).toString(36);
  const pr = new Promise((res, rej) => { const t = setTimeout(() => { CORE.pend.delete(id); rej(new CoreError('timeout', 'Lõi DVD Rebar không trả lời ' + method + ' sau ' + Math.round((ms || CALL_MS) / 1000) + ' s.')); }, ms || CALL_MS);
    CORE.pend.set(id, { res, rej, t });
    try{ CORE.frame.contentWindow.postMessage({ type: 'dvdrebar.rpc', v: 1, id, method, params: params || {} }, CORE.origin); }catch(err){ clearTimeout(t); CORE.pend.delete(id); rej(new CoreError('offline', 'Không gửi được tới lõi DVD Rebar: ' + err.message)); } });
  try{ return await escable(pr); }
  catch(err){ if(err && err.code === 'denied' && !CORE.dock) CORE.stale = true; throw err; }   // W2: lõi trong bảng neo đọc tài khoản ngay khi đăng nhập trong bảng — không cần nạp lại   // bị chặn: lệnh sau nạp lại lõi để đọc tài khoản vừa đăng nhập trong bảng
}
// G7: không nhớ danh sách rỗng (lõi chưa sẵn sàng hẳn trả rỗng → trước đây kẹt rỗng tới khi nạp lại lõi); lần đầu có danh sách → gửi lại cây bảng Dự án
async function kinds(){ if(CORE.kinds && CORE.kinds.length && CORE.ready) return CORE.kinds; const had = !!(CORE.kinds && CORE.kinds.length); const k = await call('kinds'); CORE.kinds = Array.isArray(k) ? k : [];
  if(!had && CORE.kinds.length) setTimeout(() => { try{ pushMembers(); }catch(_){} }, 0); return CORE.kinds; }
// lỗi lõi → câu cho người dùng (dòng lệnh + thông báo); huỷ bằng Esc thì im
function report(C, err, what){
  if(!err) return; if(err.code === 'cancel' || err.cancel){ C.log('*Huỷ*'); return; }
  const m = (what ? what + ': ' : '') + (err.message || String(err));
  C.log('DVD Rebar: ' + m);
  if(err.code === 'denied') C.log('DVD Rebar: đăng nhập tài khoản có bản quyền trong bảng DVDREBAR (chữ "Đăng nhập" trên bảng), rồi chạy lại lệnh.');
  say(m.slice(0, 300));
}

/* ======================================================================= dữ liệu theo bản vẽ (DVDCAD_DATA › dx › dvdrebar) */
// { v: 1, members: [{ kind, catalog, name, xml, block, base: [x, y], mod }], sched: n }
const DB = { members: [], sched: 0 };
const mkey = (kind, name) => String(kind || '').toLowerCase() + '|' + String(name || '').trim().toUpperCase();
const findRec = (kind, name) => DB.members.find(r => mkey(r.kind, r.name) === mkey(kind, name)) || null;
function dbGet(){ return DB.members.length || DB.sched ? { v: STORE_V, members: DB.members.map(r => Object.assign({}, r)), sched: DB.sched } : null; }
function dbReset(){ DB.members = []; DB.sched = 0; }
function dbApply(v){ dbReset(); if(!v || typeof v !== 'object') return; DB.sched = v.sched | 0;
  for(const r of Array.isArray(v.members) ? v.members : []){ if(!r || typeof r.kind !== 'string' || typeof r.name !== 'string' || typeof r.xml !== 'string') continue; if(findRec(r.kind, r.name)) continue;
    const m = { kind: r.kind, catalog: String(r.catalog || r.kind), name: r.name, xml: r.xml, block: String(r.block || blockNameFor(r.kind, r.name)), base: Array.isArray(r.base) && r.base.length === 2 ? [+r.base[0] || 0, +r.base[1] || 0] : null, mod: r.mod || null };
    if(r.loose && typeof r.loose === 'object') m.loose = r.loose;   // X3: cấu kiện chèn rời (nhóm + độ dời)
    if(r.src && typeof r.src === 'object') m.src = r.src;   // bước 3b: cấu kiện nạp từ bản vẽ DVD Rebar AutoCAD (liên kết hình gốc)
    DB.members.push(m); } }
function dbSaveLocal(){ const v = dbGet(); if(!put(KEY.doc + docName(), v ? JSON.stringify(v) : null) && v) DVDCAD.log('DVD Rebar: không lưu được bản sao dữ liệu cấu kiện vào trình duyệt (vẫn lưu khi Save bản vẽ).'); }
function dbLocal(){ try{ const t = get(KEY.doc + docName(), null); if(t) dbApply(JSON.parse(t)); }catch(_){} }
function dbChanged(){ dbSaveLocal(); try{ bbDirty = true; }catch(_){} try{ if(typeof setDirty === 'function') setDirty(true); }catch(_){} try{ if(DK.on) onDrawingChanged(); }catch(_){} try{ nodSoon(); }catch(_){} }   // W2: bảng neo Dự án / Thống kê + mẫu NOD DVDRebar theo dữ liệu cấu kiện
A.docExt = A.docExt || {};
A.docExt.dvdrebar = { get: dbGet, reset: dbReset, apply: v => { dbApply(v); dbSaveLocal(); }, local: dbLocal };
// mở bản vẽ: đọc dx.dvdrebar từ DVDCAD_DATA của tệp (window._dvdXData — DXF và DWG) trước các mô-đun khác; bản vẽ mới / khác tên: bản sao trong trình duyệt
/* ---- hoàn tác dữ liệu (bước 3b): U / REDO trả cả DB (dx.dvdrebar) + định nghĩa khối DVDR_… + XDATA liên kết đã gắn. Mỗi lệnh mở dataTx() TRƯỚC khi sửa,
   end() SAU A.commit: bản trước / sau gắn vào bước UNDO hình vừa ghi ({ op: 'multi', steps: [hình, { op: 'fn' }] }); lệnh chỉ đổi dữ liệu: một bước 'fn' riêng. */
const undoTop = () => (typeof editUndoStack !== 'undefined' && editUndoStack.length ? editUndoStack[editUndoStack.length - 1] : null);
const jclone = v => v == null ? v : JSON.parse(JSON.stringify(v));
function dataSnap(names){ const defs = window._dvdBlocks || {}, d = {}; for(const n of names) d[n] = defs[n] ? jclone(defs[n]) : null; return { db: JSON.stringify({ members: DB.members, sched: DB.sched }), defs: d }; }
function dataRestore(s){ const o = JSON.parse(s.db); DB.members = Array.isArray(o.members) ? o.members : []; DB.sched = o.sched | 0;
  const defs = window._dvdBlocks || (window._dvdBlocks = {}); for(const [n, d] of Object.entries(s.defs)){ if(d) defs[n] = jclone(d); else delete defs[n]; }
  dbChanged(); }
function dataTx(blocks){
  const names = new Set((blocks || []).filter(Boolean)), before = dataSnap([...names]), top = undoTop(), undos = [], redos = [];
  return {
    block(n){ if(n && !names.has(n)){ names.add(n); const defs = window._dvdBlocks || {}; before.defs[n] = defs[n] ? jclone(defs[n]) : null; } },   // gọi trước khi định nghĩa lại khối n
    onUndo(f){ undos.push(f); }, onRedo(f){ redos.push(f); },
    end(){ const after = dataSnap([...names]);
      const fn = { op: 'fn', undo: () => { for(const f of undos.slice().reverse()) f(); dataRestore(before); }, redo: () => { for(const f of redos) f(); dataRestore(after); } };
      const t = undoTop();
      if(t && t !== top){ editUndoStack.pop(); editUndoStack.push({ op: 'multi', steps: [t, fn] }); try{ updateUndoRedoBtns(); }catch(_){} }
      else if(typeof pushUndo === 'function') pushUndo(fn);
      dbChanged(); } };
}
window.__dvdrebarLoad = function(){ let fileV, fromFile = false;
  try{ const d = window._dvdXData; if(typeof d === 'string' && d){ const o = JSON.parse(d); fromFile = true; fileV = o && o.dx && typeof o.dx === 'object' ? o.dx.dvdrebar : undefined; } }catch(_){}
  const nm = docName();
  if(fromFile){ dbReset(); if(fileV != null){ dbApply(fileV); dbSaveLocal(); } else dbLocal(); }
  else if(nm !== window.__dvdrebarDoc){ dbReset(); dbLocal(); }
  window.__dvdrebarDoc = nm; migrateV1(); };
// khối bước 2 (XDATA ứng dụng "DVDREBAR" đúng chữ hoa, dạng [loại, tên, 1070]) → ứng dụng DVDREBARWEB (xem APP)
function migrateV1(){ let n = 0; const done = new Map();
  for(const e of ME()){ for(const k of ['bxd', 'xd']){ const L = e && e[k]; if(!Array.isArray(L)) continue; const i = L.findIndex(x => x[0] === APP_V1); if(i < 0) continue;
    const s = (L[i][1] || []).filter(v => v && v[0] === 1000); if(!s.length || s[0][1] === 'TYPE' || L.some(x => String(x[0]).toUpperCase() === APP)) continue;
    let nl = done.get(L); if(!nl){ nl = L.slice(); nl[i] = [APP, L[i][1]]; done.set(L, nl); n++; } e[k] = nl; } }
  if(n) DVDCAD.log('DVD Rebar: ' + n + ' khối bước 2 — XDATA "' + APP_V1 + '" đổi thành "' + APP + '" (lưu bản vẽ để ghi lại).');
  return n; }
if(!A.__dvdrOnLoad){ A.__dvdrOnLoad = true; A.onLoad = (prev => function(){ try{ if(window.__dvdrebarLoad) window.__dvdrebarLoad(); }catch(err){ console.warn('dvdrebar', err); } if(prev) return prev.apply(this, arguments); })(A.onLoad); }
window.__dvdrebarDoc = docName(); dbLocal(); try{ migrateV1(); }catch(_){}

/* ======================================================================= khối DVD Rebar trên bản vẽ */
const BAD_NAME = /[<>\/\\":;?*|=,`\s]+/g;
const blockNameFor = (kind, name) => 'DVDR_' + String(kind || 'ck').replace(BAD_NAME, '_') + '_' + (String(name || 'CK').trim().replace(BAD_NAME, '_').slice(0, 80) || 'CK');
const baseBlock = n => String(n || '').replace(/\$\d+$/, '');   // DXF ghi biến thể khác hình là TÊN$1
// XDATA của một ứng dụng trên đối tượng: của chính đối tượng (e.xd) rồi của khối chèn chứa nó (e.bxd)
function xdApp(e, app){ const k = String(app).toUpperCase(); for(const L of [e && e.xd, e && e.bxd]){ const a = Array.isArray(L) ? L.find(x => String(x[0]).toUpperCase() === k) : null; if(a) return a[1]; } return null; }
const xdOf = e => xdApp(e, APP);
const strsOf = L => (Array.isArray(L) ? L : []).filter(i => i && i[0] === 1000).map(i => String(i[1]));
/**
 * Cấu kiện của một đối tượng → { r, src } hoặc null. src = true: hình AutoCAD gốc đã nạp (DVDNAPBANVE) — XDATA DVDREBARWEB [loại, tên, 1070, "SRC"], hoặc thuộc
 * nhóm AutoCAD (e.agrp, đọc lúc mở DWG / DXF) của cấu kiện; src = false: khối DVDR_… (XDATA [loại, tên, 1070], không có thì theo tên khối).
 */
function hitOf(e){
  if(!e) return null;
  const s = strsOf(xdOf(e)); if(s.length >= 2){ const r = findRec(s[0], s[1]); if(r) return { r, src: s[2] === SRC_TAG }; }
  if(Array.isArray(e.agrp)) for(const g of e.agrp){ const r = DB.members.find(m => m.loose && m.loose.group === g); if(r) return { r, src: false, loose: true }; }
  if(Array.isArray(e.agrp)) for(const g of e.agrp){ const r = DB.members.find(m => m.src && m.src.group === g); if(r) return { r, src: true }; }
  const bn = baseBlock((e.bm && e.bm.name) || e.blk).toUpperCase(); if(!bn.startsWith('DVDR_')) return null;
  const r = DB.members.find(x => String(x.block).toUpperCase() === bn); return r ? { r, src: false } : null;
}
function recOfEnt(e){ const h = hitOf(e); return h ? h.r : null; }
// hình AutoCAD gốc (đã nạp) của cấu kiện: đối tượng mang dấu SRC của nó, hoặc thuộc nhóm AutoCAD ghi trong r.src.group
function srcEnts(r){ const out = []; if(!r) return out; const k = mkey(r.kind, r.name), g = r.src && r.src.group;
  for(const e of ME()){ if(!e) continue; const s = strsOf(xdOf(e)); if(s.length >= 3 && s[2] === SRC_TAG){ if(mkey(s[0], s[1]) === k) out.push(e); continue; }
    if(g && Array.isArray(e.agrp) && e.agrp.includes(g)) out.push(e); }
  return out; }
// gắn dấu liên kết (XDATA DVDREBARWEB [loại, tên, 1070, "SRC"]) lên hình gốc — bền qua lưu / mở lại (nhóm AutoCAD thì DVDCAD không ghi lại). Hoàn tác theo tx.
function stampSrc(ents, r, tx){
  const mk = [APP, [[1000, r.kind], [1000, r.name], [1070, STORE_V], [1000, SRC_TAG]]], isApp = a => String(a).toUpperCase() === APP;
  const byGrp = new Map(), old = [], neu = [];
  for(const e of ents){ const k = e.grp && (e.bm || e.blk) ? 'bxd' : 'xd';   // thành phần khối chèn / kích thước: XDATA của khối (ghi vào INSERT / DIMENSION khi lưu)
    let nv; if(k === 'bxd'){ nv = byGrp.get(e.grp); if(!nv){ nv = (e.bxd || []).filter(x => !isApp(x[0])).concat([mk]); byGrp.set(e.grp, nv); } } else nv = (e.xd || []).filter(x => !isApp(x[0])).concat([mk]);
    old.push([e, k, e[k]]); neu.push([e, k, nv]); e[k] = nv; }
  if(tx){ tx.onUndo(() => { for(const [e, k, v] of old){ if(v) e[k] = v; else delete e[k]; } }); tx.onRedo(() => { for(const [e, k, v] of neu) e[k] = v; }); }
  return ents.length; }
// các bản chèn (nhóm) của khối: Map grp → đối tượng
function insertsOf(block){ const bn = String(block).toUpperCase(), m = new Map();
  for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; if(baseBlock(e.bm.name).toUpperCase() !== bn) continue; let a = m.get(e.grp); if(!a){ a = []; m.set(e.grp, a); } a.push(e); }
  return m; }
const xdFor = r => [[APP, [[1000, r.kind], [1000, r.name], [1070, STORE_V]]]];
try{ if(A.regApps && window.DVDLisp && DVDLisp.evalToString) DVDLisp.evalToString('(regapp "' + APP + '")'); }catch(_){}
const bboxOf = ents => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for(const e of ents){ let b = null; try{ b = entBBox(e); }catch(_){} if(!b) continue; x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } return isFinite(x0) ? [x0, y0, x1, y1] : null; };

/* ======================================================================= kiểm gói / dựng đối tượng (bước 1) */
const num = v => typeof v === 'number' && isFinite(v);
const pt2 = p => Array.isArray(p) && num(p[0]) && num(p[1]);
function check(d){
  if(d.v === 2 || d.v === 3) return checkV2(d);   // vòng 6: thực thể CAD thật + bảng chuẩn; X3: + XDATA DVDRebar, nhóm, liên kết
  if(d.v !== 1) return 'phiên bản ' + d.v + ' (add-in hiểu phiên bản 1, 2, 3)';
  if(d.units && d.units !== 'mm') return 'đơn vị ' + d.units;
  if(!Array.isArray(d.ents)) return 'thiếu ents';
  if(d.ents.length > MAX_ENTS) return 'quá nhiều đối tượng (' + d.ents.length + ')';
  if(d.layers != null && !Array.isArray(d.layers)) return 'layers không phải danh sách';
  for(let i = 0; i < d.ents.length; i++){ const e = d.ents[i]; if(!e || typeof e !== 'object') return 'mục ' + i;
    const ok = e.t === 'line' ? num(e.x1) && num(e.y1) && num(e.x2) && num(e.y2)
      : e.t === 'circle' ? num(e.cx) && num(e.cy) && num(e.r) && e.r > 0
      : e.t === 'arc' ? num(e.cx) && num(e.cy) && num(e.r) && e.r > 0 && num(e.a1) && num(e.a2)
      : e.t === 'text' ? num(e.x) && num(e.y) && typeof e.text === 'string'
      : (e.t === 'pline' || e.t === 'hatch') ? Array.isArray(e.pts) && e.pts.length >= 2 && e.pts.every(pt2) && (e.bulges == null || (Array.isArray(e.bulges) && e.bulges.every(num)))
      : false;
    if(!ok) return 'mục ' + i + ' (' + e.t + ') sai dữ liệu'; }
  return null;
}
const LAYER_BAD = /[<>\/\\":;?*|=,`]/g;
const layerName = n => (String(n == null || n === '' ? '0' : n).trim().replace(LAYER_BAD, '_').slice(0, 255)) || '0';
const hexOf = aci => (typeof aciHex === 'function' ? aciHex(+aci) : '#ffffff');
function ensureLayers(d){
  if(d.v >= 2) return ensureStd(d);
  const made = [];
  for(const l of d.layers || []){ const n = layerName(l && l.name);
    // màu ACI của lớp cho đường dựng khối của tệp (INSERT DVDR_… đọc màu theo lớp từ bảng lớp của tệp, addLayer chưa ghi vào đó)
    try{ if(l && l.color >= 1 && l.color <= 255 && typeof LAYER_COLORS === 'object' && LAYER_COLORS && LAYER_COLORS[n] == null) LAYER_COLORS[n] = l.color; }catch(_){}
    if(A.layerNames().includes(n)) continue;
    A.addLayer(n, l && l.color >= 1 && l.color <= 255 ? hexOf(l.color) : null); made.push(n);
    try{ const lt = String(l.linetype || '').toUpperCase(); if(lt && lt !== 'CONTINUOUS' && A.setLayerLT) A.setLayerLT(n, lt); }catch(_){} }
  // lớp dùng trong ents mà không khai báo
  for(const e of d.ents){ const n = layerName(e.layer); if(!A.layerNames().includes(n)){ A.addLayer(n); made.push(n); } }
  return made;
}
// mục của gói → đối tượng DVDCAD (toạ độ dời dx, dy). aci: màu riêng (ACI) hoặc theo lớp.
function build(d, dx, dy, keepAci){
  if(d.v >= 2) return buildV2(d, dx, dy, { flat: true, keepAci });   // trong khối DVDR_…: kích thước / tag thành nét + chữ thường
  const out = [];
  const props = (o, e) => { A.newProps(o); delete o.lt; const L = layerName(e.layer); o.layer = L;
    if(e.color >= 1 && e.color <= 255){ o.col = hexOf(e.color); delete o.bl; if(keepAci) o._aci = e.color; } else { o.col = A.layerHex(L); o.bl = 1; } return o; };
  for(const e of d.ents){
    let o = null;
    switch(e.t){
      case 'line': o = { type: 'LINE', x1: e.x1 + dx, y1: e.y1 + dy, x2: e.x2 + dx, y2: e.y2 + dy }; break;
      case 'circle': o = { type: 'CIRCLE', cx: e.cx + dx, cy: e.cy + dy, r: e.r }; break;
      case 'arc': o = { type: 'ARC', cx: e.cx + dx, cy: e.cy + dy, r: e.r, a1: e.a1, a2: e.a2 }; break;
      case 'text': o = { type: 'TEXT', x: e.x + dx, y: e.y + dy, h: e.h > 0 ? e.h : 2.5, text: e.text, rot: num(e.rot) ? e.rot : 0, ha: /^(left|center|right)$/.test(e.ha) ? e.ha : 'left', va: /^(bottom|middle|top)$/.test(e.va) ? e.va : 'bottom' }; break;
      case 'pline': {
        const raw = e.pts.map((p, k) => ({ x: p[0] + dx, y: p[1] + dy, bulge: e.bulges && e.bulges[k] ? e.bulges[k] : 0 }));
        const closed = !!e.closed, w = num(e.width) && e.width > 0 ? e.width : 0;
        if(w > 0 && typeof widePoly === 'function'){ o = widePoly(raw.map(v => Object.assign(v, { sw: w, ew: w })), closed, {}); }
        else if(raw.some(v => v.bulge) && A.setBV){ o = { type: 'POLYLINE', closed }; A.setBV(o, raw); }
        else o = { type: 'POLYLINE', vertices: raw.map(v => ({ x: v.x, y: v.y })), closed };
        break; }
      case 'hatch': {
        const loop = e.pts.map(p => ({ x: p[0] + dx, y: p[1] + dy })); const pat = String(e.pattern || '').toUpperCase();
        if(pat === 'SOLID') o = { type: 'HATCH', solid: true, loops: [loop] };
        else if(A.PATS && A.PATS[pat]){ const sc = e.scale > 0 ? e.scale : (e.drawingScale > 0 ? e.drawingScale : 1); o = { type: 'HATCH', solid: false, loops: [loop], pat, psc: sc }; if(num(e.angle) && e.angle) o.pang = e.angle; }
        else o = { type: 'POLYLINE', vertices: loop, closed: true };   // mẫu DVDCAD không có: giữ đường bao
        break; }
    }
    if(o) out.push(props(o, e));
  }
  return out;
}
/* ======================================================================= gói v2 (vòng 6): thực thể CAD thật của DVD Rebar
   { v: 2, standards: { layers, textStyle, dimStyle: { name, vars: { DIMSCALE… } }, tagBlock, arrowBlock }, ents: [{ type: LINE | LWPOLYLINE | CIRCLE | TEXT | MTEXT | DIMENSION | INSERT | HATCH,
   layer, color (ACI; 256 theo lớp, 0 theo khối), lts, pts, bulges, w0, w1, closed, radius, text, height, widthFactor, style, just, rotation (rad), block, scale, attrs, pattern… }] }
   Dựng bằng chính bộ máy DVDCAD: kiểu chữ (A.TS), kiểu kích thước (A.dimStyles + A.dimBuild, biến DIM* đổi sang bội số cao chữ như DVDCAD), khối tag có thuộc tính
   (window._dvdBlocks + thành phần INSERT mang e.att), hatch theo mẫu (A.PATS), tỉ lệ nét riêng (lts). */
const PACKET_V = 2;
const JUST = { BottomLeft: ['left', 'bottom'], BottomCenter: ['center', 'bottom'], BottomRight: ['right', 'bottom'], MiddleLeft: ['left', 'middle'], MiddleCenter: ['center', 'middle'],
  MiddleRight: ['right', 'middle'], TopLeft: ['left', 'top'], TopCenter: ['center', 'top'], TopRight: ['right', 'top'] };
function checkV2(d){
  if(d.units && d.units !== 'mm') return 'đơn vị ' + d.units;
  if(!Array.isArray(d.ents)) return 'thiếu ents';
  if(d.ents.length > MAX_ENTS) return 'quá nhiều đối tượng (' + d.ents.length + ')';
  if(d.standards != null && typeof d.standards !== 'object') return 'standards sai';
  for(let i = 0; i < d.ents.length; i++){ const e = d.ents[i]; if(!e || typeof e.type !== 'string' || !Array.isArray(e.pts) || !e.pts.every(pt2)) return 'mục ' + i + ' sai dữ liệu'; }
  return null;
}
const aciDim = c => c === 0 ? '' : (c == null || c === 256) ? 'BYLAYER' : hexOf(c);
// kiểu kích thước DVD_1-x của DVD Rebar → kiểu DVDCAD (khoảng cách = bội số cao chữ DIMTXT, nhân DIMSCALE)
function dimSnapV2(ds){
  const v = (ds && ds.vars) || {}, n = k => (v[k] == null || v[k] === '' ? NaN : +v[k]), t = n('DIMTXT') > 0 ? n('DIMTXT') : 2.5, blk = String(v.DIMBLK || '').toUpperCase();
  const s = Object.assign({}, A.DS_DEF || {}); delete s.layer;
  Object.assign(s, { name: ds.name, txt: t, scl: n('DIMSCALE') > 0 ? n('DIMSCALE') : 1, exe: (n('DIMEXE') || 0) / t, exo: (n('DIMEXO') || 0) / t, gap: Math.abs(n('DIMGAP') || 0) / t,
    asz: (n('DIMASZ') || 0) / t, dle: (n('DIMDLE') || 0) / t, arrow: /ARCHTICK/.test(blk) ? 'tick' : /OBLIQUE/.test(blk) ? 'oblique' : 'arrow', tstyle: String(v.DIMTXSTY || ''),
    clrd: aciDim(n('DIMCLRD')), clre: aciDim(n('DIMCLRE')), clrt: aciDim(n('DIMCLRT')), tvp: n('DIMTAD') === 0 ? 'centered' : 'above', thp: 'center', tal: n('DIMTIH') === 1 ? 'horizontal' : 'aligned',
    fit: 'best', dec: (n('DIMDEC') | 0), dsep: String(v.DIMDSEP || '.'), tz: (n('DIMZIN') & 8) ? 1 : 0, lz: (n('DIMZIN') & 4) ? 1 : 0, lfac: n('DIMLFAC') || 1 });
  return s;
}
// bảng chuẩn: lớp (màu, kiểu nét, độ dày), kiểu chữ DVD_TEXT, kiểu kích thước DVD_1-x, khối tag DVD_TAG2 — tạo khi bản vẽ chưa có (không đè kiểu người dùng đã sửa)
function ensureStd(d){
  const st = d.standards || {}, made = [];
  for(const l of st.layers || []){ const n = layerName(l && l.name);
    try{ if(l.color >= 1 && l.color <= 255 && typeof LAYER_COLORS === 'object' && LAYER_COLORS && LAYER_COLORS[n] == null) LAYER_COLORS[n] = l.color; }catch(_){}
    if(A.layerNames().includes(n)) continue;
    A.addLayer(n, l.color >= 1 && l.color <= 255 ? hexOf(l.color) : null); made.push(n);
    try{ const lt = String(l.linetype || '').toUpperCase(); if(lt && lt !== 'CONTINUOUS' && A.setLayerLT) A.setLayerLT(n, lt); }catch(_){}
    try{ if(l.weight > 0 && A.setLayerLW) A.setLayerLW(n, l.weight); }catch(_){} }
  for(const e of d.ents){ const n = layerName(e.layer); if(!A.layerNames().includes(n)){ A.addLayer(n); made.push(n); } }
  const ts = st.textStyle;
  if(ts && A.TS && A.TS.list && !A.TS.list[ts.name]){ A.TS.list[ts.name] = { font: ts.font || 'Arial', wf: ts.widthFactor > 0 ? ts.widthFactor : 1 }; if(ts.height > 0) A.TS.list[ts.name].h = ts.height; try{ A.tsSave && A.tsSave(); }catch(_){} made.push('kiểu chữ ' + ts.name); }
  const ds = st.dimStyle;
  if(ds && ds.name && A.dimStyles){ const lib = A.dimStyles.lib(); if(!lib[ds.name]){ const s = dimSnapV2(ds); delete s.name; lib[ds.name] = s; A.dimStyles.saveLib(lib); made.push('kiểu kích thước ' + ds.name); } }
  const tb = st.tagBlock;
  if(tb && tb.name){ const defs = window._dvdBlocks || (window._dvdBlocks = {});
    if(!defs[tb.name]){ const ents = [];
      const c = { type: 'CIRCLE', cx: 0, cy: 0, r: tb.radius || 3.5 }; A.newProps(c); c.layer = '0'; if(tb.circle && tb.circle.color >= 1 && tb.circle.color <= 255){ c.aci = tb.circle.color; delete c.col; } ents.push(c);
      for(const a of tb.attributes || []){ const [ha, va] = JUST[a.justify] || ['left', 'bottom'];
        const o = { type: 'TEXT', x: a.x, y: a.y, h: a.height || 2.5, text: a['default'] || '', rot: 0, ha, va, att: a.tag, attp: a.prompt || a.tag }; A.newProps(o); o.layer = '0';
        if(ts && A.tsApply) A.tsApply(o, ts.name); if(a.color >= 1 && a.color <= 255) o.aci = a.color; ents.push(o); }
      for(const e of ents){ delete e.col; delete e.bl; }
      defs[tb.name] = { name: tb.name, base: { x: 0, y: 0 }, entities: ents, _dvdrebarStd: 1 }; made.push('khối ' + tb.name); } }
  return made;
}
const N2 = p => ({ x: p[0], y: p[1] });
/**
 * Thực thể v2 → đối tượng DVDCAD (dời dx, dy). opt.flat: trong định nghĩa khối DVDR_… — kích thước thành nét + chữ thường, thuộc tính tag thành chữ thường (khối lồng
 * không ghi được); không flat (chèn rời, DVDCHENCAD): kích thước thật (A.dimBuild, sửa / kéo được), khối tag DVD_TAG2 + thuộc tính.
 */
function buildV2(d, dx, dy, opt){
  opt = opt || {}; const out = [], st = d.standards || {}, ts = st.textStyle && st.textStyle.name, dsLib = A.dimStyles ? A.dimStyles.lib() : {};
  const P = p => ({ x: p[0] + dx, y: p[1] + dy });
  const props = (o, e, aci) => { A.newProps(o); delete o.lt; const L = layerName(e.layer); o.layer = L; const c = aci != null ? aci : e.color;
    if(c >= 1 && c <= 255){ o.col = hexOf(c); delete o.bl; if(opt.keepAci) o._aci = c; } else { o.col = A.layerHex(L); o.bl = 1; }
    if(e.lts && Math.abs(e.lts - 1) > 1e-9) o.lts = e.lts; return o; };
  const text = (e, s, at, just, h, rot, aci) => { const [ha, va] = JUST[just] || ['left', 'bottom'];
    const o = props({ type: 'TEXT', x: at.x, y: at.y, h: h > 0 ? h : 2.5, text: String(s || ''), rot: (rot || 0) * 180 / Math.PI, ha, va }, e, aci);
    const sn = e.style && A.TS && A.TS.list && A.TS.list[e.style] ? e.style : ts; if(sn && A.tsApply) A.tsApply(o, sn); return o; };
  for(const e of d.ents){
    const n0 = out.length;
    switch(e.type){
      case 'LINE': if(e.pts.length >= 2){ const a = P(e.pts[0]), b = P(e.pts[1]); out.push(props({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y }, e)); } break;
      case 'CIRCLE': if(e.pts.length && e.radius > 0){ const c = P(e.pts[0]); out.push(props({ type: 'CIRCLE', cx: c.x, cy: c.y, r: e.radius }, e)); } break;
      case 'LWPOLYLINE': {
        if(e.pts.length < 2) break; const w0 = e.w0 || [], w1 = e.w1 || w0, wide = w0.some(v => v > 0) || w1.some(v => v > 0);
        const raw = e.pts.map((p, k) => ({ x: p[0] + dx, y: p[1] + dy, bulge: e.bulges && e.bulges[k] ? e.bulges[k] : 0, sw: w0[k] || 0, ew: w1[k] || 0 }));
        let o;
        if(wide && typeof widePoly === 'function') o = widePoly(raw, !!e.closed, {});
        else if(raw.some(v => v.bulge) && A.setBV){ o = { type: 'POLYLINE', closed: !!e.closed }; A.setBV(o, raw.map(v => ({ x: v.x, y: v.y, bulge: v.bulge }))); }
        else o = { type: 'POLYLINE', vertices: raw.map(v => ({ x: v.x, y: v.y })), closed: !!e.closed };
        if(o) out.push(props(o, e)); break; }
      case 'TEXT': if(e.pts.length && e.text) out.push(text(e, e.text, P(e.pts[0]), e.just, e.height, e.rotation)); break;
      case 'MTEXT': if(e.pts.length && e.text){ const lines = String(e.text).split('\\P'), h = e.height || 2.5, lh = h * 5 / 3, at = P(e.pts[0]), r = e.rotation || 0, row = (JUST[e.just] || [])[1];
        const top = row === 'top' ? 0 : row === 'middle' ? ((lines.length - 1) * lh + h) / 2 : (lines.length - 1) * lh + h, col = (JUST[e.just] || ['left'])[0];
        lines.forEach((s, k) => { const off = -top + k * lh; out.push(text(e, s, { x: at.x + Math.sin(r) * off, y: at.y - Math.cos(r) * off }, (col === 'left' ? 'TopLeft' : col === 'center' ? 'TopCenter' : 'TopRight'), h, r)); }); } break;
      case 'DIMENSION': {
        if(e.pts.length < 3 || typeof A.dimBuild !== 'function') break;
        const p1 = P(e.pts[0]), p2 = P(e.pts[1]), L = P(e.pts[2]);
        const aligned = /Aligned/i.test(e.src || ''); const phi = aligned ? Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI : (e.rotation || 0) * 180 / Math.PI;
        const s = dsLib[e.style] ? Object.assign({ name: e.style }, dsLib[e.style]) : dimSnapV2(st.dimStyle || { name: e.style, vars: {} });
        const u = { x: Math.cos(phi * Math.PI / 180), y: Math.sin(phi * Math.PI / 180) }, meas = Math.abs((p2.x - p1.x) * u.x + (p2.y - p1.y) * u.y);
        // chữ đặt ra ngoài (không lọt giữa hai đường gióng) như AutoCAD: lõi gửi tâm chữ "tc" → dời dọc đường kích thước
        let tx = 0; if(Array.isArray(e.tc)){ const n = { x: -u.y, y: u.x }, d1 = (L.x - p1.x) * n.x + (L.y - p1.y) * n.y, d2 = (L.x - p2.x) * n.x + (L.y - p2.y) * n.y;
          const a = { x: p1.x + n.x * d1, y: p1.y + n.y * d1 }, b = { x: p2.x + n.x * d2, y: p2.y + n.y * d2 }, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          const sh = (e.tc[0] + dx - m.x) * u.x + (e.tc[1] + dy - m.y) * u.y; if(Math.abs(sh) > 1e-6) tx = sh; }
        const def = { k: 'lin', p1, p2, L, phi, ov: e.text ? e.text : undefined, tx: tx || undefined, s };
        let r = null; try{ r = A.dimBuild(def); }catch(err){ console.warn('dvdrebar dim', err); }
        if(!r || !r.ents) break;
        const gid = opt.flat ? null : A.newGroupId('D'), L0 = layerName(e.layer);
        for(const x of r.ents){ A.newProps(x); delete x.lt; delete x.lts; x.layer = L0; if(x.bl) x.col = A.layerHex(L0); if(A.dimRole) A.dimRole(x);
          if(opt.keepAci && x.col && !x.bl && typeof A.aciNear === 'function') x._aci = A.aciNear(x.col);
          if(!opt.flat){ x.grp = gid; x.blk = '*DIM thẳng'; if(x.type === 'TEXT' && !x.dimx){ x.dimv = meas; x.dimd = def; } }
          out.push(x); }
        break; }
      case 'INSERT': {
        if(!e.pts.length) break; const at = P(e.pts[0]), k = e.scale || 1, tb = st.tagBlock || {}, isTag = e.block === tb.name || e.block === tb.legacy;
        const parts = [];
        if(isTag && tb.radius > 0) parts.push(props({ type: 'CIRCLE', cx: at.x, cy: at.y, r: tb.radius * k }, e, tb.circle && tb.circle.color >= 1 && tb.circle.color <= 255 ? tb.circle.color : null));
        for(const a of e.attrs || []){ if(!a.text) continue; const o = text(e, a.text, P(a.at), a.just, a.height, a.rotation || 0, a.color >= 1 && a.color <= 255 ? a.color : null);
          if(!opt.flat){ o.att = a.tag; const ad = (tb.attributes || []).find(x => x.tag === a.tag); o.attp = (ad && ad.prompt) || a.tag; } parts.push(o); }
        if(!opt.flat && parts.length){ const gid = A.newGroupId('B'), rot = e.rotation || 0, L0 = layerName(e.layer);
          const bm = { name: e.block, src: 'file', lay: L0, a: k * Math.cos(rot), b: k * Math.sin(rot), c: -k * Math.sin(rot), d: k * Math.cos(rot), e: at.x, f: at.y };
          for(const o of parts){ o.grp = gid; o.blk = e.block; o.bm = bm; o.bip = { x: at.x, y: at.y }; } }
        out.push(...parts); break; }
      case 'HATCH': {
        let pts = e.pts; if(pts.length < 3 && Array.isArray(e.box)) pts = [[e.box[0], e.box[1]], [e.box[2], e.box[1]], [e.box[2], e.box[3]], [e.box[0], e.box[3]]];
        if(pts.length < 3) break; const loop = pts.map(P), pat = String(e.pattern || '').toUpperCase(); let o;
        if(pat === 'SOLID') o = { type: 'HATCH', solid: true, loops: [loop] };
        else if(A.PATS && A.PATS[pat]){ o = { type: 'HATCH', solid: false, loops: [loop], pat, psc: e.patternScale > 0 ? e.patternScale : 1 }; if(e.patternAngle) o.pang = e.patternAngle * 180 / Math.PI; }
        else o = { type: 'POLYLINE', vertices: loop, closed: true };
        out.push(props(o, e)); break; }
    }
    if(opt.onEnt) opt.onEnt(e, out.slice(n0));   // X3: thực thể của gói → các đối tượng DVDCAD dựng từ nó (handle, XDATA)
  }
  return out;
}
// DVDCHENCAD: chèn rời một cấu kiện đã lưu trong bản vẽ bằng thực thể CAD thật (kích thước, khối tag + thuộc tính, kiểu chữ) — để so / in như bản AutoCAD
async function insertCadLoose(C, d, at){
  const err = check(d); if(err){ C.log('DVD Rebar: gói hình không hợp lệ — ' + err); return 0; }
  const made = ensureLayers(d); const b = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 };
  let p = at; if(!p){ const r = await A.getPoint('Điểm chèn ' + (d.name || '') + ' (thực thể CAD rời, góc trái dưới)', { rubber: false }); if(!r || !r.pt) return 0; p = r.pt; }
  const ents = d.v >= 2 ? buildV2(d, p.x - b.x, p.y - b.y, { flat: false }) : build(d, p.x - b.x, p.y - b.y);
  A.commit({ add: ents }, 'DVDCHENCAD: ' + (d.title || d.name || '') + ' — ' + ents.length + ' đối tượng' + (d.v === 2 ? ' (thực thể CAD v2)' : ''));
  if(made.length) C.log('DVD Rebar: đã tạo ' + made.join(', '));
  return ents.length;
}
async function cmdInsertCad(C){
  if(!DB.members.length){ C.log('DVDCHENCAD: bản vẽ chưa có cấu kiện DVD Rebar (DVDVEDAM / DVDVE / DVDNAPBANVE trước).'); return; }
  const nm = await C.getString('Tên cấu kiện [' + DB.members.map(r => r.name).slice(0, 12).join(' · ') + ']', DB.members[0].name); if(!nm) return;
  const r = DB.members.find(x => String(x.name).toUpperCase() === String(nm).trim().toUpperCase()); if(!r){ C.log('DVDCHENCAD: không có cấu kiện ' + nm + '.'); return; }
  try{ const rr = await call('render', { kind: r.kind, xml: r.xml, v: 2 }); const n = await insertCadLoose(C, rr.packet); if(n) C.log('DVDCHENCAD: ' + r.catalog + ' ' + r.name + ' — ' + rr.counts); }
  catch(err){ report(C, err, 'DVDCHENCAD'); }
}
const defEnts = (d, bx, by) => build(d, -bx, -by, true).map(e => { const q = Object.assign({}, e); delete q._aci; delete q.col; delete q.bl; if(e._aci) q.aci = e._aci; return q; });

// tên khối DVDR_<tên>; trùng tên nhưng khác hình → DVDR_<tên>_2, _3… (bảng nổi, bước 1)
function sigOf(d){ const s = JSON.stringify(d.ents); let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + d.ents.length; }
function blockName(d){
  const base = 'DVDR_' + (String(d.name || 'CK').trim().replace(/[<>\/\\":;?*|=,`\s]+/g, '_').slice(0, 60) || 'CK');
  const defs = window._dvdBlocks || (window._dvdBlocks = {}); const sig = sigOf(d);
  const used = new Set(ME().filter(e => e.blk).map(e => String(e.blk).toUpperCase()));
  for(let k = 1; k < 1000; k++){ const n = k === 1 ? base : base + '_' + k; const D = defs[n];
    if(D && D._dvdr === sig) return { name: n, def: D, fresh: false };
    if(!D && !used.has(n.toUpperCase()) && !(A.blockLib && A.blockLib()[n])) return { name: n, def: null, fresh: true, sig }; }
  return { name: base + '_' + Date.now().toString(36), def: null, fresh: true, sig };
}

// xem trước khi kéo: cả hình (≤ 1500 đối tượng) hoặc khung bao. at(q) → điểm gốc gói tại vị trí chuột q
function dragPreview(d, at){
  const many = d.ents.length > 1500, bb = Array.isArray(d.bbox) && d.bbox.length === 4 ? d.bbox : null, local = many ? null : build(d, 0, 0);
  const canMove = typeof window.translateEnt === 'function';
  if(!(canMove || (many && bb))) return undefined;
  return (g, q) => { try{ const o = at(q), dx = o.x, dy = o.y;
    if(many && bb) g.ents([{ type: 'POLYLINE', closed: true, col: '#7fd0ff', vertices: [{ x: bb[0] + dx, y: bb[1] + dy }, { x: bb[2] + dx, y: bb[1] + dy }, { x: bb[2] + dx, y: bb[3] + dy }, { x: bb[0] + dx, y: bb[3] + dy }] }]);
    else g.ents(local.map(e => { const w = JSON.parse(JSON.stringify(e)); window.translateEnt(w, dx, dy); return w; })); }catch(_){} };
}

async function insertPacket(C, d){
  if(!d){ C.log('DVDCHEN: chưa nhận hình nào từ DVD Rebar (DVDREBAR › chọn cấu kiện › "Chèn vào bản vẽ").'); return; }
  const b = d.base && num(d.base.x) && num(d.base.y) ? d.base : { x: 0, y: 0 };
  let made = [];
  try{ made = ensureLayers(d); }catch(err){ C.log('DVD Rebar: tạo lớp lỗi — ' + (err.message || err)); }
  const r = await A.getPoint('Điểm chèn ' + (d.name || '') + ' (góc trái dưới)', { rubber: false, preview: dragPreview(d, q => ({ x: q.x - b.x, y: q.y - b.y })) });
  if(!r || !r.pt){ if(made.length) C.log('DVD Rebar: đã tạo lớp ' + made.join(', ') + ' (huỷ chèn).'); return; }
  const dx = r.pt.x - b.x, dy = r.pt.y - b.y;
  const ents = build(d, dx, dy);
  if(ents.length !== d.ents.length) C.log('DVD Rebar: ' + (d.ents.length - ents.length) + ' mục không dựng được.');
  let msg = 'DVDREBAR: chèn ' + (d.title || d.name || '') + ' — ' + ents.length + ' đối tượng';
  if(useBlock() && ents.length){
    const B = blockName(d);
    if(B.fresh){ const defs = window._dvdBlocks || (window._dvdBlocks = {});
      // định nghĩa khối (toạ độ khối: điểm gốc = điểm cơ sở của gói) để INSERT / danh sách khối thấy được
      defs[B.name] = { name: B.name, base: { x: 0, y: 0 }, entities: defEnts(d, b.x, b.y), _dvdr: B.sig }; }
    const gid = A.newGroupId('B'); const bm = { name: B.name, src: 'file', lay: (A.LS && A.LS.cur) || '0', a: 1, b: 0, c: 0, d: 1, e: r.pt.x, f: r.pt.y };
    for(const e of ents){ e.grp = gid; e.blk = B.name; e.bm = bm; e.bip = { x: r.pt.x, y: r.pt.y }; }
    msg += ' → khối ' + B.name;
  }
  A.commit({ add: ents }, msg);
  if(made.length) C.log('DVD Rebar: lớp mới ' + made.join(', '));
  window.__dvdrebarBridge.lastInsert = { name: d.name, ents: ents.length, packet: d.ents.length, block: useBlock() };
}
function insertLast(){ if(!S.last){ DVDCAD.toast('Chưa nhận hình nào từ DVD Rebar.'); return; } try{ DVDCmd.focus && DVDCmd.focus(); }catch(_){} A.run('DVDCHEN', () => insertPacket(DVDCAD, S.last)); }

/* ======================================================================= khối cấu kiện (bước 2): chèn mới / vẽ lại tại chỗ */
// định nghĩa khối của cấu kiện: toạ độ khối = toạ độ của lõi − điểm gốc lần chèn đầu (r.base) — vẽ lại giữ đúng chỗ dù khung bao đổi
function defineBlock(r, d){
  if(!r.base){ const b = d.base && num(d.base.x) && num(d.base.y) ? d.base : { x: 0, y: 0 }; r.base = [b.x, b.y]; }
  const defs = window._dvdBlocks || (window._dvdBlocks = {});
  defs[r.block] = { name: r.block, base: { x: 0, y: 0 }, entities: defEnts(d, r.base[0], r.base[1]), _dvdr: sigOf(d), _dvdrebar: { kind: r.kind, name: r.name } };
}
// đối tượng thế giới của một bản chèn có ma trận M (a b c d e f như khối DVDCAD)
function placeEnts(r, d, M, gid){
  const ents = build(d, -r.base[0], -r.base[1]);
  const identity = Math.abs(M.a - 1) < 1e-12 && Math.abs(M.b) < 1e-12 && Math.abs(M.c) < 1e-12 && Math.abs(M.d - 1) < 1e-12;
  for(const e of ents){
    if(identity && typeof window.translateEnt === 'function') window.translateEnt(e, M.e, M.f); else if(A.xformEnt) A.xformEnt(e, M);
    e.grp = gid; e.blk = r.block; e.bm = Object.assign({}, M, { name: r.block }); e.bip = { x: M.e, y: M.f }; e.bxd = xdFor(r); }
  return ents;
}
async function insertMember(C, r, d){
  ensureLayers(d); defineBlock(r, d);
  const bx = r.base[0], by = r.base[1];
  const p = await A.getPoint('Điểm chèn ' + r.catalog + ' ' + r.name + ' (góc trái dưới)', { rubber: false, preview: dragPreview(d, q => ({ x: q.x - bx, y: q.y - by })) });
  if(!p || !p.pt) return false;
  const M = { name: r.block, src: 'file', lay: (A.LS && A.LS.cur) || '0', a: 1, b: 0, c: 0, d: 1, e: p.pt.x, f: p.pt.y };
  const ents = placeEnts(r, d, M, A.newGroupId('B'));
  A.commit({ add: ents }, r.catalog + ' ' + r.name + ': ' + ents.length + ' đối tượng → khối ' + r.block);
  return true;
}
// vẽ lại mọi bản chèn của khối cũ (giữ ma trận: điểm chèn, góc, tỉ lệ) bằng hình mới — một lần UNDO
function redrawInserts(r, d, oldBlock, msg){
  ensureLayers(d); defineBlock(r, d);
  const ins = insertsOf(oldBlock || r.block); const del = [], add = [];
  for(const [gid, mem] of ins){ const m = mem[0].bm; const M = { src: m.src || 'file', lay: m.lay, a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f };
    del.push(...mem); add.push(...placeEnts(r, d, M, gid)); }
  if(oldBlock && oldBlock !== r.block){ try{ const defs = window._dvdBlocks; if(defs && defs[oldBlock] && defs[oldBlock]._dvdrebar) delete defs[oldBlock]; }catch(_){} }
  if(del.length || add.length) A.commit({ del, add }, msg);
  return ins.size;
}

/* ======================================================================= hộp thoại thông số dựng từ mô tả của lõi (describe / set / validate) */
const CSS = '<style>.dvdr-pd{display:flex;gap:10px;min-height:420px;max-height:calc(100vh - 190px)}.dvdr-pd .fm{flex:1 1 430px;min-width:300px;overflow:auto;padding-right:4px}'
  + '.dvdr-pd .pv{flex:1 1 380px;min-width:260px;display:flex;flex-direction:column;gap:4px}.dvdr-pd .pvb{flex:1;background:#fff;border:1px solid #3a4658;border-radius:4px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#666;font-size:12px}'
  + '.dvdr-pd .pvb svg{width:100%;height:100%}.dvdr-pd .tabs{display:flex;flex-wrap:wrap;gap:2px;margin-bottom:6px}.dvdr-pd .tabs button{padding:2px 8px}.dvdr-pd .tabs button.on{background:#2f6fb0;color:#fff}'
  + '.dvdr-pd .card{border:1px solid #3a4658;border-radius:4px;margin-bottom:6px}.dvdr-pd .card>h4{margin:0;padding:3px 6px;background:rgba(127,127,127,.15);font-size:12px;display:flex;gap:6px;align-items:center}'
  + '.dvdr-pd .card>h4 span{flex:1}.dvdr-pd .row{display:grid;grid-template-columns:minmax(120px,44%) 1fr 34px;gap:4px;align-items:center;padding:2px 6px}.dvdr-pd .row.off{opacity:.5}'
  + '.dvdr-pd .row label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dvdr-pd .row input[type=text],.dvdr-pd .row select{width:100%;box-sizing:border-box}.dvdr-pd .row .u{color:#9aa4b2;font-size:11px}'
  + '.dvdr-pd .ferr{grid-column:1/-1;color:#ff8080;font-size:11px;white-space:normal}.dvdr-pd .row.bad input{border-color:#e05050}.dvdr-pd .val{color:#ff9a6a;margin-bottom:6px;white-space:normal}'
  + '.dvdr-pd .crumb{margin-bottom:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}.dvdr-pd .it{display:flex;gap:6px;align-items:center;padding:3px 6px;border-bottom:1px solid rgba(127,127,127,.2)}.dvdr-pd .it span{flex:1}'
  + '.dvdr-pd .opt{display:flex;gap:4px;align-items:center}.dvdr-pd .opt input[type=text]{flex:1}.dvdr-pd .lnk{background:none;border:0;color:#6fb3ff;cursor:pointer;padding:0;text-align:left}'
  + '.dvdr-tk table{border-collapse:collapse;width:100%;font-size:12px}.dvdr-tk th,.dvdr-tk td{border:1px solid #3a4658;padding:2px 5px}.dvdr-tk td.n{text-align:right}.dvdr-tk tr.sub td{font-weight:600;background:rgba(127,127,127,.12)}'
  + '.dvdr-tk .box{max-height:calc(100vh - 260px);overflow:auto}.dvdr-ql table{border-collapse:collapse;width:100%}.dvdr-ql th,.dvdr-ql td{border-bottom:1px solid #3a4658;padding:3px 6px;text-align:left}.dvdr-ql td button{padding:0 6px;margin-right:2px}</style>';

/**
 * Hộp thoại thông số của một cấu kiện. m: { kind, catalog, name, xml, sheet, error } (kết quả new / describe của lõi).
 * Mỗi lần đổi ô gọi set (câu lỗi hiện tại ô), xem trước SVG (preview) tự cập nhật, nút OK gọi validate (+ checkName). Trả { xml, name } hoặc null (huỷ).
 */
function paramDialog(o){
  return new Promise(resolve => {
    const st = { kind: o.member.kind, xml: o.member.xml, name: o.member.name, sheet: o.member.sheet, error: o.member.error || null, path: '', crumbs: [], tab: null, errs: {}, typed: {}, busy: Promise.resolve(), done: false, pvSeq: 0, pvT: null };
    let root = null;
    const fieldOf = n => (st.sheet.fields || []).find(f => f.name === n);
    const rowHtml = f => {
      const dis = !f.enabled || f.readonly || !f.settable; const id = 'dvdr_' + f.name; const val = st.typed[f.name] != null ? st.typed[f.name] : f.value; const err = st.errs[f.name];
      let inp;
      if(f.kind === 'bool') inp = '<input type="checkbox" id="' + id + '" data-f="' + esc(f.name) + '" data-k="bool"' + (val === 'True' ? ' checked' : '') + (dis ? ' disabled' : '') + '>';
      else if(f.kind === 'optionalbar') inp = '<span class="opt"><input type="checkbox" data-f="' + esc(f.name) + '" data-k="optchk" data-def="' + esc(f.optDefault || '2d16') + '"' + (val ? ' checked' : '') + (dis ? ' disabled' : '') + '><input type="text" id="' + id + '" data-f="' + esc(f.name) + '" data-k="text" value="' + esc(val) + '"' + (dis || !val ? ' disabled' : '') + ' spellcheck="false"></span>';
      else if(f.kind === 'choice' && f.choices && f.exclusive){ const items = f.choices.includes(val) ? f.choices : [val].concat(f.choices);
        inp = '<select id="' + id + '" data-f="' + esc(f.name) + '" data-k="text"' + (dis ? ' disabled' : '') + '>' + items.map(c => '<option value="' + esc(c) + '"' + (c === val ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>'; }
      else if(f.kind === 'list') inp = '<span><button type="button" class="lnk" data-open="' + esc(f.name) + '[]">▸ ' + (f.count | 0) + ' mục</button></span>';
      else if(f.kind === 'child') inp = '<span><button type="button" class="lnk" data-open="' + esc(f.name) + '">▸ ' + esc(val || 'Chi tiết') + '</button></span>';
      else { const dl = f.choices && f.choices.length ? id + '_l' : null;
        inp = '<input type="text" id="' + id + '" data-f="' + esc(f.name) + '" data-k="text" value="' + esc(val) + '"' + (f.numeric ? ' inputmode="decimal"' : '') + (dis ? ' disabled' : '') + (dl ? ' list="' + dl + '"' : '') + ' spellcheck="false" placeholder="' + (f.kind === 'bar' ? (f.bar === 'spaced' ? 'd8a200' : '2d16') : '') + '">'
          + (dl ? '<datalist id="' + dl + '">' + f.choices.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' : ''); }
      return '<div class="row' + (dis && f.kind !== 'list' && f.kind !== 'child' ? ' off' : '') + (err ? ' bad' : '') + '" title="' + esc(f.label + (f.description ? ': ' + f.description : '')) + '"><label for="' + id + '">' + esc(f.label) + '</label>' + inp + '<span class="u">' + esc(f.unit || '') + '</span>' + (err ? '<div class="ferr">' + esc(err) + '</div>' : '') + '</div>';
    };
    const listHtml = (f, field) => {
      const items = f.items || [];
      return '<div class="card"><h4><span>' + esc(f.label) + ' — ' + items.length + ' mục</span>' + (f.canAdd && f.enabled ? '<button type="button" data-add="' + esc(field) + '">＋ Thêm</button>' : '') + '</h4>'
        + (items.length ? items.map((t, i) => '<div class="it"><span>' + esc(t) + '</span><button type="button" data-open="' + esc(field) + '[' + i + ']">Sửa…</button>' + (f.canAdd && f.enabled ? '<button type="button" data-del="' + esc(field) + '" data-i="' + i + '" title="Xoá mục">✕</button>' : '') + '</div>').join('') : '<div class="it"><span>Chưa có mục nào.</span></div>') + '</div>';
    };
    const formHtml = () => {
      const sh = st.sheet; let h = '';
      if(st.crumbs.length) h += '<div class="crumb"><button type="button" data-back="1">‹ Quay lại</button><b>' + esc([st.name].concat(st.crumbs.map(c => c.t)).join(' › ')) + '</b></div>';
      if(st.error) h += '<div class="val">⚠ ' + esc(st.error) + '</div>';
      if(st.listField){ const f = fieldOf(st.listField); return h + (f ? listHtml(f, st.listField) : '<div>Danh sách không còn.</div>'); }
      const tabs = [...new Set((sh.groups || []).map(g => g.tab || ''))];
      if(st.tab == null || !tabs.includes(st.tab)) st.tab = tabs[0] || '';
      if(tabs.length > 1) h += '<div class="tabs">' + tabs.map(t => '<button type="button" data-tab="' + esc(t) + '" class="' + (t === st.tab ? 'on' : '') + '">' + esc(t || 'Chung') + '</button>').join('') + '</div>';
      for(const g of sh.groups || []){ if(tabs.length > 1 && (g.tab || '') !== st.tab) continue;
        const sw = g.switch ? fieldOf(g.switch) : null;
        h += '<div class="card"><h4><span>' + esc(g.title) + '</span>' + (sw ? '<input type="checkbox" data-f="' + esc(sw.name) + '" data-k="bool" title="' + esc(sw.label) + '"' + (sw.value === 'True' ? ' checked' : '') + (sw.readonly || !sw.settable ? ' disabled' : '') + '>' : '') + '</h4>';
        for(const n of g.fields || []){ const f = fieldOf(n); if(f) h += rowHtml(f); }
        h += '</div>'; }
      if(!(sh.groups || []).length) h += '<div>Không có thông số.</div>';
      return h;
    };
    const paint = () => { if(!root) return; const fm = root.querySelector('.fm'); const sc = fm.scrollTop; const act = document.activeElement && document.activeElement.id;
      fm.innerHTML = formHtml(); fm.scrollTop = sc; if(act){ const el = root.querySelector('#' + CSS_ESC(act)); if(el) try{ el.focus({ preventScroll: true }); }catch(_){} }
      const t = root.querySelector('.dvd-tb h3'); if(t) t.textContent = (o.title || '') + ' ' + st.name; };
    const CSS_ESC = s => (window.CSS && window.CSS.escape ? window.CSS.escape(s) : String(s).replace(/[^\w-]/g, '\\$&'));
    const preview = () => { clearTimeout(st.pvT); st.pvT = setTimeout(async () => { const seq = ++st.pvSeq; const box = root && root.querySelector('.pvb'); if(!box) return;
      try{ const r = await call('preview', { kind: st.kind, xml: st.xml }); if(seq !== st.pvSeq || !root) return; if(r.svg) box.innerHTML = r.svg; else box.textContent = 'Không vẽ được: ' + (r.error || ''); }
      catch(err){ if(seq === st.pvSeq && box) box.textContent = err.code === 'cancel' ? '' : 'Xem trước lỗi: ' + err.message; } }, 250); };
    const apply = r => { st.xml = r.xml; st.name = r.name; st.sheet = r.sheet; st.error = r.error || null; };
    const queue = fn => { st.busy = st.busy.then(fn).catch(err => { if(err && err.code !== 'cancel'){ st.error = err.message; paint(); } }); return st.busy; };
    const setField = (name, text) => queue(async () => {
      const r = await call('set', { kind: st.kind, xml: st.xml, path: st.path, field: name, text });
      if(r.fieldError){ st.errs[name] = r.fieldError; st.typed[name] = text; st.sheet = r.sheet; paint(); return; }
      delete st.errs[name]; delete st.typed[name]; apply(r); paint(); preview(); });
    const go = (path, crumbs, listField) => queue(async () => { const r = await call('describe', { kind: st.kind, xml: st.xml, path }); st.path = path; st.crumbs = crumbs; st.listField = listField || null; st.errs = {}; st.typed = {}; st.tab = null; apply(r); paint(); });
    const pathJoin = (base, seg) => base ? base + '/' + seg : seg;
    const html = CSS + '<div class="dvdr-pd"><div class="fm" translate="no"></div><div class="pv"><div class="pvb" translate="no">Đang vẽ xem trước…</div><div style="color:#9aa4b2;font-size:11px">Xem trước của lõi DVD Rebar (thép, kích thước, chữ như khi chèn). Chèn vào bản vẽ cần bản quyền.</div></div></div>';
    const finish = v => { if(st.done) return; st.done = true; clearTimeout(st.pvT); resolve(v); };
    const d = A.dialog({ title: (o.title || '') + ' ' + st.name, wide: true, html, okText: o.okText || 'Vẽ', help: false,
      left: '<span style="color:#9aa4b2;font-size:11px">Enter = ghi ô · ' + esc(st.kind) + '</span>',
      ok: () => { queue(async () => {
          const v = await call('validate', { kind: st.kind, xml: st.xml });
          if(v.error){ st.error = v.error; paint(); return; }
          const ne = o.checkName ? o.checkName(v.name || st.name) : null; if(ne){ st.error = ne; paint(); return; }
          if(d) d.close(); finish({ xml: st.xml, name: v.name || st.name }); }); return false; },
      cancel: () => finish(null),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        r.addEventListener('change', ev => { const t = ev.target; const n = t.dataset && t.dataset.f; if(!n) return; const k = t.dataset.k;
          if(k === 'bool') setField(n, t.checked ? 'True' : 'False');
          else if(k === 'optchk') setField(n, t.checked ? t.dataset.def : '');
          else setField(n, t.value); });
        r.addEventListener('click', ev => { const b = ev.target.closest('button'); if(!b || !r.contains(b)) return;
          if(b.dataset.tab != null){ st.tab = b.dataset.tab; paint(); return; }
          if(b.dataset.back){ const cr = st.crumbs.slice(0, -1); const prev = cr.length ? cr[cr.length - 1] : null; go(prev ? prev.path : '', cr, prev ? prev.list : null); return; }
          if(b.dataset.open){ const s = b.dataset.open;
            if(s.endsWith('[]')){ const fname = s.slice(0, -2); const f = fieldOf(fname); st.listField = fname; st.crumbs = st.crumbs.concat([{ t: f ? f.label : fname, path: st.path, list: fname }]); paint(); return; }
            const p = pathJoin(st.path, s); const lab = /\[(\d+)\]$/.test(s) ? '#' + (+RegExp.$1 + 1) : ((fieldOf(s) || {}).label || s);
            go(p, st.crumbs.concat([{ t: lab, path: p, list: null }]), null); return; }
          if(b.dataset.add){ const f = b.dataset.add; queue(async () => { const x = await call('listAdd', { kind: st.kind, xml: st.xml, path: st.path, field: f }); apply(x); paint(); preview(); }); return; }
          if(b.dataset.del){ const f = b.dataset.del, i = +b.dataset.i; queue(async () => { const x = await call('listRemove', { kind: st.kind, xml: st.xml, path: st.path, field: f, index: i }); apply(x); paint(); preview(); }); return; } });
        paint(); preview(); } });
  });
}

/* ======================================================================= vòng X3: thép rời như AutoCAD (gói v3, XDATA DVDRebar, RPC proto 2)
   Mỗi thanh / đường rải / tag / nhãn đoạn là một đối tượng riêng mang đúng XDATA ứng dụng "DVDRebar" mà DVD Rebar bản AutoCAD ghi ([1000 TYPE] [1000 loại] rồi từng cặp
   [1000 khoá] [mã, giá trị]; 1005 = handle đối tượng khác — DVDCAD đổi theo khi lưu), tag là khối DVD_TAG2 có thuộc tính, cấu kiện = GROUP + XDATA nhóm.
   Sự kiện của DVDCAD (DVDCAD.on) → gom theo lệnh → lõi (copyBars / editBar) → { add, modify, erase } áp trong CÙNG bước UNDO với lệnh của người dùng. */
const RAPP = 'DVDRebar';
const MYCMDS = new Set(['DVDSUATHANH', 'DVDTHONGTINTHEP', 'DVDCHEPTHEP', 'DVDCHEDO', 'U', 'UNDO', 'REDO', 'MREDO']);
const looseMode = () => get(KEY.mode, 'loose') !== 'block';
const canV3 = () => CORE.proto >= 2;
const has = m => !CORE.methods.length || CORE.methods.includes(m);
// XDATA gói v3 { app, type, pairs: [[khoá, mã, giá trị]] } (DrawEnt.XDataJson của lõi) hoặc danh sách [[mã, giá trị]…] → danh sách DVDCAD
function xdList(x){ if(!x) return null; if(Array.isArray(x)) return x.map(i => [+i[0], i[1]]);
  const L = [[1000, 'TYPE'], [1000, String(x.type == null ? '' : x.type)]]; for(const p of x.pairs || []){ if(!Array.isArray(p) || p.length < 3) continue; L.push([1000, String(p[0])], [+p[1], p[2]]); } return L; }
// ---- Đợt 176 S: XDATA ứng dụng khác của gói v3 ("xapps": [{ app, values }] — DVDSAN cờ lớp thép sàn, DVDOSAN dữ liệu thêm ô sàn, như bản AutoCAD) → [[ứng dụng, [[1000, chữ]…]]…]
const xappsOf = e => (Array.isArray(e && e.xapps) ? e.xapps : []).filter(a => a && a.app && String(a.app).toUpperCase() !== String(RAPP).toUpperCase()).map(a => [String(a.app), (a.values || []).map(v => [1000, String(v)])]);
const rx = e => xdApp(e, RAPP);                       // XDATA DVDRebar của đối tượng (của khối chèn nếu là thành phần)
const rkv = e => kvOf(rx(e));                         // { TYPE, REBAR, DIA… }
const rtype = e => String(rkv(e).TYPE || '').toUpperCase();
// đối tượng thép (thanh, đường rải, tag, nhãn đoạn, hình thể hiện, vùng cắt… — mọi loại XDATA DVDRebar trừ dấu cấu kiện / bản vẽ liên kết *DRAW, SLAB) — gửi lõi làm ngữ cảnh
const NOREBAR178Q = new Set(['POS3D', 'FREEMEMBER', 'FREEPART']);   // ---- Đợt 178 Q (khai trước isRebarObj: hàm có thể chạy ngay lúc nạp add-in)
const isRebarObj = e => { if(!rx(e)) return false; const t = rtype(e); return !!t && !/DRAW$/.test(t) && t !== 'SLAB' && t !== 'DVDGRID' && !NOREBAR178Q.has(t); };   // Đợt 177 D: lưới trục (DVDGRID) không phải đối tượng thép; Đợt 178 Q: đường vị trí 3D, cấu kiện bất kỳ và chữ phụ của chúng
/* ---- handle: lõi đánh handle tạm (1000, 1001…) — đổi sang handle chưa dùng trong bản vẽ; DVDCAD đánh lại khi lưu và giữ 1005 trỏ đúng */
let HSEQ = 0;
function nextHandle(){ if(!HSEQ){ let m = 0xFFFFF; for(const e of ME()){ for(const h of [e && e.hnd, e && e.bhnd]) if(h){ const v = parseInt(h, 16); if(v > m && v < 0x7FFFFFFF) m = v; } } HSEQ = m + 1; } return (HSEQ++).toString(16).toUpperCase(); }
const hOf = e => !e ? null : (e.grp ? e.bhnd || null : e.hnd || null);
const partsOf = e => e && e.grp ? ME().filter(x => x.grp === e.grp) : (e ? [e] : []);
function ensureH(e){ let h = hOf(e); if(h) return h; h = nextHandle(); for(const p of partsOf(e)){ if(p.grp) p.bhnd = h; else p.hnd = h; } return h; }
function byH(h){ const k = String(h || '').toUpperCase(); if(!k) return null; return ME().find(e => (e.grp ? e.bhnd : e.hnd) === k) || null; }
const remap = (L, m) => L ? L.map(([c, v]) => [c, c === 1005 && m.has(String(v).toUpperCase()) ? m.get(String(v).toUpperCase()) : v]) : L;
/* ---- đối tượng DVDCAD → thực thể kiểu DrawEnt (gửi lõi): toạ độ bản vẽ, góc radian */
const aciOf = e => e.bl ? 256 : (e.aci != null ? e.aci : (e.col && typeof A.aciNear === 'function' ? A.aciNear(e.col) : 256));
const JUSTOF = (ha, va) => ({ bottom: 'Bottom', middle: 'Middle', top: 'Top' }[va || 'bottom'] || 'Bottom') + ({ left: 'Left', center: 'Center', right: 'Right' }[ha || 'left'] || 'Left');
function geomOf(e){
  if(!e) return null; const q = p => [p.x, p.y];
  if(e.grp && e.bm){ const m = e.bm, P = partsOf(e); return { type: 'INSERT', layer: m.lay || e.layer, color: 256, block: baseBlock(m.name), pts: [[m.e, m.f]], scale: Math.hypot(m.a, m.b), rotation: Math.atan2(m.b, m.a),
    attrs: P.filter(x => x.att).map(x => ({ tag: x.att, text: x.text, at: [x.x, x.y], just: JUSTOF(x.ha, x.va), height: x.h })) }; }
  if(e.grp && (e.dimd || ME().some(x => x.grp === e.grp && x.dimd))){ const t = e.dimd ? e : ME().find(x => x.grp === e.grp && x.dimd); const d = t.dimd; return { type: 'DIMENSION', layer: t.layer, color: 256, pts: [q(d.p1), q(d.p2), q(d.L)], text: d.ov || '', style: d.s && d.s.name, value: t.dimv }; }
  const g = { type: e.type, layer: e.layer || '0', color: aciOf(e) };
  if(e.type === 'LINE'){ g.pts = [[e.x1, e.y1], [e.x2, e.y2]]; }
  else if(e.type === 'POLYLINE'){ g.type = 'LWPOLYLINE'; const bv = A.bvOf ? A.bvOf(e) : null; const V = bv || e.vertices || []; g.pts = V.map(q); if(bv) g.bulges = bv.map(v => v.bulge || 0); g.closed = !!e.closed; }
  else if(e.type === 'CIRCLE'){ g.pts = [[e.cx, e.cy]]; g.radius = e.r; }
  else if(e.type === 'ARC'){ g.pts = [[e.cx, e.cy]]; g.radius = e.r; g.a1 = e.a1; g.a2 = e.a2; }
  else if(e.type === 'TEXT'){ g.pts = [[e.x, e.y]]; g.text = e.text; g.height = e.h; g.rotation = (e.rot || 0) * Math.PI / 180; g.just = JUSTOF(e.ha, e.va); g.style = e.style; }
  return g; }
const itemOf = (e, extra) => Object.assign({ handle: ensureH(e), xdata: rx(e), geom: geomOf(e) }, extra || {});
// mọi đối tượng thép (một mục cho mỗi khối chèn / kích thước) đang có trên bản vẽ
function rebarObjs(){ const seen = new Set(), out = []; for(const e of ME()){ if(!e) continue; const k = e.grp || e; if(seen.has(k)) continue; if(!isRebarObj(e)) continue; seen.add(k); out.push(e); } return out; }

/* ---- số hiệu trên tag (vòng 170): lõi web (render v: 3) đánh số hiệu thanh SAU khi tag đã lấy chữ → thuộc tính MARK của mọi tag còn "-" dù XDATA MARK của thanh
   đã có số (hình xem trước của lõi thì có số). Như TagService của bản AutoCAD: chữ MARK của tag = số hiệu của thanh tag trỏ tới (XDATA REBAR 1005 → MARK). Chỉ điền chỗ
   đang là "-" / rỗng — tag có số thật (hoặc chữ cố định) giữ nguyên. markOfH(h): số hiệu của thanh đã có trên bản vẽ (kết quả copyBars / editBar trỏ thanh cũ). */
const tagKv = x => kvOf(xdList(x));
function marksOf(ents){ const m = new Map(); for(const e of ents || []){ if(!e || !e.handle || !e.xdata) continue; const k = tagKv(e.xdata); if(String(k.TYPE || '').toUpperCase() === 'REBAR' && k.MARK != null && String(k.MARK) !== '') m.set(String(e.handle).toUpperCase(), String(k.MARK)); } return m; }
function fillTagMarks(ents, markOfH){
  const local = marksOf(ents); let n = 0;
  for(const e of ents || []){ if(!e || !Array.isArray(e.attrs) || !e.xdata) continue; const k = tagKv(e.xdata); if(String(k.TYPE || '').toUpperCase() !== 'TAG') continue;
    const a = e.attrs.find(t => t && String(t.tag).toUpperCase() === 'MARK'); if(!a || !(a.text == null || a.text === '' || a.text === '-')) continue;
    const h = String(k.REBAR || '').toUpperCase(), m = local.get(h) || (h && markOfH ? markOfH(h) : null); if(m){ a.text = m; n++; } }
  return n; }
const markOnDrawing = h => { const o = byH(h); if(!o) return null; const k = rkv(o); return String(k.TYPE || '').toUpperCase() === 'REBAR' && k.MARK != null && String(k.MARK) !== '' ? String(k.MARK) : null; };

/* ---- gói v3 → đối tượng DVDCAD: buildV2 từng thực thể + handle + XDATA DVDRebar; nhóm cấu kiện (GROUP) */
function buildV3(d, dx, dy, hm){
  fillTagMarks(d.ents, markOnDrawing);
  hm = hm || new Map(); for(const e of d.ents) if(e && e.handle){ const k = String(e.handle).toUpperCase(); if(!hm.has(k)) hm.set(k, nextHandle()); }
  const byLh = new Map(), out = [];
  buildV2(d, dx, dy, { flat: false, onEnt: (e, parts) => { if(!parts.length) return; out.push(...parts);
    const h = e.handle ? hm.get(String(e.handle).toUpperCase()) : null, L = remap(xdList(e.xdata), hm), XA = () => xappsOf(e);
    const grp = parts[0].grp && parts.every(p => p.grp === parts[0].grp);
    parts.forEach((p, i) => { const hh = grp || i === 0 ? (h || nextHandle()) : nextHandle();
      if(p.grp){ p.bhnd = hh; if(L) p.bxd = [[RAPP, L.map(x => x.slice())]].concat(XA()); } else { p.hnd = hh; if(L && i === 0) p.xd = [[RAPP, L.map(x => x.slice())]].concat(XA()); } });
    if(e.handle) byLh.set(String(e.handle).toUpperCase(), parts); } });
  return { ents: out, byLh, hm };
}
const gList = () => (A._agroups || (A._agroups = []));
function uniqueGroup(n){ n = String(n || 'DVDR').replace(/[<>\\/":;?*|,=`]/g, '_').slice(0, 200) || 'DVDR'; const has = x => gList().some(g => String(g.name).toUpperCase() === x.toUpperCase()); if(!has(n)) return n; for(let i = 2; i < 10000; i++) if(!has(n + '_' + i)) return n + '_' + i; return n + '_' + Date.now().toString(36); }
// nhóm của gói: thành viên = thực thể có handle trong g.ents; trả bản ghi nhóm (chưa thêm vào bảng — để gắn vào bước UNDO)
// XDATA nhóm của gói (W2: như Group liên kết của AutoCAD — X / Y = gốc cấu kiện, mốc dời A1X / A1Y…, toạ độ của gói) → dời theo điểm đặt (dx, dy)
function shiftGroupXd(L, dx, dy){ if(!Array.isArray(L) || (!dx && !dy)) return L; const out = L.map(it => it.slice());
  for(let i = 0; i + 1 < out.length; i++){ if(out[i][0] !== 1000 || typeof out[i + 1][1] !== 'number' || out[i + 1][0] < 1040 || out[i + 1][0] > 1042) continue; const k = String(out[i][1]).toUpperCase();
    if(k === 'X' || /^A\d+X$/.test(k)) out[i + 1][1] += dx; else if(k === 'Y' || /^A\d+Y$/.test(k)) out[i + 1][1] += dy; }
  return out; }
function groupsOf(d, b, r, dx, dy){
  const recs = [];
  for(const g of d.groups || []){ const name = uniqueGroup('DVDR_' + (r ? r.kind + '_' + r.name : g.name));
    const rec = { name, desc: String((r ? r.catalog + ' ' + r.name : g.name) || ''), xd: g.xdata ? [[RAPP, shiftGroupXd(remap(xdList(g.xdata), b.hm), dx || 0, dy || 0)]] : null, sel: 0, anon: 0, _dvdr: 1 };
    for(const h of g.ents || []){ for(const p of b.byLh.get(String(h).toUpperCase()) || []) p.agrp = (p.agrp || []).filter(x => x !== name).concat([name]); }
    recs.push(rec); }
  return recs; }
/** chèn rời gói v3 tại p (điểm gốc gói → p); r: bản ghi cấu kiện (r.loose = { group, at }). Trả số đối tượng; tx: dataTx đã mở.
    keep (Đợt 176 T): { ents, remap, dropGroups, strip } — đối tượng cũ giữ lại (thanh người dùng thêm…) đưa vào nhóm mới; 1005 trỏ thanh cũ → thanh mới (remap: handle cũ →
    handle trong gói) trên đối tượng giữ và mọi đối tượng thép khác của bản vẽ (bản chép / tag ngoài nhóm); strip: bỏ dấu SRC (DVDREBARWEB) của hình AutoCAD gốc. */
function placeLoose(r, d, at, tx, extraDel, keep){
  const b0 = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 }, dx = at.x - b0.x, dy = at.y - b0.y;
  ensureLayers(d); const b = buildV3(d, dx, dy); const recs = groupsOf(d, b, r, dx, dy);
  r.loose = { group: recs.length ? recs[0].name : null, at: [dx, dy], v: 3, n: b.ents.length };
  for(const g of recs) gList().push(g);
  tx.onUndo(() => { for(const g of recs){ const i = gList().indexOf(g); if(i >= 0) gList().splice(i, 1); } }); tx.onRedo(() => { for(const g of recs) if(!gList().includes(g)) gList().push(g); });
  const rep = keep ? keepRep176(keep, b, r.loose.group, extraDel) : [];
  mine(b.ents); mine(rep.map(x => x[1]));
  A.commit({ add: b.ents, del: extraDel || [], rep }, r.catalog + ' ' + r.name + ': ' + b.ents.length + ' đối tượng rời (thép mang XDATA ' + RAPP + ', nhóm ' + (r.loose.group || '—') + ')'
    + (keep && keep.ents && keep.ents.length ? ', giữ ' + keep.ents.length + ' đối tượng sửa tay' : ''));
  return b.ents.length; }
// ---- Đợt 176 T: cặp [cũ, mới] cho đối tượng giữ lại + đối tượng thép trỏ thanh cũ (xem placeLoose)
function keepRep176(keep, b, gname, del){
  const hm2 = new Map(); for(const [oh, ph] of Object.entries(keep.remap || {})){ const nh = b.hm.get(String(ph).toUpperCase()); if(nh) hm2.set(String(oh).toUpperCase(), nh); }
  const drop = new Set((keep.dropGroups || []).filter(Boolean).map(g => String(g).toUpperCase())), mineSet = new Set(keep.ents || []), delSet = new Set(del || []), rep = [];
  const fixXd = w => { for(const k of ['xd', 'bxd']){ if(!w[k]) continue; let L = w[k].map(([a, X]) => [a, String(a).toUpperCase() === RAPP.toUpperCase() && hm2.size ? remap(X, hm2) : X]);
    if(keep.strip) L = L.filter(x => String(x[0]).toUpperCase() !== APP); if(L.length) w[k] = L; else delete w[k]; } };
  for(const e of keep.ents || []){ const w = jclone(e); delete w.userAdded; fixXd(w);
    const g = (Array.isArray(e.agrp) ? e.agrp : []).filter(x => !drop.has(String(x).toUpperCase()) && x !== gname); if(gname) g.push(gname); if(g.length) w.agrp = g; else delete w.agrp;
    rep.push([e, w]); }
  if(hm2.size) for(const e of ME()){ if(!e || mineSet.has(e) || delSet.has(e)) continue; const L = rx(e); if(!L || !L.some(([c, v]) => c === 1005 && hm2.has(String(v).toUpperCase()))) continue;
    const w = jclone(e); delete w.userAdded; for(const k of ['xd', 'bxd']) if(w[k]) w[k] = w[k].map(([a, X]) => [a, String(a).toUpperCase() === RAPP.toUpperCase() ? remap(X, hm2) : X]); rep.push([e, w]); }
  return rep; }
const looseEnts = r => r && r.loose && r.loose.group ? (DVDCAD.group ? DVDCAD.group.members(r.loose.group) : ME().filter(e => (e.agrp || []).includes(r.loose.group))) : [];

/* ---- áp kết quả lõi { add, modify, erase } — một commit, gộp vào bước UNDO "into" (lệnh của người dùng) nếu bước đó còn ở đỉnh */
// đối tượng do chính add-in vừa thêm / thay: sự kiện của lệnh đang chạy không coi là thay đổi của người dùng (xoá khi lệnh đó kết thúc)
const MINE = new Set(); let mineT = 0;
const mine = L => { for(const e of L || []) if(e) MINE.add(e); if(!A.busy() && !mineT) mineT = setTimeout(() => { mineT = 0; if(!A.busy()) MINE.clear(); }, 0); };
// sửa một đối tượng theo geom (DrawEnt, có thể chỉ một phần: pts / attrs…) → cặp [cũ, mới]; giữ handle, XDATA, nhóm, lớp / màu nếu geom không ghi
function geomTo(old, g){
  const P0 = partsOf(old), base = Object.assign(geomOf(old) || {}, g || {});
  if(old.grp && base.type === 'INSERT'){ const m = old.bm, q = Array.isArray(g && g.pts) && g.pts[0] ? g.pts[0] : null, dx = q && m ? q[0] - m.e : 0, dy = q && m ? q[1] - m.f : 0;
    return P0.map(x => { const w = jclone(x); delete w.userAdded;
      if(x.att){ const a = (base.attrs || []).find(t => t.tag === x.att); if(a){ if(a.text != null) w.text = String(a.text); if(Array.isArray(a.at) && !q){ w.x = a.at[0]; w.y = a.at[1]; } if(a.height > 0) w.h = a.height; } }
      if((dx || dy) && typeof window.translateEnt === 'function') window.translateEnt(w, dx, dy); return [x, w]; }); }
  if(old.grp) return null;   // kích thước: chưa sửa theo lõi
  const parts = buildV2({ v: 3, standards: {}, ents: [base] }, 0, 0, { flat: false }); if(!parts.length) return null;
  const w = parts[0]; for(const k of ['hnd', 'xd', 'agrp', '_oid', 'lts']) if(old[k] != null) w[k] = jclone(old[k]);
  if(!g || g.layer == null) w.layer = old.layer; if(!g || g.color == null){ w.col = old.col; if(old.bl) w.bl = old.bl; else delete w.bl; if(old.aci != null) w.aci = old.aci; }
  return [[old, w]]; }
// ---- Đợt 176 C: 1005 của XDATA sửa trỏ handle tạm của phần tag lõi dựng lại (đường dẫn LEADER, gạch TK0… — add-in không thêm các phần đó) → giữ handle cũ cùng khoá (không có: '0'),
// tránh tham chiếu treo (AUDIT / lưu ghi 0)
function keepRefs176(L, old, hm, add){ if(!Array.isArray(L)) return L; const ok = h => { const k = String(h || '').toUpperCase(); return !k || k === '0' || !!byH(k) || hm.has(k) || (add || []).some(a => String(a && a.handle || '').toUpperCase() === k); };
  const O = Array.isArray(old) ? old : []; const oldOf = key => { for(let i = 0; i + 1 < O.length; i++) if(O[i][0] === 1000 && String(O[i][1]).toUpperCase() === key && O[i + 1][0] === 1005) return O[i + 1][1]; return '0'; };
  return L.map((it, i) => it[0] === 1005 && !ok(it[1]) && i > 0 ? [1005, oldOf(String(L[i - 1][1]).toUpperCase())] : it); }
/** áp { add, modify, erase } của lõi trong một commit; into = bước UNDO của lệnh người dùng → gộp làm một bước nếu bước đó còn ngay dưới. Trả số + merged. */
function applyRes(res, label, into){
  const out = { add: 0, mod: 0, del: 0, merged: false }; if(!res) return out;
  const add = [], del = [], rep = [], hm = new Map();
  if(Array.isArray(res.add) && res.add.length){ const d = { v: 3, standards: res.standards || {}, ents: res.add }; ensureLayers(d); add.push(...buildV3(d, 0, 0, hm).ents); }
  const done = new Set();
  const addMarks = Array.isArray(res.add) ? marksOf(res.add) : new Map();
  for(const m of res.modify || []){ const o = m && byH(m.handle); if(!o || done.has(o.grp || o)) continue; done.add(o.grp || o);
    if(m.geom && Array.isArray(m.geom.attrs)){ const k = m.xdata != null ? tagKv(m.xdata) : rkv(o);   // tag sửa theo lõi: MARK "-" → số hiệu của thanh
      if(String(k.TYPE || 'TAG').toUpperCase() === 'TAG') fillTagMarks([{ attrs: m.geom.attrs, xdata: [[1000, 'TYPE'], [1000, 'TAG'], [1000, 'REBAR'], [1005, k.REBAR]] }], h => addMarks.get(h) || markOnDrawing(h)); }
    let pairs = m.geom ? geomTo(o, m.geom) : null; if(!pairs) pairs = partsOf(o).map(p => { const w = jclone(p); delete w.userAdded; return [p, w]; });
    if(m.xdata != null){ const L = keepRefs176(xdList(m.xdata), rx(o), hm, res.add); for(const [, w] of pairs){ const k = w.grp ? 'bxd' : 'xd'; const rest = (w[k] || []).filter(x => String(x[0]).toUpperCase() !== RAPP.toUpperCase()); w[k] = L && L.length ? rest.concat([[RAPP, L.map(x => x.slice())]]) : rest; if(!w[k].length) delete w[k]; } }
    rep.push(...pairs); out.mod++; }
  for(const h of res.erase || []){ const o = byH(h); if(o && !done.has(o.grp || o)){ done.add(o.grp || o); del.push(...partsOf(o)); out.del++; } }
  // 1005 trỏ handle tạm của lõi (đối tượng vừa thêm) → handle mới
  if(hm.size) for(const w of add.concat(rep.map(x => x[1]))) for(const k of ['xd', 'bxd']) if(w[k]) w[k] = w[k].map(([a, L]) => [a, String(a).toUpperCase() === RAPP.toUpperCase() ? remap(L, hm) : L]);
  out.add = add.length; if(!add.length && !del.length && !rep.length) return out;
  mine(add); mine(rep.map(x => x[1]));
  const top0 = undoTop();
  A.commit({ add, del, rep }, label || 'DVD Rebar: cập nhật thép');
  const t = undoTop();
  if(into && t && t !== top0 && editUndoStack.length >= 2 && editUndoStack[editUndoStack.length - 2] === into){ editUndoStack.pop(); editUndoStack.pop(); editUndoStack.push({ op: 'multi', steps: [into, t] }); out.merged = true; try{ updateUndoRedoBtns(); }catch(_){} }
  return out; }

/* ---- theo dõi lệnh: COPY / MIRROR / ARRAY → copyBars; ERASE / OOPS → copyBars; kéo nắm / STRETCH thanh → editBar{path} */
const EV = { q: Promise.resolve(), on: false, nextCopy: null, last: null };
const rigid = (a, b) => { const A0 = geomOf(a), B0 = geomOf(b); if(!A0 || !B0 || !A0.pts || !B0.pts || A0.pts.length !== B0.pts.length) return false;
  const dx = B0.pts[0][0] - A0.pts[0][0], dy = B0.pts[0][1] - A0.pts[0][1]; return A0.pts.every((p, i) => Math.abs(B0.pts[i][0] - p[0] - dx) < 1e-6 && Math.abs(B0.pts[i][1] - p[1] - dy) < 1e-6); };
const sameShape = (a, b) => JSON.stringify((geomOf(a) || {}).pts) === JSON.stringify((geomOf(b) || {}).pts);
function onCmdEnded(ev){
  const cmd = String(ev.command || '').toUpperCase(); if(!cmd || MYCMDS.has(cmd)){ MINE.clear(); return; }
  const own = e => MINE.has(e);
  const copies = (ev.copies || []).filter(c => !own(c.entity) && isRebarObj(c.entity));
  const erased = (ev.erased || []).filter(e => !own(e) && isRebarObj(e));
  const restored = cmd === 'OOPS' ? (ev.appended || []).filter(e => !own(e) && isRebarObj(e)) : [];
  const moved = (ev.modified || []).filter(p => p.after && !own(p.after) && rtype(p.after) === 'REBAR' && !p.after.grp && !sameShape(p.before, p.after) && !rigid(p.before, p.after));
  EV.seen = (EV.seen || []).slice(-30).concat([cmd + ' ' + copies.length + '/' + erased.length + '/' + restored.length + '/' + moved.length]);   // vết cho bài kiểm
  if(!copies.length && !erased.length && !restored.length && !moved.length){ MINE.clear(); return; }
  const into = undoTop(), copyMode = EV.nextCopy || get(KEY.copyMode, null); EV.nextCopy = null;
  MINE.clear();
  EV.q = EV.q.then(() => watchStep(cmd, { copies, erased, restored, moved }, into, copyMode)).catch(err => report(DVDCAD, err, 'DVD Rebar (' + cmd + ')'));
}
async function watchStep(cmd, b, into, copyMode){
  EV.step = cmd; try{ return await watchStep1(cmd, b, into, copyMode); } finally{ EV.step = null; } }
async function watchStep1(cmd, b, into, copyMode){
  if(!(await coreV2())) return;
  const out = { add: 0, mod: 0, del: 0 }, sum = r => { out.add += r.add; out.mod += r.mod; out.del += r.del; if(into) into = r.merged ? undoTop() : (r.add || r.mod || r.del ? null : into); return r; };
  const uniq = L => [...new Set(L.filter(Boolean))];
  const ctx = () => rebarObjs().map(e => itemOf(e));
  if(b.copies.length && has('copyBars')){
    const op = /MIRROR|^MI$/.test(cmd) ? 'MIRROR' : /ARRAY|^AR$/.test(cmd) ? 'ARRAY' : 'COPY';
    const live = uniq(b.copies.map(c => DVDCAD.live(c.entity)).filter(Boolean).map(e => ensureH(e))).map(byH).filter(Boolean);
    const items = ctx(); const by = new Map(items.map(it => [it.handle, it]));
    for(const c of b.copies){ const e = DVDCAD.live(c.entity), s = DVDCAD.live(c.source) || c.source; if(!e) continue; const it = by.get(ensureH(e)); if(it && s) it.src = hOf(s) || ensureH(s); }
    const res = await call('copyBars', { op, command: cmd, items, appended: live.map(hOf), settings: copyMode ? { copyMode } : undefined });
    sum(applyRes(res, cmd + ' → DVD Rebar: liên kết ' + live.length + ' bản chép', into)); EV.last = { op, res };
    const det = live.filter(e => String(rkv(DVDCAD.live(e) || e).DETAIL || '0') !== '0' && rtype(e) === 'REBAR').length;
    DVDCAD.log('DVD Rebar: ' + op + ' — ' + live.length + ' đối tượng thép chép' + (det ? ', ' + det + ' thanh là hình thể hiện (không thống kê; DVDTHONGTINTHEP để xem / đổi, DVDCHEPTHEP ThongKe để chép thống kê)' : '') + '.');
  }
  if((b.erased.length || b.restored.length) && has('copyBars')){
    const items = ctx(); for(const e of b.erased){ const h = hOf(e); if(h && !items.some(it => it.handle === h)) items.push({ handle: h, xdata: rx(e), geom: e.grp && e.bm ? { type: 'INSERT', layer: e.layer, pts: [[e.bm.e, e.bm.f]], block: baseBlock(e.bm.name) } : geomOf(e), erased: true }); }
    const res = await call('copyBars', { op: b.erased.length ? 'ERASE' : 'OOPS', command: cmd, items, erased: uniq(b.erased.map(hOf)), unerased: uniq(b.restored.map(e => ensureH(e))) });
    const r = applyRes(res, cmd + ' → DVD Rebar: thanh chép nhận thay / trả lại', into); sum(r); EV.last = { op: b.erased.length ? 'ERASE' : 'OOPS', res };
    if(r.mod) DVDCAD.log('DVD Rebar: ' + cmd + ' — cập nhật ' + r.mod + ' đối tượng thép liên kết (bản chép nhận thay thanh gốc đã xoá / trả lại).');
  }
  if(b.moved.length && has('editBar')){
    for(const p of b.moved){ const e = DVDCAD.live(p.after); if(!e) continue; const g = geomOf(e);
      const res = await call('editBar', { handle: ensureH(e), xdata: rx(e), geom: g, edit: { path: g.pts.map((q, i) => [q[0], q[1], g.bulges ? g.bulges[i] || 0 : 0]), closed: !!g.closed }, context: rebarObjs().map(x => itemOf(x)) });
      sum(applyRes(res, cmd + ' → DVD Rebar: thanh ' + (rkv(e).MARK || '') + ' đổi hình', into)); EV.last = { op: 'PATH', res };
      DVDCAD.log('DVD Rebar: ' + cmd + ' — thanh ' + (rkv(e).MARK || '?') + ' đổi hình' + (res && res.cutLength ? ', chiều dài cắt ' + fmtN(res.cutLength, 0) + ' mm' : '') + (res && res.message ? ' · ' + res.message : '') + '.'); }
  }
  return out; }
// lõi có giao thức proto 2 (lệnh sửa từng thanh) — nạp lõi nếu chưa
async function coreV2(){ try{ if(!CORE.ready) await escable(core()); }catch(_){ return false; } return canV3(); }
function startWatch(){ if(EV.on || !DVDCAD.on) return; EV.on = true; DVDCAD.on('commandEnded', onCmdEnded); DVDCAD.on('commandWillStart', onWillStart); DVDCAD.on('doubleclick', onDbl); DVDCAD.on('drawingLoaded', onLoaded); }
function stopWatch(){ if(!EV.on || !DVDCAD.off) return; EV.on = false; DVDCAD.off('commandEnded', onCmdEnded); DVDCAD.off('commandWillStart', onWillStart); DVDCAD.off('doubleclick', onDbl); DVDCAD.off('drawingLoaded', onLoaded); }
function onLoaded(){ HSEQ = 0; }
// thanh của một đối tượng: chính nó (REBAR), hoặc thanh mà tag / đường rải / nhãn đoạn trỏ tới (1005 REBAR)
function barOf(e){ if(!e || !rx(e)) return null; const t = rtype(e); if(t === 'REBAR') return e; if(t === 'TAG' || t === 'DIST' || t === 'BARLBL'){ const b = byH(rkv(e).REBAR); return b && rtype(b) === 'REBAR' ? b : null; } return null; }
function onDbl(ev){ const b = barOf(ev.entity);
  // G3 (05/12): có bảng Thuộc tính neo → nhấp đúp mở bảng (thanh: Φ / số lượng / khoảng cách; khung / đường bao cấu kiện: thông số) thay hộp thoại
  if(dockProps()){ const r = b ? null : recOfEnt(ev.entity); if(!b && !r) return; ev.preventDefault();
    try{ if(!DVDCAD.propertiesPalette()) DVDCAD.propertiesPalette(true); }catch(_){}
    setTimeout(() => { try{ if(b) DVDCAD.setSelection([b]); else if(!selectInserts(r, { noZoom: true })) pushSelection([]); }catch(_){} }, 0); return; }
  if(!b) return; ev.preventDefault(); EV.pick = b; setTimeout(() => DVDCmd.run('DVDSUATHANH'), 0); }

/* ---- lệnh sửa từng thanh */
async function pickBar(C, msg){ let b = EV.pick && DVDCAD.live(EV.pick); EV.pick = null; if(b) return (EV.lastPick = b);
  const pre = [...new Set(takePre().map(barOf).filter(Boolean))]; if(pre.length === 1) return (EV.lastPick = pre[0]);
  const r = await A.getEnt(msg || 'Chọn thanh thép DVD Rebar (hoặc tag của thanh)', { filter: e => !!barOf(e) }); return (EV.lastPick = r && r.ent ? barOf(r.ent) : null); }
// chọn sẵn trước lệnh (chụp lúc lệnh bắt đầu — DVDCAD chuyển chọn sẵn vào lệnh)
function takePre(){ const p = (EV.pre || []).map(e => DVDCAD.live(e)).filter(Boolean); EV.pre = null; return p; }
function onWillStart(ev){ if(!ev.nested && /^(DVDSUATHANH|DVDTHONGTINTHEP|DVDCHEPTHEP)$/.test(String(ev.command || ''))){ try{ EV.pre = [...selEnts]; }catch(_){ EV.pre = null; } } }
const descText = d => (Array.isArray(d && d.lines) ? d.lines : String((d && d.text) || '').split('\n')).filter(Boolean);
async function cmdEditBar(C){
  try{
    const b = await pickBar(C); if(!b) return;
    if(!(await coreV2())){ C.log('DVDSUATHANH: lõi DVD Rebar chưa có giao thức sửa từng thanh (proto 2) — cập nhật trang DVD Rebar web.'); return; }
    const k = rkv(b), g = geomOf(b); const d = await call('describeBar', { xdata: rx(b), geom: g, handle: ensureH(b) });
    const L = descText(d), sp = +(d && d.spacing != null ? d.spacing : k.SPACING) || 0;
    const v0 = { dia: +(d && d.dia != null ? d.dia : k.DIA) || 0, count: +(d && d.count != null ? d.count : k.COUNT) || 0, spacing: sp };
    const html = CSS + '<div class="dvdr-pd" style="min-height:0;display:block" translate="no"><div style="margin-bottom:8px;white-space:pre-wrap;color:#9aa4b2">' + esc(L.join('\n')) + '</div>'
      + '<div class="row"><label>Đường kính Φ</label><input type="text" data-k="dia" value="' + esc(v0.dia) + '" inputmode="decimal"><span class="u">mm</span></div>'
      + '<div class="row"><label>Số lượng (một cấu kiện)</label><input type="text" data-k="count" value="' + esc(v0.count) + '" inputmode="numeric"><span class="u">thanh</span></div>'
      + (sp > 0 ? '<div class="row"><label>Khoảng cách</label><input type="text" data-k="spacing" value="' + esc(sp) + '" inputmode="decimal"><span class="u">mm</span></div>' : '') + '<div class="ferr" data-err></div></div>';
    const vals = await new Promise(res => { A.dialog({ title: 'DVD Rebar — sửa thanh ' + (k.MARK || '') + (k.MEMBER ? ' (' + k.MEMBER + ')' : ''), html, okText: 'Sửa', help: false, cancel: () => res(null),
      ok: r => { const o = {}; for(const i of r.querySelectorAll('[data-k]')){ const v = +String(i.value).replace(',', '.'); if(!(v > 0)){ r.querySelector('[data-err]').textContent = 'Giá trị phải > 0.'; return false; } o[i.dataset.k] = v; } res(o); } }); });
    if(!vals){ C.log('*Huỷ*'); return; }
    const edit = {}; for(const kk of Object.keys(vals)) if(Math.abs(vals[kk] - v0[kk]) > 1e-9) edit[kk] = kk === 'count' ? Math.round(vals[kk]) : vals[kk];
    if(!Object.keys(edit).length){ C.log('DVDSUATHANH: không đổi gì.'); return; }
    const res = await call('editBar', { handle: ensureH(b), xdata: rx(b), geom: g, edit, context: rebarObjs().map(x => itemOf(x)) });
    const r = applyRes(res, 'DVDSUATHANH: thanh ' + (k.MARK || '') + ' ' + Object.entries(edit).map(([a, v]) => a + '=' + v).join(' '));
    EV.last = { op: 'EDIT', res };
    C.log('DVDSUATHANH: thanh ' + (k.MARK || '?') + ' — ' + Object.entries(edit).map(([a, v]) => ({ dia: 'Φ', count: 'số lượng ', spacing: 'khoảng cách ' }[a] || a) + v).join(', ') + ' · sửa ' + r.mod + ', thêm ' + r.add + ', xoá ' + r.del + ' đối tượng' + (res && res.cutLength ? ' · chiều dài cắt ' + fmtN(res.cutLength, 0) + ' mm' : '') + '. U: trả lại.');
  }catch(err){ report(C, err, 'DVDSUATHANH'); }
}
async function cmdBarInfo(C){
  try{
    let sel = takePre().map(barOf).filter(Boolean);
    if(!sel.length){ const r = await A.getSel('Chọn thanh thép cần xem thông tin', { filter: e => !!barOf(e) }); sel = (r.sel || []).map(barOf).filter(Boolean); }
    sel = [...new Set(sel)]; if(!sel.length) return;
    const v2 = await coreV2(); EV.lastInfo = [];
    for(const b of sel.slice(0, 12)){ const k = rkv(b);
      let L = ['Thanh ' + (k.MARK || '?') + ' · Φ' + k.DIA + ' · ' + k.COUNT + ' thanh' + (+k.SPACING > 0 ? ' a' + k.SPACING : '') + ' · ' + (k.MEMBER || '') + (String(k.DETAIL || '0') !== '0' ? ' · hình thể hiện' : '')];
      if(v2 && has('describeBar')){ try{ L = descText(await call('describeBar', { xdata: rx(b), geom: geomOf(b), handle: ensureH(b) })); }catch(_){} }
      const cps = rebarObjs().filter(x => x !== b && String(rkv(x).SRC || '').toUpperCase() === hOf(b));
      EV.lastInfo.push(L.join(' · ')); C.log('DVDTHONGTINTHEP: ' + L.join(' · ') + (cps.length ? ' · ' + cps.length + ' hình thể hiện trỏ về thanh này' : '') + (k.SRC ? ' · thanh gốc ' + (byH(k.SRC) ? 'còn' : 'đã xoá') : '')); }
    if(sel.length > 12) C.log('DVDTHONGTINTHEP: … ' + (sel.length - 12) + ' thanh nữa.');
    const r = await A.getKw('Thông tin thanh thép', { kw: [{ k: 'ChonGoc', t: 'ChonGoc' }, { k: 'ChonBanSao', t: 'ChonBanSao' }, { k: 'Thoat', t: 'Thoat' }], def: 'Thoat' });
    const kw = String((r && r.kw) || 'Thoat');
    if(/^ChonGoc$/i.test(kw) || /^ChonBanSao$/i.test(kw)){ const hs = new Set(sel.map(hOf));
      const pick = /^ChonGoc$/i.test(kw) ? sel.map(b => byH(rkv(b).SRC)).filter(Boolean) : rebarObjs().filter(x => hs.has(String(rkv(x).SRC || '').toUpperCase()));
      EV.lastSelect = pick; setTimeout(() => { try{ selEnts.clear(); for(const e of pick) for(const p of partsOf(e)) selEnts.add(p); DVDCmd.refreshPalette && DVDCmd.refreshPalette(true); draw(); }catch(_){} }, 0);   // sau khi lệnh kết thúc (kết thúc lệnh xoá chọn)
      C.log('DVDTHONGTINTHEP: chọn ' + pick.length + (/^ChonGoc$/i.test(kw) ? ' thanh gốc.' : ' hình thể hiện.')); }
  }catch(err){ report(C, err, 'DVDTHONGTINTHEP'); }
}
async function cmdCopyBars(C){
  const pre = takePre();   // chọn sẵn → COPY dùng luôn
  const r = await A.getKw('Thép chép bằng COPY / MIRROR / ARRAY ngay sau lệnh này', { kw: [{ k: 'HienThi', t: 'HienThi' }, { k: 'ThongKe', t: 'ThongKe' }], def: 'HienThi' });
  if(!r || (!r.kw && !r.none)) return; const kw = String(r.kw || 'HienThi');
  EV.nextCopy = /^ThongKe$/i.test(kw) ? 'Thống kê thêm như trước' : 'Thể hiện, không thống kê';
  C.log('DVDCHEPTHEP: lần chép thép kế tiếp — ' + (/^ThongKe$/i.test(kw) ? 'bản chép thống kê thêm như thanh thường' : 'bản chép là hình thể hiện liên kết thanh gốc, không thống kê') + '. Chạy COPY…');
  setTimeout(() => { try{ selEnts.clear(); for(const e of pre) if(ME().includes(e)) selEnts.add(e); }catch(_){} DVDCmd.run('COPY'); }, 0); }
async function cmdMode(C){
  const r = await A.getKw('Cách chèn cấu kiện mới [Roi = thực thể rời như AutoCAD / Khoi = một khối DVDR_…] <' + (looseMode() ? 'Roi' : 'Khoi') + '>', { kw: [{ k: 'Roi', t: 'Roi' }, { k: 'Khoi', t: 'Khoi' }], def: looseMode() ? 'Roi' : 'Khoi' });
  if(!r || !r.kw) return; put(KEY.mode, /^Khoi$/i.test(r.kw) ? 'block' : null); C.log('DVD Rebar: cấu kiện mới chèn ' + (looseMode() ? 'thành thực thể rời (thép mang XDATA DVDRebar, sửa từng thanh)' : 'thành một khối DVDR_… (cách cũ)') + '.'); }

/* ---- thống kê từ thanh trên bản vẽ (T7) */
function barItems(){ return rebarObjs().filter(e => rtype(e) === 'REBAR').map(e => ({ handle: ensureH(e), xdata: rx(e), geom: geomOf(e) })); }
async function barsSchedule(bars, items, title, opt){
  const a = await call('scheduleBars', Object.assign({ items: bars, title }, opt || {}));
  if(!items.length) return a;
  const b = await call('schedule', Object.assign({ items, title }, opt || {}));
  const kg = Math.round(((+a.totalKg || 0) + (+b.totalKg || 0)) * 100) / 100, dia = new Map();
  for(const x of (a.byDia || []).concat(b.byDia || [])){ const d = dia.get(x.dia) || { dia: x.dia, bars: 0, m: 0, kg: 0 }; d.bars += x.bars; d.m += x.m; d.kg += x.kg; dia.set(x.dia, d); }
  return { members: (a.members | 0) + (b.members | 0), totalKg: kg, totalText: fmtN(kg, 2), groups: (a.groups || []).concat(b.groups || []), byDia: [...dia.values()].sort((p, q) => p.dia - q.dia),
    failed: (a.failed || []).concat(b.failed || []), notes: (a.notes || []).concat(b.notes || [], ['Gồm ' + bars.length + ' thanh đọc trên bản vẽ + ' + items.length + ' cấu kiện kiểu khối / nạp từ bản vẽ AutoCAD (tính theo thông số).']),
    denied: a.denied || b.denied || null, csvDenied: a.csvDenied || b.csvDenied || null, packet: a.packet || b.packet || null, csv: a.csv || b.csv ? [a.csv, b.csv].filter(Boolean).join('\n') : null }; }
// chèn rời gói v3: điểm chèn (kéo thấy hình) → thực thể + nhóm; dữ liệu cấu kiện r (r.loose) ghi sau khi chèn
async function insertLoose(C, r, d, tx){
  const b = d.base && num(d.base.x) && num(d.base.y) ? d.base : { x: 0, y: 0 };
  const p = await A.getPoint('Điểm chèn ' + r.catalog + ' ' + r.name + ' (góc trái dưới, thực thể rời)', { rubber: false, preview: dragPreview(d, q => ({ x: q.x - b.x, y: q.y - b.y })) });
  if(!p || !p.pt) return false;
  placeLoose(r, d, p.pt, tx); return true; }
// DVDSUA cấu kiện rời: vẽ lại mọi đối tượng của nhóm tại chỗ (cùng độ dời lõi → bản vẽ); Đợt 176 T: giữ thanh sửa tay (redrawKeep)
async function editLoose(C, r, res){
  const old = looseEnts(r), at0 = r.loose.at || [0, 0];
  const rr = await renderKeep176(r, res.xml, r.xml, old, at0); const d = rr.packet;
  const err = check(d); if(err) throw new CoreError('bad', 'gói hình không hợp lệ — ' + err);
  if(d.v !== 3) throw new CoreError('bad', 'lõi không trả gói v3 cho cấu kiện rời');
  const tx = dataTx([]); const g0 = r.loose.group ? gList().find(x => x.name === r.loose.group) : null;
  if(g0){ gList().splice(gList().indexOf(g0), 1); tx.onUndo(() => { if(!gList().includes(g0)) gList().push(g0); }); tx.onRedo(() => { const i = gList().indexOf(g0); if(i >= 0) gList().splice(i, 1); }); }
  const kept = keepEnts176(old, rr), del = old.filter(e => !kept.includes(e));
  r.xml = res.xml; r.name = res.name; r.mod = new Date().toISOString();
  const b0 = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 };
  mine(old); const n = placeLoose(r, d, { x: b0.x + at0[0], y: b0.y + at0[1] }, tx, del, { ents: kept, remap: rr.remap || {}, dropGroups: [g0 && g0.name] });
  tx.end(); EV.lastKeep = rr.report || null;
  return { n: 1, counts: rr.counts + ' · ' + old.length + ' → ' + (n + kept.length) + ' đối tượng rời' + keepNote176(rr) }; }

/* ======================================================================= lệnh */
const KW = { Beam: 'Dam', Column: 'Cot', PileCap: 'MongCoc', Isolated: 'MongDon', Strip: 'MongBang', Wall: 'Vach', Core: 'VachLoi', Stair: 'CauThang' };
// ---- Đợt 176 K: từ khoá theo mã loại (các loại cùng nhóm Studio — bể / tường chắn…, thang đặc biệt, loại không có Studio — không trùng từ khoá)
const KWK = { tank: 'Be', retaining_wall: 'TuongChan', parapet: 'Parapet', gutter: 'SeNo', canopy: 'OVang', steps: 'TamCap', spiral_stair: 'ThangXoan', winder_stair: 'ThangReQuat',
  limon_stair: 'ThangLimon', cantilever_stair: 'ThangCX', lintel: 'LanhTo', pile_cage: 'LongCoc', taper_wall: 'VachVat', diaphragm_wall: 'TuongVay', raft: 'MongBe', tie_beam: 'GiangMong' };
const kwOf = x => KWK[x.kind] || KW[x.studio] || x.kind;
const catOf = k => (CORE.kinds || []).find(x => x.kind === k) || null;
function uniqueName(kind, prefix){ prefix = prefix || 'CK'; for(let i = 1; i < 10000; i++){ const n = prefix + i; if(!findRec(kind, n)) return n; } return prefix + Date.now().toString(36); }
const dupMsg = (cat, name) => 'Bản vẽ đã có ' + String(cat || 'cấu kiện').toLowerCase() + ' tên ' + name + ' — đặt tên khác (hoặc DVDSUA để sửa cấu kiện đó).';

// G2: cấu kiện mới từ bảng Thuộc tính (preset.tt) → báo kết quả cho bảng: chèn xong = "applied" + chọn cấu kiện; huỷ / lỗi = "error" (bảng giữ thông số để thử lại)
async function drawNew(C, kindId, preset, tweak){
  const tp = !preset && DK.preset && DK.preset.tt ? DK.preset : null, n0 = DB.members.length;
  await drawNew0(C, kindId, preset, tweak);
  if(!tp) return;
  const r = DB.members.length > n0 ? DB.members[DB.members.length - 1] : null;
  if(!r){ bangPost(DK.ids.tt, { op: 'error', message: 'Chưa chèn (huỷ hoặc lỗi — xem dòng lệnh). Bấm "Lưu · chèn…" để chọn lại điểm chèn.' }); return; }
  DK.newForm = null;
  bangPost(DK.ids.tt, { op: 'applied', xml: r.xml, name: r.name });
  setTimeout(() => { try{ selectInserts(r); }catch(_){} }, 0);
}
async function drawNew0(C, kindId, preset, tweak){
  // W2: bảng neo — loại chọn ở bảng Dự án (DK.newKind), hoặc chèn cấu kiện của dự án web (preset = { kind, name, xml }: bỏ hộp thoại thông số)
  if(!kindId && DK.newKind){ kindId = DK.newKind; DK.newKind = null; }
  if(!preset && DK.preset){ preset = DK.preset; DK.preset = null; kindId = preset.kind; }
  try{
    const ks = await kinds();
    let k = kindId ? ks.find(x => x.kind === kindId) : null;
    if(!kindId){ const can = ks.filter(x => x.create && x.draw); if(!can.length){ C.log('DVD Rebar: lõi chưa có loại nào vẽ được.'); return; }
      const kw = can.map(x => ({ k: kwOf(x).replace(/[^a-z0-9]/gi, '').toUpperCase(), t: kwOf(x) }));   // Đợt 176 K: kwOf
      const r = await A.getKw('Loại cấu kiện [' + can.map(x => kwOf(x) + ' = ' + x.catalog).join(' · ') + ']', { kw, def: kw[0].t });
      if(!r) return; let i = kw.findIndex(x => x.k === String(r.kw || '').toUpperCase() || x.t === r.kw); if(i < 0 && r.none) i = 0; if(i < 0) return; k = can[i]; }
    if(!k){ C.log('DVD Rebar: lõi không có loại ' + kindId + '.'); return; }
    if(!k.create || !k.draw){ C.log('DVD Rebar: ' + k.catalog + ' — bản web chưa ' + (!k.create ? 'tạo' : 'vẽ') + ' được loại này.'); return; }
    if(preset && findRec(k.kind, preset.name)){ C.log('DVD Rebar: ' + dupMsg(k.catalog, preset.name)); return; }
    const res = preset ? { xml: preset.xml, name: preset.name }
      : await paramDialog({ title: k.catalog, member: await newMember(k, tweak), okText: 'Vẽ…', checkName: n => findRec(k.kind, n) ? dupMsg(k.catalog, n) : null });
    if(!res) { C.log('*Huỷ*'); return; }
    const loose = looseMode() && canV3();
    const rr = await call('render', { kind: k.kind, xml: res.xml, v: loose ? 3 : PACKET_V });
    const err = check(rr.packet); if(err){ C.log('DVD Rebar: gói hình không hợp lệ — ' + err); return; }
    const r = { kind: k.kind, catalog: k.catalog, name: res.name, xml: res.xml, block: uniqueBlock(blockNameFor(k.kind, res.name), null), base: null, mod: new Date().toISOString() };
    if(loose && rr.packet.v === 3){
      const tx = dataTx([]);
      if(!(await insertLoose(C, r, rr.packet, tx))){ C.log('*Huỷ* (chưa lưu ' + k.catalog + ' ' + r.name + ')'); return; }
      DB.members.push(r); tx.end();
      C.log('DVD Rebar: ' + k.catalog + ' ' + r.name + ' — ' + rr.counts + ' · ' + r.loose.n + ' đối tượng rời, nhóm ' + r.loose.group + ' · thép sửa từng thanh (nhấp đúp), chép / xoá giữ liên kết · DVDSUA vẽ lại cả cấu kiện.');
      return; }
    const tx = dataTx([r.block]);
    if(!(await insertMember(C, r, rr.packet))){ C.log('*Huỷ* (chưa lưu ' + k.catalog + ' ' + r.name + ')'); return; }
    DB.members.push(r); tx.end();
    C.log('DVD Rebar: ' + k.catalog + ' ' + r.name + ' — ' + rr.counts + ' · khối ' + r.block + ' · dữ liệu lưu trong bản vẽ (DVDSUA để sửa).' + (looseMode() && !canV3() ? ' (Lõi DVD Rebar chưa có giao thức proto 2 — chèn thành khối như cũ.)' : ''));
  }catch(err){ report(C, err); }
}
// ---- Đợt 176 S: cấu kiện mới của lõi, sửa thông số trước hộp thoại (sàn phẳng: FlatSlab = True qua RPC set như người dùng tích ô)
async function newMember(k, tweak){
  let m = await call('new', { kind: k.kind, name: uniqueName(k.kind, k.prefix) });
  // tweak: [ô, chữ, đường dẫn?] = set; ['+', danh sách] = listAdd
  for(const [field, text, path] of (tweak || [])){ const r = field === '+' ? await call('listAdd', { kind: k.kind, xml: m.xml, path: '', field: text }) : await call('set', { kind: k.kind, xml: m.xml, path: path || '', field, text });
    if(!r.fieldError) m = Object.assign({}, m, { xml: r.xml, name: r.name, sheet: r.sheet, error: r.error || null }); }
  return m;
}
// tên khối chưa dùng cho cấu kiện khác (tên khác nhau có thể ra cùng một chuỗi sau khi thay ký tự cấm)
function uniqueBlock(n, self){ const taken = b => DB.members.some(x => x !== self && String(x.block).toUpperCase() === b.toUpperCase()); if(!taken(n)) return n; for(let i = 2; i < 1000; i++) if(!taken(n + '_' + i)) return n + '_' + i; return n + '_' + Date.now().toString(36); }

async function editMember(C, r, res){
  // res: { xml, name } mới; vẽ lại mọi bản chèn tại chỗ
  if(r.loose && canV3()) return editLoose(C, r, res);
  const rr = await call('render', { kind: r.kind, xml: res.xml });
  const err = check(rr.packet); if(err) throw new CoreError('bad', 'gói hình không hợp lệ — ' + err);
  const oldBlock = r.block, renamed = mkey(r.kind, res.name) !== mkey(r.kind, r.name);
  const tx = dataTx([oldBlock]);
  const src = renamed ? srcEnts(r) : [];   // hình AutoCAD gốc còn liên kết: đổi tên thì gắn lại dấu theo tên mới
  r.xml = res.xml; r.name = res.name; r.mod = new Date().toISOString();
  if(renamed){ r.block = uniqueBlock(blockNameFor(r.kind, res.name), r); tx.block(r.block); if(src.length) stampSrc(src, r, tx); }
  const n = redrawInserts(r, rr.packet, oldBlock, r.catalog + ' ' + r.name + ': vẽ lại' + (renamed ? ' (đổi tên, khối ' + r.block + ')' : ''));
  tx.end();
  return { n, counts: rr.counts };
}

/**
 * Bước 3b: điểm gốc để vẽ lại hình AutoCAD gốc bằng lõi — toạ độ của lõi + P = toạ độ bản vẽ (DVD Rebar AutoCAD vẽ bằng cùng hàm vẽ tại điểm gốc ghi trong nhóm,
 * XDATA X / Y; dầm / móng / đài cọc: cả LinkX / LinkY của mô hình). Không có điểm gốc, hoặc hình gốc đã bị dời xa (khung bao lệch > 25 % cỡ hình): khớp góc trái trên khung bao.
 */
function srcBase(r, d, ents){
  const bb = bboxOf(ents), pb = Array.isArray(d.bbox) && d.bbox.length === 4 ? d.bbox : null, s = r.src || {};
  const at = Array.isArray(s.at) && s.at.length === 2 ? { x: +s.at[0], y: +s.at[1], how: 'điểm gốc trong nhóm ' + (s.group || '') } : (Array.isArray(s.link) && s.link.length === 2 ? { x: +s.link[0], y: +s.link[1], how: 'LinkX / LinkY của mô hình' } : null);
  // lệch: cạnh trái + cạnh trên hoặc dưới gần hơn (hình của lõi có thể gọn / dài hơn hình gốc ở phần mặt cắt, bảng phía dưới)
  const devOf = (x, y) => Math.max(Math.abs(pb[0] + x - bb[0]), Math.min(Math.abs(pb[3] + y - bb[3]), Math.abs(pb[1] + y - bb[1])));
  if(at && bb && pb){ const size = Math.max(bb[2] - bb[0], bb[3] - bb[1], 1), dev = devOf(at.x, at.y);
    at.dev = dev; if(dev <= 0.25 * size) return at;
    return { x: bb[0] - pb[0], y: bb[3] - pb[3], how: 'khớp góc trái trên khung bao (hình gốc lệch ' + Math.round(dev) + ' mm so với điểm gốc — đã bị dời?)', dev }; }
  if(at) return at;
  if(bb && pb) return { x: bb[0] - pb[0], y: bb[3] - pb[3], how: 'khớp góc trái trên khung bao (không có điểm gốc)' };
  return null;
}
// vẽ lại cấu kiện nạp từ bản vẽ AutoCAD: xoá hình gốc đã liên kết, chèn khối DVDR_… tại cùng vị trí (cùng mọi bản chèn khối đã có), một UNDO (cả dữ liệu)
async function editSource(C, r, res, label){
  const rr = await call('render', { kind: r.kind, xml: res.xml });
  const err = check(rr.packet); if(err) throw new CoreError('bad', 'gói hình không hợp lệ — ' + err);
  const src = srcEnts(r); const P = srcBase(r, rr.packet, src);
  if(!P) throw new CoreError('bad', 'không xác định được vị trí hình gốc của ' + r.catalog + ' ' + r.name + '.');
  const oldBlock = r.block, renamed = mkey(r.kind, res.name) !== mkey(r.kind, r.name);
  const tx = dataTx([oldBlock]);
  r.xml = res.xml; r.name = res.name; r.mod = new Date().toISOString();
  if(renamed){ r.block = uniqueBlock(blockNameFor(r.kind, res.name), r); tx.block(r.block); }
  const ins = insertsOf(oldBlock); r.base = r.base || [0, 0];
  ensureLayers(rr.packet); defineBlock(r, rr.packet);
  const del = src.slice(), add = [];
  for(const [gid, mem] of ins){ const m = mem[0].bm; del.push(...mem); add.push(...placeEnts(r, rr.packet, { src: m.src || 'file', lay: m.lay, a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f }, gid)); }
  if(src.length){ const M = { src: 'file', lay: (A.LS && A.LS.cur) || '0', a: 1, b: 0, c: 0, d: 1, e: P.x + r.base[0], f: P.y + r.base[1] }; add.push(...placeEnts(r, rr.packet, M, A.newGroupId('B'))); }
  if(oldBlock !== r.block){ try{ const defs = window._dvdBlocks; if(defs && defs[oldBlock] && defs[oldBlock]._dvdrebar) delete defs[oldBlock]; }catch(_){} }
  r.src = Object.assign({}, r.src, { replaced: r.mod, removed: src.length, placed: [P.x, P.y] });
  A.commit({ del, add }, (label || 'DVDSUA') + ': ' + r.catalog + ' ' + r.name + ' — hình AutoCAD gốc (' + src.length + ' đối tượng) → khối ' + r.block);
  tx.end();
  return { removed: src.length, inserts: ins.size, counts: rr.counts, how: P.how, dev: P.dev, block: r.block };
}

/* ---- Đợt 176 T (W3 — T6): vẽ lại cấu kiện GIỮ SỬA TAY. Lõi (RPC redrawKeep, RedrawKeep176) vẽ lại thông số CŨ làm "bản như vẽ", so với thép của cấu kiện trên bản vẽ →
   sửa tay (Φ / số lượng / khoảng cách / kéo nút / xoá / thanh thêm) → áp lại lên gói của thông số mới; trả keep (đối tượng giữ) + remap (handle thanh cũ → thanh mới trong gói).
   Lõi chưa có redrawKeep / bản vẽ không so được: như trước (vẽ lại cả cấu kiện). Hình AutoCAD gốc (DVDNAPBANVE) ở chế độ rời: vẽ lại thành thép rời tại chỗ (không gom khối). */
const memberItems176 = ents => { const seen = new Set(), out = []; for(const e of ents || []){ if(!e) continue; const k = e.grp || e; if(seen.has(k) || !isRebarObj(e)) continue; seen.add(k); out.push(itemOf(e)); } return out; };
async function renderKeep176(r, xml, oldXml, ents, at){
  if(has('redrawKeep') && oldXml){
    try{ return await call('redrawKeep', { kind: r.kind, xml, oldXml, items: memberItems176(ents), at: [+at[0] || 0, +at[1] || 0] }, 120000); }
    catch(err){ if(err && (err.code === 'denied' || err.code === 'invalid' || err.code === 'cancel')) throw err; DVDCAD.log('DVD Rebar: vẽ lại giữ sửa tay lỗi (' + (err.message || err) + ') — vẽ lại cả cấu kiện như trước.'); } }
  return await call('render', { kind: r.kind, xml, v: 3 }); }
// đối tượng cũ giữ lại (mọi phần của khối chèn / kích thước có handle trong keep)
function keepEnts176(old, rr){ const kh = new Set(((rr && rr.keep) || []).map(h => String(h).toUpperCase())); return kh.size ? old.filter(e => kh.has(String(hOf(e) || '').toUpperCase())) : []; }
function keepNote176(rr){ const k = rr && rr.report; if(!k) return ' (lõi chưa có vẽ lại giữ sửa tay)';
  if(!k.comparable) return k.expected ? ' · không giữ sửa tay: ' + (k.summary || 'hình trên bản vẽ khác hình lõi vẽ') : '';
  const a = []; if(k.data) a.push(k.data + ' sửa Φ / số lượng / khoảng'); if(k.shape) a.push(k.shape + ' sửa hình'); if(k.erased) a.push(k.erased + ' thanh đã xoá không vẽ lại'); if(k.kept) a.push(k.kept + ' đối tượng thêm giữ nguyên');
  return a.length ? ' · giữ sửa tay: ' + a.join(', ') + (k.lost ? ' · ' + k.lost + ' sửa tay không áp được (xem nhật ký)' : '') : ' · không có sửa tay'; }
// hình AutoCAD gốc → thép rời tại chỗ (giữ sửa tay trên hình gốc), một UNDO; nhóm AutoCAD gốc bỏ khỏi bản vẽ, nhóm DVDR_… mới mang XDATA liên kết như AutoCAD
async function editSourceLoose176(C, r, res, label){
  const src = srcEnts(r), s = r.src || {};
  let at = Array.isArray(s.at) && s.at.length === 2 ? [+s.at[0], +s.at[1]] : (Array.isArray(s.link) && s.link.length === 2 && s.link[0] != null ? [+s.link[0], +s.link[1]] : null);
  let rr = await renderKeep176(r, res.xml, r.xml, src, at || [0, 0]);
  const P = srcBase(r, { bbox: rr.bbox }, src) || (at ? { x: at[0], y: at[1], how: 'điểm gốc trong nhóm' } : null);
  if(!P) throw new CoreError('bad', 'không xác định được vị trí hình gốc của ' + r.catalog + ' ' + r.name + '.');
  if(!at || Math.abs(P.x - at[0]) > 1e-6 || Math.abs(P.y - at[1]) > 1e-6){ at = [P.x, P.y]; rr = await renderKeep176(r, res.xml, r.xml, src, at); }   // điểm gốc khác: so lại tại điểm đúng
  const d = rr.packet, err = check(d); if(err) throw new CoreError('bad', 'gói hình không hợp lệ — ' + err);
  if(d.v !== 3) throw new CoreError('bad', 'lõi không trả gói v3');
  const tx = dataTx([]); const kept = keepEnts176(src, rr), del = src.filter(e => !kept.includes(e));
  const og = s.group ? gList().find(g => String(g.name).toUpperCase() === String(s.group).toUpperCase()) : null;
  if(og){ const i0 = gList().indexOf(og); gList().splice(i0, 1); tx.onUndo(() => { if(!gList().includes(og)) gList().splice(Math.min(i0, gList().length), 0, og); }); tx.onRedo(() => { const i = gList().indexOf(og); if(i >= 0) gList().splice(i, 1); }); }
  r.xml = res.xml; r.name = res.name; r.mod = new Date().toISOString();
  const b0 = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 };
  mine(src); const n = placeLoose(r, d, { x: b0.x + at[0], y: b0.y + at[1] }, tx, del, { ents: kept, remap: rr.remap || {}, dropGroups: [s.group], strip: true });
  r.src = Object.assign({}, r.src, { replaced: r.mod, removed: del.length, placed: [at[0], at[1]], loose: true });
  tx.end(); EV.lastKeep = rr.report || null;
  return { removed: del.length, kept: kept.length, n, counts: rr.counts + keepNote176(rr), how: P.how, dev: P.dev, group: r.loose.group };
}
// sửa cấu kiện theo cách nó đang có trên bản vẽ (DVDSUA, bảng Thuộc tính): thép rời / hình AutoCAD gốc / khối
async function editAny176(C, r, res, label){
  if(r.loose && canV3()){ const x = await editLoose(C, r, res); return { text: 'vẽ lại thép rời tại chỗ · ' + x.counts }; }
  if(srcEnts(r).length){
    if(looseMode() && canV3() && has('redrawKeep')){ const x = await editSourceLoose176(C, r, res, label);
      return { text: 'hình AutoCAD gốc (' + (x.removed + x.kept) + ' đối tượng) → ' + x.n + ' đối tượng thép rời tại chỗ, nhóm ' + x.group + ' (' + x.how + (x.dev != null ? ', lệch khung bao ' + Math.round(x.dev) + ' mm' : '') + ') · ' + x.counts }; }
    const x = await editSource(C, r, res, label);
    return { text: 'xoá ' + x.removed + ' đối tượng của hình AutoCAD gốc, chèn khối ' + x.block + ' tại chỗ (' + x.how + (x.dev != null ? ', lệch khung bao ' + Math.round(x.dev) + ' mm' : '') + ')' + (x.inserts ? ' · vẽ lại ' + x.inserts + ' bản chèn' : '') + ' · ' + x.counts }; }
  const x = await editMember(C, r, res); return { text: 'vẽ lại ' + x.n + ' bản chèn tại chỗ · ' + x.counts };
}

async function cmdEdit(C){
  try{
    if(!DB.members.length){ C.log('DVDSUA: bản vẽ chưa có cấu kiện DVD Rebar (DVDVEDAM / DVDVECOT / DVDVEMONGCOC / DVDVE; bản vẽ của DVD Rebar AutoCAD: DVDNAPBANVE trước).'); return; }
    const pick = await A.getEnt('Chọn khối DVD Rebar (hoặc hình DVD Rebar AutoCAD đã nạp) cần sửa', { filter: e => !!hitOf(e) });
    const e = pick && pick.ent; if(!e) return;
    const h = hitOf(e); if(!h){ C.log('DVDSUA: đối tượng không thuộc cấu kiện DVD Rebar nào có dữ liệu trong bản vẽ' + (xdApp(e, 'DVDRebar') || xdApp(e, 'DVDCAD') ? ' (hình của DVD Rebar AutoCAD: chạy DVDNAPBANVE để nạp).' : '.')); return; }
    const r = h.r;
    const m = await call('describe', { kind: r.kind, xml: r.xml });
    const res = await paramDialog({ title: r.catalog, member: m, okText: 'Vẽ lại', checkName: n => mkey(r.kind, n) !== mkey(r.kind, r.name) && findRec(r.kind, n) ? dupMsg(r.catalog, n) : null });
    if(!res){ C.log('*Huỷ*'); return; }
    const x = await editAny176(C, r, res, 'DVDSUA');   // Đợt 176 T: thép rời / hình gốc giữ sửa tay
    C.log('DVDSUA: ' + r.catalog + ' ' + r.name + ' — ' + x.text + '. U: trả lại.');
  }catch(err){ report(C, err, 'DVDSUA'); }
}

/* ======================================================================= bước 3b: nạp cấu kiện từ bản vẽ DVD Rebar bản AutoCAD (DVDNAPBANVE) */
const kvOf = items => { const o = {}; const L = Array.isArray(items) ? items : []; for(let i = 0; i + 1 < L.length; i += 2){ if(L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; } return o; };
// loại bản vẽ liên kết (XDATA TYPE của nhóm) → mã loại của lõi
const DRAW_KIND = { BEAMDRAW: 'beam', COLDRAW: 'column', PILECAPDRAW: 'pile_cap', WALLDRAW: 'wall', COREDRAW: 'core_wall', STAIRDRAW: 'stair', TAPERDRAW146: 'taper_wall', DWALLDRAW: 'diaphragm_wall' };
// ---- Đợt 176 K: loại cầu thang (KIND của STAIRDRAW), cấu kiện đặc biệt (KIND của SPECDRAW), lồng thép cọc (LINK126 KIND = COC), bộ lanh tô (Group DVDLANHTO_<bộ>, không XDATA)
const STAIR_KIND = { 'BẢN': 'stair', 'XOẮN': 'spiral_stair', 'RẺ QUẠT': 'winder_stair', 'LIMON': 'limon_stair', 'CÔNG XÔN': 'cantilever_stair' };
const SPEC_KIND = { BE: 'tank', TUONGCHAN: 'retaining_wall', PARAPET: 'parapet', SENO: 'gutter', OVANG: 'canopy', TAMCAP: 'steps' };
function linkGroups(){
  const out = []; let G = [];
  try{ G = (DVDCAD.groups ? DVDCAD.groups() : (A.agroupList ? A.agroupList() : [])) || []; }catch(_){}
  for(const g of G){ const xd = (g.xd || []).find(x => /^(DVDRebar|DVDCAD)$/i.test(x[0]));
    if(!xd && /^DVDLANHTO_/i.test(g.name || '')){ out.push({ kind: 'lintel', name: String(g.name).slice(10), group: g.name, handle: g.handle || '', handles: g.handles || [], at: null, legacy: false }); continue; }   // Đợt 176 K
    if(!xd) continue; const o = kvOf(xd[1]); const t = String(o.TYPE || '').toUpperCase();
    let kind = DRAW_KIND[t] || null; if(t === 'FOOTINGDRAW') kind = String(o.KIND || '').toUpperCase() === 'BANG' ? 'strip_footing' : 'isolated_footing';
    if(t === 'STAIRDRAW') kind = STAIR_KIND[String(o.KIND || 'Bản').toUpperCase()] || 'stair';   // Đợt 176 K
    if(t === 'SPECDRAW') kind = SPEC_KIND[String(o.KIND || '').toUpperCase()] || null;
    if(t === 'LINK126' && String(o.KIND || '').toUpperCase() === 'COC') kind = 'pile_cage';
    if(!kind) continue;
    const name = String(o.BEAM || o.COLUMN || o.CAP || o.WALL || o.CORE || o.STAIR || o.DWALL || o.NAME || '').trim();
    out.push({ kind, name, group: g.name, handle: g.handle || '', handles: g.handles || [], at: isFinite(+o.X) && isFinite(+o.Y) && o.X != null ? [+o.X, +o.Y] : null, legacy: /^DVDCAD$/i.test(xd[0]) }); }
  return out; }
// ô sàn khai báo bằng XDATA (TYPE = SLAB trên đường bao) — Đợt 176 S: lõi web có sàn (DVDTHEPSAN) nhưng chưa nạp ô sàn của bản vẽ AutoCAD
function slabDecls(){ const s = new Set(); for(const e of ME()){ const o = kvOf(xdApp(e, 'DVDRebar') || xdApp(e, 'DVDCAD')); if(String(o.TYPE || '') === 'SLAB') s.add(String(o.NAME || o.MEMBER || o.SLAB || '?')); } return s; }

async function cmdImport(C){
  try{
    const nod = (DVDCAD.namedObjects ? DVDCAD.namedObjects() : []).filter(n => /^(DVDRebar|DVDCAD)$/i.test(n.name));
    if(!nod.length){ C.log('DVDNAPBANVE: bản vẽ không có dữ liệu cấu kiện của DVD Rebar bản AutoCAD (từ điển NOD › DVDRebar; bản vẽ trước 03/11/2026: DVDCAD). Mở tệp DWG / DXF do DVD Rebar AutoCAD lưu.'); return; }
    C.log('DVDNAPBANVE: đọc dữ liệu ' + nod.map(n => n.name).join(' + ') + '…');
    const res = await call('importDwg', { nod });
    const groups = linkGroups(), usedG = new Set();
    // liên kết hình gốc: handle nhóm ghi trong mô hình (LinkGroup) → nhóm cùng handle; không có thì nhóm cùng loại + tên (XDATA của nhóm)
    const rows = res.members.map(m => {
      let g = m.link && m.link.group ? groups.find(x => x.handle && x.handle.toUpperCase() === String(m.link.group).toUpperCase() && !usedG.has(x.group)) : null;
      if(!g) g = groups.find(x => x.kind === m.kind && mkey(x.kind, x.name) === mkey(m.kind, m.name) && !usedG.has(x.group)) || null;
      if(g) usedG.add(g.group);
      const ents = g ? ME().filter(e => Array.isArray(e.agrp) && e.agrp.includes(g.group)) : [];
      return { m, g, ents, have: findRec(m.kind, m.name) };
    });
    const noLink = groups.filter(g => !usedG.has(g.group));
    const unsup = res.members.filter(m => !m.supported);
    const html = CSS + '<div class="dvdr-ql" translate="no"><div style="margin-bottom:6px;white-space:normal">Dữ liệu <b>' + esc(res.root || '?') + '</b>' + (res.legacy ? ' (bản vẽ trước 03/11/2026)' : '') + ': ' + res.members.length + ' cấu kiện. Chọn cấu kiện cần nạp — dữ liệu lưu vào bản vẽ (DVDCAD_DATA), hình AutoCAD gốc giữ nguyên tới khi DVDSUA vẽ lại.</div>'
      + '<div style="max-height:calc(100vh - 330px);overflow:auto"><table><thead><tr><th><input type="checkbox" data-all checked title="Chọn hết"></th><th>Loại</th><th>Tên</th><th>Nguồn</th><th>Hình AutoCAD gốc</th><th>Trong bản vẽ</th></tr></thead><tbody>'
      + rows.map((x, i) => { const ok = x.m.supported; return '<tr' + (ok ? '' : ' style="opacity:.6"') + '><td><input type="checkbox" data-i="' + i + '"' + (ok && !x.have ? ' checked' : '') + (ok ? '' : ' disabled') + '></td><td>' + esc(x.m.catalog) + '</td><td><b>' + esc(x.m.name) + '</b>' + (x.m.error ? '<div style="color:#ff9a6a;font-size:11px;white-space:normal">⚠ ' + esc(x.m.error) + '</div>' : '') + (ok ? '' : '<div style="color:#ff9a6a;font-size:11px">' + esc(x.m.note || 'chưa hỗ trợ') + '</div>') + '</td><td>' + esc(x.m.source) + '</td>'
        + '<td>' + (x.g ? esc(x.g.group) + '<div style="color:#9aa4b2;font-size:11px">' + x.ents.length + ' đối tượng' + (x.g.at ? ' · gốc ' + Math.round(x.g.at[0]) + ', ' + Math.round(x.g.at[1]) : '') + '</div>' : '<span style="color:#9aa4b2">— (chỉ dữ liệu)</span>') + '</td>'
        + '<td>' + (x.have ? 'đã có <label style="white-space:nowrap"><input type="checkbox" data-rep="' + i + '"> thay</label>' : 'mới') + '</td></tr>'; }).join('') + '</tbody></table></div>'
      + (noLink.length ? '<div style="margin-top:6px;color:#9aa4b2;white-space:normal">Nhóm hình không có cấu kiện trong dữ liệu: ' + esc(noLink.map(g => g.group).join(', ')) + '</div>' : '')
      + '<div style="margin-top:6px;color:#9aa4b2;white-space:normal">Chưa nạp được (giữ nguyên trong bản vẽ): ' + esc(res.raw.map(r => r.key + (r.count ? ' (' + r.count + ')' : '')).join(', ') || 'không có') + (unsup.length ? ' · ' + unsup.length + ' cấu kiện loại web chưa sửa được' : '') + '.</div>'
      + '<div style="color:#9aa4b2;white-space:normal">' + res.notes.map(esc).join('<br>') + '</div></div>';
    // Đợt 176 T: mở bản vẽ ở trang chủ (bảng neo) → tự nạp mọi cấu kiện sửa được chưa có, không hỏi (DVDNAPBANVE gõ tay vẫn hỏi)
    const auto = !!EV.autoImport; EV.autoImport = false;
    const stale176 = r => !!(r && r.loose && r.loose.group && !looseEnts(r).length);   // thép rời của add-in mà nhóm không còn (bản vẽ đã qua AutoCAD vẽ lại) → nạp lại từ NOD
    const pick = auto ? rows.map((x, i) => ({ i, rep: stale176(x.have), ok: x.m.supported && (!x.have || stale176(x.have)) })).filter(x => x.ok) : await new Promise(done => A.dialog({ title: 'DVD Rebar — nạp cấu kiện từ bản vẽ AutoCAD (DVDNAPBANVE)', wide: true, html, okText: 'Nạp', cancelText: 'Huỷ', help: false,
      ok: root => { const sel = []; root.querySelectorAll('input[data-i]').forEach(b => { if(b.checked){ const i = +b.dataset.i; const rep = root.querySelector('input[data-rep="' + i + '"]'); sel.push({ i, rep: !!(rep && rep.checked) }); } }); done(sel); },
      cancel: () => done(null),
      onOpen: root => { const md = root.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        const all = root.querySelector('[data-all]'); if(all) all.onchange = () => root.querySelectorAll('input[data-i]').forEach(b => { if(!b.disabled) b.checked = all.checked; }); } }));
    if(!pick){ C.log('*Huỷ*'); return; }
    if(auto && !pick.length) return;   // Đợt 176 T: tự nạp mà không có gì mới — không ghi bước UNDO
    const tx = dataTx([]); let nNew = 0, nRep = 0, nSkip = 0, nLink = 0, nEnt = 0; const skipped = [];
    const stamp = new Date().toISOString(), file = docName();
    for(const { i, rep } of pick){ const x = rows[i]; const m = x.m;
      const src = { file, root: res.root, key: m.source, at: x.g && x.g.at ? x.g.at : null, link: m.link && m.link.x != null ? [m.link.x, m.link.y] : null, group: x.g ? x.g.group : null, ghandle: x.g ? x.g.handle : null,
        handles: x.g ? x.g.handles.slice(0, 5000) : [], bbox: x.ents.length ? bboxOf(x.ents) : null, n: x.ents.length, imported: stamp };
      let r = findRec(m.kind, m.name);
      if(r && !rep){ nSkip++; skipped.push(m.catalog + ' ' + m.name); continue; }
      if(r){ r.xml = m.xml; r.catalog = m.catalog; r.mod = stamp; r.src = src; if(r.loose && !looseEnts(r).length) delete r.loose; nRep++; }   // Đợt 176 T: nhóm thép rời không còn → theo hình của tệp
      else { r = { kind: m.kind, catalog: m.catalog, name: m.name, xml: m.xml, block: uniqueBlock(blockNameFor(m.kind, m.name), null), base: null, mod: stamp, src }; DB.members.push(r); nNew++; }
      if(x.ents.length){ stampSrc(x.ents, r, tx); nLink++; nEnt += x.ents.length; } }
    tx.end();
    C.log('DVDNAPBANVE' + (auto ? ' (tự nạp khi mở bản vẽ)' : '') + ': nạp ' + (nNew + nRep) + ' cấu kiện (' + nNew + ' mới' + (nRep ? ', ' + nRep + ' thay' : '') + ')' + (nSkip ? ' · bỏ ' + nSkip + ' trùng tên đã có (' + skipped.join(', ') + ' — chọn "thay" để ghi đè)' : '')
      + ' · ' + nLink + ' cấu kiện liên kết hình AutoCAD gốc (' + nEnt + ' đối tượng). DVDSUA trên hình gốc để sửa / vẽ lại; DVDQUANLY để xem danh sách. U: bỏ lần nạp.');
    const sd = slabDecls(); if(sd.size) C.log('DVDNAPBANVE: ' + sd.size + ' ô sàn khai báo bằng XDATA (TYPE = SLAB) — nạp ô sàn bản AutoCAD vào sàn web chưa có; vẽ sàn web bằng DVDTHEPSAN (ô, dầm / tường, cột, lỗ, loại ô).');
    if(res.raw.some(r => /^PLANBUILD$/i.test(r.key))) C.log('DVDNAPBANVE: PLANBUILD (thông số dựng mặt bằng kết cấu) giữ nguyên trong bản vẽ — lõi web chưa có.');
  }catch(err){ report(C, err, 'DVDNAPBANVE'); }
}

// cấu kiện có trên bản vẽ (ít nhất một bản chèn)
function present(){ const used = new Map(); for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; const b = baseBlock(e.bm.name).toUpperCase(); if(!b.startsWith('DVDR_')) continue; let s = used.get(b); if(!s){ s = new Set(); used.set(b, s); } s.add(e.grp); }
  // bước 3b: hình AutoCAD gốc đã nạp (s = số đối tượng) — đếm một lượt cho mọi cấu kiện
  const srcN = new Map(), byGroup = new Map(); for(const r of DB.members) if(r.src && r.src.group) byGroup.set(r.src.group, r);
  for(const e of ME()){ if(!e) continue; const s = strsOf(xdOf(e)); let r = null;
    if(s.length >= 3 && s[2] === SRC_TAG) r = findRec(s[0], s[1]); else if(Array.isArray(e.agrp)) for(const g of e.agrp){ r = byGroup.get(g) || null; if(r) break; }
    if(r) srcN.set(r, (srcN.get(r) || 0) + 1); }
  return DB.members.map(r => { const l = r.loose ? looseEnts(r).length : 0; return { r, n: (used.get(String(r.block).toUpperCase()) || new Set()).size + (l ? 1 : 0), s: srcN.get(r) || 0, l }; }); }
const fmtN = (v, d) => (+v).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });

async function cmdSchedule(C){
  const forced = DK.schedAct; DK.schedAct = null;   // W2: bảng neo Thống kê — "Chèn bảng…" / "Xuất CSV" không mở hộp thoại
  try{
    // cấu kiện có khối trên bản vẽ + cấu kiện nạp từ bản vẽ DVD Rebar AutoCAD (còn hình gốc, hoặc chỉ có dữ liệu như bảng của bản AutoCAD)
    const bars = barItems(), byBars = bars.length && (await coreV2()) && has('scheduleBars');
    const list = present(), use = list.filter(x => (!byBars || !x.l) && (x.n - (x.l ? 1 : 0) > 0 || x.s > 0 || (x.r.src && !x.r.src.replaced)));
    if(!use.length && !byBars){ C.log('DVDTHONGKE: bản vẽ chưa có khối DVD Rebar nào' + (DB.members.length ? ' (' + DB.members.length + ' cấu kiện có dữ liệu nhưng đã xoá khối)' : '') + '.'); return; }
    const onlyData = use.filter(x => !x.n && !x.s).map(x => x.r.name), fromSrc = use.filter(x => !x.n && x.s).length;
    const title = 'BẢNG THỐNG KÊ THÉP';
    const items = use.map(x => ({ kind: x.r.kind, name: x.r.name, xml: x.r.xml }));
    const s = byBars ? await barsSchedule(bars, items, title, { packet: true }) : await call('schedule', { items, title, packet: true });
    const rows = s.groups.map(g => g.rows.map((r, i) => '<tr><td>' + (i ? '' : esc(g.label)) + '</td><td>' + esc(r.mark) + '</td><td>' + esc(r.dims) + '</td><td class="n">' + fmtN(r.dia, 0) + '</td><td>' + esc(r.grade) + '</td><td class="n">' + fmtN(r.length, 0) + '</td><td class="n">' + r.members + '</td><td class="n">' + r.perMember + '</td><td class="n">' + r.bars + '</td><td class="n">' + fmtN(r.totalM, 2) + '</td><td class="n">' + fmtN(r.kg, 2) + '</td></tr>').join('')
      + '<tr class="sub"><td colspan="10">' + esc(g.label) + ' — cộng</td><td class="n">' + fmtN(g.kg, 2) + '</td></tr>').join('');
    const dia = s.byDia.map(x => 'Ø' + fmtN(x.dia, 0) + ': ' + x.bars + ' thanh · ' + fmtN(x.m, 2) + ' m · ' + fmtN(x.kg, 2) + ' kg').join('<br>');
    const multi = use.filter(x => x.n > 1).map(x => x.r.name + ' ×' + x.n);
    const html = CSS + '<div class="dvdr-tk" translate="no">' + (s.denied ? '<div style="color:#ff9a6a;margin-bottom:6px;white-space:normal">⚠ ' + esc(s.denied) + '</div>' : '')
      + '<div style="margin-bottom:6px">' + s.members + ' cấu kiện · <b>Tổng khối lượng thép ' + esc(s.totalText) + ' kg</b>' + (s.failed.length ? ' · <span style="color:#ff8080">' + s.failed.length + ' cấu kiện không vẽ được: ' + esc(s.failed.map(f => f.name + ' (' + f.error + ')').join('; ')) + '</span>' : '') + '</div>'
      + (fromSrc || onlyData.length ? '<div style="color:#9aa4b2;margin-bottom:6px;white-space:normal">Gồm cấu kiện nạp từ bản vẽ DVD Rebar AutoCAD (DVDNAPBANVE): ' + fromSrc + ' còn hình AutoCAD gốc' + (onlyData.length ? ', ' + onlyData.length + ' chỉ có dữ liệu (' + esc(onlyData.join(', ')) + ')' : '') + ' — tính lại bằng lõi DVD Rebar web.</div>' : '')
      + (multi.length ? '<div style="color:#9aa4b2;margin-bottom:6px;white-space:normal">Khối chèn nhiều lần (' + esc(multi.join(', ')) + ') tính một lần — số lượng cấu kiện lấy theo thông số "số lượng" của từng cấu kiện, như trang Thống kê của DVD Rebar.</div>' : '')
      + '<div class="box"><table><thead><tr><th>Cấu kiện</th><th>SH</th><th>Kích thước (mm)</th><th>Ø</th><th>Mác</th><th>L 1 thanh</th><th>Số CK</th><th>Thanh/CK</th><th>Tổng thanh</th><th>Tổng dài (m)</th><th>KL (kg)</th></tr></thead><tbody>' + rows
      + '</tbody><tfoot><tr class="sub"><td colspan="10">Tổng khối lượng thép</td><td class="n">' + esc(s.totalText) + '</td></tr></tfoot></table></div>'
      + '<div style="margin-top:6px;color:#9aa4b2">' + dia + '</div>' + (s.notes.length ? '<div style="margin-top:4px;color:#9aa4b2;white-space:normal">' + s.notes.map(esc).join('<br>') + '</div>' : '') + '</div>';
    if(forced === 'insert' && s.denied){ report(C, new CoreError('denied', s.denied), 'DVDTHONGKE'); return; }
    const act = forced || await new Promise(res => { let d = null; d = A.dialog({ title: 'DVD Rebar — thống kê thép (DVDTHONGKE)', wide: true, html, okText: 'Chèn bảng…', cancelText: 'Đóng', help: false,
      left: '<button type="button" data-csv="1">Xuất CSV</button>', ok: () => { if(s.denied){ say(s.denied); return false; } res('insert'); },
      cancel: () => res(null), onOpen: r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1200px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        const b = r.querySelector('[data-csv]'); if(b) b.onclick = () => { d && d.close(); res('csv'); }; } }); });
    if(act === 'csv'){ const c = byBars ? await barsSchedule(bars, items, title, { csv: true }) : await call('schedule', { items, title, csv: true });
      if(c.denied || c.csvDenied){ report(C, new CoreError('denied', c.denied || c.csvDenied), 'Xuất CSV'); return; }
      if(!c.csv){ C.log('DVDTHONGKE: không có dòng thống kê.'); return; }
      const nm = String(docName() || 'banve').replace(/\.[^.]+$/, '') + '_thong-ke-thep.csv'; DVDCAD.download(nm, c.csv, 'text/csv;charset=utf-8'); C.log('DVDTHONGKE: đã xuất ' + nm + ' (tổng ' + c.totalText + ' kg).'); return; }
    if(act !== 'insert') return;
    const d = s.packet; const err = d ? check(d) : 'không có gói hình'; if(err){ C.log('DVDTHONGKE: ' + err); return; }
    ensureLayers(d);
    const bb = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0];
    const p = await A.getPoint('Góc trên trái của bảng thống kê', { rubber: false, preview: dragPreview(d, q => ({ x: q.x - bb[0], y: q.y - bb[3] })) });
    if(!p || !p.pt) return;
    const tx = dataTx(['DVDR_TK_' + ((DB.sched | 0) + 1)]);
    DB.sched = (DB.sched | 0) + 1; const name = 'DVDR_TK_' + DB.sched; const defs = window._dvdBlocks || (window._dvdBlocks = {});
    defs[name] = { name, base: { x: 0, y: 0 }, entities: defEnts(d, bb[0], bb[3]), _dvdr: sigOf(d) };
    const ents = build(d, p.pt.x - bb[0], p.pt.y - bb[3]); const gid = A.newGroupId('B'); const bm = { name, src: 'file', lay: (A.LS && A.LS.cur) || '0', a: 1, b: 0, c: 0, d: 1, e: p.pt.x, f: p.pt.y };
    for(const e of ents){ e.grp = gid; e.blk = name; e.bm = bm; e.bip = { x: p.pt.x, y: p.pt.y }; e.bxd = [[APP, [[1000, 'schedule'], [1000, name], [1070, STORE_V]]]]; }
    A.commit({ add: ents }, 'DVDTHONGKE: bảng thống kê ' + s.members + ' cấu kiện, tổng ' + s.totalText + ' kg → khối ' + name);
    tx.end();
    C.log('DVDTHONGKE: ' + s.members + ' cấu kiện · tổng ' + s.totalText + ' kg · khối ' + name + '.');
  }catch(err){ report(C, err, 'DVDTHONGKE'); }
}

function selectInserts(r, opt){ const ins = insertsOf(r.block); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  try{ selEnts.clear(); }catch(_){}
  const src = srcEnts(r); if(src.length) ins.set('__src', src);   // hình AutoCAD gốc đã nạp
  const lo = looseEnts(r); if(lo.length) ins.set('__loose', lo);   // X3: cấu kiện chèn rời
  for(const mem of ins.values()) for(const e of mem){ try{ selEnts.add(e); }catch(_){} let b = null; try{ b = entBBox(e); }catch(_){} if(b){ x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } }
  if(isFinite(x0) && !(opt && opt.noZoom) && typeof zoomToWorldRect === 'function'){ const m = Math.max(x1 - x0, y1 - y0) * 0.08; try{ zoomToWorldRect(x0 - m, y0 - m, x1 + m, y1 + m); }catch(_){} }
  try{ DVDCmd.refreshPalette && DVDCmd.refreshPalette(true); }catch(_){} try{ draw(); }catch(_){} try{ if(A.onSelChange) A.onSelChange(); }catch(_){}   // W2: báo sự kiện chọn (bảng Thuộc tính)
  return ins.size; }

async function cmdManage(C){
  // W2: thao tác chọn ở bảng neo Dự án (DK.manage = { a, r }): làm một lần, không mở danh sách
  let preset = DK.manage; DK.manage = null; const once = !!preset;
  for(;;){
    const list = present();
    if(!list.length){ C.log('DVDQUANLY: bản vẽ chưa có cấu kiện DVD Rebar.'); return; }
    if(once && !preset) return;
    const html = CSS + '<div class="dvdr-ql"><table translate="no"><thead><tr><th>Loại</th><th>Tên</th><th>Bản chèn</th><th>Sửa lúc</th><th></th></tr></thead><tbody>'
      + list.map((x, i) => '<tr><td>' + esc(x.r.catalog) + '</td><td><b>' + esc(x.r.name) + '</b><div style="color:#9aa4b2;font-size:11px">' + esc(x.l ? 'rời · nhóm ' + x.r.loose.group + ' · ' + x.l + ' đối tượng' : x.r.block) + '</div></td><td>'
        + (x.n ? x.n : '') + (x.s ? (x.n ? ' + ' : '') + 'hình AutoCAD gốc <span style="color:#9aa4b2;font-size:11px">(' + x.s + ' đối tượng)</span>' : '')
        + (!x.n && !x.s ? (x.r.src ? '<span style="color:#9aa4b2">chỉ dữ liệu (nạp từ bản vẽ AutoCAD)</span>' : '<span style="color:#ff9a6a">0 (đã xoá khối)</span>') : '') + '</td><td>' + esc(x.r.mod ? new Date(x.r.mod).toLocaleString('vi-VN') : '') + '</td><td>'
        + '<button type="button" data-a="sel" data-i="' + i + '"' + (x.n || x.s ? '' : ' disabled') + '>Chọn</button><button type="button" data-a="edit" data-i="' + i + '"' + (x.n || x.s || x.r.src ? '' : ' disabled') + '>Sửa…</button><button type="button" data-a="ins" data-i="' + i + '">Chèn…</button>'
        + '<button type="button" data-a="ren" data-i="' + i + '">Đổi tên</button><button type="button" data-a="dup" data-i="' + i + '">Chép</button><button type="button" data-a="del" data-i="' + i + '">Xoá</button></td></tr>').join('') + '</tbody></table>'
      + '<div style="margin-top:6px;color:#9aa4b2;white-space:normal">' + list.length + ' cấu kiện. Dữ liệu cấu kiện lưu trong bản vẽ (DVDCAD_DATA), khối mang XDATA ' + APP + '. Đổi tên / Chép / Chèn vẽ lại bằng lõi DVD Rebar (cần bản quyền). Cấu kiện nạp từ bản vẽ DVD Rebar AutoCAD (DVDNAPBANVE): Sửa… vẽ lại hình gốc thành khối tại chỗ.</div></div>';
    const a = preset ? (r0 => { preset = null; return r0; })(preset) : await new Promise(res => A.dialog({ title: 'DVD Rebar — cấu kiện trong bản vẽ (DVDQUANLY)', wide: true, html, noOk: true, cancelText: 'Đóng', help: false, cancel: () => res(null),
      onOpen: r => r.addEventListener('click', ev => { const b = ev.target.closest('button[data-a]'); if(!b) return; const x = list[+b.dataset.i]; if(!x) return; const ov = b.closest('.overlay'); if(ov) ov.remove(); res({ a: b.dataset.a, r: x.r }); }) }));
    if(!a) return;
    const r = a.r;
    try{
      if(a.a === 'sel'){ const n = selectInserts(r); C.log('DVDQUANLY: chọn ' + n + ' bản chèn của ' + r.catalog + ' ' + r.name + '.'); return; }
      if(a.a === 'edit'){ const m = await call('describe', { kind: r.kind, xml: r.xml });
        const res = await paramDialog({ title: r.catalog, member: m, okText: 'Vẽ lại', checkName: n => mkey(r.kind, n) !== mkey(r.kind, r.name) && findRec(r.kind, n) ? dupMsg(r.catalog, n) : null });
        if(res){ if(srcEnts(r).length){ const x = await editSource(C, r, res, 'DVDQUANLY'); C.log('DVDQUANLY: ' + r.catalog + ' ' + r.name + ' — hình AutoCAD gốc (' + x.removed + ' đối tượng) vẽ lại thành khối ' + x.block + ' (' + x.how + ').'); }
          else { const x = await editMember(C, r, res); C.log('DVDQUANLY: ' + r.catalog + ' ' + r.name + ' — vẽ lại ' + x.n + ' bản chèn.'); } } continue; }
      if(a.a === 'ins'){ if(r.loose && looseEnts(r).length){ C.log('DVDQUANLY: ' + r.name + ' đã chèn rời trên bản vẽ — chép bằng COPY (thép chép liên kết thanh gốc) hoặc Chép để tạo cấu kiện mới.'); continue; }
        if(looseMode() && canV3() && !insertsOf(r.block).size){ const rr = await call('render', { kind: r.kind, xml: r.xml, v: 3 }); if(rr.packet && rr.packet.v === 3){ const tx = dataTx([]); if(await insertLoose(C, r, rr.packet, tx)){ tx.end(); C.log('DVDQUANLY: chèn ' + r.catalog + ' ' + r.name + ' (rời, ' + r.loose.n + ' đối tượng).'); } return; } }
        const rr = await call('render', { kind: r.kind, xml: r.xml }); if(await insertMember(C, r, rr.packet)) C.log('DVDQUANLY: chèn thêm ' + r.catalog + ' ' + r.name + '.'); return; }
      if(a.a === 'ren' || a.a === 'dup'){
        const s = await A.getStr((a.a === 'ren' ? 'Tên mới của ' : 'Tên bản chép của ') + r.catalog + ' ' + r.name, { def: a.a === 'ren' ? r.name : uniqueName(r.kind, (catOf(r.kind) || {}).prefix || r.name.replace(/\d+$/, '')) });
        const nm = String((s && s.str) || '').trim(); if(!nm || (a.a === 'ren' && nm === r.name)) continue;
        if(findRec(r.kind, nm) && !(a.a === 'ren' && mkey(r.kind, nm) === mkey(r.kind, r.name))){ C.log('DVDQUANLY: ' + dupMsg(r.catalog, nm)); continue; }
        const x = await call('set', { kind: r.kind, xml: r.xml, field: 'Name', text: nm });
        if(x.fieldError){ C.log('DVDQUANLY: ' + x.fieldError); continue; }
        if(a.a === 'ren'){ const y = await editMember(C, r, { xml: x.xml, name: x.name }); C.log('DVDQUANLY: đổi tên thành ' + r.name + ' — vẽ lại ' + y.n + ' bản chèn.'); continue; }
        const rr = await call('render', { kind: r.kind, xml: x.xml });
        const c = { kind: r.kind, catalog: r.catalog, name: x.name, xml: x.xml, block: uniqueBlock(blockNameFor(r.kind, x.name), null), base: r.base ? r.base.slice() : null, mod: new Date().toISOString() };
        const tx = dataTx([c.block]);
        if(await insertMember(C, c, rr.packet)){ DB.members.push(c); tx.end(); C.log('DVDQUANLY: chép ' + r.name + ' → ' + c.name + ' (khối ' + c.block + ').'); }
        return; }
      if(a.a === 'del'){
        const ins = insertsOf(r.block), ns = srcEnts(r).length, nl = looseEnts(r).length; const ok = await new Promise(res => A.dialog({ title: 'Xoá cấu kiện', html: '<div style="white-space:pre-wrap">Xoá ' + esc(r.catalog + ' ' + r.name) + ': dữ liệu cấu kiện và ' + (nl ? nl + ' đối tượng rời' : ins.size + ' bản chèn') + ' trên bản vẽ?' + (ns ? '\nHình AutoCAD gốc (' + ns + ' đối tượng) giữ nguyên.' : '') + '\nU (UNDO) lấy lại cả hình lẫn dữ liệu cấu kiện.</div>', okText: 'Xoá', ok: () => res(true), cancel: () => res(false) }));
        if(!ok) continue;
        const tx = dataTx([r.block]);
        const lo = looseEnts(r), del = [...ins.values()].flat().concat(lo); mine(del); if(del.length) A.commit({ del }, 'DVDQUANLY: xoá ' + r.catalog + ' ' + r.name);
        if(r.loose && r.loose.group){ const g = gList().find(x => x.name === r.loose.group); if(g){ gList().splice(gList().indexOf(g), 1); tx.onUndo(() => { if(!gList().includes(g)) gList().push(g); }); tx.onRedo(() => { const i = gList().indexOf(g); if(i >= 0) gList().splice(i, 1); }); } }
        DB.members = DB.members.filter(x => x !== r); try{ if(window._dvdBlocks) delete window._dvdBlocks[r.block]; }catch(_){} tx.end();
        C.log('DVDQUANLY: đã xoá ' + r.catalog + ' ' + r.name + ' (' + ins.size + ' bản chèn).'); continue; }
    }catch(err){ report(C, err, 'DVDQUANLY'); return; }
  }
}

async function cmdStatus(C){
  try{ const s = await call('status');
    C.log('DVD Rebar: lõi ' + CORE.origin + ' (giao thức ' + CORE.proto + ') · ' + s.licenseText + (s.devServer ? ' · máy chủ bản quyền thử' : '') + (s.canInsert ? ' · chèn được' : ' · CHƯA chèn được: ' + (s.notice || '')));
    C.log('DVD Rebar: ' + DB.members.length + ' cấu kiện lưu trong bản vẽ.');
  }catch(err){ report(C, err, 'trạng thái'); }
}

/* ======================================================================= W2: bảng neo DVD Rebar (DVDCAD.dock — ADDIN-API.md › Bảng neo)
   Trang chủ DVD Rebar web mở DVDCAD với ba bảng là trang của bản web (cùng nguồn với địa chỉ DVD Rebar):
     trái  "Dự án"      bang-neo/du-an.html   — cấu kiện của bản vẽ (chọn, chèn, đổi tên, chép, xoá, vẽ mới) + dự án web trong trình duyệt (chèn ↔ ghi)
     phải  "Thuộc tính" bang?nhung=bang       — lõi DVD Rebar (thay iframe ẩn ?nhung=api) + bảng thông số cấu kiện / thanh đang chọn
     dưới  "Thống kê"   bang-neo/thong-ke.html — thống kê thép của bản vẽ, tự tính lại sau mỗi lệnh
   Bật: DVD_HOST.config.dvdrebar.docks (trang chủ) hoặc DVDCAIDAT. Thao tác của bảng chạy thành lệnh DVDCAD (một lần U). Gói: { type: 'dvdrebar.bang', v: 1, op, … }. */
const HOST_DOCKS = (() => { try{ const c = window.DVD_HOST && DVD_HOST.config && DVD_HOST.config.dvdrebar; return !!(c && c.docks); }catch(_){ return false; } })();
KEY.docks = 'dvdrebar:docks'; KEY.propsOnce = 'dvdrebar:g176props';
const DK = { ids: { duan: 'dvdrebar-duan', tt: 'dvdrebar-thuoctinh', tk: 'dvdrebar-thongke' }, peers: {}, origin: null, auto: get('dvdrebar:tkauto', '1') !== '0',
  newKind: null, preset: null, manage: null, schedAct: null, pend: null, selSeq: 0, selT: 0, memT: 0, tkT: 0, sel: null, ttReady: false, on: false };
function docksOn(){ const v = get(KEY.docks, null); return typeof DVDCAD.dock === 'function' && (v == null ? HOST_DOCKS : v === '1'); }
function bangUrl(page){ try{ const x = new URL(urlOf(), location.href); x.search = ''; x.hash = ''; x.pathname = x.pathname.replace(/[^/]*$/, '') + page; if(page === 'bang') x.searchParams.set('nhung', 'bang'); return x.toString(); }catch(_){ return null; } }
/* G176 (01/12): "Thuộc tính DVD Rebar" không còn là bảng neo phải riêng — là MỤC "DVD Rebar" trong bảng Properties của DVDCAD (DVDCAD.propSection,
   như mục của add-in trong Properties của AutoCAD): hiện TRÊN mục Chung / Hình học khi chọn thanh thép / cấu kiện DVD Rebar, ẩn khi chọn đối tượng thường,
   hiện ở chế độ "không chọn" (đăng nhập, hướng dẫn). Trang trong mục = trang Thuộc tính của bản web (?nhung=bang&muc=1, tự báo chiều cao).
   Lõi chạy ngầm: CHÍNH trang trong mục (như bảng neo W2) — một bản .NET thay vì hai (iframe ẩn ?nhung=api + trang mục: gấp đôi bộ nhớ / thời gian nạp),
   đăng nhập trong mục có hiệu lực ngay cho lõi; DVDCAD giữ khung mục suốt phiên (không dựng lại / dời chỗ, kể cả khi mục ẩn hay bảng Properties đóng). */
const SEC = 'dvdrebar';
function hasSec(){ return typeof DVDCAD.propSection === 'function'; }
function secUrl(){ const u = bangUrl('bang'); if(!u) return null; try{ const x = new URL(u); x.searchParams.set('muc', '1'); return x.toString(); }catch(_){ return u; } }
// mục hiện khi tập chọn có thanh thép / tag / đường rải mang XDATA DVDRebar hoặc thành phần của cấu kiện DVD Rebar (khối, thép rời, hình AutoCAD gốc đã nạp)
function secMatch(info){ const ents = (info && info.entities) || []; for(const e of ents){ try{ if(barOf(e) || recOfEnt(e)) return true; }catch(_){} } return false; }
function ttWin(){ try{ if(hasSec() && DVDCAD.propSections().some(s => s.id === SEC)) return DVDCAD.propSectionFrame(SEC); return DVDCAD.dockFrame ? DVDCAD.dockFrame(DK.ids.tt) : null; }catch(_){ return null; } }
function dockOfSource(src){ if(!src || !DVDCAD.dockFrame) return null; for(const id of [DK.ids.duan, DK.ids.tk]) if(DVDCAD.dockFrame(id) === src) return id; return null; }
function bangPost(id, o){ const w = id === DK.ids.tt ? ttWin() : DVDCAD.dockFrame && DVDCAD.dockFrame(id); if(!w) return false; const o2 = Object.assign({ type: 'dvdrebar.bang', v: 1 }, o);
  const org = id === DK.ids.tt ? CORE.origin : DK.origin; if(!org) return false; if(id !== DK.ids.tt && !(DK.peers[id] && DK.peers[id].ready)) return false;
  try{ w.postMessage(o2, org); return true; }catch(_){ return false; } }
// dựng / lấy ba bảng; trả khung (iframe) của bảng Thuộc tính cho core()
function ensureDocks(){
  if(!docksOn()) return null;
  const o = originOf(urlOf()); if(!o) return null; DK.origin = o;
  if(Array.isArray(DVDCAD.dockOrigins) && o !== location.origin && !DVDCAD.dockOrigins.includes(o)) DVDCAD.dockOrigins.push(o);
  let tt;
  // bảng đã có (nạp lại add-in, lõi nạp lại): giữ nguyên trạng thái người dùng đặt; chỉ đổi trang khi địa chỉ DVD Rebar đổi
  const mk = (id, o) => { const cur = DVDCAD.docks().find(d => d.id === id); if(!cur) return DVDCAD.dock(id, o); const h = DVDCAD.dock(id); if(cur.url !== new URL(o.url, location.href).href) h.navigate(o.url); return h; };
  try{
    // G7b (06/12): mỗi lần mở app ở trang chủ DVD Rebar luôn mở bảng Dự án (trái) + Thống kê thép (dưới) — DVDCAD nhớ trạng thái đóng của lần trước theo trình duyệt
    // (người dùng thấy vùng trái / dưới trống, chỉ còn nút ở thanh trạng thái); trong phiên vẫn đóng được. Chỉ khi bảng vừa dựng lần đầu trong trang (show() sau khi
    // dựng — DVDCAD.dock ưu tiên trạng thái đã nhớ), màn hẹp (bảng là ngăn trượt) thì không tự mở.
    const fresh = HOST_DOCKS ? [DK.ids.duan, DK.ids.tk].filter(id => !DVDCAD.docks().some(d => d.id === id)) : [];
    mk(DK.ids.duan, { side: 'left', title: 'Dự án DVD Rebar', url: bangUrl('bang-neo/du-an.html'), width: 270, min: 180 });
    if(hasSec()){
      // G176: bỏ bảng neo phải W2 (cả bố cục đã nhớ) → mục "DVD Rebar" trong bảng Properties
      if(DVDCAD.docks().some(d => d.id === DK.ids.tt)) DVDCAD.undock(DK.ids.tt);
      put('dvd:dock:' + DK.ids.tt, null);
      const url = secUrl(), cur = DVDCAD.propSections().find(s => s.id === SEC);
      if(!cur) tt = DVDCAD.propSection(SEC, { title: 'DVD Rebar', url, order: -10, whenEmpty: true, height: 150, min: 60, match: secMatch });
      else { tt = DVDCAD.propSection(SEC, { match: secMatch, whenEmpty: true }); if(cur.url !== new URL(url, location.href).href) tt.navigate(url); }
      // bảng Properties mở mặc định ở trang chủ DVD Rebar: lần đầu sau bản này mở lại một lần (người dùng đã đóng bảng Thuộc tính DVD Rebar cũ)
      if(get(KEY.propsOnce, null) == null){ put(KEY.propsOnce, '1'); try{ DVDCAD.propertiesPalette(true); }catch(_){} }
    } else tt = mk(DK.ids.tt, { side: 'right', title: 'Thuộc tính DVD Rebar', url: bangUrl('bang'), width: 340, min: 240 });
    mk(DK.ids.tk, { side: 'bottom', title: 'Thống kê thép', url: bangUrl('bang-neo/thong-ke.html'), height: innerHeight < 900 ? 170 : 230, min: 100, open: !!HOST_DOCKS });
    if(fresh.length && !(window.matchMedia && matchMedia('(max-width: 900px)').matches)) for(const id of fresh){ try{ const h = DVDCAD.dock(id); if(h && h.show && (!h.open || h.collapsed)) h.show(); }catch(_){} }
  }catch(err){ DVDCAD.log('DVD Rebar: không dựng được bảng neo — ' + (err.message || err)); return null; }
  for(const id of [DK.ids.duan, DK.ids.tk]) peerHello(id);
  if(!DK.on){ DK.on = true; DVDCAD.on('selectionChanged', onSelChanged); DVDCAD.on('themeChanged', onTheme); DVDCAD.on('dockChanged', onDockChanged);
    for(const n of ['commandEnded', 'undo', 'redo', 'drawingLoaded']) DVDCAD.on(n, onDrawingChanged); gripsOn(true); vbOn5(true); }
  return tt.frame;
}
// nạp lại add-in: giữ các bảng (khung không nạp lại), chỉ gỡ bộ nghe / bộ hẹn giờ của lần nạp cũ
function docksDetach(){ for(const p of Object.values(DK.peers)) if(p.timer) clearInterval(p.timer); DK.peers = {};
  if(DK.on && DVDCAD.off){ DK.on = false; DVDCAD.off('selectionChanged', onSelChanged); DVDCAD.off('themeChanged', onTheme); DVDCAD.off('dockChanged', onDockChanged); for(const n of ['commandEnded', 'undo', 'redo', 'drawingLoaded']) DVDCAD.off(n, onDrawingChanged); gripsOn(false); vbOn5(false); } }
function undockAll(){ for(const id of Object.values(DK.ids)) try{ DVDCAD.undock && DVDCAD.undock(id); }catch(_){}
  try{ if(hasSec()) DVDCAD.removePropSection(SEC); }catch(_){}
  for(const p of Object.values(DK.peers)) if(p.timer) clearInterval(p.timer); DK.peers = {};
  if(DK.on && DVDCAD.off){ DK.on = false; DVDCAD.off('selectionChanged', onSelChanged); DVDCAD.off('themeChanged', onTheme); DVDCAD.off('dockChanged', onDockChanged); for(const n of ['commandEnded', 'undo', 'redo', 'drawingLoaded']) DVDCAD.off(n, onDrawingChanged); gripsOn(false); vbOn5(false); } }
// bắt tay với bảng tĩnh (lặp hello tới khi bảng báo ready; khung nạp lại → bắt tay lại)
function peerHello(id){
  const p = DK.peers[id] || (DK.peers[id] = { ready: false, timer: 0, frame: null });
  const h = DVDCAD.dock(id); if(p.frame !== h.frame){ p.frame = h.frame; h.frame.addEventListener('load', () => { p.ready = false; peerHello(id); }); }
  if(p.timer) return; let n = 0;
  p.timer = setInterval(() => { if(p.ready || ++n > 240){ clearInterval(p.timer); p.timer = 0; return; } const w = DVDCAD.dockFrame(id); if(w && DK.origin) try{ w.postMessage({ type: 'dvdcad.hello', v: 1, app: 'DVDCAD' }, DK.origin); }catch(_){} }, 500);
}
const theme = () => { try{ return DVDCAD.theme ? DVDCAD.theme() : 'dark'; }catch(_){ return 'dark'; } };
function onTheme(){ for(const id of Object.values(DK.ids)) bangPost(id, { op: 'theme', theme: theme() }); }
function onDockChanged(ev){ if(ev && ev.id === DK.ids.tk) setTimeout(vbRender5, 0); if(ev && ev.id === DK.ids.tk && ev.open && !ev.collapsed && /open|expand|drawer|create/.test(ev.reason)) schedSoon(50); }
function tkVisible(){ try{ const d = DVDCAD.docks().find(x => x.id === DK.ids.tk); return !!(d && d.open && (!d.collapsed || d.drawer)); }catch(_){ return false; } }
function onDrawingChanged(){ G3.key = null; if(G5.on){ vbRender5(); if(curLayout5() === PREV5) prevSoon5(); } clearTimeout(DK.memT); DK.memT = setTimeout(() => { pushMembers(); }, 200); if(DK.auto) schedSoon(700); }
function schedSoon(ms){ clearTimeout(DK.tkT); DK.tkT = setTimeout(() => { if(!tkVisible()) return; if(A.busy && A.busy()){ schedSoon(500); return; } pushSchedule(); }, ms); }
function status(id, text, bad){ bangPost(id, { op: 'status', text: String(text || '').slice(0, 400), bad: !!bad }); }

// ---- dữ liệu cho bảng
function pushMembers(){
  if(!DK.peers[DK.ids.duan] || !DK.peers[DK.ids.duan].ready) return;
  // G7: bảng sẵn sàng trước khi lõi trả danh sách loại (G6 mở thẳng bản vẽ gần nhất) → hỏi lõi rồi gửi lại, không thì cây chỉ có loại đang có trong bản vẽ
  if(!(CORE.kinds && CORE.kinds.length) && !DK.kindsP && (DK.kindsN || 0) < 20){
    DK.kindsN = (DK.kindsN || 0) + 1;
    DK.kindsP = (async () => { if(!CORE.ready) await core(); return kinds(); })()
      .then(k => { DK.kindsP = null; if(k && k.length) pushMembers(); else setTimeout(pushMembers, 1500); }, () => { DK.kindsP = null; setTimeout(pushMembers, 1500); });
  }
  const members = present().map(x => ({ kind: x.r.kind, catalog: x.r.catalog, name: x.r.name, n: x.l ? x.n - 1 : x.n, loose: x.l, src: x.s, data: !!x.r.src }));
  const ks = (CORE.kinds || []).filter(k => k.create && k.draw).map(k => ({ id: k.kind, catalog: k.catalog }));
  // G1 (04/12): mọi loại theo thứ tự của lõi (cây như /du-an — cả loại chưa có cấu kiện, "+" chỉ khi bản web tạo + vẽ được)
  const all = (CORE.kinds || []).map(k => ({ id: k.kind, catalog: k.catalog, canNew: !!(k.create && k.draw) }));
  bangPost(DK.ids.duan, { op: 'members', members, kinds: ks, allKinds: all, selected: DK.sel && DK.sel.r ? { kind: DK.sel.r.kind, name: DK.sel.r.name } : null });
}
async function pushProject(){
  if(!DK.peers[DK.ids.duan] || !DK.peers[DK.ids.duan].ready) return;
  try{ if(!CORE.ready) await core(); if(!has('projectList')){ bangPost(DK.ids.duan, { op: 'project', saved: false, title: '', members: [] }); status(DK.ids.duan, 'Lõi DVD Rebar chưa có lệnh dự án web (cập nhật trang DVD Rebar web).', true); return; }
    const p = await call('projectList'); bangPost(DK.ids.duan, Object.assign({ op: 'project' }, p)); }
  catch(err){ if(err && err.code !== 'cancel') status(DK.ids.duan, 'Dự án web: ' + (err.message || err), true); }
}
// thống kê thép của bản vẽ như DVDTHONGKE (không hộp thoại): { s, byBars } hoặc { empty }
async function schedData(){
  const bars = barItems(), byBars = bars.length && (await coreV2()) && has('scheduleBars');
  const list = present(), use = list.filter(x => (!byBars || !x.l) && (x.n - (x.l ? 1 : 0) > 0 || x.s > 0 || (x.r.src && !x.r.src.replaced)));
  if(!use.length && !byBars) return { empty: 'Bản vẽ chưa có thép / cấu kiện DVD Rebar.' };
  const items = use.map(x => ({ kind: x.r.kind, name: x.r.name, xml: x.r.xml })), title = 'BẢNG THỐNG KÊ THÉP';
  return { s: byBars ? await barsSchedule(bars, items, title, {}) : await call('schedule', { items, title }), byBars }; }
async function pushSchedule(){
  if(!DK.peers[DK.ids.tk] || !DK.peers[DK.ids.tk].ready) return;
  try{
    const sd = await schedData(); if(sd.empty){ bangPost(DK.ids.tk, { op: 'schedule', empty: sd.empty }); return; }
    const s = sd.s, byBars = sd.byBars;
    bangPost(DK.ids.tk, { op: 'schedule', members: s.members, totalText: s.totalText, groups: s.groups, byDia: s.byDia, failed: s.failed, notes: s.notes, denied: s.denied || null });
    status(DK.ids.tk, 'Tính lúc ' + new Date().toLocaleTimeString('vi-VN') + (byBars ? ' · theo thanh trên bản vẽ' : ''));
  }catch(err){ if(err && err.code !== 'cancel') status(DK.ids.tk, 'Thống kê: ' + (err.message || err), true); }
}
// đối tượng đang chọn → bảng Thuộc tính (một thanh: thông tin thanh; một cấu kiện: thông số)
function onSelChanged(ev){ clearTimeout(DK.selT); const ents = (ev && ev.entities) || []; DK.selT = setTimeout(() => pushSelection(ents), 60); }
async function pushSelection(ents){
  const seq = ++DK.selSeq; ents = (ents || []).filter(e => e && ME().indexOf(e) >= 0);
  const bars = [...new Set(ents.map(barOf).filter(Boolean))], recs = [...new Set(ents.map(recOfEnt).filter(Boolean))];
  const objs = new Set(ents.map(e => e.grp || e)).size;
  const kinds = {}; for(const e of ents){ const k = e.grp ? 'khối' : e.type; kinds[k] = (kinds[k] || 0) + 1; }
  let msg = { op: 'select', count: objs, summary: Object.entries(kinds).slice(0, 4).map(([k, n]) => n + ' ' + k).join(', ') };
  DK.sel = null;
  // G2: cấu kiện mới từ "+" (chưa chèn) đang mở trong bảng Thuộc tính — còn hiện tới khi chọn đối tượng khác
  if(ents.length) DK.newForm = null;
  else if(DK.newForm){ msg.member = Object.assign({}, DK.newForm); bangPost(DK.ids.tt, msg); pushMembers(); return; }
  const onlyBar = bars.length === 1 && ents.every(e => barOf(e) === bars[0] || ['TAG', 'DIST', 'BARLBL'].includes(rtype(e)));
  if(onlyBar && canV3()){
    const b = bars[0], k = rkv(b), r = DB.members.find(x => mkey(x.kind, x.name) === mkey(x.kind, k.MEMBER)) || null;
    DK.sel = { bar: b, r };
    let d = null; try{ d = await call('describeBar', { xdata: rx(b), geom: geomOf(b), handle: ensureH(b) }); }catch(_){}
    if(seq !== DK.selSeq) return;
    msg.bar = { handle: hOf(b), mark: k.MARK || null, member: k.MEMBER || null, memberKind: r ? r.kind : null, detail: String(k.DETAIL || '0') !== '0', lines: descText(d),
      dia: +(d && d.dia != null ? d.dia : k.DIA) || 0, count: +(d && d.count != null ? d.count : k.COUNT) || 0, spacing: +(d && d.spacing != null ? d.spacing : k.SPACING) || 0 };
  } else if(recs.length === 1){
    const r = recs[0], x = present().find(p => p.r === r) || { n: 0, s: 0, l: 0 }; DK.sel = { r }; gripsFetch(r);
    msg.member = { kind: r.kind, catalog: r.catalog, name: r.name, xml: r.xml,
      where: [x.l ? 'thép rời · nhóm ' + (r.loose && r.loose.group) : '', x.n - (x.l ? 1 : 0) > 0 ? (x.n - (x.l ? 1 : 0)) + ' bản chèn khối ' + r.block : '', x.s ? 'hình AutoCAD gốc (' + x.s + ' đối tượng)' : ''].filter(Boolean).join(' · ') };
  }
  bangPost(DK.ids.tt, msg); pushMembers();
  if(G5.on){ vbRender5(); if(curLayout5() === PREV5 && DK.sel && DK.sel.r && !DK.sel.bar && DK.sel.r !== G5.r) prevSoon5(); }   // G5
}

// ---- yêu cầu từ bảng
// G2: đang có lệnh chạy (vd hộp "sửa thanh" của DVDSUATHANH đang mở, lệnh vẽ dở) → DVDCmd.run đưa tên lệnh vào lệnh đó như một dòng nhập, lệnh của bảng
// không chạy, bảng Thuộc tính treo ở "Đang vẽ lại…" → huỷ lệnh đang chạy trước (như nút ribbon); vẫn không chạy được thì báo lỗi cho bảng
function runCmd(name){ try{ if(A.busy && A.busy() && A.cancel) A.cancel(true); }catch(_){} try{ DVDCmd.focus && DVDCmd.focus(); }catch(_){} DVDCmd.run(name); }
function runPend(name){ const p = DK.pend; runCmd(name);
  setTimeout(() => { if(DK.pend !== p) return; DK.pend = null; bangPost(DK.ids.tt, { op: 'error', message: 'Không chạy được ' + name + ' (đang có lệnh khác chạy) — bấm Esc rồi bấm lại.' }); try{ back5(null); }catch(_){} }, 1500); }
async function onBang(id, d){
  const op = String(d.op || '');
  if(id === DK.ids.tt){
    if(op === 'ready'){ DK.ttReady = true; bangPost(id, { op: 'theme', theme: theme() }); try{ pushSelection([...selEnts]); }catch(_){} return; }
    if(op === 'auth'){ if(d.signedIn) pushProject(); return; }
    if(op === 'apply'){ toModel5(); DK.pend = { op, kind: d.kind, name: d.name, xml: d.xml }; runPend('DVDBANGLUU'); return; }
    if(op === 'editBar'){ toModel5(); DK.pend = { op, handle: d.handle, edit: d.edit || {} }; runPend('DVDBANGSUATHANH'); return; }
    if(op === 'cancelNew'){ DK.newForm = null; pushSelection([...selEnts]); return; }
    // G2: cấu kiện mới trong bảng → kiểm trùng tên → DVDVE (bỏ hộp thoại thông số) hỏi điểm chèn
    if(op === 'insertNew'){ const k = catOf(String(d.kind || ''));
      if(findRec(d.kind, d.name)){ bangPost(id, { op: 'error', message: dupMsg(k && k.catalog, d.name) }); return; }
      DK.preset = { kind: String(d.kind), name: String(d.name || ''), xml: String(d.xml || ''), tt: true };
      if(DK.newForm) DK.newForm = Object.assign({}, DK.newForm, { name: DK.preset.name, xml: DK.preset.xml });
      runCmd('DVDVE'); return; }
    if(op === 'zoom' || op === 'selectMember'){ const r = findRec(d.kind, d.name); if(r) selectInserts(r); return; }
    return;
  }
  if(op === 'ready'){ const p = DK.peers[id]; if(p){ p.ready = true; if(p.timer){ clearInterval(p.timer); p.timer = 0; } } bangPost(id, { op: 'theme', theme: theme() });
    if(id === DK.ids.duan){ try{ if(!CORE.kinds) await kinds(); }catch(_){} pushMembers(); pushProject(); } else { bangPost(id, { op: 'auto', on: DK.auto }); if(tkVisible()) pushSchedule(); } return; }
  if(id === DK.ids.duan){
    const r = d.kind != null ? findRec(d.kind, d.name) : null;
    if(op === 'select' || op === 'open'){ if(r){
        // G1: nhấp đúp trong cây = mở bảng Properties (mục DVD Rebar hiện thông số) — mở TRƯỚC khi chọn (chọn lúc bảng đóng rồi mới mở: mục DVD Rebar treo ở lần Lưu sau)
        if(op === 'open') try{ if(DVDCAD.propertiesPalette && !DVDCAD.propertiesPalette()) DVDCAD.propertiesPalette(true); }catch(_){}
        const n = selectInserts(r); if(!n) bangPost(DK.ids.tt, { op: 'select', count: 0, member: { kind: r.kind, catalog: r.catalog, name: r.name, xml: r.xml, where: 'chỉ dữ liệu (không có hình trên bản vẽ)' } }); }
      return; }
    // G1: thanh đầu bảng (Mới / đổi tên / Mở JSON / Xuất JSON / Dự án đã lưu) gọi lõi qua add-in — chỉ các lệnh dự án web; Xuất JSON kèm cấu kiện của bản vẽ
    if(op === 'rpc'){
      const RPC = ['projectNew', 'projectRename', 'projectOpenJson', 'projectExportJson', 'projectsSaved', 'projectsOpen'], m = String(d.method || '');
      const reply = o => bangPost(id, Object.assign({ op: 'rpc', id: d.id }, o));
      if(!RPC.includes(m)){ reply({ ok: false, error: 'Lệnh không được phép: ' + m }); return; }
      try{ if(!CORE.ready) await core(); if(!has(m)){ reply({ ok: false, error: 'Lõi DVD Rebar chưa có lệnh ' + m + ' (cập nhật trang DVD Rebar web).' }); return; }
        const p = Object.assign({}, d.params || {});
        if(m === 'projectExportJson'){ p.items = DB.members.map(x => ({ kind: x.kind, name: x.name, xml: x.xml })); p.title = String(docName() || 'Bản vẽ').replace(/\.[^.]+$/, ''); }
        reply({ ok: true, result: await call(m, p) }); }
      catch(err){ reply({ ok: false, error: (err && err.message) || String(err) }); }
      return; }
    const MA = { insert: 'ins', rename: 'ren', copy: 'dup', delete: 'del' };
    if(MA[op] && r){ DK.manage = { a: MA[op], r }; runCmd('DVDQUANLY'); return; }
    if(op === 'new' && d.kind){
      // G2: "+" → cấu kiện mới mở trong bảng Thuộc tính (cùng bảng thông số như /du-an); "Lưu · chèn…" mới hỏi điểm chèn. Không có mục Thuộc tính → hộp thoại như cũ
      if(docksOn() && hasSec() && DK.ttReady && DVDCAD.propertiesPalette){
        try{ const ks = await kinds(), k = ks.find(x => x.kind === String(d.kind));
          if(!k || !k.create || !k.draw){ status(id, (k ? k.catalog : d.kind) + ': bản web chưa vẽ được loại này.', true); return; }
          const m = await newMember(k);
          DK.newForm = { kind: k.kind, catalog: k.catalog, name: m.name, xml: m.xml, isNew: true, where: 'Cấu kiện mới — chưa chèn: sửa thông số rồi bấm "Lưu · chèn…" để chọn điểm chèn' };
          try{ if(!DVDCAD.propertiesPalette()) DVDCAD.propertiesPalette(true); }catch(_){}
          if(selEnts.size) DVDCAD.setSelection([]); else pushSelection([]);
        }catch(err){ status(id, err.message || String(err), true); }
        return; }
      DK.newKind = String(d.kind); runCmd('DVDVE'); return; }
    if(op === 'schedule'){ try{ DVDCAD.dock(DK.ids.tk).show(); }catch(_){} schedSoon(50); return; }
    if(op === 'projectReload'){ pushProject(); return; }
    if(op === 'projectInsert'){ try{ const m = await call('projectGet', { kind: d.kind, name: d.name }); DK.preset = { kind: m.kind, name: m.name, xml: m.xml }; runCmd('DVDVE'); }
      catch(err){ status(id, err.message || String(err), true); } return; }
    if(op === 'projectPut'){
      if(!DB.members.length){ status(id, 'Bản vẽ chưa có cấu kiện để ghi.', true); return; }
      try{ const x = await call('projectPut', { items: DB.members.map(r => ({ kind: r.kind, name: r.name, xml: r.xml })), title: String(docName() || 'Bản vẽ').replace(/\.[^.]+$/, '') });
        status(id, 'Đã ghi vào dự án web "' + x.title + '": thêm ' + x.added + ', thay ' + x.replaced + (x.failed && x.failed.length ? ' · lỗi: ' + x.failed.join('; ') : '') + ' (mở /du-an để xem).', !!(x.failed && x.failed.length));
        pushProject(); }
      catch(err){ status(id, err.message || String(err), true); } return; }
    return;
  }
  if(id === DK.ids.tk){
    if(op === 'refresh'){ pushSchedule(); return; }
    if(op === 'auto'){ DK.auto = !!d.on; put('dvdrebar:tkauto', DK.auto ? null : '0'); if(DK.auto) schedSoon(50); return; }
    if(op === 'insertTable' || op === 'csv'){ DK.schedAct = op === 'csv' ? 'csv' : 'insert'; runCmd('DVDTHONGKE'); return; }
  }
}
// lệnh ẩn chạy yêu cầu của bảng Thuộc tính (một lần U như DVDSUA / DVDSUATHANH)
async function cmdPanelApply(C){
  const p = DK.pend; DK.pend = null; if(!p || p.op !== 'apply') return;
  const done = (ok, m) => { bangPost(DK.ids.tt, ok ? { op: 'applied', xml: m && m.xml, name: m && m.name } : { op: 'error', message: m }); back5(findRec(p.kind, ok && m ? m.name : p.name)); };
  try{
    const r = findRec(p.kind, p.name); if(!r){ done(false, 'Bản vẽ không còn cấu kiện ' + p.name + '.'); return; }
    const m = await call('describe', { kind: r.kind, xml: p.xml }); if(m.error){ done(false, m.error); return; }
    if(mkey(r.kind, m.name) !== mkey(r.kind, r.name) && findRec(r.kind, m.name)){ done(false, dupMsg(r.catalog, m.name)); return; }
    const res = { xml: m.xml, name: m.name };
    { const x = await editAny176(C, r, res, 'DVDSUA'); C.log('DVD Rebar (bảng Thuộc tính): ' + r.catalog + ' ' + r.name + ' — ' + x.text + '. U: trả lại.'); }   // Đợt 176 T
    done(true, { xml: r.xml, name: r.name });
    setTimeout(() => { try{ const ins = insertsOf(r.block); if(ins.size || looseEnts(r).length) selectInserts(r); else pushSelection([]); }catch(_){} }, 0);
  }catch(err){ done(false, err.message || String(err)); report(C, err, 'DVDSUA'); }
}
async function cmdPanelEditBar(C){
  const p = DK.pend; DK.pend = null; if(!p || p.op !== 'editBar') return;
  try{
    const b = byH(p.handle); if(!b){ bangPost(DK.ids.tt, { op: 'error', message: 'Không còn thanh ' + p.handle + ' trên bản vẽ.' }); return; }
    const k = rkv(b), edit = {}; for(const kk of ['dia', 'count', 'spacing']) if(+p.edit[kk] > 0) edit[kk] = kk === 'count' ? Math.round(+p.edit[kk]) : +p.edit[kk];
    if(!Object.keys(edit).length) return;
    const res = await call('editBar', { handle: ensureH(b), xdata: rx(b), geom: geomOf(b), edit, context: rebarObjs().map(x => itemOf(x)) });
    const r = applyRes(res, 'DVDSUATHANH: thanh ' + (k.MARK || '') + ' ' + Object.entries(edit).map(([a, v]) => a + '=' + v).join(' '));
    EV.last = { op: 'EDIT', res };
    C.log('DVD Rebar (bảng Thuộc tính): thanh ' + (k.MARK || '?') + ' — ' + Object.entries(edit).map(([a, v]) => ({ dia: 'Φ', count: 'số lượng ', spacing: 'khoảng cách ' }[a] || a) + v).join(', ') + ' · sửa ' + r.mod + ', thêm ' + r.add + ', xoá ' + r.del + ' đối tượng. U: trả lại.');
    bangPost(DK.ids.tt, { op: 'applied' }); back5(null);
    setTimeout(() => { const nb = byH(p.handle); if(nb){ try{ DVDCAD.setSelection ? DVDCAD.setSelection([nb]) : pushSelection([nb]); }catch(_){} } }, 0);
  }catch(err){ bangPost(DK.ids.tt, { op: 'error', message: err.message || String(err) }); back5(null); report(C, err, 'DVDSUATHANH'); }
}

/* ---- G3 (05/12): ô nắm theo thông số (DVDCAD.gripProvider) — một cấu kiện đang chọn (bảng Thuộc tính): lõi grips180 cho các ô (dầm: gối = L trục, đáy nhịp = H)
   theo hệ gốc của hình; vị trí trên bản vẽ = gốc từng bản chèn / nhóm thép rời / hình gốc (originOf177). Kéo → lõi gripApply180 (thông số mới) → lệnh ẩn DVDBANGNAM
   vẽ lại như "Lưu" của bảng (một lần U). Khối xoay / co giãn: không có ô. */
const G3 = { key: null, r: null, list: [], seq: 0, busy: false, last: null };
function dockProps(){ return !!(DK.on && hasSec() && DK.ttReady && DVDCAD.propertiesPalette); }
function gripsOn(on){ try{ if(DVDCAD.gripProvider) DVDCAD.gripProvider('dvdrebar', on ? { grips: gripsList, drag: gripDrag } : null); }catch(_){} if(!on){ G3.key = null; G3.list = []; } }
function gripOrigins(r){ const out = [], ok = e => !e.bm || (Math.abs(e.bm.a - 1) < 1e-9 && Math.abs(e.bm.d - 1) < 1e-9 && Math.abs(e.bm.b) < 1e-9 && Math.abs(e.bm.c) < 1e-9);
  for(const mem of insertsOf(r.block).values()){ const e = mem.find(x => x.bm); if(e && ok(e)){ const o = originOf177(r, e); if(o) out.push(o); } }
  const lo = looseEnts(r); if(lo.length){ const o = originOf177(r, lo[0]); if(o) out.push(o); }
  if(srcEnts(r).length){ const o = originOf177(r, {}); if(o) out.push(o); }
  return out.filter((o, i) => out.findIndex(q => Math.abs(q.x - o.x) < 1e-6 && Math.abs(q.y - o.y) < 1e-6) === i); }   // thép rời + hình gốc cùng gốc → một bộ ô
const gripKey = r => r.kind + '\u0001' + r.name + '\u0001' + r.xml;
async function gripsFetch(r){
  if(!r || !CORE.ready || !CORE.methods.includes('grips180')) return;
  const key = gripKey(r); if(G3.key === key && G3.r === r) return; if(G3.busy === key) return;
  const seq = ++G3.seq; G3.busy = key;
  try{ const res = await call('grips180', { kind: r.kind, xml: r.xml }); if(seq !== G3.seq) return;
    const os = gripOrigins(r), list = [];
    for(const o of os) for(const g of (res.grips || [])) list.push({ id: g.id, x: o.x + g.x, y: o.y + g.y, dir: g.dir, tip: g.tip });
    G3.key = key; G3.r = r; G3.list = list; try{ DVDCAD.refreshGrips(); }catch(_){} }
  catch(_){ if(seq === G3.seq){ G3.key = key; G3.r = r; G3.list = []; } }
  finally{ if(G3.busy === key) G3.busy = false; } }
function gripsList(){ const r = DK.sel && !DK.sel.bar ? DK.sel.r : null; if(!r || (G5.on && curLayout5() !== 'Model')) return [];
  if(G3.key !== gripKey(r) || G3.r !== r){ if(G3.busy !== gripKey(r)) gripsFetch(r); return []; }
  return G3.list; }
async function gripDrag(g, to){
  const r = G3.r; if(!r || !CORE.methods.includes('gripApply180')) return;
  const res = await call('gripApply180', { kind: r.kind, xml: r.xml, id: g.id, dx: to.x - g.x, dy: to.y - g.y });
  DK.pend = { op: 'grip', kind: r.kind, name: r.name, xml: res.xml, text: res.text };
  setTimeout(() => runPend('DVDBANGNAM'), 30); }
async function cmdPanelGrip(C){
  const p = DK.pend; DK.pend = null; if(!p || p.op !== 'grip') return;
  try{
    const r = findRec(p.kind, p.name); if(!r){ bangPost(DK.ids.tt, { op: 'error', message: 'Bản vẽ không còn cấu kiện ' + p.name + '.' }); return; }
    const m = await call('describe', { kind: r.kind, xml: p.xml }); if(m.error) throw new Error(m.error);
    if(mkey(r.kind, m.name) !== mkey(r.kind, r.name) && findRec(r.kind, m.name)) throw new Error(dupMsg(r.catalog, m.name));
    const x = await editAny176(C, r, { xml: m.xml, name: m.name }, 'DVDSUA');
    G3.last = { kind: r.kind, name: r.name, text: p.text };
    C.log('DVD Rebar (ô nắm): ' + r.catalog + ' ' + r.name + ' — ' + p.text + ' · ' + x.text + '. U: trả lại.');
    bangPost(DK.ids.tt, { op: 'applied', xml: r.xml, name: r.name });
    setTimeout(() => { try{ if(!selectInserts(r, { noZoom: true })) pushSelection([]); }catch(_){} }, 0);
  }catch(err){ bangPost(DK.ids.tt, { op: 'error', message: err.message || String(err) }); report(C, err, 'DVDBANGNAM'); }
}

/* ---- G5 (05/12): thanh thẻ trên vùng vẽ như /du-an (DVDCAD.viewBar) — Bản vẽ (Model) · Xem trước 2D (layout "Xem trước" của cấu kiện đang chọn: khổ A3 ngang, một khung nhìn
   vừa hình với tỉ lệ chuẩn, tự dựng lại sau Lưu / kéo nắm / chọn cấu kiện khác khi đang xem) · Thống kê thép (bảng dưới) · Mặt bằng (DVDVEMB) · 3D (DVDMOHINH3D) · Kiểm lỗi (DVDKIEMTRA) */
const G5 = { on: false, r: null, key: null, t: 0, last: null };
const PREV5 = 'Xem trước';
function curLayout5(){ try{ return DVDCAD.currentLayout ? DVDCAD.currentLayout() : 'Model'; }catch(_){ return 'Model'; } }
function memberEnts5(r){ const out = []; for(const mem of insertsOf(r.block).values()) out.push(...mem); out.push(...looseEnts(r), ...srcEnts(r)); return out; }
function prevDef5(r){
  const bb = bboxOf(memberEnts5(r)); if(!bb) return null;
  const W = 420, H = 297, m = 10, vw = W - 2 * m, vh = H - 2 * m, dx = Math.max(bb[2] - bb[0], 1), dy = Math.max(bb[3] - bb[1], 1);
  const need = Math.max(dx / vw, dy / vh) * 1.04, STD = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 5000, 10000];
  const n = STD.find(s => s >= need) || Math.ceil(need);
  return { name: PREV5, paper: 'A3', size: [W, H], tb: false, frame: false, vps: [{ x: m, y: m, w: vw, h: vh, n, cx: (bb[0] + bb[2]) / 2, cy: (bb[1] + bb[3]) / 2 }] }; }
// dựng (lại) layout xem trước cho r; show = chuyển sang layout đó. Trả false nếu cấu kiện không có hình trên bản vẽ
function prevBuild5(r, show){
  if(!r || !DVDCAD.layouts) return false; const d = prevDef5(r); if(!d) return false;
  const key = JSON.stringify(d.vps[0]); const have = DVDCAD.layouts.list().some(x => x.name === PREV5);
  if(!have || key !== G5.key){ DVDCAD.layouts.put(d, { replace: true }); G5.key = key; }
  G5.r = r; G5.last = { kind: r.kind, name: r.name, n: d.vps[0].n, vp: d.vps[0] };
  if(show && curLayout5() !== PREV5) DVDCAD.layouts.switchTo(PREV5);
  vbRender5(); return true; }
function prevSoon5(){ clearTimeout(G5.t); G5.t = setTimeout(() => { if(curLayout5() !== PREV5) return; if(A.busy && A.busy()){ prevSoon5(); return; }
  const r = (DK.sel && !DK.sel.bar && DK.sel.r) || (G5.r && findRec(G5.r.kind, G5.r.name)) || G5.r; if(r) try{ prevBuild5(r, false); }catch(_){} }, 300); }
function vbItems5(){ const L = curLayout5(), r = (DK.sel && !DK.sel.bar && DK.sel.r) || G5.r;
  return [{ id: 'model', text: 'Bản vẽ', title: 'Model — bản vẽ của mọi cấu kiện', on: L === 'Model' },
    { id: 'prev', text: 'Xem trước 2D' + (L === PREV5 && G5.r ? ' · ' + G5.r.name : ''), title: r ? 'Layout "Xem trước" của ' + r.catalog + ' ' + r.name + ' (tự dựng lại khi Lưu)' : 'Chọn một cấu kiện (cây bên trái hoặc nhấp trên bản vẽ) để xem trước', on: L === PREV5, disabled: !r },
    { id: 'tk', text: 'Thống kê thép', title: 'Bảng thống kê thép của bản vẽ (bảng dưới)', on: tkVisible() },
    { id: 'mb', text: 'Mặt bằng', title: 'Mặt bằng kết cấu (DVDVEMB)' },
    { id: '3d', text: '3D', title: 'Mô hình 3D các cấu kiện (DVDMOHINH3D)' },
    { id: 'kt', text: 'Kiểm lỗi', title: 'Kiểm tra bản vẽ (DVDKIEMTRA)' }]; }
function vbRender5(){ if(!G5.on || !DVDCAD.viewBar) return; try{ DVDCAD.viewBar('dvdrebar', { items: vbItems5(), onClick: vbClick5 }); }catch(_){} }
function vbClick5(id){
  if(id === 'model'){ try{ DVDCAD.layouts.switchTo(null); }catch(_){} vbRender5(); return; }
  if(id === 'prev'){ const r = (DK.sel && !DK.sel.bar && DK.sel.r) || G5.r; if(!r) return;
    if(!prevBuild5(r, true)){ try{ DVDCAD.toast(r.catalog + ' ' + r.name + ': chưa có hình trên bản vẽ để xem trước.'); }catch(_){} } return; }
  if(id === 'tk'){ try{ const d = DVDCAD.dock(DK.ids.tk); if(tkVisible()) d.hide(); else { d.show(); schedSoon(50); } }catch(_){} setTimeout(vbRender5, 50); return; }
  const C = { mb: 'DVDVEMB', '3d': 'DVDMOHINH3D', kt: 'DVDKIEMTRA' }[id]; if(C) runCmd(C); }
// Lưu / Sửa thanh khi đang xem layout "Xem trước": vẽ lại ở Model (hình thuộc Model), xong quay lại xem trước dựng theo hình mới
function toModel5(){ if(!G5.on || curLayout5() !== PREV5) return false; G5.back = true; try{ DVDCAD.layouts.switchTo(null); }catch(_){} return true; }
function back5(r){ if(!G5.back) return; G5.back = false; setTimeout(() => { try{ const rr = r || G5.r; if(rr && prevBuild5(rr, true)) return; DVDCAD.layouts.switchTo(PREV5); }catch(_){} }, 60); }
function onLayout5(){ vbRender5(); if(curLayout5() === PREV5) prevSoon5(); }
function vbOn5(on){ if(!DVDCAD.viewBar) return;
  if(on && !G5.on){ G5.on = true; DVDCAD.on('layoutChanged', onLayout5); vbRender5(); }
  else if(!on && G5.on){ G5.on = false; try{ DVDCAD.off('layoutChanged', onLayout5); }catch(_){} try{ DVDCAD.viewBar('dvdrebar', null); }catch(_){} } }

/* ======================================================================= W2 / W0 phần /cad: NOD "DVDRebar" như bản AutoCAD (DwgStore)
   Lưu DXF / DWG: từ điển gốc › DVDRebar có XRECORD từng loại (BEAMS, COLUMNS, PILECAPS, FOOTINGS…) = XML danh sách cấu kiện do lõi dựng (RPC storeNodes), mô hình
   ghi LinkGroup = handle (trong tệp) của nhóm liên kết hình cấu kiện (nhóm DVDR_… của thép rời; nhóm AutoCAD gốc của cấu kiện đã nạp) → AutoCAD có DVD Rebar mở
   bản vẽ thấy cấu kiện (DVDQUANLY, thống kê), sửa → vẽ lại tại chỗ. DVDCAD đánh lại handle mỗi lần lưu: mẫu NOD dựng trước (bất đồng bộ, khi dữ liệu đổi) mang mã
   giữ chỗ cho nhóm chưa có handle; móc đồng bộ beforeSaveNod (nhóm đã có handle mới) thay mã giữ chỗ + đổi mọi LinkGroup cũ → mới theo tên nhóm. Khoá NOD khác
   của bản vẽ AutoCAD (FLOORS, GRID…) giữ nguyên; cấu kiện có trong NOD của tệp mà chưa nạp vẫn được gửi lại (không mất). */
const NODT = { nodes: null, keys: [], gn: [], seq: 0, t: 0, err: null, file: null, fileSeq: -1 };
const GPH = i => '{{DVDRG:' + i + '}}';
function nodSoon(ms){ NODT.dirty = true; clearTimeout(NODT.t); NODT.t = setTimeout(() => { nodRefresh().catch(() => {}); }, ms == null ? 300 : ms); }
async function nodRefresh(){
  if(A.busy && A.busy()){ nodSoon(600); return; }   // không gọi lõi giữa lệnh đang chạy (lệnh của người dùng dùng lõi trước)
  const fileNod = (DVDCAD.namedObjects ? DVDCAD.namedObjects() : []).filter(n => /^DVDRebar$/i.test(n.name));
  if(!DB.members.length && !NODT.keys.length) return;   // chưa có cấu kiện của add-in: NOD của tệp giữ nguyên (móc vẫn đổi LinkGroup theo handle mới)
  if(!CORE.ready){ try{ await core(); }catch(_){ return; } }
  if(!has('storeNodes')) return;
  const seq = ++NODT.seq;
  // cấu kiện trong NOD của tệp (bản AutoCAD) chưa nạp vào bản vẽ: đọc một lần mỗi lần mở (importDwg) để gửi lại cùng danh sách
  if(fileNod.length && NODT.fileSeq !== NODT.loadSeq && has('importDwg')){ try{ const r = await call('importDwg', { nod: fileNod }); NODT.file = (r.members || []).map(m => ({ kind: m.kind, name: m.name, xml: m.xml })); NODT.fileSeq = NODT.loadSeq; }catch(_){ NODT.file = null; } }
  const gn = [], ph = name => { let i = gn.indexOf(name); if(i < 0){ i = gn.length; gn.push(name); } return GPH(i); };
  const members = DB.members.map(r => { const o = { kind: r.kind, name: r.name, xml: r.xml };
    if(r.loose && r.loose.group){ o.group = ph(r.loose.group); if(Array.isArray(r.loose.at)) o.at = r.loose.at; }   // thép rời: nhóm DVDR_… + điểm đặt gói
    return o; });   // cấu kiện nạp từ AutoCAD (r.src): mô hình đã có LinkGroup / LinkX / LinkY của tệp — giữ (móc đổi handle)
  const inDb = new Set(DB.members.map(r => mkey(r.kind, r.name)));
  for(const m of NODT.file || []) if(!inDb.has(mkey(m.kind, m.name))) members.push(m);
  let res; try{ res = await call('storeNodes', { members }, 60000); }catch(err){ if(seq === NODT.seq) NODT.err = err.message || String(err); return; }
  if(seq !== NODT.seq) return;
  NODT.nodes = (res.nodes || []).map(n => ({ name: String(n.name), text: (n.items || []).filter(it => it[0] === 1).map(it => String(it[1])).join('') }));
  NODT.gn = gn; NODT.err = null; NODT.skipped = res.skipped || []; NODT.dirty = false;
}
function onBeforeSaveNod(ev){
  try{
    const cur = DVDCAD.dictionary ? DVDCAD.dictionary('DVDRebar') : null;
    if(!NODT.nodes && !cur) return;
    // handle cũ (tệp vừa mở / lần lưu trước) → mới, theo tên nhóm
    const oldByName = new Map((DVDCAD.groups ? DVDCAD.groups() : []).filter(g => g.handle).map(g => [String(g.name).toUpperCase(), String(g.handle).toUpperCase()]));
    const o2n = new Map(); for(const g of ev.groups || []){ const o = oldByName.get(String(g.name).toUpperCase()); if(o) o2n.set(o, String(g.handle)); }
    // thép rời: điểm gốc (LinkX / LinkY cạnh LinkGroup của nhóm) = điểm đặt hiện tại — đúng cả khi mẫu NOD chưa kịp dựng lại sau lần chèn / dời gần nhất
    const atByH = new Map(); for(const r of DB.members){ if(!r.loose || !r.loose.group || !Array.isArray(r.loose.at)) continue; const h = ev.groupHandle(r.loose.group); if(h) atByH.set(String(h).toUpperCase(), r.loose.at); }
    const fix = s => String(s).replace(/\{\{DVDRG:(\d+)\}\}/g, (m, i) => { const n = NODT.gn[+i]; return (n && ev.groupHandle(n)) || ''; })
      .replace(/(<LinkGroup>)([0-9A-Fa-f]{1,16})(<\/LinkGroup>)/g, (m, a, h, b) => a + (o2n.get(h.toUpperCase()) || h) + b)
      .replace(/(<LinkGroup>)([0-9A-Fa-f]{1,16})(<\/LinkGroup>\s*<LinkX>)[^<]*(<\/LinkX>\s*<LinkY>)[^<]*(<\/LinkY>)/g, (m, a, h, b, c, d) => { const at = atByH.get(h.toUpperCase()); return at ? a + h + b + at[0] + c + at[1] + d : m; });
    const chunk = s => { const it = []; for(let i = 0; i < s.length; i += 1000) it.push([1, s.slice(i, i + 1000)]); if(!it.length) it.push([1, '']); return it; };   // 1000 ký tự / khúc như DwgStore
    const fresh = (NODT.nodes || []).map(n => ({ name: n.name, type: 'XRECORD', items: chunk(fix(n.text)) }));
    const mine = new Set(fresh.map(n => n.name.toUpperCase()).concat(NODT.nodes ? NODT.keys.map(k => String(k).toUpperCase()) : []));
    const keep = (cur || []).filter(n => !mine.has(String(n.name).toUpperCase())).map(n => n.type === 'XRECORD' && Array.isArray(n.items) && n.items.length && n.items.every(it => it[0] === 1)
      ? { name: n.name, type: 'XRECORD', flag: n.flag, items: chunk(fix(n.items.map(it => String(it[1])).join(''))) } : n);
    const all = keep.concat(fresh);
    DVDCAD.setDictionary('DVDRebar', all.length ? all : null);
    if(NODT.nodes) NODT.keys = fresh.map(n => n.name);
    NODT.lastSave = { keys: all.map(n => n.name), fresh: fresh.length, remap: o2n.size };
  }catch(err){ console.warn('DVD Rebar NOD', err); try{ DVDCAD.log('DVD Rebar: không ghi được dữ liệu cấu kiện cho AutoCAD (NOD) — ' + (err.message || err)); }catch(_){} }
}
// mở bản vẽ: mẫu NOD cũ bỏ; có NOD DVDRebar (bản vẽ của DVD Rebar AutoCAD) mà bản vẽ chưa có dữ liệu của add-in → hỏi nạp (DVDNAPBANVE) khi bảng neo bật
function onLoadedNod(){
  NODT.nodes = null; NODT.keys = []; NODT.gn = []; NODT.file = null; NODT.loadSeq = (NODT.loadSeq | 0) + 1; NODT.seq++;
  setTimeout(() => {
    try{
      const nod = DVDCAD.dictionary ? DVDCAD.dictionary('DVDRebar') : null;
      if(DB.members.length) nodSoon(50);
      if(nod && nod.length && docksOn() && !(A.busy && A.busy())){ EV.autoImport = true; runCmd('DVDNAPBANVE'); }   // Đợt 176 T: tự nạp (không hỏi) → bảng Dự án; cấu kiện đã có mà nhóm thép rời không còn → nạp lại
    }catch(_){}
  }, 900);
}
if(DVDCAD.on){ try{ DVDCAD.on('drawingLoaded', onLoadedNod); }catch(_){} try{ DVDCAD.on('beforeSaveNod', onBeforeSaveNod); }catch(_){ /* DVDCAD cũ chưa có móc: NOD giữ như khi mở */ } }

/* ---- Đợt 177 D (W4 các lô sau, nhánh D): panel Dự Án — DVDTANG (Tầng dự án), DVDLUOITRUC (Lưới trục). Tên lệnh, lời nhắc, từ khoá như bản AutoCAD; logic ở lõi
   (RPC Web177D.cs → Pure\Core\W177D: Floors177 / Grid177 — cùng hàm DVD Rebar bản AutoCAD gọi). Số liệu ghi NOD "DVDRebar" như DwgStore của AutoCAD: FLOORS (bảng tầng),
   GRID (lưới trục) — XML XmlSerializer, khúc 1000 ký tự; lưu DXF / DWG giữ nguyên (onBeforeSaveNod giữ khoá ngoài BEAMS…), AutoCAD mở lại đọc được (DVDTANG, DVDLUOITRUC,
   Trung tâm cấu kiện). Lưới vẽ: mỗi đối tượng mang XDATA DVDRebar TYPE DVDGRID ROLE / NAME như AutoCAD (vẽ lại / Xoa tìm theo đó). Mỗi lệnh một bước UNDO (hình + NOD). */
const D177 = { last: null };
const nodNodes177 = () => { try{ return DVDCAD.dictionary ? (DVDCAD.dictionary('DVDRebar') || []) : []; }catch(_){ return []; } };
const nodXml177 = key => { const n = nodNodes177().find(x => String(x.name).toUpperCase() === key); return n && Array.isArray(n.items) ? n.items.filter(it => it[0] === 1).map(it => String(it[1])).join('') : ''; };
/** thay / thêm (xml rỗng: bỏ) XRECORD khoá key của NOD DVDRebar; tx (dataTx): U / REDO trả NOD cũ / mới */
function nodSet177(tx, key, xml){
  const before = nodNodes177(), chunk = s => { const it = []; for(let i = 0; i < s.length; i += 1000) it.push([1, s.slice(i, i + 1000)]); return it; };
  const after = before.filter(n => String(n.name).toUpperCase() !== key); if(xml) after.push({ name: key, type: 'XRECORD', items: chunk(String(xml)) });
  const put = L => { try{ DVDCAD.setDictionary('DVDRebar', L.length ? L : null); }catch(err){ DVDCAD.log('DVD Rebar: không ghi được NOD ' + key + ' — ' + (err.message || err)); } };
  put(after); if(tx){ tx.onUndo(() => put(before)); tx.onRedo(() => put(after)); } }
async function need177(C, method, cmd){
  try{ if(!CORE.ready) await escable(core()); }catch(err){ report(C, err, cmd); return false; }
  if(!has(method)){ C.log(cmd + ': lõi DVD Rebar web chưa có lệnh này (' + method + ') — cập nhật trang DVD Rebar web.'); return false; } return true; }
const kwOf177 = r => r ? String(r.kw || '').toUpperCase() : null;

// ---------- DVDTANG: hộp "Tầng dự án" (tầng trên cùng ở đầu bảng) — mỗi thao tác gọi lõi (floorsEdit), Lưu → floorsSave: NOD FLOORS + áp cho cột / vách / lõi
const memRows177 = kind => DB.members.filter(r => r.kind === kind).map(r => ({ name: r.name, xml: r.xml }));
async function cmdFloors177(C){
  try{
    if(!(await need177(C, 'floorsInit', 'DVDTANG'))) return;
    const init = await call('floorsInit', { xml: nodXml177('FLOORS'), columns: memRows177('column') });
    const st = { table: init.table, roof: init.roof, spec: init.spec, ops: [], before: jclone(init.table), reserved: init.reserved || [], cur: init.table.length - 1, checked: new Set(), status: '', apply: { columns: true, walls: true, cores: true }, busy: Promise.resolve() };
    const res = await floorsDialog177(st);
    if(!res) return;
    const x = await call('floorsSave', { table: st.table, before: st.before, ops: st.ops, apply: st.apply, columns: memRows177('column'), walls: memRows177('wall'), cores: memRows177('core_wall') });
    const tx = dataTx(); let nm = 0;
    for(const [k, kind] of [['columns', 'column'], ['walls', 'wall'], ['cores', 'core_wall']]) for(const m of x[k] || []){ const r = findRec(kind, m.name); if(r && r.xml !== m.xml){ r.xml = m.xml; nm++; } }
    nodSet177(tx, 'FLOORS', x.xml); tx.end();
    D177.last = { cmd: 'DVDTANG', res: x, members: nm };
    for(const l of x.lines || []) C.log(l);
    if(nm) C.log('  DVD Rebar: cập nhật số liệu ' + nm + ' cấu kiện của bản vẽ (U: trả lại).');
  }catch(err){ report(C, err, 'DVDTANG'); } }
function floorsDialog177(st){
  return new Promise(resolve => {
    let root = null, done = false;
    const finish = v => { if(done) return; done = true; resolve(v); };
    const rowsHtml = () => { let h = ''; for(let i = st.table.length - 1; i >= 0; i--){ const f = st.table[i];
      h += '<tr data-i="' + i + '" class="' + (i === st.cur ? 'cur' : '') + '"><td><input type="checkbox" data-chk="' + i + '"' + (st.checked.has(i) ? ' checked' : '') + '></td><td class="n">' + (i + 1) + '</td>'
        + '<td><input type="text" data-col="Name" data-i="' + i + '" value="' + esc(f.name) + '"></td><td><input type="text" data-col="Level" data-i="' + i + '" value="' + esc(f.levelText || f.level) + '"></td>'
        + '<td><input type="text" data-col="Height" data-i="' + i + '" value="' + esc(f.height) + '"></td><td><input type="text" data-col="Copy" data-i="' + i + '" value="' + esc(f.copyOf || '') + '"></td></tr>'; }
      return h; };
    const paint = () => { if(!root) return; root.querySelector('tbody').innerHTML = rowsHtml(); root.querySelector('.roof').textContent = st.roof || ''; const s = root.querySelector('.st'); s.textContent = st.status || ''; s.style.color = /≥|phải|Không|không|Chưa|cần|Chọn/.test(st.status || '') ? '#ff9a6a' : '#9aa4b2'; };
    const edit = (op, extra) => { st.busy = st.busy.then(async () => {
      const r = await call('floorsEdit', Object.assign({ table: st.table, op, reserved: st.reserved }, extra || {}));
      st.table = r.table; st.roof = r.roof; st.spec = r.spec; st.ops.push(...(r.ops || [])); st.status = r.status || ''; if(r.select >= 0) st.cur = r.select; st.checked.clear(); paint();
    }).catch(err => { if(err && err.code !== 'cancel'){ st.status = err.message || String(err); paint(); } }); return st.busy; };
    const css = '<style>.dvdr-fl table{border-collapse:collapse;width:100%;font-size:12px}.dvdr-fl th,.dvdr-fl td{border-bottom:1px solid #3a4658;padding:2px 4px;text-align:left}.dvdr-fl td.n{width:24px;color:#9aa4b2}'
      + '.dvdr-fl td input[type=text]{width:100%;box-sizing:border-box}.dvdr-fl tr.cur td{background:rgba(47,111,176,.25)}.dvdr-fl .bar{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}.dvdr-fl .box{max-height:calc(100vh - 330px);overflow:auto}'
      + '.dvdr-fl .roof,.dvdr-fl .st{font-size:11px;margin-top:4px;color:#9aa4b2;white-space:normal}.dvdr-fl .ap{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;align-items:center}</style>';
    const html = css + '<div class="dvdr-fl" translate="no"><div style="color:#9aa4b2;font-size:11px;margin-bottom:6px">Bảng tầng dùng chung cả bản vẽ — bảng cột, vách, lọc tầng của mô hình 3D, Trung tâm cấu kiện. Tầng trên cùng ở đầu bảng.</div>'
      + '<div class="bar"><button type="button" data-op="addTop" title="Thêm một tầng trên cùng (chép chiều cao tầng trên cùng)">＋ Thêm tầng trên</button><button type="button" data-op="addBottom" title="Thêm một tầng dưới cùng (cao độ = tầng dưới cùng − chiều cao)">＋ Thêm tầng hầm</button>'
      + '<button type="button" data-op="insert" title="Chèn một tầng ngay trên tầng đang chọn (chép chiều cao); các tầng trên dời lên, dữ liệu từng tầng của cột, vách, lõi đi theo tầng của nó">＋ Chèn tầng</button>'
      + '<button type="button" data-op="delete" title="Xóa tầng đang chọn (các tầng trên hạ xuống)">✕ Xóa tầng</button><button type="button" data-op="typical" title="Tích các tầng liền nhau rồi bấm: các tầng trên giống tầng thấp nhất đã chọn. Một tầng: bỏ điển hình của tầng đó.">Điển hình</button>'
      + '<button type="button" data-op="fromColumns" title="Lấy tầng dùng chung của bảng cột">Lấy từ bảng cột</button></div>'
      + '<div class="bar"><span>Nhập nhanh:</span><input type="text" data-quick style="flex:1;min-width:140px" value="' + esc(st.spec) + '" placeholder="3900 3600x4 3300" title="Chiều cao các tầng từ dưới lên (mm), lặp lại bằng x"><button type="button" data-op="quick">Tạo lại bảng</button></div>'
      + '<div class="box"><table><thead><tr><th></th><th>#</th><th>Tên tầng</th><th>Cao độ mặt sàn (m)</th><th>Chiều cao tầng (mm)</th><th>Giống tầng (điển hình)</th></tr></thead><tbody></tbody></table></div>'
      + '<div class="roof"></div><div class="ap">Áp cho: <label><input type="checkbox" data-ap="columns" checked> Bảng cột (tầng dùng chung)</label><label><input type="checkbox" data-ap="walls" checked> Vách lỗ mở</label><label><input type="checkbox" data-ap="cores" checked> Vách lõi</label></div>'
      + '<div class="st"></div></div>';
    const d = A.dialog({ title: 'Tầng dự án', html, okText: 'Lưu', help: false, wide: true,
      ok: () => { st.busy.then(() => { if(d) d.close(); finish(true); }); return false; },
      cancel: () => finish(null),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(820px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        r.addEventListener('change', ev => { const t = ev.target;
          if(t.dataset.col != null){ edit('cell', { i: +t.dataset.i, col: t.dataset.col, text: t.value }); return; }
          if(t.dataset.chk != null){ const i = +t.dataset.chk; if(t.checked) st.checked.add(i); else st.checked.delete(i); return; }
          if(t.dataset.ap){ st.apply[t.dataset.ap] = t.checked; } });
        r.addEventListener('focusin', ev => { const t = ev.target; if(t.dataset && t.dataset.i != null && +t.dataset.i !== st.cur){ st.cur = +t.dataset.i; for(const tr of r.querySelectorAll('tbody tr')) tr.classList.toggle('cur', +tr.dataset.i === st.cur); } });
        r.addEventListener('click', ev => { const tr = ev.target.closest && ev.target.closest('tbody tr'); if(tr && !ev.target.closest('input')){ st.cur = +tr.dataset.i; for(const x of r.querySelectorAll('tbody tr')) x.classList.toggle('cur', x === tr); }
          const b = ev.target.closest && ev.target.closest('button[data-op]'); if(!b || !r.contains(b)) return; const op = b.dataset.op;
          if(op === 'insert' || op === 'delete') edit(op, { i: st.cur });
          else if(op === 'typical') edit(op, { rows: st.checked.size ? [...st.checked] : [st.cur] });
          else if(op === 'quick') edit(op, { spec: r.querySelector('[data-quick]').value });
          else if(op === 'fromColumns') edit(op, { columns: memRows177('column') });
          else edit(op); });
        paint(); } });
    D177.floorsDlg = { st, edit, root: () => root, ok: () => { st.busy.then(() => { if(d) d.close(); finish(true); }); } };
  });
}

// ---------- DVDLUOITRUC: [Ve / Lay / Xoa] như bản AutoCAD
const gridObjs177 = () => { const seen = new Set(), out = []; for(const e of ME()){ if(!e || rtype(e) !== 'DVDGRID') continue; const k = e.grp || e; if(seen.has(k)) continue; seen.add(k); out.push(e); } return out; };
async function cmdGrid177(C){
  try{
    if(!(await need177(C, 'gridInit', 'DVDLUOITRUC'))) return;
    const gi = await call('gridInit', { xml: nodXml177('GRID') });
    const r = await A.getKw('Lưới trục (' + gi.state + ')', { kw: [{ k: 'VE', t: 'Ve' }, { k: 'LAY', t: 'Lay' }, { k: 'XOA', t: 'Xoa' }], def: 'Ve' });
    if(!r) return; let kw = kwOf177(r); if(!kw) kw = 'VE';
    if(kw === 'XOA'){
      const old = gridObjs177(), tx = dataTx();
      const n = applyRes({ erase: old.map(ensureH) }, 'DVDLUOITRUC: xoá lưới trục').del;
      nodSet177(tx, 'GRID', gi.emptyXml); tx.end(); D177.last = { cmd: 'DVDLUOITRUC', kw, n };
      C.log('Đã xóa lưới trục (' + n + ' đối tượng DVD Rebar vẽ).'); return; }
    if(kw === 'LAY'){
      const s = await A.getSel('Chọn các đường trục và ký hiệu tên trục (vòng tròn + chữ / block thuộc tính):');
      const sel = (s && s.sel) || []; const seen = new Set(), ents = [];
      for(const e of sel){ const k = e.grp || e; if(seen.has(k)) continue; seen.add(k);
        if(e.grp && e.bm){ const P = partsOf(e), att = P.filter(x => x.att && String(x.text || '').trim()).map(x => ({ text: String(x.text) })), bt = P.find(x => !x.att && x.type === 'TEXT' && String(x.text || '').trim().length && String(x.text).trim().length <= 4);
          ents.push({ type: 'INSERT', pts: [[e.bm.e, e.bm.f]], attrs: att, blockText: bt ? String(bt.text).trim() : '', bbox: bboxOf(P) }); continue; }
        if(e.grp) continue;
        const g = geomOf(e); if(!g) continue;
        if(e.type === 'TEXT') ents.push({ type: e.mt ? 'MTEXT' : 'TEXT', pts: g.pts, text: e.text, bbox: bboxOf([e]) });
        else ents.push(g); }
      if(!ents.length){ C.log('Không tìm thấy đường trục nào (Line / Polyline 2 đỉnh, dài ≥ 1 m).'); return; }
      let x; try{ x = await call('gridScan', { ents }); }catch(err){ if(err && err.code === 'none'){ C.log(err.message); return; } throw err; }
      const old = gi.drawn ? gridObjs177() : [], tx = dataTx();
      if(old.length) applyRes({ erase: old.map(ensureH) }, 'DVDLUOITRUC: lấy lưới trục (xoá lưới cũ)');
      nodSet177(tx, 'GRID', x.xml); tx.end(); D177.last = { cmd: 'DVDLUOITRUC', kw, res: x };
      C.log(x.message); for(const n of x.notes || []) C.log('  ' + n); return; }
    // Ve: hộp thông số có hình xem trước → điểm gốc → vẽ (thay lưới cũ của DVD Rebar)
    const p = await gridDialog177(gi.params); if(!p) return;
    let at;
    if(!gi.empty){ const q = await A.getPoint('Điểm gốc lưới (giao trục ' + gi.first + ') <giữ gốc cũ>'); if(!q) return; at = q.pt ? [q.pt.x, q.pt.y] : gi.origin; }
    else { const q = await A.getPoint('Điểm gốc lưới (giao trục dọc đầu và trục ngang đầu):'); if(!q || !q.pt) return; at = [q.pt.x, q.pt.y]; }
    const old = gridObjs177();
    const x = await call('gridDraw', { params: p, at, replaced: old.length > 0 });
    const tx = dataTx();
    const o = applyRes({ add: x.add, standards: x.standards, erase: old.map(ensureH) }, 'DVDLUOITRUC: lưới trục');
    nodSet177(tx, 'GRID', x.xml); tx.end(); D177.last = { cmd: 'DVDLUOITRUC', kw, res: x, o };
    C.log(x.message);
  }catch(err){ report(C, err, 'DVDLUOITRUC'); } }
/** hộp "Lưới trục" (thông số như GridParams bản AutoCAD) + hình xem trước của lõi; OK chỉ đóng khi lõi không báo lỗi (như Validate của hộp AutoCAD) */
function gridDialog177(p0){
  return new Promise(resolve => {
    const st = { p: Object.assign({}, p0), err: null, seq: 0, t: null }; let root = null, done = false;
    const finish = v => { if(done) return; done = true; clearTimeout(st.t); resolve(v); };
    const F = [['1. Trục dọc (tên số)', [['SpacingX', 'Khoảng cách các trục (mm)', 't', 'Khoảng cách giữa các trục liền nhau từ trái sang phải, lặp lại bằng x — ví dụ 6000x3 7200'], ['NamesX', 'Tên trục', 't', 'Tên trục đầu (tự tăng: 1, 2, 3…) hoặc danh sách: 1,2,2\',3,4'], ['UseX', 'Có trục dọc', 'b']]],
      ['2. Trục ngang (tên chữ)', [['SpacingY', 'Khoảng cách các trục (mm)', 't', 'Khoảng cách giữa các trục liền nhau từ dưới lên, ví dụ 5000x2'], ['NamesY', 'Tên trục', 't', 'Tên trục đầu (tự tăng: A, B, C…) hoặc danh sách: A,B,B\',C'], ['UseY', 'Có trục ngang', 'b']]],
      ['3. Vẽ', [['Angle', 'Góc xoay (độ)', 't', 'Góc của trục ngang so với trục X của bản vẽ (ngược chiều kim đồng hồ)'], ['Ext', 'Kéo dài ngoài trục biên (mm)', 't'], ['BothEnds', 'Ký hiệu hai đầu', 'b', 'Vòng tròn tên trục ở cả hai đầu (tắt: chỉ đầu dưới / đầu trái)'],
        ['Dims', 'Kích thước trục', 'b', 'Chuỗi kích thước giữa các trục và kích thước tổng'], ['Bubble', 'Bán kính vòng tròn (mm giấy)', 't']]]];
    const form = () => F.map(([g, L]) => '<div class="card"><h4><span>' + esc(g) + '</span></h4>' + L.map(([k, lab, ty, tip]) => '<div class="row" title="' + esc(tip || lab) + '"><label>' + esc(lab) + '</label>'
      + (ty === 'b' ? '<input type="checkbox" data-g="' + k + '"' + (st.p[k] ? ' checked' : '') + '>' : '<input type="text" data-g="' + k + '" value="' + esc(st.p[k]) + '" spellcheck="false">') + '<span></span></div>').join('') + '</div>').join('');
    const preview = () => { clearTimeout(st.t); st.t = setTimeout(async () => { const seq = ++st.seq; const box = root && root.querySelector('.pvb'); if(!box) return;
      try{ const r = await call('gridPreview', { params: st.p }); if(seq !== st.seq || !root) return; st.err = r.error || null; root.querySelector('.val').textContent = st.err ? '⚠ ' + st.err : '';
        if(r.svg) box.innerHTML = r.svg; else box.textContent = st.err || ''; }
      catch(err){ if(seq === st.seq && box) box.textContent = err.code === 'cancel' ? '' : 'Xem trước lỗi: ' + err.message; } }, 200); };
    const html = CSS + '<div class="dvdr-pd"><div class="fm" translate="no"><div class="val"></div>' + form() + '</div><div class="pv"><div class="pvb" translate="no">Đang vẽ xem trước…</div><div style="color:#9aa4b2;font-size:11px">Lưới trục định vị: khoảng cách và tên trục dọc / ngang, góc xoay, cách vẽ. Ghi lặp lại bằng x: 6000x3 7200.</div></div></div>';
    const d = A.dialog({ title: 'Lưới trục', wide: true, html, okText: 'Vẽ', help: false,
      ok: () => { (async () => { const r = await call('gridPreview', { params: st.p }); if(r.error){ st.err = r.error; if(root) root.querySelector('.val').textContent = '⚠ ' + r.error; return; } if(d) d.close(); finish(Object.assign({}, st.p)); })().catch(err => { if(root) root.querySelector('.val').textContent = '⚠ ' + (err.message || err); }); return false; },
      cancel: () => finish(null),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1000px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        r.addEventListener('change', ev => { const t = ev.target, k = t.dataset && t.dataset.g; if(!k) return; st.p[k] = t.type === 'checkbox' ? t.checked : t.value; preview(); });
        preview(); } });
    D177.gridDlg = { st, set: (k, v) => { st.p[k] = v; const el = root && root.querySelector('[data-g="' + k + '"]'); if(el){ if(el.type === 'checkbox') el.checked = !!v; else el.value = v; } preview(); } };
  });
}
DVDCAD.addCommand('DVDTANG', 'DVD Rebar: tầng dự án — bảng tầng dùng chung của bản vẽ (tên, cao độ, chiều cao tầng, tầng điển hình), áp cho bảng cột / vách lỗ mở / vách lõi', C => cmdFloors177(C));
DVDCAD.addCommand('DVDLUOITRUC', 'DVD Rebar: lưới trục — Ve (khoảng cách 6000x3 7200, tên 1, 2… / A, B…, góc xoay, kích thước) / Lay (lấy lưới có sẵn trong bản vẽ) / Xoa', C => cmdGrid177(C));
for(const c of ['DVDTANG', 'DVDLUOITRUC']) MYCMDS.add(c);
window.__dvdrebar177D = D177;

/* ======================================================================= cấu hình */
function settings(){
  DVDCAD.dialog({ title: 'DVD Rebar — cấu hình',
    html: '<label style="display:block;margin-bottom:4px">Địa chỉ trang DVD Rebar web (chế độ nhúng):</label>'
      + '<input data-u type="text" style="width:100%" value="' + esc(urlOf()) + '">'
      + '<div style="color:#9aa4b2;font-size:12px;margin:4px 0 10px">Mặc định ' + esc(DEF_URL) + ' (chạy cục bộ). Chỉ nhận hình / trả lời từ đúng nguồn (origin) của địa chỉ này. Lõi chạy ngầm dùng cùng địa chỉ với ?nhung=api.</div>'
      + '<label><input data-b type="checkbox" style="width:auto"' + (useBlock() ? ' checked' : '') + '> Gom hình chèn từ bảng thành một khối (DVDR_&lt;tên&gt;)</label>'
      + '<label style="display:block;margin-top:6px"><input data-m type="checkbox" style="width:auto"' + (looseMode() ? ' checked' : '') + '> Cấu kiện mới (DVDVE…) chèn thành thực thể rời như AutoCAD — thép mang XDATA DVDRebar, sửa từng thanh (bỏ chọn: một khối DVDR_… như cũ)</label>'
      + '<label style="display:block;margin-top:6px"><input data-d type="checkbox" style="width:auto"' + (docksOn() ? ' checked' : '') + (typeof DVDCAD.dock === 'function' ? '' : ' disabled') + '> Bảng neo DVD Rebar cạnh bản vẽ: Dự án (trái), Thống kê (dưới) + mục DVD Rebar trong bảng Thuộc tính của DVDCAD (kiêm lõi)' + (typeof DVDCAD.dock === 'function' ? '' : ' — DVDCAD này chưa có DVDCAD.dock') + '</label>'
      + '<label style="display:block;margin-top:6px">Thép chép bằng COPY / MIRROR / ARRAY: <select data-c><option value="">theo Cài đặt của DVD Rebar</option><option' + (get(KEY.copyMode, '') === 'Thể hiện, không thống kê' ? ' selected' : '') + '>Thể hiện, không thống kê</option><option' + (get(KEY.copyMode, '') === 'Thống kê thêm như trước' ? ' selected' : '') + '>Thống kê thêm như trước</option></select></label>',
    ok: r => { const u = String(r.querySelector('[data-u]').value || '').trim(); put(KEY.block, r.querySelector('[data-b]').checked ? '1' : '0'); put(KEY.mode, r.querySelector('[data-m]').checked ? null : 'block'); put(KEY.copyMode, r.querySelector('[data-c]').value || null);
      { const dOn = r.querySelector('[data-d]').checked; if(dOn !== docksOn()){ put(KEY.docks, dOn === HOST_DOCKS ? null : (dOn ? '1' : '0')); dropCore(); if(dOn){ ensureDocks(); core().catch(() => {}); } else undockAll(); } }
      if(u && u !== urlOf()){ if(!originOf(u)){ DVDCAD.toast('Địa chỉ không hợp lệ.'); return; } put(KEY.url, u === DEF_URL ? null : u); const open = !!S.panel; closePanel(); dropCore(); if(open) openPanel(); } }
  });
}

DVDCAD.addCommand('DVDREBAR', 'Mở bảng DVD Rebar (web) — đăng nhập bản quyền, chọn cấu kiện, chèn hình thép vào bản vẽ', async C => {
  if(S.panel && S.panel.style.display !== 'none'){
    const k = await C.getKeyword('Bảng DVD Rebar đang mở', ['Dong', 'Taila', 'Diachi', 'Chenlai', 'Trangthai', 'Napluoi'], 'Dong');
    if(k === 'Dong'){ S.panel.style.display = 'none'; CORE.stale = true; }
    else if(k === 'Taila'){ S.ready = false; S.frame.src = urlOf(); }
    else if(k === 'Diachi') settings();
    else if(k === 'Chenlai') await insertPacket(C, S.last);
    else if(k === 'Trangthai') await cmdStatus(C);
    else if(k === 'Napluoi'){ dropCore(); await cmdStatus(C); }
    return;
  }
  openPanel();
  C.log('DVD Rebar: ' + urlOf() + ' — chọn cấu kiện rồi bấm "Chèn vào bản vẽ" trong bảng. Lệnh vẽ thẳng: DVDVEDAM, DVDVECOT, DVDVEMONGCOC, DVDVE; sửa: DVDSUA; thống kê: DVDTHONGKE; danh sách: DVDQUANLY.');
}, { aliases: ['DVDR'] });
DVDCAD.addCommand('DVDCHEN', 'Chèn lại hình DVD Rebar nhận lần cuối', async C => { await insertPacket(C, S.last); });
DVDCAD.addCommand('DVDVEDAM', 'DVD Rebar: vẽ dầm (hộp thoại thông số → điểm chèn → khối, dữ liệu lưu trong bản vẽ)', C => drawNew(C, 'beam'), { aliases: ['DVDDAM'] });
DVDCAD.addCommand('DVDVECOT', 'DVD Rebar: vẽ cột', C => drawNew(C, 'column'), { aliases: ['DVDCOT'] });
DVDCAD.addCommand('DVDVEMONGCOC', 'DVD Rebar: vẽ móng cọc (đài cọc)', C => drawNew(C, 'pile_cap'), { aliases: ['DVDMONGCOC'] });
DVDCAD.addCommand('DVDVE', 'DVD Rebar: vẽ cấu kiện — chọn loại (dầm, cột, móng cọc, móng đơn, móng băng, vách, lõi, cầu thang… theo lõi)', C => drawNew(C, null));
DVDCAD.addCommand('DVDSUA', 'DVD Rebar: chọn khối DVD Rebar → sửa thông số đã lưu → vẽ lại tại chỗ', C => cmdEdit(C));
DVDCAD.addCommand('DVDTHONGKE', 'DVD Rebar: thống kê thép mọi cấu kiện trên bản vẽ → chèn bảng / xuất CSV', C => cmdSchedule(C), { aliases: ['DVDTK'] });
DVDCAD.addCommand('DVDQUANLY', 'DVD Rebar: danh sách cấu kiện trong bản vẽ (chọn, sửa, đổi tên, chép, xoá)', C => cmdManage(C), { aliases: ['DVDQL'] });
DVDCAD.addCommand('DVDCHENCAD', 'DVD Rebar: chèn rời một cấu kiện của bản vẽ bằng thực thể CAD thật (kích thước, khối tag + thuộc tính, kiểu chữ DVD_TEXT) như bản AutoCAD', C => cmdInsertCad(C));
DVDCAD.addCommand('DVDSUATHANH', 'DVD Rebar: sửa một thanh thép (Φ, số lượng, khoảng cách) — cũng mở khi nhấp đúp thanh / tag', C => cmdEditBar(C));
DVDCAD.addCommand('DVDTHONGTINTHEP', 'DVD Rebar: thông tin thanh thép (Φ, số lượng, chiều dài cắt, thống kê hay hình thể hiện, thanh gốc / bản chép)', C => cmdBarInfo(C));
DVDCAD.addCommand('DVDCHEPTHEP', 'DVD Rebar: chép thép bằng COPY với cách tính bản chép (hình thể hiện / thống kê thêm)', C => cmdCopyBars(C));
DVDCAD.addCommand('DVDCHEDO', 'DVD Rebar: cách chèn cấu kiện mới — thực thể rời như AutoCAD (mặc định) hay một khối', C => cmdMode(C));
DVDCAD.addCommand('DVDNAPBANVE', 'DVD Rebar: nạp cấu kiện từ bản vẽ do DVD Rebar bản AutoCAD tạo (liên kết hình gốc; DVDSUA để vẽ lại)', C => cmdImport(C), { aliases: ['DVDNAP'] });
// vòng 170: lệnh vẽ theo từng loại lõi web vẽ được (tên như bản AutoCAD); lõi không có loại đó thì lệnh báo rõ (drawNew)
DVDCAD.addCommand('DVDLOMOVACH', 'DVD Rebar: vẽ vách lỗ mở', C => drawNew(C, 'wall'));
DVDCAD.addCommand('DVDVACHLOI', 'DVD Rebar: vẽ vách lõi (thang máy / thang bộ)', C => drawNew(C, 'core_wall'));
DVDCAD.addCommand('DVDMONGDON', 'DVD Rebar: vẽ móng đơn', C => drawNew(C, 'isolated_footing'));
DVDCAD.addCommand('DVDMONGBANG', 'DVD Rebar: vẽ móng băng', C => drawNew(C, 'strip_footing'));
DVDCAD.addCommand('DVDCAUTHANG', 'DVD Rebar: vẽ thép cầu thang', C => drawNew(C, 'stair'));
// ---- Đợt 176 K (W5b): loại cấu kiện còn thiếu — tên lệnh như bản AutoCAD; vẽ bằng lõi web (cùng hàm vẽ lõi bản AutoCAD gọi), nhóm liên kết + NOD như AutoCAD
DVDCAD.addCommand('DVDLANHTO', 'DVD Rebar: lanh tô hàng loạt — bộ lanh tô (ô cửa + thông số → loại LT1…, bảng lanh tô, mặt đứng, mặt cắt, ô văng)', C => drawNew(C, 'lintel'));
DVDCAD.addCommand('DVDCOC', 'DVD Rebar: lồng thép cọc khoan nhồi / chi tiết đầu cọc ép, PHC', C => drawNew(C, 'pile_cage'));
DVDCAD.addCommand('DVDVACHVAT', 'DVD Rebar: vách vát / vách bậc (bảng thanh biến thiên)', C => drawNew(C, 'taper_wall'));
DVDCAD.addCommand('DVDTUONGVAY', 'DVD Rebar: tường vây (barrette) — mặt cắt, mặt đứng lồng thép, dầm đỉnh', C => drawNew(C, 'diaphragm_wall'));
DVDCAD.addCommand('DVDMONGBE', 'DVD Rebar: móng bè — lưới B1–T2, thép đầu cọc (ô móng chữ nhật nhập số)', C => drawNew(C, 'raft'));
DVDCAD.addCommand('DVDGIANGMONG', 'DVD Rebar: giằng móng giữa hai trục', C => drawNew(C, 'tie_beam'));
DVDCAD.addCommand('DVDTHANGXOAN', 'DVD Rebar: cầu thang xoắn ốc', C => drawNew(C, 'spiral_stair'));
DVDCAD.addCommand('DVDTHANGREQUAT', 'DVD Rebar: cầu thang rẻ quạt (chữ L có bậc rẻ quạt)', C => drawNew(C, 'winder_stair'));
DVDCAD.addCommand('DVDTHANGLIMON', 'DVD Rebar: cầu thang dầm limon', C => drawNew(C, 'limon_stair'));
DVDCAD.addCommand('DVDTHANGCX', 'DVD Rebar: cầu thang bậc công xôn', C => drawNew(C, 'cantilever_stair'));
DVDCAD.addCommand('DVDBE', 'DVD Rebar: bể nước, bể tự hoại, hồ bơi, hố pit, hố ga', C => drawNew(C, 'tank'));
DVDCAD.addCommand('DVDTUONGCHAN', 'DVD Rebar: tường chắn đất', C => drawNew(C, 'retaining_wall'));
DVDCAD.addCommand('DVDPARAPET', 'DVD Rebar: tường chắn mái / lan can BTCT', C => drawNew(C, 'parapet'));
DVDCAD.addCommand('DVDSENO', 'DVD Rebar: sê nô', C => drawNew(C, 'gutter'));
DVDCAD.addCommand('DVDOVANG', 'DVD Rebar: ô văng / mái đón', C => drawNew(C, 'canopy'));
DVDCAD.addCommand('DVDCKDB', 'DVD Rebar: cấu kiện đặc biệt — chọn loại (bể, tường chắn, tường chắn mái, sê nô, ô văng, bậc tam cấp)', C => cmdSpecial176(C));
// DVDCKDB như bản AutoCAD: hỏi loại [Be / TuongChan / Parapet / SeNo / OVang / TamCap] rồi vẽ loại đó
async function cmdSpecial176(C){
  const L = [['Be', 'tank', 'bể / hố'], ['TuongChan', 'retaining_wall', 'tường chắn đất'], ['Parapet', 'parapet', 'tường chắn mái / lan can'], ['SeNo', 'gutter', 'sê nô'], ['OVang', 'canopy', 'ô văng / mái đón'], ['TamCap', 'steps', 'bậc tam cấp']];
  const r = await A.getKw('Cấu kiện đặc biệt [' + L.map(x => x[0] + ' = ' + x[2]).join(' · ') + '] <Be>', { kw: L.map(x => ({ k: x[0].toUpperCase(), t: x[0] })), def: 'Be' });
  if(!r) return; let i = L.findIndex(x => x[0].toUpperCase() === String(r.kw || '').toUpperCase()); if(i < 0 && r.none) i = 0; if(i < 0) return;
  return drawNew(C, L[i][1]); }
// ---- Đợt 176 S: sàn — ô sàn + mô hình sàn (dầm / tường, cột, lỗ mở), loại ô, thép mũ theo cạnh, khai báo B1–T2, mặt cắt A-A; ô / mô hình mang XData như bản AutoCAD
DVDCAD.addCommand('DVDTHEPSAN', 'DVD Rebar: vẽ thép sàn — ô sàn, dầm / tường, cột, lỗ mở, loại ô, thép mũ theo cạnh, mặt cắt (như Vẽ thép sàn bản AutoCAD)', C => drawNew(C, 'slab'), { aliases: ['DVDSAN'] });
DVDCAD.addCommand('DVDSANPHANG', 'DVD Rebar: thép sàn phẳng không dầm — lưới trục theo cột, dải trên cột / giữa nhịp (như DVDSANPHANG bản AutoCAD)', C => drawNew(C, 'slab', null, FLAT_TWEAK));
// DVDSANPHANG: sàn mặc định (S1 6 000 × 4 500, S2 4 000 × 4 500) + cột 400 × 400 tại 6 góc ô — sửa / thêm cột trong hộp thông số
const FLAT_TWEAK = [['FlatSlab', 'True'], ['Section', 'False']].concat(...[[0, 0], [6100, 0], [10200, 0], [0, 4500], [6100, 4500], [10200, 4500]].map(([x, y], i) => [['+', 'Columns'], ['Name', 'C' + (i + 1), 'Columns[' + i + ']'], ['X', String(x), 'Columns[' + i + ']'], ['Y', String(y), 'Columns[' + i + ']'], ['Bx', '400', 'Columns[' + i + ']'], ['By', '400', 'Columns[' + i + ']']]));
DVDCAD.addCommand('DVDCAUHINHADDIN', 'DVD Rebar: cấu hình add-in — địa chỉ trang DVD Rebar web, cách chèn cấu kiện, cách tính thép chép, bảng neo', () => settings());   // ---- Đợt 178 R: DVDCAIDAT = Cài đặt DVD Rebar như bản AutoCAD (khối Đợt 178 R)
DVDCAD.addCommand('DVDTAIKHOAN', 'DVD Rebar: tài khoản, bản quyền, trạng thái lõi DVD Rebar web', C => cmdStatus(C));
DVDCAD.addCommand('DVDHUONGDAN', 'DVD Rebar: hướng dẫn — các lệnh của add-in DVD Rebar trong DVDCAD', () => helpDlg());
DVDCAD.addCommand('DVDCHUACOWEB', 'DVD Rebar: các nút của ribbon DVD Rebar bản AutoCAD chưa có ở bản web', () => notYetDlg());
// W2: bảng neo — lệnh ẩn chạy yêu cầu của bảng Thuộc tính (không ở ribbon / Lệnh add-in), lệnh bật / tắt bảng neo
DVDCAD.addCommand('DVDBANGLUU', 'DVD Rebar: (bảng Thuộc tính) vẽ lại cấu kiện theo thông số vừa sửa trong bảng', C => cmdPanelApply(C), { ribbon: false });
DVDCAD.addCommand('DVDBANGSUATHANH', 'DVD Rebar: (bảng Thuộc tính) sửa thanh thép theo bảng', C => cmdPanelEditBar(C), { ribbon: false });
DVDCAD.addCommand('DVDBANGNAM', 'DVD Rebar: (ô nắm) vẽ lại cấu kiện theo thông số vừa kéo', C => cmdPanelGrip(C), { ribbon: false });
DVDCAD.addCommand('DVDBANGNEO', 'DVD Rebar: bật / tắt bảng neo cạnh bản vẽ (Dự án, Thống kê) + mục DVD Rebar trong bảng Thuộc tính (Properties) của DVDCAD', C => { if(typeof DVDCAD.dock !== 'function'){ C.log('DVDBANGNEO: DVDCAD này chưa có bảng neo (DVDCAD.dock).'); return; } const on = !docksOn(); put(KEY.docks, on === HOST_DOCKS ? null : (on ? '1' : '0')); dropCore(); if(on){ ensureDocks(); core().catch(() => {}); C.log('DVDBANGNEO: đã bật bảng neo DVD Rebar' + (hasSec() ? ' (Dự án, Thống kê) + mục DVD Rebar trong bảng Thuộc tính (Ctrl+1).' : '.')); } else { undockAll(); C.log('DVDBANGNEO: đã tắt bảng neo (lõi chạy ngầm như trước).'); } });

/* ---- Đợt 176 C (W4 lô 1): lệnh panel Thép / Kiểm tra của bản AutoCAD — tên lệnh, lời nhắc, từ khoá như bản AutoCAD. Logic ở lõi (RPC của Web176C.cs → Pure\Core\W176C,
   cùng hàm DVD Rebar bản AutoCAD gọi); add-in chỉ hỏi người dùng, gửi mọi đối tượng thép của bản vẽ làm ngữ cảnh và áp { add, modify, erase } trong một bước UNDO.
   DVDTAG · DVDRAITHEP · DVDSOHIEU · DVDCAPNHAT · DVDCAPNHATTATCA · DVDLINKTK · DVDGANCK · DVDNHOMTHEP · DVDHUYNHOM · DVDTIMTHEP · DVDLOC */
const C176 = { last: null, member: 'D1', memberCount: 1, find: { member: '', mark: '', dia: '', details: false }, loc: ['TAG'] };
const CMDS176 = ['DVDTAG', 'DVDRAITHEP', 'DVDSOHIEU', 'DVDCAPNHAT', 'DVDCAPNHATTATCA', 'DVDLINKTK', 'DVDGANCK', 'DVDNHOMTHEP', 'DVDHUYNHOM', 'DVDTIMTHEP', 'DVDLOC'];
for(const c of CMDS176) MYCMDS.add(c);   // thay đổi do lệnh tự áp (xoá đường rải cũ…) không chạy lại copyBars / editBar
const isEsc176 = err => !!err && (err.code === 'cancel' || err.cancel || err.name === 'Cancel' || (err.constructor && err.constructor.name === 'Cancel'));
const items176 = () => rebarObjs().map(e => itemOf(e));
const barsOf176 = L => [...new Set((L || []).map(barOf).filter(Boolean))];
const realBars176 = L => [...new Set((L || []).map(e => e && (e.grp ? partsOf(e)[0] : e)).filter(e => e && rtype(e) === 'REBAR'))];
async function need176(C, method, cmd){
  if(!(await coreV2()) || !has(method)){ C.log(cmd + ': lõi DVD Rebar web chưa có lệnh này (' + method + ') — cập nhật trang DVD Rebar web.'); return false; } return true; }
/** gọi lõi với mọi đối tượng thép của bản vẽ, áp kết quả một bước UNDO, ghi dòng lệnh */
async function run176(C, cmd, method, params, label){
  const res = await call(method, Object.assign({ items: items176() }, params || {}));
  const r = applyRes(res, cmd + (label ? ': ' + label : ''));
  C176.last = { cmd, method, res, r };
  C.log(cmd + ': ' + ((res && res.message) || '') + (r.add || r.mod || r.del ? ' · thêm ' + r.add + ', sửa ' + r.mod + ', xoá ' + r.del + ' đối tượng (U: trả lại)' : ''));
  return res; }
// ---------- DVDTAG: chọn nhiều thanh → điểm đặt (mỗi nhóm thép một tag cạnh đầu thanh); TungThanh: chọn thanh rồi vị trí từng tag
async function cmdTag176(C){
  try{
    if(!(await need176(C, 'tagBars', 'DVDTAG'))) return;
    const r = await A.getSel('Chọn thép cần vẽ Tag', { filter: e => !!barOf(e), kw: [{ k: 'TungThanh', t: 'TungThanh' }] });
    if(r && r.kw){ let n = 0;
      while(true){ let p, at;
        try{ p = await A.getEnt('Chọn thanh thép cần tạo tag (đã tạo ' + n + ', Esc để kết thúc)', { filter: e => !!barOf(e) }); if(!p || !p.ent) break;
          at = await A.getPoint('Chọn vị trí đặt tag', { base: p.pt || undefined }); if(!at || !at.pt) break; }catch(err){ if(isEsc176(err)) break; throw err; }
        await run176(C, 'DVDTAG', 'tagBars', { bar: ensureH(barOf(p.ent)), near: p.pt ? [p.pt.x, p.pt.y] : undefined, at: [at.pt.x, at.pt.y] }, 'tag thanh ' + (rkv(barOf(p.ent)).MARK || '')); n++; }
      C.log('DVDTAG: đã tạo ' + n + ' tag.'); return; }
    const bars = barsOf176(r && r.sel); if(!bars.length){ C.log('DVDTAG: không có thanh thép DVD Rebar nào được chọn.'); return; }
    const p = await A.getPoint('Chọn điểm đặt Tag'); if(!p || !p.pt) return;
    await run176(C, 'DVDTAG', 'tagBars', { bars: bars.map(ensureH), pick: [p.pt.x, p.pt.y] }, bars.length + ' thanh');
  }catch(err){ report(C, err, 'DVDTAG'); } }
// ---------- DVDRAITHEP: thanh → khoảng cách a → hai điểm vùng rải → TatCa (vẽ thêm thanh thể hiện) / ChiDuongRai
async function cmdArray176(C){
  try{
    if(!(await need176(C, 'arrayBar', 'DVDRAITHEP'))) return;
    const b = await pickBar(C, 'Chọn thanh thép cần rải'); if(!b) return; const k = rkv(b);
    if(String(k.DETAIL || '0') !== '0'){ C.log('DVDRAITHEP: đây là thanh thể hiện (chi tiết). Chọn thanh thép gốc.'); return; }
    const a0 = +k.SPACING > 0 ? +k.SPACING : 150;
    const ra = await A.getNum('Khoảng cách rải a (mm) <' + a0 + '>', { def: a0 }); const a = ra && ra.num > 0 ? ra.num : a0;
    const p1 = await A.getPoint('Điểm đầu vùng rải'); if(!p1 || !p1.pt) return;
    const p2 = await A.getPoint('Điểm cuối vùng rải', { base: p1.pt }); if(!p2 || !p2.pt) return;
    if(Math.hypot(p2.pt.x - p1.pt.x, p2.pt.y - p1.pt.y) < a){ C.log('DVDRAITHEP: vùng rải ngắn hơn khoảng cách a.'); return; }
    const kw = await A.getKw('Thể hiện', { kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'ChiDuongRai', t: 'ChiDuongRai' }], def: 'TatCa' });
    const all = !(kw && /^ChiDuongRai$/i.test(String(kw.kw || '')));
    await run176(C, 'DVDRAITHEP', 'arrayBar', { handle: ensureH(b), spacing: a, p1: [p1.pt.x, p1.pt.y], p2: [p2.pt.x, p2.pt.y], all }, 'rải thanh ' + (k.MARK || '') + ' a' + a);
  }catch(err){ report(C, err, 'DVDRAITHEP'); } }
// ---------- DVDSOHIEU: chọn thanh (đánh lại số hiệu các thanh chọn) / TatCa / KhuyetSo
async function cmdRenumber176(C){
  try{
    if(!(await need176(C, 'renumberBars', 'DVDSOHIEU'))) return;
    const r = await A.getSel('Chọn các đối tượng', { filter: e => !!barOf(e), kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'KhuyetSo', t: 'KhuyetSo' }] });
    if(r && r.kw){ await run176(C, 'DVDSOHIEU', 'renumberBars', { mode: /^KhuyetSo$/i.test(String(r.kw)) ? 'missing' : 'all' }, String(r.kw)); return; }
    const bars = barsOf176(r && r.sel); if(!bars.length){ C.log('DVDSOHIEU: không tìm được thép cần đánh lại số hiệu.'); return; }
    await run176(C, 'DVDSOHIEU', 'renumberBars', { mode: 'selected', handles: bars.map(ensureH) }, bars.length + ' thanh chọn');
  }catch(err){ report(C, err, 'DVDSOHIEU'); } }
// ---------- DVDLINKTK: dựng lại mọi bảng thống kê đã chèn (khối DVDR_TK_…) theo thép hiện tại, tại chỗ, cùng khối
async function schedPacket176(){
  const bars = barItems(), byBars = bars.length && (await coreV2()) && has('scheduleBars');
  const use = present().filter(x => (!byBars || !x.l) && (x.n - (x.l ? 1 : 0) > 0 || x.s > 0 || (x.r.src && !x.r.src.replaced)));
  const items = use.map(x => ({ kind: x.r.kind, name: x.r.name, xml: x.r.xml })), title = 'BẢNG THỐNG KÊ THÉP';
  if(!use.length && !byBars) return null;
  return byBars ? await barsSchedule(bars, items, title, { packet: true }) : await call('schedule', { items, title, packet: true }); }
function schedTables176(){ const m = new Map();
  for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; const k = strsOf(xdApp(e, APP)); if(k[0] !== 'schedule') continue;
    if(!m.has(e.grp)) m.set(e.grp, { grp: e.grp, bm: e.bm, parts: [] }); m.get(e.grp).parts.push(e); }
  return [...m.values()]; }
async function linkTables176(C, cmd){
  const tabs = schedTables176(); if(!tabs.length){ C.log(cmd + ': bản vẽ chưa có bảng thống kê đã chèn (DVDTHONGKE › Chèn bảng…).'); return 0; }
  const s = await schedPacket176(); if(!s){ C.log(cmd + ': bản vẽ chưa có thép / cấu kiện DVD Rebar.'); return 0; }
  if(s.denied) throw new CoreError('denied', s.denied);
  const d = s.packet, err = d ? check(d) : 'không có gói hình'; if(err) throw new CoreError('bad', err);
  ensureLayers(d); const bb = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0]; const defs = window._dvdBlocks || (window._dvdBlocks = {});
  const names = [...new Set(tabs.map(t => baseBlock(t.bm.name)))]; const tx = dataTx(names); const add = [], del = [];
  for(const name of names) defs[name] = { name, base: { x: 0, y: 0 }, entities: defEnts(d, bb[0], bb[3]), _dvdr: sigOf(d) };
  for(const t of tabs){ const name = baseBlock(t.bm.name), px = t.bm.e, py = t.bm.f, bm = Object.assign({}, t.bm, { name }), gid = A.newGroupId('B');
    const ents = build(d, px - bb[0], py - bb[3]);
    for(const e of ents){ e.grp = gid; e.blk = name; e.bm = bm; e.bip = { x: px, y: py }; e.bxd = [[APP, [[1000, 'schedule'], [1000, name], [1070, STORE_V]]]]; }
    add.push(...ents); del.push(...t.parts); }
  mine(add); A.commit({ add, del }, cmd + ': dựng lại ' + tabs.length + ' bảng thống kê theo thép hiện tại (tổng ' + s.totalText + ' kg)'); tx.end();
  C176.last = { cmd, tables: tabs.length, totalText: s.totalText, totalKg: s.totalKg };
  C.log(cmd + ': dựng lại ' + tabs.length + ' bảng thống kê tại chỗ — ' + s.members + ' cấu kiện, tổng ' + s.totalText + ' kg.');
  return tabs.length; }
async function cmdRefresh176(C, all){
  const cmd = all ? 'DVDCAPNHATTATCA' : 'DVDCAPNHAT';
  try{
    if(!(await need176(C, 'refreshBars', cmd))) return;
    await run176(C, cmd, 'refreshBars', all ? { renumberMissing: true } : {}, all ? 'đường rải, hình thể hiện, tag, số hiệu thiếu' : 'đường rải, hình thể hiện, tag');
    if(all){ const n = await linkTables176(C, cmd); if(C176.last && C176.last.cmd === cmd) C176.last.tables = n; }
  }catch(err){ report(C, err, cmd); } }
// ---------- DVDGANCK: tiêu đề / block tên cấu kiện (đọc tên, SL) hoặc Nhap → chọn thép
const TITLE_NAME = /^(TEN|TENCK|TEN_CK|NAME|CK|CAUKIEN|CAU_KIEN|MEMBER|TITLE)$/i, TITLE_COUNT = /^(SL|SOLUONG|SO_LUONG|SLCK|SL_CK|QTY|COUNT)$/i;
async function titleOf176(e){
  if(!e) return null;
  if(e.grp && e.bm){ const P = partsOf(e).filter(x => x.att); const nm = P.find(x => TITLE_NAME.test(x.att)), ct = P.find(x => TITLE_COUNT.test(x.att));
    if(nm && String(nm.text || '').trim()){ const c = ct ? parseInt(String(ct.text).replace(/\D+/g, ''), 10) || 0 : 0; return { ok: true, name: String(nm.text).trim(), count: c }; }
    const t = P.map(x => x.text).join(' '); return t.trim() ? await call('parseTitle', { text: t }) : null; }
  if(e.type === 'TEXT' || e.type === 'MTEXT') return await call('parseTitle', { text: String(e.text || '').replace(/\\P/g, ' ').replace(/\{\\[^;]*;|\}/g, '') });
  return null; }
async function cmdAssign176(C){
  try{
    const pre = realBars176(EV.pre176 || []); EV.pre176 = null;   // thép chọn sẵn thì giữ lại (như bản AutoCAD)
    if(!(await need176(C, 'assignMember', 'DVDGANCK'))) return;
    let name = null, count = 0;
    const t = await A.getEnt('Chọn tiêu đề / block tên cấu kiện', { kw: [{ k: 'Nhap', t: 'Nhap' }], filter: e => e.type === 'TEXT' || e.type === 'MTEXT' || !!(e.grp && e.bm) });
    if(t && t.ent){ const pr = await titleOf176(t.ent);
      if(pr && pr.ok && pr.name){ name = pr.name; count = pr.count > 0 ? pr.count : 1; C.log('DVDGANCK: cấu kiện ' + name + ' (SL = ' + count + (pr.count > 0 ? ', đọc từ tiêu đề' : ', tiêu đề không ghi SL') + ').'); }
      else C.log('DVDGANCK: không đọc được tên cấu kiện từ đối tượng đã chọn, nhập tay.'); }
    if(!name){ const s = await A.getStr('Nhập tên cấu kiện <' + C176.member + '>', {}); name = s && s.str && s.str.trim() ? s.str.trim() : C176.member; }
    if(!name) return;
    if(count <= 0){ const n = await A.getNum('Số lượng cấu kiện <' + C176.memberCount + '>', { def: C176.memberCount }); count = n && n.num >= 1 ? Math.round(n.num) : C176.memberCount; }
    C176.member = name; C176.memberCount = count;
    const bars = pre.length ? pre : realBars176(((await A.getSel('Quét chọn các đối tượng cần gán cho cấu kiện ' + name, { filter: e => rtype(e) === 'REBAR' })) || {}).sel); if(!bars.length){ C.log('DVDGANCK: không có thanh thép nào được chọn.'); return; }
    await run176(C, 'DVDGANCK', 'assignMember', { handles: bars.map(ensureH), member: name, count }, bars.length + ' thanh → ' + name);
  }catch(err){ report(C, err, 'DVDGANCK'); } }
// ---------- DVDNHOMTHEP / DVDHUYNHOM
async function cmdGroup176(C){
  try{
    if(!(await need176(C, 'groupBars', 'DVDNHOMTHEP'))) return;
    const s = await A.getSel('Chọn các thanh thép cùng loại cần nhóm', { filter: e => rtype(e) === 'REBAR' }); const bars = realBars176(s && s.sel);
    if(bars.length < 2){ C.log('DVDNHOMTHEP: cần chọn ít nhất 2 thanh thép.'); return; }
    const m = await A.getEnt('Chọn thanh chính của nhóm (thanh được thống kê, gắn tag)', { filter: e => rtype(e) === 'REBAR' }); if(!m || !m.ent) return;
    await run176(C, 'DVDNHOMTHEP', 'groupBars', { handles: bars.map(ensureH), main: ensureH(m.ent) }, bars.length + ' thanh');
  }catch(err){ report(C, err, 'DVDNHOMTHEP'); } }
async function cmdUngroup176(C){
  try{
    if(!(await need176(C, 'ungroupBars', 'DVDHUYNHOM'))) return;
    const s = await A.getSel('Chọn các thanh thép để bỏ nhóm', { filter: e => rtype(e) === 'REBAR' }); const bars = realBars176(s && s.sel); if(!bars.length) return;
    await run176(C, 'DVDHUYNHOM', 'ungroupBars', { handles: bars.map(ensureH) }, bars.length + ' thanh');
  }catch(err){ report(C, err, 'DVDHUYNHOM'); } }
// ---------- DVDTIMTHEP: cấu kiện / số hiệu / Φ (* ? đại diện, nhiều giá trị cách nhau dấu phẩy, Φ theo khoảng 12-20, cấu kiện "-" = chưa gán) → danh sách gom → chọn
function selectAfter176(list){ setTimeout(() => { try{ selEnts.clear(); for(const e of list) for(const p of partsOf(e)) selEnts.add(p); DVDCmd.refreshPalette && DVDCmd.refreshPalette(true); draw(); }catch(_){} }, 0); }
async function cmdFind176(C){
  try{
    if(!(await need176(C, 'findBars', 'DVDTIMTHEP'))) return;
    const q = Object.assign({}, C176.find);
    const pb = barsOf176(EV.pre176 || []); EV.pre176 = null;
    if(pb.length){ const k = rkv(pb[0]); q.member = String(k.MEMBER || '').trim() || '-'; q.mark = String(k.MARK || '').trim(); q.dia = ''; }
    const row = (lab, key, hint) => '<div class="row"><label>' + esc(lab) + '</label><input type="text" data-k="' + key + '" value="' + esc(q[key] || '') + '" placeholder="' + esc(hint) + '"></div>';
    const html = CSS + '<div class="dvdr-pd" style="min-height:0;display:block" translate="no">' + row('Tên cấu kiện', 'member', '* = mọi cấu kiện, - = chưa gán') + row('Số hiệu', 'mark', '* = mọi số hiệu') + row('Đường kính Φ', 'dia', '16,20 hoặc 12-20')
      + '<div class="row"><label>Hình thể hiện</label><input type="checkbox" data-k="details"' + (q.details ? ' checked' : '') + '></div></div>';
    const v = await new Promise(res => { A.dialog({ title: 'DVD Rebar — tìm thép (DVDTIMTHEP)', html, okText: 'Tìm', help: false, cancel: () => res(null),
      ok: r => { const o = {}; for(const i of r.querySelectorAll('[data-k]')) o[i.dataset.k] = i.type === 'checkbox' ? i.checked : String(i.value || '').trim(); res(o); } }); });
    if(!v){ C.log('*Huỷ*'); return; }
    C176.find = v;
    const f = await call('findBars', { items: items176(), member: v.member, mark: v.mark, dia: v.dia, details: !!v.details });
    C176.last = { cmd: 'DVDTIMTHEP', res: f }; C.log('DVDTIMTHEP: ' + f.summary);
    const rows = f.rows || []; if(!rows.length) return;
    const tr = rows.map((r, i) => '<tr data-i="' + i + '" style="cursor:pointer"><td>' + esc(r.kind) + '</td><td>' + esc(r.member || '(chưa gán)') + '</td><td>' + esc(r.mark || '?') + '</td><td class="n">' + fmtN(r.dia, 0) + '</td><td>' + esc(r.barKind) + '</td><td class="n">' + r.handles.length + '</td><td class="n">' + (r.bars || '') + '</td><td class="n">'
      + (r.lmax > 0 ? (Math.abs(r.lmax - r.lmin) < 0.5 ? fmtN(r.lmin, 0) : fmtN(r.lmin, 0) + '÷' + fmtN(r.lmax, 0)) : '') + '</td><td class="n">' + (r.kg ? fmtN(r.kg, 1) : '') + '</td></tr>').join('');
    let pick = null;
    const act = await new Promise(res => { A.dialog({ title: 'DVD Rebar — tìm thép: ' + rows.length + ' dòng', wide: true, okText: 'Chọn thép', cancelText: 'Đóng', help: false,
      html: CSS + '<div class="dvdr-tk" translate="no"><div style="margin-bottom:6px">' + esc(f.summary) + ' Nhấp một dòng để chọn riêng dòng đó.</div><div class="box"><table><thead><tr><th>Loại</th><th>Cấu kiện</th><th>SH</th><th>Ø</th><th>Thép</th><th>Đối tượng</th><th>Thanh</th><th>L (mm)</th><th>kg</th></tr></thead><tbody>' + tr + '</tbody></table></div></div>',
      onOpen: r => { for(const t of r.querySelectorAll('tr[data-i]')) t.onclick = () => { for(const x of r.querySelectorAll('tr[data-i]')) x.style.background = ''; t.style.background = 'rgba(61,111,182,.35)'; pick = +t.dataset.i; }; },
      ok: () => res('sel'), cancel: () => res(null) }); });
    if(act !== 'sel') return;
    const use = pick != null ? [rows[pick]] : rows.filter(r => r.kind === 'Thép'); const ents = use.flatMap(r => r.handles.map(byH)).filter(Boolean);
    C176.lastSelect = ents; selectAfter176(ents); C.log('DVDTIMTHEP: đã chọn ' + ents.length + ' đối tượng.');
  }catch(err){ report(C, err, 'DVDTIMTHEP'); } }
// ---------- DVDLOC: chọn / ẩn / hiện đối tượng DVD Rebar theo loại (trong vùng chọn hoặc cả bản vẽ) — đọc XDATA DVDRebar của bản vẽ
const LOC176 = [['REBAR', 'Thép (thanh thống kê)'], ['STIRRUP', 'Thép đai'], ['DETAIL', 'Hình thể hiện'], ['TAG', 'Tag'], ['DIST', 'Đường rải'], ['BARLBL', 'Chữ chiều dài đoạn']];
function locKind176(e){ const t = rtype(e), k = rkv(e); if(t === 'REBAR'){ if(String(k.DETAIL || '0') !== '0') return 'DETAIL'; return /stirrup|tie|đai|dai/i.test(String(k.KIND || '')) ? 'STIRRUP' : 'REBAR'; } return LOC176.some(x => x[0] === t) ? t : null; }
async function cmdFilter176(C){
  try{
    const pre = (EV.pre176 || []).filter(Boolean); EV.pre176 = null;
    const all = rebarObjs(), cnt = {}; for(const e of all){ const k = locKind176(e); if(k) cnt[k] = (cnt[k] || 0) + 1; }
    const html = CSS + '<div class="dvdr-pd" style="min-height:0;display:block" translate="no"><div style="margin-bottom:6px">Phạm vi: ' + (pre.length ? pre.length + ' đối tượng chọn sẵn' : 'cả bản vẽ') + '</div>'
      + LOC176.map(([k, t]) => '<div class="row"><label>' + esc(t) + ' (' + (cnt[k] || 0) + ')</label><input type="checkbox" data-k="' + k + '"' + (C176.loc.includes(k) ? ' checked' : '') + '></div>').join('')
      + '<div class="row"><label>Thao tác</label><select data-a="1"><option value="sel">Chọn</option><option value="hide">Ẩn</option><option value="show">Hiện tất cả</option></select></div></div>';
    const v = await new Promise(res => { A.dialog({ title: 'DVD Rebar — lọc đối tượng (DVDLOC)', html, okText: 'Làm', help: false, cancel: () => res(null),
      ok: r => res({ kinds: [...r.querySelectorAll('[data-k]')].filter(i => i.checked).map(i => i.dataset.k), act: r.querySelector('[data-a]').value }) }); });
    if(!v){ C.log('*Huỷ*'); return; }
    if(v.act === 'show'){ setTimeout(() => DVDCmd.run('UNISOLATEOBJECTS'), 0); C.log('DVDLOC: hiện lại mọi đối tượng đang ẩn.'); return; }
    if(!v.kinds.length){ C.log('DVDLOC: chưa chọn loại đối tượng.'); return; }
    C176.loc = v.kinds;
    const scope = pre.length ? new Set(pre.map(e => e.grp ? partsOf(e)[0] : e)) : null;
    const pick = all.filter(e => v.kinds.includes(locKind176(e)) && (!scope || scope.has(e)));
    C176.lastSelect = pick; C176.last = { cmd: 'DVDLOC', n: pick.length, act: v.act };
    if(!pick.length){ C.log('DVDLOC: không có đối tượng nào thuộc loại đã chọn.'); return; }
    selectAfter176(pick);
    if(v.act === 'hide') setTimeout(() => DVDCmd.run('HIDEOBJECTS'), 30);
    C.log('DVDLOC: ' + (v.act === 'hide' ? 'ẩn ' : 'chọn ') + pick.length + ' đối tượng (' + v.kinds.map(k => (LOC176.find(x => x[0] === k) || [k, k])[1].toLowerCase()).join(', ') + ')' + (v.act === 'hide' ? ' — hiện lại bằng DVDLOC › Hiện tất cả.' : '.'));
  }catch(err){ report(C, err, 'DVDLOC'); } }
DVDCAD.on && DVDCAD.on('commandWillStart', ev => { if(!ev.nested && /^(DVDTIMTHEP|DVDLOC|DVDGANCK)$/.test(String(ev.command || ''))){ try{ EV.pre176 = [...selEnts]; }catch(_){ EV.pre176 = null; } } });
DVDCAD.addCommand('DVDTAG', 'DVD Rebar: tag số hiệu thép — chọn nhiều thanh rồi điểm đặt (mỗi nhóm thép một tag), TungThanh: từng thanh', C => cmdTag176(C));
DVDCAD.addCommand('DVDRAITHEP', 'DVD Rebar: rải thanh theo khoảng cách giữa hai điểm (đường rải, số thanh tự tính, thanh thể hiện)', C => cmdArray176(C));
DVDCAD.addCommand('DVDSOHIEU', 'DVD Rebar: cập nhật số hiệu thép (thanh chọn / TatCa / KhuyetSo) và làm mới tag', C => cmdRenumber176(C));
DVDCAD.addCommand('DVDCAPNHAT', 'DVD Rebar: cập nhật đường rải, bản triển khai (hình thể hiện), tag', C => cmdRefresh176(C, false));
DVDCAD.addCommand('DVDCAPNHATTATCA', 'DVD Rebar: cập nhật tất cả — đường rải, hình thể hiện, tag, đánh số thanh thiếu số hiệu, dựng lại bảng thống kê đã chèn', C => cmdRefresh176(C, true));
DVDCAD.addCommand('DVDLINKTK', 'DVD Rebar: link thống kê — dựng lại các bảng thống kê đã chèn theo thép hiện tại', async C => { try{ await linkTables176(C, 'DVDLINKTK'); }catch(err){ report(C, err, 'DVDLINKTK'); } });
DVDCAD.addCommand('DVDGANCK', 'DVD Rebar: gán cấu kiện — chọn tiêu đề / block tên cấu kiện (đọc tên, SL) rồi chọn thép', C => cmdAssign176(C));
DVDCAD.addCommand('DVDNHOMTHEP', 'DVD Rebar: nhóm thép — gom các thanh giống nhau, thanh chính đếm tổng số lượng', C => cmdGroup176(C));
DVDCAD.addCommand('DVDHUYNHOM', 'DVD Rebar: hủy nhóm thép về các thanh riêng', C => cmdUngroup176(C));
DVDCAD.addCommand('DVDTIMTHEP', 'DVD Rebar: tìm thép theo cấu kiện / số hiệu / Φ (* ? đại diện, 12-20), chọn trên bản vẽ', C => cmdFind176(C));
DVDCAD.addCommand('DVDLOC', 'DVD Rebar: lọc đối tượng DVD Rebar theo loại (thép, đai, hình thể hiện, tag, đường rải, chữ chiều dài đoạn) — chọn / ẩn / hiện', C => cmdFilter176(C));
// ---- hết Đợt 176 C

/* ---- Đợt 177 X (W4 lô sau): lệnh panel Cắt Nối của bản AutoCAD — tên lệnh, lời nhắc, từ khoá như bản AutoCAD. Logic ở lõi (RPC của Web177X.cs → Pure\Core\W177X: BarCut177,
   CutCore177, AutoCut.Compute — cùng hàm DVD Rebar bản AutoCAD gọi); add-in hỏi người dùng, gửi mọi đối tượng thép của bản vẽ làm ngữ cảnh (run176) và áp { add, modify, erase }
   trong một bước UNDO. Vùng cắt (DVDVUNGCAT) là polyline kín trên lớp vùng cắt của Cài đặt (DVD_VUNGCAT) như AutoCAD; vùng cắt sàn mang XDATA DVDRebar CUTZONE (LAYER, DIR).
   DVDCATTHEP · DVDCATTUDONG · DVDVUNGCAT · DVDCHIATHEP · DVDNOITHEP · DVDGOPDOAN */
const C177 = { stock: null, lapF: null, zoneLayer: 'DVD_VUNGCAT' };
const CMDS177 = ['DVDCATTHEP', 'DVDCATTUDONG', 'DVDVUNGCAT', 'DVDCHIATHEP', 'DVDNOITHEP', 'DVDGOPDOAN'];
for(const c of CMDS177) MYCMDS.add(c);
const pts177 = p => [p.x, p.y];
/** thanh thép chọn sẵn (lúc lệnh bắt đầu) hoặc quét chọn */
async function bars177(C, msg){
  const pre = realBars176((EV.pre177 || []).map(e => DVDCAD.live(e)).filter(Boolean)); EV.pre177 = null; if(pre.length) return pre;
  return realBars176(((await A.getSel(msg, { filter: e => rtype(e) === 'REBAR' })) || {}).sel); }
/** cấu hình cắt của lõi (lớp vùng cắt, cây thép, hệ số nối) + loại thanh của DVDCATTHEP */
async function info177(handles){ const r = await call('classifyBars', { items: handles && handles.length ? items176() : [], handles: handles || [] }); if(r && r.zoneLayer) C177.zoneLayer = r.zoneLayer; return r || {}; }
// ---------- DVDCATTHEP: quét chọn thanh của mọi cấu kiện, tự nhận loại: thép cột / thép chủ đứng → đường cắt 2 điểm (nối vùng nén); thép sàn → đường cắt, nối chồng; dầm / thanh khác → một vị trí
async function cmdCut177(C){
  try{
    if(!(await need176(C, 'cutBars', 'DVDCATTHEP'))) return;
    const bars = await bars177(C, 'Chọn các thanh thép cần cắt (dầm, cột, sàn, thép vòng):'); if(!bars.length){ C.log('DVDCATTHEP: không có thanh thép nào để cắt.'); return; }
    const inf = await info177(bars.map(ensureH)), rows = inf.rows || [], by = k => rows.filter(r => r.cls === k).map(r => r.handle);
    const NAME = { column: 'thép cột / vách', slab: 'thép sàn', beam: 'thép dầm / thanh khác', ring: 'thép vòng' }, order = ['column', 'slab', 'beam', 'ring'].filter(k => by(k).length);
    const st = by('stirrup').length;
    if(!order.length){ C.log(st ? 'DVDCATTHEP: chỉ chọn thép đai (' + st + ' thanh) — thép đai không cắt theo vị trí.' : 'DVDCATTHEP: không có thanh thép nào để cắt.'); return; }
    if(st) C.log('DVDCATTHEP: bỏ qua ' + st + ' thanh đai.');
    const many = order.length > 1; if(many) C.log('DVDCATTHEP: đã chọn ' + order.map(k => by(k).length + ' ' + NAME[k]).join(', ') + ' — cắt lần lượt từng loại.');
    for(const k of order){ const hs = by(k).filter(h => byH(h)); if(!hs.length) continue;
      if(many) C.log('— ' + NAME[k] + ' (' + hs.length + ' thanh):');
      if(k === 'column'){
        const p1 = await A.getPoint('Chọn điểm đầu tiên:'); if(!p1 || !p1.pt) return;
        const p2 = await A.getPoint('Chọn điểm thứ hai:', { base: p1.pt }); if(!p2 || !p2.pt) return;
        await run176(C, 'DVDCATTHEP', 'cutBars', { handles: hs, mode: 'column', p1: pts177(p1.pt), p2: pts177(p2.pt) }, hs.length + ' ' + NAME[k]); }
      else if(k === 'slab'){
        const p1 = await A.getPoint('Chọn điểm đầu tiên'); if(!p1 || !p1.pt) return;
        const p2 = await A.getPoint('Chọn điểm thứ hai', { base: p1.pt }); if(!p2 || !p2.pt) return;
        const lf0 = +inf.lapFactor || 40; const r = await A.getNum((inf.barGrade ? 'Chiều dài nối chồng (×d, giữ mặc định: theo mác từng thanh)' : 'Chiều dài nối chồng (×d)') + ' <' + lf0 + '>', { def: lf0 });
        await run176(C, 'DVDCATTHEP', 'cutBars', { handles: hs, mode: 'line', p1: pts177(p1.pt), p2: pts177(p2.pt), lapFactor: r && r.num > 0 ? r.num : lf0 }, hs.length + ' ' + NAME[k]); }
      else if(k === 'beam'){
        const p = await A.getPoint('Chọn vị trí cắt (tâm đoạn nối):'); if(!p || !p.pt) return;
        await run176(C, 'DVDCATTHEP', 'cutBars', { handles: hs, mode: 'point', at: pts177(p.pt) }, hs.length + ' ' + NAME[k]); }
      else C.log('DVDCATTHEP: ' + hs.length + ' thép vòng kín — cắt thép vòng (chọn mối nối trên vòng) chưa có trên bản web, dùng bản AutoCAD.'); }
  }catch(err){ report(C, err, 'DVDCATTHEP'); } }
// ---------- vùng cắt trên bản vẽ (polyline kín trên lớp vùng cắt; XDATA CUTZONE LAYER / DIR của vùng cắt sàn)
function zones177(){
  const L = String(C177.zoneLayer || 'DVD_VUNGCAT').toUpperCase(), out = [];
  for(const e of ME()){ if(!e || e.grp || e.type !== 'POLYLINE' || !e.closed || String(e.layer || '').toUpperCase() !== L) continue; const g = geomOf(e); if(!g || !g.pts || g.pts.length < 3) continue;
    const k = rkv(e); out.push({ pts: g.pts, layer: String(k.TYPE || '').toUpperCase() === 'CUTZONE' ? String(k.LAYER || '') : '', dir: String(k.TYPE || '').toUpperCase() === 'CUTZONE' ? String(k.DIR || '') : '', ent: e }); }
  return out; }
// ---------- DVDCATTUDONG: cắt tự động theo chiều dài cắt ưu tiên (ước số cây 11.7 m), mối nối trong vùng cắt
async function cmdAutoCut177(C){
  try{
    if(!(await need176(C, 'autoCutBars', 'DVDCATTUDONG'))) return;
    await info177([]); const zs = zones177();
    C.log('DVDCATTUDONG: ' + (zs.length ? zs.length + ' vùng cắt trên bản vẽ (lớp ' + C177.zoneLayer + ') — mối nối đặt trong vùng.' : 'chưa có vùng cắt (DVDVUNGCAT) — mối nối đặt theo chiều dài cắt ưu tiên.'));
    const bars = await bars177(C, 'Chọn các thanh thép cần cắt (dầm, cột, sàn, móng, thép vòng):'); if(!bars.length) return;
    const res = await run176(C, 'DVDCATTUDONG', 'autoCutBars', { handles: bars.map(ensureH), zones: zs.map(z => ({ pts: z.pts, layer: z.layer, dir: z.dir })) }, bars.length + ' thanh');
    if(res && res.settings) C.log(res.settings);
  }catch(err){ report(C, err, 'DVDCATTUDONG'); } }
// ---------- DVDVUNGCAT: chữ nhật 2 góc / DaGiac; Chon polyline kín; TuDong: vùng cắt sàn theo ô sàn; Xoa
function zoneEnt177(pts, xd, color){
  const lay = layerName(C177.zoneLayer || 'DVD_VUNGCAT'); if(!A.layerNames().includes(lay)) A.addLayer(lay);
  const parts = buildV2({ v: 3, standards: {}, ents: [{ type: 'LWPOLYLINE', layer: lay, color: color || 256, pts: pts.map(p => [p.x, p.y]), bulges: pts.map(() => 0), closed: true }] }, 0, 0, { flat: false });
  const e = parts[0]; if(!e) return null; e.hnd = nextHandle(); if(xd) e.xd = [[RAPP, xd]]; return e; }
async function cmdZone177(C){
  try{
    await info177([]);
    const pre = (EV.pre177 || []).map(e => DVDCAD.live(e)).filter(Boolean); EV.pre177 = null;
    const slabsPre = pre.filter(e => rtype(e) === 'SLAB');
    if(slabsPre.length){ await slabZones177(C, slabsPre); return; }
    let r = await A.getPoint('Vẽ vùng cho phép cắt thép (góc thứ nhất)', { kw: [{ k: 'Chon', t: 'Chon' }, { k: 'TuDong', t: 'TuDong' }, { k: 'Xoa', t: 'Xoa' }] });
    if(r && /^TuDong$/i.test(String(r.kw || ''))){ const s = await A.getSel('Lựa chọn các đối tượng để tạo vùng cắt:', { filter: e => rtype(e) === 'SLAB' }); await slabZones177(C, (s && s.sel) || []); return; }
    if(r && /^Chon$/i.test(String(r.kw || ''))){
      const s = await A.getSel('Chọn các polyline kín làm vùng cắt:', { filter: e => e.type === 'POLYLINE' }); const L = ((s && s.sel) || []).filter(e => e.closed && !e.grp);
      const lay = layerName(C177.zoneLayer); if(!A.layerNames().includes(lay)) A.addLayer(lay);
      const rep = L.map(e => { const w = jclone(e); delete w.userAdded; w.layer = lay; delete w.col; delete w.aci; w.bl = 1; return [e, w]; });
      if(rep.length){ mine(rep.map(x => x[1])); A.commit({ rep }, 'DVDVUNGCAT: ' + rep.length + ' polyline kín → vùng cắt'); }
      C.log('DVDVUNGCAT: đã chuyển ' + rep.length + ' polyline kín thành vùng cắt thép (layer ' + lay + ', không in).'); return; }
    if(r && /^Xoa$/i.test(String(r.kw || ''))){ const zs = zones177().map(z => z.ent); if(zs.length) A.commit({ del: zs }, 'DVDVUNGCAT: xoá ' + zs.length + ' vùng cắt'); C.log('DVDVUNGCAT: đã xóa ' + zs.length + ' vùng cắt thép.'); return; }
    let k = 0;
    while(r && r.pt){
      const p1 = r.pt; let verts = [p1];
      const c = await A.getPoint('Góc đối diện', { base: p1, rubber: false, kw: [{ k: 'DaGiac', t: 'DaGiac' }], preview: (g, p) => g.poly([p1, { x: p.x, y: p1.y }, p, { x: p1.x, y: p.y }], true) });
      if(c && /^DaGiac$/i.test(String(c.kw || ''))){ let last = p1;
        for(;;){ const q = await A.getPoint('Đỉnh tiếp theo của vùng (đã có ' + verts.length + ' đỉnh, Enter để đóng vùng):', { base: last, rubber: false, preview: (g, p) => g.poly(verts.concat([p]), true) }); if(!q || !q.pt) break;
          if(Math.hypot(q.pt.x - last.x, q.pt.y - last.y) < 1e-6) continue; verts.push(q.pt); last = q.pt; }
        if(verts.length < 3){ C.log('Vùng đa giác cần ít nhất 3 đỉnh — bỏ qua.'); verts = null; } }
      else if(c && c.pt) verts = [p1, { x: c.pt.x, y: p1.y }, c.pt, { x: p1.x, y: c.pt.y }];
      else verts = null;
      if(verts){ const e = zoneEnt177(verts); if(e){ mine([e]); A.commit({ add: [e] }, 'DVDVUNGCAT: vùng cắt thép'); k++; } }
      r = await A.getPoint('Góc thứ nhất vùng cắt (đã vẽ ' + k + ', Enter để kết thúc):');
    }
    if(k > 0) C.log('DVDVUNGCAT: đã vẽ ' + k + ' vùng cắt thép. DVDCATTUDONG sẽ chỉ đặt mối nối trong các vùng này.');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDVUNGCAT'); } }
/** vùng cắt sàn cho các ô sàn (XDATA SLAB): lớp trên ("T") nối 1/3 giữa nhịp, lớp dưới ("B") nối tại gối (1/4 nhịp + vượt mép ô) — mỗi phương X / Y một bộ (như CutCommands.SlabZones) */
async function slabZones177(C, slabs){
  const inf = await info177([]), over = Math.max(0, +inf.slabZoneOver || 0), add = []; let n = 0;
  for(const s of slabs){ const g = geomOf(s); if(!g || !g.pts || g.pts.length < 3) continue; n++;
    const xs = g.pts.map(p => p[0]), ys = g.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), lx = x1 - x0, ly = y1 - y0;
    const Z = (a0, b0, a1, b1, layer, dir) => { if(a1 - a0 < 1 || b1 - b0 < 1) return; const e = zoneEnt177([{ x: a0, y: b0 }, { x: a1, y: b0 }, { x: a1, y: b1 }, { x: a0, y: b1 }],
      [[1000, 'TYPE'], [1000, 'CUTZONE'], [1000, 'LAYER'], [1000, layer], [1000, 'DIR'], [1000, dir]], layer === 'T' ? 30 : 150); if(e) add.push(e); };
    Z(x0 + lx / 3, y0 - over, x1 - lx / 3, y1 + over, 'T', 'X'); Z(x0 - over, y0 + ly / 3, x1 + over, y1 - ly / 3, 'T', 'Y');
    Z(x0 - over, y0 - over, x0 + lx / 4, y1 + over, 'B', 'X'); Z(x1 - lx / 4, y0 - over, x1 + over, y1 + over, 'B', 'X');
    Z(x0 - over, y0 - over, x1 + over, y0 + ly / 4, 'B', 'Y'); Z(x0 - over, y1 - ly / 4, x1 + over, y1 + over, 'B', 'Y'); }
  if(add.length){ mine(add); A.commit({ add }, 'DVDVUNGCAT: vùng cắt sàn ' + n + ' ô'); }
  C.log(n === 0 ? 'DVDVUNGCAT: không có ô sàn nào được chọn (DVDTHEPSAN).' : 'DVDVUNGCAT: đã tạo ' + add.length + ' vùng cắt cho ' + n + ' ô sàn: lớp trên (cam) nối giữa nhịp, lớp dưới (xanh) nối tại gối, vượt mép ô ' + fmtN(over, 0) + ' mm. DVDCATTUDONG chọn vùng theo lớp / phương của thanh.'); }
// ---------- DVDCHIATHEP: chia thanh dài hơn cây thép thành các đoạn có nối chồng
async function cmdSplit177(C){
  try{
    if(!(await need176(C, 'splitStock', 'DVDCHIATHEP'))) return;
    const bars = await bars177(C, 'Chọn các thanh thép cần chia theo cây thép:'); if(!bars.length) return;
    const inf = await info177([]); const s0 = C177.stock || +inf.stock || 11700, l0 = C177.lapF || +inf.lapFactor || 40;
    const s = await A.getNum('Chiều dài đoạn cắt tối đa (mm) <' + s0 + '>', { def: s0 }); const stock = s && s.num > 0 ? s.num : s0;
    const l = await A.getNum((inf.barGrade ? 'Hệ số nối chồng (×d, giữ mặc định: theo mác từng thanh)' : 'Hệ số nối chồng (×d)') + ' <' + l0 + '>', { def: l0 }); const lapF = l && l.num > 0 ? l.num : l0;
    await run176(C, 'DVDCHIATHEP', 'splitStock', { handles: bars.map(ensureH), stock, lapFactor: lapF }, bars.length + ' thanh, cây ' + stock);
  }catch(err){ report(C, err, 'DVDCHIATHEP'); } }
// ---------- DVDNOITHEP: nối hai thanh thẳng hàng thành một
async function cmdJoin177(C){
  try{
    if(!(await need176(C, 'joinBars', 'DVDNOITHEP'))) return;
    const a = await A.getEnt('Chọn thanh thép thứ nhất:', { filter: e => !!barOf(e) }); if(!a || !a.ent) return;
    const b = await A.getEnt('Chọn thanh thép thứ hai:', { filter: e => !!barOf(e) }); if(!b || !b.ent) return;
    const ba = barOf(a.ent), bb = barOf(b.ent); if(ba === bb){ C.log('Hai lần chọn cùng một thanh.'); return; }
    await run176(C, 'DVDNOITHEP', 'joinBars', { a: ensureH(ba), b: ensureH(bb) }, 'nối 2 thanh');
  }catch(err){ report(C, err, 'DVDNOITHEP'); } }
// ---------- DVDGOPDOAN: gộp các đoạn của một thanh đã cắt / nối thành một thanh gốc (3a, 3b…)
async function cmdMerge177(C){
  try{
    if(!(await need176(C, 'mergePieces', 'DVDGOPDOAN'))) return;
    const pre = barsOf176((EV.pre177 || []).map(e => DVDCAD.live(e)).filter(Boolean)); EV.pre177 = null;
    const bars = pre.length ? pre : barsOf176(((await A.getSel('Chọn các đoạn của một thanh thép đã cắt / nối (cả đoạn nối cột cũ) để gộp thành 3a, 3b…:', { filter: e => !!barOf(e) })) || {}).sel);
    if(!bars.length) return;
    await run176(C, 'DVDGOPDOAN', 'mergePieces', { handles: bars.map(ensureH) }, bars.length + ' đoạn');
  }catch(err){ report(C, err, 'DVDGOPDOAN'); } }
// ---------- DVDDOITHEP (chế độ mặc định): dời các thanh chọn cùng tag (+ đường dẫn, vạch) và nhãn chiều dài đoạn ở cùng hình vẽ (như RebarCommands.Companions: tag / nhãn cách thanh
// ≤ max(500, 15 × tỉ lệ)); TrienKhai / TungThanh / KhungBocTach chưa có trên bản web
function companions177(bars, tol){
  const hs = new Set(bars.map(b => ensureH(b))), out = [], seen = new Set();
  const near = (e, b) => { const g = geomOf(e), V = (geomOf(b) || {}).pts || []; const p = g && g.pts && g.pts[0]; if(!p || V.length < 2) return true; let d = Infinity;
    for(let i = 1; i < V.length; i++){ const a = V[i - 1], c = V[i], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; d = Math.min(d, Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1])); } return d <= tol; };
  for(const e of rebarObjs()){ const t = rtype(e); if(t !== 'TAG' && t !== 'BARLBL') continue; const h = String(rkv(e).REBAR || '').toUpperCase(); if(!hs.has(h)) continue;
    const b = byH(h); if(!b || !near(e, b)) continue; for(const p of partsOf(e)) if(!seen.has(p)){ seen.add(p); out.push(p); } }
  return out; }
async function cmdMove177(C){
  try{
    const pre = barsOf176((EV.pre177 || []).map(e => DVDCAD.live(e)).filter(Boolean)); EV.pre177 = null;
    let bars = pre;
    if(!bars.length){ const r = await A.getSel('Chọn thanh thép cần di chuyển', { filter: e => !!barOf(e), kw: [{ k: 'TrienKhai', t: 'TrienKhai' }, { k: 'TungThanh', t: 'TungThanh' }, { k: 'KhungBocTach', t: 'KhungBocTach' }] });
      if(r && r.kw){ C.log('DVDDOITHEP ' + r.kw + ': chưa có trên bản web (bản triển khai liên kết / khung bóc tách — dùng bản AutoCAD). Chế độ mặc định dời thanh cùng tag, nhãn đoạn.'); return; }
      bars = barsOf176(r && r.sel); }
    if(!bars.length){ C.log('Không có thanh thép DVD Rebar nào được chọn.'); return; }
    const inf = await info177([]).catch(() => ({})); const sc = +(inf && inf.scale) || 25;
    const ents = []; const seen = new Set(); for(const b of bars) for(const p of partsOf(b)) if(!seen.has(p)){ seen.add(p); ents.push(p); }
    const comp = companions177(bars, Math.max(500, 15 * sc)).filter(p => !seen.has(p));
    const bp = await A.getPoint('Chọn điểm gốc:'); if(!bp || !bp.pt) return;
    const dp = await A.getPoint('Chọn điểm:', { base: bp.pt }); if(!dp || !dp.pt) return;
    const dx = dp.pt.x - bp.pt.x, dy = dp.pt.y - bp.pt.y; if(!dx && !dy) return;
    const rep = ents.concat(comp).map(e => { const w = jclone(e); delete w.userAdded; if(typeof window.translateEnt === 'function') window.translateEnt(w, dx, dy); return [e, w]; });
    mine(rep.map(x => x[1])); A.commit({ rep }, 'DVDDOITHEP: dời ' + bars.length + ' thanh + ' + comp.length + ' tag / nhãn');
    C176.last = { cmd: 'DVDDOITHEP', bars: bars.length, comp: comp.length };
    C.log('DVDDOITHEP: đã dời ' + bars.length + ' thanh thép cùng ' + comp.length + ' đối tượng đi kèm (tag, đường dẫn, nhãn chiều dài đoạn).');
  }catch(err){ report(C, err, 'DVDDOITHEP'); } }
// ---------- DVDNEOTHEP: thanh → biên (Line / Polyline / cung / đường tròn; biên kín = vùng neo) hoặc HCN → kiểu (TuDong / Thang / Be), lớp bảo vệ, đoạn bẻ → phía bẻ → neo
const A177 = { mode: 'TuDong', cover: -1, leg: 0 };
async function cmdAnchor177(C){
  try{
    if(!(await need176(C, 'anchorBars', 'DVDNEOTHEP'))) return;
    const bars = await bars177(C, 'Chọn các thanh thép cần neo vào biên:'); if(!bars.length) return;
    let bnd = null, rect = null;
    while(!bnd && !rect){
      const r = await A.getEnt('Chọn đường biên neo (Line, Polyline, cung, đường tròn; biên kín = vùng neo) hoặc', { kw: [{ k: 'HCN', t: 'HCN' }], filter: e => !barOf(e) && !e.grp && /^(LINE|POLYLINE|CIRCLE|ARC)$/.test(e.type) });
      if(r && /^HCN$/i.test(String(r.kw || ''))){ const p1 = await A.getPoint('Góc thứ nhất của vùng neo:'); if(!p1 || !p1.pt) return;
        const p2 = await A.getPoint('Góc đối diện của vùng neo:', { base: p1.pt, rubber: false, preview: (g, p) => g.poly([p1.pt, { x: p.x, y: p1.pt.y }, p, { x: p1.pt.x, y: p.y }], true) }); if(!p2 || !p2.pt) return;
        if(Math.abs(p1.pt.x - p2.pt.x) < 1 || Math.abs(p1.pt.y - p2.pt.y) < 1){ C.log('Hình chữ nhật suy biến, chọn lại.'); continue; } rect = [pts177(p1.pt), pts177(p2.pt)]; break; }
      if(!r || !r.ent) return;
      const g = geomOf(r.ent); if(!g || !g.pts){ C.log('Đối tượng không làm biên neo được (cần Line, Polyline, cung, đường tròn không phải thanh thép), chọn lại.'); continue; }
      bnd = { type: g.type, pts: g.pts, bulges: g.bulges, closed: !!g.closed, radius: g.radius, a1: g.a1, a2: g.a2 };
      if(g.type === 'ARC'){ bnd.a1 = (+r.ent.a1 || 0) * Math.PI / 180; bnd.a2 = (+r.ent.a2 || 0) * Math.PI / 180; } }   // góc cung của DVDCAD: độ → radian (lõi)
    const inf = await info177([]); if(A177.cover < 0) A177.cover = +inf.cover > 0 ? +inf.cover : 25;
    const closed = rect || (bnd && (bnd.closed || bnd.type === 'CIRCLE'));
    const NAME = { TuDong: 'tự động (thẳng đủ La, không đủ thì bẻ)', Thang: 'neo thẳng', Be: 'bẻ neo' };
    for(;;){
      const r = await A.getKw('Neo thép (' + (closed ? 'vùng neo kín: La tính từ mép vào' : 'biên hở = mép bê tông') + '): kiểu ' + NAME[A177.mode] + ', lớp bảo vệ ' + fmtN(A177.cover, 0) + ' mm' + (A177.leg > 0 ? ', đoạn bẻ ' + fmtN(A177.leg, 0) + ' mm' : '') + ', La theo Cài đặt (TCVN 5574, theo Φ / mác)',
        { kw: ['OK', 'TuDong', 'Thang', 'Be', 'LopBaoVe', 'DoanBe'].map(k => ({ k, t: k })), def: 'OK' });
      const k = String((r && r.kw) || 'OK');
      if(/^OK$/i.test(k)) break;
      if(/^(TuDong|Thang|Be)$/i.test(k)) A177.mode = ['TuDong', 'Thang', 'Be'].find(x => x.toUpperCase() === k.toUpperCase());
      else if(/^LopBaoVe$/i.test(k)){ const n = await A.getNum('Lớp bảo vệ từ biên tới đầu thanh (mm) <' + A177.cover + '>', { def: A177.cover }); if(n && n.num >= 0) A177.cover = n.num; }
      else if(/^DoanBe$/i.test(k)){ const n = await A.getNum("Đoạn bẻ neo (mm, 0 = theo La / 'Móc neo thanh thép (×d)') <" + A177.leg + '>', { def: A177.leg }); if(n && n.num >= 0) A177.leg = n.num; } }
    let side = null;
    if(A177.mode !== 'Thang'){ const sp = await A.getPoint('Chọn điểm về phía bẻ thép (Enter: tự động)'); if(sp && sp.pt) side = pts177(sp.pt); }
    await run176(C, 'DVDNEOTHEP', 'anchorBars', Object.assign({ handles: bars.map(ensureH), mode: { TuDong: 'auto', Thang: 'straight', Be: 'bend' }[A177.mode], cover: A177.cover, leg: A177.leg },
      rect ? { rect } : { boundary: bnd }, side ? { side } : {}), bars.length + ' thanh');
  }catch(err){ report(C, err, 'DVDNEOTHEP'); } }
DVDCAD.addCommand('DVDNEOTHEP', 'DVD Rebar: neo thép vào biên — đầu thanh kéo / cắt tới biên trừ lớp bảo vệ, neo thẳng La hoặc bẻ (TCVN 5574 của Cài đặt); biên kín = vùng neo, HCN', C => cmdAnchor177(C));
MYCMDS.add('DVDNEOTHEP');
DVDCAD.addCommand('DVDDOITHEP', 'DVD Rebar: dời thép — dời các thanh chọn cùng tag và nhãn chiều dài đoạn (TrienKhai / TungThanh / KhungBocTach: dùng bản AutoCAD)', C => cmdMove177(C));
MYCMDS.add('DVDDOITHEP');
DVDCAD.on && DVDCAD.on('commandWillStart', ev => { if(!ev.nested && /^(DVDCATTHEP|DVDCATTUDONG|DVDCHIATHEP|DVDGOPDOAN|DVDVUNGCAT|DVDDOITHEP)$/.test(String(ev.command || ''))){ try{ EV.pre177 = [...selEnts]; }catch(_){ EV.pre177 = null; } } });
DVDCAD.addCommand('DVDCATTHEP', 'DVD Rebar: cắt thép theo vị trí — tự nhận loại thanh: thép cột / chủ đứng (đường cắt 2 điểm, nối vùng nén), thép sàn (đường cắt, nối chồng), dầm / thanh khác (một vị trí)', C => cmdCut177(C));
DVDCAD.addCommand('DVDCATTUDONG', 'DVD Rebar: cắt thép tự động theo chiều dài cắt ưu tiên (ước số cây 11.7 m), mối nối trong vùng cắt', C => cmdAutoCut177(C));
DVDCAD.addCommand('DVDVUNGCAT', 'DVD Rebar: vùng cho phép cắt, nối thép (cho cắt tự động) — chữ nhật / DaGiac, Chon polyline kín, TuDong theo ô sàn, Xoa', C => cmdZone177(C));
DVDCAD.addCommand('DVDCHIATHEP', 'DVD Rebar: chia thanh dài hơn cây thép thành các đoạn có nối chồng', C => cmdSplit177(C));
DVDCAD.addCommand('DVDNOITHEP', 'DVD Rebar: nối hai thanh thép thẳng hàng thành một', C => cmdJoin177(C));
DVDCAD.addCommand('DVDGOPDOAN', 'DVD Rebar: gộp các đoạn của một thanh đã cắt thành một thanh gốc (số hiệu 3a, 3b…)', C => cmdMerge177(C));
// ---- hết Đợt 177 X
/* ---- Đợt 177 P (W4 các lô sau): lệnh panel Xuất Bản của bản AutoCAD — tên lệnh, lời nhắc, từ khoá như bản AutoCAD. Phần tính ở lõi (RPC Web177P.cs → Pure\Core\W177P\Publish177P,
   cùng hàm DVD Rebar bản AutoCAD gọi). DVDTKCK · DVDTONGHOP · DVDXUATEXCEL · DVDBVBS · DVDPHOITHEP · DVDVESHOP · DVDDONGBO.
   Bảng chèn (DVDTKCK / DVDTONGHOP) là khối DVDR_TK_n mang XDATA [pubtable, tên, 1, loại]; số liệu từng dòng lưu cùng bản vẽ (DVDCAD_DATA › dx › dvdrebar177p — như
   Xrecord DVDRebar_ROWS của bảng bản AutoCAD, cùng dạng chuỗi Publish177P.Serialize) để DVDTONGHOP / DVDXUATEXCEL › TuBang đọc lại; DVDLINKTK dựng lại cả các bảng này. */
const P177 = { tabs: {}, last: null, drawn: {} };
const CMDS177P = ['DVDTKCK', 'DVDTONGHOP', 'DVDXUATEXCEL', 'DVDBVBS', 'DVDPHOITHEP', 'DVDVESHOP', 'DVDDONGBO', 'DVDGHICHU'];
for(const c of CMDS177P) MYCMDS.add(c);
A.docExt = A.docExt || {};
A.docExt.dvdrebar177p = { get: () => Object.keys(P177.tabs).length ? { v: 1, tabs: P177.tabs } : null, reset: () => { P177.tabs = {}; }, apply: v => { P177.tabs = v && v.tabs && typeof v.tabs === 'object' ? v.tabs : {}; }, local(){} };
if(!A.__dvdr177pOnLoad){ A.__dvdr177pOnLoad = true; A.onLoad = (prev => function(){ try{ let v = null, file = false; const d = window._dvdXData;
  if(typeof d === 'string' && d){ const o = JSON.parse(d); file = true; v = o && o.dx && typeof o.dx === 'object' ? o.dx.dvdrebar177p : null; }
  if(file || docName() !== P177.doc){ P177.tabs = v && v.tabs && typeof v.tabs === 'object' ? v.tabs : {}; } P177.doc = docName(); }catch(err){ console.warn('dvdrebar 177p', err); } if(prev) return prev.apply(this, arguments); })(A.onLoad); }
P177.doc = docName();
const xh177 = s => { s = String(s || ''); let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + s.length; };
// dấu dữ liệu lúc vẽ (DVDDONGBO: bản vẽ lỗi thời khi dữ liệu cấu kiện đổi sau lần vẽ) — gắn vào r.loose mỗi lần cấu kiện được chèn / vẽ lại rời
{ const _pl = placeLoose; placeLoose = function(r, d, at, tx, extraDel, keep){ const n = _pl.apply(this, arguments); try{ if(r && r.loose) r.loose.xh = xh177(r.xml); }catch(_){} return n; }; }
const tabTag177 = e => { const k = strsOf(xdApp(e, APP)); return k[0] === 'pubtable' ? { name: k[1], kind: k[2] || 'member' } : k[0] === 'schedule' ? { name: k[1], kind: 'main' } : null; };
function tables177(){ const m = new Map(); for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; const t = tabTag177(e); if(!t) continue;
  if(!m.has(e.grp)) m.set(e.grp, { grp: e.grp, bm: e.bm, name: baseBlock(t.name || e.bm.name), kind: t.kind, parts: [] }); m.get(e.grp).parts.push(e); } return [...m.values()]; }
const tableOf177 = e => e && e.grp && e.bm && tabTag177(e) ? tables177().find(t => t.grp === e.grp) || null : null;
// nguồn số liệu: thanh (chọn / cả bản vẽ) + cấu kiện kiểu khối / nạp từ AutoCAD (cả bản vẽ) như DVDTHONGKE
function srcAll177(){ const bars = barItems(), byBars = bars.length && has('scheduleBars');
  const use = present().filter(x => (!byBars || !x.l) && (x.n - (x.l ? 1 : 0) > 0 || x.s > 0 || (x.r.src && !x.r.src.replaced)));
  return { items: bars, entries: use.map(x => ({ kind: x.r.kind, name: x.r.name, xml: x.r.xml })), scope: '*' }; }
const srcBars177 = bars => ({ items: bars.map(e => ({ handle: ensureH(e), xdata: rx(e), geom: geomOf(e) })), entries: [], scope: bars.map(e => rkv(e).MEMBER || '').filter((v, i, a) => a.indexOf(v) === i).join('|') });
// số liệu dòng của bảng đã chèn: bảng DVDTKCK / DVDTONGHOP / bảng chính có số liệu lưu; bảng DVDTHONGKE chưa lưu số liệu → tính lại theo thép hiện tại (như DVDLINKTK rồi đọc)
async function rowsOf177(tabs, C, cmd){ const rows = [], fresh = []; for(const t of tabs){ const rec = P177.tabs[t.name]; if(rec && rec.rows) rows.push(rec.rows); else fresh.push(t); }
  if(fresh.length){ const r = await call('pubTable', Object.assign(srcAll177(), { kind: 'main', packet: false })); if(r.rowsText) for(const t of fresh) rows.push(r.rowsText);
    C.log(cmd + ': ' + fresh.length + ' bảng thống kê chưa lưu số liệu (bảng DVDTHONGKE) — dùng số liệu thép hiện tại của bản vẽ.'); }
  return rows; }
// chọn: thanh thép / bảng thống kê đã chèn; từ khoá (TatCa, TuBang, TuThep…) — { kw } | { bars, tabs }
async function ask177(prompt, kws, wantTables){
  const r = await A.getSel(prompt, { filter: e => !!barOf(e) || (wantTables && !!tableOf177(e)), kw: kws.map(k => ({ k, t: k })) });
  if(!r) return null; if(r.kw) return { kw: String(r.kw) };
  const L = r.sel || [], tabs = [], seen = new Set(); for(const e of L){ const t = wantTables ? tableOf177(e) : null; if(t && !seen.has(t.grp)){ seen.add(t.grp); tabs.push(t); } }
  return { bars: barsOf176(L.filter(e => !tableOf177(e))), tabs }; }
// chèn bảng (gói hình của lõi) tại góc trên trái chọn; rec: { kind, rows, title, layout, src, sources, scope }
async function placeTable177(C, cmd, s, rec, prompt){
  const d = s.packet; const err = d ? check(d) : 'không có gói hình'; if(err) throw new CoreError('bad', err);
  ensureLayers(d); const bb = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0];
  const p = await A.getPoint(prompt, { rubber: false, preview: dragPreview(d, q => ({ x: q.x - bb[0], y: q.y - bb[3] })) }); if(!p || !p.pt) return null;
  const name = 'DVDR_TK_' + ((DB.sched | 0) + 1), tx = dataTx([name]); DB.sched = (DB.sched | 0) + 1; const defs = window._dvdBlocks || (window._dvdBlocks = {});
  defs[name] = { name, base: { x: 0, y: 0 }, entities: defEnts(d, bb[0], bb[3]), _dvdr: sigOf(d) };
  const ents = build(d, p.pt.x - bb[0], p.pt.y - bb[3]); const gid = A.newGroupId('B'); const bm = { name, src: 'file', lay: (A.LS && A.LS.cur) || '0', a: 1, b: 0, c: 0, d: 1, e: p.pt.x, f: p.pt.y };
  for(const e of ents){ e.grp = gid; e.blk = name; e.bm = bm; e.bip = { x: p.pt.x, y: p.pt.y }; e.bxd = [[APP, [[1000, 'pubtable'], [1000, name], [1070, STORE_V], [1000, rec.kind]]]]; }
  const v = Object.assign({}, rec, { rows: s.rowsText || '' }); P177.tabs[name] = v; tx.onUndo(() => { delete P177.tabs[name]; }); tx.onRedo(() => { P177.tabs[name] = v; });
  mine(ents); A.commit({ add: ents }, cmd + ': bảng ' + s.members + ' cấu kiện, tổng ' + s.totalText + ' kg → khối ' + name); tx.end();
  return { name, at: [p.pt.x, p.pt.y], n: ents.length }; }
function preview177(title, s, body){ return CSS + '<div class="dvdr-tk" translate="no">' + (s.denied ? '<div style="color:#ff9a6a;margin-bottom:6px;white-space:normal">⚠ ' + esc(s.denied) + '</div>' : '')
  + '<div style="margin-bottom:6px">' + s.members + ' cấu kiện · ' + s.rowsCount + ' số hiệu · <b>Tổng khối lượng ' + esc(s.totalText) + ' kg</b>' + ((s.failed || []).length ? ' · <span style="color:#ff8080">' + s.failed.length + ' không đọc được: ' + esc(s.failed.slice(0, 6).map(f => f.name + ' (' + f.error + ')').join('; ')) + '</span>' : '') + '</div>'
  + '<div class="box">' + body + '</div>' + ((s.notes || []).length ? '<div style="margin-top:4px;color:#9aa4b2;white-space:normal">' + s.notes.map(esc).join('<br>') + '</div>' : '') + '</div>'; }
const dlg177 = (title, html, okText, left) => new Promise(res => { let d = null; d = A.dialog({ title, wide: true, html, okText: okText || 'Vẽ', cancelText: 'Đóng', help: false, left: left || '',
  ok: () => res('ok'), cancel: () => res(null), onOpen: r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
    for(const b of r.querySelectorAll('[data-act]')) b.onclick = () => { d && d.close(); res(b.getAttribute('data-act')); }; } }); });
const fileBase177 = () => String(docName() || 'banve').replace(/\.[^.]+$/, '') || 'banve';
const b64bytes177 = s => { const t = atob(s), u = new Uint8Array(t.length); for(let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
function save177(name, data, mime){ P177.lastFile = { name, size: data && data.length || 0, mime }; DVDCAD.download(name, data, mime); }

// ---------- DVDTKCK: bảng tổng hợp thép theo cấu kiện (thép chọn / TatCa)
async function cmdByMember177(C){
  try{
    if(!(await need176(C, 'pubTable', 'DVDTKCK'))) return;
    const a = await ask177('Chọn các đối tượng', ['TatCa'], false); if(!a) return;
    const src = a.kw ? srcAll177() : srcBars177(a.bars); if(!a.kw && !a.bars.length){ C.log('DVDTKCK: Vùng chọn không có thanh thép DVD Rebar nào.'); return; }
    if(!src.items.length && !src.entries.length){ C.log('DVDTKCK: Không có thanh thép DVD Rebar nào để thống kê.'); return; }
    const s = await call('pubTable', Object.assign({ kind: 'member' }, src));
    if(!s.members){ C.log('DVDTKCK: Không có thanh thép DVD Rebar nào để thống kê.'); return; }
    const body = '<table><thead><tr><th>Cấu kiện</th><th>Số lượng</th><th>KL 1 CK (kg)</th><th>Tổng KL (kg)</th></tr></thead><tbody>' + s.lines.map(l => '<tr><td>' + esc(l.label) + '</td><td class="n">' + l.count + '</td><td class="n">' + fmtN(l.perMember, 2) + '</td><td class="n">' + fmtN(l.kg, 2) + '</td></tr>').join('')
      + '</tbody><tfoot><tr class="sub"><td colspan="3">Tổng</td><td class="n">' + esc(s.totalText) + '</td></tr></tfoot></table>';
    if(await dlg177('Thống kê theo cấu kiện (DVDTKCK) — xem trước bảng khối lượng theo cấu kiện', preview177('', s, body), 'Vẽ') !== 'ok') return;
    if(s.denied){ report(C, new CoreError('denied', s.denied), 'DVDTKCK'); return; }
    const t = await placeTable177(C, 'DVDTKCK', s, { kind: 'member', src: 'bars', scope: src.scope }, 'Chọn góc trên trái của bảng'); if(!t) return;
    P177.last = { cmd: 'DVDTKCK', table: t.name, totalText: s.totalText, members: s.members };
    C.log('DVDTKCK: bảng tổng hợp thép theo ' + s.members + ' cấu kiện, tổng ' + s.totalText + ' kg → khối ' + t.name + '.');
  }catch(err){ report(C, err, 'DVDTKCK'); } }

// ---------- DVDTONGHOP: chọn các bảng thống kê đã vẽ (cộng dồn) / TuThep; bảng ngang theo Φ hoặc dọc theo Φ + mác
async function cmdSummary177(C){
  try{
    if(!(await need176(C, 'pubTable', 'DVDTONGHOP'))) return;
    const a = await ask177('Chọn các block thống kê cốt thép để tổng hợp', ['TuThep'], true); if(!a) return;
    let src, rec;
    if(a.kw && /^TuThep$/i.test(a.kw)){ const b = await ask177('Chọn các đối tượng', ['TatCa'], false); if(!b) return;
      src = b.kw ? srcAll177() : srcBars177(b.bars); if(!b.kw && !b.bars.length){ C.log('DVDTONGHOP: Vùng chọn không có thanh thép DVD Rebar nào.'); return; } rec = { kind: 'summary', src: 'bars', scope: src.scope }; }
    else if(a.kw){ C.log('DVDTONGHOP: ' + a.kw + ' chưa có ở bản web (TheoTang / TheoDot cần số liệu đợt đổ của bản AutoCAD).'); return; }
    else { const tabs = (a.tabs || []).filter(t => t.kind !== 'summary' || a.tabs.length === 1);
      if(!tabs.length){ C.log('DVDTONGHOP: Vùng chọn không có bảng thống kê DVD Rebar. Gõ TuThep để tổng hợp từ thanh thép.'); return; }
      if(tabs.length < (a.tabs || []).length) C.log('DVDTONGHOP: Bỏ ' + (a.tabs.length - tabs.length) + ' bảng tổng hợp trong vùng chọn (không cộng hai lần).');
      src = { rows: await rowsOf177(tabs, C, 'DVDTONGHOP') }; rec = { kind: 'summary', src: 'tables', sources: tabs.map(t => t.name) };
      C.log('DVDTONGHOP: Đã đọc ' + tabs.length + ' bảng thống kê.'); }
    const k = await A.getKw('Bảng ngang theo đường kính [Ngang / Doc] <Ngang>', { kw: [{ k: 'Ngang', t: 'Ngang' }, { k: 'Doc', t: 'Doc' }], def: 'Ngang' });
    const horizontal = !(k && /^Doc$/i.test(String(k.kw || ''))); rec.layout = horizontal ? 'NGANG' : 'DOC';
    const s = await call('pubTable', Object.assign({ kind: 'summary', horizontal }, src));
    if(!s.members){ C.log('DVDTONGHOP: Không có thép để tổng hợp.'); return; }
    const body = '<table><thead><tr><th>Ø (mm)</th><th>Mác thép</th><th>Tổng dài (m)</th><th>KL (kg)</th></tr></thead><tbody>' + s.byDia.map(x => '<tr><td class="n">' + fmtN(x.dia, 0) + '</td><td>' + esc(x.grade) + '</td><td class="n">' + fmtN(x.m, 2) + '</td><td class="n">' + fmtN(x.kg, 2) + '</td></tr>').join('')
      + '</tbody><tfoot><tr class="sub"><td colspan="3">Tổng cộng</td><td class="n">' + esc(s.totalText) + '</td></tr></tfoot></table>';
    if(await dlg177('Tổng hợp cốt thép (DVDTONGHOP) — xem trước bảng tổng hợp theo đường kính', preview177('', s, body), 'Vẽ') !== 'ok') return;
    if(s.denied){ report(C, new CoreError('denied', s.denied), 'DVDTONGHOP'); return; }
    const t = await placeTable177(C, 'DVDTONGHOP', s, rec, 'Chọn điểm vẽ bảng thống kê tổng hợp'); if(!t) return;
    P177.last = { cmd: 'DVDTONGHOP', table: t.name, totalText: s.totalText, tables: s.tables, horizontal };
    C.log('DVDTONGHOP: Tổng khối lượng ' + s.totalText + ' kg → khối ' + t.name + '.');
  }catch(err){ report(C, err, 'DVDTONGHOP'); } }

// ---------- DVDLINKTK / DVDCAPNHATTATCA: dựng lại cả bảng DVDTKCK / DVDTONGHOP (bảng từ thép: thép hiện tại; bảng từ bảng: số liệu mới của các bảng nguồn)
async function relink177(C, cmd){
  const tabs = tables177().filter(t => t.kind !== 'main' && P177.tabs[t.name]); if(!tabs.length) return 0;
  const add = [], del = [], names = [...new Set(tabs.map(t => t.name))], tx = dataTx(names), defs = window._dvdBlocks || (window._dvdBlocks = {}), olds = {}, news = {};
  // bảng từ thép trước (bảng tổng hợp lập từ bảng đọc số liệu mới của chúng)
  for(const t of tabs.sort((x, y) => (P177.tabs[x.name].src === 'tables') - (P177.tabs[y.name].src === 'tables'))){
    const rec = P177.tabs[t.name]; let src;
    if(rec.src === 'tables'){ const rows = (rec.sources || []).map(n => (news[n] || P177.tabs[n] || {}).rows).filter(Boolean); if(!rows.length) continue; src = { rows }; }
    else if(rec.scope && rec.scope !== '*'){ const want = new Set(String(rec.scope).split('|')); const bars = rebarObjs().filter(e => rtype(e) === 'REBAR' && want.has(String(rkv(e).MEMBER || ''))); src = srcBars177(bars); }
    else src = srcAll177();
    const s = await call('pubTable', Object.assign({ kind: rec.kind, horizontal: rec.layout !== 'DOC' }, src)); if(s.denied) throw new CoreError('denied', s.denied);
    const d = s.packet, err = d ? check(d) : 'không có gói hình'; if(err) continue;
    ensureLayers(d); const bb = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0], px = t.bm.e, py = t.bm.f, bm = Object.assign({}, t.bm, { name: t.name }), gid = A.newGroupId('B');
    defs[t.name] = { name: t.name, base: { x: 0, y: 0 }, entities: defEnts(d, bb[0], bb[3]), _dvdr: sigOf(d) };
    const ents = build(d, px - bb[0], py - bb[3]); for(const e of ents){ e.grp = gid; e.blk = t.name; e.bm = bm; e.bip = { x: px, y: py }; e.bxd = [[APP, [[1000, 'pubtable'], [1000, t.name], [1070, STORE_V], [1000, rec.kind]]]]; }
    olds[t.name] = rec; news[t.name] = Object.assign({}, rec, { rows: s.rowsText || '' }); add.push(...ents); del.push(...t.parts); }
  if(!add.length){ tx.end(); return 0; }
  for(const [n, v] of Object.entries(news)) P177.tabs[n] = v;
  tx.onUndo(() => { for(const [n, v] of Object.entries(olds)) P177.tabs[n] = v; }); tx.onRedo(() => { for(const [n, v] of Object.entries(news)) P177.tabs[n] = v; });
  mine(add); A.commit({ add, del }, cmd + ': dựng lại ' + Object.keys(news).length + ' bảng theo cấu kiện / tổng hợp'); tx.end();
  C.log(cmd + ': dựng lại ' + Object.keys(news).length + ' bảng thống kê theo cấu kiện / tổng hợp tại chỗ.');
  return Object.keys(news).length; }
{ const _lt = linkTables176; linkTables176 = async function(C, cmd){ const n = await _lt(C, cmd); let m = 0; try{ m = await relink177(C, cmd); }catch(err){ report(C, err, cmd); } return n + m; }; }

// ---------- DVDXUATEXCEL: thép chọn / TatCa / TuBang (số liệu các bảng đã vẽ) → .xlsx (như bản AutoCAD) hoặc CSV
async function cmdExcel177(C){
  try{
    if(!(await need176(C, 'pubExport', 'DVDXUATEXCEL'))) return;
    const a = await ask177('Chọn các đối tượng', ['TatCa', 'TuBang'], true); if(!a) return;
    let src;
    if(a.kw && /^TuBang$/i.test(a.kw)){ const r = await A.getSel('Chọn các bảng thống kê cần xuất (kể cả bảng chép từ bản vẽ khác)', { filter: e => !!tableOf177(e) }); if(!r) return;
      const seen = new Set(), tabs = []; for(const e of r.sel || []){ const t = tableOf177(e); if(t && !seen.has(t.grp)){ seen.add(t.grp); tabs.push(t); } }
      if(!tabs.length){ C.log('DVDXUATEXCEL: Vùng chọn không có bảng thống kê DVD Rebar (bảng đã explode hoặc vẽ bằng công cụ khác).'); return; } src = { rows: await rowsOf177(tabs, C, 'DVDXUATEXCEL') }; }
    else if(a.kw) src = srcAll177();
    else if(a.bars.length){ src = srcBars177(a.bars); if(a.tabs.length) C.log('DVDXUATEXCEL: Vùng chọn có cả thép và bảng thống kê: xuất theo thép đã chọn (gõ TuBang để xuất số liệu các bảng).'); }
    else if(a.tabs.length) src = { rows: await rowsOf177(a.tabs, C, 'DVDXUATEXCEL') };
    else { C.log('DVDXUATEXCEL: Vùng chọn không có thanh thép DVD Rebar nào. Gõ TuBang để xuất bảng thống kê đã vẽ.'); return; }
    const k = await A.getKw('Kiểu tệp [Xlsx / Csv] <Xlsx>', { kw: [{ k: 'Xlsx', t: 'Xlsx' }, { k: 'Csv', t: 'Csv' }], def: 'Xlsx' });
    const csv = !!(k && /^Csv$/i.test(String(k.kw || '')));
    const r = await call('pubExport', Object.assign({ format: csv ? 'csv' : 'xlsx', name: fileBase177() }, src), 120000);
    if(r.denied){ report(C, new CoreError('denied', r.denied), 'DVDXUATEXCEL'); return; }
    if(!r.file){ C.log('DVDXUATEXCEL: Không có thanh thép DVD Rebar nào để thống kê.'); return; }
    if(csv) save177(r.file, r.csv, 'text/csv;charset=utf-8'); else save177(r.file, b64bytes177(r.xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    P177.last = { cmd: 'DVDXUATEXCEL', file: r.file, totalText: r.totalText, rows: r.rowsCount, tables: r.tables };
    C.log('DVDXUATEXCEL: Đã xuất: ' + r.file + ' (' + r.members + ' cấu kiện, ' + r.rowsCount + ' dòng, tổng ' + r.totalText + ' kg' + (r.tables ? ', từ ' + r.tables + ' bảng' : '') + ').');
    if(r.overflow && r.overflow.length) C.log('DVDXUATEXCEL: Lưu ý: ' + r.overflow.length + ' số hiệu có hơn 12 đoạn — các đoạn sau L12 ghi ở cột Ghi chú: ' + r.overflow.slice(0, 8).join(', ') + (r.overflow.length > 8 ? ', …' : '') + '.');
  }catch(err){ report(C, err, 'DVDXUATEXCEL'); } }

// ---------- DVDBVBS: thép chọn / TatCa → tệp BVBS BF2D (.abs) cho máy cắt uốn
async function cmdBvbs177(C){
  try{
    if(!(await need176(C, 'pubBvbs', 'DVDBVBS'))) return;
    const a = await ask177('Chọn các đối tượng', ['TatCa'], false); if(!a) return;
    if(!a.kw && !a.bars.length){ C.log('DVDBVBS: Vùng chọn không có thanh thép DVD Rebar nào.'); return; }
    const src = a.kw ? srcAll177() : srcBars177(a.bars), nm = fileBase177();
    const r = await call('pubBvbs', Object.assign({ project: nm, plan: nm }, src), 120000);
    if(!r.positions){ C.log('DVDBVBS: Không có thanh thép nào để xuất.'); return; }
    if(r.denied){ report(C, new CoreError('denied', r.denied), 'DVDBVBS'); return; }
    const file = nm + '_BVBS.abs'; save177(file, r.abs, 'text/plain;charset=us-ascii');
    P177.last = { cmd: 'DVDBVBS', file, positions: r.positions, count: r.count, kg: r.kg };
    C.log('DVDBVBS: Đã xuất ' + r.positions + ' số hiệu, ' + r.count + ' thanh, ' + fmtN(r.kg, 1) + ' kg ra ' + file + ' (BVBS BF2D; ' + (r.outer ? 'đoạn theo mép ngoài thanh' : 'đoạn theo tim thanh, góc nhọn') + ' — đổi ở Cài đặt › Chi tiết thép).');
    if(r.threads) C.log('  Đầu ren (ống nối ren): ' + r.threads + ' vị trí.');
    for(const n of (r.notes || []).slice(0, 30)) C.log('  ' + n);
  }catch(err){ report(C, err, 'DVDBVBS'); } }

// ---------- DVDPHOITHEP: phối thép tối ưu từ cây thép (thép cả bản vẽ hoặc các bảng chọn) → bảng hướng dẫn cắt, xuất Excel
async function cmdOptimize177(C){
  try{
    if(!(await need176(C, 'pubOptimize', 'DVDPHOITHEP'))) return;
    const a = await ask177('Chọn thép / bảng thống kê cần phối (Enter = cả bản vẽ)', ['TatCa'], true);
    let src = !a || a.kw || (!a.bars.length && !a.tabs.length) ? srcAll177() : a.bars.length ? srcBars177(a.bars) : { rows: await rowsOf177(a.tabs, C, 'DVDPHOITHEP') };
    const o = P177.opt || (P177.opt = { stock: '', stocks: '', kerf: '' });
    const form = '<div translate="no" style="display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center;max-width:520px">'
      + '<label>Chiều dài cây thép (mm)</label><input data-f="stock" placeholder="theo Cài đặt (11700)" value="' + esc(o.stock) + '">'
      + '<label>Cây khác (dài×số, …)</label><input data-f="stocks" placeholder="vd 6000×20, 8000×10 (trống: theo Cài đặt)" value="' + esc(o.stocks) + '">'
      + '<label>Hao hụt lưỡi cắt (mm)</label><input data-f="kerf" placeholder="theo Cài đặt" value="' + esc(o.kerf) + '"></div>'
      + '<p style="color:#9aa4b2;margin:8px 0 0">Đoạn Ø ≥ 10 của bảng thống kê (mỗi mác phối riêng), cắt từ cây thép — như sheet To_hop_thep của DVDXUATEXCEL. Kho thép vụn: chỉ có ở bản AutoCAD.</p>';
    let root = null;
    const go = await new Promise(res => A.dialog({ title: 'DVD Rebar — phối thép (DVDPHOITHEP)', html: form, okText: 'Phối thép', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      ok: () => { for(const f of ['stock', 'stocks', 'kerf']){ const el = root && root.querySelector('[data-f="' + f + '"]'); if(el) o[f] = el.value.trim(); } res(true); }, cancel: () => res(false) }));
    if(!go) return;
    const p = Object.assign({}, src); if(+o.stock > 0) p.stock = +o.stock; if(o.stocks) p.stocks = o.stocks; if(o.kerf !== '' && +o.kerf >= 0) p.kerf = +o.kerf;
    const r = await call('pubOptimize', p, 120000);
    if(!r.demands){ C.log('DVDPHOITHEP: Không có thép Ø ≥ 10 cần cắt.'); return; }
    const body = '<div style="margin-bottom:6px">' + r.demands + ' đoạn cần cắt · cây ' + fmtN(r.stockLength, 0) + ' mm · <b>hao hụt ' + fmtN(r.lossPct, 2) + ' %</b></div>'
      + '<table><thead><tr><th>Ø</th><th>Mác</th><th>Cây (mm)</th><th>Số cây</th><th>Cách cắt</th><th>Thừa (mm)</th></tr></thead><tbody>' + r.groups.map(g => '<tr><td class="n">' + fmtN(g.dia, 0) + '</td><td>' + esc(g.grade) + '</td><td class="n">' + fmtN(g.length, 0) + '</td><td class="n">' + g.count + '</td><td>' + esc(g.pattern) + '</td><td class="n">' + fmtN(g.remain, 0) + '</td></tr>').join('') + '</tbody></table>'
      + '<div style="margin-top:6px;color:#9aa4b2">' + r.byDia.map(x => 'Ø' + fmtN(x.dia, 0) + ': ' + x.bars + ' cây · cần ' + fmtN(x.need, 2) + ' m · hao hụt ' + fmtN(x.loss, 2) + ' m (' + fmtN(x.lossPct, 2) + ' %)').join('<br>') + '</div>'
      + (r.errors.length ? '<div style="color:#ff8080;margin-top:4px">' + r.errors.map(esc).join('<br>') + '</div>' : '');
    P177.last = { cmd: 'DVDPHOITHEP', groups: r.groups.length, bars: r.byDia.reduce((s, x) => s + x.bars, 0), lossPct: r.lossPct, demands: r.demands };
    C.log('DVDPHOITHEP: ' + r.demands + ' đoạn → ' + P177.last.bars + ' cây (' + r.groups.length + ' cách cắt), hao hụt ' + fmtN(r.lossPct, 2) + ' %.');
    if(await dlg177('Phối thép (DVDPHOITHEP) — bảng hướng dẫn cắt thép', CSS + '<div class="dvdr-tk" translate="no"><div class="box">' + body + '</div></div>', 'Xuất Excel') !== 'ok') return;
    const x = await call('pubOptimize', Object.assign({}, p, { xlsx: true }), 120000);
    if(x.denied){ report(C, new CoreError('denied', x.denied), 'DVDPHOITHEP'); return; }
    const file = fileBase177() + '_PhoiThep.xlsx'; save177(file, b64bytes177(x.xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    C.log('DVDPHOITHEP: Đã xuất ' + file + ' (To_hop_thep, Kho_thep).');
  }catch(err){ report(C, err, 'DVDPHOITHEP'); } }

// ---------- DVDVESHOP / DVDDONGBO: vẽ cấu kiện chưa vẽ (xếp vào vùng trống bên phải bản vẽ), vẽ lại tại chỗ bản vẽ lỗi thời, gỡ bản vẽ mồ côi
function extents177(skip){ let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for(const e of ME()){ if(!e || (skip && skip.has(e))) continue; let b = null; try{ b = entBBox(e); }catch(_){} if(!b || !isFinite(b.x0) || !isFinite(b.x1)) continue;
  x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } return isFinite(x0) ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 0, y1: 0 }; }
function state177(){ const list = present(), out = [];
  for(const x of list){ const r = x.r; const drawn = x.n > 0 || x.s > 0; let st = drawn ? 'ok' : 'new';
    if(drawn && r.loose && r.loose.xh && looseEnts(r).length && r.loose.xh !== xh177(r.xml)) st = 'stale';
    out.push({ r, st, n: x.n, s: x.s, l: x.l }); }
  const used = new Set(DB.members.filter(r => r.loose && r.loose.group).map(r => String(r.loose.group).toUpperCase()));
  const orphans = gList().filter(g => g && /^DVDR_/i.test(String(g.name)) && !/^DVDR_TK_/i.test(String(g.name)) && !used.has(String(g.name).toUpperCase()) && (DVDCAD.group ? DVDCAD.group.members(g.name) : []).length);
  return { list: out, orphans }; }
// vẽ mới (rời) các cấu kiện chưa vẽ: hàng ngang bắt đầu ở vùng trống bên phải bản vẽ (hoặc từ góc chọn), cách nhau 3000 mm; một bước UNDO mỗi cấu kiện
async function drawNewRow177(C, cmd, recs, at){
  const ext = extents177(); let X = at ? at.x : ext.x1 + 5000, Ytop = at ? at.y : ext.y1; const done = [];
  for(const r of recs){ const rr = await call('render', { kind: r.kind, xml: r.xml, v: 3 }); const d = rr.packet; const err = check(d); if(err || !d || d.v !== 3){ C.log(cmd + ': ' + r.catalog + ' ' + r.name + ' — ' + (err || 'lõi không trả gói v3')); continue; }
    const bb = Array.isArray(d.bbox) && d.bbox.length === 4 ? d.bbox : [0, 0, 0, 0], b0 = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 };
    const tx = dataTx([]); const n = placeLoose(r, d, { x: X - bb[0] + b0.x, y: Ytop - bb[3] + b0.y }, tx); tx.end();
    done.push({ name: r.name, n, x: X }); X += (bb[2] - bb[0]) + 3000; }
  return done; }
async function cmdShop177(C){
  try{
    if(!(await coreV2())){ C.log('DVDVESHOP: cần lõi DVD Rebar web (bản có thép rời).'); return; }
    const S0 = state177(); if(!S0.list.length){ C.log('DVDVESHOP: bản vẽ chưa có cấu kiện DVD Rebar nào (DVDVE / DVDNAPBANVE).'); return; }
    const rows = S0.list.map((x, i) => '<tr><td><input type="checkbox" data-i="' + i + '"' + (x.st !== 'ok' ? ' checked' : '') + '></td><td>' + esc(x.r.catalog) + '</td><td>' + esc(x.r.name) + '</td><td>' + (x.st === 'new' ? 'chưa vẽ' : x.st === 'stale' ? '<span style="color:#ffb36a">lỗi thời — vẽ lại tại chỗ</span>' : 'đã vẽ' + (x.l ? ' (rời)' : x.s ? ' (hình AutoCAD gốc)' : ' (khối)')) + '</td></tr>').join('');
    let pick = null, root = null;
    const ok = await new Promise(res => { A.dialog({ title: 'DVD Rebar — vẽ cấu kiện chưa vẽ (DVDVESHOP)', wide: true, okText: 'Vẽ', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      html: CSS + '<div class="dvdr-tk" translate="no"><p style="margin:0 0 6px">Chọn cấu kiện cần vẽ (chọn sẵn cấu kiện chưa vẽ / lỗi thời): bản vẽ mới xếp vào vùng trống bên phải bản vẽ, bản vẽ đã có vẽ lại tại chỗ.</p><div class="box"><table><thead><tr><th></th><th>Loại</th><th>Tên</th><th>Trạng thái</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        + '<label style="display:block;margin-top:6px"><input type="checkbox" data-corner="1"> Đặt từ góc chọn trên bản vẽ (không: vùng trống bên phải)</label></div>',
      ok: () => { pick = [...root.querySelectorAll('[data-i]')].filter(c => c.checked).map(c => +c.getAttribute('data-i')); P177.corner = !!(root.querySelector('[data-corner]') || {}).checked; res(true); }, cancel: () => res(false) }); });
    if(!ok || !pick || !pick.length) return;
    const sel = pick.map(i => S0.list[i]).filter(Boolean); let at = null;
    if(P177.corner && sel.some(x => x.st === 'new')){ const p = await A.getPoint('Góc trên trái vùng đặt bản vẽ'); if(!p || !p.pt) return; at = p.pt; }
    const res = await syncRun177(C, 'DVDVESHOP', sel, [], at);
    C.log('DVDVESHOP: vẽ mới ' + res.drawn + ', vẽ lại tại chỗ ' + res.redrawn + ' cấu kiện' + (res.failed ? ', ' + res.failed + ' lỗi' : '') + '.');
  }catch(err){ report(C, err, 'DVDVESHOP'); } }
async function syncRun177(C, cmd, sel, orphans, at){
  let redrawn = 0, failed = 0, removed = 0;
  for(const x of sel.filter(x => x.st !== 'new')){ try{
      if(x.r.loose && looseEnts(x.r).length){ await editLoose(C, x.r, { xml: x.r.xml, name: x.r.name }); redrawn++; }
      else if(insertsOf(x.r.block).size){ await editMember(C, x.r, { xml: x.r.xml, name: x.r.name }); redrawn++; }
      else C.log(cmd + ': ' + x.r.catalog + ' ' + x.r.name + ' — hình AutoCAD gốc: dùng DVDSUA để vẽ lại thành thép rời.'); }
    catch(err){ failed++; C.log(cmd + ': ' + x.r.name + ' — ' + (err.message || err)); } }
  const nw = await drawNewRow177(C, cmd, sel.filter(x => x.st === 'new').map(x => x.r), at);
  if(orphans.length){ const del = []; const tx = dataTx([]); for(const g of orphans){ const k = String(g.name).toUpperCase(), seen = new Set(); for(const e of ME()){ if(!e || seen.has(e) || !(e.agrp || []).some(x => String(x).toUpperCase() === k)) continue; for(const q of e.grp ? partsOf(e) : [e]) if(!seen.has(q)){ seen.add(q); del.push(q); } } const i = gList().indexOf(g); if(i >= 0){ gList().splice(i, 1); tx.onUndo(() => { if(!gList().includes(g)) gList().push(g); }); tx.onRedo(() => { const j = gList().indexOf(g); if(j >= 0) gList().splice(j, 1); }); } }
    // hatch liên kết biên: bỏ liên kết trước (DVDCAD dựng lại hatch theo biên khi biên bị xoá), rồi xoá — hai bước gộp một UNDO
    const hs = del.filter(e => e.type === 'HATCH' && e.hassoc), n0 = typeof editUndoStack !== 'undefined' ? editUndoStack.length : 0;
    if(hs.length){ const rep = hs.map(h => { const w = jclone(h); delete w.userAdded; delete w.hassoc; w.nassoc = 1; return [h, w]; }), m = new Map(rep); mine(rep.map(x => x[1])); A.commit({ rep }, cmd + ': bỏ liên kết biên hatch của bản vẽ mồ côi');
      for(let k = 0; k < del.length; k++) if(m.has(del[k])) del[k] = m.get(del[k]); }
    mine(del); A.commit({ del }, cmd + ': gỡ ' + orphans.length + ' bản vẽ mồ côi (' + del.length + ' đối tượng)');
    if(hs.length && typeof editUndoStack !== 'undefined' && editUndoStack.length === n0 + 2){ const b = editUndoStack.pop(), a = editUndoStack.pop(); editUndoStack.push({ op: 'multi', steps: [a, b] }); }
    tx.end(); removed = orphans.length; }
  P177.last = { cmd, drawn: nw.length, redrawn, failed, removed, names: nw.map(x => x.name) };
  return { drawn: nw.length, redrawn, failed, removed }; }
async function cmdSync177(C){
  try{
    if(!(await coreV2())){ C.log('DVDDONGBO: cần lõi DVD Rebar web (bản có thép rời).'); return; }
    const S0 = state177(); const bad = S0.list.filter(x => x.st !== 'ok');
    if(!bad.length && !S0.orphans.length){ C.log('DVDDONGBO: bản vẽ đồng bộ với dữ liệu — ' + S0.list.length + ' cấu kiện đã vẽ, không có bản vẽ lỗi thời / mồ côi.'); return; }
    const rows = bad.map((x, i) => '<tr><td><input type="checkbox" checked data-i="' + i + '"></td><td>' + (x.st === 'new' ? 'Chưa vẽ' : 'Lỗi thời') + '</td><td>' + esc(x.r.catalog) + '</td><td>' + esc(x.r.name) + '</td></tr>').join('')
      + S0.orphans.map((g, i) => '<tr><td><input type="checkbox" data-o="' + i + '"></td><td>Mồ côi</td><td>nhóm</td><td>' + esc(g.name) + ' (cấu kiện đã xoá)</td></tr>').join('');
    let pick = null, po = null, root = null;
    const ok = await new Promise(res => A.dialog({ title: 'DVD Rebar — đồng bộ bản vẽ (DVDDONGBO)', wide: true, okText: 'Vẽ lại / vẽ mới', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      html: CSS + '<div class="dvdr-tk" translate="no"><p style="margin:0 0 6px">Bản vẽ lỗi thời (dữ liệu đã đổi sau lần vẽ), cấu kiện chưa vẽ, bản vẽ mồ côi (cấu kiện đã xoá — đánh dấu để gỡ khỏi bản vẽ).</p><div class="box"><table><thead><tr><th></th><th>Trạng thái</th><th>Loại</th><th>Tên</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>',
      ok: () => { pick = [...root.querySelectorAll('[data-i]')].filter(c => c.checked).map(c => +c.getAttribute('data-i')); po = [...root.querySelectorAll('[data-o]')].filter(c => c.checked).map(c => +c.getAttribute('data-o')); res(true); }, cancel: () => res(false) }));
    if(!ok) return;
    const res = await syncRun177(C, 'DVDDONGBO', (pick || []).map(i => bad[i]).filter(Boolean), (po || []).map(i => S0.orphans[i]).filter(Boolean), null);
    C.log('DVDDONGBO: vẽ lại ' + res.redrawn + ', vẽ mới ' + res.drawn + (res.removed ? ', gỡ ' + res.removed + ' bản vẽ mồ côi' : '') + (res.failed ? ', ' + res.failed + ' lỗi' : '') + '.');
  }catch(err){ report(C, err, 'DVDDONGBO'); } }

// ---------- DVDGHICHU: khung GHI CHÚ chung theo Cài đặt (ký hiệu thép, bê tông, lớp bảo vệ, mác theo Φ của thép đã vẽ, neo / nối, bản vẽ tham chiếu, dòng thêm) — MText đặt tự do
function drawnGrades177(){ const m = new Map(); for(const e of rebarObjs()){ if(rtype(e) !== 'REBAR') continue; const k = rkv(e), d = Math.round((+k.DIA || 0) * 10) / 10; if(!(d > 0)) continue; const g = String(k.GRADE || '').trim(); const key = d + '|' + g.toUpperCase(); if(!m.has(key)) m.set(key, [d, g]); } return [...m.values()]; }
async function cmdNotes177(C){
  try{
    if(!(await need176(C, 'pubNotes', 'DVDGHICHU'))) return;
    const drawn = drawnGrades177(); const d0 = await call('pubNotes', { params: P177.notes || null, drawn });
    const q = Object.assign({}, d0.params), F = [['barNotation', 'Cách đọc ký hiệu thép', 'b'], ['concrete', 'Bê tông', 'b'], ['cover', 'Lớp bê tông bảo vệ', 'b'], ['fdCover', 'Lớp bảo vệ móng (mm)', 'n'], ['steel', 'Cốt thép (mác theo Φ của thép đã vẽ)', 'b'],
      ['anchorage', 'Neo, nối thép', 'b'], ['referDwg', 'Bản vẽ tham chiếu', 's'], ['extra', 'Dòng thêm (cách nhau bằng |)', 's'], ['scale', 'Tỉ lệ (1/x)', 'n'], ['width', 'Bề rộng khung ghi chú (mm giấy)', 'n'], ['textHeight', 'Chiều cao chữ (mm giấy)', 'n']];
    const form = '<div translate="no" style="display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center;max-width:620px">' + F.map(([k, l, t]) => '<label>' + esc(l) + '</label>' + (t === 'b' ? '<input type="checkbox" data-n="' + k + '"' + (q[k] ? ' checked' : '') + ' style="justify-self:start">' : '<input data-n="' + k + '" value="' + esc(q[k]) + '">')).join('') + '</div>'
      + '<div style="margin-top:8px;color:#9aa4b2;white-space:pre-wrap;max-height:180px;overflow:auto" data-prev="1">' + esc((d0.items || []).map((x, i) => (i + 1) + '. ' + x.vi).join('\n')) + '</div>'
      + '<p style="color:#9aa4b2;margin:6px 0 0">Đặt tự do (ô ghi chú của khung tên dải đứng: chỉ có ở bản AutoCAD). Thép đã vẽ: ' + drawn.length + ' cặp Φ / mác.</p>';
    let root = null;
    const ok = await new Promise(res => A.dialog({ title: 'DVD Rebar — ghi chú chung (DVDGHICHU)', wide: true, html: form, okText: 'Vẽ', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      ok: () => { for(const [k, , t] of F){ const el = root && root.querySelector('[data-n="' + k + '"]'); if(!el) continue; q[k] = t === 'b' ? !!el.checked : t === 'n' ? (+String(el.value).replace(',', '.') || 0) : el.value; } res(true); }, cancel: () => res(false) }));
    if(!ok) return;
    P177.notes = q;
    const r = await call('pubNotes', { params: q, drawn });
    if(r.denied){ report(C, new CoreError('denied', r.denied), 'DVDGHICHU'); return; }
    const p = await A.getPoint('Chọn góc trên trái khung ghi chú'); if(!p || !p.pt) return;
    const lay = r.layer && A.LS && A.LS.layers && A.LS.layers[r.layer] ? r.layer : null;
    const e = A.newProps({ type: 'TEXT', mt: 1, x: p.pt.x, y: p.pt.y, h: r.height, rot: 0, ha: 'left', va: 'top', text: r.contents, mw: r.width });
    if(lay) e.layer = lay;
    e.xd = [[RAPP, [[1000, 'TYPE'], [1000, 'GHICHU']]]];
    const tx = dataTx([]); mine([e]); A.commit({ add: [e] }, 'DVDGHICHU: khung ghi chú chung (' + r.items.length + ' dòng)'); tx.end();
    P177.last = { cmd: 'DVDGHICHU', items: r.items.length, mixed: r.mixed.length, contents: r.contents };
    C.log('DVDGHICHU: Đã vẽ khung ghi chú chung (MText ' + r.items.length + ' dòng — sửa nội dung bằng MTEDIT; dòng cố định đặt ở Cài đặt › Chung › \'Ghi chú chung\').');
    if(r.mixed.length) C.log('DVDGHICHU: Lưu ý: ' + r.mixed.map(x => 'Φ' + x.dia + ' có ' + x.grades).join('; ') + ' — mác từng thanh xem bảng thống kê.');
  }catch(err){ report(C, err, 'DVDGHICHU'); } }
DVDCAD.addCommand('DVDTKCK', 'DVD Rebar: thống kê theo cấu kiện — bảng tổng hợp khối lượng thép theo từng cấu kiện (thép chọn / TatCa)', C => cmdByMember177(C));
DVDCAD.addCommand('DVDTONGHOP', 'DVD Rebar: tổng hợp thép — chọn các bảng thống kê đã vẽ (cộng dồn theo đường kính và mác) hoặc TuThep', C => cmdSummary177(C));
DVDCAD.addCommand('DVDXUATEXCEL', 'DVD Rebar: xuất thống kê thép ra Excel (.xlsx: Thong_ke, To_hop_thep, Kho_thep, Theo_cau_kien…) hoặc CSV — thép chọn / TatCa / TuBang', C => cmdExcel177(C));
DVDCAD.addCommand('DVDBVBS', 'DVD Rebar: xuất thép đã chọn / cả bản vẽ ra tệp BVBS BF2D (.abs) cho máy cắt uốn thép', C => cmdBvbs177(C));
DVDCAD.addCommand('DVDPHOITHEP', 'DVD Rebar: phối thép tối ưu — cắt các đoạn từ cây thép, ít hao hụt; bảng hướng dẫn cắt, xuất Excel', C => cmdOptimize177(C));
DVDCAD.addCommand('DVDVESHOP', 'DVD Rebar: vẽ cấu kiện chưa vẽ — chọn nhiều cấu kiện: bản vẽ mới xếp vào vùng trống bên phải bản vẽ, bản vẽ đã có vẽ lại tại chỗ', C => cmdShop177(C));
DVDCAD.addCommand('DVDDONGBO', 'DVD Rebar: đồng bộ bản vẽ — bản vẽ lỗi thời / cấu kiện chưa vẽ / bản vẽ mồ côi: vẽ lại, vẽ mới, gỡ hàng loạt', C => cmdSync177(C));
DVDCAD.addCommand('DVDGHICHU', 'DVD Rebar: ghi chú chung — khung GHI CHÚ theo Cài đặt (ký hiệu thép, bê tông, lớp bảo vệ, mác thép theo Φ của thép đã vẽ, neo / nối, bản vẽ tham chiếu, dòng thêm)', C => cmdNotes177(C));
window.__dvdrebarP177 = { P: P177, state: state177, tables: tables177, xh: xh177, relink: relink177 };
// ---- hết Đợt 177 P

/* ---- Đợt 177 M (W4 các lô sau): Cấu kiện còn lại + Kiểm tra + Hệ thống — tên lệnh, lời nhắc, từ khoá như bản AutoCAD. Logic ở lõi (RPC của Web177M.cs →
   Pure\Core\W177M: DrawingCheckCore, CleanupCore, CommandSearchCore, BeamSectionCore; ClashEngine, IfcExport, BeamManagerViewModel.CopyAs — cùng hàm DVD Rebar bản AutoCAD gọi).
   DVDKIEMTRA · DVDVACHAM · DVDDONDULIEU · DVDMOHINH3D · DVDXUATIFC · DVDMATCAT · DVDCHEPDAM · DVDQLCOT · DVDQLVACH · DVDQLCKDB · DVDRAIDAI · DVDTIMLENH · DVDKHOTHEP
   · DVDCOGIMOI · DVDBANMOI · DVDDUANMAU. Nút ribbon + bỏ khỏi NOT_YET: ribbon177() (bọc ribbonDef, không sửa thân ribbonDef / NOT_YET). */
const M177 = { last: null, clash: null, recentKey: 'dvdrebar:recent177', ver: '177', quiet: false };   // quiet: bài e2e (không mở hộp thoại)
const CMDS177M = ['DVDKIEMTRA', 'DVDVACHAM', 'DVDDONDULIEU', 'DVDMOHINH3D', 'DVDXUATIFC', 'DVDMATCAT', 'DVDCHEPDAM', 'DVDQLCOT', 'DVDQLVACH', 'DVDQLCKDB', 'DVDRAIDAI', 'DVDTIMLENH', 'DVDKHOTHEP', 'DVDCOGIMOI', 'DVDBANMOI', 'DVDDUANMAU'];
for(const c of CMDS177M) MYCMDS.add(c);
const members177 = only => DB.members.filter(r => !only || only(r)).map(r => ({ kind: r.kind, name: r.name, xml: r.xml }));
const recByName177 = n => DB.members.find(r => String(r.name).trim().toUpperCase() === String(n || '').trim().toUpperCase()) || null;
// chọn + phóng tới các đối tượng (handle) của bản vẽ
function zoomHandles177(hs){ const ents = (hs || []).map(byH).filter(Boolean); if(!ents.length) return 0; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  try{ selEnts.clear(); }catch(_){}
  for(const e of ents) for(const p of partsOf(e)){ try{ selEnts.add(p); }catch(_){} let b = null; try{ b = entBBox(p); }catch(_){} if(b){ x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } }
  if(isFinite(x0) && typeof zoomToWorldRect === 'function'){ const m = Math.max(x1 - x0, y1 - y0, 400) * 0.6; try{ zoomToWorldRect(x0 - m, y0 - m, x1 + m, y1 + m); }catch(_){} }
  try{ DVDCmd.refreshPalette && DVDCmd.refreshPalette(true); }catch(_){} try{ draw(); }catch(_){} return ents.length; }
// bảng báo cáo (không chặn: đóng / nhấp dòng); rows: [{ cells: [...], color?, act?: () => void }]
function report177(title, head, rows, opts){ opts = opts || {};
  const tr = rows.map((r, i) => '<tr data-i="' + i + '"' + (r.act ? ' style="cursor:pointer"' : '') + '>' + r.cells.map((c, j) => '<td' + (j === 0 && r.color ? ' style="color:' + r.color + ';white-space:nowrap"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('');
  return new Promise(res => A.dialog({ title, wide: true, okText: opts.okText || 'Đóng', noCancel: !opts.okText, cancelText: 'Đóng', help: false,
    html: CSS + '<div class="dvdr-tk" translate="no">' + (opts.top ? '<div style="margin-bottom:6px;white-space:normal">' + esc(opts.top) + '</div>' : '') + '<div class="box"><table><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + tr + '</tbody></table></div>'
      + (opts.foot ? '<div style="margin-top:6px;color:#9aa4b2;white-space:normal">' + esc(opts.foot) + '</div>' : '') + '</div>',
    onOpen: r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
      r.addEventListener('click', ev => { const t = ev.target.closest('tr[data-i]'); if(!t) return; const x = rows[+t.dataset.i]; if(x && x.act){ for(const q of r.querySelectorAll('tr[data-i]')) q.style.background = ''; t.style.background = 'rgba(61,111,182,.35)'; x.act(); } }); },
    ok: () => res(opts.okText ? 'ok' : null), cancel: () => res(null) })); }
const LEVEL_COLOR177 = { 'Lỗi': '#ff6b6b', 'Cảnh báo': '#ffb347', 'Gợi ý': '#8fd18f' };
// ---------- DVDKIEMTRA: lõi DrawingCheckCore trên thép của bản vẽ + cấu kiện (thông số lỗi, một tên nhiều loại)
async function cmdCheck177(C){
  try{
    if(!(await need176(C, 'checkDrawing', 'DVDKIEMTRA'))) return;
    const res = await call('checkDrawing', { items: items176(), members: members177() }, 120000);
    M177.last = { cmd: 'DVDKIEMTRA', res };
    C.log('DVDKIEMTRA: ' + res.summary + ' (' + res.bars + ' thanh, ' + res.members + ' cấu kiện)');
    for(const it of res.items.slice(0, 30)) C.log('  [' + it.level + '] ' + it.group + (it.member ? ' — ' + it.member : '') + ': ' + it.text);
    if(!res.items.length || M177.quiet) return;
    const a = await report177('DVD Rebar — kiểm tra bản vẽ (DVDKIEMTRA)', ['Mức', 'Nhóm', 'Cấu kiện', 'Nội dung'],
      res.items.map(it => ({ cells: [it.level, it.group, it.member, it.text], color: LEVEL_COLOR177[it.level], act: it.handle ? () => zoomHandles177([it.handle]) : null })),
      { top: res.summary + ' Nhấp dòng có đối tượng để phóng tới và chọn.', okText: 'Kiểm tra lại' });
    if(a === 'ok') setTimeout(() => DVDCmd.run('DVDKIEMTRA'), 0);
  }catch(err){ report(C, err, 'DVDKIEMTRA'); } }
// ---------- DVDVACHAM: phạm vi TatCa / Chon → lõi ClashEngine (mô hình 3D từng cấu kiện, xếp lưới: va chạm trong cấu kiện + lớp bảo vệ)
async function cmdClash177(C){
  try{
    if(!(await need176(C, 'clashCheck', 'DVDVACHAM'))) return;
    if(!DB.members.length){ C.log('DVDVACHAM: bản vẽ chưa có cấu kiện DVD Rebar.'); return; }
    let only = null;
    const kw = await A.getKw('Kiểm tra va chạm thép — phạm vi', { kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'Chon', t: 'Chon' }], def: 'TatCa' });
    if(!kw) return;
    if(/^Chon$/i.test(String(kw.kw || ''))){ const s = await A.getSel('Chọn cấu kiện cần kiểm (đối tượng bất kỳ của cấu kiện)', { filter: e => !!hitOf(e) });
      const set = new Set(((s && s.sel) || []).map(hitOf).filter(Boolean).map(h => h.r)); if(!set.size){ C.log('DVDVACHAM: không có cấu kiện DVD Rebar nào trong các đối tượng đã chọn.'); return; } only = r => set.has(r); }
    const res = await call('clashCheck', { members: members177(only) }, 180000);
    M177.last = { cmd: 'DVDVACHAM', res }; M177.clash = res;
    C.log('DVDVACHAM: ' + res.summary); C.log('  quy tắc: ' + res.rules);
    for(const n of res.notes || []) C.log('  ! ' + n);
    for(const c of res.clashes.slice(0, 30)) C.log('  ' + c.text);
    if(!res.clashes.length || M177.quiet) return;
    await report177('DVD Rebar — va chạm thép (DVDVACHAM)', ['Loại', 'Cấu kiện', 'Thanh', 'Giá trị (mm)', 'Vị trí (mô hình 3D)'],
      res.clashes.map(c => ({ cells: [c.kind, c.pair, c.barA + (c.barB ? ' / ' + c.barB : ''), c.valueText, 'X ' + c.at[0] + ', Y ' + c.at[1] + ', Z ' + c.at[2]], color: /ngoài|lồng/.test(c.valueText) ? '#ff6b6b' : '#ffb347',
        act: () => { const r = recByName177(c.memberA); if(r) selectInserts(r); } })),
      { top: res.summary + ' Nhấp dòng để chọn cấu kiện trên bản vẽ.', foot: 'Bản vẽ DVDCAD chưa có vị trí 3D của cấu kiện: mỗi cấu kiện kiểm riêng (thép – thép trong cấu kiện, lớp bảo vệ, thép ra ngoài bê tông). Quy tắc: ' + res.rules });
  }catch(err){ report(C, err, 'DVDVACHAM'); } }
// ---------- DVDDONDULIEU: DonThua (lõi CleanupCore: tag / đường rải / nhãn mất thanh, bản thể hiện mất thanh gốc, thanh trỏ đường rải đã xoá) / BanGiaoSach
async function cmdCleanup177(C){
  try{
    if(!(await need176(C, 'cleanupScan', 'DVDDONDULIEU'))) return;
    const mode = await A.getKw('Dọn dữ liệu DVD Rebar', { kw: [{ k: 'DonThua', t: 'DonThua' }, { k: 'BanGiaoSach', t: 'BanGiaoSach' }], def: 'DonThua' }); if(!mode) return;
    if(/^BanGiaoSach$/i.test(String(mode.kw || ''))){ C.log('DVDDONDULIEU › BanGiaoSach: bản web chưa có (lưu bản sao bản vẽ không dữ liệu DVD Rebar — làm ở DVD Rebar bản AutoCAD).'); return; }
    const all = rebarObjs().map(e => itemOf(e));
    const r = await call('cleanupScan', { items: all });
    M177.last = { cmd: 'DVDDONDULIEU', res: r };
    C.log('DVDDONDULIEU: ' + r.summary);
    if(!r.total) return;
    for(const g of r.groups) if(g.count) C.log('  [' + g.key + '] ' + g.count + ' ' + g.title);
    const how = await A.getKw('Dọn dữ liệu thừa', { kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'TungNhom', t: 'TungNhom' }, { k: 'Khong', t: 'Khong' }], def: 'TatCa' });
    if(!how || /^Khong$/i.test(String(how.kw || ''))){ C.log('Không dọn gì.'); return; }
    const cats = [];
    for(const g of r.groups.filter(g => g.count)){
      if(/^TungNhom$/i.test(String(how.kw || ''))){ const y = await A.getKw('Dọn ' + g.title + ' (' + g.count + ' mục)', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Co' }); if(!y || /^Khong$/i.test(String(y.kw || ''))) continue; }
      cats.push(g.key); }
    if(!cats.length){ C.log('Không dọn gì.'); return; }
    const res = await call('cleanupScan', { items: all, apply: cats });
    res.erase = (res.erase || []).concat(res.eraseMore || []);
    const x = applyRes(res, 'DVDDONDULIEU: dọn ' + cats.join(', '));
    M177.last = { cmd: 'DVDDONDULIEU', res, applied: x, cats };
    C.log('DVDDONDULIEU: ' + res.message + ' (thêm ' + x.add + ', sửa ' + x.mod + ', xoá ' + x.del + ' đối tượng; U: trả lại)');
  }catch(err){ report(C, err, 'DVDDONDULIEU'); } }
// ---------- DVDMOHINH3D: mô hình 3D các cấu kiện của bản vẽ — khung xem 3D của bản web (js/viewer3d.js) trong hộp thoại DVDCAD
function webBase177(){ try{ return new URL('./', new URL(urlOf(), location.href)).href; }catch(_){ return null; } }
async function cmdModel3d177(C){
  try{
    if(!(await need176(C, 'model3d', 'DVDMOHINH3D'))) return;
    if(!DB.members.length){ C.log('DVDMOHINH3D: bản vẽ chưa có cấu kiện DVD Rebar.'); return; }
    const res = await call('model3d', { members: members177(), title: String(docName() || 'Bản vẽ').replace(/\.[^.]+$/, '') }, 180000);
    M177.last = { cmd: 'DVDMOHINH3D', res: { counts: res.counts, members: res.members, bars: res.bars, notes: res.notes, size: res.json.length } };
    C.log('DVDMOHINH3D: ' + res.counts + (res.notes.length ? ' · ' + res.notes.join('; ') : ''));
    if(M177.quiet) return;
    const base = webBase177(); if(!base){ C.log('DVDMOHINH3D: địa chỉ DVD Rebar web không hợp lệ.'); return; }
    if(!document.getElementById('dvdr-v3css')){ const l = document.createElement('link'); l.id = 'dvdr-v3css'; l.rel = 'stylesheet'; l.href = base + 'css/viewer3d.css'; document.head.appendChild(l); }
    const id = 'dvdr3d177';
    const html = '<div translate="no" style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
      + ['iso', 'top', 'front', 'side'].map(v => '<button type="button" data-v="' + v + '">' + ({ iso: 'Phối cảnh', top: 'Bằng', front: 'Đứng', side: 'Cạnh' })[v] + '</button>').join('')
      + '<label><input type="checkbox" data-c checked> Bê tông</label><label><input type="checkbox" data-l checked> Chữ</label><span style="color:#9aa4b2">' + esc(res.counts) + '</span></div>'
      + '<div class="v3" style="flex:none;height:min(70vh,640px);position:relative;--panel:#232c3b;--panel2:#1b2230;--line:#3a4658;--muted:#9aa4b2"><div id="' + id + '" class="v3-host" style="height:100%"></div></div>'
      + '<div style="color:#9aa4b2;font-size:11px;white-space:normal">Kéo trái: xoay · kéo phải / Shift: dời · lăn: phóng · nhấp thanh: số hiệu, Φ, chiều dài. Cấu kiện chưa có vị trí 3D xếp lưới theo loại (như "Cả dự án" của bản web).</div></div>';
    let V = null;
    A.dialog({ title: 'DVD Rebar — mô hình 3D (DVDMOHINH3D)', wide: true, html, noCancel: true, okText: 'Đóng', help: false, ok: () => { try{ if(V) V.dispose(id); }catch(_){} },
      onOpen: async r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1200px, calc(100vw - 30px))'; md.style.maxWidth = 'none'; }
        try{ V = await import(base + 'js/viewer3d.js'); const e = await V.init(); const host = r.querySelector('#' + id);
          if(e){ host.textContent = 'Không mở được khung 3D: ' + e.replace(/^\w+:/, ''); return; }
          V.show(id, res.json, false);
          r.addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if(b) V.view(id, b.dataset.v); });
          r.querySelector('[data-c]').onchange = ev => V.setConcrete(id, ev.target.checked); r.querySelector('[data-l]').onchange = ev => V.setLabels(id, ev.target.checked);
        }catch(err){ const host = r.querySelector('#' + id); if(host) host.textContent = 'Không nạp được khung 3D từ ' + base + ': ' + (err.message || err); } } });
  }catch(err){ report(C, err, 'DVDMOHINH3D'); } }
// ---------- DVDXUATIFC: Kèm cốt thép [Co/Khong] → lõi IfcExport → tải tệp .ifc
async function cmdIfc177(C){
  try{
    if(!(await need176(C, 'exportIfc', 'DVDXUATIFC'))) return;
    if(!DB.members.length){ C.log('DVDXUATIFC: bản vẽ chưa có cấu kiện DVD Rebar — không có gì để xuất.'); return; }
    const kw = await A.getKw('Kèm cốt thép', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Co' }); if(!kw) return;
    const name = String(docName() || 'DVDRebar').replace(/\.[^.]+$/, '') || 'DVDRebar';
    const res = await call('exportIfc', { members: members177(), name, rebar: !/^Khong$/i.test(String(kw.kw || '')) }, 180000);
    M177.last = { cmd: 'DVDXUATIFC', res: { fileName: res.fileName, elements: res.elements, bars: res.bars, storeys: res.storeys, byType: res.byType, size: res.text.length, head: res.text.slice(0, 40) } };
    if(!M177.quiet) DVDCAD.download(res.fileName, res.text, 'application/x-step');
    C.log('DVDXUATIFC: đã xuất ' + res.fileName + ': ' + res.elements + ' cấu kiện (' + Object.entries(res.byType).map(([k, v]) => k.replace('IFC', 'Ifc') + ' ' + v).join(', ') + ')' + (res.bars ? ', ' + res.bars + ' thanh thép' : '') + ', ' + res.storeys + ' tầng.' + (res.notes.length ? ' ' + res.notes.join('; ') : ''));
  }catch(err){ report(C, err, 'DVDXUATIFC'); } }
// gốc tọa độ lõi của một cấu kiện trên bản vẽ tại đối tượng e (thép rời: r.loose.at; khối: điểm chèn − r.base; hình AutoCAD gốc: điểm gốc nhóm)
function originOf177(r, e){
  if(r.loose && Array.isArray(r.loose.at) && (e.agrp || []).includes(r.loose.group)) return { x: +r.loose.at[0], y: +r.loose.at[1] };
  if(e && e.bm && String(baseBlock(e.bm.name)).toUpperCase() === String(r.block).toUpperCase()) return { x: e.bm.e - (r.base ? r.base[0] : 0), y: e.bm.f - (r.base ? r.base[1] : 0) };
  if(r.loose && Array.isArray(r.loose.at)) return { x: +r.loose.at[0], y: +r.loose.at[1] };
  const s = r.src || {}; if(Array.isArray(s.placed)) return { x: +s.placed[0], y: +s.placed[1] }; if(Array.isArray(s.at)) return { x: +s.at[0], y: +s.at[1] };
  return null; }
// ---------- DVDMATCAT (dầm): Tao / Doi / Xoa / TuDong → lõi BeamSectionCore → vẽ lại dầm tại chỗ (giữ sửa tay)
async function cmdSection177(C){
  try{
    if(!(await need176(C, 'beamSection', 'DVDMATCAT'))) return;
    const op = await A.getKw('Chọn thao tác với mặt cắt', { kw: ['Tao', 'Doi', 'Xoa', 'TuDong'].map(k => ({ k, t: k })), def: 'Tao' }); if(!op) return;
    const o = String(op.kw || 'Tao');
    const prompt = /^Doi$/i.test(o) ? 'Chọn ký hiệu mặt cắt cần di chuyển' : /^Xoa$/i.test(o) ? 'Chọn ký hiệu mặt cắt cần xóa' : /^Tao$/i.test(o) ? 'Chọn vị trí mặt cắt mới trên mặt dọc dầm' : 'Chọn bản vẽ dầm (đối tượng bất kỳ của dầm)';
    const p = await A.getEnt(prompt, { filter: e => !!hitOf(e) }); if(!p || !p.ent) return;
    const h = hitOf(p.ent); if(!h){ C.log('DVDMATCAT: đối tượng không thuộc cấu kiện DVD Rebar.'); return; }
    const r = h.r;
    if(r.kind === 'slab'){ C.log('DVDMATCAT: mặt cắt sàn — sửa ô "Mặt cắt tại Y" trong bảng Thuộc tính của sàn (DVDSUA), sàn vẽ lại kèm mặt cắt A-A.'); return; }
    if(r.kind !== 'beam'){ C.log('DVDMATCAT: ' + r.catalog + ' ' + r.name + ' — lệnh mặt cắt dùng cho dầm (sàn: ô "Mặt cắt" của bảng thông số).'); return; }
    const O = originOf177(r, p.ent); if(!O){ C.log('DVDMATCAT: không xác định được gốc dầm ' + r.name + ' trên bản vẽ.'); return; }
    const pt = p.pt || (await A.getPoint('Chọn vị trí trên mặt dọc dầm ' + r.name)).pt; if(!pt) return;
    let no = 0; const t = String(p.ent.text || ''); const mm = t.match(/^\s*(\d+)\s*-\s*\1\b/) || t.match(/^\s*(\d+)\s*$/); if(mm && !/^Tao$/i.test(o)) no = +mm[1];
    let to = 0;
    if(/^Doi$/i.test(o)){ const q = await A.getPoint('Chọn vị trí mới của mặt cắt' + (no ? ' (' + no + '-' + no + ')' : ''), { base: pt }); if(!q || !q.pt) return; to = q.pt.x - O.x; }
    const res = await call('beamSection', { xml: r.xml, op: o, x: pt.x - O.x, no, to });
    const x = await editAny176(C, r, { xml: res.xml, name: res.name }, 'DVDMATCAT');
    M177.last = { cmd: 'DVDMATCAT', res, x };
    C.log('DVDMATCAT: ' + res.message + ' Mặt cắt: ' + res.sections.map(s => s.no + '-' + s.no + ' @' + Math.round(s.x)).join(', ') + ' · ' + x.text + '. U: trả lại.');
  }catch(err){ report(C, err, 'DVDMATCAT'); } }
// ---------- DVDCHEPDAM: chọn dầm (hoặc DanhSach) → tên mới (gợi ý D1 → D2) → hộp "Vẽ thép dầm" với số liệu dầm gốc → điểm vẽ; dầm gốc giữ nguyên
async function cmdCopyBeam177(C){
  try{
    if(!(await need176(C, 'copyMember', 'DVDCHEPDAM'))) return;
    const beams = DB.members.filter(r => r.kind === 'beam');
    if(!beams.length){ C.log('DVDCHEPDAM: bản vẽ chưa có dữ liệu dầm. Vẽ dầm trước (DVDVEDAM).'); return; }
    let src = null;
    while(!src){ const p = await A.getEnt('Chọn bản vẽ dầm cần chép (đối tượng bất kỳ của dầm)', { filter: e => { const h = hitOf(e); return !!(h && h.r.kind === 'beam'); }, kw: [{ k: 'DanhSach', t: 'DanhSach' }] });
      if(p && p.kw){ const s = await A.getKw('Dầm cần chép', { kw: beams.slice(0, 30).map(r => ({ k: String(r.name).replace(/[^a-z0-9]/gi, '') || 'D', t: r.name })), def: beams[0].name }); if(!s) return; src = beams.find(r => r.name === s.kw || String(r.name).replace(/[^a-z0-9]/gi, '').toUpperCase() === String(s.kw).toUpperCase()) || null; if(!src) return; break; }
      if(!p || !p.ent) return; const h = hitOf(p.ent); src = h && h.r.kind === 'beam' ? h.r : null;
      if(!src) C.log('Đối tượng không thuộc bản vẽ dầm — chọn lại, hoặc gõ D (DanhSach) để chọn dầm trong danh sách.'); }
    const names = DB.members.filter(r => r.kind === 'beam').map(r => r.name);
    const sug = await call('copyMember', { kind: 'beam', xml: src.xml, names });
    let name = null;
    while(true){ const s = await A.getStr('Tên dầm mới (chép từ ' + src.name + ') <' + sug.suggested + '>', { def: sug.suggested }); name = String((s && s.str) || sug.suggested).trim(); if(!name) continue;
      if(!findRec('beam', name)) break; C.log('Đã có dầm ' + name + ' trong danh sách — đặt tên khác.'); }
    const cp = await call('copyMember', { kind: 'beam', xml: src.xml, name, names });
    const m = await call('describe', { kind: 'beam', xml: cp.xml });
    const res = M177.quiet ? { xml: cp.xml, name: cp.name } : await paramDialog({ title: 'Dầm', member: m, okText: 'Vẽ…', checkName: n => findRec('beam', n) ? dupMsg('Dầm', n) : null });
    if(!res){ C.log('*Huỷ* (chưa thêm dầm)'); return; }
    M177.last = { cmd: 'DVDCHEPDAM', src: src.name, name: res.name };
    await drawNew(C, 'beam', { kind: 'beam', name: res.name, xml: res.xml });
  }catch(err){ report(C, err, 'DVDCHEPDAM'); } }
// ---------- DVDQLCOT / DVDQLVACH / DVDQLCKDB: bảng quản lý theo loại (chọn, sửa, vẽ mới) — danh sách cấu kiện của bản vẽ
const QL177 = {
  DVDQLCOT: { title: 'Quản lý cột', kinds: ['column'], draw: 'DVDVECOT' },
  DVDQLVACH: { title: 'Quản lý vách', kinds: ['wall', 'core_wall', 'taper_wall', 'diaphragm_wall'], draw: 'DVDLOMOVACH' },
  DVDQLCKDB: { title: 'Quản lý cấu kiện đặc biệt', kinds: ['tank', 'retaining_wall', 'parapet', 'gutter', 'canopy', 'steps', 'spiral_stair', 'winder_stair', 'limon_stair', 'cantilever_stair'], draw: 'DVDCKDB' } };
async function cmdManager177(C, cmd){
  const q = QL177[cmd];
  try{
    for(;;){
      const list = present().filter(x => q.kinds.includes(x.r.kind));
      M177.last = { cmd, n: list.length, names: list.map(x => x.r.name) };
      C.log(cmd + ': ' + list.length + ' cấu kiện (' + list.map(x => x.r.name).join(', ') + ').');
      if(M177.quiet) return;
      const html = CSS + '<div class="dvdr-ql" translate="no"><table><thead><tr><th>Loại</th><th>Tên</th><th>Trên bản vẽ</th><th></th></tr></thead><tbody>'
        + list.map((x, i) => '<tr><td>' + esc(x.r.catalog) + '</td><td><b>' + esc(x.r.name) + '</b></td><td>' + (x.n || x.l ? (x.l ? 'rời · ' + x.l + ' đối tượng' : x.n + ' bản chèn') : x.s ? 'hình AutoCAD gốc (' + x.s + ')' : '<span style="color:#9aa4b2">chỉ dữ liệu</span>') + '</td><td>'
          + '<button type="button" data-a="sel" data-i="' + i + '"' + (x.n || x.l || x.s ? '' : ' disabled') + '>Chọn</button><button type="button" data-a="edit" data-i="' + i + '">Sửa…</button></td></tr>').join('')
        + '</tbody></table>' + (list.length ? '' : '<div style="margin:6px 0">Bản vẽ chưa có cấu kiện loại này.</div>') + '<div style="margin-top:6px;color:#9aa4b2;white-space:normal">Sửa… mở bảng thông số rồi vẽ lại tại chỗ (giữ sửa tay). Vẽ mới: nút dưới. Mọi loại: DVDQUANLY.</div></div>';
      const a = await new Promise(res => A.dialog({ title: 'DVD Rebar — ' + q.title + ' (' + cmd + ')', wide: true, html, okText: 'Vẽ mới…', cancelText: 'Đóng', help: false, ok: () => res({ a: 'new' }), cancel: () => res(null),
        onOpen: r => r.addEventListener('click', ev => { const b = ev.target.closest('button[data-a]'); if(!b) return; const x = list[+b.dataset.i]; if(!x) return; const ov = b.closest('.overlay'); if(ov) ov.remove(); res({ a: b.dataset.a, r: x.r }); }) }));
      if(!a) return;
      if(a.a === 'new'){ setTimeout(() => DVDCmd.run(q.draw), 0); return; }
      if(a.a === 'sel'){ const n = selectInserts(a.r); C.log(cmd + ': chọn ' + a.r.catalog + ' ' + a.r.name + ' (' + n + ').'); return; }
      if(a.a === 'edit'){ const m = await call('describe', { kind: a.r.kind, xml: a.r.xml });
        const res = await paramDialog({ title: a.r.catalog, member: m, okText: 'Vẽ lại', checkName: n => mkey(a.r.kind, n) !== mkey(a.r.kind, a.r.name) && findRec(a.r.kind, n) ? dupMsg(a.r.catalog, n) : null });
        if(res){ const x = await editAny176(C, a.r, res, cmd); C.log(cmd + ': ' + a.r.catalog + ' ' + a.r.name + ' — ' + x.text + '.'); } }
    }
  }catch(err){ report(C, err, cmd); } }
// ---------- DVDRAIDAI: chọn cột → bảng thông số mở ở thẻ đai (vùng nút / giữa từng tầng) → vẽ lại cột tại chỗ
async function cmdStirrup177(C){
  try{
    const cols = DB.members.filter(r => r.kind === 'column'); if(!cols.length){ C.log('DVDRAIDAI: bản vẽ chưa có cột DVD Rebar (DVDVECOT).'); return; }
    const p = await A.getEnt('Chọn cột cần rải lại đai (đối tượng bất kỳ của bản vẽ cột)', { filter: e => { const h = hitOf(e); return !!(h && h.r.kind === 'column'); } }); if(!p || !p.ent) return;
    const h = hitOf(p.ent); if(!h || h.r.kind !== 'column'){ C.log('DVDRAIDAI: đối tượng không thuộc bản vẽ cột.'); return; }
    const r = h.r; const m = await call('describe', { kind: r.kind, xml: r.xml });
    M177.last = { cmd: 'DVDRAIDAI', name: r.name, tabs: [...new Set((m.sheet.groups || []).map(g => g.tab || ''))] };
    if(M177.quiet) return;
    // mở thẳng thẻ đai của bảng thông số cột
    const t0 = Date.now(); const tick = () => { const b = [...document.querySelectorAll('.dvdr-pd .tabs button[data-tab]')].find(x => /đai/i.test(x.textContent)); if(b){ if(!b.classList.contains('on')) b.click(); return; } if(Date.now() - t0 < 3000) setTimeout(tick, 60); }; setTimeout(tick, 60);
    const res = await paramDialog({ title: 'Rải thép đai — cột', member: m, okText: 'Vẽ lại', checkName: n => mkey(r.kind, n) !== mkey(r.kind, r.name) && findRec(r.kind, n) ? dupMsg(r.catalog, n) : null });
    if(!res){ C.log('*Huỷ*'); return; }
    const x = await editAny176(C, r, res, 'DVDRAIDAI'); C.log('DVDRAIDAI: cột ' + r.name + ' — ' + x.text + '. U: trả lại.');
  }catch(err){ report(C, err, 'DVDRAIDAI'); } }
// ---------- DVDTIMLENH (Tìm lệnh / Lệnh gần đây): gõ không dấu, lệnh tắt hoặc tên DVD… — lõi CommandSearchCore xếp hạng như hộp Tìm lệnh bản AutoCAD
function recent177(){ try{ const v = JSON.parse(get(M177.recentKey, '[]')); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; }catch(_){ return []; } }
function noteRecent177(cmd){ const c = String(cmd || '').toUpperCase(); if(!/^DVD/.test(c) || c === 'DVDTIMLENH') return; const l = [c].concat(recent177().filter(x => x !== c)).slice(0, 10); put(M177.recentKey, JSON.stringify(l)); }
DVDCAD.on && DVDCAD.on('commandWillStart', ev => { try{ if(!ev.nested) noteRecent177(ev.command); }catch(_){} });
function ribbonCmds177(){ const out = new Map(); try{ const walk = it => { if(!it) return; if(Array.isArray(it)){ if(typeof it[0] === 'string' && /^DVD/.test(it[0])){ if(!out.has(it[0])) out.set(it[0], []); out.get(it[0]).push(it[2] || ''); } else it.forEach(walk); return; }
    if(typeof it === 'object'){ if(it.cmd){ if(!out.has(it.cmd)) out.set(it.cmd, []); out.get(it.cmd).push(String(it.vi || '').replace(/\n/g, ' ')); } for(const k of ['items', 'menu', 'panels']) if(it[k]) walk(it[k]); } };
  walk(ribbonDef().panels); }catch(_){} return out; }
function cmdList177(){ const rb = ribbonCmds177(); const mine = (DVDCmd.commands || []).filter(c => c.k && c.k.some(k => /^DVD/.test(k)) && String(c.addin || '').toLowerCase().includes('dvdrebar') && c.ribbon !== false);
  return mine.map(c => ({ cmd: c.k[0], name: String(c.d || '').replace(/^DVD Rebar: /, '').replace(/ — .*$/, '').slice(0, 80), desc: String(c.d || ''), group: 'DVD Rebar', aliases: c.k.slice(1), ribbon: rb.has(c.k[0]), texts: rb.get(c.k[0]) || [] })); }
async function cmdFindCmd177(C, presetQuery){
  try{
    if(!(await need176(C, 'searchCommands', 'DVDTIMLENH'))) return;
    const list = cmdList177(); const byCmd = new Map(list.map(x => [x.cmd, x]));
    const starters = () => { const r = recent177().filter(c => byCmd.has(c)); return (r.length ? r : ['DVDVEDAM', 'DVDVECOT', 'DVDTHEPSAN', 'DVDVEMONGCOC', 'DVDTHONGKE', 'DVDKIEMTRA']).filter(c => byCmd.has(c)); };
    const search = async q => String(q || '').trim() ? (await call('searchCommands', { query: q, commands: list, max: 15 })) : { hits: starters(), recent: true };
    if(presetQuery != null){ const r = await search(presetQuery); M177.last = { cmd: 'DVDTIMLENH', query: presetQuery, res: r }; C.log('DVDTIMLENH "' + presetQuery + '": ' + (r.hits || []).join(', ') + (r.unique ? ' · duy nhất ' + r.unique : '')); return r; }
    let cur = []; let pick = 0;
    const row = (c, i) => { const x = byCmd.get(c) || { cmd: c, name: '' }; return '<div data-c="' + esc(c) + '" style="padding:3px 6px;cursor:pointer;border-bottom:1px solid rgba(127,127,127,.2)' + (i === pick ? ';background:rgba(61,111,182,.35)' : '') + '"><b>' + esc(c) + '</b> <span style="color:#9aa4b2">' + esc(x.name) + '</span></div>'; };
    const chosen = await new Promise(res => { let root = null; const paint = (hits, recent) => { cur = hits; pick = 0; const box = root && root.querySelector('[data-list]'); if(box) box.innerHTML = (recent ? '<div style="color:#9aa4b2;padding:2px 6px">' + (recent177().length ? 'Lệnh gần đây' : 'Lệnh hay dùng') + '</div>' : '') + (hits.length ? hits.map(row).join('') : '<div style="padding:6px;color:#9aa4b2">Không có lệnh khớp.</div>'); };
      let seq = 0; const run = async q => { const s = ++seq; try{ const r = await search(q); if(s === seq) paint(r.hits || [], !!r.recent); }catch(_){} };
      A.dialog({ title: 'DVD Rebar — tìm lệnh (DVDTIMLENH)', html: '<div translate="no" style="min-width:420px"><input type="text" data-q placeholder="gõ tên không dấu: ve dam, thep san, kiem tra… hoặc lệnh tắt / DVD…" style="width:100%;box-sizing:border-box;margin-bottom:6px" spellcheck="false"><div data-list style="max-height:50vh;overflow:auto"></div></div>',
        okText: 'Chạy', cancelText: 'Đóng', help: false, ok: () => res(cur[pick] || null), cancel: () => res(null),
        onOpen: r => { root = r; const inp = r.querySelector('[data-q]'); setTimeout(() => { try{ inp.focus(); }catch(_){} }, 30); run('');
          inp.addEventListener('input', () => run(inp.value));
          inp.addEventListener('keydown', ev => { if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){ ev.preventDefault(); pick = Math.max(0, Math.min(cur.length - 1, pick + (ev.key === 'ArrowDown' ? 1 : -1))); const box = r.querySelector('[data-list]'); box.querySelectorAll('[data-c]').forEach((d, i) => d.style.background = i === pick ? 'rgba(61,111,182,.35)' : ''); } });
          r.querySelector('[data-list]').addEventListener('click', ev => { const d = ev.target.closest('[data-c]'); if(!d) return; const ov = d.closest('.overlay'); if(ov) ov.remove(); res(d.dataset.c); }); } }); });
    if(!chosen) return;
    C.log('DVDTIMLENH: ' + chosen); setTimeout(() => runCmd(chosen), 0);
  }catch(err){ report(C, err, 'DVDTIMLENH'); } }
// ---------- DVDKHOTHEP: thư viện thép (Φ, kg/m, diện tích, mác theo Φ của Cài đặt), cây thép
async function cmdLibrary177(C){
  try{
    if(!(await need176(C, 'library', 'DVDKHOTHEP'))) return;
    const L = await call('library', {}); M177.last = { cmd: 'DVDKHOTHEP', res: L };
    C.log('DVDKHOTHEP: ' + L.sizes.length + ' cỡ thép, ' + L.grades.length + ' mác, cây thép ' + fmtN(L.stock, 0) + ' mm.');
    if(M177.quiet) return;
    await report177('DVD Rebar — thư viện thép (DVDKHOTHEP)', ['Φ (mm)', 'kg/m', 'Diện tích (mm²)', 'Mác theo Φ', 'Dùng'],
      L.sizes.map(z => ({ cells: ['Φ' + z.dia, fmtN(z.kgm, 3), fmtN(z.area, 1), z.grade, z.enabled ? '✓' : ''] })),
      { top: 'Mác thép: ' + L.grades.map(g => g.name + (g.rs ? ' (Rs ' + g.rs + ' MPa)' : '')).join(', ') + ' · cây thép ' + fmtN(L.stock, 0) + ' mm.', foot: 'Bản web đọc thư viện + Cài đặt của trang DVD Rebar web (Cài đặt › Chi tiết thép). Sửa thư viện: DVD Rebar bản AutoCAD (DVDKHOTHEP).' });
  }catch(err){ report(C, err, 'DVDKHOTHEP'); } }
// ---------- DVDCOGIMOI / DVDBANMOI
const NEW177 = [['Đợt 177', 'Kiểm tra bản vẽ, va chạm thép, dọn dữ liệu, mô hình 3D, xuất IFC, mặt cắt dầm, chép dầm, quản lý cột / vách / cấu kiện đặc biệt, rải thép đai, tìm lệnh, thư viện thép, dự án mẫu trên bản web.'],
  ['Đợt 176', 'Giữ sửa tay khi vẽ lại; mở / lưu DWG, DXF hai chiều với AutoCAD; sàn đầy đủ; 15 loại cấu kiện mới (lanh tô, lồng cọc, vách vát, tường vây, móng bè, thang đặc biệt…); lệnh panel Thép (Tag, Rải, Số hiệu, Cập nhật, Nhóm, Tìm, Lọc); Thuộc tính DVD Rebar trong bảng Properties.']];
function cmdNews177(C){ C.log('DVDCOGIMOI: ' + NEW177.map(x => x[0]).join(', ') + '.'); M177.last = { cmd: 'DVDCOGIMOI', n: NEW177.length }; if(M177.quiet) return;
  DVDCAD.dialog({ title: 'DVD Rebar — có gì mới (DVDCOGIMOI)', noCancel: true, ok: () => {}, html: '<div translate="no" style="max-width:640px">' + NEW177.map(([t, s]) => '<p style="margin:0 0 8px"><b>' + esc(t) + '</b> — ' + esc(s) + '</p>').join('') + '<p style="color:#9aa4b2;margin:0">Lệnh chưa có ở bản web: DVDCHUACOWEB. Hướng dẫn: dvdpm.net/dvdrebar/</p></div>' }); }
async function cmdUpdate177(C){
  try{ const s = await call('status'); let sw = null; try{ sw = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null; if(sw) await sw.update(); }catch(_){}
    const waiting = !!(sw && (sw.waiting || sw.installing));
    M177.last = { cmd: 'DVDBANMOI', waiting, lic: s.licenseText };
    C.log('DVDBANMOI: bản web nạp từ ' + (CORE.origin || '?') + ' (giao thức ' + CORE.proto + ', add-in ' + M177.ver + ') · ' + (waiting ? 'có bản mới đang chờ — tải lại trang để dùng.' : 'đang dùng bản mới nhất (bản web tự cập nhật khi tải trang).'));
    if(waiting && !M177.quiet) DVDCAD.dialog({ title: 'DVD Rebar — bản mới', html: '<div>Có bản DVD Rebar web mới. Lưu bản vẽ rồi tải lại trang để dùng bản mới?</div>', okText: 'Tải lại', ok: () => { try{ if(sw.waiting) sw.waiting.postMessage({ type: 'SKIP_WAITING' }); }catch(_){} location.reload(); } });
  }catch(err){ report(C, err, 'DVDBANMOI'); } }
// ---------- DVDDUANMAU: dự án mẫu — dầm, cột, móng cọc, móng đơn, cầu thang mặc định của lõi vẽ thành hàng từ một điểm (thép rời), rồi thống kê
const uniqueAll177 = p => { for(let i = 1; i < 10000; i++){ const n = p + i; if(!DB.members.some(r => String(r.name).toUpperCase() === n.toUpperCase())) return n; } return p + Date.now().toString(36); };   // tên không trùng mọi loại (DVDKIEMTRA › Trùng tên)
const SAMPLE177 = ['beam', 'column', 'pile_cap', 'isolated_footing', 'stair'];
async function cmdSample177(C){
  try{
    if(!(await coreV2())){ C.log('DVDDUANMAU: cần lõi DVD Rebar web giao thức 2.'); return; }
    const ks = await kinds(); const use = SAMPLE177.map(k => ks.find(x => x.kind === k)).filter(k => k && k.create && k.draw);
    const p = M177.quiet ? { pt: { x: 0, y: 0 } } : await A.getPoint('Điểm đặt dự án mẫu (góc trái dưới)'); if(!p || !p.pt) return;
    const tx = dataTx([]); let x = p.pt.x; const made = [];
    for(const k of use){ const m = await call('new', { kind: k.kind, name: uniqueAll177(k.prefix || 'CK') }); const rr = await call('render', { kind: k.kind, xml: m.xml, v: 3 });
      const d = rr.packet; if(check(d) || d.v !== 3) continue; const bb = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0]; const b0 = d.base && num(d.base.x) ? d.base : { x: 0, y: 0 };
      const r = { kind: k.kind, catalog: k.catalog, name: m.name, xml: m.xml, block: uniqueBlock(blockNameFor(k.kind, m.name), null), base: null, mod: new Date().toISOString() };
      placeLoose(r, d, { x: x - bb[0] + b0.x, y: p.pt.y - bb[1] + b0.y }, tx); DB.members.push(r); made.push(k.catalog + ' ' + r.name); x += (bb[2] - bb[0]) + 3000; }
    tx.end(); M177.last = { cmd: 'DVDDUANMAU', made };
    C.log('DVDDUANMAU: dự án mẫu ' + made.length + ' cấu kiện — ' + made.join(', ') + '. Tiếp: DVDSOHIEU › TatCa, DVDTHONGKE (bảng thống kê), DVDKIEMTRA, DVDMOHINH3D. U: bỏ dự án mẫu.');
  }catch(err){ report(C, err, 'DVDDUANMAU'); } }
DVDCAD.addCommand('DVDKIEMTRA', 'DVD Rebar: kiểm tra bản vẽ — số hiệu, cây thép, gối uốn, mác thép, móc đai kháng chấn, tag / bản thể hiện mất thanh, thông số cấu kiện, trùng tên (bảng Lỗi / Cảnh báo / Gợi ý)', C => cmdCheck177(C));
DVDCAD.addCommand('DVDVACHAM', 'DVD Rebar: va chạm thép (thép – thép, lớp bảo vệ, thép ra ngoài bê tông) trên mô hình 3D các cấu kiện — TatCa / Chon', C => cmdClash177(C));
DVDCAD.addCommand('DVDDONDULIEU', 'DVD Rebar: dọn dữ liệu thừa — tag / đường rải / nhãn đoạn mất thanh, bản thể hiện mất thanh gốc, thanh trỏ đường rải đã xoá', C => cmdCleanup177(C));
DVDCAD.addCommand('DVDMOHINH3D', 'DVD Rebar: mô hình 3D các cấu kiện của bản vẽ (bê tông + thép, xoay / phóng / nhấp thanh)', C => cmdModel3d177(C));
DVDCAD.addCommand('DVDXUATIFC', 'DVD Rebar: xuất IFC 2x3 (Revit, Tekla, BIM viewer) — cấu kiện của bản vẽ, kèm cốt thép (tùy chọn)', C => cmdIfc177(C));
DVDCAD.addCommand('DVDMATCAT', 'DVD Rebar: mặt cắt dầm — Tao / Doi / Xoa / TuDong trên mặt dọc dầm, vẽ lại tại chỗ', C => cmdSection177(C));
DVDCAD.addCommand('DVDCHEPDAM', 'DVD Rebar: chép dầm thành dầm mới (D1 → D2), sửa thép rồi chọn điểm vẽ', C => cmdCopyBeam177(C));
DVDCAD.addCommand('DVDQLCOT', 'DVD Rebar: quản lý cột của bản vẽ (chọn, sửa, vẽ mới)', C => cmdManager177(C, 'DVDQLCOT'));
DVDCAD.addCommand('DVDQLVACH', 'DVD Rebar: quản lý vách (vách lỗ mở, vách lõi, vách vát, tường vây)', C => cmdManager177(C, 'DVDQLVACH'));
DVDCAD.addCommand('DVDQLCKDB', 'DVD Rebar: quản lý cấu kiện đặc biệt (bể, tường chắn, sê nô, ô văng, tam cấp, thang đặc biệt)', C => cmdManager177(C, 'DVDQLCKDB'));
DVDCAD.addCommand('DVDRAIDAI', 'DVD Rebar: rải lại thép đai cột — sửa đai vùng nút / giữa từng tầng rồi vẽ lại cột tại chỗ', C => cmdStirrup177(C));
DVDCAD.addCommand('DVDTIMLENH', 'DVD Rebar: tìm lệnh — gõ tên không dấu (ve dam, thep san), lệnh tắt hoặc tên DVD…; ô trống: lệnh gần đây', C => cmdFindCmd177(C));
DVDCAD.addCommand('DVDKHOTHEP', 'DVD Rebar: thư viện thép — Φ, kg/m, diện tích, mác theo Φ, cây thép', C => cmdLibrary177(C));
DVDCAD.addCommand('DVDCOGIMOI', 'DVD Rebar: có gì mới ở bản web', C => cmdNews177(C));
DVDCAD.addCommand('DVDBANMOI', 'DVD Rebar: kiểm tra bản mới của DVD Rebar web (tải lại trang khi có)', C => cmdUpdate177(C));
DVDCAD.addCommand('DVDDUANMAU', 'DVD Rebar: dự án mẫu — vẽ dầm, cột, móng cọc, móng đơn, cầu thang mẫu rồi thống kê / kiểm tra / 3D', C => cmdSample177(C));
// ribbon: thêm nút của Đợt 177 M vào thẻ DVD Rebar (bọc ribbonDef — panel / menu như ribbon bản AutoCAD), bỏ mục đã có khỏi NOT_YET
const NOTYET_DONE177 = ['Mặt cắt', 'Chép dầm', 'Quản lý cột / vách', 'Rải thép đai', 'Quản lý cấu kiện đặc biệt', 'Kiểm tra bản vẽ', 'Va chạm thép', 'Dọn dữ liệu', 'Mô hình 3D', 'Xuất ETABS / IFC', 'Tìm lệnh', 'Lệnh gần đây', 'Thư viện thép', 'Có gì mới', 'Bản mới', 'Dự án mẫu'];
const NOTYET_LEFT177 = { 'Xuất ETABS / IFC': 'Xuất ETABS' };
function pruneNotYet177(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, i, a) => { if(i % 2) return acc; const t = s.trim(); const keep = NOTYET_LEFT177[t] || (NOTYET_DONE177.includes(t) ? null : t); if(keep) acc.push([keep, a[i + 1] || '']); return acc; }, []).map(([t, sep], i, a) => t + (i < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef176 = ribbonDef;
ribbonDef = function(){ const d = ribbonDef176(); const { big, sm, col, m } = RB; pruneNotYet177();
  try{
    const P = id => d.panels.find(p => p.id === id); const bigOf = (p, cmd) => p && p.items.find(x => x.t === 'big' && x.cmd === cmd);
    const add = (it, ...ms) => { if(it && Array.isArray(it.menu)) it.menu.push(null, ...ms); };
    const mem = P('dvdr-members');
    add(bigOf(mem, 'DVDVEDAM'), m('DVDMATCAT', 'Mặt cắt', 'Section', 'SECTION2D'), m('DVDCHEPDAM', 'Chép dầm', 'Copy beam', 'COPY'));
    add(bigOf(mem, 'DVDVECOT'), m('DVDQLCOT', 'Quản lý cột', 'Column manager', 'LIST'), m('DVDQLVACH', 'Quản lý vách', 'Wall manager', 'LIST'), m('DVDRAIDAI', 'Rải thép đai', 'Stirrup zones', 'ARRAYRECT'));
    add(bigOf(mem, 'DVDCKDB'), m('DVDQLCKDB', 'Quản lý cấu kiện đặc biệt', 'Special member manager', 'LIST'));
    // một nút lớn (ribbon không tràn ở 1366 px): Kiểm Tra ▾ — kiểm tra, va chạm, dọn dữ liệu, mô hình 3D, xuất IFC
    const ck = P('dvdr-check');
    if(ck) ck.items.unshift(big('DVDKIEMTRA', 'Kiểm\nTra', 'Check\nDrawing', 'AUDIT', [m('DVDKIEMTRA', 'Kiểm tra bản vẽ', 'Check drawing', 'AUDIT'), m('DVDVACHAM', 'Va chạm thép', 'Rebar clash', 'INTERFERE'),
      m('DVDDONDULIEU', 'Dọn dữ liệu', 'Clean up data', 'PURGE'), null, m('DVDMOHINH3D', 'Mô hình 3D', '3D model', '3DORBIT'), m('DVDXUATIFC', 'Xuất IFC (Revit, BIM)', 'Export IFC (Revit, BIM)', 'EXPORT')]));
    const sy = P('dvdr-system');
    add(bigOf(sy, 'DVDHUONGDAN'), m('DVDTIMLENH', 'Tìm lệnh / Lệnh gần đây', 'Find command / Recent', 'FIND'), m('DVDKHOTHEP', 'Thư viện thép', 'Rebar library', 'BLOCKLIB'),
      m('DVDCOGIMOI', 'Có gì mới', 'What\'s new', 'NOTE'), m('DVDBANMOI', 'Bản mới', 'Check for update', 'SYNC'), m('DVDDUANMAU', 'Dự án mẫu', 'Sample project', 'NEW'));
  }catch(err){ console.warn('dvdrebar ribbon 177', err); }
  return d; };
window.__dvdrebarM177 = { state: M177, find: cmdFindCmd177, prune: pruneNotYet177, origin: originOf177 };
// ---- hết Đợt 177 M
/* ---- Đợt 178 E (W4 lô tiếp, nhánh E): panel Dự Án — DVDVEMB (Mặt bằng kết cấu: Ve / CapNhat / TatCa), DVDMAUCK (Thư viện mẫu cấu kiện). Tên lệnh, lời nhắc, từ khoá
   như bản AutoCAD; logic ở lõi (RPC Web178E.cs → Pure\Core\W178E: bộ đọc / bộ vẽ mặt bằng, thông số, Group, mẫu có sẵn — cùng hàm DVD Rebar bản AutoCAD gọi).
   Mặt bằng: số liệu = cấu kiện của bản vẽ (cột / đài theo vị trí đã lưu, lõi theo PlanX / PlanY, dầm theo đường trên mặt bằng) + NOD FLOORS / GRID / LINTELS130 /
   PILECOORDS; mỗi mặt bằng một nhóm "DVDMB_…" (không chọn theo nhóm) mang XDATA DVDRebar TYPE STRUCTPLAN như AutoCAD (tầng, độ dời, thông số, PLANID) + mốc dời
   W178X / W178Y (khung lúc vẽ — CapNhat vẽ lại đúng chỗ mới khi đã MOVE; mặt bằng AutoCAD vẽ: mốc A1H… như LinkGroups). Mỗi lệnh một bước UNDO.
   Mẫu cấu kiện: mẫu có sẵn của lõi + "mẫu của bạn" lưu trong trình duyệt (localStorage, XML như %APPDATA%\DVDRebar\presets của AutoCAD), gói .dvdmau như AutoCAD. */
const E178 = { last: null, lastRes: null, dlg: null, tpl: null };
const PLAN_LS178E = 'dvdrebar:mauck';
const planGroups178E = () => { try{ return (DVDCAD.group ? DVDCAD.group.list() : []).filter(g => /^DVDMB_/i.test(String(g.name)) && (g.count || 0) > 0); }catch(_){ return []; } };
const planXd178E = name => { try{ const g = DVDCAD.group.get(name); const a = g && (g.xd || []).find(x => String(x[0]).toUpperCase() === RAPP.toUpperCase()); return a ? a[1] : null; }catch(_){ return null; } };
const xdKv178E = L => { const o = {}; for(let i = 0; L && i + 1 < L.length; i += 2) o[String(L[i][1])] = L[i + 1][1]; return o; };
/** số liệu gửi lõi: cấu kiện của bản vẽ + khoá NOD dùng chung (FLOORS, GRID, lanh tô, toạ độ cọc) */
function planInput178E(){
  const nod = {}; for(const k of ['FLOORS', 'GRID', 'LINTELS130', 'PILECOORDS']){ const x = nodXml177(k); if(x) nod[k] = x; }
  // đường vị trí 3D (XDATA DVDRebar TYPE POS3D — DVDVITRI3D của AutoCAD): cột / vách / móng / đài / lõi chưa có vị trí đã lưu đặt theo đường
  const marks = []; try{ for(const e of (DVDCAD.xdata.find ? DVDCAD.xdata.find(RAPP) : [])){ const L = DVDCAD.xdata.get(e, RAPP) || []; if(String(xdKv178E(L).TYPE || '').toUpperCase() !== 'POS3D') continue; const g = geomOf(e); if(g && g.pts && g.pts.length >= 2) marks.push({ xdata: L, pts: g.pts, closed: !!g.closed }); } }catch(_){}
  return { members: DB.members.filter(r => r && r.xml).map(r => ({ kind: r.kind, name: r.name, xml: r.xml })), nod, marks }; }
/** gộp mọi bước UNDO từ sau top0 thành một bước */
function mergeUndo178E(top0){
  try{ const steps = []; while(editUndoStack.length && editUndoStack[editUndoStack.length - 1] !== top0) steps.unshift(editUndoStack.pop());
    if(steps.length > 1) editUndoStack.push({ op: 'multi', steps }); else if(steps.length) editUndoStack.push(steps[0]); try{ updateUndoRedoBtns(); }catch(_){} }catch(_){} }
/** độ dời của mặt bằng từ lúc vẽ: mốc W178X / W178Y (DVDCAD vẽ) hoặc A1H… (AutoCAD vẽ, như LinkGroups.Moved) */
function planMoved178E(name, kv){
  const mem = DVDCAD.group.members(name);
  if(kv.W178X != null && kv.W178Y != null){ const b = bboxOf(mem); if(isFinite(b[0])) return [b[0] - +kv.W178X, b[1] - +kv.W178Y]; }
  const mv = [];
  for(let k = 1; k <= 3; k++){ const h = kv['A' + k + 'H']; if(!h) continue; let e = null; try{ e = DVDCAD.byHandle(String(h)); }catch(_){} if(!e || !mem.includes(e)) continue;
    const g = geomOf(e); if(!g || !g.pts || !g.pts.length) continue; mv.push([g.pts[0][0] - +kv['A' + k + 'X'], g.pts[0][1] - +kv['A' + k + 'Y']]); }
  if(!mv.length) return [0, 0];
  mv.sort((a, b) => mv.filter(q => Math.hypot(q[0] - b[0], q[1] - b[1]) < 1).length - mv.filter(q => Math.hypot(q[0] - a[0], q[1] - a[1]) < 1).length);
  return mv[0]; }
/** chèn các mặt bằng lõi trả về (thực thể + nhóm), xoá mặt bằng cũ; một bước UNDO */
function putPlans178E(plans, erase, label){
  const top0 = undoTop(), hm = new Map(), add = [], made = [];
  for(const pl of plans){ const d = { v: 3, standards: pl.standards || {}, ents: pl.add || [] }; ensureLayers(d); const ents = buildV3(d, 0, 0, hm).ents; made.push({ pl, ents }); add.push(...ents); }
  const del = []; for(const n of erase || []) for(const e of DVDCAD.group.members(n)) del.push(...partsOf(e));
  mine(add);
  A.commit({ add, del }, label);
  for(const n of erase || []) try{ DVDCAD.group.remove(n); }catch(_){}
  for(const { pl, ents } of made){ if(!ents.length) continue; const b = bboxOf(ents);
    const xd = xdList(pl.xdata).concat([[1000, 'W178X'], [1040, b[0]], [1000, 'W178Y'], [1040, b[1]]]);
    DVDCAD.group.add(pl.group, ents, { desc: pl.desc, selectable: false, xdata: { [RAPP]: xd } }); }
  mergeUndo178E(top0);
  return made; }
function planUnplaced178E(C, list){ const L = [...new Set(list || [])]; if(!L.length) return;
  C.log('Cấu kiện có số liệu nhưng chưa có vị trí trên mặt bằng (không vẽ): ' + L.length); for(const u of L.slice(0, 30)) C.log('  - ' + u); if(L.length > 30) C.log('  … và ' + (L.length - 30) + ' cấu kiện khác.'); }
async function cmdPlan178E(C){
  try{
    if(!(await need177(C, 'planInit', 'DVDVEMB'))) return;
    const have = planGroups178E();
    const r = await A.getKw('Mặt bằng kết cấu' + (have.length ? ' (' + have.length + ' mặt bằng đã vẽ)' : ''), { kw: [{ k: 'VE', t: 'Ve' }, { k: 'DUNGNHANH', t: 'DungNhanh' }, { k: 'CAPNHAT', t: 'CapNhat' }, { k: 'TATCA', t: 'TatCa' }], def: 'Ve' });
    if(!r) return; const kw = kwOf177(r) || 'VE';
    if(kw === 'DUNGNHANH'){ C.log('DVDVEMB › DungNhanh (dựng nhanh mặt bằng trên lưới trục) chưa có trên bản web — dùng bản AutoCAD, hoặc vẽ cấu kiện rồi đặt vị trí (cột / đài: vị trí đã lưu, dầm theo đường) rồi DVDVEMB › Ve.'); return; }
    if(kw === 'CAPNHAT' || kw === 'TATCA'){
      let gs = have.map(g => g.name);
      if(kw === 'CAPNHAT'){ const s = await A.getSel('Chọn mặt bằng kết cấu cần cập nhật (một đối tượng bất kỳ của mỗi mặt bằng):'); const sel = (s && s.sel) || []; const names = new Set();
        for(const e of sel) for(const n of e.agrp || []) if(/^DVDMB_/i.test(String(n))) names.add(String(n)); gs = gs.filter(n => names.has(n)); }
      if(!gs.length){ C.log(kw === 'TATCA' ? 'Bản vẽ chưa có mặt bằng kết cấu nào do DVDVEMB vẽ.' : 'Không có mặt bằng kết cấu (DVDVEMB) nào trong các đối tượng đã chọn.'); return; }
      const req = gs.map(n => { const xd = planXd178E(n) || []; return { name: n, xdata: xd, moved: planMoved178E(n, xdKv178E(xd)) }; });
      const x = await call('planRedraw', Object.assign(planInput178E(), { plans: req }), 60000);
      if(x.plans && x.plans.length) putPlans178E(x.plans, x.plans.map(p => p.old), 'DVDVEMB › ' + (kw === 'TATCA' ? 'TatCa' : 'CapNhat') + ': cập nhật mặt bằng kết cấu');
      E178.lastRes = { cmd: 'DVDVEMB', kw, res: x };
      for(const l of x.lines || []) C.log(l); planUnplaced178E(C, x.unplaced); return; }
    // Ve: hộp thông số có hình xem trước → điểm đặt (Enter: tự đặt cạnh bản vẽ) → vẽ
    const init = await call('planInit', Object.assign(planInput178E(), E178.last ? { last: E178.last } : {}));
    for(const n of init.notes || []) C.log('  ! ' + n);
    if(!init.withItems.length){ C.log('Bản vẽ chưa có cấu kiện nào có vị trí trên mặt bằng — đặt vị trí cột / đài (bảng Thuộc tính), dầm theo đường trên mặt bằng, hoặc mở bản vẽ AutoCAD đã có mặt bằng; DungNhanh (dựng nhanh trên lưới trục) có ở bản AutoCAD.');
      planUnplaced178E(C, init.unplaced); return; }
    const p = await planDialog178E(init); if(!p) return; E178.last = p;
    const q = await A.getPoint('Điểm đặt mặt bằng (góc dưới trái) <TuDong — cạnh bản vẽ>');
    if(!q) return;
    let at; if(q.pt) at = [q.pt.x, q.pt.y]; else { const b = bboxOf(ME()); at = isFinite(b[2]) ? [b[2] + 10000, b[1]] : [0, 0]; }
    const x = await call('planDraw', Object.assign(planInput178E(), { params: p, at }), 60000);
    putPlans178E(x.plans || [], [], 'DVDVEMB: mặt bằng kết cấu');
    E178.lastRes = { cmd: 'DVDVEMB', kw, res: x, at };
    if((x.unknown || []).length) C.log('Không có tầng: ' + x.unknown.join(', ') + '.');
    for(const l of x.lines || []) C.log(l); planUnplaced178E(C, x.unplaced);
    C.log('Số liệu đổi (thêm / sửa / dời cấu kiện): DVDVEMB › CapNhat hoặc TatCa vẽ lại mặt bằng tại chỗ.');
  }catch(err){ report(C, err, 'DVDVEMB'); } }
/** hộp "Mặt bằng kết cấu" (thông số như StructuralPlanParams bản AutoCAD) + hình xem trước của lõi */
function planDialog178E(init){
  return new Promise(resolve => {
    const st = { p: Object.assign({}, init.params), seq: 0, t: null, err: null }; let root = null, done = false;
    const finish = v => { if(done) return; done = true; clearTimeout(st.t); resolve(v); };
    const ch = init.choices || {};
    const F = [['1. Tầng, tỉ lệ', [['Floors', 'Tầng vẽ', 'f', 'Chọn một tầng, "' + (ch.all || 'Tất cả') + '", hoặc gõ nhiều tầng cách nhau dấu phẩy (ví dụ Móng, Tầng 2, Mái) — các mặt bằng đặt cạnh nhau sang phải.'], ['Scale', 'Tỉ lệ (1/x)', 'sc', 'Cỡ chữ, vòng tên trục, kích thước, bảng thống kê theo tỉ lệ này.']]],
      ['2. Cấu kiện', [['Grid', 'Lưới trục', 'b'], ['GridDims', 'Kích thước trục', 'b'], ['Columns', 'Cột', 'b'], ['Walls', 'Vách', 'b'], ['Beams', 'Dầm', 'b'], ['Slabs', 'Ô sàn, lỗ mở', 'b'], ['Foundations', 'Móng, đài, giằng móng', 'b'], ['Stairs', 'Cầu thang', 'b'], ['Others', 'Cấu kiện bất kỳ khác', 'b']]],
      ['3. Thể hiện', [['Fill', 'Cột, vách', 's:fill', 'Tô đặc hoặc hatch + đường bao (đọc lại được bằng Quét mặt bằng).'], ['BeamHidden', 'Dầm dưới sàn nét đứt', 'b'], ['BeamLabel', 'Nhãn dầm', 's:label'], ['SetOut', 'Kích thước định vị', 's:setout'], ['LevelMarks', 'Ký hiệu cao độ sàn', 'b'], ['Table', 'Bảng thống kê cấu kiện', 'b']]]];
    const opt = (L, v) => (L || []).map(o => '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>').join('');
    const ctl = (k, ty) => ty === 'b' ? '<input type="checkbox" data-g="' + k + '"' + (st.p[k] ? ' checked' : '') + '>'
      : ty === 'f' ? '<input type="text" list="dvdr-fl178" data-g="' + k + '" value="' + esc(st.p[k]) + '" spellcheck="false"><datalist id="dvdr-fl178">' + [ch.all || 'Tất cả'].concat(init.withItems).map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>'
      : ty === 'sc' ? '<input type="text" list="dvdr-sc178" data-g="' + k + '" value="' + esc(st.p[k]) + '"><datalist id="dvdr-sc178">' + (ch.scales || []).map(n => '<option value="' + n + '">').join('') + '</datalist>'
      : '<select data-g="' + k + '">' + opt(ch[ty.slice(2)], st.p[k]) + '</select>';
    const form = () => F.map(([g, L]) => '<div class="card"><h4><span>' + esc(g) + '</span></h4>' + L.map(([k, lab, ty, tip]) => '<div class="row" title="' + esc(tip || lab) + '"><label>' + esc(lab) + '</label>' + ctl(k, ty) + '<span></span></div>').join('') + '</div>').join('');
    const preview = () => { clearTimeout(st.t); st.t = setTimeout(async () => { const seq = ++st.seq; const box = root && root.querySelector('.pvb'); if(!box) return;
      try{ const r = await call('planPreview', Object.assign(planInput178E(), { params: st.p }), 60000); if(seq !== st.seq || !root) return; st.err = r.error || null;
        root.querySelector('.val').textContent = st.err ? '⚠ ' + st.err : ((r.unknown || []).length ? '⚠ Không có tầng: ' + r.unknown.join(', ') : '');
        if(r.svg) box.innerHTML = r.svg; else box.textContent = st.err || ''; }
      catch(err){ if(seq === st.seq && box) box.textContent = err.code === 'cancel' ? '' : 'Xem trước lỗi: ' + err.message; } }, 250); };
    const un = (init.unplaced || []).length;
    const html = CSS + '<div class="dvdr-pd"><div class="fm" translate="no"><div class="val"></div>' + form() + '</div><div class="pv"><div class="pvb" translate="no">Đang vẽ xem trước…</div><div style="color:#9aa4b2;font-size:11px;white-space:normal">Vẽ mặt bằng kết cấu / định vị từ số liệu đã có: lưới trục, cột, vách, dầm "D1 (220x500)", móng, đài cọc; kích thước định vị, bảng thống kê cấu kiện. Nhiều tầng: ghi tên cách nhau dấu phẩy.' + (un ? ' ' + un + ' cấu kiện chưa có vị trí trên mặt bằng (liệt kê ở dòng lệnh).' : '') + '</div></div></div>';
    const d = A.dialog({ title: 'Mặt bằng kết cấu', wide: true, html, okText: 'Vẽ', help: false,
      ok: () => { if(st.err){ if(root) root.querySelector('.val').textContent = '⚠ ' + st.err; return false; } if(d) d.close(); finish(Object.assign({}, st.p)); return false; },
      cancel: () => finish(null),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        r.addEventListener('change', ev => { const t = ev.target, k = t.dataset && t.dataset.g; if(!k) return; st.p[k] = t.type === 'checkbox' ? t.checked : (k === 'Scale' ? (parseFloat(String(t.value).replace(/^.*[\/:]\s*/, '').replace(',', '.')) || 100) : t.value); preview(); });
        preview(); } });
    E178.dlg = { st, set: (k, v) => { st.p[k] = v; const el = root && root.querySelector('[data-g="' + k + '"]'); if(el){ if(el.type === 'checkbox') el.checked = !!v; else el.value = v; } preview(); }, ok: () => { if(d) d.close(); finish(Object.assign({}, st.p)); } };
  });
}

// ---------- DVDMAUCK: thư viện mẫu cấu kiện (mẫu có sẵn của lõi + mẫu của bạn trong trình duyệt)
const tplUser178E = () => { try{ const v = JSON.parse(localStorage.getItem(PLAN_LS178E) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.store && x.name && x.xml) : []; }catch(_){ return []; } };
const tplPut178E = L => { try{ localStorage.setItem(PLAN_LS178E, JSON.stringify(L)); return true; }catch(_){ return false; } };
const TPL_KINDS178E = ['column', 'beam', 'pile_cap', 'isolated_footing', 'strip_footing'];
/** thêm mẫu vào danh sách cấu kiện của bản vẽ (tên kế tiếp; cột theo bảng tầng) — một bước UNDO */
async function tplAdd178E(C, it, catOf){
  let x; try{ x = await call('tplAdd', Object.assign(planInput178E(), { store: it.store, name: it.name, xml: it.xml })); }
  catch(err){ if(err && err.code === 'free'){ C.log(err.message); return null; } throw err; }
  const tx = dataTx(), stamp = new Date().toISOString();
  for(const c of x.changed || []){ const r = findRec(c.kind, c.name); if(r){ r.xml = c.xml; r.mod = stamp; } }
  const r = { kind: x.kind, catalog: catOf[x.kind] || it.kind, name: x.name, xml: x.xml, block: uniqueBlock(blockNameFor(x.kind, x.name), null), base: null, mod: stamp };
  DB.members.push(r); tx.end();
  C.log(x.message); for(const n of x.notes || []) C.log('  ! ' + n);
  return x; }
function download178E(name, text){ try{ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/xml' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0); return true; }catch(_){ return false; } }
async function cmdTemplates178E(C){
  try{
    if(!(await need177(C, 'tplList', 'DVDMAUCK'))) return;
    const st = { list: null, kinds: [], kind: '', q: '', mine: false, sel: new Set(), status: '' };
    const catOf = {};
    const load = async () => { const r = await call('tplList', { user: tplUser178E() }); st.list = r.items || []; st.kinds = r.kinds || []; for(const k of st.kinds) catOf[k.member] = k.kind; };
    await load();
    let root = null;
    const vis = () => st.list.filter(t => (!st.kind || t.kind === st.kind) && (!st.mine || !t.builtIn) && (!st.q || (t.name + ' ' + t.note).toLowerCase().includes(st.q.toLowerCase())));
    const paint = () => { if(!root) return; const rows = vis(); let h = '', last = null;
      for(const t of rows){ if(t.kind !== last){ last = t.kind; h += '<tr class="gh"><td colspan="3">' + esc(t.kind) + ' (' + st.list.filter(x => x.kind === t.kind).length + ')</td></tr>'; }
        h += '<tr data-id="' + esc(t.id) + '" class="' + (st.sel.has(t.id) ? 'cur' : '') + '"><td>' + esc(t.name) + '</td><td>' + (t.builtIn ? 'có sẵn' : 'của bạn') + '</td><td style="white-space:normal">' + esc(t.note) + '</td></tr>'; }
      root.querySelector('tbody').innerHTML = h; root.querySelector('.st').textContent = st.status || (st.list.length + ' mẫu, ' + st.list.filter(t => !t.builtIn).length + ' mẫu của bạn.'); };
    const selected = () => st.list.filter(t => st.sel.has(t.id));
    const addSel = async () => { const L = selected(); if(!L.length){ st.status = 'Chọn mẫu cần thêm.'; paint(); return; } const msgs = [];
      for(const t of L){ try{ const x = await tplAdd178E(C, t, catOf); if(x) msgs.push(x.message); }catch(err){ msgs.push(t.name + ': ' + (err.message || err)); C.log(t.name + ': ' + (err.message || err)); } }
      E178.tpl = { op: 'add', msgs }; st.status = msgs.length === 1 ? msgs[0] : 'Đã xử lý ' + msgs.length + ' mẫu — xem dòng lệnh.'; paint(); };
    const delSel = async () => { const L = selected().filter(t => !t.builtIn); if(!L.length){ st.status = 'Chọn mẫu của bạn cần xóa (mẫu có sẵn không xóa được).'; paint(); return; }
      const yes = E178.autoYes || await new Promise(done => A.dialog({ title: 'Xóa mẫu', okText: 'Xóa', help: false, html: '<div translate="no">Xóa ' + L.length + ' mẫu: ' + esc(L.slice(0, 5).map(t => t.name).join(', ')) + (L.length > 5 ? '…' : '') + '?</div>', ok: () => done(true), cancel: () => done(false) }));
      if(!yes) return;
      tplPut178E(tplUser178E().filter(u => !L.some(t => t.store === u.store && t.name === u.name))); st.sel.clear(); await load(); paint(); };
    const saveFrom = async () => { const mem = DB.members.filter(r => TPL_KINDS178E.includes(r.kind) && r.xml);
      if(!mem.length){ st.status = 'Bản vẽ chưa có cột / dầm / móng cọc / móng đơn / móng băng để lưu làm mẫu.'; paint(); return; }
      const v = await new Promise(done => A.dialog({ title: 'Lưu cấu kiện làm mẫu', okText: 'Lưu', help: false,
        html: '<div translate="no"><div class="row"><label>Cấu kiện</label><select data-m>' + mem.map((r, i) => '<option value="' + i + '">' + esc((catOf[r.kind] || r.kind) + ' ' + r.name) + '</option>').join('') + '</select></div><div class="row"><label>Tên mẫu</label><input type="text" data-n value="' + esc(mem[0].name) + '"></div></div>',
        ok: r => done({ m: mem[+r.querySelector('[data-m]').value], n: r.querySelector('[data-n]').value }), cancel: () => done(null),
        onOpen: r => { const s = r.querySelector('[data-m]'), n = r.querySelector('[data-n]'); s.onchange = () => { n.value = mem[+s.value].name; }; } }));
      if(!v) return;
      const x = await call('tplSave', { kind: v.m.kind, name: v.m.name, xml: v.m.xml, as: v.n });
      const L = tplUser178E().filter(u => !(u.store === x.store && u.name === x.name)); L.push({ store: x.store, name: x.name, xml: x.xml });
      if(!tplPut178E(L)){ st.status = 'Không ghi được kho mẫu của trình duyệt.'; paint(); return; }
      C.log(x.message); E178.tpl = { op: 'save', res: x }; st.status = x.message; await load(); paint(); };
    const exportPack = async () => { const mineSel = selected().filter(t => !t.builtIn); const L = (mineSel.length ? mineSel : st.list.filter(t => !t.builtIn)).map(t => ({ store: t.store, name: t.name, xml: t.xml }));
      if(!L.length){ st.status = 'Chưa có mẫu của bạn để xuất.'; paint(); return; }
      const x = await call('tplPack', { items: L }); E178.tpl = { op: 'pack', xml: x.xml, count: x.count };
      st.status = download178E('MauCauKien.dvdmau', x.xml) ? 'Đã xuất ' + x.count + ' mẫu ra MauCauKien.dvdmau.' : 'Không tải được tệp.'; paint(); };
    const importPack = async (text, overwrite) => { const x = await call('tplUnpack', { xml: text }); const L = tplUser178E(); let added = 0;
      for(const it of x.items || []){ let name = it.name; if(!overwrite) for(let k = 2; L.some(u => u.store === it.store && u.name === name); k++) name = it.name + ' (' + k + ')';
        const i = L.findIndex(u => u.store === it.store && u.name === name); if(i >= 0) L.splice(i, 1); L.push({ store: it.store, name, xml: it.xml }); added++; }
      tplPut178E(L); E178.tpl = { op: 'unpack', added, skipped: x.skipped };
      st.status = 'Đã nhập ' + added + ' mẫu' + (x.skipped ? ', bỏ ' + x.skipped + ' mục không đọc được.' : '.'); await load(); paint(); };
    E178.tplApi = { st, addSel, delSel, saveFrom, exportPack, importPack, select: ids => { st.sel = new Set(ids); paint(); }, reload: async () => { await load(); paint(); } };
    const css = '<style>.dvdr-tp table{border-collapse:collapse;width:100%;font-size:12px}.dvdr-tp td{border-bottom:1px solid #3a4658;padding:2px 6px;vertical-align:top;cursor:default}.dvdr-tp tr.gh td{background:#26303d;font-weight:600}'
      + '.dvdr-tp tr.cur td{background:rgba(47,111,176,.35)}.dvdr-tp .bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}.dvdr-tp .box{max-height:calc(100vh - 300px);overflow:auto}.dvdr-tp .st{font-size:11px;color:#9aa4b2;margin-top:6px;white-space:normal}</style>';
    const html = css + '<div class="dvdr-tp" translate="no"><div style="color:#9aa4b2;font-size:11px;margin-bottom:6px">Mẫu cột, dầm, móng cọc, móng đơn, móng băng, cấu kiện bất kỳ — có sẵn và của bạn (lưu trong trình duyệt). Nhấp đúp: thêm vào bản vẽ.</div>'
      + '<div class="bar"><span>Loại:</span><select data-k><option value="">Tất cả loại</option>' + st.kinds.map(k => '<option>' + esc(k.kind) + '</option>').join('') + '</select><span>Tìm:</span><input type="text" data-q style="width:160px"><label><input type="checkbox" data-mine> Chỉ mẫu của bạn</label></div>'
      + '<div class="box"><table><thead><tr><th style="text-align:left">Tên mẫu</th><th style="text-align:left">Nguồn</th><th style="text-align:left">Mô tả</th></tr></thead><tbody></tbody></table></div>'
      + '<div class="bar" style="margin-top:6px"><button type="button" data-a="add" title="Thêm bản sao của mẫu đang chọn vào danh sách cấu kiện của bản vẽ (tên kế tiếp) — cũng: nhấp đúp">Thêm vào bản vẽ</button><button type="button" data-a="del" title="Xóa các mẫu của bạn đang chọn (mẫu có sẵn không xóa được)">Xóa mẫu</button>'
      + '<button type="button" data-a="save" title="Lưu một cấu kiện của bản vẽ làm mẫu của bạn (bỏ vị trí, liên kết bản vẽ)">Lưu cấu kiện làm mẫu…</button><button type="button" data-a="exp" title="Ghi các mẫu của bạn (đang chọn, hoặc tất cả) vào tệp .dvdmau để dùng ở máy / dự án khác">Xuất gói…</button>'
      + '<button type="button" data-a="imp" title="Đọc tệp .dvdmau, thêm các mẫu vào thư viện của bạn">Nhập gói…</button><label title="Mẫu trùng tên với mẫu của bạn: ghi đè (bỏ chọn: giữ cả hai, thêm số vào tên mẫu mới)"><input type="checkbox" data-ow> ghi đè khi nhập</label><input type="file" data-file accept=".dvdmau,.xml" style="display:none"></div><div class="st"></div></div>';
    await new Promise(done => { const d = A.dialog({ title: 'Thư viện mẫu cấu kiện', html, wide: true, okText: 'Đóng', noCancel: true, help: false, ok: () => done(), cancel: () => done(),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1000px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        const wrap = f => () => { f().catch(err => { st.status = err.message || String(err); paint(); }); };
        r.querySelector('[data-k]').onchange = ev => { st.kind = ev.target.value; paint(); }; r.querySelector('[data-q]').oninput = ev => { st.q = ev.target.value; paint(); }; r.querySelector('[data-mine]').onchange = ev => { st.mine = ev.target.checked; paint(); };
        r.querySelector('tbody').addEventListener('click', ev => { const tr = ev.target.closest('tr[data-id]'); if(!tr) return; const id = tr.dataset.id; if(ev.ctrlKey || ev.shiftKey){ if(st.sel.has(id)) st.sel.delete(id); else st.sel.add(id); } else st.sel = new Set([id]); st.status = ''; paint(); });
        r.querySelector('tbody').addEventListener('dblclick', ev => { const tr = ev.target.closest('tr[data-id]'); if(!tr) return; st.sel = new Set([tr.dataset.id]); wrap(addSel)(); });
        const act = { add: addSel, del: delSel, save: saveFrom, exp: exportPack, imp: async () => r.querySelector('[data-file]').click() };
        r.querySelectorAll('[data-a]').forEach(b => { b.onclick = wrap(act[b.dataset.a]); });
        r.querySelector('[data-file]').onchange = ev => { const f = ev.target.files && ev.target.files[0]; if(!f) return; const ow = r.querySelector('[data-ow]').checked; f.text().then(t => importPack(t, ow)).catch(err => { st.status = 'Không đọc được gói mẫu: ' + (err.message || err); paint(); }); ev.target.value = ''; };
        paint(); E178.tplDlg = d; } }); });
    E178.tplApi = null;
  }catch(err){ report(C, err, 'DVDMAUCK'); } }
DVDCAD.addCommand('DVDVEMB', 'DVD Rebar: mặt bằng kết cấu — Ve (một / nhiều tầng từ số liệu đã có: lưới trục, cột, vách, dầm, móng; kích thước định vị, bảng thống kê) / CapNhat / TatCa (vẽ lại tại chỗ)', C => cmdPlan178E(C));
DVDCAD.addCommand('DVDMAUCK', 'DVD Rebar: thư viện mẫu cấu kiện — cột, dầm, móng cọc, móng đơn, móng băng (có sẵn và của bạn); thêm vào bản vẽ, lưu cấu kiện làm mẫu, xuất / nhập gói .dvdmau', C => cmdTemplates178E(C));
for(const c of ['DVDVEMB', 'DVDMAUCK']) MYCMDS.add(c);
// ribbon: Studio ▾ (Dự Án) thêm Mặt bằng kết cấu, Mẫu cấu kiện như split Studio của ribbon bản AutoCAD; bỏ hai mục khỏi NOT_YET
const NOTYET_DONE178E = ['Mặt bằng kết cấu', 'Mẫu cấu kiện'];
function pruneNotYet178E(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, i, a) => { if(i % 2) return acc; const t = s.trim(); if(!NOTYET_DONE178E.includes(t)) acc.push([t, a[i + 1] || '']); return acc; }, []).map(([t, sep], i, a) => t + (i < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef178E = ribbonDef;
ribbonDef = function(){ const d = ribbonDef178E(); const { m } = RB; pruneNotYet178E();
  try{ const pj = d.panels.find(p => p.id === 'dvdr-project'); const st = pj && pj.items.find(x => x.t === 'big' && x.cmd === 'DVDREBAR');
    if(st && Array.isArray(st.menu)) st.menu.push(m('DVDVEMB', 'Mặt bằng kết cấu', 'Structural plan', 'REGION'), m('DVDMAUCK', 'Mẫu cấu kiện', 'Member templates', 'BLOCKLIB')); }
  catch(err){ console.warn('dvdrebar ribbon 178E', err); }
  return d; };
window.__dvdrebar178E = { state: E178, bbox: bboxOf, input: planInput178E, groups: planGroups178E, moved: planMoved178E, user: tplUser178E };
// ---- hết Đợt 178 E

/* ---- Đợt 178 Q (W4 lô tiếp, nhánh Q): panel Dự Án › Lấy Dữ Liệu ▾ — DVDETABS (Nhập ETABS .e2k), DVDNHAPIFC (Nhập IFC). Tên lệnh, lời nhắc như bản AutoCAD; logic ở lõi
   (RPC Web178Q.cs → Pure\Core\W178Q: EtabsImport.Build / ApplyData, IfcImport155.BuildCore, Import178 — cùng hàm DVD Rebar bản AutoCAD gọi). Ghi như AutoCAD: NOD "DVDRebar"
   FLOORS / GRID (XML như DwgStore), cấu kiện cột / dầm / móng đơn (dữ liệu bản vẽ — NOD COLUMNS / BEAMS / FOOTINGS khi lưu), lưới trục (XDATA DVDGRID), đường vị trí 3D
   (XDATA POS3D + chữ FREEPART), ô sàn (XDATA SLAB + nhãn SLABLABEL), lỗ sàn, vách (XDATA FREEMEMBER) — mỗi tầng một lớp DVD_E_<tầng>. Một lệnh một bước UNDO. */
const Q178 = { last: null, quiet: false, nextFile: null, opts: null };   // quiet / nextFile / opts: bài e2e (không mở hộp chọn tệp / chọn phần)
const CMDS178Q = ['DVDETABS', 'DVDNHAPIFC'];
for(const c of CMDS178Q) MYCMDS.add(c);
const memList178Q = kind => DB.members.filter(r => r.kind === kind).map(r => ({ name: r.name, xml: r.xml }));
/** dữ liệu có sẵn của bản vẽ cho kế hoạch nhập (bỏ trùng, đổi tên): NOD, cấu kiện, đường vị trí 3D (POS3D), ô sàn (SLAB), vách cấu kiện bất kỳ (FREEMEMBER Vách) */
function existing178Q(){
  const markers = [], slabs = [], walls = [];
  for(const e of ME()){ if(!e || e.grp) continue; const t = rtype(e); if(!t) continue;
    if(t === 'POS3D' && (e.type === 'LINE' || e.type === 'POLYLINE')){ const g = geomOf(e), k = rkv(e); if(g && g.pts) markers.push({ kind: String(k.KIND || ''), name: String(k.NAME || ''), rev: !!(+k.REV || 0), pts: g.pts, closed: !!g.closed }); }
    else if(t === 'SLAB' && e.type === 'POLYLINE'){ const g = geomOf(e), k = rkv(e); if(g && g.pts) slabs.push(Object.assign({ pts: g.pts }, k.TOC != null && k.TOC !== '' && isFinite(+k.TOC) ? { toc: +k.TOC } : {})); }
    else if(t === 'FREEMEMBER' && e.type === 'LINE' && String(rkv(e).KIND || '') === 'Vách') walls.push({ a: [e.x1, e.y1], b: [e.x2, e.y2] }); }
  return { floors: nodXml177('FLOORS'), grid: nodXml177('GRID'), columns: memList178Q('column'), beams: memList178Q('beam'), isolated: memList178Q('isolated_footing'),
    strips: memList178Q('strip_footing').map(x => x.name), markers, slabs, walls }; }
/** hộp chọn tệp (như OpenFileDialog của bản AutoCAD) → { name, text } */
function pickFile178Q(title, accept, hint){
  if(Q178.nextFile){ const f = Q178.nextFile; Q178.nextFile = null; return Promise.resolve(f); }
  return new Promise(resolve => { let file = null, done = false; const fin = v => { if(!done){ done = true; resolve(v); } };
    const d = A.dialog({ title, okText: 'Mở', help: false,
      html: '<div translate="no" style="min-width:min(520px,calc(100vw - 60px))"><input type="file" data-f accept="' + esc(accept) + '" style="width:100%"><div class="st" style="color:#9aa4b2;font-size:11px;margin-top:6px;white-space:normal">' + esc(hint) + '</div></div>',
      ok: () => { if(!file) return false; file.text().then(text => { if(d) d.close(); fin({ name: file.name, text }); }).catch(err => { DVDCAD.log('DVD Rebar: không đọc được tệp ' + file.name + ' — ' + (err.message || err)); if(d) d.close(); fin(null); }); return false; },
      cancel: () => fin(null),
      onOpen: r => { const inp = r.querySelector('[data-f]'); inp.onchange = () => { file = inp.files && inp.files[0] || null; }; } }); }); }
/** hộp chọn phần ghi vào bản vẽ (DVDETABS: như Dialogs.PickMany — chọn hết; DVDNHAPIFC: như hộp xem trước — chọn sẵn theo dữ liệu có sẵn) → { KEY: bool } */
function partsDialog178Q(title, plan){
  const def = {}; for(const p of plan.parts) def[p.key] = !!p.on;
  if(Q178.quiet) return Promise.resolve(Object.assign(def, Q178.opts || {}));
  return new Promise(resolve => { let done = false; const fin = v => { if(!done){ done = true; resolve(v); } };
    const html = '<div class="dvdr-tk" translate="no" style="max-width:820px">' + (plan.summary && plan.summary.length ? '<div style="margin-bottom:8px;white-space:normal">' + plan.summary.map(esc).join('<br>') + '</div>' : '')
      + plan.parts.map(p => '<label style="display:flex;gap:6px;align-items:flex-start;margin:3px 0;white-space:normal"><input type="checkbox" data-k="' + esc(p.key) + '"' + (p.on ? ' checked' : '') + '><span>' + esc(p.text) + '</span></label>').join('')
      + (plan.notes && plan.notes.length ? '<div style="margin-top:8px;color:#9aa4b2;font-size:11px;white-space:normal;max-height:160px;overflow:auto">' + plan.notes.map(esc).join('<br>') + '</div>' : '') + '</div>';
    A.dialog({ title, html, okText: 'Nhập', help: false, wide: true,
      ok: root => { const o = {}; root.querySelectorAll('input[data-k]').forEach(b => { o[b.dataset.k] = b.checked; }); fin(o); },
      cancel: () => fin(null) }); }); }
/** DVDETABS / DVDNHAPIFC: tệp → điểm đặt gốc → kế hoạch (lõi) → chọn phần → ghi (lõi: dữ liệu + hình) trong một bước UNDO */
async function cmdImport178Q(C, fmt){
  const ifc = fmt === 'ifc', cmd = ifc ? 'DVDNHAPIFC' : 'DVDETABS', src = ifc ? 'IFC' : 'ETABS';
  try{
    if(!(await need177(C, 'importPlan178', cmd))) return;
    const f = await pickFile178Q(ifc ? 'Nhập mô hình IFC' : 'Nhập mô hình ETABS (.e2k)', ifc ? '.ifc' : '.e2k,.$et',
      ifc ? 'IFC2x3 / IFC4 dạng STEP (.ifc) — xuất từ Revit, Tekla, DVDXUATIFC. Tệp .ifcXML / .ifcZIP chưa đọc được.' : 'Tệp văn bản ETABS (.e2k / .$et): File › Export › ETABS .e2k Text File.');
    if(!f){ C.log('*Huỷ*'); return; }
    const q = await A.getPoint('Điểm đặt gốc tọa độ (0, 0) của ' + src + ' <0,0>'); if(!q){ C.log('*Huỷ*'); return; }
    const base = { format: ifc ? 'ifc' : 'e2k', text: f.text, name: f.name, at: q.pt ? [q.pt.x, q.pt.y] : [0, 0], existing: existing178Q() };
    let plan; try{ plan = await call('importPlan178', base, 180000); }catch(err){ if(err && err.code === 'invalid'){ C.log(err.message); return; } throw err; }
    for(const n of plan.notes || []) C.log('  ' + n);
    if(!ifc) for(const p of plan.parts) C.log('  ' + p.text);
    else for(const l of plan.summary || []) C.log('  ' + l);
    const opts = await partsDialog178Q(ifc ? 'Nhập IFC — ' + f.name : 'Nhập ETABS — ' + f.name + ': chọn phần ghi vào bản vẽ', plan);
    if(!opts){ C.log('*Huỷ*'); return; }
    const x = await call('importApply178', Object.assign({ options: opts }, base), 300000);
    const ks = await kinds(), catOf = k => { const r = ks.find(z => z.kind === k); return r ? r.catalog : k; };
    const tx = dataTx(), stamp = new Date().toISOString(); let nNew = 0, nMod = 0;
    for(const m of x.members || []){ const r = findRec(m.kind, m.name);
      if(r){ if(r.xml !== m.xml){ r.xml = m.xml; r.mod = stamp; nMod++; } }
      else { DB.members.push({ kind: m.kind, catalog: catOf(m.kind), name: m.name, xml: m.xml, block: uniqueBlock(blockNameFor(m.kind, m.name), null), base: null, mod: stamp }); nNew++; } }
    const old = x.drawGrid ? gridObjs177() : [];
    const o = applyRes({ add: x.add, standards: x.standards, erase: old.map(ensureH) }, cmd + ': nhập ' + src);
    if(x.floorsXml) nodSet177(tx, 'FLOORS', x.floorsXml);
    if(x.gridXml) nodSet177(tx, 'GRID', x.gridXml);
    tx.end();
    Q178.last = { cmd, res: x, applied: o, members: { add: nNew, mod: nMod } };
    for(const l of x.lines || []) C.log(l);
    C.log(ifc ? 'Xem: DVDQUANLY (Trung tâm cấu kiện), DVDMOHINH3D (mô hình 3D), DVDQLCOT; vẽ shop: DVDVESHOP; theo dõi bản vẽ lỗi thời: DVDDONGBO. U: bỏ lần nhập.'
      : 'Xem: DVDQUANLY (Trung tâm cấu kiện), DVDMOHINH3D (mô hình 3D); mỗi tầng một lớp DVD_E_<tầng> (bật / tắt để xem từng tầng). U: bỏ lần nhập.');
  }catch(err){ report(C, err, cmd); } }
DVDCAD.addCommand('DVDETABS', 'DVD Rebar: nhập mô hình ETABS (.e2k) — bảng tầng (tầng điển hình), lưới trục, cột, dầm liên tục + vị trí 3D, ô sàn, vách; mỗi tầng một lớp', C => cmdImport178Q(C, 'e2k'));
DVDCAD.addCommand('DVDNHAPIFC', 'DVD Rebar: nhập mô hình IFC (.ifc — Revit, Tekla, DVDXUATIFC) — bảng tầng, cột, dầm có gối, ô sàn, vách, móng đơn, lưới trục; bỏ trùng dữ liệu có sẵn', C => cmdImport178Q(C, 'ifc'));
// ribbon: Lấy Dữ Liệu ▾ (như ribbon AutoCAD: Nhập ETABS, Nhập IFC trong cùng danh sách), bỏ mục đã có khỏi NOT_YET
function pruneNotYet178Q(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].replace(/(^|[,;] )Nhập ETABS \/ IFC(?=$|[,;])/, '').replace(/^[,;] /, ''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef178Q = ribbonDef;
ribbonDef = function(){ const d = ribbonDef178Q(); const { m } = RB; pruneNotYet178Q();
  try{ const p = d.panels.find(x => x.id === 'dvdr-project'); const b = p && p.items.find(x => x.t === 'big' && x.cmd === 'DVDNAPBANVE');
    if(b && Array.isArray(b.menu)) b.menu.push(null, m('DVDETABS', 'Nhập ETABS (.e2k)', 'Import ETABS (.e2k)', 'IMPORT'), m('DVDNHAPIFC', 'Nhập IFC (Revit, BIM)', 'Import IFC (Revit, BIM)', 'IMPORT'));
  }catch(err){ console.warn('dvdrebar ribbon 178 Q', err); }
  return d; };
window.__dvdrebar178Q = { state: Q178, existing: existing178Q, prune: pruneNotYet178Q };
// ---- hết Đợt 178 Q

/* ---- Đợt 178 L (W4 lô tiếp): trình bày / xuất bản còn lại của bản AutoCAD — tên lệnh, lời nhắc, từ khoá như bản AutoCAD. Phần tính ở lõi (RPC Web178L.cs →
   Pure\Core\W178L: SheetFrames / SheetNotes / SheetNumbering / SheetNames / AutoLayout, cùng hàm bản AutoCAD gọi). DVDKHUNGTEN · DVDDANTRANG · DVDXUATLAYOUT · DVDXUATPDF ·
   DVDDANHMUCBV · DVDSOTO · DVDGHICHU › KhungTen (ô GHI CHÚ của khung tên dải đứng).
   Khung tên = khối DVD_KHUNG2_<khổ> / DVD_KHUNGD_[SN_]<khổ> có thuộc tính (định nghĩa khối dựng từ hình lõi, như block AutoCAD — lưu DXF / DWG AutoCAD đọc được, nhận là
   khung DVD Rebar), chèn trên lớp khung tên của Cài đặt. Layout: API DVDCAD.layouts (v6u); PDF: DVDCAD.pdfWindows (v6u, PDF vector theo cửa sổ Model). */
const L178 = { last: null, frameDefs: {}, fparams: null, plan: null, list: null, numbers: null };
const CMDS178L = ['DVDKHUNGTEN', 'DVDDANTRANG', 'DVDXUATLAYOUT', 'DVDXUATPDF', 'DVDDANHMUCBV', 'DVDSOTO'];
for(const c of CMDS178L) MYCMDS.add(c);
const FRAME_RX178 = /^DVD_KHUNG(2_|D_|_)/i;
const JUSTS178 = { BottomLeft: ['left', 'bottom'], BottomCenter: ['center', 'bottom'], BottomRight: ['right', 'bottom'], MiddleLeft: ['left', 'middle'], MiddleCenter: ['center', 'middle'],
  MiddleRight: ['right', 'middle'], TopLeft: ['left', 'top'], TopCenter: ['center', 'top'], TopRight: ['right', 'top'], BaseLeft: ['left', 'alphabetic'] };
const bb178 = e => { try{ return entBBox(e); }catch(_){ return null; } };
const bbAll178 = L => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for(const e of L){ const b = bb178(e); if(!b || !isFinite(b.x0)) continue; x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } return isFinite(x0) ? { x0, y0, x1, y1 } : null; };
const stdStyle178 = () => (A.TS && A.TS.list && A.TS.list.DVD_TEXT ? 'DVD_TEXT' : null);
/** chữ một dòng từ hình lõi (đã đổi sang toạ độ bản vẽ: x, y, h); thuộc tính khi q.tag */
function text178(q, x, y, h, layer, extra){
  const [ha, va] = JUSTS178[q.just] || ['left', 'bottom'];
  const o = { type: 'TEXT', x, y, h, text: String(q.s == null ? '' : q.s), rot: 0, ha, va }; A.newProps(o); const st = stdStyle178(); if(st && A.tsApply) A.tsApply(o, st);
  if(q.wf > 0 && Math.abs(q.wf - 1) > 1e-9) o.xs = q.wf; else delete o.xs;
  o.layer = layer || '0'; return Object.assign(o, extra || {}); }
/** thu hẹp chữ cho vừa bề rộng maxW (như SheetFrames.FitText: hệ số rộng ≥ 0,5 rồi giảm cao chữ) */
function fit178(o, maxW){ if(!(maxW > 0) || !String(o.text || '').trim()) return o; const b = bb178(o); if(!b) return o; const w = b.x1 - b.x0; if(!(w > maxW) || !(w > 0)) return o;
  const wf0 = o.xs || 1, wf = wf0 * maxW / w * 0.98; if(wf >= 0.5) o.xs = wf; else { o.h *= wf / 0.5; o.xs = 0.5; } return o; }
/** hình lõi (mm giấy / toạ độ bảng) → đối tượng DVDCAD: dời (ox, oy), nhân k; byBlock: trong định nghĩa khối (lớp 0, màu theo khối) */
function prims178(prims, ox, oy, k, layer, byBlock){
  const out = []; const X = v => ox + v * k, Y = v => oy + v * k;
  const fix = o => { if(byBlock){ o.layer = '0'; delete o.col; delete o.bl; } else { o.layer = layer || '0'; if(A.layerHex) o.col = A.layerHex(o.layer); o.bl = 1; } return o; };
  for(const q of prims || []){
    if(q.k === 'Rect'){ const v = [[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]].map(([a, b]) => ({ x: X(a), y: Y(b) })); let o;
      if(q.w > 0 && A.widthPoly){ o = A.widthPoly(v.map(p => ({ x: p.x, y: p.y, bulge: 0, sw: q.w * k, ew: q.w * k })), true); A.newProps(o); } else { o = { type: 'POLYLINE', vertices: v, closed: true }; A.newProps(o); }
      delete o.lt; fix(o); if(q.mark){ const L = [[1000, 'TYPE'], [1000, q.mark]]; for(const [kk, vv] of Object.entries(q.markValues || {})) L.push([1000, kk], [1071, vv | 0]); o.xd = [[RAPP, L]]; } out.push(o); }
    else if(q.k === 'Line'){ const o = { type: 'LINE', x1: X(q.x0), y1: Y(q.y0), x2: X(q.x1), y2: Y(q.y1) }; A.newProps(o); delete o.lt; out.push(fix(o)); }
    else if(q.k === 'Text' || q.k === 'Att'){ const o = text178(q, X(q.x0), Y(q.y0), q.h * k, null, q.k === 'Att' && byBlock ? { att: q.tag, attp: q.prompt || q.tag } : null); fix(o);
      if(q.k === 'Att' && !byBlock) o._tag = q.tag; if(!byBlock && q.maxW > 0) fit178(o, q.maxW * k); out.push(o); } }
  return out; }
/** khung tên (lõi sheetFrame, nhớ theo khổ / kiểu / mẫu trình bày) + định nghĩa khối DVDCAD (tạo khi bản vẽ chưa có — khối của tệp AutoCAD giữ nguyên) */
async function frameDef178(paper, style){
  const key = paper + '|' + (style || '');
  let fr = L178.frameDefs[key]; if(!fr || !fr.prims){ fr = await call('sheetFrame', { paper, style }); if(fr.denied) throw new CoreError('denied', fr.denied); L178.frameDefs[key] = fr; L178.frameDefs[fr.name] = fr; }
  return fr; }
function ensureFrameBlock178(fr, tx){
  const defs = window._dvdBlocks || (window._dvdBlocks = {}); if(defs[fr.name] || (A.blockLib && A.blockLib()[fr.name])) return false;
  if(tx) tx.block(fr.name);
  defs[fr.name] = { name: fr.name, base: { x: 0, y: 0 }, entities: prims178(fr.prims, 0, 0, 1, '0', true), desc: fr.comments, _dvdrFrame: 1 }; return true; }
/** một khung tên (thực thể chèn): mọi thành phần cùng grp, bm = ma trận chèn; thuộc tính theo values (chữ dài thu cho vừa ô của khung dải đứng) */
function frameInsert178(fr, x, y, sc, values, layer){
  const gid = A.newGroupId('B'), bm = { name: fr.name, src: 'file', lay: layer, a: sc, b: 0, c: 0, d: sc, e: x, f: y };
  const parts = prims178(fr.prims, x, y, sc, layer, false), sw = fr.stripWidths || {};
  for(const o of parts){ if(o._tag){ const t = o._tag; delete o._tag; o.att = t; const q = (fr.prims || []).find(p => p.k === 'Att' && p.tag === t); o.attp = (q && q.prompt) || t; if(values && values[t] != null) o.text = String(values[t]); if(sw[t] > 0) fit178(o, sw[t] * sc); }
    o.grp = gid; o.blk = fr.name; o.bm = bm; o.bip = { x, y }; }
  return parts; }
// khung tên trên bản vẽ (Model): khối DVD Rebar hoặc khối trên lớp khung tên — { grp, bm, name, parts, att: { THẺ: phần }, box, scale }
function frames178(layerFrame){ const m = new Map();
  for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; const nm = baseBlock(e.bm.name); if(!FRAME_RX178.test(nm) && !(layerFrame && e.bm.lay === layerFrame)) continue;
    let f = m.get(e.grp); if(!f){ f = { grp: e.grp, bm: e.bm, name: nm, parts: [], att: {} }; m.set(e.grp, f); } f.parts.push(e); if(e.att) f.att[String(e.att).toUpperCase()] = e; }
  const out = []; for(const f of m.values()){ if(!FRAME_RX178.test(f.name) && !Object.keys(f.att).some(t => t === 'SOBV' || t === 'TOSO')) continue; f.box = bbAll178(f.parts); f.scale = Math.hypot(f.bm.a, f.bm.b) || 1; if(f.box) out.push(f); }
  return out; }
const attText178 = (f, t) => (f.att[t] ? String(f.att[t].text || '').trim() : '');
async function layerFrame178(){ try{ const fr = await call('sheetFrames', {}); return { layer: fr.frame && fr.frame.layer, params: fr.params, fields: fr.fields }; }catch(_){ return { layer: null }; } }
// chọn khung tên (TatCa: mọi khung) — prompt như bản AutoCAD
async function pickFrames178(C, prompt, layer){
  const all = frames178(layer); if(!all.length) return { all, sel: [] };
  const r = await A.getSel(prompt, { filter: e => !!(e && e.grp && all.some(f => f.grp === e.grp)), kw: [{ k: 'TatCa', t: 'TatCa' }] });
  if(!r) return null; if(r.kw) return String(r.kw).toUpperCase() === 'TATCA' ? { all, sel: all } : null;
  const g = new Set((r.sel || []).map(e => e.grp)); return { all, sel: all.filter(f => g.has(f.grp)) }; }

// ---------- hộp thông số chung (trường { key, label, kind: num | int | str | bool | paper | style | choice, choices })
function form178(title, fields, vals, extraHtml, okText){
  return new Promise(res => { let root = null;
    const row = f => { const v = vals[f.key]; let inp;
      if(f.kind === 'bool') inp = '<input type="checkbox" data-n="' + f.key + '"' + (v ? ' checked' : '') + ' style="justify-self:start">';
      else if(f.choices) inp = '<select data-n="' + f.key + '">' + f.choices.map(c => { const [cv, cl] = Array.isArray(c) ? c : [c, c]; return '<option value="' + esc(cv) + '"' + (String(cv) === String(v) ? ' selected' : '') + '>' + esc(cl) + '</option>'; }).join('') + '</select>';
      else inp = '<input data-n="' + f.key + '" value="' + esc(v == null ? '' : v) + '">';
      return '<label>' + esc(f.label) + '</label>' + inp; };
    A.dialog({ title, wide: true, okText: okText || 'OK', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      html: '<div translate="no" style="display:grid;grid-template-columns:auto 1fr;gap:5px 10px;align-items:center;max-width:640px">' + fields.map(row).join('') + '</div>' + (extraHtml || ''),
      ok: () => { const o = Object.assign({}, vals); for(const f of fields){ const el = root && root.querySelector('[data-n="' + f.key + '"]'); if(!el) continue;
        o[f.key] = f.kind === 'bool' ? !!el.checked : (f.kind === 'num' || f.kind === 'int') ? (+String(el.value).replace(',', '.') || 0) : el.value; }
        res({ vals: o, root }); }, cancel: () => res(null) }); }); }

// ---------- DVDKHUNGTEN: dàn các khung tên trống (A0–A4) theo lưới
async function cmdFrames178(C){
  try{
    if(!(await need176(C, 'sheetFrames', 'DVDKHUNGTEN'))) return;
    const d0 = await call('sheetFrames', { params: L178.fparams || null });
    const f = (d0.fields || []).map(x => Object.assign({}, x, x.kind === 'paper' || x.kind === 'style' ? { choices: x.choices } : {}));
    const r = await form178('DVD Rebar — dàn khung tên trống (DVDKHUNGTEN)', f, d0.params, '<p style="color:#9aa4b2;margin:8px 0 0">Khung bản vẽ trong Model theo khổ giấy và tỉ lệ (lề TCVN 7285 / ISO 5457); khung tên ngang 180×45 hoặc dải đứng nhiều bên (Cài đặt › Chung › \'Kiểu khung tên\').</p>', 'Dàn');
    if(!r) return;
    const d = await call('sheetFrames', { params: r.vals }); if(d.denied){ report(C, new CoreError('denied', d.denied), 'DVDKHUNGTEN'); return; }
    L178.fparams = d.params;
    const p = await A.getPoint('Chọn góc trên trái khung đầu tiên:'); if(!p || !p.pt) return;
    const fr = await frameDef178(d.params.paper, d.params.frameStyle), layer = layerName(d.frame.layer || 'DVD_KHUNG');
    if(!A.layerNames().includes(layer)) A.addLayer(layer);
    const tx = dataTx([fr.name]); const made = ensureFrameBlock178(fr, tx); const ents = [];
    for(const s of d.slots) ents.push(...frameInsert178(fr, p.pt.x + s.dx, p.pt.y + s.dy, s.scale, s.values, layer));
    A.commit({ add: ents }, 'DVDKHUNGTEN: ' + d.slots.length + ' khung ' + d.params.paper); tx.end();
    const other = Object.keys(window._dvdBlocks || {}).find(n => fr.vertical && /^DVD_KHUNGD_/i.test(n) && n.toUpperCase() !== fr.name.toUpperCase() && n.toUpperCase().endsWith('_' + d.params.paper));
    L178.last = { cmd: 'DVDKHUNGTEN', frames: d.slots.length, block: fr.name, made };
    C.log('DVDKHUNGTEN: Đã dàn ' + d.slots.length + ' khung ' + d.params.paper + ' tỉ lệ 1:' + (d.slots[0] ? d.slots[0].scale : d.params.scale) + ' (' + fr.name + '). Nhấp đúp vào khung để sửa nội dung khung tên.');
    if(other) C.log('DVDKHUNGTEN: Lưu ý: bản vẽ đã có khung dải đứng ' + other + ' của mẫu trình bày khác; khung vừa dàn theo mẫu trình bày hiện hành. Khung cũ giữ nguyên.');
  }catch(err){ report(C, err, 'DVDKHUNGTEN'); } }

// ---------- DVDDANTRANG: quét bản vẽ (cấu kiện, bảng, cụm đối tượng) → xếp vào khung tên theo tỉ lệ → dời / chép vào khung, điền khung tên
const KIND178 = { beam: 'DẦM', column: 'CỘT', wall: 'VÁCH', slab: 'SÀN', pilecap: 'MÓNG', isolated: 'MÓNG', strip: 'MÓNG', stair: 'CẦU THANG' };
function drawings178(sel){
  const all = sel || ME(); const used = new Set(); const out = []; const objOf = new Map();
  const frameGrp = new Set(frames178(null).map(f => f.grp));
  const byGrp = new Map(); for(const e of ME()) if(e && e.grp){ let a = byGrp.get(e.grp); if(!a){ a = []; byGrp.set(e.grp, a); } a.push(e); }
  const logical = []; { const seen = new Set(); for(const e of all){ if(!e || e.vpf) continue; if(e.grp){ if(frameGrp.has(e.grp) || seen.has(e.grp)) continue; seen.add(e.grp); logical.push({ ents: byGrp.get(e.grp) || [e], grp: e.grp, bm: e.bm || null }); } else logical.push({ ents: [e] }); } }
  for(const o of logical) for(const e of o.ents) objOf.set(e, o);
  const take = (name, ents, extra) => { const L = ents.filter(e => !used.has(e)); if(!L.length) return; const b = bbAll178(L); if(!b) return; for(const e of L) used.add(e); out.push(Object.assign({ name, ents: L, box: b, titled: true }, extra || {})); };
  // cấu kiện DVD Rebar: khối DVDR_<tên> (mỗi bản chèn một bản vẽ) hoặc nhóm rời DVDR_…
  for(const r of DB.members){ const ttl = ((KIND178[String(r.kind).toLowerCase()] || String(r.catalog || r.kind || '').toUpperCase()) + ' ' + r.name).trim();
    for(const [gid, mem] of insertsOf(r.block)) if(mem.some(e => !sel || sel.includes(e))) take(ttl, ME().filter(x => x.grp === gid), { member: r, mode: 'block' });
    if(r.loose && r.loose.group){ const L = looseEnts(r); if(L.some(e => !sel || sel.includes(e))) take(ttl, L, { member: r, mode: 'loose' }); } }
  // bảng thống kê đã chèn (DVDR_TK_n)
  for(const o of logical) if(o.bm && /^DVDR_TK_/i.test(baseBlock(o.bm.name))) take('BẢNG THỐNG KÊ ' + baseBlock(o.bm.name).slice(8), o.ents, { kind: 'Khác' });
  // còn lại: gom cụm theo khoảng cách (tối thiểu 20 mm giấy) — chữ tiêu đề lớn nhất làm tên
  const rest = logical.filter(o => o.ents.some(e => !used.has(e))).map(o => ({ o, b: bbAll178(o.ents) })).filter(x => x.b);
  const gap = Math.max(+(L178.plan && L178.plan.gap) || 200, 20 * (L178.scale || 50));   // như AutoLayout.ScanGap: tối thiểu 20 mm giấy
  const par = rest.map((_, i) => i); const fd = i => { while(par[i] !== i){ par[i] = par[par[i]]; i = par[i]; } return i; };
  for(let i = 0; i < rest.length; i++) for(let j = i + 1; j < rest.length; j++){ const a = rest[i].b, b = rest[j].b; if(a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) par[fd(i)] = fd(j); }
  const groups = new Map(); rest.forEach((x, i) => { const k = fd(i); if(!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
  let n = 0; const TRX = /^(MẶT|DẦM|CỘT|MÓNG|SÀN|CẦU THANG|BẢNG|CHI TIẾT|BÓC TÁCH|TƯỜNG|VÁCH|ĐÀI|GIẰNG|THỐNG KÊ|LỖ MỞ|KHUNG)/i;
  for(const g of groups.values()){ const ents = g.flatMap(x => x.o.ents); let best = null, bh = 0, titled = false;
    for(const e of ents){ if(e.type !== 'TEXT' || e.att) continue; let s = String(e.text || '').trim(); const k = s.indexOf(' \\ '); if(k > 0) s = s.slice(0, k).trim(); const t = TRX.test(s), sc = (e.h || 0) * (t ? 3 : 1); if(sc > bh && s.length >= 3 && s.length <= 80){ bh = sc; best = s; titled = t; } }
    take(best || ('Bản vẽ ' + (++n)), ents, { titled: !!best }); }
  return out; }
async function cmdLayout178(C){
  try{
    if(!(await need176(C, 'sheetPlan', 'DVDDANTRANG'))) return;
    const r0 = await A.getSel('Chọn các bản vẽ cần dàn trang', { kw: [{ k: 'TatCa', t: 'TatCa' }] }); if(!r0) return;
    const sel = r0.kw ? null : (r0.sel || []); if(sel && !sel.length) return;
    const meta = await call('sheetFrames', {});
    const v0 = Object.assign({ paper: 'A1', style: meta.params.frameStyle, scale: 50, optimal: false, placement: 'copy', gap: 200, prefix: 'KC-', project: 'CÔNG TRÌNH' }, L178.plan || {});
    L178.scale = v0.scale; let dr = drawings178(sel);
    if(!dr.length){ C.log('DVDDANTRANG: không có bản vẽ nào trong vùng chọn.'); return; }
    const F = [{ key: 'paper', label: 'Khổ giấy khung tên', choices: ['A0', 'A1', 'A2', 'A3', 'A4'] }, { key: 'style', label: 'Kiểu khung tên', choices: meta.fields.find(x => x.key === 'frameStyle').choices },
      { key: 'scale', label: 'Tỉ lệ khung (1/x)', kind: 'num' }, { key: 'optimal', label: 'Cách xếp', choices: [['false', 'Liên tục (mỗi cấu kiện từ khung mới, giữ thứ tự)'], ['true', 'Tối ưu (ít khung nhất)']] },
      { key: 'placement', label: 'Đặt bản vẽ', choices: [['copy', 'Sao chép vào khung (bản gốc giữ nguyên, bản sao là hình vẽ thuần)'], ['move', 'Dời bản gốc vào khung']] },
      { key: 'gap', label: 'Khoảng hở giữa hai bản vẽ (đơn vị bản vẽ)', kind: 'num' }, { key: 'prefix', label: 'Tiền tố số bản vẽ', kind: 'str' }, { key: 'project', label: 'Công trình', kind: 'str' }];
    const list = '<div style="margin-top:8px;max-height:200px;overflow:auto;border:1px solid #3a4658;padding:4px 6px">' + dr.map((d, i) => '<label style="display:block"><input type="checkbox" data-d="' + i + '" checked> ' + esc(d.name) + ' <span style="color:#9aa4b2">(' + Math.round(d.box.x1 - d.box.x0) + ' × ' + Math.round(d.box.y1 - d.box.y0) + ')</span></label>').join('') + '</div>'
      + '<p style="color:#9aa4b2;margin:6px 0 0">' + dr.length + ' bản vẽ. Đặt bản sao phóng theo tỉ lệ riêng (khung nhìn, XCLIP): chỉ có ở bản AutoCAD.</p>';
    const vals0 = Object.assign({}, v0, { optimal: String(!!v0.optimal) });
    const r = await form178('DVD Rebar — dàn trang Model (DVDDANTRANG)', F, vals0, list, 'Dàn'); if(!r) return;
    const keep = [...r.root.querySelectorAll('[data-d]')].filter(c => c.checked).map(c => +c.getAttribute('data-d'));
    dr = keep.map(i => dr[i]).filter(Boolean); if(!dr.length) return;
    const o = r.vals; o.optimal = o.optimal === 'true'; L178.plan = o; L178.scale = o.scale;
    const opts = { optimal: o.optimal, scale: o.scale, gap: o.gap, placement: o.placement };
    // xếp thử (vị trí theo góc trên trái 0, 0) để báo số khung trước khi hỏi điểm — như bản AutoCAD
    const q = { drawings: dr.map(d => ({ name: d.name, box: [d.box.x0, d.box.y0, d.box.x1, d.box.y1], titled: d.titled, kind: d.kind })), paper: o.paper, style: o.style, options: opts, prefix: o.prefix, project: o.project };
    const t0 = await call('sheetPlan', Object.assign({ topLeft: [0, 0] }, q)); if(t0.denied){ report(C, new CoreError('denied', t0.denied), 'DVDDANTRANG'); return; }
    if(t0.message) C.log('DVDDANTRANG: ' + t0.message);
    const p = t0.frames.length ? await A.getPoint('Chọn góc trên trái khung đầu tiên (' + t0.frames.length + ' khung ' + t0.template.block + '):') : { pt: { x: 0, y: 0 } };
    if(!p || !p.pt) return;
    const plan = await call('sheetPlan', Object.assign({ topLeft: [p.pt.x, p.pt.y] }, q));
    const fr = await frameDef178(o.paper, o.style), layer = layerName(meta.frame.layer || 'DVD_KHUNG'); if(!A.layerNames().includes(layer)) A.addLayer(layer);
    const tx = dataTx([fr.name]); ensureFrameBlock178(fr, tx);
    const add = [], rep = [], warn = [], moved = new Map();
    for(const f of plan.frames){
      add.push(...frameInsert178(fr, f.ins[0], f.ins[1], f.scale, f.values, layer));
      for(const it of f.items){ const d = dr[it.index]; if(!d) continue;
        if(it.window){ warn.push(it.name); continue; }   // phần cắt quá khổ (khung nhìn XCLIP): bản AutoCAD
        const dx = it.box[0] - it.from[0], dy = it.box[3] - it.from[3];
        if(o.placement === 'move'){ for(const e of d.ents){ const w = jclone(e); delete w.userAdded; if(typeof window.translateEnt === 'function') window.translateEnt(w, dx, dy); rep.push([e, w]); } moved.set(d, [dx, dy]); }
        else { const gmap = new Map(); for(const e of d.ents){ const w = jclone(e); for(const k of ['userAdded', 'hnd', 'bhnd', '_oid', 'agrp', 'bxd', 'att', 'attp', 'nb']) delete w[k];
            if(Array.isArray(w.xd)) { w.xd = w.xd.filter(x => { const a = String(x[0]).toUpperCase(); return a !== RAPP.toUpperCase() && a !== APP.toUpperCase(); }); if(!w.xd.length) delete w.xd; }
            if(w.grp){ if(w.bm){ delete w.grp; delete w.bm; delete w.bip; delete w.blk; } else { if(!gmap.has(e.grp)) gmap.set(e.grp, A.newGroupId('D')); w.grp = gmap.get(e.grp); } }
            if(typeof window.translateEnt === 'function') window.translateEnt(w, dx, dy); add.push(w); } } } }
    // dời bản gốc: cấu kiện rời — điểm đặt gói + XDATA nhóm theo độ dời (vẽ lại tại chỗ đúng chỗ mới)
    for(const [d, [dx, dy]] of moved){ const r1 = d.member; if(!r1 || d.mode !== 'loose' || !r1.loose) continue; const at0 = (r1.loose.at || [0, 0]).slice();
      r1.loose.at = [at0[0] + dx, at0[1] + dy]; const g = gList().find(x => x.name === r1.loose.group); if(g && Array.isArray(g.xd)){ const xd0 = g.xd; g.xd = xd0.map(([a, L]) => [a, String(a).toUpperCase() === RAPP.toUpperCase() ? shiftGroupXd(L, dx, dy) : L]); tx.onUndo(() => { g.xd = xd0; }); const xd1 = g.xd; tx.onRedo(() => { g.xd = xd1; }); } }
    mine(add); mine(rep.map(x => x[1]));
    A.commit({ add, rep }, 'DVDDANTRANG: ' + plan.frames.length + ' khung'); tx.end();
    const n = plan.frames.reduce((s, f) => s + f.items.length, 0) - warn.length;
    L178.last = { cmd: 'DVDDANTRANG', frames: plan.frames.length, placed: n, drawings: dr.length, block: fr.name, placement: o.placement, split: warn.length };
    C.log('DVDDANTRANG: Đã dàn ' + n + ' bản vẽ vào ' + plan.frames.length + ' khung (' + (o.optimal ? 'tối ưu' : 'liên tục') + ', tỉ lệ 1/' + o.scale + ', ' + (o.placement === 'move' ? 'dời bản gốc' : 'giữ bản gốc') + ').');
    if(warn.length) C.log('DVDDANTRANG: ' + warn.length + ' phần cắt của hình quá khổ chưa đặt (khung nhìn XCLIP: bản AutoCAD) — tăng khổ giấy / tỉ lệ: ' + warn.slice(0, 8).join(', ') + (warn.length > 8 ? '…' : ''));
  }catch(err){ report(C, err, 'DVDDANTRANG'); } }

// ---------- khung tên trong Model → danh sách gửi lõi (sheetExport: thứ tự hàng / cột, số mặc định, tên Layout / tệp)
async function sheets178(C, cmd, prompt){
  const meta = await layerFrame178(), layer = meta.layer;
  const pk = await pickFrames178(C, prompt + (layer ? ' (lớp ' + layer + ')' : ''), layer); if(!pk) return null;
  if(!pk.sel.length){ C.log(cmd + ': Không có khung tên nào' + (layer ? ' trên lớp ' + layer : '') + ' trong Model (dàn khung bằng DVDDANTRANG / DVDKHUNGTEN, hoặc đặt khung của bạn lên lớp này).'); return null; }
  const ex = await call('sheetExport', { sheets: pk.sel.map((f, i) => ({ id: String(i), box: [f.box.x0, f.box.y0, f.box.x1, f.box.y1], scale: f.scale, number: attText178(f, 'SOBV'), title: attText178(f, 'TENBV') })) });
  if(ex.denied){ report(C, new CoreError('denied', ex.denied), cmd); return null; }
  return ex.sheets.map(s => Object.assign({}, s, { f: pk.sel[+s.id] })); }
const paperKey178 = (W, H) => { const P = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189] }; for(const k in P){ const [a, b] = P[k]; if(Math.abs(Math.min(W, H) - a) < 1 && Math.abs(Math.max(W, H) - b) < 1) return k; } return 'custom'; };

// ---------- DVDXUATLAYOUT: mỗi khung tên trong Model thành một Layout tên theo số bản vẽ (khổ theo khung, một khung nhìn đúng khung, tỉ lệ khung)
async function cmdXLayout178(C){
  try{
    if(!(await need176(C, 'sheetExport', 'DVDXUATLAYOUT'))) return;
    if(!DVDCAD.layouts){ C.log('DVDXUATLAYOUT: DVDCAD bản này chưa có API layout (v6u) — cập nhật DVDCAD.'); return; }
    const S1 = await sheets178(C, 'DVDXUATLAYOUT', 'Chọn các khung tên cần tạo Layout'); if(!S1) return;
    const have = new Set(DVDCAD.layouts.list().map(x => x.name.toUpperCase())), existing = S1.filter(s => have.has(s.layout.toUpperCase())).map(s => s.layout);
    let replace = false;
    if(existing.length){ const k = await C.getKeyword(existing.length + ' Layout đã có (' + existing.slice(0, 6).join(', ') + (existing.length > 6 ? '…' : '') + ') [ThayThe/BoQua]', ['ThayThe', 'BoQua'], 'BoQua'); if(k == null) return; replace = k === 'ThayThe'; }
    const mono = (await C.getKeyword('Kiểu in của Layout [DenTrang/Mau]', ['DenTrang', 'Mau'], 'DenTrang')) !== 'Mau';
    const defs = S1.map(s => { const [W, H] = s.paper, b = s.box; return { name: s.layout, paper: paperKey178(W, H), size: [W, H], tb: false, frame: false, vps: [{ x: 0, y: 0, w: W, h: H, n: s.scale, cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2 }] }; });
    const res = DVDCAD.layouts.put(defs, { replace });
    if(A.PS && mono) try{ A.PS.style = A.PS.style && A.PS.style !== 'color' ? A.PS.style : 'mono'; }catch(_){}
    L178.last = { cmd: 'DVDXUATLAYOUT', made: res.made, replaced: res.replaced, skipped: res.skipped, defs };
    const done = res.made.concat(res.replaced);
    C.log('DVDXUATLAYOUT: Đã tạo ' + done.length + ' Layout (' + done.slice(0, 12).join(', ') + (done.length > 12 ? '…' : '') + ') — khổ giấy theo khung, in 1:1' + (mono ? ', đen trắng' : ', theo màu') + '; mỗi Layout một khung nhìn đúng khung tên (không in).'
      + (res.replaced.length ? ' Thay ' + res.replaced.length + ' Layout cũ.' : '') + (res.skipped.length ? ' Bỏ qua ' + res.skipped.length + ' Layout đã có: ' + res.skipped.slice(0, 6).join(', ') + '.' : ''));
  }catch(err){ report(C, err, 'DVDXUATLAYOUT'); } }

// ---------- DVDXUATPDF: mỗi khung tên một trang PDF đúng khổ, đúng tỉ lệ khung (PDF vector của DVDCAD); một tệp nhiều trang hoặc mỗi khung một tệp
async function cmdPdf178(C){
  try{
    if(!(await need176(C, 'sheetExport', 'DVDXUATPDF'))) return;
    if(!DVDCAD.pdfWindows){ C.log('DVDXUATPDF: DVDCAD bản này chưa có PDF theo cửa sổ (v6u) — cập nhật DVDCAD.'); return; }
    const S1 = await sheets178(C, 'DVDXUATPDF', 'Chọn các khung tên cần xuất PDF'); if(!S1) return;
    let single = true; if(S1.length > 1){ const k = await C.getKeyword(S1.length + ' khung — tệp PDF [MotTep/MoiKhung]', ['MotTep', 'MoiKhung'], 'MotTep'); if(k == null) return; single = k !== 'MoiKhung'; }
    const k2 = await C.getKeyword('Kiểu in [DenTrang/Mau]', ['DenTrang', 'Mau'], 'DenTrang'); if(k2 == null) return; const mono = k2 !== 'Mau';
    const pages = S1.map(s => ({ x0: s.box[0], y0: s.box[1], x1: s.box[2], y1: s.box[3], W: s.paper[0], H: s.paper[1], scale: s.scale }));
    const dn = (docName() || 'BanVe').replace(/\.[^.]+$/, '');
    const out = await DVDCAD.pdfWindows(pages, { title: dn, mono, files: !single });
    const files = single ? [{ name: dn + '.pdf', blob: out }] : out.map((b, i) => ({ name: S1[i].file, blob: b }));
    for(const f of files) DVDCAD.download(f.name, f.blob, 'application/pdf');
    L178.last = { cmd: 'DVDXUATPDF', pages: pages.length, files: files.map(f => ({ name: f.name, size: f.blob.size })), mono, numbers: S1.map(s => s.number) };
    C.log('DVDXUATPDF: Đã xuất ' + pages.length + ' trang (' + S1.map(s => s.number).slice(0, 12).join(', ') + (S1.length > 12 ? '…' : '') + ') bằng PDF vector DVDCAD' + (mono ? ', đen trắng' : ', theo màu') + ' ra ' + (files.length === 1 ? files[0].name : files.length + ' tệp') + '.');
  }catch(err){ report(C, err, 'DVDXUATPDF'); } }

// ---------- DVDDANHMUCBV: bảng DANH MỤC BẢN VẼ từ các khung tên (Model; Layout của DVDCAD chỉ chứa khung nhìn), sắp theo tờ số; tùy chọn tệp CSV
async function cmdList178(C){
  try{
    if(!(await need176(C, 'sheetList', 'DVDDANHMUCBV'))) return;
    const fs = frames178(null).filter(f => FRAME_RX178.test(f.name));
    if(!fs.length){ C.log('DVDDANHMUCBV: Không có khung tên DVD Rebar nào trong Model / Layout (dàn khung bằng DVDKHUNGTEN / DVDDANTRANG).'); return; }
    const sheets = fs.map((f, i) => ({ id: String(i), number: attText178(f, 'SOBV'), title: attText178(f, 'TENBV'), sheet: attText178(f, 'TOSO'), total: attText178(f, 'TONGTO'), rev: attText178(f, 'LANSUA'), date: attText178(f, 'NGAY'), space: 'Model', block: f.name }));
    const v0 = Object.assign({ scale: 1, textHeight: 2.5, csv: false }, L178.list || {});
    const r = await form178('DVD Rebar — danh mục bản vẽ (DVDDANHMUCBV)', [{ key: 'scale', label: 'Tỉ lệ (1/x — Model: tỉ lệ bản vẽ)', kind: 'num' }, { key: 'textHeight', label: 'Chiều cao chữ (mm giấy)', kind: 'num' }, { key: 'csv', label: 'Ghi tệp CSV', kind: 'bool' }],
      v0, '<p style="color:#9aa4b2;margin:8px 0 0">' + fs.length + ' tờ bản vẽ (khung tên trong Model), sắp theo tờ số.</p>', 'Vẽ'); if(!r) return;
    L178.list = r.vals;
    const p = await A.getPoint('Chọn góc trên trái bảng danh mục bản vẽ:'); if(!p || !p.pt) return;
    const d = await call('sheetList', { sheets, topLeft: [p.pt.x, p.pt.y], scale: r.vals.scale > 0 ? r.vals.scale : 1, textHeight: r.vals.textHeight > 0 ? r.vals.textHeight : 2.5 });
    if(d.denied){ report(C, new CoreError('denied', d.denied), 'DVDDANHMUCBV'); return; }
    const layer = layerName(d.layer || '0'); if(!A.layerNames().includes(layer)) A.addLayer(layer);
    const ents = prims178(d.prims, 0, 0, 1, layer, false);
    const tx = dataTx([]); mine(ents); A.commit({ add: ents }, 'DVDDANHMUCBV: ' + d.sheets.length + ' tờ'); tx.end();
    let msg = 'DVDDANHMUCBV: Đã vẽ danh mục ' + d.sheets.length + ' tờ bản vẽ.';
    if(r.vals.csv && d.csv){ const nm = (docName() || 'BanVe').replace(/\.[^.]+$/, '') + '_DanhMucBanVe.csv'; DVDCAD.download(nm, '﻿' + d.csv, 'text/csv;charset=utf-8'); msg += ' Tệp CSV: ' + nm; }
    L178.last = { cmd: 'DVDDANHMUCBV', sheets: d.sheets.map(s => s.number), ents: ents.length, csv: !!(r.vals.csv && d.csv) };
    C.log(msg); if(d.noNumber) C.log('DVDDANHMUCBV: Lưu ý: ' + d.noNumber + ' khung chưa có số hiệu / tờ số — xếp cuối danh mục.');
  }catch(err){ report(C, err, 'DVDDANHMUCBV'); } }

// ---------- DVDSOTO: đánh lại số hiệu bản vẽ / tờ số của các khung tên (tiền tố, số đầu, bước, số chữ số), bỏ đánh số từng tờ; Layout tên theo số cũ đổi theo số mới
async function cmdNumbers178(C){
  try{
    if(!(await need176(C, 'sheetNumbers', 'DVDSOTO'))) return;
    const pk = await pickFrames178(C, 'Chọn các khung tên cần đánh số tờ', null); if(!pk) return;
    if(!pk.sel.length){ C.log('DVDSOTO: Không có khung tên nào trong Model / Layout (khung DVD Rebar của DVDKHUNGTEN / DVDDANTRANG, hoặc block có thuộc tính SOBV / TOSO).'); return; }
    const rows = pk.sel.map((f, i) => ({ id: String(i), space: 'Model', spaceOrder: 0, block: f.name, box: [f.box.x0, f.box.y0, f.box.x1, f.box.y1], number: attText178(f, 'SOBV'), title: attText178(f, 'TENBV'), sheet: attText178(f, 'TOSO'), total: attText178(f, 'TONGTO'), rev: attText178(f, 'LANSUA'), date: attText178(f, 'NGAY') }));
    const g = await call('sheetNumbers', { rows });
    const o0 = Object.assign({}, g.guess, L178.numbers && L178.numbers.doc === docName() ? L178.numbers.o : {});
    const F = [{ key: 'prefix', label: 'Tiền tố số hiệu', kind: 'str' }, { key: 'start', label: 'Số đầu', kind: 'int' }, { key: 'step', label: 'Bước', kind: 'int' }, { key: 'digits', label: 'Số chữ số', kind: 'int' },
      { key: 'sheetStart', label: 'Tờ số của tờ đầu', kind: 'int' }, { key: 'total', label: 'Tổng số tờ (0 = tự động)', kind: 'int' }, { key: 'writeSheet', label: 'Ghi tờ số / tổng số tờ', kind: 'bool' }, { key: 'renameLayouts', label: 'Đổi tên Layout theo số mới', kind: 'bool' },
      { key: 'newTitle', label: 'Tên bản vẽ (sửa hàng loạt — trống: giữ)', kind: 'str' }, { key: 'newRev', label: 'Lần sửa (trống: giữ)', kind: 'str' }, { key: 'newDate', label: 'Ngày (trống: giữ)', kind: 'str' }];
    const grid = '<div style="margin-top:8px;max-height:220px;overflow:auto;border:1px solid #3a4658;padding:4px 6px"><table style="border-collapse:collapse;width:100%"><thead><tr><th></th><th style="text-align:left">Khung</th><th style="text-align:left">Số gõ tay</th></tr></thead><tbody>'
      + g.rows.map(x => '<tr><td><input type="checkbox" data-i="' + esc(x.id) + '" checked></td><td>' + esc(x.label) + '</td><td><input data-m="' + esc(x.id) + '" style="width:110px"></td></tr>').join('') + '</tbody></table></div>';
    const r = await form178('DVD Rebar — đánh số tờ (DVDSOTO)', F, Object.assign({ newTitle: '', newRev: '', newDate: '' }, o0), grid, 'Ghi'); if(!r) return;
    const inc = new Set([...r.root.querySelectorAll('[data-i]')].filter(c => c.checked).map(c => c.getAttribute('data-i')));
    const man = {}; for(const el of r.root.querySelectorAll('[data-m]')){ const v = String(el.value || '').trim(); if(v) man[el.getAttribute('data-m')] = v; }
    const o = r.vals; L178.numbers = { doc: docName(), o: { prefix: o.prefix, start: o.start, step: o.step, digits: o.digits, sheetStart: o.sheetStart, total: o.total, writeSheet: o.writeSheet, renameLayouts: o.renameLayouts } };
    const rows2 = rows.map(x => Object.assign({}, x, { include: inc.has(x.id), manual: man[x.id] || null, newTitle: o.newTitle || null, newRev: o.newRev || null, newDate: o.newDate || null }));
    const lays = DVDCAD.layouts ? DVDCAD.layouts.list().map(x => x.name) : [];
    const c = await call('sheetNumbers', { rows: rows2, options: L178.numbers.o, layouts: lays });
    const rep = [], missing = [], changed = []; let values = 0, framesN = 0; const fitW = {};
    for(const x of c.rows){ const f = pk.sel[+x.id]; if(!f) continue; const want = {};
      if(x.include && x.newNumber != null) want.SOBV = x.newNumber; if(x.include && x.newSheet != null) want.TOSO = x.newSheet; if(x.include && x.newTotal != null) want.TONGTO = x.newTotal;
      if(x.newTitle != null) want.TENBV = x.newTitle; if(x.newRev != null) want.LANSUA = x.newRev; if(x.newDate != null) want.NGAY = x.newDate;
      const miss = Object.keys(want).filter(t => !f.att[t]); if(miss.length) missing.push(x.label + ': ' + miss.join(', '));
      let ch = false;
      for(const [t, v] of Object.entries(want)){ const e = f.att[t]; if(!e || String(e.text || '').trim() === v) continue; const w = jclone(e); delete w.userAdded; w.text = v;
        if(/^DVD_KHUNGD_/i.test(f.name)){ if(!fitW[f.name]){ const pp = /_(A[0-4])$/i.exec(f.name); const fr = pp ? await frameDef178(pp[1].toUpperCase(), 'Dải đứng nhiều bên').catch(() => null) : null; fitW[f.name] = (fr && fr.stripWidths) || {}; }
          const sw = fitW[f.name][t]; if(sw > 0){ const q = (L178.frameDefs[f.name] && L178.frameDefs[f.name].prims || []).find(p0 => p0.k === 'Att' && p0.tag === t); if(q){ w.h = q.h * f.scale; w.xs = q.wf; } fit178(w, sw * f.scale); } }
        rep.push([e, w]); values++; ch = true; }
      if(ch){ framesN++; if(want.SOBV != null && (x.number || '') !== want.SOBV) changed.push([x.number || '', want.SOBV]); } }
    if(rep.length){ mine(rep.map(z => z[1])); A.commit({ rep }, 'DVDSOTO: ' + framesN + ' khung tên'); }
    let renamed = 0; const notes = c.notes || [];
    if(o.renameLayouts && c.renames && c.renames.length && DVDCAD.layouts){ const tmp = []; c.renames.forEach((z, i) => { const t = 'DVDSOTO_' + Date.now().toString(36) + '_' + i; if(DVDCAD.layouts.rename(z.from, t)) tmp.push([t, z]); else notes.push('Layout "' + z.from + '" không đổi tên được'); });
      for(const [t, z] of tmp){ if(DVDCAD.layouts.rename(t, z.to)) renamed++; else { notes.push('Layout "' + z.from + '" không đổi thành "' + z.to + '" được'); DVDCAD.layouts.rename(t, z.from); } } }
    const incl = c.rows.filter(x => x.include);
    L178.last = { cmd: 'DVDSOTO', values, frames: framesN, renamed, rows: c.rows, duplicates: c.duplicates };
    C.log('DVDSOTO: Đã ghi ' + values + ' giá trị trên ' + framesN + ' khung tên: ' + changed.length + ' tờ đổi số hiệu' + (incl.length ? ' (' + incl[0].newNumber + (incl.length > 1 ? ' … ' + incl[incl.length - 1].newNumber : '') + ')' : '')
      + (renamed ? ', ' + renamed + ' Layout đổi tên theo số mới' : '') + '. DVDDANHMUCBV / DVDXUATPDF / DVDXUATLAYOUT dùng số mới.');
    if(missing.length) C.log('DVDSOTO: Khung thiếu thuộc tính: ' + missing.slice(0, 6).join('; ') + (missing.length > 6 ? '…' : '') + '.');
    if(c.duplicates && c.duplicates.length) C.log('DVDSOTO: Lưu ý: số hiệu trùng ' + c.duplicates.slice(0, 8).join(', ') + ' — DVDXUATLAYOUT thêm " (2)" vào tên Layout trùng.');
    for(const n of notes.slice(0, 8)) C.log('DVDSOTO: Lưu ý: ' + n + '.');
  }catch(err){ report(C, err, 'DVDSOTO'); } }

// ---------- DVDGHICHU › KhungTen: ghi chú chung vào ô GHI CHÚ của khung tên dải đứng (MText rộng bằng ô, chữ thu nhỏ tới 1,2 mm cho vừa; ghi chú cũ của khung bị thay)
async function notesInFrame178(C){
  const fsAll = frames178(null).filter(f => /^DVD_KHUNGD_/i.test(f.name));
  const r = await A.getEnt('Chọn khung tên dải đứng để ghi vào ô ghi chú:', { filter: e => !!(e && e.grp && e.bm) }); if(!r || !r.ent) return;
  const f = fsAll.find(x => x.grp === r.ent.grp);
  if(!f){ C.log('DVDGHICHU: Khung \'' + (r.ent.bm ? baseBlock(r.ent.bm.name) : '?') + '\' không có ô ghi chú — chọn khung tên dải đứng (Cài đặt › Chung › \'Kiểu khung tên\' = Dải đứng nhiều bên, DVDKHUNGTEN / DVDDANTRANG), hoặc chọn \'Đặt tự do\'.'); return; }
  const pp = /_(A[0-4])$/i.exec(f.name); const fr = await call('sheetFrame', { paper: pp ? pp[1].toUpperCase() : 'A3', style: 'Dải đứng nhiều bên', bilingual: /_SN_/i.test(f.name) });
  const a = fr.notesArea; if(!a){ C.log('DVDGHICHU: khung không có ô ghi chú.'); return; }
  const P = Object.assign({}, (window.__dvdrebarP177 && window.__dvdrebarP177.P.notes) || {});
  const drawn = typeof drawnGrades177 === 'function' ? drawnGrades177() : [];
  const res = await call('pubNotes', { params: Object.keys(P).length ? P : null, drawn, title: false }); if(res.denied){ report(C, new CoreError('denied', res.denied), 'DVDGHICHU'); return; }
  const k = f.scale, m = f.bm, tl = { x: m.e + a[0] * k, y: m.f + a[3] * k }, w = (a[2] - a[0]) * k, hMax = (a[3] - a[1]) * k;
  const fh = ensureH(f.parts[0]);
  const old = ME().filter(e => e && e.type === 'TEXT' && e.mt && (() => { const kv = kvOf(xdApp(e, RAPP)); return String(kv.TYPE || '').toUpperCase() === 'GHICHU' && String(kv.KHUNG || '').toUpperCase() === String(fh).toUpperCase(); })());
  const lay = res.layer && A.LS && A.LS.layers && A.LS.layers[res.layer] ? res.layer : null;
  const maxH = Math.max(1.2, (res.params && res.params.textHeight) || 2.5); let h = maxH;
  const mk = hh => { const e = A.newProps({ type: 'TEXT', mt: 1, x: tl.x, y: tl.y, h: hh * k, rot: 0, ha: 'left', va: 'top', text: res.contents, mw: w }); if(lay) e.layer = lay; e.xd = [[RAPP, [[1000, 'TYPE'], [1000, 'GHICHU'], [1000, 'KHUNG'], [1005, fh]]]]; return e; };
  let e = mk(h), hb = (bb178(e) || { y0: 0, y1: 0 }); while(h > 1.2 + 1e-9 && hb.y1 - hb.y0 > hMax){ h = Math.max(1.2, Math.round((h - 0.1) * 100) / 100); e = mk(h); hb = bb178(e) || hb; }
  const fits = hb.y1 - hb.y0 <= hMax + 1e-6;
  const tx = dataTx([]); mine([e]); A.commit({ add: [e], del: old }, 'DVDGHICHU: ghi chú chung vào ô ghi chú của khung tên'); tx.end();
  L178.last = { cmd: 'DVDGHICHU', inFrame: true, frame: f.name, h, fits, replaced: old.length };
  C.log(fits ? 'DVDGHICHU: Đã ghi ghi chú chung vào ô ghi chú của khung tên.' : 'DVDGHICHU: Đã ghi ghi chú chung vào ô ghi chú — nội dung dài hơn ô (chữ đã nhỏ nhất 1,2 mm): bớt dòng ở hộp Ghi chú chung hoặc đặt tự do.'); }
{ const _n177 = cmdNotes177; cmdNotes177 = async function(C){   // DVDGHICHU (Đợt 177 P) + ô ghi chú khung tên dải đứng (như NotesParams.InFrame của bản AutoCAD)
    try{ if(frames178(null).some(f => /^DVD_KHUNGD_/i.test(f.name)) && has('sheetFrame')){ const k = await C.getKeyword('Đặt ghi chú chung [TuDo/KhungTen]', ['TuDo', 'KhungTen'], 'KhungTen'); if(k == null) return; if(k === 'KhungTen') return await notesInFrame178(C); } }
    catch(err){ report(C, err, 'DVDGHICHU'); return; }
    return _n177.apply(this, arguments); }; }

DVDCAD.addCommand('DVDKHUNGTEN', 'DVD Rebar: dàn các khung tên trống (A0–A4) theo lưới — khung ngang 180×45 hoặc dải đứng nhiều bên theo Cài đặt', C => cmdFrames178(C));
DVDCAD.addCommand('DVDDANTRANG', 'DVD Rebar: dàn trang Model — quét các bản vẽ (cấu kiện, bảng, cụm hình), xếp vào khung tên theo tỉ lệ (liên tục / tối ưu), chép / dời vào khung, điền khung tên', C => cmdLayout178(C), { aliases: ['DT'] });
DVDCAD.addCommand('DVDXUATLAYOUT', 'DVD Rebar: xuất Layout hàng loạt — mỗi khung tên trong Model thành một Layout tên theo số bản vẽ (khổ theo khung, một khung nhìn đúng khung với tỉ lệ khung)', C => cmdXLayout178(C));
DVDCAD.addCommand('DVDXUATPDF', 'DVD Rebar: xuất các khung tên trong Model ra PDF — mỗi khung một trang đúng khổ, đúng tỉ lệ; một tệp nhiều trang hoặc mỗi khung một tệp tên theo số bản vẽ', C => cmdPdf178(C));
DVDCAD.addCommand('DVDDANHMUCBV', 'DVD Rebar: danh mục bản vẽ — bảng DANH MỤC BẢN VẼ từ các khung tên (số hiệu, tên, tờ số / tổng số tờ, lần sửa, ngày), sắp theo tờ số; tùy chọn tệp CSV', C => cmdList178(C));
DVDCAD.addCommand('DVDSOTO', 'DVD Rebar: đánh số tờ — đánh lại số hiệu bản vẽ / tờ số của các khung tên (tiền tố, số đầu, bước, số chữ số), sửa hàng loạt tên / lần sửa / ngày, đổi tên Layout theo số mới', C => cmdNumbers178(C));
// ribbon: Xuất Bản › Dàn Trang ▾ (như ribbon bản AutoCAD: Dàn trang Model, Xuất Layout hàng loạt | Ghi chú chung, Danh mục bản vẽ, Đánh số tờ) + nút nhỏ Xuất PDF; bỏ khỏi NOT_YET
const NOTYET_DONE178L = ['Dàn trang', 'Xuất Layout', 'Danh mục', 'Đánh số tờ', 'Xuất PDF'];
function pruneNotYet178L(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; if(row[0] !== 'Xuất Bản') continue; const parts = row[1].split('; ').map(s => s.split(', ').filter(t => !NOTYET_DONE178L.includes(t.trim())).join(', ')).filter(s => s.trim()); row[1] = parts.join('; '); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef178L = ribbonDef;
ribbonDef = function(){ const d = ribbonDef178L(); const { big, sm, m } = RB; pruneNotYet178L();
  try{
    const pub = d.panels.find(p => p.id === 'dvdr-publish'); if(pub){
      const i = pub.items.findIndex(x => x.t === 'big' && x.cmd === 'DVDGHICHU');
      const dt = big('DVDDANTRANG', 'Dàn\nTrang', 'Sheet\nSetup', 'LAYOUTS', [m('DVDDANTRANG', 'Dàn trang Model', 'Lay out Model', 'LAYOUTS'), m('DVDXUATLAYOUT', 'Xuất Layout hàng loạt', 'Export layouts', 'LAYOUT'), m('DVDKHUNGTEN', 'Khung tên trống', 'Empty title blocks', 'RECTANG'), null,
        m('DVDGHICHU', 'Ghi chú chung', 'General notes', 'NOTE'), m('DVDDANHMUCBV', 'Danh mục bản vẽ', 'Drawing list', 'TABLE'), m('DVDSOTO', 'Đánh số tờ', 'Sheet numbers', 'TCOUNT')]);
      if(i >= 0) pub.items[i] = dt; else pub.items.push(dt);
      const c = pub.items.find(x => x.t === 'col' && x.items.some(s => s.cmd === 'DVDXUATEXCEL')); if(c && c.items.length < 3) c.items.unshift(sm('DVDXUATPDF', 'Xuất PDF', 'Export PDF', 'PLOT')); }
  }catch(err){ console.warn('dvdrebar ribbon 178L', err); }
  return d; };
window.__dvdrebarL178 = { L: L178, frames: frames178, drawings: drawings178, prims: prims178, frameInsert: frameInsert178, prune: pruneNotYet178L };
// ---- hết Đợt 178 L

/* ---- Đợt 178 R (W4 lô tiếp, nhánh R): nhóm Cài đặt của panel Tìm Lệnh · Hệ Thống — tên lệnh, lời nhắc, từ khoá như bản AutoCAD; phần tính ở lõi (RPC Web178R.cs →
   Pure\Core\W178R + Pure\Core\ShopPreset132*.cs — cùng hàm DVD Rebar bản AutoCAD gọi). Cài đặt của bản web = WebSettings (localStorage của trang DVD Rebar web, khóa
   dvdrebar.web.settings.v1) áp vào lõi bằng DvdSettings.UseCurrent — trang /cai-dat và lõi chạy ngầm dùng chung:
   DVDCAIDAT    : hộp Cài đặt DVD Rebar = trang /cai-dat của web (không ?nhung) (tìm, tab như hộp Cài đặt bản AutoCAD, xuất / nhập .xml cấu hình) → lõi nạp lại (settingsReload); đổi cài đặt:
                  kiểu kích thước DVD_1-<tỉ lệ> thành kiểu hiện hành (như AfterSettings). Cấu hình add-in cũ của DVDCAIDAT: DVDCAUHINHADDIN.
   DVDCAUHINHBV : dấu cấu hình của bản vẽ — NOD DVDR_CAUHINH (từ điển BANVE + M_… như Company130Config) → DungCuaBanVe / GhiLai / Xong (lõi ConfigStamp178).
   DVDSHOPVN    : ApDung (hộp chọn mục) / DanhSach / HoanTac — lõi ShopPreset132 (Preview / Apply / UndoCore), bản sao hoàn tác trong trình duyệt.
   DVDKIEUVE    : Shop / ThietKe — 'Kiểu bản vẽ mặc định' + đổi cả dầm / cột / móng / đài cọc đã có (lõi DrawMode178 trên XML cấu kiện, một U trả lại).
   DVDTEMPLATE  : lớp, kiểu chữ DVD_TEXT, kiểu kích thước DVD_1-<tỉ lệ> (hiện hành), khối tag theo Cài đặt (lõi DrawStandards). */
const R178 = { last: null, quiet: false, frame: null };   // quiet: bài e2e (không mở hộp thoại / hộp chọn)
const CMDS178R = ['DVDCAIDAT', 'DVDCAUHINHADDIN', 'DVDCAUHINHBV', 'DVDSHOPVN', 'DVDKIEUVE', 'DVDTEMPLATE'];
for(const c of CMDS178R) MYCMDS.add(c);
const CFG_KEY178R = 'DVDR_CAUHINH';
function cfgUrl178R(){ try{ const x = new URL('/cai-dat', urlOf()); x.search = ''; x.hash = ''; return x.toString(); }catch(_){ return null; } }
// lớp / kiểu chữ / kiểu kích thước / khối tag theo Cài đặt (gói chuẩn của lõi) + kiểu kích thước hiện hành
async function std178R(blockUndo){
  const t = await call('templateStd', {});
  const tb = t.standards && t.standards.tagBlock && t.standards.tagBlock.name;
  const tx = blockUndo ? dataTx(tb ? [tb] : []) : null;
  const made = ensureStd({ standards: t.standards, ents: [] });
  let cur = false; try{ cur = !!(A.dimStyles && A.dimStyles.setCurrent(t.dimStyle)); }catch(_){}
  if(tx) tx.end();
  return { t, made, cur };
}
// ---------- DVDCAIDAT: trang /cai-dat của DVD Rebar web trong hộp thoại DVDCAD
function settingsFrame178R(){
  return new Promise(res => {
    const u = cfgUrl178R(); let done = false; const fin = v => { if(done) return; done = true; R178.frame = null; res(v); };
    if(!u){ DVDCAD.toast('DVD Rebar: địa chỉ trang web không hợp lệ (DVDCAUHINHADDIN).'); fin(null); return; }
    const d = A.dialog({ title: 'DVD Rebar — Cài đặt', wide: true, okText: 'Đóng', noCancel: true, help: false,
      left: '<button type="button" data-addin="1" title="Địa chỉ trang DVD Rebar web, cách chèn cấu kiện, bảng neo">Cấu hình add-in…</button>',
      html: '<div translate="no" style="color:#9aa4b2;font-size:11px;margin-bottom:4px">Cài đặt của DVD Rebar web (như hộp Cài đặt bản AutoCAD): sửa rồi bấm <b>Lưu &amp; áp dụng</b> trong trang — thép vẽ sau dùng cài đặt mới. Nhập / xuất tệp cấu hình .xml của bản AutoCAD ở nút Nhập… / Xuất JSON.</div>'
        + '<iframe data-cfg="1" src="' + esc(u) + '" style="width:100%;height:calc(100vh - 230px);min-height:360px;border:1px solid #3a4658;border-radius:4px;background:#fff"></iframe>',
      onOpen: r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1180px, calc(100vw - 30px))'; md.style.maxWidth = 'none'; } R178.frame = r.querySelector('iframe[data-cfg]'); R178.frameLoaded = false; if(R178.frame) R178.frame.addEventListener('load', () => { R178.frameLoaded = true; });
        r.addEventListener('click', ev => { const b = ev.target.closest('button[data-addin]'); if(b){ ev.preventDefault(); settings(); } }); },
      ok: () => fin(true), cancel: () => fin(true) });
    if(!d) fin(null);
  });
}
async function cmdSettings178R(C){
  try{
    if(!(await need177(C, 'settingsReload', 'DVDCAIDAT'))) return;
    const before = await call('settingsGet', {});
    if(!R178.quiet) await settingsFrame178R();
    const after = await call('settingsReload', {});
    R178.last = { cmd: 'DVDCAIDAT', before, after };
    if(after.xml === before.xml){ C.log('DVDCAIDAT: cài đặt không đổi — cấu hình "' + after.name + '" (mã ' + after.hash + ').'); return; }
    const s = await std178R(false); R178.last.std = s;
    C.log('Đã lưu cài đặt. Tỉ lệ 1:' + fmtN(after.scale, 0) + ', kiểu kích thước ' + after.dimStyle + '.' + (after.hash !== before.hash ? ' Cấu hình "' + after.name + '" (mã ' + after.hash + ').' : ''));
  }catch(err){ report(C, err, 'DVDCAIDAT'); } }
// ---------- DVDCAUHINHBV: dấu cấu hình của bản vẽ (NOD DVDR_CAUHINH, từ điển như bản AutoCAD)
const cfgNod178R = () => { try{ return DVDCAD.dictionary ? DVDCAD.dictionary(CFG_KEY178R) : null; }catch(_){ return null; } };
function cfgPut178R(tx, after){ const before = cfgNod178R();
  const put = L => { try{ DVDCAD.setDictionary(CFG_KEY178R, L && L.length ? L : null); }catch(err){ DVDCAD.log('DVD Rebar: không ghi được NOD ' + CFG_KEY178R + ' — ' + (err.message || err)); } };
  put(after); if(tx){ tx.onUndo(() => put(before)); tx.onRedo(() => put(after)); } }
async function restamp178R(C, nod, members){
  const r = await call('configStamp', { op: 'stamp', nod, members: members || [], version: 'web' });
  const tx = dataTx(); cfgPut178R(tx, (r.records || []).map(x => ({ name: x.key, type: 'XRECORD', items: x.vals.map(v => [1, String(v)]) }))); tx.end();
  C.log(r.message); return r; }
async function cmdConfig178R(C){
  try{
    if(!(await need177(C, 'configStamp', 'DVDCAUHINHBV'))) return;
    const nod = cfgNod178R(), present = DB.members.map(r => r.name);
    const r = await call('configStamp', { op: 'read', nod, present });
    R178.last = { cmd: 'DVDCAUHINHBV', res: r };
    if(!r.has){ C.log(r.noStamp);
      const k = await A.getKw('Ghi dấu cấu hình đang dùng vào bản vẽ', { kw: [{ k: 'GhiLai', t: 'GhiLai' }, { k: 'Khong', t: 'Khong' }], def: 'Khong' });
      if(kwOf177(k) === 'GHILAI') R178.last.stamp = await restamp178R(C, nod, null); return; }
    for(const l of r.lines || []) C.log(l);
    const k = await A.getKw('Cấu hình của bản vẽ', { kw: [{ k: 'DungCuaBanVe', t: 'DungCuaBanVe' }, { k: 'GhiLai', t: 'GhiLai' }, { k: 'Xong', t: 'Xong' }], def: 'Xong' });
    const kw = kwOf177(k);
    if(kw === 'GHILAI') R178.last.stamp = await restamp178R(C, nod, null);
    else if(kw === 'DUNGCUABANVE'){
      // bản web: một bộ cài đặt trong trình duyệt — cấu hình cùng tên đang dùng thì giữ; không thì nhập tệp cấu hình đó ở DVDCAIDAT (Nhập…)
      if(String(r.profile || '').trim().toUpperCase() === String(r.name || '').trim().toUpperCase()) C.log('Đã dùng cấu hình "' + r.profile + '" (trình duyệt)' + (r.hash === r.current ? '.' : ' — cấu hình này đã đổi kể từ khi vẽ (mã ' + r.current + ' ≠ ' + r.hash + ').'));
      else C.log('Không có cấu hình "' + r.profile + '" trong trình duyệt — giữ cấu hình đang dùng. Nhập cấu hình đó trong Cài đặt (DVDCAIDAT › Nhập…) rồi chạy lại.');
    }
  }catch(err){ report(C, err, 'DVDCAUHINHBV'); } }
// ---------- DVDSHOPVN: bộ thông số Shop VN (lõi ShopPreset132)
function shopDlg178R(L){
  return new Promise(res => {
    const rows = L.rows.filter(r => r.changes);
    const tr = rows.map((r, i) => '<tr><td><input type="checkbox" data-i="' + i + '" checked></td><td>' + esc(r.label) + '</td><td>' + esc(r.old) + '</td><td>' + esc(r.new) + '</td><td style="color:#9aa4b2">' + esc(r.note) + '</td></tr>').join('');
    A.dialog({ title: 'DVD Rebar — Bộ thông số Shop VN', wide: true, okText: 'Áp dụng', help: false,
      html: CSS + '<div class="dvdr-tk" translate="no"><div style="margin-bottom:6px;white-space:normal">' + esc(L.head) + ' Bỏ chọn mục không muốn đổi. Hoàn tác: DVDSHOPVN › HoanTac.</div><div class="box"><table><thead><tr><th></th><th>Ô cài đặt</th><th>Đang dùng</th><th>Shop VN</th><th>Ghi chú</th></tr></thead><tbody>' + tr + '</tbody></table></div></div>',
      onOpen: r => { const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1180px, calc(100vw - 30px))'; md.style.maxWidth = 'none'; } R178.dlg = r; },
      ok: () => { const r = R178.dlg; const keys = r ? [...r.querySelectorAll('input[data-i]')].filter(x => x.checked).map(x => rows[+x.dataset.i].key) : rows.map(x => x.key); res(keys); }, cancel: () => res(null) });
  });
}
async function cmdShopVn178R(C){
  try{
    if(!(await need177(C, 'shopVn', 'DVDSHOPVN'))) return;
    const k = await A.getKw('Bộ thông số Shop VN', { kw: [{ k: 'ApDung', t: 'ApDung' }, { k: 'DanhSach', t: 'DanhSach' }, { k: 'HoanTac', t: 'HoanTac' }], def: 'ApDung' });
    if(!k) return; const kw = kwOf177(k);
    if(kw === 'HOANTAC'){ const r = await call('shopVn', { op: 'undo' }); R178.last = { cmd: 'DVDSHOPVN', op: 'undo', res: r }; C.log(r.message); return; }
    const L = await call('shopVn', { op: 'list' });
    R178.last = { cmd: 'DVDSHOPVN', op: 'list', res: L };
    if(kw === 'DANHSACH'){ for(const l of (L.head + L.listText).split('\n')) C.log(l); return; }
    if(!L.changes){ C.log(L.nothing); return; }
    const keys = R178.quiet ? L.rows.filter(r => r.changes).map(r => r.key) : await shopDlg178R(L);
    if(!keys) return;
    if(!keys.length){ C.log('Không chọn mục nào — cài đặt giữ nguyên.'); return; }
    const r = await call('shopVn', { op: 'apply', keys });
    R178.last = { cmd: 'DVDSHOPVN', op: 'apply', res: r, list: L };
    C.log(r.message);
  }catch(err){ report(C, err, 'DVDSHOPVN'); } }
// ---------- DVDKIEUVE: kiểu bản vẽ mặc định + đổi cấu kiện đã có (lõi DrawMode178)
async function cmdDrawStyle178R(C){
  try{
    if(!(await need177(C, 'drawStyle', 'DVDKIEUVE'))) return;
    const g = await call('settingsGet', {}); const cur = g.drawMode, DESIGN = 'Vẽ thiết kế';
    const k = await A.getKw('Kiểu bản vẽ mặc định (đang: ' + cur + ') [Shop/ThietKe]', { kw: [{ k: 'Shop', t: 'Shop' }, { k: 'ThietKe', t: 'ThietKe' }], def: cur === DESIGN ? 'Shop' : 'ThietKe' });
    if(!k) return;
    const mode = kwOf177(k) === 'THIETKE' ? DESIGN : 'Vẽ shop';
    const members = DB.members.map(r => ({ kind: r.kind, name: r.name, xml: r.xml }));
    const r = await call('drawStyle', { mode, apply: false, members });
    R178.last = { cmd: 'DVDKIEUVE', res: r, changed: 0 };
    if(r.total > 0){
      const y = await A.getKw(r.ask, { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Khong' });
      if(kwOf177(y) === 'CO'){
        const x = await call('drawStyle', { mode, apply: true, members });
        const tx = dataTx(); let n = 0; for(const m of x.members || []){ const rec = findRec(m.kind, m.name); if(rec && rec.xml !== m.xml){ rec.xml = m.xml; n++; } } tx.end();
        R178.last = { cmd: 'DVDKIEUVE', res: x, changed: n };
        C.log(x.message); return; }
    }
    C.log(r.message);
  }catch(err){ report(C, err, 'DVDKIEUVE'); } }
// ---------- DVDTEMPLATE: nạp lớp, kiểu chữ, kiểu kích thước, khối tag theo Cài đặt
async function cmdTemplate178R(C){
  try{
    if(!(await need177(C, 'templateStd', 'DVDTEMPLATE'))) return;
    const s = await std178R(true); R178.last = { cmd: 'DVDTEMPLATE', res: s };
    const st = s.t.standards || {};
    C.log('Đã nạp template DVD Rebar: ' + (st.layers || []).length + ' lớp, kiểu chữ ' + (s.t.textStyle || '') + ', kiểu kích thước ' + s.t.dimStyle + (s.cur ? ' (hiện hành)' : '') + ', block tag' + (st.tagBlock && st.tagBlock.name ? ' ' + st.tagBlock.name : '') + '.'
      + (s.made.length ? ' Mới: ' + s.made.join(', ') + '.' : ' Bản vẽ đã có đủ.') + ' (Tệp template .dwg của Cài đặt: chỉ bản AutoCAD.)');
  }catch(err){ report(C, err, 'DVDTEMPLATE'); } }
DVDCAD.addCommand('DVDCAIDAT', 'DVD Rebar: cài đặt (tỉ lệ, chữ, lớp bảo vệ, hệ số neo / nối, lớp…) — trang Cài đặt của DVD Rebar web, áp cho lõi và bản vẽ', C => cmdSettings178R(C));
DVDCAD.addCommand('DVDCAUHINHBV', 'DVD Rebar: cấu hình của bản vẽ — xem / ghi lại dấu cấu hình đã dùng để vẽ (NOD DVDR_CAUHINH)', C => cmdConfig178R(C));
DVDCAD.addCommand('DVDSHOPVN', 'DVD Rebar: bộ thông số Shop VN — ApDung / DanhSach / HoanTac', C => cmdShopVn178R(C));
DVDCAD.addCommand('DVDKIEUVE', 'DVD Rebar: kiểu bản vẽ mặc định Shop / ThietKe (dầm, cột, móng) — đổi cả cấu kiện đã có', C => cmdDrawStyle178R(C));
DVDCAD.addCommand('DVDTEMPLATE', 'DVD Rebar: nạp lớp, kiểu chữ, kiểu kích thước, khối tag theo Cài đặt', C => cmdTemplate178R(C));
// ribbon: Cài Đặt ▾ của panel Hệ Thống như ribbon bản AutoCAD (Cài đặt, Cấu hình của bản vẽ, Bộ thông số Shop VN, Shop / thiết kế, … Load template); bỏ mục đã có khỏi NOT_YET
const NOTYET_DONE178R = ['Cấu hình bản vẽ', 'Shop VN', 'Kiểu vẽ', 'Template'];
function pruneNotYet178R(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, j, a) => { if(j % 2) return acc; const t = s.trim(); if(t && !NOTYET_DONE178R.includes(t)) acc.push([t, a[j + 1] || '']); return acc; }, []).map(([t, sep], j, a) => t + (j < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef177R = ribbonDef;
ribbonDef = function(){ const d = ribbonDef177R(); const { m } = RB; pruneNotYet178R();
  try{
    const sy = d.panels.find(p => p.id === 'dvdr-system'); const it = sy && sy.items.find(x => x.t === 'big' && x.cmd === 'DVDCAIDAT');
    if(it && Array.isArray(it.menu)){ const at = Math.max(1, it.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDCAIDAT') + 1);
      it.menu.splice(at, 0, m('DVDCAUHINHBV', 'Cấu hình của bản vẽ', 'Drawing configuration', 'SETTINGS'), m('DVDSHOPVN', 'Bộ thông số Shop VN', 'Shop VN preset', 'SETTINGS'),
        m('DVDKIEUVE', 'Shop / thiết kế', 'Shop / design style', 'LAYOUTS'), null, m('DVDTEMPLATE', 'Load template', 'Load template', 'LAYER'), m('DVDCAUHINHADDIN', 'Cấu hình add-in', 'Add-in configuration', 'SETTINGS')); }
  }catch(err){ console.warn('dvdrebar ribbon 178 R', err); }
  return d; };
window.__dvdrebarR178 = { state: R178, prune: pruneNotYet178R, nod: cfgNod178R };
// ---- hết Đợt 178 R

/* ---- Đợt 179 F (W4 lô cuối, nhánh F): quét bản vẽ — panel Dự Án › Lấy Dữ Liệu ▾. Tên lệnh, lời nhắc như bản AutoCAD; logic ở lõi (RPC Web179F.cs → Pure\Core\W179F:
   ScanEnt179 "thực thể quét", PileCapScan.Read179 / DetectCore / Group / Merge, FootingScan.Detect / Group / MergeCore — cùng hàm DVD Rebar bản AutoCAD gọi).
   Đối tượng đã chọn gửi lõi dạng "thực thể quét": khối chèn DVDCAD đã tách (e.grp, e.bm, e.nb) dựng lại thành cây INSERT, con theo tọa độ khối (như AutoCAD đọc BlockTableRecord).
   DVDLAYMONG: đài cọc → cấu kiện pile_cap; móng đơn / móng băng → isolated_footing / strip_footing (dữ liệu bản vẽ — NOD PILECAPS / FOOTINGS khi lưu) + vị trí 3D (XDATA POS3D
   + chữ FREEPART) như AutoCAD. Một lệnh một bước UNDO. */
const F179 = { last: null, quiet: false, place: null, open: null, describe: false };   // quiet / place / open / describe: bài e2e (trả lời sẵn câu hỏi Co / Khong, mô tả thực thể quét)
const CMDS179F = ['DVDLAYMONG'];
for(const c of CMDS179F) MYCMDS.add(c);
const D2R179F = Math.PI / 180;
const ARROW179F = /^_(ArchTick|Oblique|Dot|DotSmall|DotBlank|Closed|ClosedBlank|Open|Open30|Open90|Origin|Origin2|Small|Integral|None|BoxFilled|BoxBlank|DatumFilled|DatumBlank)$/i;   // khối mũi tên kích thước
const aff179F = (A, B) => ({ a: A.a * B.a + A.c * B.b, b: A.b * B.a + A.d * B.b, c: A.a * B.c + A.c * B.d, d: A.b * B.c + A.d * B.d, e: A.a * B.e + A.c * B.f + A.e, f: A.b * B.e + A.d * B.f + A.f });
const inv179F = M => { const det = M.a * M.d - M.b * M.c || 1; return { a: M.d / det, b: -M.b / det, c: -M.c / det, d: M.a / det, e: (M.c * M.f - M.d * M.e) / det, f: (M.b * M.e - M.a * M.f) / det }; };
const app179F = (M, x, y) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f];
const m6179F = m => ({ a: +m.a || 0, b: +m.b || 0, c: +m.c || 0, d: +m.d || 0, e: +m.e || 0, f: +m.f || 0 });
const hidLay179F = l => { try{ return typeof hiddenUserLayers !== 'undefined' && hiddenUserLayers.has(l); }catch(_){ return false; } };
/** một đối tượng DVDCAD → thực thể quét; T = ma trận toạ độ bản vẽ → toạ độ khối (null: cấp ngoài cùng) */
function ent179F(e, T){
  const t = e.type, P = (x, y) => T ? app179F(T, x, y) : [x, y], sc = T ? Math.hypot(T.a, T.b) : 1, rot = T ? Math.atan2(T.b, T.a) : 0, mir = T ? (T.a * T.d - T.b * T.c) < 0 : false;
  const s = { l: e.layer || '0' }; if(hidLay179F(s.l)) s.hid = true;
  if(!T){ const x = rtype(e); if(x) s.x = x; if(x === 'REBAR' && /^(LINE|POLYLINE|ARC|CIRCLE)$/.test(t)) s.rb = true; s.h = ensureH(e); }
  if(t === 'LINE'){ s.t = 'LINE'; s.p = [P(e.x1, e.y1), P(e.x2, e.y2)]; }
  else if(t === 'POLYLINE' && e.st === 'CIRCLE'){ s.t = 'CIRCLE'; const L = (e.vertices || []).map(v => P(v.x, v.y)); if(!L.length) return null; const cx = L.reduce((a, q) => a + q[0], 0) / L.length, cy = L.reduce((a, q) => a + q[1], 0) / L.length;
    s.p = [[cx, cy]]; s.r = L.reduce((a, q) => a + Math.hypot(q[0] - cx, q[1] - cy), 0) / L.length; }   // đường tròn trong khối tỉ lệ không đều (DVDCAD vẽ thành đa tuyến): toạ độ khối là đường tròn như AutoCAD
  else if(t === 'POLYLINE' && e.st){ s.t = 'OTHER'; }   // đa tuyến 2D kiểu cũ / leader / spline (AutoCAD: không phải Polyline — bộ đọc bỏ qua)
  else if(t === 'POLYLINE'){ if(e.wipe || e.p3) return null; s.t = 'LWPOLYLINE'; const bv = A.bvOf ? A.bvOf(e) : null, V = bv || e.vertices || []; s.p = V.map(v => P(v.x, v.y)); if(bv) s.b = bv.map(v => (mir ? -1 : 1) * (+v.bulge || 0)); s.c = !!e.closed; }
  else if(t === 'CIRCLE'){ s.t = 'CIRCLE'; s.p = [P(e.cx, e.cy)]; s.r = e.r * sc; }
  else if(t === 'ARC'){ s.t = 'ARC'; s.p = [P(e.cx, e.cy)]; s.r = e.r * sc; s.a0 = (+e.a1 || 0) * D2R179F + rot; s.a1 = (+e.a2 || 0) * D2R179F + rot; }
  else if(t === 'TEXT'){ s.t = e.mt ? 'MTEXT' : 'TEXT'; s.s = String(e.text == null ? '' : e.text); s.p = [P(e.x, e.y)]; s.ht = e.h;
    const b = bboxOf([e]); if(b){ const c = P((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), w = (b[2] - b[0]) * sc / 2, h = (b[3] - b[1]) * sc / 2; s.e = [c[0] - w, c[1] - h, c[0] + w, c[1] + h]; } }
  else if(t === 'HATCH'){ s.t = 'HATCH'; s.pat = e.solid ? 'SOLID' : String(e.pat || ''); s.lp = (e.loops || []).map(L => ({ p: (L || []).map(q => P(q.x, q.y)) })); }
  else return null;
  return s; }
/** điểm hình của một thành phần (toạ độ bản vẽ): đỉnh, tâm ± bán kính, góc khung chữ */
function geoPts179F(e){ const t = e.type;
  if(t === 'LINE') return [[e.x1, e.y1], [e.x2, e.y2]];
  if(t === 'POLYLINE') return (e.vertices || []).map(v => [v.x, v.y]);
  if(t === 'CIRCLE' || t === 'ARC') return [[e.cx, e.cy, e.r]];   // tâm + bán kính: khung bao tính trong toạ độ khối (không phóng theo góc xoay)
  if(t === 'HATCH') return [].concat(...(e.loops || []).map(L => (L || []).map(q => [q.x, q.y])));
  const b = bboxOf([e]); return b ? [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] : []; }
/** khối chèn DVDCAD (mọi thành phần cùng e.grp) → cây INSERT (con theo toạ độ khối, khối lồng theo e.nb) */
function insert179F(parts){
  const e0 = parts.find(p => p.bm) || parts[0], bm = e0.bm, M0 = m6179F(bm);
  const root = { t: 'INSERT', h: ensureH(e0), l: bm.lay || e0.layer || '0', bn: baseBlock(bm.name), bd: bm.name, m: [M0.a, M0.b, M0.c, M0.d, M0.e, M0.f], sx: Math.hypot(M0.a, M0.b), p: [[M0.e, M0.f]], ch: [], at: [] };
  const x = rtype(e0); if(x) root.x = x; if(hidLay179F(root.l)) root.hid = true;
  const b0 = bboxOf(parts); if(b0) root.e = b0;
  const nodes = new Map(), boxes = new Map();
  for(const p of parts){
    // e.sb (DVDCAD ≥ Đợt 179): chuỗi khối lồng đủ cấp, cả khối ẩn danh *U và kích thước; DVDCAD cũ: e.nb (bỏ khối ẩn danh)
    const nb = Array.isArray(p.sb) ? p.sb : Array.isArray(p.nb) ? p.nb : [];
    if(p.att && !nb.length){ const b = bboxOf([p]); root.at.push({ t: 'ATTRIB', l: p.layer || root.l, s: String(p.text == null ? '' : p.text), tag: String(p.att), p: [[p.x, p.y]], e: b || undefined }); continue; }
    if(p.att) continue;   // thuộc tính của khối lồng: bộ đọc chỉ dùng thuộc tính của khối ngoài cùng
    if(p.dimd || nb.some(n => n.dim || /^\*D/i.test(String(n.n || '')) || ARROW179F.test(String(n.n || '')))) continue;   // kích thước trong khối (AutoCAD: DIMENSION — bộ đọc bỏ qua; DVDCAD tách thành nét, chữ, khối mũi tên)
    let M = M0, node = root, key = '';
    for(const n of nb){ const Mn = m6179F(n.m || {}); key += '/' + (n.id != null ? n.id : n.n);
      let c = nodes.get(key);
      if(!c){ c = { t: 'INSERT', l: n.rl || n.lay || '0', bn: baseBlock(n.tn || n.n), bd: n.n, m: [Mn.a, Mn.b, Mn.c, Mn.d, Mn.e, Mn.f], sx: Math.hypot(Mn.a, Mn.b), p: [[Mn.e, Mn.f]], ch: [], at: [] };
        nodes.set(key, c); boxes.set(c, { T: inv179F(M), pts: [] }); node.ch.push(c); }
      const bx = boxes.get(c); for(const q of geoPts179F(p)){ const a = app179F(bx.T, q[0], q[1]); if(q.length > 2){ const rr = q[2] * Math.hypot(bx.T.a, bx.T.b); bx.pts.push([a[0] - rr, a[1] - rr], [a[0] + rr, a[1] + rr]); } else bx.pts.push(a); }   // khung bao trong toạ độ khối cha từ điểm hình (như GeometricExtents — không phóng khung bao toạ độ bản vẽ)
      M = aff179F(M, Mn); node = c; }
    const s = ent179F(p, inv179F(M)); if(s){ if(p.l0) s.l = '0'; node.ch.push(s); } }
  for(const [c, bx] of boxes){ if(!bx.pts.length) continue; const X = bx.pts.map(q => q[0]), Y = bx.pts.map(q => q[1]); c.e = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }
  return root; }
/** chữ DVDCAD đã gộp từ nhiều TEXT (mảnh cùng dòng — e.frags, DVDCAD ≥ Đợt 179) → các TEXT gốc như AutoCAD đọc */
const unfrag179F = L => { const out = []; for(const e of L || []){ if(e && Array.isArray(e.frags) && e.frags.length) out.push(...e.frags); else out.push(e); } return out; };
/** đối tượng đã chọn → danh sách thực thể quét (một mục cho mỗi khối chèn) */
function scanEnts179F(sel){
  const out = [], done = new Set();
  for(const e of sel || []){ if(!e) continue;
    if(e.grp){ if(done.has(e.grp)) continue; done.add(e.grp); const P = unfrag179F(partsOf(e)); if(P.some(p => p.bm)) out.push(insert179F(P)); continue; }
    for(const f of unfrag179F([e])){ const s = ent179F(f, null); if(s) out.push(s); } }
  return out; }
/** dữ liệu có sẵn của bản vẽ cho DVDLAYMONG: bảng cột, móng (đài cọc / đơn / băng), lưới trục (NOD GRID), đường vị trí 3D (POS3D: handle + lớp), chữ Model (bảng thống kê móng ngoài vùng chọn) */
function existing179F(){
  const markers = [], texts = [];
  for(const e of ME()){ if(!e || e.grp) continue; const t = rtype(e);
    if(t === 'POS3D' && (e.type === 'LINE' || e.type === 'POLYLINE')){ const g = geomOf(e), k = rkv(e); if(g && g.pts) markers.push({ kind: String(k.KIND || ''), name: String(k.NAME || ''), rev: !!(+k.REV || 0), pts: g.pts, closed: !!g.closed, h: ensureH(e), layer: e.layer || '0' }); }
    else if(!t && e.type === 'TEXT') for(const f of unfrag179F([e])){ const b = bboxOf([f]); texts.push([String(f.text == null ? '' : f.text), b ? (b[0] + b[2]) / 2 : f.x, b ? (b[1] + b[3]) / 2 : f.y, f.mt ? 1 : 0]); } }
  return { columns: memList178Q('column'), pilecaps: memList178Q('pile_cap'), isolated: memList178Q('isolated_footing'), strips: memList178Q('strip_footing'), grid: nodXml177('GRID'), markers, texts }; }
async function yesNo179F(q, def, pre){
  if(F179.quiet && pre != null) return !!pre;
  const y = await A.getKw(q, { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: def ? 'Co' : 'Khong' }); if(!y) return null; return kwOf177(y) !== 'KHONG'; }
// ---------- DVDLAYMONG: quét chọn → nhận dạng (lõi) → báo → [vị trí 3D?] → ghi bảng quản lý móng + vị trí 3D (lõi) → [mở bảng quản lý?]
async function cmdLayMong179F(C){
  try{
    if(!(await need177(C, 'scanFoundation179', 'DVDLAYMONG'))) return;
    const s0 = await A.getSel('Quét chọn mặt bằng móng (đài cọc, móng đơn, móng băng — vẽ rời hoặc block; tên móng, bảng thống kê móng):');
    const sel = (s0 && s0.sel) || []; if(!sel.length){ C.log('*Huỷ*'); return; }
    const base = { ents: scanEnts179F(sel), existing: existing179F() }; if(F179.describe){ base.describe = true; if(F179.blocks) base.blocks = F179.blocks; }
    const s = await call('scanFoundation179', base, 300000);
    for(const l of s.lines || []) C.log(l);
    if(s.none){ F179.last = { cmd: 'DVDLAYMONG', scan: s }; return; }
    let place = false;
    if(s.kinds > 0){ const y = await yesNo179F('Đặt vị trí 3D cho các móng đơn / móng băng (đường bao, trục lớp nét khuất — dùng cho mô hình 3D)?', true, F179.place); place = !!y; }
    const x = await call('scanFoundation179', Object.assign({ apply: true, place }, base), 300000);
    const ks = await kinds(), catOf = k => { const r = ks.find(z => z.kind === k); return r ? r.catalog : k; };
    const tx = dataTx(), stamp = new Date().toISOString(); let nNew = 0, nMod = 0;
    for(const m of x.members || []){ const r = findRec(m.kind, m.name);
      if(r){ if(r.xml !== m.xml){ r.xml = m.xml; r.mod = stamp; nMod++; } }
      else { DB.members.push({ kind: m.kind, catalog: catOf(m.kind), name: m.name, xml: m.xml, block: uniqueBlock(blockNameFor(m.kind, m.name), null), base: null, mod: stamp }); nNew++; } }
    const o = applyRes({ add: x.add || [], standards: x.standards, erase: (x.erase || []).filter(h => byH(h)) }, 'DVDLAYMONG: lấy dữ liệu móng');
    tx.end();
    for(const h of x.unmark || []){ const e = byH(h); if(e) try{ DVDCAD.xdata.remove(e, RAPP); }catch(_){} }
    F179.last = { cmd: 'DVDLAYMONG', scan: s, res: x, applied: o, members: { add: nNew, mod: nMod }, place };
    for(const l of (x.lines || []).slice((s.lines || []).length)) C.log(l);
    const y = await yesNo179F('Mở bảng quản lý móng?', true, F179.open);
    if(y) DVDCmd.run('DVDQUANLY');   // bản web: Trung tâm cấu kiện (móng cọc / đơn / băng) thay bảng quản lý móng DVDQLMONG của AutoCAD
  }catch(err){ report(C, err, 'DVDLAYMONG'); } }
DVDCAD.addCommand('DVDLAYMONG', 'DVD Rebar: lấy dữ liệu móng — quét mặt bằng: đài cọc, móng đơn, móng băng (vẽ rời hoặc block, xoay bất kỳ; tên móng, bảng thống kê móng) → bảng quản lý móng + vị trí 3D', C => cmdLayMong179F(C));
// ribbon: Lấy Dữ Liệu ▾ (như ribbon AutoCAD: Quét mặt bằng, Lấy dữ liệu dầm / cột / móng | Nhập ETABS, Nhập IFC | Vị trí 3D) — thêm mục đã có; bỏ khỏi NOT_YET
const NOTYET_DONE179F = ['móng'];
function pruneNotYet179F(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; if(row[0] !== 'Dự Án') continue;
  row[1] = row[1].replace(/Lấy dữ liệu dầm \/ cột \/ móng/, 'Lấy dữ liệu dầm / cột'); } }catch(_){} }
const ribbonDef179F = ribbonDef;
ribbonDef = function(){ const d = ribbonDef179F(); const { m } = RB; pruneNotYet179F();
  try{ const p = d.panels.find(x => x.id === 'dvdr-project'); const b = p && p.items.find(x => x.t === 'big' && x.cmd === 'DVDNAPBANVE');
    if(b && Array.isArray(b.menu)){ const at = b.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDETABS'); const it = m('DVDLAYMONG', 'Lấy dữ liệu móng', 'Get foundation data', 'IMPORT');
      if(at > 0 && b.menu[at - 1] === null) b.menu.splice(at - 1, 0, null, it); else b.menu.push(null, it); }
  }catch(err){ console.warn('dvdrebar ribbon 179 F', err); }
  return d; };
window.__dvdrebar179F = { state: F179, scanEnts: scanEnts179F, existing: existing179F, prune: pruneNotYet179F, done: NOTYET_DONE179F };
// ---- hết Đợt 179 F
/* ---- Đợt 179 N (W4 lô cuối, nhánh N): mặt bằng thép / cọc — DVDTHEPCHO (Thép chờ cột), DVDMBTHEPCHO (Mặt bằng thép chờ vách / lõi), DVDBOTRICOC (Bố trí cọc),
   DVDTOADOCOC (Tọa độ cọc: đánh tên, bảng tọa độ, VeLai, Excel / CSV). Tên lệnh, lời nhắc, từ khoá như bản AutoCAD; phần tính ở lõi (RPC Web179N.cs / Web179NPile.cs →
   Pure\Core\W179N: StarterBars.CornersOf179N / Preview179N, WallStarter132.FoundationOf179N / CountedIn179N, PileLayout.Draw, PileTable.Collect179 / Order179 /
   DrawLabels179 / DrawTable179… — cùng hàm DVD Rebar bản AutoCAD gọi). Thép / chữ tên cọc / bảng mang XDATA DVDRebar như AutoCAD (REBAR, TAG, PILENAME, PILETABLE);
   lần đánh tên cọc ghi NOD DVDRebar › PILECOORDS (XML như DwgStore) — AutoCAD mở tệp → DVDTOADOCOC › VeLai / Excel đọc được. Mỗi lệnh một bước UNDO (hình + NOD). */
const N179 = { cho: null, coc: null, ws: { name: null, h: 0 }, pile: { prefix: null, order: null, start: null }, last: null, dlg: null, exportAns: null };
const isPline179N = e => !!e && !e.grp && (e.type === 'POLYLINE' || e.type === 'LWPOLYLINE');
/** hộp thông số của lệnh không gắn cấu kiện (bảng ParamSheet của lõi: nSheet179) + hình xem trước; trả XML thông số hoặc null (huỷ) */
function sheetDialog179N(o){
  return new Promise(resolve => {
    const st = { xml: o.xml, sheet: o.sheet, errs: {}, typed: {}, busy: Promise.resolve(), done: false, seq: 0, t: null, tab: null, err: null };
    let root = null, d = null;
    const fieldOf = n => (st.sheet.fields || []).find(f => f.name === n);
    const row = f => { const dis = !f.enabled || f.readonly || !f.settable, id = 'dvdr179_' + f.name, val = st.typed[f.name] != null ? st.typed[f.name] : f.value, err = st.errs[f.name]; let inp;
      if(f.kind === 'bool') inp = '<input type="checkbox" id="' + id + '" data-f="' + esc(f.name) + '" data-k="bool"' + (val === 'True' ? ' checked' : '') + (dis ? ' disabled' : '') + '>';
      else if(f.choices && f.choices.length && f.exclusive){ const items = f.choices.includes(val) ? f.choices : [val].concat(f.choices);
        inp = '<select id="' + id + '" data-f="' + esc(f.name) + '"' + (dis ? ' disabled' : '') + '>' + items.map(c => '<option value="' + esc(c) + '"' + (c === val ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>'; }
      else { const dl = f.choices && f.choices.length ? id + '_l' : null;
        inp = '<input type="text" id="' + id + '" data-f="' + esc(f.name) + '" value="' + esc(val) + '"' + (f.numeric ? ' inputmode="decimal"' : '') + (dis ? ' disabled' : '') + (dl ? ' list="' + dl + '"' : '') + ' spellcheck="false">'
          + (dl ? '<datalist id="' + dl + '">' + f.choices.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' : ''); }
      return '<div class="row' + (dis ? ' off' : '') + (err ? ' bad' : '') + '" title="' + esc(f.label + (f.description ? ': ' + f.description : '')) + '"><label for="' + id + '">' + esc(f.label) + '</label>' + inp + '<span class="u">' + esc(f.unit || '') + '</span>' + (err ? '<div class="ferr">' + esc(err) + '</div>' : '') + '</div>'; };
    const form = () => { const sh = st.sheet; let h = st.err ? '<div class="val">⚠ ' + esc(st.err) + '</div>' : '';
      const tabs = [...new Set((sh.groups || []).map(g => g.tab || ''))]; if(st.tab == null || !tabs.includes(st.tab)) st.tab = tabs[0] || '';
      if(tabs.length > 1) h += '<div class="tabs">' + tabs.map(t => '<button type="button" data-tab="' + esc(t) + '" class="' + (t === st.tab ? 'on' : '') + '">' + esc(t || 'Chung') + '</button>').join('') + '</div>';
      for(const g of sh.groups || []){ if(tabs.length > 1 && (g.tab || '') !== st.tab) continue; h += '<div class="card"><h4><span>' + esc(g.title) + '</span></h4>'; for(const n of g.fields || []){ const f = fieldOf(n); if(f) h += row(f); } h += '</div>'; }
      return h; };
    const paint = () => { if(!root) return; const fm = root.querySelector('.fm'); const sc = fm.scrollTop; fm.innerHTML = form(); fm.scrollTop = sc; };
    const preview = () => { clearTimeout(st.t); st.t = setTimeout(async () => { const seq = ++st.seq; const box = root && root.querySelector('.pvb'); if(!box) return;
      try{ const r = await o.preview(st.xml); if(seq !== st.seq || !root) return; if(r.svg) box.innerHTML = r.svg; else box.textContent = 'Không vẽ được: ' + (r.error || ''); }
      catch(err){ if(seq === st.seq && box) box.textContent = err.code === 'cancel' ? '' : 'Xem trước lỗi: ' + err.message; } }, 250); };
    const queue = fn => { st.busy = st.busy.then(fn).catch(err => { if(err && err.code !== 'cancel'){ st.err = err.message; paint(); } }); return st.busy; };
    const setField = (n, text) => queue(async () => { const r = await call('nSheet179', { type: o.type, xml: st.xml, field: n, text: String(text) });
      if(r.fieldError){ st.errs[n] = r.fieldError; st.typed[n] = text; st.sheet = r.sheet; paint(); return; }
      delete st.errs[n]; delete st.typed[n]; st.xml = r.xml; st.sheet = r.sheet; st.err = null; paint(); preview(); });
    const finish = v => { if(st.done) return; st.done = true; clearTimeout(st.t); N179.dlg = null; resolve(v); };
    const ok = () => { queue(async () => { const bad = Object.keys(st.errs); if(bad.length){ st.err = 'Sửa ô có lỗi: ' + bad.map(n => (fieldOf(n) || {}).label || n).join(', '); paint(); return; } if(d) d.close(); finish(st.xml); }); };
    const html = CSS + '<div class="dvdr-pd"><div class="fm" translate="no"></div><div class="pv"><div class="pvb" translate="no">Đang vẽ xem trước…</div><div style="color:#9aa4b2;font-size:11px;white-space:normal">' + esc(o.note || '') + ' Xem trước của lõi DVD Rebar (như hộp bản AutoCAD).</div></div></div>';
    d = A.dialog({ title: o.title, wide: true, html, okText: o.okText || 'Vẽ', help: false, ok: () => { ok(); return false; }, cancel: () => finish(null),
      onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1000px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
        r.addEventListener('change', ev => { const t = ev.target, n = t.dataset && t.dataset.f; if(!n) return; setField(n, t.dataset.k === 'bool' ? (t.checked ? 'True' : 'False') : t.value); });
        r.addEventListener('click', ev => { const b = ev.target.closest('button'); if(b && b.dataset.tab != null){ st.tab = b.dataset.tab; paint(); } });
        paint(); preview(); } });
    N179.dlg = { st, set: (n, v) => setField(n, v), ok, idle: () => st.busy };
  });
}
// ---------- DVDTHEPCHO: polyline tiết diện cột → hộp Thép chờ cột (xem trước: tiết diện + chi tiết thanh) → điểm chân thanh chi tiết → chấm thép + thanh L (thép thống kê)
async function cmdStarter179N(C){
  try{
    if(!(await need177(C, 'starterInit', 'DVDTHEPCHO'))) return;
    const r = await A.getEnt('Chọn tiết diện cột trên mặt bằng (polyline chữ nhật):', { filter: isPline179N }); if(!r || !r.ent) return;
    const g = geomOf(r.ent);
    let init; try{ init = await call('starterInit', { pts: g.pts, bulges: g.bulges, closed: g.closed, xml: N179.cho }); }catch(err){ if(err.code === 'invalid'){ C.log(err.message); return; } throw err; }
    const rect = init.rect;
    const xml = await sheetDialog179N({ title: 'Thép chờ cột', type: 'starter', xml: init.xml, sheet: init.sheet, note: 'Thép chờ cột: số thanh, khoảng cách tới mép cột, đoạn đứng, đoạn bẻ chân.',
      preview: x => call('starterPreview', { rect, xml: x }) });
    if(!xml) return; N179.cho = xml;
    const q = await A.getPoint('Chọn điểm đặt chi tiết thanh thép chờ (chân thanh):'); if(!q || !q.pt) return;
    const x = await call('starterDraw', { rect, xml, at: [q.pt.x, q.pt.y] });
    const o = applyRes({ add: x.add, standards: x.standards }, 'DVDTHEPCHO: thép chờ cột');
    N179.last = { cmd: 'DVDTHEPCHO', res: x, o, rect };
    for(const l of x.lines || []) C.log(l);
  }catch(err){ report(C, err, 'DVDTHEPCHO'); } }
// ---------- DVDBOTRICOC: hộp Bố trí cọc (hình dạng, cỡ, hàng / cột, khoảng cách, tên) → tâm nhóm cọc; số bắt đầu lần sau tự tăng như AutoCAD
async function cmdPileLayout179N(C){
  try{
    if(!(await need177(C, 'pileLayoutDraw', 'DVDBOTRICOC'))) return;
    const init = await call('nSheet179', { type: 'pileLayout', xml: N179.coc });
    const xml = await sheetDialog179N({ title: 'Bố trí cọc', type: 'pileLayout', xml: init.xml, sheet: init.sheet, note: 'Bố trí cọc theo lưới: hình dạng, kích thước, số hàng / cột, khoảng cách, tên cọc.',
      preview: x => call('pileLayoutPreview', { xml: x }) });
    if(!xml) return; N179.coc = xml;
    const q = await A.getPoint('Chọn điểm chèn (tâm nhóm cọc):'); if(!q || !q.pt) return;
    const x = await call('pileLayoutDraw', { xml, at: [q.pt.x, q.pt.y] });
    const o = applyRes({ add: x.add, standards: x.standards }, 'DVDBOTRICOC: bố trí ' + x.piles + ' cọc');
    try{ N179.coc = (await call('nSheet179', { type: 'pileLayout', xml, field: 'StartNo', text: String(x.next) })).xml; }catch(_){}
    N179.last = { cmd: 'DVDBOTRICOC', res: x, o }; C.log(x.message);
  }catch(err){ report(C, err, 'DVDBOTRICOC'); } }
// ---------- DVDMBTHEPCHO: tên vách / lõi → chiều cao móng → điểm đặt → mặt bằng + mặt cắt đứng thép chờ (vách trên đài / móng đơn / móng bè đã thống kê: vẽ tham khảo)
async function cmdWallStarter179N(C){
  try{
    if(!(await need177(C, 'wallStarterInit', 'DVDMBTHEPCHO'))) return;
    let init; try{ init = await call('wallStarterInit', planInput178E()); }catch(err){ if(err.code === 'none'){ C.log(err.message); return; } throw err; }
    const names = init.names || [], up = s => String(s || '').trim().toUpperCase();
    const def = N179.ws.name && names.some(n => up(n) === up(N179.ws.name)) ? N179.ws.name : names[0];
    const s = await A.getStr(init.prompt + ' <' + def + '>', { def }); if(!s) return;
    let nm = String(s.str == null ? '' : s.str).trim(); if(!nm) nm = def;
    const real = names.find(n => up(n) === up(nm)); if(!real){ C.log('Không có vách / lõi ' + nm + '.'); return; }
    const dk = Object.keys(init.depths || {}).find(k => up(k) === up(real));
    const hDef = N179.ws.h > 0 ? N179.ws.h : (dk != null ? +init.depths[dk] : 1500);
    const hn = await A.getNum('Chiều cao móng tại chân vách (mm) <' + hDef + '>', { def: hDef }); if(!hn) return; const h = hn.num != null && isFinite(hn.num) ? +hn.num : hDef;
    const q = await A.getPoint('Điểm đặt mặt bằng thép chờ ' + nm + ':'); if(!q || !q.pt) return;
    N179.ws = { name: nm, h };
    const notes = rebarObjs().map(e => rkv(e)).filter(k => String(k.TYPE || '').toUpperCase() === 'REBAR' && !+(k.DETAIL || 0) && k.NOTE).map(k => String(k.NOTE).replace(/\\n/g, '\r\n'));
    const x = await call('wallStarterDraw', Object.assign(planInput178E(), { name: nm, h, at: [q.pt.x, q.pt.y], notes }), 60000);
    const o = applyRes({ add: x.add, standards: x.standards }, 'DVDMBTHEPCHO: mặt bằng thép chờ ' + nm);
    N179.last = { cmd: 'DVDMBTHEPCHO', res: x, o, at: [q.pt.x, q.pt.y] };
    for(const l of x.lines || []) C.log(l);
  }catch(err){ report(C, err, 'DVDMBTHEPCHO'); } }

// ---------- DVDTOADOCOC: chọn cọc / TatCa / VeLai / Excel → thứ tự (Hang / Cot / XY / Duong) → tiền tố → số bắt đầu → điểm đặt bảng / Khong → tên cọc + bảng; xuất Excel / CSV
const PILE_T179N = new Set(['PILENAME', 'PILETABLE']);
/** hình của đối tượng cho bộ nhận cọc của lõi (như PileTable.Read: bỏ đối tượng DVD Rebar và đối tượng thuộc nhóm DVD*) */
function shape179N(e){
  const h = ensureH(e); if(rx(e) || (e.agrp || []).some(n => /^DVD/i.test(String(n)))) return { handle: h, type: 'OTHER' };
  const g = geomOf(e); if(!g || !Array.isArray(g.pts)) return { handle: h, type: 'OTHER' };
  const o = { handle: h, type: g.type, layer: g.layer || '0', pts: g.pts };
  if(g.type === 'CIRCLE') o.radius = g.radius;
  else if(g.type === 'LWPOLYLINE'){ o.bulges = g.bulges; o.closed = !!g.closed; const W = Array.isArray(e.pw) ? e.pw : []; const w0 = W.length ? +(W[0][2] || 0) : 0; o.width = W.length && W.every(w => +(w[2] || 0) === w0 && +(w[3] != null ? w[3] : w[2] || 0) === w0) ? w0 : 0; }
  else if(g.type === 'INSERT'){ const b = bboxOf(partsOf(e)); o.bbox = b; o.block = g.block; }
  else o.type = 'OTHER';
  return o; }
/** số liệu gửi lõi: hình (đối tượng chọn / mọi đối tượng), đài cọc của bản vẽ, đường bao đài (polyline kín), NOD PILECOORDS / PILECAGES */
function pileInput179N(sel){
  const shapes = [], seen = new Set(); for(const e of sel || []){ if(!e) continue; const k = e.grp || e; if(seen.has(k)) continue; seen.add(k); shapes.push(shape179N(e)); }
  const outlines = {}; for(const e of ME()){ if(!e || e.grp || e.type !== 'POLYLINE' || !e.closed) continue; const g = geomOf(e); if(g && g.pts && g.pts.length >= 3) outlines[ensureH(e)] = g.pts; }
  const nod = {}; for(const k of ['PILECOORDS', 'PILECAGES']){ const x = nodXml177(k); if(x) nod[k] = x; }
  return { shapes, outlines, nod, members: DB.members.filter(r => r && r.kind === 'pile_cap' && r.xml).map(r => ({ kind: r.kind, name: r.name, xml: r.xml })) }; }
const pileObjs179N = test => { const seen = new Set(), out = []; for(const e of ME()){ if(!e) continue; const k = e.grp || e; if(seen.has(k)) continue; const kv = rkv(e); const t = String(kv.TYPE || '').toUpperCase(); if(!PILE_T179N.has(t) || !test(t, kv)) continue; seen.add(k); out.push(e); } return out; };
const pileRuns179N = () => (nodXml177('PILECOORDS').match(/<PileRun>/g) || []).length;
/** lần đánh tên cần thao tác: một lần → lần đó; nhiều: chọn chữ tên cọc / bảng (TatCa nếu cho phép); null = không có / huỷ */
async function pickRun179N(C, prompt, allowAll){
  const n = pileRuns179N(); if(!n){ C.log('Bản vẽ chưa có cọc nào được đánh tên bằng DVDTOADOCOC.'); return null; }
  if(n === 1) return { all: true };
  while(true){ const r = await A.getEnt(prompt, Object.assign({ filter: e => PILE_T179N.has(rtype(e)) }, allowAll ? { kw: [{ k: 'TatCa', t: 'TatCa' }] } : {})); if(!r) return null;
    if(r.kw) return { all: true }; if(!r.ent) return null; const id = String(rkv(r.ent).RUN || ''); if(id) return { id };
    C.log('Đối tượng không phải tên cọc / bảng tọa độ của DVDTOADOCOC' + (allowAll ? '.' : ', chọn lại.')); if(allowAll) return null; } }
/** áp kết quả lõi: xoá chữ / bảng cũ, thêm mới, ghi NOD PILECOORDS — một bước UNDO */
function pileApply179N(x, label, eraseKeys){
  const ks = new Set(eraseKeys || []), rs = new Set(x.eraseRuns || []);
  const old = pileObjs179N((t, kv) => (t === 'PILENAME' && ks.has(String(kv.KEY))) || rs.has(String(kv.RUN || '')));
  const tx = dataTx(); const o = applyRes({ add: x.add, standards: x.standards, erase: old.map(ensureH) }, label); nodSet177(tx, 'PILECOORDS', x.xml); tx.end(); return o; }
async function pileExport179N(C, body, fmt){
  const x = await call('pileExport179', Object.assign(body, { format: fmt, name: String(docName() || 'BanVe').replace(/\.[^.]+$/, '') }));
  if(fmt === 'csv') DVDCAD.download(x.file, '﻿' + x.csv, 'text/csv;charset=utf-8'); else DVDCAD.download(x.file, b64bytes177(x.xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  N179.lastFile = { name: x.file, fmt, piles: x.piles }; C.log('Đã xuất ' + x.piles + ' cọc: ' + x.file); return x; }
async function cmdPileTable179N(C){
  try{
    if(!(await need177(C, 'pileScan179', 'DVDTOADOCOC'))) return;
    const r = await A.getSel('Chọn cọc cần đánh tên (đường tròn, polyline vuông, block cọc, đường bao đài cọc)', { kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'VeLai', t: 'VeLai' }, { k: 'Excel', t: 'Excel' }] });
    if(!r) return; const kw = r.kw ? String(r.kw).toUpperCase() : null;
    if(kw === 'VELAI'){ const pk = await pickRun179N(C, 'Chọn tên cọc hoặc bảng tọa độ cần vẽ lại', true); if(!pk) return;
      const x = await call('pileRedraw179', Object.assign(pileInput179N(ME()), { runs: pk.id ? [pk.id] : [] }));
      const o = pileApply179N(x, 'DVDTOADOCOC › VeLai: vẽ lại tên cọc / bảng tọa độ'); N179.last = { cmd: 'DVDTOADOCOC', kw, res: x, o }; C.log(x.message); return; }
    if(kw === 'EXCEL'){ const pk = await pickRun179N(C, 'Chọn tên cọc hoặc bảng tọa độ cần xuất', false); if(!pk) return;
      await pileExport179N(C, Object.assign(pileInput179N(ME()), { runId: pk.id || '', refresh: true }), 'xlsx'); return; }
    const all = kw === 'TATCA', base = pileInput179N(all ? ME() : (r.sel || []));
    let sc = await call('pileScan179', Object.assign({}, base, { all }));
    if((sc.groups || []).length > 1){
      C.log('Đối tượng giống cọc: ' + sc.groups.slice(0, 8).map(g => g.count + ' × ' + g.text).join('; ') + (sc.groups.length > 8 ? '; …' : '') + '.');
      const s = await A.getEnt('Chọn một cọc mẫu — chỉ nhận cọc cùng loại, cỡ, layer (Enter: nhận tất cả)', { filter: e => !!e && (e.type === 'CIRCLE' || e.type === 'POLYLINE' || !!(e.grp && e.bm)) });
      if(s && s.ent){ const sh = shape179N(s.ent); sc = await call('pileScan179', Object.assign({}, base, { all, sample: sh.handle, sampleShape: sh }));
        C.log(sc.sampleText ? 'Chỉ nhận cọc ' + sc.sampleText + '.' : 'Đối tượng này không có dạng cọc (tròn / vuông / block cỡ 150–3000 mm) — nhận tất cả.'); } }
    for(const n of sc.notes || []) C.log('  ' + n);
    if(!sc.count){ C.log('Không có cọc nào: cần đường tròn / polyline vuông / block cọc (cỡ 150–3000 mm) hoặc đường bao đài cọc đã lấy bằng DVDLAYCOC / DVDLAYMONG.'); return; }
    const KW = ['Hang', 'Cot', 'XY', 'Duong'], defOrder = N179.pile.order || sc.order || 'Hang';
    const ok = await A.getKw('Thứ tự đánh số ' + sc.count + ' cọc', { kw: KW.map(k => ({ k, t: k })), def: defOrder }); if(!ok) return;
    const order = KW.find(k => k.toUpperCase() === String(ok.kw || defOrder).toUpperCase()) || defOrder;
    let path = null;
    if(order === 'Duong'){ const pe = await A.getEnt('Chọn đường đánh số (line, polyline, cung, spline) — cọc gần đầu đường đánh trước:', { filter: e => !!e && !e.grp && ['LINE', 'POLYLINE', 'LWPOLYLINE', 'ARC', 'SPLINE'].includes(e.type) }); if(!pe || !pe.ent) return;
      const e = pe.ent; if(e.type === 'ARC'){ path = []; let a2 = e.a2; while(a2 < e.a1) a2 += 360; for(let i = 0; i <= 32; i++){ const t = (e.a1 + (a2 - e.a1) * i / 32) * Math.PI / 180; path.push([e.cx + e.r * Math.cos(t), e.cy + e.r * Math.sin(t)]); } }
      else { const g = geomOf(e); path = g && g.pts ? g.pts.slice() : (e.vertices || e.pts || []).map(p => [p.x, p.y]); if(g && g.closed && path.length) path.push(path[0]); } }
    const defPrefix = N179.pile.prefix != null ? N179.pile.prefix : (sc.prefix || '');
    const ps = await A.getStr('Tiền tố tên cọc (- = không có tiền tố) <' + (defPrefix.length ? defPrefix : '-') + '>', { def: defPrefix.length ? defPrefix : '-' }); if(!ps) return;
    let prefix = String(ps.str == null || ps.str === '' ? (defPrefix.length ? defPrefix : '-') : ps.str).trim(); if(prefix === '-') prefix = '';
    const defStart = N179.pile.start != null ? N179.pile.start : (sc.start != null ? sc.start : 1);
    const sn = await A.getNum('Số thứ tự bắt đầu <' + defStart + '>', { def: defStart }); if(!sn) return; const start = Math.max(0, Math.round(sn.num != null && isFinite(sn.num) ? sn.num : defStart));
    N179.pile = { prefix, order, start };
    const tq = await A.getPoint('Điểm đặt góc trên trái bảng tọa độ cọc', { kw: [{ k: 'Khong', t: 'Khong' }] }); if(!tq) return;
    const table = tq.pt ? [tq.pt.x, tq.pt.y] : undefined;
    const labelKeys = pileObjs179N(t => t === 'PILENAME').map(e => String(rkv(e).KEY || ''));
    const x = await call('pileName179', { run: sc.run, order, prefix, start, path, table, labelKeys, nod: base.nod });
    const o = pileApply179N(x, 'DVDTOADOCOC: đánh tên ' + sc.count + ' cọc', x.eraseKeys);
    N179.last = { cmd: 'DVDTOADOCOC', kw: kw || 'CHON', res: x, o, scan: sc };
    C.log(x.message);
    const ex = N179.exportAns || await A.getKw('Xuất bảng tọa độ cọc ra tệp', { kw: [{ k: 'Excel', t: 'Excel' }, { k: 'Csv', t: 'Csv' }, { k: 'Khong', t: 'Khong' }], def: 'Khong' });
    const ek = String((ex && (ex.kw || ex)) || 'Khong').toUpperCase();
    if(ek === 'EXCEL' || ek === 'CSV') await pileExport179N(C, Object.assign(pileInput179N([]), { runId: x.runId }), ek === 'CSV' ? 'csv' : 'xlsx');
  }catch(err){ report(C, err, 'DVDTOADOCOC'); } }

DVDCAD.addCommand('DVDTHEPCHO', 'DVD Rebar: thép chờ cột trong móng — chọn tiết diện cột (polyline chữ nhật), hộp thông số, điểm đặt chi tiết thanh', C => cmdStarter179N(C));
DVDCAD.addCommand('DVDMBTHEPCHO', 'DVD Rebar: mặt bằng thép chờ vách / lõi trong đài, móng, móng bè — chấm thép theo vùng, trục / kích thước định vị, tag, mặt cắt đứng', C => cmdWallStarter179N(C));
DVDCAD.addCommand('DVDBOTRICOC', 'DVD Rebar: bố trí cọc theo lưới — hình dạng, cỡ, số hàng / cột, khoảng cách, tên cọc', C => cmdPileLayout179N(C));
DVDCAD.addCommand('DVDTOADOCOC', 'DVD Rebar: tọa độ cọc — đánh tên cọc (Hang / Cot / XY / Duong), bảng tọa độ + thống kê cọc, VeLai, xuất Excel / CSV', C => cmdPileTable179N(C));
for(const c of ['DVDTHEPCHO', 'DVDMBTHEPCHO', 'DVDBOTRICOC', 'DVDTOADOCOC']) MYCMDS.add(c);
// ribbon: Cột / Vách ▾ thêm Mặt bằng thép chờ vách / lõi (trước Tường vây), Móng ▾ thêm Bố trí cọc, Tọa độ cọc (sau Lồng thép cọc), Thép chờ cột (cuối) — như ribbon bản AutoCAD
const NOTYET_DONE179N = ['Thép chờ vách', 'Bố trí / tọa độ cọc', 'Thép chờ cột'];
function pruneNotYet179N(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, j, a) => { if(j % 2) return acc; const t = s.trim(); if(t && !NOTYET_DONE179N.includes(t)) acc.push([t, a[j + 1] || '']); return acc; }, []).map(([t, sep], j, a) => t + (j < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef179N = ribbonDef;
ribbonDef = function(){ const d = ribbonDef179N(); const { m } = RB; pruneNotYet179N();
  try{
    const mb = d.panels.find(p => p.id === 'dvdr-members'); const items = mb ? mb.items : [];
    const col = items.find(x => x.t === 'big' && x.cmd === 'DVDVECOT');
    if(col && Array.isArray(col.menu) && !col.menu.some(x => Array.isArray(x) && x[0] === 'DVDMBTHEPCHO')){ const at = col.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDTUONGVAY');
      col.menu.splice(at >= 0 ? at : col.menu.length, 0, m('DVDMBTHEPCHO', 'Mặt bằng thép chờ vách / lõi', 'Wall / core starter plan', 'POINT')); }
    const fd = items.find(x => x.t === 'big' && x.cmd === 'DVDVEMONGCOC');
    if(fd && Array.isArray(fd.menu) && !fd.menu.some(x => Array.isArray(x) && x[0] === 'DVDTOADOCOC')){ const at = fd.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDCOC');
      fd.menu.splice(at >= 0 ? at + 1 : fd.menu.length, 0, m('DVDBOTRICOC', 'Bố trí cọc', 'Pile layout', 'ARRAYRECT'), m('DVDTOADOCOC', 'Tọa độ cọc', 'Pile coordinates', 'TABLE'));
      fd.menu.push(m('DVDTHEPCHO', 'Thép chờ cột', 'Column starter bars', 'POINT')); }
  }catch(err){ console.warn('dvdrebar ribbon 179 N', err); }
  return d; };
// lưu DXF / DWG: DVDCAD đánh lại handle — handle cọc trong NOD PILECOORDS (<Src> của từng cọc, như DwgStore của AutoCAD) đổi sang handle của tệp đang ghi để AutoCAD
// (DVDTOADOCOC › VeLai / Excel) và lần mở sau nhận đúng cọc (sau khi lưu DVDCAD gán handle mới cho đối tượng trong bộ nhớ — NOD vẫn khớp)
function onSaveNod179N(ev){
  try{ const x = nodXml177('PILECOORDS'); if(!x || !ev || typeof ev.handleOf !== 'function') return; let n = 0;
    const y = x.replace(/<Src>([0-9A-Fa-f]{1,16})<\/Src>/g, (m, h) => { const e = byH(h); const nh = e ? ev.handleOf(e) : null; if(!nh || String(nh).toUpperCase() === h.toUpperCase()) return m; n++; return '<Src>' + String(nh).toUpperCase() + '</Src>'; });
    if(!n) return; const all = (DVDCAD.dictionary('DVDRebar') || []).filter(k => String(k.name).toUpperCase() !== 'PILECOORDS'); const it = []; for(let i = 0; i < y.length; i += 1000) it.push([1, y.slice(i, i + 1000)]);
    DVDCAD.setDictionary('DVDRebar', all.concat([{ name: 'PILECOORDS', type: 'XRECORD', items: it }])); N179.saveRemap = n; }catch(err){ console.warn('dvdrebar 179N save', err); } }
try{ DVDCAD.on('beforeSaveNod', onSaveNod179N); }catch(_){}window.__dvdrebar179N = { state: N179, prune: pruneNotYet179N, shape: shape179N, input: pileInput179N, objs: pileObjs179N };
// ---- hết Đợt 179 N

/* ---- Đợt 179 S (thép): DVDVETHEP (Hinh / Ve / Chon), DVDTHEPTUDO — lõi Pure\Core\W179S (ShapeFit179 nhận dạng mã hình — chung với bản AutoCAD, FreeBar179 vẽ vào bộ
   ghi), RPC shapeLib / shapePreview / shapeBar / freeBarPreview / freeBar / curveBar (Web179S.cs). Tên lệnh, lời nhắc, từ khoá như bản AutoCAD; hộp "Vẽ thép theo hình dạng"
   / "Thanh thép vẽ tự do" thay ShapeForm WinForms. ST179S.auto (e2e): trả lời sẵn hộp thoại. */
const ST179S = { last: null, lib: null, data: { DIA: 12, GRADE: '', KIND: 'CHU', COUNT: 1, SPACING: 0, MEMBER: '', MEMBERCOUNT: 1, NOTE: '' }, code: '01', values: {}, opts: { dims: true, tag: true, dots: false }, auto: null };
const DIAS179S = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40];
function svg179S(polys, opt){
  const o = opt || {}, all = []; for(const p of polys || []) for(const q of p.pts || []) all.push(q);
  if(!all.length) return '<span>(chưa có hình)</span>';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for(const [x, y] of all){ x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0, 1), m = s * 0.08, vb = [x0 - m, -(y1 + m), x1 - x0 + 2 * m || 1, y1 - y0 + 2 * m || 1];
  const sw = s / (o.thin ? 90 : 160);
  return '<svg viewBox="' + vb.join(' ') + '" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">' + polys.map(p => (p.pts || []).length === 1
    ? '<circle cx="' + p.pts[0][0] + '" cy="' + (-p.pts[0][1]) + '" r="' + sw * 3 + '" fill="' + (p.color || '#c00') + '"/>'
    : '<polyline fill="none" stroke="' + (p.color || '#c00') + '" stroke-width="' + sw * (p.w || 1) + '" stroke-linejoin="round" points="' + (p.pts || []).concat(p.closed && p.pts.length ? [p.pts[0]] : []).map(([x, y]) => x + ',' + (-y)).join(' ') + '"/>').join('') + '</svg>'; }
/** các ô dữ liệu thép (Φ, mác, loại, số lượng, khoảng rải, cấu kiện, số cấu kiện, ghi chú) — chung cho ba hộp */
function dataFields179S(d, kinds){
  const opt = (v, cur, t) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(t == null ? v : t) + '</option>';
  return '<div style="display:grid;grid-template-columns:auto 1fr auto 1fr;gap:4px 8px;align-items:center">'
    + '<label>Đường kính Φ</label><select data-d="DIA">' + DIAS179S.map(x => opt(x, d.DIA, 'Φ' + x)).join('') + '</select>'
    + '<label>Mác thép</label><input data-d="GRADE" placeholder="theo Φ (Cài đặt)" value="' + esc(d.GRADE || '') + '">'
    + '<label>Loại thép</label><select data-d="KIND">' + (kinds || [{ k: 'CHU', t: 'Thép chủ' }, { k: 'DAI', t: 'Thép đai' }]).map(k => opt(k.k, d.KIND, k.t)).join('') + '</select>'
    + '<label>Số lượng / CK</label><input data-d="COUNT" type="number" min="1" value="' + esc(d.COUNT || 1) + '">'
    + '<label>Khoảng rải a (mm)</label><input data-d="SPACING" type="number" min="0" value="' + esc(d.SPACING || 0) + '">'
    + '<label>Cấu kiện</label><input data-d="MEMBER" value="' + esc(d.MEMBER || '') + '">'
    + '<label>Số cấu kiện</label><input data-d="MEMBERCOUNT" type="number" min="1" value="' + esc(d.MEMBERCOUNT || 1) + '">'
    + '<label>Ghi chú</label><input data-d="NOTE" value="' + esc(d.NOTE || '') + '"></div>'; }
function readData179S(root, d){
  const o = Object.assign({}, d);
  for(const el of root.querySelectorAll('[data-d]')){ const k = el.getAttribute('data-d'), v = el.value.trim(); o[k] = ['DIA', 'COUNT', 'SPACING', 'MEMBERCOUNT'].includes(k) ? (+v || 0) : v; }
  if(!(o.COUNT >= 1)) o.COUNT = 1; if(!(o.MEMBERCOUNT >= 1)) o.MEMBERCOUNT = 1; return o; }
const dataOut179S = d => { const o = {}; for(const [k, v] of Object.entries(d || {})) if(v !== '' && v != null) o[k] = v; return o; };
async function lib179S(){ if(!ST179S.lib) ST179S.lib = await call('shapeLib', { dia: ST179S.data.DIA }); return ST179S.lib; }
/** run176 nhưng cho phép bản vẽ chưa có thép */
async function run179S(C, cmd, method, params, label){
  const res = await call(method, Object.assign({ items: items176() }, params || {}));
  const r = applyRes(res, cmd + (label ? ': ' + label : ''));
  ST179S.last = { cmd, method, res, r };
  C.log(cmd + ': ' + ((res && res.message) || '') + (r.add || r.mod || r.del ? ' · thêm ' + r.add + ', sửa ' + r.mod + ', xoá ' + r.del + ' đối tượng (U: trả lại)' : ''));
  return res; }
/** đường rải (khoảng rải > 0): hai điểm, Enter bỏ qua */
async function dist179S(d){
  if(!(d.SPACING > 0)) return undefined;
  const a = await A.getPoint('Điểm đầu đường rải thép (Enter để bỏ qua):', { rubber: false }); if(!a || !a.pt) return undefined;
  const b = await A.getPoint('Điểm cuối đường rải thép:', { base: a.pt }); if(!b || !b.pt) return undefined;
  return { p1: [a.pt.x, a.pt.y], p2: [b.pt.x, b.pt.y] }; }

// ---------- hộp "Vẽ thép theo hình dạng" (ShapeForm › thư viện hình): hình, kích thước Ln, xem trước + chiều dài cắt, dữ liệu thép, ghi kích thước / tag / vẽ chấm
async function shapeDlg179S(){
  if(ST179S.auto){ const a = ST179S.auto; return { code: a.code || ST179S.code, values: a.values || null, data: Object.assign({}, ST179S.data, a.data || {}), opts: Object.assign({}, ST179S.opts, a.opts || {}) }; }
  const lib = await lib179S(), shapes = lib.shapes.filter(s => (s.params || []).length);
  let cur = shapes.find(s => s.code === ST179S.code) || shapes[0];
  const vals = code => (ST179S.values[code] || (shapes.find(s => s.code === code) || {}).defaults || []).slice();
  let root = null, v = vals(cur.code), data = Object.assign({}, ST179S.data), opts = Object.assign({}, ST179S.opts), seq = 0;
  const thumbs = shapes.map(s => '<button data-sh="' + esc(s.code) + '" title="' + esc(s.display + ' — ' + s.name) + '" style="width:74px;height:66px;padding:2px;display:flex;flex-direction:column;align-items:center;gap:1px'
    + (s.code === cur.code ? ';outline:2px solid #2f6fb0' : '') + '"><div style="width:64px;height:44px;background:#fff">' + svg179S([{ pts: s.pts, closed: s.closed }], { thin: true }) + '</div><small>' + esc(s.display) + '</small></button>').join('');
  const params = () => '<div style="display:grid;grid-template-columns:auto 1fr;gap:3px 8px;align-items:center">' + cur.params.map((p, i) => '<label title="' + esc((cur.hints || [])[i] || '') + '">' + esc(p) + ' (mm)</label><input data-v="' + i + '" type="number" value="' + esc(v[i]) + '">').join('') + '</div>';
  const html = CSS + '<div class="dvdr-pd" translate="no"><div class="fm"><div data-lib style="display:flex;flex-wrap:wrap;gap:3px;max-height:220px;overflow:auto;margin-bottom:6px">' + thumbs + '</div>'
    + '<div style="margin:4px 0"><b data-name>' + esc(cur.display + ' — ' + cur.name) + '</b></div><div data-params>' + params() + '</div><hr style="border-color:#3a4658">'
    + dataFields179S(data, lib.kinds) + '<div style="margin-top:6px;display:flex;gap:12px;flex-wrap:wrap">'
    + '<label><input type="checkbox" data-o="dims"' + (opts.dims ? ' checked' : '') + '> Ghi kích thước từng đoạn</label><label><input type="checkbox" data-o="tag"' + (opts.tag ? ' checked' : '') + '> Tag</label>'
    + '<label><input type="checkbox" data-o="dots"' + (opts.dots ? ' checked' : '') + '> Vẽ chấm thép (thép trong mặt cắt)</label></div></div>'
    + '<div class="pv"><div class="pvb" data-pv></div><div data-info style="white-space:normal"></div></div></div>';
  const refresh = async () => { if(!root) return; const my = ++seq; data = readData179S(root, data);
    for(const el of root.querySelectorAll('[data-v]')) v[+el.getAttribute('data-v')] = +el.value || 0;
    try{ const r = await call('shapePreview', { code: cur.code, values: v, data: dataOut179S(data) }); if(my !== seq) return;
      root.querySelector('[data-pv]').innerHTML = svg179S([{ pts: r.pts, closed: r.closed, w: 1.6 }]);
      root.querySelector('[data-info]').innerHTML = (r.error ? '<span style="color:#ff8080">' + esc(r.error) + '</span>' : 'Chiều dài cắt L = <b>' + fmtN(r.cut, 0) + ' mm</b>') + '<br><span style="color:#9aa4b2">' + esc(r.describe) + '</span>'; }
    catch(err){ root.querySelector('[data-info]').textContent = String(err && err.message || err); } };
  const ok = await new Promise(res => { A.dialog({ title: 'Vẽ thép theo hình dạng (DVDVETHEP)', wide: true, html, okText: 'Vẽ', cancelText: 'Đóng', help: false,
    onOpen: r => { root = r; const md = r.querySelector('.modal'); if(md){ md.style.width = 'min(1100px, calc(100vw - 40px))'; md.style.maxWidth = 'none'; }
      r.querySelector('[data-lib]').onclick = ev => { const b = ev.target.closest('[data-sh]'); if(!b) return; ST179S.values[cur.code] = v.slice(); cur = shapes.find(s => s.code === b.getAttribute('data-sh')) || cur; v = vals(cur.code);
        for(const x of r.querySelectorAll('[data-sh]')) x.style.outline = x === b ? '2px solid #2f6fb0' : ''; r.querySelector('[data-name]').textContent = cur.display + ' — ' + cur.name;
        r.querySelector('[data-params]').innerHTML = params(); if(cur.kind){ const k = r.querySelector('[data-d="KIND"]'); if(k) k.value = cur.kind; } refresh(); };
      r.addEventListener('input', ev => { if(ev.target.matches('[data-v],[data-d]')) refresh(); }); r.addEventListener('change', ev => { if(ev.target.matches('[data-d]')) refresh(); }); refresh(); },
    ok: () => { data = readData179S(root, data); for(const el of root.querySelectorAll('[data-v]')) v[+el.getAttribute('data-v')] = +el.value || 0; for(const el of root.querySelectorAll('[data-o]')) opts[el.getAttribute('data-o')] = el.checked; res(true); },
    cancel: () => res(false) }); });
  if(!ok) return null;
  ST179S.code = cur.code; ST179S.values[cur.code] = v.slice(); ST179S.data = Object.assign({}, data, { MARK: '', NOTE: '' }); ST179S.opts = Object.assign({}, opts);
  return { code: cur.code, values: v, data, opts, shape: cur }; }
async function drawShaped179S(C){
  const f = await shapeDlg179S(); if(!f) return;
  const base = { code: f.code, values: f.values, data: dataOut179S(f.data), dims: !!f.opts.dims, tag: !!f.opts.tag };
  if(f.opts.dots){ const dots = [];
    for(;;){ let p; try{ p = await A.getPoint(dots.length ? 'Vị trí chấm tiếp theo (đã vẽ ' + dots.length + ', Enter để kết thúc):' : 'Vị trí chấm thép:', { rubber: false, preview: (g, q) => { for(const d of dots.concat([[q.x, q.y]])) g.poly([{ x: d[0] - 5, y: d[1] }, { x: d[0] + 5, y: d[1] }, { x: d[0], y: d[1] + 5 }, { x: d[0], y: d[1] - 5 }], true); } }); }catch(err){ if(isEsc176(err)) break; throw err; }
      if(!p || !p.pt) break; dots.push([p.pt.x, p.pt.y]); }
    if(!dots.length) return;
    await run179S(C, 'DVDVETHEP', 'shapeBar', Object.assign(base, { dots }), dots.length + ' chấm'); return; }
  const pv = await call('shapePreview', { code: f.code, values: f.values, data: base.data });
  const shapeAt = (q, ang) => (pv.pts || []).map(([x, y]) => { const c = Math.cos(ang || 0), s = Math.sin(ang || 0); return { x: q.x + x * c - y * s, y: q.y + x * s + y * c }; });
  const ins = await A.getPoint('Điểm chèn thanh thép hình ' + ((f.shape && f.shape.display) || f.code) + ' (điểm đầu của hình):', { rubber: false, preview: (g, q) => g.poly(shapeAt(q, 0), !!pv.closed) }); if(!ins || !ins.pt) return;
  const ap = await A.getPoint('Góc xoay <0>:', { base: ins.pt, preview: (g, q) => g.poly(shapeAt(ins.pt, Math.atan2(q.y - ins.pt.y, q.x - ins.pt.x)), !!pv.closed) });
  const angle = ap && ap.pt ? Math.atan2(ap.pt.y - ins.pt.y, ap.pt.x - ins.pt.x) : 0;
  const dist = await dist179S(f.data);
  await run179S(C, 'DVDVETHEP', 'shapeBar', Object.assign(base, { at: [ins.pt.x, ins.pt.y], angle, dist }), 'hình ' + f.code); }

// ---------- vẽ như PLINE: đoạn thẳng, Cung (tiếp tuyến đoạn trước), Dong, HoanTac (PlinePrompt.Draw của bản AutoCAD)
const bulgeTan179S = (t, a, b) => { const cx = b[0] - a[0], cy = b[1] - a[1]; const phi = Math.atan2(t[0] * cy - t[1] * cx, t[0] * cx + t[1] * cy); return Math.tan(phi / 2); };
function sample179S(P, closed){ const out = []; const n = P.length, segs = closed ? n : n - 1; if(!n) return out; out.push({ x: P[0][0], y: P[0][1] });
  for(let i = 0; i < segs; i++){ const a = P[i], b = P[(i + 1) % n], bl = a[2] || 0; if(Math.abs(bl) < 1e-9){ out.push({ x: b[0], y: b[1] }); continue; }
    const cx = b[0] - a[0], cy = b[1] - a[1], th = 4 * Math.atan(bl), mx = (a[0] + b[0]) / 2 + cy / 2 * bl, my = (a[1] + b[1]) / 2 - cx / 2 * bl;
    const ch = Math.hypot(cx, cy), r = ch / (2 * Math.sin(Math.abs(th) / 2)), ux = mx - (a[0] + b[0]) / 2, uy = my - (a[1] + b[1]) / 2, ul = Math.hypot(ux, uy) || 1;
    const ox = mx - ux / ul * r, oy = my - uy / ul * r, a0 = Math.atan2(a[1] - oy, a[0] - ox);
    for(let j = 1; j <= 16; j++){ const t = a0 + th * j / 16; out.push(j === 16 ? { x: b[0], y: b[1] } : { x: ox + r * Math.cos(t), y: oy + r * Math.sin(t) }); } }
  return out; }
function endTan179S(P){ const n = P.length; if(n < 2) return [1, 0]; const a = P[n - 2], b = P[n - 1], bl = a[2] || 0, cx = b[0] - a[0], cy = b[1] - a[1], L = Math.hypot(cx, cy) || 1, t = 2 * Math.atan(bl);
  return [(cx * Math.cos(t) - cy * Math.sin(t)) / L, (cx * Math.sin(t) + cy * Math.cos(t)) / L]; }
async function plinePts179S(first){
  if(ST179S.auto && ST179S.auto.pts) return { pts: ST179S.auto.pts.map(p => p.slice()), closed: !!ST179S.auto.closed };
  const p0 = await A.getPoint(first, { rubber: false }); if(!p0 || !p0.pt) return null;
  const P = [[p0.pt.x, p0.pt.y, 0]]; let arc = false, closed = false;
  for(;;){
    const last = P[P.length - 1], kw = [arc ? { k: 'Thang', t: 'Thang' } : { k: 'Cung', t: 'Cung' }];
    if(P.length >= 3) kw.push({ k: 'Dong', t: 'Dong' }); if(P.length >= 2) kw.push({ k: 'HoanTac', t: 'HoanTac' });
    const nextPts = q => { const Q = P.map(x => x.slice()); if(arc) Q[Q.length - 1][2] = bulgeTan179S(endTan179S(Q), Q[Q.length - 1], [q.x, q.y]); Q.push([q.x, q.y, 0]); return Q; };
    let q; try{ q = await A.getPoint(arc ? 'Điểm cuối cung (Thang / HoanTac, Enter để kết thúc):' : 'Điểm tiếp theo (Cung / Dong / HoanTac, Enter để kết thúc):', { base: { x: last[0], y: last[1] }, rubber: false, kw, preview: (g, p) => g.poly(sample179S(nextPts(p), false), false) }); }
    catch(err){ if(isEsc176(err)) return null; throw err; }
    if(!q) break;
    const k = String(q.kw || '').toUpperCase();
    if(k === 'CUNG'){ arc = true; continue; } if(k === 'THANG'){ arc = false; continue; }
    if(k === 'HOANTAC'){ if(P.length > 1){ P.pop(); P[P.length - 1][2] = 0; } continue; }
    if(k === 'DONG'){ closed = true; break; }
    if(!q.pt) break;
    if(Math.hypot(q.pt.x - last[0], q.pt.y - last[1]) < 1e-6) continue;
    if(arc) last[2] = bulgeTan179S(endTan179S(P), last, [q.pt.x, q.pt.y]);
    P.push([q.pt.x, q.pt.y, 0]); }
  if(P.length < 2) return null;
  return { pts: P, closed }; }

// ---------- hộp "Thanh thép vẽ tự do" (ShapeForm.ForNewFree): xem trước, chiều dài cắt, mã hình nhận dạng; dữ liệu thép; ghi kích thước / tag
async function freeDlg179S(pts, closed){
  const lib = await lib179S().catch(() => ({ kinds: null }));
  let data = Object.assign({}, ST179S.data), opts = { dims: ST179S.opts.dims, tag: ST179S.opts.tag }, root = null, seq = 0;
  if(ST179S.auto){ data = Object.assign(data, ST179S.auto.data || {}); Object.assign(opts, ST179S.auto.opts || {}); return { data, opts }; }
  const html = CSS + '<div class="dvdr-pd" translate="no"><div class="fm">' + dataFields179S(data, lib.kinds) + '<div style="margin-top:6px;display:flex;gap:12px">'
    + '<label><input type="checkbox" data-o="dims"' + (opts.dims ? ' checked' : '') + '> Ghi kích thước từng đoạn</label><label><input type="checkbox" data-o="tag"' + (opts.tag ? ' checked' : '') + '> Tag</label></div></div>'
    + '<div class="pv"><div class="pvb" data-pv></div><div data-info style="white-space:normal"></div></div></div>';
  const refresh = async () => { if(!root) return; const my = ++seq; data = readData179S(root, data);
    try{ const r = await call('freeBarPreview', { pts, closed, data: dataOut179S(data) }); if(my !== seq) return;
      root.querySelector('[data-pv]').innerHTML = svg179S([{ pts: r.pts, closed, w: 1.6 }]);
      root.querySelector('[data-info]').innerHTML = 'Chiều dài cắt L = <b>' + fmtN(r.cut, 0) + ' mm</b><br>' + esc(r.describe); }
    catch(err){ root.querySelector('[data-info]').textContent = String(err && err.message || err); } };
  const ok = await new Promise(res => { A.dialog({ title: 'Thanh thép vẽ tự do (DVDTHEPTUDO)', wide: true, html, okText: 'Vẽ', cancelText: 'Đóng', help: false,
    onOpen: r => { root = r; r.addEventListener('input', refresh); r.addEventListener('change', refresh); refresh(); },
    ok: () => { data = readData179S(root, data); for(const el of root.querySelectorAll('[data-o]')) opts[el.getAttribute('data-o')] = el.checked; res(true); }, cancel: () => res(false) }); });
  return ok ? { data, opts } : null; }
async function drawFree179S(C, cmd){
  const r = await plinePts179S('Điểm đầu thanh thép:'); if(!r) return;
  const f = await freeDlg179S(r.pts, r.closed); if(!f){ C.log('*Hủy* — chưa vẽ thanh thép.'); return; }
  ST179S.data = Object.assign({}, f.data, { MARK: '', NOTE: '' }); ST179S.opts.dims = f.opts.dims; ST179S.opts.tag = f.opts.tag;
  const dist = await dist179S(f.data);
  await run179S(C, cmd, 'freeBar', { pts: r.pts, closed: r.closed, data: dataOut179S(f.data), dims: !!f.opts.dims, tag: !!f.opts.tag, dist }, (r.pts.length - (r.closed ? 0 : 1)) + ' đoạn'); }
async function cmdFreeBar179S(C){
  try{ if(!(await need177(C, 'freeBar', 'DVDTHEPTUDO'))) return; await drawFree179S(C, 'DVDTHEPTUDO'); }
  catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDTHEPTUDO'); } }

// ---------- DVDVETHEP › Chon: Line / Polyline / Arc có sẵn → thép (giữ đối tượng), đường rải, tag
async function dataDlg179S(n){
  if(ST179S.auto) return Object.assign({}, ST179S.data, ST179S.auto.data || {});
  const lib = await lib179S().catch(() => ({ kinds: null })); let root = null, data = Object.assign({}, ST179S.data, { MARK: '' });
  const ok = await new Promise(res => A.dialog({ title: 'Thông tin thanh thép — khai báo thép cho ' + n + ' đối tượng', html: CSS + '<div translate="no" style="min-width:520px">' + dataFields179S(data, lib.kinds) + '</div>', okText: 'OK', help: false,
    onOpen: r => { root = r; }, ok: () => { data = readData179S(root, data); res(true); }, cancel: () => res(false) }));
  return ok ? data : null; }
async function pickCurves179S(C){
  const sel = ((await A.getSel('Chọn Line/Polyline/Arc làm thép:', { filter: e => ['LINE', 'POLYLINE', 'LWPOLYLINE', 'ARC'].includes(e.type) && !e.grp && !barOf(e) && !(rx(e) && rtype(e)) })) || {}).sel || [];
  if(!sel.length) return;
  const data = await dataDlg179S(sel.length); if(!data) return;
  ST179S.data = Object.assign({}, data, { MARK: '', NOTE: '' });
  const p = { curves: sel.map(e => ({ handle: ensureH(e), geom: geomOf(e) })), data: dataOut179S(data) };
  if(sel.length === 1){ p.dist = await dist179S(data);
    const y = ST179S.auto ? { kw: ST179S.auto.tagAt ? 'Co' : 'Khong' } : await A.getKw('Tạo tag cho thanh thép?', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Co' });
    if(kwOf177(y) !== 'KHONG'){ const t = ST179S.auto && ST179S.auto.tagAt ? { pt: { x: ST179S.auto.tagAt[0], y: ST179S.auto.tagAt[1] } } : await A.getPoint('Chọn vị trí đặt tag:', { rubber: false }); if(t && t.pt) p.tagAt = [t.pt.x, t.pt.y]; } }
  await run179S(C, 'DVDVETHEP', 'curveBar', p, sel.length + ' đối tượng'); }
async function cmdDrawRebar179S(C){
  try{
    if(!(await need177(C, 'shapeBar', 'DVDVETHEP'))) return;
    const y = ST179S.auto && ST179S.auto.mode ? { kw: ST179S.auto.mode } : await A.getKw('Vẽ thép theo hình dạng, vẽ tự do hoặc chọn đối tượng có sẵn', { kw: [{ k: 'Hinh', t: 'Hinh' }, { k: 'Ve', t: 'Ve' }, { k: 'Chon', t: 'Chon' }], def: 'Hinh' });
    const k = kwOf177(y) || 'HINH';
    if(k === 'VE') return await drawFree179S(C, 'DVDVETHEP');
    if(k === 'CHON') return await pickCurves179S(C);
    await drawShaped179S(C);
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDVETHEP'); } }
DVDCAD.addCommand('DVDVETHEP', 'DVD Rebar: vẽ thép theo hình dạng (thư viện hình mã số), vẽ tự do hoặc chọn Line / Polyline / Arc có sẵn làm thép', C => cmdDrawRebar179S(C), { aliases: ['VT'] });
DVDCAD.addCommand('DVDTHEPTUDO', 'DVD Rebar: thanh thép vẽ tự do như PLINE (đoạn thẳng, Cung, Dong) — mã hình nhận dạng, kích thước đoạn, tag, số hiệu, thống kê', C => cmdFreeBar179S(C));
// ---- hết Đợt 179 S (thép)
/* ---- Đợt 179 S (sàn): gia cường sàn — DVDGCLOMO (lỗ mở), DVDGCGOC (góc sàn), DVDGCTUONG (dưới tường), DVDGCTUDONG (tự động theo nhịp). Lõi SlabExtras / SlabReinforce
   (cùng hàm bản AutoCAD gọi), ô sàn = đường bao SLAB của bản vẽ (SlabRead179), RPC slabExtraSheet / slabExtra (Web179SSlab.cs). Hộp thông số dựng từ bảng thông số của lõi
   (như SlabPreview.EditWithPreset3D bản AutoCAD, không có hình xem trước 3D); thông số nhớ trong phiên như _opening / _corner / _wall / _autoExtra. */
const GC179S = { xml: {}, last: null };
const slabOutlines179S = () => ME().filter(e => e && e.type === 'POLYLINE' && e.closed && !e.grp && rtype(e) === 'SLAB');
const slabItems179S = L => (L || slabOutlines179S()).map(e => ({ handle: ensureH(e), geom: geomOf(e), xdata: rx(e) }));
/** hộp thông số dựng từ bảng thông số (sheet) của lõi: mỗi ô sửa gọi slabExtraSheet { set } → XML mới + lỗi tại ô */
async function sheetDlg179S(op, title, sub){
  if(ST179S.auto && ST179S.auto.gc){ const a = ST179S.auto.gc; let x = await call('slabExtraSheet', { op, xml: GC179S.xml[op] });
    for(const [field, text] of Object.entries(a[op] || {})) x = await call('slabExtraSheet', { op, xml: x.xml, set: { field, text: String(text) } });
    if(x.error) throw new CoreError('invalid', x.error); GC179S.xml[op] = x.xml; return x.xml; }
  let st = await call('slabExtraSheet', { op, xml: GC179S.xml[op] }), root = null;
  const body = () => { const F = st.sheet.fields || [], groups = [...new Set(F.map(f => f.group || ''))];
    return (sub ? '<div style="margin-bottom:6px;color:#9aa4b2;white-space:normal">' + esc(sub) + '</div>' : '') + groups.map(g => '<div class="card"><h4><span>' + esc(g || 'Thông số') + '</span></h4>'
      + F.filter(f => (f.group || '') === g).map(f => { const id = 'f179_' + f.name, dis = !f.enabled || f.readonly || !f.settable ? ' disabled' : '';
        const inp = f.kind === 'bool' ? '<input type="checkbox" data-f="' + esc(f.name) + '"' + (/^(true|1|có)$/i.test(String(f.value)) ? ' checked' : '') + dis + '>'
          : f.choices && f.choices.length ? '<select data-f="' + esc(f.name) + '"' + dis + '>' + f.choices.map(c => '<option' + (String(c) === String(f.value) ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>'
          : '<input type="text" data-f="' + esc(f.name) + '" value="' + esc(f.value) + '"' + dis + '>';
        return '<div class="row' + (f.enabled ? '' : ' off') + '" title="' + esc(f.description || '') + '"><label for="' + id + '">' + esc(f.label) + '</label>' + inp + '<span class="u">' + esc(f.unit || '') + '</span></div>'; }).join('') + '</div>').join('')
      + '<div class="val" data-err>' + esc(st.fieldError || st.error || '') + '</div>'; };
  const ok = await new Promise(res => { A.dialog({ title, wide: true, html: CSS + '<div class="dvdr-pd" translate="no" style="min-height:0"><div class="fm" data-body>' + body() + '</div></div>', okText: 'Vẽ', cancelText: 'Đóng', help: false,
    onOpen: r => { root = r; r.addEventListener('change', async ev => { const el = ev.target.closest('[data-f]'); if(!el) return;
      try{ st = await call('slabExtraSheet', { op, xml: st.xml, set: { field: el.getAttribute('data-f'), text: el.type === 'checkbox' ? (el.checked ? 'True' : 'False') : el.value } });
        r.querySelector('[data-body]').innerHTML = body(); }catch(err){ const e = r.querySelector('[data-err]'); if(e) e.textContent = String(err && err.message || err); } }); },
    ok: () => res(st.error ? 'err' : true), cancel: () => res(false) }); });
  if(ok === 'err'){ A.log ? A.log(title + ': ' + st.error) : DVDCAD.log(title + ': ' + st.error); return null; }
  if(!ok) return null; GC179S.xml[op] = st.xml; return st.xml; }
async function runGc179S(C, cmd, op, params, label){
  const res = await run179S(C, cmd, 'slabExtra', Object.assign({ op, xml: GC179S.xml[op], slabs: slabItems179S() }, params), label);
  GC179S.last = { cmd, op, res }; return res; }
// ---------- DVDGCLOMO: hai góc lỗ mở → hộp "Gia cường lỗ mở" → thép cạnh lỗ + xiên góc (ô sàn chứa lỗ: không vượt ra ngoài ô)
async function cmdGcOpening179S(C){
  try{
    if(!(await need177(C, 'slabExtra', 'DVDGCLOMO'))) return;
    const c1 = await A.getPoint('Góc thứ nhất của lỗ mở', { rubber: false, kw: [{ k: 'ChonSan', t: 'ChonSan' }, { k: 'TuDong', t: 'TuDong' }] }); if(!c1) return;
    if(c1.kw){ C.log('DVDGCLOMO › ' + c1.kw + ': gia cường hàng loạt lỗ mở trong ô sàn — chưa có trên bản web (bản AutoCAD: SlabOpenings125). Chọn hai góc từng lỗ.'); return; }
    if(!c1.pt) return;
    const c2 = await A.getPoint('Góc đối diện của lỗ mở', { base: c1.pt, rubber: false, preview: (g, p) => g.poly([c1.pt, { x: p.x, y: c1.pt.y }, p, { x: c1.pt.x, y: p.y }], true) }); if(!c2 || !c2.pt) return;
    if(Math.abs(c2.pt.x - c1.pt.x) < 1 || Math.abs(c2.pt.y - c1.pt.y) < 1){ C.log('Kích thước lỗ mở không hợp lệ.'); return; }
    if(!(await sheetDlg179S('opening', 'Gia cường lỗ mở (DVDGCLOMO)', 'Lỗ mở ' + fmtN(Math.abs(c2.pt.x - c1.pt.x), 0) + ' x ' + fmtN(Math.abs(c2.pt.y - c1.pt.y), 0)))) return;
    await runGc179S(C, 'DVDGCLOMO', 'opening', { c1: [c1.pt.x, c1.pt.y], c2: [c2.pt.x, c2.pt.y] }, 'lỗ mở');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDGCLOMO'); } }
// ---------- DVDGCGOC: điểm góc sàn + điểm bên trong (hướng gia cường)
async function cmdGcCorner179S(C){
  try{
    if(!(await need177(C, 'slabExtra', 'DVDGCGOC'))) return;
    const c = await A.getPoint('Chọn điểm góc sàn', { rubber: false }); if(!c || !c.pt) return;
    const q = await A.getPoint('Chọn điểm bên trong sàn (hướng gia cường)', { base: c.pt }); if(!q || !q.pt) return;
    if(Math.hypot(q.pt.x - c.pt.x, q.pt.y - c.pt.y) < 1) return;
    if(!(await sheetDlg179S('corner', 'Gia cường góc sàn (DVDGCGOC)', 'Thép gia cường góc sàn: thanh vuông góc phân giác, từ góc vào trong ô'))) return;
    await runGc179S(C, 'DVDGCGOC', 'corner', { corner: [c.pt.x, c.pt.y], inside: [q.pt.x, q.pt.y] }, 'góc sàn');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDGCGOC'); } }
// ---------- DVDGCTUONG: điểm đầu / cuối tường xây trên sàn
async function cmdGcWall179S(C){
  try{
    if(!(await need177(C, 'slabExtra', 'DVDGCTUONG'))) return;
    const a = await A.getPoint('Điểm đầu tường', { rubber: false }); if(!a || !a.pt) return;
    const b = await A.getPoint('Điểm cuối tường', { base: a.pt }); if(!b || !b.pt) return;
    if(Math.hypot(b.pt.x - a.pt.x, b.pt.y - a.pt.y) < 1) return;
    if(!(await sheetDlg179S('wall', 'Gia cường dưới tường (DVDGCTUONG)', 'Tường dài ' + fmtN(Math.hypot(b.pt.x - a.pt.x, b.pt.y - a.pt.y), 0) + ' mm'))) return;
    await runGc179S(C, 'DVDGCTUONG', 'wall', { a: [a.pt.x, a.pt.y], b: [b.pt.x, b.pt.y] }, 'dưới tường');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDGCTUONG'); } }
// ---------- DVDGCTUDONG: hộp thông số trước, rồi chọn các ô sàn (đường bao SLAB; chọn sẵn được)
async function cmdGcAuto179S(C){
  try{
    if(!(await need177(C, 'slabExtra', 'DVDGCTUDONG'))) return;
    if(!(await sheetDlg179S('auto', 'Tạo gia cường tự động (DVDGCTUDONG)', 'Lớp trên tại 2 đầu nhịp, lớp dưới giữa nhịp (L = nhịp theo phương thanh) — bấm Vẽ rồi chọn các ô sàn'))) return;
    const sel = ((await A.getSel('Lựa chọn bản vẽ sàn để tạo thép gia cường', { filter: e => e.type === 'POLYLINE' && rtype(e) === 'SLAB' })) || {}).sel || [];
    const L = [...new Set(sel)].filter(e => rtype(e) === 'SLAB'); if(!L.length){ C.log('DVDGCTUDONG: chưa chọn ô sàn nào (đường bao ô sàn DVD Rebar).'); return; }
    await runGc179S(C, 'DVDGCTUDONG', 'auto', { targets: L.map(e => ensureH(e)) }, L.length + ' ô sàn');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDGCTUDONG'); } }
DVDCAD.addCommand('DVDGCLOMO', 'DVD Rebar: gia cường lỗ mở sàn — thép cạnh lỗ + thép xiên góc (ô sàn chứa lỗ)', C => cmdGcOpening179S(C));
DVDCAD.addCommand('DVDGCGOC', 'DVD Rebar: gia cường góc sàn (thép lớp trên vuông góc phân giác)', C => cmdGcCorner179S(C));
DVDCAD.addCommand('DVDGCTUONG', 'DVD Rebar: gia cường sàn dưới tường xây', C => cmdGcWall179S(C));
DVDCAD.addCommand('DVDGCTUDONG', 'DVD Rebar: tạo gia cường tự động cho các ô sàn chọn (lớp trên 2 đầu nhịp, lớp dưới giữa nhịp)', C => cmdGcAuto179S(C));
// ---- hết Đợt 179 S (sàn)

/* ---- Đợt 179 S (móng): DVDTHEPMONG — thép lưới đáy móng trong đường bao chọn (polyline kín): lõi FootingMesh.DrawCore (bản AutoCAD gọi cùng thân), RPC footMesh;
   hộp "Thép lưới móng" dựng từ bảng thông số lõi (slabExtraSheet op footmesh). */
async function cmdFootMesh179S(C){
  try{
    if(!(await need177(C, 'footMesh', 'DVDTHEPMONG'))) return;
    const r = ST179S.auto && ST179S.auto.ent ? { ent: DVDCAD.byOid(ST179S.auto.ent) } : await A.getEnt('Chọn đường bao móng (polyline kín):', { filter: e => e.type === 'POLYLINE' }); if(!r || !r.ent) return;
    const g = geomOf(r.ent), P = g.pts || [];
    const closed = !!g.closed || (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-6);
    if(!closed){ C.log('Polyline phải là đường kín.'); return; }
    if(!(await sheetDlg179S('footmesh', 'Thép lưới móng (DVDTHEPMONG)', 'Thép lưới đáy móng trong đường bao đã chọn: thép phương X / Y, lớp bảo vệ, móc.'))) return;
    const res = await run179S(C, 'DVDTHEPMONG', 'footMesh', { xml: GC179S.xml.footmesh, outline: g }, 'lưới móng');
    GC179S.last = { cmd: 'DVDTHEPMONG', res };
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDTHEPMONG'); } }
DVDCAD.addCommand('DVDTHEPMONG', 'DVD Rebar: thép lưới đáy móng cho đường bao chọn (polyline kín) — phương X / Y, lớp bảo vệ, móc, đường rải, tag', C => cmdFootMesh179S(C));
// ---- hết Đợt 179 S (móng)

/* ---- Đợt 179 S (sàn): DVDXDSAN › Slab / Cantilever — khai báo polyline kín thành ô sàn (lớp sàn, nhãn "S1 (h=120)", XData SLAB như bản AutoCAD; tên tự đặt / tăng dần
   trên xuống, trái sang phải), cờ ô công xôn; lõi SlabDefine179, RPC slabDefine. Hole / Column / Beam (mô hình sàn): chỉ bản AutoCAD. */
const SLD179S = { thick: 120, toc: 0, last: null };
async function cmdSlabDefine179S(C){
  try{
    if(!(await need177(C, 'slabDefine', 'DVDXDSAN'))) return;
    const y = await A.getKw('Chọn loại cấu kiện để gán dữ liệu', { kw: [{ k: 'Slab', t: 'Slab' }, { k: 'Hole', t: 'Hole' }, { k: 'Column', t: 'Column' }, { k: 'Beam', t: 'Beam' }, { k: 'Cantilever', t: 'Cantilever' }], def: 'Slab' });
    const k = kwOf177(y) || 'SLAB';
    if(k === 'HOLE' || k === 'COLUMN' || k === 'BEAM'){ C.log('DVDXDSAN › ' + y.kw + ': gán lỗ mở / cột / dầm của mô hình sàn — chưa có trên bản web (bản AutoCAD: SlabModelBuilder).'); return; }
    const slabEnts = slabOutlines179S(), lbls = ME().filter(e => e && !e.grp && rtype(e) === 'SLABLABEL');
    const pack = L => { const hs = new Set(L.map(e => ensureH(e).toUpperCase())); return { outlines: slabItems179S(L),
      labels: lbls.filter(t => hs.has(String(rkv(t).SLAB || '').toUpperCase())).map(t => ({ handle: ensureH(t), geom: geomOf(t), xdata: rx(t) })),
      others: slabItems179S(slabEnts.filter(e => !hs.has(ensureH(e).toUpperCase()))) }; };
    if(k === 'CANTILEVER'){
      const sel = ((await A.getSel('Chọn các ô sàn', { filter: e => e.type === 'POLYLINE' && !!e.closed })) || {}).sel || [];
      const L = [...new Set(sel)].filter(e => e.type === 'POLYLINE' && !e.grp); if(!L.length) return;
      const z = await A.getKw('Ô công xôn (một cạnh gối, các cạnh khác tự do)', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }, { k: 'TuDong', t: 'TuDong' }], def: 'Co' });
      const zk = kwOf177(z) || 'CO';
      const res = await run179S(C, 'DVDXDSAN', 'slabDefine', Object.assign({ op: 'cant', cant: zk === 'CO' ? true : zk === 'KHONG' ? false : null }, pack(L)), 'công xôn');
      SLD179S.last = res; return; }
    const sel = ((await A.getSel('Chọn các polyline cần chuyển', { filter: e => e.type === 'POLYLINE' && !e.grp && !barOf(e) })) || {}).sel || [];
    const L = [...new Set(sel)].filter(e => { if(e.type !== 'POLYLINE' || e.grp) return false; const g = geomOf(e), P = g.pts || []; return P.length >= 3 && (g.closed || Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-6); });
    if(!L.length){ C.log('Không có polyline kín nào được chọn.'); return; }
    const p = pack(L);
    const init = await call('slabDefine', Object.assign({ op: 'init' }, p));
    const toc0 = init.toc != null ? init.toc : SLD179S.toc, th0 = init.thick != null ? init.thick : SLD179S.thick;
    const t = await A.getNum('Nhập cao độ sàn (mm) <' + toc0 + '>', { def: toc0 }); const toc = t && typeof t.num === 'number' ? t.num : toc0;
    const h = await A.getNum('Nhập chiều dày sàn <' + th0 + '>', { def: th0 }); const thick = h && h.num > 0 ? h.num : th0;
    SLD179S.toc = toc; SLD179S.thick = thick;
    SLD179S.last = await run179S(C, 'DVDXDSAN', 'slabDefine', Object.assign({ op: 'slab', name: init.name, thick, toc }, p), L.length + ' ô sàn');
  }catch(err){ if(isEsc176(err)) return; report(C, err, 'DVDXDSAN'); } }
DVDCAD.addCommand('DVDXDSAN', 'DVD Rebar: xác định sàn — gán dữ liệu ô sàn (tên, chiều dày, cao độ) / cờ công xôn cho polyline kín', C => cmdSlabDefine179S(C));
// ---- hết Đợt 179 S (xác định sàn)

/* ---- Đợt 179 S (ribbon): Thép › nút lớn Vẽ Thép ▾ đứng đầu panel như ribbon bản AutoCAD (Vẽ thép theo hình dạng, Thanh thép vẽ tự do); bỏ mục đã có khỏi NOT_YET */
const NOTYET_DONE179S = ['Vẽ thép theo hình dạng', 'Thanh thép vẽ tự do', 'Gia cường lỗ vẽ riêng', 'Gia cường', 'Thép lưới móng', 'Quản lý sàn / Xác định sàn trên bản vẽ'];
const NOTYET_LEFT179S = [['Cấu Kiện', 'Sàn: gia cường góc + dưới tường tự động, chuyển đổi gia cường, Quản lý sàn, Xác định sàn › Hole / Column / Beam']];
function pruneNotYet179S(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, j, a) => { if(j % 2) return acc; const t = s.trim(); if(t && !NOTYET_DONE179S.includes(t)) acc.push([t, a[j + 1] || '']); return acc; }, []).map(([t, sep], j, a) => t + (j < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); }
  for(const [p, t] of NOTYET_LEFT179S){ const row = NOT_YET.find(r => r[0] === p); if(row && !row[1].includes(t)) row[1] += '; ' + t; } }catch(_){} }
const ribbonDef179S = ribbonDef;
ribbonDef = function(){ const d = ribbonDef179S(); const { big, m } = RB; pruneNotYet179S();
  try{
    const rb = d.panels.find(p => p.id === 'dvdr-rebar');
    if(rb && !rb.items.some(x => x.cmd === 'DVDVETHEP'))
      rb.items.unshift(big('DVDVETHEP', 'Vẽ\nThép', 'Draw\nRebar', 'PLINE', [m('DVDVETHEP', 'Vẽ thép theo hình dạng', 'Draw rebar by shape', 'PLINE'), m('DVDTHEPTUDO', 'Thanh thép vẽ tự do', 'Free-drawn rebar', 'POLYGON')]));
    // Sàn ▾: nhóm gia cường như menu Sàn của ribbon bản AutoCAD (Tạo gia cường tự động, Gia cường lỗ mở, Gia cường góc sàn, Gia cường dưới tường)
    const mb = d.panels.find(p => p.id === 'dvdr-members'), sl = mb && mb.items.find(x => x.t === 'big' && x.cmd === 'DVDTHEPSAN');
    if(sl && Array.isArray(sl.menu) && !sl.menu.some(x => Array.isArray(x) && x[0] === 'DVDGCLOMO'))
      sl.menu.push(m('DVDXDSAN', 'Xác định sàn', 'Define slab', 'BOUNDARY'), null, m('DVDGCTUDONG', 'Tạo gia cường tự động', 'Auto reinforcement', 'REGION'), m('DVDGCLOMO', 'Gia cường lỗ mở', 'Opening reinforcement', 'RECTANG'),
        m('DVDGCGOC', 'Gia cường góc sàn', 'Slab corner reinforcement', 'POLYGON'), m('DVDGCTUONG', 'Gia cường dưới tường', 'Under-wall reinforcement', 'MLINE'));
    // Móng ▾: Thép lưới móng như menu Móng của ribbon bản AutoCAD
    const fd = mb && mb.items.find(x => x.t === 'big' && x.cmd === 'DVDVEMONGCOC');
    if(fd && Array.isArray(fd.menu) && !fd.menu.some(x => Array.isArray(x) && x[0] === 'DVDTHEPMONG')) fd.menu.push(null, m('DVDTHEPMONG', 'Thép lưới móng', 'Footing mesh', 'HATCH'));
  }catch(err){ console.warn('dvdrebar ribbon 179 S', err); }
  return d; };
window.__dvdrebarS179 = { state: ST179S, prune: pruneNotYet179S };
// ---- hết Đợt 179 S (ribbon)
/* ---- Đợt 179 B (W4 lô cuối, nhánh B): xuất bản / hệ thống còn lại — tên lệnh, lời nhắc, từ khoá như bản AutoCAD; phần tính ở lõi (RPC Web179B.cs → Pure\Core\W179B,
   cùng hàm DVD Rebar bản AutoCAD gọi). DVDMAQR · DVDSUADOI · DVDTKBETONG · DVDSOSANHTK · DVDDOICHUANLOP · DVDCOPYLAYER (thuần CAD: bảng lớp của tệp đọc bằng DVDCAD).
   Sửa đổi bản vẽ lưu như AutoCAD: NOD DVDRebar › SHEETREV127 (mục lục: tờ theo handle khung, trạng thái, bảng / mã QR đã đặt) + NOD DVDRebar_REV127 › tờ › dòng (XML
   từng dòng lịch sử). Khung / bảng / mã QR chưa có handle (vẽ trên DVDCAD, chưa lưu) mang khoá tạm "~<mã khối>"; lưu DXF / DWG: móc beforeSaveNod đổi khoá tạm và handle
   cũ → handle mới của tệp (AutoCAD đọc đúng). Mã QR / bảng THEO DÕI SỬA ĐỔI là khối mang XDATA DVDRebar [TYPE QR127 / REVTABLE, OWNER / SHEET (1005)…] như AutoCAD. */
const B179 = { last: null, tpl: null };
const CMDS179B = ['DVDMAQR', 'DVDSUADOI', 'DVDTKBETONG', 'DVDSOSANHTK', 'DVDDOICHUANLOP', 'DVDCOPYLAYER'];
for(const c of CMDS179B) MYCMDS.add(c);
const REV179 = { key: 'SHEETREV127', dict: 'DVDRebar_REV127', cloud: 'REVCLOUD', table: 'REVTABLE', qr: 'QR127' };
const up179 = s => String(s == null ? '' : s).toUpperCase();
const chunk179 = s => { const it = []; s = String(s || ''); for(let i = 0; i < s.length; i += 1000) it.push([1, s.slice(i, i + 1000)]); if(!it.length) it.push([1, '']); return it; };
const revDict179 = () => { try{ const d = DVDCAD.dictionary ? DVDCAD.dictionary(REV179.dict) : null; return Array.isArray(d) ? d : []; }catch(_){ return []; } };
const hOf179 = e => { try{ const h = DVDCAD.handleOf ? DVDCAD.handleOf(e) : null; return h ? up179(h) : null; }catch(_){ return null; } };
/** khoá của một khối chèn (khung / bảng / mã QR): handle của tệp, chưa có → "~<mã khối>" */
const refOf179 = ents => { const e = ents && ents[0]; if(!e) return ''; return hOf179(e) || ('~' + e.grp); };
/** thành phần của khối theo khoá (handle hoặc ~mã khối) */
function partsOf179(ref){ ref = String(ref || ''); if(!ref) return [];
  if(ref[0] === '~'){ const g = ref.slice(1); return ME().filter(e => e && e.grp === g); }
  let e = null; try{ e = DVDCAD.byHandle ? DVDCAD.byHandle(ref) : null; }catch(_){ e = null; }
  if(!e) e = ME().find(x => x && x.grp && hOf179(x) === up179(ref)) || null;
  if(!e) return []; return e.grp ? ME().filter(x => x && x.grp === e.grp) : [e]; }
const attrs179 = f => { const o = {}; for(const [k, e] of Object.entries(f.att || {})) o[k] = String(e.text || '').trim(); return o; };
const fmat179 = f => { const b = f.bm || {}; return { a: +b.a || 1, b: +b.b || 0, c: +b.c || 0, d: +b.d || 1, e: +b.e || 0, f: +b.f || 0 }; };
const fmap179 = (M, x, y) => ({ x: M.a * x + M.c * y + M.e, y: M.b * x + M.d * y + M.f });
/** khối chèn mới: định nghĩa (đối tượng trong toạ độ khối) + thành phần đổi bằng ma trận M (a b c d e f), lớp layer, XDATA DVDRebar xd */
function insert179(name, defEnts, M, layer, xd, tx){
  const defs = window._dvdBlocks || (window._dvdBlocks = {}); if(tx) tx.block(name);
  defs[name] = { name, base: { x: 0, y: 0 }, entities: defEnts.map(e => Object.assign(jclone(e), { layer: '0' })) };
  const gid = A.newGroupId('B'), bm = { name, src: 'file', lay: layer, a: M.a, b: M.b, c: M.c, d: M.d, e: M.e, f: M.f };
  const parts = defEnts.map(e => { const o = jclone(e); A.xformEnt(o, M); o.layer = layer; if(A.layerHex) o.col = A.layerHex(layer); o.bl = 1; o.grp = gid; o.blk = name; o.bm = bm; o.bip = { x: M.e, y: M.f }; if(xd) o.bxd = [[RAPP, xd]]; return o; });
  return parts; }
const ensureLayer179 = (n, hex) => { const L = layerName(n); if(!A.layerNames().includes(L)) A.addLayer(L, hex); return L; };

// ---------- kho sửa đổi (NOD) — đọc / ghi như Revision127.Load / Save
const revStore179 = () => nodXml177(REV179.key);
function revEntries179(keys){ const out = {}, d = revDict179();
  for(const k of keys){ const n = d.find(x => up179(x.name) === up179(k)); if(!n || !Array.isArray(n.entries)){ out[k] = []; continue; }   // tờ chọn: luôn coi là đã đọc (như History)
    out[k] = n.entries.filter(e => e && e.type === 'XRECORD' && Array.isArray(e.items)).map(e => e.items.filter(it => it[0] === 1).map(it => String(it[1])).join('')); }
  return out; }
function revWrite179(tx, res){
  if(res.store != null) nodSet177(tx, REV179.key, res.store || '');
  const ents = res.entries || {}, clear = new Set((res.cleared || []).map(up179)); for(const k of Object.keys(ents)) clear.add(up179(k));
  if(!clear.size) return;
  const before = revDict179(), after = before.filter(n => !clear.has(up179(n.name)));
  for(const [k, L] of Object.entries(ents)) if(Array.isArray(L) && L.length) after.push({ name: k, type: 'DICTIONARY', entries: L.map(x => ({ name: x.id, type: 'XRECORD', items: chunk179(x.xml) })) });
  const put = L => { try{ DVDCAD.setDictionary(REV179.dict, L.length ? L : null); }catch(err){ DVDCAD.log('DVD Rebar: không ghi được NOD ' + REV179.dict + ' — ' + (err.message || err)); } };
  put(after); if(tx){ tx.onUndo(() => put(before)); tx.onRedo(() => put(after)); } }
async function revCall179(op, frames, extra){
  const sheets = frames.map(f => ({ key: refOf179(f.parts), name: f.name, attrs: attrs179(f) }));
  return await call('revision179', Object.assign({ op, store: revStore179(), entries: revEntries179(sheets.map(s => s.key)), sheets }, extra || {}), 60000); }
// lưu DXF / DWG: khoá tạm "~mã khối" + handle cũ → handle mới (mục lục + tên thư mục từng tờ)
function onSaveRev179(ev){
  try{
    const nod = DVDCAD.dictionary ? (DVDCAD.dictionary('DVDRebar') || []) : []; const n = nod.find(x => up179(x.name) === REV179.key);
    const xml = n && Array.isArray(n.items) ? n.items.filter(it => it[0] === 1).map(it => String(it[1])).join('') : ''; const d = revDict179();
    if(!xml && !d.length) return;
    const map = new Map(); const nv = ref => { if(!ref) return ref; const k = up179(ref); if(map.has(k)) return map.get(k); const ps = partsOf179(ref); let h = ps.length ? ev.handleOf(ps[0]) : null;
      h = h ? up179(h) : (k[0] === '~' ? '' : ref); map.set(k, h); return h; };
    if(xml){ const fixed = xml.replace(/(\s(?:Handle|Table|Qr|Sheet)=")([^"]*)(")/g, (m, a, v, b) => a + (v ? nv(v) : v) + b).replace(/(\sHandles=")([^"]*)(")/g, (m, a, v, b) => a + v.split(',').filter(Boolean).map(nv).filter(Boolean).join(',') + b);
      if(fixed !== xml) DVDCAD.setDictionary('DVDRebar', nod.filter(x => x !== n).concat([{ name: n.name, type: 'XRECORD', flag: n.flag, items: chunk179(fixed) }])); }
    if(d.length){ let ch = false; const nd = d.map(s => { const k = nv(String(s.name)) || String(s.name); if(k !== s.name){ ch = true; return Object.assign({}, s, { name: k }); } return s; }); if(ch) DVDCAD.setDictionary(REV179.dict, nd); }
    B179.lastSave = { remap: map.size };
  }catch(err){ console.warn('DVD Rebar sửa đổi NOD', err); try{ DVDCAD.log('DVD Rebar: không đổi được handle trong dữ liệu sửa đổi (NOD) — ' + (err.message || err)); }catch(_){} } }
if(DVDCAD.on){ try{ DVDCAD.on('beforeSaveNod', onSaveRev179); }catch(_){} }

// ---------- DVDMAQR: mã QR trên khung tên / cạnh bảng thống kê
const qrObjs179 = () => { const m = new Map(); for(const e of ME()){ if(!e || !e.grp || !e.bm) continue; const k = rkv(e); if(k.TYPE !== REV179.qr) continue; if(!m.has(e.grp)) m.set(e.grp, { grp: e.grp, parts: [], kv: k }); m.get(e.grp).parts.push(e); } return [...m.values()]; };
function qrBlock179(r, M, ownerH, layer, tx){
  const name = 'DVDR_QR_' + xh177(r.text + '|' + r.size).replace(/[^0-9a-z]/gi, '_');
  const hatch = { type: 'HATCH', solid: true, loops: r.loops.map(q => [{ x: q[0], y: q[1] }, { x: q[2], y: q[1] }, { x: q[2], y: q[3] }, { x: q[0], y: q[3] }]) }; A.newProps(hatch); delete hatch.lt;
  const xd = [[1000, 'TYPE'], [1000, REV179.qr]]; if(ownerH) xd.push([1000, 'OWNER'], [1005, ownerH]);
  xd.push([1000, 'TEXT'], [1000, String(r.text).slice(0, 250)], [1000, 'VER'], [1071, r.version | 0], [1000, 'MASK'], [1071, r.mask | 0], [1000, 'LOOPS'], [1071, r.count | 0]);
  return insert179(name, [hatch], M, layer, xd, tx); }
async function cmdQr179(C){
  try{
    if(!(await need176(C, 'qrCode179', 'DVDMAQR'))) return;
    const lf = await layerFrame178();
    let tpl = (await call('qrCode179', {})).template || '';
    const ask = async cur => { const v = String(await C.getString('Mẫu nội dung mã QR ({SOBV} số hiệu, {TENBV} tên bản vẽ, {LANSUA}, {TEP} tên tệp, {BANG} tên bảng), ví dụ https://drive.congty.vn/{SOBV}.pdf', cur || '') || '').trim();
      if(v && v !== tpl){ try{ await call('qrTemplate179', { template: v }); }catch(err){ C.log('DVDMAQR: Không lưu được Cài đặt: ' + (err.message || err)); } } return v; };
    if(!tpl.trim()) tpl = await ask('');
    if(!tpl.trim()) return;
    let remove = false, sel = null, all = false;
    const isTarget = e => !!(e && e.grp && (frames178(lf.layer).some(f => f.grp === e.grp) || tableOf177(e)));
    while(true){
      const r = await A.getSel('Chọn khung tên / bảng thống kê cần ' + (remove ? 'xóa mã QR' : 'đặt mã QR (mẫu: ' + tpl + ')'), { filter: isTarget, kw: remove ? [{ k: 'TatCa', t: 'TatCa' }] : [{ k: 'TatCa', t: 'TatCa' }, { k: 'Mau', t: 'Mau' }, { k: 'Xoa', t: 'Xoa' }] });
      if(!r) return; const kw = r.kw ? up179(r.kw) : null;
      if(kw === 'MAU'){ const t = await ask(tpl); if(t) tpl = t; continue; }
      if(kw === 'XOA'){ remove = true; continue; }
      all = kw === 'TATCA'; sel = r.sel || []; if(!all && !sel.length) return; break; }
    const frames = frames178(lf.layer), tabs = tables177(), g = new Set((sel || []).map(e => e.grp));
    const fs = all ? frames : frames.filter(f => g.has(f.grp)), ts = all ? [] : tabs.filter(t => g.has(t.grp));
    const qrs = qrObjs179(); const tx = dataTx([]); const add = [], del = [], refs = []; let nf = 0, nt = 0, removed = 0, sample = null;
    const old179 = (ref, ownerH, box) => { const ps = ref ? partsOf179(ref) : []; if(ps.length && rkv(ps[0]).TYPE === REV179.qr) return ps;
      const q = qrs.find(x => ownerH && up179(x.kv.OWNER) === up179(ownerH)) || (box ? qrs.find(x => { const b = bbAll178(x.parts); if(!b) return false; const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; return cx >= box.x0 && cx <= box.x1 && cy >= box.y0 && cy <= box.y1; }) : null);
      return q ? q.parts : []; };
    const store = remove || fs.length ? await revCall179('list', fs) : { sheets: [] };
    const layer = ensureLayer179('DVD_MAQR');
    for(const f of fs){
      const key = refOf179(f.parts), sh = (store.sheets || []).find(s => up179(s.key) === up179(key)) || {}, oldP = old179(sh.qr, hOf179(f.parts[0]), remove ? f.box : null);
      if(remove){ if(oldP.length){ del.push(...oldP); removed++; } refs.push({ key, qr: '' }); continue; }
      const at = attrs179(f), r = await call('qrCode179', { template: tpl, attrs: at, file: fileBase177(), frame: f.name });
      if(r.denied){ report(C, new CoreError('denied', r.denied), 'DVDMAQR'); tx.end(); return; } if(r.error){ C.log('DVDMAQR: ' + r.error); continue; }
      let M; if(oldP.length && oldP[0].bm){ const b = oldP[0].bm; M = { a: b.a, b: b.b, c: b.c, d: b.d, e: b.e, f: b.f }; }
      else { const F = fmat179(f), sc = Math.hypot(F.a, F.b) || 1; const p = r.spot ? fmap179(F, r.spot[0], r.spot[1]) : { x: f.box.x0 + r.box[0] * sc, y: f.box.y0 + r.box[1] * sc };
        const rot = r.spot ? Math.atan2(F.b, F.a) : 0; M = { a: sc * Math.cos(rot), b: sc * Math.sin(rot), c: -sc * Math.sin(rot), d: sc * Math.cos(rot), e: p.x, f: p.y }; }
      const parts = qrBlock179(r, M, hOf179(f.parts[0]), oldP.length ? (oldP[0].bm.lay || layer) : layer, tx); del.push(...oldP); add.push(...parts);
      refs.push({ key, qr: '~' + parts[0].grp, number: at.SOBV || '', title: at.TENBV || '' }); nf++; sample = sample || r.text; }
    for(const t of ts){
      const box = bbAll178(t.parts); if(!box) continue;
      const host = frames.find(f => f.box && (box.x0 + box.x1) / 2 >= f.box.x0 && (box.x0 + box.x1) / 2 <= f.box.x1 && (box.y0 + box.y1) / 2 >= f.box.y0 && (box.y0 + box.y1) / 2 <= f.box.y1);
      const th = hOf179(t.parts[0]), oldP = old179(null, th, null); if(remove){ if(oldP.length){ del.push(...oldP); removed++; } continue; }
      const rec = P177.tabs[t.name] || {}, r = await call('qrCode179', { template: tpl, attrs: host ? attrs179(host) : {}, file: fileBase177(), table: rec.title || t.name });
      if(r.denied){ report(C, new CoreError('denied', r.denied), 'DVDMAQR'); tx.end(); return; } if(r.error){ C.log('DVDMAQR: ' + r.error); continue; }
      const sc = host ? (host.scale || 1) : 1; let M;
      if(oldP.length && oldP[0].bm){ const b = oldP[0].bm; M = { a: b.a, b: b.b, c: b.c, d: b.d, e: b.e, f: b.f }; } else M = { a: sc, b: 0, c: 0, d: sc, e: box.x1 + r.box[2] * sc, f: box.y1 - r.size * sc };
      const parts = qrBlock179(r, M, th, layer, tx); del.push(...oldP); add.push(...parts); nt++; sample = sample || r.text; }
    if(add.length || del.length){ mine(add); A.commit({ add, del }, 'DVDMAQR: ' + (remove ? 'xóa ' + removed : nf + nt) + ' mã QR'); }
    if(refs.length){ const res = await revCall179('refs', fs, { refs: refs.map(x => Object.assign({}, x)) }); revWrite179(tx, res); }
    tx.end();
    B179.last = { cmd: 'DVDMAQR', frames: nf, tables: nt, removed, sample };
    if(remove) C.log('DVDMAQR: Đã xóa ' + removed + ' mã QR.');
    else if(nf + nt === 0) C.log('DVDMAQR: Không có khung tên / bảng thống kê nào trong các đối tượng chọn.');
    else C.log('DVDMAQR: Đã đặt ' + nf + ' mã QR trên khung tên, ' + nt + ' mã QR cạnh bảng thống kê' + (sample ? ' (ví dụ: ' + sample + ')' : '') + '. Đổi số hiệu bằng DVDSOTO: chạy lại DVDMAQR để cập nhật mã.');
  }catch(err){ report(C, err, 'DVDMAQR'); } }

// ---------- DVDSUADOI: TrangThai / LichSu / BangSuaDoi / DanhSach / XoaMay
async function revTables179(tables, framesByKey, tx, add, del){
  const refs = [], layer0 = ensureLayer179((await layerFrame178()).layer || 'DVD_KHUNG');
  for(const t of tables || []){
    const f = framesByKey.get(up179(t.key)); if(!f) continue;
    const oldP = t.old ? partsOf179(t.old).filter(e => rkv(e).TYPE === REV179.table) : [];
    let M; if(oldP.length && oldP[0].bm){ const b = oldP[0].bm; M = { a: b.a, b: b.b, c: b.c, d: b.d, e: b.e, f: b.f }; }
    else { const F = fmat179(f), sc = Math.hypot(F.a, F.b) || 1, rot = Math.atan2(F.b, F.a); const p = t.spot ? fmap179(F, t.spot[0], t.spot[1]) : { x: f.box.x1 - 10 * sc, y: f.box.y0 + 10 * sc };
      const r = t.spot ? rot : 0; M = { a: sc * Math.cos(r), b: sc * Math.sin(r), c: -sc * Math.sin(r), d: sc * Math.cos(r), e: p.x, f: p.y }; }
    const ents = prims178(t.prims, 0, 0, 1, '0', true).map(o => { delete o.att; delete o.attp; return o; });
    const fh = hOf179(f.parts[0]), xd = [[1000, 'TYPE'], [1000, REV179.table]]; if(fh) xd.push([1000, 'SHEET'], [1005, fh]);
    const name = 'DVDR_SUADOI_' + xh177(JSON.stringify(t.prims)).replace(/[^0-9a-z]/gi, '_');
    const parts = insert179(name, ents, M, oldP.length ? (oldP[0].bm.lay || layer0) : layer0, xd, tx);
    del.push(...oldP); add.push(...parts); refs.push({ key: t.key, table: '~' + parts[0].grp }); }
  return refs; }
async function cmdRev179(C){
  try{
    if(!(await need176(C, 'revision179', 'DVDSUADOI'))) return;
    const r0 = await A.getKw('Sửa đổi bản vẽ — TrangThai: trạng thái phát hành, LichSu: lịch sử sửa đổi, BangSuaDoi: bảng theo dõi sửa đổi trên tờ, DanhSach: danh sách thép thay đổi, XoaMay: xóa đám mây sửa đổi',
      { kw: [{ k: 'TrangThai', t: 'TrangThai' }, { k: 'LichSu', t: 'LichSu' }, { k: 'BangSuaDoi', t: 'BangSuaDoi' }, { k: 'DanhSach', t: 'DanhSach' }, { k: 'XoaMay', t: 'XoaMay' }], def: 'LichSu' });
    if(!r0) return; const kw = kwOf177(r0) || 'LICHSU';
    const lf = await layerFrame178();
    const pick = async prompt => { const p = await pickFrames178(C, prompt, lf.layer); if(!p) return null;
      if(!p.sel.length){ C.log('DVDSUADOI: Không có khung tên nào' + (p.all.length ? ' trong các đối tượng chọn' : ' trong Model') + ' (khung DVD Rebar của DVDKHUNGTEN / DVDDANTRANG, hoặc block có thuộc tính SOBV / TOSO).'); return null; }
      return p.sel; };
    if(kw === 'TRANGTHAI'){
      const fs = await pick('Chọn các khung tên cần đặt trạng thái phát hành'); if(!fs) return;
      const k = await A.getKw('Trạng thái — DangLam: đang làm, DaKiem: đã kiểm, DaDuyet: đã duyệt, PhatHanh: đã phát hành', { kw: [{ k: 'DangLam', t: 'DangLam' }, { k: 'DaKiem', t: 'DaKiem' }, { k: 'DaDuyet', t: 'DaDuyet' }, { k: 'PhatHanh', t: 'PhatHanh' }], def: 'PhatHanh' });
      if(!k) return; const st = Math.max(0, ['DANGLAM', 'DAKIEM', 'DADUYET', 'PHATHANH'].indexOf(kwOf177(k) || 'PHATHANH'));
      const res = await revCall179('status', fs, { status: st });
      const tx = dataTx([]), add = [], del = [], byKey = new Map(fs.map(f => [up179(refOf179(f.parts)), f]));
      const refs = await revTables179(res.tables, byKey, tx, add, del);
      if(add.length || del.length){ mine(add); A.commit({ add, del }, 'DVDSUADOI: bảng theo dõi sửa đổi'); }
      let fin = res; if(refs.length){ fin = await call('revision179', { op: 'refs', store: res.store, entries: {}, sheets: [], refs }); fin.entries = res.entries; fin.cleared = res.cleared; }
      revWrite179(tx, fin); tx.end();
      const same = fs.length - (res.changed | 0), name = (res.statuses || [])[st] || '';
      B179.last = { cmd: 'DVDSUADOI', op: 'TrangThai', changed: res.changed | 0, status: st };
      C.log('DVDSUADOI: Đã đặt ' + (res.changed | 0) + " tờ '" + name + "'" + (same > 0 ? ' (' + same + ' tờ đã ở trạng thái này)' : '') + '.' + (st === 3 ? ' Vẽ lại cấu kiện trên các tờ này: so thép, vẽ đám mây sửa đổi, tăng lần sửa (bản AutoCAD).' : ''));
      return; }
    if(kw === 'LICHSU'){
      const fs = await pick('Chọn các khung tên cần xem lịch sử sửa đổi'); if(!fs) return;
      const L = await revCall179('list', fs); const edits = await revDialog179(L); if(!edits) return;
      const res = await revCall179('history', fs, { edits });
      const tx = dataTx([]), add = [], del = [], byKey = new Map(fs.map(f => [up179(refOf179(f.parts)), f]));
      const refs = await revTables179(res.tables, byKey, tx, add, del);
      if(add.length || del.length){ mine(add); A.commit({ add, del }, 'DVDSUADOI: bảng theo dõi sửa đổi'); }
      let fin = res; if(refs.length){ fin = await call('revision179', { op: 'refs', store: res.store, entries: {}, sheets: [], refs }); fin.entries = res.entries; fin.cleared = res.cleared; }
      if(res.changed) revWrite179(tx, fin); tx.end();
      B179.last = { cmd: 'DVDSUADOI', op: 'LichSu', changed: res.changed | 0 };
      C.log('DVDSUADOI: ' + (res.changed ? 'Đã ghi trạng thái / lịch sử sửa đổi của ' + res.changed + ' tờ.' : 'Không có thay đổi.'));
      return; }
    if(kw === 'BANGSUADOI'){
      const fs = await pick('Chọn các khung tên cần đặt bảng theo dõi sửa đổi'); if(!fs) return;
      const res = await revCall179('table', fs); if(res.denied){ report(C, new CoreError('denied', res.denied), 'DVDSUADOI'); return; }
      const tx = dataTx([]), add = [], del = [], byKey = new Map(fs.map(f => [up179(refOf179(f.parts)), f]));
      const refs = await revTables179(res.tables, byKey, tx, add, del);
      if(add.length || del.length){ mine(add); A.commit({ add, del }, 'DVDSUADOI: bảng theo dõi sửa đổi ' + refs.length + ' tờ'); }
      const fin = await call('revision179', { op: 'refs', store: res.store, entries: {}, sheets: [], refs }); fin.entries = res.entries; fin.cleared = res.cleared;
      revWrite179(tx, fin); tx.end();
      B179.last = { cmd: 'DVDSUADOI', op: 'BangSuaDoi', tables: refs.length };
      C.log('DVDSUADOI: Đã đặt bảng THEO DÕI SỬA ĐỔI trên ' + refs.length + ' tờ (khung ngang: trên khung tên; khung dải đứng: sát mép trái dải). Bảng vẽ lại khi đổi trạng thái / lịch sử; dời bảng thì lần cập nhật sau giữ chỗ mới.');
      return; }
    if(kw === 'DANHSACH'){
      const all = frames178(lf.layer);
      const r = await A.getSel('Chọn khung tên của tờ cần lập danh sách thép thay đổi:', { filter: e => !!(e && e.grp && all.some(f => f.grp === e.grp)) }); if(!r || !(r.sel || []).length) return;
      const f = all.find(x => x.grp === r.sel[0].grp); const key = refOf179(f.parts), at = attrs179(f);
      const d0 = await revCall179('diff', [f], { key, packet: false });
      if(!(d0.revs || []).length){ C.log("DVDSUADOI: Tờ này chưa có lần sửa đổi nào có thép thay đổi (vẽ lại cấu kiện trên tờ 'Đã phát hành' để ghi sửa đổi — bản AutoCAD)."); return; }
      const from = String(await C.getString('Từ lần sửa (' + d0.revs.join(', ') + ')', d0.revs[0]) || '').trim(), to = String(await C.getString('Đến lần sửa', d0.revs[d0.revs.length - 1]) || '').trim();
      const label = at.SOBV || ('khung ' + key), title = 'DANH SÁCH THÉP THAY ĐỔI — ' + label + ' (LẦN SỬA ' + (from === to ? from : from + '–' + to) + ')';
      const k = await A.getKw('Ghi danh sách — Bang: bảng trên bản vẽ, Excel: tệp .xlsx', { kw: [{ k: 'Bang', t: 'Bang' }, { k: 'Excel', t: 'Excel' }], def: 'Bang' }); if(!k) return;
      const excel = kwOf177(k) === 'EXCEL';
      const d = await revCall179('diff', [f], { key, from, to, title, xlsx: excel });
      if(!(d.rows || []).length){ C.log('DVDSUADOI: Không có thép thay đổi trong khoảng lần sửa đã chọn.'); return; }
      if(d.denied){ report(C, new CoreError('denied', d.denied), 'DVDSUADOI'); return; }
      if(excel){ const nm = fileBase177() + '_ThepThayDoi_' + String(label).replace(/[\\/:*?"<>|]/g, '_') + '.xlsx'; save177(nm, b64bytes177(d.xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); C.log('DVDSUADOI: Đã ghi ' + d.rows.length + ' dòng thép thay đổi: ' + nm); B179.last = { cmd: 'DVDSUADOI', op: 'DanhSach', rows: d.rows.length, file: nm }; return; }
      const pk = d.packet, err = pk ? check(pk) : 'không có gói hình'; if(err) throw new CoreError('bad', err);
      ensureLayers(pk); const bb = Array.isArray(pk.bbox) ? pk.bbox : [0, 0, 0, 0];
      const p = await A.getPoint('Chọn góc trên trái bảng danh sách thép thay đổi:', { rubber: false, preview: dragPreview(pk, q => ({ x: q.x - bb[0], y: q.y - bb[3] })) }); if(!p || !p.pt) return;
      const ents = build(pk, p.pt.x - bb[0], p.pt.y - bb[3]); mine(ents); A.commit({ add: ents }, 'DVDSUADOI: danh sách thép thay đổi');
      B179.last = { cmd: 'DVDSUADOI', op: 'DanhSach', rows: d.rows.length, ents: ents.length };
      C.log('DVDSUADOI: Đã vẽ bảng ' + d.rows.length + ' dòng thép thay đổi (' + title + ').');
      return; }
    if(kw === 'XOAMAY'){
      const isCloud = e => rkv(e).TYPE === REV179.cloud; const all = frames178(lf.layer);
      const r = await A.getSel('Chọn đám mây sửa đổi cần xóa, hoặc khung tên (xóa mọi đám mây trong khung)', { filter: e => !!e && (isCloud(e) || all.some(f => f.grp === e.grp)), kw: [{ k: 'TatCa', t: 'TatCa' }] }); if(!r) return;
      const clouds = ME().filter(e => e && isCloud(e)); let drop;
      if(r.kw && up179(r.kw) === 'TATCA') drop = clouds;
      else { const sel = r.sel || [], set = new Set(sel.filter(isCloud)); const fsel = all.filter(f => sel.some(e => e.grp === f.grp));
        for(const c of clouds){ const b = bb178(c); if(!b) continue; const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; if(fsel.some(f => f.box && cx >= f.box.x0 && cx <= f.box.x1 && cy >= f.box.y0 && cy <= f.box.y1)) set.add(c); }
        drop = [...set]; }
      if(drop.length) A.commit({ del: drop }, 'DVDSUADOI: xóa đám mây sửa đổi');
      B179.last = { cmd: 'DVDSUADOI', op: 'XoaMay', removed: drop.length };
      C.log('DVDSUADOI: Đã xóa ' + drop.length + ' đối tượng đám mây / tam giác sửa đổi (lịch sử sửa đổi của các tờ giữ nguyên).');
      return; }
  }catch(err){ report(C, err, 'DVDSUADOI'); } }
/** hộp 'Lịch sử sửa đổi': trạng thái từng tờ, sửa nội dung / lần sửa từng dòng, thêm ghi chú → [{ key, status, history }] (null: huỷ) */
function revDialog179(L){
  return new Promise(res => { let root = null; const st = L.statuses || ['Đang làm', 'Đã kiểm', 'Đã duyệt', 'Đã phát hành'];
    const sheet = (s, i) => '<div style="margin:0 0 10px;border-top:1px solid #3a4250;padding-top:6px"><div style="display:flex;gap:10px;align-items:center;margin-bottom:4px"><b>' + esc(s.number || ('khung ' + s.key)) + '</b> <span style="color:#9aa4b2">' + esc(s.title || '') + '</span>'
      + '<span style="margin-left:auto">Trạng thái <select data-st="' + i + '">' + st.map((t, k) => '<option value="' + k + '"' + (k === s.status ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></span> <span style="color:#9aa4b2">lần sửa ' + esc(s.rev || '—') + '</span></div>'
      + '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left">Lần</th><th style="text-align:left">Ngày</th><th style="text-align:left">Loại</th><th style="text-align:left">Người sửa</th><th style="text-align:left;width:55%">Nội dung</th></tr></thead><tbody>'
      + (s.history || []).map((e, j) => '<tr><td><input data-r="' + i + ':' + j + '" value="' + esc(e.rev) + '" style="width:44px"></td><td>' + esc(e.date) + '</td><td>' + esc(e.kind) + (e.bars ? ' (' + e.bars + ' thép)' : '') + '</td><td>' + esc(e.user) + '</td><td><input data-t="' + i + ':' + j + '" value="' + esc(e.text) + '" style="width:100%"></td></tr>').join('')
      + ((s.history || []).length ? '' : '<tr><td colspan="5" style="color:#9aa4b2">(chưa có lịch sử)</td></tr>') + '</tbody></table>'
      + '<div style="margin-top:4px">Thêm ghi chú: <input data-n="' + i + '" placeholder="nội dung ghi chú (lần sửa hiện tại)" style="width:70%"></div></div>';
    A.dialog({ title: 'Lịch sử sửa đổi — ' + (L.sheets || []).length + ' tờ (trạng thái phát hành, lịch sử sửa đổi)', wide: true, okText: 'Ghi', cancelText: 'Đóng', help: false, onOpen: r => { root = r; },
      html: '<div translate="no" style="max-height:62vh;overflow:auto;min-width:640px">' + (L.sheets || []).map(sheet).join('') + '</div>',
      ok: () => { const out = []; (L.sheets || []).forEach((s, i) => { const q = sel => root && root.querySelector(sel);
          const stat = +((q('[data-st="' + i + '"]') || {}).value || s.status); const hist = (s.history || []).map((e, j) => ({ id: e.id, rev: String((q('[data-r="' + i + ':' + j + '"]') || {}).value ?? e.rev), text: String((q('[data-t="' + i + ':' + j + '"]') || {}).value ?? e.text) }));
          const note = String((q('[data-n="' + i + '"]') || {}).value || '').trim(); if(note) hist.push({ rev: s.rev || '', text: note, kind: 'Ghi chú' });
          out.push({ key: s.key, status: stat, history: hist }); }); res(out); }, cancel: () => res(null) }); }); }

// ---------- DVDTKBETONG: bảng khối lượng bê tông / cốp pha theo cấu kiện
async function cmdConcrete179(C){
  try{
    if(!(await need176(C, 'concrete179', 'DVDTKBETONG'))) return;
    const members = DB.members.map(r => ({ kind: r.kind, name: r.name, xml: r.xml }));
    if(!members.length){ C.log('DVDTKBETONG: Chưa có cấu kiện nào trên bản vẽ (vẽ cấu kiện bằng các lệnh DVD Rebar) — chưa tính được bê tông, cốp pha.'); return; }
    const s = await call('concrete179', { members }, 120000);
    if(!(s.rows || []).length){ C.log('DVDTKBETONG: Không tính được khối bê tông của cấu kiện nào' + ((s.notes || []).length ? ' (' + s.notes.slice(0, 4).join('; ') + ')' : '') + '.'); return; }
    const body = '<table><thead><tr><th>Loại</th><th>Cấu kiện</th><th>SL</th><th>Bê tông (m³)</th><th>Cốp pha (m²)</th></tr></thead><tbody>' + s.rows.map(r => '<tr><td>' + esc(r.kind) + '</td><td>' + esc(r.name) + '</td><td class="n">' + r.qty + '</td><td class="n">' + fmtN(r.concrete, 2) + '</td><td class="n">' + (r.formwork == null ? '' : fmtN(r.formwork, 2)) + '</td></tr>').join('')
      + '</tbody><tfoot><tr class="sub"><td colspan="3">Tổng</td><td class="n">' + esc(s.concreteText) + '</td><td class="n">' + esc(s.formworkText) + '</td></tr></tfoot></table>';
    const html = CSS + '<div class="dvdr-tk" translate="no">' + (s.denied ? '<div style="color:#ff9a6a;margin-bottom:6px;white-space:normal">⚠ ' + esc(s.denied) + '</div>' : '') + '<div style="margin-bottom:6px">' + s.rows.length + ' cấu kiện · bê tông <b>' + esc(s.concreteText) + ' m³</b> · cốp pha <b>' + esc(s.formworkText) + ' m²</b> — mô hình 3D lõi từng cấu kiện (cấu kiện trên bản vẽ DVDCAD chưa có vị trí 3D: không trừ phần giao giữa các cấu kiện)</div><div class="box">' + body + '</div>'
      + ((s.notes || []).length ? '<div style="margin-top:4px;color:#9aa4b2;white-space:normal">' + s.notes.map(esc).join('<br>') + '</div>' : '') + '</div>';
    if(await dlg177('Bê tông, cốp pha (DVDTKBETONG) — xem trước bảng khối lượng', html, 'Vẽ') !== 'ok') return;
    if(s.denied){ report(C, new CoreError('denied', s.denied), 'DVDTKBETONG'); return; }
    const pk = s.packet, err = pk ? check(pk) : 'không có gói hình'; if(err) throw new CoreError('bad', err);
    ensureLayers(pk); const bb = Array.isArray(pk.bbox) ? pk.bbox : [0, 0, 0, 0];
    const p = await A.getPoint('Chọn góc trên trái của bảng khối lượng bê tông, cốp pha:', { rubber: false, preview: dragPreview(pk, q => ({ x: q.x - bb[0], y: q.y - bb[3] })) }); if(!p || !p.pt) return;
    const ents = build(pk, p.pt.x - bb[0], p.pt.y - bb[3]); mine(ents); A.commit({ add: ents }, 'DVDTKBETONG: bảng bê tông, cốp pha');
    B179.last = { cmd: 'DVDTKBETONG', rows: s.rows.length, concrete: s.concrete, formwork: s.formwork, ents: ents.length };
    C.log('DVDTKBETONG: Bê tông ' + s.concreteText + ' m³, cốp pha ' + s.formworkText + ' m² — ' + s.rows.length + ' cấu kiện.');
  }catch(err){ report(C, err, 'DVDTKBETONG'); } }

// ---------- DVDSOSANHTK: so hai bảng thống kê / bảng với thép hiện tại (xem trước DVDLINKTK) / TatCa
async function cmdCompare179(C){
  try{
    if(!(await need176(C, 'compare179', 'DVDSOSANHTK'))) return;
    const isTab = e => !!tableOf177(e);
    const r1 = await A.getSel('Chọn bảng thống kê cũ (bảng gốc để so sánh)', { filter: isTab, kw: [{ k: 'TatCa', t: 'TatCa' }, { k: 'LuuBan', t: 'LuuBan' }] }); if(!r1) return;
    const k1 = r1.kw ? up179(r1.kw) : null;
    if(k1 === 'LUUBAN'){ C.log('DVDSOSANHTK › LuuBan: bản web chưa có bảng lưu — so hai bảng đã chèn hoặc bảng với thép hiện tại.'); return; }
    let jobs = [];
    if(k1 === 'TATCA'){ const tabs = tables177().filter(t => P177.tabs[t.name] && P177.tabs[t.name].src !== 'tables'); if(!tabs.length){ C.log('DVDSOSANHTK: Bản vẽ chưa có bảng thống kê có liên kết.'); return; }
      for(const t of tabs){ const rec = P177.tabs[t.name]; let src = srcAll177(); if(rec.scope && rec.scope !== '*'){ const want = new Set(String(rec.scope).split('|')); src = srcBars177(rebarObjs().filter(e => rtype(e) === 'REBAR' && want.has(String(rkv(e).MEMBER || '')))); }
        jobs.push(Object.assign({ old: rec.rows || '', oldTitle: t.name, newTitle: t.name + ' (thép hiện tại)' }, src)); } }
    else { const t1 = tableOf177((r1.sel || [])[0]); if(!t1){ C.log('DVDSOSANHTK: Đối tượng không phải bảng thống kê DVD Rebar có liên kết (bảng đã explode hoặc vẽ bằng công cụ khác).'); return; }
      const r2 = await A.getSel('Chọn bảng thống kê mới hoặc <Enter> = so với thép hiện tại (xem trước DVDLINKTK)', { filter: isTab }); if(r2 == null) return;
      const t2 = tableOf177(((r2 && r2.sel) || [])[0]);
      if(t2 && t2.grp === t1.grp) throw new CoreError('bad', 'Đã chọn cùng một bảng: chọn bảng khác, hoặc Enter để so với thép hiện tại.');
      const [o] = await rowsOf177([t1], C, 'DVDSOSANHTK');
      if(t2){ const [n] = await rowsOf177([t2], C, 'DVDSOSANHTK'); jobs.push({ old: o || '', neu: n || '', oldTitle: t1.name, newTitle: t2.name }); }
      else { const rec = P177.tabs[t1.name] || {}; let src = srcAll177(); if(rec.scope && rec.scope !== '*'){ const want = new Set(String(rec.scope).split('|')); src = srcBars177(rebarObjs().filter(e => rtype(e) === 'REBAR' && want.has(String(rkv(e).MEMBER || '')))); }
        jobs.push(Object.assign({ old: o || '', oldTitle: t1.name, newTitle: t1.name + ' (thép hiện tại)' }, src)); } }
    const outs = []; for(const j of jobs) outs.push(await call('compare179', j, 60000));
    const total = outs.reduce((a, d) => ({ added: a.added + d.counts.added, removed: a.removed + d.counts.removed, changed: a.changed + d.counts.changed, delta: a.delta + d.delta }), { added: 0, removed: 0, changed: 0, delta: 0 });
    for(const d of outs) for(const l of d.report || []) C.log('DVDSOSANHTK: ' + l);
    const body = outs.map((d, i) => '<div style="margin:6px 0 2px"><b>' + esc(jobs[i].oldTitle) + '</b> → <b>' + esc(jobs[i].newTitle) + '</b>: ' + esc(d.headline) + '</div><table><thead><tr><th>Trạng thái</th><th>Cấu kiện</th><th>SH</th><th>Cũ</th><th>Mới</th><th>Chênh (kg)</th><th>Thay đổi</th></tr></thead><tbody>'
      + d.rows.filter(r => r.changed).map(r => '<tr><td>' + esc(r.kind) + '</td><td>' + esc(r.member) + '</td><td>' + esc(r.mark) + '</td><td>' + esc(r.old) + '</td><td>' + esc(r.new) + '</td><td class="n">' + fmtN(r.delta, 2) + '</td><td>' + esc(r.detail) + '</td></tr>').join('')
      + (d.rows.some(r => r.changed) ? '' : '<tr><td colspan="7" style="color:#9aa4b2">không có dòng thay đổi</td></tr>') + '</tbody></table>').join('');
    const html = CSS + '<div class="dvdr-tk" translate="no"><div style="margin-bottom:6px">Thêm ' + total.added + ' · bỏ ' + total.removed + ' · đổi ' + total.changed + ' dòng · khối lượng chênh <b>' + fmtN(total.delta, 2) + ' kg</b></div><div class="box">' + body + '</div>'
      + '<div style="margin-top:8px"><button data-act="xlsx">Xuất Excel</button> <button data-act="csv">Xuất CSV</button></div></div>';
    B179.last = { cmd: 'DVDSOSANHTK', tables: outs.length, added: total.added, removed: total.removed, changed: total.changed, delta: total.delta };
    const act = await dlg177('So sánh bảng thống kê (DVDSOSANHTK)', html, 'Đóng');
    if(act === 'xlsx' || act === 'csv'){ const j = jobs[0]; const d = await call('compare179', Object.assign({}, j, { xlsx: act === 'xlsx', csv: act === 'csv' }), 60000);
      if(d.denied){ report(C, new CoreError('denied', d.denied), 'DVDSOSANHTK'); return; }
      const nm = fileBase177() + '_SoSanhThongKe.' + act; if(act === 'xlsx') save177(nm, b64bytes177(d.xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); else save177(nm, d.csv, 'text/csv;charset=utf-8');
      B179.last.file = nm; C.log('DVDSOSANHTK: Đã ghi ' + nm + (jobs.length > 1 ? ' (bảng đầu tiên; bản AutoCAD: một tệp cho mọi bảng).' : '.')); }
  }catch(err){ report(C, err, 'DVDSOSANHTK'); } }

// ---------- DVDDOICHUANLOP: đổi các lớp DVD Rebar của bản vẽ về chuẩn lớp (kế hoạch ở lõi Company130Layers.Plan — như Remap của AutoCAD)
async function cmdLayerStd179(C){
  try{
    if(!(await need176(C, 'layerStd179', 'DVDDOICHUANLOP'))) return;
    C.log('DVDDOICHUANLOP: Chuẩn lớp: DVD = DVD_THEP, DVD_BT…; TiengAnh = S-REBR, S-CONC…; KhongDau = KC_THEPCHU, KC_BETONG…; CaiDat = tên lớp trong Cài đặt đang dùng (chuẩn công ty CongTy: bản AutoCAD).');
    const k = await A.getKw('Đổi các lớp DVD Rebar của bản vẽ về chuẩn', { kw: [{ k: 'DVD', t: 'DVD' }, { k: 'TiengAnh', t: 'TiengAnh' }, { k: 'KhongDau', t: 'KhongDau' }, { k: 'CaiDat', t: 'CaiDat' }], def: 'CaiDat' }); if(!k) return;
    const std = ({ DVD: 'DVD', TIENGANH: 'TiengAnh', KHONGDAU: 'KhongDau', CAIDAT: 'CaiDat' })[kwOf177(k) || 'CAIDAT'] || 'CaiDat';
    const layers = A.layerNames(), answers = {}; let plan;
    for(let guard = 0; guard < 200; guard++){
      plan = await call('layerStd179', { std, layers, answers }); const q = (plan.pending || [])[0]; if(!q) break;
      const a = await A.getKw('Lớp ' + q.from + ' không phải lớp DVD Rebar của Cài đặt đang dùng — dời mọi đối tượng sang ' + q.to + ' (Khong: chỉ dời đối tượng có dữ liệu DVD Rebar)', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Khong' });
      if(!a) return; answers[q.from] = kwOf177(a) === 'CO'; }
    const steps = plan.steps || [], U = s => String(s || '').toUpperCase(), res = [];
    if(!steps.length) C.log('DVDDOICHUANLOP: Bản vẽ không có lớp nào cần đổi.');
    const moves = new Map();   // lớp nguồn (chữ hoa) → { to, full, ch }
    for(const s of steps){
      if(s.rename){ const ok = A.renameLayer ? A.renameLayer(s.from, s.to) : false; res.push({ s, renamed: true, ok }); continue; }
      if(s.newTarget || !A.layerNames().some(n => U(n) === U(s.to))) A.addLayer(s.to, A.layerHex ? A.layerHex(s.from) : null);
      const ch = { s, moved: 0 }; moves.set(U(s.from), ch); res.push(ch); }
    if(moves.size){ const rep = [];
      for(const e of ME()){ if(!e || e.xr) continue; const mv = moves.get(U(e.layer || '0')); if(!mv) continue; if(!mv.s.full && !rkv(e).TYPE) continue;
        const w = JSON.parse(JSON.stringify(e)); delete w.userAdded; w.layer = mv.s.to; if(w.bl && A.layerHex) w.col = A.layerHex(mv.s.to); rep.push([e, w]); mv.moved++; }
      if(rep.length) A.commit({ rep }, 'DVDDOICHUANLOP: ' + rep.length + ' đối tượng');
      for(const mv of moves.values()) if(mv.s.full && mv.s.from !== '0'){ try{ A.deleteLayer(mv.s.from); }catch(_){} } }
    for(const c of res) C.log('   ' + c.s.from + ' → ' + c.s.to + (c.renamed ? ' (đổi tên)' : ' (' + c.moved + ' đối tượng' + (c.s.full ? '' : ' có dữ liệu DVD Rebar, giữ lớp') + ')'));
    B179.last = { cmd: 'DVDDOICHUANLOP', std, steps: steps.length, renamed: res.filter(c => c.renamed).length, moved: res.reduce((a, c) => a + (c.moved || 0), 0) };
    if(std !== 'CaiDat'){ const y = await A.getKw('Đổi tên lớp trong Cài đặt theo chuẩn này (các lần vẽ sau)', { kw: [{ k: 'Co', t: 'Co' }, { k: 'Khong', t: 'Khong' }], def: 'Co' });
      if(y && (kwOf177(y) || 'CO') === 'CO'){ const r = await call('layerStdSettings179', { std }); B179.last.settings = r; C.log('DVDDOICHUANLOP: ' + (r.saved ? 'Đã đổi tên lớp trong Cài đặt (lớp thép: ' + r.layerRebar + ').' : 'Không lưu được Cài đặt.')); } }
  }catch(err){ report(C, err, 'DVDDOICHUANLOP'); } }

// ---------- DVDCOPYLAYER: sao chép lớp (layer) từ một bản vẽ khác (DWG / DWT / DXF) vào bản vẽ hiện hành — lệnh thuần CAD (bảng lớp của tệp đọc bằng DVDCAD)
const pickFile179 = () => B179.pickFile ? Promise.resolve(B179.pickFile()) : new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.dwg,.dwt,.dxf'; i.onchange = () => res(i.files && i.files[0] || null); i.click(); setTimeout(() => { if(!i.files || !i.files.length) res(null); }, 120000); });
function pickLayers179(file, names){
  return new Promise(res => { let root = null; if(B179.pickLayers) return res(B179.pickLayers(names));
    A.dialog({ title: 'Lớp trong ' + file, wide: true, okText: 'Sao chép', cancelText: 'Đóng', help: false, onOpen: r => { root = r; const all = r.querySelector('[data-all]'); if(all) all.onchange = () => { for(const c of r.querySelectorAll('[data-ly]')) c.checked = all.checked; }; },
      html: '<div translate="no" style="max-height:60vh;overflow:auto;min-width:360px"><label style="display:block;margin-bottom:6px"><input type="checkbox" data-all> Chọn tất cả</label>' + names.map((n, i) => '<label style="display:block"><input type="checkbox" data-ly="' + i + '"> ' + esc(n) + '</label>').join('') + '</div>',
      ok: () => res(names.filter((n, i) => { const c = root && root.querySelector('[data-ly="' + i + '"]'); return c && c.checked; })), cancel: () => res(null) }); }); }
async function cmdCopyLayer179(C){
  try{
    if(!A.stdTablesOf){ C.log('DVDCOPYLAYER: DVDCAD này chưa đọc được bảng lớp của tệp khác (cần DVDCAD có LAYTRANS / CHECKSTANDARDS).'); return; }
    const f = await pickFile179(); if(!f) return;
    let T; try{ T = await A.stdTablesOf(f); }catch(err){ C.log('DVDCOPYLAYER: Không đọc được tệp ' + f.name + ': ' + (err.message || err)); return; }
    const L = ((T && T.LAYER) || []).filter(l => l && l.name && !String(l.name).includes('|'));
    const by = new Map(L.map(l => [l.name, l])), names = [...by.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    if(!names.length){ C.log('DVDCOPYLAYER: Tệp ' + f.name + ' không có lớp nào.'); return; }
    const picked = await pickLayers179(f.name, names); if(!picked || !picked.length) return;
    const k = await A.getKw('Lớp trùng tên', { kw: [{ k: 'GhiDe', t: 'GhiDe' }, { k: 'BoQua', t: 'BoQua' }], def: 'GhiDe' }); if(!k) return;
    const over = (kwOf177(k) || 'GHIDE') === 'GHIDE', have = new Set(A.layerNames().map(n => n.toUpperCase())); let made = 0, set = 0, skip = 0;
    for(const n of picked){ const l = by.get(n), hex = hexOf(l.aci != null ? l.aci : 7), exists = have.has(n.toUpperCase());
      if(exists && !over){ skip++; continue; }
      if(!exists){ A.addLayer(n, hex); made++; } else { if(A.setLayerColor) A.setLayerColor(n, hex); set++; }
      if(A.setLayerLT && l.lt) A.setLayerLT(n, l.lt); if(A.setLayerLW && l.lw > 0) A.setLayerLW(n, l.lw / 100); }
    B179.last = { cmd: 'DVDCOPYLAYER', file: f.name, picked: picked.length, made, set, skip };
    C.log('DVDCOPYLAYER: Đã sao chép ' + (made + set) + ' lớp từ ' + f.name + (made ? ' (' + made + ' lớp mới' + (set ? ', ' + set + ' lớp ghi đè' : '') + ')' : set ? ' (' + set + ' lớp ghi đè)' : '') + (skip ? ', bỏ qua ' + skip + ' lớp trùng tên' : '') + '.');
  }catch(err){ report(C, err, 'DVDCOPYLAYER'); } }
DVDCAD.addCommand('DVDDOICHUANLOP', 'DVD Rebar: đổi tên / gộp lớp DVD Rebar của bản vẽ theo chuẩn lớp (DVD, tiếng Anh S-, không dấu KC_, Cài đặt hiện tại)', C => cmdLayerStd179(C));
DVDCAD.addCommand('DVDCOPYLAYER', 'DVD Rebar: sao chép lớp (layer) từ một bản vẽ khác (DWG / DWT / DXF) vào bản vẽ hiện hành', C => cmdCopyLayer179(C));
DVDCAD.addCommand('DVDMAQR', 'DVD Rebar: mã QR trên khung tên / cạnh bảng thống kê theo mẫu đường dẫn ({SOBV}, {TENBV}, {LANSUA}, {TEP}, {BANG}) — TatCa / Mau / Xoa', C => cmdQr179(C));
DVDCAD.addCommand('DVDSUADOI', 'DVD Rebar: sửa đổi bản vẽ — TrangThai (trạng thái phát hành), LichSu (lịch sử sửa đổi), BangSuaDoi (bảng theo dõi sửa đổi), DanhSach (thép thay đổi), XoaMay', C => cmdRev179(C));
DVDCAD.addCommand('DVDTKBETONG', 'DVD Rebar: bảng khối lượng bê tông (đã trừ phần giao) và cốp pha theo cấu kiện — từ mô hình 3D lõi', C => cmdConcrete179(C));
DVDCAD.addCommand('DVDSOSANHTK', 'DVD Rebar: so sánh bảng thống kê — hai bảng cũ / mới, hoặc bảng với thép hiện tại (xem trước DVDLINKTK), TatCa; xuất Excel / CSV', C => cmdCompare179(C));
// ribbon: Xuất Bản › Thống Kê ▾ (Bê tông, cốp pha; So sánh thống kê) + Dàn Trang ▾ (Sửa đổi bản vẽ, Mã QR bản vẽ) như ribbon bản AutoCAD; bỏ khỏi NOT_YET
const NOTYET_MAP179B = { 'Bê tông / cốp pha': null, 'Sửa đổi': null, 'Mã QR': null, 'So sánh / sửa / chuyển bảng': 'Sửa / chuyển bảng', 'Lớp': null };
function pruneNotYet179B(){ try{ for(let i = NOT_YET.length - 1; i >= 0; i--){ const row = NOT_YET[i]; row[1] = row[1].split(/([,;] )/).reduce((acc, s, j, a) => { if(j % 2) return acc; const t = s.trim(); const v = Object.prototype.hasOwnProperty.call(NOTYET_MAP179B, t) ? NOTYET_MAP179B[t] : t; if(v) acc.push([v, a[j + 1] || '']); return acc; }, []).map(([t, sep], j, a) => t + (j < a.length - 1 ? (sep || ', ') : '')).join(''); if(!row[1].trim()) NOT_YET.splice(i, 1); } }catch(_){} }
const ribbonDef179B = ribbonDef;
ribbonDef = function(){ const d = ribbonDef179B(); const { m } = RB; pruneNotYet179B();
  try{
    const pub = d.panels.find(p => p.id === 'dvdr-publish');
    const tk = pub && pub.items.find(x => x.t === 'big' && x.cmd === 'DVDTHONGKE');
    if(tk && Array.isArray(tk.menu)){ const a = tk.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDTKCK'); tk.menu.splice(a >= 0 ? a + 1 : tk.menu.length, 0, m('DVDTKBETONG', 'Bê tông, cốp pha', 'Concrete, formwork', 'TABLE'));
      const b = tk.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDBVBS'); tk.menu.splice(b >= 0 ? b : tk.menu.length, 0, m('DVDSOSANHTK', 'So sánh thống kê', 'Compare schedules', 'TABLE'), null); }
    const dt = pub && pub.items.find(x => x.t === 'big' && x.cmd === 'DVDDANTRANG');
    if(dt && Array.isArray(dt.menu)) dt.menu.push(m('DVDSUADOI', 'Sửa đổi bản vẽ', 'Revisions', 'TCOUNT'), m('DVDMAQR', 'Mã QR bản vẽ', 'Drawing QR code', 'TCOUNT'));
    const sy = d.panels.find(p => p.id === 'dvdr-system'), cd = sy && sy.items.find(x => x.t === 'big' && x.cmd === 'DVDCAIDAT');   // Cài Đặt ▾ như bản AutoCAD: Sao chép layer, Đổi chuẩn lớp
    if(cd && Array.isArray(cd.menu)){ const at = cd.menu.findIndex(x => Array.isArray(x) && x[0] === 'DVDTEMPLATE'); cd.menu.splice(at >= 0 ? at + 1 : cd.menu.length, 0, m('DVDCOPYLAYER', 'Sao chép layer', 'Copy layers', 'LAYER'), m('DVDDOICHUANLOP', 'Đổi chuẩn lớp', 'Layer standard', 'LAYER')); }
  }catch(err){ console.warn('dvdrebar ribbon 179 B', err); }
  return d; };
window.__dvdrebarB179 = { state: B179, prune: pruneNotYet179B, layerStd: cmdLayerStd179, copyLayer: cmdCopyLayer179, store: revStore179, entries: revEntries179, refOf: refOf179, partsOf: partsOf179, qrObjs: qrObjs179, onSave: onSaveRev179 };
// ---- hết Đợt 179 B

/* ======================================================================= ribbon: thẻ "DVD Rebar" (vòng 170) — bố trí như ribbon DVD Rebar bản AutoCAD
   Panel, nhãn, thứ tự, nút lớn / nút nhỏ / danh sách ▾ theo bản AutoCAD; chỉ đặt nút có lệnh thật ở bản web (nút AutoCAD chưa có → DVDCHUACOWEB). Nhãn: tiếng Việt / tiếng Anh theo
   ngôn ngữ giao diện DVDCAD. Thẻ đứng ngay sau Trang chủ; lệnh không lặp ở Add-ins › Lệnh add-in (DVDCAD.ribbonTab). */
const RB = {
  big: (cmd, vi, en, icon, menu, o) => Object.assign({ t: 'big', cmd, vi, en, icon }, menu ? { menu } : {}, o || {}),
  sm: (cmd, vi, en, icon, menu) => Object.assign({ t: 'sm', cmd, vi, en, icon }, menu ? { menu } : {}),
  col: (...items) => ({ t: 'col', items }),
  m: (cmd, vi, en, icon) => [cmd, en, vi, icon]
};
function ribbonDef(){
  const { big, sm, col, m } = RB;
  return { en: 'DVD Rebar', vi: 'DVD Rebar', panels: [
    { id: 'dvdr-project', vi: 'Dự Án', en: 'Project', items: [
      big('DVDREBAR', 'Studio', 'Studio', 'PROPERTIES', [m('DVDREBAR', 'DVD Rebar Studio (bảng web, đăng nhập)', 'DVD Rebar Studio (web panel, sign in)', 'PROPERTIES'), m('DVDQUANLY', 'Trung tâm cấu kiện', 'Member center', 'LIST'), m('DVDBANGNEO', 'Bảng neo Dự án / Thống kê + mục DVD Rebar trong Thuộc tính (bật / tắt)', 'Docked panels Project / Schedule + DVD Rebar section in Properties (on / off)', 'PROPERTIES'), null,
        m('DVDVE', 'Vẽ cấu kiện (chọn loại)', 'Draw member (pick type)', 'ADDINCMD'), m('DVDCHEN', 'Chèn lại hình nhận lần cuối', 'Insert last received drawing', 'INSERT'),
        null, m('DVDTANG', 'Tầng dự án', 'Project floors', 'ELEV'), m('DVDLUOITRUC', 'Lưới trục', 'Grid', 'GRID')]),   // ---- Đợt 177 D
      big('DVDNAPBANVE', 'Lấy Dữ\nLiệu', 'Get\nData', 'IMPORT', [m('DVDNAPBANVE', 'Nạp bản vẽ DVD Rebar AutoCAD', 'Import DVD Rebar AutoCAD drawing', 'IMPORT')])] },
    { id: 'dvdr-members', vi: 'Cấu Kiện', en: 'Members', items: [
      big('DVDVEDAM', 'Dầm', 'Beam', 'RECTANG', [m('DVDVEDAM', 'Vẽ dầm', 'Draw beam', 'RECTANG'), m('DVDLANHTO', 'Lanh tô hàng loạt', 'Lintels', 'MLINE'), null, m('DVDQUANLY', 'Quản lý cấu kiện', 'Member manager', 'LIST')]),
      col(sm('DVDVEDAM', 'Vẽ Dầm', 'Draw Beam', 'RECTANG')),
      big('DVDVECOT', 'Cột /\nVách', 'Column /\nWall', 'BOX', [m('DVDVECOT', 'Vẽ thép cột', 'Draw column rebar', 'BOX'), null, m('DVDLOMOVACH', 'Lỗ mở vách', 'Wall openings', 'REGION'), m('DVDVACHLOI', 'Vách lõi', 'Core wall', 'BOUNDARY'),
        m('DVDVACHVAT', 'Vách vát / vách bậc', 'Tapered / stepped wall', 'POLYGON'), m('DVDTUONGVAY', 'Tường vây', 'Diaphragm wall', 'WALL3D')]),
      col(sm('DVDVECOT', 'Vẽ Thép Cột', 'Column Rebar', 'BOX'), sm('DVDLOMOVACH', 'Lỗ Mở Vách', 'Wall Openings', 'REGION')),
      big('DVDVEMONGCOC', 'Móng', 'Footing', 'HATCH', [m('DVDVEMONGCOC', 'Vẽ móng cọc', 'Draw pile cap', 'HATCH'), m('DVDMONGDON', 'Móng đơn', 'Isolated footing', 'RECTANG'), m('DVDMONGBANG', 'Móng băng', 'Strip footing', 'PLINE'),
        m('DVDMONGBE', 'Móng bè', 'Raft foundation', 'GRADIENT'), null, m('DVDCOC', 'Lồng thép cọc khoan nhồi', 'Bored pile cage', 'CYLINDER'), m('DVDGIANGMONG', 'Giằng móng', 'Tie beam', 'MLINE')]),
      col(sm('DVDVEMONGCOC', 'Móng Cọc', 'Pile Cap', 'HATCH'), sm('DVDMONGDON', 'Móng Đơn', 'Isolated', 'RECTANG'), sm('DVDMONGBANG', 'Móng Băng', 'Strip', 'PLINE')),
      big('DVDCAUTHANG', 'Cầu\nThang', 'Stair', 'ARRAYRECT', [m('DVDCAUTHANG', 'Vẽ thép cầu thang', 'Draw stair rebar', 'ARRAYRECT'), m('DVDTHANGXOAN', 'Thang xoắn', 'Spiral stair', 'HELIX'),
        m('DVDTHANGCX', 'Thang công xôn', 'Cantilever stair', 'ARRAYRECT'), m('DVDTHANGREQUAT', 'Thang rẻ quạt', 'Winder stair', 'ARRAYPOLAR'), m('DVDTHANGLIMON', 'Thang limon', 'Stringer stair', 'ARRAYPATH')]),
      big('DVDCKDB', 'Bất\nKỳ', 'Special', 'BOX', [m('DVDCKDB', 'Cấu kiện đặc biệt', 'Special member', 'BOX'), null, m('DVDBE', 'Bể nước, hố pit', 'Tank, pit', 'BOX'),
        m('DVDTUONGCHAN', 'Tường chắn đất', 'Retaining wall', 'WALL3D'), m('DVDPARAPET', 'Tường chắn mái, lan can BTCT', 'Parapet', 'WALL3D'), m('DVDSENO', 'Sê nô', 'Gutter', 'PLINE'),
        m('DVDOVANG', 'Ô văng, mái đón', 'Canopy', 'PLINE')]),
      big('DVDTHEPSAN', 'Sàn', 'Slab', 'REGION', [m('DVDTHEPSAN', 'Vẽ thép sàn', 'Draw slab rebar', 'REGION'), m('DVDSANPHANG', 'Thép sàn phẳng', 'Flat slab rebar', 'HATCH')])] },
    { id: 'dvdr-rebar', vi: 'Thép', en: 'Rebar', items: [
      big('DVDTAG', 'Tag', 'Tag', 'MLEADER', [m('DVDTAG', 'Tag số hiệu thép (nhiều thanh / TungThanh)', 'Rebar mark tag (many bars / one by one)', 'MLEADER'), m('DVDSOHIEU', 'Cập nhật số hiệu', 'Renumber marks', 'TCOUNT')]),   // ---- Đợt 176 C
      col(sm('DVDSUATHANH', 'Sửa Thép', 'Edit Rebar', 'STRETCH'), sm('DVDTHONGTINTHEP', 'Thông Tin Thép', 'Rebar Info', 'ID'), sm('DVDCHEPTHEP', 'Chép Thép', 'Copy Rebar', 'COPY')),
      col(sm('DVDDOITHEP', 'Dời Thép', 'Move Rebar', 'MOVE'), sm('DVDNEOTHEP', 'Neo Thép', 'Anchor Rebar', 'EXTEND')),   // ---- Đợt 177 X (Neo thép vào biên: mục của Vẽ Thép ▾ bản AutoCAD)
      col(sm('DVDRAITHEP', 'Rải Thép', 'Array Bar', 'ARRAYPATH'), sm('DVDGANCK', 'Gán Cấu Kiện', 'Assign Member', 'ATTSYNC'), sm('DVDNHOMTHEP', 'Nhóm Thép', 'Group Bars', 'GROUP', [m('DVDNHOMTHEP', 'Nhóm thép', 'Group bars', 'GROUP'), m('DVDHUYNHOM', 'Hủy nhóm', 'Ungroup bars', 'UNGROUP')])),
      big('DVDCAPNHATTATCA', 'Cập\nNhật', 'Update', 'REGENALL', [m('DVDCAPNHATTATCA', 'Cập nhật tất cả (thép, số hiệu thiếu, bảng thống kê)', 'Update all (rebar, missing marks, schedules)', 'REGENALL'), m('DVDCAPNHAT', 'Cập nhật đường rải, hình thể hiện, tag', 'Update distributions, details, tags', 'REGEN'), m('DVDSOHIEU', 'Cập nhật số hiệu', 'Renumber marks', 'TCOUNT'), m('DVDLINKTK', 'Link thống kê', 'Relink schedules', 'UPDATEFIELD')])] },
    { id: 'dvdr-cut', vi: 'Cắt Nối', en: 'Cut / Splice', items: [   // ---- Đợt 177 X: như BuildCut của ribbon AutoCAD (nút chính Cắt Thép ▾)
      big('DVDCATTHEP', 'Cắt\nThép', 'Cut\nRebar', 'BREAK', [m('DVDCATTHEP', 'Cắt theo vị trí', 'Cut at position', 'BREAK'), m('DVDCATTUDONG', 'Cắt tự động', 'Auto cut', 'DIVIDE'), m('DVDVUNGCAT', 'Vùng cắt', 'Cut zones', 'RECTANG'),
        m('DVDCHIATHEP', 'Chia theo cây', 'Split by stock length', 'MEASURE'), null, m('DVDNOITHEP', 'Nối thép', 'Join bars', 'JOIN'), m('DVDGOPDOAN', 'Gộp đoạn đã cắt', 'Merge cut pieces', 'JOIN')])] },
    { id: 'dvdr-check', vi: 'Kiểm Tra', en: 'Check', items: [   // ---- Đợt 176 C
      col(sm('DVDTIMTHEP', 'Tìm Thép', 'Find Rebar', 'FIND'), sm('DVDLOC', 'Lọc', 'Filter', 'FILTER'))] },
    { id: 'dvdr-publish', vi: 'Xuất Bản', en: 'Publish', items: [
      big('DVDTHONGKE', 'Thống\nKê', 'Rebar\nSchedule', 'TABLE', [m('DVDTHONGKE', 'Thống kê thép', 'Rebar schedule', 'TABLE'), m('DVDTKCK', 'Thống kê theo cấu kiện', 'Schedule by member', 'LIST'), m('DVDTONGHOP', 'Tổng hợp thép', 'Rebar summary', 'DATALINK'), null,   // ---- Đợt 177 P
        m('DVDBVBS', 'Xuất BVBS (máy uốn)', 'Export BVBS (bending machine)', 'ATTEXPORT'), m('DVDLINKTK', 'Link thống kê (dựng lại bảng đã chèn)', 'Relink inserted schedules', 'UPDATEFIELD')]),
      big('DVDVESHOP', 'Vẽ Shop\nHàng Loạt', 'Shop\nDrawings', 'PUBLISH', [m('DVDVESHOP', 'Vẽ cấu kiện chưa vẽ', 'Draw undrawn members', 'PUBLISH'), m('DVDSUA', 'Vẽ lại tại chỗ', 'Redraw in place', 'REFEDIT'), m('DVDDONGBO', 'Đồng bộ bản vẽ', 'Sync drawings', 'SYNC'), null, m('DVDCHENCAD', 'Chèn rời cấu kiện đã lưu', 'Insert stored member (loose)', 'EXPLODE')]),
      big('DVDGHICHU', 'Dàn\nTrang', 'Sheet\nSetup', 'LAYOUTS', [m('DVDGHICHU', 'Ghi chú chung', 'General notes', 'NOTE')]),
      col(sm('DVDXUATEXCEL', 'Xuất Excel', 'Export Excel', 'TABLEEXPORT'), sm('DVDPHOITHEP', 'Phối Thép', 'Bar Optimizer', 'DIVIDE'))] },   // ---- Đợt 177 P
    { id: 'dvdr-system', vi: 'Hệ Thống', en: 'System', items: [
      big('DVDCAIDAT', 'Cài\nĐặt', 'Settings', 'SETTINGS', [m('DVDCAIDAT', 'Cài đặt', 'Settings', 'SETTINGS'), m('DVDCHEDO', 'Cách chèn cấu kiện', 'Member insert mode', 'BLOCK'), null, m('DVDTAIKHOAN', 'Tài khoản', 'Account', 'ABOUT')]),
      big('DVDHUONGDAN', 'Trợ\nGiúp', 'Help', 'HELP', [m('DVDHUONGDAN', 'Hướng dẫn', 'Guide', 'HELP'), m('DVDCHUACOWEB', 'Chưa có trên bản web', 'Not yet on the web version', 'ABOUT')])] } ] };
}
// nút của ribbon bản AutoCAD chưa có ở bản web (tên theo ribbon AutoCAD)
const NOT_YET = [
  ['Dự Án', 'Trung tâm cấu kiện (bảng neo), Mặt bằng kết cấu, Mẫu cấu kiện; Quét mặt bằng, Lấy dữ liệu dầm / cột / móng, Nhập ETABS / IFC, Vị trí 3D'],
  ['Cấu Kiện', 'Mặt cắt, Chép dầm, Dầm cong, Thép dầm trên mặt bằng; Quản lý cột / vách, Rải thép đai, Thép chờ vách; Sàn: ô dốc / sàn móng, nối thép sàn tự động, mặt bằng bố trí thép theo tầng (khu riêng), Quản lý sàn / Xác định sàn trên bản vẽ, Gia cường lỗ vẽ riêng, Gia cường; Bố trí / tọa độ cọc, Thép lưới móng, Thép chờ cột; Cấu kiện bất kỳ, Quản lý cấu kiện đặc biệt'],   // Đợt 176 K: lanh tô, vách vát, tường vây, móng bè, lồng cọc, giằng, thang đặc biệt, cấu kiện đặc biệt, bể đã có
  ['Thép', 'Vẽ thép theo hình dạng, Thanh thép vẽ tự do, Chuyển thép CAD; Dời thép › TrienKhai / TungThanh / KhungBocTach'],   // ---- Đợt 177 X: DVDDOITHEP (dời thanh + tag + nhãn), DVDNEOTHEP đã có
  ['Cắt Nối', 'Mạch ngừng, đợt đổ; cắt thép vòng kín; cắt so le / rải thêm đai trong đoạn nối thép cột'],   // ---- Đợt 177 X: Cắt thép, Cắt tự động, Vùng cắt, Chia theo cây, Nối thép, Gộp đoạn đã có
  ['Xuất Bản', 'Bê tông / cốp pha, QS, Bảng cấu kiện, So sánh / sửa / chuyển bảng; Dàn trang, Xuất Layout, Danh mục, Đánh số tờ, Sửa đổi, Mã QR, Mặt bằng định vị; Xuất PDF'],   // Đợt 177 P: DVDTKCK, DVDTONGHOP, DVDBVBS, DVDXUATEXCEL, DVDPHOITHEP, DVDVESHOP, DVDDONGBO, DVDGHICHU đã có
  ['Kiểm Tra · AI', 'Kiểm tra bản vẽ, Va chạm thép, Dọn dữ liệu; Mô hình 3D, Sửa thép trên 3D, Xuất ETABS / IFC; Trợ lý AI, MCP'],
  ['Tìm Lệnh · Hệ Thống', 'Tìm lệnh, Lệnh gần đây; Cấu hình bản vẽ, Shop VN, Kiểu vẽ, Thư viện thép, Mẫu Excel, Template, Lớp; Có gì mới, Bản mới, Dự án mẫu']];
function notYetDlg(){
  DVDCAD.dialog({ title: 'DVD Rebar — chưa có trên bản web', noCancel: true, ok: () => {},
    html: '<div translate="no" style="max-width:640px"><p style="margin:0 0 8px">Thẻ <b>DVD Rebar</b> bố trí như ribbon của DVD Rebar bản AutoCAD; các nút dưới đây chưa có ở bản web nên không đặt trên thẻ:</p>'
      + NOT_YET.map(([p, t]) => '<div style="margin:0 0 6px"><b>' + esc(p) + '</b> — ' + esc(t) + '</div>').join('') + '</div>' });
}
function helpDlg(){
  const mine = DVDCmd.commands.filter(c => c.k.some(k => /^DVD/.test(k)) && String(c.addin || '').toLowerCase().includes('dvdrebar'));
  DVDCAD.dialog({ title: 'DVD Rebar — hướng dẫn', noCancel: true, ok: () => {}, wide: true,
    html: '<div translate="no"><p style="margin:0 0 8px">Lệnh của add-in DVD Rebar (gõ ở dòng lệnh hoặc bấm trên thẻ ribbon <b>DVD Rebar</b>). Tài liệu: <code>addins/dvdrebar.md</code> · dvdpm.net/dvdrebar/</p><table style="border-collapse:collapse;width:100%">'
      + mine.map(c => '<tr><td style="padding:2px 8px 2px 0;vertical-align:top;white-space:nowrap"><b>' + esc(c.k[0]) + '</b>' + (c.k.length > 1 ? ' <span style="color:#9aa4b2">(' + esc(c.k.slice(1).join(', ')) + ')</span>' : '') + '</td><td style="padding:2px 0">' + esc(String(c.d || '').replace(/ — [^—]*$/, '')) + '</td></tr>').join('') + '</table></div>' });
}
function ribbon(){
  try{
    if(typeof DVDCAD.ribbonTab === 'function'){ DVDCAD.ribbonTab('dvdrebar', ribbonDef(), { after: 'home' }); return; }
    const R = A.ribbon; if(!R || !R.RIB) return;   // DVDCAD cũ (chưa có ribbonTab): thêm thẻ cuối, lệnh vẫn lặp ở Add-ins
    R.RIB.dvdrebar = ribbonDef();
    for(const w of Object.values(R.WS || {})) if(w && Array.isArray(w.tabs) && !w.tabs.includes('dvdrebar')) w.tabs.push('dvdrebar');
    R.render();
  }catch(err){ console.warn('dvdrebar ribbon', err); }
}
ribbon();

startWatch();
// W2: trang chủ DVD Rebar (DVD_HOST.config.dvdrebar.docks) / DVDBANGNEO: dựng bảng neo + nạp lõi ngay (bảng Thuộc tính)
if(docksOn()){ try{ ensureDocks(); core().catch(() => {}); }catch(err){ console.warn('dvdrebar docks', err); } }
// G6 (06/12): trang chủ mở thẳng bản vẽ (DVD_HOST.start) — mở bằng bản vẽ mới mà trình duyệt chưa có dự án web → tạo "Dự án mới" đi cùng (bản vẽ + dự án);
// mở lại bản vẽ gần nhất thì giữ dự án web đang có. G6.start = kết quả DVDCAD.hostStart(), G6.project = đã tạo dự án.
const G6 = { start: null, project: false };
(async () => {
  try{ G6.start = typeof DVDCAD.hostStart === 'function' ? await DVDCAD.hostStart() : 'start'; }catch(_){ G6.start = 'start'; }
  if(G6.start !== 'new' || !HOST_DOCKS) return;
  try{ if(!CORE.ready) await core(); if(!has('projectList') || !has('projectNew')) return;
    const p = await call('projectList'); if(p && p.saved) return;
    await call('projectNew', { title: 'Dự án mới' }); G6.project = true; pushProject(); }
  catch(err){ if(!err || err.code !== 'cancel') console.warn('dvdrebar G6', err); }
})();
window.__dvdrebarBridge = { dispose(){ try{ DVDCAD.off('beforeSaveNod', onSaveNod179N); }catch(_){} window.removeEventListener('message', onMessage); stopWatch(); closePanel(); dropCore(); docksDetach(); clearTimeout(NODT.t); try{ DVDCAD.off('drawingLoaded', onLoadedNod); DVDCAD.off('beforeSaveNod', onBeforeSaveNod); }catch(_){} }, nod: NODT, nodRefresh, schedData, dk: DK, pushSelection, pushSchedule, pushMembers, state: S, core: CORE, db: DB, call, recOfEnt, insertsOf, hitOf, srcEnts, present,
  insertCad: (d, at) => insertCadLoose(DVDCAD, d, at), buildV2, ensureStd, buildV3, rebarObjs, barOf, byH, hOf, geomOf, ev: EV, idle: () => EV.q, looseEnts, memberItems176, g3: G3, gripsList, originOf177, g5: G5, prevBuild5, vbClick5, g6: G6 };
