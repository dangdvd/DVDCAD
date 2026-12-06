# Add-in DVD Rebar (cầu nối)

`addins/dvdrebar.js` đưa **DVD Rebar** (vẽ thép dầm, cột, móng, vách, cầu thang…) vào DVDCAD thành lệnh thật: hộp thoại thông số của DVDCAD, chọn điểm trên bản vẽ, hình vẽ thẳng vào bản vẽ thành khối, dữ liệu cấu kiện lưu trong bản vẽ và sửa lại được. Add-in chỉ là cầu nối + giao diện DVDCAD: không chứa mã của DVD Rebar. Phần tính / vẽ thép là **lõi DVD Rebar bản web** chạy ngầm trong một khung (iframe) ẩn, trả lời từng yêu cầu qua `postMessage`.

## Cài

APPLOAD › **Add-in mẫu…** (hoặc lệnh `ADDINS`) › *DVD Rebar — chèn hình thép* › **Cài**. Hoặc APPLOAD › Load file… chọn `addins/dvdrebar.js`. Ribbon có thẻ **DVD Rebar** ngay sau Trang chủ, bố trí như ribbon DVD Rebar bản AutoCAD (xem "Thẻ ribbon DVD Rebar" dưới); lệnh của add-in không lặp ở Add-ins › Lệnh add-in.

## Thẻ ribbon DVD Rebar (vòng 170)

Panel, nhãn (tiếng Việt / tiếng Anh theo ngôn ngữ giao diện), thứ tự, nút lớn / nhỏ / danh sách ▾ theo ribbon của DVD Rebar bản AutoCAD; chỉ có nút trỏ lệnh thật của bản web. Nút của bản AutoCAD chưa có ở web: **Trợ Giúp ▾ › Chưa có trên bản web** (`DVDCHUACOWEB`) liệt kê theo panel (Cắt Nối, Kiểm Tra · AI và phần lớn Thép chưa có).

| Panel | Nút (▾ = danh sách) | Lệnh |
|---|---|---|
| Dự Án | **Studio ▾**: DVD Rebar Studio (bảng web, đăng nhập) · Trung tâm cấu kiện · Vẽ cấu kiện (chọn loại) · Chèn lại hình nhận lần cuối | `DVDREBAR` · `DVDQUANLY` · `DVDVE` · `DVDCHEN` |
|  | **Lấy Dữ Liệu ▾**: Nạp bản vẽ DVD Rebar AutoCAD | `DVDNAPBANVE` |
| Cấu Kiện | **Dầm ▾**: Vẽ dầm · Lanh tô hàng loạt · Quản lý cấu kiện; nút nhanh Vẽ Dầm | `DVDVEDAM` · `DVDLANHTO` · `DVDQUANLY` |
|  | **Cột / Vách ▾**: Vẽ thép cột · Lỗ mở vách · Vách lõi · Vách vát / vách bậc · Tường vây; nút nhanh Vẽ Thép Cột, Lỗ Mở Vách | `DVDVECOT` · `DVDLOMOVACH` · `DVDVACHLOI` · `DVDVACHVAT` · `DVDTUONGVAY` |
|  | **Móng ▾**: Vẽ móng cọc · Móng đơn · Móng băng · Móng bè · Lồng thép cọc khoan nhồi · Giằng móng; nút nhanh Móng Cọc, Móng Đơn, Móng Băng | `DVDVEMONGCOC` · `DVDMONGDON` · `DVDMONGBANG` · `DVDMONGBE` · `DVDCOC` · `DVDGIANGMONG` |
|  | **Cầu Thang ▾**: Vẽ thép cầu thang · Thang xoắn · Thang công xôn · Thang rẻ quạt · Thang limon | `DVDCAUTHANG` · `DVDTHANGXOAN` · `DVDTHANGCX` · `DVDTHANGREQUAT` · `DVDTHANGLIMON` |
|  | **Bất Kỳ ▾**: Cấu kiện đặc biệt (chọn loại) · Bể nước, hố pit · Tường chắn đất · Tường chắn mái, lan can BTCT · Sê nô · Ô văng, mái đón | `DVDCKDB` · `DVDBE` · `DVDTUONGCHAN` · `DVDPARAPET` · `DVDSENO` · `DVDOVANG` |
| Thép | Sửa Thép · Thông Tin Thép · Chép Thép | `DVDSUATHANH` · `DVDTHONGTINTHEP` · `DVDCHEPTHEP` |
| Cấu Kiện | **Dầm ▾**: Vẽ dầm · Quản lý cấu kiện; nút nhanh Vẽ Dầm | `DVDVEDAM` · `DVDQUANLY` |
|  | **Cột / Vách ▾**: Vẽ thép cột · Lỗ mở vách · Vách lõi; nút nhanh Vẽ Thép Cột, Lỗ Mở Vách | `DVDVECOT` · `DVDLOMOVACH` · `DVDVACHLOI` |
|  | **Móng ▾**: Vẽ móng cọc · Móng đơn · Móng băng; nút nhanh Móng Cọc, Móng Đơn, Móng Băng | `DVDVEMONGCOC` · `DVDMONGDON` · `DVDMONGBANG` |
|  | **Cầu Thang ▾**: Vẽ thép cầu thang | `DVDCAUTHANG` |
| Thép | **Tag ▾** · Sửa Thép · Thông Tin Thép · Chép Thép · Rải Thép · Gán Cấu Kiện · **Nhóm Thép ▾** · **Cập Nhật ▾** (Đợt 176 C) | `DVDTAG` · `DVDSOHIEU` · `DVDSUATHANH` · `DVDTHONGTINTHEP` · `DVDCHEPTHEP` · `DVDRAITHEP` · `DVDGANCK` · `DVDNHOMTHEP` · `DVDHUYNHOM` · `DVDCAPNHATTATCA` · `DVDCAPNHAT` · `DVDLINKTK` |
| Kiểm Tra | Tìm Thép · Lọc (Đợt 176 C) | `DVDTIMTHEP` · `DVDLOC` |
| Xuất Bản | **Thống Kê ▾**: Thống kê thép | `DVDTHONGKE` |
|  | **Vẽ Shop Hàng Loạt ▾**: Vẽ lại tại chỗ · Chèn rời cấu kiện đã lưu | `DVDSUA` · `DVDCHENCAD` |
| Hệ Thống | **Cài Đặt ▾**: Cài đặt · Cấu hình của bản vẽ · Bộ thông số Shop VN · Shop / thiết kế · Load template · Cấu hình add-in (địa chỉ trang, cách chèn, thép chép) · Cách chèn cấu kiện · Tài khoản | `DVDCAIDAT` · `DVDCAUHINHBV` · `DVDSHOPVN` · `DVDKIEUVE` · `DVDTEMPLATE` · `DVDCAUHINHADDIN` · `DVDCHEDO` · `DVDTAIKHOAN` (Đợt 178 R) |
|  | **Trợ Giúp ▾**: Hướng dẫn · Chưa có trên bản web | `DVDHUONGDAN` · `DVDCHUACOWEB` |

Lệnh vẽ theo loại (`DVDLOMOVACH`, `DVDVACHLOI`, `DVDMONGDON`, `DVDMONGBANG`, `DVDCAUTHANG`; như `DVDVEDAM` / `DVDVECOT` / `DVDVEMONGCOC`) gọi đúng loại của lõi (`wall`, `core_wall`, `isolated_footing`, `strip_footing`, `stair`); lõi không có loại đó thì lệnh báo rõ. Thẻ dựng bằng `DVDCAD.ribbonTab` (ADDIN-API.md › Thẻ ribbon riêng); DVDCAD cũ chưa có API này: thẻ thêm ở cuối như trước.

## Lệnh

| Lệnh | Việc |
|---|---|
| `DVDVEDAM` (`DVDDAM`) · `DVDVECOT` (`DVDCOT`) · `DVDVEMONGCOC` (`DVDMONGCOC`) | Hộp thoại thông số (mặc định của DVD Rebar, tên chưa trùng: D1, C1, M1…) → **Vẽ…** → điểm chèn (kéo thấy hình, điểm chèn = góc trái dưới khung bao) → khối `DVDR_<loại>_<tên>`. Một lần `U` gỡ hết |
| `DVDLOMOVACH` · `DVDVACHLOI` · `DVDMONGDON` · `DVDMONGBANG` · `DVDCAUTHANG` | (vòng 170) Như trên cho vách lỗ mở, vách lõi, móng đơn, móng băng, cầu thang (tên lệnh như bản AutoCAD) |
| `DVDLANHTO` · `DVDCOC` · `DVDVACHVAT` · `DVDTUONGVAY` · `DVDMONGBE` · `DVDGIANGMONG` · `DVDTHANGXOAN` · `DVDTHANGREQUAT` · `DVDTHANGLIMON` · `DVDTHANGCX` · `DVDBE` · `DVDTUONGCHAN` · `DVDPARAPET` · `DVDSENO` · `DVDOVANG` · `DVDCKDB` | (Đợt 176 K) Như trên cho bộ lanh tô (`lintel`), lồng thép cọc (`pile_cage`), vách vát (`taper_wall`), tường vây (`diaphragm_wall`), móng bè (`raft` — ô móng chữ nhật nhập số), giằng móng (`tie_beam`), cầu thang xoắn ốc / rẻ quạt / dầm limon / bậc công xôn (`spiral_stair` / `winder_stair` / `limon_stair` / `cantilever_stair`), bể (`tank`), tường chắn đất / tường chắn mái / sê nô / ô văng / bậc tam cấp (`retaining_wall` / `parapet` / `gutter` / `canopy` / `steps`). `DVDCKDB` hỏi loại như bản AutoCAD [Be / TuongChan / Parapet / SeNo / OVang / TamCap]. Mục "Đợt 176 K" cuối tệp |
| `DVDCAUHINHADDIN` · `DVDTAIKHOAN` · `DVDHUONGDAN` · `DVDCHUACOWEB` | (vòng 170; Đợt 178 R: trước là DVDCAIDAT) Cài đặt của add-in (như ⚙ của bảng) · bản quyền + trạng thái lõi · danh sách lệnh · nút ribbon bản AutoCAD chưa có ở web |
| `DVDVE` | Như trên, hỏi loại: mọi loại lõi DVD Rebar sửa được (dầm, cột, vách lỗ mở, vách lõi, móng cọc, móng đơn, móng băng, cầu thang — danh sách lấy từ lõi, không ghi cứng trong add-in) |
| `DVDSUA` | Chọn một đối tượng của khối DVD Rebar → hộp thoại với dữ liệu đã lưu → **Vẽ lại**: mọi bản chèn của cấu kiện đó được vẽ lại tại chỗ (giữ điểm chèn, góc xoay, tỉ lệ), một lần `U`. Đổi tên → khối đổi theo tên mới. Chọn **hình AutoCAD gốc** của cấu kiện đã nạp (`DVDNAPBANVE`): xoá các đối tượng của hình gốc, chèn khối `DVDR_…` tại cùng vị trí — một lần `U` trả cả hình gốc lẫn dữ liệu |
| `DVDNAPBANVE` (`DVDNAP`) | Bản vẽ do **DVD Rebar bản AutoCAD** tạo (DWG / DXF): đọc dữ liệu cấu kiện trong bản vẽ (NOD › `DVDRebar`; bản vẽ trước 03/11/2026: `DVDCAD`) bằng lõi (`importDwg`) → danh sách (loại, tên, nguồn, hình gốc liên kết, đã có trong bản vẽ hay chưa) → **Nạp** vào dữ liệu của bản vẽ. Trùng tên cấu kiện đã có: bỏ qua, trừ khi đánh dấu "thay". Một lần `U` bỏ lần nạp |
| `DVDTHONGKE` (`DVDTK`) | Thống kê thép mọi cấu kiện có khối trên bản vẽ + mọi cấu kiện đã nạp từ bản vẽ AutoCAD (còn hình gốc, hoặc chỉ có dữ liệu như bảng của bản AutoCAD) (bảng như trang Thống kê "cả dự án" của DVD Rebar web) → **Chèn bảng…** (góc trên trái, khối `DVDR_TK_<n>`) hoặc **Xuất CSV** |
| `DVDQUANLY` (`DVDQL`) | Danh sách cấu kiện trong bản vẽ: Chọn (tô chọn + phóng tới, cả hình AutoCAD gốc), Sửa… (hình gốc: vẽ lại thành khối), Chèn… (thêm bản chèn), Đổi tên, Chép, Xoá (dữ liệu + bản chèn; hình AutoCAD gốc giữ nguyên) |
| `DVDREBAR` (`DVDR`) | Bảng nổi DVD Rebar web (bước 1): **đăng nhập bản quyền** ở đây; chọn cấu kiện của dự án web và bấm "Chèn vào bản vẽ". Bảng đang mở: Đóng / Tải lại / Địa chỉ / Chèn lại / Trạng thái (bản quyền, lõi) / Nạp lõi lại |
| `DVDCHEN` | Chèn lại hình nhận lần cuối từ bảng nổi |
| `DVDCHENCAD` | (Vòng 6) Chèn **rời** một cấu kiện đã lưu trong bản vẽ bằng thực thể CAD thật của DVD Rebar (gói v2): kích thước thật kiểu `DVD_1-25` (sửa / kéo được), khối tag `DVD_TAG2` có thuộc tính MARK / DESC / DESC2, chữ kiểu `DVD_TEXT` — như bản AutoCAD vẽ. Không gom khối `DVDR_…` (để so / in) |

Hộp thoại thông số dựng từ mô tả của lõi (`describe`): thẻ (tab), nhóm có công tắc, nhãn + đơn vị, ô số / chữ / thép (`2d16`, `d8a200`), ô chọn, ô "dùng" (thép tuỳ chọn), danh sách / đối tượng con (mở bằng "▸ n mục", thêm / xoá mục, "‹ Quay lại"). Mỗi lần đổi một ô, lõi ghi thử (`set`): giá trị sai thì câu lỗi hiện ngay dưới ô và dữ liệu không đổi; lỗi của cả cấu kiện (ví dụ b ≤ 0) hiện ở đầu hộp thoại; hình xem trước bên phải tự vẽ lại. **Vẽ…** kiểm cả cấu kiện (`validate`) và trùng tên trong bản vẽ trước khi đóng.

- Xem, sửa thông số, xem trước, xem bảng thống kê: không cần bản quyền. **Chèn hình / chèn bảng / xuất CSV** tính là xuất: cần tài khoản DVD Rebar có bản quyền (đăng nhập trong bảng `DVDREBAR`). Chưa có: lệnh dừng với câu chặn của DVD Rebar, lệnh sau tự nạp lại lõi để đọc tài khoản vừa đăng nhập.
- Lõi nạp lần đầu khi chạy lệnh (vài giây khi đã có bộ nhớ đệm). Không nạp được (mất mạng, máy chủ chưa chạy): báo rõ sau tối đa 40 s kể từ khi trang tải xong; Esc huỷ chờ bất cứ lúc nào.
- Chữ trong hộp thoại / bảng là dữ liệu của DVD Rebar: không qua bộ dịch giao diện tiếng Anh của DVDCAD (`translate="no"`).

## Địa chỉ trang DVD Rebar

Mặc định `http://localhost:5288/?nhung=dvdcad` (chạy DVD Rebar web trên máy); DVDCAD chạy nhúng ở `/cad/` của trang DVD Rebar: `/?nhung=dvdcad` cùng nguồn (xem "Chạy ở `/cad/`"). Đổi bằng nút ⚙ trên bảng hoặc `DVDREBAR` › Địa chỉ. Lõi chạy ngầm dùng cùng địa chỉ với `?nhung=api`.

## Lưu trong bản vẽ (định dạng phiên bản 1 — để bước 3 ánh xạ với bản AutoCAD)

**1. Dữ liệu cấu kiện** — trong dữ liệu riêng của DVDCAD (`XRECORD DVDCAD_DATA` của DXF / DWG, JSON), khoá `dx.dvdrebar` (cơ chế `A.docExt` như vết can TRACE, Design Feed):

```json
{ "v": 1, "sched": 1,
  "members": [
    { "kind": "beam", "catalog": "Dầm", "name": "D1", "block": "DVDR_beam_D1", "base": [-325, -4570], "mod": "2026-11-28T11:13:18.411Z",
      "xml": "<?xml version=\"1.0\" encoding=\"utf-16\"?>\n<BeamModel …>…</BeamModel>" } ] }
```

- `kind`: mã loại của DVDVESHOP / DVDVELAI — `beam`, `column`, `pile_cap`, `isolated_footing`, `strip_footing`, `wall`, `core_wall`, `stair` (cùng mã với tệp JSON dự án của DVD Rebar web).
- `xml`: **một** mô hình, ghi bằng chính `XmlSerializer` của DVD Rebar (`BeamModel` / `ColumnDef` / `PileCapModel` / `IsolatedFootingParams` / `StripFootingParams` / `WallDef` / `CoreDef` / `StairParams`) — đúng dạng một phần tử của danh sách mà DVD Rebar bản AutoCAD lưu trong bản vẽ (`BeamList.Beams`, `ColumnList.Columns`, `PileCapList.Caps`, …). Add-in không đọc / sửa XML; chỉ lõi đọc.
- `block`: tên khối của cấu kiện; `base`: điểm gốc của khối trong toạ độ của lõi (góc trái dưới khung bao lần chèn đầu) — vẽ lại giữ nguyên gốc này nên hình đứng yên dù khung bao đổi.
- `sched`: số thứ tự bảng thống kê đã chèn (`DVDR_TK_<n>`).
- Bản sao trong trình duyệt (`localStorage` `dvdrebar:doc::<tên bản vẽ>`) để bản vẽ đang mở chưa lưu không mất dữ liệu khi tải lại trang; mở tệp thì dữ liệu trong tệp được dùng.

**2. Khối** `DVDR_<kind>_<tên>` (ký tự cấm trong tên khối → `_`; trùng sau khi thay → hậu tố `_2`…): INSERT + định nghĩa BLOCK như khối thường (DXF ghi biến thể khác hình là `TÊN$1`, add-in bỏ hậu tố khi tìm). Toạ độ khối = toạ độ của lõi − `base`, đơn vị mm, lớp / màu / kiểu nét theo gói hình của DVD Rebar.

