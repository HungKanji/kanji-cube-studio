import { store } from './store.js';

let audioCtx = null;

function ensureCtx() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function beep(freq = 880, duration = 0.08, volume = 0.16, type = 'sine') {
  if (!store.get().soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playClick(accent = false) {
  beep(accent ? 1050 : 680, 0.04, accent ? 0.18 : 0.1, 'triangle');
}

export function speak(text) {
  if (!store.get().soundEnabled || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const lang = store.get().lang === 'en' ? 'en-US' : 'vi-VN';
    u.lang = lang;
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch {
    // Bỏ qua nếu trình duyệt chặn TTS
  }
}

// Trình phát nhạc nền luyện tập
let bgAudio = null;
let bgObjectUrl = null;

export function setBgMusicUrl(url, volume = 0.35, autoplay = true) {
  stopBgMusic();
  if (!url) return;
  bgAudio = new Audio(url);
  bgAudio.loop = true;
  bgAudio.volume = volume;
  if (autoplay) bgAudio.play().catch(() => {});
}

export function setBgMusicBlob(blob, volume = 0.35, autoplay = true) {
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  bgObjectUrl = URL.createObjectURL(blob);
  setBgMusicUrl(bgObjectUrl, volume, autoplay);
}

export function setBgMusicVolume(v) {
  if (bgAudio) bgAudio.volume = v;
}

export function toggleBgMusic(play) {
  if (!bgAudio) return false;
  if (play) bgAudio.play().catch(() => {});
  else bgAudio.pause();
  return !bgAudio.paused;
}

export function stopBgMusic() {
  if (bgAudio) {
    bgAudio.pause();
    bgAudio = null;
  }
}

export function isBgMusicPlaying() {
  return Boolean(bgAudio && !bgAudio.paused);
}
