import type { VehicleCustomImageMap } from '../../types/forensic';

export type VehicleSubtype =
  | 'veh-sedan'
  | 'veh-hatch'
  | 'veh-suv'
  | 'veh-moto'
  | 'veh-truck'
  | 'veh-semi'
  | 'veh-bus'
  | 'veh-bike'
  | 'veh-police';

export const CUSTOM_VEHICLE_IMAGES_KEY = 'periciacrim:croqui:customVehicleImages:v1';

let customVehicleImagesStore: VehicleCustomImageMap = {};

export function getCustomVehicleImages(): VehicleCustomImageMap {
  return customVehicleImagesStore;
}

export function setCustomVehicleImages(map: VehicleCustomImageMap): void {
  customVehicleImagesStore = { ...map };
}

export function loadCustomVehicleImagesFromStorage(): VehicleCustomImageMap {
  if (typeof window === 'undefined') return customVehicleImagesStore;
  try {
    const raw = window.localStorage.getItem(CUSTOM_VEHICLE_IMAGES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VehicleCustomImageMap;
      if (parsed && typeof parsed === 'object') {
        customVehicleImagesStore = parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return customVehicleImagesStore;
}

export function saveCustomVehicleImagesToStorage(map: VehicleCustomImageMap): void {
  customVehicleImagesStore = { ...map };
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(customVehicleImagesStore);
    if (serialized.length < 2_500_000) {
      window.localStorage.setItem(CUSTOM_VEHICLE_IMAGES_KEY, serialized);
    } else {
      window.localStorage.removeItem(CUSTOM_VEHICLE_IMAGES_KEY);
    }
  } catch {
    try {
      window.localStorage.removeItem(CUSTOM_VEHICLE_IMAGES_KEY);
    } catch {
      // ignore
    }
  }
}

export function setCustomVehicleImageForType(
  subtype: string,
  view: 'top' | 'side',
  dataUrl: string | undefined
): VehicleCustomImageMap {
  const next: VehicleCustomImageMap = { ...customVehicleImagesStore };
  const cur = { ...(next[subtype] || {}) };
  if (view === 'top') {
    if (dataUrl) cur.topPng = dataUrl;
    else delete cur.topPng;
  } else {
    if (dataUrl) cur.sidePng = dataUrl;
    else delete cur.sidePng;
  }
  if (!cur.topPng && !cur.sidePng) {
    delete next[subtype];
  } else {
    next[subtype] = cur;
  }
  saveCustomVehicleImagesToStorage(next);
  return next;
}

const rasterImageCache = new Map<
  string,
  { img: HTMLImageElement; loaded: boolean; listeners: Set<() => void> }
>();
const tintedCanvasCache = new Map<string, HTMLCanvasElement>();

function isWhiteBodyPixel(d: Uint8ClampedArray, i: number, minThresh = 180): boolean {
  const r = d[i];
  const g = d[i + 1];
  const b = d[i + 2];
  const min = Math.min(r, g, b);
  return min >= minThresh && Math.max(r, g, b) - min <= 28;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim();
  const full = /^#([0-9a-f]{6})$/i.exec(clean);
  if (full) {
    return [
      parseInt(full[1].slice(0, 2), 16),
      parseInt(full[1].slice(2, 4), 16),
      parseInt(full[1].slice(4, 6), 16),
    ];
  }
  const short = /^#([0-9a-f]{3})$/i.exec(clean);
  if (short) {
    return [
      parseInt(short[1][0] + short[1][0], 16),
      parseInt(short[1][1] + short[1][1], 16),
      parseInt(short[1][2] + short[1][2], 16),
    ];
  }
  return null;
}

function getOrLoadRasterImage(
  src: string,
  onAsyncLoad?: () => void
): HTMLImageElement | null {
  if (!src || typeof document === 'undefined') return null;
  let entry = rasterImageCache.get(src);
  if (!entry) {
    const img = new Image();
    const listeners = new Set<() => void>();
    if (onAsyncLoad) listeners.add(onAsyncLoad);
    entry = { img, loaded: false, listeners };
    rasterImageCache.set(src, entry);
    img.onload = () => {
      const current = rasterImageCache.get(src);
      if (!current) return;
      current.loaded = true;
      const cbs = Array.from(current.listeners);
      current.listeners.clear();
      cbs.forEach((cb) => cb());
    };
    img.onerror = () => {
      const current = rasterImageCache.get(src);
      if (current) current.listeners.clear();
    };
    img.src = src;
  } else if (!entry.loaded && onAsyncLoad) {
    entry.listeners.add(onAsyncLoad);
  }
  if (entry.img.complete && entry.img.naturalWidth > 0) {
    entry.loaded = true;
    return entry.img;
  }
  return null;
}

/**
 * Recolors white/light neutral pixels in a vehicle/element image into `bodyHex`
 * while preserving shading luminance and keeping dark outlines/tires/glass untouched.
 */
export function getTintedVehicleCanvas(
  srcDataUrl: string,
  bodyHex: string,
  onAsyncLoad?: () => void
): HTMLCanvasElement | null {
  if (!srcDataUrl || typeof document === 'undefined') return null;
  const normalizedHex = (bodyHex || '#ffffff').trim().toLowerCase();
  const key = `${normalizedHex}|${srcDataUrl}`;
  const cached = tintedCanvasCache.get(key);
  if (cached) return cached;

  const img = getOrLoadRasterImage(srcDataUrl, onAsyncLoad);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  const cn = document.createElement('canvas');
  cn.width = img.naturalWidth;
  cn.height = img.naturalHeight;
  const c = cn.getContext('2d');
  if (!c) return null;
  c.drawImage(img, 0, 0);

  const rgb = parseHexRgb(normalizedHex);
  const imgData = c.getImageData(0, 0, cn.width, cn.height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0 || !isWhiteBodyPixel(d, i, 180)) continue;
    if (!rgb) {
      if (normalizedHex === 'transparent') d[i + 3] = 0;
      continue;
    }
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 765;
    d[i] = Math.round(rgb[0] * lum);
    d[i + 1] = Math.round(rgb[1] * lum);
    d[i + 2] = Math.round(rgb[2] * lum);
  }

  c.putImageData(imgData, 0, 0);
  if (tintedCanvasCache.size >= 80) {
    const oldestKey = tintedCanvasCache.keys().next().value;
    if (oldestKey) tintedCanvasCache.delete(oldestKey);
  }
  tintedCanvasCache.set(key, cn);
  return cn;
}

/**
 * Prepares an uploaded PNG/JPG/WebP/SVG vehicle image:
 * - Scales down to max 1024px edge
 * - If all 4 outer corners are opaque white, flood-fills from borders removing ONLY
 *   the external connected white background while keeping white body paint intact
 * - Crops transparent outer margins cleanly
 */
export async function prepareVehicleImagePng(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
    el.src = rawDataUrl;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('A imagem selecionada não possui dimensões válidas.');
  }

  const k = Math.min(1, 512 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * k));
  const h = Math.max(1, Math.round(srcH * k));

  const cn = document.createElement('canvas');
  cn.width = w;
  cn.height = h;
  const c = cn.getContext('2d');
  if (!c) throw new Error('Contexto gráfico indisponível.');
  c.drawImage(img, 0, 0, w, h);

  const imgData = c.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Flood-fill remove opaque outer white background if all 4 corners are opaque white
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  if (
    w > 2 &&
    h > 2 &&
    corners.every((p) => d[p * 4 + 3] > 240 && isWhiteBodyPixel(d, p * 4, 225))
  ) {
    const stack: number[] = [];
    for (let x = 0; x < w; x++) {
      stack.push(x, (h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      stack.push(y * w, y * w + w - 1);
    }
    while (stack.length > 0) {
      const p = stack.pop()!;
      const i = p * 4;
      if (d[i + 3] === 0 || !isWhiteBodyPixel(d, i, 220)) continue;
      d[i + 3] = 0;
      const x = p % w;
      if (x > 0) stack.push(p - 1);
      if (x < w - 1) stack.push(p + 1);
      if (p >= w) stack.push(p - w);
      if (p < w * (h - 1)) stack.push(p + w);
    }
    c.putImageData(imgData, 0, 0);
  }

  // Compute tight non-transparent bounding box
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) {
    throw new Error('A imagem está vazia ou totalmente transparente.');
  }

  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  const outCtx = out.getContext('2d');
  if (!outCtx) throw new Error('Falha ao gerar PNG processado.');
  outCtx.drawImage(cn, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

export interface VehicleTypeSpec {
  name: string;
  w: number;
  l: number;
  h: number;
  color: string;
}

export const VEHICLE_TYPES: Record<VehicleSubtype, VehicleTypeSpec> = {
  'veh-sedan': { name: 'Automóvel Sedan', w: 1.85, l: 4.5, h: 1.45, color: '#3b82f6' },
  'veh-hatch': { name: 'Automóvel Hatch', w: 1.78, l: 3.9, h: 1.5, color: '#e2e8f0' },
  'veh-suv': { name: 'SUV / Caminhonete', w: 2.05, l: 5.1, h: 1.85, color: '#475569' },
  'veh-moto': { name: 'Motocicleta', w: 0.85, l: 2.1, h: 1.15, color: '#ef4444' },
  'veh-truck': { name: 'Caminhão', w: 2.5, l: 8.5, h: 3.4, color: '#f8fafc' },
  'veh-semi': { name: 'Carreta / Semirreboque', w: 2.6, l: 14.5, h: 3.9, color: '#cbd5e1' },
  'veh-bus': { name: 'Ônibus Urbano/Rodov.', w: 2.55, l: 12.0, h: 3.2, color: '#f59e0b' },
  'veh-bike': { name: 'Bicicleta', w: 0.65, l: 1.75, h: 1.05, color: '#10b981' },
  'veh-police': { name: 'Viatura Policial / Perícia', w: 1.9, l: 4.6, h: 1.55, color: '#ffffff' },
};

const GLASS = '#1e293b';
const TIRE = '#0f172a';
const LAMP = '#fef08a';
const RED = '#ef4444';
const BLUE = '#3b82f6';
const RIM = '#cbd5e1';

type PolyShape = {
  t: 'poly';
  p: Array<[number, number]>;
  fill: string;
  stroke: string;
  r: number;
  lw: number;
};

type LineShape = {
  t: 'line';
  p: Array<[number, number]>;
  fill: 'none';
  stroke: string;
  r: 0;
  lw: number;
};

type OvalShape = {
  t: 'oval';
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  r: 0;
  lw: number;
};

type VehicleShape = PolyShape | LineShape | OvalShape;

const poly = (
  p: Array<[number, number]>,
  fill = 'body',
  r = 0,
  stroke = TIRE
): PolyShape => ({ t: 'poly', p, fill, stroke, r, lw: 1.2 });

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 0,
  stroke = 'none'
): PolyShape =>
  poly(
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    fill,
    r,
    stroke
  );

const line = (
  p: Array<[number, number]>,
  stroke = TIRE,
  lw = 1.5
): LineShape => ({ t: 'line', p, fill: 'none', stroke, r: 0, lw });

const oval = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke = 'none',
  lw = 1.2
): OvalShape => ({ t: 'oval', x, y, w, h, fill, stroke, r: 0, lw });

