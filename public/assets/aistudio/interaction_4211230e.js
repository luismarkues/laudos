// ============================================================
// INTERACTION.JS — Mouse, Touch/Pinch (iPhone) e Teclado
// Seleção múltipla, alças de rotação/escala, arraste com guias
// ============================================================

(function (global) {
    'use strict';

    function cqApplyZoom(deltaY, clientX, clientY) {
        if (!CQ.canvas) return;
        const factor = deltaY > 0 ? 0.88 : (1 / 0.88);
        const newZoom = Math.min(Math.max(CQ.zoom * factor, 0.15), 10);
        const rect = CQ.canvas.getBoundingClientRect();
        const cssX = clientX - rect.left;
        const cssY = clientY - rect.top;
        CQ.panX = cssX - (cssX - CQ.panX) * (newZoom / CQ.zoom);
        CQ.panY = cssY - (cssY - CQ.panY) * (newZoom / CQ.zoom);
        CQ.zoom = newZoom;
        _updateZoomAndCoordsUI();
        global.cqRender();
    }

    function _updateZoomAndCoordsUI(worldPt) {
        const zEl = document.getElementById('cqZoomDisplay');
        if (zEl) zEl.textContent = `${Math.round(CQ.zoom * 100)}%`;

        if (worldPt) {
            CQ.lastCursorWorld = worldPt;
            const cEl = document.getElementById('cqCoordsDisplay');
            if (cEl) {
                const xm = global.pxToMeters(worldPt.x);
                const ym = global.pxToMeters(worldPt.y);
                cEl.textContent = CQ.scale.unit === 'cm'
                    ? `X: ${Math.round(xm * 100)} cm | Y: ${Math.round(ym * 100)} cm`
                    : `X: ${xm.toFixed(2)} m | Y: ${ym.toFixed(2)} m`;
            }
        }
    }

    function cqCenterAndFit() {
        if (!CQ.canvas) return;
        const cssW = CQ.canvas.width / CQ.dpr;
        const cssH = CQ.canvas.height / CQ.dpr;
        const pad = 28;
        const scaleX = (cssW - pad * 2) / CQ.sheet.width;
        const scaleY = (cssH - pad * 2) / CQ.sheet.height;
        CQ.zoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.15), 2.5);
        CQ.panX = (cssW - CQ.sheet.width * CQ.zoom) / 2;
        CQ.panY = (cssH - CQ.sheet.height * CQ.zoom) / 2;
        _updateZoomAndCoordsUI();
        global.cqRender();
    }

    function cqCenterView() {
        if (!CQ.canvas) return;
        const cssW = CQ.canvas.width / CQ.dpr;
        const cssH = CQ.canvas.height / CQ.dpr;
        CQ.panX = (cssW - CQ.sheet.width * CQ.zoom) / 2;
        CQ.panY = (cssH - CQ.sheet.height * CQ.zoom) / 2;
        _updateZoomAndCoordsUI();
        global.cqRender();
    }

    // ======================== PONTO DE ENTRADA UNIFICADO (DOWN/MOVE/UP) ========================
    function _pointerDown(clientX, clientY, opts) {
        const world = global.screenToWorld(clientX, clientY);
        _updateZoomAndCoordsUI(world);

        // Fecha editor inline se clicar fora dele
        if (typeof global.cqCommitInlineTextEditor === 'function') {
            global.cqCommitInlineTextEditor();
        }

        // Hook PeritoField: escolha de veículo para aplicar cor
        if (typeof global.cqTentarAplicarCorPendente === 'function' && global.cqTentarAplicarCorPendente(world.x, world.y)) {
            return;
        }

        if (opts.middle || CQ.spaceDown || CQ.mode === 'pan') {
            CQ.isPanning = true;
            CQ.panStartX = clientX;
            CQ.panStartY = clientY;
            if (CQ.canvas) CQ.canvas.style.cursor = 'grabbing';
            return;
        }

        if (CQ.mode === 'medir' || CQ.mode === 'calibrate') {
            global.cqHandleMeasureOrCalibrateClick(world.x, world.y);
            return;
        }

        if (CQ.mode === 'vestige') {
            if (typeof global.cqHandleVestigeClick === 'function') {
                global.cqHandleVestigeClick(world.x, world.y);
            }
            return;
        }

        if (CQ.mode === 'draw') {
            if (typeof global.cqStartFreehandStroke === 'function') {
                global.cqStartFreehandStroke(world.x, world.y);
            }
            return;
        }

        if (CQ.mode && CQ.mode.startsWith('shape_')) {
            global.cqStartShapeDraw(CQ.mode, world.x, world.y);
            return;
        }

        // MODO SELEÇÃO:
        // 1. Verifica primeiro se clicou numa alça (rotação ou 8 pontos de redimensionamento)
        const handleHit = global.cqHitTestSelectionHandles(world.x, world.y);
        if (handleHit) {
            const indices = global.cqGetSelectedIndices();
            const anyLocked = indices.some(i => CQ.objects[i]?.locked || global.cqIsLayerLocked(CQ.objects[i]?.layerId));
            if (anyLocked) {
                global.showToast('🔒 Objeto ou camada bloqueada.', 'warning');
                return;
            }
            global.cqPushHistory(handleHit.type === 'rotate' ? 'rotacionar' : 'redimensionar');
            if (handleHit.type === 'rotate') {
                const startAngle = Math.atan2(world.y - handleHit.box.cy, world.x - handleHit.box.cx) * 180 / Math.PI;
                CQ.rotateHandle = {
                    cx: handleHit.box.cx,
                    cy: handleHit.box.cy,
                    startPointerAngle: startAngle,
                    items: indices.map(i => ({
                        index: i,
                        origRot: CQ.objects[i].rot || 0,
                        origX: CQ.objects[i].x,
                        origY: CQ.objects[i].y,
                        b: global.cqGetObjectBounds(CQ.objects[i])
                    }))
                };
                return;
            }
            if (handleHit.type === 'resize') {
                CQ.resizeHandle = {
                    handle: handleHit.handle,
                    box: { ...handleHit.box },
                    startWorld: { ...world },
                    items: indices.map(i => ({
                        index: i,
                        origX: CQ.objects[i].x,
                        origY: CQ.objects[i].y,
                        origW: global.cqGetObjectSize(CQ.objects[i]).w,
                        origH: global.cqGetObjectSize(CQ.objects[i]).h,
                        origFs: CQ.objects[i].fontSize || 14
                    }))
                };
                return;
            }
        }

        // 2. Verifica objeto sob o cursor
        const hit = global.cqHitTest(world.x, world.y, false);
        if (hit >= 0) {
            CQ.selectedLineIndex = -1;
            const hitGid = CQ.objects[hit]?.groupId;
            const hitMembers = hitGid
                ? CQ.objects.map((o, idx) => (o.groupId === hitGid ? idx : -1)).filter(i => i >= 0)
                : [hit];

            if (opts.shift) {
                const cur = new Set(global.cqGetSelectedIndices());
                const allIn = hitMembers.every(m => cur.has(m));
                hitMembers.forEach(m => { if (allIn) cur.delete(m); else cur.add(m); });
                CQ.selectedIds = [...cur];
                CQ.selected = CQ.selectedIds.length > 0 ? CQ.selectedIds[CQ.selectedIds.length - 1] : -1;
            } else {
                const alreadyInMulti = (CQ.selectedIds || []).includes(hit) && CQ.selectedIds.length > 1;
                if (!alreadyInMulti) {
                    CQ.selected = hit;
                    CQ.selectedIds = hitMembers;
                } else {
                    CQ.selected = hit;
                }
            }

            const indices = global.cqGetSelectedIndices();
            const canMove = indices.length > 0 && !indices.some(i => CQ.objects[i]?.locked || global.cqIsLayerLocked(CQ.objects[i]?.layerId));

            if (canMove) {
                global.cqPushHistory('mover objeto');
                CQ.drag = {
                    startX: world.x,
                    startY: world.y,
                    items: indices.map(i => ({
                        index: i,
                        origX: CQ.objects[i].x,
                        origY: CQ.objects[i].y
                    }))
                };
                if (CQ.canvas) CQ.canvas.style.cursor = 'move';
            } else if (indices.length > 0) {
                global.showToast('🔒 Objeto/camada travada para movimentação.', 'warning');
            }

            if (typeof global.cqShowObjControls === 'function') global.cqShowObjControls(true);
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }

        // 3. Verifica se clicou em uma linha de medição técnica
        const lineHit = global.cqHitTestMeasureLine(world.x, world.y);
        if (lineHit >= 0) {
            CQ.selected = -1;
            CQ.selectedIds = [];
            CQ.selectedLineIndex = lineHit;
            const l = CQ.lines[lineHit];
            global.cqPushHistory('mover medição');
            CQ.drag = {
                isMeasureLine: true,
                lineIndex: lineHit,
                startX: world.x,
                startY: world.y,
                origX1: l.x1, origY1: l.y1,
                origX2: l.x2, origY2: l.y2
            };
            if (typeof global.cqShowObjControls === 'function') global.cqShowObjControls(false);
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }

        // 4. Nenhum elemento clicado: inicia seleção por retângulo (Marquee) se mouse esquerdo; ou pan no touch
        CQ.selected = -1;
        CQ.selectedIds = [];
        CQ.selectedLineIndex = -1;
        if (typeof global.cqShowObjControls === 'function') global.cqShowObjControls(false);
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();

        if (opts.isTouch) {
            CQ.isPanning = true;
            CQ.panStartX = clientX;
            CQ.panStartY = clientY;
        } else {
            CQ.marquee = { x1: world.x, y1: world.y, x2: world.x, y2: world.y };
        }
        global.cqRender();
    }

    function _pointerMove(clientX, clientY, opts) {
        const world = global.screenToWorld(clientX, clientY);
        _updateZoomAndCoordsUI(world);

        if (CQ.isDrawingFreehand && typeof global.cqAddFreehandPoint === 'function') {
            global.cqAddFreehandPoint(world.x, world.y);
            return;
        }

        if (CQ.shapeDraw) {
            global.cqMoveShapeDraw(world.x, world.y);
            return;
        }

        // Rotação pela alça visual
        if (CQ.rotateHandle) {
            const rh = CQ.rotateHandle;
            const curAngle = Math.atan2(world.y - rh.cy, world.x - rh.cx) * 180 / Math.PI;
            let delta = curAngle - rh.startPointerAngle;

            // Snap de ângulo (Shift força 15°; ou respeita CQ.rotationSnap)
            const snapDeg = opts.shift ? 15 : (CQ.rotationSnap !== 'free' ? Number(CQ.rotationSnap) : 0);

            if (rh.items.length === 1) {
                const it = rh.items[0];
                let newRot = it.origRot + delta;
                if (snapDeg > 0) newRot = Math.round(newRot / snapDeg) * snapDeg;
                CQ.objects[it.index].rot = ((newRot % 360) + 360) % 360;
            } else {
                if (snapDeg > 0) delta = Math.round(delta / snapDeg) * snapDeg;
                const rad = (delta * Math.PI) / 180;
                const cos = Math.cos(rad);
                const sin = Math.sin(rad);
                rh.items.forEach(it => {
                    const obj = CQ.objects[it.index];
                    const dx = it.b.cx - rh.cx;
                    const dy = it.b.cy - rh.cy;
                    const ncx = rh.cx + dx * cos - dy * sin;
                    const ncy = rh.cy + dx * sin + dy * cos;
                    obj.x = ncx - it.b.w / 2;
                    obj.y = ncy - it.b.h / 2;
                    obj.rot = ((it.origRot + delta) % 360 + 360) % 360;
                });
            }
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }

        // Redimensionamento pelas 8 alças (atualiza dimensões reais)
        if (CQ.resizeHandle) {
            const rz = CQ.resizeHandle;
            const dx = world.x - rz.startWorld.x;
            const dy = world.y - rz.startWorld.y;

            if (rz.items.length === 1 && rz.box.single) {
                const it = rz.items[0];
                const obj = CQ.objects[it.index];
                const rad = ((obj.rot || 0) * Math.PI) / 180;
                // Converte delta do mundo para eixos locais do objeto
                const ldx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
                const ldy = dx * Math.sin(-rad) + dy * Math.cos(-rad);

                let newW = it.origW;
                let newH = it.origH;
                let shiftLocalX = 0;
                let shiftLocalY = 0;

                if (rz.handle.includes('e')) { newW = Math.max(8, it.origW + ldx); shiftLocalX = (newW - it.origW) / 2; }
                if (rz.handle.includes('w')) { newW = Math.max(8, it.origW - ldx); shiftLocalX = -(newW - it.origW) / 2; }
                if (rz.handle.includes('s')) { newH = Math.max(8, it.origH + ldy); shiftLocalY = (newH - it.origH) / 2; }
                if (rz.handle.includes('n')) { newH = Math.max(8, it.origH - ldy); shiftLocalY = -(newH - it.origH) / 2; }

                // Se manter proporção nos cantos quando Shift pressionado
                if (opts.shift && rz.handle.length === 2) {
                    const ratio = it.origW / Math.max(1, it.origH);
                    newH = newW / ratio;
                }

                const oldCx = it.origX + it.origW / 2;
                const oldCy = it.origY + it.origH / 2;
                const newCx = oldCx + shiftLocalX * Math.cos(rad) - shiftLocalY * Math.sin(rad);
                const newCy = oldCy + shiftLocalX * Math.sin(rad) + shiftLocalY * Math.cos(rad);

                obj.w = newW;
                obj.h = newH;
                obj.x = newCx - newW / 2;
                obj.y = newCy - newH / 2;
            } else {
                // Redimensionamento proporcional de seleção múltipla
                const sx = rz.handle.includes('e') ? Math.max(0.2, (rz.box.w + dx) / rz.box.w)
                    : rz.handle.includes('w') ? Math.max(0.2, (rz.box.w - dx) / rz.box.w) : 1;
                const sy = rz.handle.includes('s') ? Math.max(0.2, (rz.box.h + dy) / rz.box.h)
                    : rz.handle.includes('n') ? Math.max(0.2, (rz.box.h - dy) / rz.box.h) : 1;

                const anchorX = rz.handle.includes('w') ? rz.box.x + rz.box.w : rz.box.x;
                const anchorY = rz.handle.includes('n') ? rz.box.y + rz.box.h : rz.box.y;

                rz.items.forEach(it => {
                    const obj = CQ.objects[it.index];
                    obj.w = Math.max(8, it.origW * sx);
                    obj.h = Math.max(8, it.origH * sy);
                    obj.x = anchorX + (it.origX - anchorX) * sx;
                    obj.y = anchorY + (it.origY - anchorY) * sy;
                });
            }
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }

        // Arraste de objetos ou linha de medição
        if (CQ.drag) {
            if (CQ.drag.isMeasureLine) {
                const l = CQ.lines[CQ.drag.lineIndex];
                if (l) {
                    const dx = world.x - CQ.drag.startX;
                    const dy = world.y - CQ.drag.startY;
                    l.x1 = CQ.drag.origX1 + dx;
                    l.y1 = CQ.drag.origY1 + dy;
                    l.x2 = CQ.drag.origX2 + dx;
                    l.y2 = CQ.drag.origY2 + dy;
                    global.cqRender();
                }
                return;
            }

            let dx = world.x - CQ.drag.startX;
            let dy = world.y - CQ.drag.startY;

            // Snap à grade
            if (CQ.grid && CQ.grid.snap && CQ.drag.items.length > 0) {
                const first = CQ.drag.items[0];
                const snapped = global.cqSnapPointToGrid(first.origX + dx, first.origY + dy);
                dx = snapped.x - first.origX;
                dy = snapped.y - first.origY;
            }

            // Aplica movimento provisório para calcular guias de alinhamento
            CQ.drag.items.forEach(it => {
                const obj = CQ.objects[it.index];
                if (obj) {
                    obj.x = it.origX + dx;
                    obj.y = it.origY + dy;
                }
            });

            const box = global.cqGetSelectionBox();
            if (box) {
                const guideRes = global.cqComputeSmartGuides(CQ.drag.items.map(i => i.index), box);
                CQ.activeGuides = guideRes.guides;
                if (guideRes.dx !== 0 || guideRes.dy !== 0) {
                    CQ.drag.items.forEach(it => {
                        const obj = CQ.objects[it.index];
                        if (obj) {
                            obj.x += guideRes.dx;
                            obj.y += guideRes.dy;
                        }
                    });
                }
            }

            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }

        if (CQ.marquee) {
            CQ.marquee.x2 = world.x;
            CQ.marquee.y2 = world.y;
            global.cqRender();
            return;
        }

        if (CQ.isPanning) {
            CQ.panX += clientX - CQ.panStartX;
            CQ.panY += clientY - CQ.panStartY;
            CQ.panStartX = clientX;
            CQ.panStartY = clientY;
            global.cqRender();
            return;
        }

        if ((CQ.mode === 'medir' || CQ.mode === 'calibrate') && CQ.measurePts.length === 1) {
            const snapped = global.cqSnapPointToGrid(world.x, world.y);
            CQ.measurePreviewPt = CQ.mode === 'calibrate' ? snapped : global.cqConstrainMeasurePoint(CQ.measurePts[0], snapped);
            global.cqRender();
        }
    }

    function _pointerUp() {
        if (CQ.isDrawingFreehand && typeof global.cqEndFreehandStroke === 'function') {
            global.cqEndFreehandStroke();
        }
        if (CQ.shapeDraw && CQ.shapeDraw.mode !== 'shape_polygon' && CQ.shapeDraw.mode !== 'shape_trajectory') {
            global.cqEndShapeDraw();
        }
        if (CQ.marquee) {
            const mq = CQ.marquee;
            const x = Math.min(mq.x1, mq.x2);
            const y = Math.min(mq.y1, mq.y2);
            const w = Math.abs(mq.x2 - mq.x1);
            const h = Math.abs(mq.y2 - mq.y1);
            CQ.marquee = null;

            if (w > 6 || h > 6) {
                const hits = [];
                CQ.objects.forEach((o, idx) => {
                    if (!global.cqIsLayerVisible(o.layerId)) return;
                    const b = global.cqGetObjectBounds(o);
                    if (b.x + b.w >= x && b.x <= x + w && b.y + b.h >= y && b.y <= y + h) {
                        hits.push(idx);
                    }
                });
                CQ.selectedIds = hits;
                CQ.selected = hits.length > 0 ? hits[hits.length - 1] : -1;
                if (typeof global.cqShowObjControls === 'function') global.cqShowObjControls(hits.length > 0);
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            }
        }

        CQ.drag = null;
        CQ.resizeHandle = null;
        CQ.rotateHandle = null;
        CQ.activeGuides = [];
        CQ.isPanning = false;
        if (typeof global._atualizarCursor === 'function') global._atualizarCursor();
        global.cqRender();
    }

    // ======================== LISTENERS DOM ========================
    function cqMouseDown(e) {
        e.preventDefault();
        _pointerDown(e.clientX, e.clientY, {
            middle: e.button === 1,
            shift: e.shiftKey,
            isTouch: false
        });
    }

    function cqMouseMove(e) {
        _pointerMove(e.clientX, e.clientY, { shift: e.shiftKey });
    }

    function cqMouseUp() {
        _pointerUp();
    }

    function cqDoubleClick(e) {
        const world = global.screenToWorld(e.clientX, e.clientY);
        if (CQ.shapeDraw && (CQ.shapeDraw.mode === 'shape_polygon' || CQ.shapeDraw.mode === 'shape_trajectory')) {
            global.cqFinishPolyDraw();
            return;
        }

        const hit = global.cqHitTest(world.x, world.y, false);
        if (hit >= 0) {
            const o = CQ.objects[hit];
            if (o.type === 'text') {
                global.cqOpenInlineTextEditor(hit);
                return;
            }
            if (o.type === 'titleBlock') {
                const tabBtn = document.querySelector('[data-right-tab="tabLaudo"]');
                if (tabBtn) tabBtn.click();
                global.showToast('Edite os campos do Quadro de Identificação no painel direito.', 'info');
                return;
            }
        }

        const lineHit = global.cqHitTestMeasureLine(world.x, world.y);
        if (lineHit >= 0) {
            const l = CQ.lines[lineHit];
            const novo = prompt('Editar valor/texto da medição:', l.label || '');
            if (novo !== null) {
                global.cqPushHistory('editar texto da medição');
                l.label = novo.trim();
                l.manualLabel = true;
                global.cqRender();
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            }
        }
    }

    function cqOnWheel(e) {
        e.preventDefault();
        if (!e.shiftKey) {
            cqApplyZoom(e.deltaY, e.clientX, e.clientY);
        } else {
            CQ.panX -= e.deltaY;
            global.cqRender();
        }
    }

    // Touch (1 dedo + pinch 2 dedos com foco no iPhone/iPad)
    function cqTouchStart(e) {
        e.preventDefault();
        if (e.touches.length === 1) {
            const t = e.touches[0];
            _pointerDown(t.clientX, t.clientY, { isTouch: true, shift: false });
        } else if (e.touches.length === 2) {
            CQ.drag = null;
            CQ.resizeHandle = null;
            CQ.rotateHandle = null;
            CQ.isPanning = false;
            CQ.measurePts = [];
            CQ.measurePreviewPt = null;
            CQ.lastTouchDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            CQ.lastTouchMid = {
                x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
                y: (e.touches[0].clientY + e.touches[1].clientY) / 2
            };
        }
    }

    function cqTouchMove(e) {
        e.preventDefault();
        if (e.touches.length === 1) {
            const t = e.touches[0];
            _pointerMove(t.clientX, t.clientY, { shift: false });
        } else if (e.touches.length === 2) {
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const mid = {
                x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
                y: (e.touches[0].clientY + e.touches[1].clientY) / 2
            };
            if (CQ.lastTouchDist > 0) {
                const factor = dist / CQ.lastTouchDist;
                const newZoom = Math.min(Math.max(CQ.zoom * factor, 0.15), 10);
                const rect = CQ.canvas.getBoundingClientRect();
                const cssX = mid.x - rect.left;
                const cssY = mid.y - rect.top;
                CQ.panX = cssX - (cssX - CQ.panX) * (newZoom / CQ.zoom);
                CQ.panY = cssY - (cssY - CQ.panY) * (newZoom / CQ.zoom);
                CQ.zoom = newZoom;
            }
            if (CQ.lastTouchMid) {
                CQ.panX += mid.x - CQ.lastTouchMid.x;
                CQ.panY += mid.y - CQ.lastTouchMid.y;
            }
            CQ.lastTouchDist = dist;
            CQ.lastTouchMid = mid;
            _updateZoomAndCoordsUI();
            global.cqRender();
        }
    }

    function cqTouchEnd() {
        _pointerUp();
        CQ.lastTouchDist = 0;
        CQ.lastTouchMid = null;
    }

    function cqOnKeyDown(e) {
        if (e.target && e.target.matches('input,textarea,select')) {
            if (e.key === 'Escape') {
                e.target.blur();
                if (typeof global.cqCommitInlineTextEditor === 'function') global.cqCommitInlineTextEditor();
            }
            return;
        }

        if (e.code === 'Space') {
            e.preventDefault();
            CQ.spaceDown = true;
            if (CQ.canvas) CQ.canvas.style.cursor = 'grab';
            return;
        }

        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            if (e.shiftKey) global.cqRedo();
            else global.cqUndo();
            return;
        }
        if (mod && e.key.toLowerCase() === 'y') {
            e.preventDefault();
            global.cqRedo();
            return;
        }
        if (mod && e.key.toLowerCase() === 'c') {
            e.preventDefault();
            if (typeof global.cqCopySelected === 'function') global.cqCopySelected();
            return;
        }
        if (mod && e.key.toLowerCase() === 'v') {
            e.preventDefault();
            if (typeof global.cqPasteSelected === 'function') global.cqPasteSelected();
            return;
        }
        if (mod && e.key.toLowerCase() === 'd') {
            e.preventDefault();
            if (typeof global.cqDuplicateSelected === 'function') global.cqDuplicateSelected();
            return;
        }
        if (mod && e.key.toLowerCase() === 'a') {
            e.preventDefault();
            CQ.selectedIds = CQ.objects.map((_, idx) => idx);
            CQ.selected = CQ.selectedIds.length ? CQ.selectedIds[0] : -1;
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return;
        }
        if (mod && e.key === '0') {
            e.preventDefault();
            cqCenterAndFit();
            return;
        }

        if (e.key === 'Enter' && CQ.shapeDraw && (CQ.shapeDraw.mode === 'shape_polygon' || CQ.shapeDraw.mode === 'shape_trajectory')) {
            e.preventDefault();
            global.cqFinishPolyDraw();
            return;
        }

        if (e.key === 'Escape') {
            CQ.shapeDraw = null;
            CQ.polygonPts = [];
            CQ.measurePts = [];
            CQ.measurePreviewPt = null;
            if (CQ.aguardandoAplicarCor && typeof global.cqCancelarEscolhaVeiculoParaCor === 'function') {
                global.cqCancelarEscolhaVeiculoParaCor();
            }
            global.cqSetMode('select');
            global.cqRender();
            return;
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            if (CQ.selectedLineIndex >= 0) {
                global.cqPushHistory('excluir medição');
                CQ.lines.splice(CQ.selectedLineIndex, 1);
                CQ.selectedLineIndex = -1;
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                global.cqRender();
            } else if (global.cqGetSelectedIndices().length > 0 && typeof global.cqDeleteSelected === 'function') {
                global.cqDeleteSelected();
            }
            return;
        }

        // Ajuste fino com setas do teclado
        const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
        if (arrows.includes(e.key)) {
            const indices = global.cqGetSelectedIndices();
            if (indices.length > 0) {
                e.preventDefault();
                const step = e.shiftKey ? 10 : 1;
                const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
                const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
                indices.forEach(i => {
                    const o = CQ.objects[i];
                    if (o && !o.locked) {
                        o.x += dx;
                        o.y += dy;
                    }
                });
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                global.cqRender();
            }
        }
    }

    function cqOnKeyUp(e) {
        if (e.code === 'Space') {
            CQ.spaceDown = false;
            if (typeof global._atualizarCursor === 'function') global._atualizarCursor();
        }
    }

    global.cqApplyZoom = cqApplyZoom;
    global.cqCenterAndFit = cqCenterAndFit;
    global.cqCenterView = cqCenterView;
    global.cqMouseDown = cqMouseDown;
    global.cqMouseMove = cqMouseMove;
    global.cqMouseUp = cqMouseUp;
    global.cqDoubleClick = cqDoubleClick;
    global.cqOnWheel = cqOnWheel;
    global.cqTouchStart = cqTouchStart;
    global.cqTouchMove = cqTouchMove;
    global.cqTouchEnd = cqTouchEnd;
    global.cqOnKeyDown = cqOnKeyDown;
    global.cqOnKeyUp = cqOnKeyUp;
    global._updateZoomAndCoordsUI = _updateZoomAndCoordsUI;

})(window);
