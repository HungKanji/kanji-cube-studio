import { registerRoute, initRouter } from './core/router.js';
import { store } from './core/store.js';
import { t } from './core/i18n.js';
import { bus } from './core/bus.js';
import { PRESET_GRADIENTS, PRESET_WALLPAPERS, COLOR_THEMES, getMediaBlob } from './core/media.js';
import { openWallpaperStudioModal } from './core/theme-picker.js';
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

const PRIMARY_TOP_LINKS = [
  { path: '/home', icon: '🏠', label: 'Sảnh', key: 'nav.home' },
  { path: '/timer', icon: '⏱', label: 'Bấm giờ', key: 'nav.timer' },
  { path: '/trainers', icon: '🎯', label: 'Luyện tập', key: 'nav.trainers' },
  { path: '/algs', icon: '📘', label: 'Công thức', key: 'nav.algs' },
  { path: '/solver', icon: '🧠', label: 'Giải Cube', key: 'nav.solver' },
  { path: '/arena', icon: '⚔', label: 'Đạo trường', key: 'nav.arena' }
];

const MORE_TOP_LINKS = [
  { path: '/cross', icon: '➕', label: 'Cross Lab', sub: 'X-Cross & 6 hướng màu', color: 'var(--violet)' },
  { path: '/studio', icon: '🧊', label: 'Rubik 3D Studio', sub: 'Mô phỏng 2×2 – 7×7', color: 'var(--emerald)' },
  { path: '/puzzles', icon: '🧩', label: '2×2 · 4×4 · 5×5', sub: 'Ortega, CLL, Yau, Hoya', color: 'var(--cyan)' },
  { path: '/pyraminx', icon: '🔺', label: 'Pyraminx Lab', sub: 'L4E & Giải tối ưu', color: 'var(--coral)' },
  { path: '/bot', icon: '🪵', label: 'Đấu tập Bot 3D', sub: 'Mộc Kiếm → Hắc Kiếm', color: 'var(--gold)' },
  { path: '/course', icon: '🧭', label: 'Khoá học 7 Bước', sub: 'Tương tác 3D người mới', color: 'var(--emerald)' },
  { path: '/stats', icon: '📊', label: 'Thống kê & Heatmap', sub: 'Biểu đồ, Ao100, csTimer', color: 'var(--blue)' },
  { path: '/rank', icon: '⛩', label: 'Đẳng cấp Kiếm đạo', sub: '6 Kyū → Kiếm Thánh', color: 'var(--gold)' },
  { path: '/coach', icon: '🤖', label: 'Coach AI', sub: 'Phân tích điểm yếu', color: 'var(--violet)' },
  { path: '/feedback', icon: '💬', label: 'Góp ý & Engine', sub: 'Phản hồi & Kiến trúc', color: 'var(--cyan)' }
];

const DOCK_LINKS = [
  { path: '/home', icon: '🏠', label: 'Sảnh', key: 'nav.home' },
  { path: '/timer', icon: '⏱', label: 'Timer', key: 'nav.timer' },
  { path: '/trainers', icon: '🎯', label: 'Luyện tập', key: 'nav.trainers' },
  { path: '/algs', icon: '📘', label: 'Công thức', key: 'nav.algs' },
  { path: '/stats', icon: '📊', label: 'Thống kê', key: 'nav.stats' }
];

let currentRoutePath = '/home';

function renderNav(activePath = currentRoutePath) {
  currentRoutePath = activePath;
  const topNav = document.getElementById('topbarNav');
  const dock = document.getElementById('bottomDock');
  const lang = store.get().lang || 'vi';
  const textOf = (l) => (lang === 'en' && l.key ? t(l.key) : l.label);

  if (topNav) {
    const activeMore = MORE_TOP_LINKS.find((m) => m.path === activePath);
    const primaryHtml = PRIMARY_TOP_LINKS.map((l) =>
      `<a class="nav-pill ${activePath === l.path ? 'active' : ''}" href="#${l.path}"><span>${l.icon}</span><span>${textOf(l)}</span></a>`
    ).join('');

    const moreHtml = `
      <details class="nav-more-wrap" id="navMoreDetails">
        <summary class="nav-pill ${activeMore ? 'active' : ''}">
          <span>✦</span>
          <span>${activeMore ? activeMore.label : 'Mở rộng'}</span>
          <span style="font-size:0.7rem;opacity:0.8;">▾</span>
        </summary>
        <div class="nav-more-popover">
          ${MORE_TOP_LINKS.map((m) => `
            <a class="nav-more-item ${activePath === m.path ? 'active' : ''}" href="#${m.path}">
              <span class="nav-more-icon" style="color:${m.color};background:color-mix(in srgb, ${m.color} 15%, transparent);">${m.icon}</span>
              <span style="min-width:0;">
                <div style="font-weight:700;font-size:0.84rem;line-height:1.2;">${m.label}</div>
                <div class="muted" style="font-size:0.72rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.sub}</div>
              </span>
            </a>
          `).join('')}
        </div>
      </details>
    `;

    topNav.innerHTML = primaryHtml + moreHtml;
    const moreEl = topNav.querySelector('#navMoreDetails');
    moreEl?.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => { moreEl.open = false; });
    });
  }
  if (dock) {
    dock.innerHTML = DOCK_LINKS.map((l) =>
      `<a class="dock-btn ${activePath === l.path ? 'active' : ''}" href="#${l.path}"><span>${l.icon}</span><span>${textOf(l)}</span></a>`
    ).join('');
  }
}