**3. XDATA của INSERT**, ứng dụng `DVDREBARWEB`:

| Mã | Giá trị |
|---|---|
| 1001 | `DVDREBARWEB` |
| 1000 | `kind` (`beam`…; bảng thống kê: `schedule`) |
| 1000 | tên cấu kiện (`D1`; bảng thống kê: tên khối `DVDR_TK_1`) |
| 1070 | phiên bản định dạng = 1 |

Trong DVDCAD XDATA của khối chèn nằm ở `e.bxd` của mọi đối tượng thành phần (đọc bằng `DVDCAD.xdata(e, 'DVDREBARWEB')`), ghi vào INSERT khi lưu DXF / DWG. `DVDSUA` tìm cấu kiện theo XDATA, không có thì theo tên khối.

> Bước 2 dùng tên ứng dụng `DVDREBAR`. Tên ứng dụng (RegApp) của AutoCAD **không phân biệt hoa thường** nên `DVDREBAR` trùng `DVDRebar` của chính DVD Rebar bản AutoCAD (bản vẽ có cả hai → bảng APPID hai bản ghi cùng tên). Từ bước 3b: `DVDREBARWEB`; khối bước 2 (XDATA `DVDREBAR` đúng chữ hoa, cặp đầu không phải `TYPE`) được đổi tên ứng dụng khi mở bản vẽ (lưu lại để ghi).

**4. Cấu kiện nạp từ bản vẽ DVD Rebar AutoCAD** (`DVDNAPBANVE`, bước 3b). Bản ghi cấu kiện như trên (`xml` = mô hình lấy nguyên từ XRECORD `BEAMS` / `COLUMNS` / `FOOTINGS`…, `block` dành sẵn, `base` = null tới khi vẽ lại) + `src`:

```json
"src": { "file": "Mat_bang_ket_cau.dwg", "root": "DVDRebar", "key": "BEAMS",
         "group": "DVDDAM_D1_86F4AE11", "ghandle": "153F", "at": [3578.78, -50558.45], "link": [3578.78, -50558.45],
         "handles": ["1358", "1359", …], "bbox": [3110.4, -59563.0, 15888.0, -49755.3], "n": 365, "imported": "2026-11-28T…",
         "replaced": "…", "removed": 365, "placed": [3578.78, -50558.45] }
```

- Liên kết hình gốc: DVDCAD đọc **nhóm (GROUP)** của AutoCAD lúc mở DWG / DXF (`DVDCAD.groups()`, thực thể mang `e.agrp`) — nhóm `DVDDAM_…` / `DVDCOT_…` / `DVDMONGDB_…`… có XDATA `DVDRebar` (`TYPE` = `BEAMDRAW` / `COLDRAW` / `FOOTINGDRAW` / `PILECAPDRAW` / `WALLDRAW` / `COREDRAW` / `STAIRDRAW`, tên, điểm gốc `X` / `Y`). Ghép cấu kiện ↔ nhóm: handle nhóm ghi trong mô hình (`LinkGroup`), không có thì cùng loại + tên.
- `group` / `ghandle` / `handles` (handle AutoCAD lúc nạp, tối đa 5000) chỉ đúng với tệp gốc: DVDCAD chưa ghi lại GROUP và đánh lại handle khi lưu. Liên kết **bền** là dấu XDATA trên từng đối tượng của hình gốc: ứng dụng `DVDREBARWEB` = [`1000` kind, `1000` tên, `1070` 1, `1000` `"SRC"`] (thành phần khối chèn / kích thước: trên INSERT / DIMENSION). Lưu DXF / DWG, mở lại → `DVDSUA` / `DVDTHONGKE` vẫn nhận ra hình gốc.
- `at` = điểm gốc ghi trong XDATA của nhóm (`X`, `Y`), `link` = `LinkX` / `LinkY` của mô hình (dầm, móng, đài cọc). Vẽ lại: toạ độ của lõi + `at` = toạ độ bản vẽ (DVD Rebar AutoCAD vẽ bằng cùng hàm tại điểm gốc đó). Cạnh trái + cạnh trên / dưới của hình lõi lệch > 25 % cỡ hình so với hình gốc (hình gốc đã bị dời) → khớp góc trái trên khung bao. Ghi `placed` (điểm đã dùng), `replaced` (lúc vẽ lại), `removed` (số đối tượng gốc đã xoá).
- Cấu kiện không có hình (chỉ có trong bảng của bản AutoCAD, vd cột `C1`, móng `M1` của `Mat bang ket cau.dwg`) vẫn được nạp, có trong `DVDQUANLY` / `DVDTHONGKE`; **Chèn…** trong `DVDQUANLY` để vẽ.
- Chưa nạp được (giữ nguyên trong bản vẽ, không đụng tới): lưới trục `GRID`, bảng tầng `FLOORS`, `PLANBUILD` (thông số dựng mặt bằng — chỉ có phía CAD), tường vây / vách vát / lồng cọc / lanh tô / cấu kiện đặc biệt / loại ô sàn…, ô sàn khai báo bằng XDATA (`TYPE` = `SLAB` trên đường bao — bản web chưa có sàn), loại web chưa sửa được (cầu thang đặc biệt…). Lệnh liệt kê các mục này.

**5. Hoàn tác.** Mọi lệnh của add-in (vẽ, sửa, nạp, xoá / chép / đổi tên trong `DVDQUANLY`, chèn bảng) gắn bản trước / sau của dữ liệu cấu kiện (`dx.dvdrebar`), định nghĩa khối `DVDR_…` liên quan và dấu XDATA `SRC` vào chính bước UNDO của DVDCAD (`{ op: 'multi', steps: [hình, { op: 'fn', undo, redo }] }`; lệnh chỉ đổi dữ liệu: một bước `fn` riêng) — `U` / `REDO` trả cả hình lẫn dữ liệu.

**6. Bản vẽ kiểu cũ** (trước 03/11/2026: NOD `DVDCAD`, XDATA ứng dụng `DVDCAD`). DVDCAD giữ XDATA `DVDCAD` **dạng của DVD Rebar** (cặp đầu `1000 "TYPE"`) khi mở DWG / DXF và ghi lại khi lưu; dữ liệu riêng của DVDCAD cùng tên ứng dụng (`P:…`, `RGN`, `S3D`) không bao giờ bắt đầu bằng `TYPE` nên không lẫn. Một đối tượng mà DVDCAD cần ghi dữ liệu riêng `DVDCAD` (mỗi ứng dụng chỉ một lần trên một đối tượng) thì XDATA bản cũ của nó bị bỏ khi lưu. `DVDNAPBANVE` đọc thư mục `DVDCAD`; bản vẽ thử `Drawing1_recover009.dwg` chỉ có `COLMEMBERS` (không phải danh sách cấu kiện) → 0 cấu kiện, 2 nhóm hình (`DVDCOT_C66…`, `DVDDAM_D66…`) không có dữ liệu.

Đã kiểm (28/11): lưu DXF 2018 và DWG 2018 trong DVDCAD, mở lại → 3 cấu kiện + XDATA + khối còn nguyên, `DVDSUA` (cả đổi tên, cả khối đã xoay 30°) chạy đúng. Bước 3b (28/11): `Mat bang ket cau.dwg` → `DVDNAPBANVE` 12 cấu kiện (10 dầm liên kết hình gốc, C1 + M1 chỉ dữ liệu) → `DVDSUA` D1 trên hình gốc → khối đúng chỗ → `U` trả hình + dữ liệu → `DVDTHONGKE` 12 cấu kiện → lưu DWG, mở lại → `DVDSUA` vẫn chạy; XDATA `DVDCAD` bản cũ còn nguyên sau lưu DXF / DWG.

## Giao thức lõi chạy ngầm (cho người viết cầu nối khác)

Khung ẩn mở `…/?nhung=api`; bắt tay như bảng nổi (`dvdcad.hello` lặp mỗi 0,5 s → `{ type: "dvdrebar.ready", v: 1, api: true, proto: 1, methods: [...] }`, gửi khi lõi .NET đã sẵn sàng). Gọi:

| Chiều | Gói |
|---|---|
| DVDCAD → lõi | `{ type: "dvdrebar.rpc", v: 1, id, method, params }` |
| lõi → DVDCAD | `{ type: "dvdrebar.rpc.result", v: 1, id, ok: true, result }` hoặc `{ …, ok: false, error: { code, message } }` |

`code` lỗi: `denied` (chưa bản quyền — `message` là câu chặn), `invalid` (dữ liệu sai), `draw`, `bad`, `unsupported`, `loading`, `error`.

| `method` | `params` | `result` |
|---|---|---|
| `hello` | — | `{ proto, app, methods }` |
| `status` | — | `{ signedIn, email, licensed, licenseText, canInsert, notice?, devServer }` |
| `kinds` | — | `[{ kind, catalog, studio, prefix, create, draw }]` |
| `new` | `{ kind, name? }` | thành viên (dưới) với dữ liệu mặc định |
| `describe` | `{ kind, xml, path? }` | thành viên |
| `set` | `{ kind, xml, path?, field, text }` | thành viên + `fieldError?` (lỗi ô: xml không đổi), `written`, `enabledChanged` |
| `listAdd` / `listRemove` | `{ kind, xml, path?, field, index? }` | thành viên |
| `validate` | `{ kind, xml }` | `{ name, error }` (`null` = hợp lệ) |
| `preview` | `{ kind, xml }` | `{ svg }` hoặc `{ error }` — không cần bản quyền |
| `render` | `{ kind, xml, title?, v? }` | `{ name, counts, packet }` — `packet` là gói `dvdrebar.insert` v1 (dưới); `v: 2` (vòng 6, add-in mới luôn gửi) → gói v2 thực thể CAD; lõi cũ bỏ qua `v` và trả v1; cần bản quyền |
| `importDwg` | `{ nod }` — nút thô của `DVDCAD.namedObjects()` (thư mục `DVDRebar` / `DVDCAD`) | `{ root, legacy, members: [{ kind, catalog, name, source, xml, supported, note?, error?, link?: { group, x, y } }], raw: [{ key, type, count, note }], notes }` — không cần bản quyền |
| `schedule` | `{ items: [{ kind, name, xml }], title?, packet?, csv? }` | `{ members, totalKg, totalText, groups: [{ label, kg, rows: [...] }], byDia, failed, notes, denied?, packet?, csv? }` — dòng + tổng luôn có; `packet` (bảng để chèn) và `csv` cần bản quyền |

Thành viên: `{ kind, catalog, name, title, xml, error?, sheet }`; `sheet` = `{ type, path, groups: [{ key, title, tab, switch?, fields: [tên] }], fields: [{ name, label, unit?, tab, group, kind: bool|optionalbar|bar|choice|list|text|child, bar?, value, enabled, readonly, settable, numeric?, choices?, exclusive?, items?, canAdd?, count?, description? }], validation? }`. `path` trỏ vào danh sách / đối tượng con: `"Trường"`, `"Trường[i]"`, nối bằng `/`.

## Gói hình `dvdrebar.insert` (phiên bản 1, dùng chung cho bảng nổi và `render`)

`{ type: "dvdrebar.insert", v: 1, name, title, kind, units: "mm", base: {x, y}, bbox: [x0, y0, x1, y1], layers: [{ name, color, linetype }], ents: [...] }` — mục trong `ents` (toạ độ mm, góc độ, ngược chiều kim đồng hồ; `color` = ACI, bỏ trống = theo lớp):

- `{ t: "line", layer, x1, y1, x2, y2 }`
- `{ t: "pline", layer, pts: [[x, y], …], bulges?: [b…], closed, width? }` — cung theo độ phình như LWPOLYLINE; `width` = bề rộng đều (chấm thép: 2 đỉnh, phình 1, kín)
- `{ t: "circle", layer, cx, cy, r }` · `{ t: "arc", layer, cx, cy, r, a1, a2 }`
- `{ t: "text", layer, x, y, h, text, rot, ha: "left|center|right", va: "bottom|middle|top" }`
- `{ t: "hatch", layer, pts, pattern, scale, angle }` — mẫu DVDCAD không có thì chèn đường bao

## Gói hình `dvdrebar.insert` phiên bản 2 (vòng 6 — thực thể CAD như AutoCAD)

`{ type: "dvdrebar.insert", v: 2, name, kind, title, units: "mm", base: {x, y}, bbox, standards, ents, counts }` — `hello` của lõi trả thêm `packets: [1, 2]`.

- `standards` = bảng chuẩn của DVD Rebar (`DrawStandards.ToJson` của lõi): `layers[]` (`name, color` ACI, `linetype`, `weight` 1/100 mm, `description`, `plot`), `textStyle` (`DVD_TEXT`, `font` Arial, `widthFactor`, `height`), `dimStyle` (`name` `DVD_1-<tỉ lệ>`, `vars` = 25 biến DIM* như AutoCAD: DIMSCALE, DIMTXT, DIMASZ, DIMEXE, DIMEXO, DIMGAP, DIMTAD, DIMDLE, DIMBLK `_ARCHTICK`, DIMCLRD / E / T…), `tagBlock` (`DVD_TAG2`: vòng tròn bán kính + thuộc tính MARK / DESC / DESC2 vị trí, cao, căn lề, màu), `arrowBlock`.
- `ents[]` = thực thể CAD (`DrawEnt.ToJson` của lõi): `type` LINE / LWPOLYLINE / CIRCLE / TEXT / MTEXT / DIMENSION / INSERT / HATCH, `layer`, `color` (ACI; 256 theo lớp, 0 theo khối), `lts` (tỉ lệ nét riêng), `pts`, `bulges`, `w0` / `w1` (bề rộng đầu / cuối từng đỉnh), `closed`, `radius`, `text`, `height`, `widthFactor`, `style`, `just` (`BottomLeft`…`TopRight`), `rotation` (rad), DIMENSION: `pts` = gốc gióng 1, 2, điểm đường kích thước + `style`, `value`, `tc` (tâm chữ như AutoCAD đặt — chữ không lọt giữa hai gióng thì ra ngoài); INSERT: `block`, `scale`, `attrs[{ tag, text, at, just, height, color }]`; HATCH: `pattern`, `patternScale`, `patternAngle`; thép: `rebar{ mark, dia, bars }`; `box`.
- Add-in dựng bằng bộ máy DVDCAD: lớp (màu, kiểu nét, độ dày), kiểu chữ `A.TS` (tạo `DVD_TEXT` nếu chưa có), kiểu kích thước `A.dimStyles` (biến DIM* đổi sang bội số cao chữ của DVDCAD) + `A.dimBuild` (kích thước thật, `*DIM`), khối `DVD_TAG2` (`window._dvdBlocks`, vòng tròn + chữ thuộc tính) và bản chèn có thuộc tính (`e.att`), hatch theo `A.PATS`, đa tuyến bề rộng `widePoly`. Trong khối `DVDR_…` (DVDVE / DVDSUA) kích thước và tag thành nét + chữ thường (khối lồng chưa ghi được); `DVDCHENCAD` chèn rời bằng thực thể thật.
- Đã kiểm (29/11, DVDCAD cục bộ): D1 thiết kế (tắt khung bóc tách) chèn bằng `DVDCHENCAD` → lưu DXF (R2018) → đọc lại: LINE 232, LWPOLYLINE 180, CIRCLE 4, TEXT 37, DIMENSION 32, INSERT 50, ATTRIB 107 — trùng hẳn 642/642 với JSON AutoCAD của bài tự kiểm "Đợt 164 D" (lớp, toạ độ làm tròn 1 mm, chữ, cao chữ, kiểu chữ, điểm định nghĩa kích thước, điểm chèn + tỉ lệ khối, điểm căn chữ / thuộc tính 144/144). Còn khác ở tệp DXF do DVDCAD ghi: bảng DIMSTYLE chỉ có `Standard` (kích thước ghi `3 = Standard`), khối tag ghi hai biến thể `DVD_TAG2` / `DVD_TAG2$1`.

Bảng nổi (bước 1) gửi thêm `{ type: "dvdrebar.ready", v: 1 }` và `{ type: "dvdrebar.denied", v: 1, message }`.

An toàn: DVDCAD chỉ nhận gói từ đúng khung (bảng / lõi) và đúng nguồn (origin) của địa chỉ đã cấu hình, chỉ gửi tới nguồn đó (không dùng `"*"`); trang DVD Rebar chỉ bắt tay với nguồn trong danh sách cho phép của nó (máy cục bộ, `https://dangdvd.github.io`, `dvdpm.net`).

## Vòng X3 — thép rời, sửa từng thanh như AutoCAD (giao thức `proto` 2)

Khi lõi DVD Rebar trả `proto: 2` (bắt tay `dvdrebar.ready` / `hello`), `DVDVEDAM` / `DVDVECOT` / `DVDVEMONGCOC` / `DVDVE` / `DVDQUANLY › Chèn…` **chèn thực thể rời** (gói v3) thay cho khối `DVDR_…` — như DVD Rebar bản AutoCAD vẽ. Lõi cũ (`proto` 1) hoặc `DVDCHEDO › Khoi` (cấu hình ⚙): khối như trước; cấu kiện đã chèn thành khối giữ nguyên cách của nó.