function wheel(type: VehicleSubtype, x: number, d: number): OvalShape[] {
  const T = VEHICLE_TYPES[type];
  const w = d / T.l;
  const h = d / T.h;
  const y = 1 - h / 2;
  return [oval(x, y, w, h, TIRE), oval(x, y, w * 0.52, h * 0.52, RIM)];
}

function defaultTop(type: VehicleSubtype): VehicleShape[] {
  if (type === 'veh-moto' || type === 'veh-bike') {
    return [
      rect(0.32, 0, 0.36, 0.24, TIRE, 0.4),
      rect(0.32, 0.76, 0.36, 0.24, TIRE, 0.4),
      line(
        [
          [0, 0.275],
          [1, 0.275],
        ],
        TIRE,
        2.5
      ),
      rect(0.22, 0.225, 0.56, 0.65, 'body', 0.35, TIRE),
    ];
  }
  const s: VehicleShape[] = [];
  (
    [
      [-0.03, 0.15],
      [0.93, 0.15],
      [-0.03, 0.725],
      [0.93, 0.725],
    ] as Array<[number, number]>
  ).forEach(([x, y]) => s.push(rect(x, y, 0.1, 0.16, TIRE)));
  s.push(rect(0, 0, 1, 1, 'body', 0.18, TIRE));

  if (type === 'veh-truck' || type === 'veh-semi') {
    s.push(
      rect(0.09, 0.022, 0.82, 0.1, GLASS, 0.2),
      line(
        [
          [0, 0.24],
          [1, 0.24],
        ],
        '#475569',
        1.2
      )
    );
  } else if (type === 'veh-bus') {
    s.push(
      rect(0.1, 0.025, 0.8, 0.09, GLASS, 0.2),
      rect(0.15, 0.92, 0.7, 0.055, GLASS, 0.2),
      rect(0.2, 0.25, 0.6, 0.14, 'none', 0.1, '#475569'),
      rect(0.2, 0.55, 0.6, 0.14, 'none', 0.1, '#475569')
    );
  } else {
    s.push(
      rect(0.11, 0.275, 0.78, 0.22, GLASS, 0.15),
      rect(0.13, 0.71, 0.74, 0.16, GLASS, 0.15)
    );
  }
  s.push(
    rect(0.125, 0.005, 0.22, 0.03, LAMP),
    rect(0.765 - 0.11, 0.005, 0.22, 0.03, LAMP)
  );
  if (type === 'veh-police') {
    s.push(
      rect(0.325, 0.5, 0.175, 0.06, RED),
      rect(0.5, 0.5, 0.175, 0.06, BLUE)
    );
  }
  return s;
}

