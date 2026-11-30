import { store } from '../core/store.js';

/**
 * Cấu hình Firebase mặc định (để trống = chạy chế độ Offline / chưa kết nối Cloud).
 * Bạn có thể dán trực tiếp object firebaseConfig tại đây hoặc dán JSON trong trang Cài đặt (#/settings).
 * Mẫu:
 * {
 *   apiKey: "...",
 *   authDomain: "your-app.firebaseapp.com",
 *   projectId: "your-app",
 *   storageBucket: "your-app.firebasestorage.app",
 *   messagingSenderId: "...",
 *   appId: "..."
 * }
 */
export const DEFAULT_FIREBASE_CONFIG = null;

export function normalizeFirebaseConfig(raw) {
  if (!raw) return null;
  let obj = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const required = ['apiKey', 'projectId', 'appId'];
  for (const key of required) {
    if (typeof obj[key] !== 'string' || !obj[key].trim()) return null;
  }
  return {
    apiKey: obj.apiKey.trim(),
    authDomain: String(obj.authDomain || `${obj.projectId.trim()}.firebaseapp.com`).trim(),
    projectId: obj.projectId.trim(),
    storageBucket: String(obj.storageBucket || '').trim(),
    messagingSenderId: String(obj.messagingSenderId || '').trim(),
    appId: obj.appId.trim(),
    ...(obj.measurementId ? { measurementId: String(obj.measurementId).trim() } : {})
  };
}

export function getFirebaseConfig() {
  const st = store.get();
  return normalizeFirebaseConfig(st?.firebaseConfig) || normalizeFirebaseConfig(DEFAULT_FIREBASE_CONFIG);
}

export function hasFirebaseConfig() {
  return Boolean(getFirebaseConfig());
}
