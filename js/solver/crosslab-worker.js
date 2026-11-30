// Module Worker cho Cross Lab: Optimal Cross, Cross+1 F2L, Optimal X-Cross (IDA*), XX-Cross (8s timeout) & Ergonomic Scoring
import { Cube, tokenizeAlg } from '../cube/sim.js';
import { simplifyAlg, countSTM } from '../cube/notation.js';
import { BASIC_MOVES, MOVE_TABLE } from './cubie.js';
import {
  getCrossPruningTable,
  countSolvedSlots,
  getSolvedMask,
  newlySolvedSlotNames,
  findRotationForCrossColor,
  simToCanonicalCubie,
  solveOneF2LStep,
  SLOT_NAMES
} from './cfop.js';

const ALL_COLORS = ['U', 'D', 'F', 'B', 'R', 'L'];
const COLOR_META = {
  U: { id: 'U', label: 'Trắng', fullLabel: 'Trắng (U)' },
  D: { id: 'D', label: 'Vàng', fullLabel: 'Vàng (D)' },
  F: { id: 'F', label: 'Xanh lá', fullLabel: 'Xanh lá (F)' },
  B: { id: 'B', label: 'Xanh dương', fullLabel: 'Xanh dương (B)' },
  R: { id: 'R', label: 'Đỏ', fullLabel: 'Đỏ (R)' },
  L: { id: 'L', label: 'Cam', fullLabel: 'Cam (L)' }
};

// Thứ tự move ưu tiên thuận tay: R, U, L, F, D, B (và chiêu thuận -> nghịch -> đôi)
const ERG_MOVE_ORDER = [
  3, 5, 4,    // R, R', R2
  0, 2, 1,    // U, U', U2
  12, 14, 13, // L, L', L2
  6, 8, 7,    // F, F', F2
  9, 11, 10,  // D, D', D2
  15, 17, 16  // B, B', B2
];

const MOVE_FACE = new Int8Array(18);
const MOVE_AXIS = new Int8Array(18);
for (let m = 0; m < 18; m++) {
  const f = (m / 3) | 0; // 0:U, 1:R, 2:F, 3:D, 4:L, 5:B
  MOVE_FACE[m] = f;
  MOVE_AXIS[m] = f % 3; // 0:UD, 1:RL, 2:FB
}

const ERG_BASE_COST = {
  R: 1.0, U: 1.0,
  L: 1.15,
  F: 1.5,
  D: 1.7,
  B: 2.3,
  M: 1.4, E: 1.8, S: 2.0
};
const ERG_GROUP = { R: 0, U: 0, L: 0, F: 1, B: 1, D: 1 };

export function scoreErgonomic(algOrTokens) {
  const tokens = Array.isArray(algOrTokens) ? algOrTokens : tokenizeAlg(algOrTokens);
  let total = 0;
  let prevGroup = -1;
  let stm = 0;

  for (const tok of tokens) {
    if (!tok) continue;
    const m = /^(\d*)([URFDLBMESxyzurfdlb])(w?)(2'|2|')?$/.exec(tok);
    if (!m) continue;
    const rawLetter = m[2];
    const upper = rawLetter.toUpperCase();
    if (upper === 'X' || upper === 'Y' || upper === 'Z') continue;
    stm++;

    const isWide = m[3] === 'w' || rawLetter !== upper;
    const mod = m[4] || '';
    let cost = ERG_BASE_COST[upper] ?? 1.6;
    if (isWide) cost += 0.15;
    if (mod === '2' || mod === "2'") cost += 0.25;

    const grp = ERG_GROUP[upper];
    if (grp !== undefined) {
      if (prevGroup !== -1 && grp !== prevGroup) cost += 0.4;
      prevGroup = grp;
    } else {
      prevGroup = -1;
    }
    total += cost;
  }

  return { score: Math.round(total * 100) / 100, stm };
}

let tablesReady = false;
let crossDist = null;
let EDGE_STEP = null;
let SOLVED_CROSS_IDX = 0;
let encodeCrossRaw = null;
let CORNER_STEP = null;
const PAIR_DIST = [null, null, null, null];
const SOLVED_C = [12, 15, 18, 21]; // (4+s)*3
const SOLVED_F = [16, 18, 20, 22]; // (8+s)*2

