import { db } from './db.js';

export const PRESET_GRADIENTS = [
  { id: 'obsidian-cyan', name: 'Aurora Slate (Dịu mắt)', css: 'radial-gradient(circle at 14% 16%, rgba(56, 189, 248, 0.17), transparent 44%), radial-gradient(circle at 86% 14%, rgba(167, 139, 250, 0.16), transparent 44%), radial-gradient(circle at 50% 88%, rgba(52, 211, 153, 0.11), transparent 48%), linear-gradient(180deg, #0f172a 0%, #0b1120 100%)' },
  { id: 'sao-night', name: 'Indigo Twilight', css: 'radial-gradient(circle at 75% 22%, rgba(99, 102, 241, 0.22), transparent 48%), radial-gradient(circle at 20% 78%, rgba(236, 72, 153, 0.14), transparent 46%), linear-gradient(180deg, #11162b 0%, #090d1a 100%)' },
  { id: 'crimson-katana', name: 'Sunset Katana', css: 'radial-gradient(circle at 24% 18%, rgba(251, 113, 133, 0.18), transparent 45%), radial-gradient(circle at 82% 72%, rgba(56, 189, 248, 0.15), transparent 48%), linear-gradient(180deg, #161122 0%, #0b0d18 100%)' },
  { id: 'pure-minimal', name: 'Tối giản êm dịu', css: 'linear-gradient(160deg, #131c31 0%, #0c1222 100%)' }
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
