import { db } from './db.js';

export const COLOR_THEMES = [
  { id: 'prism-cyber', name: '🌈 Đa Sắc Neon', accent: '#00e5ff', accent2: '#a855f7', btnGrad: 'linear-gradient(135deg, #00d2ff 0%, #7a5cff 52%, #ff3d9a 100%)' },
  { id: 'sakura-sunset', name: '🌸 Anh Đào Hoàng Hôn', accent: '#ff5ca8', accent2: '#fb923c', btnGrad: 'linear-gradient(135deg, #ff4d94 0%, #ff8a3d 100%)' },
  { id: 'aincrad-sky', name: '☁️ Lam Ngọc Bầu Trời', accent: '#38bdf8', accent2: '#6366f1', btnGrad: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)' },
  { id: 'neon-magenta', name: '⚡ Hồng Tím Điện Tử', accent: '#f43f5e', accent2: '#c026d3', btnGrad: 'linear-gradient(135deg, #f43f5e 0%, #a855f7 100%)' },
  { id: 'emerald-zen', name: '🍃 Lục Bảo Rừng Trúc', accent: '#10b981', accent2: '#06b6d4', btnGrad: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)' },
  { id: 'golden-katana', name: '🔥 Hoàng Kim Rực Lửa', accent: '#fbbf24', accent2: '#f97316', btnGrad: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)' },
  { id: 'galaxy-violet', name: '🔮 Tím Tinh Vân', accent: '#c084fc', accent2: '#38bdf8', btnGrad: 'linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%)' },
  { id: 'candy-pop', name: '🍬 Kẹo Ngọt Rực Rỡ', accent: '#ff47ab', accent2: '#00d4ff', btnGrad: 'linear-gradient(135deg, #ff47ab 0%, #7c3aed 50%, #00d4ff 100%)' }
];

export const PRESET_WALLPAPERS = [
  { id: 'floating-aincrad', name: 'Thành Cổ Trên Mây', tag: 'Anime Sky', path: './assets/wallpapers/floating-aincrad.jpg', theme: 'aincrad-sky', particles: 'fireflies' },
  { id: 'sakura-dojo', name: 'Đạo Quán Anh Đào', tag: 'Sakura', path: './assets/wallpapers/sakura-dojo.jpg', theme: 'sakura-sunset', particles: 'sakura' },
  { id: 'emerald-shrine', name: 'Rừng Trúc Linh Thiêng', tag: 'Zen Forest', path: './assets/wallpapers/emerald-shrine.jpg', theme: 'emerald-zen', particles: 'fireflies' },
  { id: 'cyber-shibuya', name: 'Phố Đêm Cyberpunk', tag: 'Neon City', path: './assets/wallpapers/cyber-shibuya.svg', theme: 'prism-cyber', particles: 'neon' },
  { id: 'synthwave-horizon', name: 'Đường Đua Synthwave', tag: 'Synthwave', path: './assets/wallpapers/synthwave-horizon.svg', theme: 'neon-magenta', particles: 'neon' },
  { id: 'aurora-peaks', name: 'Đỉnh Tuyết Cực Quang', tag: 'Aurora', path: './assets/wallpapers/aurora-peaks.svg', theme: 'emerald-zen', particles: 'snow' },
  { id: 'cosmic-nebula', name: 'Tinh Vân Ngân Hà', tag: 'Galaxy', path: './assets/wallpapers/cosmic-nebula.svg', theme: 'galaxy-violet', particles: 'fireflies' },
  { id: 'ocean-tropical', name: 'Đại Dương Hoàng Hôn', tag: 'Ocean', path: './assets/wallpapers/ocean-tropical.svg', theme: 'candy-pop', particles: 'fireflies' },
  { id: 'sunset-fuji', name: 'Núi Phú Sĩ Hoàng Hôn', tag: 'Fuji Red', path: './assets/wallpapers/sunset-fuji.svg', theme: 'golden-katana', particles: 'sakura' },
  { id: 'neon-cube', name: 'Khối Rubik Neon', tag: '3D Cube', path: './assets/wallpapers/neon-cube.jpg', theme: 'prism-cyber', particles: 'neon' },
  { id: 'sao-blade', name: 'Kiếm Ánh Sáng', tag: 'Katana', path: './assets/wallpapers/sao-blade.jpg', theme: 'aincrad-sky', particles: 'neon' },
  { id: 'stealth-carbon', name: 'Carbon Tối Giản', tag: 'Dark Pro', path: './assets/wallpapers/stealth-carbon.jpg', theme: 'golden-katana', particles: 'none' }
];

