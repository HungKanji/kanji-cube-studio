// Dữ liệu 2-Look OLL (10 cases: 3 EOLL + 7 OCLL) và 2-Look PLL (6 cases: 2 CPLL + 4 EPLL)

export const TWOLOOK_OLL = [
  // Bước 1: Định hướng 4 cạnh tầng U (EOLL - 3 cases)
  {
    id: '2L-OLL Dot',
    name: 'EOLL Dot (Không cạnh nào đúng)',
    group: 'Bước 1: Tạo Cross tầng U',
    alg: "F R U R' U' F' f R U R' U' f'",
    alts: ["F R U R' U' S R U R' U' f'"],
    notes: 'Thực hiện F(Sexy)F\' rồi f(Sexy)f\' để tạo chữ thập vàng.'
  },
  {
    id: '2L-OLL L',
    name: 'EOLL Chữ L (2 cạnh kề)',
    group: 'Bước 1: Tạo Cross tầng U',
    alg: "f R U R' U' f'",
    alts: ["F U R U' R' F'"],
    notes: 'Đặt 2 cạnh đã lật ở góc 9h và 12h (sau-trái) rồi dùng f R U R\' U\' f\'.'
  },
  {
    id: '2L-OLL Line',
    name: 'EOLL Thanh ngang (2 cạnh đối)',
    group: 'Bước 1: Tạo Cross tầng U',
    alg: "F R U R' U' F'",
    alts: [],
    notes: 'Đặt thanh ngang song song mặt trước (L-R) rồi dùng F R U R\' U\' F\'.'
  },

  // Bước 2: Định hướng 4 góc tầng U (OCLL - 7 cases)
  {
    id: '2L-OLL Sune',
    name: 'Sune (OLL 27)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "R U R' U R U2 R'",
    alts: [],
    notes: '1 góc đúng ở trước-trái (UFL), mặt trước-phải có sticker vàng hướng ra F.'
  },
  {
    id: '2L-OLL Antisune',
    name: 'Antisune (OLL 26)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "R U2 R' U' R U' R'",
    alts: [],
    notes: '1 góc đúng ở trước-phải (UFR) hoặc sau-trái, ngược lại với Sune.'
  },
  {
    id: '2L-OLL H',
    name: 'H / Double Headlights (OLL 21)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "R U2 R' U' R U R' U' R U' R'",
    alts: ["F R U R' U' R U R' U' R U R' U' F'"],
    notes: '2 cặp đèn pha đối diện ở mặt F và B.'
  },
  {
    id: '2L-OLL Pi',
    name: 'Pi / Bruno (OLL 22)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "R U2 R2 U' R2 U' R2 U2 R",
    alts: [],
    notes: '1 đèn pha bên trái (L), 2 góc phải hướng ra ngoài F và B.'
  },
  {
    id: '2L-OLL U',
    name: 'Headlights / U (OLL 23)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "R2 D R' U2 R D' R' U2 R'",
    alts: [],
    notes: '2 góc sau đúng, 2 góc trước tạo đèn pha hướng về phía bạn.'
  },
  {
    id: '2L-OLL T',
    name: 'Chameleon / T (OLL 24)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "r U R' U' r' F R F'",
    alts: [],
    notes: '2 góc phải đúng, 2 góc trái hướng ngược nhau về F và B.'
  },
  {
    id: '2L-OLL L-OCLL',
    name: 'Bowtie / L (OLL 25)',
    group: 'Bước 2: Định hướng 4 góc (OCLL)',
    alg: "F' r U R' U' r' F R",
    alts: [],
    notes: '2 góc chéo nhau đã hướng mặt U lên.'
  }
];

export const TWOLOOK_PLL = [
  // Bước 1: Hoán vị góc (CPLL - 2 cases)
  {
    id: '2L-PLL Aa',
    name: 'Đổi góc kề (Aa Perm)',
    group: 'Bước 1: Đưa 4 góc về đúng vị trí',
    alg: "x R' U R' D2 R U' R' D2 R2 x'",
    alts: ["R U R' U' R' F R2 U' R' U' R U R' F'"],
    notes: 'Đặt cặp đèn pha ở mặt sau (hoặc dùng T-Perm thay thế nếu quen).'
  },
  {
    id: '2L-PLL E',
    name: 'Đổi góc chéo (E Perm)',
    group: 'Bước 1: Đưa 4 góc về đúng vị trí',
    alg: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    alts: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"],
    notes: 'Không có đèn pha ở bất kỳ mặt nào (có thể dùng Y-Perm thay thế).'
  },

  // Bước 2: Hoán vị cạnh (EPLL - 4 cases)
  {
    id: '2L-PLL Ua',
    name: 'Ua Perm (Ngược chiều KĐH)',
    group: 'Bước 2: Hoán vị 4 cạnh',
    alg: "M2 U M U2 M' U M2",
    alts: ["R U' R U R U R U' R' U' R2"],
    notes: 'Thanh 3 sticker cùng màu ở mặt sau (B).'
  },
  {
    id: '2L-PLL Ub',
    name: 'Ub Perm (Thuận chiều KĐH)',
    group: 'Bước 2: Hoán vị 4 cạnh',
    alg: "M2 U' M U2 M' U' M2",
    alts: ["R' U R' U' R' U' R' U R U R2"],
    notes: 'Thanh 3 sticker cùng màu ở mặt sau (B).'
  },
  {
    id: '2L-PLL H',
    name: 'H Perm (Đổi cạnh đối diện)',
    group: 'Bước 2: Hoán vị 4 cạnh',
    alg: 'M2 U M2 U2 M2 U M2',
    alts: [],
    notes: '4 cạnh đổi chéo nhau.'
  },
  {
    id: '2L-PLL Z',
    name: 'Z Perm (Đổi 2 cặp cạnh kề)',
    group: 'Bước 2: Hoán vị 4 cạnh',
    alg: "M' U M2 U M2 U M' U2 M2",
    alts: [],
    notes: 'Đổi cặp UF↔UR và UL↔UB.'
  }
];