function defaultSide(type: VehicleSubtype): VehicleShape[] {
  const W = (x: number, d: number) => wheel(type, x, d);
  const car = (
    body: Array<[number, number]>,
    glass: Array<Array<[number, number]>>,
    lampY: number
  ): VehicleShape[] => [
    poly(body, 'body', 0.06),
    ...glass.map((g) => poly(g, GLASS, 0.03)),
    rect(0.955, lampY, 0.035, 0.09, LAMP, 0.3),
    rect(0.008, lampY, 0.028, 0.1, RED, 0.3),
  ];

  switch (type) {
    case 'veh-sedan':
    case 'veh-police': {
      const s = car(
        [
          [0.01, 0.8],
          [0, 0.5],
          [0.05, 0.43],
          [0.2, 0.39],
          [0.33, 0.04],
          [0.6, 0.03],
          [0.75, 0.39],
          [0.95, 0.47],
          [1, 0.57],
          [0.99, 0.82],
        ],
        [
          [
            [0.25, 0.39],
            [0.35, 0.1],
            [0.46, 0.09],
            [0.46, 0.39],
          ],
          [
            [0.49, 0.39],
            [0.49, 0.09],
            [0.59, 0.09],
            [0.71, 0.39],
          ],
        ],
        0.52
      );
      if (type === 'veh-police') {
        s.push(
          rect(0.4, -0.05, 0.07, 0.08, RED, 0.3),
          rect(0.47, -0.05, 0.07, 0.08, BLUE, 0.3),
          rect(0.03, 0.55, 0.92, 0.07, '#f8fafc')
        );
      }
      return [...s, ...W(0.19, 0.66), ...W(0.8, 0.66)];
    }
    case 'veh-hatch':
      return [
        ...car(
          [
            [0.01, 0.8],
            [0, 0.45],
            [0.09, 0.07],
            [0.2, 0.03],
            [0.58, 0.04],
            [0.74, 0.39],
            [0.95, 0.47],
            [1, 0.57],
            [0.99, 0.82],
          ],
          [
            [
              [0.08, 0.38],
              [0.14, 0.1],
              [0.4, 0.1],
              [0.4, 0.38],
            ],
            [
              [0.43, 0.38],
              [0.43, 0.1],
              [0.57, 0.1],
              [0.7, 0.38],
            ],
          ],
          0.52
        ),
        ...W(0.19, 0.62),
        ...W(0.8, 0.62),
      ];
    case 'veh-suv':
      return [
        ...car(
          [
            [0, 0.8],
            [0, 0.1],
            [0.05, 0.02],
            [0.63, 0.02],
            [0.74, 0.38],
            [0.97, 0.44],
            [1, 0.55],
            [0.99, 0.8],
          ],
          [
            [
              [0.05, 0.36],
              [0.06, 0.1],
              [0.27, 0.1],
              [0.27, 0.36],
            ],
            [
              [0.3, 0.36],
              [0.3, 0.1],
              [0.46, 0.1],
              [0.46, 0.36],
            ],
            [
              [0.49, 0.36],
              [0.49, 0.1],
              [0.62, 0.1],
              [0.7, 0.36],
            ],
          ],
          0.5
        ),
        ...W(0.2, 0.8),
        ...W(0.8, 0.8),
      ];
    case 'veh-truck':
      return [
        rect(0.03, 0.72, 0.92, 0.08, '#334155'),
        rect(0, 0, 0.74, 0.73, 'body', 0.02, TIRE),
        poly(
          [
            [0.76, 0.82],
            [0.76, 0.22],
            [0.93, 0.22],
            [0.99, 0.5],
            [1, 0.82],
          ],
          'body',
          0.05
        ),
        poly(
          [
            [0.85, 0.28],
            [0.925, 0.28],
            [0.97, 0.49],
            [0.85, 0.49],
          ],
          GLASS,
          0.02
        ),
        rect(0.97, 0.66, 0.025, 0.07, LAMP),
        ...W(0.13, 1.05),
        ...W(0.27, 1.05),
        ...W(0.87, 1.05),
      ];
    case 'veh-semi':
      return [
        rect(0, 0, 0.76, 0.7, 'body', 0.01, TIRE),
        rect(0.02, 0.7, 0.9, 0.07, '#334155'),
        poly(
          [
            [0.79, 0.82],
            [0.79, 0.2],
            [0.82, 0.12],
            [0.94, 0.12],
            [0.99, 0.48],
            [1, 0.82],
          ],
          'body',
          0.04
        ),
        poly(
          [
            [0.9, 0.2],
            [0.94, 0.2],
            [0.972, 0.45],
            [0.9, 0.45],
          ],
          GLASS,
          0.02
        ),
        rect(0.98, 0.66, 0.017, 0.06, LAMP),
        ...W(0.07, 1.05),
        ...W(0.15, 1.05),
        ...W(0.23, 1.05),
        ...W(0.76, 1.05),
        ...W(0.93, 1.05),
      ];
    case 'veh-bus': {
      const s: VehicleShape[] = [
        poly(
          [
            [0, 0.86],
            [0, 0.04],
            [0.02, 0],
            [0.97, 0],
            [1, 0.14],
            [1, 0.86],
          ],
          'body',
          0.06
        ),
      ];
      for (let i = 0; i < 7; i++) {
        s.push(rect(0.04 + i * 0.12, 0.14, 0.105, 0.32, GLASS, 0.12));
      }
      s.push(
        rect(0.9, 0.12, 0.085, 0.4, GLASS, 0.1),
        rect(0.885, 0.55, 0.06, 0.3, '#334155'),
        rect(0.975, 0.72, 0.022, 0.07, LAMP),
        rect(0.003, 0.68, 0.016, 0.09, RED)
      );
      return [...s, ...W(0.2, 1.0), ...W(0.79, 1.0)];
    }
    case 'veh-moto': {
      const w = 0.62 / 2.1;
      const h = 0.62 / 1.15;
      return [
        ...W(w / 2, 0.62),
        ...W(1 - w / 2, 0.62),
        line(
          [
            [w / 2, 1 - h / 2],
            [0.42, 0.65],
          ],
          '#334155',
          3
        ),
        line(
          [
            [1 - w / 2, 1 - h / 2],
            [0.7, 0.18],
            [0.64, 0.08],
          ],
          '#334155',
          3
        ),
        poly(
          [
            [0.12, 0.37],
            [0.35, 0.4],
            [0.5, 0.26],
            [0.65, 0.22],
            [0.73, 0.4],
            [0.62, 0.7],
            [0.4, 0.74],
            [0.32, 0.52],
          ],
          'body',
          0.1
        ),
        poly(
          [
            [0.2, 0.34],
            [0.45, 0.34],
            [0.44, 0.43],
            [0.22, 0.42],
          ],
          TIRE,
          0.2
        ),
        oval(0.74, 0.28, 0.06, 0.12, LAMP, TIRE),
      ];
    }
    case 'veh-bike': {
      const w = 0.66 / 1.75;
      const h = 0.66 / 1.05;
      const y = 1 - h / 2;
      const f = 1 - w / 2;
      const b = w / 2;
      return [
        oval(b, y, w, h, 'none', TIRE, 3),
        oval(f, y, w, h, 'none', TIRE, 3),
        line(
          [
            [b, y],
            [0.36, 0.3],
            [0.7, 0.28],
            [0.47, y],
            [b, y],
          ],
          'body',
          3
        ),
        line(
          [
            [0.34, 0.2],
            [0.47, y],
          ],
          'body',
          3
        ),
        line(
          [
            [f, y],
            [0.68, 0.14],
            [0.76, 0.1],
          ],
          TIRE,
          2.5
        ),
        line(
          [
            [0.28, 0.2],
            [0.4, 0.2],
          ],
          TIRE,
          4
        ),
      ];
    }
  }
}

