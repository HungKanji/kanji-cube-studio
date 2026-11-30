// Bộ giải tối ưu Pyraminx bằng Meet-in-the-Middle (tối đa 11 bước phần thân + tối đa 4 bước phần đỉnh)
import {
  Pyraminx,
  PYRA_VERTICES,
  CANONICAL_SLOTS,
  BODY_SLOT_INDICES
} from './pyraminx.js';

export const BODY_MOVES = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"];
export const TIP_MOVES = ['u', 'l', 'r', 'b'];

const FACE_TO_ID = { F: 0, L: 1, R: 2, D: 3 };
const FWD_DEPTH = 6;
const MAX_BWD_DEPTH = 6;

// Tạo bảng hoán vị 24 sticker phần thân trực tiếp từ bộ mô phỏng 3D để đảm bảo khớp 100%
const BODY_PERMS = (() => {
  const slotToBodyIdx = new Int8Array(36).fill(-1);
  BODY_SLOT_INDICES.forEach((slotIdx, bIdx) => {
    slotToBodyIdx[slotIdx] = bIdx;
  });

  return BODY_MOVES.map((mv) => {
    const p = new Pyraminx();
    BODY_SLOT_INDICES.forEach((slotIdx, bIdx) => {
      p.bySlot[slotIdx].bodyIdx = bIdx;
    });
    p.applyMove(mv);
    const perm = new Uint8Array(24);
    BODY_SLOT_INDICES.forEach((slotIdx, newBIdx) => {
      perm[newBIdx] = p.bySlot[slotIdx].bodyIdx;
    });
    return perm;
  });
})();

const SOLVED_BODY = (() => {
  const arr = new Uint8Array(24);
  for (let i = 0; i < 24; i++) {
    arr[i] = FACE_TO_ID[CANONICAL_SLOTS[BODY_SLOT_INDICES[i]].face];
  }
  return arr;
})();

function encodeBody(arr) {
  let hi = 0;
  for (let i = 0; i < 12; i++) hi = (hi << 2) | arr[i];
  let lo = 0;
  for (let i = 12; i < 24; i++) lo = (lo << 2) | arr[i];
  return hi * 16777216 + lo;
}

function applyPerm(state, perm, out) {
  for (let i = 0; i < 24; i++) {
    out[i] = state[perm[i]];
  }
}

function extractBody(pyra) {
  const arr = new Uint8Array(24);
  for (let i = 0; i < 24; i++) {
    arr[i] = FACE_TO_ID[pyra.bySlot[BODY_SLOT_INDICES[i]].color];
  }
  return arr;
}

function unpackFwdMoves(packed) {
  const moves = [];
  let v = packed;
  while (v > 0) {
    moves.push(BODY_MOVES[(v & 0xf) - 1]);
    v >>>= 4;
  }
  return moves;
}

// Bảng Meet-in-the-Middle xuôi từ trạng thái đã giải tới độ sâu 6 (~65.000 trạng thái)
let fwdTable = null;
let fwdStats = null;

export function initPyraSolver() {
  if (fwdTable) return fwdStats;

  const t0 = performance.now();
  const table = new Map();
  const rootKey = encodeBody(SOLVED_BODY);
  table.set(rootKey, 0);

  let frontierStates = [SOLVED_BODY];
  let frontierPacked = [0];
  let frontierLastVert = [-1];

  for (let depth = 1; depth <= FWD_DEPTH; depth++) {
    const nextStates = [];
    const nextPacked = [];
    const nextLastVert = [];

    for (let idx = 0; idx < frontierStates.length; idx++) {
      const curState = frontierStates[idx];
      const curPacked = frontierPacked[idx];
      const lastVert = frontierLastVert[idx];

      for (let m = 0; m < 8; m++) {
        const vert = m >> 1;
        if (vert === lastVert) continue;

        const nxt = new Uint8Array(24);
        applyPerm(curState, BODY_PERMS[m], nxt);
        const key = encodeBody(nxt);

        if (!table.has(key)) {
          const invMoveId = (m ^ 1) + 1; // 1..8
          const packed = (curPacked << 4) | invMoveId;
          table.set(key, packed);
          if (depth < FWD_DEPTH) {
            nextStates.push(nxt);
            nextPacked.push(packed);
            nextLastVert.push(vert);
          }
        }
      }
    }

    frontierStates = nextStates;
    frontierPacked = nextPacked;
    frontierLastVert = nextLastVert;
  }

  fwdTable = table;
  fwdStats = {
    states: table.size,
    buildMs: Math.round(performance.now() - t0)
  };
  return fwdStats;
}

