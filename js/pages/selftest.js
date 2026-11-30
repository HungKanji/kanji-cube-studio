import { Cube, tokenizeAlg } from '../cube/sim.js';
import { invertAlg, simplifyAlg, rotateAlgY, countSTM } from '../cube/notation.js';
import { CubieCube, BASIC_MOVES } from '../solver/cubie.js';
import { cubejsFaceletsFromAlg, solveKociemba } from '../solver/kociemba.js';
import { getScramble } from '../cube/scramble.js';
import { EVENTS } from '../data/events.js';

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomAlg(moves, len) {
  const out = [];
  for (let i = 0; i < len; i++) out.push(randItem(moves));
  return out.join(' ');
}

export default {
  async mount(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <h2>Self-Test Hệ Thống</h2>
          <span id="selfTestBadge" class="badge badge-warn">Đang chạy kiểm tra…</span>
        </div>
        <div id="selfTestStatus" class="muted" style="margin-bottom:10px;">Đang khởi tạo solver &amp; chạy các bài test lõi…</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>Mục kiểm tra</th><th>Kết quả</th><th>Chi tiết</th></tr>
            </thead>
            <tbody id="selfTestBody"></tbody>
          </table>
        </div>
      </div>
    `;

    const tbody = el.querySelector('#selfTestBody');
    const badge = el.querySelector('#selfTestBadge');
    const statusEl = el.querySelector('#selfTestStatus');
    const results = [];

    function record(num, title, pass, detail) {
      results.push({ num, title, pass, detail });
      console.log(`[SelfTest #${num}]`, pass ? 'PASS' : 'FAIL', title, detail);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="mono">${num}</td>
        <td><strong>${title}</strong></td>
        <td><span class="badge ${pass ? 'badge-pass' : 'badge-fail'}">${pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="mono" style="font-size:0.8rem">${detail}</td>
      `;
      tbody.appendChild(tr);
    }

    // 1. Sim so với cubejs: 50 chuỗi ngẫu nhiên gồm 18 face move
    try {
      let okCount = 0;
      let firstMismatch = '';
      for (let i = 0; i < 50; i++) {
        const alg = randomAlg(BASIC_MOVES, 18);
        const simFacelets = new Cube(3).apply(alg).toFacelets();
        const cjFacelets = await cubejsFaceletsFromAlg(alg);
        if (simFacelets === cjFacelets) okCount++;
        else if (!firstMismatch) firstMismatch = `alg="${alg}" sim=${simFacelets} cj=${cjFacelets}`;
      }
      record(1, 'Sim 3x3 khớp cubejs (50 chuỗi ngẫu nhiên)', okCount === 50,
        okCount === 50 ? '50/50 khớp hoàn toàn' : `${okCount}/50 — ${firstMismatch}`);
    } catch (e) {
      record(1, 'Sim 3x3 khớp cubejs (50 chuỗi)', false, e.message);
    }

    // 2. NxN (2..7): alg + invert(alg) + (R U R' U')x6
    try {
      const sexy6 = new Cube(3).apply("R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'").isSolved();
      let nxnOk = sexy6;
      let checked = 0;
      for (let N = 2; N <= 7; N++) {
        const pool = ['R', "R'", 'R2', 'U', "U'", 'F', "F'", 'L', 'D', 'B', 'Rw', "Rw'", 'Uw', 'Fw'];
        if (N % 2 === 1) pool.push('M', "M'", 'E', 'S');
        if (N >= 4) pool.push('2R', "2U'");
        if (N >= 6) pool.push('3Rw', "3Fw'");
        const countPerN = N === 3 ? 5 : 3;
        for (let t = 0; t < countPerN; t++) {
          const alg = randomAlg(pool, 14);
          const round = new Cube(N).apply(alg).apply(invertAlg(alg));
          if (!round.isSolved()) nxnOk = false;
          checked++;
        }
      }
      record(2, 'NxN (2..7) alg + invert(alg) & (R U R\' U\')×6', nxnOk,
        `sexy×6=${sexy6}, ${checked} chuỗi NxN có wide/slice`);
    } catch (e) {
      record(2, 'NxN (2..7)', false, e.message);
    }

    // 3. Cubie.js khớp sim với 100 chuỗi ngẫu nhiên
    try {
      let ok = 0;
      for (let i = 0; i < 100; i++) {
        const alg = randomAlg(BASIC_MOVES, 20);
        const simCubie = CubieCube.fromSim(new Cube(3).apply(alg));
        const tblCubie = new CubieCube().applyAlg(alg);
        const same = JSON.stringify(simCubie) === JSON.stringify(tblCubie);
        if (same) ok++;
      }
      record(3, 'Bảng move cubie.js khớp sim (100 chuỗi)', ok === 100, `${ok}/100 khớp`);
    } catch (e) {
      record(3, 'Cubie vs Sim', false, e.message);
    }

    // 7. Kociemba: 20 state ngẫu nhiên, lời giải giải được, độ dài <= 24
    try {
      let ok = 0;
      let maxLen = 0;
      for (let i = 0; i < 20; i++) {
        const scram = randomAlg(BASIC_MOVES, 22);
        const st = new Cube(3).apply(scram);
        const sol = await solveKociemba(st.toFacelets());
        const len = countSTM(sol);
        if (len > maxLen) maxLen = len;
        if (len <= 24 && st.apply(sol).isSolved()) ok++;
      }
      record(7, 'Kociemba solver (20 state ngẫu nhiên, ≤24 moves)', ok === 20, `${ok}/20 đạt, max=${maxLen} moves`);
    } catch (e) {
      record(7, 'Kociemba solver', false, e.message);
    }

    // 10. Scramble mọi event
    try {
      let ok = 0;
      const details = [];
      for (const ev of EVENTS) {
        const s = await getScramble(ev.id);
        if (typeof s === 'string' && s.trim().length > 3) ok++;
        else details.push(ev.id);
      }
      record(10, `Scramble toàn bộ ${EVENTS.length} event`, ok === EVENTS.length,
        ok === EVENTS.length ? `${ok}/${EVENTS.length} event hợp lệ` : `Lỗi: ${details.join(', ')}`);
    } catch (e) {
      record(10, 'Scramble events', false, e.message);
    }

    // 13. Notation: simplify / invert / rotateAlgY
    try {
      const s1 = simplifyAlg("R R U U' F F2");
      const invOk = new Cube(3).apply("M' r U2 D x").apply(invertAlg("M' r U2 D x")).isSolved();
      const rot = rotateAlgY("R U R' U'", 1); // y: R -> B, U -> U
      const ok = s1 === "R2 F'" && invOk && rot === "B U B' U'";
      record(13, 'Notation (simplify / invert / rotateAlgY)', ok, `simplify="${s1}", rotY="${rot}"`);
    } catch (e) {
      record(13, 'Notation', false, e.message);
    }

    // Các test cho giai đoạn D, E, C sẽ tự chạy khi file đã tồn tại
    await runOptionalTests(record);

    // Các test mở rộng (Cross Lab, Algs mở rộng, 2-5x5, Pyraminx) từ số 14 trở đi
    const extraModules = [
      '../tests/crosslab.js',
      '../tests/algs-extra.js',
      '../tests/puzzles.js',
      '../tests/pyraminx.js'
    ];
    let nextNum = 14;
    for (const modPath of extraModules) {
      try {
        const mod = await import(modPath);
        if (typeof mod.run === 'function') {
          const used = await mod.run(record, nextNum);
          nextNum += Number.isFinite(used) ? used : 1;
        }
      } catch (err) {
        console.warn('[SelfTest] Bỏ qua module mở rộng:', modPath, err);
      }
    }

    const allPass = results.every((r) => r.pass);
    badge.className = `badge ${allPass ? 'badge-pass' : 'badge-fail'}`;
    badge.textContent = allPass ? `TẤT CẢ ĐẠT (${results.length}/${results.length})` : 'CÓ LỖI (FAIL)';
    statusEl.textContent = allPass
      ? 'Toàn bộ bài kiểm tra đã đạt chuẩn.'
      : 'Một số bài kiểm tra thất bại, xem chi tiết bên dưới.';
  },
  unmount() {}
};

async function runOptionalTests(record) {
  // 4, 5, 6: PLL, OLL, F2L
  try {
    const [{ PLL_DATA }, { OLL_DATA }, { F2L_DATA }, { TWOLOOK_OLL, TWOLOOK_PLL }, { analyzeLL }] = await Promise.all([
      import('../data/pll.js'),
      import('../data/oll.js'),
      import('../data/f2l.js'),
      import('../data/twolook.js'),
      import('../cube/diagrams.js')
    ]);
    // 4. PLL
    const EXP_PLL = {
      Ua: [0, 3], Ub: [0, 3], H: [0, 4], Z: [0, 4], Aa: [3, 0], Ab: [3, 0], E: [4, 0],
      T: [2, 2], F: [2, 2], Ja: [2, 2], Jb: [2, 2], Ra: [2, 2], Rb: [2, 2],
      V: [2, 2], Y: [2, 2], Na: [2, 2], Nb: [2, 2],
      Ga: [3, 3], Gb: [3, 3], Gc: [3, 3], Gd: [3, 3]
    };
    let pllOk = 0;
    const pllFail = [];
    for (const p of PLL_DATA) {
      const info = analyzeLL(p.alg, 'pll');
      const base = new Cube(3).apply(invertAlg(p.alg));
      const onlyU = checkOnlyULayer(base);
      const solved = base.apply(p.alg).isSolved();
      const exp = EXP_PLL[p.id];
      const dispOk = info.displacedCorners === exp[0] && info.displacedEdges === exp[1];
      if (onlyU && solved && dispOk) pllOk++;
      else pllFail.push(`${p.id}(${info.displacedCorners},${info.displacedEdges})`);
    }
    record(4, 'PLL 21 cases (chỉ lệch U, giải xong, G-perm 3,3)', pllOk === 21,
      pllOk === 21 ? '21/21 PASS' : `Fail: ${pllFail.join(', ')}`);

    // 5. OLL + 2-look
    let ollOk = 0;
    const ollFail = [];
    const ollPool = [...OLL_DATA, ...TWOLOOK_OLL, ...TWOLOOK_PLL];
    for (const o of ollPool) {
      const st = new Cube(3).apply(invertAlg(o.alg));
      const onlyU = checkF2LIntact(st);
      const solved = st.apply(o.alg).isSolved();
      if (onlyU && solved) ollOk++;
      else ollFail.push(o.id);
    }
    record(5, `OLL 57 + 2-Look (${ollPool.length} cases)`, ollOk === ollPool.length,
      ollOk === ollPool.length ? `${ollOk}/${ollPool.length} PASS` : `Fail: ${ollFail.join(', ')}`);

    // 6. F2L 41 cases (slot FR: góc DFR pos (2,-2,2) & cạnh FR pos (2,0,2))
    let f2lOk = 0;
    const f2lFail = [];
    for (const f of F2L_DATA) {
      const st = new Cube(3).apply(invertAlg(f.alg));
      const okIntact = checkF2LSlotFROnly(st);
      const solved = st.apply(f.alg).isSolved();
      if (okIntact && solved) f2lOk++;
      else f2lFail.push(f.id);
    }
    record(6, 'F2L 41 cases (bảo toàn Cross + 3 slot khác)', f2lOk === F2L_DATA.length,
      f2lOk === F2L_DATA.length ? `${f2lOk}/41 PASS` : `Fail: ${f2lFail.join(', ')}`);
  } catch {
    // Chưa tới giai đoạn D
  }

  // 8, 9: CFOP & validate
  try {
    const [{ solveCFOP }, { validateFacelets }] = await Promise.all([
      import('../solver/cfop.js'),
      import('../solver/validate.js')
    ]);
    let cfopOk = 0;
    let maxCross = 0;
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) {
      const scram = randomAlg(BASIC_MOVES, 20);
      const res = solveCFOP(new Cube(3).apply(scram));
      const crossLen = countSTM(res.stages[0]?.moves || '');
      if (crossLen > maxCross) maxCross = crossLen;
      const fullMoves = res.stages.map((s) => s.moves).join(' ');
      if (crossLen <= 8 && new Cube(3).apply(scram).apply(fullMoves).isSolved()) cfopOk++;
    }
    const elapsed = Math.round(performance.now() - t0);
    record(8, 'CFOP solver (10 scramble, cross ≤ 8)', cfopOk === 10 && elapsed < 50000,
      `${cfopOk}/10 PASS, maxCross=${maxCross}, tổng ${elapsed}ms`);

    const baseStr = new Cube(3).toFacelets();
    const bad1 = 'R' + baseStr.slice(1); // thiếu/thừa màu (10 R, 8 U)
    const bad2 = new Cube(3).apply("R U R' U'").toFacelets();
    // Xoắn 1 góc (swap 2 sticker trên góc URF: 8, 9)
    const arrTwist = baseStr.split('');
    [arrTwist[8], arrTwist[9]] = [arrTwist[9], arrTwist[8]];
    // Lật 1 cạnh (swap 7, 19)
    const arrFlip = baseStr.split('');
    [arrFlip[7], arrFlip[19]] = [arrFlip[19], arrFlip[7]];
    // Parity (swap 2 cạnh UR & UF: 5<->7, 10<->19)
    const arrParity = baseStr.split('');
    [arrParity[5], arrParity[7]] = [arrParity[7], arrParity[5]];
    [arrParity[10], arrParity[19]] = [arrParity[19], arrParity[10]];
    // Piece trùng (lấy bad2 nhưng đổi 2 sticker khác nhau -> mảnh trùng)
    const arrDup = baseStr.split('');
    arrDup[8] = arrDup[6]; arrDup[9] = arrDup[18]; arrDup[20] = arrDup[38];

    const vChecks = [
      !validateFacelets(bad1).ok,
      !validateFacelets(arrTwist.join('')).ok,
      !validateFacelets(arrFlip.join('')).ok,
      !validateFacelets(arrParity.join('')).ok,
      !validateFacelets(arrDup.join('')).ok,
      validateFacelets(bad2).ok
    ];
    const vPass = vChecks.every(Boolean);
    record(9, 'validate.js bắt 5 lỗi cube', vPass, `${vChecks.filter(Boolean).length}/6 kiểm tra`);
  } catch {
    // Chưa tới giai đoạn E
  }

  // 11, 12: Stats & csTimer import
  try {
    const [{ computeStats }, { parseCsTimerExport }] = await Promise.all([
      import('../stats/stats.js'),
      import('../stats/import-export.js')
    ]);
    const s1 = [10000, 12000, 11000, 13000, 9000].map((t) => ({ time: t, penalty: 'OK' }));
    s1[4].penalty = 'DNF'; // 1 DNF trong ao5 -> bỏ 10000 và DNF, còn [11000, 12000, 13000] -> 12000
    const r1 = computeStats(s1);
    const s2 = s1.map((x, i) => (i >= 3 ? { ...x, penalty: 'DNF' } : x));
    const r2 = computeStats(s2);
    const s3 = [10000, 11000, 12000].map((t) => ({ time: t, penalty: 'OK' }));
    const r3 = computeStats(s3);
    const r3Dnf = computeStats([...s3.slice(0, 2), { time: 10000, penalty: 'DNF' }]);
    const statsOk = Math.round(r1.ao5) === 12000 && r2.ao5 === Infinity && r3.mo3 === 11000 && r3Dnf.mo3 === Infinity;
    record(11, 'Stats WCA (ao5 1-DNF / 2-DNF / mo3)', statsOk,
      `ao5(1DNF)=${Math.round(r1.ao5)}, ao5(2DNF)=${r2.ao5}, mo3=${r3.mo3}`);

    const sampleCs = JSON.stringify({
      session1: [
        [[0, 12340], "R U R'", 'ok', 1700000000],
        [[2000, 10000], 'F2', '+2', 1700000001],
        [[-1, 9000], 'U2', 'dnf', 1700000002]
      ],
      properties: { sessionData: JSON.stringify({ 1: { name: '3x3 Main', opt: { scrType: '333' } } }) }
    });
    const parsed = parseCsTimerExport(sampleCs);
    const impOk = parsed.solves.length === 3 && parsed.solves[1].penalty === '+2' && parsed.solves[2].penalty === 'DNF';
    record(12, 'Import csTimer JSON', impOk, `${parsed.solves.length} solves, ${parsed.sessions.length} session`);
  } catch {
    // Chưa tới giai đoạn C
  }
}

function checkOnlyULayer(cube) {
  const centers = cube.getCenterFaces();
  const uFace = centers['0,1,0'];
  for (const s of cube.stickers) {
    const nk = s.normal.join(',');
    if (s.pos[1] !== 2) {
      if (s.face !== centers[nk]) return false;
    } else if (nk === '0,1,0') {
      if (s.face !== uFace) return false;
    }
  }
  return true;
}

function checkF2LIntact(cube) {
  const centers = cube.getCenterFaces();
  for (const s of cube.stickers) {
    if (s.pos[1] < 2) {
      if (s.face !== centers[s.normal.join(',')]) return false;
    }
  }
  return true;
}

function checkF2LSlotFROnly(cube) {
  const centers = cube.getCenterFaces();
  for (const s of cube.stickers) {
    if (s.pos[1] < 2) {
      const isFRCorner = s.pos[0] === 2 && s.pos[1] === -2 && s.pos[2] === 2;
      const isFREdge = s.pos[0] === 2 && s.pos[1] === 0 && s.pos[2] === 2;
      if (!isFRCorner && !isFREdge) {
        if (s.face !== centers[s.normal.join(',')]) return false;
      }
    }
  }
  return true;
}
