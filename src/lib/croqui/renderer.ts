import type {
  CroquiBackgroundMeta,
  CroquiCustomTexture,
  CroquiLayer,
  CroquiObject,
  CroquiPoint,
  CroquiReportMeta,
} from '../../types/forensic';
import { generateCroquiId } from './library';
import {
  drawVehicleSilhouette,
  getTintedVehicleCanvas,
  VEHICLE_TYPES,
  type VehicleSubtype,
} from './silhuetas';
import { makeTexturePattern } from './textures';

export const STAMP_W = 310;
export const STAMP_H = 148;
export const LEGEND_W = 260;
export const LEGEND_ROW_H = 19;

export interface CroquiCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface CroquiGridConfig {
  visible: boolean;
  snap: boolean;
  stepMeters: number;
  color: string;
  alpha: number;
}

export interface CroquiRenderContextState {
  objects: CroquiObject[];
  selectedIds: string[];
  layers: CroquiLayer[];
  camera: CroquiCamera;
  scale: { ppm: number; unit: string };
  grid: CroquiGridConfig;
  background: CroquiBackgroundMeta & { image?: HTMLImageElement | null };
  report: CroquiReportMeta;
  textures: Record<string, CroquiCustomTexture>;
  tool: string;
}

export interface CroquiInteractionOverlay {
  tempObject?: CroquiObject | null;
  polyPoints: CroquiPoint[];
  currentWorld: CroquiPoint;
  startWorld: CroquiPoint;
  mode: string | null;
  calibratePoints: CroquiPoint[];
  snapGuides: Array<{ type: 'v' | 'h'; pos: number }>;
}

const customImgCache = new Map<string, HTMLImageElement>();

