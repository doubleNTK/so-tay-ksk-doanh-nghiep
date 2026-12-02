# Sổ tay khám sức khỏe doanh nghiệp – Phòng khám Đa khoa Hoàng Gia

Website tĩnh (HTML, CSS, JavaScript thuần), chạy trên GitHub Pages, không cần máy chủ hay thư viện ngoài.

## Cấu trúc

```
index.html              Trang sổ tay (được dựng từ dữ liệu, có thể mở trực tiếp)
site.webmanifest        Tên, màu và biểu tượng khi ghim trang lên màn hình
data/goi-kham.json      NGUỒN DỮ LIỆU DUY NHẤT: 4 gói khám, giá, số hạng mục, danh mục
assets/css/styles.css   Toàn bộ giao diện (mobile-first, có mục lục ở đầu tệp)
assets/js/app.js        Mục lục, thẻ chọn gói, chọn đối tượng, nhạc nền, thanh tiến độ
assets/img/             Ảnh AVIF / WebP / JPEG, logo, favicon, ảnh Open Graph
assets/fonts/           Phông Be Vietnam Pro (giấy phép OFL, xem OFL.txt)
assets/audio/           Nhạc nền (chỉ tải khi người dùng bật)
tools/build.py          Dựng lại index.html từ data/goi-kham.json
tools/icons.json        Bộ biểu tượng Lucide (giấy phép ISC, xem LUCIDE-LICENSE.txt)
tools/og/og.html        Mẫu ảnh Open Graph 1200×630
```

## Sửa nội dung

1. Sửa `data/goi-kham.json` (tên gói, giá, số hạng mục, từng dòng danh mục).
   `flags` xếp theo thứ tự Nam, Nữ độc thân, Nữ có gia đình: `true` là có trong gói,
   `false` là không áp dụng, `"*"` là có điều kiện (cắt polyp).
2. Chạy `python3 tools/build.py` (chỉ cần Python 3, không cài thêm gì).
3. Đưa các tệp thay đổi lên GitHub.

Khi dựng, `build.py` tự kiểm tra hai điều và dừng lại nếu sai: số hạng mục khai báo
phải khớp số dấu ✓ của từng đối tượng, và các hạng mục ghi “Có trong cả bốn gói” ở
chương Tổng quan phải có đủ trong cả bốn gói.

Thông tin liên hệ, hotline, số giấy phép, địa chỉ trang (`SITE_URL`) và các ghi chú
giá nằm ở đầu tệp `tools/build.py`.

### Bảng “So sánh 4 gói”

Bảng này được tính tự động từ danh mục của bốn gói, mỗi hạng mục một dòng, xếp theo
gói đầu tiên có hạng mục đó. Riêng “PSA Total” và “Sàng lọc ung thư tiền liệt tuyến:
PSA Total” được khai báo là cùng một xét nghiệm (`SAME_ITEM` trong `build.py`) để
không bị tách thành hai dòng. Danh mục riêng của từng gói vẫn in nguyên văn.

## Thay ảnh

Mỗi gói dùng một ảnh gốc 768×512, lưu thành sáu tệp:
`<tên>-768.avif|webp|jpg` và `<tên>-480.avif|webp|jpg`. Thay ảnh thì giữ nguyên tên
tệp và tỷ lệ 3:2. Nếu thay bằng ảnh chụp thực tế của phòng khám, đặt
`IMAGE_NOTE = ''` ở đầu `tools/build.py` rồi dựng lại để bỏ ghi chú “ảnh minh họa”.

## Xem thử trên máy

```
python3 -m http.server 8000
```

rồi mở `http://localhost:8000`. Mở thẳng `index.html` cũng được.

## Ảnh Open Graph

Mở `tools/og/og.html` qua máy chủ thử ở trên, đặt cửa sổ 1200×630, chụp màn hình và
lưu thành `assets/img/og-image.jpg`.
