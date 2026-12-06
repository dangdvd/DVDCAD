# Viết add-in cho DVDCAD

DVDCAD nạp được 2 loại add-in bằng lệnh `APPLOAD` (ribbon › thẻ **Add-ins** › Load Application):

| Loại | Đuôi file | Dùng khi |
|---|---|---|
| AutoLISP | `.lsp` | Đã có sẵn lisp dùng cho AutoCAD, cần chạy lại trên DVDCAD |
| JavaScript | `.js` | Viết mới, cần giao diện, tải file, tính toán nhiều |

Bộ tiện ích nhiều tệp (`.lsp` + `.dcl` + `.lin` / `.pat`…, kiểu bộ LISP cho kết cấu, kiến trúc, dự toán): APPLOAD › **Nạp cả thư mục…** hoặc chọn gói **.zip**. Mọi tệp được chép vào **thư mục hỗ trợ** (như Support File Search Path của AutoCAD), rồi chọn tệp `.lsp` nào nạp ngay và tự nạp khi mở DVDCAD.

Không chạy được: `.fas` / `.vlx` (LISP đã biên dịch và mã hoá), `.dll` / `.arx` / `.dbx` (add-in .NET / ObjectARX), `.dvb` (VBA). Đây là mã chỉ chạy bên trong AutoCAD. Muốn dùng thì xin tác giả bản mã nguồn `.lsp`, hoặc chuyển phần xử lý sang `.js`.

> ⚠ Add-in chạy với toàn quyền trong DVDCAD (sửa / xoá bản vẽ, gửi dữ liệu ra mạng). Chỉ nạp file từ nguồn tin cậy.

Startup Suite: đánh dấu **Khởi động** trong APPLOAD thì add-in tự nạp mỗi khi mở DVDCAD. Add-in được lưu trên máy (trong trình duyệt), không đi kèm bản vẽ.

---

## 1. AutoLISP

- `(defun c:TEN () ...)` tạo lệnh `TEN`, gõ ở dòng lệnh như lệnh thường.
- Gõ thẳng biểu thức ở dòng lệnh: `(+ 1 2)`, `(setq r 5)`. Khi lệnh đang hỏi, gõ `!r` để dùng giá trị biến `r`.
- Bảng gõ thử: lệnh `VLISP` (Ctrl+Enter = chạy, có nút Lưu thành add-in).
- `(load "ten")` nạp `ten.lsp` trong APPLOAD hoặc thư mục hỗ trợ. `(autoload "ten" '("LENH1" "LENH2"))` nạp tệp khi gõ lệnh lần đầu.
- `acad.lsp`, `acaddoc.lsp`, `*.mnl` trong thư mục hỗ trợ tự chạy khi mở DVDCAD, rồi tới Startup Suite, cuối cùng là `S::STARTUP` (thứ tự như AutoCAD).
- Tệp `.lsp` soạn trên Windows (bảng mã ANSI tiếng Việt Windows-1258) được đọc đúng dấu; tệp UTF-8 cũng được.

Hàm có sẵn:

| Nhóm | Hàm |
|---|---|
| Điều khiển | `defun` `lambda` `setq` `set` `if` `cond` `while` `repeat` `foreach` `progn` `and` `or` `not` `null` `quote` `function` `eval` `apply` `mapcar` `vl-catch-all-apply` `exit` `*error*` |
| Số | `+ - * /` (`/` của 2 số nguyên là chia nguyên, như AutoLISP) `rem 1+ 1- abs min max sqrt sin cos atan exp log expt fix float gcd logand logior lsh ~ zerop minusp numberp` `pi` |
| So sánh | `= /= < > <= >= eq equal` |
| Danh sách | `list cons car cdr cadr caddr …(đến 4 cấp) nth last length append reverse assoc member subst` `vl-position vl-remove vl-sort vl-remove-if vl-remove-if-not vl-some vl-every vl-member-if acad_strlsort` |
| Chuỗi | `strcat strlen substr strcase itoa atoi atof rtos distof angtos angtof chr ascii wcmatch read` `vl-string-search vl-string-subst vl-string-trim vl-string->list vl-list->string vl-princ-to-string` |
| Hình học | `polar distance angle inters` |
| Nhập liệu | `getpoint getcorner getdist getangle getorient getreal getint getstring getkword initget entsel nentsel` |
| Đối tượng | `entget entmod entmake entdel entlast entnext handent` `ssget` (chọn tay, `"X"`, `"W"`, `"C"`, `"L"`, `"I"` + bộ lọc mã 0 / 8 / 62 / 2 / 1, ký tự đại diện `* ? ,`) `sslength ssname ssadd ssdel ssmemb sssetfirst tblsearch` (LAYER, BLOCK) |
| Lệnh | `(command "LINE" p1 p2 "")`, `vl-cmdf`, `pause` (chờ người dùng), truyền điểm, số, chuỗi, tên đối tượng, tập chọn |
| Hệ thống | `getvar setvar` (CLAYER, OSMODE, ORTHOMODE, TEXTSIZE, CECOLOR… như lệnh SETVAR) `princ prin1 print prompt terpri alert getenv setenv vl-load-com type boundp` |

Mã DXF trong `entget` / `entmod` / `entmake`:
- `-1` tên, `0` loại, `8` lớp, `62` màu (256 = ByLayer), `6` kiểu nét.
- LINE `10 11`, CIRCLE `10 40`, ARC `10 40 50 51` (radian), POINT `10`.
- TEXT / MTEXT `10 11 40 1 50 7 72 73`.
- LWPOLYLINE `90 70 10 42 40 41 43`.
- INSERT `2 10 41 50 8 66`: `entmake` chèn khối có trong bản vẽ hoặc thư viện khối (kèm `ATTRIB` … `SEQEND`); `entmod` đổi được lớp / màu. `entmakex` trả về tên đối tượng mới.
- HATCH `2 41 52 91 92 72 10 11`, DIMENSION `10 13 14 70`, BLOCK `2 10` … ENDBLK, ATTDEF `1 2 3 10 40`. Nhóm `-3` (XDATA) đọc / ghi được.
- DIMENSION `1 42 13 14` (chỉ đọc).

### Tệp, thư mục hỗ trợ

| Nhóm | Hàm |
|---|---|
| Tìm / nạp | `findfile findtrustedfile load autoload getfiled` (chọn tệp trên máy, chép vào thư mục hỗ trợ) |
| Đọc / ghi | `open close read-line read-char peek-char write-line write-char` `princ prin1 print` có đối số tệp |
| Quản lý | `vl-file-size vl-file-delete vl-file-rename vl-file-copy vl-file-directory-p vl-file-systime vl-directory-files vl-mkdir` `vl-filename-base vl-filename-directory vl-filename-extension vl-filename-mktemp` |

Tệp do LISP ghi (`open … "w"`) nằm trong thư mục hỗ trợ của DVDCAD (lệnh `SUPPORTFILES` để xem / xoá), không ghi thẳng ra ổ đĩa.

### Hộp thoại DCL

`load_dialog unload_dialog new_dialog start_dialog done_dialog term_dialog action_tile set_tile get_tile get_attr mode_tile client_data_tile start_list add_list end_list dimx_tile dimy_tile start_image fill_image vector_image end_image`, biến `$key $value $reason $data $x $y`.

- Tệp `.dcl` đọc được: định nghĩa `name : dialog { … }`, kế thừa (`: my_button { … }`), tham chiếu tile có tên (`ok_cancel;`), `@include`.
- Tile: `row column boxed_row boxed_column radio_row radio_column boxed_radio_row boxed_radio_column text text_part paragraph concatenation spacer spacer_0 spacer_1 edit_box button toggle radio_button list_box popup_list slider image image_button errtile ok_only ok_cancel ok_cancel_help ok_cancel_help_info`.
- Thuộc tính: `label key value width height fixed_width edit_width alignment is_enabled is_default is_cancel action list multiple_select mnemonic color aspect_ratio min_value max_value small_increment`.
- Enter = nút `is_default`, Esc = nút `is_cancel`. Nhấp đúp `list_box` cho `$reason` 4.
- Chưa có: `slide_image` (ảnh .sld trong hộp thoại), `text_image`.

### ActiveX (vla- / vlax-)

`(vl-load-com)` rồi dùng như trong AutoCAD:

```lisp
(setq doc (vla-get-ActiveDocument (vlax-get-acad-object))
      ms  (vla-get-ModelSpace doc))
(setq ln (vla-AddLine ms (vlax-3d-point 0 0 0) (vlax-3d-point 3000 0 0)))
(vla-put-Layer ln "TRUC")
(princ (vla-get-Length ln))
(vlax-for l (vla-get-Layers doc) (princ (strcat "\n" (vla-get-Name l))))
```

