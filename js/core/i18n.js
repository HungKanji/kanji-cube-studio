import vi from './locales/vi.js';
import en from './locales/en.js';
import { store } from './store.js';

const DICTS = { vi, en };

export function t(key, fallback) {
  const lang = store.get().lang || 'vi';
  const dict = DICTS[lang] || vi;
  const parts = key.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
    else {
      cur = null;
      break;
    }
  }
  if (typeof cur === 'string') return cur;

  // Fallback sang tiếng Việt
  let fb = vi;
  for (const p of parts) {
    if (fb && typeof fb === 'object' && p in fb) fb = fb[p];
    else {
      fb = null;
      break;
    }
  }
  return typeof fb === 'string' ? fb : (fallback ?? key);
}
