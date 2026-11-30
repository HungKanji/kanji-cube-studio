// Dữ liệu 41 công thức F2L chuẩn (slot FR, KHÔNG xoay y ròng để bảo toàn Cross & 3 slot khác)

export const F2L_GROUPS = [
  'Cơ bản (Basic Inserts)',
  'Góc & Cạnh trên U (Disconnected)',
  'Góc & Cạnh dính nhau (Connected)',
  'Góc trong slot (Corner in Slot)',
  'Cạnh trong slot (Edge in Slot)',
  'Cả 2 mảnh trong slot (Both in Slot)'
];

export const F2L_DATA = [
  // Cơ bản (4)
  {
    id: 'F2L 1',
    name: 'Basic Right Insert',
    group: 'Cơ bản (Basic Inserts)',
    alg: "U R U' R'",
    alts: ["R' F R F'"],
    notes: 'Góc trắng hướng mặt phải (R), ghép cặp rồi đưa xuống FR.'
  },
  {
    id: 'F2L 2',
    name: 'Basic Front Insert',
    group: 'Cơ bản (Basic Inserts)',
    alg: "U' F' U F",
    alts: ["F R' F' R"],
    notes: 'Góc trắng hướng mặt trước (F), giải bằng F hoặc xoay y\' dùng L.'
  },
  {
    id: 'F2L 3',
    name: 'Basic Split Front',
    group: 'Cơ bản (Basic Inserts)',
    alg: "F' U' F",
    alts: ["U' F' U F U' F' U F"],
    notes: 'Cặp sẵn thế đối xứng mặt trước, chỉ 3 moves.'
  },
  {
    id: 'F2L 4',
    name: 'Basic Split Right',
    group: 'Cơ bản (Basic Inserts)',
    alg: "R U R'",
    alts: ["U2 R U' R'"],
    notes: 'Cặp đã ghép sẵn ngay phía trên, 3 moves đưa vào slot FR.'
  },

  // Góc & Cạnh trên U - Disconnected (10)
  {
    id: 'F2L 5',
    name: 'Same Color Front (Left Back Edge)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U' R U R' U2 R U' R'",
    alts: ["U' R U R' U R' F R F'"],
    notes: 'Trắng ở mặt F, mặt trên góc & cạnh cùng màu.'
  },
  {
    id: 'F2L 6',
    name: 'Same Color Right (Back Edge)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U F' U' F U2 F' U F",
    alts: ["d R' U' R U2 R' U R d'"],
    notes: 'Trắng ở mặt R, mặt trên góc & cạnh cùng màu (đối xứng F2L 5).'
  },
  {
    id: 'F2L 7',
    name: 'Same Color Front (Far Edge)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U' R U2 R' U2 R U' R'",
    alts: ["U' R U2 R' U F' U' F"],
    notes: 'Trắng ở F, mặt trên cùng màu, cạnh ở xa (UL).'
  },
  {
    id: 'F2L 8',
    name: 'Same Color Right (Far Edge)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U F' U2 F U2 F' U F",
    alts: ["d R' U2 R U2 R' U R d'"],
    notes: 'Trắng ở R, mặt trên cùng màu, cạnh ở xa (UB).'
  },
  {
    id: 'F2L 9',
    name: 'Opposite Color (Edge Back)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U' R U' R' U F' U' F",
    alts: ["U' R U' R' d R' U' R d'"],
    notes: 'Mặt trên khác màu, trắng hướng F, cạnh ở UB.'
  },
  {
    id: 'F2L 10',
    name: 'Opposite Color (Edge Left)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U' R U R' U R U R'",
    alts: ["U2 R U' R' U' R U R'"],
    notes: 'Mặt trên khác màu, trắng hướng R, đưa lên ghép rồi insert.'
  },
  {
    id: 'F2L 17',
    name: 'White Up (Edge Front-Right)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "R U2 R' U' R U R'",
    alts: ["U2 R U R' U R U' R'"],
    notes: 'Trắng hướng lên U, cạnh nối đúng màu mặt F.'
  },
  {
    id: 'F2L 18',
    name: 'White Up (Edge Right-Back)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "F' U2 F U F' U' F",
    alts: ["R' F R F' R U' R' U R U' R'"],
    notes: 'Trắng hướng lên U, cạnh nối đúng màu mặt R.'
  },
  {
    id: 'F2L 19',
    name: 'White Up (Edge Opposite F)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U R U2 R' U R U' R'",
    alts: ["R U' R' U2 R U R'"],
    notes: 'Trắng hướng lên U, cạnh ở xa mặt F.'
  },
  {
    id: 'F2L 20',
    name: 'White Up (Edge Opposite R)',
    group: 'Góc & Cạnh trên U (Disconnected)',
    alg: "U' F' U2 F U' F' U F",
    alts: ["U' R U' R2 F R F' R U' R'"],
    notes: 'Trắng hướng lên U, cạnh ở xa mặt R.'
  },

  // Góc & Cạnh dính nhau - Connected (10)
  {
    id: 'F2L 11',
    name: 'Connected Same Color F',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "U' R U2 R' U F' U' F",
    alts: ["F' U F U2 R U R'"],
    notes: 'Góc và cạnh dính nhau nhưng lệch màu bên hông, trắng hướng F.'
  },
  {
    id: 'F2L 12',
    name: 'Connected Same Color R',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "R U' R' U R U' R' U2 R U' R'",
    alts: ["U F' U2 F U' R U R'"],
    notes: 'Góc và cạnh dính nhau lệch màu bên hông, trắng hướng R.'
  },
  {
    id: 'F2L 13',
    name: 'Connected Opposite F',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "U F' U F U' F' U' F",
    alts: ["R U' R' U2 F' U F U' F' U' F"],
    notes: 'Cặp dính ngược nhau ở mặt R, trắng hướng F.'
  },
  {
    id: 'F2L 14',
    name: 'Connected Opposite R',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "U' R U' R' U R U R'",
    alts: ["R' U2 R2 U R2 U R"],
    notes: 'Cặp dính ngược nhau, trắng hướng R.'
  },
  {
    id: 'F2L 15',
    name: 'Connected Pair Awkward F',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "R U' R' U2 F' U F U R U' R'",
    alts: ["M U L F' L' U' M'", "R' D' R U' R' D R U R U' R'"],
    notes: 'Góc-cạnh dính kề lệch màu (trắng hướng F), tách ra rồi ghép.'
  },
  {
    id: 'F2L 16',
    name: 'Connected Pair Awkward R',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "R U' R' U2 F' U' F",
    alts: ["F' U F U' R U' R'"],
    notes: 'Góc-cạnh dính kề lệch màu (trắng hướng R).'
  },
  {
    id: 'F2L 21',
    name: 'White Up Connected (F)',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "U2 R U R' U R U' R'",
    alts: ["R U' R' U2 R U R'"],
    notes: 'Trắng hướng lên U, dính cạnh bên mặt F.'
  },
  {
    id: 'F2L 22',
    name: 'White Up Connected (R)',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "r U' r' U2 r U r'",
    alts: ["U2 F' U' F U' F' U F"],
    notes: 'Trắng hướng lên U, dính cạnh bên mặt R (dùng r rất nhanh).'
  },
  {
    id: 'F2L 23',
    name: 'White Up Misaligned Pair R',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "U R U' R' U' R U' R' U R U' R'",
    alts: ["R U R' U2 R U R' U' R U R'"],
    notes: 'Trắng hướng lên U, cặp dính sai mặt (R).'
  },
  {
    id: 'F2L 24',
    name: 'White Up Misaligned Pair F',
    group: 'Góc & Cạnh dính nhau (Connected)',
    alg: "F U R U' R' F' R U' R'",
    alts: ["U' F' U F U F' U F U' F' U F"],
    notes: 'Trắng hướng lên U, cặp dính sai mặt (F).'
  },

  // Góc trong slot (6)
  {
    id: 'F2L 25',
    name: 'Corner Solved, Edge in U (F)',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "R' F' R U R U' R' F",
    alts: ["U' F' U F U R U' R'"],
    notes: 'Góc ở đúng slot FR, cạnh trên U khớp mặt F.'
  },
  {
    id: 'F2L 26',
    name: 'Corner Solved, Edge in U (R)',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "U R U' R' U' F' U F",
    alts: ["F R U R' U' F' R U' R'"],
    notes: 'Góc ở đúng slot FR, cạnh trên U khớp mặt R.'
  },
  {
    id: 'F2L 27',
    name: 'Corner Twisted F, Edge in U',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "R U' R' U R U' R'",
    alts: ["R U R' U' R U R'"],
    notes: 'Góc trong slot có trắng hướng F, cạnh ở UF.'
  },
  {
    id: 'F2L 28',
    name: 'Corner Twisted R, Edge in U',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "U2 R U R' U F' U' F U R U' R'",
    alts: ["R' F R F' U2 F' U F U R U' R'"],
    notes: 'Góc trong slot có trắng hướng R, cạnh ở trên tầng U.'
  },
  {
    id: 'F2L 29',
    name: 'Corner Twisted R, Edge Flip',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "R' F R F' R' F R F'",
    alts: ["U' F' U F U' F' U F"],
    notes: 'Góc trong slot (trắng hướng R), 2 sledgehammer cực gọn.'
  },
  {
    id: 'F2L 30',
    name: 'Corner Twisted F, Edge Flip',
    group: 'Góc trong slot (Corner in Slot)',
    alg: "R U R' U' R U R'",
    alts: ["U R U' R' U R U' R'"],
    notes: 'Góc trong slot (trắng hướng F), giải trực tiếp bằng R U R\'.'
  },

  // Cạnh trong slot (6)
  {
    id: 'F2L 31',
    name: 'Edge Solved, Corner White Up',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "U' R' F R F' R U' R'",
    alts: ["R U' R' U F' U F"],
    notes: 'Cạnh ở đúng slot FR, góc trắng hướng lên U.'
  },
  {
    id: 'F2L 32',
    name: 'Edge Solved, Corner White F/R',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "R U R' U' R U R' U' R U R'",
    alts: ["U R U' R' U R U' R' U R U' R'"],
    notes: 'Cạnh đã đúng trong slot, chỉ cần dùng 3 lần Sexy Move (hoặc lặp).'
  },
  {
    id: 'F2L 33',
    name: 'Edge Solved, Corner White F',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "U' R U' R' U2 R U' R'",
    alts: ["U' R U' R' U R U' R'"],
    notes: 'Cạnh đúng trong slot, góc trắng hướng mặt F.'
  },
  {
    id: 'F2L 34',
    name: 'Edge Solved, Corner White R',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "U R U R' U2 R U R'",
    alts: ["U F' U F U2 F' U F"],
    notes: 'Cạnh đúng trong slot, góc trắng hướng mặt R.'
  },
  {
    id: 'F2L 35',
    name: 'Edge Flipped, Corner White F',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "R U R' U' F' U F",
    alts: ["U' R U R' d R' U' R d'", "U2 R U' R' U' F' U' F"],
    notes: 'Cạnh trong slot bị lật ngược, góc trắng hướng mặt F.'
  },
  {
    id: 'F2L 36',
    name: 'Edge Flipped, Corner White R',
    group: 'Cạnh trong slot (Edge in Slot)',
    alg: "U F' U' F U' R U R'",
    alts: ["R U' R' U' R U R' U2 R U' R'"],
    notes: 'Cạnh trong slot bị lật ngược, góc trắng hướng mặt R.'
  },

  // Cả 2 mảnh trong slot (5)
  {
    id: 'F2L 37',
    name: 'Both in Slot (Edge Flipped, Corner Solved)',
    group: 'Cả 2 mảnh trong slot (Both in Slot)',
    alg: "R2 U2 F R2 F' U2 R' U R'",
    alts: ["R U' R' d R' U2 R U2 R' U R d'"],
    notes: 'Góc đúng, cạnh trong slot bị lật (9 moves).'
  },
  {
    id: 'F2L 38',
    name: 'Both in Slot (Corner F, Edge Solved)',
    group: 'Cả 2 mảnh trong slot (Both in Slot)',
    alg: "R U' R' U' R U R' U2 R U' R'",
    alts: ["R U R' U' R U2 R' U' R U R'"],
    notes: 'Cạnh đúng, góc xoắn với mặt trắng ở F.'
  },
  {
    id: 'F2L 39',
    name: 'Both in Slot (Corner R, Edge Solved)',
    group: 'Cả 2 mảnh trong slot (Both in Slot)',
    alg: "R U' R' U R U2 R' U R U' R'",
    alts: ["R U2 R U R' U R U2 R2"],
    notes: 'Cạnh đúng, góc xoắn với mặt trắng ở R.'
  },
  {
    id: 'F2L 40',
    name: 'Both in Slot (Corner F, Edge Flipped)',
    group: 'Cả 2 mảnh trong slot (Both in Slot)',
    alg: "r U' r' U2 r U r' R U R'",
    alts: ["R U' R' U' R U' R' U F' U' F"],
    notes: 'Cạnh bị lật và góc xoắn mặt F cùng nằm trong slot FR.'
  },
  {
    id: 'F2L 41',
    name: 'Both in Slot (Corner R, Edge Flipped)',
    group: 'Cả 2 mảnh trong slot (Both in Slot)',
    alg: "R U R' U' R U' R' U2 F' U' F",
    alts: ["F' U F U' R U R' U' R U R'"],
    notes: 'Cạnh bị lật và góc xoắn mặt R cùng nằm trong slot FR.'
  }
];
