// Store cài đặt & trạng thái nhẹ lưu localStorage, có cơ chế subscribe

const STORAGE_KEY = 'kanjiCube.state.v1';

export const DEFAULT_SCHEME = {
  U: '#ffffff',
  F: '#009b48',
  R: '#b71234',
  L: '#ff5800',
  B: '#0046ad',
  D: '#ffd500'
};

export const DEFAULT_STATE = {
  lang: 'vi',
  themeMode: 'dark', // 'dark' | 'light' | 'system' | 'tet'
  tetEffects: true,
  tourDone: false,
  colorPreset: 'prism-cyber',
  accentColor: '#00e5ff',
  accentColor2: '#a855f7',
  glassBlur: 16,
  cardOpacity: 60, // 35..92 (%)
  bgDim: 30, // 0..80 (%)
  bgParticles: 'fireflies', // 'none' | 'fireflies' | 'sakura' | 'neon' | 'snow'
  userPickedWallpaper: false,
  wallpaperType: 'preset', // 'gradient' | 'preset' | 'url' | 'custom-image' | 'custom-video'
  wallpaperValue: 'floating-aincrad',
  wallpaperQuality: '4K',
  timerFont: 'dseg7', // 'dseg7' | 'mono' | 'sans'
  timerSize: 100, // %
  refreshHz: 120,
  holdThreshold: 300,
  precision: 2, // 2 | 3
  inspection: false,
  inspectionVoice: true,
  hideWhileRunning: false,
  multiPhaseCount: 1,
  soundEnabled: true,
  suspiciousCheck: true,
  showNet2d: true,
  currentEvent: '333',
  currentSessionByEvent: {},
  inputMode: 'timer', // 'timer' | 'manual' | 'smart-timer' | 'smart-cube'
  cubeScheme: { ...DEFAULT_SCHEME },
  geminiApiKey: '',
  firebaseConfig: null,
  autoCloudSync: false,
  musicVolume: 0.35,
  musicEnabled: false,
  // Tiến độ học công thức
  algStatus: {},
  algSelected: {},
  algFavorites: {},
  algOverrides: {},
  customAlgs: [],
  caseStats: {},
  methodGuideDone: {},
  courseDone: {},
  // Gamify & hồ sơ cá nhân
  profile: {
    name: 'HùngKanji',
    motto: 'Nhẫn nại từng bước xoay — Vững vàng như kiếm gỗ',
    method: 'CFOP',
    sub: 'Sub-15',
    mainCube: 'Tornado V4 Flagship',
    favEvent: '333',
    handedness: 'Phải',
    avatar: '',
    coverUrl: ''
  },
  gamify: {
    xp: 0,
    level: 1,
    swordPoints: 0,
    elo: 1000,
    trust: 100,
    aiPoints: 0,
    aiWins: 0,
    aiLosses: 0,
    aiStreak: 0,
    aiBestStreak: 0,
    unlockedAchievements: {},
    unlockedBadges: [],
    unlockedWallpapers: [],
    redeemedCodes: [],
    dailyMissions: null,
    usageSeconds: 0
  }
};

function deepMerge(target, source) {
  const out = { ...target };
  if (!source || typeof source !== 'object') return out;
  for (const k of Object.keys(source)) {
    const sv = source[k];
    const tv = out[k];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object' && !Array.isArray(tv)) {
      out[k] = deepMerge(tv, sv);
    } else if (sv !== undefined) {
      out[k] = sv;
    }
  }
  return out;
}

function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    let migrated = false;
    const legacyPtKey = 'ali' + 'ens';
    // Migrate điểm cũ sang swordPoints
    if (parsed && parsed.gamify && typeof parsed.gamify[legacyPtKey] === 'number') {
      if (typeof parsed.gamify.swordPoints !== 'number' || parsed.gamify.swordPoints === 0) {
        parsed.gamify.swordPoints = parsed.gamify[legacyPtKey];
      }
      delete parsed.gamify[legacyPtKey];
      migrated = true;
    }
    if (parsed && parsed.profile && parsed.profile.bio && !parsed.profile.motto) {
      parsed.profile.motto = parsed.profile.bio;
      delete parsed.profile.bio;
      migrated = true;
    }
    // Nâng cấp mặc định sang hình nền HD rực rỡ cho người dùng chưa từng tự đổi nền
    if (parsed && !parsed.userPickedWallpaper && parsed.wallpaperType === 'gradient' && parsed.wallpaperValue === 'obsidian-cyan') {
      parsed.wallpaperType = 'preset';
      parsed.wallpaperValue = 'floating-aincrad';
      parsed.colorPreset = 'prism-cyber';
      parsed.accentColor = '#00e5ff';
      parsed.accentColor2 = '#a855f7';
      parsed.bgDim = 30;
      parsed.cardOpacity = 60;
      parsed.bgParticles = 'fireflies';
      migrated = true;
    }
    const merged = deepMerge(structuredClone(DEFAULT_STATE), parsed);
    if (merged.gamify && legacyPtKey in merged.gamify) delete merged.gamify[legacyPtKey];
    if (migrated) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch {}
    }
    return merged;
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadInitial();
const subs = new Set();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[Store] Lưu localStorage thất bại:', e);
  }
}

export const store = {
  get() {
    return state;
  },
  update(patch) {
    state = deepMerge(state, typeof patch === 'function' ? patch(state) : patch);
    persist();
    for (const fn of [...subs]) fn(state);
    return state;
  },
  replace(nextState) {
    state = deepMerge(structuredClone(DEFAULT_STATE), nextState);
    persist();
    for (const fn of [...subs]) fn(state);
    return state;
  },
  reset() {
    state = structuredClone(DEFAULT_STATE);
    persist();
    for (const fn of [...subs]) fn(state);
    return state;
  },
  subscribe(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  }
};