function ensureTables() {
  if (tablesReady) return;
  const tbl = getCrossPruningTable();
  crossDist = tbl.crossDist;
  EDGE_STEP = tbl.EDGE_STEP;
  SOLVED_CROSS_IDX = tbl.SOLVED_CROSS_IDX;
  encodeCrossRaw = tbl.encodeCrossRaw;

  // Bảng chuyển tiếp góc 18 * 24
  CORNER_STEP = new Uint8Array(18 * 24);
  for (let m = 0; m < 18; m++) {
    const mCubie = MOVE_TABLE[BASIC_MOVES[m]];
    for (let slot = 0; slot < 8; slot++) {
      let nextSlot = 0;
      for (let j = 0; j < 8; j++) {
        if (mCubie.cp[j] === slot) {
          nextSlot = j;
          break;
        }
      }
      const twist = mCubie.co[nextSlot];
      for (let ori = 0; ori < 3; ori++) {
        CORNER_STEP[m * 24 + slot * 3 + ori] = nextSlot * 3 + ((ori + twist) % 3);
      }
    }
  }

  // BFS 24x24 = 576 trạng thái cho mỗi F2L slot (FR, FL, BL, BR)
  const q = new Int16Array(576);
  for (let s = 0; s < 4; s++) {
    const dist = new Uint8Array(576);
    dist.fill(255);
    const root = SOLVED_C[s] * 24 + SOLVED_F[s];
    dist[root] = 0;
    let head = 0;
    let tail = 0;
    q[tail++] = root;

    while (head < tail) {
      const cur = q[head++];
      const nd = dist[cur] + 1;
      const cState = (cur / 24) | 0;
      const eState = cur % 24;
      for (let m = 0; m < 18; m++) {
        const nc = CORNER_STEP[m * 24 + cState];
        const ne = EDGE_STEP[m * 24 + eState];
        const nIdx = nc * 24 + ne;
        if (dist[nIdx] === 255) {
          dist[nIdx] = nd;
          q[tail++] = nIdx;
        }
      }
    }
    PAIR_DIST[s] = dist;
  }

  tablesReady = true;
}

function extractFastState(cubie) {
  let e0 = 0, e1 = 0, e2 = 0, e3 = 0;
  let f0 = 0, f1 = 0, f2 = 0, f3 = 0;
  for (let s = 0; s < 12; s++) {
    const e = cubie.ep[s];
    const st = (s << 1) | cubie.eo[s];
    if (e === 4) e0 = st;
    else if (e === 5) e1 = st;
    else if (e === 6) e2 = st;
    else if (e === 7) e3 = st;
    else if (e === 8) f0 = st;
    else if (e === 9) f1 = st;
    else if (e === 10) f2 = st;
    else if (e === 11) f3 = st;
  }
  let c0 = 0, c1 = 0, c2 = 0, c3 = 0;
  for (let s = 0; s < 8; s++) {
    const c = cubie.cp[s];
    const st = s * 3 + cubie.co[s];
    if (c === 4) c0 = st;
    else if (c === 5) c1 = st;
    else if (c === 6) c2 = st;
    else if (c === 7) c3 = st;
  }
  return { e0, e1, e2, e3, c0, c1, c2, c3, f0, f1, f2, f3 };
}

function crossIdxFromEdges(e0, e1, e2, e3) {
  const om = ((e0 & 1) << 3) | ((e1 & 1) << 2) | ((e2 & 1) << 1) | (e3 & 1);
  return encodeCrossRaw(e0 >>> 1, e1 >>> 1, e2 >>> 1, e3 >>> 1, om);
}

function pickBestErgonomic(candidates) {
  let best = null;
  for (const tokens of candidates) {
    const erg = scoreErgonomic(tokens);
    if (
      !best ||
      erg.score < best.ergonomicScore ||
      (erg.score === best.ergonomicScore && erg.stm < best.stm)
    ) {
      best = {
        tokens,
        moves: tokens.join(' '),
        stm: erg.stm,
        ergonomicScore: erg.score
      };
    }
  }
  return best;
}

