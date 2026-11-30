// Bộ đếm quan sát WCA 15 giây (cảnh báo 8s, 12s, +2 từ 15-17s, DNF > 17s)
import { store } from '../core/store.js';
import { beep, speak } from '../core/audio.js';

export class InspectionTimer {
  constructor(opts = {}) {
    this.onTick = opts.onTick || null;
    this.onTimeout = opts.onTimeout || null;
    this.running = false;
    this.startTime = 0;
    this._timerId = null;
    this._alert8 = false;
    this._alert12 = false;
    this._alertDnf = false;
  }

  start() {
    this.stop(true);
    this.running = true;
    this.startTime = performance.now();
    this._alert8 = false;
    this._alert12 = false;
    this._alertDnf = false;
    this._tick();
    this._timerId = setInterval(() => this._tick(), 50);
  }

  getElapsedMs() {
    if (!this.running) return 0;
    return performance.now() - this.startTime;
  }

  getPenalty(elapsed = this.getElapsedMs()) {
    if (elapsed > 17000) return 'DNF';
    if (elapsed > 15000) return '+2';
    return 'OK';
  }

  _tick() {
    if (!this.running) return;
    const elapsed = performance.now() - this.startTime;
    const cfg = store.get();
    const isEn = cfg.lang === 'en';

    if (elapsed >= 8000 && !this._alert8) {
      this._alert8 = true;
      beep(880, 0.12, 0.2);
      if (cfg.inspectionVoice) speak(isEn ? '8 seconds' : '8 giây');
    }
    if (elapsed >= 12000 && !this._alert12) {
      this._alert12 = true;
      beep(1180, 0.16, 0.24);
      if (cfg.inspectionVoice) speak(isEn ? '12 seconds' : '12 giây');
    }

    const penalty = this.getPenalty(elapsed);
    let display;
    if (elapsed < 15000) {
      display = String(Math.max(1, Math.ceil((15000 - elapsed) / 1000)));
    } else if (elapsed <= 17000) {
      display = '+2';
    } else {
      display = 'DNF';
    }

    if (this.onTick) {
      this.onTick({
        elapsedMs: elapsed,
        remainingSec: Math.max(0, Math.ceil((15000 - elapsed) / 1000)),
        display,
        penalty
      });
    }

    if (elapsed > 17000 && !this._alertDnf) {
      this._alertDnf = true;
      beep(420, 0.25, 0.25, 'sawtooth');
      if (this.onTimeout) this.onTimeout({ elapsedMs: elapsed, penalty: 'DNF' });
    }
  }

  stop(silent = false) {
    const elapsedMs = this.running ? performance.now() - this.startTime : 0;
    const penalty = this.running ? this.getPenalty(elapsedMs) : 'OK';
    this.running = false;
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    if (!silent && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Bỏ qua
      }
    }
    return { elapsedMs, penalty };
  }

  dispose() {
    this.stop(false);
  }
}