| Lệnh / thao tác | Việc |
|---|---|
| chèn (gói v3) | Mỗi thực thể của gói thành một đối tượng DVDCAD: thanh (LWPOLYLINE / LINE), đường rải, nhãn đoạn, kích thước thật `DVD_1-25`, tag = INSERT `DVD_TAG2` có thuộc tính MARK / DESC / DESC2. Đối tượng thép mang **XDATA `DVDRebar` của chính DVD Rebar bản AutoCAD** (dưới). Cả cấu kiện = **GROUP** `DVDR_<loại>_<tên>` + XDATA nhóm của lõi. Dữ liệu cấu kiện (XML) vẫn ở `dx.dvdrebar`, bản ghi có `loose: { group, at: [dx, dy], v: 3, n }` (độ dời toạ độ lõi → bản vẽ) |
| nhấp đúp thanh / tag / đường rải (T2) · `DVDSUATHANH` | Hộp sửa thanh: mô tả của lõi (`describeBar`) + Φ, số lượng, khoảng cách (thanh rải) → `editBar` → áp `{ add, modify, erase }` (thanh, tag, chiều dài cắt) — một bước UNDO. Nhấp đúp chặn sửa chữ / thuộc tính mặc định của DVDCAD chỉ trên đối tượng thép |
| kéo nắm / `STRETCH` / lệnh đổi hình thanh (T3) | Thanh đổi hình (không phải dời / chép nguyên khối) → `editBar { edit: { path, closed } }` → áp vào **cùng bước UNDO** với lệnh kéo |
| `COPY` / `MIRROR` / `ARRAY` (T4) | Bản chép của thanh / tag / đường rải (DVDCAD báo kèm đối tượng nguồn) → `copyBars { op }` → bản thể hiện (CPYD) hay thanh đếm theo Cài đặt; tag chép cùng thanh trỏ bản chép — cùng bước UNDO với lệnh chép |
| `DVDCHEPTHEP` | Chọn cách tính cho lần chép kế tiếp (`HienThi` / `ThongKe`) rồi chạy `COPY` (đối tượng chọn sẵn dùng luôn) — `settings.copyMode` gửi lõi. Mặc định của mọi lần chép: ⚙ › "Thép chép bằng COPY…" (trống = Cài đặt của DVD Rebar) |
| `ERASE` / `OOPS` (T5) | Thanh gốc bị xoá → `copyBars { op: 'ERASE' }` (bản chép nhận thay, tag trỏ sang); `OOPS` → `op: 'OOPS'` (trả lại). `U` của `ERASE` trả cả thanh lẫn liên kết (một bước) |
| `DVDTHONGTINTHEP` | Thông tin từng thanh chọn (`describeBar`, ≤ 12 thanh) + số hình thể hiện trỏ về / thanh gốc còn hay đã xoá → `ChonGoc` (chọn thanh gốc) · `ChonBanSao` · `Thoat` |
| `DVDTHONGKE` (T7) | Bản vẽ có thanh rời: thống kê **đọc thanh trên bản vẽ** (`scheduleBars`, lõi bỏ hình thể hiện) + cấu kiện kiểu khối / nạp từ AutoCAD (tính theo thông số như trước), gộp một bảng |
| `DVDSUA` cấu kiện rời | Vẽ lại cả nhóm tại chỗ (cùng độ dời) — Đợt 176 T: **giữ thanh sửa tay** (RPC `redrawKeep`, mục "Đợt 176 T" dưới) |
| `DVDCHEDO` | Cách chèn cấu kiện mới: `Roi` (mặc định) / `Khoi` |

Mọi thay đổi do lõi trả được áp trong **một** `A.commit` và gộp vào bước UNDO của lệnh người dùng (`{ op: 'multi', steps: [lệnh, add-in] }`) nếu bước đó còn ở đỉnh khi lõi trả lời (T10). Thay đổi do chính add-in áp không bị coi là thao tác của người dùng (không gọi lõi lặp).

### XDATA `DVDRebar` trên từng đối tượng (như AutoCAD — bản vẽ đi hai chiều)

`[[1000, "TYPE"], [1000, <loại>], [1000, <khoá>], [<mã>, <giá trị>], …]` — loại `REBAR` (thanh: `V`, `MARK`, `DIA` 1040, `GRADE`, `KIND`, `COUNT` 1071, `SPACING`, `DISTLEN`, `MEMBER`, `MEMBERCOUNT`, `EXTRA`, `FIXED`, `DETAIL` 1070, `SRC` / `DIST` 1005, `CPYD`, `COPYOK`, `ADPT`…), `DIST` (đường rải: `REBAR` 1005), `TAG` (`REBAR`, `LEADER`, `TK0…` 1005, `STYLE`, `SIDE`…), `BARLBL` (`REBAR`). Khối chèn (tag): XDATA của INSERT. 1005 = handle đối tượng khác của bản vẽ: lõi đánh handle tạm (`1000`, `1001`…) → add-in đổi sang handle chưa dùng (≥ `100000`), DVDCAD đánh lại khi lưu và đổi mọi 1005 theo. Tên ứng dụng `DVDRebar` (không phân biệt hoa thường như AutoCAD) — `DVDREBARWEB` chỉ còn cho khối / hình nạp kiểu cũ.

### Giao thức `proto` 2 (add-in gọi; lõi web cài)

Như proto 1 (`{ type: "dvdrebar.rpc", v: 1, id, method, params }` → `{ id, ok, result | error }`, kiểm nguồn). `hello` / `dvdrebar.ready` trả `proto: 2`, `methods` có các tên dưới; add-in chỉ gọi tên có trong `methods`.

- **Mục (`item`)** = một đối tượng thép trên bản vẽ: `{ handle, xdata, geom, src?, erased? }` — `handle` hex (`DVDCAD.handleOf`, hoặc handle add-in vừa gán), `xdata` = danh sách DVDCAD `[[mã, giá trị]…]` ở trên, `geom` = thực thể dạng `DrawEnt.ToJson` của lõi (toạ độ bản vẽ, góc radian): LINE / LWPOLYLINE (`pts`, `bulges`, `closed`), CIRCLE, TEXT (`pts`, `text`, `height`, `rotation`, `just`), INSERT (`block`, `pts` = điểm chèn, `scale`, `rotation`, `attrs [{ tag, text, at, just, height }]`), DIMENSION (`pts` = gióng 1, 2, đường kích thước, `text`, `style`, `value`); `src` = handle đối tượng nguồn của bản chép; `erased: true` = đối tượng vừa bị xoá (không còn trên bản vẽ).
- **Kết quả sửa** = `{ add: [thực thể v3 (`DrawEnt.ToJsonV3`: + `handle` tạm, `xdata` { app, type, pairs })], modify: [{ handle, xdata?, geom? }], erase: [handle], standards?, message?, cutLength? }` — `modify.xdata` nhận cả dạng `{ app, type, pairs: [[khoá, mã, giá trị]] }` lẫn danh sách DVDCAD; `modify.geom` có thể chỉ một phần (vd `{ attrs }` cho tag, `{ pts, bulges }` cho thanh) — phần còn lại giữ như cũ. 1005 trong `add` / `modify` trỏ handle tạm của `add` được đổi theo.

| `method` | `params` (add-in gửi) | `result` |
|---|---|---|
| `render` | `{ kind, xml, v: 3 }` | `{ name, counts, packet }` — gói v3: v2 + `handle` / `xdata` mỗi thực thể, `groups [{ name, xdata, ents: [handle] }]`, `links [{ bar, source, tags, dists, details, labels }]` (add-in chưa dùng `links`). Tính là xuất |
| `copyBars` | `{ op: 'COPY' \| 'MIRROR' \| 'ARRAY' \| 'ERASE' \| 'OOPS', command, items: [mọi đối tượng thép trên bản vẽ + đối tượng vừa xoá], appended: [handle bản chép], erased: [handle], unerased: [handle], settings?: { copyMode } }` | kết quả sửa (`RebarCopyCore.Apply` trên `RecorderRebarStore` dựng từ `items`) |
| `editBar` | `{ handle, xdata, geom, edit: { dia?, count?, spacing?, path?: [[x, y, bulge]…], closed? }, context: [mọi đối tượng thép] }` | kết quả sửa + `cutLength`, `message` (`BarEditCore.Apply`). Tính là xuất |
| `scheduleBars` | `{ items: [{ handle, xdata, geom }] (mọi thanh REBAR), title, packet?, csv? }` | cùng dạng `schedule` (`members, totalKg, totalText, groups, byDia, failed, notes, denied?, packet?, csv?`) — `ScheduleFromBars.Build` |
| `describeBar` | `{ xdata, geom, handle }` | `{ title?, lines: [chữ VN như DVDTHONGTINTHEP], dia?, count?, spacing?, cutLength?, detail?, source? }` — `dia` / `count` / `spacing` điền sẵn hộp sửa (không có: đọc từ XDATA) |

`settings.copyMode`: chữ lựa chọn của Cài đặt › Chi tiết thép › "Thép chép bằng lệnh AutoCAD" (`Thể hiện, không thống kê` / `Thống kê thêm như trước`; không gửi = Cài đặt của lõi).

Lõi giả `tools/e2e/fakecore/` trả lời đúng khuôn trên (luật liên kết rút gọn, chỉ để kiểm đường đi dữ liệu của add-in) — `node tools/e2e/run.mjs --fake-core [--fixtures <thư mục gói mẫu>]`.

## Chạy ở `/cad/` cạnh DVD Rebar web (cùng nguồn)

`tools/build-cad.ps1` dựng DVDCAD vào thư mục `cad/` (mặc định `%LOCALAPPDATA%\DVDRebar_work\dvdcad_cad_pub\cad`; chỉ tệp chạy + `LICENSE` + `SOURCE.txt` = nơi lấy mã nguồn GPL, mỗi tệp ≤ 25 MiB) và ghi `dvd-host.js`:
`window.DVD_HOST = { home: '/', homeLabel: 'DVD Rebar', addins: ['addins/dvdrebar.js'], config: { dvdrebar: { url: '/?nhung=dvdcad' } } }` →

- trang Bắt đầu có nút **‹ Về DVD Rebar** (lệnh `VETRANGCHU`); service worker phạm vi `/cad/`, bộ đệm `dvdcad-<bản>:/cad/` (chỉ xoá bộ đệm cũ của chính nó — không đụng bộ đệm của trang chủ);
- add-in DVD Rebar **nạp sẵn** lần đầu (vào danh sách APPLOAD, tự nạp khi mở, mỗi lần mở lấy bản mới của trang chủ); gỡ trong APPLOAD → không nạp lại (cài lại: APPLOAD › Add-in mẫu);
- trang DVD Rebar mặc định = cùng nguồn `/?nhung=dvdcad` (lõi `/?nhung=api`) — **dùng chung tài khoản đã đăng nhập** ở trang web (cùng `localStorage`); chưa đăng nhập: `DVDREBAR` mở bảng có trang đăng nhập.

Tiêu đề HTTP cho `/cad/*` (CSP riêng: `'unsafe-inline'`, `'unsafe-eval'`, `'wasm-unsafe-eval'`, Google Drive, bản đồ…): `tools/cad-headers.txt` (khối `_headers` của Cloudflare Pages). Trang chủ cần: cho phép chính nguồn của nó bắt tay `dvdcad.hello` (danh sách nguồn của chế độ nhúng), `frame-ancestors 'self'`, service worker của trang chủ không trả trang của nó cho `/cad/*` và không xoá bộ đệm `dvdcad-…`.

## Kiểm đầu–cuối (`tools/e2e/run.mjs`, 30/11)

Khung kiểm chung của DVDCAD (Edge headless qua CDP, xem `ADDIN-API.md` › Kiểm đầu–cuối) có thêm các bài của add-in khi cho biết lõi DVD Rebar bản web và máy chủ bản quyền thử (không có trong repo này):

```
node tools/e2e/run.mjs --dvdrebar-root <wwwroot bản web DVD Rebar> [--dvdrebar-port 5319] \
  --lic <máy chủ bản quyền thử> --acct <tệp tài khoản thử .json> --email <tài khoản> --keys <tệp khoá công khai thử .json> \
  [--dwg "Mat bang ket cau.dwg"] [--only Add-in]
```

Trình tự: đăng nhập bản quyền thử trên trang DVD Rebar (cùng trình duyệt — iframe lõi dùng chung bộ nhớ trang) → mở DVDCAD (giao diện tiếng Việt) → nạp `addins/dvdrebar.js` → các lệnh như người dùng (hộp thoại, điểm chèn gõ ở dòng lệnh, chọn bằng chuột thật). Cổng lõi mặc định 5319 vì máy chủ bản quyền thử chỉ cho phép `127.0.0.1:5310…5320`.

| Bài | Kiểm |
|---|---|
| đăng nhập | trang `/dang-nhap` của bản web → "Đã đăng nhập — tài khoản có bản quyền"; 6 lệnh add-in có sau khi nạp |
| `DVDVEDAM` | D1 mặc định → khối `DVDR_beam_D1`, XDATA `DVDREBARWEB` (beam, D1, 1), dữ liệu cấu kiện trong bản vẽ |
| `DVDSUA` | chọn khối bằng chuột → đổi "Các nhịp L trục" trong hộp thoại → Vẽ lại: hình dài thêm đúng 1200 mm; `U` trả số đối tượng + bề rộng cũ |
| `DVDCHENCAD` | D1 → thực thể rời: kích thước thật kiểu `DVD_1-25`, khối tag có thuộc tính |
| `DVDTHONGKE` | bảng thống kê (tổng khối lượng) → Chèn bảng → bảng trên bản vẽ |
| `DVDQUANLY` | danh sách có D1 |
| lưu DXF 2018 + DWG 2018 → mở lại | cấu kiện, số thành phần khối (không tính chữ rỗng), `DVDSUA` vẫn nhận khối |
| `DVDNAPBANVE` | (`--dwg`) bản vẽ DVD Rebar AutoCAD → ≥ 10 cấu kiện, ≥ 8 liên kết hình gốc |

Kết quả 30/11 (lõi = bản phát hành web vòng 8 trước Đợt 167, máy chủ bản quyền thử cục bộ, tài khoản thử có bản quyền): **8/8 đạt** cùng 11/11 bài bộ máy. `DVDSUA` đổi nhịp 4200 6000 3600 → 4200 6000 4800: hình dài 14 700 → 15 900 mm, `U` trả đúng; `DVDCHENCAD`: 53 kích thước kiểu `DVD_1-25`, 62 khối tag + thuộc tính; `DVDTHONGKE` 249,15 kg (204 đối tượng bảng); `DVDNAPBANVE` `Mat bang ket cau.dwg`: 12 cấu kiện, 10 liên kết hình gốc. Tệp DXF / DWG 2018 lưu sau các lệnh trên mở bằng AutoCAD 2022: AUDIT 0 lỗi, kiểu kích thước `DVD_1-25` còn trên mọi kích thước, XDATA `DVDREBARWEB` còn.

Ghi nhận (có từ trước, để vòng X3 / X4): khi DVDCAD đọc lại DXF của chính nó, chữ rỗng / chỉ dấu cách bị bỏ, vài chữ ngắn trong khối `DVDR_…` đổi (≈ 3 % chữ của khối); kích thước có chữ ghi đè là dấu cách (21 / 53 kích thước của D1) mất định nghĩa DIMENSION (thành nét + chữ) ở lần lưu thứ hai.

### Kết quả vòng X3 (30/11, lõi giả proto 2 + gói hình mẫu D1 / C1 / M1 của lõi thật)

`node tools/e2e/run.mjs --fake-core --fixtures <gói mẫu> --cad-dir <bản dựng build-cad.ps1>`: **37/37 đạt** (11 bài bộ máy, 8 bài add-in cũ ở chế độ khối, 16 bài X3, 2 bài `/cad/`).
T1 D1 / C1 / M1 rời: 827 / 582 / 508 đối tượng, 75 / 26 / 49 đối tượng thép mang XDATA `DVDRebar` (thanh, tag `DVD_TAG2` có thuộc tính, đường rải, nhãn đoạn), 1005 trỏ được 308/308, ba nhóm có XDATA; T2 nhấp đúp (D1) / `DVDSUATHANH` chọn sẵn (C1, M1): Φ + tag đổi, một `U` trả lại; T3 kéo nắm đầu thanh → `editBar{path}`, một `U`; T4 COPY thanh + tag (cả ba), MIRROR, `-ARRAY`, `DVDCHEPTHEP ThongKe`; T5 ERASE → bản chép nhận thay + tag trỏ sang, `U` một bước, OOPS trả lại; `DVDTHONGTINTHEP` ChonGoc; T7 thống kê từ thanh (bản thể hiện không tính, bản chép thống kê làm tổng tăng); lưu DXF 2018 / DWG 2018 → mở lại: cùng số đối tượng thép theo loại, 1005 325/325, ba nhóm, `DVDSUATHANH` vẫn chạy. `/cad/`: CSP của `tools/cad-headers.txt` 0 vi phạm, service worker phạm vi `/cad/`, bộ đệm `dvdcad-v6q1:/cad/`, add-in nạp sẵn + gỡ được, lõi cùng nguồn.
AutoCAD 2022 (accoreconsole, `tools/e2e/acad/check.ps1 -Filter "x3*"`): 4 tệp (DXF / DWG trước và sau khi sửa thanh) AUDIT 0 lỗi; `(entget e '("DVDRebar"))` đọc được 53 LWPOLYLINE + 3 LINE REBAR, 91 INSERT TAG, 9 DIST, 5 BARLBL; 1005 trỏ được 325/325; ba GROUP mang XDATA `DVDRebar`.
Chưa:  `ARRAY` liên kết (mảng kiểu mới) chưa kiểm — dùng `-ARRAY`; T6 (vẽ lại giữ thanh sửa tay) là X4; DXF đi một vòng vẫn bỏ chữ rỗng (≈ 5 đối tượng của M1).

### Kết quả với lõi thật proto 2 (30/11, gói web AOT + làm rối, máy chủ bản quyền thử, tài khoản có bản quyền)

`run.mjs --dvdrebar-root <wwwroot> --lic … --x3 --cad-dir <wwwroot>/cad`: bài add-in cũ 9/9 (gồm `DVDNAPBANVE` 12 cấu kiện / 10 liên kết), **X3 16/16** (T1 D1 / C1 / M1: 1054 / 678 / 636 đối tượng, 114 / 41 / 80 đối tượng thép; T2 Φ + tag, T3 `editBar{path}` chiều dài cắt 14 880 mm, T4 COPY / MIRROR / `-ARRAY` / `DVDCHEPTHEP ThongKe`, T5 ERASE → bản CPYD nhận thay, các bản chi tiết trỏ sang, `U` một bước, OOPS trả lại; `DVDTHONGTINTHEP`; T7 972,93 → 1 030,97 kg; lưu–mở giữ 394 tham chiếu 1005), `/cad/` 2/2 với `_headers` của gói (CSP 0 vi phạm; chỉ máy thử thêm máy chủ bản quyền thử vào `connect-src`).
AutoCAD 2022: 4 tệp X3 AUDIT 0 lỗi; DVD Rebar bản AutoCAD (`NETLOAD` + `DVDTHONGTINTHEP`, chọn ALL) nhận 91 thanh: 32 thanh thống kê, 59 hình thể hiện, 2 bản chép đã xác nhận thống kê, đúng C1 / D1 / M1 và số hiệu.
Sửa theo lõi thật: XDATA 1005 trỏ đối tượng không còn (vd tag của thanh gốc đã xoá — lõi không chuyển tag sang bản nhận thay) ghi thành handle rỗng `0` như AutoCAD (trước: AUDIT "XData Handle Unknown"); mọi loại đối tượng thép (DISPLAY, CUTZONE…) gửi lõi làm ngữ cảnh.

