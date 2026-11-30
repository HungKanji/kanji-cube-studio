// Hướng dẫn từng bước tương tác cho 4×4 (Yau, Reduction, Hoya) và 5×5 (Yau, Reduction)

export const METHOD_GUIDES_4X4 = [
  {
    id: '4x4-yau',
    size: 4,
    name: 'Phương pháp Yau (4×4)',
    badge: '6 bước • Phổ biến nhất',
    intro: 'Yau tối ưu cho thi đấu nhờ giải sẵn 3 cạnh Cross ngay từ đầu, giúp chuyển mượt sang F2L 3×3 mà không tốn thời gian tìm cạnh đáy.',
    steps: [
      {
        id: '4x4-yau-1',
        title: 'Bước 1: Giải 2 tâm đối diện (Trắng & Vàng)',
        summary: 'Tạo hai thanh tâm 1×2 cùng màu rồi ghép thành khối 2×2 cho mặt đầu tiên, sau đó giữ mặt đó ở đáy hoặc trái để dựng tâm đối diện bằng <Rw, U>.',
        alg: "Rw U2 Rw' U' Rw U Rw'",
        note: 'Luôn ưu tiên xây tâm trắng trước rồi dùng Rw/U xoay thoải mái để ghép 2 thanh tâm vàng mà không phá tâm trắng.'
      },
      {
        id: '4x4-yau-2',
        title: 'Bước 2: Ghép 3 cạnh Cross và đặt vào mặt Trắng',
        summary: 'Tìm các cặp wing trắng ở khắp cube, ghép thành 3 cạnh hoàn chỉnh rồi đặt đúng thứ tự màu lên tâm trắng (để trống 1 khe Cross).',
        alg: "Lw' U' L U Lw",
        note: 'Đặt tâm trắng sang bên trái (L) để tay phải tự do ghép cặp wing bằng R/U/F rồi nhét vào khe Cross bằng Lw/L.'
      },
      {
        id: '4x4-yau-3',
        title: 'Bước 3: Giải 4 tâm còn lại (chỉ dùng Rw, U, R)',
        summary: 'Giữ nguyên 2 tâm đầu và 3 cạnh Cross bên trái, hoàn thiện 4 tâm giữa theo đúng vòng màu (Xanh lá → Đỏ → Xanh dương → Cam).',
        alg: "Rw U Rw' U Rw U2 Rw'",
        note: 'Tuyệt đối không xoay L khi đang làm 4 tâm giữa để tránh làm hỏng 3 cạnh Cross đã đặt sẵn.'
      },
      {
        id: '4x4-yau-4',
        title: 'Bước 4: Ghép cạnh Cross thứ 4 & hoàn tất Cross đáy',
        summary: 'Tìm 2 mảnh của cạnh Cross cuối cùng, ghép lại rồi chèn vào khe trống còn lại trên mặt Trắng, sau đó xoay đưa Cross xuống đáy (D).',
        alg: "U' R U' R' Uw' F' U F Uw",
        note: 'Sau bước này, toàn bộ 6 tâm và 4 cạnh Cross đáy (D) đã hoàn chỉnh — bạn không cần nhìn mặt D nữa.'
      },
      {
        id: '4x4-yau-5',
        title: 'Bước 5: Ghép 8 cạnh còn lại (3-2-3 Edge Pairing)',
        summary: 'Dùng thao tác trượt Uw\' → chèn 3 cặp cạnh nối tiếp → trả Uw để ghép một lúc 3 bộ cạnh, lặp lại để xử lý 8 cạnh cuối (L2E nếu cần).',
        alg: "Uw' R U R' U' R' F R F' Uw",
        note: 'Kỹ thuật 3-2-3 giúp giảm số lần dừng tìm mảnh; nếu còn 2 cạnh cuối bị lệch, áp dụng ngay công thức L2E.'
      },
      {
        id: '4x4-yau-6',
        title: 'Bước 6: Giải 3×3 (F2L → OLL → PLL) & xử lý Parity',
        summary: 'Cross đáy đã sẵn sàng! Giải thẳng F2L → OLL → PLL bằng các lượt ngoài; nếu gặp số cạnh vàng lẻ hoặc 2 cạnh đổi chỗ, chạy OLL/PLL Parity.',
        alg: '2R2 U2 2R2 Uw2 2R2 Uw2',
        note: 'Nhận diện sớm OLL Parity ngay khi xong cặp F2L thứ 4 sẽ tiết kiệm đáng kể thời gian chuyển tiếp.'
      }
    ]
  },
  {
    id: '4x4-reduction',
    size: 4,
    name: 'Phương pháp Reduction (4×4)',
    badge: '3 bước • Cơ bản & Trực quan',
    intro: 'Reduction quy đổi Rubik 4×4 về trạng thái tương đương 3×3 bằng cách giải tuần tự toàn bộ 6 tâm rồi ghép đủ 12 bộ cạnh.',
    steps: [
      {
        id: '4x4-red-1',
        title: 'Bước 1: Giải toàn bộ 6 tâm 2×2',
        summary: 'Giải hai tâm đối diện trước (Trắng/Vàng), sau đó giải lần lượt 4 tâm quanh trục giữa đúng theo quy ước màu WCA.',
        alg: "Rw U2 Rw' U' Rw U Rw'",
        note: 'Với cube chẵn 4×4 không có tâm cố định, hãy nhớ quy tắc mặt đối diện: Trắng↔Vàng, Đỏ↔Cam, Xanh lá↔Xanh dương.'
      },
      {
        id: '4x4-red-2',
        title: 'Bước 2: Ghép 12 bộ cạnh (Slice-Flip-Slice)',
        summary: 'Trượt lớp giữa Uw để ghép cặp wing đồng màu, cất cạnh đã ghép lên tầng U/D bằng cạnh chưa ghép rồi trượt Uw\' trả tâm về.',
        alg: "Uw' R U R' U' R' F R F' Uw",
        note: 'Ở 2 cạnh cuối cùng (L2E), sử dụng chuỗi L2E giữ nguyên tầng D để ghép trọn vẹn cả 12 cạnh.'
      },
      {
        id: '4x4-red-3',
        title: 'Bước 3: Giải như 3×3 & sửa Parity nếu có',
        summary: 'Khi 6 tâm và 12 cạnh đã thành khối, chỉ xoay các mặt ngoài như 3×3; xử lý OLL Parity hoặc PLL Parity nếu xuất hiện.',
        alg: "Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2",
        note: 'Luôn kiểm tra kỹ thứ tự màu 4 tâm bên ở Bước 1; sai vị trí tâm sẽ khiến không thể giải tiếp ở bước 3×3.'
      }
    ]
  },
  {
    id: '4x4-hoya',
    size: 4,
    name: 'Phương pháp Hoya (4×4)',
    badge: '5 bước • Cross tự do',
    intro: 'Hoya hoàn thiện 4 tâm đầu trước khi dựng toàn bộ 4 cạnh Cross, giúp không gian chuyển cạnh Cross thoáng hơn mà vẫn tận dụng lookahead.',
    steps: [
      {
        id: '4x4-hoya-1',
        title: 'Bước 1: Giải 4 tâm đầu (D, B, L, R)',
        summary: 'Giải 2 tâm đối diện đầu tiên, sau đó giải thêm 2 tâm kề nhau để chừa lại hai mặt liền kề (F và U) làm vùng tự do cho Cross.',
        alg: "Rw U Rw' U Rw U2 Rw'",
        note: 'Giữ hai tâm chưa giải ở mặt F và mặt U giúp bạn ghép cạnh Cross thoải mái bằng F, U và Uw.'
      },
      {
        id: '4x4-hoya-2',
        title: 'Bước 2: Ghép và đặt đủ 4 cạnh Cross vào D',
        summary: 'Tận dụng hai mặt F và U chưa có tâm để ghép nhanh cả 4 cạnh Cross rồi đẩy xuống đúng khe ở mặt đáy (D).',
        alg: "Uw' R U' R' Uw F2",
        note: 'Điểm mạnh của Hoya là xong Cross trọn vẹn ngay trước khi giải 2 tâm cuối, không bị kẹt 1 cạnh như Yau.'
      },
      {
        id: '4x4-hoya-3',
        title: 'Bước 3: Giải 2 tâm cuối (F và U)',
        summary: 'Giữ nguyên 4 tâm và Cross đã có bằng các lượt chỉ dùng mặt ngoài và cặp trả Rw/U để hoàn tất 2 tâm cuối cùng.',
        alg: "Rw U2 Rw' U' Rw U Rw'",
        note: 'Mọi thao tác ở đây đều giữ các cạnh Cross an toàn ở đáy (D).'
      },
      {
        id: '4x4-hoya-4',
        title: 'Bước 4: Ghép 8 cạnh còn lại',
        summary: 'Áp dụng Free-slice hoặc 3-2-3 Edge Pairing để ghép nốt 4 cạnh tầng giữa và 4 cạnh tầng trên.',
        alg: '2R2 F2 U2 2R2 U2 F2 2R2',
        note: 'Khi chỉ còn 2 cạnh cuối ở tầng U, dùng các công thức L2E bảo toàn tầng D để hoàn tất.'
      },
      {
        id: '4x4-hoya-5',
        title: 'Bước 5: Giải 3×3 & xử lý Parity',
        summary: 'Chuyển thẳng sang F2L → OLL → PLL như 3×3 và sửa OLL/PLL Parity khi gặp.',
        alg: '2R2 U2 2R2 Uw2 2R2 Uw2',
        note: 'Vì Cross đã định hình từ Bước 2, bạn có thể quan sát cặp F2L đầu tiên ngay trong lúc ghép cạnh cuối.'
      }
    ]
  }
];