function solveBodyOptimal(startBody) {
  initPyraSolver();
  const startKey = encodeBody(startBody);
  if (fwdTable.has(startKey)) {
    return unpackFwdMoves(fwdTable.get(startKey));
  }

  const visited = new Set([startKey]);
  const qState = [startBody];
  const qParent = [-1];
  const qMove = [-1];
  const qVert = [-1];

  let levelStart = 0;
  let levelEnd = 1;

  for (let depth = 1; depth <= MAX_BWD_DEPTH; depth++) {
    for (let idx = levelStart; idx < levelEnd; idx++) {
      const curState = qState[idx];
      const lastVert = qVert[idx];

      for (let m = 0; m < 8; m++) {
        const vert = m >> 1;
        if (vert === lastVert) continue;

        const nxt = new Uint8Array(24);
        applyPerm(curState, BODY_PERMS[m], nxt);
        const key = encodeBody(nxt);

        if (fwdTable.has(key)) {
          // Truy vết đường đi ngược từ trạng thái đầu đến nút giao
          const bwdMoves = [BODY_MOVES[m]];
          let p = idx;
          while (p > 0) {
            bwdMoves.push(BODY_MOVES[qMove[p]]);
            p = qParent[p];
          }
          bwdMoves.reverse();
          const fwdMoves = unpackFwdMoves(fwdTable.get(key));
          return bwdMoves.concat(fwdMoves);
        }

        if (!visited.has(key)) {
          visited.add(key);
          qState.push(nxt);
          qParent.push(idx);
          qMove.push(m);
          qVert.push(vert);
        }
      }
    }
    levelStart = levelEnd;
    levelEnd = qState.length;
    if (levelStart === levelEnd) break;
  }

  throw new Error('Không tìm thấy lời giải phần thân Pyraminx (trạng thái không hợp lệ).');
}

// Giải độc lập 4 đỉnh (sau khi phần thân đã về vị trí giải)
function solveTips(pyraAfterBody) {
  const tipMoves = [];
  const check = pyraAfterBody.clone();

  for (const tip of TIP_MOVES) {
    const axis = PYRA_VERTICES[tip.toUpperCase()];
    const isTipAligned = (puz) => {
      for (const s of puz.stickers) {
        if (s.kind !== 'tip') continue;
        const d = s.pos[0] * axis[0] + s.pos[1] * axis[1] + s.pos[2] * axis[2];
        if (d > 0.55 && s.color !== s.currentFace) return false;
      }
      return true;
    };

    if (isTipAligned(check)) continue;
    check.applyMove(tip);
    if (isTipAligned(check)) {
      tipMoves.push(tip);
      continue;
    }
    check.applyMove(tip);
    if (isTipAligned(check)) {
      tipMoves.push(`${tip}'`);
      continue;
    }
    throw new Error(`Không thể giải đỉnh ${tip} — màu đỉnh không hợp lệ.`);
  }

  return tipMoves;
}

export function solvePyraminx(pyraOrAlg) {
  const pyra = pyraOrAlg instanceof Pyraminx
    ? pyraOrAlg.clone()
    : new Pyraminx().apply(pyraOrAlg || '');

  const bodyMoves = solveBodyOptimal(extractBody(pyra));
  const afterBody = pyra.clone().apply(bodyMoves);
  const tipMoves = solveTips(afterBody);
  const fullMoves = bodyMoves.concat(tipMoves);

  return {
    bodyMoves,
    tipMoves,
    fullMoves,
    totalMoves: fullMoves.length,
    bodyAlg: bodyMoves.join(' '),
    tipAlg: tipMoves.join(' '),
    alg: fullMoves.join(' ')
  };
}