## Vòng 170 — ký hiệu Ø, số hiệu tag, thẻ ribbon như AutoCAD (30/11)

- **Ký hiệu `%%c` hiện nguyên văn** (`2%%c18`, `%%c8 a100`): bộ vẽ chữ của DVDCAD vẽ thẳng chuỗi lưu trong đối tượng; chỉ lúc *mở* DXF / DWG mới đổi `%%c` → Ø, nên chữ do add-in tạo (tag, nhãn, kích thước, bảng — lõi ghi `%%c` như AutoCAD) hiện `%%c`. Sửa trong DVDCAD (v6r): đổi `%%c` / `%%d` / `%%p` / `%%%` / `%%nnn` / `%%u` / `%%o` **khi vẽ** (màn hình, in / PDF / SVG / DWFx, xem trước khối, WMFCLIP, khung bao chữ; chữ thường, thuộc tính, chữ có định dạng, phông nét LFF thay SHX — phông thiếu Ø thì ⌀ / ∅ hoặc ghép O + gạch chéo). Chuỗi lưu giữ `%%c`: DXF / DWG ghi `%%c`.
- **Tag hiện "-" thay số hiệu**: không phải lỗi vẽ thuộc tính của DVDCAD (ATTDEF trong khối không vẽ ở bản chèn; ATTRIB vẽ đúng giá trị của nó — giá trị mặc định của ATTDEF `MARK` là `1`, không phải `-`). Lõi web, `render { v: 3 }`, dựng tag lúc vẽ khi thanh chưa có số (chữ `MARK` = `-`) rồi mới đánh số hiệu vào XDATA `MARK` của thanh — thuộc tính của tag không được cập nhật (gói v2 / hình xem trước dựng từ thực thể CAD đã đánh số nên có số). Add-in điền: `MARK` của tag đang là `-` / rỗng = `MARK` của thanh mà tag trỏ (XDATA `REBAR` 1005), như TagService của bản AutoCAD; cũng áp cho tag do `copyBars` / `editBar` thêm / sửa. Nên sửa tận gốc ở lõi (gói v3 cập nhật chữ tag sau khi đánh số).
- **Ribbon**: thẻ **DVD Rebar** như ribbon bản AutoCAD (bảng ở đầu tệp), ngay sau Trang chủ; lệnh không còn lặp ở Add-ins › Lệnh add-in (`DVDCAD.ribbonTab`). Lệnh mới `DVDLOMOVACH`, `DVDVACHLOI`, `DVDMONGDON`, `DVDMONGBANG`, `DVDCAUTHANG`, `DVDCAIDAT`, `DVDTAIKHOAN`, `DVDHUONGDAN`, `DVDCHUACOWEB`.

Kiểm (`tools/e2e`, Edge headless): lõi thật (gói web của `rebar.dvdpm.net` bản 169, máy chủ bản quyền thử, tài khoản thử có bản quyền) **44/44** (trước: 38/38) — bài mới: *Chữ* (`%%c %%d %%p %%%` vẽ ra `2Ø18 aØ200 45° ±0.000 50%`, thuộc tính / chữ có định dạng, phông LFF italicc thiếu Ø ghép được nét, khung bao như chữ hiện, DXF + DWG 2018 vẫn `%%c`), *thẻ ribbon* (5 panel, ngay sau Trang chủ ở cả không gian 2D / 3D, 24 lệnh của nút / mục ▾ đều có thật, nhãn Việt / Anh, Lệnh add-in không còn lệnh DVD Rebar, bấm Trợ Giúp mở hướng dẫn), *T1b* D1 / C1 / M1 chèn rời: 62 / 20 / 32 tag đúng số hiệu của thanh, cùng tập số hiệu với gói v2 và hình CAD xem trước của lõi, 0 dấu "-", DESC khớp gói, 53 / 53 / 20 kích thước, *T1c* chế độ khối D / C / M: số hiệu + DESC trong khối = gói v2, lưu–mở DXF / DWG tag vẫn đủ số hiệu. Lõi giả (`--fake-core`, gói mẫu mới của lõi thật — tag `-` như lõi thật) **43/43** (trước: 37/37).
## W2 — trang chủ DVD Rebar web = DVDCAD + bảng neo (30/11)

Trang `https://rebar.dvdpm.net/` mở DVDCAD (`/cad/`) với ba **bảng neo** (ADDIN-API.md › Bảng neo) là trang của bản web DVD Rebar, như AutoCAD + DVD Rebar (bản vẽ, ribbon, dòng lệnh + các bảng). Add-in dựng bảng, nối dữ liệu; nội dung bảng là trang của bản web (chương trình riêng, chỉ nói chuyện qua `postMessage`).

| Bảng | Trang | Việc |
|---|---|---|
| trái — **Dự án DVD Rebar** | `bang-neo/du-an.html` (tĩnh, không chạy lõi) | cấu kiện của bản vẽ theo loại (khối / thép rời / hình AutoCAD gốc / chỉ dữ liệu): nhấp = chọn + phóng tới trên bản vẽ; **Chèn · Tên · Chép · Xoá** (như `DVDQUANLY`, một lần `U`); **＋ Vẽ mới…** theo loại của lõi (như `DVDVE`); **Dự án web** = dự án đang lưu trong trình duyệt của trang `/du-an`: **Chèn** cấu kiện của dự án vào bản vẽ, **Ghi bản vẽ → dự án** (thêm, cùng loại + tên thì thay) |
| phải — **Thuộc tính DVD Rebar** (Đợt 176 G: nay là mục "DVD Rebar" trong bảng Thuộc tính của DVDCAD — xem mục Đợt 176 G) | `bang?nhung=bang` (bản web, cũng là **lõi** — thay iframe ẩn `?nhung=api`, chỉ một bản .NET) | đối tượng đang chọn (`selectionChanged`): **một cấu kiện** → bảng thông số như trang Dự án, **Lưu · vẽ lại** (`DVDBANGLUU` — như `DVDSUA`: vẽ lại tại chỗ, đổi tên được, hình AutoCAD gốc vẽ lại thành khối; một lần `U`) / **Bỏ sửa**; **một thanh** (thanh + tag / đường rải của nó) → thông tin `describeBar` + Φ / số lượng / khoảng cách, **Sửa thanh** (`DVDBANGSUATHANH` — như `DVDSUATHANH`, `editBar`); đăng nhập ngay trong bảng (cùng thẻ trình duyệt → lõi dùng tài khoản ngay, không nạp lại) |
| dưới — **Thống kê thép** (đóng sẵn) | `bang-neo/thong-ke.html` (tĩnh) | bảng thống kê của bản vẽ như `DVDTHONGKE` (theo thanh trên bản vẽ khi có thép rời), **tự cập nhật** sau mỗi thay đổi dữ liệu / lệnh khi bảng đang mở; **Chèn bảng…** / **Xuất CSV** chạy `DVDTHONGKE` không qua hộp thoại |

- Bật: `DVD_HOST.config.dvdrebar.docks = true` (trang chủ — `build-cad.ps1 -AddinConfig '{"dvdrebar":{"url":"/?nhung=dvdcad","docks":true}}' -HomeUrl /du-an -HomeLabel 'Dự án DVD Rebar'`); người dùng bật / tắt bằng `DVDBANGNEO` hoặc `DVDCAIDAT` (nhớ trong trình duyệt). Tắt: bảng gỡ, lõi trở lại iframe ẩn như trước. DVDCAD chưa có `DVDCAD.dock`: như trước.
- Địa chỉ bảng = thư mục của địa chỉ DVD Rebar (`DVDREBAR › Địa chỉ`); nguồn khác nguồn của DVDCAD được add-in tự khai báo vào `DVDCAD.dockOrigins`.
- Giao thức bảng: `{ type: 'dvdrebar.bang', v: 1, op, … }` hai chiều. Bảng tĩnh bắt tay như lõi (`dvdcad.hello` lặp → `op: 'ready'`), chỉ nhận từ cửa sổ cha có nguồn được phép. Add-in → bảng: `members`, `project`, `select` (`member { kind, catalog, name, xml, where }` hoặc `bar { handle, mark, member, lines, dia, count, spacing, detail }`), `schedule`, `applied`, `error`, `status`, `theme` (giao diện tối / sáng của DVDCAD), `auto`. Bảng → add-in: `select`, `insert` / `rename` / `copy` / `delete`, `new { kind }`, `schedule`, `projectInsert` / `projectPut` / `projectReload`, `apply { kind, name, xml }`, `editBar { handle, edit }`, `zoom`, `refresh`, `insertTable`, `csv`, `auto { on }`, `auth`. Lõi thêm RPC `projectList` / `projectGet` / `projectPut` (dự án web của trình duyệt).
- Nạp lại add-in (APPLOAD): bảng giữ nguyên (khung không nạp lại), add-in mới bắt tay lại.

Kiểm (`tools/e2e/run.mjs --w2 --cad-dir <bản dựng bật bảng neo> --dvdrebar-root <gói web có trang /bang> --lic …`, lõi thật, máy chủ bản quyền thử): **8/8** — `/` chuyển sang `/cad/` với 3 bảng (trái / phải mở, dưới đóng), lõi = bảng Thuộc tính, `/du-an` = giao diện cũ; **＋ Vẽ mới › Dầm** → D1 (1054 đối tượng rời) hiện trong bảng Dự án; nhấp D1 trong bảng → chọn 1054 đối tượng + bảng Thuộc tính 8 thẻ thông số; sửa một ô (b 220 → 270) → **Lưu · vẽ lại** → dữ liệu + hình đổi, một `U` trả, bảng hết "đã sửa"; chọn một thanh → **Sửa thanh** Φ18 → 22, một `U`; bảng Thống kê mở bằng nút thanh trạng thái → 266,67 kg, 12 dòng; **Ghi bản vẽ → dự án** → xoá D1 (bảng Dự án) → **Chèn** D1 từ dự án web trở lại bản vẽ; giao diện tối / sáng sang cả hai trang. Hồi quy: lõi thật 52/52 (`/cad/` không bật bảng neo), lõi giả 49/49.
### W2 — NOD "DVDRebar" khi lưu ở DVDCAD (W0 phần /cad)

Lưu DXF / DWG: add-in ghi từ điển gốc › `DVDRebar` như `DwgStore` của bản AutoCAD (XRECORD từng loại — BEAMS, COLUMNS, PILECAPS, FOOTINGS… = XML danh sách cấu kiện do lõi dựng, RPC `storeNodes`), mô hình ghi `LinkGroup` = handle nhóm liên kết **trong tệp vừa ghi**. Cách làm: mỗi khi dữ liệu cấu kiện đổi, add-in gọi `storeNodes` (thép rời: nhóm `DVDR_…` + điểm đặt gói; nhóm chưa có handle → mã giữ chỗ), giữ mẫu; sự kiện `beforeSaveNod` (đồng bộ, nhóm đã có handle mới) thay mã giữ chỗ và đổi mọi `<LinkGroup>` cũ → mới theo tên nhóm, chia lại khúc 1000 ký tự, `DVDCAD.setDictionary('DVDRebar', …)`. Khoá NOD khác của bản vẽ AutoCAD (FLOORS, GRID…) giữ nguyên; cấu kiện có trong NOD của tệp mà chưa nạp (`importDwg` một lần mỗi lần mở) được gửi lại cùng danh sách, không mất. Mở DWG / DXF có NOD `DVDRebar` mà bản vẽ chưa có dữ liệu của add-in, khi bảng neo bật → tự mở `DVDNAPBANVE` (hỏi một lần).

Kiểm: e2e `--w2` thêm 2 bài (lưu DXF 2018 + DWG 2018 → BEAMS có D1, `LinkGroup` 10E = handle mới của nhóm `DVDR_beam_D1`, mở lại DXF / DWG vẫn khớp; tệp chỉ có NOD → tự hỏi nạp → D1 nối hình gốc) — W2 10/10. AutoCAD 2022 (part "Đợt 175 W", `DVDRebar_W0DXF` = `<out>\files\w0`, tệp mong đợi do bài e2e ghi): 5/6 — thực thể / XData 658 / 123, NOD BEAMS đọc lại đúng từng ký tự, `DwgStore.Load` 1, thống kê = web 233,81 kg, sửa lớp bảo vệ → vẽ lại tại chỗ (658 thực thể cũ xoá, nhóm mới); **còn lỗi**: nhóm `DVDR_beam_D1` mang XData loại `beam` thay `BEAMDRAW` và thiếu mốc dời (A1H / A1X…) — nhóm do gói v3 của lõi dựng, chưa theo `CadLink175.Groups` như DXF của trang web.

## Đợt 176 T (W3) — hai chiều trọn vẹn, vẽ lại GIỮ SỬA TAY

| Việc | Cách |
|---|---|
| mở DWG / DXF của DVD Rebar bản AutoCAD ở trang chủ (bảng neo bật) | **tự nạp, không hỏi** (`DVDNAPBANVE` chạy ngầm): mọi cấu kiện sửa được chưa có vào bảng Dự án, nối hình gốc theo nhóm; cấu kiện đã có mà nhóm thép rời của nó không còn (bản vẽ đã qua AutoCAD vẽ lại) được nạp lại theo NOD + nhóm của tệp. `DVDNAPBANVE` gõ tay vẫn mở hộp chọn |
| sửa thông số (`DVDSUA` / bảng Thuộc tính › Lưu · vẽ lại) cấu kiện **thép rời** | lõi `redrawKeep`: vẽ lại tại chỗ, **giữ sửa tay** — Φ / số lượng / khoảng cách / số CK đã sửa (`DVDSUATHANH`, nhấp đúp, bảng), hình đã kéo nút, thanh đã xoá (không vẽ lại), thanh / bản chép người dùng thêm vào nhóm (giữ nguyên + tag / đường rải của nó, vào nhóm mới); mọi 1005 trỏ thanh / đường rải cũ (bản chép ngoài nhóm, tag) đổi sang thanh mới |
| sửa thông số cấu kiện **nạp từ AutoCAD** (hình gốc), chế độ rời | hình AutoCAD gốc → **thép rời tại chỗ** (trước: khối `DVDR_…`): điểm gốc = X / Y của nhóm AutoCAD (lệch > 25 % khung bao → khớp góc trái trên), giữ sửa tay trên hình gốc như trên; nhóm AutoCAD gốc bỏ, nhóm `DVDR_<loại>_<tên>` mang XDATA liên kết như AutoCAD (BEAMDRAW…, X / Y, mốc dời) → lưu: NOD `LinkGroup` = nhóm mới, AutoCAD tìm thấy. Một `U` trả hình gốc + dữ liệu. Chế độ khối / lõi chưa có `redrawKeep`: như trước |

Hình trên bản vẽ không so được với hình lõi vẽ từ thông số cũ (< 60 % thanh trùng — vẽ bằng bản / Cài đặt khác, hình đã bị dời…): vẽ lại cả cấu kiện như trước, nhật ký ghi lý do. `__dvdrebarBridge.ev.lastKeep` = báo cáo lần vẽ lại gần nhất (bài kiểm).

**RPC** `redrawKeep { kind, xml, oldXml, items: [thép của cấu kiện { handle, xdata, geom }], at: [dx, dy] }` → `{ name, counts, packet (gói v3 của thông số mới đã áp sửa tay), bbox (toạ độ lõi), keep: [handle cần giữ], remap: { handle cũ: handle trong gói }, report: { comparable, expected, current, same, edits, data, shape, erased, added, kept, lost, summary, lines } }` — tính là xuất. Lõi: `RedrawKeep176` (`Pure\Core\W176T`), bản AutoCAD dùng cùng hàm (`RedrawKeepAcad176`).

Kiểm: `node tools/e2e/run.mjs … --w2 --t176 <thư mục>` (`tools/e2e/t176.mjs`) — thư mục có `T176_acad.dwg` (+ `.t176.txt`) do bài tự kiểm AutoCAD **"Đợt 176 T"** ghi (`DVDRebar_T176`); mỗi vòng: mở DWG AutoCAD → tự nạp → thống kê = AutoCAD từng Φ → sửa Φ một thanh của hình gốc → sửa thông số → thép rời tại chỗ giữ thanh sửa, một `U` → lưu `T176_dvdcad<k>.dwg` + mong đợi → mở lại; AutoCAD đọc lại (NOD, nhóm, thống kê, thanh sửa còn), sửa thông số + vẽ lại giữ sửa tay, lưu `T176_acad<k+1>.dwg` cho vòng sau.
## Đợt 176 K — loại cấu kiện còn thiếu (30/11)

Lệnh mới (tên như bản AutoCAD, vẽ bằng lõi DVD Rebar web — cùng hàm vẽ lõi bản AutoCAD gọi): `DVDLANHTO` (bộ lanh tô), `DVDCOC` (lồng thép cọc), `DVDVACHVAT` (vách vát), `DVDTUONGVAY` (tường vây), `DVDMONGBE` (móng bè — ô móng chữ nhật nhập số), `DVDGIANGMONG` (giằng móng), `DVDTHANGXOAN` / `DVDTHANGREQUAT` / `DVDTHANGLIMON` / `DVDTHANGCX` (cầu thang đặc biệt), `DVDBE`, `DVDTUONGCHAN`, `DVDPARAPET`, `DVDSENO`, `DVDOVANG`, `DVDCKDB` (hỏi loại [Be / TuongChan / Parapet / SeNo / OVang / TamCap]). Ribbon: Dầm ▾, Cột / Vách ▾, Móng ▾, Cầu Thang ▾ thêm nút; nút lớn mới **Bất Kỳ ▾** (cấu kiện đặc biệt). `DVDVE` hỏi loại theo từ khoá riêng từng loại (`LanhTo`, `LongCoc`, `VachVat`, `TuongVay`, `MongBe`, `GiangMong`, `ThangXoan`… — trước trùng từ khoá khi nhiều loại cùng nhóm).

