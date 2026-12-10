// ============================================================
// TOOLS.JS — Ferramentas Geométricas, Texto, Medição, Calibração e Carimbo
// ============================================================

(function (global) {
    'use strict';

    // ======================== DESENHO GEOMÉTRICO ========================
    function cqStartShapeDraw(mode, wx, wy) {
        const pt = global.cqSnapPointToGrid(wx, wy);

        // Polígono / Trajetória multi-pontos
        if (mode === 'shape_polygon' || mode === 'shape_trajectory') {
            if (!CQ.polygonPts) CQ.polygonPts = [];
            CQ.polygonPts.push(pt);
            CQ.shapeDraw = { mode, pts: CQ.polygonPts, current: pt };
            global.cqSetStatus(
                mode === 'shape_polygon'
                    ? `⬡ Polígono: ${CQ.polygonPts.length} vértice(s). Duplo clique ou Enter para fechar.`
                    : `〰️ Trajetória: ${CQ.polygonPts.length} ponto(s). Duplo clique ou Enter para finalizar.`
            );
            global.cqRender();
            return;
        }

        CQ.shapeDraw = {
            mode,
            x1: pt.x,
            y1: pt.y,
            x2: pt.x,
            y2: pt.y
        };
    }

    function cqMoveShapeDraw(wx, wy) {
        if (!CQ.shapeDraw) return;
        const pt = global.cqSnapPointToGrid(wx, wy);

        if (CQ.shapeDraw.mode === 'shape_polygon' || CQ.shapeDraw.mode === 'shape_trajectory') {
            CQ.shapeDraw.current = pt;
            global.cqRender();
            return;
        }

        // Quadrado ou círculo perfeito mantêm proporção 1:1
        if (CQ.shapeDraw.mode === 'shape_square') {
            const dx = pt.x - CQ.shapeDraw.x1;
            const dy = pt.y - CQ.shapeDraw.y1;
            const side = Math.max(Math.abs(dx), Math.abs(dy));
            CQ.shapeDraw.x2 = CQ.shapeDraw.x1 + (dx >= 0 ? side : -side);
            CQ.shapeDraw.y2 = CQ.shapeDraw.y1 + (dy >= 0 ? side : -side);
        } else {
            CQ.shapeDraw.x2 = pt.x;
            CQ.shapeDraw.y2 = pt.y;
        }
        global.cqRender();
    }

    function cqEndShapeDraw() {
        if (!CQ.shapeDraw) return;
        const sd = CQ.shapeDraw;
        if (sd.mode === 'shape_polygon' || sd.mode === 'shape_trajectory') {
            return; // finalizado por duplo clique ou Enter
        }

        const x = Math.min(sd.x1, sd.x2);
        const y = Math.min(sd.y1, sd.y2);
        const w = Math.abs(sd.x2 - sd.x1);
        const h = Math.abs(sd.y2 - sd.y1);
        CQ.shapeDraw = null;

        if (w < 4 && h < 4) {
            global.cqRender();
            return;
        }

        global.cqPushHistory('desenho geométrico');
        const mapShape = {
            shape_line: 'line',
            shape_arrow: 'arrow',
            shape_rect: 'rect',
            shape_square: 'rect',
            shape_circle: 'circle',
            shape_ellipse: 'ellipse',
            shape_arc: 'arc',
            shape_triangle: 'triangle'
        };

        const shapeType = mapShape[sd.mode] || 'rect';
        const isLineLike = (shapeType === 'line' || shapeType === 'arrow');

        let finalW = Math.max(2, w);
        let finalH = Math.max(2, h);
        if (shapeType === 'circle') {
            const d = Math.max(w, h);
            finalW = d;
            finalH = d;
        }

        const flipY = isLineLike && ((sd.x2 - sd.x1) * (sd.y2 - sd.y1) < 0);

        const obj = {
            type: 'shape',
            shapeType,
            name: _shapeDisplayName(shapeType),
            layerId: CQ.activeLayerId || 'layer_vias',
            x: isLineLike ? x : x,
            y: isLineLike ? y : y,
            w: finalW,
            h: finalH,
            flipY,
            rot: 0,
            fillColor: CQ.style.noFill ? 'none' : CQ.style.fillColor,
            noFill: !!CQ.style.noFill || isLineLike || shapeType === 'arc',
            strokeColor: CQ.style.strokeColor,
            strokeWidth: CQ.style.strokeWidth,
            opacity: CQ.style.opacity,
            lineDash: CQ.style.lineDash || 'solid',
            locked: false
        };

        CQ.objects.push(obj);
        CQ.selected = CQ.objects.length - 1;
        CQ.selectedIds = [CQ.selected];
        global.cqSetMode('select');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqFinishPolyDraw() {
        const sd = CQ.shapeDraw;
        if (!sd || (sd.mode !== 'shape_polygon' && sd.mode !== 'shape_trajectory')) return;
        const pts = (CQ.polygonPts || []).slice();
        CQ.polygonPts = [];
        CQ.shapeDraw = null;

        if (pts.length < 2) {
            global.cqRender();
            return;
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        pts.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
        });

        const w = Math.max(10, maxX - minX);
        const h = Math.max(10, maxY - minY);
        const normPts = pts.map(p => ({ rx: (p.x - minX) / w, ry: (p.y - minY) / h }));

        global.cqPushHistory(sd.mode === 'shape_polygon' ? 'polígono' : 'trajetória');
        const isTrajectory = sd.mode === 'shape_trajectory';

        CQ.objects.push({
            type: 'shape',
            shapeType: isTrajectory ? 'trajectory' : 'polygon',
            name: isTrajectory ? 'Trajetória' : 'Polígono',
            layerId: isTrajectory ? 'layer_vestigios' : (CQ.activeLayerId || 'layer_vias'),
            x: minX,
            y: minY,
            w,
            h,
            points: normPts,
            rot: 0,
            fillColor: isTrajectory || CQ.style.noFill ? 'none' : CQ.style.fillColor,
            noFill: isTrajectory || !!CQ.style.noFill,
            strokeColor: isTrajectory ? '#2563eb' : CQ.style.strokeColor,
            strokeWidth: CQ.style.strokeWidth || 2.5,
            opacity: CQ.style.opacity,
            lineDash: isTrajectory ? 'dashed' : (CQ.style.lineDash || 'solid'),
            locked: false
        });

        CQ.selected = CQ.objects.length - 1;
        CQ.selectedIds = [CQ.selected];
        global.cqSetMode('select');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function _shapeDisplayName(st) {
        const names = {
            line: 'Linha Reta',
            arrow: 'Seta',
            rect: 'Retângulo',
            circle: 'Círculo',
            ellipse: 'Elipse',
            arc: 'Arco',
            triangle: 'Triângulo',
            polygon: 'Polígono',
            trajectory: 'Trajetória'
        };
        return names[st] || 'Forma';
    }

    // ======================== SISTEMA DE TEXTOS ========================
    function cqInsertNewText(wx, wy, initialText) {
        const text = initialText || 'Novo Texto';
        const fs = (CQ.croquiConfig && CQ.croquiConfig.textFontSize) || 16;
        global.cqPushHistory('inserir texto');

        const lines = text.split('\n');
        const maxLen = Math.max(4, ...lines.map(l => l.length));
        const w = Math.max(90, maxLen * fs * 0.65 + 20);
        const h = Math.max(fs + 14, lines.length * fs * 1.25 + 12);

        const obj = {
            type: 'text',
            name: 'Texto',
            layerId: 'layer_textos',
            text,
            x: wx !== undefined ? wx - w / 2 : CQ.sheet.width / 2 - w / 2,
            y: wy !== undefined ? wy - h / 2 : CQ.sheet.height / 2 - h / 2,
            w,
            h,
            fontSize: fs,
            fontBold: true,
            fontItalic: false,
            fontUnderline: false,
            textAlign: 'center',
            lineHeight: 1.25,
            letterSpacing: 0,
            verticalText: false,
            color: '#111827',
            rot: 0,
            opacity: 1,
            locked: false
        };

        CQ.objects.push(obj);
        const idx = CQ.objects.length - 1;
        CQ.selected = idx;
        CQ.selectedIds = [idx];
        global.cqSetMode('select');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        return idx;
    }

    /**
     * Abre editor inline flutuante sobre o objeto de texto para edição sem excluir/reinserir.
     */
    function cqOpenInlineTextEditor(idx) {
        const o = CQ.objects[idx];
        if (!o || o.type !== 'text') return;
        const box = document.getElementById('cqInlineTextEditor');
        const area = document.getElementById('cqInlineTextArea');
        if (!box || !area) return;

        const scr = global.worldToScreen(o.x, o.y);
        const canvasRect = CQ.canvas.getBoundingClientRect();
        const left = Math.max(10, Math.min(canvasRect.width - 220, scr.x - canvasRect.left));
        const top = Math.max(10, Math.min(canvasRect.height - 90, scr.y - canvasRect.top));

        box.style.left = `${left}px`;
        box.style.top = `${top}px`;
        box.style.display = 'block';
        area.value = o.text || '';
        area.style.width = `${Math.max(150, (o.w || 160) * CQ.zoom)}px`;
        area.style.height = `${Math.max(46, (o.h || 46) * CQ.zoom)}px`;
        area.dataset.objIndex = String(idx);
        setTimeout(() => { area.focus(); area.select(); }, 20);
    }

    function cqCommitInlineTextEditor() {
        const box = document.getElementById('cqInlineTextEditor');
        const area = document.getElementById('cqInlineTextArea');
        if (!box || !area || box.style.display === 'none') return;

        const idx = parseInt(area.dataset.objIndex, 10);
        const o = CQ.objects[idx];
        if (o && o.type === 'text') {
            const newText = area.value;
            if (newText !== o.text) {
                global.cqPushHistory('editar texto');
                o.text = newText;
                const lines = newText.split('\n');
                const fs = o.fontSize || 14;
                const maxLen = Math.max(1, ...lines.map(l => l.length));
                o.w = Math.max(o.w || 80, maxLen * fs * 0.62 + 20);
                o.h = Math.max(fs + 12, lines.length * fs * (o.lineHeight || 1.25) + 12);
            }
        }
        box.style.display = 'none';
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    // ======================== MEDIÇÃO TÉCNICA E CALIBRAÇÃO ========================
    function _constrainMeasurePoint(p1, p2) {
        const sub = (CQ.measureConfig && CQ.measureConfig.subMode) || 'free';
        if (sub === 'h') {
            return { x: p2.x, y: p1.y };
        }
        if (sub === 'v') {
            return { x: p1.x, y: p2.y };
        }
        if (CQ.locked && typeof global._cqSnapTo45 === 'function') {
            return global._cqSnapTo45(p1, p2);
        }
        return { x: p2.x, y: p2.y };
    }

    function cqHandleMeasureOrCalibrateClick(wx, wy) {
        const snapped = global.cqSnapPointToGrid(wx, wy);
        CQ.measurePts.push({ x: snapped.x, y: snapped.y });

        if (CQ.measurePts.length === 1) {
            const label = CQ.mode === 'calibrate'
                ? '🎯 Calibração: clique/toque no 2º ponto da distância conhecida.'
                : '📐 Medição: clique/toque no 2º ponto.';
            global.cqSetStatus(label);
            global.cqRender();
            return;
        }

        const p1 = CQ.measurePts[0];
        const p2 = CQ.mode === 'calibrate' ? snapped : _constrainMeasurePoint(p1, snapped);
        const distPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        CQ.measurePts = [];
        CQ.measurePreviewPt = null;

        if (distPx < 2) {
            global.cqRender();
            return;
        }

        // Modo Calibração de Escala
        if (CQ.mode === 'calibrate') {
            const realStr = prompt(
                `Calibração de Escala:\nDistância medida no desenho: ${Math.round(distPx)} px.\nInforme a distância REAL em metros (ex: 4.50):`,
                global.pxToMeters(distPx).toFixed(2)
            );
            if (realStr !== null) {
                const realM = parseFloat(realStr.replace(',', '.'));
                if (!isNaN(realM) && realM > 0) {
                    global.cqPushHistory('calibrar escala');
                    CQ.scale.pixelsPerMeter = distPx / realM;
                    CQ.scale.ratioLabel = 'Calibrada';
                    // Recalcula rótulos automáticos das medições existentes não manuais
                    CQ.lines.forEach(l => {
                        if (!l.manualLabel) {
                            const d = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
                            l.label = global.formatDistance(d, l.decimals);
                        }
                    });
                    if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                    global.showToast(`✅ Escala calibrada: ${CQ.scale.pixelsPerMeter.toFixed(2)} px/m`, 'success');
                } else {
                    global.showToast('⚠️ Informe um valor em metros maior que zero.', 'warning');
                }
            }
            global.cqSetMode('select');
            global.cqRender();
            return;
        }

        // Modo Medição Técnica
        const mc = CQ.measureConfig;
        const autoLabel = global.formatDistance(distPx, mc.decimals);
        const lineObj = {
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
            subMode: mc.subMode,
            label: autoLabel,
            manualLabel: false,
            color: mc.color || CQ.currentColor || '#c62828',
            fontSize: mc.fontSize || 12,
            lineWidth: mc.lineWidth || 2,
            arrowSize: mc.arrowSize || 10,
            decimals: mc.decimals !== undefined ? mc.decimals : 2,
            endStyle: mc.endStyle || 'arrow',
            extensionLines: mc.extensionLines !== false,
            textPosition: mc.textPosition || 'above',
            keepTextHorizontal: !!mc.keepTextHorizontal,
            textRot: 0
        };

        if (mc.askManualValue) {
            CQ.pendingLine = lineObj;
            global.cqRender();
            if (typeof global.cqShowMedidaPopup === 'function') {
                global.cqShowMedidaPopup(autoLabel);
            }
        } else {
            global.cqPushHistory('inserir medição');
            CQ.lines.push(lineObj);
            CQ.selectedLineIndex = CQ.lines.length - 1;
            global.actionHistory.push({ type: 'measure', index: CQ.lines.length - 1 });
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            global.showToast(`📏 Medida registrada: ${autoLabel}`, 'success');
        }
    }

    /**
     * Rotaciona uma linha de medição em torno do seu ponto médio mantendo sua distância real exata!
     */
    function cqRotateMeasureLine(lineIdx, deltaDeg, absoluteDeg) {
        const l = CQ.lines[lineIdx];
        if (!l) return;
        global.cqPushHistory('rotacionar medição');
        const mx = (l.x1 + l.x2) / 2;
        const my = (l.y1 + l.y2) / 2;
        const halfLen = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) / 2;
        const curRad = Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
        const newRad = absoluteDeg !== undefined
            ? (absoluteDeg * Math.PI) / 180
            : curRad + (deltaDeg * Math.PI) / 180;

        l.x1 = mx - halfLen * Math.cos(newRad);
        l.y1 = my - halfLen * Math.sin(newRad);
        l.x2 = mx + halfLen * Math.cos(newRad);
        l.y2 = my + halfLen * Math.sin(newRad);
        // Distância numérica preservada com precisão matemática!
        if (!l.manualLabel) {
            l.label = global.formatDistance(halfLen * 2, l.decimals);
        }
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    // ======================== CARIMBO PERICIAL & LEGENDA AUTOMÁTICA ========================
    function cqInsertOrUpdateTitleBlock() {
        const tb = CQ.titleBlock;
        global.cqPushHistory('carimbo pericial');
        const existingIdx = CQ.objects.findIndex(o => o.type === 'titleBlock');
        const w = 360;
        const h = 118;
        const x = CQ.sheet.width - w - 18;
        const y = CQ.sheet.height - h - 18;

        const dataObj = {
            type: 'titleBlock',
            name: 'Quadro de Identificação Pericial',
            layerId: 'layer_textos',
            x: existingIdx >= 0 ? CQ.objects[existingIdx].x : x,
            y: existingIdx >= 0 ? CQ.objects[existingIdx].y : y,
            w: existingIdx >= 0 ? CQ.objects[existingIdx].w : w,
            h: existingIdx >= 0 ? CQ.objects[existingIdx].h : h,
            rot: existingIdx >= 0 ? CQ.objects[existingIdx].rot : 0,
            opacity: 1,
            locked: false,
            data: {
                titulo: tb.titulo || 'CROQUI TÉCNICO PERICIAL',
                protocolo: tb.protocolo || (global.state && global.state.protocolo) || '',
                endereco: tb.endereco || (global.state && global.state.endereco) || '',
                data: tb.data || (global.state && global.state.data) || '',
                responsavel: tb.responsavel || (global.state && global.state.responsavel) || '',
                observacoes: tb.observacoes || '',
                escala: CQ.scale.ratioLabel || `1 px = ${global.pxToMeters(1).toFixed(3)} m`
            }
        };

        if (existingIdx >= 0) {
            CQ.objects[existingIdx] = dataObj;
            CQ.selected = existingIdx;
        } else {
            CQ.objects.push(dataObj);
            CQ.selected = CQ.objects.length - 1;
        }
        CQ.selectedIds = [CQ.selected];
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast('📋 Quadro de identificação atualizado no croqui!', 'success');
    }

    function cqInsertOrUpdateLegend() {
        global.cqPushHistory('gerar legenda automática');
        const entries = [];
        const seenNames = new Set();

        CQ.objects.forEach(o => {
            if (o.type === 'legend' || o.type === 'titleBlock') return;
            if (o.vehicleLabel) {
                entries.push({
                    badge: o.vehicleLabel,
                    color: o.fillColor || o.color || '#c62828',
                    text: `${o.name || 'Veículo'}${o.placaVeiculo ? ' (' + o.placaVeiculo + ')' : ''}`
                });
                return;
            }
            if (o.name && !seenNames.has(o.name)) {
                seenNames.add(o.name);
                entries.push({
                    badge: '●',
                    color: o.fillColor || o.strokeColor || o.color || '#1e293b',
                    text: o.name
                });
            }
        });

        (CQ.vestiges || []).forEach(v => {
            entries.push({
                badge: String(v.number),
                color: '#c62828',
                text: `${v.description} (${v.relativePos || ''})`
            });
        });

        if (entries.length === 0) {
            entries.push({ badge: 'i', color: '#3b82f6', text: 'Nenhum elemento cadastrado ainda' });
        }

        const existingIdx = CQ.objects.findIndex(o => o.type === 'legend');
        const w = 240;
        const h = Math.max(76, 36 + entries.length * 18);
        const obj = {
            type: 'legend',
            name: 'Legenda Automática',
            layerId: 'layer_textos',
            x: existingIdx >= 0 ? CQ.objects[existingIdx].x : 18,
            y: existingIdx >= 0 ? CQ.objects[existingIdx].y : CQ.sheet.height - h - 18,
            w: existingIdx >= 0 ? CQ.objects[existingIdx].w : w,
            h,
            rot: existingIdx >= 0 ? CQ.objects[existingIdx].rot : 0,
            opacity: 1,
            locked: false,
            entries
        };

        if (existingIdx >= 0) {
            CQ.objects[existingIdx] = obj;
            CQ.selected = existingIdx;
        } else {
            CQ.objects.push(obj);
            CQ.selected = CQ.objects.length - 1;
        }
        CQ.selectedIds = [CQ.selected];
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast('📑 Legenda automática gerada no croqui!', 'success');
    }

    global.cqStartShapeDraw = cqStartShapeDraw;
    global.cqMoveShapeDraw = cqMoveShapeDraw;
    global.cqEndShapeDraw = cqEndShapeDraw;
    global.cqFinishPolyDraw = cqFinishPolyDraw;
    global.cqInsertNewText = cqInsertNewText;
    global.cqOpenInlineTextEditor = cqOpenInlineTextEditor;
    global.cqCommitInlineTextEditor = cqCommitInlineTextEditor;
    global.cqConstrainMeasurePoint = _constrainMeasurePoint;
    global.cqHandleMeasureOrCalibrateClick = cqHandleMeasureOrCalibrateClick;
    global.cqRotateMeasureLine = cqRotateMeasureLine;
    global.cqInsertOrUpdateTitleBlock = cqInsertOrUpdateTitleBlock;
    global.cqInsertOrUpdateLegend = cqInsertOrUpdateLegend;

})(window);
