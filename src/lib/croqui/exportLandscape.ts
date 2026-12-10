import {
  renderBackgroundLayer,
  renderObjectShape,
  syncReportObjects,
  type CroquiRenderContextState,
} from './renderer';

export interface LandscapeExportOptions {
  scaleFactor?: number;
  includeGrid?: boolean;
  targetAspect?: number;
}

/**
 * Generates an offscreen canvas containing all visible croqui elements,
 * guaranteed in landscape orientation (width > height, default A4 1.414:1).
 */
export function generateLandscapeExportCanvas(
  state: CroquiRenderContextState,
  options: LandscapeExportOptions = {}
): HTMLCanvasElement {
  const scaleFactor = options.scaleFactor ?? 2;
  const includeGrid = options.includeGrid ?? false;
  const targetAspect = Math.max(1.33, options.targetAspect ?? 1.4142);

  syncReportObjects(state.objects, state.report);

  const visibleLayerIds = new Set(
    state.layers.filter((l) => l.visible).map((l) => l.id)
  );
  const visibleObjects = state.objects.filter((o) =>
    visibleLayerIds.has(o.layer)
  );

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  visibleObjects.forEach((o) => {
    const rad = ((o.rotation || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const boundW = o.width * cos + o.height * sin;
    const boundH = o.width * sin + o.height * cos;
    const padX = boundW * 0.5 + 48;
    const padY = boundH * 0.5 + 48;
    if (o.x - padX < minX) minX = o.x - padX;
    if (o.y - padY < minY) minY = o.y - padY;
    if (o.x + padX > maxX) maxX = o.x + padX;
    if (o.y + padY > maxY) maxY = o.y + padY;
  });

  const bgLayer = state.layers.find((l) => l.id === 'bg');
  if (state.background.image && (!bgLayer || bgLayer.visible)) {
    const bgW = state.background.width * state.background.scale;
    const bgH = state.background.height * state.background.scale;
    minX = Math.min(minX, state.background.x - bgW * 0.5 - 24);
    maxX = Math.max(maxX, state.background.x + bgW * 0.5 + 24);
    minY = Math.min(minY, state.background.y - bgH * 0.5 - 24);
    maxY = Math.max(maxY, state.background.y + bgH * 0.5 + 24);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    minX = -650;
    maxX = 650;
    minY = -420;
    maxY = 420;
  }

  let spanW = Math.max(1100, Math.ceil(maxX - minX));
  let spanH = Math.max(760, Math.ceil(maxY - minY));

  // Enforce strict landscape orientation (width >= height * targetAspect)
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  if (spanW / spanH < targetAspect) {
    spanW = Math.ceil(spanH * targetAspect);
  } else if (spanH < 720) {
    spanH = 720;
    spanW = Math.max(spanW, Math.ceil(spanH * targetAspect));
  }

  const finalMinX = centerX - spanW / 2;
  const finalMaxX = centerX + spanW / 2;
  const finalMinY = centerY - spanH / 2;
  const finalMaxY = centerY + spanH / 2;

  const expW = spanW;
  const expH = spanH;

  const offCanvas = document.createElement('canvas');
  offCanvas.width = expW * scaleFactor;
  offCanvas.height = expH * scaleFactor;
  const octx = offCanvas.getContext('2d');
  if (!octx) return offCanvas;

  octx.scale(scaleFactor, scaleFactor);
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, expW, expH);

  // Outer technical drawing sheet frame
  octx.strokeStyle = '#0f172a';
  octx.lineWidth = 2;
  octx.strokeRect(10, 10, expW - 20, expH - 20);
  octx.strokeStyle = '#cbd5e1';
  octx.lineWidth = 0.8;
  octx.strokeRect(15, 15, expW - 30, expH - 30);

  octx.save();
  octx.beginPath();
  octx.rect(16, 16, expW - 32, expH - 32);
  octx.clip();
  octx.translate(-finalMinX, -finalMinY);

  if (state.background.image && (!bgLayer || bgLayer.visible)) {
    renderBackgroundLayer(octx, state.background);
  }

  if (includeGrid) {
    const stepPx = state.grid.stepMeters * state.scale.ppm;
    octx.save();
    octx.strokeStyle = state.grid.color;
    octx.globalAlpha = state.grid.alpha;
    octx.lineWidth = 0.8;
    for (
      let x = Math.floor(finalMinX / stepPx) * stepPx;
      x <= finalMaxX;
      x += stepPx
    ) {
      octx.beginPath();
      octx.moveTo(x, finalMinY);
      octx.lineTo(x, finalMaxY);
      octx.stroke();
    }
    for (
      let y = Math.floor(finalMinY / stepPx) * stepPx;
      y <= finalMaxY;
      y += stepPx
    ) {
      octx.beginPath();
      octx.moveTo(finalMinX, y);
      octx.lineTo(finalMaxX, y);
      octx.stroke();
    }
    octx.restore();
  }

  const exportRenderState = {
    ...state,
    camera: { x: 0, y: 0, zoom: 1 },
  };

  visibleObjects.forEach((obj) => {
    octx.save();
    octx.globalAlpha = obj.opacity !== undefined ? obj.opacity : 1;
    octx.translate(obj.x, obj.y);
    octx.rotate(((obj.rotation || 0) * Math.PI) / 180);
    renderObjectShape(octx, obj, exportRenderState);
    octx.restore();
  });

  octx.restore();
  return offCanvas;
}

export function exportLandscapeDataUrl(
  state: CroquiRenderContextState,
  format: 'png' | 'jpg' = 'png',
  options: LandscapeExportOptions = {}
): string {
  const canvas = generateLandscapeExportCanvas(state, options);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  return canvas.toDataURL(mime, 0.94);
}

export function exportLandscapeSvg(
  state: CroquiRenderContextState,
  options: LandscapeExportOptions = {}
): string {
  const expCanvas = generateLandscapeExportCanvas(state, options);
  const pngData = expCanvas.toDataURL('image/png');
  const title = (state.report.caseNum || 'Croqui Pericial').replace(
    /[<>&"']/g,
    ''
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${expCanvas.width}" height="${expCanvas.height}" viewBox="0 0 ${expCanvas.width} ${expCanvas.height}">
  <title>${title}</title>
  <image href="${pngData}" width="${expCanvas.width}" height="${expCanvas.height}" />
</svg>`;
}
