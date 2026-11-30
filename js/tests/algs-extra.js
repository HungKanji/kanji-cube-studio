// Self-test mở rộng cho COLL (40), CMLL (42), LSE (15) & F2L 4-slot variants (41×4)
import { Cube, tokenizeAlg } from '../cube/sim.js';
import { invertAlg } from '../cube/notation.js';
import { COLL_DATA } from '../data/coll.js';
import { CMLL_DATA } from '../data/cmll.js';
import { LSE_DATA } from '../data/lse.js';
import { F2L_DATA } from '../data/f2l.js';
import { getF2LSlotVariants, isF2LSlotAlgValid } from '../solver/f2l-recognize.js';

const U_EDGE_POS = new Set(['0,2,-2', '2,2,0', '0,2,2', '-2,2,0']);
const VALID_MU_MOVES = new Set(['M', "M'", 'M2', 'U', "U'", 'U2']);
const HOME_FACE_BY_NORMAL = {
  '0,1,0': 'U',
  '0,-1,0': 'D',
  '0,0,1': 'F',
  '0,0,-1': 'B',
  '1,0,0': 'R',
  '-1,0,0': 'L'
};

function checkF2LIntact(cube) {
  const centers = cube.getCenterFaces();
  for (const s of cube.stickers) {
    if (s.pos[1] < 2) {
      if (s.face !== centers[s.normal.join(',')]) return false;
    }
  }
  return true;
}

function checkUEdgesOriented(cube) {
  const centers = cube.getCenterFaces();
  const uFace = centers['0,1,0'];
  for (const s of cube.stickers) {
    if (U_EDGE_POS.has(s.pos.join(',')) && s.normal.join(',') === '0,1,0') {
      if (s.face !== uFace) return false;
    }
  }
  return true;
}

function checkRouxBlocksIntact(cube) {
  const centers = cube.getCenterFaces();
  for (const s of cube.stickers) {
    if ((s.pos[0] === -2 || s.pos[0] === 2) && s.pos[1] < 2) {
      if (s.face !== centers[s.normal.join(',')]) return false;
    }
  }
  return true;
}

function checkLSEPreserved(cube) {
  for (const s of cube.stickers) {
    const isBlock = (s.pos[0] === -2 || s.pos[0] === 2) && s.pos[1] < 2;
    const isUCorner = (s.pos[0] === -2 || s.pos[0] === 2) && s.pos[1] === 2 && (s.pos[2] === -2 || s.pos[2] === 2);
    if (isBlock || isUCorner) {
      if (s.face !== HOME_FACE_BY_NORMAL[s.normal.join(',')]) return false;
    }
  }
  return true;
}

export async function run(record, startNum = 14) {
  // 1. COLL (40 cases)
  try {
    let ok = 0;
    const fail = [];
    for (const c of COLL_DATA) {
      const st = new Cube(3).apply(invertAlg(c.alg));
      const pass = checkF2LIntact(st) && checkUEdgesOriented(st) && st.apply(c.alg).isSolved();
      if (pass) ok++;
      else fail.push(c.id);
    }
    const allOk = COLL_DATA.length === 40 && ok === COLL_DATA.length;
    record(
      startNum,
      'COLL 40 cases (bảo toàn F2L & 4 cạnh U định hướng)',
      allOk,
      allOk ? `${ok}/40 PASS` : `Fail (${ok}/${COLL_DATA.length}): ${fail.join(', ')}`
    );
  } catch (e) {
    record(startNum, 'COLL 40 cases', false, e.message);
  }

  // 2. CMLL (42 cases)
  try {
    let ok = 0;
    const fail = [];
    for (const c of CMLL_DATA) {
      const st = new Cube(3).apply(invertAlg(c.alg));
      const pass = checkRouxBlocksIntact(st) && st.apply(c.alg).isSolved();
      if (pass) ok++;
      else fail.push(c.id);
    }
    const allOk = CMLL_DATA.length === 42 && ok === CMLL_DATA.length;
    record(
      startNum + 1,
      'CMLL 42 cases (bảo toàn Left & Right Block)',
      allOk,
      allOk ? `${ok}/42 PASS` : `Fail (${ok}/${CMLL_DATA.length}): ${fail.join(', ')}`
    );
  } catch (e) {
    record(startNum + 1, 'CMLL 42 cases', false, e.message);
  }

  // 3. LSE (~15 cases)
  try {
    let ok = 0;
    const fail = [];
    for (const c of LSE_DATA) {
      const tokens = tokenizeAlg(c.alg);
      const onlyMU = tokens.length > 0 && tokens.every((t) => VALID_MU_MOVES.has(t));
      const st = new Cube(3).apply(invertAlg(c.alg));
      const pass = onlyMU && checkLSEPreserved(st) && st.apply(c.alg).isSolved();
      if (pass) ok++;
      else fail.push(c.id);
    }
    const allOk = LSE_DATA.length >= 15 && ok === LSE_DATA.length;
    record(
      startNum + 2,
      `LSE ${LSE_DATA.length} cases (chỉ M/U, giữ 4 góc U & 2 block)`,
      allOk,
      allOk ? `${ok}/${LSE_DATA.length} PASS` : `Fail (${ok}/${LSE_DATA.length}): ${fail.join(', ')}`
    );
  } catch (e) {
    record(startNum + 2, 'LSE cases', false, e.message);
  }

  // 4. F2L 4-slot variants (41 × 4 = 164 variants)
  try {
    let ok = 0;
    const fail = [];
    for (const f of F2L_DATA) {
      const variants = getF2LSlotVariants(f.alg);
      let caseOk = variants.length === 4;
      for (const v of variants) {
        if (!isF2LSlotAlgValid(v.alg, v.slot)) {
          caseOk = false;
          fail.push(`${f.id}:${v.slot}`);
        }
      }
      if (caseOk) ok++;
    }
    const allOk = F2L_DATA.length === 41 && ok === F2L_DATA.length;
    record(
      startNum + 3,
      'F2L 4-slot variants (FR/FL/BR/BL cho 41 cases)',
      allOk,
      allOk ? `${ok * 4}/${F2L_DATA.length * 4} slot variants PASS` : `Fail: ${fail.slice(0, 10).join(', ')}`
    );
  } catch (e) {
    record(startNum + 3, 'F2L 4-slot variants', false, e.message);
  }

  return 4;
}
