// Dữ liệu Khoá học Tương tác 7 bước dành cho người mới (3×3)
import { invertAlg } from '../../cube/notation.js';

function whiteBottomSetup(alg) {
  return `x2 ${invertAlg(alg)}`;
}

export const COURSE_LESSONS = [
  {
    id: 'overview',
    num: 1,
    title: 'Tổng quan & Cấu trúc Cube',
    shortTitle: 'Cấu trúc Cube',
    tag: 'Bước 1',
    summary: 'Hiểu rõ 3 loại mảnh (Tâm, Cạnh, Góc) và quy ước 6 màu chuẩn WCA trước khi xoay.',
    tips: 'Luôn dùng 6 viên tâm làm mốc cố định: Trắng đối Vàng, Xanh lá đối Xanh dương, Đỏ đối Cam.',
    cases: [
      {
        title: '6 Viên Tâm (Centers) — Điểm tựa cố định',
        explain:
          'Rubik 3×3 có 6 viên tâm ở chính giữa mỗi mặt. Mỗi tâm chỉ có 1 màu và gắn cố định vào trục lõi, nên dù xoay các mặt ngoài thế nào thì vị trí tương đối giữa 6 tâm vẫn không đổi. Theo chuẩn WCA: Trắng đối Vàng, Xanh lá đối Xanh dương, Đỏ đối Cam. Bấm phát để quan sát 6 tâm luôn đứng vững khi xoay các mặt ngoài.',
        alg: "R U F' L D' B",
        setup: '',
        mask: 'centers'
      },
      {
        title: '12 Viên Cạnh (Edges) — Mảnh 2 màu',
        explain:
          'Viên cạnh nằm giữa 2 viên tâm và mang đúng 2 sticker màu. Mảnh cạnh chỉ có thể di chuyển tới vị trí cạnh khác, không bao giờ biến thành góc hay tâm. Thử phát H-Perm bên dưới để thấy 4 viên cạnh tầng trên đổi chỗ cho nhau trong khi toàn bộ 8 góc và 6 tâm vẫn đứng yên.',
        alg: 'M2 U M2 U2 M2 U M2'
      },
      {
        title: '8 Viên Góc (Corners) — Mảnh 3 màu',
        explain:
          '8 viên góc nằm ở 8 đỉnh của khối cube, mỗi viên mang 3 màu. Viên góc chỉ hoán đổi vị trí với các góc khác hoặc xoay lật tại chỗ. Thử phát chuỗi hoán vị 3 góc (A-Perm) để quan sát chỉ 3 viên góc di chuyển còn toàn bộ 12 cạnh và tâm giữ nguyên.',
        alg: "x R' U R' D2 R U' R' D2 R2 x'"
      }
    ]
  },
  {
    id: 'notation',
    num: 2,
    title: 'Ký hiệu xoay (Notation)',
    shortTitle: 'Ký hiệu xoay',
    tag: 'Bước 2',
    summary: "Đọc hiểu ngôn ngữ công thức chuẩn WCA: 6 mặt U/D/R/L/F/B, chiều ngược ('), xoay đôi (2), lớp giữa M và xoay cả khối (x, y).",
    tips: 'Chữ cái đứng một mình luôn là xoay 90° thuận chiều kim đồng hồ khi bạn nhìn thẳng vào mặt đó.',
    cases: [
      {
        title: '6 mặt cơ bản: U, D, R, L, F, B',
        explain:
          'Mỗi chữ cái viết tắt theo tiếng Anh: U (Up - Trên), D (Down - Dưới), R (Right - Phải), L (Left - Trái), F (Front - Trước), B (Back - Sau). Chữ đứng một mình = xoay 90° thuận chiều kim đồng hồ khi nhìn trực diện mặt đó. Hãy bấm từng bước (>) để xem lần lượt 6 mặt xoay.',
        alg: 'R U F L D B',
        setup: ''
      },
      {
        title: "Chiều ngược (') và Xoay đôi (2)",
        explain:
          "Thêm dấu nháy đơn (') như R', U' nghĩa là xoay 90° ngược chiều kim đồng hồ (trả ngược lại chiều thuận). Thêm số 2 như R2, U2 nghĩa là xoay 180° — nửa vòng, xoay theo chiều nào cũng cho cùng một kết quả.",
        alg: "R R' U U' R2 U2",
        setup: ''
      },
      {
        title: 'Lớp giữa (M) & Xoay cả khối (x, y)',
        explain:
          "M (Middle) là lớp đứng ở giữa L và R, quy ước xoay cùng chiều mặt L (M kéo xuống về phía trước, M' đẩy lên). Còn x, y là xoay cả khối cube đổi góc nhìn mà không làm xáo trộn mảnh: x xoay theo chiều R, y xoay theo chiều U.",
        alg: "M M' x x' y y'",
        setup: ''
      }
    ]
  },
  {
    id: 'cross',
    num: 3,
    title: 'Làm dấu cộng đáy (Cross)',
    shortTitle: 'Dấu cộng đáy',
    tag: 'Bước 3',
    summary: 'Giữ tâm trắng ở đáy (D), đưa 4 cạnh trắng xuống khớp đồng thời với tâm trắng và 4 tâm màu xung quanh.',
    tips: 'Đừng chỉ nhìn mỗi mặt trắng: 4 nhánh chữ thập phải khớp màu với cả 4 tâm bên. Khi cần luyện nhìn nhanh ≤ 8 bước, hãy mở Cross Lab!',
    hasCrossLabLink: true,
    cases: [
      {
        title: 'Cạnh trắng ở tầng trên (U), mặt trắng hướng lên trời',
        explain:
          'Đặt tâm trắng ở mặt đáy (D) và tâm vàng ở trên (U). Khi cạnh trắng–xanh dương nằm trên tầng U với sticker trắng ngửa lên trên, bạn xoay U để màu xanh dương thẳng hàng tâm trước (F), rồi xoay F2 hạ thẳng xuống đáy DF.',
        alg: 'U F2',
        setup: whiteBottomSetup('U F2')
      },
      {
        title: 'Đưa cạnh tầng giữa xuống & xoay D căn tâm một lượt',
        explain:
          "Khi hai cạnh đáy đang giữ đúng thứ tự màu tương đối nhưng lệch góc 90° so với tâm, kết hợp hai cạnh còn lại ở tầng giữa: xoay F' và R đưa chúng xuống đáy, rồi chốt D' để cả 4 cạnh chữ thập khớp trọn 4 tâm bên.",
        alg: "F' R D'",
        setup: whiteBottomSetup("F' R D'")
      },
      {
        title: 'Cạnh trắng bị lật ngược ở tầng trên (Bad Edge)',
        explain:
          "Nếu cạnh trắng–xanh dương đã ở tầng U (vị trí UF) nhưng bị lật ngược — mặt trắng hướng ra trước thay vì hướng lên trời — hãy xoay U' né sang trái, rồi dùng R' F R để gài xuống đáy DF mà không phá cạnh DR đã làm.",
        alg: "U' R' F R",
        setup: whiteBottomSetup("U' R' F R")
      },
      {
        title: 'Nối nhiều cạnh mượt trong 5 bước',
        explain:
          "Thay vì đưa từng viên lên mặt vàng rồi hạ xuống, bạn có thể giải nối tiếp nhiều cạnh cạnh nhau. Ở thế này, R' F R D' F2 đưa đồng thời các cạnh ở tầng giữa và tầng trên về khít dấu cộng trắng.",
        alg: "R' F R D' F2",
        setup: whiteBottomSetup("R' F R D' F2")
      }
    ]
  },
  {
    id: 'layer1',
    num: 4,
    title: '4 góc tầng 1',
    shortTitle: '4 góc tầng 1',
    tag: 'Bước 4',
    summary: "Hoàn thành trọn mặt trắng đáy và hàng đầu tiên của 4 mặt bên bằng bộ 4 bước R U R' U' (và tay trái L' U' L U).",
    tips: 'Luôn xoay tầng U trước để đưa viên góc cần chèn nằm ngay phía trên khe đích (giữa 2 tâm trùng với 2 màu bên của góc).',
    cases: [
      {
        title: 'Trường hợp 1: Mặt trắng hướng sang phải (R)',
        explain:
          "Đặt góc trắng–xanh dương–đỏ ở UFR (ngay trên khe đích DFR). Khi sticker trắng nhìn sang bên phải (R), thực hiện đúng 1 lần bộ 4 bước tay phải: R U R' U' để đưa góc xuống gọn gàng.",
        alg: "R U R' U'",
        setup: whiteBottomSetup("R U R' U'")
      },
      {
        title: 'Trường hợp 2: Mặt trắng hướng sang trái (L)',
        explain:
          "Khi góc trắng–xanh dương–cam nằm ở UFL (trên khe DFL) và sticker trắng nhìn sang bên trái (L), dùng đúng bộ 4 bước đối xứng bằng tay trái: L' U' L U.",
        alg: "L' U' L U",
        setup: whiteBottomSetup("L' U' L U")
      },
      {
        title: 'Trường hợp 3: Mặt trắng hướng thẳng lên trên (U)',
        explain:
          "Nếu sticker trắng ngửa lên trên ở UFR, bạn chỉ cần lặp R U R' U' đúng 3 lần liên tiếp để lật góc và khóa xuống đáy (khi quen tay có thể dùng lối tắt 7 bước: R U2 R' U' R U R').",
        alg: "R U R' U' R U R' U' R U R' U'",
        setup: whiteBottomSetup("R U R' U' R U R' U' R U R' U'")
      },
      {
        title: 'Trường hợp 4: Góc nằm sẵn trong khe nhưng bị kẹt/lệch màu',
        explain:
          "Khi góc trắng đã tụt xuống khe đáy DFR nhưng bị xoay sai chiều (mặt trắng chưa úp xuống D), hãy dùng R U R' U' để đá góc đó lên tầng U rồi tiếp tục lặp R U R' U' để chèn lại chuẩn xác.",
        alg: "R U R' U' R U R' U'",
        setup: whiteBottomSetup("R U R' U' R U R' U'")
      }
    ]
  },
  {
    id: 'layer2',
    num: 5,
    title: '4 cạnh tầng 2',
    shortTitle: '4 cạnh tầng 2',
    tag: 'Bước 5',
    summary: 'Tìm ở tầng U các cạnh KHÔNG chứa màu vàng, căn thẳng hàng với tâm mặt trước rồi chèn sang phải hoặc sang trái.',
    tips: 'Nhìn màu mặt trên của viên cạnh: trùng tâm bên PHẢI thì né sang TRÁI (U) trước; trùng tâm bên TRÁI thì né sang PHẢI (U\') trước.',
    cases: [
      {
        title: 'Chèn cạnh sang phải (UF → FR)',
        explain:
          "Cạnh xanh dương–đỏ ở UF (xanh dương trùng tâm trước F, đỏ ở trên trùng tâm phải R). Né sang trái (U), mở khe phải (R U' R'), rồi đóng cặp vào khe bằng (U' F' U F).",
        alg: "U R U' R' U' F' U F",
        setup: whiteBottomSetup("U R U' R' U' F' U F")
      },
      {
        title: 'Chèn cạnh sang trái (UF → FL)',
        explain:
          "Cạnh xanh dương–cam ở UF (xanh dương trùng tâm trước F, cam ở trên trùng tâm trái L). Né sang phải (U'), mở khe trái (L' U L), rồi đóng cặp vào khe bằng (U F U' F').",
        alg: "U' L' U L U F U' F'",
        setup: whiteBottomSetup("U' L' U L U F U' F'")
      },
      {
        title: 'Cạnh kẹt hoặc bị lật ngược trong khe (FR)',
        explain:
          "Khi cạnh xanh dương–đỏ nằm sẵn trong khe FR nhưng bị đảo ngược màu (hoặc kẹt nhầm khe), ta dùng công thức chèn phải (U R U' R' U' F' U F) để đẩy một cạnh tầng trên xuống thay thế và hất cạnh kẹt lên tầng U, căn lại bằng U' rồi chèn phải chuẩn xác.",
        alg: "U R U' R' U' F' U F U' R U' R' U' F' U F",
        setup: whiteBottomSetup("U R U' R' U' F' U F U' R U' R' U' F' U F")
      }
    ]
  },
  {
    id: 'oll',
    num: 6,
    title: 'Định hướng mặt vàng (OLL 2-Look)',
    shortTitle: 'Mặt vàng (OLL)',
    tag: 'Bước 6',
    summary: 'Phủ kín mặt vàng tầng trên qua 2 chặng: tạo Dấu cộng vàng (Chấm / Chữ L / Thanh ngang) rồi lật 4 góc bằng Sune / Antisune.',
    tips: 'Không cần thuộc ngay 57 công thức OLL: nắm chắc tạo Cross vàng + Sune/Antisune là bạn đã xoay được mọi thế mặt vàng.',
    cases: [
      {
        title: 'Chữ L ngược (2 cạnh kề) → Dấu cộng vàng',
        explain:
          "Đặt 2 cạnh vàng kề nhau nằm ở góc 9 giờ và 12 giờ (trái và sau), rồi thực hiện F (U R U' R') F' để lập tức tạo thành dấu cộng vàng.",
        alg: "F U R U' R' F'",
        setup: whiteBottomSetup("F U R U' R' F'")
      },
      {
        title: 'Thanh ngang (2 cạnh đối) → Dấu cộng vàng',
        explain:
          "Xoay U đặt thanh ngang vàng nằm ngang từ trái sang phải, sau đó chạy F (R U R' U') F' để hoàn thành dấu cộng vàng.",
        alg: "F R U R' U' F'",
        setup: whiteBottomSetup("F R U R' U' F'")
      },
      {
        title: 'Dạng Chấm (chưa có cạnh vàng nào) → Dấu cộng vàng',
        explain:
          "Khi chỉ có mỗi tâm vàng ở giữa, chạy F (R U R' U') F' để lên chữ L, rồi tiếp nối bằng f (R U R' U') f' (xoay 2 lớp trước) để chốt luôn dấu cộng vàng.",
        alg: "F R U R' U' F' f R U R' U' f'",
        setup: whiteBottomSetup("F R U R' U' F' f R U R' U' f'")
      },
      {
        title: 'Sune — 1 góc vàng đúng (hình con cá)',
        explain:
          "Đã có dấu cộng vàng và đúng 1 góc vàng hướng lên: đặt góc vàng đó ở trước–trái (UFL) với sticker vàng ở góc UFR hướng ra mặt trước, rồi chạy Sune: R U R' U R U2 R'.",
        alg: "R U R' U R U2 R'",
        setup: whiteBottomSetup("R U R' U R U2 R'")
      },
      {
        title: 'Antisune — Lật 3 góc ngược chiều Sune',
        explain:
          "Phiên bản đảo chiều của Sune: đặt góc vàng đúng ở sau–phải (UBR) với sticker vàng ở UFR hướng sang phải, chạy R U2 R' U' R U' R' để phủ kín toàn bộ mặt vàng trong một lần.",
        alg: "R U2 R' U' R U' R'",
        setup: whiteBottomSetup("R U2 R' U' R U' R'")
      }
    ]
  },
  {
    id: 'pll',
    num: 7,
    title: 'Hoán vị tầng cuối (PLL 2-Look)',
    shortTitle: 'Tầng cuối (PLL)',
    tag: 'Bước 7',
    summary: 'Bước về đích: đưa 4 góc tầng cuối về đúng vị trí (đổi góc kề / chéo), rồi hoán vị 3 hoặc 4 cạnh (Ua, Ub, H) để hoàn tất 6 mặt.',
    tips: 'Tìm cặp góc cùng màu ở một mặt bên ("đèn pha"). Có 1 cặp đèn pha → đổi góc kề; không có cặp nào → đổi góc chéo.',
    cases: [
      {
        title: 'Đổi 2 góc kề (T-Perm)',
        explain:
          "Tìm thấy 1 cặp góc cùng màu (đèn pha), xoay U đưa cặp đèn pha sang bên trái (L) rồi chạy T-Perm: R U R' U' R' F R2 U' R' U' R U R' F' để đưa toàn bộ 4 góc về đúng vị trí.",
        alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
        setup: whiteBottomSetup("R U R' U' R' F R2 U' R' U' R U R' F'")
      },
      {
        title: 'Đổi 2 góc chéo (Y-Perm)',
        explain:
          "Nếu cả 4 mặt bên đều không có cặp góc nào trùng màu nhau, bạn giữ nguyên khối từ bất kỳ góc nào và chạy Y-Perm: F R U' R' U' R U R' F' R U R' U' R' F R F' để đưa 4 góc vào đúng hàng.",
        alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
        setup: whiteBottomSetup("F R U' R' U' R U R' F' R U R' U' R' F R F'")
      },
      {
        title: 'Đổi 3 cạnh ngược chiều KĐH (Ua Perm)',
        explain:
          "Khi 4 góc đã khớp, đặt mặt bên đã hoàn chỉnh (thanh 3 ô cùng màu) ra phía sau (B). Nếu 3 cạnh còn lại cần xoay ngược chiều kim đồng hồ, chạy: M2 U M U2 M' U M2.",
        alg: "M2 U M U2 M' U M2",
        setup: whiteBottomSetup("M2 U M U2 M' U M2")
      },
      {
        title: 'Đổi 3 cạnh thuận chiều KĐH (Ub Perm)',
        explain:
          "Vẫn đặt thanh 3 ô cùng màu ra phía sau (B), nhưng 3 cạnh cần xoay thuận chiều kim đồng hồ: chỉ cần đổi U thành U' so với Ua → M2 U' M U2 M' U' M2.",
        alg: "M2 U' M U2 M' U' M2",
        setup: whiteBottomSetup("M2 U' M U2 M' U' M2")
      },
      {
        title: 'Đổi 2 cặp cạnh đối diện (H Perm)',
        explain:
          'Khi cả 4 mặt bên đều chỉ thiếu viên cạnh giữa đối xứng nhau (Trước↔Sau và Trái↔Phải), chạy H-Perm đối xứng: M2 U M2 U2 M2 U M2 để hoàn thiện trọn vẹn khối Rubik 3×3!',
        alg: 'M2 U M2 U2 M2 U M2',
        setup: whiteBottomSetup('M2 U M2 U2 M2 U M2')
      }
    ]
  }
];
