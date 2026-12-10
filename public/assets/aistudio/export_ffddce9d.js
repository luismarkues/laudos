// ============================================================
// EXPORT.JS — Exportação em PNG, JPG, PDF (puro offline) e SVG
// ============================================================

(function (global) {
    'use strict';

    function _renderExportCanvas(scaleMultiplier, includeGrid) {
        const mult = Math.max(1, Math.min(4, Number(scaleMultiplier) || 2));
        const W = CQ.sheet.width;
        const H = CQ.sheet.height;
        const out = document.createElement('canvas');
        out.width = Math.round(W * mult);
        out.height = Math.round(H * mult);
        const ctx = out.getContext('2d');
        ctx.scale(mult, mult);

        const prevInclude = CQ.grid.includeOnExport;
        if (includeGrid !== undefined) CQ.grid.includeOnExport = !!includeGrid;

        global.cqRenderScene(ctx, { isExport: true, zoomForStroke: 1 });

        CQ.grid.includeOnExport = prevInclude;
        return out;
    }

    function _downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2500);
    }

    function _baseFileName() {
        const prot = (CQ.titleBlock && CQ.titleBlock.protocolo) || (global.state && global.state.protocolo) || 'croqui_pericial';
        return prot.replace(/[^a-zA-Z0-9\-_]/g, '_');
    }

    function cqExportPNG(opts = {}) {
        const scale = opts.scale || 2;
        const canvas = _renderExportCanvas(scale, opts.includeGrid);
        canvas.toBlob(blob => {
            if (!blob) return;
            _downloadBlob(blob, `${_baseFileName()}.png`);
            global.showToast('🖼️ PNG em alta resolução exportado!', 'success');
        }, 'image/png');
    }

    function cqExportJPG(opts = {}) {
        const scale = opts.scale || 2;
        const canvas = _renderExportCanvas(scale, opts.includeGrid);
        canvas.toBlob(blob => {
            if (!blob) return;
            _downloadBlob(blob, `${_baseFileName()}.jpg`);
            global.showToast('🖼️ JPG em alta resolução exportado!', 'success');
        }, 'image/jpeg', 0.95);
    }

    // ======================== GERADOR PDF 1.4 PURO (OFFLINE) ========================
    function _dataUrlToUint8Array(dataUrl) {
        const base64 = dataUrl.split(',')[1];
        const bin = atob(base64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return arr;
    }

    function _buildPdfFromJpeg(jpegBytes, imgW, imgH, pageWpt, pageHpt, marginPt) {
        const availW = Math.max(20, pageWpt - marginPt * 2);
        const availH = Math.max(20, pageHpt - marginPt * 2);
        const ratio = Math.min(availW / imgW, availH / imgH);
        const drawW = imgW * ratio;
        const drawH = imgH * ratio;
        const drawX = (pageWpt - drawW) / 2;
        const drawY = (pageHpt - drawH) / 2;

        const enc = new TextEncoder();
        const chunks = [];
        const offsets = [0]; // 1-indexed para objetos PDF
        let byteLen = 0;

        function pushStr(s) {
            const b = enc.encode(s);
            chunks.push(b);
            byteLen += b.length;
        }
        function pushBytes(b) {
            chunks.push(b);
            byteLen += b.length;
        }

        pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

        // Obj 1: Catalog
        offsets[1] = byteLen;
        pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

        // Obj 2: Pages
        offsets[2] = byteLen;
        pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

        // Obj 3: Page
        offsets[3] = byteLen;
        pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWpt.toFixed(2)} ${pageHpt.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

        // Obj 4: Image XObject (DCTDecode / JPEG)
        offsets[4] = byteLen;
        pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
        pushBytes(jpegBytes);
        pushStr('\nendstream\nendobj\n');

        // Obj 5: Content Stream
        const contentStr = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
        offsets[5] = byteLen;
        pushStr(`5 0 obj\n<< /Length ${contentStr.length} >>\nstream\n${contentStr}endstream\nendobj\n`);

        // xref
        const xrefStart = byteLen;
        pushStr('xref\n0 6\n');
        pushStr('0000000000 65535 f \n');
        for (let i = 1; i <= 5; i++) {
            pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
        }
        pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

        return new Blob(chunks, { type: 'application/pdf' });
    }

    function cqExportPDF(opts = {}) {
        const paper = opts.paperSize || CQ.sheet.paperSize || 'A4';
        const orient = opts.orientation || CQ.sheet.orientation || 'landscape';
        const marginMm = opts.marginMm !== undefined ? Number(opts.marginMm) : 10;
        const dpiScale = opts.scale || 3; // 3x (~250-300 DPI)

        // Dimensões em mm -> pontos (1 mm = 2.83464567 pt)
        const MM_TO_PT = 2.83464567;
        let wMm = paper === 'A3' ? 297 : 210;
        let hMm = paper === 'A3' ? 420 : 297;
        if (orient === 'landscape' && wMm < hMm) {
            [wMm, hMm] = [hMm, wMm];
        } else if (orient === 'portrait' && wMm > hMm) {
            [wMm, hMm] = [hMm, wMm];
        }

        const canvas = _renderExportCanvas(dpiScale, opts.includeGrid);
        const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
        const jpegBytes = _dataUrlToUint8Array(jpegDataUrl);

        const pdfBlob = _buildPdfFromJpeg(
            jpegBytes,
            canvas.width,
            canvas.height,
            wMm * MM_TO_PT,
            hMm * MM_TO_PT,
            marginMm * MM_TO_PT
        );
        _downloadBlob(pdfBlob, `${_baseFileName()}.pdf`);
        global.showToast(`📄 PDF (${paper} ${orient === 'landscape' ? 'Paisagem' : 'Retrato'}) exportado!`, 'success');
        return pdfBlob;
    }

    // ======================== EXPORTAÇÃO VETORIAL SVG ========================
    function _escXml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function _dashAttr(dashType) {
        if (dashType === 'dashed') return ' stroke-dasharray="10,6"';
        if (dashType === 'dotted') return ' stroke-dasharray="2.5,5"';
        return '';
    }

    function _buildSVGDocument(opts = {}) {
        const W = CQ.sheet.width;
        const H = CQ.sheet.height;
        const includeGrid = opts.includeGrid !== undefined ? !!opts.includeGrid : CQ.grid.includeOnExport;
        const parts = [];

        parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
        parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
        parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`);

        // Fundo (se houver)
        if (CQ.bg && global.cqIsLayerVisible('layer_bg')) {
            const src = (CQ.bg.src && CQ.bg.src.startsWith('data:')) ? CQ.bg.src : (global.state && global.state.croquiFundoOriginal);
            if (src) {
                const bw = CQ.bg.naturalWidth || CQ.bg.width || W;
                const bh = CQ.bg.naturalHeight || CQ.bg.height || H;
                const bp = CQ.bgProps || {};
                const fitR = Math.min(W / bw, H / bh, 1);
                const dw = bw * fitR * (bp.scale || 1);
                const dh = bh * fitR * (bp.scale || 1);
                const cx = W / 2 + (bp.x || 0);
                const cy = H / 2 + (bp.y || 0);
                parts.push(`<g opacity="${bp.opacity ?? 1}" transform="translate(${cx},${cy}) rotate(${bp.rot || 0})">`);
                parts.push(`<image href="${src}" x="${-dw / 2}" y="${-dh / 2}" width="${dw}" height="${dh}" preserveAspectRatio="none"/>`);
                parts.push(`</g>`);
            }
        }

        // Grade opcional
        if (includeGrid && CQ.grid.visible) {
            const step = global.metersToPx(CQ.grid.spacingMeters || 1);
            if (step > 2) {
                parts.push(`<g id="grid" stroke="${_escXml(CQ.grid.color || '#94a3b8')}" stroke-opacity="${CQ.grid.opacity ?? 0.35}" stroke-width="1">`);
                for (let x = 0; x <= W; x += step) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`);
                for (let y = 0; y <= H; y += step) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`);
                parts.push(`</g>`);
            }
        }

        // Objetos por ordem de camada
        const layerOrder = (CQ.layers || []).map(l => l.id);
        const sortedObjs = CQ.objects
            .map((obj, idx) => ({ obj, idx, lIdx: layerOrder.indexOf(obj.layerId || 'layer_veiculos') }))
            .sort((a, b) => (a.lIdx - b.lIdx) || (a.idx - b.idx));

        sortedObjs.forEach(({ obj }) => {
            if (!global.cqIsLayerVisible(obj.layerId)) return;
            const b = global.cqGetObjectBounds(obj);
            const tf = `translate(${b.cx},${b.cy}) rotate(${obj.rot || 0}) scale(${obj.scaleX || 1},${obj.scaleY || 1})`;
            const op = obj.opacity !== undefined ? obj.opacity : 1;

            parts.push(`<g transform="${tf}" opacity="${op}">`);

            if (obj.type === 'svg' && obj.svgContent) {
                const inner = obj.svgContent
                    .replace(/<\?xml[^>]*\?>/gi, '')
                    .replace(/<svg([^>]*)>/i, `<svg x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}"$1>`);
                parts.push(inner);
            } else if ((obj.type === 'img' || obj.type === 'image') && (obj.src || (obj.img && obj.img.src))) {
                const href = obj.src || obj.img.src;
                parts.push(`<image href="${_escXml(href)}" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" preserveAspectRatio="none"/>`);
            } else if (obj.type === 'shape') {
                const fill = (!obj.noFill && obj.fillColor && obj.fillColor !== 'none') ? obj.fillColor : 'none';
                const stroke = obj.strokeColor || '#1e293b';
                const sw = obj.strokeWidth !== undefined ? obj.strokeWidth : 2;
                const dash = _dashAttr(obj.lineDash);
                const hw = b.w / 2, hh = b.h / 2;
                if (obj.shapeType === 'rect') {
                    parts.push(`<rect x="${-hw}" y="${-hh}" width="${b.w}" height="${b.h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                } else if (obj.shapeType === 'circle' || obj.shapeType === 'ellipse') {
                    parts.push(`<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                } else if (obj.shapeType === 'triangle') {
                    parts.push(`<polygon points="0,${-hh} ${hw},${hh} ${-hw},${hh}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                } else if (obj.shapeType === 'line' || obj.shapeType === 'arrow') {
                    const y1 = obj.flipY ? hh : -hh;
                    const y2 = obj.flipY ? -hh : hh;
                    parts.push(`<line x1="${-hw}" y1="${y1}" x2="${hw}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                } else if ((obj.shapeType === 'polygon' || obj.shapeType === 'trajectory') && obj.points) {
                    const ptsAttr = obj.points.map(p => `${((p.rx - 0.5) * b.w).toFixed(1)},${((p.ry - 0.5) * b.h).toFixed(1)}`).join(' ');
                    if (obj.shapeType === 'polygon') {
                        parts.push(`<polygon points="${ptsAttr}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                    } else {
                        parts.push(`<polyline points="${ptsAttr}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash}/>`);
                    }
                }
            } else if (obj.type === 'text') {
                const fs = obj.fontSize || 14;
                const fw = obj.fontBold !== false ? 'bold' : 'normal';
                const fi = obj.fontItalic ? 'italic' : 'normal';
                const lh = fs * (obj.lineHeight || 1.25);
                const lines = String(obj.text || '').split('\n');
                const startY = -(lines.length * lh) / 2 + fs * 0.85;
                lines.forEach((line, i) => {
                    parts.push(`<text x="0" y="${startY + i * lh}" text-anchor="middle" font-family="sans-serif" font-size="${fs}" font-weight="${fw}" font-style="${fi}" fill="${_escXml(obj.color || '#111827')}">${_escXml(line)}</text>`);
                });
            }
            parts.push(`</g>`);
        });

        // Desenho livre
        (CQ.freehand || []).forEach(s => {
            if (!s.points || s.points.length < 2) return;
            const pts = s.points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            parts.push(`<polyline points="${pts}" fill="none" stroke="${_escXml(s.color || '#1e293b')}" stroke-width="${s.width || 2}" stroke-linecap="round" stroke-linejoin="round"/>`);
        });

        // Medições
        if (global.cqIsLayerVisible('layer_medicoes')) {
            (CQ.lines || []).forEach(l => {
                const clr = l.color || '#c62828';
                const mx = (l.x1 + l.x2) / 2;
                const my = (l.y1 + l.y2) / 2;
                let angDeg = Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180 / Math.PI;
                if (angDeg > 90 || angDeg < -90) angDeg += 180;
                if (l.keepTextHorizontal) angDeg = 0;
                if (l.textRot) angDeg += l.textRot;
                parts.push(`<g>`);
                parts.push(`<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${clr}" stroke-width="${l.lineWidth || 2}"/>`);
                if (l.label) {
                    parts.push(`<text x="0" y="-4" transform="translate(${mx},${my}) rotate(${angDeg})" text-anchor="middle" font-family="sans-serif" font-size="${l.fontSize || 12}" font-weight="bold" fill="${clr}">${_escXml(l.label)}</text>`);
                }
                parts.push(`</g>`);
            });
        }

        // Vestígios
        if (global.cqIsLayerVisible('layer_vestigios')) {
            (CQ.vestiges || []).forEach(v => {
                parts.push(`<g>`);
                parts.push(`<circle cx="${v.x}" cy="${v.y}" r="14" fill="#ffffff" fill-opacity="0.85" stroke="#c62828" stroke-width="2"/>`);
                parts.push(`<text x="${v.x}" y="${v.y + 4}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#8e0000">${v.number}</text>`);
                parts.push(`</g>`);
            });
        }

        parts.push(`</svg>`);
        return parts.join('\n');
    }

    function cqExportSVG(opts = {}) {
        const svgStr = _buildSVGDocument(opts);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        _downloadBlob(blob, `${_baseFileName()}.svg`);
        global.showToast('📐 SVG vetorial exportado!', 'success');
        return svgStr;
    }

    global.cqRenderExportCanvas = _renderExportCanvas;
    global.cqExportPNG = cqExportPNG;
    global.cqExportJPG = cqExportJPG;
    global.cqExportPDF = cqExportPDF;
    global.cqExportSVG = cqExportSVG;
    global._cqBuildSVGDocument = _buildSVGDocument;

})(window);
