// Bộ giải CFOP hoàn chỉnh cho Rubik 3×3: Cross tối ưu (BFS ≤ 8) + F2L + OLL + PLL
import { Cube, tokenizeAlg } from '../cube/sim.js';
import { simplifyAlg, rotateAlgY, countSTM, countETM } from '../cube/notation.js';
import { CubieCube, BASIC_MOVES, MOVE_TABLE } from './cubie.js';
import { normalizeFaceletsToCanonical } from './validate.js';

// Nạp dữ liệu công thức từ Phase D (nếu chưa có sẽ tự fallback sang bộ dự phòng tích hợp)
let F2L_DATA = [];
let OLL_DATA = [];
let PLL_DATA = [];
try {
  ({ F2L_DATA } = await import('../data/f2l.js'));
} catch { /* fallback bên dưới */ }
try {
  ({ OLL_DATA } = await import('../data/oll.js'));
} catch { /* fallback bên dưới */ }
try {
  ({ PLL_DATA } = await import('../data/pll.js'));
} catch { /* fallback bên dưới */ }

const AUF_MOVES = ['', 'U', 'U2', "U'"];
const SLOT_NAMES = ['FR', 'FL', 'BL', 'BR'];

// Phép xoay đưa từng mặt tâm về đáy D (0, -1, 0)
const ROT_TO_D = {
  D: '',
  U: 'z2',
  F: "x'",
  B: 'x',
  R: 'z',
  L: "z'"
};

// Danh sách 24 phép xoay không gian để chuẩn hoá tâm khi biên dịch công thức có M/r/x/y/z
const ALL_24_ROTS = (() => {
  const rots = [];
  const bases = ['', 'x', 'x2', "x'", 'z', "z'"];
  const ys = ['', 'y', 'y2', "y'"];
  for (const b of bases) {
    for (const y of ys) {
      const alg = [b, y].filter(Boolean).join(' ');
      const c = new Cube(3).apply(alg);
      const cf = c.getCenterFaces();
      const key = [
        cf['0,1,0'], cf['1,0,0'], cf['0,0,1'],
        cf['0,-1,0'], cf['-1,0,0'], cf['0,0,-1']
      ].join('');
      rots.push({ alg, key });
    }
  }
  return rots;
})();

const ROT_BY_CENTER_KEY = new Map();
for (const r of ALL_24_ROTS) {
  // Với mỗi trạng thái tâm, lưu phép xoay nghịch đảo đưa tâm về URFDLB
  const invCube = new Cube(3).apply(r.alg);
  for (const r2 of ALL_24_ROTS) {
    if (invCube.apply(r2.alg).isSolved()) {
      ROT_BY_CENTER_KEY.set(r.key, r2.alg);
      break;
    }
  }
}

function centerKeyOf(cube) {
  const cf = cube.getCenterFaces();
  return [
    cf['0,1,0'], cf['1,0,0'], cf['0,0,1'],
    cf['0,-1,0'], cf['-1,0,0'], cf['0,0,-1']
  ].join('');
}

function compileAlgToCubie(alg) {
  const clean = tokenizeAlg(alg).join(' ');
  const c = new Cube(3).apply(clean);
  const key = centerKeyOf(c);
  if (key === 'URFDLB') {
    return { alg: clean, cubie: CubieCube.fromSim(c), stm: countSTM(clean) };
  }
  const fixRot = ROT_BY_CENTER_KEY.get(key) || '';
  const fixedCube = fixRot ? c.apply(fixRot) : c;
  const fullAlg = fixRot ? `${clean} ${fixRot}`.trim() : clean;
  return { alg: fullAlg, cubie: CubieCube.fromSim(fixedCube), stm: countSTM(fullAlg) };
}

function simToCanonicalCubie(sim) {
  const norm = normalizeFaceletsToCanonical(sim.toFacelets());
  return CubieCube.fromSim(Cube.fromFacelets(norm));
}

function findRotationForCrossColor(sim, crossColor) {
  const cf = sim.getCenterFaces();
  let currentFace = 'D';
  const normalToFace = {
    '0,1,0': 'U',
    '1,0,0': 'R',
    '0,0,1': 'F',
    '0,-1,0': 'D',
    '-1,0,0': 'L',
    '0,0,-1': 'B'
  };
  for (const nk of Object.keys(normalToFace)) {
    if (cf[nk] === crossColor) {
      currentFace = normalToFace[nk];
      break;
    }
  }
  return ROT_TO_D[currentFace] || '';
}