- Đối tượng: `Application` › `ActiveDocument` › `ModelSpace` / `PaperSpace` / `Utility` / `Layers` / `Blocks` / `TextStyles` / `Linetypes` / `Layouts` / `Documents`.
- Thuộc tính (`vla-get-X` / `vla-put-X`, `vlax-get-property`, `vlax-get`, `getpropertyvalue`): `Layer Color Linetype LinetypeScale Lineweight EntityTransparency Visible Handle ObjectName ObjectID OwnerID StartPoint EndPoint Center Radius Diameter Circumference StartAngle EndAngle TotalAngle ArcLength Length Area Closed Coordinates ConstantWidth Elevation Normal Thickness TextString Height Rotation InsertionPoint TextAlignmentPoint StyleName Name EffectiveName XScaleFactor YScaleFactor ZScaleFactor HasAttributes Measurement PatternName`, lớp: `Name Color LayerOn Freeze Lock Linetype Lineweight`, tài liệu: `ActiveLayer Name FullName Path`.
- Phương thức (`vla-X`, `vlax-invoke-method`, `vlax-invoke`): `AddLine AddCircle AddArc AddPoint AddLightWeightPolyline AddPolyline AddText AddMText AddEllipse AddBlockReference Add` (lớp, khối…) `Item Delete Move Copy Rotate ScaleEntity Mirror Offset Explode GetBoundingBox IntersectWith GetBulge SetBulge GetWidth SetWidth AddVertex` `Utility: GetPoint GetEntity GetString GetReal GetInteger GetDistance GetAngle PolarPoint Prompt AngleToReal DistanceToReal RealToString` `SendCommand GetVariable SetVariable StartUndoMark EndUndoMark Regen`.
- Thuộc tính đúng / sai (`Closed LayerOn Freeze Lock Visible HasAttributes`…) trả `:vlax-true` / `:vlax-false` như AutoCAD; `vla-put-…` nhận `:vlax-true`, `:vlax-false`, `T`, `nil`, `-1`, `0`.
- Kiểu dữ liệu: `vlax-3d-point vlax-make-safearray vlax-make-variant vlax-safearray-fill vlax-safearray->list vlax-variant-value vlax-variant-type vlax-variant-change-type vlax-safearray-get-element/put-element/get-l-bound/get-u-bound/get-dim`, `vlax-ename->vla-object vlax-vla-object->ename vlax-property-available-p vlax-method-applicable-p vlax-erased-p vlax-release-object vlax-dump-object`, `vlax-ldata-put/get/delete`.
- Đường cong (`vlax-curve-`), nhận cả tên đối tượng lẫn VLA-object: `getStartParam getEndParam getStartPoint getEndPoint getDistAtParam getParamAtDist getPointAtParam getPointAtDist getDistAtPoint getParamAtPoint getClosestPointTo getClosestPointToProjection getFirstDeriv getSecondDeriv getArea isClosed isPeriodic isPlanar`. Tham số như AutoCAD: đoạn thẳng = khoảng cách, cung / tròn / elip = góc (radian), đa tuyến = chỉ số đỉnh (1,5 = giữa đoạn thứ 2, tính cả đoạn cung).

### Hàm khác

`grread` (phím, di chuột, bấm chuột) `grdraw grvecs grclear grtext redraw` `tblnext tblobjname regapp xdroom xdsize namedobjdict dictsearch dictnext dictadd dictremove dictrename` `osnap trans textbox ssnamex ssgetfirst layoutlist cvunit ver getcfg setcfg vl-registry-read vl-registry-write vl-registry-delete vl-registry-descendents` `vl-string-position vl-string-translate vl-string-elt vl-string-mismatch vl-symbol-value vl-symbolp vl-list* vl-bb-ref vl-bb-set vl-doc-ref vl-doc-set vl-propagate vl-exit-with-value vl-exit-with-error` `acad_colordlg acad_truecolordlg` `acet-error-init acet-error-restore acet-sysvar-set acet-sysvar-restore acet-ui-progress acet-str-replace acet-geom-midpoint acet-list-remove-duplicates` (vài hàm Express Tools hay dùng) `snvalid menucmd setview startapp help`.

### Tương thích với tiện ích viết cho AutoCAD (v6f)

- **`(command …)`**:
  - Tuỳ chọn viết kiểu quốc tế `"_W"`, `"_J"`, `"_E"`, `"_END"`… và tên tuỳ chọn tiếng Anh đầy đủ (`"_Width"`, `"_Justify"`) đều được hiểu.
  - Lệnh có hộp thoại chạy bản dòng lệnh như AutoCAD: `HATCH` (tên mẫu, tỉ lệ, góc, chọn đối tượng), `-HATCH`, `-INSERT` (`"_S"`, `"_R"`, `"*TÊN"`), `-ARRAY` (mảng cổ điển), `-ATTDEF` / `ATTDEF`, `-TABLE` / `TABLE`, `-WBLOCK`, `LEADER` / `QLEADER` / `MLEADER` (chữ nhập từng dòng), `TEXT` (một dòng rồi kết thúc), `MTEXT` (các dòng, `""` = xong), `CHANGE` (điểm thay đổi / `"_P"` thuộc tính), `POINT` (một điểm), `BREAK` (tên đối tượng + `"_F"`).
  - Chọn bằng tên đối tượng / tập chọn rồi `""` kết thúc chọn như AutoCAD.
- **Biến hệ thống** (`getvar` / `setvar`): đủ các biến tiện ích hay đọc, đúng kiểu dữ liệu:
  - `DIMSCALE DIMTXT DIMASZ DIMSTYLE DIMDEC DIMLFAC CANNOSCALE CANNOSCALEVALUE`;
  - `CDATE DATE TDCREATE TDUPDATE MILLISECS CTAB DWGTITLED`;
  - `ATTREQ ATTDIA FILEDIA CMDDIA EXPERT PICKADD PLINEWID LUPREC AUNITS AUPREC`;
  - `USERI1…5 USERR1…5 USERS1…5`;
  - biến điểm trả danh sách: `EXTMIN EXTMAX LIMMIN LIMMAX INSBASE VIEWCTR UCSORG UCSXDIR UCSYDIR VIEWDIR SCREENSIZE VSMIN VSMAX`;
  - `ACADVER` = `"25.0s (DVDCAD)"`, `PRODUCT` = `"DVDCAD"`, `LOCALE`, `SYSCODEPAGE`, `ACADPREFIX`, `TEMPPREFIX`…
- **XDATA**:
  - `(regapp "APP")`, `(entget e '("APP"))` có nhóm `-3`, `(entmod …)` / `(entmake …)` ghi `-3`; `vla-SetXData` / `vla-GetXData`.
  - Lưu ra DXF đúng chuẩn AutoCAD (1001 / 1000 / 1040 / 1070 / 1010…) và DWG (EED). Mở lại bằng DVDCAD còn nguyên.
  - XDATA của ứng dụng khác đọc được cả từ **DWG do AutoCAD lưu** (EED đọc thẳng qua LibreDWG) lẫn DXF. Khối chèn (INSERT) và kích thước: DVDCAD tách khối thành các đối tượng thành phần (cùng `e.grp`), XDATA của khối nằm ở `e.bxd` trên mọi thành phần và được ghi lại vào INSERT / DIMENSION khi lưu.
  - JavaScript: `DVDCAD.xdata(e)` → `[[ "APP", [[mã, giá trị]…] ]…]` (XDATA riêng của đối tượng `e.xd`, không có thì của khối chèn `e.bxd`); `DVDCAD.xdata(e, "APP")` → danh sách mục của một ứng dụng hoặc `null`. Điểm 1010–1013 là `[mã, [x, y, z]]`, handle 1005 là chuỗi hex.
  - **Từ điển gốc (NOD) / XRECORD của ứng dụng khác** (vd dữ liệu cấu kiện DVD Rebar bản AutoCAD ở NOD → `DVDRebar`): giữ thô khi mở DWG / DXF, ghi lại nguyên khi lưu DXF / DWG (chuỗi giữ đúng từng ký tự, cả xuống dòng). Không gồm mục của AutoCAD (`ACAD_…`, `AcDb…`) và `DVDCAD_DATA`.
    - `DVDCAD.namedObjects()` → mọi mục giữ được: nút XRECORD `{ name, type: "XRECORD", flag, items: [[mã, giá trị]…] }` (điểm tách 10 / 20 / 30 như DXF) hoặc nút DICTIONARY `{ name, type: "DICTIONARY", hard, clone, entries: [nút…] }`.
    - `DVDCAD.dictionary("TÊN")` → các nút con của mục NOD tên đó (mục là XRECORD: mảng một nút), không có → `null`. Ví dụ dữ liệu dầm DVD Rebar: `DVDCAD.dictionary("DVDRebar").find(n => n.name === "BEAMS").items.filter(i => i[0] === 1).map(i => i[1]).join("")` → XML `BeamList`.
    - `DVDCAD.setDictionary("TÊN", nút | [nút…] | null)` thay / thêm / bỏ một mục NOD (mảng = DICTIONARY chứa các nút); lưu bản vẽ thì ghi ra tệp. Trả về bản sao — sửa kết quả của `dictionary()` không đổi bản vẽ.
    - Cũng có trên `DVDCAD.engine` (`dictionary`, `nodEntries`, `setDictionary`, `xdataOf`).
  - **Nhóm (GROUP)** (v6p): đọc mọi nhóm khi mở DWG / DXF (của AutoCAD hay DVDCAD) và **ghi lại khi lưu** DXF / DWG (tên, mô tả, không tên `*A…`, chọn được, thành viên, XDATA của nhóm). Thực thể thuộc nhóm mang `e.agrp = [tên nhóm]` (thành phần khối chèn / kích thước: nhóm của khối ngoài cùng). `DVDCAD.groups()` → `[{ name, handle, desc, handles, xd, sel, anon, count }]`; tạo / bỏ nhóm bằng `DVDCAD.group` (mục 2 › Sự kiện, XDATA, nhóm, khối lồng).
  - XDATA ứng dụng `DVDCAD` do **DVD Rebar bản cũ** ghi (bản vẽ trước 03/11/2026, trùng tên ứng dụng riêng của DVDCAD; dạng cặp khóa–giá trị, cặp đầu `1000 "TYPE"`): giữ ở `e.xd` / `e.bxd` như XDATA ứng dụng khác và ghi lại khi lưu, trừ đối tượng mà DVDCAD cần ghi dữ liệu riêng `DVDCAD` của nó. `DVDCAD.xdata(e, app)` tìm cả trong `e.xd` lẫn `e.bxd`.