export const METHOD_GUIDES_5X5 = [
  {
    id: '5x5-yau',
    size: 5,
    name: 'Phương pháp Yau5 (5×5)',
    badge: '6 bước • Chuyển tiếp F2L nhanh',
    intro: 'Yau5 đưa ý tưởng Cross sớm lên Rubik 5×5: dựng 2 tâm đầu, 3 cạnh Cross, 4 tâm còn lại rồi dùng Freeslice cho 8 bộ cạnh cuối.',
    steps: [
      {
        id: '5x5-yau-1',
        title: 'Bước 1: Giải 2 tâm 3×3 đối diện (Trắng & Vàng)',
        summary: 'Xây thanh tâm 1×3 ở giữa (kèm tâm cố định) rồi ghép hai thanh 1×3 hai bên để tạo mặt tâm 3×3 đầu tiên và đối diện.',
        alg: "Rw U2 Rw' U' Rw U Rw'",
        note: 'Trên 5×5 các tâm giữa đã cố định màu, giúp bạn không lo nhầm thứ tự tâm đối diện.'
      },
      {
        id: '5x5-yau-2',
        title: 'Bước 2: Ghép 3 bộ cạnh Cross (3 mảnh/cạnh)',
        summary: 'Ghép mảnh giữa (midge) với 2 wing cùng màu cho 3 cạnh của mặt Trắng và đặt sẵn vào mặt L.',
        alg: "2R U R' U' 2R' U R U'",
        note: 'Để trống đúng 1 khe trên mặt Trắng để còn không gian xoay lớp giữa khi giải 4 tâm tiếp theo.'
      },
      {
        id: '5x5-yau-3',
        title: 'Bước 3: Giải 4 tâm 3×3 còn lại',
        summary: 'Giữ 3 cạnh Cross bên trái, dùng các lượt Rw, 3Rw, U và R để dựng lần lượt 4 tâm giữa đúng với tâm cố định.',
        alg: "Rw U Rw' U Rw U2 Rw'",
        note: 'Tạo từng thanh 1×3 quanh tâm giữa cố định rồi đẩy vào vị trí, giống cách mở rộng từ 4×4.'
      },
      {
        id: '5x5-yau-4',
        title: 'Bước 4: Ghép cạnh Cross thứ 4 & đưa Cross xuống D',
        summary: 'Hoàn thiện bộ 3 mảnh của cạnh Cross cuối, chèn vào khe trống trên mặt Trắng rồi xoay đưa toàn bộ Cross xuống đáy (D).',
        alg: "R U' R' 2U' R U R' 2U",
        note: 'Trong Yau5, có thể ghép luôn vài cặp F2L nếu thuận mắt trước khi chuyển sang Freeslice.'
      },
      {
        id: '5x5-yau-5',
        title: 'Bước 5: Ghép 8 bộ cạnh còn lại (Freeslice + L2E)',
        summary: 'Ghép 4 cạnh tầng giữa bằng Freeslice (xoay 2U/2D tự do), trả tâm về chuẩn rồi xử lý 4 cạnh cuối và L2E 5×5.',
        alg: '2R2 F2 U2 2R2 U2 F2 2R2',
        note: '5×5 không có PLL Parity nhưng có Edge/Wing Parity ở L2E — xử lý dứt điểm trước khi vào bước 3×3.'
      },
      {
        id: '5x5-yau-6',
        title: 'Bước 6: Giải phần 3×3 cuối cùng',
        summary: 'Chỉ sử dụng các lượt mặt ngoài (U, D, R, L, F, B) để giải F2L → OLL → PLL như Rubik 3×3 chuẩn.',
        alg: "Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2",
        note: 'Nếu quên kiểm tra cạnh UF ở Bước 5 và còn sót Edge Parity, công thức lật wing đơn vẫn xử lý được ở bước này.'
      }
    ]
  },
  {
    id: '5x5-reduction',
    size: 5,
    name: 'Phương pháp Reduction + Freeslice (5×5)',
    badge: '3 bước • Tiêu chuẩn thi đấu',
    intro: 'Phương pháp chuẩn mực cho 5×5: giải 6 tâm 3×3, ghép 8 cạnh đầu bằng Freeslice rồi hoàn tất 4 cạnh cuối (L4E/L2E) trước khi giải 3×3.',
    steps: [
      {
        id: '5x5-red-1',
        title: 'Bước 1: Giải toàn bộ 6 tâm 3×3',
        summary: 'Ghép các thanh tâm 1×3 theo thứ tự: 2 tâm đối diện trước, 2 tâm kề tiếp theo, và cuối cùng là 2 tâm cuối bằng commutator.',
        alg: "Rw U2 Rw' U' Rw U Rw'",
        note: 'Vì 5×5 là cube lẻ, 6 viên tâm chính giữa cố định sẽ chỉ dẫn chính xác màu của từng mặt.'
      },
      {
        id: '5x5-red-2',
        title: 'Bước 2: Ghép 12 bộ cạnh (Freeslice & L2E)',
        summary: 'Dùng Freeslice để ghép nhanh 8 cạnh đầu mà không cần trả tâm ngay; sau đó trả tâm thẳng hàng và giải 4 cạnh cuối (L4E/L2E).',
        alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
        note: 'Đây là bước chiếm nhiều thời gian nhất trên 5×5 — hãy luyện nhìn trước mảnh midge để không bị khựng tay.'
      },
      {
        id: '5x5-red-3',
        title: 'Bước 3: Giải 3×3 (Không có PLL Parity)',
        summary: 'Khi cả 6 tâm và 12 cạnh đã thành khối chuẩn, giải hoàn toàn như Rubik 3×3 (CFOP/Roux).',
        alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
        note: 'Ưu điểm lớn của mọi cube lẻ (5×5, 7×7) là không bao giờ gặp PLL Parity ở cuối bài giải.'
      }
    ]
  }
];
