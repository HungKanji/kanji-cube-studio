export default {
  mount(el) {
    el.innerHTML = `
      <div class="card">
        <h2>Về KanjiCube Studio</h2>
        <p><strong>KanjiCube Studio (HùngKanji Edition)</strong> là ứng dụng luyện Speedcubing toàn diện chạy trực tiếp trên trình duyệt, kết hợp Timer WCA 240Hz, thống kê nâng cao, mô phỏng 3D 2×2–7×7, Cross Lab, giải CFOP/Kociemba/Pyraminx, thư viện CFOP/COLL/CMLL/LSE/Ortega/CLL, PLL Attack 21 trường hợp, Đấu tập Bot 3D, Coach AI, Smart Cube Bluetooth và Đạo trường Online.</p>
        <p class="muted" style="font-size:0.86rem;">Ký hiệu WCA và tên các case OLL/PLL/F2L là kiến thức chung của cộng đồng speedcubing; toàn bộ giao diện, nội dung, hình ảnh và tên gọi trong app là thiết kế riêng của HùngKanji.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
          <a class="btn btn-primary" href="#/engine">⚙ Cách KanjiCube giải cube</a>
          <a class="btn" href="#/selftest">🧪 Chạy Self-Test hệ thống</a>
          <a class="btn" href="#/learn">🎓 Bài học &amp; Khoá học</a>
          <a class="btn" href="#/settings">🎨 Cài đặt &amp; Giao diện</a>
        </div>
      </div>

      <div class="card">
        <h3>Ghi công &amp; Giấy phép mã nguồn mở</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Thành phần</th><th>Giấy phép</th><th>Vai trò trong KanjiCube Studio</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>three.js</strong> (r160) &amp; OrbitControls</td><td>MIT</td><td>Hiển thị khối Rubik 3D &amp; xoay tương tác WebGL</td></tr>
              <tr><td><strong>cubejs</strong> (thuật toán 2-phase của Herbert Kociemba)</td><td>MIT</td><td>Giải nhanh 3×3 tối ưu &amp; sinh scramble random-state</td></tr>
              <tr><td><strong>Chart.js</strong> (v4.4.1)</td><td>MIT</td><td>Vẽ biểu đồ xu hướng, histogram và phân bố thống kê</td></tr>
              <tr><td><strong>qrcode-generator</strong> (v1.4.4)</td><td>MIT</td><td>Tạo mã QR mời đấu phòng trực tiếp</td></tr>
              <tr><td><strong>aes-js</strong> (v3.1.2)</td><td>MIT</td><td>Giải mã gói tin Bluetooth AES-128 (QiYi / MoYu thử nghiệm)</td></tr>
              <tr><td><strong>DSEG7 Classic Font</strong></td><td>SIL OFL 1.1</td><td>Font hiển thị đồng hồ 7 đoạn</td></tr>
              <tr><td><strong>gan-web-bluetooth</strong> (v3)</td><td>MIT</td><td>Kết nối Web Bluetooth với Smart Cube &amp; Smart Timer GAN</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },
  unmount() {}
};
