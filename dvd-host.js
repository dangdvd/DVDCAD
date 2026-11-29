/* DVDCAD — cấu hình khi chạy NHÚNG trong một trang web khác (vd một ứng dụng đặt DVDCAD ở thư mục con /cad/).
   Mặc định để trống: DVDCAD chạy như bản thường (GitHub Pages, bản Windows). Kịch bản dựng của trang chủ ghi đè tệp này trong bản phát hành của nó.
   window.DVD_HOST = {
     home:      '/',                       // nút "Về <homeLabel>" ở trang Bắt đầu + lệnh VETRANGCHU (đường dẫn cùng nguồn hoặc https://)
     homeLabel: 'Trang chủ',
     addins:    ['addins/x.js'],           // add-in nạp sẵn lần đầu mở (tự nạp khi mở app; gỡ trong APPLOAD thì không nạp lại)
     config:    { 'tên add-in': { … } }    // cấu hình riêng cho add-in (add-in đọc window.DVD_HOST.config[...])
   };
   Xem ADDIN-API.md mục "Chạy nhúng trong trang khác". */
window.DVD_HOST = window.DVD_HOST || null;