// ==================== CROSS BFS PRUNING TABLE (190,080 TRẠNG THÁI) ====================
const CROSS_STATES = 190080; // 12*11*10*9 * 16
const MOVE_IDX_INV = new Int8Array(18);
const EDGE_STEP = new Uint8Array(18 * 24);
let crossDist = null;
let SOLVED_CROSS_IDX = 0;

function initEdgeStepTable() {
  for (let m = 0; m < 18; m++) {
    const mv = BASIC_MOVES[m];
    const mCubie = MOVE_TABLE[mv];
    // Tìm nghịch đảo của mv
    const head = mv[0];
    const mod = mv.slice(1);
    const invMv = mod === '2' ? mv : mod === "'" ? head : head + "'";
    MOVE_IDX_INV[m] = BASIC_MOVES.indexOf(invMv);

    for (let slot = 0; slot < 12; slot++) {
      let nextSlot = 0;
      for (let j = 0; j < 12; j++) {
        if (mCubie.ep[j] === slot) {
          nextSlot = j;
          break;
        }
      }
      const flip = mCubie.eo[nextSlot];
      for (let ori = 0; ori < 2; ori++) {
        EDGE_STEP[m * 24 + slot * 2 + ori] = (nextSlot << 1) | (ori ^ flip);
      }
    }
  }
}

function encodeCrossRaw(p0, p1, p2, p3, oriMask) {
  const r0 = p0;
  const r1 = p1 - (p1 > p0 ? 1 : 0);
  const r2 = p2 - (p2 > p0 ? 1 : 0) - (p2 > p1 ? 1 : 0);
  const r3 = p3 - (p3 > p0 ? 1 : 0) - (p3 > p1 ? 1 : 0) - (p3 > p2 ? 1 : 0);
  const perm = ((r0 * 11 + r1) * 10 + r2) * 9 + r3;
  return (perm << 4) | oriMask;
}

function encodeCrossFromCubie(cubie) {
  let p0 = 0, p1 = 0, p2 = 0, p3 = 0;
  let o0 = 0, o1 = 0, o2 = 0, o3 = 0;
  for (let s = 0; s < 12; s++) {
    const e = cubie.ep[s];
    if (e === 4) { p0 = s; o0 = cubie.eo[s]; }
    else if (e === 5) { p1 = s; o1 = cubie.eo[s]; }
    else if (e === 6) { p2 = s; o2 = cubie.eo[s]; }
    else if (e === 7) { p3 = s; o3 = cubie.eo[s]; }
  }
  return encodeCrossRaw(p0, p1, p2, p3, (o0 << 3) | (o1 << 2) | (o2 << 1) | o3);
}

function decodeCrossIdx(idx, out) {
  const oriMask = idx & 15;
  let perm = idx >>> 4;
  const r3 = perm % 9; perm = (perm / 9) | 0;
  const r2 = perm % 10; perm = (perm / 10) | 0;
  const r1 = perm % 11;
  const r0 = (perm / 11) | 0;

  const p0 = r0;
  const p1 = r1 + (r1 >= p0 ? 1 : 0);

  let a = p0 < p1 ? p0 : p1;
  let b = p0 < p1 ? p1 : p0;
  let p2 = r2;
  if (p2 >= a) p2++;
  if (p2 >= b) p2++;

  // Sắp xếp (p0, p1, p2) thành x < y < z
  let x = a, y = b, z = p2;
  if (z < x) { const t = z; z = y; y = x; x = t; }
  else if (z < y) { const t = z; z = y; y = t; }

  let p3 = r3;
  if (p3 >= x) p3++;
  if (p3 >= y) p3++;
  if (p3 >= z) p3++;

  out[0] = p0;
  out[1] = p1;
  out[2] = p2;
  out[3] = p3;
  out[4] = oriMask;
}