export const PRESET_GRADIENTS = [
  {
    id: 'rainbow-prism',
    name: '🌈 Lăng Kính Đa Sắc',
    theme: 'prism-cyber',
    css: 'radial-gradient(circle at 15% 20%, rgba(255, 61, 154, 0.52), transparent 46%), radial-gradient(circle at 85% 18%, rgba(0, 229, 255, 0.48), transparent 46%), radial-gradient(circle at 50% 85%, rgba(168, 85, 247, 0.50), transparent 52%), linear-gradient(135deg, #160c2e 0%, #0c1b38 50%, #1f0e2c 100%)'
  },
  {
    id: 'sunset-mango',
    name: '🌅 Hoàng Hôn Rực Đỏ',
    theme: 'sakura-sunset',
    css: 'radial-gradient(circle at 20% 22%, rgba(255, 92, 168, 0.55), transparent 48%), radial-gradient(circle at 82% 28%, rgba(251, 146, 60, 0.52), transparent 46%), radial-gradient(circle at 50% 88%, rgba(244, 63, 94, 0.42), transparent 52%), linear-gradient(160deg, #2a0c24 0%, #1c102b 55%, #2b1216 100%)'
  },
  {
    id: 'cyber-pink-cyan',
    name: '⚡ Neon Cyberpunk',
    theme: 'neon-magenta',
    css: 'radial-gradient(circle at 18% 78%, rgba(244, 63, 94, 0.52), transparent 46%), radial-gradient(circle at 82% 20%, rgba(0, 240, 255, 0.48), transparent 46%), radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.34), transparent 55%), linear-gradient(135deg, #0d0822 0%, #190a2e 55%, #07192b 100%)'
  },
  {
    id: 'northern-aurora',
    name: '🌌 Vũ Điệu Cực Quang',
    theme: 'emerald-zen',
    css: 'radial-gradient(circle at 22% 20%, rgba(16, 185, 129, 0.50), transparent 48%), radial-gradient(circle at 80% 24%, rgba(56, 189, 248, 0.48), transparent 46%), radial-gradient(circle at 58% 82%, rgba(167, 139, 250, 0.42), transparent 50%), linear-gradient(165deg, #071f24 0%, #0c1830 55%, #130f2d 100%)'
  },
  {
    id: 'sakura-breeze',
    name: '🌸 Gió Xuân Anh Đào',
    theme: 'sakura-sunset',
    css: 'radial-gradient(circle at 25% 22%, rgba(244, 114, 182, 0.52), transparent 48%), radial-gradient(circle at 78% 25%, rgba(192, 132, 252, 0.46), transparent 48%), radial-gradient(circle at 50% 85%, rgba(251, 191, 36, 0.32), transparent 50%), linear-gradient(145deg, #27102c 0%, #1d1433 60%, #2a1525 100%)'
  },
  {
    id: 'ocean-lagoon',
    name: '🌊 Vịnh Biển Ngọc Bích',
    theme: 'aincrad-sky',
    css: 'radial-gradient(circle at 20% 25%, rgba(0, 229, 255, 0.48), transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.44), transparent 48%), radial-gradient(circle at 65% 20%, rgba(59, 130, 246, 0.45), transparent 46%), linear-gradient(160deg, #061c2e 0%, #092638 55%, #07192c 100%)'
  },
  {
    id: 'galaxy-dream',
    name: '🔮 Giấc Mơ Tinh Vân',
    theme: 'galaxy-violet',
    css: 'radial-gradient(circle at 22% 28%, rgba(168, 85, 247, 0.55), transparent 48%), radial-gradient(circle at 82% 22%, rgba(236, 72, 153, 0.44), transparent 45%), radial-gradient(circle at 50% 82%, rgba(56, 189, 248, 0.40), transparent 48%), linear-gradient(145deg, #160a2c 0%, #0e1330 55%, #1d0b2e 100%)'
  },
  {
    id: 'lava-katana',
    name: '🔥 Hoả Kiếm Rực Lửa',
    theme: 'golden-katana',
    css: 'radial-gradient(circle at 22% 22%, rgba(251, 146, 60, 0.52), transparent 46%), radial-gradient(circle at 80% 30%, rgba(239, 68, 68, 0.48), transparent 48%), radial-gradient(circle at 50% 85%, rgba(250, 204, 21, 0.35), transparent 48%), linear-gradient(155deg, #290c0c 0%, #1f1018 55%, #2b1608 100%)'
  },
  {
    id: 'cotton-candy',
    name: '🍬 Kẹo Bông Pastel (Sáng)',
    theme: 'candy-pop',
    light: true,
    css: 'radial-gradient(circle at 18% 20%, rgba(255, 133, 204, 0.55), transparent 48%), radial-gradient(circle at 82% 20%, rgba(125, 211, 252, 0.60), transparent 48%), radial-gradient(circle at 50% 85%, rgba(196, 181, 253, 0.55), transparent 50%), linear-gradient(145deg, #fff1f8 0%, #eef6ff 52%, #f5f0ff 100%)'
  },
  {
    id: 'mint-sky',
    name: '🍃 Bầu Trời Bạc Hà (Sáng)',
    theme: 'emerald-zen',
    light: true,
    css: 'radial-gradient(circle at 20% 22%, rgba(110, 231, 183, 0.55), transparent 48%), radial-gradient(circle at 82% 24%, rgba(125, 211, 252, 0.58), transparent 48%), radial-gradient(circle at 55% 88%, rgba(253, 224, 71, 0.35), transparent 48%), linear-gradient(150deg, #ecfdf5 0%, #eff6ff 55%, #f0fdfa 100%)'
  },
  {
    id: 'obsidian-cyan',
    name: '💎 Aurora Slate Dịu Mắt',
    theme: 'aincrad-sky',
    css: 'radial-gradient(circle at 14% 16%, rgba(56, 189, 248, 0.28), transparent 44%), radial-gradient(circle at 86% 14%, rgba(167, 139, 250, 0.26), transparent 44%), radial-gradient(circle at 50% 88%, rgba(52, 211, 153, 0.20), transparent 48%), linear-gradient(180deg, #0f172a 0%, #0b1120 100%)'
  },
  {
    id: 'pure-minimal',
    name: '🌑 Tối Giản Tập Trung',
    theme: 'aincrad-sky',
    css: 'linear-gradient(160deg, #131c31 0%, #0c1222 100%)'
  }
];

export const PARTICLE_EFFECTS = [
  { id: 'fireflies', name: '✨ Đom đóm Đa sắc' },
  { id: 'sakura', name: '🌸 Hoa Anh Đào rơi' },
  { id: 'neon', name: '⚡ Hạt Neon Cyber' },
  { id: 'snow', name: '❄️ Tuyết Sao băng' },
  { id: 'none', name: '🚫 Tắt hiệu ứng hạt' }
];

export async function saveMediaBlob(key, blob, meta = {}) {
  await db.put('media', {
    key,
    blob,
    type: blob.type,
    name: meta.name || key,
    updatedAt: Date.now()
  });
}

export async function getMediaBlob(key) {
  const rec = await db.get('media', key);
  return rec ? rec.blob : null;
}

export async function deleteMediaBlob(key) {
  await db.delete('media', key);
}

export function resizeImageToDataUrl(file, maxDim = 256, maxBytes = 80 * 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let q = 0.85;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > maxBytes * 1.37 && q > 0.3) {
          q -= 0.1;
          out = canvas.toDataURL('image/jpeg', q);
        }
        resolve(out);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
