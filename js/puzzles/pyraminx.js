// Mô phỏng hình học 3D 36 sticker cho Pyraminx (chuẩn WCA)

export const PYRA_FACES = ['F', 'L', 'R', 'D'];

export const PYRA_COLORS = {
  F: '#009b48', // Xanh lá (mặt trước)
  L: '#b71234', // Đỏ (mặt trái)
  R: '#0046ad', // Xanh dương (mặt phải)
  D: '#ffd500'  // Vàng (mặt đáy)
};

const SQRT2 = Math.SQRT2;
const SQRT3 = Math.sqrt(3);
const SQRT6 = Math.sqrt(6);

// 4 đỉnh của tứ diện đều nội tiếp mặt cầu đơn vị, tâm tại gốc toạ độ
export const PYRA_VERTICES = {
  U: [0, 1, 0],
  L: [-SQRT6 / 3, -1 / 3, SQRT2 / 3],
  R: [SQRT6 / 3, -1 / 3, SQRT2 / 3],
  B: [0, -1 / 3, -2 * SQRT2 / 3]
};

// Định nghĩa 4 mặt: 3 đỉnh theo thứ tự khớp với lưới 2D trải phẳng, kèm pháp tuyến hướng ra ngoài
export const PYRA_FACE_DEFS = {
  F: { verts: ['U', 'L', 'R'], opp: 'B' },
  L: { verts: ['U', 'B', 'L'], opp: 'R' },
  R: { verts: ['U', 'R', 'B'], opp: 'L' },
  D: { verts: ['L', 'R', 'B'], opp: 'U' }
};

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function scale3(v, s) {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

// Công thức xoay Rodrigues quanh trục đơn vị k một góc theta (radian)
export function rotateRodrigues(v, k, theta) {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const kCrossV = cross3(k, v);
  const kDotV = dot3(k, v);
  const term1 = scale3(v, cosT);
  const term2 = scale3(kCrossV, sinT);
  const term3 = scale3(k, kDotV * (1 - cosT));
  return add3(add3(term1, term2), term3);
}

// Tạo toạ độ chuẩn cho 36 vị trí sticker (9 tam giác mỗi mặt)
function buildCanonicalSlots() {
  const slots = [];
  for (let fIdx = 0; fIdx < PYRA_FACES.length; fIdx++) {
    const face = PYRA_FACES[fIdx];
    const def = PYRA_FACE_DEFS[face];
    const v0 = PYRA_VERTICES[def.verts[0]];
    const v1 = PYRA_VERTICES[def.verts[1]];
    const v2 = PYRA_VERTICES[def.verts[2]];
    const oppV = PYRA_VERTICES[def.opp];
    const normal = [-oppV[0], -oppV[1], -oppV[2]];

    let localIdx = 0;
    for (let r = 0; r < 3; r++) {
      // Các tam giác hướng lên trên lưới mặt (barycentric tổng = 3)
      for (let c = 0; c <= r; c++) {
        const w0 = (7 - 3 * r) / 9;
        const w1 = (3 * (r - c) + 1) / 9;
        const w2 = (3 * c + 1) / 9;
        const pos = add3(add3(scale3(v0, w0), scale3(v1, w1)), scale3(v2, w2));
        const isTip = (r === 0 && c === 0) || (r === 2 && (c === 0 || c === 2));
        slots.push({
          slot: fIdx * 9 + localIdx,
          face,
          localIdx,
          row: r,
          col: c,
          up: true,
          baryVerts: [
            [3 - r, r - c, c],
            [2 - r, r + 1 - c, c],
            [2 - r, r - c, c + 1]
          ],
          pos,
          normal,
          kind: isTip ? 'tip' : 'edge'
        });
        localIdx++;
      }
      // Các tam giác hướng xuống (chính là 3 tâm trục của mỗi mặt)
      if (r >= 1) {
        for (let c = 0; c < r; c++) {
          const w0 = (8 - 3 * r) / 9;
          const w1 = (3 * (r - c) - 1) / 9;
          const w2 = (3 * c + 2) / 9;
          const pos = add3(add3(scale3(v0, w0), scale3(v1, w1)), scale3(v2, w2));
          slots.push({
            slot: fIdx * 9 + localIdx,
            face,
            localIdx,
            row: r,
            col: c,
            up: false,
            baryVerts: [
              [3 - r, r - c, c],
              [3 - r, r - 1 - c, c + 1],
              [2 - r, r - c, c + 1]
            ],
            pos,
            normal,
            kind: 'center'
          });
          localIdx++;
        }
      }
    }
  }
  return slots;
}

export const CANONICAL_SLOTS = buildCanonicalSlots();
export const BODY_SLOT_INDICES = CANONICAL_SLOTS
  .filter((s) => s.kind !== 'tip')
  .map((s) => s.slot);
export const TIP_SLOT_INDICES = CANONICAL_SLOTS
  .filter((s) => s.kind === 'tip')
  .map((s) => s.slot);

// Ngưỡng tích vô hướng (pos · axis):
// - Đỉnh (tip): 19/27 ≈ 0.7037
// - Tâm trục: 11/27 ≈ 0.4074
// - Cạnh thuộc lớp: 7/27 ≈ 0.2593
// - Phần còn lại: <= -1/27 ≈ -0.0370
const TIP_DOT_THRESHOLD = 0.55;
const LAYER_DOT_THRESHOLD = 0.10;
const ANGLE_CW = (-2 * Math.PI) / 3;

function snapSlotIndex(pos) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < CANONICAL_SLOTS.length; i++) {
    const p = CANONICAL_SLOTS[i].pos;
    const dx = pos[0] - p[0];
    const dy = pos[1] - p[1];
    const dz = pos[2] - p[2];
    const d = dx * dx + dy * dy + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function tokenizePyraAlg(alg) {
  if (!alg) return [];
  if (Array.isArray(alg)) return alg.map((s) => String(s).trim()).filter(Boolean);
  const cleaned = String(alg).replace(/[()[\],]/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/);
}

export function parsePyraMove(token) {
  const raw = String(token || '').trim();
  const m = /^([ULRBulrb])(2'|2|')?$/.exec(raw);
  if (!m) {
    throw new Error(`Ký hiệu Pyraminx không hợp lệ: "${raw}"`);
  }
  const letter = m[1];
  const mod = m[2] || '';
  const isTip = letter !== letter.toUpperCase();
  const axisName = letter.toUpperCase();

  let turns = 1; // 1 = thuận chiều kim đồng hồ 120° (-2π/3 quanh trục hướng ra ngoài)
  if (mod === "'" || mod === '2') turns = 2;
  else if (mod === "2'") turns = 1;

  const canonicalMod = turns === 1 ? '' : "'";
  return {
    token: raw,
    move: letter + canonicalMod,
    letter,
    axisName,
    isTip,
    turns
  };
}

export function invertPyraAlg(alg) {
  const tokens = tokenizePyraAlg(alg);
  const out = [];
  for (let i = tokens.length - 1; i >= 0; i--) {
    const p = parsePyraMove(tokens[i]);
    const invMod = p.turns === 1 ? "'" : '';
    out.push(p.letter + invMod);
  }
  return out.join(' ');
}

export function simplifyPyraAlg(alg) {
  const tokens = tokenizePyraAlg(alg);
  const stack = [];
  for (const tok of tokens) {
    const p = parsePyraMove(tok);
    const prev = stack[stack.length - 1];
    if (prev && prev.letter === p.letter) {
      const sum = (prev.turns + p.turns) % 3;
      if (sum === 0) stack.pop();
      else {
        prev.turns = sum;
        prev.move = prev.letter + (sum === 1 ? '' : "'");
      }
    } else {
      stack.push({ letter: p.letter, turns: p.turns, move: p.move });
    }
  }
  return stack.map((x) => x.move).join(' ');
}

export class Pyraminx {
  constructor() {
    this.reset();
  }

  reset() {
    this.stickers = CANONICAL_SLOTS.map((c) => ({
      slot: c.slot,
      currentFace: c.face,
      color: c.face,
      kind: c.kind,
      pos: c.pos.slice(),
      normal: c.normal.slice()
    }));
    this.bySlot = this.stickers.slice();
    return this;
  }

  clone() {
    const p = new Pyraminx();
    p.stickers = this.stickers.map((s) => ({
      slot: s.slot,
      currentFace: s.currentFace,
      color: s.color,
      kind: s.kind,
      pos: s.pos.slice(),
      normal: s.normal.slice()
    }));
    p.bySlot = new Array(36);
    for (const s of p.stickers) p.bySlot[s.slot] = s;
    return p;
  }

  applyMove(token) {
    const parsed = typeof token === 'string' ? parsePyraMove(token) : token;
    const axis = PYRA_VERTICES[parsed.axisName];
    const threshold = parsed.isTip ? TIP_DOT_THRESHOLD : LAYER_DOT_THRESHOLD;
    const angle = ANGLE_CW * parsed.turns;

    for (const s of this.stickers) {
      if (dot3(s.pos, axis) >= threshold) {
        const rotPos = rotateRodrigues(s.pos, axis, angle);
        const targetIdx = snapSlotIndex(rotPos);
        const canon = CANONICAL_SLOTS[targetIdx];
        s.slot = targetIdx;
        s.currentFace = canon.face;
        s.pos = canon.pos.slice();
        s.normal = canon.normal.slice();
      }
    }
    for (const s of this.stickers) {
      this.bySlot[s.slot] = s;
    }
    return this;
  }

  apply(alg) {
    const tokens = tokenizePyraAlg(alg);
    for (const tok of tokens) {
      this.applyMove(tok);
    }
    return this;
  }

  // Trả về 9 màu sticker theo thứ tự cục bộ (0..8) trên mặt chỉ định
  getFaceColors(face) {
    const fIdx = PYRA_FACES.indexOf(face);
    if (fIdx < 0) throw new Error(`Mặt Pyraminx không hợp lệ: ${face}`);
    const out = new Array(9);
    const base = fIdx * 9;
    for (let i = 0; i < 9; i++) {
      out[i] = this.bySlot[base + i].color;
    }
    return out;
  }

  // Khoá trạng thái 24 sticker phần thân (12 tâm trục + 12 cạnh), bỏ qua 4 đỉnh
  bodyStateKey() {
    let key = '';
    for (let i = 0; i < BODY_SLOT_INDICES.length; i++) {
      key += this.bySlot[BODY_SLOT_INDICES[i]].color;
    }
    return key;
  }

  // Khoá trạng thái đầy đủ 36 sticker
  stateKey() {
    let key = '';
    for (let i = 0; i < 36; i++) {
      key += this.bySlot[i].color;
    }
    return key;
  }

  isBodySolved() {
    for (let fIdx = 0; fIdx < 4; fIdx++) {
      const base = fIdx * 9;
      let refColor = null;
      for (let i = 0; i < 9; i++) {
        const s = this.bySlot[base + i];
        if (s.kind === 'tip') continue;
        if (refColor === null) refColor = s.color;
        else if (s.color !== refColor) return false;
      }
    }
    return true;
  }

  isSolved() {
    for (let fIdx = 0; fIdx < 4; fIdx++) {
      const base = fIdx * 9;
      const refColor = this.bySlot[base].color;
      for (let i = 1; i < 9; i++) {
        if (this.bySlot[base + i].color !== refColor) return false;
      }
    }
    return true;
  }
}
