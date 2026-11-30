// Dữ liệu 15 công thức LSE (Last Six Edges) cho Roux: chỉ dùng M và U, bảo toàn 2 block trái-phải & 4 góc U

export const LSE_GROUPS = [
  'EO',
  'UL/UR',
  '4C'
];

export const LSE_DATA = [
  // EO - Step 4a (5)
  {
    id: 'LSE EO-1',
    name: '4a: Arrow (Mũi tên 3U + 1D)',
    group: 'EO',
    alg: "U' M' U M'",
    alts: ["U M' U' M'"],
    notes: 'Thế mũi tên kinh điển: 3 cạnh xấu ở tầng U và 1 cạnh xấu ở mặt đáy DF.'
  },
  {
    id: 'LSE EO-2',
    name: '4a: 4 cạnh xấu trên U (4-Flip U)',
    group: 'EO',
    alg: "M' U2 M' U2 M' U M' U'",
    alts: [],
    notes: 'Cả 4 cạnh tầng U đều bị lật sai; đưa về thế Arrow rồi giải gọn bằng M/U.'
  },
  {
    id: 'LSE EO-3',
    name: '4a: 2 cạnh đối trên U (Line)',
    group: 'EO',
    alg: "M' U M' U2 M' U M'",
    alts: [],
    notes: '2 cạnh xấu đối diện trên tầng U (tạo đường thẳng) kết hợp 2 cạnh đáy.'
  },
  {
    id: 'LSE EO-4',
    name: '4a: 2 cạnh kề trên U + 2 cạnh D',
    group: 'EO',
    alg: "U' M' U' M' U M' U M'",
    alts: [],
    notes: '2 cạnh xấu kề nhau trên U và 2 cạnh xấu ở tầng D (DF, DB).'
  },
  {
    id: 'LSE EO-5',
    name: '4a: 6-Flip (Toàn bộ 6 cạnh bị lật)',
    group: 'EO',
    alg: "M' U M' U M' U2 M' U' M' U' M' U2",
    alts: [],
    notes: 'Tất cả 6 cạnh thuộc tầng M và U đều lật ngược; tách thành hai nhịp Arrow.'
  },

  // UL/UR - Step 4b (5)
  {
    id: 'LSE LR-1',
    name: '4b: Chèn UL/UR từ UF & UB (ngược)',
    group: 'UL/UR',
    alg: "M2 U' M' U2 M U' M2",
    alts: [],
    notes: 'Đưa cặp cạnh UL và UR vào đúng hai bên mặt L và R bằng M2.'
  },
  {
    id: 'LSE LR-2',
    name: '4b: Đưa UL/UR từ đáy DF & DB lên U',
    group: 'UL/UR',
    alg: "U2 M2 U2",
    alts: ["M2 U2 M2 U2"],
    notes: 'Hai cạnh UL và UR đang kẹt ở tầng đáy, dùng U2 M2 U2 để bật lên đúng vị trí.'
  },
  {
    id: 'LSE LR-3',
    name: '4b: Đổi cạnh tầng M & U (hướng phải)',
    group: 'UL/UR',
    alg: "M' U M2 U2 M U M2",
    alts: [],
    notes: 'Kết nối cạnh UL/UR khi một cạnh ở tầng U và một cạnh ở DF/DB.'
  },
  {
    id: 'LSE LR-4',
    name: '4b: Đổi cạnh tầng M & U (hướng trái)',
    group: 'UL/UR',
    alg: "M U' M2 U2 M' U' M2",
    alts: [],
    notes: 'Biến thể đối xứng của LSE LR-3 khi cần đảo chiều xoay U.'
  },
  {
    id: 'LSE LR-5',
    name: '4b: Chèn UL/UR từ UF & UB (thuận)',
    group: 'UL/UR',
    alg: "M2 U M' U2 M U M2",
    alts: [],
    notes: 'Đảo hướng U của LSE LR-1 để giải trực tiếp theo chiều thuận.'
  },

  // 4C - Step 4c (5)
  {
    id: 'LSE 4C-1',
    name: '4c: Chu trình 3 cạnh M (U2 M\' U2 M)',
    group: '4C',
    alg: "U2 M' U2 M",
    alts: [],
    notes: 'Hoán vị vòng tròn 3 cạnh trên lát cắt M trong 4 bước cực nhanh.'
  },
  {
    id: 'LSE 4C-2',
    name: '4c: Chu trình 3 cạnh M (M\' U2 M U2)',
    group: '4C',
    alg: "M' U2 M U2",
    alts: ["M U2 M' U2"],
    notes: 'Chu trình 3 cạnh ngược chiều của LSE 4C-1.'
  },
  {
    id: 'LSE 4C-3',
    name: '4c: Đổi cặp đối diện UF↔UB & DF↔DB',
    group: '4C',
    alg: "M2 U2 M2 U2",
    alts: [],
    notes: 'Hoán vị đồng thời hai cặp cạnh đối diện trên mặt U và D.'
  },
  {
    id: 'LSE 4C-4',
    name: '4c: H-Perm trên hệ M/U',
    group: '4C',
    alg: "M2 U M2 U2 M2 U M2",
    alts: [],
    notes: 'Đổi chéo 4 cạnh trên tầng U (tương đương H Perm nhưng giữ trọn block).'
  },
  {
    id: 'LSE 4C-5',
    name: '4c: Z-Perm trên hệ M/U',
    group: '4C',
    alg: "U' M' U M2 U M2 U M' U2 M2",
    alts: [],
    notes: 'Đổi chéo 2 cặp cạnh kề trên tầng U hoàn toàn bằng M và U.'
  }
];
