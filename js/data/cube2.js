// Dữ liệu công thức 2×2: Ortega (7 OLL + 5 PBL) và CLL (42 cases / 8 nhóm)

export const ORTEGA_OLL = [
  {
    id: 'Ortega OLL 1',
    name: 'Sune',
    group: 'Ortega OLL',
    alg: "R U R' U R U2 R'",
    notes: '1 góc đã lật vàng ở UFL; 3 góc còn lại có mặt vàng xoay theo chiều kim đồng hồ (UFR hướng ra trước).'
  },
  {
    id: 'Ortega OLL 2',
    name: 'Antisune',
    group: 'Ortega OLL',
    alg: "R U2 R' U' R U' R'",
    notes: '1 góc đã lật vàng ở UBR; 3 góc còn lại có mặt vàng xoay ngược chiều kim đồng hồ.'
  },
  {
    id: 'Ortega OLL 3',
    name: 'H (Double Headlights)',
    group: 'Ortega OLL',
    alg: 'R2 U2 R U2 R2',
    notes: 'Không có góc vàng trên mặt U; 2 cặp đèn pha đối xứng ở mặt trái (L) và phải (R).'
  },
  {
    id: 'Ortega OLL 4',
    name: 'Pi (Bruno)',
    group: 'Ortega OLL',
    alg: "F R U R' U' R U R' U' F'",
    alts: ["R U2 R2 U' R2 U' R2 U2 R"],
    notes: 'Không có góc vàng trên U; 1 cặp đèn pha bên trái (L), 2 góc bên phải hướng ra F và B.'
  },
  {
    id: 'Ortega OLL 5',
    name: 'U (Headlights)',
    group: 'Ortega OLL',
    alg: "F R U R' U' F'",
    notes: '2 góc mặt sau đã lật vàng; 2 góc mặt trước tạo thành cặp đèn pha hướng thẳng mặt F.'
  },
  {
    id: 'Ortega OLL 6',
    name: 'T (Chameleon)',
    group: 'Ortega OLL',
    alg: "R U R' U' R' F R F'",
    notes: '2 góc bên phải đã lật vàng; 2 góc bên trái hướng ngược nhau về F và B.'
  },
  {
    id: 'Ortega OLL 7',
    name: 'L (Bowtie)',
    group: 'Ortega OLL',
    alg: "F R' F' R U R U' R'",
    notes: '2 góc đối chéo nhau (UBL và UFR) đã lật vàng; 2 góc còn lại hướng ra F và L.'
  }
];

export const ORTEGA_PBL = [
  {
    id: 'PBL Adj-Adj',
    name: 'Adj-Adj (2 thanh kề ở F)',
    group: 'Ortega PBL',
    alg: "R2 U' B2 U2 R2 U' R2",
    notes: 'Cả tầng trên và tầng dưới đều có 1 thanh 2 màu giống nhau. Xếp cả hai thanh về mặt F rồi thực hiện công thức.'
  },
  {
    id: 'PBL Adj-Solved',
    name: 'Adj-Solved (Tầng D đã xong)',
    group: 'Ortega PBL',
    alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
    notes: 'Tầng D đã hoàn chỉnh 4 mặt; tầng U có thanh kề bên trái (L), cần đổi 2 góc bên phải (T-Perm).'
  },
  {
    id: 'PBL Diag-Solved',
    name: 'Diag-Solved (Tầng D đã xong)',
    group: 'Ortega PBL',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    notes: 'Tầng D đã hoàn chỉnh; tầng U không có thanh màu nào, 2 cặp góc đối chéo đổi chỗ cho nhau (Y-Perm).'
  },
  {
    id: 'PBL Diag-Adj',
    name: 'Diag-Adj (U chéo, D có thanh kề)',
    group: 'Ortega PBL',
    alg: "R' D R' F2 R D' R",
    alts: ["R U' R F2 R' U R'"],
    notes: 'Tầng U đổi chéo (không có thanh), tầng D có thanh màu ở mặt F. Biến thể R U\' R F2 R\' U R\' dùng cho thế Adj-Diag (thanh trên U).'
  },
  {
    id: 'PBL Diag-Diag',
    name: 'Diag-Diag (Cả 2 tầng đổi chéo)',
    group: 'Ortega PBL',
    alg: 'R2 F2 R2',
    alts: ['R2 B2 R2'],
    notes: 'Cả tầng U lẫn tầng D đều không có thanh cùng màu nào; chỉ cần 3 bước R2 F2 R2 là giải xong.'
  }
];

