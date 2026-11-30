import { db } from './db.js';

export const PRESET_GRADIENTS = [
  { id: 'obsidian-cyan', name: 'Obsidian Cyan', css: 'radial-gradient(circle at 20% 20%, rgba(0, 229, 163, 0.18), transparent 45%), radial-gradient(circle at 80% 10%, rgba(0, 180, 255, 0.16), transparent 42%), #070b12' },
  { id: 'sao-night', name: 'Cyber Night', css: 'radial-gradient(circle at 75% 25%, rgba(56, 189, 248, 0.2), transparent 50%), radial-gradient(circle at 20% 80%, rgba(168, 85, 247, 0.16), transparent 45%), #06080f' },
  { id: 'crimson-katana', name: 'Crimson Edge', css: 'radial-gradient(circle at 30% 20%, rgba(244, 63, 94, 0.2), transparent 45%), radial-gradient(circle at 80% 75%, rgba(14, 165, 233, 0.14), transparent 50%), #09070d' },
  { id: 'pure-minimal', name: 'Tối giản đơn sắc', css: 'linear-gradient(160deg, #0b0f17 0%, #05070b 100%)' }
];

export const PRESET_WALLPAPERS = [
  { id: 'neon-cube', name: 'Neon Cube', path: './assets/wallpapers/neon-cube.jpg' },
  { id: 'sao-blade', name: 'Cyber Blade', path: './assets/wallpapers/sao-blade.jpg' },
  { id: 'stealth-carbon', name: 'Stealth Carbon', path: './assets/wallpapers/stealth-carbon.jpg' }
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
