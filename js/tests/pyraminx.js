// Kiểm thử tự động cho Pyraminx 36 sticker & bộ giải tối ưu Meet-in-the-Middle
import { Pyraminx, invertPyraAlg } from '../puzzles/pyraminx.js';
import { solvePyraminx, initPyraSolver } from '../puzzles/pyra-solver.js';

function randomPyraScramble(bodyLen = 14) {
  const verts = ['U', 'L', 'R', 'B'];
  const out = [];
  let prev = null;
  for (let i = 0; i < bodyLen; i++) {
    let v;
    do {
      v = verts[Math.floor(Math.random() * verts.length)];
    } while (v === prev);
    prev = v;
    out.push(v + (Math.random() < 0.5 ? '' : "'"));
  }
  for (const t of ['u', 'l', 'r', 'b']) {
    const r = Math.floor(Math.random() * 3);
    if (r === 1) out.push(t);
    else if (r === 2) out.push(`${t}'`);
  }
  return out.join(' ');
}

export async function run(record, startNum) {
  // Test 1: Mô phỏng 36 sticker & tính chất nhóm cơ bản
  try {
    const base = new Pyraminx();
    const stickerCountOk = base.stickers.length === 36 && base.isSolved();
    const order3Ok = ['U', 'L', 'R', 'B', 'u', 'l', 'r', 'b'].every((mv) =>
      new Pyraminx().apply(`${mv} ${mv} ${mv}`).isSolved()
    );
    const tipIgnoredOk =
      new Pyraminx().apply("u l' r b'").bodyStateKey() === base.bodyStateKey();

    let invOk = true;
    for (let i = 0; i < 10; i++) {
      const alg = randomPyraScramble(14);
      const round = new Pyraminx().apply(alg).apply(invertPyraAlg(alg));
      if (!round.isSolved()) {
        invOk = false;
        break;
      }
    }

    const simOk = stickerCountOk && order3Ok && tipIgnoredOk && invOk;
    record(
      startNum,
      'Pyraminx 36-sticker sim (bậc 3, invert, bodyStateKey)',
      simOk,
      `stickers=${base.stickers.length}, order3=${order3Ok}, tipBody=${tipIgnoredOk}, inv10=${invOk}`
    );
  } catch (e) {
    record(startNum, 'Pyraminx 36-sticker sim', false, e.message);
  }

  // Test 2: Bộ giải Meet-in-the-Middle tối ưu (20 scramble ngẫu nhiên, thân <= 11 bước)
  try {
    const stats = initPyraSolver();
    const t0 = performance.now();
    let okCount = 0;
    let maxBody = 0;
    let maxTotal = 0;
    let firstFail = '';

    for (let i = 0; i < 20; i++) {
      const scr = randomPyraScramble(14);
      const p = new Pyraminx().apply(scr);
      const sol = solvePyraminx(p);
      if (sol.bodyMoves.length > maxBody) maxBody = sol.bodyMoves.length;
      if (sol.totalMoves > maxTotal) maxTotal = sol.totalMoves;
      const solved = p.clone().apply(sol.fullMoves).isSolved();
      if (solved && sol.bodyMoves.length <= 11) {
        okCount++;
      } else if (!firstFail) {
        firstFail = `#${i + 1} body=${sol.bodyMoves.length} solved=${solved} scr="${scr}"`;
      }
    }

    const solveMs = Math.round(performance.now() - t0);
    record(
      startNum + 1,
      'Pyraminx MITM solver (20 scramble, phần thân ≤ 11)',
      okCount === 20,
      okCount === 20
        ? `20/20 PASS • maxThân=${maxBody}, maxTổng=${maxTotal}, bảng=${stats.states} (${stats.buildMs}ms), giải 20 cái=${solveMs}ms`
        : `${okCount}/20 — ${firstFail}`
    );
  } catch (e) {
    record(startNum + 1, 'Pyraminx MITM solver', false, e.message);
  }

  return 2;
}