export function getCustomImageElement(
  dataUrl: string | undefined,
  onLoad?: () => void
): HTMLImageElement | null {
  if (!dataUrl) return null;
  let img = customImgCache.get(dataUrl);
  if (!img) {
    img = new Image();
    img.onload = () => onLoad?.();
    img.src = dataUrl;
    customImgCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function isReportObject(o: CroquiObject | null | undefined): boolean {
  return Boolean(o && (o.type === 'stamp' || o.type === 'legend'));
}

export interface LegendEntry {
  tag: string;
  color: string;
  text: string;
}

export function getLegendEntries(
  objects: CroquiObject[],
  report?: CroquiReportMeta
): LegendEntry[] {
  const entries: LegendEntry[] = [];
  for (const o of objects) {
    if (o.isVehicle) {
      entries.push({
        tag: o.tag || 'V?',
        color: o.fill || '#3b82f6',
        text: `${o.model || o.name || 'Veículo'} ${o.plate ? `[${o.plate}]` : ''}`.trim(),
      });
    } else if (o.isEvidence) {
      entries.push({
        tag: o.tag || '•',
        color: o.fill || '#ef4444',
        text: o.desc || o.name || 'Vestígio',
      });
    }
  }
  if (Array.isArray(report?.customLegendItems)) {
    for (const item of report.customLegendItems) {
      if (!item || (!item.tag && !item.text)) continue;
      entries.push({
        tag: item.tag || '•',
        color: item.color || '#3b82f6',
        text: item.text || 'Item da legenda',
      });
    }
  }
  return entries;
}

export function legendBaseHeight(
  objects: CroquiObject[],
  report?: CroquiReportMeta
): number {
  return 38 + Math.max(getLegendEntries(objects, report).length, 1) * LEGEND_ROW_H;
}

export function reportBaseSize(
  type: 'stamp' | 'legend',
  objects: CroquiObject[],
  report?: CroquiReportMeta
): { w: number; h: number } {
  return type === 'stamp'
    ? { w: STAMP_W, h: STAMP_H }
    : { w: LEGEND_W, h: legendBaseHeight(objects, report) };
}

export function syncReportObjects(
  objects: CroquiObject[],
  report: CroquiReportMeta
): { showStamp: boolean; showLegend: boolean } {
  let hasStamp = false;
  let hasLegend = false;
  for (const o of objects) {
    if (o.type !== 'stamp' && o.type !== 'legend') continue;
    if (o.type === 'stamp') hasStamp = true;
    else hasLegend = true;
    const base = reportBaseSize(o.type, objects, report);
    const newH = base.h * (o.width / base.w);
    if (Math.abs(newH - o.height) > 0.01) {
      const dy = (newH - o.height) / 2;
      const r = ((o.rotation || 0) * Math.PI) / 180;
      o.x += -Math.sin(r) * dy;
      o.y += Math.cos(r) * dy;
      o.height = newH;
    }
  }
  report.showStamp = hasStamp;
  report.showLegend = hasLegend;
  return { showStamp: hasStamp, showLegend: hasLegend };
}

export function createReportObject(
  kind: 'stamp' | 'legend',
  camera: CroquiCamera,
  objects: CroquiObject[],
  report: CroquiReportMeta,
  anchorRightEdgeWorld?: { x: number; y: number }
): CroquiObject {
  const z = camera.zoom || 1;
  const key = kind === 'stamp' ? 'stampGeom' : 'legendGeom';
  const saved = report[key];
  const base = reportBaseSize(kind, objects, report);
  const obj: CroquiObject = {
    id: generateCroquiId(),
    type: kind,
    name: kind === 'stamp' ? 'Carimbo Técnico' : 'Legenda Automática',
    layer: 'texts',
    x: 0,
    y: 0,
    width: base.w / z,
    height: base.h / z,
    rotation: 0,
    fill: '#ffffff',
    stroke: '#0f172a',
    strokeWidth: 1.5,
    opacity: 1,
    locked: false,
  };

  if (saved && saved.width) {
    obj.x = saved.x;
    obj.y = saved.y;
    obj.width = saved.width;
    obj.height = base.h * (saved.width / base.w);
    obj.rotation = saved.rotation || 0;
  } else if (anchorRightEdgeWorld) {
    obj.x = anchorRightEdgeWorld.x + obj.width / 2;
    obj.y = anchorRightEdgeWorld.y + obj.height / 2;
  } else {
    const stamp = objects.find((o) => o.type === 'stamp');
    if (kind === 'legend' && stamp) {
      obj.x = stamp.x - stamp.width / 2 + obj.width / 2;
      obj.y = stamp.y + stamp.height / 2 + 16 / z + obj.height / 2;
    } else {
      const topLeft = screenToWorld(20, kind === 'legend' ? 20 + STAMP_H + 16 : 20, camera);
      obj.x = topLeft.x + obj.width / 2;
      obj.y = topLeft.y + obj.height / 2;
    }
  }

  return obj;
}

export function setVehicleSideView(obj: CroquiObject, on: boolean): void {
  if (Boolean(obj.sideMain) === on) return;
  const sub = obj.subtype as VehicleSubtype | undefined;
  const T = sub && sub in VEHICLE_TYPES ? VEHICLE_TYPES[sub] : null;
  if (on) {
    obj.topShape = { ratio: obj.width / Math.max(1, obj.height), rotation: obj.rotation || 0 };
    const len = obj.height;
    obj.width = len;
    obj.height = T ? (len * T.h) / T.l : len * 0.36;
    obj.rotation = 0;
  } else {
    const top = obj.topShape || { ratio: T ? T.w / T.l : 0.42, rotation: 0 };
    const len = obj.width;
    obj.height = len;
    obj.width = len * top.ratio;
    obj.rotation = top.rotation;
    delete obj.topShape;
  }
  obj.sideMain = on;
}

export function screenToWorld(
  sx: number,
  sy: number,
  camera: CroquiCamera
): CroquiPoint {
  return {
    x: (sx - camera.x) / camera.zoom,
    y: (sy - camera.y) / camera.zoom,
  };
}

export function worldToLocal(
  wx: number,
  wy: number,
  obj: CroquiObject
): CroquiPoint {
  const dx = wx - obj.x;
  const dy = wy - obj.y;
  const rad = (-(obj.rotation || 0) * Math.PI) / 180;
  return {
    x: dx * Math.cos(rad) - dy * Math.sin(rad),
    y: dx * Math.sin(rad) + dy * Math.cos(rad),
  };
}

export function applyGridSnap(
  val: number,
  grid: CroquiGridConfig,
  ppm: number
): number {
  if (!grid.snap) return val;
  const stepPx = grid.stepMeters * ppm;
  return Math.round(val / stepPx) * stepPx;
}

export function hitTestObject(
  wx: number,
  wy: number,
  obj: CroquiObject,
  zoom: number
): boolean {
  const local = worldToLocal(wx, wy, obj);
  const pad = Math.max(8 / zoom, 6);
  return (
    Math.abs(local.x) <= obj.width / 2 + pad &&
    Math.abs(local.y) <= obj.height / 2 + pad
  );
}

export type HandleName =
  | 'rotate'
  | 'nw'
  | 'n'
  | 'ne'
  | 'w'
  | 'e'
  | 'sw'
  | 's'
  | 'se';

export function hitTestHandles(
  wx: number,
  wy: number,
  obj: CroquiObject,
  zoom: number
): HandleName | null {
  if (obj.locked) return null;
  const local = worldToLocal(wx, wy, obj);
  const hw = obj.width / 2;
  const hh = obj.height / 2;
  const tol = 11 / zoom;

  const rotDist = 24 / zoom;
  if (Math.hypot(local.x, local.y - (-hh - rotDist)) <= tol) {
    return 'rotate';
  }

  const handles: Array<{ name: HandleName; x: number; y: number }> = [
    { name: 'nw', x: -hw, y: -hh },
    { name: 'n', x: 0, y: -hh },
    { name: 'ne', x: hw, y: -hh },
    { name: 'w', x: -hw, y: 0 },
    { name: 'e', x: hw, y: 0 },
    { name: 'sw', x: -hw, y: hh },
    { name: 's', x: 0, y: hh },
    { name: 'se', x: hw, y: hh },
  ];
  for (const h of handles) {
    if (Math.abs(local.x - h.x) <= tol && Math.abs(local.y - h.y) <= tol) {
      return h.name;
    }
  }
  return null;
}

function drawStampContent(
  c: CanvasRenderingContext2D,
  s: number,
  report: CroquiReportMeta,
  ppm: number
): void {
  const w = STAMP_W;
  const h = STAMP_H;

  c.save();
  c.fillStyle = 'rgba(255, 255, 255, 0.96)';
  c.strokeStyle = '#0f172a';
  c.lineWidth = 1.5;
  c.setLineDash([]);
  c.fillRect(0, 0, w, h);
  c.strokeRect(0, 0, w, h);

  c.fillStyle = '#004258';
  c.fillRect(0, 0, w, 24);
  c.fillStyle = '#ffffff';
  c.font = 'bold 10px Inter, sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText((report.org || '').substring(0, 52), 8, 12);

  c.fillStyle = '#0f172a';
  c.font = 'bold 10px Inter, sans-serif';
  c.fillText(`DEMANDA: ${report.caseNum}`, 8, 38);
  c.font = '10px Inter, sans-serif';
  c.fillText(`DATA/HORA: ${report.date}`, 8, 54);
  c.fillText(`LOCAL: ${(report.location || '').substring(0, 40)}`, 8, 70);
  c.fillText(`PERITO: ${(report.expert || '').substring(0, 50)}`, 8, 86);

  c.strokeStyle = '#cbd5e1';
  c.beginPath();
  c.moveTo(6, 112);
  c.lineTo(w - 6, 112);
  c.stroke();

  c.fillStyle = '#475569';
  c.font = 'italic 9px Inter, sans-serif';
  c.fillText(`OBS: ${(report.notes || '').substring(0, 48)}`, 8, 124);

  const cands = [0.5, 1, 2, 5, 10, 20, 50, 100];
  let meters = cands[0];
  cands.forEach((m) => {
    if ((m * ppm) / Math.max(0.05, s) <= 150) meters = m;
  });
  const barLocal = Math.min((meters * ppm) / Math.max(0.05, s), 180);
  c.fillStyle = '#0f172a';
  c.fillRect(8, 136, barLocal, 4);
  c.font = 'bold 8px "JetBrains Mono", monospace';
  c.fillText(`${meters} m`, 14 + barLocal, 138);
  c.restore();
}

function drawLegendContent(
  c: CanvasRenderingContext2D,
  objects: CroquiObject[],
  report?: CroquiReportMeta
): void {
  const entries = getLegendEntries(objects, report);
  const w = LEGEND_W + 5;
  const h = legendBaseHeight(objects, report);

  c.save();
  c.fillStyle = 'rgba(255, 255, 255, 0.96)';
  c.strokeStyle = '#0f172a';
  c.lineWidth = 1.5;
  c.setLineDash([]);
  c.fillRect(0, 0, w, h);
  c.strokeRect(0, 0, w, h);

  c.fillStyle = '#1e293b';
  c.fillRect(0, 0, w, 22);
  c.fillStyle = '#ffffff';
  c.font = 'bold 10px Inter, sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText((report?.legendTitle?.trim() || 'LEGENDA').substring(0, 38), 8, 11);

  if (entries.length === 0) {
    c.fillStyle = '#64748b';
    c.font = 'italic 10px Inter, sans-serif';
    c.fillText('(nenhum veículo ou vestígio)', 8, 32);
  }

  entries.forEach((item, i) => {
    const y = 32 + i * LEGEND_ROW_H;
    c.fillStyle = item.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 1;
    c.fillRect(8, y - 6, 14, 12);
    c.strokeRect(8, y - 6, 14, 12);

    c.fillStyle = '#0f172a';
    c.font = 'bold 10px "JetBrains Mono", monospace';
    c.fillText(`${item.tag}:`, 28, y);

    c.font = '10px Inter, sans-serif';
    c.fillText(item.text.substring(0, 42), 58, y);
  });

  c.restore();
}

function renderTextObject(c: CanvasRenderingContext2D, obj: CroquiObject): void {
  const text = obj.text || 'Texto Técnico';
  const lines = text.split('\n');
  const size = obj.fontSize || 14;
  const family = obj.fontFamily || 'Inter, sans-serif';
  const weight = obj.bold ? 'bold ' : '';
  const style = obj.italic ? 'italic ' : '';
  c.font = `${style}${weight}${size}px ${family}`;

  const lineHeight = size * 1.25;
  let maxW = 0;
  for (const l of lines) {
    const m = c.measureText(l).width;
    if (m > maxW) maxW = m;
  }

  obj.width = Math.max(40, maxW + 16);
  obj.height = Math.max(24, lines.length * lineHeight + 10);
  const hw = obj.width / 2;
  const hh = obj.height / 2;

  if (obj.hasBg) {
    c.fillStyle = 'rgba(255, 255, 255, 0.94)';
    c.strokeStyle = obj.stroke || '#0f172a';
    c.lineWidth = 1.2;
    c.fillRect(-hw, -hh, obj.width, obj.height);
    c.strokeRect(-hw, -hh, obj.width, obj.height);
  }

  c.fillStyle = obj.fill || '#0f172a';
  c.textBaseline = 'top';
  const align = obj.textAlign || 'center';
  c.textAlign = align;

  lines.forEach((lineText, idx) => {
    const tx = align === 'left' ? -hw + 8 : align === 'right' ? hw - 8 : 0;
    const ty = -hh + 5 + idx * lineHeight;
    c.fillText(lineText, tx, ty);
    if (obj.underline) {
      const lw = c.measureText(lineText).width;
      const ux =
        align === 'left' ? tx : align === 'right' ? tx - lw : tx - lw / 2;
      c.beginPath();
      c.moveTo(ux, ty + size + 1);
      c.lineTo(ux + lw, ty + size + 1);
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 1;
      c.stroke();
    }
  });
}

function renderDimensionObject(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  ppm: number
): void {
  const lenPx = obj.width;
  const hw = lenPx / 2;
  const color = obj.stroke || '#dc2626';
  const decimals = obj.decimals !== undefined ? Number(obj.decimals) : 2;
  const meters = lenPx / ppm;
  const label =
    obj.manualText && obj.manualText.trim() !== ''
      ? obj.manualText.trim()
      : `${meters.toFixed(decimals).replace('.', ',')} m`;

  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 1.5;

  const extH = 14;
  c.beginPath();
  c.moveTo(-hw, -extH);
  c.lineTo(-hw, extH);
  c.moveTo(hw, -extH);
  c.lineTo(hw, extH);
  c.moveTo(-hw, 0);
  c.lineTo(hw, 0);
  c.stroke();

  const arrowSize = 7;
  c.beginPath();
  c.moveTo(-hw, 0);
  c.lineTo(-hw + arrowSize, -arrowSize * 0.5);
  c.lineTo(-hw + arrowSize, arrowSize * 0.5);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(hw, 0);
  c.lineTo(hw - arrowSize, -arrowSize * 0.5);
  c.lineTo(hw - arrowSize, arrowSize * 0.5);
  c.closePath();
  c.fill();

  c.save();
  if (obj.keepHorizontal) {
    c.rotate((-(obj.rotation || 0) * Math.PI) / 180);
  } else if (obj.rotation > 90 || obj.rotation < -90) {
    c.rotate(Math.PI);
  }

  c.font = 'bold 12px "JetBrains Mono", monospace';
  const tm = c.measureText(label);
  const padX = 5;
  const boxW = tm.width + padX * 2;
  const boxH = 18;

  c.fillStyle = '#ffffff';
  c.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);

  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, 0, 1);
  c.restore();
}

