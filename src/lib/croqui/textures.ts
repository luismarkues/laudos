import type { CroquiCustomTexture, CroquiObject } from '../../types/forensic';

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TextureDef {
  name: string;
  size: number;
  draw: (c: CanvasRenderingContext2D, S: number, r: () => number) => void;
}

export const TEXTURE_DEFS: Record<string, TextureDef> = {
  'tx-asphalt': {
    name: 'Asfalto',
    size: 3,
    draw(c, S, r) {
      c.fillStyle = '#4b5563';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 1100; i++) {
        const v = Math.floor(60 + r() * 70);
        c.fillStyle = `rgba(${v},${v},${v + 6},${0.35 + r() * 0.4})`;
        c.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5);
      }
    },
  },
  'tx-concrete': {
    name: 'Concreto',
    size: 3,
    draw(c, S, r) {
      c.fillStyle = '#cbd5e1';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 700; i++) {
        c.fillStyle = `rgba(100,116,139,${0.08 + r() * 0.2})`;
        c.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
      }
    },
  },
  'tx-tiles': {
    name: 'Calçada (placas)',
    size: 2,
    draw(c, S, r) {
      c.fillStyle = '#d6d3d1';
      c.fillRect(0, 0, S, S);
      const n = 4;
      const q = S / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          c.fillStyle = `rgba(120,113,108,${r() * 0.08})`;
          c.fillRect(i * q, j * q, q, q);
        }
      }
      c.strokeStyle = '#a8a29e';
      c.lineWidth = 2;
      for (let i = 0; i <= n; i++) {
        c.beginPath();
        c.moveTo(i * q, 0);
        c.lineTo(i * q, S);
        c.stroke();
        c.beginPath();
        c.moveTo(0, i * q);
        c.lineTo(S, i * q);
        c.stroke();
      }
    },
  },
  'tx-cobble': {
    name: 'Paralelepípedo',
    size: 2,
    draw(c, S, r) {
      c.fillStyle = '#78716c';
      c.fillRect(0, 0, S, S);
      const rows = 8;
      const cols = 4;
      const h = S / rows;
      const w = S / cols;
      for (let j = 0; j < rows; j++) {
        const off = ((j % 2) * w) / 2;
        for (let i = -1; i < cols; i++) {
          const x = i * w + off;
          const v = Math.floor(140 + r() * 40);
          c.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
          c.strokeStyle = '#57534e';
          c.lineWidth = 1.5;
          c.fillRect(x + 1, j * h + 1, w - 2, h - 2);
          c.strokeRect(x + 1, j * h + 1, w - 2, h - 2);
        }
      }
    },
  },
  'tx-grass': {
    name: 'Grama',
    size: 3,
    draw(c, S, r) {
      c.fillStyle = '#3f8f3f';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 1300; i++) {
        const g = Math.floor(110 + r() * 90);
        c.strokeStyle = `rgba(${Math.floor(g * 0.35)},${g},${Math.floor(g * 0.3)},0.55)`;
        c.lineWidth = 1;
        const x = r() * S;
        const y = r() * S;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r() - 0.5) * 4, y - 2 - r() * 4);
        c.stroke();
      }
    },
  },
  'tx-dirt': {
    name: 'Terra',
    size: 3,
    draw(c, S, r) {
      c.fillStyle = '#92704b';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 1000; i++) {
        const d = r() > 0.5;
        c.fillStyle = d
          ? `rgba(60,40,20,${0.15 + r() * 0.3})`
          : `rgba(210,180,140,${0.1 + r() * 0.25})`;
        c.fillRect(r() * S, r() * S, 1 + r() * 2.5, 1 + r() * 2.5);
      }
    },
  },
  'tx-sand': {
    name: 'Areia',
    size: 3,
    draw(c, S, r) {
      c.fillStyle = '#e7d3a1';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 900; i++) {
        c.fillStyle =
          r() > 0.5
            ? `rgba(180,150,90,${0.15 + r() * 0.25})`
            : `rgba(255,245,215,${0.2 + r() * 0.3})`;
        c.fillRect(r() * S, r() * S, 1 + r(), 1 + r());
      }
    },
  },
  'tx-gravel': {
    name: 'Brita / Cascalho',
    size: 2,
    draw(c, S, r) {
      c.fillStyle = '#9ca3af';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 260; i++) {
        const v = Math.floor(90 + r() * 110);
        c.fillStyle = `rgb(${v},${v},${v + 4})`;
        c.beginPath();
        c.ellipse(
          r() * S,
          r() * S,
          2 + r() * 3,
          1.5 + r() * 2.5,
          r() * Math.PI,
          0,
          Math.PI * 2
        );
        c.fill();
      }
    },
  },
};

const texCanvasCache: Record<string, HTMLCanvasElement> = {};
const texImageCache = new Map<string, HTMLImageElement>();

export function defaultTexSize(id: string): number {
  return TEXTURE_DEFS[id] ? TEXTURE_DEFS[id].size : 2;
}

export function getTextureSource(
  id: string,
  customTextures: Record<string, CroquiCustomTexture>,
  onLoaded?: () => void
): HTMLCanvasElement | HTMLImageElement | null {
  if (TEXTURE_DEFS[id]) {
    if (!texCanvasCache[id]) {
      const S = 128;
      const cv = document.createElement('canvas');
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext('2d');
      if (ctx) {
        TEXTURE_DEFS[id].draw(
          ctx,
          S,
          seededRandom(id.length * 977 + id.charCodeAt(Math.min(3, id.length - 1)) * 31)
        );
      }
      texCanvasCache[id] = cv;
    }
    return texCanvasCache[id];
  }

  const t = customTextures[id];
  if (!t) return null;
  let img = texImageCache.get(id);
  if (!img || img.src !== t.dataUrl) {
    img = new Image();
    img.onload = () => onLoaded?.();
    img.src = t.dataUrl;
    texImageCache.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function makeTexturePattern(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  ppm: number,
  customTextures: Record<string, CroquiCustomTexture>,
  onLoaded?: () => void
): CanvasPattern | null {
  if (!obj.texture) return null;
  const src = getTextureSource(obj.texture, customTextures, onLoaded);
  if (!src) return null;
  const pat = c.createPattern(src, 'repeat');
  if (!pat) return null;
  const srcW = src instanceof HTMLImageElement ? src.naturalWidth || src.width : src.width;
  const k = ((obj.texSize || defaultTexSize(obj.texture)) * ppm) / Math.max(1, srcW);
  if (pat.setTransform) {
    pat.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  }
  return pat;
}

export function canObjectUseTexture(o: CroquiObject | null | undefined): boolean {
  if (!o) return false;
  if (o.type === 'rect' || o.type === 'circle' || o.type === 'polygon') return true;
  if (o.type !== 'symbol' || o.isVehicle || o.isEvidence) return false;
  if (o.layer !== 'roads' && o.layer !== 'urban') return false;
  return ![
    'lane-line',
    'crosswalk',
    'speed-bump',
    'zebra-island',
    'parking-box',
  ].includes(o.subtype || '');
}

export function loadTextureImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de textura.'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem de textura inválida.'));
      img.onload = () => {
        const k = Math.min(1, 512 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * k));
        cv.height = Math.max(1, Math.round(img.height * k));
        const ctx = cv.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
        }
        resolve(
          cv.toDataURL(
            file.type === 'image/png' ? 'image/png' : 'image/jpeg',
            0.85
          )
        );
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  });
}