Gói v3 của lõi: nhóm cấu kiện mang XData liên kết như AutoCAD (`TAPERDRAW146`, `DWALLDRAW`, `STAIRDRAW` + KIND, `LINK126` KIND COC, `SPECDRAW` + KIND); bộ lanh tô: XData loại rỗng (AutoCAD: không XData). NOD khi lưu: `LINTELS130`, `PILECAGES`, `TAPERWALLS146`, `DWALLS`, `STAIRS2`, `SPECIAL129`. `DVDNAPBANVE` nhận nhóm liên kết AutoCAD của các loại này (TAPERDRAW146 / DWALLDRAW / STAIRDRAW theo KIND / SPECDRAW theo KIND / LINK126 / Group `DVDLANHTO_<bộ>`).

Kiểm: `tools/e2e/run.mjs --k176` (lõi thật, `tools/e2e/k176.mjs`): mỗi lệnh vẽ ra cấu kiện rời (thanh XDATA, nhóm, 1005), DVDTHONGKE có thép mọi cấu kiện mới, NOD khi lưu + DXF mở lại đủ cấu kiện / nhóm / NOD, ribbon + DVDCHUACOWEB.
## Đợt 176 C (W4 lô 1) — lệnh panel Thép / Kiểm tra như bản AutoCAD

Tên lệnh, lời nhắc, từ khoá như DVD Rebar bản AutoCAD. Phần tính ở lõi DVD Rebar web (`Pure\Core\W176C` — cùng hàm bản AutoCAD gọi: `RebarCmd176`, `RebarOps.RenumberSelectedCore`, `RebarFindCore`, `MemberTitleCore`); add-in chỉ hỏi người dùng, gửi mọi đối tượng thép của bản vẽ (`items`, như `copyBars`) và áp `{ add, modify, erase }` trong **một** bước UNDO. Lệnh ghi bản vẽ tính là xuất (cần bản quyền) như `editBar`.

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDTAG` | Chọn thép (chọn sẵn dùng luôn) → điểm đặt: mỗi nhóm thép một tag cạnh đầu thanh (trái / phải theo điểm, thép lớp dưới B1… đặt xuống dưới); `TungThanh`: chọn thanh (điểm chỉ = điểm gần nhất trên thanh) → vị trí tag, lặp tới Esc | `tagBars { items, bars, pick }` / `{ items, bar, near, at }` |
| `DVDRAITHEP` | Thanh gốc → khoảng cách a → điểm đầu / cuối vùng rải → `TatCa` / `ChiDuongRai`: đường rải mới (bỏ đường rải cũ), số thanh theo a, `TatCa` vẽ thêm thanh thể hiện chia đều | `arrayBar { items, handle, spacing, p1, p2, all }` |
| `DVDSOHIEU` | Chọn thanh (đánh lại số các thanh chọn, giữ số thanh khác) / `TatCa` / `KhuyetSo` (giữ số đã có); tag làm mới | `renumberBars { items, mode, handles? }` |
| `DVDCAPNHAT` · `DVDCAPNHATTATCA` | Đường rải → chiều dài rải, hình thể hiện nhận lại số liệu thanh gốc, mọi tag; TATCA thêm: đánh số thanh thiếu số hiệu + dựng lại bảng thống kê đã chèn (như `DVDLINKTK`) | `refreshBars { items, renumberMissing? }` |
| `DVDLINKTK` | Mọi bảng thống kê đã chèn (`DVDTHONGKE › Chèn bảng`, khối `DVDR_TK_…`) dựng lại tại chỗ theo thép hiện tại (cùng khối, cùng điểm) | `scheduleBars` / `schedule` (có sẵn) |
| `DVDGANCK` | Tiêu đề chữ / block tên cấu kiện ("DẦM D1 (SL=2)", thuộc tính TEN / SL) hoặc `Nhap` (tên, số lượng) → thép (chọn sẵn dùng luôn) | `parseTitle { text }`, `assignMember { items, handles, member, count }` |
| `DVDNHOMTHEP` · `DVDHUYNHOM` | Gom các thanh giống nhau (Φ, chiều dài) → thanh chính đếm tổng, thanh khác thành hình thể hiện (tag dời sang thanh chính) / hủy nhóm (đánh số thanh thiếu số) | `groupBars { items, handles, main }`, `ungroupBars { items, handles }` |
| `DVDTIMTHEP` | Cấu kiện / số hiệu / Φ (`*` `?`, nhiều giá trị cách dấu phẩy, `12-20`, `-` = chưa gán), hình thể hiện → bảng gom (số thanh, L, kg) → **Chọn thép** (cả bảng hoặc dòng nhấp) | `findBars { items, member, mark, dia, details }` |
| `DVDLOC` | Loại đối tượng (thép, đai, hình thể hiện, tag, đường rải, chữ chiều dài đoạn) trong vùng chọn sẵn / cả bản vẽ → Chọn / Ẩn (`HIDEOBJECTS`) / Hiện tất cả | — (đọc XDATA của bản vẽ) |

Thẻ ribbon: panel **Thép** thêm Tag ▾ (Tag, Cập nhật số hiệu), cột Rải Thép · Gán Cấu Kiện · Nhóm Thép ▾ (Nhóm, Hủy nhóm), **Cập Nhật ▾** (tất cả, đường rải + tag, số hiệu, link thống kê); panel mới **Kiểm Tra** (Tìm Thép, Lọc); Thống Kê ▾ thêm Link thống kê. `DVDCHUACOWEB` bỏ các lệnh trên.

Kiểm: `node tools/e2e/run.mjs … --w176c` (`tools/e2e/w176c.mjs`, lõi thật + máy chủ bản quyền thử); DVD Rebar bản AutoCAD: part tự kiểm **"Đợt 176 C"** (thân lệnh cũ = thân mới gọi lõi trên AutoCAD; lõi trên bộ ghi — đường của add-in — = AutoCAD).
## Đợt 176 S — sàn (DVDTHEPSAN / DVDSANPHANG)

- `DVDTHEPSAN` (bí danh `DVDSAN`): cấu kiện sàn của lõi web (`slab`) — hộp thông số có ô sàn, dầm / tường, cột, lỗ mở, loại ô sàn, thép mũ theo cạnh, khai báo B1–T2,
  công xôn, mặt cắt A-A, sàn phẳng → điểm chèn → chèn rời (gói v3) hoặc khối. `DVDSANPHANG`: như trên với "Sàn phẳng không dầm" bật sẵn, tắt mặt cắt, 6 cột 400 × 400 ở góc hai ô mặc định (`FLAT_TWEAK`: `set` theo đường dẫn `Columns[i]`, `listAdd`) (đặt qua RPC `set` trước hộp
  thoại — `drawNew(C, kind, preset, tweak)`, `newMember`). Nút **Sàn** ▾ (Vẽ thép sàn, Thép sàn phẳng) ở panel Cấu Kiện; `NOT_YET` chỉ còn phần sàn chưa có.
- Gói v3 của lõi có thêm `"xapps": [{ "app": "DVDSAN" | "DVDOSAN", "values": [chữ…] }]` trên thực thể: `buildV3` ghi thêm các ứng dụng XDATA đó (mã 1000) sau XDATA
  `DVDRebar` — thanh thép sàn mang cờ lớp / phương / vai trò, đường bao ô mang dữ liệu thêm, như bản AutoCAD (AutoCAD mở bản vẽ lưu từ DVDCAD đọc đúng).
- Đường bao ô (`SLAB`), dầm / cột / lỗ mô hình sàn (`SLABBEAM` / `SLABCOL` / `SLABHOLE`) là đối tượng rời mang XDATA `DVDRebar` (không phải thép: `isRebarObj` bỏ
  `SLAB`; các loại `SLAB*` khác cũng không có REBAR nên không gửi lõi làm thép). `storeNodes` trả thêm NOD `SlabTypes` khi sàn có loại ô.
- e2e (`--s176 <thư mục DvdWebTest s176>`, lõi thật, 1/12/2026): 3/3 đạt — DVDTHEPSAN mặc định, DVDSANPHANG, mẫu tường + cột + lỗ → lưu DXF / DWG 2018 → mở lại (XDATA ô / mô hình / DVDSAN đủ); AutoCAD 2022 đọc đúng tệp DVDCAD lưu;
  tệp `files/S176_cot_lo.dxf` / `.dwg` cho phần DxfIn của bài AutoCAD "Đợt 176 S".
- Chưa có: nạp ô sàn của bản vẽ DVD Rebar AutoCAD vào sàn web (DVDNAPBANVE báo số ô `SLAB`), ô dốc, nối thép sàn tự động, mặt bằng bố trí theo tầng.

## Đợt 176 G — Thuộc tính DVD Rebar là mục trong bảng Thuộc tính của DVDCAD (01/12)

Người dùng chọn **một bảng** (như AutoCAD): bảng neo phải "Thuộc tính DVD Rebar" của W2 bỏ; thông số DVD Rebar là **mục "DVD Rebar"** trong bảng Thuộc tính (Properties, Ctrl+1) của DVDCAD, dùng API chung `DVDCAD.propSection` (ADDIN-API.md › "Mục trong bảng Thuộc tính").

| Tập chọn | Bảng Thuộc tính |
|---|---|
| một thanh (thanh + tag / đường rải của nó) | dòng loại → **DVD REBAR**: thông tin thanh (`describeBar`) + Φ / số lượng / khoảng cách, **Sửa thanh** (`DVDBANGSUATHANH`, một U) → Chung (lớp, màu…) → Hình học |
| cấu kiện (khối DVDR_…, thép rời của cấu kiện, hình AutoCAD gốc đã nạp) | **DVD REBAR**: bảng thông số (ParamSheet), **Lưu · vẽ lại** (`DVDBANGLUU`, một U) / Bỏ sửa / Phóng tới |
| đối tượng thường (không mang XDATA DVDRebar, không thuộc cấu kiện) | không có mục DVD Rebar |
| không chọn gì | mục ở chế độ "không chọn" (`whenEmpty`): hướng dẫn + tài khoản / **Đăng nhập** |

- `match` của mục: có đối tượng nào `barOf(e)` (REBAR / TAG / DIST / BARLBL trỏ thanh) hoặc `recOfEnt(e)` (thành phần cấu kiện) trong tập chọn.
- Trang trong mục: `bang?nhung=bang&muc=1` của bản web (tự cao theo nội dung — `dvdcad.propHeight`); gói `dvdrebar.bang` như W2 (add-in gửi tới `DVDCAD.propSectionFrame('dvdrebar')`).
- **Lõi chạy ngầm = trang trong mục** (như bảng neo Thuộc tính của W2), không thêm iframe ẩn `?nhung=api`: một bản .NET thay vì hai (iframe ẩn + trang mục = gấp đôi bộ nhớ và thời gian nạp lõi), đăng nhập trong mục có hiệu lực ngay cho lõi; DVDCAD bảo đảm khung mục sống suốt phiên (không dựng lại / dời chỗ khi mục ẩn, thu gọn hay bảng Thuộc tính đóng). DVDCAD cũ chưa có `propSection`: bảng neo phải như W2.
- Bảng Thuộc tính **mở mặc định** ở trang chủ DVD Rebar: lần đầu sau bản này (`localStorage` `dvdrebar:g176props` chưa có) add-in mở bảng một lần (người dùng trước đó đã đóng bảng Thuộc tính DVD Rebar cũ); sau đó theo lựa chọn của người dùng (Ctrl+1 / nút trên thanh trạng thái).
- Bảng neo trái "Dự án DVD Rebar" và dưới "Thống kê thép" giữ nguyên; thanh trạng thái còn hai nút; `DVDBANGNEO` / DVDCAIDAT bật / tắt cả hai bảng + mục; bố cục cũ của bảng phải (`dvd:dock:dvdrebar-thuoctinh`) được xoá.

### G6 (06/12) — mở trang

Bản dựng của trang chủ (`build-cad.ps1 -Lang vi -Start recent`): vào `/` → DVDCAD mở thẳng bản vẽ gần nhất trong trình duyệt, không qua trang Bắt đầu (tab Bắt đầu vẫn mở được); chưa có bản vẽ nào → bản vẽ mới, và nếu trình duyệt chưa có dự án web thì add-in tạo luôn **"Dự án mới"** (bản vẽ + dự án đi cùng nhau; `DVDCAD.hostStart()` = `'new'`). Mở lại bản vẽ gần nhất thì giữ dự án web đang có. Giao diện tiếng Việt mặc định dù trình duyệt tiếng Anh (`DVD_HOST.lang`); người dùng đã chọn English thì giữ. e2e (`--w2`): "G6 mở trang…" ở 1366×768; ảnh `g6_open_1366.png`.

### G5 (05/12) — thanh thẻ trên vùng vẽ

Khi có bảng neo, add-in đặt nhóm thẻ `DVDCAD.viewBar('dvdrebar', …)` (ADDIN-API.md › "Thanh thẻ trên vùng vẽ") giữa mép trên vùng vẽ, như thanh thẻ của trang `/du-an`:

| Thẻ | Làm gì |
|---|---|
| **Bản vẽ** | về Model (sáng khi đang ở Model) |
| **Xem trước 2D** | layout **"Xem trước"** của cấu kiện đang chọn (cây trái hoặc nhấp trên bản vẽ): khổ A3 ngang, một khung nhìn lề 10 mm, tỉ lệ chuẩn nhỏ nhất vừa hình (1:50, 1:100…); thẻ ghi tên cấu kiện. Khi đang xem: chọn cấu kiện khác → dựng lại cho cấu kiện đó; **Lưu · vẽ lại** / **Sửa thanh** trong bảng Thuộc tính → về Model vẽ lại (hình thuộc Model) rồi quay lại "Xem trước" dựng theo hình mới. Chưa chọn cấu kiện: thẻ tắt. Ô nắm G3 chỉ hiện ở Model |
| **Thống kê thép** | bật / tắt bảng dưới (sáng khi bảng mở) |
| **Mặt bằng** · **3D** · **Kiểm lỗi** | chạy `DVDVEMB` · `DVDMOHINH3D` · `DVDKIEMTRA` |

Layout "Xem trước" là layout giấy bình thường (ghi ra DXF / DWG, xoá bằng LAYOUT như mọi layout). Tải SVG / DXF / PDF theo khoá bản quyền: chưa làm (dùng `DVDXUATPDF` / lưu tệp như cũ). e2e (`--w2`): "G5 thanh thẻ…"; ảnh `g5_preview.png`.

### G3 (05/12) — ô nắm theo thông số, nhấp đúp mở bảng Thuộc tính

- **Ô nắm thoi cam** (`DVDCAD.gripProvider('dvdrebar', …)`, ADDIN-API.md › "Ô nắm của add-in") trên **một cấu kiện** đang chọn (bảng Thuộc tính đang hiện thông số của nó). Lõi `grips180 { kind, xml }` trả ô theo hệ gốc của hình; vị trí trên bản vẽ = gốc từng bản chèn khối / nhóm thép rời / hình gốc (`originOf177`; khối xoay / co giãn: không có ô). Hiện có cho **dầm**: mỗi gối (trừ gối đầu, kéo ngang) = đổi L trục hai nhịp kề (gối cuối / mút công xôn: chỉ nhịp cuối); đáy giữa mỗi nhịp (không công xôn, kéo đứng) = đổi H (nhịp có H riêng: H nhịp; không: H của dầm). Toạ độ theo hình đã cắt nhịp dài (`BeamBreakPlan.Map / Unmap`), dời làm tròn 10 mm.
- Nhấn ô → lệnh `DVDGRIP` hỏi điểm mới (đường xem trước, gõ số = dời bấy nhiêu mm) → lõi `gripApply180 { kind, xml, id, dx, dy }` → `{ xml, name, text }` → lệnh ẩn `DVDBANGNAM` vẽ lại như **Lưu · vẽ lại** (một `U`), bảng Thuộc tính nhận thông số mới, cấu kiện được chọn lại (không phóng).
- **Nhấp đúp** khi có bảng Thuộc tính neo: thanh / tag / đường rải → chọn thanh + mở bảng (Φ / số lượng / khoảng cách) thay hộp `DVDSUATHANH`; nét khung / đường bao của cấu kiện → chọn cả cấu kiện + mở bảng thông số. Không có bảng: như cũ (hộp sửa thanh).
- e2e (`--w2`): "G3 chọn D1 → ô nắm…" (gõ 300 ở ô gối 2 → L nhịp 1 +300, nhịp 2 −300, một U; gõ −100 ở ô đáy nhịp 1 → H +100; nhấp chuột thì OSNAP có thể bắt điểm gần như AutoCAD), "G3 nhấp đúp…" (không hộp thoại); ảnh `g3_grips.png`.
- Mục thu gọn / mở bằng bấm tiêu đề "DVD REBAR" (nhớ: `dvd:psec:dvdrebar`); các mục chung của bảng (Chung / Hình học…) cũng thu gọn / mở được. Giao diện sáng / tối: bảng Thuộc tính theo DVDCAD, trang trong mục nhận `theme` như các bảng neo.

## Đợt 177 X (W4 lô sau) — panel Cắt Nối + Dời thép như bản AutoCAD

Tên lệnh, lời nhắc, từ khoá như DVD Rebar bản AutoCAD. Phần tính ở lõi DVD Rebar web (`Pure\Core\W177X` — `CutCore177` / `AutoCut.Compute` là CÙNG hàm bản AutoCAD gọi; `Anchor177` (DVDNEOTHEP) cũng vậy; `PathCut177` / `BarCut177` làm phần hình học + thao tác trên kho thép của bộ ghi); add-in hỏi người dùng, gửi mọi đối tượng thép của bản vẽ (`items`) và áp `{ add, modify, erase }` trong **một** bước UNDO. Lệnh ghi bản vẽ tính là xuất (cần bản quyền).

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDCATTHEP` | Quét chọn thanh (chọn sẵn dùng luôn) → lõi phân loại như AutoCAD: **thép cột / chủ đứng** → điểm đầu, điểm thứ hai (cao độ cắt tại hoành độ trung bình các thanh), nối chịu nén giữa đường cắt, đoạn trên lệch vào trong rồi nhấn cổ chai; **thép sàn** → đường cắt 2 điểm + hệ số nối (×d, giữ mặc định: theo mác từng thanh); **dầm / thanh khác** → vị trí cắt (tâm đoạn nối), nối chồng theo Cài đặt, nối ren theo Φ (ống nối ghi vào hai đoạn + ký hiệu chữ nhật XDATA `COUPLER`). Chọn lẫn nhiều loại: cắt lần lượt; đai bỏ qua. Đoạn mới: `PARENT` + `PMARK`, đánh số tiếp 3a, 3b…, tag dời sang đoạn gần nhất, đoạn chưa có tag nhận tag cùng kiểu | `classifyBars { items, handles }`, `cutBars { items, handles, mode: point / line / column, at / p1, p2, lapFactor }` |
| `DVDCATTUDONG` | Thép (chọn sẵn / quét) → phương án `AutoCut.Compute` (chiều dài cắt ưu tiên của Cài đặt, ngưỡng dừng, đoạn tối đa; thép chủ đứng: mối nối chân cột từ đáy vùng thấp nhất + 500) với vùng cắt của bản vẽ (polyline kín trên lớp vùng cắt; thép sàn theo vùng cùng lớp / phương `CUTZONE`) | `autoCutBars { items, handles, zones: [{ pts, layer, dir }] }` |
| `DVDVUNGCAT` | Góc thứ nhất → góc đối diện (chữ nhật) / `DaGiac` (đỉnh tới Enter), lặp tới Enter; `Chon` polyline kín → lớp vùng cắt; `TuDong` / ô sàn chọn sẵn → vùng cắt sàn (lớp trên nối 1/3 giữa nhịp, lớp dưới tại gối, XDATA `CUTZONE` LAYER / DIR); `Xoa` | — (đối tượng DVDCAD trên lớp `DVD_VUNGCAT` của Cài đặt; `classifyBars` trả `zoneLayer`) |
| `DVDCHIATHEP` | Thép → chiều dài đoạn cắt tối đa (mặc định cây của Cài đặt) → hệ số nối (×d) → các đoạn `CutCore177.StockRanges` (đoạn đầu trừ nửa móc, chia đều hai đoạn cuối khi đoạn cuối quá ngắn) | `splitStock { items, handles, stock, lapFactor }` |
| `DVDNOITHEP` | Thanh thứ nhất → thanh thứ hai (nhấp) → một polyline (`CutCore177.JoinPoints`: chồng thẳng hàng bỏ phần chồng, đoạn nhấn bỏ hai đỉnh lệch), móc cộng dồn, tag hai thanh chuyển sang | `joinBars { items, a, b }` |
| `DVDGOPDOAN` | Các đoạn của một thanh đã cắt (chọn sẵn / quét) → cùng Φ, cùng cấu kiện → chung thanh gốc + số gốc, đánh số 3a, 3b… theo thứ tự dọc thanh | `mergePieces { items, handles }` |
| `DVDNEOTHEP` | Thép (chọn sẵn / quét) → biên (Line / Polyline / cung / đường tròn, không phải thép; biên kín = vùng neo) hoặc `HCN` (hai góc) → `TuDong` / `Thang` / `Be`, `LopBaoVe`, `DoanBe` → `OK` → điểm về phía bẻ (Enter: tự động): đầu thanh hướng vào biên kéo / cắt tới biên − lớp bảo vệ, neo thẳng La hoặc bẻ (`Anchor177.PlanBar` — cùng hàm bản AutoCAD gọi) | `anchorBars { items, handles, boundary | rect, mode, cover, leg, side }` |
| `DVDDOITHEP` | Thanh (chọn sẵn / quét) → điểm gốc → điểm: dời thanh cùng tag (+ đường dẫn) và nhãn chiều dài đoạn ở cùng hình vẽ (cách thanh ≤ max(500, 15 × tỉ lệ)) — lệnh thuần CAD. `TrienKhai` / `TungThanh` / `KhungBocTach`: chưa có trên bản web | — |