- **`ssget`**:
  - Bộ lọc logic `(-4 . "<OR")` … `(-4 . "OR>")`, `<AND`, `<NOT`, `<XOR`; so sánh `(-4 . ">")` `"<"` `">="` `"<="` `"!="` `"*"` cho số, chuỗi, điểm.
  - Lọc theo XDATA `(-3 ("APP"))`.
  - `"_WP"` / `"_CP"` / `"_F"` với danh sách điểm; `":L"` bỏ đối tượng trên lớp khoá.
- **`entmake`**:
  - `HATCH` (biên đường thẳng / đa tuyến), `DIMENSION` (thẳng, thẳng hàng);
  - định nghĩa khối `BLOCK` … `ATTDEF` … `ENDBLK`;
  - `INSERT` có `(66 . 1)` rồi `ATTRIB` … `SEQEND` (gán giá trị thuộc tính).
- **ActiveX bổ sung**:
  - hằng số `vlax-vbInteger` / `vlax-vbDouble` / `vlax-vbString` / `vlax-vbObject` / `vlax-vbVariant`…, `acRed`…`acByLayer`, `acSelectionSetAll`…, `acHatchPatternTypePreDefined`, `acAlignment…`, `acLnWt…`;
  - `InsertBlock`, `GetAttributes` / `GetConstantAttributes` (thuộc tính: `TagString`, `TextString` đọc / ghi), `GetDynamicBlockProperties` (trạng thái hiển thị), `EffectiveName`, `Explode`;
  - `AddHatch` + `AppendOuterLoop` / `AppendInnerLoop` / `Evaluate`, `PatternScale` / `PatternAngle`;
  - `AddDimAligned`, `AddDimRotated`, `AddTable` (+ `SetText` / `GetText`, `Rows`, `Columns`), `AddSpline`, `AddMLeader`, `AddRegion`, `AddXline`, `AddSolid`;
  - `SelectionSets`: `Add`, `Item`, `Select` (có bộ lọc), `SelectOnScreen`, `SelectByPolygon`, `AddItems`, `Erase`, `Delete`, `vlax-for`; `ActiveSelectionSet`;
  - `TrueColor` (`SetRGB`, `ColorIndex`, `Red/Green/Blue`), `Preferences.Files.SupportPath`, `TextStyles` (`FontFile`, `Height`), `Layouts` (`Block`), `ZoomExtents` / `ZoomWindow`.
- **Hàm thêm**: `vl-sort-i vl-member-if-not cddddr nentselp initdia acad_helpdlg vlax-tmatrix vlax-map-collection vlax-add-cmd layerstate-getnames / save / restore / delete / has / rename / getlayers`.

### Reactor, COM, DOSLib, gói ứng dụng (v6g)

- **Reactor** (`vlr-…`) phát sinh sự kiện thật:
  - `vlr-command-reactor` / `vlr-editor-reactor`: `:vlr-commandWillStart`, `:vlr-commandEnded`, `:vlr-commandCancelled`, `:vlr-commandFailed`, `:vlr-beginSave`, `:vlr-saveComplete`;
  - `vlr-acdb-reactor`: `:vlr-objectAppended`, `:vlr-objectModified`, `:vlr-objectErased`;
  - `vlr-object-reactor` (đối tượng sở hữu): `:vlr-modified`, `:vlr-erased`;
  - `vlr-sysvar-reactor`: `:vlr-sysVarWillChange`, `:vlr-sysVarChanged`;
  - `vlr-mouse-reactor`: `:vlr-beginDoubleClick`, `:vlr-beginRightClick`;
  - `vlr-lisp-reactor`: `:vlr-lispWillStart`, `:vlr-lispEnded`, `:vlr-lispCancelled`.
  - Quản lý: `vlr-add`, `vlr-remove`, `vlr-remove-all`, `vlr-added-p`, `vlr-reactors`, `vlr-reactions`, `vlr-reaction-set`, `vlr-data`, `vlr-data-set`, `vlr-owners`, `vlr-owner-add`, `vlr-owner-remove`, `vlr-type`, `vlr-types`, `vlr-pers`, `vlr-current-reaction-name`.
  - Từ khoá `:vlr-…`, `:vlax-true`… tự trả về chính nó như AutoLISP.
- **COM** (`vlax-create-object` / `vlax-get-or-create-object` / `vlax-get-object`, gọi bằng `vlax-get-property`, `vlax-put-property`, `vlax-invoke-method`, `vlax-invoke`, `vlax-get`, `vlax-put`):
  - `Excel.Application`: `Workbooks.Add` / `Open` (.csv), `Worksheets` / `Sheets` (`Add`, `Item`), `ActiveSheet`, `Cells.Item(r, c)`, `Range("A1")` / `Range("A1:C3")`, `Value` / `Value2` / `Formula` / `Text`, `Offset`, `Resize`, `UsedRange`, `ColumnWidth`, `SaveAs` / `Save` → ghi **tệp .xlsx thật** (hoặc .csv), `Visible = True` → giao tệp .xlsx để mở bằng Excel, `Quit`.
  - `Scripting.FileSystemObject` (tệp trong thư mục hỗ trợ): `CreateTextFile`, `OpenTextFile`, `WriteLine`, `ReadLine`, `ReadAll`, `AtEndOfStream`, `FileExists`, `GetFile`, `DeleteFile`, `CopyFile`, `GetBaseName`, `GetExtensionName`, `BuildPath`…
  - `Scripting.Dictionary` (`Add`, `Item`, `Exists`, `Keys`, `Items`, `Count`, `Remove`), `WScript.Shell` (`ExpandEnvironmentStrings`, `RegRead` / `RegWrite`, `Popup`, `SpecialFolders`, `Run` mở đường link), `Shell.Application`.
  - `vlax-import-type-library` với `:methods-prefix` / `:properties-prefix` (vd `msxl-`) → `msxl-get-Cells`, `msxl-put-Value`, `msxl-Add`…
- **DOSLib** (hay dùng): `dos_msgbox`, `dos_getstring`, `dos_getint`, `dos_getreal`, `dos_listbox`, `dos_multilist`, `dos_checklist`, `dos_getdir`, `dos_getfiled`, `dos_filep`, `dos_dir`, `dos_delete`, `dos_copy`, `dos_strtokens`, `dos_strreplace`, `dos_strtrim`, `dos_strcase`, `dos_proper`, `dos_strleft` / `right` / `mid`, `dos_sortlist`, `dos_clipboard`, `dos_version`, `dos_username`, `dos_computer`…
- **Gói ứng dụng `.bundle`** (cách cài của Autodesk App Store, `ApplicationPlugins`): APPLOAD › Nạp cả thư mục… chọn thư mục `.bundle` (hoặc gói .zip). DVDCAD đọc `PackageContents.xml`:
  - `.lsp` `LoadOnAutoCADStartup` → nạp và tự nạp khi mở; `LoadOnCommandInvocation` + `Commands` → `autoload`;
  - `.cuix` / `.cui` → nạp menu / ribbon (kèm `.mnl` cùng tên);
  - `.dll` / `.arx` / `.fas` → bỏ qua, các lệnh của chúng báo rõ "chỉ chạy trong AutoCAD".
  - Lệnh `APPAUTOLOADER` liệt kê gói đã cài; OPTIONS › Tệp cũng hiện.
- **Menu**: `MENULOAD` nạp `.cuix` / `.cui` hoặc menu cũ `.mnu` / `.mns` (POP, menu con `->` / `<-`, macro `^C^C…`); tệp `.mnl` cùng tên tự nạp như AutoCAD. Bộ tiện ích nạp bằng thư mục / zip có menu thì menu cũng được nạp.
- **OPTIONS › Tệp**: đường dẫn tìm tệp hỗ trợ (thư mục hỗ trợ), vị trí tin cậy (`TRUSTEDPATHS`), ứng dụng đã cài. `SECURITYOPTIONS` mở tab này.
- `NETLOAD`, `ARX`, `VBALOAD` / `VBARUN` / `VBAMAN` / `VBAIDE`: có lệnh, giải thích vì sao .dll / .arx / .dvb không chạy và cách thay thế.

### Thư viện Express Tools `acet-*` (v6h)

Tiện ích viết cho AutoCAD hay gọi các hàm `acet-*` của Express Tools. DVDCAD có sẵn 116 hàm, gọi giống AutoCAD:

`acet-angle-equal acet-blink-and-show-object acet-block-make-anon acet-block-purge acet-calc-round acet-calc-tan acet-cmd-exit acet-dict-ensure-exists acet-dict-name-list acet-dxf acet-ent-geomextents acet-error-init acet-error-restore acet-expresstools-version acet-file-backup acet-file-backup-delete acet-file-find acet-file-find-on-path acet-file-readdir acet-file-writedialog acet-filename-directory acet-filename-ext-remove acet-filename-extension acet-filename-path-remove acet-filename-valid acet-geom-arc-3p-d-angle acet-geom-cross-product acet-geom-dot-product acet-geom-is-arc acet-geom-list-extents acet-geom-midpoint acet-geom-object-end-points acet-geom-pixel-unit acet-geom-point-inside acet-geom-ss-extents acet-geom-textbox acet-geom-unit-vector acet-geom-vector-add acet-geom-vector-scale acet-geom-vector-subtract acet-geom-vertex-list acet-geom-z-axis acet-getvar acet-insert-attrib-get acet-insert-attrib-set acet-layer-locked acet-layer-unlock-all acet-layerp-mark acet-layerp-mode acet-list-assoc-append acet-list-assoc-put acet-list-assoc-remove acet-list-group-by-assoc acet-list-insert-nth acet-list-is-dotted-pair acet-list-isort acet-list-m-assoc acet-list-put-nth acet-list-remove-duplicates acet-list-remove-nth acet-list-split acet-list-to-ss acet-list-to-str acet-pline-is-2d acet-pline-make acet-reg-get acet-reg-put acet-setvar acet-ss-clear-prev acet-ss-drag-move acet-ss-drag-rotate acet-ss-drag-scale acet-ss-flt-cspace acet-ss-intersection acet-ss-new acet-ss-redraw acet-ss-remove-dups acet-ss-ssget-filter acet-ss-subtract acet-ss-to-list acet-ss-union acet-ss-visible acet-ss-zoom-extents acet-str-equal acet-str-esc-wildcards acet-str-find acet-str-format acet-str-is-printable acet-str-lr-trim acet-str-m-find acet-str-paren-pair acet-str-replace acet-str-space-trim acet-str-to-list acet-sys-beep acet-sys-command-mode acet-sys-control-down acet-sys-shift-down acet-sys-sleep acet-sysvar-restore acet-sysvar-set acet-tbl-name-list acet-ui-entsel acet-ui-fence-select acet-ui-getfile acet-ui-message acet-ui-pickdir acet-ui-polygon-select acet-ui-single-select acet-ui-status acet-ui-txted acet-undo-back acet-undo-begin acet-undo-end acet-undo-mark acet-var-getvar`

- `acet-error-init` nhận `(list (list "BIẾN" giá-trị …) cờ)`; `acet-error-restore` trả lại các biến đã đổi. `acet-sysvar-set` / `acet-sysvar-restore` làm tương tự.
- `acet-ui-*` mở hộp thoại của DVDCAD. `acet-reg-get` / `acet-reg-put` lưu trong máy (trình duyệt), không phải registry Windows.
- `acet-ss-drag-move` / `-rotate` / `-scale` hỏi điểm như lệnh MOVE / ROTATE / SCALE rồi trả về điểm hoặc góc / hệ số.

Chưa làm được như AutoCAD:
- `trans` trả nguyên điểm (DVDCAD vẽ trên một hệ toạ độ WCS); `osnap` trả nguyên điểm.
- OpenDCL (`dcl_…`) chưa có. COM khác ngoài các lớp kể trên (Word, Access, ADODB…) chưa có. Excel làm lại không tính công thức (ghi công thức vào tệp, Excel tính khi mở).
- XDATA của khối chèn (INSERT) đọc từ tệp: giữ ở `e.bxd` và ghi lại khi lưu (khối lồng bên trong khối chỉ giữ XDATA của khối ngoài cùng). DVDCAD đánh lại handle khi lưu: XDATA **1005** trỏ một đối tượng của bản vẽ được đổi theo handle mới (như AutoCAD); handle trong XRECORD (330, 340…) giữ nguyên chữ. Từ điển mở rộng của từng đối tượng chưa giữ. `(namedobjdict)` / `dictsearch` trong AutoLISP chưa đọc các mục NOD này.
- Registry, `getcfg` lưu trong máy (trình duyệt), không phải registry Windows.

Ví dụ:

```lisp
(defun c:VUONG (/ p a)
  (setq p (getpoint "\nTâm hình vuông: "))
  (setq a (getdist p "\nCạnh: "))
  (command "RECTANG"
           (list (- (car p) (/ a 2)) (- (cadr p) (/ a 2)))
           (list (+ (car p) (/ a 2)) (+ (cadr p) (/ a 2))))
  (princ))
```

Add-in mẫu: `addins/lisp-tien-ich.lsp` (STT, TL, DTL, KHUNGTEN). Cài trong APPLOAD › Add-in mẫu.

---

## 2. JavaScript

File `.js` được chạy với biến `DVDCAD` (API dưới đây). Đăng ký lệnh bằng `DVDCAD.addCommand`. Lệnh mới tự hiện ở ribbon › thẻ **Add-ins** › Lệnh add-in — trừ khi add-in có thẻ ribbon riêng (`DVDCAD.ribbonTab`) hoặc lệnh đăng ký với `{ ribbon: false }`.

```js
DVDCAD.addCommand('DEMTRON', 'Đếm đường tròn theo bán kính', async C => {
  const sel = await C.getSelection('Chọn vùng cần đếm', e => e.type === 'CIRCLE');
  const dem = {};
  for (const e of sel) dem[e.r] = (dem[e.r] || 0) + 1;
  for (const r in dem) C.log('R = ' + r + ': ' + dem[r] + ' cái');
}, { aliases: ['DT0'] });
```

| API | Kết quả |
|---|---|
| `addCommand(ten, moTa, async fn, { aliases, icon, ribbon })` | Đăng ký lệnh; `fn` nhận `DVDCAD`, Esc huỷ lệnh. `ribbon: false` = không hiện ở Add-ins › Lệnh add-in (lệnh vẫn gõ được) |
| `ribbonTab(ten, { en, vi, panels }, { after, before })` | (v6r) Thẻ ribbon riêng của add-in — xem "Thẻ ribbon riêng" dưới. Lệnh của add-in có thẻ riêng không lặp ở Add-ins › Lệnh add-in |
| `removeRibbonTab(ten)` | Bỏ thẻ riêng |
| `getPoint(msg, { base })` | `{x, y}` hoặc `null` |
| `getDistance(msg, { base, default })` · `getNumber(msg, def)` · `getString(msg, def)` | số / chuỗi hoặc `null` |
| `getKeyword(msg, ['Co', 'Khong'], def)` | từ khoá đã chọn |
| `getEntity(msg, filter)` · `getSelection(msg, filter)` | đối tượng / mảng đối tượng |
| `entities({ type, layer })` · `selection()` | danh sách đối tượng (chỉ đọc) |
| `add(dsDoiTuong, ghiChu)` | thêm nhiều đối tượng một lần (một lần UNDO) |
| `addLine(a, b, props)` · `addCircle(c, r, props)` · `addArc(c, r, gocDau, gocCuoi, props)` · `addText(p, chu, cao, props)` · `addPolyline(dsDiem, kin, props)` | thêm đối tượng; `props`: `{ layer, color }` (`color`: `#rrggbb` hoặc số ACI) |
| `modify(doiTuong, thayDoi)` · `erase(ds)` | sửa / xoá (UNDO được) |
| `command('LINE', {x:0,y:0}, {x:100,y:0}, '')` | chạy lệnh DVDCAD như `(command)` của LISP |
| `lisp('(+ 1 2)')` | chạy mã AutoLISP, trả về chuỗi kết quả |
| `length(e)` · `area(e)` · `isCurve(e)` | chiều dài, diện tích |
| `layers()` · `currentLayer` · `addLayer(ten, mau)` | lớp |
| `log(msg)` · `alert(msg)` · `toast(msg)` · `dialog({ title, html, ok, onOpen })` | thông báo, hộp thoại |
| `download(tenFile, noiDung, mime)` · `copyText(chu)` · `format(so, chuSoLe)` | tiện ích |
| `onDrawingLoaded(fn)` | chạy khi mở bản vẽ |
| `dock(id, { side, url, title, width })` · `undock(id)` · `docks()` · `dockFrame(id)` | (v6s) bảng neo chứa trang của add-in cạnh vùng vẽ, sự kiện `selectionChanged` — xem "Bảng neo" dưới |
| `propSection(id, { title, url, order, match, whenEmpty, height })` · `removePropSection(id)` · `propSections()` · `propSectionFrame(id)` · `propertiesPalette(mở?)` | (v6t) mục của add-in trong bảng **Thuộc tính** (Properties) của DVDCAD, hiện khi tập chọn khớp — xem "Mục trong bảng Thuộc tính" dưới |
| `layouts.list()` · `layouts.put(def hoặc [def], { replace })` · `layouts.remove(tên)` · `layouts.rename(cũ, mới)` · `layouts.switchTo(tên hoặc null)` | (v6u) layout giấy sửa được như lệnh LAYOUT: `def = { name, paper: 'A0'…'A4' hoặc 'custom', size: [W, H] mm, vps: [{ x, y, w, h (mm giấy), n (tỉ lệ 1:n), cx, cy (tâm vùng nhìn trên Model) }] }` → `{ made, replaced, skipped }`; trùng tên: `replace` thay (layout của tệp: đúng chỗ tab), không thì bỏ qua. Ghi ra DXF / DWG như layout tự tạo; không vào UNDO (như LAYOUT) |
| `pdfWindows([{ x0, y0, x1, y1, W, H, scale }], { title, mono, files })` | (v6u) PDF vector từ cửa sổ của Model: mỗi trang khổ W × H mm, tỉ lệ 1:scale (vd mỗi khung tên một trang); `mono` (mặc định) in đen trắng; `files: true` → mỗi trang một Blob. Thiết lập in của PLOT không đổi |
| `engine` | bộ máy DVDCAD đầy đủ (`DVDAcad`), dùng khi cần sâu hơn, có thể đổi giữa các phiên bản |