const shapeCache = new Map<string, VehicleShape[]>();

function getShapes(type: VehicleSubtype, view: 'top' | 'side'): VehicleShape[] {
  const key = `${type}:${view}`;
  let cached = shapeCache.get(key);
  if (!cached) {
    cached = view === 'top' ? defaultTop(type) : defaultSide(type);
    shapeCache.set(key, cached);
  }
  return cached;
}

function traceShapePath(
  c: CanvasRenderingContext2D,
  s: VehicleShape,
  w: number,
  h: number
): void {
  const x0 = -w / 2;
  const y0 = -h / 2;
  c.beginPath();
  if (s.t === 'oval') {
    c.ellipse(
      x0 + s.x * w,
      y0 + s.y * h,
      Math.abs((s.w * w) / 2),
      Math.abs((s.h * h) / 2),
      0,
      0,
      Math.PI * 2
    );
    return;
  }
  const p = s.p.map(([x, y]) => [x0 + x * w, y0 + y * h] as const);
  if (s.t === 'line' || !s.r) {
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  } else {
    const rad = s.r * Math.min(w, h);
    const n = p.length;
    const mid: [number, number] = [
      (p[n - 1][0] + p[0][0]) / 2,
      (p[n - 1][1] + p[0][1]) / 2,
    ];
    c.moveTo(mid[0], mid[1]);
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n];
      const v = p[i];
      const b = p[(i + 1) % n];
      const ax = a[0] - v[0];
      const ay = a[1] - v[1];
      const bx = b[0] - v[0];
      const by = b[1] - v[1];
      const la = Math.hypot(ax, ay);
      const lb = Math.hypot(bx, by);
      const ang = Math.acos(
        Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb || 1)))
      );
      c.arcTo(
        v[0],
        v[1],
        b[0],
        b[1],
        Math.min(rad, (Math.min(la, lb) / 2) * Math.tan(ang / 2))
      );
    }
  }
  if (s.t !== 'line') c.closePath();
}

