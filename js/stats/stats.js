// Tính toán thống kê chuẩn WCA (ao5, ao12, ao25, ao50, ao100, ao1000, mo3, PB timeline)
import { effectiveTime } from '../core/utils.js';

function getTrimCount(n) {
  if (n < 5) return 0;
  if (n < 25) return 1;
  return Math.ceil(n * 0.05);
}

/**
 * Tính WCA AoN cho đúng một cửa sổ có độ dài n.
 * @param {Array} slice
 * @returns {number|null}
 */
export function calcWindowAoN(slice) {
  const n = slice.length;
  if (n === 0) return null;
  const times = slice.map(effectiveTime);
  if (n < 5) {
    // Trung bình không cắt tỉa (dùng cho mo3)
    let sum = 0;
    for (const t of times) {
      if (t === Infinity) return Infinity;
      sum += t;
    }
    return sum / n;
  }

  const trim = getTrimCount(n);
  let dnfCount = 0;
  for (const t of times) {
    if (t === Infinity) dnfCount++;
  }
  if (dnfCount > trim) return Infinity;

  const sorted = times.slice().sort((a, b) => a - b);
  let sum = 0;
  const kept = n - 2 * trim;
  for (let i = trim; i < n - trim; i++) {
    sum += sorted[i];
  }
  return sum / kept;
}

/**
 * Tính chuỗi rolling average (mo3 hoặc aoN) theo thứ tự thời gian của mảng solves.
 * Phần tử tại i là null nếu i < n - 1.
 * @param {Array} solves
 * @param {number} n
 * @returns {Array<number|null>}
 */
export function rollingAverages(solves, n) {
  const list = Array.isArray(solves) ? solves : [];
  const out = new Array(list.length).fill(null);
  if (n <= 0 || list.length < n) return out;
  for (let i = n - 1; i < list.length; i++) {
    out[i] = calcWindowAoN(list.slice(i - n + 1, i + 1));
  }
  return out;
}

function bestRollingValue(arr, requiredLen, totalLen) {
  if (totalLen < requiredLen) return null;
  let best = Infinity;
  for (const v of arr) {
    if (v !== null && v < best) best = v;
  }
  return best;
}

function lastRollingValue(arr) {
  return arr.length ? arr[arr.length - 1] : null;
}

/**
 * Tính toàn bộ thống kê WCA cho danh sách lượt giải (sắp xếp theo thứ tự thời gian).
 * @param {Array} solves
 */
export function computeStats(solves) {
  const list = Array.isArray(solves) ? solves : [];
  const count = list.length;

  const okTimes = [];
  let best = count > 0 ? Infinity : null;
  let worst = count > 0 ? -Infinity : null;
  const pbTimeline = [];
  let runningBest = Infinity;

  for (let i = 0; i < count; i++) {
    const s = list[i];
    const t = effectiveTime(s);
    if (t === Infinity) {
      worst = Infinity;
    } else {
      okTimes.push(t);
      if (t < best) best = t;
      if (worst !== Infinity && t > worst) worst = t;
      if (t < runningBest) {
        runningBest = t;
        pbTimeline.push({
          index: i,
          solveId: s.id ?? null,
          time: t,
          createdAt: s.createdAt ?? null
        });
      }
    }
  }

  const okCount = okTimes.length;
  const successRate = count > 0 ? (okCount / count) * 100 : 0;

  let mean = null;
  let median = null;
  let stdDev = null;
  if (count > 0) {
    const allSorted = list.map(effectiveTime).sort((a, b) => a - b);
    const mid = Math.floor(count / 2);
    if (count % 2 === 1) {
      median = allSorted[mid];
    } else {
      const a = allSorted[mid - 1];
      const b = allSorted[mid];
      median = (a === Infinity || b === Infinity) ? Infinity : (a + b) / 2;
    }

    if (okCount === 0) {
      mean = Infinity;
      stdDev = null;
    } else {
      const sum = okTimes.reduce((acc, v) => acc + v, 0);
      mean = sum / okCount;
      if (okCount >= 2) {
        let sq = 0;
        for (const v of okTimes) {
          const d = v - mean;
          sq += d * d;
        }
        stdDev = Math.sqrt(sq / okCount);
      } else {
        stdDev = 0;
      }
    }
  }

  const rMo3 = rollingAverages(list, 3);
  const rAo5 = rollingAverages(list, 5);
  const rAo12 = rollingAverages(list, 12);
  const rAo25 = rollingAverages(list, 25);
  const rAo50 = rollingAverages(list, 50);
  const rAo100 = rollingAverages(list, 100);
  const rAo1000 = rollingAverages(list, 1000);

  return {
    count,
    okCount,
    successRate,
    best,
    worst,
    mean,
    median,
    stdDev,
    mo3: lastRollingValue(rMo3),
    ao5: lastRollingValue(rAo5),
    ao12: lastRollingValue(rAo12),
    ao25: lastRollingValue(rAo25),
    ao50: lastRollingValue(rAo50),
    ao100: lastRollingValue(rAo100),
    ao1000: lastRollingValue(rAo1000),
    bestMo3: bestRollingValue(rMo3, 3, count),
    bestAo5: bestRollingValue(rAo5, 5, count),
    bestAo12: bestRollingValue(rAo12, 12, count),
    pbTimeline
  };
}