// ==================== 1. OPTIMAL CROSS ====================
function collectCrossSolutions(cubie, limit, maxCount, canonicalPrune, maxNodes = 80000) {
  ensureTables();
  const st = extractFastState(cubie);
  const startIdx = crossIdxFromEdges(st.e0, st.e1, st.e2, st.e3);
  const solutions = [];
  const path = new Array(limit);
  let nodes = 0;

  function dfs(e0, e1, e2, e3, idx, depth, prevFace, prevAxis, prev2Face) {
    if (solutions.length >= maxCount || nodes >= maxNodes) return;
    nodes++;
    const h = crossDist[idx];
    if (depth + h > limit) return;
    if (h === 0) {
      solutions.push(path.slice(0, depth));
      return;
    }

    for (let k = 0; k < 18; k++) {
      const m = ERG_MOVE_ORDER[k];
      const f = MOVE_FACE[m];
      const ax = MOVE_AXIS[m];
      if (f === prevFace) continue;
      if (canonicalPrune) {
        if (prevFace !== -1 && ax === prevAxis && f < prevFace) continue;
      } else {
        if (prev2Face === f && ax === prevAxis) continue;
      }

      const base = m * 24;
      const ne0 = EDGE_STEP[base + e0];
      const ne1 = EDGE_STEP[base + e1];
      const ne2 = EDGE_STEP[base + e2];
      const ne3 = EDGE_STEP[base + e3];
      const nIdx = crossIdxFromEdges(ne0, ne1, ne2, ne3);

      if (depth + 1 + crossDist[nIdx] <= limit) {
        path[depth] = BASIC_MOVES[m];
        dfs(ne0, ne1, ne2, ne3, nIdx, depth + 1, f, ax, prevFace);
        if (solutions.length >= maxCount || nodes >= maxNodes) return;
      }
    }
  }

  dfs(st.e0, st.e1, st.e2, st.e3, startIdx, 0, -1, -1, -1);
  return solutions;
}

function solveCrossMode(cubie, scoring = 'stm') {
  ensureTables();
  const st = extractFastState(cubie);
  const optLen = crossDist[crossIdxFromEdges(st.e0, st.e1, st.e2, st.e3)];

  if (optLen === 0) {
    return {
      mode: 'cross',
      moves: '',
      crossMoves: '',
      f2lMoves: '',
      stm: 0,
      ergonomicScore: 0,
      optimal: true,
      statusLabel: 'Đã giải sẵn',
      solvedSlots: [],
      stages: [{ name: 'Cross', moves: '' }]
    };
  }

  if (scoring === 'ergonomic') {
    const atOpt = collectCrossSolutions(cubie, optLen, 15, false, 60000);
    const remain = 30 - atOpt.length;
    const atOptPlus1 = remain > 0 ? collectCrossSolutions(cubie, optLen + 1, remain, false, 80000) : [];
    const pool = [...atOpt, ...atOptPlus1];
    const best = pickBestErgonomic(pool);
    if (best) {
      return {
        mode: 'cross',
        moves: best.moves,
        crossMoves: best.moves,
        f2lMoves: '',
        stm: best.stm,
        ergonomicScore: best.ergonomicScore,
        optimal: best.stm === optLen,
        statusLabel: best.stm === optLen ? 'Tối ưu' : 'Thuận tay (+1)',
        solvedSlots: [],
        stages: [{ name: 'Cross', moves: best.moves }]
      };
    }
  }

  const first = collectCrossSolutions(cubie, optLen, 1, true, 50000)[0] || [];
  const moves = first.join(' ');
  const erg = scoreErgonomic(first);
  return {
    mode: 'cross',
    moves,
    crossMoves: moves,
    f2lMoves: '',
    stm: first.length,
    ergonomicScore: erg.score,
    optimal: true,
    statusLabel: 'Tối ưu',
    solvedSlots: [],
    stages: [{ name: 'Cross', moves }]
  };
}

