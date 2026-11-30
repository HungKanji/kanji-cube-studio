# KanjiCube Studio (HùngKanji Edition)

Nền tảng luyện Speedcubing toàn diện chạy trực tiếp trên trình duyệt (Vanilla JS ES Modules + IndexedDB + Three.js + Kociemba + CFOP + Web Bluetooth + Firebase).

## Cách chạy trên máy (Local)
Vì ứng dụng dùng ES Modules, **không mở trực tiếp bằng `file://`**. Hãy dùng một trong hai cách sau:
1. Nhấp đúp vào file `start.bat` (tự bật server Python ở cổng `8770` và mở trình duyệt).
2. Hoặc chạy lệnh trong thư mục dự án:
   ```powershell
   python -m http.server 8770 --bind 127.0.0.1
   ```
   Sau đó mở `http://localhost:8770/#/home`.

## Tính năng chính theo trang
- **Sảnh chính (`#/home`)**: Thẻ Cuber (XP/Level, 10 bậc Đẳng cấp Kiếm đạo từ `6 Kyū → Kiếm Thánh HùngKanji`, `⚔ Điểm Kiếm`, Thượng võ), nhiệm vụ ngày, thành tựu, carousel tin tức và nút ghép trận nhanh.
- **Bấm giờ Pro (`#/timer`)**: 17 event WCA, quan sát 15s (nhắc 8s/12s, tự phạt +2/DNF), ngưỡng giữ 0–550ms, tần số hiển thị `⚡ 30–240Hz`, multi-phase 1–8, nhiều session trên IndexedDB, xem trước Scramble 3 chế độ (`Ẩn / 2D / 3D`), `"Xem cách xáo"`, xuất `.txt`, **Thẻ chia sẻ PNG** (`Mực tàu` / `Neon kiếm`, 9:16 / 4:5 / 1:1), Smart Cube/Timer Bluetooth.
- **Thống kê (`#/stats`)**: Lọc theo khoảng thời gian (`Tất cả / Hôm nay / 7 ngày / 30 ngày`), chuẩn WCA (`best`, `mean`, `median`, `mo3`, `ao5/12/25/50/100/1000`, `stdDev`), biểu đồ xu hướng/histogram/event/đấu tập, heatmap ngày tập, Export/Import JSON, CSV và **Import csTimer**.
- **Cross Lab (`#/cross`)**: 4 chế độ (`Cross`, `Cross + 1 cặp`, `X-Cross`, `XX-Cross` trong Web Worker), bảng so sánh đủ 6 hướng màu, 2 tiêu chí chấm điểm (`Ngắn nhất` / `Dễ xoay` theo độ thuận tay), nhập scramble hoặc tô màu trực tiếp, deep link `#/cross?scramble=...`.
- **Thư viện Công thức (`#/algs`)**: Cross, 41 F2L (kèm công thức đủ **4 khe FR/FL/BR/BL** + **Nhận diện F2L bằng tô màu**), 57 OLL, 21 PLL, 40 COLL, Roux (42 CMLL + 15 LSE), 2-Look, đánh dấu ⭐ Yêu thích, báo lỗi công thức, thêm công thức tự tạo và phát 3D.
- **Đa biến thể (`#/puzzles`) & Pyraminx (`#/pyraminx`)**:
  - **2×2**: Ortega (7 OLL + 5 PBL), 42 CLL.
  - **4×4 & 5×5**: Hướng dẫn từng bước Yau, Reduction, Hoya (kèm 3D đúng kích thước), Parity và L2E.
  - **Pyraminx**: Bộ mô phỏng hình học 36 ô + bộ giải tối ưu Meet-in-the-Middle (tách riêng phần thân & đỉnh) + lưới SVG 2D phát từng bước.