Thẻ ribbon: panel mới **Cắt Nối** (nút lớn **Cắt Thép ▾**: Cắt theo vị trí, Cắt tự động, Vùng cắt, Chia theo cây, │ Nối thép, Gộp đoạn đã cắt — như BuildCut bản AutoCAD, chưa có Mạch ngừng); panel Thép thêm cột **Dời Thép · Neo Thép**. `DVDCHUACOWEB` bỏ các lệnh trên.

Chưa có trên web (còn trong `NOT_YET`): Mạch ngừng / đợt đổ (DVDMACHNGUNG), cắt thép vòng kín (chọn mối nối trên vòng), cắt so le + rải thêm đai trong đoạn nối thép cột, ký hiệu ngắt thanh / đoạn nhấn dạng dữ liệu của thép dọc dầm (cần nhóm liên kết `DVDDAM_` — web xem mọi thanh là thanh thường), dựng lại khung bóc tách theo các đoạn (`FinishSplits`); Vẽ thép theo hình dạng, Thanh thép vẽ tự do, Chuyển thép CAD, Dời thép › TrienKhai / TungThanh / KhungBocTach; DVDNEOTHEP chưa dựng lại bản triển khai / bảng thống kê có liên kết sau khi đổi hình (bản AutoCAD: RebarEdit119.AfterReshape).

Kiểm: `node tools/e2e/run.mjs … --x177` (`tools/e2e/x177.mjs`, lõi thật + máy chủ bản quyền thử); ngoài trình duyệt `DvdWebTest x177`; DVD Rebar bản AutoCAD: part tự kiểm **"Đợt 177 X"** (thân cũ = thân mới gọi lõi từng bit; lõi trên bộ ghi — đường của add-in — = AutoCAD trên cùng thanh).
## Đợt 177 P (W4 các lô sau) — lệnh panel Xuất Bản như bản AutoCAD

Tên lệnh, lời nhắc, từ khoá như DVD Rebar bản AutoCAD. Phần tính / vẽ bảng / tệp ở lõi DVD Rebar web (`Pure\Core\W177P\Publish177P`, `Notes177P` — bản AutoCAD gọi cùng hàm: bảng theo cấu kiện, bảng tổng hợp, bảng bê tông cốp pha, tệp Excel / CSV, số liệu dòng của bảng, ghi chú chung); add-in hỏi người dùng, gửi thép của bản vẽ (`items`, như `scheduleBars`) + cấu kiện kiểu khối / nạp từ AutoCAD (`entries`, như `schedule`) hoặc số liệu các bảng đã chèn (`rows`). Gói hình / tệp cần bản quyền.

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDTKCK` | Thép chọn / `TatCa` → xem trước (cấu kiện, SL, KL 1 CK, tổng) → góc trên trái: bảng **BẢNG TỔNG HỢP THÉP THEO CẤU KIỆN** (khối `DVDR_TK_n`, XDATA `[pubtable, tên, 1, member]`) | `pubTable { items, entries, kind: "member" }` |
| `DVDTONGHOP` | Chọn bảng thống kê đã vẽ (cộng dồn; bảng tổng hợp trong vùng chọn bỏ để không cộng hai lần; bảng DVDTHONGKE chưa lưu số liệu → thép hiện tại) / `TuThep` (thép chọn / `TatCa`) → `Ngang` / `Doc` → bảng TỔNG HỢP CỐT THÉP (+ ống nối ren). `TheoTang` / `TheoDot` chỉ ở bản AutoCAD | `pubTable { rows \| items, kind: "summary", horizontal }` |
| `DVDLINKTK` · `DVDCAPNHATTATCA` | Dựng lại thêm các bảng theo cấu kiện / tổng hợp tại chỗ (bảng từ thép: thép hiện tại cùng phạm vi; bảng từ bảng: số liệu mới của bảng nguồn) | như trên |
| `DVDXUATEXCEL` | Thép chọn / `TatCa` / `TuBang` (hoặc chọn thẳng bảng) → `Xlsx` / `Csv`: tệp như bản AutoCAD (Thong_ke có L1…Ln + công thức + TỔNG HỢP bên phải, To_hop_thep, Kho_thep, Theo_cau_kien, Ong_noi_ren, đai mũ theo vùng; ô "Dạng" không có ảnh trên web) → tải về `<bản vẽ>_ThongKeThep.xlsx` / `_BangThongKe.xlsx` | `pubExport { items \| rows, format }` |
| `DVDBVBS` | Thép chọn / `TatCa` → `<bản vẽ>_BVBS.abs` (BF2D / BF3D, đầu ren) | `pubBvbs { items, entries, project, plan }` |
| `DVDPHOITHEP` | Thép chọn / bảng / Enter = cả bản vẽ → cây thép, cây khác, hao hụt lưỡi cắt → bảng hướng dẫn cắt (số cây, cách cắt, hao hụt theo Φ) → **Xuất Excel** (`To_hop_thep`, `Kho_thep`). Kho thép vụn: chỉ bản AutoCAD | `pubOptimize { …, stock, stocks, kerf, xlsx }` |
| `DVDVESHOP` | Hộp chọn cấu kiện (chọn sẵn chưa vẽ / lỗi thời): chưa vẽ → chèn rời hàng ngang ở vùng trống bên phải bản vẽ (hoặc từ góc chọn), đã vẽ → vẽ lại tại chỗ (giữ sửa tay như DVDSUA) | `render v3`, `redrawKeep` (có sẵn) |
| `DVDDONGBO` | Bản vẽ **lỗi thời** (dữ liệu cấu kiện đổi sau lần vẽ — dấu `loose.xh` gắn mỗi lần chèn / vẽ lại rời), **chưa vẽ**, **mồ côi** (nhóm `DVDR_…` của cấu kiện đã xoá) → vẽ lại / vẽ mới / gỡ hàng loạt | như trên |
| `DVDGHICHU` | Hộp thông số (ký hiệu thép, bê tông, lớp bảo vệ, lớp bảo vệ móng, cốt thép theo Φ của thép đã vẽ, neo / nối, bản vẽ tham chiếu, dòng thêm, tỉ lệ, bề rộng, cỡ chữ) → góc trên trái: MText "GHI CHÚ:" (XDATA `TYPE GHICHU`). Ô ghi chú của khung tên dải đứng: chỉ bản AutoCAD | `pubNotes { params, drawn }` |

Số liệu dòng của bảng chèn (dạng chuỗi `Publish177P.Serialize` — như Xrecord `DVDRebar_ROWS` của bảng bản AutoCAD) lưu cùng bản vẽ ở `DVDCAD_DATA › dx › dvdrebar177p`; lưu–mở DXF / DWG giữ đủ. Thẻ ribbon **Xuất Bản**: Thống Kê ▾ (Thống kê thép, Theo cấu kiện, Tổng hợp, BVBS, Link thống kê), Vẽ Shop Hàng Loạt ▾ (Vẽ cấu kiện chưa vẽ, Vẽ lại tại chỗ, Đồng bộ, Chèn rời), Dàn Trang ▾ (Ghi chú chung), cột Xuất Excel · Phối Thép. `DVDCHUACOWEB` bỏ các lệnh trên.

Kiểm: `node tools/e2e/run.mjs … --p177` (`tools/e2e/p177.mjs`, lõi thật + máy chủ bản quyền thử); DVD Rebar bản AutoCAD: part tự kiểm **"Đợt 177 P"** (thân cũ = thân mới gọi lõi: bảng từng thực thể, Excel mọi sheet + ảnh, CSV từng byte, số liệu dòng, ghi chú chung; lõi trên bộ ghi = AutoCAD).
## Đợt 177 D — panel Dự Án: Tầng dự án, Lưới trục (01/12)

Tên lệnh, lời nhắc, từ khoá như DVD Rebar bản AutoCAD; phần tính ở lõi DVD Rebar web (`Pure\Core\W177D`: `Floors177`, `Grid177`, `GridSystem.ScanCore` — bản AutoCAD gọi đúng các hàm này, bản vẽ AutoCAD không đổi: part tự kiểm "Đợt 177 D"). Số liệu ghi NOD `DVDRebar` như `DwgStore` của AutoCAD: **FLOORS** (bảng tầng) và **GRID** (lưới trục) — XML `XmlSerializer`, khúc 1000 ký tự; khi lưu DXF / DWG `onBeforeSaveNod` giữ hai khoá này (ngoài các khoá cấu kiện của `storeNodes`), AutoCAD mở lại đọc được (DVDTANG, DVDLUOITRUC, Trung tâm cấu kiện, 3D). Mỗi lệnh một bước UNDO (hình + NOD + XML cấu kiện).

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDTANG` | Hộp **Tầng dự án** (tầng trên cùng ở đầu bảng): tên, cao độ mặt sàn (m — sửa cao độ tầng trên đổi chiều cao tầng dưới), chiều cao (mm), giống tầng (điển hình); Thêm tầng trên / tầng hầm, Chèn tầng, Xóa tầng, Điển hình (tích các tầng), Nhập nhanh `3900 3600x4`, Lấy từ bảng cột; Áp cho: bảng cột / vách lỗ mở / vách lõi. Mỗi thao tác gọi lõi (bảng + bản ghi thao tác chèn / xóa như Đợt 118); **Lưu** → NOD FLOORS + XML các cột / vách / lõi của bản vẽ đổi theo (dữ liệu từng tầng đi theo tầng của nó); hình đã vẽ không tự đổi (như AutoCAD) | `floorsInit { xml, columns }`, `floorsEdit { table, op, … }`, `floorsSave { table, before, ops, apply, columns, walls, cores }` |
| `DVDLUOITRUC` | `[Ve/Lay/Xoa] <Ve>`. **Ve**: hộp Lưới trục (khoảng cách `6000x3 7200`, tên `1` / `A` hoặc danh sách, góc, kéo dài, ký hiệu hai đầu, kích thước, bán kính vòng) + hình xem trước của lõi, lỗi hiện ở chân hộp (không đóng) → điểm gốc (đã có lưới: Enter = giữ gốc cũ) → lưới mới thay lưới cũ của DVD Rebar; mọi đối tượng mang XDATA `DVDRebar` TYPE `DVDGRID` ROLE (AXIS / BUBBLE / DIM) / NAME như AutoCAD. **Lay**: chọn đường trục + ký hiệu (vòng tròn + chữ, MText, block thuộc tính / chữ trong block) → chỉ lưu số liệu (Drawn = false). **Xoa**: xoá đối tượng DVDGRID + NOD GRID = lưới rỗng | `gridInit { xml }`, `gridPreview { params }`, `gridDraw { params, at, replaced }`, `gridScan { ents }` |

Thẻ ribbon: Dự Án › Studio ▾ thêm Tầng dự án, Lưới trục (như ▾ Studio của AutoCAD). `DVDCHUACOWEB` bỏ hai lệnh này. Đối tượng `DVDGRID` không phải đối tượng thép (`isRebarObj`).

Kiểm: `node tools/e2e/run.mjs … --d177 <thư mục D_files>` (`tools/e2e/d177.mjs`, lõi thật): Ve (42 đối tượng, NOD, một U), Ve lại giữ gốc + góc 30°, Xoa (+ U), Lay, DVDTANG (nhập nhanh / thêm / điển hình / sửa ô → NOD FLOORS + U), DVDTANG áp cho cột vẽ bằng DVDVECOT, lưu DWG → mở lại (NOD từng ký tự, XDATA), ghi `D177_dvdcad1.dwg` cho AutoCAD, mở `D177_acad.dwg` của AutoCAD (bảng tầng 5 tầng + điển hình, lưới 4 × 3, Xoa xoá đúng đối tượng lưới AutoCAD vẽ), ribbon.
## Đợt 177 M (W4 các lô sau) — Cấu kiện còn lại, Kiểm tra, Hệ thống (01/12)

Tên lệnh, lời nhắc, từ khoá như bản AutoCAD; phần tính ở lõi DVD Rebar (RPC của `Services\Web177M.cs` → `Pure\Core\W177M` — bản AutoCAD gọi chính các hàm đó, part
tự kiểm "Đợt 177 M"). Khối `// ---- Đợt 177 M` trong `addins/dvdrebar.js`; nút ribbon thêm bằng `ribbon177` (bọc `ribbonDef`, không sửa thân ribbon / `NOT_YET` — mục đã có tự
bỏ khỏi `DVDCHUACOWEB`).

