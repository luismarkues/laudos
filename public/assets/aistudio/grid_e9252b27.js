// ============================================================
// GRID.JS — Grade técnica equidistante, zoom-adaptativa e guias
// ============================================================

(function (global) {
    'use strict';

    /**
     * Renderiza a grade técnica dentro da folha branca do croqui.
     * As linhas principais representam `spacingMeters` e as secundárias `subdivisions`.
     * Adapta-se automaticamente conforme o nível de zoom para evitar poluição visual.
     */
    function cqRenderGrid(ctx, isExport) {
        const g = CQ.grid;
        if (!g || !g.visible) return;
        if (isExport && !g.includeOnExport) return;

        const W = CQ.sheet.width;
        const H = CQ.sheet.height;
        const majorPx = global.metersToPx(g.spacingMeters || 1);
        if (!majorPx || majorPx <= 0) return;

        const subdiv = Math.max(1, g.subdivisions || 4);
        const minorPx = majorPx / subdiv;

        // Adaptação automática ao zoom: se linhas ficarem muito apertadas na tela (<8px), omite secundárias;
        // se linhas principais ficarem muito próximas (<14px), multiplica o passo por 2 ou 5.
        let effectiveMajorPx = majorPx;
        while (effectiveMajorPx * CQ.zoom < 16) {
            effectiveMajorPx *= 2;
        }
        const showMinor = (minorPx * CQ.zoom) >= 9 && effectiveMajorPx === majorPx;

        const rgb = global._hexToRgb ? global._hexToRgb(g.color || '#94a3b8') : { r: 148, g: 163, b: 184 };
        const baseAlpha = Math.max(0.05, Math.min(1, g.opacity !== undefined ? g.opacity : 0.35));

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();

        // Linhas secundárias (mais discretas)
        if (showMinor) {
            ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(baseAlpha * 0.42).toFixed(3)})`;
            ctx.lineWidth = 0.8 / CQ.zoom;
            ctx.beginPath();
            for (let x = minorPx; x < W; x += minorPx) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, H);
            }
            for (let y = minorPx; y < H; y += minorPx) {
                ctx.moveTo(0, y);
                ctx.lineTo(W, y);
            }
            ctx.stroke();
        }

        // Linhas principais (maior destaque)
        ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${baseAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.25 / CQ.zoom;
        ctx.beginPath();
        for (let x = 0; x <= W; x += effectiveMajorPx) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
        }
        for (let y = 0; y <= H; y += effectiveMajorPx) {
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
        }
        ctx.stroke();

        // Régua discreta de escala na borda superior/esquerda quando não exportando
        if (!isExport && CQ.zoom >= 0.45) {
            ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.85, baseAlpha + 0.3).toFixed(3)})`;
            ctx.font = `${Math.max(8, 10 / CQ.zoom)}px sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            const stepMeters = global.pxToMeters(effectiveMajorPx);
            const labelStep = stepMeters >= 1 ? `${stepMeters.toFixed(0)}m` : `${(stepMeters * 100).toFixed(0)}cm`;
            for (let x = effectiveMajorPx; x < W - 20; x += effectiveMajorPx * 2) {
                const m = global.pxToMeters(x);
                ctx.fillText(CQ.scale.unit === 'cm' ? `${Math.round(m * 100)}cm` : `${m.toFixed(1)}m`, x + 2 / CQ.zoom, 2 / CQ.zoom);
            }
            ctx.fillText(`Grade: ${labelStep}`, 4 / CQ.zoom, 2 / CQ.zoom);
        }

        ctx.restore();
    }

    /**
     * Desenha linhas auxiliares de alinhamento dinâmico durante arraste.
     */
    function cqRenderSmartGuides(ctx) {
        if (!CQ.activeGuides || CQ.activeGuides.length === 0) return;
        ctx.save();
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 1.2 / CQ.zoom;
        ctx.setLineDash([5 / CQ.zoom, 4 / CQ.zoom]);
        CQ.activeGuides.forEach(g => {
            ctx.beginPath();
            if (g.axis === 'v') {
                ctx.moveTo(g.pos, -500);
                ctx.lineTo(g.pos, CQ.sheet.height + 500);
            } else {
                ctx.moveTo(-500, g.pos);
                ctx.lineTo(CQ.sheet.width + 500, g.pos);
            }
            ctx.stroke();
        });
        ctx.restore();
    }

    global.cqRenderGrid = cqRenderGrid;
    global.cqRenderSmartGuides = cqRenderSmartGuides;

})(window);