- **Luyện tập (`#/trainers`)**:
  - **PLL Attack** (và OLL Attack): 21 case, giữ/thả Space để chạy, Space ghi split từng PLL, tô màu case chậm nhất, PB split, ao5/ao12.
  - **Luyện từng case (SRS)**: Hỗ trợ PLL, OLL, F2L, 2-Look, COLL, CMLL + đếm ngược 3s tuỳ chọn.
  - **Nhận diện (Recognition)**, **Cross Trainer** (dùng engine Cross Lab), **BLD & Speffz** (M2 / Old Pochmann + Letter Pairs), **Metronome TPS**.
- **Khoá học Người mới (`#/course`) & Học Cube (`#/learn`)**: Khoá học tương tác 7 bước có 3D trực quan + 8 chuyên đề lý thuyết & bảo dưỡng cube.
- **Rubik 3D Studio (`#/studio`)**: Cube 2×2 đến 7×7, 9 bộ Mask CFOP/Roux, 3 ví dụ giải trực tiếp (CFOP, X-Cross, Kociemba), xoay bàn phím & kéo chuột trên mặt 3×3.
- **Giải Cube (`#/solver`)**: Nhập qua Net 2D tô màu, **Quét Camera** (CIE Lab + K-Means), Scramble hoặc Smart Cube → Giải Kociemba & CFOP từng bước.
- **Đấu tập Bot 3D (`#/bot`)**: Đấu BO3/5/7 với 3 kiếm khách AI (`Mộc Kiếm`, `Phong Ảnh`, `Hắc Kiếm`), nghi thức chào `Rei / Hajime / Soremade`, hỗ trợ Webcam & giọng nói.
- **Coach AI (`#/coach`)**: Nhập Gemini API Key trong Cài đặt để chat phân tích số liệu & lập lịch tập với `Gemini 2.5 Flash`.
- **Cách KanjiCube giải Cube (`#/engine`) & Ghi công (`#/about`)**: Giải thích kiến trúc engine nội bộ và danh sách thư viện mã nguồn mở ([THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)).
- **Cài đặt (`#/settings`)**: Theme Tối / Sáng / Theo hệ thống / Tết (hoa mai/đào), màu nhấn, độ mờ glass, hình nền ảnh/video, nhạc nền, Thẻ Cuber, ngôn ngữ VI/EN, Tour hướng dẫn, mã quà tặng (`HUNGKANJI`, `KENDO333`).
- **Đạo Trường Online (`#/arena`, `#/room/:id`, `#/rank`, `#/friends`, `#/invite`, `#/feedback`)**: Xem hướng dẫn cấu hình Firebase miễn phí trong [SETUP_FIREBASE.md](./SETUP_FIREBASE.md).

## Phím tắt nhanh
- **Timer / Trainers:** Giữ `Space` ≥ 0.3s rồi thả để bắt đầu • Phím bất kỳ để dừng / `Space` để split • `Esc` huỷ lượt • `Ctrl+1/2/3` đổi OK/+2/DNF • `Ctrl+Delete` xoá solve cuối • `N` scramble mới • `L` khoá scramble.
- **Rubik 3D:** `U/D/R/L/F/B` xoay mặt (`Shift` = ngược chiều `'`) • `x/y/z` xoay cube • `H` bật/tắt Full 3D.

## Ghi công mã nguồn mở & Lưu ý
- Toàn bộ thư viện bên thứ ba (`three.js`, `cubejs` — thuật toán 2-phase của Herbert Kociemba, `Chart.js`, `qrcode-generator`, `aes-js`, `DSEG7`, `gan-web-bluetooth`) được ghi nhận đầy đủ trong [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
- **Web Bluetooth:** Chỉ hỗ trợ Chrome/Edge trên Windows, macOS và Android (không hỗ trợ iOS). Các adapter QiYi / MoYu / QiYi Smart Timer đang gắn nhãn **Thử nghiệm**; có chế độ **Giả lập Smart Cube (Bàn phím)** trong hộp thoại Bluetooth.
- **Self-test hệ thống:** Mở `http://localhost:8770/#/selftest` để kiểm tra tự động toàn bộ lõi, solver, thống kê, Cross Lab, công thức mở rộng, 2×2–5×5 và Pyraminx.