| Lệnh | Việc | RPC (lõi) |
|---|---|---|
| `DVDKIEMTRA` | Kiểm tra bản vẽ: cùng số hiệu khác Φ / chiều dài / hình, thanh chưa số hiệu, dài hơn cây thép, gối uốn, mác thép (một Φ nhiều mác, khác bảng mác theo Φ), móc đai kháng chấn, tag / bản thể hiện mất thanh, thông số cấu kiện lỗi, một tên nhiều loại — bảng Lỗi / Cảnh báo / Gợi ý, nhấp dòng phóng tới đối tượng, "Kiểm tra lại" | `checkDrawing { items, members }` (`DrawingCheckCore`) |
| `DVDVACHAM` | Va chạm thép `TatCa` / `Chon` (thép – thép, lớp bảo vệ, thép ra ngoài bê tông) — bảng mục, nhấp dòng chọn cấu kiện | `clashCheck { members, options? }` (`ClashEngine`) |
| `DVDDONDULIEU` | `DonThua`: tag / đường rải / nhãn đoạn mất thanh, bản thể hiện mất thanh gốc (xoá), thanh trỏ đường rải đã xoá (bỏ liên kết) → `TatCa` / `TungNhom` / `Khong`, một U. `BanGiaoSach`: chưa có ở web | `cleanupScan { items, apply? }` (`CleanupCore`) |
| `DVDMOHINH3D` | Mô hình 3D các cấu kiện (bê tông + thép) trong hộp thoại — khung xem 3D của bản web (`js/viewer3d.js` + `css/viewer3d.css` nạp từ địa chỉ DVD Rebar web), góc nhìn, bật / tắt bê tông, chữ | `model3d { members, title }` (`Core3DProject`) |
| `DVDXUATIFC` | Kèm cốt thép `Co` / `Khong` → tải `<tên bản vẽ>.ifc` (IFC 2x3) | `exportIfc { members, name, rebar }` (`IfcExport`, cần bản quyền) |
| `DVDMATCAT` | Mặt cắt dầm `Tao` / `Doi` / `Xoa` / `TuDong`: nhấp trên mặt dọc / ký hiệu mặt cắt → vẽ lại dầm tại chỗ (giữ sửa tay). Sàn: ô "Mặt cắt tại Y" của bảng thông số | `beamSection { xml, op, x, no, to }` (`BeamSectionCore`) |
| `DVDCHEPDAM` | Chọn dầm (hoặc `DanhSach`) → tên mới (gợi ý D1 → D2) → hộp thông số với số liệu dầm gốc → điểm vẽ | `copyMember { kind, xml, name?, names }` (`BeamManagerViewModel.CopyAs`) |
| `DVDQLCOT` · `DVDQLVACH` · `DVDQLCKDB` | Bảng quản lý theo loại (cột; vách lỗ mở / lõi / vát / tường vây; bể, tường chắn, sê nô, ô văng, tam cấp, thang đặc biệt): Chọn, Sửa… (vẽ lại tại chỗ), Vẽ mới… | `describe` / `render` / `redrawKeep` |
| `DVDRAIDAI` | Chọn cột → bảng thông số mở ở thẻ đai → vẽ lại cột tại chỗ | như trên |
| `DVDTIMLENH` (cả nút "Lệnh Gần Đây") | Gõ tên không dấu (ve dam, thep san), lệnh tắt hoặc DVD…; ô trống: lệnh gần đây (nhớ `localStorage` `dvdrebar:recent177`, 10 lệnh) | `searchCommands { query, commands }` (`CommandSearchCore`) |
| `DVDKHOTHEP` | Thư viện thép: Φ, kg/m, diện tích, mác theo Φ, cây thép (xem) | `library` |
| `DVDCOGIMOI` · `DVDBANMOI` | Có gì mới ở bản web · kiểm bản mới (service worker; có bản chờ → tải lại trang) | `status` |
| `DVDDUANMAU` | Dự án mẫu: dầm, cột, móng cọc, móng đơn, cầu thang mặc định của lõi vẽ rời thành hàng từ một điểm (một U) | `new` / `render` |

- Ribbon (chỉ thêm MỘT nút lớn để thẻ không tràn ở 1366 px): Cấu Kiện › Dầm ▾ (+ Mặt cắt, Chép dầm), Cột / Vách ▾ (+ Quản lý cột, Quản lý vách, Rải thép đai), Bất Kỳ ▾
  (+ Quản lý cấu kiện đặc biệt); Kiểm Tra: nút lớn **Kiểm Tra** ▾ (Kiểm tra bản vẽ, Va chạm thép, Dọn dữ liệu, Mô hình 3D, Xuất IFC); Hệ Thống › Trợ Giúp ▾ (+ Tìm lệnh / Lệnh gần đây,
  Thư viện thép, Có gì mới, Bản mới, Dự án mẫu).
- `window.__dvdrebarM177 = { state, find, prune, origin }`: `state.last` (kết quả lệnh cuối, cho e2e), `state.quiet` (e2e: không mở hộp thoại báo cáo).
- Kiểm: `tools/e2e/run.mjs --m177` (`tools/e2e/m177.mjs`, lõi thật). Chưa có ở web (còn trong `DVDCHUACOWEB`): Dầm cong, Thép lưới móng, Cấu kiện bất kỳ, Sửa thép trên 3D,
  Xuất ETABS, Cấu hình bản vẽ, Shop VN, Kiểu vẽ, Mẫu Excel, Template, Lớp; Trợ lý AI / MCP (cần quyết định khoá API trên web).

## Đợt 178 E — panel Dự Án: Mặt bằng kết cấu, Mẫu cấu kiện (01/12)

- **DVDVEMB** (Studio ▾ › Mặt bằng kết cấu) — từ khoá như AutoCAD: `Ve` / `DungNhanh` / `CapNhat` / `TatCa`.
  - `Ve`: hộp thông số (tầng vẽ — một, nhiều hoặc "Tất cả"; tỉ lệ; lưới / kích thước trục, cột, vách, dầm, ô sàn, móng, cầu thang; tô đặc / hatch, dầm dưới sàn nét đứt, nhãn dầm, kích thước định vị, cao độ sàn, bảng thống kê) có hình xem trước của lõi → điểm đặt (Enter: đặt cạnh bản vẽ) → các mặt bằng đặt cạnh nhau sang phải.
  - Số liệu: cấu kiện của bản vẽ — cột / đài cọc theo vị trí đã lưu, lõi theo vị trí mặt bằng, dầm theo đường trên mặt bằng, đường vị trí 3D (XDATA POS3D) của bản vẽ AutoCAD cho cột / vách / móng / đài / lõi — cùng NOD FLOORS / GRID / LINTELS130 / PILECOORDS.
  - Mỗi mặt bằng một nhóm `DVDMB_<tầng>_<mã>` (không chọn theo nhóm), XDATA DVDRebar TYPE STRUCTPLAN như AutoCAD (tầng, độ dời, thông số, PLANID) → AutoCAD mở tệp, DVDVEMB › CapNhat vẽ lại tại chỗ.
  - `CapNhat` (chọn một đối tượng của mỗi mặt bằng) / `TatCa`: vẽ lại tại chỗ theo số liệu hiện tại, giữ PLANID; đã MOVE thì vẽ đúng chỗ mới (mốc W178X / W178Y; mặt bằng do AutoCAD vẽ: mốc A1H…). Một bước UNDO.
  - Chưa có trên web: `DungNhanh` (dựng nhanh trên lưới trục), dầm đặt bằng đường vị trí 3D / dầm mô hình sàn, ô sàn / lỗ mở / cầu thang / cấu kiện bất kỳ (đọc từ đối tượng bản vẽ AutoCAD); lõi kín vẽ từng mảnh (không hợp vùng).
- **DVDMAUCK** (Studio ▾ › Mẫu cấu kiện) — 30 mẫu có sẵn của lõi (cột, tiết diện cột khác, dầm, móng cọc) + "mẫu của bạn" lưu trong trình duyệt. Thêm vào bản vẽ (tên kế tiếp, cột theo bảng tầng; một bước UNDO), xoá mẫu của bạn, lưu cấu kiện của bản vẽ làm mẫu, xuất / nhập gói `.dvdmau` (cùng dạng TemplatePack với AutoCAD). Mẫu cấu kiện bất kỳ cần hình trên bản vẽ — dùng bản AutoCAD.
- RPC: `planInit`, `planPreview`, `planDraw`, `planRedraw`, `tplList`, `tplAdd`, `tplSave`, `tplPack`, `tplUnpack` (`Services\Web178E.cs` của DVD Rebar web, lõi `Pure\Core\W178E`).
- e2e: `node tools/e2e/run.mjs … --e178 <thư mục E_files>` (tools/e2e/e178.mjs) — đọc E178_acad.dwg (bài AutoCAD "Đợt 178 E"), ghi E178_dvdcad1.dwg.
## Đợt 178 Q — Lấy Dữ Liệu: Nhập ETABS, Nhập IFC vào bản vẽ (01/12)