function renderVehicleTagBadge(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  w: number
): void {
  if (!obj.tag) return;
  c.save();
  c.rotate((-(obj.rotation || 0) * Math.PI) / 180);
  const fontSize = Math.max(11, Math.min(15, w * 0.45));
  c.font = `bold ${fontSize}px Inter, sans-serif`;
  const tw = c.measureText(obj.tag).width + 8;
  c.fillStyle = 'rgba(15, 23, 42, 0.88)';
  c.beginPath();
  if (typeof c.roundRect === 'function') {
    c.roundRect(-tw / 2, -fontSize * 0.65, tw, fontSize * 1.3, 4);
  } else {
    c.rect(-tw / 2, -fontSize * 0.65, tw, fontSize * 1.3);
  }
  c.fill();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(obj.tag, 0, 1);
  c.restore();
}

function renderVehicleObject(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  onAsyncAssetLoad?: () => void
): void {
  const customOverride = obj.sideMain
    ? obj.customSideDataUrl
    : obj.customTopDataUrl;
  c.save();
  if (obj.sideMain && obj.sideFlip) c.scale(-1, 1);
  drawVehicleSilhouette(
    c,
    obj.subtype || 'veh-sedan',
    obj.sideMain ? 'side' : 'top',
    w,
    h,
    fill,
    stroke,
    customOverride,
    onAsyncAssetLoad
  );
  c.restore();

  renderVehicleTagBadge(c, obj, w);
}