// ==================== 2. CROSS + 1 F2L (C1) ====================
function getSolvedSlotNames(cubie) {
  const mask = getSolvedMask(cubie);
  return newlySolvedSlotNames(0, mask);
}

function solveC1Mode(cubie, scoring = 'stm') {
  ensureTables();
  const st = extractFastState(cubie);
  const optLen = crossDist[crossIdxFromEdges(st.e0, st.e1, st.e2, st.e3)];

  // Lấy tối đa 10 chuỗi Cross tối ưu (nếu ergonomic lấy thêm ứng viên ở optLen + 1 nếu cần)
  const crossCandidates = collectCrossSolutions(cubie, optLen, 10, scoring !== 'ergonomic', 50000);
  if (scoring === 'ergonomic' && crossCandidates.length < 10) {
    const extra = collectCrossSolutions(cubie, optLen + 1, 10 - crossCandidates.length, false, 40000);
    crossCandidates.push(...extra);
  }
  if (!crossCandidates.length) crossCandidates.push([]);

  let best = null;
  for (const cTokens of crossCandidates) {
    const cMoves = cTokens.join(' ');
    const afterCross = cMoves ? cubie.applyAlg(cMoves) : cubie;
    const preMask = getSolvedMask(afterCross);

    let f2lMoves = '';
    let f2lName = 'F2L #1';
    let afterAll = afterCross;

    if (countSolvedSlots(afterCross) >= 1) {
      const doneNames = newlySolvedSlotNames(0, preMask);
      f2lName = `F2L #1 (${doneNames[0]} sẵn)`;
    } else {
      const step = solveOneF2LStep(afterCross, preMask);
      if (step) {
        f2lMoves = step.moves;
        afterAll = step.nextC;
        const newly = newlySolvedSlotNames(preMask, getSolvedMask(afterAll));
        f2lName = `F2L #1 (${newly.join('+') || step.caseId})`;
      }
    }

    const combined = simplifyAlg([cMoves, f2lMoves].filter(Boolean).join(' '));
    const stm = countSTM(combined);
    const erg = scoreErgonomic(combined);
    const solvedSlots = getSolvedSlotNames(afterAll);

    const better =
      !best ||
      (scoring === 'ergonomic'
        ? erg.score < best.ergonomicScore || (erg.score === best.ergonomicScore && stm < best.stm)
        : stm < best.stm || (stm === best.stm && erg.score < best.ergonomicScore));

    if (better) {
      best = {
        mode: 'c1',
        moves: combined,
        crossMoves: cMoves,
        f2lMoves,
        stm,
        ergonomicScore: erg.score,
        optimal: true,
        statusLabel: 'Tra bảng F2L',
        solvedSlots,
        stages: [
          { name: 'Cross', moves: cMoves },
          { name: f2lName, moves: f2lMoves }
        ]
      };
    }
  }

  return best;
}

