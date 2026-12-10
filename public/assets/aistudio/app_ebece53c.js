// ============================================================
// APP.JS — Inicialização, Painéis, Biblioteca, Camadas e Modais
// ============================================================

(function (global) {
    'use strict';

    let currentLibCategory = 'all';
    let currentLibQuery = '';

    const PALETTE_PRESETS = [
        '#111827', '#475569', '#94a3b8', '#ffffff', '#dc2626', '#ea580c', '#f59e0b', '#facc15',
        '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#9333ea', '#db2777', '#78350f'
    ];

    function initCroquiEditor() {
        const canvas = document.getElementById('cqCanvas');
        if (!canvas) return;
        CQ.canvas = canvas;

        global._ajustarCanvasParaMobile();

        // Eventos do Canvas
        canvas.addEventListener('mousedown', global.cqMouseDown);
        window.addEventListener('mousemove', global.cqMouseMove);
        window.addEventListener('mouseup', global.cqMouseUp);
        canvas.addEventListener('dblclick', global.cqDoubleClick);
        canvas.addEventListener('wheel', global.cqOnWheel, { passive: false });
        canvas.addEventListener('touchstart', global.cqTouchStart, { passive: false });
        canvas.addEventListener('touchmove', global.cqTouchMove, { passive: false });
        canvas.addEventListener('touchend', global.cqTouchEnd);
        window.addEventListener('keydown', global.cqOnKeyDown);
        window.addEventListener('keyup', global.cqOnKeyUp);

        window.addEventListener('resize', () => {
            global._ajustarCanvasParaMobile();
            global.cqRender();
        });

        // Tabs das barras laterais
        document.querySelectorAll('[data-left-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-left-tab]').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('#cqLeftSidebar .tab-pane').forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById(btn.dataset.leftTab)?.classList.add('active');
            });
        });

        document.querySelectorAll('[data-right-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-right-tab]').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('#cqRightSidebar .tab-pane').forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById(btn.dataset.rightTab)?.classList.add('active');
            });
        });

        // Inicializa paletas, biblioteca e UI
        _renderColorPalettes();
        _renderLibraryGrid();
        _bindInspectorEvents();
        global.popularSelectCoresCroqui();
        global.cqCenterAndFit();
        global.cqSyncUIFromState();
        global.cqUpdateHistoryButtons();

        // Tenta recuperar último rascunho se existir e o croqui estiver vazio
        const lastId = localStorage.getItem('croqui_last_project_id');
        if (lastId && CQ.objects.length === 0 && CQ.lines.length === 0) {
            global.cqLoadProjectById(lastId).then(ok => {
                if (ok) global.cqCenterAndFit();
            });
        }
    }

    // ======================== BIBLIOTECA DE ELEMENTOS ========================
    function _renderLibraryGrid() {
        const grid = document.getElementById('cqLibraryGrid');
        if (!grid) return;

        const customItems = global.cqGetCustomLibrary ? global.cqGetCustomLibrary() : [];
        const allItems = [...(global.CQ_LIBRARY_ITEMS || []), ...customItems];

        const filtered = allItems.filter(it => {
            const catOk = currentLibCategory === 'all' || it.cat === currentLibCategory;
            const qOk = !currentLibQuery ||
                it.nome.toLowerCase().includes(currentLibQuery) ||
                (it.sub || '').toLowerCase().includes(currentLibQuery);
            return catOk && qOk;
        });

        if (filtered.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:18px; color:var(--text-muted);">Nenhum elemento encontrado nesta categoria.</div>`;
            return;
        }

        grid.innerHTML = filtered.map(it => {
            const isCustom = String(it.id).startsWith('custom_');
            const thumb = it.svg
                ? it.svg
                : (it.imagem && it.imagem.trim().startsWith('<svg') ? it.imagem : `<img src="${it.imagem}" alt="${it.nome}">`);
            const dimStr = it.widthM ? `${it.widthM}×${it.heightM}m` : '';
            return `
                <div class="lib-item" onclick="cqInsertLibraryItem('${it.id}')" title="Inserir ${it.nome}">
                    <div class="lib-thumb">${thumb}</div>
                    <div class="lib-label">${it.nome}</div>
                    ${dimStr ? `<div class="lib-dim">${dimStr}</div>` : ''}
                    ${isCustom ? `<button class="sm-btn danger" style="padding:2px 6px;font-size:10px;" onclick="event.stopPropagation(); cqRemoverElementoPersonalizado('${it.id}')"><i class="bi bi-trash"></i></button>` : ''}
                </div>`;
        }).join('');
    }

    global.cqSetLibraryCategory = function (cat) {
        currentLibCategory = cat;
        document.querySelectorAll('.lib-cat-pill').forEach(p => {
            p.classList.toggle('active', p.dataset.cat === cat);
        });
        _renderLibraryGrid();
    };

    global.cqFilterLibrary = function (q) {
        currentLibQuery = (q || '').trim().toLowerCase();
        _renderLibraryGrid();
    };

    global.cqRemoverElementoPersonalizado = function (id) {
        global.cqDeleteCustomLibraryElement(id);
        _renderLibraryGrid();
        global.showToast('🗑️ Elemento removido da biblioteca personalizada.', 'info');
    };

    // ======================== PALETA DE CORES ========================
    function _renderColorPalettes() {
        const fillPal = document.getElementById('cqFillPalette');
        const strokePal = document.getElementById('cqStrokePalette');
        if (fillPal) {
            fillPal.innerHTML = PALETTE_PRESETS.map(hex =>
                `<button class="swatch" style="background:${hex}" title="${hex}" onclick="cqApplyFillColor('${hex}')"></button>`
            ).join('');
        }
        if (strokePal) {
            strokePal.innerHTML = PALETTE_PRESETS.map(hex =>
                `<button class="swatch" style="background:${hex}" title="${hex}" onclick="cqApplyStrokeColor('${hex}')"></button>`
            ).join('');
        }
    }

    global.cqApplyFillColor = function (hex) {
        CQ.style.fillColor = hex;
        CQ.style.noFill = (hex === 'none');
        const hexIn = document.getElementById('propFillHex');
        const pickIn = document.getElementById('propFillPicker');
        if (hexIn && hex !== 'none') hexIn.value = hex;
        if (pickIn && /^#[0-9a-f]{6}$/i.test(hex)) pickIn.value = hex;
        global.cqApplyStyleToSelected({ fillColor: hex, noFill: hex === 'none' });
    };

    global.cqApplyStrokeColor = function (hex) {
        CQ.style.strokeColor = hex;
        const hexIn = document.getElementById('propStrokeHex');
        const pickIn = document.getElementById('propStrokePicker');
        if (hexIn) hexIn.value = hex;
        if (pickIn && /^#[0-9a-f]{6}$/i.test(hex)) pickIn.value = hex;
        global.cqApplyStyleToSelected({ strokeColor: hex });
    };

    // ======================== CAMADAS ========================
    function _renderLayersPanel() {
        const list = document.getElementById('cqLayersList');
        if (!list) return;
        const layers = [...(CQ.layers || [])].reverse(); // topo primeiro na UI
        list.innerHTML = layers.map((l, revIdx) => {
            const realIdx = CQ.layers.length - 1 - revIdx;
            const count = CQ.objects.filter(o => (o.layerId || 'layer_veiculos') === l.id).length;
            const isActive = CQ.activeLayerId === l.id;
            return `
            <div class="layer-item ${isActive ? 'active' : ''}">
                <button class="layer-icon-btn ${l.visible !== false ? 'on' : ''}" title="Exibir/Ocultar" onclick="cqToggleLayerVisible('${l.id}')">
                    <i class="bi ${l.visible !== false ? 'bi-eye-fill' : 'bi-eye-slash'}"></i>
                </button>
                <button class="layer-icon-btn ${l.locked ? 'on' : ''}" title="Bloquear/Desbloquear" onclick="cqToggleLayerLocked('${l.id}')">
                    <i class="bi ${l.locked ? 'bi-lock-fill' : 'bi-unlock'}"></i>
                </button>
                <div class="layer-name" onclick="cqSelectActiveLayer('${l.id}')" ondblclick="cqRenameLayer('${l.id}')" title="Clique para selecionar | Duplo clique para renomear">
                    ${l.name} <span style="opacity:.55;font-weight:400;">(${count})</span>
                </div>
                <button class="layer-icon-btn" title="Subir camada" onclick="cqMoveLayer(${realIdx}, 1)"><i class="bi bi-arrow-up"></i></button>
                <button class="layer-icon-btn" title="Descer camada" onclick="cqMoveLayer(${realIdx}, -1)"><i class="bi bi-arrow-down"></i></button>
                <button class="layer-icon-btn" title="Excluir camada" onclick="cqDeleteLayer('${l.id}')"><i class="bi bi-trash"></i></button>
            </div>`;
        }).join('');

        // Popula select de camada do objeto selecionado
        const objLayerSel = document.getElementById('propObjectLayer');
        if (objLayerSel) {
            objLayerSel.innerHTML = (CQ.layers || []).map(l =>
                `<option value="${l.id}">${l.name}</option>`
            ).join('');
            const selObj = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (selObj) objLayerSel.value = selObj.layerId || CQ.activeLayerId;
        }
    }

    global.cqSelectActiveLayer = function (id) {
        CQ.activeLayerId = id;
        _renderLayersPanel();
    };

    global.cqToggleLayerVisible = function (id) {
        const l = CQ.layers.find(x => x.id === id);
        if (!l) return;
        global.cqPushHistory('visibilidade de camada');
        l.visible = l.visible === false ? true : false;
        _renderLayersPanel();
        global.cqRender();
    };

    global.cqToggleLayerLocked = function (id) {
        const l = CQ.layers.find(x => x.id === id);
        if (!l) return;
        global.cqPushHistory('bloqueio de camada');
        l.locked = !l.locked;
        _renderLayersPanel();
    };

    global.cqAddLayer = function () {
        const name = prompt('Nome da nova camada:', `Camada ${CQ.layers.length + 1}`);
        if (!name || !name.trim()) return;
        global.cqPushHistory('nova camada');
        const id = `layer_${Date.now()}`;
        CQ.layers.push({ id, name: name.trim(), visible: true, locked: false, opacity: 1 });
        CQ.activeLayerId = id;
        _renderLayersPanel();
        global.cqRender();
    };

    global.cqRenameLayer = function (id) {
        const l = CQ.layers.find(x => x.id === id);
        if (!l) return;
        const novo = prompt('Renomear camada:', l.name);
        if (novo && novo.trim()) {
            global.cqPushHistory('renomear camada');
            l.name = novo.trim();
            _renderLayersPanel();
        }
    };

    global.cqMoveLayer = function (index, dir) {
        const target = index + dir;
        if (target < 0 || target >= CQ.layers.length) return;
        global.cqPushHistory('reordenar camadas');
        const [item] = CQ.layers.splice(index, 1);
        CQ.layers.splice(target, 0, item);
        _renderLayersPanel();
        global.cqRender();
    };

    global.cqDeleteLayer = function (id) {
        if (CQ.layers.length <= 1) {
            global.showToast('É necessário manter pelo menos 1 camada.', 'warning');
            return;
        }
        const l = CQ.layers.find(x => x.id === id);
        if (!l) return;
        if (!confirm(`Excluir a camada "${l.name}"? Os objetos dela serão movidos para outra camada.`)) return;
        global.cqPushHistory('excluir camada');
        const fallback = CQ.layers.find(x => x.id !== id);
        CQ.objects.forEach(o => { if (o.layerId === id) o.layerId = fallback.id; });
        CQ.layers = CQ.layers.filter(x => x.id !== id);
        if (CQ.activeLayerId === id) CQ.activeLayerId = fallback.id;
        _renderLayersPanel();
        global.cqRender();
    };

    // ======================== SINCRONIZAÇÃO DE UI / INSPETOR ========================
    function cqSyncUIFromState() {
        const indices = global.cqGetSelectedIndices();
        const obj = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
        const line = CQ.selectedLineIndex >= 0 ? CQ.lines[CQ.selectedLineIndex] : null;

        // Visibilidade de painéis contextuais
        const objSec = document.getElementById('cqInspectorObjSection');
        const txtSec = document.getElementById('cqInspectorTextSection');
        const measSec = document.getElementById('cqInspectorMeasureSection');
        const noneSec = document.getElementById('cqInspectorEmpty');

        if (noneSec) noneSec.style.display = (!obj && !line) ? 'block' : 'none';
        if (objSec) objSec.style.display = obj ? 'block' : 'none';
        if (txtSec) txtSec.style.display = (obj && obj.type === 'text') ? 'block' : 'none';
        if (measSec) measSec.style.display = (line || CQ.mode === 'medir') ? 'block' : 'none';

        if (obj) {
            const b = global.cqGetObjectBounds(obj);
            _setVal('propObjName', obj.name || obj.type);
            _setVal('propPosX', global.pxToMeters(b.x).toFixed(2));
            _setVal('propPosY', global.pxToMeters(b.y).toFixed(2));
            _setVal('propWidthM', global.pxToMeters(b.w).toFixed(2));
            _setVal('propHeightM', global.pxToMeters(b.h).toFixed(2));
            _setVal('propRotDeg', Math.round(obj.rot || 0));
            _setVal('propOpacity', Math.round((obj.opacity !== undefined ? obj.opacity : 1) * 100));
            _setVal('propStrokeWidth', obj.strokeWidth !== undefined ? obj.strokeWidth : 2);
            _setVal('propVehicleLabel', obj.vehicleLabel || '');
            _setVal('propVehiclePlate', obj.placaVeiculo || '');
            const chkNoFill = document.getElementById('propNoFill');
            if (chkNoFill) chkNoFill.checked = !!obj.noFill;
            const lockBtn = document.getElementById('btnPropLock');
            if (lockBtn) lockBtn.textContent = obj.locked ? '🔓 Desbloquear' : '🔒 Bloquear';

            if (obj.type === 'text') {
                _setVal('propTextContent', obj.text || '');
                _setVal('propTextSize', obj.fontSize || 14);
                _setVal('propTextLineHeight', obj.lineHeight || 1.25);
                _setVal('propTextSpacing', obj.letterSpacing || 0);
                _setVal('propTextAlign', obj.textAlign || 'center');
                _setVal('propTextColor', obj.color || '#111827');
                document.getElementById('btnTxtBold')?.classList.toggle('active', obj.fontBold !== false);
                document.getElementById('btnTxtItalic')?.classList.toggle('active', !!obj.fontItalic);
                document.getElementById('btnTxtUnderline')?.classList.toggle('active', !!obj.fontUnderline);
                document.getElementById('btnTxtVertical')?.classList.toggle('active', !!obj.verticalText);
            }
        }

        // Medição selecionada ou config padrão
        const mTarget = line || CQ.measureConfig;
        _setVal('propMeasureSubMode', CQ.measureConfig.subMode);
        _setVal('propMeasureDecimals', mTarget.decimals !== undefined ? mTarget.decimals : 2);
        _setVal('propMeasureEndStyle', mTarget.endStyle || 'arrow');
        _setVal('propMeasureTextPos', mTarget.textPosition || 'above');
        _setVal('propMeasureFontSize', mTarget.fontSize || 12);
        _setVal('propMeasureLineWidth', mTarget.lineWidth || 2);
        _setVal('propMeasureColor', mTarget.color || '#c62828');
        const chkExt = document.getElementById('propMeasureExt');
        if (chkExt) chkExt.checked = mTarget.extensionLines !== false;
        const chkHoriz = document.getElementById('propMeasureKeepHoriz');
        if (chkHoriz) chkHoriz.checked = !!mTarget.keepTextHorizontal;
        const lineEditRow = document.getElementById('propMeasureSelectedRow');
        if (lineEditRow) {
            lineEditRow.style.display = line ? 'block' : 'none';
            if (line) {
                _setVal('propMeasureLabelEdit', line.label || '');
                const curAng = ((Math.atan2(line.y2 - line.y1, line.x2 - line.x1) * 180 / Math.PI) % 360 + 360) % 360;
                _setVal('propMeasureAngle', Math.round(curAng));
                _setVal('propMeasureTextRot', Math.round(line.textRot || 0));
            }
        }

        // Grade e Escala
        const chkGridVis = document.getElementById('cfgGridVisible');
        if (chkGridVis) chkGridVis.checked = !!CQ.grid.visible;
        const chkGridSnap = document.getElementById('cfgGridSnap');
        if (chkGridSnap) chkGridSnap.checked = !!CQ.grid.snap;
        const chkGuides = document.getElementById('cfgSmartGuides');
        if (chkGuides) chkGuides.checked = !!CQ.grid.smartGuides;
        const chkGridExp = document.getElementById('cfgGridExport');
        if (chkGridExp) chkGridExp.checked = !!CQ.grid.includeOnExport;
        _setVal('cfgGridSpacing', CQ.grid.spacingMeters);
        _setVal('cfgGridSubdiv', CQ.grid.subdivisions);
        _setVal('cfgGridColor', CQ.grid.color);
        _setVal('cfgGridOpacity', Math.round((CQ.grid.opacity || 0.35) * 100));
        _setVal('cfgScaleUnit', CQ.scale.unit);
        _setVal('cfgScalePpm', Number(CQ.scale.pixelsPerMeter).toFixed(2));
        _setVal('cfgScaleRatio', CQ.scale.ratioLabel || '1:100');

        const scaleBadge = document.getElementById('cqScaleBadge');
        if (scaleBadge) scaleBadge.textContent = `Escala ${CQ.scale.ratioLabel} (${CQ.scale.pixelsPerMeter.toFixed(1)} px/m)`;

        // Fundo
        _setVal('bgOpacity', Math.round(((CQ.bgProps && CQ.bgProps.opacity !== undefined) ? CQ.bgProps.opacity : 1) * 100));
        _setVal('bgScale', Math.round(((CQ.bgProps && CQ.bgProps.scale) || 1) * 100));
        _setVal('bgRot', Math.round((CQ.bgProps && CQ.bgProps.rot) || 0));
        const btnBgLock = document.getElementById('btnBgLock');
        if (btnBgLock) btnBgLock.textContent = (CQ.bgProps && CQ.bgProps.locked) ? '🔓 Destravar Fundo' : '🔒 Travar Fundo';

        // Carimbo / Laudo
        _setVal('laudoProtocolo', CQ.titleBlock.protocolo || '');
        _setVal('laudoEndereco', CQ.titleBlock.endereco || '');
        _setVal('laudoData', CQ.titleBlock.data || '');
        _setVal('laudoResponsavel', CQ.titleBlock.responsavel || '');
        _setVal('laudoObs', CQ.titleBlock.observacoes || '');

        _renderLayersPanel();
        _renderVestigeList();
        _renderSelectedBadge(indices.length);
    }

    function _renderSelectedBadge(count) {
        const el = document.getElementById('cqSelCountBadge');
        if (el) el.textContent = count > 1 ? `${count} selecionados` : (count === 1 ? '1 selecionado' : '');
    }

    function _renderVestigeList() {
        const list = document.getElementById('cqVestigeList');
        if (!list) return;
        const vs = CQ.vestiges || [];
        if (vs.length === 0) {
            list.innerHTML = `<div style="color:var(--text-muted); font-size:11.5px;">Nenhum vestígio numerado registrado ainda. Use a ferramenta <b>Vestígio</b>.</div>`;
            return;
        }
        list.innerHTML = vs.map((v, idx) => `
            <div class="vestige-list-item">
                <span class="vestige-badge">${v.number}</span>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;">${v.description}</div>
                    <div style="color:var(--text-muted);font-size:10.5px;">${v.relativePos || ''}</div>
                </div>
                <button class="layer-icon-btn" title="Excluir vestígio" onclick="cqDeleteVestige(${idx})"><i class="bi bi-trash"></i></button>
            </div>
        `).join('');
    }

    global.cqDeleteVestige = function (idx) {
        global.cqPushHistory('excluir vestígio');
        CQ.vestiges.splice(idx, 1);
        _renderVestigeList();
        global.cqRender();
    };

    function _setVal(id, val) {
        const el = document.getElementById(id);
        if (el && document.activeElement !== el) el.value = val;
    }

    function _bindInspectorEvents() {
        // Atualização numérica de posição, dimensões em metros e rotação
        const applyDims = () => {
            const idx = CQ.selected;
            const o = idx >= 0 ? CQ.objects[idx] : null;
            if (!o || o.locked) return;
            global.cqPushHistory('dimensões/rotação');
            const xm = parseFloat(document.getElementById('propPosX')?.value);
            const ym = parseFloat(document.getElementById('propPosY')?.value);
            const wm = parseFloat(document.getElementById('propWidthM')?.value);
            const hm = parseFloat(document.getElementById('propHeightM')?.value);
            const rot = parseFloat(document.getElementById('propRotDeg')?.value);
            if (!isNaN(xm)) o.x = global.metersToPx(xm);
            if (!isNaN(ym)) o.y = global.metersToPx(ym);
            if (!isNaN(wm) && wm > 0) o.w = Math.max(8, global.metersToPx(wm));
            if (!isNaN(hm) && hm > 0) o.h = Math.max(8, global.metersToPx(hm));
            if (!isNaN(rot)) o.rot = ((rot % 360) + 360) % 360;
            global.cqRender();
        };
        ['propPosX', 'propPosY', 'propWidthM', 'propHeightM', 'propRotDeg'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', applyDims);
        });

        document.getElementById('propObjectLayer')?.addEventListener('change', e => {
            const indices = global.cqGetSelectedIndices();
            if (indices.length === 0) return;
            global.cqPushHistory('mover para camada');
            indices.forEach(i => { CQ.objects[i].layerId = e.target.value; });
            _renderLayersPanel();
            global.cqRender();
        });

        document.getElementById('propVehicleLabel')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o) return;
            global.cqPushHistory('alterar identificação do veículo');
            o.vehicleLabel = e.target.value.trim();
            global.cqRender();
        });

        document.getElementById('propVehiclePlate')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o) return;
            o.placaVeiculo = e.target.value.toUpperCase().trim();
        });

        // Texto
        document.getElementById('propTextContent')?.addEventListener('input', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            o.text = e.target.value;
            global.cqRender();
        });
        document.getElementById('propTextSize')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            global.cqPushHistory('tamanho da fonte');
            o.fontSize = Math.max(6, Number(e.target.value) || 14);
            global.cqRender();
        });
        document.getElementById('propTextLineHeight')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            o.lineHeight = Math.max(0.8, Number(e.target.value) || 1.25);
            global.cqRender();
        });
        document.getElementById('propTextSpacing')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            o.letterSpacing = Math.max(0, Number(e.target.value) || 0);
            global.cqRender();
        });
        document.getElementById('propTextAlign')?.addEventListener('change', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            o.textAlign = e.target.value;
            global.cqRender();
        });
        document.getElementById('propTextColor')?.addEventListener('input', e => {
            const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
            if (!o || o.type !== 'text') return;
            o.color = e.target.value;
            global.cqRender();
        });
    }

    // ======================== TEXT TOGGLES ========================
    global.cqToggleTextProp = function (prop) {
        const o = CQ.selected >= 0 ? CQ.objects[CQ.selected] : null;
        if (!o || o.type !== 'text') return;
        global.cqPushHistory('estilo de texto');
        if (prop === 'fontBold') o.fontBold = o.fontBold === false ? true : false;
        else o[prop] = !o[prop];
        cqSyncUIFromState();
        global.cqRender();
    };

    // ======================== MEDIÇÃO CONFIG HANDLERS ========================
    global.cqSetMeasureSubMode = function (sub) {
        CQ.measureConfig.subMode = sub;
        cqSyncUIFromState();
    };

    global.cqUpdateMeasureProp = function (prop, val) {
        CQ.measureConfig[prop] = val;
        if (CQ.selectedLineIndex >= 0 && CQ.lines[CQ.selectedLineIndex]) {
            const l = CQ.lines[CQ.selectedLineIndex];
            global.cqPushHistory('estilo de medição');
            l[prop] = val;
            if (prop === 'decimals' && !l.manualLabel) {
                const d = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
                l.label = global.formatDistance(d, val);
            }
            global.cqRender();
        }
        cqSyncUIFromState();
    };

    global.cqApplySelectedMeasureEdits = function () {
        const l = CQ.selectedLineIndex >= 0 ? CQ.lines[CQ.selectedLineIndex] : null;
        if (!l) return;
        const lbl = document.getElementById('propMeasureLabelEdit')?.value;
        const ang = parseFloat(document.getElementById('propMeasureAngle')?.value);
        const trot = parseFloat(document.getElementById('propMeasureTextRot')?.value);
        global.cqPushHistory('editar medição');
        if (lbl !== undefined) {
            l.label = lbl.trim();
            l.manualLabel = true;
        }
        if (!isNaN(trot)) l.textRot = trot;
        if (!isNaN(ang)) {
            global.cqRotateMeasureLine(CQ.selectedLineIndex, 0, ang);
            return;
        }
        global.cqRender();
    };

    global.cqDeleteSelectedMeasure = function () {
        if (CQ.selectedLineIndex < 0) return;
        global.cqPushHistory('excluir medição');
        CQ.lines.splice(CQ.selectedLineIndex, 1);
        CQ.selectedLineIndex = -1;
        cqSyncUIFromState();
        global.cqRender();
    };

    // ======================== GRADE & ESCALA HANDLERS ========================
    global.cqUpdateGridConfig = function (prop, val) {
        CQ.grid[prop] = val;
        cqSyncUIFromState();
        global.cqRender();
    };

    global.cqSetScaleRatio = function (ratioStr) {
        // Referência: folha A4 paisagem 1123px = 29.7cm no papel.
        // Em 1:100 -> 1m real = 1cm no papel (~37.8px) ou calibrado 25px/m
        const denom = parseInt(String(ratioStr).split(':')[1], 10) || 100;
        const ppm = 2500 / denom; // 1:100 -> 25px/m, 1:200 -> 12.5px/m, 1:50 -> 50px/m
        global.cqPushHistory('alterar escala');
        CQ.scale.pixelsPerMeter = ppm;
        CQ.scale.ratioLabel = `1:${denom}`;
        CQ.lines.forEach(l => {
            if (!l.manualLabel) {
                const d = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
                l.label = global.formatDistance(d, l.decimals);
            }
        });
        cqSyncUIFromState();
        global.cqRender();
    };

    global.cqSetScalePpm = function (ppmVal) {
        const v = parseFloat(ppmVal);
        if (isNaN(v) || v <= 0) return;
        CQ.scale.pixelsPerMeter = v;
        CQ.scale.ratioLabel = 'Personalizada';
        cqSyncUIFromState();
        global.cqRender();
    };

    // ======================== FUNDO HANDLERS ========================
    global.cqUpdateBgProp = function (prop, val) {
        if (!CQ.bg) return;
        CQ.bgProps[prop] = val;
        cqSyncUIFromState();
        global.cqRender();
    };

    global.cqToggleBgLock = function () {
        CQ.bgProps.locked = !CQ.bgProps.locked;
        cqSyncUIFromState();
    };

    global.cqResetBg = function () {
        if (!CQ.bg) return;
        global.cqPushHistory('resetar fundo');
        CQ.bgProps = { x: 0, y: 0, scale: 1, rot: 0, opacity: 1, locked: false, crop: null };
        cqSyncUIFromState();
        global.cqRender();
    };

    global.cqRemoveBg = function () {
        if (!CQ.bg) return;
        global.cqPushHistory('remover fundo');
        CQ.bg = null;
        CQ.bgOriginal = null;
        cqSyncUIFromState();
        global.cqRender();
    };

    // Recorte simples por porcentagens no painel de fundo
    global.cqCropBgPrompt = function () {
        if (!CQ.bg) { global.showToast('Carregue uma imagem de fundo primeiro.', 'warning'); return; }
        const val = prompt('Informe o recorte em % (esquerda, topo, largura, altura), ex: 10,10,80,80:', '10,10,80,80');
        if (!val) return;
        const p = val.split(',').map(n => parseFloat(n.trim()) / 100);
        if (p.length !== 4 || p.some(isNaN)) {
            global.showToast('Formato inválido. Use 4 números separados por vírgula.', 'warning');
            return;
        }
        global.cqPushHistory('recortar fundo');
        CQ.bgProps.crop = {
            sx: Math.max(0, Math.min(0.9, p[0])),
            sy: Math.max(0, Math.min(0.9, p[1])),
            sw: Math.max(0.05, Math.min(1, p[2])),
            sh: Math.max(0.05, Math.min(1, p[3]))
        };
        global.cqRender();
        global.showToast('✂️ Recorte aplicado ao fundo!', 'success');
    };

    // ======================== CARIMBO / LAUDO ========================
    global.cqUpdateTitleBlockField = function (field, val) {
        CQ.titleBlock[field] = val;
        if (global.state && field in global.state) global.state[field] = val;
    };

    // ======================== MODAIS (EXPORT, PROJETOS, IMPORTAR PERSONALIZADO, MOBILE DRAWERS) ========================
    global.cqOpenModal = function (id) {
        document.getElementById(id)?.classList.add('open');
        if (id === 'modalProjects') _refreshProjectsListModal();
    };

    global.cqCloseModal = function (id) {
        document.getElementById(id)?.classList.remove('open');
    };

    async function _refreshProjectsListModal() {
        const box = document.getElementById('cqSavedProjectsList');
        if (!box) return;
        const list = await global.cqListSavedProjects();
        if (list.length === 0) {
            box.innerHTML = `<div style="color:var(--text-muted); padding:12px; text-align:center;">Nenhum projeto salvo localmente.</div>`;
            return;
        }
        box.innerHTML = list.map(p => `
            <div class="layer-item">
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;">${p.name || p.id}</div>
                    <div style="font-size:10.5px;color:var(--text-muted);">${p.savedAt ? new Date(p.savedAt).toLocaleString('pt-BR') : ''} — ${(p.objects || []).length} obj</div>
                </div>
                <button class="sm-btn active" onclick="cqLoadSavedProjectUI('${p.id}')">Abrir</button>
                <button class="sm-btn danger" onclick="cqDeleteSavedProjectUI('${p.id}')"><i class="bi bi-trash"></i></button>
            </div>
        `).join('');
    }

    global.cqLoadSavedProjectUI = async function (id) {
        await global.cqLoadProjectById(id);
        global.cqCenterAndFit();
        global.cqCloseModal('modalProjects');
        global.showToast(`📂 Projeto "${id}" carregado!`, 'success');
    };

    global.cqDeleteSavedProjectUI = async function (id) {
        if (!confirm(`Excluir projeto "${id}"?`)) return;
        await global.cqDeleteProjectById(id);
        _refreshProjectsListModal();
    };

    global.cqSaveNamedProjectUI = async function () {
        const name = (document.getElementById('inpSaveProjectName')?.value || '').trim() || `croqui_${Date.now()}`;
        await global.cqSaveProjectToIndexedDB(name);
        _refreshProjectsListModal();
        global.showToast(`💾 Projeto "${name}" salvo no IndexedDB!`, 'success');
    };

    global.cqSaveCustomElementFromModal = function () {
        const nome = (document.getElementById('custElemName')?.value || '').trim();
        const cat = document.getElementById('custElemCat')?.value || 'personalizada';
        const wm = parseFloat(document.getElementById('custElemWidthM')?.value) || 3;
        const hm = parseFloat(document.getElementById('custElemHeightM')?.value) || 3;
        const fileInp = document.getElementById('custElemFile');
        const file = fileInp?.files?.[0];
        if (!nome || !file) {
            global.showToast('⚠️ Informe o nome e selecione um arquivo PNG, JPG ou SVG.', 'warning');
            return;
        }
        const reader = new FileReader();
        reader.onload = ev => {
            let content = ev.target.result;
            if (file.name.toLowerCase().endsWith('.svg') && content.startsWith('data:')) {
                // Decodifica data:image/svg+xml para string SVG limpa
                const rawTextReader = new FileReader();
                rawTextReader.onload = txtEv => {
                    global.cqAddCustomLibraryElement(nome, cat, txtEv.target.result, wm, hm);
                    _renderLibraryGrid();
                    global.cqCloseModal('modalCustomElement');
                    global.showToast(`✅ "${nome}" salvo na biblioteca personalizada!`, 'success');
                };
                rawTextReader.readAsText(file);
                return;
            }
            global.cqAddCustomLibraryElement(nome, cat, content, wm, hm);
            _renderLibraryGrid();
            global.cqCloseModal('modalCustomElement');
            global.showToast(`✅ "${nome}" salvo na biblioteca personalizada!`, 'success');
        };
        reader.readAsDataURL(file);
    };

    global.cqRunExportFromModal = function () {
        const fmt = document.getElementById('expFormat')?.value || 'pdf';
        const orient = document.getElementById('expOrientation')?.value || 'landscape';
        const paper = document.getElementById('expPaper')?.value || 'A4';
        const marginMm = parseFloat(document.getElementById('expMargin')?.value) || 10;
        const scale = parseInt(document.getElementById('expResolution')?.value, 10) || 2;
        const includeGrid = !!document.getElementById('expIncludeGrid')?.checked;

        if (fmt === 'png') global.cqExportPNG({ scale, includeGrid });
        else if (fmt === 'jpg') global.cqExportJPG({ scale, includeGrid });
        else if (fmt === 'svg') global.cqExportSVG({ includeGrid });
        else global.cqExportPDF({ paperSize: paper, orientation: orient, marginMm, scale, includeGrid });

        global.cqCloseModal('modalExport');
    };

    global.cqToggleMobileDrawer = function (side) {
        const left = document.getElementById('cqLeftSidebar');
        const right = document.getElementById('cqRightSidebar');
        if (side === 'left') {
            right?.classList.remove('mobile-open');
            left?.classList.toggle('mobile-open');
        } else {
            left?.classList.remove('mobile-open');
            right?.classList.toggle('mobile-open');
        }
    };

    global.cqSyncUIFromState = cqSyncUIFromState;
    global.initCroquiEditor = initCroquiEditor;
    global.cqRenderLibraryGrid = _renderLibraryGrid;

    document.addEventListener('DOMContentLoaded', initCroquiEditor);

})(window);