export const CLL_GROUPS = [
  'Sune',
  'Antisune',
  'T',
  'U',
  'L',
  'Pi',
  'H',
  'Solved U'
];

export const CLL_2X2 = [
  // Sune (6)
  {
    id: 'CLL Sune 1',
    name: 'Sune Pure (Thanh đối ở F-R)',
    group: 'Sune',
    alg: "R U R' U R U2 R'",
    notes: 'Nhóm Sune cơ bản: nhận diện cặp màu đối nhau ở hai góc trước và trên-phải, thực hiện Sune chuẩn.'
  },
  {
    id: 'CLL Sune 2',
    name: 'Sune Diag (Đổi chéo)',
    group: 'Sune',
    alg: "R U' R' F R' F' R",
    notes: 'Góc đã lật không tạo thanh kề với hàng xóm; sử dụng tổ hợp R U\' R\' kết thúc bằng Sledgehammer ngược.'
  },
  {
    id: 'CLL Sune 3',
    name: 'Sune Back Bar',
    group: 'Sune',
    alg: "F R' F' R U2 R U2 R'",
    notes: 'Có thanh 2 sticker đồng màu nằm ở cạnh sau (UB), mở đầu bằng F R\' F\' R để gom góc.'
  },
  {
    id: 'CLL Sune 4',
    name: 'Sune Front Bar',
    group: 'Sune',
    alg: "R U R' U' R' F R F' R U R' U R U2 R'",
    notes: 'Có thanh 2 sticker nằm ở mặt trước; tách cặp bằng T-OLL rồi nối thẳng vào Sune.'
  },
  {
    id: 'CLL Sune 5',
    name: 'Sune Left Bar',
    group: 'Sune',
    alg: "R' F2 R U2 R U' R' F",
    notes: 'Thanh màu nằm dọc bên trái (UL); dùng chuỗi R\' F2 R ngắn gọn 8 bước.'
  },
  {
    id: 'CLL Sune 6',
    name: 'Sune Right Bar',
    group: 'Sune',
    alg: "R U R' U R' F R F' R U2 R'",
    notes: 'Thanh màu nằm bên phải (UR); kết hợp cặp sexy + sledgehammer trước khi chốt R U2 R\'.'
  },

  // Antisune (6)
  {
    id: 'CLL Antisune 1',
    name: 'Antisune Pure',
    group: 'Antisune',
    alg: "R U2 R' U' R U' R'",
    notes: 'Trường hợp Antisune chuẩn: chỉ cần xoay ngược chuỗi Sune để hoàn tất cả hướng lẫn vị trí góc.'
  },
  {
    id: 'CLL Antisune 2',
    name: 'Antisune Diag',
    group: 'Antisune',
    alg: "R' F R F' R U R'",
    notes: 'Chỉ 7 bước cực nhanh: đảo đầu bằng R\' F R F\' rồi đóng lại bằng R U R\'.'
  },
  {
    id: 'CLL Antisune 3',
    name: 'Antisune Back Bar',
    group: 'Antisune',
    alg: "R U2 R' U2 R' F R F'",
    notes: 'Thanh màu ở cạnh sau (UB); nhấc góc phải lên hai nhịp U2 rồi kết thúc bằng R\' F R F\'.'
  },
  {
    id: 'CLL Antisune 4',
    name: 'Antisune Front Bar',
    group: 'Antisune',
    alg: "F' R U R' U2 R' F2 R",
    notes: 'Thanh màu ở mặt trước; bắt đầu bằng F\' để đưa góc vào đúng quỹ đạo 8 bước.'
  },
  {
    id: 'CLL Antisune 5',
    name: 'Antisune Left Bar',
    group: 'Antisune',
    alg: "R U2 R' F R' F' R U' R U' R'",
    notes: 'Thanh màu bên trái; giữ nhịp tay phải liên tục với cụm F R\' F\' R ở giữa.'
  },
  {
    id: 'CLL Antisune 6',
    name: 'Antisune Right Bar',
    group: 'Antisune',
    alg: "R' F' R2 U F2 U F' U R F2",
    notes: 'Thanh màu bên phải; sử dụng các lượt F2/U gọn để giữ nguyên toàn bộ tầng D.'
  },

  // T (6)
  {
    id: 'CLL T 1',
    name: 'T Back Bar',
    group: 'T',
    alg: "R U R' U' R' F R F'",
    notes: 'Thế T cơ bản nhất (Sexy + Sledgehammer): thanh màu nằm ở mặt sau.'
  },
  {
    id: 'CLL T 2',
    name: 'T Front Bar',
    group: 'T',
    alg: "L' U' L U L F' L' F",
    notes: 'Đối xứng tay trái của T1: thanh màu nằm ở mặt trước.'
  },
  {
    id: 'CLL T 3',
    name: 'T Diag',
    group: 'T',
    alg: "F R U R' U' R U' R' U' R U R' F'",
    notes: 'Không có thanh màu nào ở tầng U; công thức mượt kiểu Y-Perm rút gọn trong cặp F...F\'.'
  },
  {
    id: 'CLL T 4',
    name: 'T Left Bar',
    group: 'T',
    alg: "R' U R U2 R2 F' R U' R' F2 R2",
    notes: 'Thanh màu nằm dọc bên trái (UL); dùng nhịp R2 F2 giúp bảo toàn D hoàn toàn.'
  },
  {
    id: 'CLL T 5',
    name: 'T Columns',
    group: 'T',
    alg: "R' U R U2 R' L' U R U' L",
    notes: 'Hai cặp sticker đối màu song song; kết hợp xoay R\' và L\' ở nửa sau.'
  },
  {
    id: 'CLL T 6',
    name: 'T Right Bar',
    group: 'T',
    alg: "F U' R U2 R' U' F2 R U R'",
    notes: 'Thanh màu nằm bên phải (UR); khởi đầu bằng F U\' và F2 ở giữa rất thuận tay.'
  },

  // U (6)
  {
    id: 'CLL U 1',
    name: 'U Back Bar',
    group: 'U',
    alg: "F R U R' U' F'",
    notes: 'Thế U ngắn nhất (6 bước F sexy F\'): thanh 2 màu nằm ở cạnh sau.'
  },
  {
    id: 'CLL U 2',
    name: 'U Front Bar',
    group: 'U',
    alg: "F R' F' R U' R U' R' U2 R U' R'",
    notes: 'Thanh màu nằm ở cạnh trước giữa 2 đèn pha; mở đầu bằng F R\' F\' R rồi dùng cụm R-U.'
  },
  {
    id: 'CLL U 3',
    name: 'U Diag',
    group: 'U',
    alg: "R U2 R U' R' F R' F2 U' F",
    notes: 'Không có thanh màu ở 4 cạnh bên; hoàn thành toàn bộ trong 10 bước <R, U, F>.'
  },
  {
    id: 'CLL U 4',
    name: 'U Left Slash',
    group: 'U',
    alg: "R2 D R' U2 R D' R' U2 R'",
    notes: 'Công thức Niklas biến thể dùng D/D\' (2 lượt D triệt tiêu nhau nên tầng D giữ nguyên).'
  },
  {
    id: 'CLL U 5',
    name: 'U Right Slash',
    group: 'U',
    alg: "R U' R2 F R F' R U R' U' R U R'",
    notes: 'Đường chéo đối màu hướng bên phải; mở đầu R U\' R2 F R F\' rồi hoàn tất bằng cụm R-U.'
  },
  {
    id: 'CLL U 6',
    name: 'U Columns',
    group: 'U',
    alg: "R' F R F' R' F R F' R U R' U' R U R'",
    notes: 'Hai cột màu đối xứng; lặp đôi Sledgehammer ngược rồi chốt bằng 2 cụm R-U.'
  },

  // L (6)
  {
    id: 'CLL L 1',
    name: 'L Pure (2 góc đối)',
    group: 'L',
    alg: "F R' F' R U R U' R'",
    notes: 'Thế L chuẩn 8 bước: Sledgehammer ngược + cụm R U R\' U\'.'
  },
  {
    id: 'CLL L 2',
    name: 'L Side Bars',
    group: 'L',
    alg: "R U2 R2 F2 R U R' F2 R F'",
    notes: 'Hai thanh kề hai bên; các lượt R2 F2 liên hoàn giúp định hướng và hoán vị cùng lúc.'
  },
  {
    id: 'CLL L 3',
    name: 'L Front/Right',
    group: 'L',
    alg: "R U2 R D R' U2 R D' R2",
    notes: 'Dùng commutator D/D\' cực mượt (tầng D trả về đúng vị trí cũ ở cuối chuỗi).'
  },
  {
    id: 'CLL L 4',
    name: 'L Opp (T-shape F)',
    group: 'L',
    alg: "F R U' R' U' R U R' F'",
    notes: 'Công thức 9 bước cực phổ biến (nửa đầu của Y-Perm), dễ nhớ và dễ fingertrick.'
  },
  {
    id: 'CLL L 5',
    name: 'L Diag',
    group: 'L',
    alg: "R' U R' U2 R U' R' U R U' R2",
    notes: 'Thuần 2-gen <R, U> siêu nhanh, không cần xoay mặt F hay D.'
  },
  {
    id: 'CLL L 6',
    name: 'L Back/Left',
    group: 'L',
    alg: "F R F2 U2 F R F' U2 F",
    notes: 'Công thức 9 bước gọn nhẹ dùng <F, R, U2> bảo toàn hoàn toàn tầng D.'
  },

  // Pi (6)
  {
    id: 'CLL Pi 1',
    name: 'Pi Pure (2-gen)',
    group: 'Pi',
    alg: "R U2 R2 U' R2 U' R2 U2 R",
    notes: 'Thế Pi thuần 2-gen <R, U> kinh điển: không cần đổi thế tay, tốc độ thực thi rất cao.'
  },
  {
    id: 'CLL Pi 2',
    name: 'Pi Right Bar',
    group: 'Pi',
    alg: "R U' R' F R' F R U R' F R",
    notes: 'Thanh màu nằm bên phải; phối hợp nhịp nhàng giữa R và F.'
  },
  {
    id: 'CLL Pi 3',
    name: 'Pi Left Bar',
    group: 'Pi',
    alg: "F R2 U' R2 U R2 U R2 F'",
    notes: 'Thanh màu nằm bên trái; kẹp giữa F và F\' là chuỗi R2-U rất dễ thuộc.'
  },
  {
    id: 'CLL Pi 4',
    name: 'Pi Back Slash',
    group: 'Pi',
    alg: "R U2 R' U' R U R' U2 R' F R F'",
    notes: 'Cặp màu chéo ở phía sau; chạy Antisune cắt ngắn rồi nối thẳng vào R\' F R F\'.'
  },
  {
    id: 'CLL Pi 5',
    name: 'Pi Front Slash',
    group: 'Pi',
    alg: "R' U' R' F R F' R U' R' U2 R",
    notes: 'Cặp màu chéo ở phía trước; nhấc Sledgehammer ngược ở giữa chuỗi R-U.'
  },
  {
    id: 'CLL Pi 6',
    name: 'Pi Diag',
    group: 'Pi',
    alg: "R' F2 R F' U2 R U' R' U' F",
    notes: 'Không có thanh hay cột màu đối xứng; hoàn thành chỉ trong 10 bước.'
  },

  // H (4)
  {
    id: 'CLL H 1',
    name: 'H 2 Bars (Song song)',
    group: 'H',
    alg: 'R2 U2 R U2 R2',
    notes: 'Trường hợp may mắn nhất của CLL: chỉ 5 bước R2 U2 R U2 R2!'
  },
  {
    id: 'CLL H 2',
    name: 'H 1 Bar (Thanh F)',
    group: 'H',
    alg: "F R2 U' R2 U' R2 U R2 F'",
    notes: 'Có 1 thanh màu ở mặt trước; đặt thanh đúng hướng rồi chạy bộ R2-U trong cặp F...F\'.'
  },
  {
    id: 'CLL H 3',
    name: 'H Slash (Cột chéo)',
    group: 'H',
    alg: "R U R' U R U L' U R' U' L",
    notes: 'Cần hoán vị chéo cặp góc trong thế H; kết hợp Sune cắt ngang sang L\'/L (tương tự Niklas).'
  },
  {
    id: 'CLL H 4',
    name: 'H No Bars (Double Sexy)',
    group: 'H',
    alg: "F R U R' U' R U R' U' R U R' U' F'",
    notes: 'Không có thanh màu nào trên 4 mặt bên; chỉ cần 3 lần Sexy Move giữa F và F\'.'
  },

  // Solved U (2)
  {
    id: 'CLL Solved Adj',
    name: 'Solved U — Đổi 2 góc kề (Jb/T)',
    group: 'Solved U',
    alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
    notes: 'Mặt U đã vàng toàn bộ, có 1 thanh màu bên trái (L); thực hiện T-Perm để hoàn tất tầng trên.'
  },
  {
    id: 'CLL Solved Diag',
    name: 'Solved U — Đổi 2 góc chéo (Y)',
    group: 'Solved U',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    notes: 'Mặt U đã vàng toàn bộ nhưng không có thanh nào ở cạnh bên; thực hiện Y-Perm chuẩn.'
  }
];
