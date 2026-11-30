// Dữ liệu 21 công thức PLL chuẩn (từ pll-attack-trainer + biến thể & ghi chú nhận diện)

export const PLL_GROUPS = [
  'Hoán vị cạnh (EPLL)',
  'Hoán vị góc',
  'Đổi chỗ kề',
  'Đổi chỗ chéo',
  'G perm'
];

export const PLL_DATA = [
  // Hoán vị cạnh (EPLL)
  {
    id: 'Ua',
    name: 'Ua Perm',
    group: 'Hoán vị cạnh (EPLL)',
    alg: "M2 U M U2 M' U M2",
    alts: ["R U' R U R U R U' R' U' R2", "R2 U' R' U' R U R U R U' R"],
    notes: 'Thanh 3 sticker cùng màu ở mặt sau (B), 3 cạnh còn lại xoay ngược chiều kim đồng hồ.'
  },
  {
    id: 'Ub',
    name: 'Ub Perm',
    group: 'Hoán vị cạnh (EPLL)',
    alg: "M2 U' M U2 M' U' M2",
    alts: ["R' U R' U' R' U' R' U R U R2", "R2 U R U R' U' R' U' R' U R'"],
    notes: 'Thanh 3 sticker cùng màu ở mặt sau (B), 3 cạnh còn lại xoay theo chiều kim đồng hồ.'
  },
  {
    id: 'H',
    name: 'H Perm',
    group: 'Hoán vị cạnh (EPLL)',
    alg: 'M2 U M2 U2 M2 U M2',
    alts: ["R2 U2 R U2 R2 U2 R2 U2 R U2 R2"],
    notes: 'Mọi góc đã đúng màu từng cặp; 4 cạnh đổi chéo đối diện nhau (F↔B, L↔R).'
  },
  {
    id: 'Z',
    name: 'Z Perm',
    group: 'Hoán vị cạnh (EPLL)',
    alg: "M' U M2 U M2 U M' U2 M2",
    alts: ["M2 U M2 U M' U2 M2 U2 M' U2", "R' U' R U' R U R U' R' U R U R2 U' R'"],
    notes: '4 góc đã đúng; 2 cặp cạnh kề đổi chéo nhau (UF↔UR và UL↔UB).'
  },

  // Hoán vị góc
  {
    id: 'Aa',
    name: 'Aa Perm',
    group: 'Hoán vị góc',
    alg: "x R' U R' D2 R U' R' D2 R2 x'",
    alts: ["l' U R' D2 R U' R' D2 R2 x'", "R' F R' B2 R F' R' B2 R2"],
    notes: 'Khối 2×2 góc-cạnh ở phía sau-trái (UBL), đèn pha (headlights) bên trái/sau.'
  },
  {
    id: 'Ab',
    name: 'Ab Perm',
    group: 'Hoán vị góc',
    alg: "x R2 D2 R U R' D2 R U' R x'",
    alts: ["l' R' D2 R U R' D2 R U' R B'"],
    notes: 'Khối 2×2 ở phía trước-trái (UFL), ngược chiều với Aa.'
  },
  {
    id: 'E',
    name: 'E Perm',
    group: 'Hoán vị góc',
    alg: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    alts: ["R2 U R' U' y R U R' U' R U R' U' R U R' y' R U' R2"],
    notes: '4 cạnh đã đúng theo tâm tương ứng nhưng 2 cặp góc đối xứng mặt F/B đổi chỗ cho nhau (không có headlights).'
  },

  // Đổi chỗ kề
  {
    id: 'T',
    name: 'T Perm',
    group: 'Đổi chỗ kề',
    alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
    alts: ["R2 U R2 U' R2 U' D R2 U' R2 U R2 D'"],
    notes: 'Đèn pha ở bên trái (L), hai thanh 2 sticker ở F và B (gần góc UFL/UBL); đổi 2 góc phải & 2 cạnh L↔R.'
  },
  {
    id: 'F',
    name: 'F Perm',
    group: 'Đổi chỗ kề',
    alg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
    alts: ["y2 R' U2 R' d' R' F' R2 U' R' U R' F R U' F"],
    notes: '1 thanh 3 sticker dài trọn mặt bên trái (L), không có đèn pha ở các mặt còn lại.'
  },
  {
    id: 'Ja',
    name: 'Ja Perm',
    group: 'Đổi chỗ kề',
    alg: "x R2 F R F' R U2 r' U r U2 x'",
    alts: ["L' U' L F L' U' L U L F' L2 U L", "R' U L' U2 R U' R' U2 R L"],
    notes: 'Thanh 3 sticker bên trái (hoặc trước), kèm một cặp 2×1 đối xứng kiểu chữ J ngược.'
  },
  {
    id: 'Jb',
    name: 'Jb Perm',
    group: 'Đổi chỗ kề',
    alg: "R U R' F' R U R' U' R' F R2 U' R'",
    alts: ["R U2 R' U' R U2 L' U R' U' L"],
    notes: 'Thanh 3 sticker ở bên trái (L) và 2 cặp 2 sticker ở mặt F và R.'
  },
  {
    id: 'Ra',
    name: 'Ra Perm',
    group: 'Đổi chỗ kề',
    alg: "R U' R' U' R U R D R' U' R D' R' U2 R'",
    alts: ["L U2 L' U2 L F' L' U' L U L F L2"],
    notes: 'Đèn pha bên trái (L), cặp 2×1 nằm ở phía trước-phải (FR).'
  },
  {
    id: 'Rb',
    name: 'Rb Perm',
    group: 'Đổi chỗ kề',
    alg: "R2 F R U R U' R' F' R U2 R' U2 R",
    alts: ["R' U2 R U2 R' F R U R' U' R' F' R2"],
    notes: 'Đèn pha ở mặt sau (B) hoặc bên trái, cặp 2×1 nối ở phía trước-trái.'
  },

  // Đổi chỗ chéo
  {
    id: 'V',
    name: 'V Perm',
    group: 'Đổi chỗ chéo',
    alg: "R U' R U R' D R D' R U' D R2 U R2 D' R2",
    alts: ["R' U R' U' y R' F' R2 U' R' U R' F R F"],
    notes: 'Khối 2×2 ở góc trước-trái (UFL), không có đèn pha ở bất kỳ mặt nào.'
  },
  {
    id: 'Y',
    name: 'Y Perm',
    group: 'Đổi chỗ chéo',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    alts: ["F R' F R2 U' R' U' R U R' F' R U R' U' F'"],
    notes: 'Hai thanh 2×1 tạo chữ V quanh góc UFL (mặt F và L), góc UFR cô lập.'
  },
  {
    id: 'Na',
    name: 'Na Perm',
    group: 'Đổi chỗ chéo',
    alg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    alts: ["z U R' D R2 U' R D' U R' D R2 U' R D' z'"],
    notes: '4 mặt đều có cặp 2×1 nằm bên phải (cặp 2 sticker nằm phía phải mỗi mặt).'
  },
  {
    id: 'Nb',
    name: 'Nb Perm',
    group: 'Đổi chỗ chéo',
    alg: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
    alts: ["z D' R U' R2 D R' U D' R U' R2 D R' U z'"],
    notes: '4 mặt đều có cặp 2×1 nằm bên trái (đối xứng gương của Na).'
  },

  // G perm
  {
    id: 'Ga',
    name: 'Ga Perm',
    group: 'G perm',
    alg: "R2 U R' U R' U' R U' R2 U' D R' U R D'",
    alts: ["R2 u R' U R' U' R u' R2 y' R' U R"],
    notes: 'Đèn pha bên trái (L), thanh 2×1 ở mặt trước-phải (FR).'
  },
  {
    id: 'Gb',
    name: 'Gb Perm',
    group: 'G perm',
    alg: "R' U' R U D' R2 U R' U R U' R U' R2 D",
    alts: ["F' U' F R2 u R' U R U' R u' R2"],
    notes: 'Đèn pha bên trái (L), thanh 2×1 ở mặt sau-phải (BR).'
  },
  {
    id: 'Gc',
    name: 'Gc Perm',
    group: 'G perm',
    alg: "R2 U' R U' R U R' U R2 U D' R U' R' D",
    alts: ["R2 u' R U' R U R' u R2 y R U' R'"],
    notes: 'Đèn pha bên trái (L), thanh 2×1 ở mặt sau-trái (BL).'
  },
  {
    id: 'Gd',
    name: 'Gd Perm',
    group: 'G perm',
    alg: "R U R' U' D R2 U' R U' R' U R' U R2 D'",
    alts: ["R U R' y' R2 u' R U' R' U R' u R2"],
    notes: 'Đèn pha bên trái (L), thanh 2×1 ở mặt trước-trái (FL).'
  }
];

export const ATTACK_ORDER = [
  'Aa', 'Ab', 'E', 'F',
  'Ga', 'Gb', 'Gc', 'Gd',
  'H', 'Ja', 'Jb',
  'Na', 'Nb', 'Ra', 'Rb',
  'T', 'Ua', 'Ub', 'V', 'Y', 'Z'
];
