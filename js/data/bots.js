export const BOTS = [
  {
    id: 'mockiem',
    name: 'Mộc Kiếm',
    avatar: '🪵',
    color: '#38bdf8',
    title: 'Tập sự • Nhịp chuẩn',
    desc: 'Phong độ điềm tĩnh, sai số nhỏ (±4%), phù hợp khởi động giữ nhịp lookahead (×1.10).',
    multiplier: 1.10,
    variance: 0.04,
    comebackBoost: 1.0,
    quotes: {
      start: ['Rei! Mong được chỉ giáo qua từng đường xoay.', 'Giữ vai thả lỏng và bắt đầu thật chắc tay nhé.'],
      win: ['Một đường kiếm gọn gàng. Ván tiếp theo mình vẫn giữ đúng nhịp này.', 'Chậm mà chắc giúp ít mắc lỗi lệch mặt.'],
      lose: ['Đường xoay của bạn rất dứt khoát, mình học được nhiều điều!', 'Tốc độ ấn tượng — Mộc Kiếm xin bái phục ván này.']
    }
  },
  {
    id: 'phonganh',
    name: 'Phong Ảnh',
    avatar: '🍃',
    color: '#00e5a3',
    title: 'Biến hoá • Thất thường',
    desc: 'Lúc nhanh như gió, lúc khựng nhẹ (±10%), buộc bạn giữ tập trung cao độ (×1.00).',
    multiplier: 1.00,
    variance: 0.10,
    comebackBoost: 1.0,
    quotes: {
      start: ['Gió nổi rồi — đừng chớp mắt khi vào tầng cuối nhé!', 'Thử xem hôm nay gió đứng về phía ai.'],
      win: ['Nhát chém thuận gió! Pha PLL vừa rồi ăn khớp tuyệt đối.', 'Chỉ một khoảnh khắc ngập ngừng là đủ phân thắng bại.'],
      lose: ['Bạn đọc trước được đường đi như đoán trước hướng gió vậy!', 'Cú chuyển cặp F2L đó nhanh ngoài dự tính của mình.']
    }
  },
  {
    id: 'hackiem',
    name: 'Hắc Kiếm',
    avatar: '🗡️',
    color: '#f43f5e',
    title: 'Lật kèo • Bản lĩnh cao',
    desc: 'Ép tốc độ liên tục (×0.95) và tăng thêm ×0.97 khi bạn đang dẫn điểm để rèn tâm lý.',
    multiplier: 0.95,
    variance: 0.06,
    comebackBoost: 0.97,
    quotes: {
      start: ['Rút kiếm khỏi vỏ — hãy tung ra toàn bộ tốc độ của bạn.', 'Không có chỗ cho sự do dự trong từng bước xoay.'],
      win: ['Áp lực là lò rèn của kiếm khách. Đứng dậy làm ván tiếp theo!', 'Chỉ cần sơ hở một nhịp AUF, thế trận lập tức đổi chiều.'],
      lose: ['Soremade! Bạn vượt qua sức ép mà không hề run tay — thật đáng nể.', 'Chiến thắng xứng đáng trước lưỡi kiếm đen. Tiếp tục mài giũa nhé!']
    }
  }
];
