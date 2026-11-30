// Mô hình Cubie 3x3 cho search nhanh — bảng move sinh tự động từ sim.js
import { Cube } from '../cube/sim.js';

// Thứ tự 8 góc & 12 cạnh chuẩn
export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Chỉ số facelets theo thứ tự toFacelets() (U:0..8, R:9..17, F:18..26, D:27..35, L:36..44, B:45..53)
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

const CORNER_KEY_TO_ID = new Map();
CORNER_NAMES.forEach((name, idx) => {
  const s = [name[0], name[1], name[2]];
  CORNER_KEY_TO_ID.set(s.join(''), idx);
});

const EDGE_KEY_TO_ID = new Map();
EDGE_NAMES.forEach((name, idx) => {
  EDGE_KEY_TO_ID.set(name, idx);
});

export class CubieCube {
  constructor(cp, co, ep, eo) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() {
    return new CubieCube(this.cp, this.co, this.ep, this.eo);
  }

  multiply(b) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let i = 0; i < 8; i++) {
      cp[i] = this.cp[b.cp[i]];
      co[i] = (this.co[b.cp[i]] + b.co[i]) % 3;
    }
    const ep = new Array(12);
    const eo = new Array(12);
    for (let i = 0; i < 12; i++) {
      ep[i] = this.ep[b.ep[i]];
      eo[i] = (this.eo[b.ep[i]] + b.eo[i]) & 1;
    }
    return new CubieCube(cp, co, ep, eo);
  }

  applyMove(moveName) {
    const m = MOVE_TABLE[moveName];
    if (!m) throw new Error(`Move không có trong bảng cubie: ${moveName}`);
    return this.multiply(m);
  }

  applyAlg(alg) {
    let cur = this.clone();
    const tokens = String(alg || '').trim().split(/\s+/).filter(Boolean);
    for (const t of tokens) cur = cur.applyMove(t);
    return cur;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) {
      if (this.cp[i] !== i || this.co[i] !== 0) return false;
    }
    for (let i = 0; i < 12; i++) {
      if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    }
    return true;
  }

  static fromSim(sim) {
    const facelets = sim.toFacelets();
    const cp = new Array(8);
    const co = new Array(8);
    for (let i = 0; i < 8; i++) {
      const [a, b, c] = CORNER_FACELETS[i];
      const cols = [facelets[a], facelets[b], facelets[c]];
      let ori = 0;
      if (cols[1] === 'U' || cols[1] === 'D') ori = 1;
      else if (cols[2] === 'U' || cols[2] === 'D') ori = 2;
      const key = cols[ori] + cols[(ori + 1) % 3] + cols[(ori + 2) % 3];
      const id = CORNER_KEY_TO_ID.get(key);
      if (id === undefined) throw new Error(`Góc không hợp lệ tại slot ${i}: ${cols.join('')}`);
      cp[i] = id;
      co[i] = ori;
    }

    const ep = new Array(12);
    const eo = new Array(12);
    for (let i = 0; i < 12; i++) {
      const [a, b] = EDGE_FACELETS[i];
      const c0 = facelets[a];
      const c1 = facelets[b];
      let ori = 0;
      if (c0 === 'U' || c0 === 'D') ori = 0;
      else if (c1 === 'U' || c1 === 'D') ori = 1;
      else if (c0 === 'F' || c0 === 'B') ori = 0;
      else ori = 1;
      const key = ori === 0 ? c0 + c1 : c1 + c0;
      const id = EDGE_KEY_TO_ID.get(key);
      if (id === undefined) throw new Error(`Cạnh không hợp lệ tại slot ${i}: ${c0}${c1}`);
      ep[i] = id;
      eo[i] = ori;
    }

    return new CubieCube(cp, co, ep, eo);
  }
}

// Sinh bảng 18 move cơ bản tự động từ sim.js
export const BASIC_MOVES = [
  'U', 'U2', "U'",
  'R', 'R2', "R'",
  'F', 'F2', "F'",
  'D', 'D2', "D'",
  'L', 'L2', "L'",
  'B', 'B2', "B'"
];

export const MOVE_TABLE = {};
const baseSim = new Cube(3);
for (const mv of BASIC_MOVES) {
  MOVE_TABLE[mv] = CubieCube.fromSim(baseSim.apply(mv));
}
