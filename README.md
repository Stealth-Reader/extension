# Stealth Reader

Extension Chrome/Edge (Manifest V3) để đọc truyện "kín đáo" trong giờ làm việc:
biến trang đọc truyện thành **code editor, văn bản, bảng tính hoặc terminal**, có **boss key**,
và **chặn popup / quảng cáo** của các trang truyện.

## Cài đặt

Extension chưa có trên Chrome Web Store, nên cài thủ công ("Load unpacked"). Dùng được trên **Chrome, Edge,
Brave, Cốc Cốc, Opera** và các trình duyệt nhân Chromium khác (Firefox/Safari không hỗ trợ).

### 1. Tải mã nguồn

- Tải file `.zip` của dự án rồi **giải nén** ra một thư mục cố định (vd. `Documents/stealth-reader`), **hoặc**
- `git clone` repo về máy.

> Đừng xóa hay di chuyển thư mục này sau khi cài — trình duyệt chạy extension trực tiếp từ đó.
> Đảm bảo bạn chọn đúng thư mục chứa file `manifest.json` (không phải thư mục cha bọc ngoài khi giải nén).

### 2. Nạp extension vào trình duyệt

1. Mở trang quản lý extension:
   - Chrome / Brave / Cốc Cốc: `chrome://extensions`
   - Edge: `edge://extensions`
   - Opera: `opera://extensions`
2. Bật **Developer mode** (Chế độ dành cho nhà phát triển) — công tắc ở góc trên bên phải (Edge: thanh bên trái).
3. Bấm **Load unpacked** (Tải tiện ích đã giải nén) → chọn thư mục `stealth-reader` (thư mục có `manifest.json`).
4. Bấm biểu tượng 🧩 trên thanh công cụ → **ghim** (📌) Stealth Reader để tiện mở popup.
5. Mở lại (F5) các tab truyện đang mở sẵn để extension có hiệu lực trên các tab đó.

### 3. Kiểm tra phím tắt

Mở popup → mục **Phím tắt**. Phím mặc định:

- **Windows / Linux:** `Alt+Shift+X` (boss key), `Alt+Shift+D` (bật/tắt ngụy trang).
- **macOS:** `⌥ Option+⇧ Shift+X`, `⌥ Option+⇧ Shift+D` (phím Alt trên Mac chính là Option).

Nếu popup hiện "chưa đặt" nghĩa là phím bị trùng với extension khác → bấm **đặt lại phím tắt** ngay trong popup
(hoặc tự mở `chrome://extensions/shortcuts`, Edge: `edge://extensions/shortcuts`).

### Cập nhật phiên bản mới

1. Ghi đè mã nguồn mới vào **đúng thư mục cũ** (hoặc `git pull`).
2. Vào `chrome://extensions` → bấm nút ↻ (Reload) trên thẻ Stealth Reader.
3. Tải lại các tab truyện đang mở.

Cài đặt (giao diện, site đã bật…) được giữ nguyên khi cập nhật. Nếu **gỡ** extension thì cài đặt sẽ mất.

### Gặp lỗi khi cài?

- **"Manifest file is missing or unreadable"** → bạn chọn sai thư mục; chọn thư mục chứa `manifest.json`.
- **Chrome cảnh báo "Disable developer mode extensions"** khi khởi động → bấm đóng (×) là được, đừng bấm Disable.
- **Máy công ty chặn Developer mode / Load unpacked** (chính sách quản trị) → không cài thủ công được trên trình
  duyệt đó; thử trình duyệt khác hoặc hỏi IT.
- **Popup không hoạt động trên một trang** → các trang nội bộ (`chrome://`, Chrome Web Store, trang PDF) không cho
  extension chạy; mở trang truyện bình thường (`http`/`https`).

## Sử dụng

1. Mở một chương truyện → bấm icon extension.
2. Bật **Ngụy trang trang này** (áp dụng ngay, các chương sau của site tự ngụy trang).
3. Bật **Chặn quảng cáo & popup** → bấm **Tải lại**.
4. Chọn giao diện, cỡ chữ, giãn dòng, tiêu đề tab giả trong popup.

| Windows / Linux | macOS | Tác dụng |
|---|---|---|
| `Alt+Shift+X` | `⌥ Option+⇧ Shift+X` | Boss key — hiện/ẩn màn hình giả (hoạt động cả khi đang ở trang gốc) |
| `Esc` hoặc `` ` `` | `Esc` hoặc `` ` `` | Boss key khi đang ở trang đã bật ngụy trang |
| `Alt+Shift+D` | `⌥ Option+⇧ Shift+D` | Bật/tắt ngụy trang cho site hiện tại |
| `←` / `→` | `←` / `→` | Chương trước / sau (tải ngầm, không reload trang) |
| `↑ ↓ Space PageUp PageDown` | `↑ ↓ Space` (`fn+↑/↓` = PageUp/PageDown) | Cuộn |
| `+` / `-` | `+` / `-` | Cỡ chữ |

Popup tự nhận diện hệ điều hành và hiển thị phím tắt đúng ký hiệu (Mac: `⌥⇧X`, Windows: `Alt+Shift+X`),
kèm nút mở trang đổi phím tắt đúng với trình duyệt đang dùng
(`chrome://extensions/shortcuts`, `edge://extensions/shortcuts`, `opera://extensions/shortcuts`).

## Tính năng

**Ngụy trang**
- Tự nhận diện nội dung chương (có sẵn selector cho nhiều site truyện phổ biến + thuật toán tìm khối chữ lớn nhất),
  tiêu đề chương, link chương trước/sau.
