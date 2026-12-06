/* DVDCAD — chế độ nhúng (?embed=1)
   Ứng dụng khác (DVD Civil) mở DVDCAD trong khung iframe rồi gửi tệp DWG / DXF qua postMessage:
     cha → con  { type: 'dvdcivil:open', name, buf: ArrayBuffer }   (chuyển quyền buf để khỏi chép)
     con → cha  { type: 'dvdcad:loaded' } khi trang nạp xong (không kèm dữ liệu),
                { type: 'dvdcad:opened', name } / { type: 'dvdcad:error', message } sau khi mở.
   Chỉ nhận tệp từ các nguồn trong ALLOW. Tệp mở kiểu này không ghi vào "Bản vẽ gần đây" của DVDCAD. */
(function(){
  'use strict';
  let q; try{ q = new URLSearchParams(location.search); }catch(_){ return; }
  if(q.get('embed') !== '1' || window.parent === window) return;
  const ALLOW = [
    /^https:\/\/([a-z0-9-]+\.)*dvdpm\.net$/,
    /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/,
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  ];
  const ok = o => ALLOW.some(r => r.test(o));
  document.documentElement.classList.add('dvd-embed');
  const reply = (src, origin, m) => { try{ src.postMessage(m, origin); }catch(_){} };
  window.addEventListener('message', async ev => {
    const d = ev.data;
    if(!d || typeof d !== 'object' || d.type !== 'dvdcivil:open' || !ok(ev.origin) || ev.source !== window.parent) return;
    const name = String(d.name || 'ban-ve.dwg').slice(0, 200);
    const buf = d.buf;
    if(!(buf instanceof ArrayBuffer) || !buf.byteLength){ reply(ev.source, ev.origin, { type: 'dvdcad:error', message: 'Thiếu dữ liệu tệp.' }); return; }
    try{
      if(/\.dxf$/i.test(name)) window.loadDXF(await new Blob([buf]).text(), name);
      else await window.loadDWG(buf, name);
      reply(ev.source, ev.origin, { type: 'dvdcad:opened', name });
    }catch(e){
      reply(ev.source, ev.origin, { type: 'dvdcad:error', message: String((e && e.message) || e) });
    }
  });
  const hello = () => { try{ window.parent.postMessage({ type: 'dvdcad:loaded' }, '*'); }catch(_){} };
  if(document.readyState === 'complete') hello(); else window.addEventListener('load', hello);
})();
