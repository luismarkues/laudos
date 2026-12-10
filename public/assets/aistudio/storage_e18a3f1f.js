// ============================================================
// STORAGE.JS — IndexedDB, Salvamento/Recuperação e .croqui.json
// ============================================================

(function (global) {
    'use strict';

    const IDB_NAME = 'PeritoFieldCroquiDB';
    const IDB_VERSION = 1;
    let _dbPromise = null;

    function _openIDB() {
        if (_dbPromise) return _dbPromise;
        _dbPromise = new Promise((resolve, reject) => {
            if (!global.indexedDB) {
                reject(new Error('IndexedDB indisponível'));
                return;
            }
            const req = indexedDB.open(IDB_NAME, IDB_VERSION);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('projetos')) {
                    db.createObjectStore('projetos', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('simbolos')) {
                    db.createObjectStore('simbolos', { keyPath: 'id' });
                }
            };
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = (e) => reject(e.target.error);
        });
        return _dbPromise;
    }

    async function _idbPut(storeName, value) {
        const db = await _openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).put(value);
            tx.oncomplete = () => resolve(true);
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async function _idbGet(storeName, key) {
        const db = await _openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(key);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async function _idbGetAll(storeName) {
        const db = await _openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async function _idbDelete(storeName, key) {
        const db = await _openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).delete(key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // Bridge fallback para window.DB do PeritoField quando rodando standalone
    if (!global.DB) {
        global.DB = {
            async obterSimbolosCroqui() {
                try {
                    const rec = await _idbGet('simbolos', 'default');
                    return rec ? rec.data : { local: [], sinalizacao: [], vitima: [], diversos: [] };
                } catch (e) {
                    return { local: [], sinalizacao: [], vitima: [], diversos: [] };
                }
            },
            async salvarSimbolosCroqui(data) {
                try {
                    await _idbPut('simbolos', { id: 'default', data });
                    return true;
                } catch (e) {
                    return false;
                }
            },
            async salvarCroquiConfig(cfg) {
                try {
                    localStorage.setItem('croqui_config_v1', JSON.stringify(cfg));
                    return true;
                } catch (e) {
                    return false;
                }
            },
            async salvarSinistro(sinistroState) {
                try {
                    const id = sinistroState.protocolo || 'sinistro_atual';
                    await _idbPut('projetos', { id, ...sinistroState, updatedAt: new Date().toISOString() });
                    return true;
                } catch (e) {
                    return false;
                }
            }
        };
    }

    function cqSerializeProject() {
        const objects = (CQ.objects || []).map(o => {
            const clone = { ...o };
            if (o.img && typeof o.img.src === 'string' && o.img.src.startsWith('data:')) {
                clone.src = o.img.src;
            }
            delete clone.img;
            return clone;
        });

        let bgDataUrl = '';
        if (CQ.bgOriginal && typeof CQ.bgOriginal.src === 'string' && CQ.bgOriginal.src.startsWith('data:')) {
            bgDataUrl = CQ.bgOriginal.src;
        } else if (CQ.bg && typeof CQ.bg.src === 'string' && CQ.bg.src.startsWith('data:')) {
            bgDataUrl = CQ.bg.src;
        } else if (global.state && global.state.croquiFundoOriginal) {
            bgDataUrl = global.state.croquiFundoOriginal;
        }

        return {
            version: '2.0',
            savedAt: new Date().toISOString(),
            sheet: { ...CQ.sheet },
            scale: { ...CQ.scale },
            grid: { ...CQ.grid },
            layers: JSON.parse(JSON.stringify(CQ.layers || [])),
            activeLayerId: CQ.activeLayerId,
            objects,
            lines: JSON.parse(JSON.stringify(CQ.lines || [])),
            freehand: JSON.parse(JSON.stringify(CQ.freehand || [])),
            vestiges: JSON.parse(JSON.stringify(CQ.vestiges || [])),
            vestigeCounter: CQ.vestigeCounter,
            vehicleCounter: CQ.vehicleCounter,
            bgDataUrl,
            bgProps: { ...(CQ.bgProps || {}) },
            titleBlock: { ...(CQ.titleBlock || {}) },
            croquiConfig: { ...(CQ.croquiConfig || {}) },
            stateMeta: global.state ? {
                protocolo: global.state.protocolo || '',
                data: global.state.data || '',
                endereco: global.state.endereco || '',
                ruaTransversal: global.state.ruaTransversal || '',
                responsavel: global.state.responsavel || '',
                observacoes: global.state.observacoes || '',
                veiculos: global.state.veiculos || []
            } : null
        };
    }

    async function cqLoadProjectData(data) {
        if (!data || typeof data !== 'object') return false;

        if (data.sheet) CQ.sheet = { ...CQ.sheet, ...data.sheet };
        if (data.scale) CQ.scale = { ...CQ.scale, ...data.scale };
        if (data.grid) CQ.grid = { ...CQ.grid, ...data.grid };
        if (Array.isArray(data.layers) && data.layers.length > 0) CQ.layers = data.layers;
        if (data.activeLayerId) CQ.activeLayerId = data.activeLayerId;

        CQ.objects = Array.isArray(data.objects) ? data.objects : [];
        CQ.lines = Array.isArray(data.lines) ? data.lines : [];
        CQ.freehand = Array.isArray(data.freehand) ? data.freehand : [];
        CQ.vestiges = Array.isArray(data.vestiges) ? data.vestiges : [];
        CQ.vestigeCounter = data.vestigeCounter || (CQ.vestiges.length + 1);
        CQ.vehicleCounter = data.vehicleCounter || 1;
        CQ.bgProps = data.bgProps || { x: 0, y: 0, scale: 1, rot: 0, opacity: 1, locked: false, crop: null };
        if (data.titleBlock) CQ.titleBlock = { ...CQ.titleBlock, ...data.titleBlock };
        if (data.croquiConfig) CQ.croquiConfig = { ...CQ.croquiConfig, ...data.croquiConfig };

        if (data.stateMeta && global.state) {
            Object.assign(global.state, data.stateMeta);
        }

        CQ.selected = -1;
        CQ.selectedIds = [];
        CQ.selectedLineIndex = -1;

        if (typeof global.cqRehidratarObjetos === 'function') {
            global.cqRehidratarObjetos(CQ.objects);
        }

        if (data.bgDataUrl) {
            await new Promise(resolve => {
                const img = new Image();
                img.onload = () => {
                    CQ.bg = img;
                    CQ.bgOriginal = img;
                    if (global.state) global.state.croquiFundoOriginal = data.bgDataUrl;
                    resolve();
                };
                img.onerror = () => resolve();
                img.src = data.bgDataUrl;
            });
        } else {
            CQ.bg = null;
            CQ.bgOriginal = null;
        }

        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        if (typeof global.cqRender === 'function') global.cqRender();
        return true;
    }

    async function cqSaveProjectToIndexedDB(projectName) {
        const proj = cqSerializeProject();
        const id = projectName || (CQ.titleBlock && CQ.titleBlock.protocolo) || 'rascunho_atual';
        const record = { id, name: id, ...proj };
        try {
            await _idbPut('projetos', record);
            localStorage.setItem('croqui_last_project_id', id);
            return id;
        } catch (e) {
            console.warn('Fallback localStorage para projeto:', e);
            localStorage.setItem(`croqui_proj_${id}`, JSON.stringify(record));
            localStorage.setItem('croqui_last_project_id', id);
            return id;
        }
    }

    async function cqListSavedProjects() {
        try {
            return await _idbGetAll('projetos');
        } catch (e) {
            return [];
        }
    }

    async function cqLoadProjectById(id) {
        try {
            const rec = await _idbGet('projetos', id);
            if (rec) return await cqLoadProjectData(rec);
        } catch (e) { /* fallback */ }
        try {
            const raw = localStorage.getItem(`croqui_proj_${id}`);
            if (raw) return await cqLoadProjectData(JSON.parse(raw));
        } catch (e) { /* noop */ }
        return false;
    }

    async function cqDeleteProjectById(id) {
        try {
            await _idbDelete('projetos', id);
        } catch (e) { /* noop */ }
        localStorage.removeItem(`croqui_proj_${id}`);
    }

    function cqExportProjectJSONFile() {
        const proj = cqSerializeProject();
        const nomeBase = (CQ.titleBlock.protocolo || 'croqui_pericial').replace(/[^a-zA-Z0-9\-_]/g, '_');
        const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${nomeBase}.croqui.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        global.showToast('💾 Projeto exportado em .croqui.json!', 'success');
    }

    function cqImportProjectJSONFile(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                await cqLoadProjectData(data);
                if (typeof global.cqCenterAndFit === 'function') global.cqCenterAndFit();
                global.showToast('📂 Projeto carregado com sucesso!', 'success');
            } catch (e) {
                global.showToast('❌ Arquivo de projeto inválido.', 'error');
            }
        };
        reader.readAsText(file);
    }

    global.cqSerializeProject = cqSerializeProject;
    global.cqLoadProjectData = cqLoadProjectData;
    global.cqSaveProjectToIndexedDB = cqSaveProjectToIndexedDB;
    global.cqListSavedProjects = cqListSavedProjects;
    global.cqLoadProjectById = cqLoadProjectById;
    global.cqDeleteProjectById = cqDeleteProjectById;
    global.cqExportProjectJSONFile = cqExportProjectJSONFile;
    global.cqImportProjectJSONFile = cqImportProjectJSONFile;

})(window);