document.addEventListener('click', (e) => {
  const moreEl = document.getElementById('navMoreDetails');
  if (moreEl?.open && !moreEl.contains(e.target)) {
    moreEl.open = false;
  }
});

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

let activeParticleType = null;

function renderBgParticles(type) {
  const host = document.getElementById('bgParticlesLayer');
  if (!host) return;
  const mode = type || 'none';
  if (mode === activeParticleType) return;
  activeParticleType = mode;

  if (mode === 'none') {
    host.innerHTML = '';
    return;
  }

  const colors = ['#00e5ff', '#ff47ab', '#a855f7', '#fbbf24', '#34d399'];
  const items = [];
  if (mode === 'fireflies') {
    for (let i = 0; i < 24; i++) {
      const left = (i * 4.3 + 3) % 98;
      const top = 25 + ((i * 17) % 72);
      const sz = 4 + (i % 5) * 2;
      const dur = 6 + (i % 6) * 1.6;
      const delay = -(i * 0.7);
      const col = colors[i % colors.length];
      items.push(`<span class="bg-particle firefly" style="left:${left}%;top:${top}%;width:${sz}px;height:${sz}px;background:${col};box-shadow:0 0 ${sz * 3}px ${col};animation-duration:${dur}s;animation-delay:${delay}s;"></span>`);
    }
  } else if (mode === 'neon') {
    for (let i = 0; i < 20; i++) {
      const left = (i * 5.1 + 2) % 98;
      const w = 2 + (i % 2);
      const h = 14 + (i % 4) * 8;
      const dur = 5 + (i % 5) * 1.4;
      const delay = -(i * 0.8);
      const col = colors[i % 3];
      items.push(`<span class="bg-particle neon-dot" style="left:${left}%;width:${w}px;height:${h}px;background:${col};box-shadow:0 0 12px ${col};animation-duration:${dur}s;animation-delay:${delay}s;"></span>`);
    }
  } else if (mode === 'sakura') {
    for (let i = 0; i < 20; i++) {
      const left = (i * 5.2) % 100;
      const dur = 7 + (i % 6) * 1.5;
      const delay = -(i * 0.9);
      items.push(`<span class="bg-particle sakura-leaf" style="top:-28px;left:${left}%;font-size:${13 + (i % 5) * 2}px;animation-duration:${dur}s;animation-delay:${delay}s;">🌸</span>`);
    }
  } else if (mode === 'snow') {
    for (let i = 0; i < 24; i++) {
      const left = (i * 4.2) % 100;
      const dur = 7 + (i % 5) * 1.6;
      const delay = -(i * 0.8);
      const sz = 4 + (i % 4) * 2;
      items.push(`<span class="bg-particle snow-flake" style="top:-20px;left:${left}%;width:${sz}px;height:${sz}px;border-radius:50%;background:#fff;box-shadow:0 0 8px #fff;animation-duration:${dur}s;animation-delay:${delay}s;"></span>`);
    }
  }
  host.innerHTML = items.join('');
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
  renderBgParticles(isTet ? 'none' : (st.bgParticles || 'fireflies'));

  const ct = COLOR_THEMES.find((c) => c.id === st.colorPreset) || COLOR_THEMES[0];
  const root = document.documentElement.style;
  const acc1 = isTet ? '#ffd500' : (st.accentColor || ct.accent);
  const acc2 = isTet ? '#ff4d4f' : (st.accentColor2 || ct.accent2);
  const btnGrad = isTet
    ? 'linear-gradient(135deg, #ffd500, #ff4d4f)'
    : (st.colorPreset ? ct.btnGrad : `linear-gradient(135deg, ${acc1}, ${acc2})`);

  root.setProperty('--accent', acc1);
  root.setProperty('--accent-2', acc2);
  root.setProperty('--btn-grad', btnGrad);
  root.setProperty('--glass-blur', `${st.glassBlur ?? 16}px`);
  root.setProperty('--card-alpha', String(Math.max(0.30, Math.min(0.95, (st.cardOpacity ?? 60) / 100))));
  root.setProperty('--bg-dim', String(Math.max(0, Math.min(0.85, (st.bgDim ?? 30) / 100))));
  root.setProperty('--timer-scale', String((st.timerSize || 100) / 100));
  const fontMap = {
    dseg7: "'DSEG7', var(--mono)",
    mono: 'var(--mono)',
    sans: 'var(--sans)'
  };
  root.setProperty('--timer-font', fontMap[st.timerFont] || fontMap.dseg7);

  const themeBtn = document.getElementById('themeQuickBtn');
  if (themeBtn) {
    themeBtn.textContent = isLight ? '☀️' : '🌙';
    themeBtn.title = isLight ? 'Chuyển sang giao diện Kính Tối' : 'Chuyển sang giao diện Kính Sáng';
  }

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

  const wpQuickBtn = document.getElementById('wallpaperQuickBtn');
  if (wpQuickBtn) {
    wpQuickBtn.addEventListener('click', () => openWallpaperStudioModal());
  }

  const themeBtn = document.getElementById('themeQuickBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const cur = store.get().themeMode || 'dark';
      const next = cur === 'light' ? 'dark' : 'light';
      store.update({ themeMode: next });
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
