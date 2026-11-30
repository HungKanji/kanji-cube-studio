// Kiểm thử tự động cho 2×2 (Ortega OLL, Ortega PBL, CLL) & 4×4 / 5×5 (Parity, L2E)
import { Cube } from '../cube/sim.js';
import { invertAlg } from '../cube/notation.js';
import { ORTEGA_OLL, ORTEGA_PBL, CLL_2X2 } from '../data/cube2.js';
import { PARITY_4X4, L2E_4X4, PARITY_5X5, L2E_5X5 } from '../data/bigcube.js';

const NORMAL_TO_FACE = {
  '0,1,0': 'U',
  '0,-1,0': 'D',
  '0,0,1': 'F',
  '0,0,-1': 'B',
  '1,0,0': 'R',
  '-1,0,0': 'L'
};

function isFaceSolid(cube, yCoord, normalArr, expectedFace) {
  for (const s of cube.stickers) {
    if (s.pos[1] === yCoord &&
        s.normal[0] === normalArr[0] &&
        s.normal[1] === normalArr[1] &&
        s.normal[2] === normalArr[2]) {
      if (s.face !== expectedFace) return false;
    }
  }
  return true;
}

function isDLayerIntact(cube) {
  const dY = -(cube.size - 1);
  for (const s of cube.stickers) {
    if (s.pos[1] === dY) {
      if (s.face !== NORMAL_TO_FACE[s.normal.join(',')]) return false;
    }
  }
  return true;
}

export async function run(record, startNum) {
  // 1. Ortega OLL (7): mặt D giữ nguyên màu 'D' & giải xong
  try {
    let ok = 0;
    const fail = [];
    for (const c of ORTEGA_OLL) {
      const st = new Cube(2).apply(invertAlg(c.alg));
      const dOk = isFaceSolid(st, -1, [0, -1, 0], 'D');
      const solved = st.apply(c.alg).isSolved();
      if (dOk && solved) ok++;
      else fail.push(c.id);
    }
    record(startNum, `Ortega OLL 2×2 (${ORTEGA_OLL.length} cases)`, ok === 7 && ORTEGA_OLL.length === 7,
      ok === 7 ? '7/7 PASS (mặt D nguyên vẹn)' : `Fail: ${fail.join(', ')}`);
  } catch (e) {
    record(startNum, 'Ortega OLL 2×2', false, e.message);
  }

  // 2. Ortega PBL (5): cả mặt U và D giữ nguyên màu 'U' và 'D' & giải xong
  try {
    let ok = 0;
    const fail = [];
    for (const c of ORTEGA_PBL) {
      const st = new Cube(2).apply(invertAlg(c.alg));
      const uOk = isFaceSolid(st, 1, [0, 1, 0], 'U');
      const dOk = isFaceSolid(st, -1, [0, -1, 0], 'D');
      const solved = st.apply(c.alg).isSolved();
      if (uOk && dOk && solved) ok++;
      else fail.push(c.id);
    }
    record(startNum + 1, `Ortega PBL 2×2 (${ORTEGA_PBL.length} cases)`, ok === 5 && ORTEGA_PBL.length === 5,
      ok === 5 ? '5/5 PASS (U & D nguyên vẹn)' : `Fail: ${fail.join(', ')}`);
  } catch (e) {
    record(startNum + 1, 'Ortega PBL 2×2', false, e.message);
  }

  // 3. CLL 2x2 (42): toàn bộ tầng D (pos[1] === -1) nguyên vẹn & giải xong
  try {
    let ok = 0;
    const fail = [];
    for (const c of CLL_2X2) {
      const st = new Cube(2).apply(invertAlg(c.alg));
      const dLayerOk = isDLayerIntact(st);
      const solved = st.apply(c.alg).isSolved();
      if (dLayerOk && solved) ok++;
      else fail.push(c.id);
    }
    record(startNum + 2, `CLL 2×2 (${CLL_2X2.length} cases)`, ok === 42 && CLL_2X2.length === 42,
      ok === 42 ? '42/42 PASS (tầng D nguyên vẹn)' : `Fail: ${fail.join(', ')}`);
  } catch (e) {
    record(startNum + 2, 'CLL 2×2', false, e.message);
  }

  // 4. 4x4 & 5x5 Parity + L2E: tầng D nguyên vẹn + invert(alg) + alg giải xong
  try {
    const checks = [
      ...PARITY_4X4.map((c) => ({ size: 4, item: c })),
      ...L2E_4X4.map((c) => ({ size: 4, item: c })),
      ...PARITY_5X5.map((c) => ({ size: 5, item: c })),
      ...L2E_5X5.map((c) => ({ size: 5, item: c }))
    ];
    let totalAlgs = 0;
    let ok = 0;
    const fail = [];
    for (const { size, item } of checks) {
      const allAlgs = [item.alg, ...(item.alts || [])];
      for (const alg of allAlgs) {
        totalAlgs++;
        const st = new Cube(size).apply(invertAlg(alg));
        const dOk = isDLayerIntact(st);
        const solved = st.apply(alg).isSolved();
        if (dOk && solved) ok++;
        else fail.push(`${item.id} (${alg})`);
      }
    }
    record(startNum + 3, `4×4 & 5×5 Parity + L2E (${checks.length} mục, ${totalAlgs} công thức)`,
      ok === totalAlgs && totalAlgs > 0,
      ok === totalAlgs ? `${ok}/${totalAlgs} PASS (tầng D nguyên vẹn)` : `Fail: ${fail.join(', ')}`);
  } catch (e) {
    record(startNum + 3, '4×4 & 5×5 Parity + L2E', false, e.message);
  }

  return 4;
}
