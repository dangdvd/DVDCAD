# Add-in DVD Rebar (cầu nối)

`addins/dvdrebar.js` đưa **DVD Rebar** (vẽ thép dầm, cột, móng, vách, cầu thang…) vào DVDCAD thành lệnh thật: hộp thoại thông số của DVDCAD, chọn điểm trên bản vẽ, hình vẽ thẳng vào bản vẽ thành khối, dữ liệu cấu kiện lưu trong bản vẽ và sửa lại được. Add-in chỉ là cầu nối + giao diện DVDCAD: không chứa mã của DVD Rebar. Phần tính / vẽ thép là **lõi DVD Rebar bản web** chạy ngầm trong một khung (iframe) ẩn, trả lời từng yêu cầu qua `postMessage`.

## Cài

APPLOAD › **Add-in mẫu…** (hoặc lệnh `ADDINS`) › *DVD Rebar — chèn hình thép* › **Cài**. Hoặc APPLOAD › Load file… chọn `addins/dvdrebar.js`. Ribbon có thẻ **DVD Rebar** (Vẽ thép / Sửa — có **Nạp bản vẽ** / Thống kê / Bản web).

## Lệnh

| Lệnh | Việc |
|---|---|
| `DVDVEDAM` (`DVDDAM`) · `DVDVECOT` (`DVDCOT`) · `DVDVEMONGCOC` (`DVDMONGCOC`) | Hộp thoại thông số (mặc định của DVD Rebar, tên chưa trùng: D1, C1, M1…) → **Vẽ…** → điểm chèn (kéo thấy hình, điểm chèn = góc trái dưới khung bao) → khối `DVDR_<loại>_<tên>`. Một lần `U` gỡ hết |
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

Mặc định `http://localhost:5288/?nhung=dvdcad` (chạy DVD Rebar web trên máy). Đổi bằng nút ⚙ trên bảng hoặc `DVDREBAR` › Địa chỉ. Lõi chạy ngầm dùng cùng địa chỉ với `?nhung=api`.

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
