// Dữ liệu 57 công thức OLL chuẩn theo 14 nhóm hình dạng

export const OLL_GROUPS = [
  'Dot',
  'Cross',
  'T-Shapes',
  'Squares',
  'C-Shapes',
  'W-Shapes',
  'Corners Correct',
  'I-Shapes',
  'Fish Shapes',
  'Knight Move',
  'P-Shapes',
  'Small L-Shapes',
  'Lightning Shapes',
  'Awkward Shapes'
];

export const OLL_DATA = [
  // Dot (8)
  {
    id: 'OLL 1',
    name: 'Runway (Dot 1)',
    group: 'Dot',
    alg: "R U2 R2 F R F' U2 R' F R F'",
    alts: ["R U B' R B R2 U' R' F R F'"],
    notes: 'Không có cạnh U nào lật đúng; hai thanh 3 sticker đối diện ở L và R.'
  },
  {
    id: 'OLL 2',
    name: 'Zamboni (Dot 2)',
    group: 'Dot',
    alg: "F R U R' U' F' f R U R' U' f'",
    alts: ["r U r' U2 r U2 R' U2 R U' r'"],
    notes: 'Dot với 1 thanh 3 sticker bên trái (L) và 2 đèn pha đơn lẻ ở trên-dưới phải.'
  },
  {
    id: 'OLL 3',
    name: 'Anti-Mouse (Dot 3)',
    group: 'Dot',
    alg: "f R U R' U' f' U' F R U R' U' F'",
    alts: ["r' R2 U R' U r U2 r' U M'"],
    notes: 'Dot có 1 sticker U ở góc trước-phải (hoặc sau-trái) trên mặt U.'
  },
  {
    id: 'OLL 4',
    name: 'Mouse (Dot 4)',
    group: 'Dot',
    alg: "f R U R' U' f' U F R U R' U' F'",
    alts: ["M U' r U2 r' U' R U' R' M'"],
    notes: 'Đối xứng gương của OLL 3.'
  },
  {
    id: 'OLL 17',
    name: 'Slash / Diagonal (Dot 17)',
    group: 'Dot',
    alg: "R U R' U R' F R F' U2 R' F R F'",
    alts: ["F R' F' R2 r' U R U' R' U' M'"],
    notes: '2 góc chéo nhau đã hướng mặt U lên, tâm ở giữa tạo đường chéo.'
  },
  {
    id: 'OLL 18',
    name: 'Crown (Dot 18)',
    group: 'Dot',
    alg: "r U R' U R U2 r2 U' R U' R' U2 r",
    alts: ["R U2 R2 F R F' U2 M' U R U' r'"],
    notes: '2 góc kề mặt sau đã hướng mặt U, mặt trước có đèn pha.'
  },
  {
    id: 'OLL 19',
    name: 'Bunny (Dot 19)',
    group: 'Dot',
    alg: "r' R U R U R' U' r R2 F R F'",
    alts: ["M U R U R' U' M' R' F R F'"],
    notes: '2 góc kề hướng mặt U tạo hình tai thỏ, hai sticker còn lại hướng sang trái-phải.'
  },
  {
    id: 'OLL 20',
    name: 'X-Shape (Dot 20)',
    group: 'Dot',
    alg: "r U R' U' M2 U R U' R' U' M'",
    alts: ["M U R U R' U' M2 U R U' r'"],
    notes: 'Tất cả 4 góc đều đã hướng lên U, chỉ 4 cạnh bị lật (hình chữ X).'
  },

  // Cross / OCLL (7)
  {
    id: 'OLL 21',
    name: 'H / Double Headlights',
    group: 'Cross',
    alg: "R U2 R' U' R U R' U' R U' R'",
    alts: ["F R U R' U' R U R' U' R U R' U' F'"],
    notes: 'Dấu cộng + hai cặp đèn pha đối diện ở mặt F và B.'
  },
  {
    id: 'OLL 22',
    name: 'Pi / Bruno',
    group: 'Cross',
    alg: "R U2 R2 U' R2 U' R2 U2 R",
    alts: ["f R U R' U' f' F R U R' U' F'"],
    notes: 'Dấu cộng + 1 đèn pha bên trái (L), 2 góc phải hướng ra F và B.'
  },
  {
    id: 'OLL 23',
    name: 'Headlights (U)',
    group: 'Cross',
    alg: "R2 D R' U2 R D' R' U2 R'",
    alts: ["R2 D' R U2 R' D R U2 R"],
    notes: '2 góc sau đúng, 2 góc trước tạo đèn pha hướng về mặt F.'
  },
  {
    id: 'OLL 24',
    name: 'Chameleon (T)',
    group: 'Cross',
    alg: "r U R' U' r' F R F'",
    alts: ["L F R' F' L' F R F'"],
    notes: '2 góc phải đúng, 2 góc trái hướng ngược chiều nhau về F và B.'
  },
  {
    id: 'OLL 25',
    name: 'Bowtie (L)',
    group: 'Cross',
    alg: "F' r U R' U' r' F R",
    alts: ["R' F R B' R' F' R B"],
    notes: '2 góc chéo nhau đã hướng lên U (hình nơ).'
  },
  {
    id: 'OLL 26',
    name: 'Antisune',
    group: 'Cross',
    alg: "R U2 R' U' R U' R'",
    alts: ["L' U' L U' L' U2 L"],
    notes: '1 góc đúng (UFR hoặc UBL), 3 góc còn lại xoay ngược chiều kim đồng hồ.'
  },
  {
    id: 'OLL 27',
    name: 'Sune',
    group: 'Cross',
    alg: "R U R' U R U2 R'",
    alts: ["L' U2 L U L' U L"],
    notes: '1 góc đúng (UFL), 3 góc còn lại xoay theo chiều kim đồng hồ.'
  },

  // T-Shapes (2)
  {
    id: 'OLL 33',
    name: 'T-Shape 1 (Sexy Sledge)',
    group: 'T-Shapes',
    alg: "R U R' U' R' F R F'",
    alts: ["L' U' L U L F' L' F"],
    notes: 'Hình chữ T nằm ngang, 2 sticker bên ngoài tạo thanh đứng ở F và B.'
  },
  {
    id: 'OLL 45',
    name: 'T-Shape 2 (F Sexy F\')',
    group: 'T-Shapes',
    alg: "F R U R' U' F'",
    alts: ["F' L' U' L U F"],
    notes: 'Hình chữ T nằm ngang, có đèn pha ở mặt trái (L).'
  },

  // Squares (2)
  {
    id: 'OLL 5',
    name: 'Right Back Square',
    group: 'Squares',
    alg: "r' U2 R U R' U r",
    alts: ["l' U2 L U L' U l"],
    notes: 'Khối 2×2 màu vàng ở góc sau-phải (UBR).'
  },
  {
    id: 'OLL 6',
    name: 'Right Front Square',
    group: 'Squares',
    alg: "r U2 R' U' R U' r'",
    alts: ["l U2 L' U' L U' l'"],
    notes: 'Khối 2×2 màu vàng ở góc trước-phải (UFR).'
  },

  // C-Shapes (2)
  {
    id: 'OLL 34',
    name: 'C-Shape 1 (City)',
    group: 'C-Shapes',
    alg: "R U R2 U' R' F R U R U' F'",
    alts: ["R U R' U' B' R' F R F' B"],
    notes: 'Chữ C mở về phía trước/phải, có thanh 2 sticker ở mặt F.'
  },
  {
    id: 'OLL 46',
    name: 'C-Shape 2 (Seein\' Headlights)',
    group: 'C-Shapes',
    alg: "R' U' R' F R F' U R",
    alts: [],
    notes: 'Chữ C kèm đèn pha ở mặt phải (R).'
  },

  // W-Shapes (2)
  {
    id: 'OLL 36',
    name: 'Wario (W-Shape 1)',
    group: 'W-Shapes',
    alg: "L' U' L U' L' U L U L F' L' F",
    alts: ["R' U' R U' R' U R U l U' R' U x"],
    notes: 'Hình chữ W, thanh 2 sticker ở phía sau-trái.'
  },
  {
    id: 'OLL 38',
    name: 'Mario (W-Shape 2)',
    group: 'W-Shapes',
    alg: "R U R' U R U' R' U' R' F R F'",
    alts: ["L U L' U L U' L' U' r' U L U' x'"],
    notes: 'Đối xứng gương của OLL 36 (thuận tay phải).'
  },

  // Corners Correct (2)
  {
    id: 'OLL 28',
    name: 'Stealth (2 Adjacent Edges)',
    group: 'Corners Correct',
    alg: "r U R' U' M U R U' R'",
    alts: ["M' U M U2 M' U M"],
    notes: '4 góc đều đúng, 2 cạnh kề nhau bị lật (UF và UR).'
  },
  {
    id: 'OLL 57',
    name: 'H-Edges (2 Opposite Edges)',
    group: 'Corners Correct',
    alg: "R U R' U' M' U R U' r'",
    alts: ["M' U M' U M' U2 M U M U M"],
    notes: '4 góc đều đúng, 2 cạnh đối diện nhau bị lật (hình chữ I dọc).'
  },

  // I-Shapes (4)
  {
    id: 'OLL 51',
    name: 'Bottlecap (I-Shape 1)',
    group: 'I-Shapes',
    alg: "f R U R' U' R U R' U' f'",
    alts: ["F U R U' R' U R U' R' F'"],
    notes: 'Thanh thẳng ngang ở giữa, đèn pha bên trái (L), 2 góc đơn lẻ bên phải.'
  },
  {
    id: 'OLL 52',
    name: 'Rice Cooker (I-Shape 2)',
    group: 'I-Shapes',
    alg: "R' F' U' F U' R U R' U R",
    alts: ["R U R' U R U' B U' B' R'"],
    notes: 'Thanh thẳng dọc ở giữa, có thanh 3 sticker ở bên phải (R).'
  },
  {
    id: 'OLL 55',
    name: 'Highway (I-Shape 3)',
    group: 'I-Shapes',
    alg: "R' F R U R U' R2 F' R2 U' R' U R U R'",
    alts: ["r U2 R2 F R F' U2 r' F R F'"],
    notes: 'Thanh thẳng dọc ở giữa + 2 thanh 3 sticker đối xứng ở mặt L và R.'
  },
  {
    id: 'OLL 56',
    name: 'Streetlights (I-Shape 4)',
    group: 'I-Shapes',
    alg: "r U r' U R U' R' U R U' R' r U' r'",
    alts: ["F R U R' U' R F' r U R' U' r'"],
    notes: 'Thanh thẳng ngang ở giữa + 2 cặp đèn pha đối diện ở L và R.'
  },

  // Fish Shapes (4)
  {
    id: 'OLL 9',
    name: 'Kite (Fish 1)',
    group: 'Fish Shapes',
    alg: "R U R' U' R' F R2 U R' U' F'",
    alts: ["R' U' R U' R' U R' F R F' U R", "r' R2 U2 R' U' R U' R' U' M'"],
    notes: 'Hình con cá hướng góc UFR, có đèn pha hoặc thanh cạnh ở F.'
  },
  {
    id: 'OLL 10',
    name: 'Anti-Kite (Fish 2)',
    group: 'Fish Shapes',
    alg: "R U R' U R' F R F' R U2 R'",
    alts: ["R U R' y R' F R U' R' F' R", "F U F' R' F R U' R' F' R"],
    notes: 'Đối xứng gương của OLL 9.'
  },
  {
    id: 'OLL 35',
    name: 'Fish Salad (Fish 3)',
    group: 'Fish Shapes',
    alg: "R U2 R2 F R F' R U2 R'",
    alts: ["f R U R' U' f' R U R' U R U2 R'"],
    notes: 'Hình con cá không có sticker kề nhau ở hai bên đầu cá.'
  },
  {
    id: 'OLL 37',
    name: 'Mounted Fish (Fish 4)',
    group: 'Fish Shapes',
    alg: "F R' F' R U R U' R'",
    alts: ["F R U' R' U' R U R' F'"],
    notes: 'Hình con cá dễ nhớ nhất (F R\' F\' R U R U\' R\').'
  },

  // Knight Move (4)
  {
    id: 'OLL 13',
    name: 'Gun / Knight 1',
    group: 'Knight Move',
    alg: "F U R U' R2 F' R U R U' R'",
    alts: ["r U' r' U' r U r' F' U F"],
    notes: 'Chữ L ngược kéo dài như quân mã, thanh 3 sticker ở mặt trước (F).'
  },
  {
    id: 'OLL 14',
    name: 'Anti-Gun / Knight 2',
    group: 'Knight Move',
    alg: "R' F R U R' F' R F U' F'",
    alts: ["R' F R U R' F' R y' R U' R'"],
    notes: 'Đối xứng gương của OLL 13.'
  },
  {
    id: 'OLL 15',
    name: 'Squeegee / Knight 3',
    group: 'Knight Move',
    alg: "r' U' r R' U' R U r' U r",
    alts: ["l' U' l L' U' L U l' U l"],
    notes: 'Hình quân mã, không có thanh 3 sticker.'
  },
  {
    id: 'OLL 16',
    name: 'Anti-Squeegee / Knight 4',
    group: 'Knight Move',
    alg: "r U r' R U R' U' r U' r'",
    alts: ["l U l' L U L' U' l U' l'"],
    notes: 'Đối xứng gương của OLL 15.'
  },

  // P-Shapes (4)
  {
    id: 'OLL 31',
    name: 'Couch (P-Shape 1)',
    group: 'P-Shapes',
    alg: "R' U' F U R U' R' F' R",
    alts: ["S R U R' U' f' U' F"],
    notes: 'Chữ P hướng về bên phải, có 2 sticker không nối ở mặt trước.'
  },
  {
    id: 'OLL 32',
    name: 'Anti-Couch (P-Shape 2)',
    group: 'P-Shapes',
    alg: "L U F' U' L' U L F L'",
    alts: ["R U B' U' R' U R B R'"],
    notes: 'Chữ P hướng về bên trái (đối xứng OLL 31).'
  },
  {
    id: 'OLL 43',
    name: 'Anti-P (P-Shape 3)',
    group: 'P-Shapes',
    alg: "f' L' U' L U f",
    alts: ["R' U' F' U F R"],
    notes: 'Chữ P đứng bên phải, thanh 3 sticker hướng thẳng ra mặt R/F.'
  },
  {
    id: 'OLL 44',
    name: 'P (P-Shape 4)',
    group: 'P-Shapes',
    alg: "f R U R' U' f'",
    alts: ["F U R U' R' F'"],
    notes: 'Chữ P chuẩn, thanh 3 sticker ở bên trái (L).'
  },

  // Small L-Shapes (6)
  {
    id: 'OLL 47',
    name: 'Anti-Breakneck (L1)',
    group: 'Small L-Shapes',
    alg: "F' L' U' L U L' U' L U F",
    alts: ["R' U' R' F R F' R' F R F' U R"],
    notes: 'Chữ L nhỏ, 2 đèn pha ở bên phải và trước.'
  },
  {
    id: 'OLL 48',
    name: 'Breakneck (L2)',
    group: 'Small L-Shapes',
    alg: "F R U R' U' R U R' U' F'",
    alts: ["f U R U' R' U R U' R' f'"],
    notes: 'Chữ L nhỏ, F + Sexy×2 + F\'.'
  },
  {
    id: 'OLL 49',
    name: 'Right Back Squeezy (L3)',
    group: 'Small L-Shapes',
    alg: "r U' r2 U r2 U r2 U' r",
    alts: ["R B' R2 F R2 B R2 F' R"],
    notes: 'Chữ L nhỏ, thanh 3 sticker bên trái (L).'
  },
  {
    id: 'OLL 50',
    name: 'Right Front Squeezy (L4)',
    group: 'Small L-Shapes',
    alg: "r' U r2 U' r2 U' r2 U r'",
    alts: ["R' F R2 B' R2 F' R2 B R'"],
    notes: 'Đối xứng gương của OLL 49.'
  },
  {
    id: 'OLL 53',
    name: 'Frying Pan (L5)',
    group: 'Small L-Shapes',
    alg: "r' U' R U' R' U R U' R' U2 r",
    alts: ["l' U' L U' L' U L U' L' U2 l"],
    notes: 'Chữ L nhỏ + đèn pha bên trái (L), dùng double Antisune wide.'
  },
  {
    id: 'OLL 54',
    name: 'Anti-Frying Pan (L6)',
    group: 'Small L-Shapes',
    alg: "r U R' U R U' R' U R U2 r'",
    alts: ["l U L' U L U' L' U L U2 l'"],
    notes: 'Chữ L nhỏ + đèn pha bên phải, dùng double Sune wide.'
  },

  // Lightning Shapes (6)
  {
    id: 'OLL 7',
    name: 'Wide Sune (Lightning 1)',
    group: 'Lightning Shapes',
    alg: "r U R' U R U2 r'",
    alts: ["L' U2 L U2 L F' L' F"],
    notes: 'Tia chớp rộng, thực hiện bằng wide Sune.'
  },
  {
    id: 'OLL 8',
    name: 'Left Wide Sune (Lightning 2)',
    group: 'Lightning Shapes',
    alg: "l' U' L U' L' U2 l",
    alts: ["r' U' R U' R' U2 r"],
    notes: 'Đối xứng gương của OLL 7.'
  },
  {
    id: 'OLL 11',
    name: 'Downstairs (Lightning 3)',
    group: 'Lightning Shapes',
    alg: "r' R2 U R' U R U2 R' U M'",
    alts: ["r U R' U R' F R F' R U2 r'"],
    notes: 'Tia chớp lớn đi xuống phải.'
  },
  {
    id: 'OLL 12',
    name: 'Upstairs (Lightning 4)',
    group: 'Lightning Shapes',
    alg: "M' R' U' R U' R' U2 R U' M",
    alts: ["F R U R' U' F' U F R U R' U' F'"],
    notes: 'Tia chớp lớn đi lên trái.'
  },
  {
    id: 'OLL 39',
    name: 'Fung (Lightning 5)',
    group: 'Lightning Shapes',
    alg: "L F' L' U' L U F U' L'",
    alts: ["R U R' F' U' F U R U2 R'"],
    notes: 'Tia chớp 5 sticker, thanh 2 ở sau-trái.'
  },
  {
    id: 'OLL 40',
    name: 'Anti-Fung (Lightning 6)',
    group: 'Lightning Shapes',
    alg: "R' F R U R' U' F' U R",
    alts: ["L' U' L F U F' U' L' U2 L"],
    notes: 'Tia chớp 5 sticker đối xứng gương OLL 39.'
  },

  // Awkward Shapes (4)
  {
    id: 'OLL 29',
    name: 'Awkward 1 (Spotted Chameleon)',
    group: 'Awkward Shapes',
    alg: "R U R' U' R U' R' F' U' F R U R'",
    alts: ["M U R U R' U' R' F R F' M'"],
    notes: 'Hình bất đối xứng, có thanh 2 sticker ở phía sau.'
  },
  {
    id: 'OLL 30',
    name: 'Awkward 2 (Anti-Spotted)',
    group: 'Awkward Shapes',
    alg: "F U R U2 R' U' R U2 R' U' F'",
    alts: ["F R' F R2 U' R' U' R U R' F2"],
    notes: 'Hình bất đối xứng ngược với OLL 29.'
  },
  {
    id: 'OLL 41',
    name: 'Awkward 3 (Dalmatian)',
    group: 'Awkward Shapes',
    alg: "R U R' U R U2 R' F R U R' U' F'",
    alts: ["R U' R' U2 R U y R U' R' U' F'"],
    notes: 'Sune kết hợp F R U R\' U\' F\'.'
  },
  {
    id: 'OLL 42',
    name: 'Awkward 4 (Left Dalmatian)',
    group: 'Awkward Shapes',
    alg: "R' U' R U' R' U2 R F R U R' U' F'",
    alts: ["L' U' L U' L' U2 L F' L' U' L U F"],
    notes: 'Back-Antisune kết hợp F R U R\' U\' F\'.'
  }
];