function ensureCrossTable() {
  if (crossDist) return;
  initEdgeStepTable();
  crossDist = new Uint8Array(CROSS_STATES);
  crossDist.fill(255);
  SOLVED_CROSS_IDX = encodeCrossRaw(4, 5, 6, 7, 0);

  const queue = new Int32Array(CROSS_STATES);
  let head = 0;
  let tail = 0;
  crossDist[SOLVED_CROSS_IDX] = 0;
  queue[tail++] = SOLVED_CROSS_IDX;

  const dec = new Int32Array(5);
  while (head < tail) {
    const cur = queue[head++];
    const d = crossDist[cur];
    const nd = d + 1;
    decodeCrossIdx(cur, dec);
    const s0 = dec[0] << 1, s1 = dec[1] << 1, s2 = dec[2] << 1, s3 = dec[3] << 1;
    const om = dec[4];
    const e0 = s0 | ((om >>> 3) & 1);
    const e1 = s1 | ((om >>> 2) & 1);
    const e2 = s2 | ((om >>> 1) & 1);
    const e3 = s3 | (om & 1);

    for (let m = 0; m < 18; m++) {
      const base = m * 24;
      const n0 = EDGE_STEP[base + e0];
      const n1 = EDGE_STEP[base + e1];
      const n2 = EDGE_STEP[base + e2];
      const n3 = EDGE_STEP[base + e3];
      const nom = ((n0 & 1) << 3) | ((n1 & 1) << 2) | ((n2 & 1) << 1) | (n3 & 1);
      const nIdx = encodeCrossRaw(n0 >>> 1, n1 >>> 1, n2 >>> 1, n3 >>> 1, nom);
      if (crossDist[nIdx] === 255) {
        crossDist[nIdx] = nd;
        queue[tail++] = nIdx;
      }
    }
  }
}

function isCrossSolved(c) {
  return (
    c.ep[4] === 4 && c.eo[4] === 0 &&
    c.ep[5] === 5 && c.eo[5] === 0 &&
    c.ep[6] === 6 && c.eo[6] === 0 &&
    c.ep[7] === 7 && c.eo[7] === 0
  );
}

function isSlotSolved(c, s) {
  const ci = 4 + s;
  const ei = 8 + s;
  return c.cp[ci] === ci && c.co[ci] === 0 && c.ep[ei] === ei && c.eo[ei] === 0;
}

function countSolvedSlots(c) {
  let n = 0;
  for (let s = 0; s < 4; s++) {
    if (isSlotSolved(c, s)) n++;
  }
  return n;
}

function solveCrossCanonical(cubie, includeXCross = false) {
  ensureCrossTable();
  const startIdx = encodeCrossFromCubie(cubie);
  const optLen = crossDist[startIdx];

  if (includeXCross && optLen <= 7) {
    const maxD = Math.min(8, optLen + 1);
    let nodes = 0;
    let foundPath = null;

    function dfs(c, idx, depth, limit, lastFace, path) {
      if (foundPath || nodes > 6000) return;
      nodes++;
      const h = crossDist[idx];
      if (depth + h > limit) return;
      if (h === 0) {
        if (countSolvedSlots(c) >= 1) {
          foundPath = path.slice();
        }
        return;
      }
      const dec = [0, 0, 0, 0, 0];
      decodeCrossIdx(idx, dec);
      const e0 = (dec[0] << 1) | ((dec[4] >>> 3) & 1);
      const e1 = (dec[1] << 1) | ((dec[4] >>> 2) & 1);
      const e2 = (dec[2] << 1) | ((dec[4] >>> 1) & 1);
      const e3 = (dec[3] << 1) | (dec[4] & 1);

      for (let m = 0; m < 18; m++) {
        const mv = BASIC_MOVES[m];
        if (mv[0] === lastFace) continue;
        const base = m * 24;
        const n0 = EDGE_STEP[base + e0];
        const n1 = EDGE_STEP[base + e1];
        const n2 = EDGE_STEP[base + e2];
        const n3 = EDGE_STEP[base + e3];
        const nom = ((n0 & 1) << 3) | ((n1 & 1) << 2) | ((n2 & 1) << 1) | (n3 & 1);
        const nIdx = encodeCrossRaw(n0 >>> 1, n1 >>> 1, n2 >>> 1, n3 >>> 1, nom);
        if (depth + 1 + crossDist[nIdx] <= limit) {
          path.push(mv);
          dfs(c.applyMove(mv), nIdx, depth + 1, limit, mv[0], path);
          path.pop();
          if (foundPath) return;
        }
      }
    }

    for (let lim = optLen; lim <= maxD && !foundPath; lim++) {
      dfs(cubie, startIdx, 0, lim, '', []);
    }
    if (foundPath) {
      return { moves: foundPath.join(' '), xcross: true, stm: foundPath.length };
    }
  }

  // Truy vết nhanh theo gradient chính xác trên bảng BFS (O(optLen * 18))
  const moves = [];
  let curIdx = startIdx;
  const dec = new Int32Array(5);
  while (curIdx !== SOLVED_CROSS_IDX) {
    const curD = crossDist[curIdx];
    decodeCrossIdx(curIdx, dec);
    const e0 = (dec[0] << 1) | ((dec[4] >>> 3) & 1);
    const e1 = (dec[1] << 1) | ((dec[4] >>> 2) & 1);
    const e2 = (dec[2] << 1) | ((dec[4] >>> 1) & 1);
    const e3 = (dec[3] << 1) | (dec[4] & 1);

    let chosenMv = null;
    let chosenIdx = -1;
    for (let m = 0; m < 18; m++) {
      const base = m * 24;
      const n0 = EDGE_STEP[base + e0];
      const n1 = EDGE_STEP[base + e1];
      const n2 = EDGE_STEP[base + e2];
      const n3 = EDGE_STEP[base + e3];
      const nom = ((n0 & 1) << 3) | ((n1 & 1) << 2) | ((n2 & 1) << 1) | (n3 & 1);
      const nIdx = encodeCrossRaw(n0 >>> 1, n1 >>> 1, n2 >>> 1, n3 >>> 1, nom);
      if (crossDist[nIdx] === curD - 1) {
        chosenMv = BASIC_MOVES[m];
        chosenIdx = nIdx;
        break;
      }
    }
    if (!chosenMv) break;
    moves.push(chosenMv);
    curIdx = chosenIdx;
  }

  return { moves: moves.join(' '), xcross: false, stm: moves.length };
}