// ==================== 3. OPTIMAL X-CROSS & XX-CROSS (IDA*) ====================
function runPairIDA(cubie, requiredSlots, opts = {}) {
  ensureTables();
  const scoring = opts.scoring || 'stm';
  const maxDepth = opts.maxDepth ?? (requiredSlots === 2 ? 15 : 12);
  const timeoutMs = opts.timeoutMs ?? (requiredSlots === 2 ? 8000 : 3000);
  const deadline = performance.now() + timeoutMs;

  const st = extractFastState(cubie);
  const pd0 = PAIR_DIST[0];
  const pd1 = PAIR_DIST[1];
  const pd2 = PAIR_DIST[2];
  const pd3 = PAIR_DIST[3];

  function heuristic(cIdx, c0, f0, c1, f1, c2, f2, c3, f3) {
    const cd = crossDist[cIdx];
    const h0 = pd0[c0 * 24 + f0];
    const h1 = pd1[c1 * 24 + f1];
    const h2 = pd2[c2 * 24 + f2];
    const h3 = pd3[c3 * 24 + f3];

    if (requiredSlots === 1) {
      let minP = h0;
      if (h1 < minP) minP = h1;
      if (h2 < minP) minP = h2;
      if (h3 < minP) minP = h3;
      return cd > minP ? cd : minP;
    }

    // requiredSlots === 2: phần tử nhỏ thứ 2 trong (h0, h1, h2, h3)
    let m1 = h0;
    let m2 = h1;
    if (m2 < m1) { const t = m1; m1 = m2; m2 = t; }
    if (h2 < m1) { m2 = m1; m1 = h2; } else if (h2 < m2) { m2 = h2; }
    if (h3 < m1) { m2 = m1; m1 = h3; } else if (h3 < m2) { m2 = h3; }
    return cd > m2 ? cd : m2;
  }

  const startCrossIdx = crossIdxFromEdges(st.e0, st.e1, st.e2, st.e3);
  const startH = heuristic(startCrossIdx, st.c0, st.f0, st.c1, st.f1, st.c2, st.f2, st.c3, st.f3);

  function solvedSlotsForState(c0, f0, c1, f1, c2, f2, c3, f3) {
    const out = [];
    if (c0 === SOLVED_C[0] && f0 === SOLVED_F[0]) out.push(SLOT_NAMES[0]);
    if (c1 === SOLVED_C[1] && f1 === SOLVED_F[1]) out.push(SLOT_NAMES[1]);
    if (c2 === SOLVED_C[2] && f2 === SOLVED_F[2]) out.push(SLOT_NAMES[2]);
    if (c3 === SOLVED_C[3] && f3 === SOLVED_F[3]) out.push(SLOT_NAMES[3]);
    return out;
  }

  if (startH === 0) {
    return {
      found: true,
      timedOut: false,
      solutions: [{
        tokens: [],
        solvedSlots: solvedSlotsForState(st.c0, st.f0, st.c1, st.f1, st.c2, st.f2, st.c3, st.f3)
      }],
      optLen: 0
    };
  }

  let nodes = 0;
  let timedOut = false;

  function searchAtLimit(limit, maxCollect, canonicalPrune, maxExtraNodes = Infinity) {
    const foundList = [];
    const path = new Array(limit);
    let localNodes = 0;

    function dfs(
      e0, e1, e2, e3, cIdx,
      c0, f0, c1, f1, c2, f2, c3, f3,
      depth, prevFace, prevAxis, prev2Face
    ) {
      if (timedOut || foundList.length >= maxCollect || localNodes >= maxExtraNodes) return;
      nodes++;
      localNodes++;
      if ((nodes & 4095) === 0 && performance.now() >= deadline) {
        timedOut = true;
        return;
      }

      const h = heuristic(cIdx, c0, f0, c1, f1, c2, f2, c3, f3);
      if (depth + h > limit) return;
      if (h === 0) {
        foundList.push({
          tokens: path.slice(0, depth),
          solvedSlots: solvedSlotsForState(c0, f0, c1, f1, c2, f2, c3, f3)
        });
        return;
      }

      for (let k = 0; k < 18; k++) {
        const m = ERG_MOVE_ORDER[k];
        const f = MOVE_FACE[m];
        const ax = MOVE_AXIS[m];
        if (f === prevFace) continue;
        if (canonicalPrune) {
          if (prevFace !== -1 && ax === prevAxis && f < prevFace) continue;
        } else {
          if (prev2Face === f && ax === prevAxis) continue;
        }

        const base = m * 24;
        const ne0 = EDGE_STEP[base + e0];
        const ne1 = EDGE_STEP[base + e1];
        const ne2 = EDGE_STEP[base + e2];
        const ne3 = EDGE_STEP[base + e3];
        const ncIdx = crossIdxFromEdges(ne0, ne1, ne2, ne3);

        const nc0 = CORNER_STEP[base + c0];
        const nf0 = EDGE_STEP[base + f0];
        const nc1 = CORNER_STEP[base + c1];
        const nf1 = EDGE_STEP[base + f1];
        const nc2 = CORNER_STEP[base + c2];
        const nf2 = EDGE_STEP[base + f2];
        const nc3 = CORNER_STEP[base + c3];
        const nf3 = EDGE_STEP[base + f3];

        path[depth] = BASIC_MOVES[m];
        dfs(
          ne0, ne1, ne2, ne3, ncIdx,
          nc0, nf0, nc1, nf1, nc2, nf2, nc3, nf3,
          depth + 1, f, ax, prevFace
        );
        if (timedOut || foundList.length >= maxCollect || localNodes >= maxExtraNodes) return;
      }
    }

    dfs(
      st.e0, st.e1, st.e2, st.e3, startCrossIdx,
      st.c0, st.f0, st.c1, st.f1, st.c2, st.f2, st.c3, st.f3,
      0, -1, -1, -1
    );

    return foundList;
  }

  // Pha 1: tìm độ dài tối ưu đầu tiên bằng canonical pruning
  let optLen = -1;
  let firstCanonical = null;
  for (let lim = startH; lim <= maxDepth; lim++) {
    const res = searchAtLimit(lim, 1, true);
    if (res.length) {
      optLen = lim;
      firstCanonical = res[0];
      break;
    }
    if (timedOut) break;
  }

  if (optLen === -1) {
    return { found: false, timedOut, solutions: [], optLen: -1 };
  }

  if (scoring !== 'ergonomic') {
    return { found: true, timedOut: false, solutions: [firstCanonical], optLen };
  }

  // Pha 2 (chế độ Dễ xoay): gom tối đa 30 lời giải ở optLen và optLen + 1 (nếu còn thời gian)
  const pool = [];
  const remainingMs = deadline - performance.now();
  if (remainingMs > 60) {
    const optPool = searchAtLimit(optLen, 15, false, 200000);
    pool.push(...optPool);
    if (!timedOut && performance.now() + 50 < deadline && pool.length < 30 && optLen + 1 <= maxDepth) {
      const extraPool = searchAtLimit(optLen + 1, 30 - pool.length, false, 250000);
      pool.push(...extraPool);
    }
  }
  if (!pool.length) pool.push(firstCanonical);

  return { found: true, timedOut: false, solutions: pool, optLen };
}

