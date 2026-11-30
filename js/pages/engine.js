export default {
  mount(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <h2>Cách KanjiCube giải Cube</h2>
          <span class="badge badge-accent">Kiến trúc Engine</span>
        </div>
        <p class="muted">Tổng quan các bộ mô phỏng, bảng tỉa (pruning) và thuật toán tìm kiếm chạy trực tiếp trên trình duyệt trong KanjiCube Studio.</p>

        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0;">
          <div class="badge" style="padding:8px 12px;">1. Sticker Simulator (2×2–7×7)</div>
          <span>→</span>
          <div class="badge" style="padding:8px 12px;">2. Cubie Model &amp; Bảng Move tự động</div>
          <span>→</span>
          <div class="badge" style="padding:8px 12px;">3. Web Worker (Kociemba / Cross Lab)</div>
          <span>→</span>
          <div class="badge" style="padding:8px 12px;">4. CFOP Lookup &amp; Three.js 3D</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>1. Sticker Simulator (<code>js/cube/sim.js</code>)</h3>
          <p style="font-size:0.88rem;">Biểu diễn từng sticker bằng vector toạ độ 3D và pháp tuyến trên lưới rời rạc <code>{-(N-1)…+(N-1)}</code> bước 2. Mọi phép quay 90° quanh trục X/Y/Z hỗ trợ đầy đủ từ 2×2 đến 7×7, nước đi rộng (wide), lớp giữa (slice) và xoay cả khối.</p>
        </div>

        <div class="card">
          <h3>2. Mô hình Cubie (<code>js/solver/cubie.js</code>)</h3>
          <p style="font-size:0.88rem;">Tách riêng 8 góc (vị trí + hướng 0/1/2) và 12 cạnh (vị trí + lật 0/1). Toàn bộ bảng 18 phép xoay cơ bản được <strong>sinh tự động từ Sticker Simulator</strong> lúc khởi chạy rồi kiểm chéo 100 chuỗi ngẫu nhiên, loại bỏ sai sót nhập tay.</p>
        </div>

        <div class="card">
          <h3>3. Cross &amp; Cross Lab (<code>190.080</code> trạng thái)</h3>
          <p style="font-size:0.88rem;">Dựng bảng khoảng cách BFS đầy đủ cho 4 cạnh Cross đáy (<code>12×11×10×9 × 16 = 190.080</code> trạng thái) kết hợp bảng 24×24 của cặp góc–cạnh để chạy IDA* tìm Cross tối ưu (≤ 8 bước) và X-Cross trong Web Worker, kèm chấm điểm độ thuận tay (R/U ưu tiên hơn B/D).</p>
        </div>

        <div class="card">
          <h3>4. F2L / OLL / PLL Lookup (<code>js/solver/cfop.js</code>)</h3>
          <p style="font-size:0.88rem;">Sau khi xong Cross, solver thử tra qua 41 công thức F2L × 4 hướng xoay <code>y</code> × 4 AUF (kèm trigger rút cặp khi kẹt khe), tiếp theo là 57 OLL và 21 PLL (bao gồm cả skip và AUF), giúp lời giải mang tính người giải thực chiến thay vì chuỗi ngẫu nhiên máy móc.</p>
        </div>

        <div class="card">
          <h3>5. Kociemba 2-Phase (qua <code>cubejs</code>)</h3>
          <p style="font-size:0.88rem;">Khi cần lời giải ngắn (~18–22 bước) hoặc tạo scramble random-state cho 3×3, app gọi thuật toán 2-phase của Herbert Kociemba thông qua thư viện <code>cubejs</code> chạy nền trong Web Worker để không làm đơ giao diện.</p>
        </div>

        <div class="card">
          <h3>6. Pyraminx Meet-in-the-Middle</h3>
          <p style="font-size:0.88rem;">Mô phỏng 36 tam giác bằng toạ độ 3D của tứ diện đều và phép quay Rodrigues 120°. Bộ giải tách 4 đỉnh (u, l, r, b) ra xử lý riêng, còn phần thân tìm kiếm gặp-ở-giữa (tiến sâu 6 + lùi sâu 5) bảo đảm tối ưu ≤ 11 bước.</p>
        </div>
      </div>
    `;
  },
  unmount() {}
};