- 4 giao diện: Code editor (truyện hiển thị như comment trong file TypeScript), Văn bản, Bảng tính, Terminal (log).
- Đổi tiêu đề tab + favicon cho khớp giao diện (giữ cố định kể cả khi trang tự đổi tiêu đề).
- Boss mode: thay toàn bộ bằng nội dung công việc giả (code, báo cáo, bảng KPI, log server), tự pause video/audio.
- Làm mờ chữ khi chuột rời cửa sổ (tùy chọn).
- Trang không phải chương (trang chủ, mục lục) → hiển thị trang gốc nhưng vẫn giữ tiêu đề/icon giả và boss key.

**Truyện tranh**
- Tự nhận diện trang chương truyện tranh (nhiều ảnh, ít chữ) và lấy danh sách ảnh, kể cả ảnh lazy-load
  (`data-original`, `data-src`, `srcset`...), bỏ qua logo, ảnh "loading" và banner quảng cáo.
- Ảnh hiển thị trong cả 4 giao diện: snapshot test (Code), hình minh họa (Văn bản), ảnh trong ô (Bảng tính),
  `imgcat` screenshot (Terminal).
- Che ảnh: **Xám mờ** hoặc **Làm nhòe**, rê chuột vào ảnh nào thì ảnh đó mới hiện rõ. Chỉnh độ rộng ảnh 25–100%.
- **Chữ đè lên ảnh**: ảnh đang bị che được phủ nội dung giả khớp giao diện (code TypeScript, đoạn báo cáo,
  bảng số liệu, log server); rê chuột vào thì lớp chữ biến mất.
- Ảnh lỗi tự thử link dự phòng (server ảnh phụ).

**Chặn quảng cáo** (chỉ trên các site bạn bật)
- Chặn `window.open` (kể cả qua iframe), click giả bằng script, form submit sang site lạ → chặn popunder.
  Popup tới **chính site** hoặc **tên miền tin cậy** (Google, Facebook, Zalo, X, Telegram, Apple, Microsoft,
  PayPal, MoMo, VNPay…) vẫn mở bình thường → nút đăng nhập, chia sẻ, thanh toán không bị hỏng.
- **Tự ghi nhận link quảng cáo**: mỗi khi chặn popup / lớp phủ / tab tự mở, extension lưu lại tên miền đích
  (Nâng cao → *Tên miền quảng cáo đã ghi nhận*) để chặn **đúng tên miền đó** thay vì chặn rộng:
  - Bắt được qua popup do script tự mở hoặc lớp link phủ trong suốt → chặn ngay ở mọi nơi.
  - Chỉ bắt được qua tab mới mở (có thể là bạn Ctrl+click) → chỉ chặn trên trang truyện; đủ 3 lần mới chặn ở mọi nơi.
  - Bấm **Bỏ chặn** nếu ghi nhận nhầm (tên miền chuyển sang danh sách cho phép), **Xóa** để xóa khỏi danh sách.
  - Tự thêm tên miền tin cậy ở ô *Cho phép mở popup / tab tới*. Danh sách lưu trên máy (tối đa 500 tên miền).
- Chặn request tới ~50 mạng quảng cáo/popunder phổ biến (declarativeNetRequest), thêm tên miền tùy ý trong mục Nâng cao.
- Gỡ lớp phủ trong suốt toàn màn hình, banner trôi nổi (catfish), link "bẫy click".
- Tự đóng tab mới mở sang tên miền khác từ trang truyện.
- Chặn spam xin quyền thông báo đẩy.
- Đếm số lượt chặn trên badge của icon.

## Lưu ý

- "Đóng tab quảng cáo tự mở" cũng đóng cả tab bạn chủ động Ctrl/Cmd+click sang site khác từ trang truyện (trừ tên miền tin cậy) — thêm tên miền vào danh sách cho phép, hoặc tắt trong popup nếu cần.
- Trên site đã bật chặn quảng cáo, `window.open` tới tên miền lạ hoặc `about:blank` đều bị chặn. Nếu một nút hợp lệ không mở được, thêm tên miền của nó vào *Cho phép mở popup / tab tới*.
- Site render nội dung chương bằng JS hoặc mã hóa nội dung: chuyển chương sẽ reload trang thay vì tải ngầm.
- Nếu site có cấu trúc lạ khiến nhận diện sai, thêm selector vào `CONTENT_SEL` / `COMIC_SEL` / `NEXT_SEL` trong `content/extract.js`.
- Site truyện tranh tải ảnh bằng JS mã hóa (không có link ảnh trong HTML) có thể chỉ nhận được ảnh khi đã tải trang thật.

## Cấu trúc

```
manifest.json
background.js          service worker: luật chặn mạng, ghi nhận tên miền QC, đăng ký inject.js, đóng tab QC, phím tắt, badge
lib/shared.js          cấu hình mặc định, danh sách mạng QC, tiện ích dùng chung
content/inject.js      (MAIN world) chặn window.open / click giả / notification
content/extract.js     trích nội dung chương
content/themes.js      4 giao diện ngụy trang + nội dung giả cho boss mode
content/content.js     điều phối: render shadow DOM, boss key, phím, chuyển chương, dọn overlay QC
popup/                 giao diện cài đặt
```

## Ủng hộ

Nếu thấy extension hữu ích, bạn có thể mời mình một ly cà phê ☕ — bấm nút **Buy me a coffee** ở cuối popup
để hiện mã QR MoMo / VietQR.
