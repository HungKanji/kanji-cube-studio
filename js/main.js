import { registerRoute, initRouter } from './core/router.js';
import { store } from './core/store.js';
import { t } from './core/i18n.js';
import { bus } from './core/bus.js';
import { PRESET_GRADIENTS, PRESET_WALLPAPERS, getMediaBlob } from './core/media.js';
import { toggleBgMusic, setBgMusicBlob, isBgMusicPlaying } from './core/audio.js';
import { initGamifyHooks } from './gamify/achievements.js';
import { initMissionHooks } from './gamify/missions.js';
import { startTour } from './core/tour.js';
import { toast } from './core/ui.js';

// Đăng ký toàn bộ routes
registerRoute('/home', () => import('./pages/home.js'));
registerRoute('/timer', () => import('./pages/timer.js'));
registerRoute('/stats', () => import('./pages/stats.js'));
registerRoute('/algs', () => import('./pages/algs.js'));
registerRoute('/trainers', () => import('./pages/trainers.js'));
registerRoute('/studio', () => import('./pages/studio3d.js'));
registerRoute('/solver', () => import('./pages/solver.js'));
registerRoute('/cross', () => import('./pages/crosslab.js'));
registerRoute('/puzzles', () => import('./pages/puzzles.js'));
registerRoute('/pyraminx', () => import('./pages/pyraminx.js'));
registerRoute('/course', () => import('./pages/course.js'));
registerRoute('/engine', () => import('./pages/engine.js'));
registerRoute('/bot', () => import('./pages/bot.js'));
registerRoute('/arena', () => import('./pages/arena.js'));
registerRoute('/room/:id', () => import('./pages/room.js'));
registerRoute('/rank', () => import('./pages/rank.js'));
registerRoute('/friends', () => import('./pages/friends.js'));
registerRoute('/profile', () => import('./pages/profile.js'));
registerRoute('/profile/:uid', () => import('./pages/profile.js'));
registerRoute('/settings', () => import('./pages/settings.js'));
registerRoute('/feedback', () => import('./pages/feedback.js'));
registerRoute('/coach', () => import('./pages/coach.js'));
registerRoute('/learn', () => import('./pages/learn.js'));
registerRoute('/invite', () => import('./pages/invite.js'));
registerRoute('/join/:code', () => import('./pages/invite.js'));
registerRoute('/selftest', () => import('./pages/selftest.js'));
registerRoute('/about', () => import('./pages/about.js'));

const TOP_LINKS = [
  { path: '/home', label: 'Sảnh chính', key: 'nav.home' },
  { path: '/timer', label: 'Bấm giờ', key: 'nav.timer' },
  { path: '/algs', label: 'Công thức', key: 'nav.algs' },
  { path: '/trainers', label: 'Luyện tập', key: 'nav.trainers' },
  { path: '/cross', label: 'Cross Lab' },
  { path: '/puzzles', label: '2×2–5×5' },
  { path: '/pyraminx', label: 'Pyraminx' },
  { path: '/studio', label: 'Rubik 3D', key: 'nav.studio' },
  { path: '/solver', label: 'Giải Cube', key: 'nav.solver' },
  { path: '/bot', label: 'Bot 3D', key: 'nav.bot' },
  { path: '/arena', label: 'Đạo trường', key: 'nav.arena' }
];

const DOCK_LINKS = [
  { path: '/home', icon: '🏠', label: 'Sảnh', key: 'nav.home' },
  { path: '/timer', icon: '⏱', label: 'Timer', key: 'nav.timer' },
  { path: '/algs', icon: '📘', label: 'Công thức', key: 'nav.algs' },
  { path: '/cross', icon: '➕', label: 'Cross Lab' },
  { path: '/stats', icon: '📊', label: 'Thống kê', key: 'nav.stats' },
  { path: '/rank', icon: '⛩', label: 'Đẳng cấp', key: 'nav.rank' },
  { path: '/course', icon: '🧭', label: 'Khoá học' },
  { path: '/coach', icon: '🤖', label: 'Coach AI', key: 'nav.coach' },
  { path: '/feedback', icon: '💬', label: 'Góp ý', key: 'nav.feedback' }
];

