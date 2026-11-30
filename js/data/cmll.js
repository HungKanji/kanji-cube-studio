// Dữ liệu 42 công thức CMLL chuẩn cho phương pháp Roux (bảo toàn First Block & Second Block)

export const CMLL_GROUPS = [
  'O',
  'H',
  'Pi',
  'U',
  'T',
  'L',
  'Sune',
  'Antisune'
];

export const CMLL_DATA = [
  // O (2)
  {
    id: 'CMLL O1',
    name: 'O - Adjacent Swap (Jb)',
    group: 'O',
    alg: "R U R' F' R U R' U' R' F R2 U' R'",
    alts: ["R U2 R' U' R U2 L' U R' U' L"],
    notes: '4 góc đã hướng vàng lên U, hoán vị 2 góc kề bên phải (tương tự Jb Perm).'
  },
  {
    id: 'CMLL O2',
    name: 'O - Diagonal Swap (Y)',
    group: 'O',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    alts: ["F R' F R2 U' R' U' R U R' F' R U R' U' F'"],
    notes: '4 góc đã hướng vàng lên U, hoán vị chéo 2 cặp góc đối diện (Y Perm).'
  },

  // H (4)
  {
    id: 'CMLL H1',
    name: 'H - Columns (Cột dọc)',
    group: 'H',
    alg: "R U2 R' U' R U R' U' R U' R'",
    alts: ["F R U R' U' R U R' U' R U R' U' F'"],
    notes: '2 đèn pha F/B, 2 cặp góc L và R cùng màu từng cột.'
  },
  {
    id: 'CMLL H2',
    name: 'H - Diagonal (Đổi chéo)',
    group: 'H',
    alg: "F R U R' U' R U R' U' R U R' U' F'",
    alts: ["R U2 R' U' R U R' U' R U' R' F R U' R' U' R U R' F' R U R' U' R' F R F'"],
    notes: '2 đèn pha F/B, 2 góc ở mặt F đối màu nhau và không có thanh kề.'
  },
  {
    id: 'CMLL H3',
    name: 'H - Rows (Hàng ngang)',
    group: 'H',
    alg: "R U2 R2 F R F' U2 R' F R F'",
    alts: ["F R U' R' U R U2 R' U' R U R' U' F'"],
    notes: '2 góc mặt F và B trùng màu theo hàng ngang (rất gọn cho Roux).'
  },
  {
    id: 'CMLL H4',
    name: 'H - Slash (Chéo lệch)',
    group: 'H',
    alg: "R U R' U R U L' U R' U' L",
    alts: ["L' U' L U' L' U' R U' L U R'"],
    notes: '1 cặp góc đối diện tạo đường chéo cùng màu qua tâm.'
  },

  // Pi (6)
  {
    id: 'CMLL Pi1',
    name: 'Pi - Right Bar (F Sexy F\')',
    group: 'Pi',
    alg: "F R U R' U' R U R' U' F'",
    alts: ["R U2 R2 U' R2 U' R2 U2 R"],
    notes: 'Đèn pha bên trái (L), 2 góc bên phải đối màu nhau (chọn công thức 10 moves rất mượt).'
  },
  {
    id: 'CMLL Pi2',
    name: 'Pi - Columns (Hai cột)',
    group: 'Pi',
    alg: "F R' F' R U2 R U' R' U R U2 R'",
    alts: ["R' F2 R U2 R U2 R' F2 U' R U' R'"],
    notes: 'Đèn pha bên trái, 2 góc trái cùng màu và 2 góc phải đối màu.'
  },
  {
    id: 'CMLL Pi3',
    name: 'Pi - Front Slash (Chéo trước)',
    group: 'Pi',
    alg: "R U' L' U R' U L U L' U L",
    alts: ["L' U R U' L U' R' U' R U' R'"],
    notes: 'Góc UFR và UBL cùng màu tạo nét chéo hướng ra trước.'
  },
  {
    id: 'CMLL Pi4',
    name: 'Pi - Right Bar Alt (Thanh phải)',
    group: 'Pi',
    alg: "R' F R U F U' R U R' U' F'",
    alts: ["F U R U' R' U R U2 R' U' R U R' F'"],
    notes: 'Đèn pha bên trái (L), 2 góc bên phải tạo thanh cùng màu.'
  },
  {
    id: 'CMLL Pi5',
    name: 'Pi - Back Slash (Chéo sau)',
    group: 'Pi',
    alg: "R U2 R' U' R U R' U2 R' F R F'",
    alts: [],
    notes: 'Góc UFL và UBR cùng màu, 2 góc bên phải đối màu (11 moves chuẩn Roux).'
  },
  {
    id: 'CMLL Pi6',
    name: 'Pi - Diagonal (Đổi chéo)',
    group: 'Pi',
    alg: "R U D' R U R' D R2 U' R' U' R2 U2 R",
    alts: [],
    notes: '2 góc đèn pha trái đối màu, 2 góc bên phải không tạo thanh.'
  },

  // U (6)
  {
    id: 'CMLL U1',
    name: 'U - Pure / Opposite',
    group: 'U',
    alg: "R2 D' R U2 R' D R U2 R",
    alts: [],
    notes: 'Đèn pha ở F cùng màu, 2 góc sau đối màu.'
  },
  {
    id: 'CMLL U2',
    name: 'U - Right Bar (Thanh phải)',
    group: 'U',
    alg: "F R2 D R' U R D' R2 U' F'",
    alts: [],
    notes: 'Có thanh 2 góc bên phải (UFR-UBR) và đèn pha trước.'
  },
  {
    id: 'CMLL U3',
    name: 'U - Front Slash (Chéo trước)',
    group: 'U',
    alg: "R2 D R' U2 R D' R' U2 R'",
    alts: [],
    notes: 'Cặp trước cùng màu, góc UFR đối màu với góc sau-trái.'
  },
  {
    id: 'CMLL U4',
    name: 'U - Back Slash (Chéo sau)',
    group: 'U',
    alg: "F R U' R' U R U R' U R U' R' F'",
    alts: [],
    notes: 'Hai góc sau tạo cặp kề chéo, đèn pha phía trước đối màu.'
  },
  {
    id: 'CMLL U5',
    name: 'U - Left Bar (Thanh trái)',
    group: 'U',
    alg: "R' U' R U' R' U2 R2 U R' U R U2 R'",
    alts: [],
    notes: 'Có thanh 2 góc cùng màu ở bên trái (UFL-UBL), thao tác 2-gen R/U.'
  },
  {
    id: 'CMLL U6',
    name: 'U - Diagonal (Đổi chéo)',
    group: 'U',
    alg: "R' U2 R F U' R' U' R U F'",
    alts: [],
    notes: '2 sticker đèn pha đối màu nhau, 2 góc sau đối màu nhau (10 moves).'
  },

  // T (6)
  {
    id: 'CMLL T1',
    name: 'T - Pure (Hai thanh)',
    group: 'T',
    alg: "R U2 R' U' R U' R2 U2 R U R' U R",
    alts: [],
    notes: '2 góc phải đúng hướng và trùng màu ở R, 2 góc trái hướng đối F/B.'
  },
  {
    id: 'CMLL T2',
    name: 'T - Diagonal (Đổi chéo)',
    group: 'T',
    alg: "R' U R U2 R' L' U R U' L",
    alts: [],
    notes: '2 góc phải đối màu và 2 góc F/B đối màu (10 moves).'
  },
  {
    id: 'CMLL T3',
    name: 'T - Front (Cặp trước)',
    group: 'T',
    alg: "R' F' r U R U' r' F",
    alts: [],
    notes: '2 sticker phía trước (UFL-F và UFR-F) cùng màu, 8 moves.'
  },
  {
    id: 'CMLL T4',
    name: 'T - Back (Cặp sau)',
    group: 'T',
    alg: "F R U R' U' R U' R' U' R U R' F'",
    alts: [],
    notes: '2 sticker phía sau (UBL-B và UBR-B) cùng màu.'
  },
  {
    id: 'CMLL T5',
    name: 'T - Left (Chameleon)',
    group: 'T',
    alg: "r U R' U' r' F R F'",
    alts: [],
    notes: '2 góc bên trái trùng màu ở mặt L, giải trực tiếp bằng r U R\' U\' r\' F R F\'.'
  },
  {
    id: 'CMLL T6',
    name: 'T - Right (Thanh phải)',
    group: 'T',
    alg: "R U' R2 D' r U2 r' D R2 U R'",
    alts: [],
    notes: '2 góc bên phải trùng màu ở R, 2 góc trái đối màu.'
  },

  // L (6)
  {
    id: 'CMLL L1',
    name: 'L - Pure (Giữ nguyên)',
    group: 'L',
    alg: "R' U2 R U R' U' R U R' U' R U R' U R",
    alts: [],
    notes: '2 góc chéo đã hướng U, không đổi hoán vị góc.'
  },
  {
    id: 'CMLL L2',
    name: 'L - Diagonal (Đổi chéo)',
    group: 'L',
    alg: "R' U2 R' D' R U2 R' D R2",
    alts: [],
    notes: 'Hai góc chéo đối màu nhau (hoán vị chéo 9 moves).'
  },
  {
    id: 'CMLL L3',
    name: 'L - Front (Cặp trước)',
    group: 'L',
    alg: "F R' F' r U R U' r'",
    alts: [],
    notes: '2 sticker mặt trước (UFL và UFR) cùng màu, 8 moves.'
  },
  {
    id: 'CMLL L4',
    name: 'L - Back (Bowtie)',
    group: 'L',
    alg: "F' r U R' U' r' F R",
    alts: [],
    notes: '2 sticker mặt sau (UBL và UBR) cùng màu, 8 moves.'
  },
  {
    id: 'CMLL L5',
    name: 'L - Left (Cặp trái)',
    group: 'L',
    alg: "R U2 R D R' U2 R D' R2",
    alts: [],
    notes: '2 góc bên trái (UFL-UBL) cùng màu ở L.'
  },
  {
    id: 'CMLL L6',
    name: 'L - Right (Cặp phải)',
    group: 'L',
    alg: "R' U' R U R' F' R U R' U' R' F R2",
    alts: [],
    notes: '2 góc bên phải (UFR-UBR) cùng màu ở R.'
  },

  // Sune (6)
  {
    id: 'CMLL S1',
    name: 'Sune - Pure',
    group: 'Sune',
    alg: "R U R' U R U2 R'",
    alts: [],
    notes: 'Sune thuần 7 moves bảo toàn cả 2 block trái-phải.'
  },
  {
    id: 'CMLL S2',
    name: 'Sune - Front (Cặp trước)',
    group: 'Sune',
    alg: "L' U2 L U2 R U' L' U L R'",
    alts: [],
    notes: 'Cặp góc mặt trước (UFL-UFR) cùng màu.'
  },
  {
    id: 'CMLL S3',
    name: 'Sune - Back (Cặp sau)',
    group: 'Sune',
    alg: "L' R U R' U' L U2 R U2 R'",
    alts: [],
    notes: 'Cặp góc mặt sau (UBL-UBR) cùng màu.'
  },
  {
    id: 'CMLL S4',
    name: 'Sune - Left (Niklas)',
    group: 'Sune',
    alg: "R U' L' U R' U' L",
    alts: [],
    notes: 'Cặp góc bên trái cùng màu (Niklas 7 moves).'
  },
  {
    id: 'CMLL S5',
    name: 'Sune - Right (Cặp phải)',
    group: 'Sune',
    alg: "R U R' U R U' R D R' U' R D' R2",
    alts: [],
    notes: 'Cặp góc bên phải (UFR-UBR) cùng màu ở mặt R.'
  },
  {
    id: 'CMLL S6',
    name: 'Sune - Diagonal (Đổi chéo)',
    group: 'Sune',
    alg: "F' R U2 R' U2 R' F2 R U R U' R' F'",
    alts: [],
    notes: 'Hoán vị chéo góc cho trường hợp Sune.'
  },

  // Antisune (6)
  {
    id: 'CMLL A1',
    name: 'Antisune - Pure',
    group: 'Antisune',
    alg: "R' U' R U' R' U2 R",
    alts: ["R U2 R' U' R U' R'"],
    notes: 'Antisune thuần 7 moves.'
  },
  {
    id: 'CMLL A2',
    name: 'Antisune - Right (Cặp phải)',
    group: 'Antisune',
    alg: "R' U' R U' R' U R' D' R U R' D R2",
    alts: [],
    notes: 'Cặp góc bên phải cùng màu ở R (đối xứng của CMLL S5).'
  },
  {
    id: 'CMLL A3',
    name: 'Antisune - Front (Left Niklas)',
    group: 'Antisune',
    alg: "R' U L U' R U L'",
    alts: [],
    notes: 'Cặp góc mặt trước cùng màu, 7 moves.'
  },
  {
    id: 'CMLL A4',
    name: 'Antisune - Left (Cặp trái)',
    group: 'Antisune',
    alg: "R U2 R' U2 L' U R U' R' L",
    alts: [],
    notes: 'Cặp góc bên trái (UFL-UBL) cùng màu ở mặt L.'
  },
  {
    id: 'CMLL A5',
    name: 'Antisune - Back (Cặp sau)',
    group: 'Antisune',
    alg: "R2 D R' U2 R D' R2 U' R U' R'",
    alts: [],
    notes: 'Cặp góc mặt sau (UBL-UBR) cùng màu ở mặt B.'
  },
  {
    id: 'CMLL A6',
    name: 'Antisune - Diagonal (Đổi chéo)',
    group: 'Antisune',
    alg: "F R U R' U' R' F2 R U2 R U2 R' F",
    alts: [],
    notes: 'Hoán vị chéo góc cho trường hợp Antisune, 13 moves.'
  }
];
