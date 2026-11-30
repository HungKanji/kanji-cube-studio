export const LESSONS = [
  {
    id: 'notation',
    title: '1. Ký hiệu xoay Rubik (Notation)',
    tag: 'Cơ bản',
    demoAlg: "R U R' U' M2 x y'",
    demoSetup: '',
    body: `
      <p>Ký hiệu chuẩn WCA giúp bạn đọc mọi công thức F2L, OLL, PLL và scramble:</p>
      <ul>
        <li><strong>U (Up)</strong>: mặt trên • <strong>D (Down)</strong>: mặt dưới • <strong>R (Right)</strong>: phải • <strong>L (Left)</strong>: trái • <strong>F (Front)</strong>: trước • <strong>B (Back)</strong>: sau.</li>
        <li>Chữ cái đứng một mình (ví dụ <code>R</code>) = xoay <strong>90° theo chiều kim đồng hồ</strong> khi nhìn thẳng vào mặt đó.</li>
        <li>Dấu nháy đơn (<code>R'</code>) = xoay ngược chiều kim đồng hồ 90° • Số <code>2</code> (<code>R2</code>) = xoay 180°.</li>
        <li>Chữ thường hoặc thêm <code>w</code> (<code>r</code>, <code>Rw</code>) = xoay 2 lớp cùng lúc.</li>
        <li><strong>M, E, S</strong> = xoay lớp giữa (<code>M</code> cùng chiều <code>L</code>, hay dùng trong Ua/Ub/H/Z).</li>
        <li><strong>x, y, z</strong> = xoay cả khối cube (<code>x</code> theo <code>R</code>, <code>y</code> theo <code>U</code>, <code>z</code> theo <code>F</code>).</li>
      </ul>
    `
  },
  {
    id: 'lbl',
    title: '2. Giải tầng-theo-tầng (LBL 7 bước)',
    tag: 'Người mới',
    demoAlg: "F R U R' U' F'",
    body: `
      <p>Lộ trình 7 bước kinh điển để giải xong Rubik 3×3 lần đầu:</p>
      <ol>
        <li><strong>Hoa cúc &amp; Cross trắng:</strong> Đưa 4 cạnh trắng về đúng tâm màu tương ứng ở mặt D.</li>
        <li><strong>4 góc tầng 1:</strong> Dùng <code>R U R' U'</code> để nhét góc trắng xuống đúng vị trí.</li>
        <li><strong>4 cạnh tầng 2:</strong> Đưa cạnh không có màu vàng vào giữa bằng công thức sang phải hoặc sang trái.</li>
        <li><strong>Dấu cộng vàng (Cross mặt U):</strong> Lặp <code>F (R U R' U') F'</code> theo hình chấm / chữ L ngược / thanh ngang.</li>
        <li><strong>Định hướng toàn bộ mặt vàng:</strong> Dùng Sune (<code>R U R' U R U2 R'</code>).</li>
        <li><strong>Đổi vị trí góc tầng 3</strong> và <strong>Hoán vị cạnh tầng 3</strong> để hoàn tất khối.</li>
      </ol>
    `
  },
  {
    id: 'cfop',
    title: '3. Nhập môn CFOP (Fridrich)',
    tag: 'Trung cấp → Pro',
    demoAlg: "R U R' U' R' F R2 U' R' U' R U R' F'",
    body: `
      <p>Phương pháp phổ biến nhất từ mức trung cấp (Sub-20) đến thi đấu chuyên sâu gồm 4 giai đoạn:</p>
      <ul>
        <li><strong>C — Cross (≤ 8 bước):</strong> Giải dấu cộng ở đáy (mặt D) ngay trong 15s quan sát.</li>
        <li><strong>F — F2L (41 case):</strong> Ghép đồng thời 1 góc + 1 cạnh của tầng 1 và tầng 2 thành cặp rồi chèn vào 4 khe.</li>
        <li><strong>O — OLL (57 case):</strong> Lật toàn bộ mặt trên (U) thành 1 màu vàng trong 1 công thức (có thể bắt đầu bằng 2-Look OLL gồm 10 case).</li>
        <li><strong>P — PLL (21 case):</strong> Hoán vị đúng các mảnh tầng U mà không phá F2L. Bạn có thể luyện nhuần nhuyễn 21 case trong mục <strong>PLL Attack</strong>!</li>
      </ul>
    `
  },
  {
    id: 'roux',
    title: '4. Nhập môn Roux',
    tag: 'Không xoay cube',
    demoAlg: "M' U2 M U2 M' U M2 U2 M'",
    body: `
      <p>Roux tối ưu số bước (ít hơn CFOP) và không cần xoay cube <code>y</code>:</p>
      <ol>
        <li><strong>First Block (FB):</strong> Khối 1×2×3 bên trái (L).</li>
        <li><strong>Second Block (SB):</strong> Khối 1×2×3 bên phải (R) bằng <code>R, r, U, M</code>.</li>
        <li><strong>CMLL (42 case):</strong> Giải 4 góc tầng U một lượt (không cần giữ cạnh tầng U/M).</li>
        <li><strong>LSE (Last Six Edges):</strong> Dùng thuần <code>M</code> và <code>U</code> để định hướng và giải 6 cạnh còn lại.</li>
      </ol>
    `
  },
  {
    id: 'fingertricks',
    title: '5. Fingertricks & Tăng TPS',
    tag: 'Tốc độ',
    demoAlg: "R U R' U' R' F R F'",
    body: `
      <ul>
        <li>Giữ ngón cái trái ở tâm F, các ngón giữa/áp út ở B — hạn chế đổi vị trí cổ tay (regrip).</li>
        <li>Tập <strong>flick U / U'</strong> bằng ngón trỏ phải/trái, và <strong>U2 double-flick</strong> (trỏ + giữa).</li>
        <li>Dùng <strong>push U'</strong> bằng ngón trỏ phải (hoặc đẩy sau <code>R</code>) để không bị khựng giữa F2L.</li>
        <li>Dùng công cụ <strong>Metronome TPS</strong> trong mục Luyện tập để giữ nhịp xoay đều, ưu tiên Lookahead trước khi tăng BPM.</li>
      </ul>
    `
  },
  {
    id: 'wca',
    title: '6. Tóm tắt Luật thi đấu WCA',
    tag: 'Thi đấu',
    demoAlg: "R U2 R' U' R U' R'",
    body: `
      <ul>
        <li><strong>Quan sát (Inspection):</strong> Tối đa 15 giây. Trọng tài nhắc ở mốc <strong>8 giây</strong> và <strong>12 giây</strong>.</li>
        <li><strong>Quá thời gian quan sát:</strong> Từ 15.00s đến 17.00s bị phạt <strong>+2 giây</strong>; trên 17.00s bị <strong>DNF</strong>.</li>
        <li><strong>Bắt đầu/Dừng:</strong> Đặt lòng bàn tay phẳng trên sensor/timer, nhấc lên để bắt đầu, buông cube trước khi đặt 2 tay dừng.</li>
        <li><strong>Lỗi lệch mặt cuối (Misalignment):</strong> Lệch ≤ 45° vẫn tính hợp lệ; cần 1 bước quay (&gt;45°) bị +2; cần ≥ 2 bước bị DNF.</li>
      </ul>
    `
  },
  {
    id: 'maintenance',
    title: '7. Bảo dưỡng Cube: Lube, Tension & Nam châm',
    tag: 'Phần cứng',
    demoAlg: "M2 U M2 U2 M2 U M2",
    body: `
      <ul>
        <li><strong>Vệ sinh định kỳ:</strong> Tháo các mảnh (nhất là cạnh/góc), lau sạch bụi lube cũ bằng khăn giấy khô/khăn sợi mịn (tránh cồn mạnh lên nhựa trong/UV).</li>
        <li><strong>Chỉnh ốc &amp; Lò xo (Tension/Compression):</strong> Chỉnh 6 tâm đều nhau để tránh lock-up hoặc pop mảnh; tăng độ nén lò xo giúp cube chắc tay, giảm nén giúp cắt góc rộng hơn.</li>
        <li><strong>Chỉnh nam châm (Magnet):</strong> Mạnh hơn cho cảm giác dừng khựng rõ (ổn định khi TPS cao); nhẹ hơn giúp xoay lướt nhanh.</li>
        <li><strong>Tra Lube:</strong> Lube đặc (Weight 4/5 hoặc Silicone nặng) vào <strong>core/lò xo</strong> để giảm tiếng lò xo; lube loãng/nhanh vào <strong>bề mặt chân mảnh (tracks)</strong> để tăng độ mượt. Xoay đều 50–100 move sau khi tra.</li>
      </ul>
    `
  },
  {
    id: 'fairplay',
    title: '8. Tinh thần Thượng võ & Fair Play',
    tag: 'Cộng đồng',
    demoAlg: "R U R' F' R U R' U' R' F R2 U' R'",
    body: `
      <ul>
        <li><strong>Tôn trọng scramble chung:</strong> Luôn tráo đúng chuỗi scramble của phòng đấu và chỉ quan sát trong đúng thời gian quy định.</li>
        <li><strong>Trung thực với từng giây trên đồng hồ:</strong> Thành tích đẹp nhất là thành tích phản ánh đúng công sức tập luyện của bản thân — tự giác ghi nhận lỗi <code>+2</code> hoặc <code>DNF</code> theo chuẩn WCA.</li>
        <li><strong>Tinh thần thượng võ khi giao lưu:</strong> Giữ thái độ tôn trọng đối thủ trước và sau mỗi ván đấu, chia sẻ kinh nghiệm công thức tích cực để cùng tiến bộ.</li>
      </ul>
    `
  }
];
