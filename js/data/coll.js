// Dữ liệu 40 công thức COLL chuẩn theo 7 nhóm OCLL (bảo toàn F2L & giữ 4 cạnh U định hướng đúng)

export const COLL_GROUPS = [
  'H',
  'Pi',
  'U',
  'T',
  'L',
  'Sune',
  'Antisune'
];

export const COLL_DATA = [
  // H (4)
  {
    id: 'COLL H1',
    name: 'H - Columns (Cùng màu đối)',
    group: 'H',
    alg: "R U2 R' U' R U R' U' R U' R'",
    alts: ["F R U R' U' R U R' U' R U R' U' F'"],
    notes: '2 đèn pha ở F và B; 2 cặp góc bên trái và bên phải cùng màu tạo thành 2 cột dọc.'
  },
  {
    id: 'COLL H2',
    name: 'H - Rows (Đối lập trước/sau)',
    group: 'H',
    alg: "F R U' R' U R U2 R' U' R U R' U' F'",
    alts: ["R U2 R' U' R U R' U' R U' R' U2 R U R' U' R' F R2 U' R' U' R U R' F'"],
    notes: '2 đèn pha F/B, hai góc mặt F (và B) cùng cặp đối lập nhưng trái/phải đổi chỗ theo hàng ngang.'
  },
  {
    id: 'COLL H3',
    name: 'H - Forward Slash (Chéo thuận)',
    group: 'H',
    alg: "R U R' U R U L' U R' U' L",
    alts: ["L' U' L U' L' U' R U' L U R'"],
    notes: 'Một góc F/R tạo thanh đối xứng chéo từ trước-trái ra sau-phải.'
  },
  {
    id: 'COLL H4',
    name: 'H - Diagonal (Đổi chéo góc)',
    group: 'H',
    alg: "R U2 R' U' R U R' U' R U' R' F R U' R' U' R U R' F' R U R' U' R' F R F'",
    alts: ["x' R U' R' D R U R' D' R U R' D R U' R' D' x R U2 R' U' R U R' U' R U' R'"],
    notes: 'Không có thanh màu kề nào ở cả 4 góc xung quanh (hoán vị chéo toàn bộ góc).'
  },

  // Pi (6)
  {
    id: 'COLL Pi1',
    name: 'Pi - Same / Pure (Bruno)',
    group: 'Pi',
    alg: "R U2 R2 U' R2 U' R2 U2 R",
    alts: ["f R U R' U' f' F R U R' U' F'"],
    notes: 'Đèn pha bên trái (L), cặp 2 góc mặt F và B trùng màu từng cặp đối diện.'
  },
  {
    id: 'COLL Pi2',
    name: 'Pi - Right Bar (Thanh bên phải)',
    group: 'Pi',
    alg: "F U R U' R' U R U2 R' U' R U R' F'",
    alts: [],
    notes: 'Đèn pha bên trái (L), 2 góc bên phải (UFR/UBR) cùng màu tạo thanh dọc.'
  },
  {
    id: 'COLL Pi3',
    name: 'Pi - Diagonal (Đổi chéo)',
    group: 'Pi',
    alg: "R U D' R U R' D R2 U' R' U' R2 U2 R",
    alts: [],
    notes: 'Đèn pha ở L nhưng màu hai góc đèn pha trái ngược nhau; 2 góc phải không tạo thanh.'
  },
  {
    id: 'COLL Pi4',
    name: 'Pi - Back Slash (Chéo sau)',
    group: 'Pi',
    alg: "R U R' U' R' F R2 U R' U' R U R' U' F'",
    alts: [],
    notes: '2 góc bên phải đối màu nhau, góc UFL và UBR cùng màu tạo nét chéo về sau.'
  },
  {
    id: 'COLL Pi5',
    name: 'Pi - Front Slash (Chéo trước)',
    group: 'Pi',
    alg: "R U' L' U R' U L U L' U L",
    alts: ["L' U R U' L U' R' U' R U' R'"],
    notes: 'Góc UFR và UBL cùng màu tạo nét chéo về trước, 2 góc đèn pha L cùng màu.'
  },
  {
    id: 'COLL Pi6',
    name: 'Pi - Columns (Hai cột)',
    group: 'Pi',
    alg: "R' F2 R U2 R U2 R' F2 U' R U' R'",
    alts: [],
    notes: '2 góc đèn pha L cùng màu nhưng 2 góc phải đối màu tương tự thế Columns.'
  },

  // U (6)
  {
    id: 'COLL U1',
    name: 'U - Pure / Opposite',
    group: 'U',
    alg: "R' U' R U' R' U2 R2 U R' U R U2 R'",
    alts: [],
    notes: '2 góc sau đúng hướng; mặt F có đèn pha cùng màu, 2 sticker phía sau đối màu.'
  },
  {
    id: 'COLL U2',
    name: 'U - Diagonal (Đổi chéo)',
    group: 'U',
    alg: "R' U2 R F U' R' U' R U F'",
    alts: [],
    notes: '2 sticker ở F đối màu với nhau và 2 sticker mặt U ở B cũng đối màu nhau.'
  },
  {
    id: 'COLL U3',
    name: 'U - Front Slash (Chéo trước)',
    group: 'U',
    alg: "R2 D R' U2 R D' R' U2 R'",
    alts: [],
    notes: 'Cặp góc F tạo thanh đèn pha, thanh phụ nghiêng về góc trước-phải.'
  },
  {
    id: 'COLL U4',
    name: 'U - Back Slash (Chéo sau)',
    group: 'U',
    alg: "F R U' R' U R U R' U R U' R' F'",
    alts: [],
    notes: 'Cặp góc F không trùng hoàn toàn, 2 góc sau tạo cặp kề chéo.'
  },
  {
    id: 'COLL U5',
    name: 'U - Left Bar (Thanh trái)',
    group: 'U',
    alg: "R2 D' R U2 R' D R U2 R",
    alts: [],
    notes: 'Có thanh 2 góc cùng màu ở bên trái (UFL-UBL), thao tác R2 D\' rất mượt.'
  },
  {
    id: 'COLL U6',
    name: 'U - Right Bar (Thanh phải)',
    group: 'U',
    alg: "R' F R U' R' U' R U R' F' R U R' U' R' F R F' R",
    alts: [],
    notes: 'Có thanh 2 góc cùng màu ở bên phải (UFR-UBR).'
  },

  // T (6)
  {
    id: 'COLL T1',
    name: 'T - Pure (Hai thanh đối)',
    group: 'T',
    alg: "R U2 R' U' R U' R2 U2 R U R' U R",
    alts: [],
    notes: '2 góc phải hướng lên U và trùng màu ở R; 2 góc trái hướng F/B tạo thế đối.'
  },
  {
    id: 'COLL T2',
    name: 'T - Diagonal (Đổi chéo)',
    group: 'T',
    alg: "R' U R U2 R' L' U R U' L",
    alts: [],
    notes: '2 góc phải đối màu nhau, cặp góc F/B cũng đối màu (hoán vị chéo).'
  },
  {
    id: 'COLL T3',
    name: 'T - Front (Đèn pha trước)',
    group: 'T',
    alg: "R' F' r U R U' r' F",
    alts: [],
    notes: '2 sticker mặt trước (UFL-F và UFR-F) cùng màu, chỉ 8 moves.'
  },
  {
    id: 'COLL T4',
    name: 'T - Back (Đèn pha sau)',
    group: 'T',
    alg: "F R U R' U' R U' R' U' R U R' F'",
    alts: [],
    notes: '2 sticker mặt sau (UBL-B và UBR-B) cùng màu.'
  },
  {
    id: 'COLL T5',
    name: 'T - Left (Thanh bên trái)',
    group: 'T',
    alg: "r U R' U' r' F R F'",
    alts: ["L F R' F' L' F R F'"],
    notes: '2 góc bên trái cùng màu ở mặt L, công thức Chameleon kinh điển 8 moves.'
  },
  {
    id: 'COLL T6',
    name: 'T - Right (Thanh bên phải)',
    group: 'T',
    alg: "R U' R2 D' r U2 r' D R2 U R'",
    alts: [],
    notes: '2 góc bên phải (UFR-UBR) cùng màu ở mặt R, 2 góc trái đối màu.'
  },

  // L (6)
  {
    id: 'COLL L1',
    name: 'L - Pure (Góc chéo giữ nguyên)',
    group: 'L',
    alg: "R' U2 R U R' U' R U R' U' R U R' U R",
    alts: [],
    notes: '2 góc chéo nhau đã hướng U; hoán vị giữ nguyên vị trí tương đối.'
  },
  {
    id: 'COLL L2',
    name: 'L - Diagonal (Đổi chéo)',
    group: 'L',
    alg: "R' U2 R' D' R U2 R' D R2",
    alts: [],
    notes: 'Hai cặp màu ở 2 góc đã hướng U trái ngược hoàn toàn (đổi chéo góc).'
  },
  {
    id: 'COLL L3',
    name: 'L - Front (Cặp trước)',
    group: 'L',
    alg: "F R' F' r U R U' r'",
    alts: [],
    notes: 'Sticker trước của góc UFL và UFR cùng màu (đèn pha nhỏ mặt F), 8 moves.'
  },
  {
    id: 'COLL L4',
    name: 'L - Back (Cặp sau)',
    group: 'L',
    alg: "F' r U R' U' r' F R",
    alts: [],
    notes: 'Sticker sau của góc UBL và UBR cùng màu, công thức Bowtie 8 moves.'
  },
  {
    id: 'COLL L5',
    name: 'L - Left (Cặp trái)',
    group: 'L',
    alg: "R U2 R D R' U2 R D' R2",
    alts: [],
    notes: 'Hai góc bên trái (UFL và UBL) có màu mặt L trùng nhau.'
  },
  {
    id: 'COLL L6',
    name: 'L - Right (Cặp phải)',
    group: 'L',
    alg: "R' U' R U R' F' R U R' U' R' F R2",
    alts: [],
    notes: 'Hai góc bên phải (UFR và UBR) có màu mặt R trùng nhau.'
  },

  // Sune (6)
  {
    id: 'COLL S1',
    name: 'Sune - Pure',
    group: 'Sune',
    alg: "R U R' U R U2 R'",
    alts: ["L' U2 L U L' U L"],
    notes: 'Sune thuần 7 moves: góc UFL và các cạnh/góc giữ nguyên hoán vị.'
  },
  {
    id: 'COLL S2',
    name: 'Sune - Front (Thanh trước)',
    group: 'Sune',
    alg: "L' U2 L U2 R U' L' U L R'",
    alts: [],
    notes: 'Mặt trước (F) có cặp màu giống nhau ở 2 góc UFL và UFR.'
  },
  {
    id: 'COLL S3',
    name: 'Sune - Back (Thanh sau)',
    group: 'Sune',
    alg: "L' R U R' U' L U2 R U2 R'",
    alts: [],
    notes: 'Mặt sau (B) có cặp màu giống nhau ở 2 góc UBL và UBR.'
  },
  {
    id: 'COLL S4',
    name: 'Sune - Left (Niklas)',
    group: 'Sune',
    alg: "R U' L' U R' U' L",
    alts: [],
    notes: 'Hai góc bên trái trùng màu; Niklas 7 moves siêu nhanh.'
  },
  {
    id: 'COLL S5',
    name: 'Sune - Right (Thanh phải)',
    group: 'Sune',
    alg: "R U R' U R U' R D R' U' R D' R2",
    alts: [],
    notes: 'Hai góc bên phải (UFR và UBR) tạo thanh cùng màu ở mặt R.'
  },
  {
    id: 'COLL S6',
    name: 'Sune - Diagonal (Đổi chéo)',
    group: 'Sune',
    alg: "F' R U2 R' U2 R' F2 R U R U' R' F'",
    alts: [],
    notes: 'Không có cặp góc nào cùng màu ở 4 mặt xung quanh (hoán vị chéo).'
  },

  // Antisune (6)
  {
    id: 'COLL A1',
    name: 'Antisune - Pure',
    group: 'Antisune',
    alg: "R' U' R U' R' U2 R",
    alts: ["R U2 R' U' R U' R'"],
    notes: 'Antisune thuần 7 moves: giải trực tiếp từ phía sau-phải.'
  },
  {
    id: 'COLL A2',
    name: 'Antisune - Right (Thanh phải)',
    group: 'Antisune',
    alg: "R' U' R U' R' U R' D' R U R' D R2",
    alts: [],
    notes: 'Hai góc bên phải trùng màu ở R (đối xứng của COLL S5).'
  },
  {
    id: 'COLL A3',
    name: 'Antisune - Front (Left Niklas)',
    group: 'Antisune',
    alg: "R' U L U' R U L'",
    alts: [],
    notes: 'Hai góc mặt trước trùng màu; Niklas ngược 7 moves.'
  },
  {
    id: 'COLL A4',
    name: 'Antisune - Left (Thanh trái)',
    group: 'Antisune',
    alg: "R U2 R' U2 L' U R U' R' L",
    alts: [],
    notes: 'Hai góc bên trái (UFL và UBL) trùng màu ở mặt L.'
  },
  {
    id: 'COLL A5',
    name: 'Antisune - Back (Thanh sau)',
    group: 'Antisune',
    alg: "R2 D R' U2 R D' R2 U' R U' R'",
    alts: [],
    notes: 'Hai góc mặt sau (UBL và UBR) trùng màu ở mặt B.'
  },
  {
    id: 'COLL A6',
    name: 'Antisune - Diagonal (Đổi chéo)',
    group: 'Antisune',
    alg: "F R U R' U' R' F2 R U2 R U2 R' F",
    alts: ["F L' U2 L U2 L F2 L' U' L' U L F"],
    notes: 'Hoán vị góc chéo cho thế Antisune, 13 moves không xoay cube.'
  }
];