function pickBestFromIDA(idaRes, scoring) {
  let best = null;
  for (const item of idaRes.solutions) {
    const erg = scoreErgonomic(item.tokens);
    const stm = item.tokens.length;
    const better =
      !best ||
      (scoring === 'ergonomic'
        ? erg.score < best.ergonomicScore || (erg.score === best.ergonomicScore && stm < best.stm)
        : stm < best.stm || (stm === best.stm && erg.score < best.ergonomicScore));
    if (better) {
      best = {
        tokens: item.tokens,
        moves: item.tokens.join(' '),
        stm,
        ergonomicScore: erg.score,
        solvedSlots: item.solvedSlots
      };
    }
  }
  return best;
}

function solveXCrossMode(cubie, opts = {}) {
  const scoring = opts.scoring || 'stm';
  const ida = runPairIDA(cubie, 1, {
    scoring,
    maxDepth: 12,
    timeoutMs: opts.timeoutMs ?? 2500
  });

  if (ida.found) {
    const best = pickBestFromIDA(ida, scoring);
    const slotLabel = best.solvedSlots.join('+') || 'F2L';
    return {
      mode: 'xcross',
      moves: best.moves,
      crossMoves: best.moves,
      f2lMoves: '',
      stm: best.stm,
      ergonomicScore: best.ergonomicScore,
      optimal: best.stm === ida.optLen,
      statusLabel: best.stm === ida.optLen ? 'Tối ưu' : 'Thuận tay (+1)',
      solvedSlots: best.solvedSlots,
      stages: [{ name: `X-Cross (${slotLabel})`, moves: best.moves }]
    };
  }

  // Fallback nếu quá hạn: Cross tối ưu + 1 cặp F2L tra bảng
  const fb = solveC1Mode(cubie, scoring);
  return {
    ...fb,
    mode: 'xcross',
    optimal: false,
    statusLabel: 'Gần tối ưu'
  };
}

