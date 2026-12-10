// ============================================================
// RENDERER.JS — Renderização em camadas, objetos, cotas e UI
// ============================================================

(function (global) {
    'use strict';

    function _drawBackgroundLayer(ctx) {
        if (!CQ.bg) return;
        const bgLayer = (CQ.layers || []).find(l => l.id === 'layer_bg');
        if (bgLayer && bgLayer.visible === false) return;

        const bw = CQ.bg.naturalWidth || CQ.bg.width;
        const bh = CQ.bg.naturalHeight || CQ.bg.height;
        if (!bw || !bh) return;

        const bp = CQ.bgProps || {};
        const fitR = Math.min(CQ.sheet.width / bw, CQ.sheet.height / bh, 1);
        const drawW = bw * fitR * (bp.scale || 1);
        const drawH = bh * fitR * (bp.scale || 1);
        const cx = CQ.sheet.width / 2 + (bp.x || 0);
        const cy = CQ.sheet.height / 2 + (bp.y || 0);

        ctx.save();
        const layerAlpha = bgLayer && bgLayer.opacity !== undefined ? bgLayer.opacity : 1;
        ctx.globalAlpha = Math.max(0, Math.min(1, (bp.opacity !== undefined ? bp.opacity : 1) * layerAlpha));
        ctx.translate(cx, cy);
        ctx.rotate(((bp.rot || 0) * Math.PI) / 180);

        if (bp.crop) {
            const c = bp.crop;
            const sx = c.sx * bw;
            const sy = c.sy * bh;
            const sw = Math.max(1, c.sw * bw);
            const sh = Math.max(1, c.sh * bh);
            ctx.drawImage(CQ.bg, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
            ctx.drawImage(CQ.bg, -drawW / 2, -drawH / 2, drawW, drawH);
        }
        ctx.restore();
    }

    function _applyDash(ctx, dashType, zoomFactor) {
        const z = zoomFactor || 1;
        if (dashType === 'dashed') {
            ctx.setLineDash([10 / z, 6 / z]);
        } else if (dashType === 'dotted') {
            ctx.setLineDash([2.5 / z, 5 / z]);
        } else {
            ctx.setLineDash([]);
        }
    }

    function _drawShapeObject(ctx, o) {
        const b = global.cqGetObjectBounds(o);
        const hw = b.w / 2;
        const hh = b.h / 2;
        const hasFill = !o.noFill && o.fillColor && o.fillColor !== 'none';
        const sw = o.strokeWidth !== undefined ? o.strokeWidth : 2;

        ctx.fillStyle = hasFill ? o.fillColor : 'transparent';
        ctx.strokeStyle = o.strokeColor || '#1e293b';
        ctx.lineWidth = sw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        _applyDash(ctx, o.lineDash, 1);

        switch (o.shapeType) {
            case 'rect': {
                ctx.beginPath();
                ctx.rect(-hw, -hh, b.w, b.h);
                if (hasFill) ctx.fill();
                if (sw > 0) ctx.stroke();
                break;
            }
            case 'circle':
            case 'ellipse': {
                ctx.beginPath();
                ctx.ellipse(0, 0, Math.max(1, hw), Math.max(1, hh), 0, 0, Math.PI * 2);
                if (hasFill) ctx.fill();
                if (sw > 0) ctx.stroke();
                break;
            }
            case 'triangle': {
                ctx.beginPath();
                ctx.moveTo(0, -hh);
                ctx.lineTo(hw, hh);
                ctx.lineTo(-hw, hh);
                ctx.closePath();
                if (hasFill) ctx.fill();
                if (sw > 0) ctx.stroke();
                break;
            }
            case 'arc': {
                ctx.beginPath();
                ctx.ellipse(0, hh * 0.5, Math.max(1, hw), Math.max(1, hh), 0, Math.PI, 0, false);
                if (sw > 0) ctx.stroke();
                break;
            }
            case 'line': {
                const y1 = o.flipY ? hh : -hh;
                const y2 = o.flipY ? -hh : hh;
                ctx.beginPath();
                ctx.moveTo(-hw, y1);
                ctx.lineTo(hw, y2);
                ctx.stroke();
                break;
            }
            case 'arrow': {
                const y1 = o.flipY ? hh : -hh;
                const y2 = o.flipY ? -hh : hh;
                ctx.beginPath();
                ctx.moveTo(-hw, y1);
                ctx.lineTo(hw, y2);
                ctx.stroke();
                const ang = Math.atan2(y2 - y1, hw - (-hw));
                const hl = Math.max(10, sw * 4.5);
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.moveTo(hw, y2);
                ctx.lineTo(hw - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
                ctx.lineTo(hw - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
                ctx.closePath();
                ctx.fillStyle = o.strokeColor || '#1e293b';
                ctx.fill();
                break;
            }
            case 'polygon':
            case 'trajectory': {
                const pts = o.points || [];
                if (pts.length < 2) break;
                ctx.beginPath();
                pts.forEach((p, idx) => {
                    const px = (p.rx - 0.5) * b.w;
                    const py = (p.ry - 0.5) * b.h;
                    if (idx === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                });
                if (o.shapeType === 'polygon') {
                    ctx.closePath();
                    if (hasFill) ctx.fill();
                    if (sw > 0) ctx.stroke();
                } else {
                    ctx.stroke();
                    // Seta no fim da trajetória
                    const last = pts[pts.length - 1];
                    const prev = pts[pts.length - 2];
                    const lx = (last.rx - 0.5) * b.w;
                    const ly = (last.ry - 0.5) * b.h;
                    const px = (prev.rx - 0.5) * b.w;
                    const py = (prev.ry - 0.5) * b.h;
                    const ang = Math.atan2(ly - py, lx - px);
                    const hl = Math.max(10, sw * 4);
                    ctx.setLineDash([]);
                    ctx.beginPath();
                    ctx.moveTo(lx, ly);
                    ctx.lineTo(lx - hl * Math.cos(ang - 0.42), ly - hl * Math.sin(ang - 0.42));
                    ctx.lineTo(lx - hl * Math.cos(ang + 0.42), ly - hl * Math.sin(ang + 0.42));
                    ctx.closePath();
                    ctx.fillStyle = o.strokeColor || '#2563eb';
                    ctx.fill();
                }
                break;
            }
        }
        ctx.setLineDash([]);
    }

    function _drawTextObject(ctx, o) {
        const b = global.cqGetObjectBounds(o);
        const fs = o.fontSize || 14;
        const weight = o.fontBold !== false ? 'bold' : 'normal';
        const style = o.fontItalic ? 'italic' : 'normal';
        const lh = fs * (o.lineHeight || 1.25);
        const align = o.textAlign || 'center';

        ctx.save();
        if (o.verticalText) {
            ctx.rotate(-Math.PI / 2);
        }
        ctx.font = `${style} ${weight} ${fs}px sans-serif`;
        ctx.fillStyle = o.color || '#111827';
        ctx.textAlign = align;
        ctx.textBaseline = 'top';

        const lines = String(o.text || '').split('\n');
        const totalH = lines.length * lh;
        const startY = -totalH / 2 + 2;
        const anchorX = align === 'left' ? -b.w / 2 + 6 : (align === 'right' ? b.w / 2 - 6 : 0);

        lines.forEach((line, idx) => {
            const ly = startY + idx * lh;
            if (o.letterSpacing && o.letterSpacing > 0 && 'letterSpacing' in ctx) {
                ctx.letterSpacing = `${o.letterSpacing}px`;
            }
            ctx.fillText(line, anchorX, ly);

            if (o.fontUnderline && line.trim()) {
                const mw = ctx.measureText(line).width;
                let ux = anchorX;
                if (align === 'center') ux = anchorX - mw / 2;
                else if (align === 'right') ux = anchorX - mw;
                ctx.strokeStyle = o.color || '#111827';
                ctx.lineWidth = Math.max(1, fs / 14);
                ctx.beginPath();
                ctx.moveTo(ux, ly + fs + 1);
                ctx.lineTo(ux + mw, ly + fs + 1);
                ctx.stroke();
            }
        });
        ctx.restore();
    }

    function _drawTitleBlock(ctx, o) {
        const b = global.cqGetObjectBounds(o);
        const hw = b.w / 2;
        const hh = b.h / 2;
        const d = o.data || {};

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(-hw, -hh, b.w, b.h);
        ctx.strokeRect(-hw, -hh, b.w, b.h);

        // Cabeçalho
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-hw, -hh, b.w, 22);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.titulo || 'CROQUI TÉCNICO PERICIAL', 0, -hh + 11);

        // Campos
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = '9.5px sans-serif';
        const padX = -hw + 8;
        ctx.fillText(`Protocolo/BO: ${d.protocolo || '—'}`, padX, -hh + 27);
        ctx.fillText(`Data: ${d.data || '—'}   |   Escala: ${d.escala || '1:100'}`, padX, -hh + 42);
        ctx.fillText(`Local: ${(d.endereco || '—').slice(0, 52)}`, padX, -hh + 57);
        ctx.fillText(`Responsável: ${(d.responsavel || '—').slice(0, 44)}`, padX, -hh + 72);
        ctx.fillStyle = '#475569';
        ctx.fillText(`Obs: ${(d.observacoes || '—').slice(0, 56)}`, padX, -hh + 89);
        ctx.restore();
    }

    function _drawLegendObject(ctx, o) {
        const b = global.cqGetObjectBounds(o);
        const hw = b.w / 2;
        const hh = b.h / 2;
        const entries = o.entries || [];

        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-hw, -hh, b.w, b.h);
        ctx.strokeRect(-hw, -hh, b.w, b.h);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-hw, -hh, b.w, 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('LEGENDA DO CROQUI', -hw + 8, -hh + 10);

        entries.forEach((e, i) => {
            const ry = -hh + 26 + i * 18;
            ctx.fillStyle = e.color || '#1e293b';
            ctx.beginPath();
            ctx.arc(-hw + 14, ry + 6, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 7.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(e.badge || '').slice(0, 3), -hw + 14, ry + 6);

            ctx.fillStyle = '#0f172a';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(String(e.text || '').slice(0, 32), -hw + 26, ry + 6);
        });
        ctx.restore();
    }

    function _drawObject(ctx, o, isExport) {
        const b = global.cqGetObjectBounds(o);
        const layer = (CQ.layers || []).find(l => l.id === o.layerId);
        const layerAlpha = layer && layer.opacity !== undefined ? layer.opacity : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0.05, Math.min(1, (o.opacity !== undefined ? o.opacity : 1) * layerAlpha));
        ctx.translate(b.cx, b.cy);
        ctx.rotate(((o.rot || 0) * Math.PI) / 180);
        ctx.scale(o.scaleX || 1, o.scaleY || 1);

        if (o.type === 'img' || o.type === 'image' || o.type === 'svg') {
            if (o.img && typeof o.img === 'object' && o.img.naturalWidth > 0) {
                ctx.drawImage(o.img, -b.w / 2, -b.h / 2, b.w, b.h);
            } else {
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
                ctx.fillStyle = '#ef4444';
                ctx.font = '10px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('Carregando...', 0, 0);
            }
            // Rótulo automático de veículo (V1, V2...) se houver
            if (o.vehicleLabel) {
                ctx.save();
                ctx.scale(o.scaleX || 1, 1); // evita espelhar o texto
                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                ctx.fillRect(-14, -9, 28, 18);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(o.vehicleLabel, 0, 0);
                ctx.restore();
            }
        } else if (o.type === 'shape') {
            _drawShapeObject(ctx, o);
        } else if (o.type === 'text') {
            _drawTextObject(ctx, o);
        } else if (o.type === 'titleBlock') {
            _drawTitleBlock(ctx, o);
        } else if (o.type === 'legend') {
            _drawLegendObject(ctx, o);
        }

        // Indicador discreto de objeto travado quando não exportando
        if (!isExport && o.locked && CQ.selected === CQ.objects.indexOf(o)) {
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(b.w / 2, -b.h / 2, 4 / CQ.zoom, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    function _drawMeasureLine(ctx, line, isPending, isSelected, zoomForStroke) {
        const z = zoomForStroke || 1;
        const { x1, y1, x2, y2, label, color } = line;
        const clr = isPending ? '#e65100' : (color || '#c62828');
        const lw = (line.lineWidth || CQ.measureConfig?.lineWidth || 2) / z;
        const arrowSize = (line.arrowSize || CQ.measureConfig?.arrowSize || 10) / z;
        const fontSize = (line.fontSize || CQ.measureConfig?.fontSize || 12) / z;
        const endStyle = line.endStyle || 'arrow';
        const ang = Math.atan2(y2 - y1, x2 - x1);

        ctx.save();
        ctx.strokeStyle = isSelected ? '#2563eb' : clr;
        ctx.lineWidth = isSelected ? lw * 1.6 : lw;

        // Linhas auxiliares de extensão perpendiculares às extremidades
        if (line.extensionLines !== false) {
            const extLen = 8 / z;
            const perp = ang + Math.PI / 2;
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.lineWidth = Math.max(0.8 / z, lw * 0.65);
            [[x1, y1], [x2, y2]].forEach(([px, py]) => {
                ctx.beginPath();
                ctx.moveTo(px - extLen * Math.cos(perp), py - extLen * Math.sin(perp));
                ctx.lineTo(px + extLen * Math.cos(perp), py + extLen * Math.sin(perp));
                ctx.stroke();
            });
            ctx.restore();
        }

        // Linha principal de cota
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Marcadores de extremidade (seta, traço arquitetônico ou ponto)
        [[x1, y1, ang + Math.PI], [x2, y2, ang]].forEach(([px, py, a]) => {
            if (endStyle === 'arrow') {
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(px - arrowSize * Math.cos(a - 0.42), py - arrowSize * Math.sin(a - 0.42));
                ctx.moveTo(px, py);
                ctx.lineTo(px - arrowSize * Math.cos(a + 0.42), py - arrowSize * Math.sin(a + 0.42));
                ctx.stroke();
            } else if (endStyle === 'tick') {
                const ta = a + Math.PI / 4;
                const tk = arrowSize * 0.65;
                ctx.beginPath();
                ctx.moveTo(px - tk * Math.cos(ta), py - tk * Math.sin(ta));
                ctx.lineTo(px + tk * Math.cos(ta), py + tk * Math.sin(ta));
                ctx.stroke();
            } else if (endStyle === 'dot') {
                ctx.beginPath();
                ctx.arc(px, py, Math.max(2.5 / z, arrowSize * 0.28), 0, Math.PI * 2);
                ctx.fillStyle = isSelected ? '#2563eb' : clr;
                ctx.fill();
            }
        });

        if (label) {
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            let ta = ang;
            if (ta > Math.PI / 2 || ta < -Math.PI / 2) ta += Math.PI;
            if (line.keepTextHorizontal) ta = 0;
            if (line.textRot) ta += (line.textRot * Math.PI) / 180;

            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ta);
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.textAlign = 'center';

            const pos = line.textPosition || 'above';
            let dy = -4 / z;
            if (pos === 'center') {
                ctx.textBaseline = 'middle';
                dy = 0;
                const tw = ctx.measureText(label).width + 8 / z;
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillRect(-tw / 2, -fontSize * 0.62, tw, fontSize * 1.24);
            } else if (pos === 'below') {
                ctx.textBaseline = 'top';
                dy = 4 / z;
            } else {
                ctx.textBaseline = 'bottom';
                dy = -3 / z;
            }

            ctx.fillStyle = global.ajustarTonalidade ? global.ajustarTonalidade(clr, 0.30) : clr;
            ctx.fillText(label, 0, dy);
            ctx.restore();
        }
        ctx.restore();
    }

    function _drawVestige(ctx, v, zoomForStroke) {
        const z = zoomForStroke || 1;
        const cfg = CQ.croquiConfig || {};
        const fontSize = (cfg.elementFontSize || cfg.fontSize || 12) / z;
        const borderWidth = (cfg.elementLineWidth || cfg.lineWidth || 2) / z;
        const radius = (fontSize + 4 / z);

        ctx.save();
        ctx.beginPath();
        ctx.arc(v.x, v.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
        ctx.strokeStyle = '#c62828';
        ctx.lineWidth = borderWidth;
        ctx.stroke();

        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = global.ajustarTonalidade ? global.ajustarTonalidade('#c62828', 0.30) : '#8e0000';
        ctx.fillText(v.number, v.x, v.y);
        ctx.restore();
    }

    function _drawFreehandStroke(ctx, stroke, zoomForStroke) {
        if (!stroke || !stroke.points || stroke.points.length < 2) return;
        const z = zoomForStroke || 1;
        ctx.save();
        ctx.strokeStyle = stroke.color || '#1e293b';
        ctx.lineWidth = (stroke.width || 2) / z;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
            ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
    }

    function _drawSelectionOverlay(ctx) {
        const box = global.cqGetSelectionBox ? global.cqGetSelectionBox() : null;
        if (!box) return;

        const z = CQ.zoom;
        const hw = box.w / 2;
        const hh = box.h / 2;
        const rotOffset = 28 / z;
        const handleSize = 8 / z;

        ctx.save();
        ctx.translate(box.cx, box.cy);
        ctx.rotate((box.rot * Math.PI) / 180);

        // Caixa tracejada
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.6 / z;
        ctx.setLineDash([6 / z, 4 / z]);
        ctx.strokeRect(-hw, -hh, box.w, box.h);
        ctx.setLineDash([]);

        // Haste + alça circular de rotação
        ctx.beginPath();
        ctx.moveTo(0, -hh);
        ctx.lineTo(0, -hh - rotOffset);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, -hh - rotOffset, 6 / z, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 / z;
        ctx.stroke();

        // 8 alças de redimensionamento
        const pts = [
            [-hw, -hh], [0, -hh], [hw, -hh],
            [hw, 0], [hw, hh], [0, hh],
            [-hw, hh], [-hw, 0]
        ];
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.5 / z;
        pts.forEach(([hx, hy]) => {
            ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
            ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        });

        // Badge de dimensões reais durante seleção
        if (CQ.zoom >= 0.35) {
            const dimText = `${global.formatDistance(box.w)} × ${global.formatDistance(box.h)} | ${Math.round(box.rot)}°`;
            ctx.font = `bold ${10 / z}px sans-serif`;
            const tw = ctx.measureText(dimText).width + 10 / z;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(-tw / 2, hh + 6 / z, tw, 16 / z);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(dimText, 0, hh + 14 / z);
        }

        ctx.restore();
    }

    function _drawActiveToolPreview(ctx) {
        const z = CQ.zoom;

        // Preview de medição / calibração
        if (CQ.pendingLine) _drawMeasureLine(ctx, CQ.pendingLine, true, false, z);
        if (CQ.measurePts && CQ.measurePts.length === 1) {
            const p1 = CQ.measurePts[0];
            ctx.beginPath();
            ctx.arc(p1.x, p1.y, 6 / z, 0, Math.PI * 2);
            ctx.fillStyle = '#ea580c';
            ctx.fill();
            if (CQ.measurePreviewPt) {
                const pv = CQ.measurePreviewPt;
                ctx.save();
                ctx.strokeStyle = 'rgba(234, 88, 12, 0.7)';
                ctx.lineWidth = 2 / z;
                ctx.setLineDash([8 / z, 5 / z]);
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(pv.x, pv.y);
                ctx.stroke();
                const d = Math.hypot(pv.x - p1.x, pv.y - p1.y);
                const lbl = global.formatDistance(d);
                ctx.font = `bold ${11 / z}px sans-serif`;
                ctx.fillStyle = '#ea580c';
                ctx.textAlign = 'center';
                ctx.fillText(lbl, (p1.x + pv.x) / 2, (p1.y + pv.y) / 2 - 6 / z);
                ctx.restore();
            }
        }

        // Preview de desenho geométrico
        if (CQ.shapeDraw) {
            const sd = CQ.shapeDraw;
            ctx.save();
            ctx.strokeStyle = CQ.style.strokeColor || '#1e293b';
            ctx.lineWidth = (CQ.style.strokeWidth || 2) / z;
            ctx.setLineDash([6 / z, 4 / z]);
            if (sd.mode === 'shape_polygon' || sd.mode === 'shape_trajectory') {
                const pts = sd.pts || [];
                if (pts.length > 0) {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                    if (sd.current) ctx.lineTo(sd.current.x, sd.current.y);
                    ctx.stroke();
                }
            } else {
                const x = Math.min(sd.x1, sd.x2);
                const y = Math.min(sd.y1, sd.y2);
                const w = Math.abs(sd.x2 - sd.x1);
                const h = Math.abs(sd.y2 - sd.y1);
                if (sd.mode === 'shape_line' || sd.mode === 'shape_arrow') {
                    ctx.beginPath();
                    ctx.moveTo(sd.x1, sd.y1);
                    ctx.lineTo(sd.x2, sd.y2);
                    ctx.stroke();
                } else if (sd.mode === 'shape_circle' || sd.mode === 'shape_ellipse') {
                    const rx = sd.mode === 'shape_circle' ? Math.max(w, h) / 2 : w / 2;
                    const ry = sd.mode === 'shape_circle' ? Math.max(w, h) / 2 : h / 2;
                    ctx.beginPath();
                    ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
                    ctx.stroke();
                } else {
                    ctx.strokeRect(x, y, w, h);
                }
            }
            ctx.restore();
        }

        // Preview de Marquee (seleção múltipla)
        if (CQ.marquee) {
            const mq = CQ.marquee;
            const x = Math.min(mq.x1, mq.x2);
            const y = Math.min(mq.y1, mq.y2);
            const w = Math.abs(mq.x2 - mq.x1);
            const h = Math.abs(mq.y2 - mq.y1);
            ctx.save();
            ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 1.2 / z;
            ctx.setLineDash([5 / z, 3 / z]);
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);
            ctx.restore();
        }
    }

    /**
     * Renderiza o conteúdo do croqui dentro de um contexto qualquer (usado na tela e em exportação).
     */
    function cqRenderScene(ctx, options) {
        const opts = options || {};
        const isExport = !!opts.isExport;
        const zoomForStroke = opts.zoomForStroke || (isExport ? 1 : CQ.zoom);

        // Folha técnica branca
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, CQ.sheet.width, CQ.sheet.height);

        // 1. Camada de fundo
        _drawBackgroundLayer(ctx);

        // 2. Grade técnica (ocultada na exportação, salvo se usuário solicitar)
        if (typeof global.cqRenderGrid === 'function') {
            global.cqRenderGrid(ctx, isExport);
        }

        // 3. Objetos ordenados pela pilha de camadas (de baixo para cima)
        const layerOrder = (CQ.layers || []).map(l => l.id);
        const sortedObjs = CQ.objects
            .map((obj, idx) => ({
                obj,
                idx,
                lIdx: layerOrder.indexOf(obj.layerId || 'layer_veiculos')
            }))
            .sort((a, b) => (a.lIdx - b.lIdx) || (a.idx - b.idx));

        sortedObjs.forEach(({ obj }) => {
            if (!global.cqIsLayerVisible(obj.layerId)) return;
            _drawObject(ctx, obj, isExport);
        });

        // 4. Desenho livre
        (CQ.freehand || []).forEach(s => _drawFreehandStroke(ctx, s, zoomForStroke));
        if (!isExport && CQ.currentStroke) _drawFreehandStroke(ctx, CQ.currentStroke, zoomForStroke);

        // 5. Vestígios
        if (global.cqIsLayerVisible('layer_vestigios')) {
            (CQ.vestiges || []).forEach(v => _drawVestige(ctx, v, zoomForStroke));
        }

        // 6. Medições técnicas
        if (global.cqIsLayerVisible('layer_medicoes')) {
            (CQ.lines || []).forEach((l, i) => {
                _drawMeasureLine(ctx, l, false, !isExport && i === CQ.selectedLineIndex, zoomForStroke);
            });
        }

        // 7. Guias de alinhamento, seleção e preview de ferramentas (nunca exportados!)
        if (!isExport) {
            if (typeof global.cqRenderSmartGuides === 'function') global.cqRenderSmartGuides(ctx);
            _drawSelectionOverlay(ctx);
            _drawActiveToolPreview(ctx);
        }
    }

    function cqRender() {
        if (!CQ.canvas || !CQ.ctx) return;
        const ctx = CQ.ctx;
        ctx.setTransform(CQ.dpr, 0, 0, CQ.dpr, 0, 0);
        const cssW = CQ.canvas.width / CQ.dpr;
        const cssH = CQ.canvas.height / CQ.dpr;

        ctx.fillStyle = '#cfd5e1';
        ctx.fillRect(0, 0, cssW, cssH);

        ctx.save();
        ctx.translate(CQ.panX, CQ.panY);
        ctx.scale(CQ.zoom, CQ.zoom);

        // Sombra suave da folha branca no editor
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, CQ.sheet.width, CQ.sheet.height);
        ctx.restore();

        cqRenderScene(ctx, { isExport: false, zoomForStroke: CQ.zoom });

        // Borda técnica da folha
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1 / CQ.zoom;
        ctx.strokeRect(0, 0, CQ.sheet.width, CQ.sheet.height);

        ctx.restore();

        if (typeof global.atualizarVisibilidadeBotaoFundo === 'function') {
            global.atualizarVisibilidadeBotaoFundo();
        }
    }

    global.cqRenderScene = cqRenderScene;
    global.cqRender = cqRender;

})(window);
