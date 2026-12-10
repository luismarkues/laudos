// ============================================================
// CROQUI-COMPAT.JS — Camada 100% compatível com croqui.js (PeritoField)
// + Edição Avançada (Alinhar, Distribuir, Agrupar, Copiar/Colar, Z-Order)
// ============================================================

(function (global) {
    'use strict';

    // ======================== CANVAS DPR & CURSOR ========================
    function _ajustarCanvasParaMobile() {
        if (!CQ.canvas) return;
        const rect = CQ.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dpr = window.devicePixelRatio || 1;
        CQ.canvas.width = Math.round(rect.width * dpr);
        CQ.canvas.height = Math.round(rect.height * dpr);
        CQ.ctx = CQ.canvas.getContext('2d', { alpha: false });
        CQ.ctx.scale(dpr, dpr);
        CQ.dpr = dpr;
    }

    function _atualizarCursor() {
        if (!CQ.canvas) return;
        if (CQ.mode === 'pan') { CQ.canvas.style.cursor = 'grab'; return; }
        if (CQ.mode === 'medir' || CQ.mode === 'vestige' || CQ.mode === 'draw' ||
            CQ.mode === 'calibrate' || (CQ.mode && CQ.mode.startsWith('shape_'))) {
            CQ.canvas.style.cursor = 'crosshair';
            return;
        }
        CQ.canvas.style.cursor = 'default';
    }

    function cqSetStatus(msg) {
        const el = document.getElementById('cqStatusText');
        if (el) el.textContent = msg;
        const el2 = document.getElementById('cqStatus');
        if (el2 && !el) el2.textContent = msg;
    }

    function _atualizarBotaoModo() {
        document.querySelectorAll('[data-mode-btn]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.modeBtn === CQ.mode);
        });
        const btnMedir = document.getElementById('cqBtnMedir');
        const btnVestige = document.getElementById('cqBtnVestige');
        const btnDraw = document.getElementById('cqBtnDraw');
        if (btnMedir) btnMedir.classList.toggle('active', CQ.mode === 'medir');
        if (btnVestige) btnVestige.classList.toggle('active', CQ.mode === 'vestige');
        if (btnDraw) btnDraw.classList.toggle('active', CQ.mode === 'draw');
    }

    function cqSetMode(m) {
        if (CQ.mode === m && m !== 'select') {
            CQ.mode = 'select';
        } else {
            CQ.mode = m;
        }
        CQ.measurePts = [];
        CQ.measurePreviewPt = null;
        CQ.shapeDraw = null;
        CQ.polygonPts = [];

        if (CQ.mode === 'medir') {
            cqSetStatus('📐 Modo Medição ATIVO: clique/toque em 2 pontos.');
        } else if (CQ.mode === 'calibrate') {
            cqSetStatus('🎯 Modo Calibração: trace uma linha sobre uma distância conhecida em metros.');
        } else if (CQ.mode === 'vestige') {
            cqSetStatus('📍 Modo Vestígio ATIVO: toque no mapa para registrar vestígio numerado.');
        } else if (CQ.mode === 'draw') {
            cqSetStatus('✏️ Modo Desenho Livre ATIVO.');
        } else if (CQ.mode === 'pan') {
            cqSetStatus('✋ Modo Pan: arraste a área de trabalho.');
        } else if (CQ.mode && CQ.mode.startsWith('shape_')) {
            cqSetStatus('🔷 Arraste na folha para desenhar a forma geométrica.');
        } else {
            cqSetStatus('🖱️ Modo Seleção');
        }

        _atualizarBotaoModo();
        _atualizarCursor();
        global.cqRender();
    }

    function cqSetDrawMode() { cqSetMode('draw'); }

    function cqDesativarMedirAoInserir() {
        if (CQ.mode === 'medir') {
            CQ.mode = 'select';
            CQ.measurePts = [];
            CQ.measurePreviewPt = null;
            CQ.pendingLine = null;
            const popup = document.getElementById('cqMedidaPopup');
            if (popup) popup.style.display = 'none';
            _atualizarBotaoModo();
            _atualizarCursor();
        }
    }

    function cqDesativarModosAtivos() {
        if (['medir', 'vestige', 'draw', 'calibrate'].includes(CQ.mode) || (CQ.mode && CQ.mode.startsWith('shape_'))) {
            CQ.mode = 'select';
            CQ.measurePts = [];
            CQ.measurePreviewPt = null;
            CQ.pendingLine = null;
            CQ.isDrawingFreehand = false;
            CQ.currentStroke = null;
            CQ.shapeDraw = null;
            CQ.polygonPts = [];
            _atualizarBotaoModo();
            _atualizarCursor();
            cqSetStatus('🖱️ Modo Seleção');
            return true;
        }
        return false;
    }

    function cqResetZoom() {
        if (typeof global.cqCenterAndFit === 'function') {
            global.cqCenterAndFit();
        } else {
            CQ.zoom = 1;
            CQ.panX = 0;
            CQ.panY = 0;
            global.cqRender();
        }
    }

    // ======================== DESENHO LIVRE ========================
    function cqStartFreehandStroke(x, y) {
        cqDesativarMedirAoInserir();
        CQ.isDrawingFreehand = true;
        CQ.currentStroke = {
            color: CQ.style.strokeColor || CQ.currentColor || '#1e293b',
            width: CQ.style.strokeWidth || 2,
            points: [{ x, y }]
        };
        global.cqRender();
    }

    function cqAddFreehandPoint(x, y) {
        if (!CQ.isDrawingFreehand || !CQ.currentStroke) return;
        const pts = CQ.currentStroke.points;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 0.8 / CQ.zoom) {
            pts.push({ x, y });
            global.cqRender();
        }
    }

    function cqEndFreehandStroke() {
        if (!CQ.isDrawingFreehand) return;
        CQ.isDrawingFreehand = false;
        if (CQ.currentStroke && CQ.currentStroke.points.length > 1) {
            global.cqPushHistory('desenho livre');
            CQ.freehand.push(CQ.currentStroke);
            global.actionHistory.push({ type: 'freehand', index: CQ.freehand.length - 1 });
        }
        CQ.currentStroke = null;
        global.cqRender();
    }

    // ======================== MEDIÇÃO LEGADA + POPUP ========================
    function _cqSnapTo45(p1, p2) {
        if (!CQ.locked) return { x: p2.x, y: p2.y };
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0) return { x: p1.x, y: p1.y };
        const rawAngle = ((Math.atan2(dy, dx) * 180 / Math.PI) % 360 + 360) % 360;
        const snapped = (Math.round(rawAngle / 45) * 45) % 360;
        const rad = snapped * Math.PI / 180;
        return { x: p1.x + dist * Math.cos(rad), y: p1.y + dist * Math.sin(rad) };
    }

    function cqHandleMeasureClick(x, y) {
        global.cqHandleMeasureOrCalibrateClick(x, y);
    }

    function cqShowMedidaPopup(defaultVal) {
        const popup = document.getElementById('cqMedidaPopup');
        if (!popup) return;
        popup.style.display = 'block';
        const input = document.getElementById('cqMedidaInput');
        if (input) {
            input.value = defaultVal || '';
            setTimeout(() => { input.focus(); input.select(); }, 80);
            input.onkeydown = e => { if (e.key === 'Enter') cqConfirmarMedida(); };
        }
    }

    function cqConfirmarMedida() {
        const val = (document.getElementById('cqMedidaInput')?.value || '').trim();
        if (CQ.pendingLine) {
            global.cqPushHistory('inserir medição');
            CQ.pendingLine.label = val || CQ.pendingLine.label;
            CQ.pendingLine.manualLabel = !!val;
            CQ.lines.push({ ...CQ.pendingLine });
            global.actionHistory.push({ type: 'measure', index: CQ.lines.length - 1 });
            CQ.pendingLine = null;
            CQ.measurePreviewPt = null;
        }
        const popup = document.getElementById('cqMedidaPopup');
        if (popup) popup.style.display = 'none';
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast('📏 Medida registrada!', 'success');
    }

    function cqCancelarMedida() {
        CQ.pendingLine = null;
        CQ.measurePts = [];
        CQ.measurePreviewPt = null;
        const popup = document.getElementById('cqMedidaPopup');
        if (popup) popup.style.display = 'none';
        global.cqRender();
    }

    // ======================== VESTÍGIO ========================
    function cqHandleVestigeClick(x, y) {
        const num = CQ.vestigeCounter;
        const prev = document.getElementById('vestigeModal');
        if (prev) prev.remove();

        const xm = global.pxToMeters(x).toFixed(2);
        const ym = global.pxToMeters(y).toFixed(2);

        const html = `
        <div id="vestigeModal" style="
            position:fixed; top:50%; left:50%; transform:translate(-50%,-50%);
            background:#fff; color:#111827; padding:20px; border-radius:12px;
            border:2px solid #1e3a8a; z-index:100005;
            box-shadow:0 12px 36px rgba(0,0,0,0.45);
            min-width:290px; max-width:92vw;">
            <div style="font-weight:700; color:#1e3a8a; margin-bottom:10px; font-size:15px;">
                📍 Registrar Vestígio #${num}
            </div>
            <div style="display:flex; gap:10px; margin-bottom:12px;">
                <div style="flex:1">
                    <label style="font-size:12px; font-weight:600; color:#334155;">Dist. Horiz. (m) *</label>
                    <input id="v_posA" type="number" step="0.01" value="${xm}" inputmode="decimal"
                        style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; color:#111827;">
                </div>
                <div style="flex:1">
                    <label style="font-size:12px; font-weight:600; color:#334155;">Dist. Vert. (m) *</label>
                    <input id="v_posB" type="number" step="0.01" value="${ym}" inputmode="decimal"
                        style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; color:#111827;">
                </div>
            </div>
            <label style="font-size:12px; font-weight:600; color:#334155;">Descrição *</label>
            <input id="v_desc" type="text" placeholder="Ex: Estilhaços de vidro / Mancha hemática"
                style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; margin:4px 0 12px; background:#f8fafc; color:#111827;">
            <div style="display:flex; gap:8px;">
                <button onclick="confirmVestige(${x}, ${y}, ${num})"
                    style="flex:1; background:#1e3a8a; color:#fff; border:none; padding:10px; border-radius:8px; font-weight:700;">Salvar</button>
                <button onclick="cqCancelarVestigeModal()"
                    style="flex:1; background:#e2e8f0; color:#334155; border:none; padding:10px; border-radius:8px; font-weight:700;">Cancelar</button>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
        setTimeout(() => { document.getElementById('v_desc')?.focus(); }, 80);
    }

    function cqDesativarModoVestigeAposUso() {
        if (CQ.mode === 'vestige') {
            CQ.mode = 'select';
            _atualizarBotaoModo();
            _atualizarCursor();
            cqSetStatus('🖱️ Modo Seleção');
        }
    }

    global.cqCancelarVestigeModal = function () {
        document.getElementById('vestigeModal')?.remove();
        cqDesativarModoVestigeAposUso();
    };

    global.confirmVestige = function (x, y, num) {
        const desc = (document.getElementById('v_desc')?.value || '').trim();
        const posA = (document.getElementById('v_posA')?.value || '').trim();
        const posB = (document.getElementById('v_posB')?.value || '').trim();
        if (!desc) { global.showToast('⚠️ Informe a descrição do vestígio.', 'warning'); return; }
        const aNum = parseFloat(posA);
        const bNum = parseFloat(posB);
        if (isNaN(aNum) || isNaN(bNum)) {
            global.showToast('⚠️ Informe distâncias numéricas válidas.', 'warning');
            return;
        }
        global.cqPushHistory('inserir vestígio');
        const vestigio = {
            number: num,
            x, y,
            description: desc,
            relativePos: `${aNum.toFixed(2)}m × ${bNum.toFixed(2)}m`,
            distA: aNum,
            distB: bNum
        };
        CQ.vestiges.push(vestigio);
        CQ.vestigeCounter++;
        if (global.state) {
            state.vestiges = [...CQ.vestiges];
            state.vestigeCounter = CQ.vestigeCounter;
        }
        global.actionHistory.push({ type: 'vestige', index: CQ.vestiges.length - 1 });
        document.getElementById('vestigeModal')?.remove();
        cqDesativarModoVestigeAposUso();
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast(`✅ Vestígio ${num} registrado!`, 'success');
    };

    // ======================== OBJETOS: TRANSFORMAÇÕES & EDIÇÃO AVANÇADA ========================
    function cqRotate(deg, absolute) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        global.cqPushHistory('rotacionar');

        if (indices.length === 1) {
            const o = CQ.objects[indices[0]];
            if (o && !o.locked) {
                o.rot = absolute !== undefined
                    ? ((deg % 360) + 360) % 360
                    : (((o.rot || 0) + deg) % 360 + 360) % 360;
            }
        } else {
            const box = global.cqGetSelectionBox();
            const rad = (deg * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            indices.forEach(idx => {
                const o = CQ.objects[idx];
                if (!o || o.locked) return;
                const b = global.cqGetObjectBounds(o);
                const dx = b.cx - box.cx;
                const dy = b.cy - box.cy;
                o.x = (box.cx + dx * cos - dy * sin) - b.w / 2;
                o.y = (box.cy + dx * sin + dy * cos) - b.h / 2;
                o.rot = (((o.rot || 0) + deg) % 360 + 360) % 360;
            });
        }
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqMirrorH() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        global.cqPushHistory('espelhar');
        indices.forEach(i => {
            const o = CQ.objects[i];
            if (o && !o.locked) o.scaleX = -(o.scaleX || 1);
        });
        global.cqRender();
    }

    function cqScale(factor) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        global.cqPushHistory('redimensionar');
        indices.forEach(i => {
            const o = CQ.objects[i];
            if (!o || o.locked) return;
            if (o.type === 'text') {
                o.fontSize = Math.max(8, Math.round((o.fontSize || 14) * factor));
                o.w = Math.max(40, (o.w || 120) * factor);
                o.h = Math.max(20, (o.h || 30) * factor);
            } else {
                const b = global.cqGetObjectBounds(o);
                const nw = Math.max(8, b.w * factor);
                const nh = Math.max(8, b.h * factor);
                o.x = b.cx - nw / 2;
                o.y = b.cy - nh / 2;
                o.w = nw;
                o.h = nh;
            }
        });
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqDeleteSelected() {
        const indices = global.cqGetSelectedIndices().sort((a, b) => b - a);
        if (indices.length === 0) return;
        global.cqPushHistory('excluir objeto(s)');
        indices.forEach(i => CQ.objects.splice(i, 1));
        CQ.selected = -1;
        CQ.selectedIds = [];
        cqShowObjControls(false);
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function _cloneObject(o) {
        const clone = JSON.parse(JSON.stringify({ ...o, img: undefined }));
        if (o.img && o.img.src) clone.src = o.img.src;
        if (o.type === 'svg' && o.svgContent) {
            const blob = new Blob([o.svgContent], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => { URL.revokeObjectURL(url); global.cqRender(); };
            img.src = url;
            clone.img = img;
        } else if ((o.type === 'img' || o.type === 'image') && clone.src) {
            const img = new Image();
            img.onload = () => global.cqRender();
            img.src = clone.src;
            clone.img = img;
        }
        return clone;
    }

    function cqDuplicateSelected() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) {
            global.showToast('Selecione objeto(s) para duplicar.', 'warning');
            return;
        }
        global.cqPushHistory('duplicar');
        const newIds = [];
        indices.forEach(i => {
            const dup = _cloneObject(CQ.objects[i]);
            dup.x += 24;
            dup.y += 24;
            dup.locked = false;
            if (dup.vehicleLabel) dup.vehicleLabel = `V${CQ.vehicleCounter++}`;
            CQ.objects.push(dup);
            newIds.push(CQ.objects.length - 1);
        });
        CQ.selectedIds = newIds;
        CQ.selected = newIds[newIds.length - 1];
        cqShowObjControls(true);
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast(`📋 ${newIds.length} objeto(s) duplicado(s)!`, 'success');
    }

    function cqCopySelected() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        CQ.clipboard = indices.map(i => {
            const o = CQ.objects[i];
            const c = { ...o };
            if (o.img && typeof o.img.src === 'string' && o.img.src.startsWith('data:')) c.src = o.img.src;
            delete c.img;
            return JSON.parse(JSON.stringify(c));
        });
        global.showToast(`📋 ${CQ.clipboard.length} objeto(s) copiado(s).`, 'info');
    }

    function cqPasteSelected() {
        if (!CQ.clipboard || CQ.clipboard.length === 0) return;
        global.cqPushHistory('colar');
        const newIds = [];
        CQ.clipboard.forEach(raw => {
            const clone = _cloneObject(raw);
            clone.x += 28;
            clone.y += 28;
            clone.locked = false;
            CQ.objects.push(clone);
            newIds.push(CQ.objects.length - 1);
        });
        CQ.selectedIds = newIds;
        CQ.selected = newIds[newIds.length - 1];
        cqShowObjControls(true);
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqBringToFront(oneStep) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        global.cqPushHistory('ordem Z (frente)');
        const idx = indices[0];
        if (oneStep && idx < CQ.objects.length - 1) {
            const [item] = CQ.objects.splice(idx, 1);
            CQ.objects.splice(idx + 1, 0, item);
            CQ.selected = idx + 1;
            CQ.selectedIds = [idx + 1];
        } else if (!oneStep) {
            const [item] = CQ.objects.splice(idx, 1);
            CQ.objects.push(item);
            CQ.selected = CQ.objects.length - 1;
            CQ.selectedIds = [CQ.selected];
        }
        global.cqRender();
    }

    function cqSendToBack(oneStep) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        global.cqPushHistory('ordem Z (trás)');
        const idx = indices[0];
        if (oneStep && idx > 0) {
            const [item] = CQ.objects.splice(idx, 1);
            CQ.objects.splice(idx - 1, 0, item);
            CQ.selected = idx - 1;
            CQ.selectedIds = [idx - 1];
        } else if (!oneStep) {
            const [item] = CQ.objects.splice(idx, 1);
            CQ.objects.unshift(item);
            CQ.selected = 0;
            CQ.selectedIds = [0];
        }
        global.cqRender();
    }

    function cqGroupSelected() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length < 2) {
            global.showToast('Selecione pelo menos 2 objetos para agrupar (Shift+clique ou arraste).', 'warning');
            return;
        }
        global.cqPushHistory('agrupar');
        const gid = `grp_${Date.now()}`;
        indices.forEach(i => { CQ.objects[i].groupId = gid; });
        global.showToast(`🔗 ${indices.length} objetos agrupados!`, 'success');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqUngroupSelected() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) return;
        const gids = new Set(indices.map(i => CQ.objects[i]?.groupId).filter(Boolean));
        if (gids.size === 0) {
            global.showToast('Os objetos selecionados não estão agrupados.', 'info');
            return;
        }
        global.cqPushHistory('desagrupar');
        CQ.objects.forEach(o => {
            if (o.groupId && gids.has(o.groupId)) delete o.groupId;
        });
        global.showToast('🔓 Grupo desfeito.', 'info');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqAlignSelected(mode) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length < 2) {
            global.showToast('Selecione 2 ou mais objetos para alinhar.', 'warning');
            return;
        }
        global.cqPushHistory(`alinhar (${mode})`);
        const box = global.cqGetSelectionBox();
        indices.forEach(i => {
            const o = CQ.objects[i];
            if (!o || o.locked) return;
            const b = global.cqGetObjectBounds(o);
            if (mode === 'left') o.x = box.x;
            else if (mode === 'center') o.x = box.cx - b.w / 2;
            else if (mode === 'right') o.x = box.x + box.w - b.w;
            else if (mode === 'top') o.y = box.y;
            else if (mode === 'middle') o.y = box.cy - b.h / 2;
            else if (mode === 'bottom') o.y = box.y + box.h - b.h;
        });
        global.cqRender();
    }

    function cqDistributeSelected(axis) {
        const indices = global.cqGetSelectedIndices();
        if (indices.length < 3) {
            global.showToast('Selecione 3 ou mais objetos para distribuir.', 'warning');
            return;
        }
        global.cqPushHistory(`distribuir (${axis})`);
        const items = indices.map(i => ({ i, b: global.cqGetObjectBounds(CQ.objects[i]) }));
        if (axis === 'h') {
            items.sort((a, b) => a.b.cx - b.b.cx);
            const first = items[0].b.cx;
            const last = items[items.length - 1].b.cx;
            const step = (last - first) / (items.length - 1);
            items.forEach((it, k) => {
                const o = CQ.objects[it.i];
                if (!o.locked) o.x = (first + step * k) - it.b.w / 2;
            });
        } else {
            items.sort((a, b) => a.b.cy - b.b.cy);
            const first = items[0].b.cy;
            const last = items[items.length - 1].b.cy;
            const step = (last - first) / (items.length - 1);
            items.forEach((it, k) => {
                const o = CQ.objects[it.i];
                if (!o.locked) o.y = (first + step * k) - it.b.h / 2;
            });
        }
        global.cqRender();
    }

    function cqShowObjControls(show) {
        const objEl = document.getElementById('cqObjControls');
        if (objEl) {
            objEl.style.display = show ? 'flex' : 'none';
            objEl.classList.toggle('show', !!show);
        }
        _cqUpdateObjLockBtn();
    }

    function _cqUpdateObjLockBtn() {
        const icon = document.getElementById('cqObjLockIcon');
        const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
        if (icon && o) {
            icon.className = o.locked ? 'bi bi-lock-fill' : 'bi bi-unlock-fill';
            icon.style.color = o.locked ? '#fbbf24' : '#93c5fd';
        }
    }

    function cqToggleObjLock() {
        const indices = global.cqGetSelectedIndices();
        if (indices.length === 0) {
            global.showToast('Selecione um objeto primeiro.', 'warning');
            return;
        }
        global.cqPushHistory('bloquear/desbloquear');
        const targetState = !CQ.objects[indices[0]].locked;
        indices.forEach(i => { CQ.objects[i].locked = targetState; });
        CQ.locked = targetState;
        _cqUpdateObjLockBtn();
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast(targetState ? '🔒 Objeto(s) travado(s)' : '🔓 Objeto(s) desbloqueado(s)', 'info');
    }

    function cqToggleLock(locked) {
        if (locked === undefined) locked = !CQ.locked;
        CQ.locked = !!locked;
        (CQ.objects || []).forEach(o => { o.locked = CQ.locked; });
        global.cqRender();
    }

    function travarTodosObjetos() {
        (CQ.objects || []).forEach(o => { o.locked = true; });
    }

    // ======================== FUNDO E IMAGENS ========================
    function cqLoadBg(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = e => cqDefinirFundoPorImagem(e.target.result);
        reader.readAsDataURL(file);
        event.target.value = '';
    }

    function cqDefinirFundoPorImagem(src, callback) {
        const img = new Image();
        img.onload = () => {
            global.cqPushHistory('alterar fundo');
            CQ.bg = img;
            CQ.bgOriginal = img;
            CQ.bgProps = { x: 0, y: 0, scale: 1, rot: 0, opacity: 1, locked: false, crop: null };
            if (global.state) {
                state.croquiFundoOriginal = src;
                state.croquiFundoTransform = null;
            }
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            global.showToast('🗺️ Imagem de fundo carregada na camada independente!', 'success');
            if (typeof callback === 'function') callback(src);
        };
        img.onerror = () => {
            global.showToast('❌ Erro ao carregar imagem de fundo.', 'error');
            if (typeof callback === 'function') callback(null);
        };
        img.src = src;
    }

    function cqBgRotate(deg) {
        if (!CQ.bg) return;
        global.cqPushHistory('rotacionar fundo');
        CQ.bgProps.rot = (((CQ.bgProps.rot || 0) + deg) % 360 + 360) % 360;
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
    }

    function cqBgMirrorH() {
        if (!CQ.bg) return;
        const c = document.createElement('canvas');
        c.width = CQ.bg.naturalWidth || CQ.bg.width;
        c.height = CQ.bg.naturalHeight || CQ.bg.height;
        const t = c.getContext('2d');
        t.translate(c.width, 0);
        t.scale(-1, 1);
        t.drawImage(CQ.bg, 0, 0);
        const ni = new Image();
        ni.onload = () => { CQ.bg = ni; global.cqRender(); };
        ni.src = c.toDataURL();
    }

    function cqBgMirrorV() {
        if (!CQ.bg) return;
        const c = document.createElement('canvas');
        c.width = CQ.bg.naturalWidth || CQ.bg.width;
        c.height = CQ.bg.naturalHeight || CQ.bg.height;
        const t = c.getContext('2d');
        t.translate(0, c.height);
        t.scale(1, -1);
        t.drawImage(CQ.bg, 0, 0);
        const ni = new Image();
        ni.onload = () => { CQ.bg = ni; global.cqRender(); };
        ni.src = c.toDataURL();
    }

    function cqRestaurarFundoTransformado(img, t, cb) { cb(img); }

    function cqAddObject(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => {
                global.cqPushHistory('inserir imagem');
                const maxW = 160, maxH = 160;
                const r = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
                const w = Math.max(20, Math.round(img.naturalWidth * r));
                const h = Math.max(20, Math.round(img.naturalHeight * r));
                const cssW = CQ.canvas ? CQ.canvas.width / CQ.dpr : CQ.sheet.width;
                const cssH = CQ.canvas ? CQ.canvas.height / CQ.dpr : CQ.sheet.height;
                const cx = (cssW / 2 - CQ.panX) / CQ.zoom;
                const cy = (cssH / 2 - CQ.panY) / CQ.zoom;
                CQ.objects.push({
                    type: 'img', img, src: e.target.result,
                    name: file.name, layerId: CQ.activeLayerId || 'layer_veiculos',
                    x: cx - w / 2, y: cy - h / 2, w, h,
                    rot: 0, scaleX: 1, scaleY: 1, opacity: 1, locked: false
                });
                CQ.selected = CQ.objects.length - 1;
                CQ.selectedIds = [CQ.selected];
                cqShowObjControls(true);
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                global.cqRender();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
        event.target.value = '';
    }

    function cqAddSVGObject(svgContent, x, y, width, height, color, extras) {
        cqDesativarMedirAoInserir();
        let svg = svgContent;
        if (color && typeof global.cqSubstituirCorAlvoEmSVG === 'function') {
            svg = global.cqSubstituirCorAlvoEmSVG(svg, color);
        }
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            global.cqPushHistory('inserir SVG');
            const w = width || img.naturalWidth || 80;
            const h = height || img.naturalHeight || 80;
            const cssW = CQ.canvas ? CQ.canvas.width / CQ.dpr : CQ.sheet.width;
            const cssH = CQ.canvas ? CQ.canvas.height / CQ.dpr : CQ.sheet.height;
            const cx = (cssW / 2 - CQ.panX) / CQ.zoom;
            const cy = (cssH / 2 - CQ.panY) / CQ.zoom;
            CQ.objects.push({
                type: 'svg', img, svgContent: svg, svgOriginal: svgContent,
                layerId: CQ.activeLayerId || 'layer_veiculos',
                x: x !== undefined ? x : (cx - w / 2),
                y: y !== undefined ? y : (cy - h / 2),
                w, h, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, locked: false,
                color,
                ...(extras || {})
            });
            CQ.selected = CQ.objects.length - 1;
            CQ.selectedIds = [CQ.selected];
            cqShowObjControls(true);
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
        };
        img.src = url;
    }

    function carregarSilhuetaSVG(tipo, cor) {
        const item = (global.CQ_LIBRARY_ITEMS || []).find(i => i.cat === 'veiculos' && i.tipoVeiculo === tipo);
        if (item) {
            cqAddSVGObject(item.svg, undefined, undefined, global.metersToPx(item.widthM), global.metersToPx(item.heightM), cor, {
                tipoVeiculoCroqui: tipo, name: item.nome, category: 'veiculos', vehicleLabel: `V${CQ.vehicleCounter++}`
            });
            return true;
        }
        return false;
    }

    function cqPrepararObjetosParaPersistencia(objects) {
        return (objects || []).map(o => {
            const clone = { ...o };
            if (o.img && typeof o.img.src === 'string' && o.img.src.startsWith('data:')) {
                clone.src = o.img.src;
            }
            delete clone.img;
            return clone;
        });
    }

    function cqRehidratarObjetos(objects) {
        (objects || []).forEach(o => {
            const ok = o.img && typeof o.img === 'object' && o.img.naturalWidth > 0;
            if (ok) return;
            if ((o.type === 'img' || o.type === 'image') && o.src) {
                const img = new Image();
                img.onload = () => global.cqRender();
                img.src = o.src;
                o.img = img;
            } else if (o.type === 'svg' && o.svgContent) {
                const blob = new Blob([o.svgContent], { type: 'image/svg+xml' });
                const url = URL.createObjectURL(blob);
                const img = new Image();
                img.onload = () => { URL.revokeObjectURL(url); global.cqRender(); };
                img.src = url;
                o.img = img;
            }
        });
    }

    function limparObjetosInvalidos() {
        CQ.objects = (CQ.objects || []).filter(o => {
            if (o.type === 'img' || o.type === 'image' || o.type === 'svg') {
                return !!(o.src || o.svgContent || (o.img && o.img.naturalWidth > 0));
            }
            return true;
        });
    }

    // ======================== CORES & VEÍCULOS ========================
    function cqSetCurrentColor(color) {
        CQ.currentColor = color;
        CQ.measureConfig.color = color;
        const sel = document.getElementById('cqColorSelect');
        if (sel && sel.value !== color) sel.value = color;
    }

    function popularSelectCoresCroqui() {
        const sel = document.getElementById('cqColorSelect');
        if (!sel) return;
        const cores = global.getCoresCadastradas();
        const cur = sel.value || CQ.currentColor || '#c62828';
        sel.innerHTML = '';
        cores.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.hex;
            opt.textContent = `● ${c.nome}`;
            if (c.hex.toLowerCase() === cur.toLowerCase()) opt.selected = true;
            sel.appendChild(opt);
        });
    }

    function getVeiculosCadastrados() {
        if (global.state && Array.isArray(state.veiculos)) return state.veiculos;
        try {
            const saved = localStorage.getItem('sol_veiculos');
            return saved ? JSON.parse(saved) : [];
        } catch (e) { return []; }
    }

    function cqAplicarCorNoObjeto(index, cor) {
        const obj = CQ.objects[index];
        if (!obj) return false;
        global.cqPushHistory('aplicar cor do veículo');
        if (obj.type === 'svg') return global.cqRecolorirSVGObjeto(obj, cor);
        if ((obj.type === 'img' || obj.type === 'image') && obj.img) return global.cqRecolorirImagemPreta(obj, cor);
        obj.color = cor;
        obj.fillColor = cor;
        return true;
    }

    function cqSolicitarEscolhaVeiculoParaCor(veiculo, cor) {
        CQ.aguardandoAplicarCor = cor;
        CQ.aguardandoVeiculoInfo = veiculo || null;
        if (CQ.canvas) CQ.canvas.style.cursor = 'crosshair';
        const placa = veiculo?.placa || '';
        cqSetStatus(`🎯 Toque/clique no veículo no croqui para vincular ${placa} e aplicar a cor.`);
        global.showToast(`👉 Clique no veículo no croqui para vincular ${placa || 'veículo'}`, 'info');
    }

    function cqCancelarEscolhaVeiculoParaCor() {
        CQ.aguardandoAplicarCor = null;
        CQ.aguardandoVeiculoInfo = null;
        _atualizarCursor();
    }

    function cqTentarAplicarCorPendente(wx, wy) {
        if (!CQ.aguardandoAplicarCor) return false;
        const hit = global.cqHitTest(wx, wy, false);
        if (hit < 0) {
            global.showToast('⚠️ Clique sobre um veículo desenhado no croqui.', 'warning');
            return true;
        }
        const cor = CQ.aguardandoAplicarCor;
        const info = CQ.aguardandoVeiculoInfo;
        cqAplicarCorNoObjeto(hit, cor);
        if (info) {
            CQ.objects[hit].placaVeiculo = info.placa || '';
            CQ.objects[hit].name = `${info.marca || ''} ${info.modelo || ''}`.trim() || CQ.objects[hit].name;
            CQ.objects[hit].veiculoVinculado = { ...info };
        }
        CQ.selected = hit;
        CQ.selectedIds = [hit];
        cqCancelarEscolhaVeiculoParaCor();
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast(`🎨 Veículo ${info?.placa || ''} vinculado e colorido!`, 'success');
        return true;
    }

    // ======================== RUAS E TEXTOS ========================
    function extrairNomeRua(texto) {
        if (!texto) return '';
        let parte = texto.split(/[,-]/)[0].trim();
        return parte.replace(/\b\d+\b/g, '').trim();
    }

    function cqAddTextComRuas() {
        const idx = global.cqInsertNewText(undefined, undefined, 'Novo Texto');
        global.cqOpenInlineTextEditor(idx);
    }

    // ======================== ROSA DOS VENTOS & UNDO ========================
    function cqAdicionarRosaDosVentos() {
        if ((CQ.objects || []).some(o => o.isRosaVentos)) {
            global.showToast('🧭 A rosa dos ventos já está no croqui.', 'info');
            return;
        }
        global.cqInsertCompass('classica');
    }

    function undoLastAction() {
        return global.cqUndo();
    }

    // ======================== SALVAR NO PROJETO & DELIMITAÇÃO ========================
    function atualizarVisibilidadeBotaoFundo() {}

    async function cqSalvarParcial() {
        const id = await global.cqSaveProjectToIndexedDB();
        if (global.state) {
            state.croquiObjects = cqPrepararObjetosParaPersistencia(CQ.objects);
            state.croquiLines = [...CQ.lines];
            state.croquiFreehand = [...CQ.freehand];
            state.vestiges = [...CQ.vestiges];
            state.vestigeCounter = CQ.vestigeCounter;
        }
        cqSetStatus('💾 Projeto salvo às ' + new Date().toLocaleTimeString('pt-BR'));
        global.showToast(`💾 Projeto salvo (${id})!`, 'success');
        return true;
    }

    function cqUsarNoProjeto() {
        const expCanvas = global.cqRenderExportCanvas(2, CQ.grid.includeOnExport);
        expCanvas.toBlob(async blob => {
            if (!blob) return;
            const reader = new FileReader();
            reader.onload = async ev => {
                if (global.state) {
                    state.croqui = ev.target.result;
                    state.croquiObjects = cqPrepararObjetosParaPersistencia(CQ.objects);
                    state.croquiLines = [...CQ.lines];
                    state.croquiFreehand = [...CQ.freehand];
                    state.vestiges = [...CQ.vestiges];
                    state.vestigeCounter = CQ.vestigeCounter;
                }
                await cqSalvarParcial();
                if (typeof global.fecharEditorCroqui === 'function') global.fecharEditorCroqui();
                else global.cqExportJPG({ scale: 2 });
            };
            reader.readAsDataURL(blob);
        }, 'image/jpeg', 0.95);
    }

    // Delimitação de área (recorte rápido)
    const _DEL = { active: false, drawing: false, sx: 0, sy: 0, ex: 0, ey: 0, canvas: null, ctx: null };

    function cqIniciarDelimitacao() {
        const overlay = document.getElementById('cqDelimitacaoOverlay');
        const dc = document.getElementById('cqDelimitacaoCanvas');
        const area = document.getElementById('cqCanvasArea');
        if (!overlay || !dc || !area) return;
        const rect = area.getBoundingClientRect();
        dc.width = Math.round(rect.width);
        dc.height = Math.round(rect.height);
        _DEL.canvas = dc;
        _DEL.ctx = dc.getContext('2d');
        _DEL.active = true;
        _DEL.drawing = false;
        _DEL.sx = _DEL.sy = _DEL.ex = _DEL.ey = 0;
        document.getElementById('cqDelimitacaoConfirmar').style.display = 'none';
        overlay.style.display = 'block';
        dc.onmousedown = e => {
            const r = dc.getBoundingClientRect();
            _DEL.sx = _DEL.ex = e.clientX - r.left;
            _DEL.sy = _DEL.ey = e.clientY - r.top;
            _DEL.drawing = true;
        };
        dc.onmousemove = e => {
            if (!_DEL.drawing) return;
            const r = dc.getBoundingClientRect();
            _DEL.ex = e.clientX - r.left;
            _DEL.ey = e.clientY - r.top;
            _delDraw();
        };
        dc.onmouseup = () => {
            _DEL.drawing = false;
            _delDraw();
            if (Math.abs(_DEL.ex - _DEL.sx) > 12 && Math.abs(_DEL.ey - _DEL.sy) > 12) {
                document.getElementById('cqDelimitacaoConfirmar').style.display = 'inline-flex';
            }
        };
    }

    function _delDraw() {
        const ctx = _DEL.ctx, cw = _DEL.canvas.width, ch = _DEL.canvas.height;
        ctx.clearRect(0, 0, cw, ch);
        const x = Math.min(_DEL.sx, _DEL.ex), y = Math.min(_DEL.sy, _DEL.ey);
        const w = Math.abs(_DEL.ex - _DEL.sx), h = Math.abs(_DEL.ey - _DEL.sy);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, 0, cw, y); ctx.fillRect(0, y + h, cw, ch - y - h);
        ctx.fillRect(0, y, x, h); ctx.fillRect(x + w, y, cw - x - w, h);
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 3]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    }

    function cqCancelarDelimitacao() {
        const overlay = document.getElementById('cqDelimitacaoOverlay');
        if (overlay) overlay.style.display = 'none';
        _DEL.active = false;
    }

    function _delConfirmar() {
        const x = Math.min(_DEL.sx, _DEL.ex), y = Math.min(_DEL.sy, _DEL.ey);
        const w = Math.abs(_DEL.ex - _DEL.sx), h = Math.abs(_DEL.ey - _DEL.sy);
        cqCancelarDelimitacao();
        if (w < 10 || h < 10 || !CQ.canvas) return;
        const dpr = CQ.dpr || 1;
        const prevSel = CQ.selected, prevIds = [...CQ.selectedIds];
        CQ.selected = -1; CQ.selectedIds = [];
        global.cqRender();
        const snap = document.createElement('canvas');
        snap.width = Math.round(w * dpr);
        snap.height = Math.round(h * dpr);
        const ctx = snap.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, snap.width, snap.height);
        ctx.drawImage(CQ.canvas, Math.round(x * dpr), Math.round(y * dpr), snap.width, snap.height, 0, 0, snap.width, snap.height);
        CQ.selected = prevSel; CQ.selectedIds = prevIds;
        global.cqRender();
        snap.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `CQ_AREA_${Date.now()}.jpg`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            global.showToast('✂️ Área delimitada exportada em JPG!', 'success');
        }, 'image/jpeg', 0.95);
    }

    function cqResetParaNovoSinistro() {
        global.cqPushHistory('novo croqui');
        CQ.objects = []; CQ.lines = []; CQ.freehand = []; CQ.vestiges = [];
        CQ.vestigeCounter = 1; CQ.vehicleCounter = 1;
        CQ.selected = -1; CQ.selectedIds = []; CQ.selectedLineIndex = -1;
        CQ.bg = null; CQ.bgOriginal = null;
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        global.cqRender();
        global.showToast('🆕 Novo croqui iniciado!', 'info');
    }

    // ======================== VINCULAR / CADASTRAR VEÍCULO DO SISTEMA PERICIAL ========================
    function fecharModalVeiculoCroqui() {
        document.getElementById('cqVeiculoModal')?.remove();
    }

    function abrirSelecionarVeiculo() {
        fecharModalVeiculoCroqui();
        const veiculos = getVeiculosCadastrados();
        const tipos = Object.keys(global.vehicleTypes || {}).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const cores = global.getCoresCadastradas();

        const optVeic = veiculos.map((v, i) =>
            `<option value="${i}">${v.placa || 'Sem placa'} — ${v.marca || ''} ${v.modelo || ''}</option>`
        ).join('');
        const optTipos = tipos.map(t => `<option value="${t}">${t}</option>`).join('');
        const optCores = cores.map(c => `<option value="${c.hex}">${c.nome} (${c.hex})</option>`).join('');

        const html = `
        <div id="cqVeiculoModal" style="position:fixed;inset:0;z-index:100005;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;padding:14px;">
          <div style="background:#1c2233;color:#eef2ff;border:1px solid #2f3852;border-radius:14px;padding:18px;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #2f3852;padding-bottom:8px;">
              <strong><i class="bi bi-car-front-fill"></i> Vincular / Cadastrar Veículo</strong>
              <button onclick="fecharModalVeiculoCroqui()" style="color:#98a2c2;font-size:18px;">✕</button>
            </div>
            ${veiculos.length > 0 ? `
              <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #2f3852;">
                <label style="font-size:11px;color:#98a2c2;">Veículo já cadastrado no sistema</label>
                <select id="cqVeiculoSelecionado" style="width:100%;margin:5px 0 8px;">
                  <option value="">Selecione...</option>${optVeic}
                </select>
                <button onclick="selecionarVeiculoCroqui()" class="tb-btn primary" style="width:100%;">Vincular ao veículo selecionado no croqui</button>
              </div>` : ''}
            <div style="font-size:11.5px;font-weight:700;margin-bottom:8px;color:#93c5fd;">Cadastrar novo veículo</div>
            <div class="prop-row">
              <div class="prop-field"><label>Tipo *</label><select id="cqTipoVeiculo" onchange="carregarMarcasVeiculo(this.value)"><option value="">Selecione...</option>${optTipos}</select></div>
              <div class="prop-field"><label>Placa *</label><input id="cqPlacaVeiculo" type="text" placeholder="ABC-1D23" maxlength="8" oninput="aplicarMascaraPlaca(this)"></div>
            </div>
            <div class="prop-row">
              <div class="prop-field"><label>Marca *</label><select id="cqMarcaVeiculo" onchange="carregarModelosVeiculo(document.getElementById('cqTipoVeiculo').value, this.value)"><option value="">Selecione o tipo...</option></select></div>
              <div class="prop-field"><label>Modelo *</label><input id="cqModeloInput" type="text" placeholder="Ex: Onix / CG 160" list="cqModeloList"><datalist id="cqModeloList"></datalist></div>
            </div>
            <div class="prop-row">
              <div class="prop-field"><label>Cor no Croqui *</label><select id="cqCorVeiculo">${optCores}</select></div>
              <div class="prop-field"><label>Condutor</label><input id="cqCondutorVeiculo" type="text" placeholder="Opcional"></div>
            </div>
            <button onclick="cadastrarVeiculoCroqui()" class="tb-btn success" style="width:100%;margin-top:8px;">
              <i class="bi bi-plus-lg"></i> Cadastrar e Vincular ao Croqui
            </button>
          </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
    }

    function carregarMarcasVeiculo(tipo) {
        const sel = document.getElementById('cqMarcaVeiculo');
        if (!sel) return;
        const map = (global.vehicleTypes && global.vehicleTypes[tipo]) || {};
        const marcas = Object.keys(map).filter(m => m !== 'silhueta' && m !== 'silhueta2').sort();
        sel.innerHTML = '<option value="">Selecione...</option>' + marcas.map(m => `<option value="${m}">${m}</option>`).join('');
    }

    function carregarModelosVeiculo(tipo, marca) {
        const dl = document.getElementById('cqModeloList');
        if (!dl) return;
        const modelos = (global.vehicleTypes && global.vehicleTypes[tipo] && global.vehicleTypes[tipo][marca]) || [];
        dl.innerHTML = modelos.map(m => `<option value="${m}">`).join('');
    }

    function _aplicarOuSolicitarVeiculo(veiculo) {
        const cor = veiculo.corCroqui || veiculo.cor || '#c62828';
        CQ.veiculoSelecionado = veiculo;
        cqSetCurrentColor(cor);
        fecharModalVeiculoCroqui();

        const selObj = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
        if (selObj && (selObj.category === 'veiculos' || selObj.tipoVeiculoCroqui || selObj.type === 'svg')) {
            cqAplicarCorNoObjeto(CQ.selected, cor);
            selObj.placaVeiculo = veiculo.placa;
            selObj.name = `${veiculo.marca} ${veiculo.modelo}`.trim();
            selObj.veiculoVinculado = { ...veiculo };
            if (!selObj.vehicleLabel) selObj.vehicleLabel = `V${CQ.vehicleCounter++}`;
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            global.showToast(`🚗 Veículo ${veiculo.placa} vinculado e colorido!`, 'success');
        } else {
            cqSolicitarEscolhaVeiculoParaCor(veiculo, cor);
        }
    }

    function selecionarVeiculoCroqui() {
        const idx = parseInt(document.getElementById('cqVeiculoSelecionado')?.value, 10);
        const lista = getVeiculosCadastrados();
        if (isNaN(idx) || !lista[idx]) {
            global.showToast('⚠️ Selecione um veículo da lista.', 'warning');
            return;
        }
        _aplicarOuSolicitarVeiculo(lista[idx]);
    }

    function cadastrarVeiculoCroqui() {
        const tipo = document.getElementById('cqTipoVeiculo')?.value || '';
        const marca = document.getElementById('cqMarcaVeiculo')?.value || 'Outro';
        const modelo = (document.getElementById('cqModeloInput')?.value || '').trim() || tipo;
        const placa = (document.getElementById('cqPlacaVeiculo')?.value || '').trim().toUpperCase();
        const cor = document.getElementById('cqCorVeiculo')?.value || '#c62828';
        const condutor = (document.getElementById('cqCondutorVeiculo')?.value || '').trim();

        if (!tipo || !placa) {
            global.showToast('⚠️ Informe pelo menos Tipo e Placa.', 'warning');
            return;
        }

        const novo = { tipo, marca, modelo, placa, corCroqui: cor, cor, condutor };
        const lista = getVeiculosCadastrados();
        lista.push(novo);
        try { localStorage.setItem('sol_veiculos', JSON.stringify(lista)); } catch (e) {}
        if (global.state) state.veiculos = lista;
        _aplicarOuSolicitarVeiculo(novo);
    }

    function abrirModalEscolherRua() {
        const rua1 = extrairNomeRua((global.state && state.endereco) || (CQ.titleBlock && CQ.titleBlock.endereco) || '');
        const rua2 = extrairNomeRua((global.state && state.ruaTransversal) || '');
        const texto = prompt('Digite o nome da via ou texto para inserir no croqui:', rua1 || rua2 || 'Av. Principal');
        if (texto && texto.trim()) {
            const idx = global.cqInsertNewText(undefined, undefined, texto.trim());
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            global.cqRender();
            return idx;
        }
        return -1;
    }

    // Exporta todos os símbolos globais compatíveis com croqui.js
    Object.assign(global, {
        _ajustarCanvasParaMobile, _atualizarCursor, _atualizarBotaoModo,
        cqSetStatus, cqSetMode, cqSetDrawMode, cqDesativarMedirAoInserir, cqDesativarModosAtivos,
        cqResetZoom, cqStartFreehandStroke, cqAddFreehandPoint, cqEndFreehandStroke,
        _cqSnapTo45, cqHandleMeasureClick, cqShowMedidaPopup, cqConfirmarMedida, cqCancelarMedida,
        cqHandleVestigeClick, cqRotate, cqMirrorH, cqScale, cqDeleteSelected,
        cqDuplicateSelected, cqCopySelected, cqPasteSelected, cqBringToFront, cqSendToBack,
        cqGroupSelected, cqUngroupSelected, cqAlignSelected, cqDistributeSelected,
        cqShowObjControls, cqToggleObjLock, cqToggleLock, travarTodosObjetos,
        cqLoadBg, cqDefinirFundoPorImagem, cqBgRotate, cqBgMirrorH, cqBgMirrorV, cqRestaurarFundoTransformado,
        cqAddObject, cqAddSVGObject, carregarSilhuetaSVG, cqPrepararObjetosParaPersistencia, cqRehidratarObjetos,
        limparObjetosInvalidos, cqSetCurrentColor, popularSelectCoresCroqui, getVeiculosCadastrados,
        cqAplicarCorNoObjeto, cqSolicitarEscolhaVeiculoParaCor, cqCancelarEscolhaVeiculoParaCor,
        cqTentarAplicarCorPendente, extrairNomeRua, cqAddTextComRuas,
        abrirSelecionarVeiculo, fecharModalVeiculoCroqui, carregarMarcasVeiculo, carregarModelosVeiculo,
        selecionarVeiculoCroqui, cadastrarVeiculoCroqui, abrirModalEscolherRua,
        cqAdicionarRosaDosVentos, undoLastAction, atualizarVisibilidadeBotaoFundo,
        cqSalvarParcial, cqUsarNoProjeto, cqIniciarDelimitacao, cqCancelarDelimitacao, _delConfirmar,
        cqResetParaNovoSinistro
    });

})(window);