### Thẻ ribbon riêng (v6r)

Add-in lớn (nhiều lệnh, có bố cục riêng như một sản phẩm) dựng thẻ ribbon của nó thay vì để lệnh vào panel chung "Lệnh add-in":

```js
DVDCAD.ribbonTab('thepcuatoi', { en: 'My Rebar', vi: 'Thép của tôi', panels: [
  { id: 've', vi: 'Vẽ', en: 'Draw', items: [
    { t: 'big', cmd: 'VEDAM', vi: 'Dầm', en: 'Beam', icon: 'RECTANG',
      menu: [['VEDAM', 'Draw beam', 'Vẽ dầm'], null, ['QLDAM', 'Beam manager', 'Quản lý dầm', 'LIST']] },   // ▾: [lệnh, en, vi, biểu tượng?], null = vạch ngăn
    { t: 'col', items: [{ t: 'sm', cmd: 'SUATHEP', vi: 'Sửa Thép', en: 'Edit Rebar', icon: 'STRETCH' }] }] } ] }, { after: 'home' });
```

- Khuôn như các thẻ có sẵn: nút lớn `big` (nhãn hai dòng bằng `\n`), nút nhỏ `sm`, nút biểu tượng `ic`, cột `col` (tối đa 3 nút nhỏ), danh sách `menu` ▾ (bấm thân nút chạy `cmd`, bấm ▾ mở danh sách; thêm `split: true` để thân nút nhớ mục vừa chọn). Nhãn `vi` / `en` theo ngôn ngữ giao diện; biểu tượng là tên biểu tượng của DVDCAD (`ADDINCMD` nếu bỏ trống).
- Vị trí: `after` (mặc định `'home'` — Trang chủ; không gian 3D: sau `home3d`) hoặc `before`; áp cho mọi không gian làm việc. Gọi lại cùng tên = thay thẻ.
- Mọi lệnh của add-in đã gọi `ribbonTab` (và lệnh `addCommand(…, { ribbon: false })`) không hiện ở Add-ins › Lệnh add-in. Lệnh trong `cmd` / `menu` nên là lệnh có thật (`addCommand`) — nút trỏ lệnh không có sẽ báo "lệnh không có" khi bấm.
- "Tìm trên ribbon" (trợ giúp lệnh) tìm cả lệnh trong danh sách ▾ của thẻ riêng.

### Mã `%%` của chữ (v6r)

Như AutoCAD, khi **vẽ** chữ một dòng / nhiều dòng / thuộc tính (ATTRIB, ATTDEF) / chữ có định dạng, DVDCAD đổi mã điều khiển: `%%c` → Ø, `%%d` → °, `%%p` → ±, `%%%` → %, `%%nnn` → ký tự mã nnn, `%%u` / `%%o` bỏ (không phân biệt hoa thường) — trên màn hình, in / PDF / SVG / DWFx, xem trước khối, ảnh WMFCLIP, khung bao chữ (chọn, bắt điểm, phóng vừa). Phông nét LFF thay SHX thiếu Ø / ± thì dùng ký hiệu tương đương (⌀ / ∅) hoặc ghép nét (O + gạch chéo). **Chuỗi trong đối tượng giữ nguyên** (`e.text` vẫn `%%c`; DXF / DWG ghi `%%c` để AutoCAD đọc đúng). Add-in cần chữ như khi hiện: `dispText(chuỗi)`.