function renderNav(activePath = '/home') {
  const topNav = document.getElementById('topbarNav');
  const dock = document.getElementById('bottomDock');
  const lang = store.get().lang || 'vi';
  const textOf = (l) => (lang === 'en' && l.key ? t(l.key) : l.label);

  if (topNav) {
    topNav.innerHTML = TOP_LINKS.map((l) =>
      `<a class="nav-pill ${activePath === l.path ? 'active' : ''}" href="#${l.path}">${textOf(l)}</a>`
    ).join('');
  }
  if (dock) {
    dock.innerHTML = DOCK_LINKS.map((l) =>
      `<a class="dock-btn ${activePath === l.path ? 'active' : ''}" href="#${l.path}"><span>${l.icon}</span><span>${textOf(l)}</span></a>`
    ).join('');
  }
}

let customBgObjUrl = null;
const sysLightQuery = window.matchMedia?.('(prefers-color-scheme: light)');

function renderTetPetals(enabled) {
  const host = document.getElementById('tetOverlay');
  if (!host) return;
  if (!enabled) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }
  host.classList.remove('hidden');
  if (!host.children.length) {
    const items = [];
    for (let i = 0; i < 18; i++) {
      const left = (i * 5.7) % 100;
      const dur = 7 + (i % 6) * 1.4;
      const delay = -(i * 0.9);
      const glyph = i % 2 === 0 ? '🌼' : '🌸';
      items.push(`<span class="tet-petal" style="left:${left}%;animation-duration:${dur}s;animation-delay:${delay}s;">${glyph}</span>`);
    }
    host.innerHTML = items.join('');
  }
}

async function applyAppearance(st) {
  const mode = st.themeMode || 'dark';
  const isLight = mode === 'light' || (mode === 'system' && sysLightQuery?.matches);
  const isTet = mode === 'tet';

  document.body.classList.toggle('theme-light', isLight);
  document.body.classList.toggle('theme-tet', isTet);

  const tetBtn = document.getElementById('tetToggleBtn');
  if (tetBtn) tetBtn.classList.toggle('hidden', !isTet);
  renderTetPetals(isTet && st.tetEffects !== false);

  const root = document.documentElement.style;
  root.setProperty('--accent', isTet ? '#ffd500' : (st.accentColor || '#00e5a3'));
  root.setProperty('--glass-blur', `${st.glassBlur ?? 14}px`);
  root.setProperty('--timer-scale', String((st.timerSize || 100) / 100));
  const fontMap = {
    dseg7: "'DSEG7', var(--mono)",
    mono: 'var(--mono)',
    sans: 'var(--sans)'
  };
  root.setProperty('--timer-font', fontMap[st.timerFont] || fontMap.dseg7);

  const bgLayer = document.getElementById('bgLayer');
  const bgVideo = document.getElementById('bgVideo');
  if (!bgLayer || !bgVideo) return;

  if (customBgObjUrl) {
    URL.revokeObjectURL(customBgObjUrl);
    customBgObjUrl = null;
  }

  bgVideo.classList.add('hidden');
  bgVideo.removeAttribute('src');

  if (isTet) {
    bgLayer.style.background = '';
    return;
  }

  if (st.wallpaperType === 'preset') {
    const wp = PRESET_WALLPAPERS.find((w) => w.id === st.wallpaperValue) || PRESET_WALLPAPERS[0];
    bgLayer.style.background = `url('${wp.path}') center/cover no-repeat`;
  } else if (st.wallpaperType === 'url' && st.wallpaperValue) {
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(st.wallpaperValue)) {
      bgVideo.src = st.wallpaperValue;
      bgVideo.classList.remove('hidden');
    } else {
      bgLayer.style.background = `url('${st.wallpaperValue}') center/cover no-repeat`;
    }
  } else if (st.wallpaperType === 'custom-image') {
    const blob = await getMediaBlob('wallpaper');
    if (blob) {
      customBgObjUrl = URL.createObjectURL(blob);
      bgLayer.style.background = `url('${customBgObjUrl}') center/cover no-repeat`;
    }
  } else if (st.wallpaperType === 'custom-video') {
    const blob = await getMediaBlob('wallpaper-video');
    if (blob) {
      customBgObjUrl = URL.createObjectURL(blob);
      bgVideo.src = customBgObjUrl;
      bgVideo.classList.remove('hidden');
    }
  } else {
    const g = PRESET_GRADIENTS.find((x) => x.id === st.wallpaperValue) || PRESET_GRADIENTS[0];
    bgLayer.style.background = g.css;
  }
}

