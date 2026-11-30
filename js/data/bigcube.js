// Dữ liệu Parity & L2E (Last 2 Edges) cho Cube 4×4 và 5×5

export const PARITY_4X4 = [
  {
    id: '4x4 OLL Parity',
    name: 'OLL Parity (Lật 1 cặp cạnh UF)',
    group: '4×4 Parity',
    alg: "Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2",
    alts: [
      "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
      "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2"
    ],
    notes: 'Xảy ra khi số cạnh ở tầng U hướng đúng màu là số lẻ (1 hoặc 3 cạnh). Bản chính không cần xoay cube (x); bản Lucas có nhịp Rw/U2 quen thuộc.'
  },
  {
    id: '4x4 PLL Parity (Opp)',
    name: 'PLL Parity (Đổi 2 cặp cạnh đối diện UF↔UB)',
    group: '4×4 Parity',
    alg: '2R2 U2 2R2 Uw2 2R2 Uw2',
    alts: ['2R2 U2 2R2 Uw2 2R2 2U2'],
    notes: 'Hoán vị 2 cạnh đối diện UF và UB mà không làm xáo trộn tầng D hay các góc (ngoại trừ thế H/Z tương ứng). Cực ngắn chỉ 6 bước.'
  },
  {
    id: '4x4 PLL Parity (Adj)',
    name: 'PLL Parity (Đổi 2 cặp cạnh kề UF↔UR)',
    group: '4×4 Parity',
    alg: "R U R' U' 2R2 U2 2R2 Uw2 2R2 Uw2 U' R U' R'",
    notes: 'Áp dụng setup R U R\' U\' quanh PLL Parity chuẩn để đổi 2 cạnh kề nhau trên tầng U.'
  },
  {
    id: '4x4 PLL Parity (Diag)',
    name: 'PLL Parity (Đổi 2 góc chéo + 2 cạnh)',
    group: '4×4 Parity',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F' 2R2 U2 2R2 Uw2 2R2 Uw2",
    notes: 'Kết hợp Y-Perm và PLL Parity khi gặp thế đổi 2 góc không tồn tại trên 3×3 thông thường.'
  }
];

export const L2E_4X4 = [
  {
    id: '4x4 L2E 1',
    name: 'L2E 1 — Slice-Flip-Slice (Thanh lệch trên U)',
    group: '4×4 L2E',
    alg: "Uw' R U R' U' R' F R F' Uw",
    alts: ["Uw R U R' U' R' F R F' Uw'"],
    notes: 'Khi 2 cạnh cuối nằm ở tầng trên và các wing bị lệch chéo: trượt lớp Uw\', lật cụm cạnh bằng T-OLL để giữ nguyên tầng D rồi trả Uw về.'
  },
  {
    id: '4x4 L2E 2',
    name: 'L2E 2 — Đổi chéo 2 cặp wing đối diện (UF↔UB)',
    group: '4×4 L2E',
    alg: '2R2 F2 U2 2R2 U2 F2 2R2',
    notes: 'Hai cạnh UF và UB có hai cặp wing đối diện hoán đổi cho nhau; giữ nguyên toàn bộ 6 tâm, 8 góc và tầng D.'
  },
  {
    id: '4x4 L2E 3',
    name: 'L2E 3 — Hoán vị 2 wing đơn (Single Wing Swap)',
    group: '4×4 L2E',
    alg: "2R U2 2R U2 F2 2R F2 2L' U2 2L U2 2R2",
    notes: 'Đổi đúng 2 mảnh wing giữa UF và UB mà không đụng đến tâm, góc hay tầng D — cực hữu ích khi kết thúc Yau.'
  },
  {
    id: '4x4 L2E 4',
    name: 'L2E 4 — Chu trình 3 wing (UF ↔ FR ↔ FL)',
    group: '4×4 L2E',
    alg: "R U' R' 2U' R U R' 2U",
    alts: ["2R U R' U' 2R' U R U'"],
    notes: 'Commutator 8 bước luân chuyển 3 mảnh wing quanh mặt trước-trên, giữ nguyên toàn bộ tầng D và các tâm đã giải.'
  }
];

export const PARITY_5X5 = [
  {
    id: '5x5 Edge Parity (Rw)',
    name: 'Edge Parity (Lật 2 wing ngoài cùng của UF)',
    group: '5×5 Parity',
    alg: "Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2",
    alts: ["2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2"],
    notes: 'Thế parity đặc trưng của 5×5 khi cạnh cuối cùng ở UF có mảnh giữa (midge) đúng hướng nhưng 2 mảnh wing hai bên bị lật ngược. Bản phụ 2R2 không đổi góc/cạnh khác.'
  },
  {
    id: '5x5 Wing Parity (Single Swap)',
    name: 'Single Wing Swap (Đổi 2 wing giữa UF và UB)',
    group: '5×5 Parity',
    alg: "2R U2 2R U2 F2 2R F2 2L' U2 2L U2 2R2",
    alts: ["Rw U2 Rw U2 F2 Rw F2 Lw' U2 Lw U2 Rw2"],
    notes: 'Khi 2 cạnh cuối ở UF và UB chỉ còn đúng 1 cặp wing lệch chỗ; bản chính dùng lớp trong 2R/2L giúp giữ nguyên 100% tâm và góc.'
  }
];

export const L2E_5X5 = [
  {
    id: '5x5 L2E 1',
    name: 'L2E 1 — Lật 2 wing đơn tại chỗ (Pure UF Flip)',
    group: '5×5 L2E',
    alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
    notes: 'Đảo ngược đúng 2 wing của cạnh UF quanh mảnh giữa (midge), giữ nguyên hoàn toàn các tâm, góc và tầng D.'
  },
  {
    id: '5x5 L2E 2',
    name: 'L2E 2 — Hoán vị 2 wing đối xứng (UF ↔ UB)',
    group: '5×5 L2E',
    alg: "2R U2 2R U2 F2 2R F2 2L' U2 2L U2 2R2",
    notes: 'Trường hợp 1 wing bên trái của UF đổi chỗ với 1 wing tương ứng ở UB; hoàn tất ngay mà không phá tâm.'
  },
  {
    id: '5x5 L2E 3',
    name: 'L2E 3 — Đổi chéo 2 cặp wing (Checkerboard)',
    group: '5×5 L2E',
    alg: '2R2 F2 U2 2R2 U2 F2 2R2',
    notes: 'Hai cạnh cuối UF và UB cùng có cả hai wing lệch sang cạnh đối diện; chỉ cần 7 bước cực gọn.'
  },
  {
    id: '5x5 L2E 4',
    name: 'L2E 4 — Chu trình 3 wing (UF ↔ FR ↔ FL)',
    group: '5×5 L2E',
    alg: "R U' R' 2U' R U R' 2U",
    alts: ["2R U R' U' 2R' U R U'"],
    notes: 'Dùng commutator 2U\' để ghép nhanh mảnh wing cuối cùng vào đúng bộ cạnh mà không làm hỏng tầng D.'
  }
];
