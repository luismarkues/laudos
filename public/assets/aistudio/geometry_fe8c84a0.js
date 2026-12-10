// ============================================================
// GEOMETRY.JS — Coordenadas, Escala Real, Hit-Test, Alças e Guias
// ============================================================

(function (global) {
    'use strict';

    function screenToWorld(clientX, clientY) {
        if (!CQ.canvas) return { x: 0, y: 0 };
        const rect = CQ.canvas.getBoundingClientRect();
        const scaleX = CQ.canvas.width / rect.width;
        const scaleY = CQ.canvas.height / rect.height;
        const canvasX = (clientX - rect.left) * scaleX;
        const canvasY = (clientY - rect.top) * scaleY;
        return {
            x: (canvasX / CQ.dpr - CQ.panX) / CQ.zoom,
            y: (canvasY / CQ.dpr - CQ.panY) / CQ.zoom
        };
    }

    function worldToScreen(wx, wy) {
        if (!CQ.canvas) return { x: 0, y: 0 };
        const rect = CQ.canvas.getBoundingClientRect();
        const cssX = wx * CQ.zoom + CQ.panX;
        const cssY = wy * CQ.zoom + CQ.panY;
        return {
            x: rect.left + cssX,
            y: rect.top + cssY
        };
    }

    function pxToMeters(px) {
        const ppm = (CQ.scale && CQ.scale.pixelsPerMeter) ? CQ.scale.pixelsPerMeter : 25;
        return px / ppm;
    }

    function metersToPx(m) {
        const ppm = (CQ.scale && CQ.scale.pixelsPerMeter) ? CQ.scale.pixelsPerMeter : 25;
        return m * ppm;
    }

    function formatDistance(px, decimals, unitOverride) {
        const meters = pxToMeters(px);
        const unit = unitOverride || (CQ.scale && CQ.scale.unit) || 'm';
        const dec = decimals !== undefined ? decimals : (CQ.measureConfig ? CQ.measureConfig.decimals : 2);
        if (unit === 'cm') {
            return `${(meters * 100).toFixed(Math.max(0, dec - 1))} cm`;
        }
        return `${meters.toFixed(dec)} m`;
    }

    function cqIsLayerVisible(layerId) {
        if (!layerId) return true;
        const layer = (CQ.layers || []).find(l => l.id === layerId);
        return layer ? layer.visible !== false : true;
    }

    function cqIsLayerLocked(layerId) {
        if (!layerId) return false;
        const layer = (CQ.layers || []).find(l => l.id === layerId);
        return layer ? !!layer.locked : false;
    }

    function cqGetSelectedIndices() {
        const set = new Set(CQ.selectedIds || []);
        if (CQ.selected >= 0 && CQ.objects[CQ.selected]) {
            set.add(CQ.selected);
        }
        return [...set].filter(i => i >= 0 && i < CQ.objects.length);
    }

    function cqGetObjectSize(o) {
        if (!o) return { w: 100, h: 100 };
        if (o.type === 'text') {
            const w = o.w || _estimateTextWidth(o);
            const h = o.h || _estimateTextHeight(o);
            return { w, h };
        }
        return {
            w: Math.max(4, o.w || 100),
            h: Math.max(4, o.h || 100)
        };
    }

    function _estimateTextWidth(o) {
        const fs = o.fontSize || 14;
        const lines = String(o.text || '').split('\n');
        const maxLen = Math.max(1, ...lines.map(l => l.length));
        return Math.max(40, maxLen * fs * 0.62 + 18);
    }

    function _estimateTextHeight(o) {
        const fs = o.fontSize || 14;
        const lines = String(o.text || '').split('\n').length;
        const lh = fs * (o.lineHeight || 1.25);
        return Math.max(fs + 10, lines * lh + 10);
    }

    function cqGetObjectBounds(o) {
        const { w, h } = cqGetObjectSize(o);
        return { x: o.x, y: o.y, w, h, cx: o.x + w / 2, cy: o.y + h / 2 };
    }

    /**
     * Retorna os 4 cantos (no espaço do mundo) do objeto considerando sua rotação.
     */
    function cqGetRotatedCorners(o) {
        const b = cqGetObjectBounds(o);
        const rad = ((o.rot || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const hw = b.w / 2;
        const hh = b.h / 2;
        return [
            { x: b.cx + (-hw * cos - (-hh) * sin), y: b.cy + (-hw * sin + (-hh) * cos) },
            { x: b.cx + (hw * cos - (-hh) * sin),  y: b.cy + (hw * sin + (-hh) * cos) },
            { x: b.cx + (hw * cos - hh * sin),     y: b.cy + (hw * sin + hh * cos) },
            { x: b.cx + (-hw * cos - hh * sin),    y: b.cy + (-hw * sin + hh * cos) }
        ];
    }

    /**
     * Caixa envolvente para seleção (se único objeto, retorna OBB rotacionada; se múltiplos, retorna AABB conjunta).
     */
    function cqGetSelectionBox() {
        const indices = cqGetSelectedIndices();
        if (indices.length === 0) return null;

        if (indices.length === 1) {
            const o = CQ.objects[indices[0]];
            const b = cqGetObjectBounds(o);
            return {
                single: true,
                index: indices[0],
                x: b.x,
                y: b.y,
                w: b.w,
                h: b.h,
                cx: b.cx,
                cy: b.cy,
                rot: o.rot || 0
            };
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        indices.forEach(idx => {
            const corners = cqGetRotatedCorners(CQ.objects[idx]);
            corners.forEach(c => {
                if (c.x < minX) minX = c.x;
                if (c.y < minY) minY = c.y;
                if (c.x > maxX) maxX = c.x;
                if (c.y > maxY) maxY = c.y;
            });
        });

        const w = maxX - minX;
        const h = maxY - minY;
        return {
            single: false,
            indices,
            x: minX,
            y: minY,
            w,
            h,
            cx: minX + w / 2,
            cy: minY + h / 2,
            rot: 0
        };
    }

    function _pointToSegmentDist(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const l2 = dx * dx + dy * dy;
        if (l2 === 0) return Math.hypot(px - x1, py - y1);
        let t = ((px - x1) * dx + (py - y1) * dy) / l2;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    /**
     * Hit test respeitando ordem de camadas (topo para baixo) e visibilidade.
     */
    function cqHitTest(wx, wy, ignoreLocked) {
        const tolerance = 14 / Math.max(0.2, CQ.zoom);
        const layerOrder = (CQ.layers || []).map(l => l.id);

        // Ordena índices por ordem da camada (última camada no topo) e depois ordem em CQ.objects
        const ordered = CQ.objects
            .map((obj, idx) => ({
                obj,
                idx,
                lIdx: layerOrder.indexOf(obj.layerId || 'layer_veiculos')
            }))
            .sort((a, b) => (b.lIdx - a.lIdx) || (b.idx - a.idx));

        for (const item of ordered) {
            const o = item.obj;
            if (!cqIsLayerVisible(o.layerId)) continue;
            if (ignoreLocked && (o.locked || cqIsLayerLocked(o.layerId))) continue;

            const b = cqGetObjectBounds(o);
            const rot = ((o.rot || 0) * Math.PI) / 180;
            const dx = wx - b.cx;
            const dy = wy - b.cy;
            const lx = dx * Math.cos(-rot) - dy * Math.sin(-rot);
            const ly = dx * Math.sin(-rot) + dy * Math.cos(-rot);

            // Para linhas e setas finas, verifica distância ao segmento
            if (o.type === 'shape' && (o.shapeType === 'line' || o.shapeType === 'arrow')) {
                const x1 = -b.w / 2, y1 = o.flipY ? b.h / 2 : -b.h / 2;
                const x2 = b.w / 2,  y2 = o.flipY ? -b.h / 2 : b.h / 2;
                if (_pointToSegmentDist(lx, ly, x1, y1, x2, y2) <= tolerance + (o.strokeWidth || 2) / 2) {
                    return item.idx;
                }
                continue;
            }

            if (Math.abs(lx) <= b.w / 2 + tolerance && Math.abs(ly) <= b.h / 2 + tolerance) {
                return item.idx;
            }
        }
        return -1;
    }

    /**
     * Testa as 8 alças de redimensionamento e a alça de rotação do objeto/grupo selecionado.
     * Retorna { type: 'rotate'|'resize', handle: 'nw'|'n'|'ne'|'e'|'se'|'s'|'sw'|'w' } ou null.
     */
    function cqHitTestSelectionHandles(wx, wy) {
        const box = cqGetSelectionBox();
        if (!box) return null;

        const rad = (box.rot * Math.PI) / 180;
        const dx = wx - box.cx;
        const dy = wy - box.cy;
        const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
        const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);

        const hw = box.w / 2;
        const hh = box.h / 2;
        const hitR = 14 / Math.max(0.25, CQ.zoom);
        const rotOffset = 28 / Math.max(0.25, CQ.zoom);

        // Alça de rotação (acima do topo central)
        if (Math.hypot(lx - 0, ly - (-hh - rotOffset)) <= hitR) {
            return { type: 'rotate', box };
        }

        // Apenas seleção única ou múltipla pode redimensionar pelas 8 alças
        const handles = [
            { name: 'nw', x: -hw, y: -hh },
            { name: 'n',  x: 0,   y: -hh },
            { name: 'ne', x: hw,  y: -hh },
            { name: 'e',  x: hw,  y: 0 },
            { name: 'se', x: hw,  y: hh },
            { name: 's',  x: 0,   y: hh },
            { name: 'sw', x: -hw, y: hh },
            { name: 'w',  x: -hw, y: 0 }
        ];

        for (const h of handles) {
            if (Math.hypot(lx - h.x, ly - h.y) <= hitR) {
                return { type: 'resize', handle: h.name, box };
            }
        }
        return null;
    }

    /**
     * Hit test para linhas de medição técnica.
     */
    function cqHitTestMeasureLine(wx, wy) {
        if (!cqIsLayerVisible('layer_medicoes')) return -1;
        const tol = 14 / Math.max(0.25, CQ.zoom);
        for (let i = (CQ.lines || []).length - 1; i >= 0; i--) {
            const l = CQ.lines[i];
            if (_pointToSegmentDist(wx, wy, l.x1, l.y1, l.x2, l.y2) <= tol) {
                return i;
            }
            // Também permite clicar no texto central da cota
            const mx = (l.x1 + l.x2) / 2;
            const my = (l.y1 + l.y2) / 2;
            if (Math.hypot(wx - mx, wy - my) <= tol * 1.5) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Encaixe na grade (Snap to Grid) em coordenadas do mundo.
     */
    function cqSnapPointToGrid(wx, wy) {
        if (!CQ.grid || !CQ.grid.snap) return { x: wx, y: wy };
        const stepMeters = (CQ.grid.spacingMeters || 1) / Math.max(1, CQ.grid.subdivisions || 1);
        const stepPx = metersToPx(stepMeters);
        if (stepPx <= 0) return { x: wx, y: wy };
        return {
            x: Math.round(wx / stepPx) * stepPx,
            y: Math.round(wy / stepPx) * stepPx
        };
    }

    /**
     * Calcula linhas auxiliares de alinhamento (horizontal, vertical e centro)
     * ao mover um objeto, retornando delta sugerido e lista de guias para renderizar.
     */
    function cqComputeSmartGuides(movingIndices, proposedBounds) {
        if (!CQ.grid || !CQ.grid.smartGuides) {
            return { dx: 0, dy: 0, guides: [] };
        }
        const tol = 6 / Math.max(0.25, CQ.zoom);
        const movingSet = new Set(movingIndices);

        const targetsX = [CQ.sheet.width / 2];
        const targetsY = [CQ.sheet.height / 2];

        CQ.objects.forEach((o, idx) => {
            if (movingSet.has(idx) || !cqIsLayerVisible(o.layerId)) return;
            const b = cqGetObjectBounds(o);
            targetsX.push(b.x, b.cx, b.x + b.w);
            targetsY.push(b.y, b.cy, b.y + b.h);
        });

        const srcX = [
            { val: proposedBounds.x, label: 'left' },
            { val: proposedBounds.cx, label: 'center' },
            { val: proposedBounds.x + proposedBounds.w, label: 'right' }
        ];
        const srcY = [
            { val: proposedBounds.y, label: 'top' },
            { val: proposedBounds.cy, label: 'middle' },
            { val: proposedBounds.y + proposedBounds.h, label: 'bottom' }
        ];

        let bestDx = null, bestDistX = tol;
        let guideX = null;
        for (const sx of srcX) {
            for (const tx of targetsX) {
                const d = tx - sx.val;
                if (Math.abs(d) < bestDistX) {
                    bestDistX = Math.abs(d);
                    bestDx = d;
                    guideX = tx;
                }
            }
        }

        let bestDy = null, bestDistY = tol;
        let guideY = null;
        for (const sy of srcY) {
            for (const ty of targetsY) {
                const d = ty - sy.val;
                if (Math.abs(d) < bestDistY) {
                    bestDistY = Math.abs(d);
                    bestDy = d;
                    guideY = ty;
                }
            }
        }

        const guides = [];
        if (guideX !== null) guides.push({ axis: 'v', pos: guideX });
        if (guideY !== null) guides.push({ axis: 'h', pos: guideY });

        return {
            dx: bestDx || 0,
            dy: bestDy || 0,
            guides
        };
    }

    global.screenToWorld = screenToWorld;
    global.worldToScreen = worldToScreen;
    global.pxToMeters = pxToMeters;
    global.metersToPx = metersToPx;
    global.formatDistance = formatDistance;
    global.cqIsLayerVisible = cqIsLayerVisible;
    global.cqIsLayerLocked = cqIsLayerLocked;
    global.cqGetSelectedIndices = cqGetSelectedIndices;
    global.cqGetObjectSize = cqGetObjectSize;
    global.cqGetObjectBounds = cqGetObjectBounds;
    global.cqGetRotatedCorners = cqGetRotatedCorners;
    global.cqGetSelectionBox = cqGetSelectionBox;
    global.cqHitTest = cqHitTest;
    global.cqHitTestSelectionHandles = cqHitTestSelectionHandles;
    global.cqHitTestMeasureLine = cqHitTestMeasureLine;
    global.cqSnapPointToGrid = cqSnapPointToGrid;
    global.cqComputeSmartGuides = cqComputeSmartGuides;

})(window);
