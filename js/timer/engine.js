// State machine Timer chuẩn WCA: idle -> (inspection) -> holding -> ready -> running -> stopped
import { store } from '../core/store.js';
import { formatTime } from '../core/utils.js';
import { playClick } from '../core/audio.js';
import { InspectionTimer } from './inspection.js';

const MODIFIER_KEYS = new Set([
  'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock',
  'Tab', 'ContextMenu', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
]);

function isTypingOrModalOpen() {
  const el = document.activeElement;
  const tag = (el?.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) {
    return true;
  }
  if (document.querySelector('.modal-backdrop')) {
    return true;
  }
  return false;
}

function isInteractiveTarget(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('button, a, select, input, textarea, label, [data-no-timer]'));
}

export class TimerEngine {
  constructor(opts = {}) {
    this.touchTargetEl = opts.touchTargetEl || null;
    this.eventHasInspection = opts.eventHasInspection !== false;
    this.onStateChange = opts.onStateChange || null;
    this.onDisplay = opts.onDisplay || null;
    this.onStop = opts.onStop || null;
    this.onCancel = opts.onCancel || null;
    this.onPhaseSplit = opts.onPhaseSplit || null;

    this.state = 'idle'; // 'idle' | 'inspection' | 'holding' | 'ready' | 'running' | 'stopped'
    this.runStartTime = 0;
    this.lastRenderTime = 0;
    this.rafId = null;
    this.holdTimer = null;
    this.phases = [];
    this.phaseCount = 1;
    this.inspectionPenalty = 'OK';
    this._inspecting = false;
    this._pendingInspection = false;
    this._awaitingStopKeyUp = false;
    this._stoppedAt = 0;
    this._spaceDown = false;
    this._touchActive = false;

    this.inspection = new InspectionTimer({
      onTick: (info) => {
        if (this.state === 'inspection' && this.onDisplay) {
          this.onDisplay(info.display, 'inspection', info);
        }
      },
      onTimeout: () => {
        // Giữ trạng thái hiển thị DNF nếu vẫn đang quan sát quá 17s
      }
    });

    this._bindEvents();
  }

  setEventInspection(enabled) {
    this.eventHasInspection = Boolean(enabled);
  }

  _getConfig() {
    const cfg = store.get();
    return {
      inputMode: cfg.inputMode || 'timer',
      holdThreshold: Math.max(0, Math.min(550, Number(cfg.holdThreshold ?? 300))),
      refreshHz: Math.max(30, Number(cfg.refreshHz || 120)),
      precision: cfg.precision === 3 ? 3 : 2,
      hideWhileRunning: Boolean(cfg.hideWhileRunning),
      inspection: Boolean(cfg.inspection) && this.eventHasInspection,
      multiPhaseCount: Math.max(1, Math.min(8, Number(cfg.multiPhaseCount || 1)))
    };
  }

  _setState(next) {
    if (this.state === next) return;
    this.state = next;
    if (this.onStateChange) this.onStateChange(next);
  }

  _clearHoldTimer() {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }

  _startInspection() {
    this._inspecting = true;
    this.inspectionPenalty = 'OK';
    this._setState('inspection');
    this.inspection.start();
  }

