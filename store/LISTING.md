# Hướng dẫn điền Chrome Web Store dashboard

Gói upload: `dist/stealth-reader-1.1.0.zip` (tạo bằng `./scripts/package.sh`).

## Trước khi nộp
1. Đăng ký developer account (phí một lần 5 USD): https://chrome.google.com/webstore/devconsole
2. Đưa `store/PRIVACY.md` lên một URL công khai (GitHub Pages / Gist / Notion public) → dán vào ô **Privacy policy URL**.
3. Chụp **ít nhất 1 ảnh 1280×800** (tối đa 5): vd. giao diện Code, Bảng tính, popup. Tùy chọn: small promo tile 440×280.
   Không đưa logo/tên Microsoft, Google, VS Code, Excel… vào ảnh hoặc mô tả (vi phạm chính sách nhãn hiệu).
4. Mô tả store phải nói **đúng chức năng** (ngụy trang giao diện đọc truyện + chặn popup), không che giấu.

## Single purpose (Mục đích duy nhất)
> Giúp người dùng đọc truyện/truyện tranh trên web một cách kín đáo: hiển thị lại trang truyện bằng giao diện trung tính (code editor, văn bản, bảng tính, terminal), có phím tắt ẩn nhanh, và chặn popup/quảng cáo trên chính các trang truyện người dùng đã bật.

EN: Lets users read web novels/comics discreetly by restyling the story page in a neutral layout, with a hotkey to hide it instantly and popup/ad blocking on the story sites the user has enabled.

## Permission justifications
| Quyền | Lý do (dán vào dashboard) |
|---|---|
| `storage` | Lưu cài đặt giao diện, danh sách trang người dùng bật, danh sách tên miền quảng cáo đã chặn. |
| `scripting` | Đăng ký động script chặn `window.open`/popunder (MAIN world) chỉ cho các trang người dùng bật "Chặn quảng cáo". |
| `declarativeNetRequest` | Chặn request tới các mạng quảng cáo/popunder (luật động, xử lý cục bộ bởi trình duyệt). |
| `webNavigation` | Phát hiện tab mới do trang truyện tự mở sang tên miền khác (popunder) để đóng và ghi nhận tên miền quảng cáo. |
| Host `<all_urls>` / content script `http(s)://*/*` | Người dùng tự chọn bất kỳ website truyện nào (có hàng nghìn tên miền, không thể liệt kê trước). Content script chỉ làm gì trên site người dùng đã bật trong popup; các site khác không bị đọc hay sửa. Không gửi dữ liệu ra ngoài. |

## Remote code
Không. Toàn bộ JS nằm trong gói; không `eval`, không tải script từ xa.

## Data usage (tab Privacy practices)
- Thu thập: **Website content** và **Web history** (tên miền trang đã bật) — chỉ xử lý/lưu cục bộ, không truyền đi.
- Tick cả 3: không bán dữ liệu cho bên thứ ba; không dùng cho mục đích không liên quan; không dùng để xác định mức tín dụng.
- Có thể đánh dấu "không thu thập" cho các mục còn lại.

## Khuyến nghị
- Phần quyên góp (ảnh QR có tên + số tài khoản cá nhân) không vi phạm chính sách nhưng lộ thông tin cá nhân trên trang store/gói. Cân nhắc dùng link/QR chung hoặc bỏ đi.
- Sau khi duyệt xong, sửa phần "Cài đặt" trong README (hiện ghi "chưa có trên Chrome Web Store").