function solveXXCrossMode(cubie, opts = {}) {
  const scoring = opts.scoring || 'stm';
  const timeoutMs = opts.timeoutMs ?? 8000;
  const ida = runPairIDA(cubie, 2, {
    scoring,
    maxDepth: 15,
    timeoutMs
  });

  if (ida.found) {
    const best = pickBestFromIDA(ida, scoring);
    const slotLabel = best.solvedSlots.join('+') || '2 F2L';
    return {
      mode: 'xxcross',
      moves: best.moves,
      crossMoves: best.moves,
      f2lMoves: '',
      stm: best.stm,
      ergonomicScore: best.ergonomicScore,
      optimal: best.stm === ida.optLen,
      statusLabel: best.stm === ida.optLen ? 'Tối ưu' : 'Thuận tay (+1)',
      solvedSlots: best.solvedSlots,
      stages: [{ name: `XX-Cross (${slotLabel})`, moves: best.moves }]
    };
  }

  // Timeout 8s -> fallback: X-Cross tốt nhất + tra bảng cặp F2L thứ 2, gắn nhãn "Gần tối ưu"
  const xRes = solveXCrossMode(cubie, { scoring, timeoutMs: 1500 });
  const afterX = xRes.moves ? cubie.applyAlg(xRes.moves) : cubie;
  const xMask = getSolvedMask(afterX);

  if (countSolvedSlots(afterX) >= 2) {
    const allSlots = getSolvedSlotNames(afterX);
    return {
      ...xRes,
      mode: 'xxcross',
      optimal: false,
      statusLabel: 'Gần tối ưu',
      solvedSlots: allSlots,
      stages: [{ name: `XX-Cross (${allSlots.join('+')})`, moves: xRes.moves }]
    };
  }

  const f2l2 = solveOneF2LStep(afterX, xMask);
  const f2l2Moves = f2l2 ? f2l2.moves : '';
  const afterBoth = f2l2 ? f2l2.nextC : afterX;
  const solvedSlots = getSolvedSlotNames(afterBoth);
  const newly = newlySolvedSlotNames(xMask, getSolvedMask(afterBoth));
  const combined = simplifyAlg([xRes.moves, f2l2Moves].filter(Boolean).join(' '));
  const erg = scoreErgonomic(combined);

  return {
    mode: 'xxcross',
    moves: combined,
    crossMoves: xRes.moves,
    f2lMoves: f2l2Moves,
    stm: countSTM(combined),
    ergonomicScore: erg.score,
    optimal: false,
    statusLabel: 'Gần tối ưu',
    solvedSlots,
    stages: [
      { name: `X-Cross (${xRes.solvedSlots.join('+') || 'Slot #1'})`, moves: xRes.moves },
      { name: `F2L #2 (${newly.join('+') || f2l2?.caseId || 'Slot #2'})`, moves: f2l2Moves }
    ]
  };
}

// ==================== API WORKER ====================
function simFromPayload({ scramble, facelets }) {
  if (typeof facelets === 'string' && facelets.length === 54) {
    return Cube.fromFacelets(facelets);
  }
  return new Cube(3).apply(scramble || '');
}

function solveForColor(sim, col, mode, scoring, timeoutMs) {
  const rotation = findRotationForCrossColor(sim, col);
  const rotatedSim = rotation ? sim.apply(rotation) : sim;
  const cubie = simToCanonicalCubie(rotatedSim);

  let res;
  if (mode === 'c1') res = solveC1Mode(cubie, scoring);
  else if (mode === 'xcross') res = solveXCrossMode(cubie, { scoring, timeoutMs });
  else if (mode === 'xxcross') res = solveXXCrossMode(cubie, { scoring, timeoutMs });
  else res = solveCrossMode(cubie, scoring);

  const fullMoves = [rotation, res.moves].filter(Boolean).join(' ');
  return {
    color: col,
    label: COLOR_META[col]?.label || col,
    fullLabel: COLOR_META[col]?.fullLabel || col,
    rotation,
    fullMoves,
    ...res
  };
}

