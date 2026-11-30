// Kiểm tra tính hợp lệ của chuỗi 54 facelets (U, R, F, D, L, B) cho Rubik 3×3
import { CORNER_NAMES, EDGE_NAMES } from './cubie.js';

const VALID_FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_LABEL_VI = {
  U: 'U (Trắng)',
  R: 'R (Đỏ)',
  F: 'F (Xanh lá)',
  D: 'D (Vàng)',
  L: 'L (Cam)',
  B: 'B (Xanh dương)'
};

const CENTER_INDICES = [4, 13, 22, 31, 40, 49];

const CORNER_FACELETS = [
  [8, 9, 20],   // URF
  [6, 18, 38],  // UFL
  [0, 36, 47],  // ULB
  [2, 45, 11],  // UBR
  [29, 26, 15], // DFR
  [27, 44, 24], // DLF
  [33, 53, 42], // DBL
  [35, 17, 51]  // DRB
];

const EDGE_FACELETS = [
  [5, 10],  // UR
  [7, 19],  // UF
  [3, 37],  // UL
  [1, 46],  // UB
  [32, 16], // DR
  [28, 25], // DF
  [30, 43], // DL
  [34, 52], // DB
  [23, 12], // FR
  [21, 41], // FL
  [50, 39], // BL
  [48, 14]  // BR
];

const CORNER_KEY_TO_ID = new Map(CORNER_NAMES.map((name, idx) => [name, idx]));
const EDGE_KEY_TO_ID = new Map(EDGE_NAMES.map((name, idx) => [name, idx]));

// Tập 24 hướng xoay hợp lệ của 6 tâm (U, R, F, D, L, B)
const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
const CROSS_PRODUCT = {
  'U,R': 'B', 'R,U': 'F', 'U,F': 'R', 'F,U': 'L', 'U,L': 'F', 'L,U': 'B', 'U,B': 'L', 'B,U': 'R',
  'D,R': 'F', 'R,D': 'B', 'D,F': 'L', 'F,D': 'R', 'D,L': 'B', 'L,D': 'F', 'D,B': 'R', 'B,D': 'L',
  'R,F': 'U', 'F,R': 'D', 'F,L': 'U', 'L,F': 'D', 'L,B': 'U', 'B,L': 'D', 'B,R': 'U', 'R,B': 'D'
};

function isValidCenterOrientation(cU, cR, cF, cD, cL, cB) {
  if (OPPOSITE[cU] !== cD || OPPOSITE[cR] !== cL || OPPOSITE[cF] !== cB) return false;
  // Quy tắc bàn tay phải chuẩn WCA: U x R = B (hay F x R = D, U x F = R)
  return CROSS_PRODUCT[`${cU},${cF}`] === cR;
}

function posNameFromIndex(idx) {
  const faceIdx = Math.floor(idx / 9);
  const local = idx % 9;
  const r = Math.floor(local / 3) + 1;
  const c = (local % 3) + 1;
  return `${VALID_FACES[faceIdx]}[${r},${c}]`;
}

function countInversions(arr) {
  let inv = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] > arr[j]) inv++;
    }
  }
  return inv & 1;
}

/**
 * Chuẩn hoá chuỗi facelets về hệ tâm chuẩn (U,R,F,D,L,B) nếu 6 tâm đang là một phép xoay hợp lệ.
 */
export function normalizeFaceletsToCanonical(str) {
  const [cU, cR, cF, cD, cL, cB] = CENTER_INDICES.map((i) => str[i]);
  if (cU === 'U' && cR === 'R' && cF === 'F' && cD === 'D' && cL === 'L' && cB === 'B') {
    return str;
  }
  const map = { [cU]: 'U', [cR]: 'R', [cF]: 'F', [cD]: 'D', [cL]: 'L', [cB]: 'B' };
  let out = '';
  for (let i = 0; i < str.length; i++) out += map[str[i]] || str[i];
  return out;
}

