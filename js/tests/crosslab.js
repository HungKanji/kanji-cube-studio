// Self-Test cho Cross Lab & X-Cross / XX-Cross / Bảng 6 hướng màu / Ergonomic scoring
import { Cube } from '../cube/sim.js';
import { BASIC_MOVES } from '../solver/cubie.js';
import {
  isCrossSolved,
  countSolvedSlots,
  simToCanonicalCubie
} from '../solver/cfop.js';
import {
  solveCrossLab,
  compareCrossDirections,
  scoreErgonomic,
  disposeCrossLabWorker
} from '../solver/crosslab.js';

function randAlg(len = 20) {
  const out = [];
  let prev = '';
  for (let i = 0; i < len; i++) {
    let mv = BASIC_MOVES[Math.floor(Math.random() * BASIC_MOVES.length)];
    while (mv[0] === prev) {
      mv = BASIC_MOVES[Math.floor(Math.random() * BASIC_MOVES.length)];
    }
    prev = mv[0];
    out.push(mv);
  }
  return out.join(' ');
}

function verifyAppliedState(scramble, res) {
  const sim = new Cube(3)
    .apply(scramble)
    .apply(res.rotation || '')
    .apply(res.moves || '');
  return simToCanonicalCubie(sim);
}

export async function run(record, startNum) {
  // Test 1: 10 scramble ngẫu nhiên — Cross <= 8 moves & X-Cross giải đúng Cross + >= 1 F2L slot
  try {
    let crossOk = 0;
    let xcrossOk = 0;
    let maxCross = 0;
    let maxXCross = 0;
    const t0 = performance.now();

    for (let i = 0; i < 10; i++) {
      const scram = randAlg(20);
      const cRes = await solveCrossLab(scram, {
        mode: 'cross',
        color: 'D',
        includeDirections: false
      });
      const cCubie = verifyAppliedState(scram, cRes.primary);
      if (cRes.primary.stm <= 8 && isCrossSolved(cCubie)) crossOk++;
      if (cRes.primary.stm > maxCross) maxCross = cRes.primary.stm;

      const xRes = await solveCrossLab(scram, {
        mode: 'xcross',
        color: 'D',
        includeDirections: false
      });
      const xCubie = verifyAppliedState(scram, xRes.primary);
      if (isCrossSolved(xCubie) && countSolvedSlots(xCubie) >= 1) xcrossOk++;
      if (xRes.primary.stm > maxXCross) maxXCross = xRes.primary.stm;
    }

    const elapsed = Math.round(performance.now() - t0);
    const pass = crossOk === 10 && xcrossOk === 10;
    record(
      startNum,
      'Cross Lab (10 scramble: Cross ≤ 8 & X-Cross giải ≥ 1 slot)',
      pass,
      `cross=${crossOk}/10 (max ${maxCross}), xcross=${xcrossOk}/10 (max ${maxXCross}), ${elapsed}ms`
    );
  } catch (err) {
    record(startNum, 'Cross Lab (10 scramble: Cross & X-Cross)', false, err.message);
  }

  // Test 2: Bảng so sánh 6 hướng màu, C1 (Cross + 1 F2L) & Chế độ Dễ xoay (Ergonomic)
  try {
    const scram = "R U2 F' L2 D B' R2 U' L F2 R' D2 B U";
    const cmp = await compareCrossDirections(scram, { mode: 'cross', scoring: 'stm' });
    const all6 = cmp.directions.length === 6;
    const allSolved = cmp.directions.every((d) => isCrossSolved(verifyAppliedState(scram, d)));
    const hasShortest = cmp.directions.some((d) => d.isShortest);
    const expectedIds = ['U', 'D', 'F', 'B', 'R', 'L'];
    const idsOk = expectedIds.every((id) => cmp.directions.some((d) => d.color === id));

    const c1Res = await solveCrossLab(scram, { mode: 'c1', color: 'U', includeDirections: false });
    const c1Cubie = verifyAppliedState(scram, c1Res.primary);
    const c1Ok = isCrossSolved(c1Cubie) && countSolvedSlots(c1Cubie) >= 1;

    const ergRes = await solveCrossLab(scram, {
      mode: 'cross',
      color: 'auto',
      scoring: 'ergonomic'
    });
    const ergCubie = verifyAppliedState(scram, ergRes.primary);
    const ergCheck = scoreErgonomic(ergRes.primary.moves);
    const ergOk = isCrossSolved(ergCubie) && ergRes.primary.ergonomicScore === ergCheck.score;

    const pass = all6 && idsOk && allSolved && hasShortest && c1Ok && ergOk;
    record(
      startNum + 1,
      'Cross Lab (6 hướng màu, C1 tra bảng F2L & Ergonomic)',
      pass,
      `6màu=${all6 && idsOk && allSolved}, shortest=${hasShortest}, c1=${c1Ok}, erg=${ergOk} (score=${ergCheck.score})`
    );
  } catch (err) {
    record(startNum + 1, 'Cross Lab (6 hướng màu, C1 & Ergonomic)', false, err.message);
  } finally {
    disposeCrossLabWorker();
  }

  return 2;
}