function renderLibrarySymbol(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  w: number,
  h: number,
  hw: number,
  hh: number,
  fill: string | CanvasPattern,
  stroke: string,
  ppm: number,
  onAsyncAssetLoad?: () => void
): void {
  const sub = obj.subtype || '';

  // --- A. VIÁRIOS ---
  if (sub === 'road-single' || sub === 'single-lane') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    if (sub === 'single-lane') {
      c.strokeStyle = stroke;
      c.beginPath();
      c.moveTo(-hw, -hh);
      c.lineTo(-hw, hh);
      c.moveTo(hw, -hh);
      c.lineTo(hw, hh);
      c.stroke();
    }
  } else if (sub === 'median') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    const r = Math.min(hw, hh * 0.35);
    c.beginPath();
    if (typeof c.roundRect === 'function') {
      c.roundRect(-hw, -hh, w, h, r);
    } else {
      c.rect(-hw, -hh, w, h);
    }
    c.fill();
    c.stroke();
  } else if (sub === 'island') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.beginPath();
    c.moveTo(-hw, hh);
    c.quadraticCurveTo(0, -hh * 1.4, hw, hh);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#facc15';
    c.beginPath();
    c.moveTo(-hw * 0.45, hh * 0.7);
    c.lineTo(-hw * 0.15, 0);
    c.moveTo(0, hh * 0.7);
    c.lineTo(hw * 0.25, 0.15 * hh);
    c.stroke();
  } else if (sub === 'u-turn') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h * 0.34);
    c.fillRect(-hw, hh - h * 0.34, w, h * 0.34);
    c.fillRect(-hw * 0.32, -hh, w * 0.64, h);
    c.fillStyle = '#86efac';
    c.strokeStyle = stroke;
    c.fillRect(-hw * 0.18, -hh * 0.32, w * 0.36, h * 0.64);
    c.strokeRect(-hw * 0.18, -hh * 0.32, w * 0.36, h * 0.64);
  } else if (sub === 'ramp') {
    c.fillStyle = fill;
    c.fillRect(-hw, 0, w, hh);
    c.beginPath();
    c.moveTo(-hw * 0.4, 0);
    c.quadraticCurveTo(-hw * 0.15, -hh * 0.25, 0, -hh);
    c.lineTo(hw * 0.45, -hh);
    c.quadraticCurveTo(hw * 0.35, -hh * 0.25, hw * 0.65, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = stroke;
    c.stroke();
  } else if (sub === 'road-double') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    const cw = w * 0.14;
    c.fillStyle = '#22c55e';
    c.fillRect(-cw / 2, -hh, cw, h);
    c.strokeStyle = '#cbd5e1';
    c.strokeRect(-cw / 2, -hh, cw, h);
  } else if (sub === 'cross-plus') {
    const arm = w * 0.44;
    c.fillStyle = fill;
    c.fillRect(-arm / 2, -hh, arm, h);
    c.fillRect(-hw, -arm / 2, w, arm);
  } else if (sub === 'cross-t') {
    const arm = Math.min(w, h) * 0.48;
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, arm);
    c.fillRect(-arm / 2, -hh + arm, arm, h - arm);
  } else if (sub === 'cross-y') {
    const arm = w * 0.28;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-arm / 2, hh);
    c.lineTo(-arm / 2, 0);
    c.lineTo(-hw, -hh);
    c.lineTo(-hw + arm, -hh);
    c.lineTo(0, -arm * 0.4);
    c.lineTo(hw - arm, -hh);
    c.lineTo(hw, -hh);
    c.lineTo(arm / 2, 0);
    c.lineTo(arm / 2, hh);
    c.closePath();
    c.fill();
  } else if (sub === 'roundabout') {
    const rOuter = Math.min(hw, hh);
    const rInner = rOuter * 0.45;
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, 0, rOuter, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#22c55e';
    c.beginPath();
    c.arc(0, 0, rInner, 0, Math.PI * 2);
    c.fill();
  } else if (sub === 'road-curve') {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-hw, hh);
    c.arc(-hw, hh, w, -Math.PI / 2, 0);
    c.lineTo(-hw, hh);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-hw, hh);
    c.arc(-hw, hh, w * 0.35, -Math.PI / 2, 0);
    c.lineTo(-hw, hh);
    c.fill();
  } else if (sub === 'shoulder' || sub === 'bike-lane') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    c.strokeStyle = stroke;
    c.strokeRect(-hw, -hh, w, h);
  } else if (sub === 'speed-bump') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    c.fillStyle = '#0f172a';
    const stripes = 6;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 2) {
      c.fillRect(-hw + i * sw, -hh, sw, h);
    }
  } else if (sub === 'lane-line') {
    const lc =
      obj.fill && obj.fill !== 'transparent' ? obj.fill : '#ffffff';
    c.fillStyle = lc;
    if (obj.lineStyle === 'dashed') {
      const dash = 2 * ppm;
      const gap = 2 * ppm;
      for (let y = -hh; y < hh - 0.01; y += dash + gap) {
        c.fillRect(-hw, y, w, Math.min(dash, hh - y));
      }
    } else {
      c.fillRect(-hw, -hh, w, h);
    }
  }

  // --- B. URBANOS ---
  else if (sub === 'passeio') {
    const r = Math.max(1, Math.min(hw, h * 0.4));
    c.beginPath();
    c.moveTo(-hw, hh);
    c.lineTo(-hw, -hh + r);
    c.ellipse(0, -hh + r, hw, r, 0, Math.PI, 2 * Math.PI);
    c.lineTo(hw, hh);
    c.ellipse(0, hh, hw, r, 0, 0, Math.PI, true);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = stroke;
    c.stroke();
  } else if (
    sub === 'sidewalk' ||
    sub === 'house' ||
    sub === 'commercial' ||
    sub === 'wall' ||
    sub === 'bus-stop' ||
    sub === 'kiosk'
  ) {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    c.strokeStyle = stroke;
    c.strokeRect(-hw, -hh, w, h);
    if (sub === 'house' || sub === 'commercial' || sub === 'kiosk') {
      c.beginPath();
      c.moveTo(-hw, -hh);
      c.lineTo(hw, hh);
      c.moveTo(hw, -hh);
      c.lineTo(-hw, hh);
      c.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      c.stroke();
    }
  } else if (sub === 'curb') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w * 0.45, h);
    c.fillStyle = '#cbd5e1';
    c.fillRect(-hw + w * 0.45, -hh, w * 0.55, h);
    c.strokeStyle = stroke;
    c.strokeRect(-hw, -hh, w, h);
  } else if (sub === 'plaza' || sub === 'garden') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.fillRect(-hw, -hh, w, h);
    c.strokeRect(-hw, -hh, w, h);
    c.fillStyle = '#22c55e';
    c.beginPath();
    c.arc(-hw * 0.45, -hh * 0.35, Math.min(hw, hh) * 0.24, 0, Math.PI * 2);
    c.arc(hw * 0.45, hh * 0.35, Math.min(hw, hh) * 0.24, 0, Math.PI * 2);
    c.fill();
    if (sub === 'plaza') {
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.arc(0, 0, Math.min(hw, hh) * 0.28, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  } else if (sub === 'fence') {
    c.strokeStyle = stroke;
    c.setLineDash([6, 4]);
    c.beginPath();
    c.moveTo(-hw, 0);
    c.lineTo(hw, 0);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = fill;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.arc((hw * i) / 2.2, 0, Math.max(2.5, hh * 0.55), 0, Math.PI * 2);
      c.fill();
    }
  } else if (sub === 'gate') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w * 0.1, h);
    c.fillRect(hw - w * 0.1, -hh, w * 0.1, h);
    c.strokeStyle = stroke;
    c.lineWidth = Math.max(2, h * 0.28);
    c.beginPath();
    c.moveTo(-hw + w * 0.1, 0);
    c.lineTo(hw - w * 0.1, 0);
    c.stroke();
  } else if (sub === 'crosswalk') {
    const bars = 7;
    const step = w / (bars * 2 - 1);
    c.fillStyle = fill;
    for (let i = 0; i < bars; i++) {
      c.fillRect(-hw + i * step * 2, -hh, step, h);
    }
  } else if (sub === 'pole') {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, 0, hw, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-hw, -hh);
    c.lineTo(hw, hh);
    c.moveTo(hw, -hh);
    c.lineTo(-hw, hh);
    c.stroke();
  } else if (sub === 'tree') {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, 0, hw, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#78350f';
    c.beginPath();
    c.arc(0, 0, hw * 0.2, 0, Math.PI * 2);
    c.fill();
  } else if (sub === 'manhole') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    c.strokeRect(-hw, -hh, w, h);
    c.beginPath();
    c.arc(0, 0, hw * 0.7, 0, Math.PI * 2);
    c.stroke();
  }

  // --- C. SINALIZAÇÃO ---
  else if (sub === 'sign-stop') {
    c.fillStyle = '#dc2626';
    c.strokeStyle = '#ffffff';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * hw;
      const py = Math.sin(a) * hh;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = `bold ${Math.max(8, h * 0.32)}px Inter, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('PARE', 0, 1);
  } else if (sub === 'sign-yield') {
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#dc2626';
    c.lineWidth = Math.max(2, w * 0.14);
    c.beginPath();
    c.moveTo(-hw, -hh * 0.8);
    c.lineTo(hw, -hh * 0.8);
    c.lineTo(0, hh);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (sub === 'sign-speed') {
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#dc2626';
    c.lineWidth = Math.max(2, w * 0.14);
    c.beginPath();
    c.arc(0, 0, hw * 0.9, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#0f172a';
    c.font = `bold ${Math.max(9, h * 0.42)}px Inter, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(obj.tag || '60', 0, 1);
  } else if (sub === 'sign-warn') {
    c.fillStyle = '#facc15';
    c.strokeStyle = '#0f172a';
    c.beginPath();
    c.moveTo(0, -hh);
    c.lineTo(hw, 0);
    c.lineTo(0, hh);
    c.lineTo(-hw, 0);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (sub === 'traffic-light') {
    c.fillStyle = '#1e293b';
    c.fillRect(-hw, -hh, w, h);
    ['#ef4444', '#facc15', '#22c55e'].forEach((col, idx) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(0, -hh * 0.6 + idx * hh * 0.6, hw * 0.55, 0, Math.PI * 2);
      c.fill();
    });
  } else if (sub === 'arrow-straight' || sub === 'arrow-turn') {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, -hh);
    c.lineTo(hw, -hh + h * 0.3);
    c.lineTo(hw * 0.35, -hh + h * 0.3);
    c.lineTo(hw * 0.35, hh);
    c.lineTo(-hw * 0.35, hh);
    c.lineTo(-hw * 0.35, -hh + h * 0.3);
    c.lineTo(-hw, -hh + h * 0.3);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (sub === 'zebra-island') {
    c.strokeStyle = typeof fill === 'string' ? fill : '#facc15';
    c.strokeRect(-hw, -hh, w, h);
    c.beginPath();
    for (let y = -hh; y < hh; y += 12) {
      c.moveTo(-hw, y);
      c.lineTo(hw, Math.min(hh, y + 12));
    }
    c.stroke();
  } else if (sub === 'parking-box') {
    c.strokeStyle = stroke;
    c.strokeRect(-hw, -hh, w, h);
  } else if (sub === 'cone') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.beginPath();
    c.arc(0, 0, hw * 0.9, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, hw * 0.45, 0, Math.PI * 2);
    c.fill();
  } else if (sub === 'barrier') {
    c.fillStyle = fill;
    c.fillRect(-hw, -hh, w, h);
    c.fillStyle = '#0f172a';
    const stripes = 5;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 2) {
      c.fillRect(-hw + i * sw, -hh, sw, h);
    }
    c.strokeStyle = stroke;
    c.strokeRect(-hw, -hh, w, h);
  } else if (sub === 'double-yellow') {
    const col = typeof fill === 'string' && fill !== 'transparent' ? fill : '#facc15';
    c.fillStyle = col;
    const barW = Math.max(1.5, w * 0.34);
    c.fillRect(-hw, -hh, barW, h);
    c.fillRect(hw - barW, -hh, barW, h);
  }

  // --- D. VEÍCULOS ---
  else if (sub.startsWith('veh-')) {
    renderVehicleObject(
      c,
      obj,
      w,
      h,
      typeof fill === 'string' ? fill : '#3b82f6',
      stroke,
      onAsyncAssetLoad
    );
  }

  // --- E. ELEMENTOS PERICIAIS ---
  else if (sub === 'ev-brake' || sub === 'ev-skid') {
    c.strokeStyle = typeof fill === 'string' ? fill : '#1e293b';
    c.lineWidth = Math.max(2, w * 0.14);
    if (sub === 'ev-skid') c.setLineDash([10, 6]);
    c.beginPath();
    c.moveTo(-hw * 0.65, -hh);
    c.lineTo(-hw * 0.65, hh);
    c.moveTo(hw * 0.65, -hh);
    c.lineTo(hw * 0.65, hh);
    c.stroke();
    c.setLineDash([]);
  } else if (sub === 'ev-glass') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    const shards: Array<[number, number, number]> = [
      [-0.4, -0.3, 0.25],
      [0.2, -0.5, 0.2],
      [0.4, 0.1, 0.28],
      [-0.2, 0.35, 0.22],
      [0.0, 0.0, 0.18],
      [-0.5, 0.2, 0.15],
    ];
    shards.forEach(([sx, sy, sr]) => {
      c.beginPath();
      c.moveTo(sx * w, (sy - sr) * h);
      c.lineTo((sx + sr) * w, (sy + sr * 0.5) * h);
      c.lineTo((sx - sr) * w, (sy + sr) * h);
      c.closePath();
      c.fill();
      c.stroke();
    });
  } else if (sub === 'ev-fluid') {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0, 0, hw * 0.9, hh * 0.75, 0.3, 0, Math.PI * 2);
    c.ellipse(hw * 0.3, hh * 0.2, hw * 0.5, hh * 0.4, -0.4, 0, Math.PI * 2);
    c.fill();
  } else if (sub === 'ev-impact') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    const spikes = 10;
    c.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? hw : hw * 0.45;
      const a = (Math.PI / spikes) * i;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = `bold ${Math.max(9, h * 0.28)}px Inter, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(obj.tag || 'PI', 0, 1);
  } else if (sub === 'ev-marker') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.beginPath();
    c.arc(0, 0, hw * 0.9, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#0f172a';
    c.font = `bold ${Math.max(10, h * 0.5)}px "JetBrains Mono", monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(obj.tag || '1', 0, 1);
  } else if (sub === 'ev-ref') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.fillRect(-hw, -hh, w, h);
    c.strokeRect(-hw, -hh, w, h);
    c.fillStyle = '#ffffff';
    c.font = `bold ${Math.max(10, h * 0.45)}px Inter, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(obj.tag || 'PR', 0, 1);
  } else if (sub === 'ev-traj-pre' || sub === 'ev-traj-post') {
    c.save();
    c.strokeStyle = typeof fill === 'string' ? fill : '#2563eb';
    c.fillStyle = fill;
    c.lineWidth = 3;
    if (sub === 'ev-traj-post') c.setLineDash([8, 6]);
    c.beginPath();
    c.moveTo(0, hh);
    c.lineTo(0, -hh + 12);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(0, -hh);
    c.lineTo(-8, -hh + 14);
    c.lineTo(8, -hh + 14);
    c.closePath();
    c.fill();
    c.restore();
  } else if (sub === 'ev-drag') {
    c.strokeStyle = typeof fill === 'string' ? fill : '#475569';
    c.lineWidth = Math.max(2, w * 0.25);
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(0, -hh);
    c.lineTo(0, hh);
    c.stroke();
    c.setLineDash([]);
  } else if (sub === 'ev-blood') {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0, 0, hw * 0.8, hh * 0.65, -0.35, 0, Math.PI * 2);
    c.ellipse(-hw * 0.35, hh * 0.28, hw * 0.35, hh * 0.3, 0.2, 0, Math.PI * 2);
    c.fill();
  } else if (sub === 'ev-victim') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.beginPath();
    c.arc(0, -hh * 0.55, hw * 0.38, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0, -hh * 0.25);
    c.lineTo(0, hh * 0.35);
    c.moveTo(-hw * 0.65, hh * 0.02);
    c.lineTo(hw * 0.65, hh * 0.02);
    c.moveTo(0, hh * 0.35);
    c.lineTo(-hw * 0.45, hh * 0.9);
    c.moveTo(0, hh * 0.35);
    c.lineTo(hw * 0.45, hh * 0.9);
    c.lineWidth = Math.max(2, hw * 0.22);
    c.stroke();
  } else if (sub === 'ev-object') {
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.beginPath();
    c.moveTo(0, -hh);
    c.lineTo(hw, 0);
    c.lineTo(0, hh);
    c.lineTo(-hw, 0);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (sub === 'compass') {
    c.strokeStyle = typeof fill === 'string' ? fill : '#0f172a';
    c.beginPath();
    c.arc(0, 0, hw * 0.85, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#dc2626';
    c.beginPath();
    c.moveTo(0, -hh * 0.95);
    c.lineTo(hw * 0.25, 0);
    c.lineTo(-hw * 0.25, 0);
    c.closePath();
    c.fill();
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, hh * 0.95);
    c.lineTo(hw * 0.25, 0);
    c.lineTo(-hw * 0.25, 0);
    c.closePath();
    c.fill();
    c.fillStyle = '#dc2626';
    c.font = `bold ${Math.max(11, h * 0.24)}px Inter, sans-serif`;
    c.textAlign = 'center';
    c.fillText('N', 0, -hh * 1.02);
  }
}

export function renderObjectShape(
  c: CanvasRenderingContext2D,
  obj: CroquiObject,
  state: Pick<
    CroquiRenderContextState,
    'camera' | 'scale' | 'textures' | 'objects' | 'report'
  >,
  onAsyncAssetLoad?: () => void
): void {
  const w = obj.width;
  const h = obj.height;
  const hw = w / 2;
  const hh = h / 2;

  let fill: string | CanvasPattern = obj.noFill
    ? 'transparent'
    : obj.fill || '#94a3b8';
  if (obj.texture && !obj.noFill) {
    const pat = makeTexturePattern(
      c,
      obj,
      state.scale.ppm,
      state.textures,
      onAsyncAssetLoad
    );
    if (pat) fill = pat;
  }

  const stroke = obj.stroke || '#0f172a';
  const zoom = state.camera.zoom || 1;
  const lw = (obj.strokeWidth !== undefined ? obj.strokeWidth : 1.5) / zoom;

  c.lineWidth = Math.max(lw, 0.5);
  c.strokeStyle = stroke;
  c.fillStyle = fill;

  switch (obj.type) {
    case 'rect':
      c.beginPath();
      c.rect(-hw, -hh, w, h);
      if (!obj.noFill) c.fill();
      if ((obj.strokeWidth ?? 1.5) > 0) c.stroke();
      break;

    case 'circle':
      c.beginPath();
      c.ellipse(0, 0, Math.abs(hw), Math.abs(hh), 0, 0, Math.PI * 2);
      if (!obj.noFill) c.fill();
      if ((obj.strokeWidth ?? 1.5) > 0) c.stroke();
      break;

    case 'line':
    case 'dashed':
      c.save();
      if (obj.type === 'dashed') c.setLineDash([8 / zoom, 6 / zoom]);
      c.beginPath();
      c.moveTo(-hw, 0);
      c.lineTo(hw, 0);
      c.stroke();
      c.restore();
      break;

    case 'arrow': {
      c.beginPath();
      c.moveTo(-hw, 0);
      c.lineTo(hw - Math.min(12, w * 0.25), 0);
      c.stroke();
      const headLen = Math.min(14, Math.max(8, w * 0.2));
      c.fillStyle = stroke;
      c.beginPath();
      c.moveTo(hw, 0);
      c.lineTo(hw - headLen, -headLen * 0.55);
      c.lineTo(hw - headLen, headLen * 0.55);
      c.closePath();
      c.fill();
      break;
    }

    case 'arc':
      c.beginPath();
      c.arc(0, hh * 0.5, Math.max(hw, hh), Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
      break;

    case 'polygon':
      if (obj.points && obj.points.length > 1) {
        c.beginPath();
        c.moveTo(obj.points[0].x, obj.points[0].y);
        for (let i = 1; i < obj.points.length; i++) {
          c.lineTo(obj.points[i].x, obj.points[i].y);
        }
        c.closePath();
        if (!obj.noFill) c.fill();
        if ((obj.strokeWidth ?? 1.5) > 0) c.stroke();
      }
      break;

    case 'freehand':
      if (obj.points && obj.points.length > 1) {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(obj.points[0].x, obj.points[0].y);
        for (let i = 1; i < obj.points.length; i++) {
          c.lineTo(obj.points[i].x, obj.points[i].y);
        }
        c.stroke();
      }
      break;

    case 'text':
      renderTextObject(c, obj);
      break;

    case 'dimension':
      renderDimensionObject(c, obj, state.scale.ppm);
      break;

    case 'custom-image': {
      const src =
        obj.sideMain && obj.customSideDataUrl
          ? obj.customSideDataUrl
          : obj.customTopDataUrl || obj.dataUrl;
      c.save();
      if (obj.isVehicle && obj.sideMain && obj.sideFlip) c.scale(-1, 1);
      if (src && obj.recolorWhite && obj.fill) {
        const tinted = getTintedVehicleCanvas(src, obj.fill, onAsyncAssetLoad);
        if (tinted) {
          c.drawImage(tinted, -hw, -hh, w, h);
        } else {
          c.strokeRect(-hw, -hh, w, h);
        }
      } else {
        const img = getCustomImageElement(src, onAsyncAssetLoad);
        if (img) {
          c.drawImage(img, -hw, -hh, w, h);
        } else {
          c.strokeRect(-hw, -hh, w, h);
        }
      }
      c.restore();
      if (obj.isVehicle && obj.tag) {
        renderVehicleTagBadge(c, obj, w);
      }
      break;
    }

    case 'stamp': {
      const k = w / STAMP_W;
      c.save();
      c.translate(-hw, -hh);
      c.scale(k, k);
      drawStampContent(c, k, state.report, state.scale.ppm);
      c.restore();
      break;
    }

    case 'legend': {
      const k = w / LEGEND_W;
      c.save();
      c.translate(-hw, -hh);
      c.scale(k, k);
      drawLegendContent(c, state.objects, state.report);
      c.restore();
      break;
    }

    case 'symbol':
      renderLibrarySymbol(
        c,
        obj,
        w,
        h,
        hw,
        hh,
        fill,
        stroke,
        state.scale.ppm,
        onAsyncAssetLoad
      );
      break;
  }
}

export function renderBackgroundLayer(
  c: CanvasRenderingContext2D,
  bg: CroquiRenderContextState['background']
): void {
  if (!bg.image) return;
  c.save();
  c.globalAlpha = bg.opacity;
  c.translate(bg.x, bg.y);
  c.rotate(((bg.rotation || 0) * Math.PI) / 180);
  const w = bg.width * bg.scale;
  const h = bg.height * bg.scale;
  c.drawImage(bg.image, -w / 2, -h / 2, w, h);
  c.restore();
}

function renderTechnicalGrid(
  c: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: CroquiRenderContextState
): void {
  const stepPx = state.grid.stepMeters * state.scale.ppm;
  if (stepPx * state.camera.zoom < 6) return;

  const startX =
    Math.floor(-state.camera.x / state.camera.zoom / stepPx) * stepPx;
  const endX =
    Math.ceil((viewW - state.camera.x) / state.camera.zoom / stepPx) * stepPx;
  const startY =
    Math.floor(-state.camera.y / state.camera.zoom / stepPx) * stepPx;
  const endY =
    Math.ceil((viewH - state.camera.y) / state.camera.zoom / stepPx) * stepPx;

  c.save();
  const majorEvery = 5;

  for (let x = startX; x <= endX; x += stepPx) {
    const idx = Math.round(x / stepPx);
    const isMajor = idx % majorEvery === 0;
    c.strokeStyle = state.grid.color;
    c.globalAlpha = isMajor
      ? Math.min(0.85, state.grid.alpha * 1.8)
      : state.grid.alpha;
    c.lineWidth = (isMajor ? 1.2 : 0.6) / state.camera.zoom;
    c.beginPath();
    c.moveTo(x, startY);
    c.lineTo(x, endY);
    c.stroke();
  }

  for (let y = startY; y <= endY; y += stepPx) {
    const idx = Math.round(y / stepPx);
    const isMajor = idx % majorEvery === 0;
    c.strokeStyle = state.grid.color;
    c.globalAlpha = isMajor
      ? Math.min(0.85, state.grid.alpha * 1.8)
      : state.grid.alpha;
    c.lineWidth = (isMajor ? 1.2 : 0.6) / state.camera.zoom;
    c.beginPath();
    c.moveTo(startX, y);
    c.lineTo(endX, y);
    c.stroke();
  }

  c.strokeStyle = '#ef4444';
  c.globalAlpha = 0.4;
  c.lineWidth = 1.5 / state.camera.zoom;
  c.beginPath();
  c.moveTo(-20 / state.camera.zoom, 0);
  c.lineTo(20 / state.camera.zoom, 0);
  c.moveTo(0, -20 / state.camera.zoom);
  c.lineTo(0, 20 / state.camera.zoom);
  c.stroke();

  c.restore();
}

function renderSelectionOverlay(
  c: CanvasRenderingContext2D,
  state: CroquiRenderContextState
): void {
  if (state.selectedIds.length === 0) return;
  const z = state.camera.zoom;

  state.selectedIds.forEach((id) => {
    const obj = state.objects.find((o) => o.id === id);
    if (!obj) return;

    c.save();
    c.translate(obj.x, obj.y);
    c.rotate(((obj.rotation || 0) * Math.PI) / 180);

    const hw = obj.width / 2;
    const hh = obj.height / 2;

    c.strokeStyle = obj.locked ? '#ef4444' : '#2563eb';
    c.lineWidth = 1.5 / z;
    c.setLineDash([4 / z, 3 / z]);
    c.strokeRect(
      -hw - 3 / z,
      -hh - 3 / z,
      obj.width + 6 / z,
      obj.height + 6 / z
    );
    c.setLineDash([]);

    if (state.selectedIds.length === 1 && !obj.locked) {
      const hs = 8 / z;
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#2563eb';
      c.lineWidth = 1.5 / z;

      const handles = [
        [-hw, -hh],
        [0, -hh],
        [hw, -hh],
        [-hw, 0],
        [hw, 0],
        [-hw, hh],
        [0, hh],
        [hw, hh],
      ];
      handles.forEach(([hx, hy]) => {
        c.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        c.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      });

      const rotDist = 24 / z;
      c.beginPath();
      c.moveTo(0, -hh);
      c.lineTo(0, -hh - rotDist);
      c.stroke();

      c.fillStyle = '#2563eb';
      c.beginPath();
      c.arc(0, -hh - rotDist, 6 / z, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.stroke();
    }

    c.restore();
  });
}

export function renderCroquiViewport(
  canvas: HTMLCanvasElement,
  wrapper: HTMLElement,
  state: CroquiRenderContextState,
  interaction: CroquiInteractionOverlay,
  onAsyncAssetLoad?: () => void
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  syncReportObjects(state.objects, state.report);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const rect = wrapper.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  if (
    canvas.width !== Math.round(rect.width * dpr) ||
    canvas.height !== Math.round(rect.height * dpr)
  ) {
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, rect.width, rect.height);

  ctx.save();
  ctx.translate(state.camera.x, state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const bgLayer = state.layers.find((l) => l.id === 'bg');
  if (state.background.image && (!bgLayer || bgLayer.visible)) {
    renderBackgroundLayer(ctx, state.background);
  }

  if (state.grid.visible) {
    renderTechnicalGrid(ctx, rect.width, rect.height, state);
  }

  const visibleLayerIds = new Set(
    state.layers.filter((l) => l.visible).map((l) => l.id)
  );
  state.objects.forEach((obj) => {
    if (!visibleLayerIds.has(obj.layer)) return;
    ctx.save();
    ctx.globalAlpha = obj.opacity !== undefined ? obj.opacity : 1;
    ctx.translate(obj.x, obj.y);
    ctx.rotate(((obj.rotation || 0) * Math.PI) / 180);
    renderObjectShape(ctx, obj, state, onAsyncAssetLoad);
    ctx.restore();
  });

  if (interaction.tempObject) {
    const t = interaction.tempObject;
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.translate(t.x, t.y);
    ctx.rotate(((t.rotation || 0) * Math.PI) / 180);
    renderObjectShape(ctx, t, state, onAsyncAssetLoad);
    ctx.restore();
  }

  if (state.tool === 'polygon' && interaction.polyPoints.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2 / state.camera.zoom;
    ctx.beginPath();
    ctx.moveTo(interaction.polyPoints[0].x, interaction.polyPoints[0].y);
    for (let i = 1; i < interaction.polyPoints.length; i++) {
      ctx.lineTo(interaction.polyPoints[i].x, interaction.polyPoints[i].y);
    }
    ctx.lineTo(interaction.currentWorld.x, interaction.currentWorld.y);
    ctx.stroke();
    ctx.restore();
  }

  if (interaction.snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 1 / state.camera.zoom;
    ctx.setLineDash([5 / state.camera.zoom, 5 / state.camera.zoom]);
    interaction.snapGuides.forEach((g) => {
      ctx.beginPath();
      if (g.type === 'v') {
        ctx.moveTo(g.pos, -10000);
        ctx.lineTo(g.pos, 10000);
      } else {
        ctx.moveTo(-10000, g.pos);
        ctx.lineTo(10000, g.pos);
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  if (
    interaction.mode === 'calibrate' &&
    interaction.calibratePoints.length > 0
  ) {
    ctx.save();
    const p1 = interaction.calibratePoints[0];
    const p2 = interaction.currentWorld;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5 / state.camera.zoom;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, 5 / state.camera.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderSelectionOverlay(ctx, state);

  if (interaction.mode === 'marquee') {
    ctx.save();
    const x = Math.min(interaction.startWorld.x, interaction.currentWorld.x);
    const y = Math.min(interaction.startWorld.y, interaction.currentWorld.y);
    const w = Math.abs(interaction.currentWorld.x - interaction.startWorld.x);
    const h = Math.abs(interaction.currentWorld.y - interaction.startWorld.y);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1 / state.camera.zoom;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}