  _startHold() {
    const { holdThreshold, precision } = this._getConfig();
    this._clearHoldTimer();
    if (holdThreshold <= 0) {
      this._setState('ready');
      playClick(true);
      if (!this._inspecting && this.onDisplay) {
        this.onDisplay(formatTime(0, precision), 'ready');
      }
      return;
    }
    this._setState('holding');
    if (!this._inspecting && this.onDisplay) {
      this.onDisplay(formatTime(0, precision), 'holding');
    }
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      if (this.state === 'holding') {
        this._setState('ready');
        playClick(true);
        if (!this._inspecting && this.onDisplay) {
          this.onDisplay(formatTime(0, precision), 'ready');
        }
      }
    }, holdThreshold);
  }

  _startRunning() {
    const cfg = this._getConfig();
    this._clearHoldTimer();
    if (this._inspecting) {
      const insp = this.inspection.stop(false);
      this.inspectionPenalty = insp.penalty;
      this._inspecting = false;
    } else {
      this.inspectionPenalty = 'OK';
    }

    this.phaseCount = cfg.multiPhaseCount;
    this.phases = [];
    this.runStartTime = performance.now();
    this.lastRenderTime = 0;
    this._setState('running');
    playClick(false);
    this._loop();
  }

  _loop() {
    if (this.state !== 'running') return;
    this.rafId = requestAnimationFrame((now) => {
      if (this.state !== 'running') return;
      const cfg = this._getConfig();
      const interval = 1000 / cfg.refreshHz;
      if (!this.lastRenderTime || now - this.lastRenderTime >= interval * 0.92) {
        this.lastRenderTime = now;
        const elapsed = performance.now() - this.runStartTime;
        const text = cfg.hideWhileRunning
          ? '···'
          : formatTime(elapsed, cfg.precision);
        if (this.onDisplay) {
          this.onDisplay(text, 'running', {
            elapsedMs: elapsed,
            phaseIndex: this.phases.length + 1,
            totalPhases: this.phaseCount
          });
        }
      }
      this._loop();
    });
  }

  _handleRunTap() {
    if (this.state !== 'running') return;
    const now = performance.now();
    const elapsed = Math.max(1, Math.round(now - this.runStartTime));
    const cfg = this._getConfig();

    if (this.phases.length + 1 < this.phaseCount) {
      this.phases.push(elapsed);
      playClick(false);
      if (this.onPhaseSplit) {
        this.onPhaseSplit({
          splitMs: elapsed,
          phaseIndex: this.phases.length,
          totalPhases: this.phaseCount,
          phases: [...this.phases]
        });
      }
      return;
    }

    if (this.phaseCount > 1) {
      this.phases.push(elapsed);
    }

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this._awaitingStopKeyUp = true;
    this._stoppedAt = now;
    this._setState('stopped');
    playClick(true);

    const pen = this.inspectionPenalty;
    const displayText = pen === 'DNF'
      ? 'DNF'
      : formatTime(elapsed + (pen === '+2' ? 2000 : 0), cfg.precision) + (pen === '+2' ? '+' : '');

    if (this.onDisplay) this.onDisplay(displayText, 'stopped');
    if (this.onStop) {
      this.onStop({
        time: elapsed,
        penalty: pen,
        phases: [...this.phases]
      });
    }
  }

  cancel() {
    this._clearHoldTimer();
    this._pendingInspection = false;
    this._spaceDown = false;
    this._touchActive = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this._inspecting) {
      this.inspection.stop(false);
      this._inspecting = false;
    }
    this.inspectionPenalty = 'OK';
    this.phases = [];
    const { precision } = this._getConfig();
    this._setState('idle');
    if (this.onDisplay) this.onDisplay(formatTime(0, precision), 'idle');
    if (this.onCancel) this.onCancel();
  }

  resetToIdle() {
    this.cancel();
  }

  startInspectionExternal() {
    const cfg = this._getConfig();
    if (!cfg.inspection) return false;
    if (this.state === 'idle' || this.state === 'stopped') {
      this._startInspection();
      return true;
    }
    return false;
  }

  setExternalPreviewState(visualState) {
    if (this.state === 'running') return;
    const { precision } = this._getConfig();

    if (visualState === 'holding') {
      this._clearHoldTimer();
      this._setState('holding');
      if (!this._inspecting && this.onDisplay) {
        this.onDisplay(formatTime(0, precision), 'holding');
      }
    } else if (visualState === 'ready') {
      this._clearHoldTimer();
      const changed = this.state !== 'ready';
      this._setState('ready');
      if (changed) playClick(true);
      if (!this._inspecting && this.onDisplay) {
        this.onDisplay(formatTime(0, precision), 'ready');
      }
    } else if (visualState === 'idle') {
      if (this.state === 'holding' || this.state === 'ready') {
        this._clearHoldTimer();
        if (this._inspecting) {
          this._setState('inspection');
        } else {
          this._setState('idle');
          if (this.onDisplay) this.onDisplay(formatTime(0, precision), 'idle');
        }
      }
    }
  }

  startFromExternal() {
    if (this.state === 'running') return;
    this._startRunning();
  }

  stopFromExternal(overrideTimeMs = null, externalPenalty = null) {
    const wasRunning = this.state === 'running';
    if (!wasRunning && !(Number.isFinite(overrideTimeMs) && overrideTimeMs > 0)) {
      return null;
    }
    const now = performance.now();
    const browserElapsed = wasRunning
      ? Math.max(1, Math.round(now - this.runStartTime))
      : Math.round(overrideTimeMs);
    const finalTime = Number.isFinite(overrideTimeMs) && overrideTimeMs > 0
      ? Math.round(overrideTimeMs)
      : browserElapsed;

    const cfg = this._getConfig();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this._inspecting) {
      const insp = this.inspection.stop(false);
      this.inspectionPenalty = insp.penalty;
      this._inspecting = false;
    }

    this._awaitingStopKeyUp = false;
    this._stoppedAt = now;
    this._setState('stopped');
    playClick(true);

    let pen = this.inspectionPenalty || 'OK';
    if (externalPenalty === 'DNF' || pen === 'DNF') pen = 'DNF';
    else if (externalPenalty === '+2' || pen === '+2') pen = '+2';

    const displayText = pen === 'DNF'
      ? 'DNF'
      : formatTime(finalTime + (pen === '+2' ? 2000 : 0), cfg.precision) + (pen === '+2' ? '+' : '');
    if (this.onDisplay) this.onDisplay(displayText, 'stopped');
    return {
      time: finalTime,
      penalty: pen,
      phases: [...this.phases]
    };
  }

  _onPressStart() {
    const cfg = this._getConfig();
    if (cfg.inputMode === 'smart-timer') {
      if (cfg.inspection && (this.state === 'idle' || this.state === 'stopped')) {
        this._pendingInspection = true;
      }
      return;
    }
    if (cfg.inputMode !== 'timer') return;

    if (this.state === 'idle' || this.state === 'stopped') {
      if (this.state === 'stopped' && performance.now() - this._stoppedAt < 180) return;
      if (cfg.inspection) {
        this._pendingInspection = true;
      } else {
        this._startHold();
      }
    } else if (this.state === 'inspection') {
      this._startHold();
    }
  }

  _onPressRelease() {
    const cfg = this._getConfig();
    if (cfg.inputMode === 'smart-timer') {
      if (this._pendingInspection) {
        this._pendingInspection = false;
        if (this.state === 'idle' || this.state === 'stopped') {
          this._startInspection();
        }
      }
      return;
    }
    if (cfg.inputMode !== 'timer') return;

    if (this._pendingInspection) {
      this._pendingInspection = false;
      if (this.state === 'idle' || this.state === 'stopped') {
        this._startInspection();
      }
      return;
    }

    if (this.state === 'holding') {
      this._clearHoldTimer();
      if (this._inspecting) {
        this._setState('inspection');
      } else {
        const { precision } = cfg;
        this._setState('idle');
        if (this.onDisplay) this.onDisplay(formatTime(0, precision), 'idle');
      }
      return;
    }

    if (this.state === 'ready') {
      this._startRunning();
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (isTypingOrModalOpen()) return;

      if (e.key === 'Escape') {
        if (this.state !== 'idle') {
          e.preventDefault();
          this.cancel();
        }
        return;
      }

      const cfg = this._getConfig();

      if (this.state === 'running') {
        // Khi đang bấm giờ bằng Smart Timer / Smart Cube phần cứng, không cho phím bấm vô tình làm dừng lượt giải
        if (cfg.inputMode === 'smart-timer' || cfg.inputMode === 'smart-cube') return;
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || MODIFIER_KEYS.has(e.key)) return;
        e.preventDefault();
        this._handleRunTap();
        return;
      }

      if (cfg.inputMode !== 'timer' && cfg.inputMode !== 'smart-timer') return;

      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (cfg.inputMode === 'smart-timer' && !cfg.inspection) return;
        e.preventDefault();
        if (e.repeat || this._spaceDown || this._awaitingStopKeyUp) return;
        this._spaceDown = true;
        this._onPressStart();
      }
    };

    this._onKeyUp = (e) => {
      if (this._awaitingStopKeyUp) {
        this._awaitingStopKeyUp = false;
        this._spaceDown = false;
        return;
      }
      if (e.code === 'Space') {
        if (!this._spaceDown) return;
        this._spaceDown = false;
        if (!isTypingOrModalOpen()) {
          e.preventDefault();
          this._onPressRelease();
        }
      }
    };

    this._onBlur = () => {
      this._spaceDown = false;
      this._touchActive = false;
      this._awaitingStopKeyUp = false;
      const cfg = this._getConfig();
      if (cfg.inputMode === 'timer' && (this.state === 'holding' || this.state === 'ready')) {
        this._clearHoldTimer();
        this._setState(this._inspecting ? 'inspection' : 'idle');
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    if (this.touchTargetEl) {
      this._onTouchStart = (e) => {
        if (isTypingOrModalOpen() || isInteractiveTarget(e.target)) return;
        const cfg = this._getConfig();
        if (this.state === 'running') {
          if (cfg.inputMode === 'smart-timer' || cfg.inputMode === 'smart-cube') return;
          e.preventDefault();
          this._handleRunTap();
          return;
        }
        if (cfg.inputMode === 'smart-timer') {
          if (!cfg.inspection) return;
          e.preventDefault();
          this._touchActive = true;
          this._onPressStart();
          return;
        }
        if (cfg.inputMode !== 'timer') return;
        e.preventDefault();
        this._touchActive = true;
        this._onPressStart();
      };

      this._onTouchEnd = (e) => {
        if (this._awaitingStopKeyUp) {
          this._awaitingStopKeyUp = false;
          this._touchActive = false;
          return;
        }
        if (!this._touchActive) return;
        this._touchActive = false;
        e.preventDefault();
        this._onPressRelease();
      };

      this.touchTargetEl.addEventListener('touchstart', this._onTouchStart, { passive: false });
      this.touchTargetEl.addEventListener('touchend', this._onTouchEnd, { passive: false });
      this.touchTargetEl.addEventListener('touchcancel', this._onTouchEnd, { passive: false });
    }
  }

  dispose() {
    this._clearHoldTimer();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inspection.dispose();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    if (this.touchTargetEl) {
      this.touchTargetEl.removeEventListener('touchstart', this._onTouchStart);
      this.touchTargetEl.removeEventListener('touchend', this._onTouchEnd);
      this.touchTargetEl.removeEventListener('touchcancel', this._onTouchEnd);
    }
  }
}
