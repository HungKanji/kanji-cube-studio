// Bộ mô phỏng Cube NxN theo sticker, tổng quát hoá từ pll-attack-trainer

export const WCA_COLORS = {
  U: '#ffffff',
  F: '#009b48',
  R: '#b71234',
  L: '#ff5800',
  B: '#0046ad',
  D: '#ffd500'
};

export const LL_COLORS = {
  U: '#ffd500',
  F: '#009b48',
  R: '#ff5800',
  L: '#b71234',
  B: '#0046ad',
  D: '#ffffff'
};

const FACE_NORMALS = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0]
};

function rotateVec90(v, axis) {
  const [x, y, z] = v;
  if (axis === 'x') return [x, -z, y];
  if (axis === 'y') return [z, y, -x];
  return [-y, x, z];
}

function rotateVec(v, axis, turns) {
  const t = ((turns % 4) + 4) % 4;
  let r = [v[0], v[1], v[2]];
  for (let i = 0; i < t; i++) r = rotateVec90(r, axis);
  return [r[0] || 0, r[1] || 0, r[2] || 0];
}

export function tokenizeAlg(alg) {
  if (!alg) return [];
  const cleaned = String(alg).replace(/[()[\]]/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/);
}

const FACE_AXIS_INFO = {
  R: { axis: 'x', sign: 1, baseTurns: 3 },
  L: { axis: 'x', sign: -1, baseTurns: 1 },
  U: { axis: 'y', sign: 1, baseTurns: 3 },
  D: { axis: 'y', sign: -1, baseTurns: 1 },
  F: { axis: 'z', sign: 1, baseTurns: 3 },
  B: { axis: 'z', sign: -1, baseTurns: 1 }
};

const SLICE_INFO = {
  M: { axis: 'x', baseTurns: 1 },
  E: { axis: 'y', baseTurns: 1 },
  S: { axis: 'z', baseTurns: 3 }
};

const ROT_INFO = {
  x: { axis: 'x', baseTurns: 3 },
  y: { axis: 'y', baseTurns: 3 },
  z: { axis: 'z', baseTurns: 3 }
};

export function parseMove(token, N = 3) {
  const m = /^(\d*)([URFDLBMESxyzurfdlb])(w?)(2'|2|')?$/.exec(token);
  if (!m) throw new Error(`Ký hiệu move không hợp lệ: ${token}`);

  const numStr = m[1];
  const letter = m[2];
  const hasW = m[3] === 'w';
  const mod = m[4] || '';
  const maxCoord = N - 1;
  const idx = { x: 0, y: 1, z: 2 };

  let axis, baseTurns, filter;

  if (ROT_INFO[letter]) {
    if (numStr || hasW) throw new Error(`Ký hiệu xoay không hợp lệ: ${token}`);
    axis = ROT_INFO[letter].axis;
    baseTurns = ROT_INFO[letter].baseTurns;
    filter = () => true;
  } else if (SLICE_INFO[letter]) {
    if (numStr || hasW) throw new Error(`Ký hiệu slice không hợp lệ: ${token}`);
    if (N % 2 === 0) throw new Error(`Cube ${N}×${N} không có move ${letter}`);
    axis = SLICE_INFO[letter].axis;
    baseTurns = SLICE_INFO[letter].baseTurns;
    const axIdx = idx[axis];
    filter = (p) => p[axIdx] === 0;
  } else {
    const upper = letter.toUpperCase();
    const isLower = letter !== upper;
    const info = FACE_AXIS_INFO[upper];
    axis = info.axis;
    baseTurns = info.baseTurns;
    const axIdx = idx[axis];
    const isWide = isLower || hasW;

    if (isWide) {
      const layers = numStr ? parseInt(numStr, 10) : 2;
      if (layers < 1 || layers > N) throw new Error(`Số lớp wide không hợp lệ: ${token}`);
      const limit = maxCoord - 2 * (layers - 1);
      filter = info.sign > 0
        ? (p) => p[axIdx] >= limit
        : (p) => p[axIdx] <= -limit;
    } else if (numStr) {
      const sliceNum = parseInt(numStr, 10);
      if (sliceNum < 1 || sliceNum > N) throw new Error(`Số lớp slice không hợp lệ: ${token}`);
      const target = info.sign * (maxCoord - 2 * (sliceNum - 1));
      filter = (p) => p[axIdx] === target;
    } else {
      const target = info.sign * maxCoord;
      filter = (p) => p[axIdx] === target;
    }
  }

  let turns = baseTurns;
  if (mod === "'") turns = (4 - baseTurns) % 4;
  else if (mod === '2' || mod === "2'") turns = (baseTurns * 2) % 4;

  return { axis, turns, filter };
}

export class Cube {
  constructor(size = 3, stickers = null) {
    this.size = size;
    this.stickers = stickers || Cube.createSolvedStickers(size);
  }

  static createSolvedStickers(N) {
    const stickers = [];
    const coords = [];
    for (let i = 0; i < N; i++) coords.push(-(N - 1) + 2 * i);
    const max = N - 1;

    for (const a of coords) {
      for (const b of coords) {
        stickers.push({ pos: [a, max, b], normal: [0, 1, 0], face: 'U' });
        stickers.push({ pos: [a, -max, b], normal: [0, -1, 0], face: 'D' });
        stickers.push({ pos: [a, b, max], normal: [0, 0, 1], face: 'F' });
        stickers.push({ pos: [a, b, -max], normal: [0, 0, -1], face: 'B' });
        stickers.push({ pos: [max, a, b], normal: [1, 0, 0], face: 'R' });
        stickers.push({ pos: [-max, a, b], normal: [-1, 0, 0], face: 'L' });
      }
    }
    return stickers;
  }

