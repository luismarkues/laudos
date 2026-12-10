// ============================================================
// COLORS.JS — Sistema de Cores, Preservação Tonal e Formatação
// ============================================================

(function (global) {
    'use strict';

    function _rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return { h, s, l };
    }

    function _hslToRgb(h, s, l) {
        let r, g, b;
        if (s === 0) {
            r = g = b = l;
        } else {
            const hue2rgb = (p, q, t) => {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1 / 6) return p + (q - p) * 6 * t;
                if (t < 1 / 2) return q;
                if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
                return p;
            };
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
        }
        return {
            r: Math.round(r * 255),
            g: Math.round(g * 255),
            b: Math.round(b * 255)
        };
    }

    function _hexToRgb(hex) {
        if (!hex) return null;
        hex = String(hex).trim().replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        if (hex.length !== 6) return null;
        const num = parseInt(hex, 16);
        if (isNaN(num)) return null;
        return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }

    function _rgbToHex(r, g, b) {
        const to2 = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${to2(r)}${to2(g)}${to2(b)}`;
    }

    function _pixelPreservandoVariacao(r, g, b, alvoRgb, veicRgb) {
        const hslPixel = _rgbToHsl(r, g, b);
        const hslAlvo  = _rgbToHsl(alvoRgb.r, alvoRgb.g, alvoRgb.b);
        const hslVeic  = _rgbToHsl(veicRgb.r, veicRgb.g, veicRgb.b);
        const deltaL = hslPixel.l - hslAlvo.l;
        const novaL = Math.max(0, Math.min(1, hslVeic.l + deltaL));
        const deltaS = hslPixel.s - hslAlvo.s;
        const novaS  = Math.max(0, Math.min(1, hslVeic.s + deltaS * 0.5));
        return _hslToRgb(hslVeic.h, novaS, novaL);
    }

    global.cqDefinirCorSubstituivel = function (hex) {
        if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
            global.CQ_COR_SUBSTITUIVEL = hex.trim().toLowerCase();
        } else {
            global.CQ_COR_SUBSTITUIVEL = '#ffffff';
        }
        if (global.CQ) {
            if (!CQ.croquiConfig) CQ.croquiConfig = {};
            CQ.croquiConfig.corAlvoCroqui = global.CQ_COR_SUBSTITUIVEL;
        }
        if (global.state) {
            if (!state.croquiConfig) state.croquiConfig = {};
            state.croquiConfig.corAlvoCroqui = global.CQ_COR_SUBSTITUIVEL;
        }
    };

    /**
     * Substitui, em uma string SVG, a cor-alvo (ou cor-base anterior do objeto)
     * pela nova cor preservando variações tonais e detalhes internos (vidros, rodas, contorno).
     */
    function cqSubstituirCorAlvoEmSVG(svgString, novaCor, corAlvo) {
        if (!svgString || !novaCor || novaCor === 'none') return svgString;

        const alvoHex = (corAlvo || global.CQ_COR_SUBSTITUIVEL || '#ffffff').toLowerCase();
        const alvoRgb = _hexToRgb(alvoHex);
        const veicRgb = _hexToRgb(novaCor);
        if (!alvoRgb || !veicRgb) return svgString;

        const reCor = /\b(fill|stroke)\s*=\s*"(#[0-9a-fA-F]{3,6})"/g;

        return svgString.replace(reCor, (match, atributo, hex) => {
            let hexLimpo = hex.replace('#', '');
            if (hexLimpo.length === 3) {
                hexLimpo = hexLimpo.split('').map(c => c + c).join('');
            }
            const rgbOriginal = _hexToRgb(hexLimpo);
            if (!rgbOriginal) return match;

            const dist = Math.sqrt(
                (rgbOriginal.r - alvoRgb.r) ** 2 +
                (rgbOriginal.g - alvoRgb.g) ** 2 +
                (rgbOriginal.b - alvoRgb.b) ** 2
            );
            const LIMIAR = 60;
            if (dist > LIMIAR) return match;

            const novo = _pixelPreservandoVariacao(
                rgbOriginal.r, rgbOriginal.g, rgbOriginal.b,
                alvoRgb, veicRgb
            );
            return `${atributo}="${_rgbToHex(novo.r, novo.g, novo.b)}"`;
        });
    }

    /**
     * Substitui o atributo data-primary="true" ou o preenchimento base no SVG original
     * (preservando detalhes internos ao recolorir várias vezes um mesmo SVG!).
     */
    function cqRecolorirSVGObjeto(obj, novaCor, novoContorno) {
        if (!obj || obj.type !== 'svg') return false;
        // Sempre parte do svgOriginal se existir para não degradar detalhes em múltiplas trocas
        let baseSvg = obj.svgOriginal || obj.svgContent;
        if (!baseSvg) return false;
        if (!obj.svgOriginal) obj.svgOriginal = obj.svgContent;

        let atualizado = baseSvg;

        if (novaCor) {
            if (novaCor === 'none') {
                atualizado = atualizado.replace(/data-primary="true"\s+fill="[^"]*"/gi, 'data-primary="true" fill="none"')
                                       .replace(/fill="[^"]*"(\s+data-primary="true")/gi, 'fill="none"$1');
            } else {
                const corBase = obj.svgBaseColor || global.CQ_COR_SUBSTITUIVEL || '#ffffff';
                if (/data-primary="true"/i.test(atualizado)) {
                    atualizado = atualizado.replace(/(data-primary="true"[^>]*\bfill=")([^"]*)(")/gi, `$1${novaCor}$3`);
                    atualizado = atualizado.replace(/(\bfill=")([^"]*)("[^>]*data-primary="true")/gi, `$1${novaCor}$3`);
                }
                atualizado = cqSubstituirCorAlvoEmSVG(atualizado, novaCor, corBase);
            }
            obj.fillColor = novaCor;
            obj.color = novaCor;
        }

        if (novoContorno) {
            atualizado = atualizado.replace(/(data-stroke="true"[^>]*\bstroke=")([^"]*)(")/gi, `$1${novoContorno}$3`);
            atualizado = atualizado.replace(/(\bstroke=")([^"]*)("[^>]*data-stroke="true")/gi, `$1${novoContorno}$3`);
            obj.strokeColor = novoContorno;
        }

        obj.svgContent = atualizado;
        const svgBlob = new Blob([atualizado], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onload = function () {
            obj.img = img;
            URL.revokeObjectURL(url);
            if (typeof global.cqRender === 'function') global.cqRender();
        };
        img.src = url;
        return true;
    }

    function cqRecolorirImagemPreta(obj, cor) {
        if (!obj || !obj.img) return false;
        const img = obj.img;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return false;

        const alvoRgb = _hexToRgb(global.CQ_COR_SUBSTITUIVEL) || { r: 255, g: 255, b: 255 };
        const veicRgb = _hexToRgb(cor);
        if (!veicRgb) return false;

        const alvoHsl = _rgbToHsl(alvoRgb.r, alvoRgb.g, alvoRgb.b);

        function ehMesmaCorDoAlvo(r, g, b) {
            const hsl = _rgbToHsl(r, g, b);
            let dH = Math.abs(hsl.h - alvoHsl.h);
            if (dH > 0.5) dH = 1 - dH;
            const dS = Math.abs(hsl.s - alvoHsl.s);
            const dL = Math.abs(hsl.l - alvoHsl.l);
            return (dH <= 0.05 && dS <= 0.20 && dL <= 0.15);
        }

        try {
            const off = document.createElement('canvas');
            off.width = w;
            off.height = h;
            const octx = off.getContext('2d');
            octx.drawImage(img, 0, 0, w, h);

            let imageData;
            try {
                imageData = octx.getImageData(0, 0, w, h);
            } catch (errCors) {
                return false;
            }

            const data = imageData.data;
            let alterou = false;

            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 0) continue;
                const r = data[i], g = data[i + 1], b = data[i + 2];
                if (!ehMesmaCorDoAlvo(r, g, b)) continue;
                const novo = _pixelPreservandoVariacao(r, g, b, alvoRgb, veicRgb);
                data[i] = novo.r;
                data[i + 1] = novo.g;
                data[i + 2] = novo.b;
                alterou = true;
            }

            if (!alterou) return false;
            octx.putImageData(imageData, 0, 0);

            const novaImg = new Image();
            novaImg.onload = function () {
                obj.img = novaImg;
                obj.src = novaImg.src;
                if (typeof global.cqRender === 'function') global.cqRender();
            };
            novaImg.src = off.toDataURL('image/png');
            return true;
        } catch (e) {
            return false;
        }
    }

    function ajustarTonalidade(cor, fator = 0.30) {
        if (!cor || cor === 'none') return '#8e0000';
        cor = String(cor).trim();
        if (cor === '#000000' || cor === 'black') return '#000000';

        const rgb = _hexToRgb(cor);
        if (!rgb) return cor;

        const hsl = _rgbToHsl(rgb.r, rgb.g, rgb.b);
        const s = Math.min(1, hsl.s * (1 + fator));
        const l = Math.max(0.12, hsl.l * (1 - fator));
        const out = _hslToRgb(hsl.h, s, l);
        return _rgbToHex(out.r, out.g, out.b);
    }

    /**
     * Aplica propriedade de cor/estilo a um ou mais objetos selecionados.
     */
    function cqApplyStyleToSelected(patch) {
        const indices = global.cqGetSelectedIndices ? global.cqGetSelectedIndices() : [];
        if (indices.length === 0) return false;

        if (typeof global.cqPushHistory === 'function') {
            global.cqPushHistory('alteração de estilo');
        }

        indices.forEach(idx => {
            const obj = CQ.objects[idx];
            if (!obj || obj.locked) return;
            _applyPatchToObject(obj, patch);
        });

        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        if (typeof global.cqRender === 'function') global.cqRender();
        return true;
    }

    function _applyPatchToObject(obj, patch) {
        if (patch.opacity !== undefined) {
            obj.opacity = Math.max(0.05, Math.min(1, Number(patch.opacity)));
        }
        if (patch.strokeWidth !== undefined) {
            obj.strokeWidth = Math.max(0, Number(patch.strokeWidth));
        }
        if (patch.lineDash !== undefined) {
            obj.lineDash = patch.lineDash;
        }
        if (patch.noFill !== undefined) {
            obj.noFill = !!patch.noFill;
            if (obj.noFill) {
                obj.fillColor = 'none';
            } else if (!obj.fillColor || obj.fillColor === 'none') {
                obj.fillColor = patch.fillColor || CQ.style.fillColor || '#3b82f6';
            }
        }
        if (patch.fillColor !== undefined) {
            obj.fillColor = patch.fillColor;
            obj.noFill = (patch.fillColor === 'none');
            if (obj.type === 'text') {
                obj.color = patch.fillColor === 'none' ? '#000000' : patch.fillColor;
            } else if (obj.type === 'svg') {
                cqRecolorirSVGObjeto(obj, patch.fillColor, undefined);
            } else if ((obj.type === 'img' || obj.type === 'image') && patch.fillColor !== 'none') {
                cqRecolorirImagemPreta(obj, patch.fillColor);
                obj.color = patch.fillColor;
            }
        }
        if (patch.strokeColor !== undefined) {
            obj.strokeColor = patch.strokeColor;
            if (obj.type === 'svg') {
                cqRecolorirSVGObjeto(obj, undefined, patch.strokeColor);
            }
        }
        if (patch.color !== undefined) {
            obj.color = patch.color;
            if (obj.type === 'text') {
                obj.color = patch.color;
            } else if (obj.type === 'svg') {
                cqRecolorirSVGObjeto(obj, patch.color, undefined);
            } else if (obj.type === 'shape') {
                obj.fillColor = patch.color;
            }
        }
    }

    // Copiar Formatação (Format Painter)
    function cqCopyFormatting() {
        const idx = CQ.selected;
        if (idx < 0 || !CQ.objects[idx]) {
            global.showToast('Selecione um objeto para copiar a formatação.', 'warning');
            return;
        }
        const o = CQ.objects[idx];
        CQ.copiedStyle = {
            fillColor: o.fillColor || o.color || '#3b82f6',
            noFill: !!o.noFill,
            strokeColor: o.strokeColor || '#1e293b',
            strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
            opacity: o.opacity !== undefined ? o.opacity : 1,
            lineDash: o.lineDash || 'solid',
            fontSize: o.fontSize,
            fontBold: o.fontBold,
            fontItalic: o.fontItalic,
            fontUnderline: o.fontUnderline,
            textAlign: o.textAlign,
            color: o.color
        };
        global.showToast('🖌️ Formatação copiada! Selecione outro objeto e clique em Colar Formatação.', 'success');
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
    }

    function cqPasteFormatting() {
        if (!CQ.copiedStyle) {
            global.showToast('Nenhuma formatação copiada ainda.', 'warning');
            return;
        }
        const indices = global.cqGetSelectedIndices ? global.cqGetSelectedIndices() : [];
        if (indices.length === 0) {
            global.showToast('Selecione o(s) objeto(s) de destino.', 'warning');
            return;
        }
        global.cqPushHistory('colar formatação');
        indices.forEach(idx => {
            const obj = CQ.objects[idx];
            if (!obj || obj.locked) return;
            _applyPatchToObject(obj, CQ.copiedStyle);
            if (obj.type === 'text') {
                if (CQ.copiedStyle.fontSize) obj.fontSize = CQ.copiedStyle.fontSize;
                if (CQ.copiedStyle.fontBold !== undefined) obj.fontBold = CQ.copiedStyle.fontBold;
                if (CQ.copiedStyle.fontItalic !== undefined) obj.fontItalic = CQ.copiedStyle.fontItalic;
                if (CQ.copiedStyle.fontUnderline !== undefined) obj.fontUnderline = CQ.copiedStyle.fontUnderline;
                if (CQ.copiedStyle.textAlign) obj.textAlign = CQ.copiedStyle.textAlign;
                if (CQ.copiedStyle.color) obj.color = CQ.copiedStyle.color;
            }
        });
        if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
        if (typeof global.cqRender === 'function') global.cqRender();
        global.showToast('🎨 Formatação aplicada!', 'success');
    }

    global._rgbToHsl = _rgbToHsl;
    global._hslToRgb = _hslToRgb;
    global._hexToRgb = _hexToRgb;
    global._rgbToHex = _rgbToHex;
    global.cqHexParaRgb = _hexToRgb;
    global.cqSubstituirCorAlvoEmSVG = cqSubstituirCorAlvoEmSVG;
    global.cqRecolorirSVGObjeto = cqRecolorirSVGObjeto;
    global.cqRecolorirImagemPreta = cqRecolorirImagemPreta;
    global.ajustarTonalidade = ajustarTonalidade;
    global.cqApplyStyleToSelected = cqApplyStyleToSelected;
    global.cqCopyFormatting = cqCopyFormatting;
    global.cqPasteFormatting = cqPasteFormatting;

})(window);
