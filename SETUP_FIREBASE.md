# Hướng dẫn cài đặt & kết nối Firebase cho KanjiCube Studio

KanjiCube Studio hoạt động **100% Offline** ngay cả khi chưa cấu hình Firebase (Timer, Solver, Học công thức, 3D Studio, Thống kê, Bot AI 3D đều chạy cục bộ).  
Nếu muốn mở khoá **Đạo Trường Online (1v1 / 2v2 / FFA)**, **WebRTC Handcam**, **Ghép trận Thăng hạng (ELO & ⚔ Điểm Kiếm `swordPoints`)**, **Bạn bè & Chat 1-1**, **Bảng xếp hạng Đẳng cấp** và **Đồng bộ Cloud**, hãy làm theo các bước sau (hoàn toàn miễn phí trên gói **Spark Plan**).

---

## Bước 1: Tạo Project Firebase
1. Truy cập [Firebase Console](https://console.firebase.google.com/) và đăng nhập bằng tài khoản Google.
2. Nhấn **Add project (Thêm dự án)**, đặt tên ví dụ `kanjicube-studio`.
3. (Tuỳ chọn) Tắt Google Analytics nếu không cần, rồi nhấn **Create project**.

---

## Bước 2: Bật Authentication (Email/Mật khẩu & Google)
1. Trong menu bên trái, vào **Build → Authentication** → nhấn **Get started**.
2. Tại tab **Sign-in method**:
   - Bật **Email/Password** → nhấn **Save**.
   - Bật **Google** → chọn Email hỗ trợ → nhấn **Save**.
3. Chuyển sang tab **Settings → Authorized domains**:
   - Đảm bảo có sẵn `localhost` và `127.0.0.1` để chạy thử trên máy qua `start.bat` / Live Server.
   - Nếu deploy lên domain riêng hoặc GitHub Pages, hãy thêm tên miền đó vào danh sách này.

---

## Bước 3: Tạo Cloud Firestore (Production Mode) & Dán Security Rules
1. Vào **Build → Firestore Database** → nhấn **Create database**.
2. Chọn khu vực máy chủ gần Việt Nam nhất (ví dụ: `asia-southeast1` — Singapore).
3. Chọn **Start in production mode** → nhấn **Create**.
4. Chuyển sang tab **Rules**, xoá nội dung mặc định và dán toàn bộ nội dung từ file [`firestore.rules`](./firestore.rules) vào → nhấn **Publish**.
5. *(Tuỳ chọn)* Nếu muốn triển khai Index nhanh bằng CLI, dùng file [`firestore.indexes.json`](./firestore.indexes.json) (đã cấu hình sẵn index cho `leaderboardOptIn + elo` và `leaderboardOptIn + swordPoints`), hoặc bấm vào link tạo Index tự động trên Console trình duyệt nếu Firestore nhắc khi truy vấn lần đầu.

---

## Bước 4: Lấy `firebaseConfig` & Dán vào Cài đặt
1. Tại màn hình chính của Project (**Project Overview**), nhấn biểu tượng **Web (`</>`)** để đăng ký Web App.
2. Đặt nickname (ví dụ `kanjicube-web`) → nhấn **Register app**.
3. Copy phần object `firebaseConfig` (chuyển sang dạng JSON hợp lệ):
   ```json
   {
     "apiKey": "AIzaSy...",
     "authDomain": "kanjicube-studio.firebaseapp.com",
     "projectId": "kanjicube-studio",
     "storageBucket": "kanjicube-studio.firebasestorage.app",
     "messagingSenderId": "1234567890",
     "appId": "1:1234567890:web:abcdef123456"
   }
   ```
4. Mở KanjiCube Studio → vào trang **Cài đặt (`#/settings`)** → dán JSON trên vào mục **Cấu hình Firebase** và lưu lại (hoặc điền trực tiếp vào `DEFAULT_FIREBASE_CONFIG` trong `js/online/firebase-config.js` nếu bạn tự host cho bạn bè dùng chung).

---

## Bước 5: Deploy lên Firebase Hosting (Tuỳ chọn)
Nếu bạn muốn đưa ứng dụng lên web công khai có HTTPS (bắt buộc để dùng WebRTC Camera/Mic qua Internet giữa nhiều thiết bị khác mạng):

1. Cài đặt **Node.js LTS** từ [nodejs.org](https://nodejs.org/).
2. Sao chép file `.firebaserc.example` thành `.firebaserc` và thay `your-firebase-project-id` bằng **Project ID** thực tế của bạn.
3. Mở terminal tại thư mục dự án và chạy:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy
   ```
4. Sau khi deploy xong, Firebase CLI sẽ trả về đường dẫn `https://<project-id>.web.app`. Mở link đó và chiến thôi!