/**
 * Kiểm tra toàn diện chuỗi 54 facelets của Rubik 3×3.
 * @param {string} str
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateFacelets(str) {
  const errors = [];

  if (typeof str !== 'string') {
    return { ok: false, errors: ['Dữ liệu facelets phải là chuỗi ký tự.'] };
  }

  if (str.length !== 54) {
    return { ok: false, errors: [`Độ dài chuỗi phải đủ 54 ô (hiện có ${str.length} ô).`] };
  }

  // 1. Kiểm tra ký tự hợp lệ & đếm số lượng từng màu
  const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
  const invalidPos = [];
  for (let i = 0; i < 54; i++) {
    const ch = str[i];
    if (counts[ch] === undefined) {
      invalidPos.push(`${posNameFromIndex(i)}='${ch}'`);
    } else {
      counts[ch]++;
    }
  }
  if (invalidPos.length) {
    errors.push(`Ký tự màu không hợp lệ tại: ${invalidPos.slice(0, 6).join(', ')}${invalidPos.length > 6 ? '…' : ''}.`);
  }

  const countIssues = [];
  for (const f of VALID_FACES) {
    if (counts[f] !== 9) {
      countIssues.push(`${FACE_LABEL_VI[f]}: ${counts[f]}/9`);
    }
  }
  if (countIssues.length) {
    errors.push(`Số lượng ô màu chưa đúng (mỗi mặt cần 9 ô): ${countIssues.join(', ')}.`);
  }

  // 2. Kiểm tra 6 ô tâm (4, 13, 22, 31, 40, 49) phải phân biệt và đúng hướng không gian
  const centers = CENTER_INDICES.map((idx) => str[idx]);
  const centerSeen = new Map();
  let centersUnique = true;
  centers.forEach((ch, idx) => {
    if (counts[ch] === undefined) {
      centersUnique = false;
      return;
    }
    if (centerSeen.has(ch)) {
      centersUnique = false;
      errors.push(`Hai tâm ${VALID_FACES[centerSeen.get(ch)]} và ${VALID_FACES[idx]} đang trùng màu ${ch}.`);
    } else {
      centerSeen.set(ch, idx);
    }
  });

  if (centersUnique && !isValidCenterOrientation(...centers)) {
    errors.push('Vị trí 6 màu tâm không khớp hình học Rubik chuẩn (hai màu đối diện đặt cạnh nhau hoặc sai đối xứng).');
  }

  if (errors.length) {
    return { ok: false, errors };
  }

  // Chuẩn hoá theo 6 tâm để kiểm tra mảnh góc/cạnh ngay cả khi cube bị xoay tổng thể
  const norm = normalizeFaceletsToCanonical(str);

  // 3. Kiểm tra 8 góc & độ xoắn
  const cp = new Array(8);
  const co = new Array(8);
  const cornerSeenSlot = new Map();
  let cornerValidAll = true;

  for (let i = 0; i < 8; i++) {
    const [a, b, c] = CORNER_FACELETS[i];
    const cols = [norm[a], norm[b], norm[c]];
    let ori = -1;
    let udCount = 0;
    for (let k = 0; k < 3; k++) {
      if (cols[k] === 'U' || cols[k] === 'D') {
        ori = k;
        udCount++;
      }
    }
    if (udCount !== 1) {
      errors.push(`Mảnh góc tại vị trí ${CORNER_NAMES[i]} (${cols.join('')}) không hợp lệ.`);
      cornerValidAll = false;
      continue;
    }
    const key = cols[ori] + cols[(ori + 1) % 3] + cols[(ori + 2) % 3];
    const id = CORNER_KEY_TO_ID.get(key);
    if (id === undefined) {
      errors.push(`Mảnh góc tại vị trí ${CORNER_NAMES[i]} (${cols.join('')}) bị ngược mặt màu không tồn tại.`);
      cornerValidAll = false;
      continue;
    }
    if (cornerSeenSlot.has(id)) {
      errors.push(`Mảnh góc ${CORNER_NAMES[id]} bị trùng (xuất hiện tại ${CORNER_NAMES[cornerSeenSlot.get(id)]} và ${CORNER_NAMES[i]}).`);
      cornerValidAll = false;
    } else {
      cornerSeenSlot.set(id, i);
    }
    cp[i] = id;
    co[i] = ori;
  }

  if (cornerValidAll) {
    const missingCorners = CORNER_NAMES.filter((_, id) => !cornerSeenSlot.has(id));
    if (missingCorners.length) {
      errors.push(`Thiếu mảnh góc: ${missingCorners.join(', ')}.`);
      cornerValidAll = false;
    }
  }

  // 4. Kiểm tra 12 cạnh & độ lật
  const ep = new Array(12);
  const eo = new Array(12);
  const edgeSeenSlot = new Map();
  let edgeValidAll = true;

  for (let i = 0; i < 12; i++) {
    const [a, b] = EDGE_FACELETS[i];
    const c0 = norm[a];
    const c1 = norm[b];
    let ori = 0;
    if (c0 === 'U' || c0 === 'D') ori = 0;
    else if (c1 === 'U' || c1 === 'D') ori = 1;
    else if (c0 === 'F' || c0 === 'B') ori = 0;
    else ori = 1;

    const key = ori === 0 ? c0 + c1 : c1 + c0;
    const id = EDGE_KEY_TO_ID.get(key);
    if (id === undefined) {
      errors.push(`Mảnh cạnh tại vị trí ${EDGE_NAMES[i]} (${c0}${c1}) không hợp lệ.`);
      edgeValidAll = false;
      continue;
    }
    if (edgeSeenSlot.has(id)) {
      errors.push(`Mảnh cạnh ${EDGE_NAMES[id]} bị trùng (xuất hiện tại ${EDGE_NAMES[edgeSeenSlot.get(id)]} và ${EDGE_NAMES[i]}).`);
      edgeValidAll = false;
    } else {
      edgeSeenSlot.set(id, i);
    }
    ep[i] = id;
    eo[i] = ori;
  }

  if (edgeValidAll) {
    const missingEdges = EDGE_NAMES.filter((_, id) => !edgeSeenSlot.has(id));
    if (missingEdges.length) {
      errors.push(`Thiếu mảnh cạnh: ${missingEdges.join(', ')}.`);
      edgeValidAll = false;
    }
  }

  // 5. Kiểm tra định luật bảo toàn: tổng xoắn góc % 3, tổng lật cạnh % 2, parity
  if (cornerValidAll) {
    const twistSum = co.reduce((acc, x) => acc + x, 0);
    if (twistSum % 3 !== 0) {
      errors.push(`Lỗi xoắn góc: tổng độ xoắn góc = ${twistSum} (không chia hết cho 3, có góc bị xoay sai).`);
    }
  }

  if (edgeValidAll) {
    const flipSum = eo.reduce((acc, x) => acc + x, 0);
    if (flipSum % 2 !== 0) {
      errors.push(`Lỗi lật cạnh: tổng độ lật cạnh = ${flipSum} (số lẻ — có cạnh bị lật ngược).`);
    }
  }

  if (cornerValidAll && edgeValidAll) {
    const cParity = countInversions(cp);
    const eParity = countInversions(ep);
    if (cParity !== eParity) {
      errors.push('Lỗi chẵn lẻ (Parity): hoán vị góc và cạnh không khớp (có 2 mảnh bị đổi chỗ cho nhau).');
    }
  }

  return { ok: errors.length === 0, errors };
}