function drawVectorShapes(
  c: CanvasRenderingContext2D,
  type: VehicleSubtype,
  view: 'top' | 'side',
  w: number,
  h: number,
  fillCol: string,
  outline?: string
): void {
  const shapes = getShapes(type, view);
  const col = (v: string) => (v === 'body' ? fillCol : v);

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  shapes.forEach((s) => {
    traceShapePath(c, s, w, h);
    if (s.t !== 'line' && s.fill !== 'none') {
      c.fillStyle = col(s.fill);
      c.fill();
    }
    if (s.stroke !== 'none') {
      c.strokeStyle = s.fill === 'body' && outline ? outline : col(s.stroke);
      c.lineWidth = s.lw || 1.2;
      c.stroke();
    }
  });
  c.restore();
}

export function drawVehicleSilhouette(
  c: CanvasRenderingContext2D,
  subtype: string,
  view: 'top' | 'side',
  w: number,
  h: number,
  body?: string,
  outline?: string,
  customSrcOverride?: string,
  onAsyncLoad?: () => void
): void {
  const type = (subtype in VEHICLE_TYPES ? subtype : 'veh-sedan') as VehicleSubtype;
  const spec = VEHICLE_TYPES[type];
  const fillCol = body || spec.color;

  const customEntry = customVehicleImagesStore[type];
  const pngSrc =
    customSrcOverride || (view === 'top' ? customEntry?.topPng : customEntry?.sidePng);

  if (pngSrc) {
    const tinted = getTintedVehicleCanvas(pngSrc, fillCol, onAsyncLoad);
    if (tinted) {
      c.drawImage(tinted, -w / 2, -h / 2, w, h);
      return;
    }
  }

  drawVectorShapes(c, type, view, w, h, fillCol, outline);
}

