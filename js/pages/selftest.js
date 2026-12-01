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

  // 26, 27: Giao thức BLE GAN Smart Timer & QiYi Smart Timer
  try {
    const [{ parseGanTimerPacket }, qiyiMod] = await Promise.all([
      import('../bluetooth/gan.js'),
      import('../bluetooth/qiyi-timer.js')
    ]);
    const hexToBytes = (hx) => new Uint8Array(hx.match(/.{2}/g).map((b) => parseInt(b, 16)));
    const bytesToHex = (u8) => Array.from(u8).map((b) => b.toString(16).padStart(2, '0')).join('');

    const g1 = parseGanTimerPacket(hexToBytes('fe040106f84e'));
    const g2 = parseGanTimerPacket(hexToBytes('fe0401011f3e'));
    const g3 = parseGanTimerPacket(hexToBytes('fe0401035d1e'));
    const g4 = parseGanTimerPacket(hexToBytes('fe080104000307031232'));
    const g5 = parseGanTimerPacket(hexToBytes('fe0801040107a203ed7a'));
    const gBad = parseGanTimerPacket(hexToBytes('fe0801040107a203ed7b'));

    const ganOk =
      g1?.state === 'HANDS_ON' &&
      g2?.state === 'GET_SET' &&
      g3?.state === 'RUNNING' &&
      g4?.state === 'STOPPED' && g4?.timeMs === 3775 &&
      g5?.state === 'STOPPED' && g5?.timeMs === 67930 &&
      gBad === null;
    record(26, 'BLE GAN Smart Timer / Halo (CRC16 & giải mã thực tế)', ganOk,
      ganOk ? '3.775s & 1:07.930s PASS' : 'Lỗi giải mã khung GAN Timer');

    const cands = qiyiMod.deriveQiYiTimerMacCandidates('QY-Adapter-2B0F');
    const helloPayload = qiyiMod.buildQiYiTimerHelloPayload('CC:A8:00:00:2B:0F', { isV2: false });
    const helloChunks = qiyiMod.encodeQiYiTimerPackets(1, 0, 0x0001, helloPayload);
    const v2Payload = qiyiMod.buildQiYiTimerHelloPayload('CC:A1:00:00:BE:88', { isV2: true });
    const ackChunks = qiyiMod.encodeQiYiTimerPackets(1, 0x25, 0x1003, new Uint8Array([0x00]));

    const asm = new qiyiMod.QiYiChunkAssembler();
    asm.pushChunk(hexToBytes('00214000e28be0c91827329cd81fe6515236cdef'));
    const recEnv = asm.pushChunk(hexToBytes('01f95ccd58260cb44034a7803af9ce1bc4'));
    const recMsg = qiyiMod.decodeQiYiTimerEnvelope(recEnv);

    asm.pushChunk(hexToBytes('00214000cdfe1ddac8d48e37aa50c32b21201adf'));
    const batEnv = asm.pushChunk(hexToBytes('015ca91b44eec93562f3e71b23736e9452'));
    const batMsg = qiyiMod.decodeQiYiTimerEnvelope(batEnv);

    const qiyiOk =
      cands[0] === 'CC:A8:00:00:2B:0F' &&
      v2Payload[5] === 36 && v2Payload[9] === 77 &&
      bytesToHex(helloChunks[0]) === '00214000b184ec1dd45d0cc825b158664e350c03' &&
      bytesToHex(helloChunks[1]) === '016a0ceffd6c1e69a5acc8efae448afc9b' &&
      bytesToHex(ackChunks[0]) === '00114000f4005cf5ac3721381acb2ab47ad7ffa0' &&
      recMsg?.events?.[0]?.type === 'RECORD' &&
      recMsg?.events?.[0]?.timeMs === 5292 &&
      batMsg?.events?.[0]?.type === 'BATTERY' &&
      batMsg?.events?.[0]?.battery === 44;

    record(27, 'BLE QiYi Smart Timer V1/V2 & Adapter (AES-128 + CRC16)', qiyiOk,
      qiyiOk ? 'Hello + Record 5.292s + Pin 44% PASS' : 'Lỗi khung QiYi Smart Timer');

    // 28. Kiểm thử kết nối GATT giả lập end-to-end cho AutoSmartTimer (GAN Halo + QiYi Adapter) & TimerEngine override
    const origBt = navigator.bluetooth;
    let e2eOk = false;
    try {
      const [{ bluetoothManager }, { TimerEngine }] = await Promise.all([
        import('../bluetooth/manager.js'),
        import('../timer/engine.js')
      ]);

      // 28a: Mock GAN Halo GATT
      let ganNotifyCb = null;
      const fakeGanChar = {
        addEventListener: (ev, cb) => { if (ev === 'characteristicvaluechanged') ganNotifyCb = cb; },
        removeEventListener: () => {},
        startNotifications: async () => {},
        stopNotifications: async () => {}
      };
      const fakeGanDevice = {
        id: 'mock-gan-1',
        name: 'GAN-STv4769',
        addEventListener: () => {},
        removeEventListener: () => {},
        gatt: {
          connected: true,
          connect: async function () {
            return {
              connected: true,
              disconnect: () => {},
              getPrimaryService: async () => ({
                getCharacteristic: async (uuid) => {
                  if (uuid.includes('fff5')) return fakeGanChar;
                  throw new Error('no fff2');
                }
              })
            };
          },
          disconnect: () => {}
        }
      };

      Object.defineProperty(navigator, 'bluetooth', {
        configurable: true,
        value: { requestDevice: async () => fakeGanDevice }
      });

      const ganEvents = [];
      const offGan = bluetoothManager.on('state', (s) => ganEvents.push(s));
      await bluetoothManager.connectAdapter('smart-timer-auto');
      const fireDv = (hx) => {
        const b = hexToBytes(hx);
        ganNotifyCb?.({ target: { value: new DataView(b.buffer) } });
      };
      fireDv('fe040106f84e');
      fireDv('fe0401011f3e');
      fireDv('fe0401035d1e');
      fireDv('fe08010400045902138a');
      fireDv('fe040107d95e');
      offGan();
      await bluetoothManager.disconnect();

      // 28b: Mock QiYi Adapter GATT (0xFD50 handshake + record + ACK)
      let qiyiNotifyCb = null;
      const qiyiWrites = [];
      const fakeQiyiWrite = {
        properties: { write: true },
        writeValueWithResponse: async (chunk) => {
          qiyiWrites.push(bytesToHex(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)));
          // Khi nhận xong chunk thứ 2 của Hello, phát lại gói ACK Hello từ đồng hồ
          if (qiyiWrites.length === 2 && qiyiNotifyCb) {
            const ack = hexToBytes('00114000edd7aba28c73b0fd20859088b0d81863');
            setTimeout(() => qiyiNotifyCb({ target: { value: new DataView(ack.buffer) } }), 5);
          }
        }
      };
      const fakeQiyiNotify = {
        addEventListener: (ev, cb) => { if (ev === 'characteristicvaluechanged') qiyiNotifyCb = cb; },
        removeEventListener: () => {},
        startNotifications: async () => {},
        stopNotifications: async () => {}
      };
      const fakeQiyiDevice = {
        id: 'mock-qiyi-1',
        name: 'QY-Adapter-2B0F',
        addEventListener: () => {},
        removeEventListener: () => {},
        gatt: {
          connected: true,
          connect: async () => ({
            connected: true,
            disconnect: () => {},
            getPrimaryService: async () => ({
              getCharacteristic: async (uuid) => (uuid.startsWith('00000001') ? fakeQiyiWrite : fakeQiyiNotify)
            })
          }),
          disconnect: () => {}
        }
      };

      Object.defineProperty(navigator, 'bluetooth', {
        configurable: true,
        value: { requestDevice: async () => fakeQiyiDevice }
      });

      const qiyiStates = [];
      const offQiyi = bluetoothManager.on('state', (s) => qiyiStates.push(s));
      await bluetoothManager.connectAdapter('smart-timer-auto');
      for (const hx of [
        '0021400096f3070b0b522f47912916f1098898ae',
        '01ab80d66005ae962098add04de3e51c77',
        '00214000e28be0c91827329cd81fe6515236cdef',
        '01f95ccd58260cb44034a7803af9ce1bc4',
        '00214000ebaa63573a48987687a0ea5f894fd5ca',
        '017a9d2a2e7f284b0a7998d7507e84f95b'
      ]) {
        const b = hexToBytes(hx);
        qiyiNotifyCb?.({ target: { value: new DataView(b.buffer) } });
      }
      offQiyi();
      await bluetoothManager.disconnect();

      // 28c: Kiểm tra TimerEngine ưu tiên thời gian phần cứng chính xác đến ms
      let shownDisplay = '';
      const eng = new TimerEngine({
        onDisplay: (txt) => { shownDisplay = txt; }
      });
      eng.setExternalPreviewState('holding');
      eng.setExternalPreviewState('ready');
      eng.startFromExternal();
      const stopped = eng.stopFromExternal(5292, 'OK');
      eng.dispose();

      const ganStops = ganEvents.filter((x) => x.state === 'STOPPED');
      const qiyiStops = qiyiStates.filter((x) => x.state === 'STOPPED');
      e2eOk =
        ganStops.length === 1 && ganStops[0].timeMs === 4601 &&
        qiyiStops.length === 1 && qiyiStops[0].timeMs === 5292 &&
        qiyiWrites.length === 3 && // 2 Hello chunks + 1 Record ACK chunk
        stopped?.time === 5292 &&
        (shownDisplay === '5.29' || shownDisplay === '5.292');
    } finally {
      if (origBt !== undefined) {
        Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: origBt });
      }
    }
    record(28, 'E2E Mock GATT Smart Timer (GAN + QiYi + Engine ms)', e2eOk,
      e2eOk ? 'GAN 4.601s + QiYi 5.292s + ACK PASS' : 'Lỗi luồng GATT / Engine Smart Timer');
  } catch (err) {
    record(26, 'BLE Smart Timer Protocol', false, err?.message || String(err));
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