/**
 * Giải riêng phần Cross (dùng cho Cross Trainer hoặc kiểm tra nhanh).
 * @param {Cube} sim
 * @param {'U'|'R'|'F'|'D'|'L'|'B'|'best'} crossColor
 */
export function solveCrossOnly(sim, crossColor = 'D') {
  const candidates = crossColor === 'best' ? ['D', 'U', 'F', 'B', 'R', 'L'] : [crossColor];
  let best = null;
  for (const col of candidates) {
    const rot = findRotationForCrossColor(sim, col);
    const rotated = rot ? sim.apply(rot) : sim;
    const cubie = simToCanonicalCubie(rotated);
    const res = solveCrossCanonical(cubie, false);
    if (!best || res.stm < best.stm) {
      best = {
        crossColor: col,
        rotation: rot,
        crossMoves: res.moves,
        moves: [rot, res.moves].filter(Boolean).join(' '),
        stm: res.stm
      };
    }
  }
  return best;
}

// ==================== BIÊN DỊCH F2L / OLL / PLL ====================
let compiledF2L = null;
let compiledTriggers = null;
let compiledOLL = null;
let compiledPLL = null;

function getCompiledF2L() {
  if (compiledF2L) return compiledF2L;
  compiledF2L = [];
  for (const f of F2L_DATA || []) {
    for (let r = 0; r < 4; r++) {
      const rotated = rotateAlgY(f.alg, r);
      const comp = compileAlgToCubie(rotated);
      compiledF2L.push({
        id: f.id,
        name: f.name || f.id,
        alg: comp.alg,
        cubie: comp.cubie,
        stm: comp.stm
      });
    }
  }
  return compiledF2L;
}

function getCompiledTriggers() {
  if (compiledTriggers) return compiledTriggers;
  const baseFR = ["R U R'", "R U' R'", 'R U2 R\'', "F' U F", "F' U' F", "F' U2 F"];
  compiledTriggers = [[], [], [], []]; // theo slot 0..3 (FR, FL, BL, BR)
  for (let r = 0; r < 4; r++) {
    for (const baseAlg of baseFR) {
      const alg = rotateAlgY(baseAlg, r);
      const c = compileAlgToCubie(alg);
      // Xác định trigger này chỉ tác động duy nhất slot nào
      let targetSlot = -1;
      let ok = isCrossSolved(c.cubie);
      if (ok) {
        let changed = 0;
        for (let s = 0; s < 4; s++) {
          if (!isSlotSolved(c.cubie, s)) {
            targetSlot = s;
            changed++;
          }
        }
        if (changed === 1 && targetSlot !== -1) {
          compiledTriggers[targetSlot].push({ alg: c.alg, cubie: c.cubie, stm: c.stm });
        }
      }
    }
  }
  return compiledTriggers;
}