/**
 * Renders a white-bodied PNG template of a vehicle view with transparent background
 * ("Branco = cor do veículo") so the user can edit or replace it and re-upload.
 */
export function renderBaseVehiclePngDataUrl(
  subtype: string,
  view: 'top' | 'side'
): string {
  const type = (subtype in VEHICLE_TYPES ? subtype : 'veh-sedan') as VehicleSubtype;
  const T = VEHICLE_TYPES[type];
  const mw = view === 'top' ? T.w : T.l;
  const mh = view === 'top' ? T.l : T.h;
  const k = 1000 / Math.max(mw, mh);
  const w = Math.round(mw * k);
  const h = Math.round(mh * k);
  const m = 80;
  const cn = document.createElement('canvas');
  cn.width = w + m * 2;
  cn.height = h + m * 2;
  const c = cn.getContext('2d');
  if (!c) return '';
  c.translate(cn.width / 2, cn.height / 2);
  c.scale(4, 4);
  drawVectorShapes(c, type, view, w / 4, h / 4, '#ffffff');
  return cn.toDataURL('image/png');
}

export function drawVehiclePreviewCanvas(
  canvas: HTMLCanvasElement,
  subtype: string,
  view: 'top' | 'side',
  body?: string,
  cw = 112,
  ch = 44,
  onAsyncLoad?: () => void,
  customSrcOverride?: string
): void {
  const type = (subtype in VEHICLE_TYPES ? subtype : 'veh-sedan') as VehicleSubtype;
  const T = VEHICLE_TYPES[type];
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.scale(dpr, dpr);
  const across = view === 'top' ? T.w : T.h;
  const k = Math.min((cw - 8) / T.l, (ch - 8) / across);
  c.translate(cw / 2, ch / 2);
  if (view === 'top') {
    c.rotate(Math.PI / 2);
    drawVehicleSilhouette(
      c,
      type,
      view,
      T.w * k,
      T.l * k,
      body,
      undefined,
      customSrcOverride,
      onAsyncLoad
    );
  } else {
    drawVehicleSilhouette(
      c,
      type,
      view,
      T.l * k,
      T.h * k,
      body,
      undefined,
      customSrcOverride,
      onAsyncLoad
    );
  }
}