function renderPlayerChip(st) {
  const btn = document.getElementById('playerChipBtn');
  if (!btn) return;
  const name = st.profile?.name || 'HùngKanji';
  const lv = st.gamify?.level || 1;
  const avatar = st.profile?.avatar;
  btn.innerHTML = `
    <span class="player-avatar-sm">${avatar ? `<img src="${avatar}" alt="">` : name.slice(0, 2).toUpperCase()}</span>
    <span><strong>${name}</strong> • Lv.${lv}</span>
  `;
  btn.onclick = () => { window.location.hash = '#/profile'; };
}

function initSystemBadges() {
  const batEl = document.getElementById('batteryChip');
  if (batEl && 'getBattery' in navigator) {
    navigator.getBattery().then((bat) => {
      const update = () => {
        batEl.classList.remove('hidden');
        batEl.textContent = `${bat.charging ? '⚡' : '🔋'} ${Math.round(bat.level * 100)}%`;
      };
      update();
      bat.addEventListener('levelchange', update);
      bat.addEventListener('chargingchange', update);
    }).catch(() => {});
  }

  const fsBtn = document.getElementById('fullscreenBtn');
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
  }

  const musicBtn = document.getElementById('musicQuickBtn');
  if (musicBtn) {
    musicBtn.addEventListener('click', async () => {
      if (isBgMusicPlaying()) {
        toggleBgMusic(false);
        musicBtn.textContent = '🎵';
      } else {
        const blob = await getMediaBlob('music');
        if (blob) {
          setBgMusicBlob(blob, store.get().musicVolume ?? 0.35, true);
          musicBtn.textContent = '🔊';
        } else {
          window.location.hash = '#/settings';
        }
      }
    });
  }

  const tetBtn = document.getElementById('tetToggleBtn');
  if (tetBtn) {
    tetBtn.addEventListener('click', () => {
      const cur = store.get().tetEffects !== false;
      store.update({ tetEffects: !cur });
    });
  }

  // PWA install prompt
  let deferredInstall = null;
  const installBtn = document.getElementById('pwaInstallBtn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    installBtn?.classList.remove('hidden');
  });
  installBtn?.addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => {});
    deferredInstall = null;
    installBtn.classList.add('hidden');
  });

  // Lắng nghe thay đổi theme hệ thống
  sysLightQuery?.addEventListener?.('change', () => {
    if (store.get().themeMode === 'system') applyAppearance(store.get());
  });

  // Gợi ý theme Tết trong khoảng 20/1 - 28/2
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (((m === 1 && d >= 20) || (m === 2 && d <= 28)) && store.get().themeMode !== 'tet') {
    toast('🌸 Đang mùa Tết — bạn có thể bật theme Tết hoa mai/đào trong Cài đặt!', 'info', 4500);
  }
}

function registerServiceWorkerSafely() {
  const host = window.location.hostname;
  if ('serviceWorker' in navigator && host !== 'localhost' && host !== '127.0.0.1') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

setInterval(() => {
  if (!document.hidden) {
    const g = store.get().gamify;
    store.update({ gamify: { usageSeconds: (g.usageSeconds || 0) + 10 } });
  }
}, 10000);

const st = store.get();
applyAppearance(st);
renderPlayerChip(st);
renderNav('/home');
initSystemBadges();
registerServiceWorkerSafely();

store.subscribe((next) => {
  applyAppearance(next);
  renderPlayerChip(next);
  renderNav();
});

bus.on('route:changed', ({ path }) => {
  renderNav(path);
});

initGamifyHooks();
initMissionHooks();
initRouter(document.getElementById('app'));

// Tour hướng dẫn lần đầu (bỏ qua nếu đang chạy selftest)
if (!st.tourDone && !window.location.hash.includes('selftest')) {
  setTimeout(() => startTour(false), 350);
}