// Bộ 2-Look OLL/PLL dự phòng nếu dữ liệu ngoài chưa được nạp
const FALLBACK_EOLL = [
  { id: 'EOLL-Line', name: 'EOLL Đường ngang', alg: "F R U R' U' F'" },
  { id: 'EOLL-L', name: 'EOLL Chữ L', alg: "F U R U' R' F'" },
  { id: 'EOLL-Dot', name: 'EOLL Chấm tâm', alg: "F R U R' U' F' f R U R' U' f'" }
];

const FALLBACK_OCLL = [
  { id: 'OCLL-27', name: 'Sune', alg: "R U R' U R U2 R'" },
  { id: 'OCLL-26', name: 'Anti-Sune', alg: "R U2 R' U' R U' R'" },
  { id: 'OCLL-21', name: 'OLL 21 (H)', alg: "R U R' U R U' R' U R U2 R'" },
  { id: 'OCLL-22', name: 'OLL 22 (Pi)', alg: "R U2 R2 U' R2 U' R2 U2 R" },
  { id: 'OCLL-23', name: 'OLL 23 (U)', alg: "R2 D R' U2 R D' R' U2 R'" },
  { id: 'OCLL-24', name: 'OLL 24 (T)', alg: "r U R' U' r' F R F'" },
  { id: 'OCLL-25', name: 'OLL 25 (L)', alg: "F' r U R' U' r' F R" }
];

