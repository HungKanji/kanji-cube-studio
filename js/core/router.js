// Hash router (#/home, #/timer, #/room/:id, #/profile/:uid, #/join/:code...)
import { bus } from './bus.js';

const routes = [];
let currentMount = null;
let containerEl = null;

export function registerRoute(pattern, loader) {
  // pattern ví dụ '/home', '/room/:id'
  const keys = [];
  const regexStr = '^' + pattern.replace(/:([^/]+)/g, (_, k) => {
    keys.push(k);
    return '([^/]+)';
  }) + '$';
  routes.push({ pattern, regex: new RegExp(regexStr), keys, loader });
}

export function navigate(hashPath) {
  const normalized = hashPath.startsWith('#') ? hashPath : '#' + hashPath;
  if (window.location.hash === normalized) {
    handleRouteChange();
  } else {
    window.location.hash = normalized;
  }
}

export function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/home';
  const [pathPart, queryPart] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : '/' + pathPart;
  const query = Object.fromEntries(new URLSearchParams(queryPart || ''));
  return { path, query };
}

async function handleRouteChange() {
  if (!containerEl) return;
  const { path, query } = parseHash();

  let matched = null;
  let params = {};
  for (const r of routes) {
    const m = r.regex.exec(path);
    if (m) {
      matched = r;
      r.keys.forEach((k, idx) => { params[k] = decodeURIComponent(m[idx + 1]); });
      break;
    }
  }
  if (!matched) {
    matched = routes.find((r) => r.pattern === '/home') || routes[0];
  }
  if (!matched) return;

  if (currentMount && typeof currentMount.unmount === 'function') {
    try {
      currentMount.unmount();
    } catch (e) {
      console.error('[Router] unmount error:', e);
    }
  }
  currentMount = null;
  containerEl.innerHTML = '';

  try {
    const mod = await matched.loader();
    const page = mod.default || mod;
    currentMount = page;
    await page.mount(containerEl, { ...params, query, path });
    bus.emit('route:changed', { path, params, query });
  } catch (err) {
    console.error('[Router] load error:', err);
    containerEl.innerHTML = `<div class="card"><h2>Lỗi tải trang</h2><pre>${err.message}</pre></div>`;
  }
}

export function initRouter(el) {
  containerEl = el;
  window.addEventListener('hashchange', handleRouteChange);
  handleRouteChange();
}
