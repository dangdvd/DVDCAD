/* DVDCAD — Service Worker
   Chiến lược: cache-first cho mọi tài nguyên cùng origin.
   - App shell (HTML/icon/manifest) được nạp sẵn khi cài đặt -> mở offline tức thì.
   - Bộ giải mã DWG (libredwg-web.js ~8.8MB + .wasm ~6.3MB) được lưu cache
     ngay lần đầu mở một file .dwg khi có mạng -> các lần sau dùng offline được.
   Đổi số phiên bản CACHE bên dưới mỗi khi cập nhật file để buộc làm mới.
   HTML dùng network-first: có mạng luôn lấy bản mới nhất, mất mạng mới dùng cache. */
// v6q1: chạy được trong thư mục con của một trang khác (vd /cad/ cạnh ứng dụng chính, cùng nguồn): tên bộ đệm theo phạm vi (scope) của service worker,
//   chỉ xoá bộ đệm cũ của chính DVDCAD trong cùng phạm vi — không đụng bộ đệm của trang chủ / ứng dụng khác cùng nguồn; dvd-host.js (cấu hình nhúng).
const SCOPE = (() => { try { return new URL(self.registration.scope).pathname; } catch (_) { return '/'; } })();
const CACHE = 'dvdcad-v6t1:' + SCOPE;   // v6t1: mục của add-in trong bảng Thuộc tính (DVDCAD.propSection), mục chung thu gọn / mở, bảng Thuộc tính sáng / tối. v6s1: bảng neo cho add-in (DVDCAD.dock / undock / docks / dockFrame), sự kiện selectionChanged / dockChanged / themeChanged. v6r2: add-in (addins/…) tải mạng trước như dvd-*.js; add-in của trang chủ luôn theo bản mới nhất. v6r1: mã %%c / %%d / %%p hiện Ø ° ± khi vẽ chữ, thẻ ribbon riêng của add-in (DVDCAD.ribbonTab), add-in DVD Rebar vòng 170 (số hiệu tag, thẻ như AutoCAD). v6p1: API add-in sự kiện (on / off), XDATA từng đối tượng, nhóm (GROUP), khối lồng + đủ kiểu kích thước khi ghi DXF / DWG. v6o4: add-in DVD Rebar gói v2 (thực thể CAD: kiểu chữ, kiểu kích thước, khối tag + thuộc tính, DVDCHENCAD). v6o3: add-in DVD Rebar bước 3b (DVDNAPBANVE — nạp cấu kiện từ bản vẽ DVD Rebar AutoCAD), nhóm GROUP / XDATA DVDCAD bản cũ khi mở tệp
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon-180.png',
  './sample.dxf',
  './dvd-config.js',
  './dvd-host.js',
  './dvd-collab-core.js',
  './dvd-cloud.js',
  './dvd-cmd.js','./dvd-acad-core.js','./dvd-acad-cmds.js','./dvd-icons.js','./dvd-acad-ui.js','./dvd-acad-more.js','./dvd-acad-ext.js','./dvd-acad-pro.js','./dvd-acad-3d.js','./dvd-acad-3dx.js','./dvd-acad-3dy.js','./dvd-acad-x2.js', './dvd-acad-x3.js', './dvd-acad-x4.js', './dvd-acad-x5.js', './dvd-acad-x6.js', './dvd-acad-x7.js', './dvd-acad-x8.js', './dvd-acad-x9.js', './dvd-acad-dxf.js','./dvd-dwg.js','./dvd-acad-x10.js','./dvd-acad-x11.js','./dvd-acad-x12.js','./dvd-acad-x13.js','./dvd-acad-x14.js','./dvd-acad-x15.js','./dvd-acad-x16.js','./dvd-acad-x17.js', './dvd-acad-dlg.js','./dvd-acad-dlg2.js','./dvd-acad-dlg3.js','./dvd-acad-dlg4.js','./dvd-acad-x18.js','./dvd-acad-x19.js','./dvd-acad-x20.js','./dvd-acad-x21.js','./dvd-acad-x22.js','./dvd-acad-x23.js','./dvd-acad-x24.js','./dvd-acad-x25.js','./dvd-acad-x26.js','./dvd-acad-x27.js','./dvd-acad-x28.js','./dvd-acad-x29.js','./dvd-acad-x30.js','./dvd-acad-x31.js','./dvd-acad-x32.js','./dvd-acad-x33.js','./dvd-acad-x34.js','./dvd-acad-x35.js','./dvd-acad-x36.js','./dvd-acad-x37.js','./dvd-acad-x38.js','./dvd-acad-x39.js','./dvd-acad-x40.js','./vendor/lff/standard.lff','./vendor/lff/simplex.lff','./vendor/lff/romans.lff','./vendor/lff/romand.lff','./vendor/lff/iso.lff','./vendor/lff/italicc.lff','./vendor/fonts/LiberationSans-Regular.ttf','./vendor/fonts/LiberationSans-Bold.ttf','./vendor/fonts/LiberationSerif-Regular.ttf','./vendor/fonts/LiberationSerif-Bold.ttf','./dvd-i18n.js','./dvd-i18n-en.js','./dvd-lisp.js','./dvd-lisp2.js','./dvd-lisp3.js','./dvd-lisp4.js','./dvd-lisp5.js','./dvd-addins.js','./dvd-addins-ev.js','./dvd-addins-dock.js','./dvd-acad-pgp.js','./dvd-acad-cmdline.js','./dvd-help.js','./dvd-desktop.js','./dvd-acad-start.js','./addins/qs-khoi-luong.js','./addins/lisp-tien-ich.lsp','./addins/dvdrebar.js','./ADDIN-API.md','./dvd-acis.js','./vendor/three.min.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // nạp từng file riêng: thiếu 1 file (404) không làm hỏng cả bộ nhớ offline như addAll
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {})))).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // chỉ bộ đệm của DVDCAD: 'dvdcad-<bản>' (bản cũ, không phạm vi) hoặc 'dvdcad-<bản>:<cùng phạm vi>' — Cache Storage dùng chung cả nguồn (origin)
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('dvdcad-') && (!k.includes(':') || k.endsWith(':' + SCOPE))).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // bỏ qua tài nguyên khác origin

  const isHTML = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  // Mô-đun nhỏ dvd-*.js (cấu hình Google, Drive, dòng lệnh): NETWORK-FIRST để sửa xong là máy nào cũng nhận bản mới
  if (/\/dvd-[\w-]+\.js$/.test(url.pathname) || /\/addins\/[\w.-]+$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req.url, { cache: 'no-store' });
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  if (isHTML) {
    // NETWORK-FIRST cho HTML: luôn lấy bản mới nhất, bỏ qua cả HTTP cache
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req.url, { cache: 'no-store' });
        if (res && res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (err) {
        const hit = (await cache.match(req)) || (await cache.match('./index.html')) || (await cache.match('./'));
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  // CÁC TÀI NGUYÊN KHÁC (wasm/js/icon...): cache-first cho nhanh + offline
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()); // lưu lại cho lần sau (gồm cả file DWG decoder)
      return res;
    } catch (err) {
      throw err;
    }
  })());
});