Tên lệnh, lời nhắc như DVD Rebar bản AutoCAD; phần tính ở lõi DVD Rebar web (`Pure\Core\W178Q`: `EtabsImport.Build` / `ApplyData`, `IfcImport155.BuildCore` + `IfcExisting178`, `Import178` — bản AutoCAD gọi đúng các hàm này, bản vẽ AutoCAD không đổi: part tự kiểm "Đợt 178 Q"). Kết quả ghi như AutoCAD: NOD `DVDRebar` **FLOORS** / **GRID**, cấu kiện cột / dầm / móng đơn (dữ liệu bản vẽ — NOD COLUMNS / BEAMS / FOOTINGS khi lưu), lưới trục (XDATA `DVDGRID`), đường vị trí 3D của dầm / móng đơn (Line / polyline XDATA `POS3D` KIND / NAME / REV + chữ "… (vị trí 3D) ▸" XDATA `FREEPART`), ô sàn (polyline XDATA `SLAB` NAME / THICK / LABEL / TOC + nhãn `SLABLABEL`), lỗ sàn, vách (Line XDATA `FREEMEMBER` "Vách") — mỗi tầng một lớp `DVD_E_<tầng>`. Một lệnh một bước UNDO (hình + NOD + cấu kiện).

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDETABS` | Chọn tệp `.e2k` / `.$et` → "Điểm đặt gốc tọa độ (0, 0) của ETABS <0,0>" → hộp chọn phần ghi (Tầng — tầng điển hình; Lưới trục; Vẽ lưới trục; Cột; Dầm + đường vị trí 3D; Sàn; Vách — chọn hết như AutoCAD) → ghi. Cột / dầm cùng tên đã có: cập nhật (giữ thép đã khai báo). Lưới vẽ thay lưới DVD Rebar cũ | `importPlan178 { format: "e2k", text, name, at, existing }`, `importApply178 { …, options }` |
| `DVDNHAPIFC` | Chọn tệp `.ifc` (IFC2x3 / IFC4 STEP) → điểm đặt gốc → hộp xem trước (tóm tắt + các phần, chọn sẵn theo dữ liệu có sẵn: bảng tầng khác / lưới có sẵn mặc định giữ) → ghi; cấu kiện trùng dữ liệu có sẵn (cột cùng vị trí, dầm trên đường vị trí có sẵn, ô sàn / vách / móng cùng chỗ) bỏ qua, tên trùng đổi tên | như trên, `format: "ifc"` |

`existing` (dữ liệu có sẵn của bản vẽ, add-in gom): NOD FLOORS / GRID, cấu kiện cột / dầm / móng đơn / móng băng, đường vị trí 3D (`POS3D`), ô sàn (`SLAB` + TOC), vách cấu kiện bất kỳ. Thẻ ribbon: Dự Án › Lấy Dữ Liệu ▾ thêm Nhập ETABS, Nhập IFC (như ▾ Lấy dữ liệu của AutoCAD). `DVDCHUACOWEB` bỏ "Nhập ETABS / IFC". Đối tượng `POS3D` / `FREEMEMBER` / `FREEPART` không phải đối tượng thép (`isRebarObj`). `window.__dvdrebar178Q = { state, existing, prune }` (`state.quiet` / `nextFile` / `opts`: e2e không mở hộp chọn tệp / chọn phần).

Kiểm: `node tools/e2e/run.mjs … --q178 <thư mục Q_files>` (`tools/e2e/q178.mjs`, lõi thật): DVDETABS / DVDNHAPIFC với tệp mẫu của bài AutoCAD "Đợt 178 Q" so với kết quả AutoCAD (`Q178_expect.json`: NOD, XML từng cấu kiện, mô tả từng đối tượng — lớp, toạ độ, chữ, XData — dòng báo), một U / REDO, lưu DWG → mở lại, nhập IFC lần hai (mọi cấu kiện trùng), tệp không có STORY, ribbon; ghi `Q178_dvdcad1.dwg` / `Q178_dvdcad2.dwg` cho bài AutoCAD đọc lại.
## Đợt 178 L (W4 lô tiếp) — tờ bản vẽ: khung tên, dàn trang, Layout, PDF, danh mục, số tờ (01/12)

Lệnh cùng tên / lời nhắc / từ khoá bản AutoCAD; phần tính ở lõi `Pure\Core\W178L` (RPC `Web178L.cs`: `sheetFrame`, `sheetFrames`, `sheetPlan`, `sheetList`, `sheetNumbers`, `sheetExport`) — bản AutoCAD gọi cùng hàm (part "Đợt 178 L": thân cũ = thân mới).

| Lệnh | Bản web |
|---|---|
| `DVDKHUNGTEN` | Hộp thông số (khổ, tỉ lệ, kiểu khung tên ngang 180×45 / dải đứng, số khung, các bên) → góc trên trái → khối `DVD_KHUNG2_<khổ>` / `DVD_KHUNGD_[SN_]<khổ>` có thuộc tính (định nghĩa khối dựng từ hình lõi, như block AutoCAD) trên lớp khung tên; chữ dài thu hẹp vừa ô dải đứng; một U. |
| `DVDDANTRANG` (`DT`) | Chọn / `TatCa` → bản vẽ = cấu kiện DVD Rebar (khối / nhóm rời), bảng `DVDR_TK_n`, cụm đối tượng (tiêu đề lớn nhất làm tên) → hộp (khổ, kiểu khung, tỉ lệ, Liên tục / Tối ưu, Sao chép / Dời bản gốc, tiền tố, công trình, danh sách bản vẽ) → góc trên trái → lõi xếp kệ (`AutoLayout.Plan` + `Place`) → khung + bản sao (hình vẽ thuần, bỏ XDATA DVDRebar) hoặc dời bản gốc (cấu kiện rời: điểm đặt gói + XDATA nhóm dời theo — vẽ lại tại chỗ đúng chỗ mới); TENBV / SOBV / TYLE… theo `AutoLayout.SheetValues`; một U. Chưa có: Đặt bản sao phóng theo tỉ lệ riêng (khung nhìn XCLIP), phần cắt hình quá khổ (báo, không đặt). |
| `DVDXUATLAYOUT` | Khung tên trên lớp khung tên (`TatCa`) → mỗi khung một Layout tên theo số bản vẽ (trùng: " (2)"), khổ theo khung, một khung nhìn tỉ lệ khung nhìn đúng khung (API `DVDCAD.layouts`); Layout đã có: `ThayThe` / `BoQua`; `DenTrang` / `Mau`. |
| `DVDXUATPDF` | `MotTep` (một tệp nhiều trang) / `MoiKhung` (tệp tên theo số bản vẽ), `DenTrang` / `Mau` → PDF vector của DVDCAD theo cửa sổ khung (`DVDCAD.pdfWindows`), đúng khổ, đúng tỉ lệ khung. |
| `DVDDANHMUCBV` | Khung tên DVD Rebar trong Model → hộp (tỉ lệ, cao chữ, CSV) → góc trên trái → bảng DANH MỤC BẢN VẼ (khung bao XDATA `DANHMUCBV` SOTO, chữ thu vừa ô) sắp theo tờ số; tệp `<bản vẽ>_DanhMucBanVe.csv` (UTF-8 BOM) như bản AutoCAD. |
| `DVDSOTO` | Chọn / `TatCa` → hộp quy tắc (đoán từ số hiện có: tiền tố, số chữ số) + lưới khung (bỏ đánh số, số gõ tay) + sửa hàng loạt tên / lần sửa / ngày → ghi SOBV / TOSO / TONGTO… (một U), Layout tên theo số cũ đổi tên theo số mới. |
| `DVDGHICHU` | Bản vẽ có khung dải đứng: `TuDo` / `KhungTen` — `KhungTen`: chọn khung → MText rộng bằng ô GHI CHÚ, chữ thu nhỏ tới 1,2 mm cho vừa, XDATA `GHICHU` + `KHUNG` (handle khung); chạy lại thay ghi chú cũ của khung. |

Ribbon: Xuất Bản › **Dàn Trang ▾** (Dàn trang Model · Xuất Layout hàng loạt · Khung tên trống | Ghi chú chung · Danh mục bản vẽ · Đánh số tờ) + nút nhỏ **Xuất PDF**. Kiểm: `tools/e2e/l178.mjs` (`run.mjs --l178`).
## Đợt 178 R (W4 lô tiếp) — nhóm Cài đặt như bản AutoCAD (01/12)
Ribbon › Hệ Thống › **Cài Đặt ▾**: Cài đặt · Cấu hình của bản vẽ · Bộ thông số Shop VN · Shop / thiết kế · Load template · Cấu hình add-in (như ribbon bản AutoCAD; phần tính ở lõi — RPC `Web178R.cs`).

| Lệnh | Việc |
|---|---|
| `DVDCAIDAT` | Hộp **Cài đặt DVD Rebar** = trang `/cai-dat` của DVD Rebar web (tìm, tab như hộp Cài đặt bản AutoCAD, xuất / nhập tệp cấu hình .xml của bản AutoCAD) → đóng hộp: lõi nạp lại cài đặt (`settingsReload`); cài đặt đổi → kiểu kích thước DVD_1-<tỉ lệ> thành hiện hành. **Đổi so với trước**: cấu hình của add-in (địa chỉ trang, cách chèn, bảng neo) nay là `DVDCAUHINHADDIN` (nút "Cấu hình add-in…" trong hộp). |
| `DVDCAUHINHBV` | Dấu cấu hình của bản vẽ: NOD `DVDR_CAUHINH` (từ điển `BANVE` = V2 / tên / mã / ngày / phiên bản + `M_…` mỗi cấu kiện, như bản AutoCAD) — DungCuaBanVe / GhiLai / Xong; bản vẽ chưa có dấu: GhiLai / Khong. Một U trả lại. |
| `DVDSHOPVN` | ApDung (hộp chọn mục) / DanhSach / HoanTac — bộ thông số Shop VN; bản sao hoàn tác trong trình duyệt. |
| `DVDKIEUVE` | Shop / ThietKe: 'Kiểu bản vẽ mặc định' + hỏi đổi cả dầm / cột / móng / đài cọc đã có (XML cấu kiện, một U). |
| `DVDTEMPLATE` | Nạp lớp, kiểu chữ DVD_TEXT, kiểu kích thước DVD_1-<tỉ lệ> (hiện hành), khối tag theo Cài đặt (tệp template .dwg của Cài đặt: chỉ bản AutoCAD). |

Chưa có: Mẫu Excel công ty (DVDMAUEXCEL), Lớp (DVDCOPYLAYER / DVDDOICHUANLOP); bản web chưa tự ghi dấu cấu hình cho cấu kiện khi vẽ (bản AutoCAD ghi lúc vẽ), chưa hỏi khi mở bản vẽ có cấu hình khác. e2e: `tools/e2e/r178.mjs` (`run.mjs --r178 <thư mục R_files>`), `window.__dvdrebarR178.state.quiet` tắt hộp thoại.

## Đợt 179 F (W4 lô cuối) — quét bản vẽ: Lấy dữ liệu móng (03/12)
Ribbon › Dự Án › **Lấy Dữ Liệu ▾**: thêm **Lấy dữ liệu móng** (`DVDLAYMONG`) trước Nhập ETABS / IFC, như ribbon bản AutoCAD. Tên lệnh, lời nhắc, câu hỏi (vị trí 3D? / mở bảng quản lý móng?) như bản AutoCAD; phần nhận dạng ở lõi (`Pure\Core\W179F`: `PileCapScan.Read179` → `DetectCore` / `Group` / `Merge`, `FootingScan.Detect` / `Group` / `MergeCore` — bản AutoCAD gọi đúng các hàm này, dữ liệu quét trùng từng bit với bộ đọc cũ: part tự kiểm "Đợt 179 F"). RPC `scanFoundation179` (`Web179F.cs`).

- **Thực thể quét**: đối tượng đã chọn gửi lõi dạng gọn (`scanEnts179F`): đối tượng rời theo toạ độ bản vẽ; khối chèn DVDCAD đã tách (mọi thành phần cùng `e.grp`) dựng lại thành cây INSERT — con theo toạ độ định nghĩa khối (nghịch đảo ma trận `e.bm` × chuỗi khối lồng), ma trận khối, tên khối (khối động: tên gốc), khung bao trong toạ độ khối cha, thuộc tính của khối ngoài cùng. Kích thước trong khối (DVDCAD tách thành nét / chữ / khối mũi tên) bỏ như AutoCAD.
- **Cần DVDCAD bản Đợt 179** (cùng commit): `e.sb` — chuỗi khối lồng đủ cấp, cả khối ẩn danh `*U` và kích thước (`e.nb` bỏ khối ẩn danh nên độ sâu lồng khác AutoCAD); `e.frags` — các TEXT gốc của chữ DVDCAD đã gộp cùng dòng (ô bảng thống kê móng "KÝ HIỆU | DÀI | RỘNG…" bị gộp thành một chữ); `e.st` — loại gốc của đa tuyến DVDCAD tự đổi (đa tuyến 2D kiểu cũ, leader, spline, đường tròn trong khối tỉ lệ không đều — AutoCAD không đọc như Polyline). DVDCAD cũ: dùng `e.nb`, kết quả có thể khác AutoCAD.
- **Ghi** (một bước UNDO): đài cọc → cấu kiện `pile_cap`, móng đơn / móng băng → `isolated_footing` / `strip_footing` (dữ liệu bản vẽ — NOD PILECAPS / FOOTINGS khi lưu); vị trí 3D móng đơn (đường bao lớp nét khuất) / móng băng (đường trục) XDATA `POS3D` + chữ "… (vị trí 3D) ▸" như AutoCAD, bỏ vị trí đã có cùng tên, cùng chỗ (quét lại không thêm trùng). "Mở bảng quản lý móng?" → `DVDQUANLY` (bản web chưa có DVDQLMONG).
- **Khác AutoCAD đã biết** (do DVDCAD, không phải lõi): DVDCAD không đưa vào bản vẽ đối tượng trên lớp tắt / đóng băng bên trong khối và ATTDEF của định nghĩa khối; chữ `%%U` (gạch chân) mất mã; vòng hatch đã rời rạc cung (không nhận vòng tròn tô đặc là cọc).

Kiểm: `node tools/e2e/run.mjs … --f179 <thư mục F_files>` (`tools/e2e/f179.mjs`, lõi thật) — bản vẽ thật do AutoCAD lưu: `nhaxe.dwg` (móng đơn block lồng xoay — F1 ×47, F2 ×1, H 300 từ bảng thống kê móng = AutoCAD; 48 vị trí 3D; U / REDO; quét lại không trùng; lưu DWG → mở lại → `F179_dvdcad1.dwg` cho bài AutoCAD đọc lại), `nsx.dwg` (mặt bằng móng cọc, khác đã biết ở trên), ribbon. `window.__dvdrebar179F.state.quiet / place / open` trả lời sẵn các câu hỏi; `describe` ghi mô tả thực thể quét để so với `F179_<bản vẽ>_scan.txt` của bài AutoCAD.

Chưa làm (lô sau): Quét mặt bằng (DVDQUETMB), Lấy dữ liệu dầm / cột (DVDLAYDAM, DVDLAYCOT), Vị trí 3D (DVDVITRI3D) — lớp thực thể quét đã sẵn, cần chuyển bộ nhận dạng tương ứng.
## Đợt 179 N (W4 lô cuối) — mặt bằng thép / cọc: thép chờ cột, mặt bằng thép chờ vách, bố trí cọc, tọa độ cọc (03/12)

Tên lệnh, lời nhắc, từ khoá như DVD Rebar bản AutoCAD; phần tính ở lõi `Pure\Core\W179N` (RPC `Web179N.cs` / `Web179NPile.cs`) — bản AutoCAD gọi đúng các hàm đó (part "Đợt 179 N": thân cũ = thân mới, lõi trên bộ ghi = AutoCAD). Ribbon: Cấu Kiện › **Cột / Vách ▾** thêm Mặt bằng thép chờ vách / lõi (trước Tường vây); **Móng ▾** thêm Bố trí cọc, Tọa độ cọc (sau Lồng thép cọc), Thép chờ cột (cuối) — như ribbon bản AutoCAD.

| Lệnh | Việc | RPC |
|---|---|---|
| `DVDTHEPCHO` | Chọn tiết diện cột (polyline chữ nhật; khác 4 đỉnh: khung bao) → hộp **Thép chờ cột** (bảng thông số của lõi, xem trước tiết diện + chi tiết thanh) → chân thanh chi tiết → chấm thép + thanh L, tag (XDATA REBAR / TAG như AutoCAD); "Dùng DVDSOHIEU để đánh số hiệu…" + cảnh báo móng. Một U | `starterInit`, `starterPreview`, `starterDraw`, `nSheet179 { type: "starter" }` |
| `DVDMBTHEPCHO` | Tên vách / lõi (của bản vẽ) → chiều cao móng (mặc định: đài / móng đơn có vách) → điểm đặt → mặt bằng + mặt cắt đứng thép chờ; chỗ đặt theo đường vị trí 3D (vách) / gốc mặt bằng (lõi) → trục, kích thước định vị theo lưới trục; vách trên đài / móng đơn / móng bè đã thống kê thép chờ: mặt cắt đứng vẽ tham khảo (không đếm hai lần) | `wallStarterInit`, `wallStarterDraw` (số liệu như DVDVEMB + ghi chú các thanh đếm) |
| `DVDBOTRICOC` | Hộp **Bố trí cọc** (hình dạng, cỡ, hàng / cột, khoảng cách, tiền tố, số bắt đầu; xem trước) → tâm nhóm cọc → cọc, dấu tâm, tên, kích thước; số bắt đầu lần sau tự tăng | `pileLayoutPreview`, `pileLayoutDraw`, `nSheet179 { type: "pileLayout" }` |
| `DVDTOADOCOC` | Chọn cọc / `TatCa` / `VeLai` / `Excel` → (nhiều nhóm hình giống cọc: cọc mẫu) → thứ tự `Hang` / `Cot` / `XY` / `Duong` → tiền tố (`-` = không) → số bắt đầu → góc trên trái bảng / `Khong` → chữ tên cọc (XDATA PILENAME RUN / KEY / NAME) + BẢNG TỌA ĐỘ CỌC + THỐNG KÊ CỌC (XDATA PILETABLE), NOD `PILECOORDS` (một U); cọc đã đánh tên lần trước: thay tên cũ. `VeLai`: đọc lại cọc (đã dời / sửa / xoá, đài đổi), giữ tên, vẽ lại tại chỗ. Xuất Excel (.xlsx) / CSV (UTF-8 BOM) như AutoCAD | `pileScan179`, `pileName179`, `pileRedraw179`, `pileExport179` |

Nhận cọc như AutoCAD: đường tròn, polyline vuông / tròn hai cung, block gần vuông cỡ 150–3000 mm; bỏ đối tượng mang XDATA DVDRebar và đối tượng thuộc nhóm DVD*; cọc của đài DVD (đài cọc có vị trí + đường bao) nhận loại / cao độ đầu cọc từ đài; cột mũi cọc / chiều dài / cọc thử theo loại cọc (NOD `PILECAGES`). Thứ tự `Duong`: khoảng cách dọc đường chọn (line / polyline, cung chia 32 đoạn). Bản web không có UCS (tọa độ bảng theo WCS). `window.__dvdrebar179N = { state, prune, shape, input, objs }` (`state.exportAns` = 'Khong': e2e không hỏi xuất tệp). Kiểm: `node tools/e2e/run.mjs … --n179 <thư mục N_files>` (`tools/e2e/n179.mjs`): mở `N179_acad.dwg` của bài AutoCAD, so tên cọc / bảng / thép / chữ với `N179_expect.json`, U / REDO, VeLai sau MOVE, Excel, lưu `N179_dvdcad1.dwg`. Chưa có (lô sau): Thép dầm trên mặt bằng (DVDTHEPMBDAM), Dựng nhanh mặt bằng (DVDVEMB › DungNhanh) + bước dời tầng của DVDTANG.
## Đợt 179 S (W4 lô cuối) — vẽ thép theo hình / tự do, gia cường sàn (03/12)

Thép › nút lớn **Vẽ Thép ▾** đứng đầu panel (như ribbon bản AutoCAD); Cấu Kiện › Sàn ▾ thêm nhóm gia cường. Phần tính ở lõi `Pure\Core\W179S` — nhận dạng mã hình `ShapeFit179` (bản AutoCAD `ShapeFit.Identify` gọi chính hàm này, trùng từng bit thân cũ), `FreeBar179` vẽ vào bộ ghi; gia cường sàn gọi `SlabExtras` / `SlabReinforce` của lõi như bản AutoCAD, ô sàn đọc từ đường bao SLAB (`SlabRead179`). RPC `Web179S.cs` / `Web179SSlab.cs`.

| Lệnh | Việc |
|---|---|
| `DVDTHEPTUDO` | Vẽ như PLINE: điểm đầu → điểm tiếp [Cung / Dong / HoanTac] (Cung tiếp tuyến đoạn trước, Thang về đoạn thẳng), Enter → hộp "Thanh thép vẽ tự do" (xem trước, chiều dài cắt, mã hình nhận dạng; Φ, mác, loại, số lượng, khoảng rải, cấu kiện; ghi kích thước / tag) → thanh FREE mang SHAPE / SVALS, nhãn đoạn BARLBL, số hiệu, tag dọc đoạn dài nhất; khoảng rải > 0: hỏi hai điểm đường rải. |
| `DVDVETHEP` (VT) | [Hinh / Ve / Chon]: **Hinh** — hộp "Vẽ thép theo hình dạng" (lưới hình thư viện + Ln, xem trước, L cắt; Vẽ chấm thép) → điểm chèn + góc (hoặc các chấm) → thanh SHAPE + nhãn cạnh + tag dọc; **Ve** = DVDTHEPTUDO; **Chon** — Line / Polyline / Arc có sẵn thành thép (giữ đối tượng: lớp thép + XDATA), đường rải, "Tạo tag" Co → vị trí. |
| `DVDGCLOMO` | Hai góc lỗ mở → hộp "Gia cường lỗ mở" (bảng thông số lõi) → thép cạnh lỗ + xiên góc trong ô sàn chứa lỗ. ChonSan / TuDong (hàng loạt): chỉ bản AutoCAD. |
| `DVDGCGOC` / `DVDGCTUONG` | Điểm góc + điểm trong ô / hai đầu tường → hộp thông số → thép gia cường góc / dưới tường. |
| `DVDGCTUDONG` | Hộp thông số trước → chọn các ô sàn (đường bao SLAB, chọn sẵn được) → lớp trên 2 đầu nhịp, lớp dưới giữa nhịp. |
| `DVDXDSAN` | [Slab / Hole / Column / Beam / Cantilever]: **Slab** — chọn polyline kín (chọn sẵn được) → cao độ, chiều dày → lớp sàn, nhãn "S1 (h=120)" (SLABLABEL → ô), XData SLAB như bản AutoCAD (tên tự đặt / tăng dần trên xuống, trái sang phải; thép khai báo giữ nguyên); **Cantilever** Co / Khong / TuDong — cờ ô công xôn. Hole / Column / Beam (mô hình sàn): chỉ bản AutoCAD. Cấu Kiện › Sàn ▾. |
| `DVDTHEPMONG` | Chọn đường bao móng (polyline kín) → hộp "Thép lưới móng" (bảng thông số lõi) → thanh đại diện phương X / Y trong đường bao trừ lớp bảo vệ, đường rải, tag (Cấu Kiện › Móng ▾). Thân vẽ `FootingMesh.DrawCore` ở lõi — bản AutoCAD gọi cùng thân. |

Mọi lệnh một bước U. e2e: `tools/e2e/s179.mjs` (`run.mjs --s179 <thư mục S_files>` — ghi `S179_dvdcad1.dwg` cho bài AutoCAD "Đợt 179 S"); `window.__dvdrebarS179.state.auto` trả lời sẵn hộp thoại. Chưa có (còn trong DVDCHUACOWEB): sàn theo tầng / quản lý sàn / DVDXDSAN › Hole / Column / Beam / sàn dốc / nối thép sàn tự động / gia cường góc + dưới tường tự động / chuyển đổi gia cường, mạch ngừng, chuyển thép CAD, dầm cong, cấu kiện bất kỳ.
## Đợt 179 B (W4 lô cuối) — xuất bản / hệ thống còn lại: sửa đổi, mã QR, bê tông, so sánh bảng, lớp (03/12)
Ribbon › Xuất Bản › **Thống Kê ▾** thêm Bê tông, cốp pha · So sánh thống kê; **Dàn Trang ▾** thêm Sửa đổi bản vẽ · Mã QR bản vẽ; Hệ Thống › **Cài Đặt ▾** thêm Sao chép layer · Đổi chuẩn lớp (như ribbon bản AutoCAD). Phần tính ở lõi (`Pure\Core\W179B` — cùng hàm bản AutoCAD gọi; RPC `Web179B.cs`).

| Lệnh | Việc |
|---|---|
| `DVDMAQR` | Mã QR trên khung tên / cạnh bảng thống kê theo mẫu đường dẫn của Cài đặt (`{SOBV}`, `{TENBV}`, `{LANSUA}`, `{TEP}`, `{BANG}`; mẫu trống: hỏi và lưu vào Cài đặt web) — TatCa / Mau / Xoa. Ô mã, chỗ đặt (bên trái khung tên ngang, góc dưới phải ô ghi chú khung dải đứng, theo tỉ lệ / góc khung) tính ở lõi (`qrCode179`). Mã là khối `DVDR_QR_…` một hatch đặc, XDATA `DVDRebar` [TYPE QR127, OWNER (1005, khi khung đã có handle), TEXT, VER, MASK, LOOPS] như AutoCAD; chạy lại: thay tại chỗ (giữ chỗ / tỉ lệ / lớp của mã cũ). |
| `DVDSUADOI` | TrangThai (DangLam / DaKiem / DaDuyet / PhatHanh) · LichSu (hộp: trạng thái từng tờ, sửa lần sửa / nội dung, thêm ghi chú) · BangSuaDoi (khối `DVDR_SUADOI_…` bảng THEO DÕI SỬA ĐỔI, XDATA REVTABLE + SHEET; vẽ lại khi trạng thái / lịch sử đổi) · DanhSach (bảng DANH SÁCH THÉP THAY ĐỔI hoặc .xlsx từ các lần 'Sửa đổi' của tờ) · XoaMay (đám mây XDATA REVCLOUD). Dữ liệu như AutoCAD: NOD `DVDRebar` › `SHEETREV127` (mục lục) + NOD `DVDRebar_REV127` › tờ › dòng (XML từng dòng). Khoá tờ / bảng / mã = handle của khung trong tệp; vật chưa có handle mang khoá tạm `~<mã khối>` — lưu DXF / DWG đổi sang handle mới (móc `beforeSaveNod`). |
| `DVDTKBETONG` | Bảng KHỐI LƯỢNG BÊ TÔNG, CỐP PHA theo cấu kiện (lõi `concrete179`: mô hình 3D lõi + ConcreteNet / Formwork như Trung tâm cấu kiện, × ô "Số cấu kiện") — xem trước → góc trên trái. |
| `DVDSOSANHTK` | Bảng cũ → bảng mới, hoặc Enter = so với thép hiện tại (xem trước DVDLINKTK), TatCa = mọi bảng có liên kết; hộp kết quả (dòng thêm / bỏ / đổi, chênh kg) + Xuất Excel / CSV (`compare179` — ScheduleDiff của lõi, tệp như bản AutoCAD). |
| `DVDDOICHUANLOP` | Đổi lớp DVD Rebar của bản vẽ về chuẩn DVD / TiengAnh / KhongDau / CaiDat (kế hoạch ở lõi `layerStd179` = `Company130Layers.Plan`, hỏi Co / Khong cho lớp không phải của Cài đặt) → đổi tên lớp / dời đối tượng; tùy chọn đổi tên lớp trong Cài đặt web. |
| `DVDCOPYLAYER` | Chọn tệp DWG / DWT / DXF → chọn lớp → GhiDe / BoQua: thêm lớp (màu, kiểu nét, nét in) vào bản vẽ (lệnh thuần CAD — bảng lớp đọc bằng DVDCAD). |

Chưa có: DVDSOSANHTK › LuuBan (bảng lưu) và dấu sửa đổi (tam giác) trên bảng; đám mây sửa đổi tự vẽ khi vẽ lại cấu kiện trên tờ đã phát hành (bản AutoCAD); chuẩn lớp công ty (CongTy); DVDDOICHUANLOP chưa dời đối tượng trong định nghĩa khối, nhiều bước U. e2e: `tools/e2e/b179.mjs` (`run.mjs --b179 <thư mục B_files>`).
