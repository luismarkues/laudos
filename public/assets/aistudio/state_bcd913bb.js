// ============================================================
// STATE.JS — Estado global, camadas, escala, grade e histórico
// Preserva 100% da estrutura CQ do croqui.js (PeritoField)
// ============================================================

(function (global) {
    'use strict';

    // Cor placeholder substituível nos veículos (padrão PeritoField)
    if (typeof global.CQ_COR_SUBSTITUIVEL === 'undefined') {
        global.CQ_COR_SUBSTITUIVEL = '#ffffff';
    }

    // Fallback de cores cadastradas (quando rodando standalone)
    if (!global.coresCadastradas) {
        global.coresCadastradas = [
            { nome: 'Vermelho', hex: '#c62828' },
            { nome: 'Verde',    hex: '#2e7d32' },
            { nome: 'Azul',     hex: '#1565c0' },
            { nome: 'Amarelo',  hex: '#f9a825' },
            { nome: 'Laranja',  hex: '#e65100' },
            { nome: 'Roxo',     hex: '#6a1b9a' },
            { nome: 'Marrom',   hex: '#4e342e' },
            { nome: 'Âmbar',    hex: '#ff6f00' },
            { nome: 'Prata',    hex: '#9e9e9e' },
            { nome: 'Cinza',    hex: '#616161' },
            { nome: 'Preto',    hex: '#212121' },
            { nome: 'Branco',   hex: '#f5f5f5' }
        ];
    }

    if (typeof global.getCoresCadastradas !== 'function') {
        global.getCoresCadastradas = function () {
            return global.coresCadastradas;
        };
    }

    if (typeof global.getContrastColor !== 'function') {
        global.getContrastColor = function (hex) {
            if (!hex || hex === 'none') return '#000000';
            const c = hex.replace('#', '');
            if (c.length < 6) return '#000000';
            const r = parseInt(c.slice(0, 2), 16);
            const g = parseInt(c.slice(2, 4), 16);
            const b = parseInt(c.slice(4, 6), 16);
            const yiq = (r * 299 + g * 587 + b * 114) / 1000;
            return yiq >= 140 ? '#000000' : '#ffffff';
        };
    }

    if (typeof global.aplicarMascaraPlaca !== 'function') {
        global.aplicarMascaraPlaca = function (input) {
            if (!input) return;
            let v = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (v.length > 3 && v.length <= 7) {
                v = v.slice(0, 3) + '-' + v.slice(3);
            }
            input.value = v.slice(0, 8);
        };
    }

    if (typeof global.validarCPF !== 'function') {
        global.validarCPF = function (cpf) {
            cpf = String(cpf || '').replace(/\D/g, '');
            if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
            let s = 0;
            for (let i = 0; i < 9; i++) s += parseInt(cpf[i], 10) * (10 - i);
            let r = (s * 10) % 11; if (r === 10) r = 0;
            if (r !== parseInt(cpf[9], 10)) return false;
            s = 0;
            for (let i = 0; i < 10; i++) s += parseInt(cpf[i], 10) * (11 - i);
            r = (s * 10) % 11; if (r === 10) r = 0;
            return r === parseInt(cpf[10], 10);
        };
    }

    // Fallback de tipos de veículos (quando não injetado pelo app principal)
    if (!global.vehicleTypes) {
        global.vehicleTypes = {
            'Automóvel': { 'Chevrolet': ['Onix', 'Cruze'], 'Volkswagen': ['Gol', 'Polo'], 'Fiat': ['Argo', 'Uno'], 'Toyota': ['Corolla'], 'Hyundai': ['HB20'] },
            'Motocicleta': { 'Honda': ['CG 160', 'CB 500'], 'Yamaha': ['Fazer 250', 'XTZ 150'] },
            'Caminhonete': { 'Toyota': ['Hilux'], 'Ford': ['Ranger'], 'Chevrolet': ['S10'] },
            'Caminhão': { 'Mercedes-Benz': ['Accelo', 'Atego'], 'Volvo': ['FH 540'], 'Scania': ['R 450'] },
            'Ônibus': { 'Mercedes-Benz': ['OF-1721'], 'Marcopolo': ['Paradiso'] },
            'Bicicleta': { 'Caloi': ['Aro 29'], 'Oggi': ['Hacker'] },
            'Utilitário': { 'Fiat': ['Fiorino', 'Ducato'], 'Renault': ['Master'] },
            'Reboque': { 'Randon': ['Carga Seca'], 'Facchini': ['Baú'] },
            'Semirreboque': { 'Randon': ['Sider', 'Graneleiro'] }
        };
    }

    // Toast fallback
    if (typeof global.showToast !== 'function') {
        global.showToast = function (msg, type = 'info') {
            const container = document.getElementById('cqToastContainer');
            if (!container) {
                console.log(`[${type.toUpperCase()}] ${msg}`);
                return;
            }
            const toast = document.createElement('div');
            toast.className = `cq-toast ${type}`;
            toast.textContent = msg;
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transition = 'opacity 0.25s';
                setTimeout(() => toast.remove(), 260);
            }, 2800);
        };
    }

    // Estado de documento / sinistro (compatível com PeritoField)
    if (typeof global.state === 'undefined') {
        global.state = {
            protocolo: '',
            data: new Date().toISOString().slice(0, 10),
            endereco: '',
            ruaTransversal: '',
            bairro: '',
            cidade: '',
            responsavel: '',
            observacoes: '',
            veiculos: [],
            vestiges: [],
            vestigeCounter: 1,
            croquiObjects: [],
            croquiLines: [],
            croquiFreehand: [],
            croqui: '',
            croquiFundoOriginal: '',
            croquiFundoTransform: null,
            croquiConfig: {
                fontSize: 12,
                lineWidth: 2,
                arrowSize: 12,
                textFontSize: 14,
                elementFontSize: 12,
                elementLineWidth: 2,
                measureArrowSize: 12,
                corAlvoCroqui: '#ffffff'
            }
        };
    }

    // Camadas técnicas periciais padrão (item 9)
    function createDefaultLayers() {
        return [
            { id: 'layer_bg',       name: '1. Fundo e Referência',       visible: true, locked: false, opacity: 1 },
            { id: 'layer_vias',     name: '2. Vias e Pavimento',         visible: true, locked: false, opacity: 1 },
            { id: 'layer_urbanos',  name: '3. Calçadas e Edificações',   visible: true, locked: false, opacity: 1 },
            { id: 'layer_sinal',    name: '4. Sinalização',              visible: true, locked: false, opacity: 1 },
            { id: 'layer_veiculos', name: '5. Veículos',                 visible: true, locked: false, opacity: 1 },
            { id: 'layer_vestigios',name: '6. Vestígios e Trajetórias',  visible: true, locked: false, opacity: 1 },
            { id: 'layer_medicoes', name: '7. Medições e Cotas',         visible: true, locked: false, opacity: 1 },
            { id: 'layer_textos',   name: '8. Textos e Identificações',  visible: true, locked: false, opacity: 1 }
        ];
    }

    // Folha técnica padrão (A4 proporcional em CSS px no mundo: 794 x 1123 ou Paisagem 1123 x 794)
    const DEFAULT_SHEET = {
        width: 1123,   // 1123px = ~44.92m @ 25px/m (escala inicial ~1:100)
        height: 794,   // 794px  = ~31.76m @ 25px/m
        orientation: 'landscape',
        paperSize: 'A4'
    };

    // Estado principal CQ (unificado)
    const CQ = global.CQ = Object.assign(global.CQ || {}, {
        canvas: null,
        ctx: null,
        dpr: 1,
        zoom: 1,
        panX: 0,
        panY: 0,

        // Modo atual: 'select', 'pan', 'medir', 'vestige', 'draw', 'calibrate',
        // 'shape_line', 'shape_rect', 'shape_square', 'shape_circle', 'shape_ellipse',
        // 'shape_arc', 'shape_polygon', 'shape_triangle', 'shape_arrow', 'shape_trajectory'
        mode: 'select',

        // Folha técnica (área branca)
        sheet: { ...DEFAULT_SHEET },

        // Escala real: pixels por metro no mundo (padrão 25 px = 1 m -> 1:100)
        scale: {
            pixelsPerMeter: 25,
            unit: 'm',         // 'm' | 'cm'
            ratioLabel: '1:100'
        },

        // Grade e encaixe
        grid: {
            visible: true,
            snap: false,
            spacingMeters: 1,       // espaçamento principal em metros
            subdivisions: 4,        // subdivisões secundárias
            color: '#94a3b8',
            opacity: 0.35,
            includeOnExport: false,
            smartGuides: true       // linhas auxiliares de alinhamento
        },

        // Camadas
        layers: createDefaultLayers(),
        activeLayerId: 'layer_veiculos',

        // Objetos gráficos
        objects: [],
        lines: [],         // medições técnicas
        freehand: [],      // traços livres
        vestiges: [],      // vestígios numerados
        vestigeCounter: 1,
        vehicleCounter: 1, // numeração automática V1, V2...

        // Seleção única e múltipla
        selected: -1,
        selectedIds: [],   // índices selecionados em CQ.objects
        selectedLineIndex: -1,

        // Fundo (camada independente)
        bg: null,
        bgOriginal: null,
        bgProps: {
            x: 0,
            y: 0,
            scale: 1,
            rot: 0,
            opacity: 1,
            locked: false,
            crop: null // { sx, sy, sw, sh } normalizado 0..1
        },

        // Estilo ativo para novas inserções/formas
        currentColor: '#c62828',
        style: {
            fillColor: '#3b82f6',
            noFill: false,
            strokeColor: '#1e293b',
            strokeWidth: 2,
            opacity: 1,
            lineDash: 'solid' // 'solid' | 'dashed' | 'dotted'
        },

        // Configurações de medição
        measureConfig: {
            subMode: 'free',       // 'h' (horizontal) | 'v' (vertical) | 'free'
            decimals: 2,
            endStyle: 'arrow',     // 'arrow' | 'tick' | 'dot'
            extensionLines: true,
            textPosition: 'above', // 'above' | 'center' | 'below'
            keepTextHorizontal: false,
            askManualValue: false, // se false, calcula automaticamente pela escala e permite editar
            fontSize: 12,
            lineWidth: 2,
            arrowSize: 10,
            color: '#c62828'
        },

        // Rotação: 'free' | 5 | 15 | 45
        rotationSnap: 'free',

        // Dados do Quadro de Identificação (Carimbo Pericial)
        titleBlock: {
            visible: false,
            titulo: 'CROQUI TÉCNICO PERICIAL — SINISTRO DE TRÂNSITO',
            protocolo: '',
            endereco: '',
            data: new Date().toISOString().slice(0, 10),
            responsavel: '',
            observacoes: '',
            escalaLabel: '1:100'
        },

        // Config legada PeritoField
        croquiConfig: {
            fontSize: 12,
            lineWidth: 2,
            arrowSize: 12,
            textFontSize: 14,
            elementFontSize: 12,
            elementLineWidth: 2,
            measureArrowSize: 12,
            corAlvoCroqui: '#ffffff'
        },

        // Estados transitórios de interação
        locked: false,
        spaceDown: false,
        isPanning: false,
        panStartX: 0,
        panStartY: 0,
        drag: null,
        resizeHandle: null,
        rotateHandle: null,
        marquee: null,
        activeGuides: [],
        measurePts: [],
        measurePreviewPt: null,
        pendingLine: null,
        shapeDraw: null,
        polygonPts: [],
        isDrawingFreehand: false,
        currentStroke: null,
        clipboard: null,
        copiedStyle: null,
        veiculoSelecionado: null,
        aguardandoAplicarCor: null,
        aguardandoVeiculoInfo: null,
        lastCursorWorld: { x: 0, y: 0 },
        lastTouchDist: 0,
        lastTouchMid: null,
        touchPanTimeout: null,
        pinchRotating: false
    });

    if (typeof global.actionHistory === 'undefined') {
        global.actionHistory = [];
    }

    // ======================== HISTÓRICO UNDO / REDO ========================
    const MAX_HISTORY = 60;
    const undoStack = [];
    const redoStack = [];

    function _serializeSnapshot() {
        const objs = CQ.objects.map(o => {
            const c = { ...o };
            if (o.img && typeof o.img.src === 'string' && o.img.src.startsWith('data:')) {
                c.src = o.img.src;
            }
            delete c.img;
            return c;
        });
        return JSON.stringify({
            objects: objs,
            lines: CQ.lines,
            freehand: CQ.freehand,
            vestiges: CQ.vestiges,
            vestigeCounter: CQ.vestigeCounter,
            vehicleCounter: CQ.vehicleCounter,
            layers: CQ.layers,
            activeLayerId: CQ.activeLayerId,
            scale: CQ.scale,
            grid: CQ.grid,
            sheet: CQ.sheet,
            bgProps: CQ.bgProps,
            titleBlock: CQ.titleBlock
        });
    }

    function _restoreSnapshot(jsonStr) {
        const snap = JSON.parse(jsonStr);
        CQ.objects = snap.objects || [];
        CQ.lines = snap.lines || [];
        CQ.freehand = snap.freehand || [];
        CQ.vestiges = snap.vestiges || [];
        CQ.vestigeCounter = snap.vestigeCounter || 1;
        CQ.vehicleCounter = snap.vehicleCounter || 1;
        CQ.layers = snap.layers || createDefaultLayers();
        CQ.activeLayerId = snap.activeLayerId || 'layer_veiculos';
        if (snap.scale) CQ.scale = snap.scale;
        if (snap.grid) CQ.grid = snap.grid;
        if (snap.sheet) CQ.sheet = snap.sheet;
        if (snap.bgProps) CQ.bgProps = snap.bgProps;
        if (snap.titleBlock) CQ.titleBlock = snap.titleBlock;

        CQ.selected = -1;
        CQ.selectedIds = [];
        CQ.selectedLineIndex = -1;

        if (typeof global.cqRehidratarObjetos === 'function') {
            global.cqRehidratarObjetos(CQ.objects);
        }
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        if (typeof global.cqRender === 'function') global.cqRender();
    }

    global.cqPushHistory = function (label) {
        try {
            const snap = _serializeSnapshot();
            if (undoStack.length > 0 && undoStack[undoStack.length - 1].snap === snap) return;
            undoStack.push({ label: label || 'alteração', snap });
            if (undoStack.length > MAX_HISTORY) undoStack.shift();
            redoStack.length = 0;
            global.cqUpdateHistoryButtons();
        } catch (e) {
            console.warn('Erro ao gravar histórico:', e);
        }
    };

    global.cqUndo = function () {
        if (undoStack.length === 0) {
            global.showToast('Nada para desfazer', 'warning');
            return false;
        }
        const current = _serializeSnapshot();
        const prev = undoStack.pop();
        redoStack.push({ label: prev.label, snap: current });
        _restoreSnapshot(prev.snap);
        global.cqUpdateHistoryButtons();
        global.showToast(`↩️ Desfeito: ${prev.label}`, 'info');
        return true;
    };

    global.cqRedo = function () {
        if (redoStack.length === 0) {
            global.showToast('Nada para refazer', 'warning');
            return false;
        }
        const current = _serializeSnapshot();
        const next = redoStack.pop();
        undoStack.push({ label: next.label, snap: current });
        _restoreSnapshot(next.snap);
        global.cqUpdateHistoryButtons();
        global.showToast(`↪️ Refeito: ${next.label}`, 'info');
        return true;
    };

    global.cqUpdateHistoryButtons = function () {
        const btnU = document.getElementById('btnUndo');
        const btnR = document.getElementById('btnRedo');
        if (btnU) btnU.disabled = undoStack.length === 0;
        if (btnR) btnR.disabled = redoStack.length === 0;
    };

    global.cqCreateDefaultLayers = createDefaultLayers;
    global._cqHistoryStats = () => ({ undo: undoStack.length, redo: redoStack.length });

})(window);