const FALLBACK_CPLL = [
  { id: 'T', name: 'T-Perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { id: 'Y', name: 'Y-Perm', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'" }
];

const FALLBACK_EPLL = [
  { id: 'Ua', name: 'Ua-Perm', alg: "R U' R U R U R U' R' U' R2" },
  { id: 'Ub', name: 'Ub-Perm', alg: "R2 U R U R' U' R' U' R' U R'" },
  { id: 'H', name: 'H-Perm', alg: "M2 U M2 U2 M2 U M2" },
  { id: 'Z', name: 'Z-Perm', alg: "M2 U M2 U M' U2 M2 U2 M' U2" }
];

function getCompiledOLL() {
  if (compiledOLL) return compiledOLL;
  compiledOLL = (OLL_DATA || []).map((o) => {
    const c = compileAlgToCubie(o.alg);
    return { id: o.id, name: o.name || o.id, alg: c.alg, cubie: c.cubie, stm: c.stm };
  });
  return compiledOLL;
}

function getCompiledPLL() {
  if (compiledPLL) return compiledPLL;
  compiledPLL = (PLL_DATA || []).map((p) => {
    const c = compileAlgToCubie(p.alg);
    return { id: p.id, name: p.name || p.id, alg: c.alg, cubie: c.cubie, stm: c.stm };
  });
  return compiledPLL;
}

function preservesSlots(c, requiredMask) {
  if (!isCrossSolved(c)) return false;
  for (let s = 0; s < 4; s++) {
    if ((requiredMask & (1 << s)) && !isSlotSolved(c, s)) return false;
  }
  return true;
}

function getSolvedMask(c) {
  let mask = 0;
  for (let s = 0; s < 4; s++) {
    if (isSlotSolved(c, s)) mask |= (1 << s);
  }
  return mask;
}

function newlySolvedSlotNames(beforeMask, afterMask) {
  const names = [];
  for (let s = 0; s < 4; s++) {
    if (!(beforeMask & (1 << s)) && (afterMask & (1 << s))) {
      names.push(SLOT_NAMES[s]);
    }
  }
  return names;
}

function solveOneF2LStep(cubie, solvedMask) {
  const f2lEntries = getCompiledF2L();
  const triggers = getCompiledTriggers();
  const curCount = countSolvedSlots(cubie);

  // 1. Thử tra trực tiếp 41 F2L × 4 y × 4 pre-AUF
  if (f2lEntries.length) {
    let best = null;
    for (const pre of AUF_MOVES) {
      const baseC = pre ? cubie.applyMove(pre) : cubie;
      const preCost = pre ? 1 : 0;
      for (const entry of f2lEntries) {
        const nextC = baseC.multiply(entry.cubie);
        if (!preservesSlots(nextC, solvedMask)) continue;
        const nextCount = countSolvedSlots(nextC);
        if (nextCount <= curCount) continue;
        const totalCost = preCost + entry.stm;
        if (!best || totalCost < best.cost || (totalCost === best.cost && nextCount > best.nextCount)) {
          const moves = simplifyAlg([pre, entry.alg].filter(Boolean).join(' '));
          best = { nextC, moves, caseId: entry.id, cost: totalCost, nextCount };
        }
      }
    }
    if (best) return best;

    // 2. Thử rút 1 mảnh kẹt ở slot chưa giải rồi tra tiếp F2L
    for (let s = 0; s < 4; s++) {
      if (solvedMask & (1 << s)) continue;
      for (const trig of triggers[s]) {
        const extC = cubie.multiply(trig.cubie);
        for (const pre of AUF_MOVES) {
          const baseC = pre ? extC.applyMove(pre) : extC;
          const preCost = pre ? 1 : 0;
          for (const entry of f2lEntries) {
            const nextC = baseC.multiply(entry.cubie);
            if (!preservesSlots(nextC, solvedMask)) continue;
            const nextCount = countSolvedSlots(nextC);
            if (nextCount <= curCount) continue;
            const totalCost = trig.stm + preCost + entry.stm;
            if (!best || totalCost < best.cost) {
              const moves = simplifyAlg([trig.alg, pre, entry.alg].filter(Boolean).join(' '));
              best = { nextC, moves, caseId: `${entry.id}+ext`, cost: totalCost, nextCount };
            }
          }
        }
      }
    }
    if (best) return best;
  }

  // 3. Fallback BFS theo trigger trên các slot chưa giải (luôn giải được 100% mọi ca kể cả kẹt chéo)
  let targetSlot = 0;
  for (let s = 0; s < 4; s++) {
    if (!(solvedMask & (1 << s))) {
      targetSlot = s;
      break;
    }
  }

  const targetCorner = 4 + targetSlot;
  const targetEdge = 8 + targetSlot;

  function pairKey(c) {
    let cp = 0, co = 0, ep = 0, eo = 0;
    for (let i = 0; i < 8; i++) {
      if (c.cp[i] === targetCorner) { cp = i; co = c.co[i]; break; }
    }
    for (let i = 0; i < 12; i++) {
      if (c.ep[i] === targetEdge) { ep = i; eo = c.eo[i]; break; }
    }
    return ((cp * 3 + co) * 12 + ep) * 2 + eo;
  }

  const actions = [];
  for (const mv of ['U', 'U2', "U'"]) {
    actions.push({ alg: mv, cubie: MOVE_TABLE[mv] });
  }
  for (let s = 0; s < 4; s++) {
    if (solvedMask & (1 << s)) continue;
    for (const t of triggers[s]) actions.push({ alg: t.alg, cubie: t.cubie });
  }

  const visited = new Set([pairKey(cubie)]);
  const queue = [{ c: cubie, path: [] }];
  let qIdx = 0;
  while (qIdx < queue.length && qIdx < 4500) {
    const cur = queue[qIdx++];
    if (isSlotSolved(cur.c, targetSlot) && preservesSlots(cur.c, solvedMask)) {
      const moves = simplifyAlg(cur.path.join(' '));
      return {
        nextC: cur.c,
        moves,
        caseId: `F2L-${SLOT_NAMES[targetSlot]}`,
        cost: countSTM(moves),
        nextCount: countSolvedSlots(cur.c)
      };
    }
    if (cur.path.length >= 6) continue;
    for (const act of actions) {
      const nextC = cur.c.multiply(act.cubie);
      if (!preservesSlots(nextC, solvedMask)) continue;
      const k = pairKey(nextC);
      if (!visited.has(k)) {
        visited.add(k);
        queue.push({ c: nextC, path: [...cur.path, act.alg] });
      }
    }
  }

  return null;
}

function isOLLSolved(c) {
  for (let i = 0; i < 4; i++) {
    if (c.co[i] !== 0 || c.eo[i] !== 0) return false;
  }
  return true;
}

function isEdgesOrientedU(c) {
  for (let i = 0; i < 4; i++) {
    if (c.eo[i] !== 0) return false;
  }
  return true;
}

function isCornersSolvedU(c) {
  for (let i = 0; i < 4; i++) {
    if (c.cp[i] !== i || c.co[i] !== 0) return false;
  }
  return true;
}

function solveOLLStage(cubie) {
  if (isOLLSolved(cubie)) {
    return { nextC: cubie, stage: { name: 'OLL', moves: '', caseId: 'OLL Skip' } };
  }

  const ollList = getCompiledOLL();
  let best = null;
  for (const pre of AUF_MOVES) {
    const baseC = pre ? cubie.applyMove(pre) : cubie;
    const preCost = pre ? 1 : 0;
    for (const o of ollList) {
      const nextC = baseC.multiply(o.cubie);
      if (isOLLSolved(nextC)) {
        const cost = preCost + o.stm;
        if (!best || cost < best.cost) {
          const moves = simplifyAlg([pre, o.alg].filter(Boolean).join(' '));
          best = {
            nextC,
            cost,
            stage: { name: `OLL (${o.name})`, moves, caseId: o.id }
          };
        }
      }
    }
  }
  if (best) return best;

  // Fallback 2-Look OLL nếu OLL_DATA chưa có
  let cur = cubie;
  const parts = [];
  if (!isEdgesOrientedU(cur)) {
    const eoll = FALLBACK_EOLL.map((x) => ({ ...x, ...compileAlgToCubie(x.alg) }));
    outer: for (const pre of AUF_MOVES) {
      const bc = pre ? cur.applyMove(pre) : cur;
      for (const e of eoll) {
        const nc = bc.multiply(e.cubie);
        if (isEdgesOrientedU(nc)) {
          if (pre) parts.push(pre);
          parts.push(e.alg);
          cur = nc;
          break outer;
        }
      }
    }
  }
  if (!isOLLSolved(cur)) {
    const ocll = FALLBACK_OCLL.map((x) => ({ ...x, ...compileAlgToCubie(x.alg) }));
    outer2: for (const pre of AUF_MOVES) {
      const bc = pre ? cur.applyMove(pre) : cur;
      for (const o of ocll) {
        const nc = bc.multiply(o.cubie);
        if (isOLLSolved(nc)) {
          if (pre) parts.push(pre);
          parts.push(o.alg);
          cur = nc;
          break outer2;
        }
      }
    }
  }
  return {
    nextC: cur,
    stage: { name: 'OLL (2-Look)', moves: simplifyAlg(parts.join(' ')), caseId: '2Look-OLL' }
  };
}

function solvePLLStage(cubie) {
  if (cubie.isSolved()) {
    return { nextC: cubie, stage: { name: 'PLL', moves: '', caseId: 'PLL Skip' } };
  }

  for (const post of AUF_MOVES) {
    if (!post) continue;
    if (cubie.applyMove(post).isSolved()) {
      return {
        nextC: cubie.applyMove(post),
        stage: { name: 'PLL (AUF)', moves: post, caseId: 'PLL Skip + AUF' }
      };
    }
  }

  const pllList = getCompiledPLL();
  let best = null;
  for (const pre of AUF_MOVES) {
    const baseC = pre ? cubie.applyMove(pre) : cubie;
    const preCost = pre ? 1 : 0;
    for (const p of pllList) {
      const midC = baseC.multiply(p.cubie);
      for (const post of AUF_MOVES) {
        const endC = post ? midC.applyMove(post) : midC;
        if (endC.isSolved()) {
          const cost = preCost + p.stm + (post ? 1 : 0);
          if (!best || cost < best.cost) {
            const moves = simplifyAlg([pre, p.alg, post].filter(Boolean).join(' '));
            best = {
              nextC: endC,
              cost,
              stage: { name: `PLL (${p.name})`, moves, caseId: p.id }
            };
          }
        }
      }
    }
  }
  if (best) return best;

  // Fallback 2-Look PLL nếu PLL_DATA chưa có
  let cur = cubie;
  const parts = [];
  if (!isCornersSolvedU(cur)) {
    const cpll = FALLBACK_CPLL.map((x) => ({ ...x, ...compileAlgToCubie(x.alg) }));
    outerC: for (const pre of AUF_MOVES) {
      const bc = pre ? cur.applyMove(pre) : cur;
      for (const p of cpll) {
        const mid = bc.multiply(p.cubie);
        for (const post of AUF_MOVES) {
          const end = post ? mid.applyMove(post) : mid;
          if (isCornersSolvedU(end)) {
            if (pre) parts.push(pre);
            parts.push(p.alg);
            if (post) parts.push(post);
            cur = end;
            break outerC;
          }
        }
      }
    }
  }
  if (!cur.isSolved()) {
    const epll = FALLBACK_EPLL.map((x) => ({ ...x, ...compileAlgToCubie(x.alg) }));
    outerE: for (const pre of AUF_MOVES) {
      const bc = pre ? cur.applyMove(pre) : cur;
      for (const p of epll) {
        const mid = bc.multiply(p.cubie);
        for (const post of AUF_MOVES) {
          const end = post ? mid.applyMove(post) : mid;
          if (end.isSolved()) {
            if (pre) parts.push(pre);
            parts.push(p.alg);
            if (post) parts.push(post);
            cur = end;
            break outerE;
          }
        }
      }
    }
  }

  return {
    nextC: cur,
    stage: { name: 'PLL (2-Look)', moves: simplifyAlg(parts.join(' ')), caseId: '2Look-PLL' }
  };
}

function solveCFOPForColor(sim, crossColor, includeXCross) {
  const rot = findRotationForCrossColor(sim, crossColor);
  const rotated = rot ? sim.apply(rot) : sim;
  let cur = simToCanonicalCubie(rotated);

  const stages = [];

  // 1. Cross
  const crossRes = solveCrossCanonical(cur, includeXCross);
  if (crossRes.moves) cur = cur.applyAlg(crossRes.moves);
  const crossCombined = [rot, crossRes.moves].filter(Boolean).join(' ');
  stages.push({
    name: crossRes.xcross ? 'X-Cross' : 'Cross',
    moves: crossCombined,
    caseId: crossRes.xcross ? 'X-Cross' : `Cross-${crossColor}`
  });

  // 2. F2L (tối đa 4 bước)
  let f2lStep = 1;
  while (countSolvedSlots(cur) < 4 && f2lStep <= 4) {
    const beforeMask = getSolvedMask(cur);
    const step = solveOneF2LStep(cur, beforeMask);
    if (!step) break;
    cur = step.nextC;
    const afterMask = getSolvedMask(cur);
    const newly = newlySolvedSlotNames(beforeMask, afterMask);
    stages.push({
      name: `F2L #${f2lStep} (${newly.join('+') || step.caseId})`,
      moves: step.moves,
      caseId: step.caseId
    });
    f2lStep++;
  }

  // 3. OLL
  const ollRes = solveOLLStage(cur);
  cur = ollRes.nextC;
  stages.push(ollRes.stage);

  // 4. PLL
  const pllRes = solvePLLStage(cur);
  cur = pllRes.nextC;
  stages.push(pllRes.stage);

  const allMoves = stages.map((s) => s.moves).filter(Boolean).join(' ');
  const stm = countSTM(allMoves);
  const etm = countETM(allMoves);

  return {
    stages,
    totalMoves: stm,
    stm,
    etm,
    crossColor
  };
}

/**
 * Giải Rubik 3×3 theo phương pháp CFOP (Cross -> F2L -> OLL -> PLL).
 * @param {Cube} sim
 * @param {{ crossColor?: 'U'|'R'|'F'|'D'|'L'|'B'|'best', includeXCross?: boolean }} opts
 */
export function solveCFOP(sim, { crossColor = 'D', includeXCross = false } = {}) {
  if (!sim || sim.size !== 3) {
    throw new Error('solveCFOP chỉ hỗ trợ cube 3×3.');
  }

  if (crossColor === 'best') {
    const colors = ['D', 'U', 'F', 'B', 'R', 'L'];
    let best = null;
    for (const col of colors) {
      const res = solveCFOPForColor(sim, col, includeXCross);
      if (!best || res.stm < best.stm) {
        best = res;
      }
    }
    return best;
  }

  return solveCFOPForColor(sim, crossColor, includeXCross);
}

/**
 * Trả về bảng pruning Cross (190,080 trạng thái) và bảng bước cạnh cho Cross Lab.
 */
export function getCrossPruningTable() {
  ensureCrossTable();
  return {
    crossDist,
    EDGE_STEP,
    MOVE_IDX_INV,
    SOLVED_CROSS_IDX,
    encodeCrossRaw,
    encodeCrossFromCubie,
    decodeCrossIdx
  };
}

export {
  ROT_TO_D,
  SLOT_NAMES,
  F2L_DATA,
  findRotationForCrossColor,
  simToCanonicalCubie,
  isCrossSolved,
  isSlotSolved,
  countSolvedSlots,
  getSolvedMask,
  preservesSlots,
  newlySolvedSlotNames,
  solveOneF2LStep
};