  clone() {
    return new Cube(
      this.size,
      this.stickers.map((s) => ({
        pos: [s.pos[0], s.pos[1], s.pos[2]],
        normal: [s.normal[0], s.normal[1], s.normal[2]],
        face: s.face
      }))
    );
  }

  applyMoveInPlace(token) {
    const { axis, turns, filter } = parseMove(token, this.size);
    for (let i = 0; i < this.stickers.length; i++) {
      const s = this.stickers[i];
      if (filter(s.pos)) {
        s.pos = rotateVec(s.pos, axis, turns);
        s.normal = rotateVec(s.normal, axis, turns);
      }
    }
    return this;
  }

  apply(alg) {
    const next = this.clone();
    const tokens = tokenizeAlg(alg);
    for (const t of tokens) next.applyMoveInPlace(t);
    return next;
  }

  getCenterFaces() {
    const map = {};
    if (this.size % 2 === 1) {
      for (const s of this.stickers) {
        if (s.pos[0] === s.normal[0] * (this.size - 1) &&
            s.pos[1] === s.normal[1] * (this.size - 1) &&
            s.pos[2] === s.normal[2] * (this.size - 1)) {
          map[s.normal.join(',')] = s.face;
        }
      }
      return map;
    }
    // Với cube N chẵn, lấy mặt có số sticker nhiều nhất trên mỗi hướng (hoặc sticker đầu tiên nếu tất cả giống nhau)
    const buckets = {};
    for (const s of this.stickers) {
      const k = s.normal.join(',');
      if (!buckets[k]) buckets[k] = {};
      buckets[k][s.face] = (buckets[k][s.face] || 0) + 1;
    }
    for (const k of Object.keys(buckets)) {
      let bestFace = null;
      let bestCount = -1;
      for (const f of Object.keys(buckets[k])) {
        if (buckets[k][f] > bestCount) {
          bestCount = buckets[k][f];
          bestFace = f;
        }
      }
      map[k] = bestFace;
    }
    return map;
  }

  isSolved() {
    const buckets = {};
    for (const s of this.stickers) {
      const k = s.normal.join(',');
      if (!buckets[k]) buckets[k] = s.face;
      else if (buckets[k] !== s.face) return false;
    }
    return true;
  }

  // Trả về ma trận N×N cho một mặt (nhìn trực diện đúng chuẩn Kociemba)
  faceGrid(face) {
    const N = this.size;
    const max = N - 1;
    const n = FACE_NORMALS[face];
    const byPos = new Map();
    for (const s of this.stickers) {
      if (s.normal[0] === n[0] && s.normal[1] === n[1] && s.normal[2] === n[2]) {
        byPos.set(`${s.pos[0]},${s.pos[1]},${s.pos[2]}`, s.face);
      }
    }
    const grid = [];
    for (let r = 0; r < N; r++) {
      const row = [];
      for (let c = 0; c < N; c++) {
        let key;
        if (face === 'U') key = `${-max + 2 * c},${max},${-max + 2 * r}`;
        else if (face === 'R') key = `${max},${max - 2 * r},${max - 2 * c}`;
        else if (face === 'F') key = `${-max + 2 * c},${max - 2 * r},${max}`;
        else if (face === 'D') key = `${-max + 2 * c},${-max},${max - 2 * r}`;
        else if (face === 'L') key = `${-max},${max - 2 * r},${-max + 2 * c}`;
        else key = `${max - 2 * c},${max - 2 * r},${-max}`;
        row.push(byPos.get(key) || '?');
      }
      grid.push(row);
    }
    return grid;
  }

  toFacelets() {
    if (this.size !== 3) throw new Error('toFacelets chỉ hỗ trợ cube 3×3');
    const order = ['U', 'R', 'F', 'D', 'L', 'B'];
    let out = '';
    for (const f of order) {
      const g = this.faceGrid(f);
      for (const row of g) out += row.join('');
    }
    return out;
  }

  static fromFacelets(str) {
    if (!str || str.length !== 54) throw new Error('Chuỗi facelets phải đủ 54 ký tự');
    const N = 3;
    const max = 2;
    const order = ['U', 'R', 'F', 'D', 'L', 'B'];
    const stickers = [];
    let idx = 0;
    for (const face of order) {
      const normal = [...FACE_NORMALS[face]];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const ch = str[idx++];
          let pos;
          if (face === 'U') pos = [-max + 2 * c, max, -max + 2 * r];
          else if (face === 'R') pos = [max, max - 2 * r, max - 2 * c];
          else if (face === 'F') pos = [-max + 2 * c, max - 2 * r, max];
          else if (face === 'D') pos = [-max + 2 * c, -max, max - 2 * r];
          else if (face === 'L') pos = [-max, max - 2 * r, -max + 2 * c];
          else pos = [max - 2 * c, max - 2 * r, -max];
          stickers.push({ pos, normal, face: ch });
        }
      }
    }
    return new Cube(3, stickers);
  }
}
