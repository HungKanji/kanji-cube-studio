// Xuất / Nhập dữ liệu App JSON, CSV và csTimer JSON
import { db } from '../core/db.js';
import { store } from '../core/store.js';
import { uid, formatSolveTime } from '../core/utils.js';

const CSTIMER_EVENT_MAP = {
  '333': '333',
  '333ni': '333bf',
  '333oh': '333oh',
  '333fm': '333fm',
  '333ft': '333',
  '333mbf': '333mbf',
  'r3ni': '333mbf',
  '222so': '222',
  '222': '222',
  '444wca': '444',
  '444': '444',
  '444bld': '444bf',
  '555wca': '555',
  '555': '555',
  '555bld': '555bf',
  '666wca': '666',
  '666': '666',
  '777wca': '777',
  '777': '777',
  'pyrso': 'pyram',
  'pyram': 'pyram',
  'skbso': 'skewb',
  'skewb': 'skewb',
  'mgmp': 'minx',
  'minx': 'minx',
  'clkwca': 'clock',
  'clock': 'clock',
  'sqrs': 'sq1',
  'sq1': 'sq1'
};

function mapCsTimerEvent(scrType) {
  if (!scrType) return '333';
  const k = String(scrType).toLowerCase();
  return CSTIMER_EVENT_MAP[k] || '333';
}

function mapCsTimerPenalty(pen) {
  if (pen === -1) return 'DNF';
  if (pen === 2000) return '+2';
  return 'OK';
}

/**
 * Xuất toàn bộ dữ liệu ứng dụng (state + sessions + solves + matchHistory) ra chuỗi JSON.
 */
export async function exportAppJSON() {
  const [sessions, solves, matchHistory] = await Promise.all([
    db.getAll('sessions'),
    db.getAll('solves'),
    db.getKV('matchHistory', [])
  ]);
  const payload = {
    app: 'KanjiCubeStudio',
    version: 1,
    exportedAt: Date.now(),
    state: store.get(),
    sessions,
    solves,
    matchHistory
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Nhập dữ liệu JSON của ứng dụng vào IndexedDB & store.
 * @param {string} jsonStr
 */
export async function importAppJSON(jsonStr) {
  const data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
  if (!data || typeof data !== 'object') {
    throw new Error('File JSON không hợp lệ');
  }
  const sessions = Array.isArray(data.sessions) ? data.sessions : [];
  const solves = Array.isArray(data.solves) ? data.solves : [];
  if (!sessions.length && !solves.length && !data.state) {
    throw new Error('Không tìm thấy dữ liệu phiên hoặc lượt giải trong file JSON');
  }

  if (sessions.length) await db.bulkPut('sessions', sessions);
  if (solves.length) await db.bulkPut('solves', solves);
  if (Array.isArray(data.matchHistory)) {
    await db.setKV('matchHistory', data.matchHistory);
  }
  if (data.state && typeof data.state === 'object') {
    store.replace(data.state);
  }
  return {
    sessionsCount: sessions.length,
    solvesCount: solves.length
  };
}

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Xuất danh sách lượt giải ra chuỗi CSV (có BOM UTF-8 để mở chuẩn trong Excel).
 */
export function exportCSV(solves, precision = 2) {
  const list = Array.isArray(solves) ? solves : [];
  const header = ['STT', 'Nội dung', 'Thời gian (ms)', 'Hiển thị', 'Penalty', 'Scramble', 'Ghi chú', 'Thời điểm'];
  const lines = [header.map(csvCell).join(',')];

  list.forEach((s, idx) => {
    const dt = s.createdAt ? new Date(s.createdAt).toISOString() : '';
    lines.push([
      idx + 1,
      s.event || '333',
      s.time ?? 0,
      formatSolveTime(s, precision),
      s.penalty || 'OK',
      s.scramble || '',
      s.comment || '',
      dt
    ].map(csvCell).join(','));
  });

  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Phân tích file xuất từ csTimer JSON thành { solves, sessions }.
 * Hỗ trợ cấu trúc: sessionN: [[[pen, time], scramble, comment, date], ...] & properties.sessionData.
 */
export function parseCsTimerExport(jsonStr) {
  const raw = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dữ liệu csTimer JSON không hợp lệ');
  }

  let sessionData = {};
  const rawMeta = raw.properties?.sessionData;
  if (typeof rawMeta === 'string') {
    try {
      sessionData = JSON.parse(rawMeta) || {};
    } catch {
      sessionData = {};
    }
  } else if (rawMeta && typeof rawMeta === 'object') {
    sessionData = rawMeta;
  }

  const sessions = [];
  const solves = [];
  const baseTs = Date.now();

  const sessionKeys = Object.keys(raw)
    .filter((k) => /^session\d+$/.test(k))
    .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)));

  for (const key of sessionKeys) {
    const arr = raw[key];
    if (!Array.isArray(arr) || arr.length === 0) continue;

    const numKey = key.slice(7);
    const meta = sessionData[numKey] || sessionData[Number(numKey)] || {};
    const event = mapCsTimerEvent(meta?.opt?.scrType);
    const sessionId = uid('cs_ses');
    const sessionName = meta?.name ? String(meta.name) : `csTimer #${numKey}`;

    sessions.push({
      id: sessionId,
      name: sessionName,
      event,
      createdAt: baseTs
    });

    arr.forEach((row, idx) => {
      if (!Array.isArray(row) || !Array.isArray(row[0])) return;
      const penCode = Number(row[0][0] ?? 0);
      const timeMs = Number(row[0][1] ?? 0);
      const scramble = typeof row[1] === 'string' ? row[1] : '';
      const comment = typeof row[2] === 'string' ? row[2] : '';
      const rawDate = Number(row[3]);
      let createdAt = baseTs + idx;
      if (Number.isFinite(rawDate) && rawDate > 0) {
        createdAt = rawDate < 1e12 ? rawDate * 1000 : rawDate;
      }

      solves.push({
        id: uid('cs_slv'),
        sessionId,
        event,
        time: Math.max(0, Math.round(timeMs)),
        penalty: mapCsTimerPenalty(penCode),
        scramble,
        comment,
        createdAt
      });
    });
  }

  return { solves, sessions };
}

/**
 * Nhập file csTimer JSON trực tiếp vào IndexedDB.
 */
export async function importCsTimerToDB(jsonStr) {
  const { solves, sessions } = parseCsTimerExport(jsonStr);
  if (!sessions.length && !solves.length) {
    throw new Error('Không tìm thấy lượt giải nào trong file csTimer');
  }
  if (sessions.length) await db.bulkPut('sessions', sessions);
  if (solves.length) await db.bulkPut('solves', solves);
  return {
    sessionsCount: sessions.length,
    solvesCount: solves.length,
    sessions,
    solves
  };
}