export function mapVeiculoTipoToSubtype(tipoStr = '', descStr = ''): VehicleSubtype {
  const text = `${tipoStr} ${descStr}`.toLowerCase();
  if (/(viatura|pol[ií]cia|prf|pm|bombeir|ambul[aâ]ncia)/i.test(text)) return 'veh-police';
  if (/(bicicleta|bike|ciclomotor)/i.test(text)) return 'veh-bike';
  if (/(moto|motocicleta|motoneta|cg\s|biz|bros|fazer|titan|factor|xtz|pop\s*1)/i.test(text))
    return 'veh-moto';
  if (/(carreta|semirreboque|semi-reboque|reboque|bitrem|rodotrem|cavalo mec)/i.test(text))
    return 'veh-semi';
  if (/(caminh[aã]o|ca[cç]amba|bau|ba[uú]|truck|cargo|constellation|atego|accelo)/i.test(text))
    return 'veh-truck';
  if (/([oô]nibus|micro-?[oô]nibus|coletivo|van|sprinter|ducato|master|kombi)/i.test(text))
    return 'veh-bus';
  if (/(suv|caminhonete|camionete|pickup|pick-up|hilux|amarok|ranger|s10|toro|strada|saveiro|compass|renegade|creta|hr-v|t-cross|sw4|trailblazer|frontier|l200|triton)/i.test(text))
    return 'veh-suv';
  if (/(hatch|gol|uno|palio|celta|argo|onix|hb20|polo|fiesta|ka\b|fox|sandero|kwid|mobi|march|up!|up\b|corsa|c3|208|yaris\s*hatch)/i.test(text))
    return 'veh-hatch';
  return 'veh-sedan';
}

export function mapColorNameToHex(colorName = '', fallback = '#3b82f6'): string {
  const clean = colorName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!clean) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(clean)) return clean;

  if (clean.includes('branc')) return '#f8fafc';
  if (clean.includes('pret')) return '#1e293b';
  if (clean.includes('prat')) return '#cbd5e1';
  if (clean.includes('cinz') || clean.includes('grafite') || clean.includes('chumbo'))
    return '#64748b';
  if (clean.includes('vermelh') || clean.includes('rubi')) return '#dc2626';
  if (clean.includes('vinh') || clean.includes('bordo') || clean.includes('bordô'))
    return '#7f1d1d';
  if (clean.includes('azul')) return '#2563eb';
  if (clean.includes('verd')) return '#16a34a';
  if (clean.includes('amarel')) return '#eab308';
  if (clean.includes('laranj')) return '#f97316';
  if (clean.includes('marrom') || clean.includes('cafe')) return '#78350f';
  if (clean.includes('bege') || clean.includes('champanhe') || clean.includes('dourad'))
    return '#d6c39c';
  if (clean.includes('rox') || clean.includes('violeta') || clean.includes('lilas'))
    return '#7c3aed';
  if (clean.includes('rosa')) return '#ec4899';

  return fallback;
}