function isBetterResult(a, b, scoring) {
  if (!b) return true;
  if (scoring === 'ergonomic') {
    if (a.ergonomicScore !== b.ergonomicScore) return a.ergonomicScore < b.ergonomicScore;
    return a.stm < b.stm;
  }
  if (a.stm !== b.stm) return a.stm < b.stm;
  return a.ergonomicScore < b.ergonomicScore;
}

function markShortestInDirections(directions, scoring) {
  let best = null;
  for (const d of directions) {
    if (isBetterResult(d, best, scoring)) best = d;
  }
  for (const d of directions) {
    d.isShortest = Boolean(
      best &&
      (scoring === 'stm'
        ? d.stm === best.stm
        : d.ergonomicScore === best.ergonomicScore && d.stm === best.stm)
    );
  }
  return best;
}

function handleSolve(payload) {
  const {
    scramble = '',
    facelets = null,
    mode = 'cross',
    color = 'auto',
    scoring = 'stm',
    timeoutMs,
    includeDirections = true
  } = payload || {};

  const sim = simFromPayload({ scramble, facelets });

  // Nếu không yêu cầu bảng 6 hướng (ví dụ Cross Trainer chỉ hỏi 1 màu), giải trực tiếp nhanh nhất
  if (!includeDirections && color !== 'auto' && COLOR_META[color]) {
    const primary = solveForColor(sim, color, mode, scoring, timeoutMs);
    primary.isShortest = true;
    return { primary, directions: [primary] };
  }

  // Nếu là xxcross: giữ tổng thời gian bảng 6 hướng hợp lý, nhưng hướng được ghim (hoặc thắng cuộc) dùng đủ 8000ms
  const scanTimeout = mode === 'xxcross'
    ? (color === 'auto' ? (timeoutMs ?? 1200) : 700)
    : timeoutMs;

  const directions = [];
  for (const col of ALL_COLORS) {
    const tLimit = mode === 'xxcross' && col === color ? (timeoutMs ?? 8000) : scanTimeout;
    directions.push(solveForColor(sim, col, mode, scoring, tLimit));
  }

  const autoBest = markShortestInDirections(directions, scoring);
  let primary = color === 'auto'
    ? autoBest
    : directions.find((d) => d.color === color) || autoBest;

  // Nếu chế độ auto + xxcross mà hướng tốt nhất bị timeout ở mức scan, chạy lại tối đa 8s cho hướng đó
  if (mode === 'xxcross' && color === 'auto' && primary && !primary.optimal) {
    const fullTimeout = timeoutMs ?? 8000;
    if (fullTimeout > scanTimeout) {
      const upgraded = solveForColor(sim, primary.color, mode, scoring, fullTimeout);
      const idx = directions.findIndex((d) => d.color === primary.color);
      if (idx !== -1) directions[idx] = upgraded;
      primary = markShortestInDirections(directions, scoring);
      primary = directions.find((d) => d.color === upgraded.color) || primary;
    }
  }

  return { primary, directions };
}

function handleCompareDirections(payload) {
  const {
    scramble = '',
    facelets = null,
    mode = 'cross',
    scoring = 'stm',
    timeoutMs
  } = payload || {};
  const sim = simFromPayload({ scramble, facelets });
  const perColorTimeout = mode === 'xxcross' ? (timeoutMs ?? 1200) : timeoutMs;
  const directions = ALL_COLORS.map((col) => solveForColor(sim, col, mode, scoring, perColorTimeout));
  const best = markShortestInDirections(directions, scoring);
  return { best, directions };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = (e) => {
    const { id, type, ...payload } = e.data || {};
    try {
      if (type === 'init') {
        ensureTables();
        self.postMessage({ id, ok: true, result: true });
        return;
      }
      if (type === 'solve') {
        const result = handleSolve(payload);
        self.postMessage({ id, ok: true, result });
        return;
      }
      if (type === 'compare') {
        const result = handleCompareDirections(payload);
        self.postMessage({ id, ok: true, result });
        return;
      }
      throw new Error(`Lệnh CrossLab worker không hợp lệ: ${type}`);
    } catch (err) {
      self.postMessage({ id, ok: false, error: err?.message || String(err) });
    }
  };
  self.postMessage({ type: 'ready' });
}