Dữ liệu đối tượng (toạ độ bản vẽ, góc theo độ):
- LINE `{x1, y1, x2, y2}`; CIRCLE `{cx, cy, r}`; ARC `{cx, cy, r, a1, a2}`.
- TEXT `{x, y, h, text, rot, ha, va}`; POLYLINE `{vertices: [{x, y}], closed}`.
- Thuộc tính chung: `layer`, `col` (#rrggbb), `bl` (ByLayer).

### Sự kiện, XDATA, nhóm, khối lồng (v6p)

Dành cho add-in cần biết người dùng sửa gì trên bản vẽ (vd liên kết dữ liệu ngoài với từng đối tượng). Dựa cùng chỗ với reactor AutoLISP (`vlr-…`): mọi lệnh và mọi bước UNDO.

**Sự kiện** — `DVDCAD.on(tên, fn)` (trả `fn`), `DVDCAD.off(tên, fn)`, `DVDCAD.once(tên, fn)`. **Gom theo lệnh**: mọi thay đổi trong một lệnh (kể cả lệnh lồng và `(command …)` của LISP) báo **một lần** khi lệnh ngoài cùng kết thúc; thay đổi ngoài lệnh (API, kéo nắm trên điện thoại…) báo ngay sau bước đó. Một đối tượng thêm rồi sửa trong cùng lệnh chỉ báo `appended` (bản cuối); thêm rồi xoá: không báo.

| Tên | `ev` |
|---|---|
| `commandWillStart` | `{ command, nested }` |
| `appended` | `{ command, entities, objects, copies: [{ entity, source }], sourceOf(e) }` — gồm đối tượng do COPY / MIRROR / ARRAY / kéo-chép tạo ra, `source` = đối tượng nguồn (nếu biết) |
| `modified` | `{ command, pairs: [{ before, after }], entities, objects }` — `before` = bản trước lệnh, `after` = bản đang trên bản vẽ |
| `erased` | `{ command, entities, objects }` |
| `grip` | `{ command: 'GRIP', pairs: [{ before, after }] }` — sau khi kéo nắm (grip) / kéo giãn bằng nắm; kèm `modified` |
| `commandEnded` | `{ command, appended, modified, erased, copies }` — cả lô của lệnh (rỗng nếu lệnh không đổi gì) |
| `doubleclick` | `{ entity, object, xdata, preventDefault() }` — nhấp đúp một đối tượng khi không chạy lệnh; `ev.preventDefault()` bỏ hành vi mặc định (sửa chữ, bảng thuộc tính, sửa khối) để add-in mở hộp thoại riêng |
| `undo` / `redo` | `{ appended, erased, modified }` — đối tượng thêm lại / gỡ đi / đổi qua lại của bước vừa hoàn tác / làm lại |
| `drawingLoaded` | `{ name }` |
| `beforeSaveNod` | (v6s) `{ groupHandle(tên), handleOf(e), groups: [{ name, handle }] }` — **đồng bộ, giữa lúc ghi** DXF / DWG cả bản vẽ: đối tượng và nhóm đã có handle của tệp đang ghi (DVDCAD đánh lại handle mỗi lần lưu; DWG giữ đúng các handle này), từ điển gốc (NOD) chưa ghi. Add-in đặt lại mục NOD của nó (`DVDCAD.setDictionary`) khi dữ liệu trong đó trỏ handle — vd XML cấu kiện ghi handle nhóm liên kết. `DVDCAD.groups()` lúc này còn handle cũ (tệp vừa mở / lần lưu trước) → đổi cũ → mới theo tên nhóm. Không gọi lệnh / `await` trong hàm nghe |

- `objects` gom thành **đối tượng logic**: khối chèn / kích thước (mọi thành phần cùng `e.grp`) là một đối tượng `{ id, type: 'INSERT' | 'DIMENSION' | loại, block, entities }`. `DVDCAD.objectOf(e)` → đối tượng logic chứa `e`.
- Mỗi đối tượng có mã bền `e._oid` (giữ qua sửa, UNDO; không ghi ra tệp). Bản sao nhận mã mới. `DVDCAD.oidOf(e)`, `DVDCAD.byOid(id)`; `DVDCAD.live(e)` → bản đang sống của một đối tượng đã bị lệnh sửa thay (cùng `_oid`). `xdata.set` / `group.add` tự nhận đối tượng cũ theo cách này.
- Hàm nghe chạy đồng bộ sau khi bước UNDO đã ghi; lỗi trong hàm chỉ báo ở dòng lệnh. Muốn đổi bản vẽ theo sự kiện: gọi API như thường (một bước UNDO riêng), hoặc `DVDCAD.commitWith(thayĐổi, { undo, redo })` (hình + dữ liệu riêng của add-in trong một bước UNDO).

```js
DVDCAD.on('appended', ev => { for (const c of ev.copies) if (DVDCAD.xdata.get(c.source, 'MYAPP')) DVDCAD.log('Chép ' + c.source.type + ' có dữ liệu MYAPP'); });
DVDCAD.on('doubleclick', ev => { const d = DVDCAD.xdata.get(ev.entity, 'MYAPP'); if (d) { ev.preventDefault(); suaThanh(ev.object, d); } });
```

**XDATA từng đối tượng** — chính thức, một bước UNDO, đi theo COPY / MIRROR / ARRAY, ghi ra DXF / DWG như AutoCAD:

| API | Kết quả |
|---|---|
| `DVDCAD.xdata.get(e, 'APP')` | `[[mã, giá trị]…]` hoặc `null` (cũng `DVDCAD.xdata(e, 'APP')` như trước) |
| `DVDCAD.xdata.set(e \| [e…], 'APP', [[mã, giá trị]…])` | ghi (thay cả danh sách của ứng dụng đó), trả các đối tượng mới. Khối chèn / kích thước: XDATA của INSERT / DIMENSION (mọi thành phần) |
| `DVDCAD.xdata.remove(e, 'APP')` · `DVDCAD.xdata.apps(e)` · `DVDCAD.xdata.find('APP', loc?)` | bỏ · tên ứng dụng · đối tượng (mỗi khối một thành phần) mang XDATA của ứng dụng |

Mã dùng được: 1000 chuỗi (≤ 255 ký tự), 1002 `'{'` / `'}'`, 1003 lớp, 1004 nhị phân (hex), 1005 handle (hex), 1010–1013 điểm `[x, y, z]`, 1040–1042 số thực, 1070 số nguyên 16 bit, 1071 số nguyên 32 bit; ≤ 16 KB mỗi ứng dụng. Tên ứng dụng `DVDCAD` dành riêng cho DVDCAD.

**Handle** — DVDCAD đánh lại handle mỗi lần lưu. `DVDCAD.handleOf(e)` → handle của đối tượng (khối chèn / kích thước: của INSERT / DIMENSION) trong tệp vừa mở / vừa lưu (`null` nếu đối tượng mới chưa lưu); `DVDCAD.byHandle(h)`. XDATA 1005 trỏ một đối tượng của bản vẽ được đổi theo handle mới khi lưu (cả trong bộ nhớ). Liên kết bền giữa các đối tượng: tốt nhất là mã riêng của add-in trong XDATA (1000) trên cả hai phía; 1005 dùng được khi đối tượng đích đã có handle.

**Nhóm (GROUP)** — như AutoCAD, ghi ra DXF / DWG (đối tượng GROUP trong `ACAD_GROUP`, reactor trên thành viên):

| API | Kết quả |
|---|---|
| `DVDCAD.group.add(tên, [e…], { desc, selectable, xdata: { APP: [[mã, giá trị]…] } })` | tạo nhóm (tên rỗng → nhóm không tên `*A<n>`), một bước UNDO; thành viên là khối chèn / kích thước thì cả khối |
| `DVDCAD.group.remove(tên)` · `get(tên)` · `members(tên)` · `list()` · `setXdata(tên, 'APP', [[…]] \| null)` | bỏ nhóm (đối tượng giữ nguyên) · thông tin · thành phần · mọi nhóm · XDATA của nhóm |

**Khối lồng** — khối có INSERT bên trong (vd khối cấu kiện chứa khối tag có thuộc tính) giữ nguyên cấu trúc khi mở và lưu DXF / DWG. Trong DVDCAD khối được tách thành thành phần (cùng `e.grp`, ma trận `e.bm` của bản chèn ngoài cùng); thành phần của khối lồng mang thêm `e.nb = [{ n: tên khối, m: { a, b, c, d, e, f } (ma trận bản chèn lồng trong toạ độ khối cha), id, lay }]` (cấp ngoài → trong; thuộc tính của bản chèn lồng: chữ có `e.att` cùng `e.nb`). Add-in tự dựng khối lồng: gán `e.nb` như trên cho thành phần (cùng `id` cho một bản chèn lồng) — khi lưu, DVDCAD ghi INSERT + ATTRIB trong định nghĩa khối cha.

**Đọc bản vẽ như AutoCAD** (03/12, chỉ đọc, không ghi khi lưu): thành phần của khối mang thêm `e.sb` = chuỗi khối lồng **đủ cấp** `[{ n, tn, m, id, lay, rl, an, dim }…]` (cấp ngoài → trong; cả khối ẩn danh `*U…` (`an: 1`) và khối kích thước (`dim: 1`) mà `e.nb` bỏ; `tn`: tên gốc của khối động; `rl`: lớp gốc của INSERT lồng; `e.l0 = 1`: lớp gốc của thành phần là `0`). Chữ DVDCAD gộp cùng dòng (mảnh chữ bản vẽ Việt, ô bảng sát nhau) giữ các TEXT gốc ở thuộc tính ẩn `e.frags` (mất khi sửa / chép đối tượng). Đa tuyến DVDCAD tự đổi từ loại khác mang `e.st` = loại gốc (`POLYLINE2D` đa tuyến 2D kiểu cũ, `LEADER`, `SPLINE`, `CIRCLE` — đường tròn trong khối tỉ lệ không đều). Dùng bởi add-in DVD Rebar (DVDLAYMONG — bộ nhận dạng đọc cấu trúc khối như AutoCAD).

**Kiểu kích thước** — DXF / DWG ghi đủ bảng DIMSTYLE: `Standard`, mọi kiểu mà kích thước trên bản vẽ dùng, kiểu đọc từ tệp đã mở và kiểu hiện hành; biến DIM* đổi từ bội số cao chữ của DVDCAD sang giá trị như AutoCAD (DIMSCALE, DIMTXT, DIMASZ, DIMEXO, DIMEXE, DIMGAP, DIMDLI, DIMDLE, DIMTAD, DIMDEC…); mũi tên vạch xiên → khối `_ArchTick` / `_Oblique`. Mỗi DIMENSION trỏ đúng kiểu của nó; mở lại thì kích thước mang lại tên kiểu (`e.dimd.s.name`).

Đã kiểm (30/11): `tools/e2e/run.mjs` (Edge headless) — 11/11 bài bộ máy (gồm hồi quy `sample.dxf` / `sample.dwg` đi một vòng DXF + DWG giữ nguyên số đối tượng theo loại) + 8/8 bài add-in DVD Rebar; tệp DVDCAD ghi (DXF 2018 / 2010, DWG 2018 / 2013 / 2004 / 2000) mở bằng AutoCAD 2022 (`tools/e2e/acad/check.ps1`, accoreconsole): AUDIT 0 lỗi, nhóm + XDATA nhóm, kiểu kích thước, XDATA, khối lồng + thuộc tính, 1005 trỏ đúng. Cùng đợt sửa hai lỗi ghi DWG có sẵn: ATTRIB (R2010+) thừa một byte phiên bản → AutoCAD bỏ INSERT có thuộc tính và cả LAYOUT; khối kích thước ẩn danh ghi tên có số (`*D1`) → AUDIT "Invalid anonymous name" (DWG ghi `*D`, AutoCAD tự đánh số).

### Chạy nhúng trong trang khác (v6q)

DVDCAD đặt được trong thư mục con của một ứng dụng web khác (vd `/cad/`, cùng nguồn): mọi đường dẫn đều tương đối; service worker có phạm vi là thư mục của nó, bộ đệm tên `dvdcad-<bản>:<phạm vi>` và chỉ xoá bộ đệm cũ của chính DVDCAD trong cùng phạm vi (Cache Storage dùng chung cả nguồn). Trang chủ cấu hình qua `dvd-host.js` (repo để `null`; `tools/build-cad.ps1` ghi đè trong bản dựng):

```js
window.DVD_HOST = { home: '/', homeLabel: 'DVD Rebar', addins: ['addins/dvdrebar.js'], config: { dvdrebar: { url: '/?nhung=dvdcad' } } };
// v6s, tuỳ chọn: nguồn khác được phép làm trang của bảng neo (DVDCAD.dock) — cùng nguồn thì không cần
// window.DVD_HOST.dockOrigins = ['https://bang.example.org'];
```

- `home` / `homeLabel`: nút "‹ Về …" ở trang Bắt đầu + lệnh `VETRANGCHU`.
- `addins`: add-in nạp sẵn — lần đầu thêm vào danh sách APPLOAD (tự nạp khi mở app, `host: 1`), mỗi lần mở lấy bản mới của trang chủ; người dùng gỡ trong APPLOAD thì nhớ (`localStorage` `dvd:host-addin-off:<tên>`), không nạp lại; cài lại bằng Add-in mẫu. `DVDAcad.hostAddinOff(tên, bật)`.
- `config`: cấu hình riêng của từng add-in (add-in đọc `window.DVD_HOST.config[...]`).
- `lang` (G6): ngôn ngữ giao diện mặc định `'vi'` | `'en'` khi người dùng chưa tự chọn (đã chọn ở công tắc ngôn ngữ thì giữ lựa chọn đó). `dvd-host.js` nạp trước `dvd-i18n.js` nên không có lúc hiện sai ngôn ngữ.
- `start` (G6): mở app khi chưa có bản vẽ — `'recent'` mở bản vẽ gần nhất (chưa có / mở lỗi thì bản vẽ mới), `'new'` luôn bản vẽ mới; bỏ trống = trang Bắt đầu như bản thường. Tab Start vẫn mở được trang Bắt đầu; đóng bản vẽ cuối cùng vẫn về trang Bắt đầu. `DVDCAD.hostStart()` → Promise kết quả: `'doc'` (đã có bản vẽ, vd mở từ đường dẫn) · `'recent'` · `'new'` · `'start'` — add-in dùng để tạo dữ liệu đi kèm bản vẽ mới.
- `tools/build-cad.ps1 [-Out <thư mục>] [-HomeUrl] [-HomeLabel] [-Addins] [-AddinConfig] [-Lang vi|en] [-Start recent|new]` chép đúng tệp chạy (không `tools/`, `desktop/`, tài liệu nội bộ), thêm `SOURCE.txt` (nơi lấy mã nguồn GPL, commit), kiểm mỗi tệp ≤ 25 MiB. Tiêu đề HTTP / CSP cần cho thư mục đó: `tools/cad-headers.txt`.
- Gom sự kiện theo lệnh (v6p) bền hơn: lệnh bị huỷ mà hàm của nó không kết thúc (hộp thoại bị gỡ) không làm lệnh sau bị coi là lệnh lồng.

### Bảng neo (v6s)

Add-in có giao diện riêng lớn (danh sách cấu kiện, bảng thông số, thống kê…) neo nó **cạnh vùng vẽ** như bảng Properties / Tool Palettes của AutoCAD: mỗi bảng là một `<iframe>` do add-in chọn trang. DVDCAD lo khung (tiêu đề, viền, thanh chia, thu gọn / đóng, nhớ bố cục, co vùng vẽ); **nội dung và kênh thông điệp giữa add-in ↔ trang trong bảng là việc của add-in** (`postMessage`). Nhờ vậy trang trong bảng có thể là một ứng dụng riêng (mã nguồn, giấy phép riêng) chỉ nói chuyện với add-in qua thông điệp.

```js
DVDCAD.dockOrigins.push('https://bang.example.org');            // nguồn khác nguồn của DVDCAD: phải khai báo trước
const p = DVDCAD.dock('thuoctinh', { side: 'right', title: 'Thuộc tính', url: 'https://bang.example.org/thuoc-tinh', width: 340, min: 220 });
DVDCAD.on('selectionChanged', ev => DVDCAD.dockFrame('thuoctinh').postMessage({ type: 'chon', items: ev.items }, 'https://bang.example.org'));
addEventListener('message', e => { if (e.source === DVDCAD.dockFrame('thuoctinh') && e.origin === 'https://bang.example.org') { /* lệnh từ bảng: chọn, vẽ lại… */ } });
```

| API | Kết quả |
|---|---|
| `dock(id, { side, url \| html, title, width \| height, min, collapsed, open })` | Tạo (hoặc cập nhật) bảng `id` (chữ, số, `_ . -`, ≤ 64 ký tự), trả **tay cầm** (dưới). `side`: `'left'` · `'right'` (mặc định) · `'bottom'`. `url`: tương đối theo trang DVDCAD hoặc tuyệt đối — **cùng nguồn**, hoặc nguồn có trong `DVDCAD.dockOrigins` / `DVD_HOST.dockOrigins` (khác → ném lỗi, không tạo bảng); `html`: nội dung `srcdoc` (cùng nguồn với DVDCAD). `width` (trái / phải) / `height` (dưới) chỉ là cỡ **lần đầu**: cỡ, mở / đóng, thu gọn người dùng đã chỉnh được nhớ trong `localStorage` (`dvd:dock:<id>`) và thắng giá trị truyền vào khi neo lại sau khi tải trang. `min`: cỡ nhỏ nhất khi kéo (mặc định 160 / 80 px); lớn nhất 60 % bề rộng / 70 % chiều cao. `open: false` = tạo sẵn nhưng đóng. Gọi lại cùng `id`: đổi `title`, `url` (khác thì trang nạp lại), `open: true` mở lại; đổi `side` thì dựng lại bảng (iframe nạp lại) |
| `dock(id)` | Tay cầm của bảng đã có (chưa có → ném lỗi) |
| `undock(id)` | Gỡ bảng (iframe bị huỷ); bố cục đã nhớ giữ lại cho lần neo sau. Trả `true` / `false` |
| `docks()` | `[{ id, side, title, url, open, collapsed, width, height, drawer, size: { width, height } }]` — `width` / `height` là cỡ đặt, `size` là cỡ đang hiện |
| `dockFrame(id)` | `contentWindow` của iframe (để `postMessage`) hoặc `null`. Iframe vẫn sống khi bảng thu gọn / đóng (chỉ bị ẩn), không nạp lại khi đổi cỡ |
| `dockOrigins` | Mảng nguồn được phép (`'https://…'`); trang chủ khai báo sẵn bằng `DVD_HOST.dockOrigins` (mục "Chạy nhúng") |
| `resetDockLayout(id?)` | Xoá bố cục đã nhớ, về cỡ / trạng thái lúc neo (bỏ `id` = mọi bảng) |
| `theme()` | `'dark'` / `'light'` — giao diện hiện tại của khung bảng |
| `selectionInfo()` | Như `ev` của `selectionChanged` cho tập chọn hiện tại (`reason: 'query'`) |
| `setSelection([e \| mã…])` | Chọn trên bản vẽ (đối tượng, `_oid`, handle hoặc mã khối chèn `e.grp`; khối chèn / kích thước chọn cả khối) — dùng khi người dùng bấm một cấu kiện trong bảng. Trả số đối tượng; phát `selectionChanged` |

Tay cầm: `id`, `side`, `el` (khung `<section>`), `frame` (`<iframe>`), `window` (= `dockFrame(id)`), `open`, `collapsed`, `show()` (mở; màn hình hẹp: trượt ngăn ra), `hide()`, `collapse(true | false)`, `resize({ width, height })`, `setTitle(chữ)`, `navigate(url | { url } | { html })`, `info()`, `remove()`.

**Bố cục** — trái / phải cao suốt từ dưới ribbon tới trên thanh trạng thái, dưới nằm giữa hai bảng bên; nhiều bảng cùng cạnh xếp chồng (trái / phải) hoặc cạnh nhau (dưới). Vùng vẽ (canvas) co lại đúng phần còn lại, **giữ tâm khung nhìn** (không nhảy hình), dòng lệnh nổi và thanh trạng thái không bị che. Người dùng:
- kéo **thanh chia** ở mép trong của cạnh để đổi cỡ (mọi bảng đang mở của cạnh đó);
- nút **–** / **□** (hoặc nhấp đúp tiêu đề) thu gọn / mở rộng: bảng còn mỗi thanh tiêu đề; cả cạnh thu gọn → dải đứng 26 px, tiêu đề dọc, bấm để mở;
- nút **✕** đóng; **thanh trạng thái** có một nút mỗi bảng (sáng = đang mở) để mở / mở rộng / đóng; lệnh `DOCKPANELS` (`BANGNEO`; thẻ **Xem › Bảng ▾ › Bảng neo**) liệt kê bảng + **Đặt lại bố cục**;
- màn hình hẹp (≤ 900 px): bảng thành **ngăn trượt** phủ lên vùng vẽ (vùng vẽ giữ đủ rộng), mở bằng nút trên thanh trạng thái / `show()`, đóng bằng ✕ hoặc bấm nền tối; rộng lại thì về bố cục cũ.

**Giao diện tối / sáng** — khung bảng (thanh tiêu đề, viền, thanh chia, nút) theo giao diện DVDCAD: nền bản vẽ tối → khung tối, nền trắng (nút ◐ / lệnh `TBG`) → khung sáng. Nội dung iframe tự lo: nghe `themeChanged` rồi báo trang trong bảng.

**Sự kiện** (dùng `DVDCAD.on` như mục trên):

| Tên | `ev` |
|---|---|
| `selectionChanged` | `{ reason: 'pick' \| 'command', command, count, items, objects, entities, truncated }` — tập chọn đổi. **Gom**: chọn bằng chuột / khung / `setSelection` → báo một lần sau lần nhấp đó; mọi thay đổi trong một lệnh (kể cả chọn đối tượng của lệnh) → **một** lần khi lệnh kết thúc, theo trạng thái cuối (`reason: 'command'`, `command` = tên lệnh). Không đổi thì không báo. `items` (dữ liệu thuần, gửi thẳng qua `postMessage` được, tối đa 5000): mỗi **đối tượng logic** một mục `{ id, type, layer, block, handle, xdata: [[app, [[mã, giá trị]…]]…] }` (`id` = `_oid`, khối chèn / kích thước: mã khối `e.grp`); `objects` / `entities` là đối tượng sống (không gửi qua `postMessage`) |
| `dockChanged` | `{ id, side, title, url, open, collapsed, width, height, drawer, size, reason }` — `reason`: `create` · `update` · `open` · `close` · `collapse` · `expand` · `resize` (thả thanh chia / `resize()`) · `drawer` · `reset` · `remove` |
| `themeChanged` | `{ theme: 'dark' \| 'light' }` |

Ghi chú: `selectionChanged` không gửi gì sang iframe — add-in chọn dữ liệu cần gửi (vd lọc `items` theo XDATA của mình). Luôn kiểm `e.source === DVDCAD.dockFrame(id)` và `e.origin` khi nhận thông điệp từ bảng.

### Mục trong bảng Thuộc tính (v6t)

Thuộc tính riêng của đối tượng add-in (vd thông số cấu kiện của một thanh thép) nên nằm **ngay trong bảng Thuộc tính** (Properties, Ctrl+1) của DVDCAD — một bảng như AutoCAD, không thêm bảng thứ hai. Add-in khai báo một **mục**: một `<iframe>` (trang của add-in, cùng quy tắc nguồn với bảng neo) đặt **trên** các mục chung (Chung / Hình học…), chỉ hiện khi tập chọn khớp:

```js
const sec = DVDCAD.propSection('thepcuatoi', { title: 'Thép của tôi', url: 'https://bang.example.org/thuoc-tinh?muc=1', order: 0, whenEmpty: false, height: 160,
  match: info => info.entities.some(e => DVDCAD.xdata.get(e, 'MYAPP')) });
DVDCAD.on('selectionChanged', ev => DVDCAD.propSectionFrame('thepcuatoi').postMessage({ type: 'chon', items: ev.items }, 'https://bang.example.org'));
// trong trang của mục: báo chiều cao nội dung để mục co theo (DVDCAD nhận từ đúng khung, đúng nguồn)
parent.postMessage({ type: 'dvdcad.propHeight', height: document.body.scrollHeight }, 'https://cad.example.org');
```

| API | Kết quả |
|---|---|
| `propSection(id, { title, url \| html, order, match, whenEmpty, height, min, max, collapsed })` | Tạo (hoặc cập nhật) mục `id` (chữ, số, `_ . -`, ≤ 64 ký tự), trả **tay cầm**. `match(info)` → `true` / `false`: gọi mỗi khi tập chọn đổi (lúc bảng Thuộc tính đang mở) với `info` như `ev` của `selectionChanged` (`count`, `items`, `objects`, `entities`); lỗi trong `match` = không khớp. `whenEmpty: true` = hiện cả khi chưa chọn gì (chế độ "không chọn": hướng dẫn, đăng nhập…). `order`: thứ tự giữa các mục của add-in (nhỏ trước) — chỉ áp lúc tạo. `height`: cao ban đầu (mặc định 160 px), `min` / `max` (40 / 4000 px). `collapsed`: thu gọn lúc tạo lần đầu. Gọi lại cùng `id`: đổi `title`, `url` (khác thì trang nạp lại), `match`, `whenEmpty` |
| `propSection(id)` | Tay cầm của mục đã có (chưa có → ném lỗi) |
| `removePropSection(id)` · `propSections()` · `propSectionFrame(id)` | Gỡ mục (iframe bị huỷ) · `[{ id, title, url, order, visible, collapsed, height, whenEmpty }]` · `contentWindow` của iframe (để `postMessage`) hoặc `null` |
| `propertiesPalette(true \| false)` | Mở / đóng bảng Thuộc tính (như Ctrl+1 / PROPERTIESCLOSE); bỏ trống: chỉ hỏi. Trả `true` nếu bảng đang (muốn) mở |

Tay cầm: `id`, `el`, `frame`, `window`, `visible`, `collapsed`, `collapse(true | false)`, `setHeight(px)`, `setTitle(chữ)`, `navigate(url | { url } | { html })`, `refresh()` (đánh giá lại `match` với tập chọn hiện tại), `info()`, `remove()`.

- **Khung không bao giờ dựng lại**: các mục chung của bảng được vẽ lại mỗi khi tập chọn đổi, còn iframe của mục add-in sống suốt phiên — kể cả khi mục ẩn (không khớp), thu gọn, hay bảng Thuộc tính đóng (DVDCAD không dời / không nạp lại iframe; trang chỉ nạp lại khi add-in đổi `url`). Vì vậy trang trong mục có thể giữ trạng thái (đang sửa dở) và làm việc ngầm (vd lõi tính của add-in).
- **Cao theo nội dung**: trang gửi `{ type: 'dvdcad.propHeight', height }` cho cửa sổ cha mỗi khi nội dung đổi cao (DVDCAD chỉ nhận từ đúng `contentWindow` của mục, nguồn cùng DVDCAD hoặc trong `dockOrigins`); hoặc add-in gọi `setHeight`. Trang nên tự cao theo nội dung (không `100vh`) và không có thanh cuộn riêng — bảng Thuộc tính cuộn chung.
- **Thu gọn / mở**: bấm tiêu đề mục (như mọi mục khác của bảng — các mục chung Chung / Hình học… cũng thu gọn / mở được), trạng thái nhớ trong `localStorage` (`dvd:psec:<id>`; mục chung: `dvd:props-fold`).
- **Tối / sáng**: bảng Thuộc tính theo giao diện DVDCAD (nền bản vẽ trắng → bảng sáng; `DVDCAD.theme()`); nội dung iframe tự lo — nghe `themeChanged` rồi báo trang.
- Sự kiện `propSectionChanged` `{ id, title, url, visible, collapsed, height, reason }` — `reason`: `create` · `update` · `show` · `hide` · `collapse` · `expand` · `remove`.
- Bố cục bảng: tiêu đề "Thuộc tính" → dòng loại / số đối tượng đang chọn → **các mục của add-in** → Chung → Hình học… (như mục của ứng dụng trong Properties của các phần mềm CAD lớn).

### Ô nắm của add-in (v6v)

Add-in thêm **ô nắm riêng** (hình thoi màu cam) lên đối tượng đang chọn — ví dụ ô ở gối dầm: kéo = đổi thông số của cấu kiện rồi add-in tự vẽ lại. Ô nắm của add-in không bị giới hạn 400 đối tượng như ô nắm thường (một cấu kiện có thể hơn nghìn đối tượng mà chỉ vài ô).

```js
DVDCAD.gripProvider('vidu', {
  grips: sel => [{ x: 1000, y: 0, dir: 'x', tip: 'GỐI 2' }],   // gọi mỗi lần vẽ lớp chọn → phải nhanh (tự nhớ theo tập chọn)
  drag: async (g, to) => { /* đổi dữ liệu, vẽ lại */ },          // trong lệnh DVDGRIP (một bước UNDO nếu add-in sửa bản vẽ trong đó)
  preview: (gfx, g, to) => gfx.ent({ type: 'LINE', layer: '0', x1: g.x, y1: g.y, x2: to.x, y2: to.y })   // tuỳ chọn
});
DVDCAD.refreshGrips();   // dữ liệu ô nắm vừa có (tính bất đồng bộ)
```

| Hàm | Mô tả |
|---|---|
| `gripProvider(id, { grips, drag, preview? })` · `gripProvider(id, null)` | Đăng ký / gỡ nhà cung cấp ô nắm. `dir`: `'x'` (chỉ kéo ngang), `'y'` (chỉ kéo đứng), `'xy'`; với `'x'` / `'y'` gõ số ở dòng lệnh = dời bấy nhiêu đơn vị. Nhấn vào ô → lệnh `DVDGRIP` hỏi điểm mới (có đường xem trước), xong gọi `drag(g, to)` |
| `refreshGrips()` · `grips()` | Vẽ lại lớp chọn · danh sách ô nắm của add-in đang hiện `[{ x, y, dir, tip }]` (kiểm thử) |

### Thanh thẻ trên vùng vẽ (v6w)

Add-in thêm **một nhóm nút thẻ** nổi giữa mép trên vùng vẽ (như thanh thẻ Xem trước / Thống kê / 3D của một ứng dụng) — không co vùng vẽ, theo giao diện tối / sáng; mỗi add-in một nhóm.

```js
DVDCAD.viewBar('vidu', {
  items: [{ id: 'model', text: 'Bản vẽ', on: true }, { id: 'tk', text: 'Thống kê', title: 'Mở bảng thống kê' }, { id: '3d', text: '3D', disabled: true }],
  onClick: (id, rect) => { /* mở bảng, đổi layout, chạy lệnh… rồi gọi lại viewBar để đổi nút sáng */ }
});
DVDCAD.on('layoutChanged', ev => { /* ev = { name: 'Model' | tên layout, model } */ });
```

| Hàm | Mô tả |
|---|---|
| `viewBar(id, { items, onClick })` · `viewBar(id, null)` | Đặt / gỡ nhóm nút. `items`: tối đa 16 `{ id, text, title, on, disabled }`; gọi lại cùng `id` để đổi (vd nút sáng) |
| `viewBars()` | `[{ id, items }]` (kiểm thử) |
| `currentLayout()` | `'Model'` hoặc tên layout giấy đang xem |
| sự kiện `layoutChanged` | đổi giữa Model và layout giấy: `{ name, model }` |

### Kiểm đầu–cuối (`tools/e2e/`)

`node tools/e2e/run.mjs [--only <biểu thức>] [--out <thư mục>]` — máy chủ tĩnh (cổng 5390) + Edge / Chromium headless qua CDP (chỉ thư viện có sẵn của Node ≥ 22): bài sự kiện (gom theo lệnh, COPY / MIRROR / ARRAY + nguồn, UNDO, kéo nắm bằng chuột thật, nhấp đúp), XDATA, nhóm, khối lồng, kiểu kích thước, lưu–mở DXF / DWG, **bảng neo** (v6s, 8 bài: 3 bảng trái / phải / dưới với trang thử `tools/e2e/dock-panel.html` cùng nguồn và khác nguồn, kéo thanh chia bằng chuột, thu gọn / đóng / bật lại, tải lại nhớ bố cục, canvas vẽ đúng + giữ tâm, `selectionChanged` → bảng qua `postMessage`, tối / sáng, màn hình 800 px thành ngăn trượt, `undock`). Kết quả `out/e2e.md` + `e2e.json`, tệp `out/files/*.dxf|dwg` (thư mục `out/` không commit). `tools/e2e/acad/check.ps1 -Dir out/files` mở từng tệp bằng AutoCAD (accoreconsole, khoá `%TEMP%\dvdcad_acad.lock`) → AUDIT + `check.lsp` (nhóm, DIMSTYLE, XDATA, khối, handle 1005). Bài add-in DVD Rebar: xem `addins/dvdrebar.md`.

Add-in mẫu: `addins/qs-khoi-luong.js` (TONGDAI, TONGDT: tổng chiều dài / diện tích theo lớp, chèn bảng, xuất CSV).

Add-in mẫu `addins/dvdrebar.js` (DVDVEDAM, DVDVECOT, DVDVEMONGCOC, DVDVE, DVDSUA, DVDTHONGKE, DVDQUANLY, DVDREBAR, DVDCHEN): lõi một ứng dụng web chạy ngầm trong iframe ẩn, gọi bằng `postMessage` (RPC có `id`, kiểm nguồn); hộp thoại `DVDCAD.dialog` dựng từ mô tả thông số; chèn thành khối mang XDATA; dữ liệu theo bản vẽ qua `A.docExt` (DVDCAD_DATA) — xem `addins/dvdrebar.md`.
