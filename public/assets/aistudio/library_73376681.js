// ============================================================
// LIBRARY.JS — Biblioteca Completa de Elementos Gráficos (A–F)
// + Modelos de Rosa dos Ventos (Item 11)
// ============================================================

(function (global) {
    'use strict';

    // Biblioteca técnica nativa em SVG com dimensões reais proporcionais (em metros)
    const LIBRARY_ITEMS = [
        // ──────────────── A. ELEMENTOS VIÁRIOS ────────────────
        {
            id: 'via_simples', cat: 'viarios', sub: 'Vias', nome: 'Rua / Pista Simples',
            layerId: 'layer_vias', widthM: 12, heightM: 7,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140">
              <rect data-primary="true" x="0" y="0" width="240" height="140" fill="#525866"/>
              <line x1="0" y1="4" x2="240" y2="4" stroke="#ffffff" stroke-width="2.5"/>
              <line x1="0" y1="136" x2="240" y2="136" stroke="#ffffff" stroke-width="2.5"/>
              <line x1="0" y1="70" x2="240" y2="70" stroke="#facc15" stroke-width="3" stroke-dasharray="18,14"/>
            </svg>`
        },
        {
            id: 'via_dupla', cat: 'viarios', sub: 'Vias', nome: 'Avenida Pista Dupla',
            layerId: 'layer_vias', widthM: 14, heightM: 12,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 220">
              <rect data-primary="true" x="0" y="0" width="280" height="94" fill="#525866"/>
              <rect x="0" y="94" width="280" height="32" fill="#86efac" stroke="#334155" stroke-width="2"/>
              <rect data-primary="true" x="0" y="126" width="280" height="94" fill="#525866"/>
              <line x1="0" y1="47" x2="280" y2="47" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="16,14"/>
              <line x1="0" y1="173" x2="280" y2="173" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="16,14"/>
              <line x1="0" y1="3" x2="280" y2="3" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="217" x2="280" y2="217" stroke="#ffffff" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'via_faixa', cat: 'viarios', sub: 'Vias', nome: 'Faixa de Rolamento',
            layerId: 'layer_vias', widthM: 10, heightM: 3.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 70">
              <rect data-primary="true" x="0" y="0" width="200" height="70" fill="#5b6270"/>
              <line x1="0" y1="2" x2="200" y2="2" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="68" x2="200" y2="68" stroke="#ffffff" stroke-width="2" stroke-dasharray="14,12"/>
            </svg>`
        },
        {
            id: 'via_acostamento', cat: 'viarios', sub: 'Vias', nome: 'Acostamento',
            layerId: 'layer_vias', widthM: 10, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50">
              <rect data-primary="true" x="0" y="0" width="200" height="50" fill="#78716c"/>
              <line x1="0" y1="3" x2="200" y2="3" stroke="#ffffff" stroke-width="3"/>
              <line x1="0" y1="48" x2="200" y2="48" stroke="#44403c" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'via_canteiro', cat: 'viarios', sub: 'Vias', nome: 'Canteiro Central',
            layerId: 'layer_vias', widthM: 10, heightM: 2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40">
              <rect data-primary="true" x="2" y="2" width="196" height="36" rx="16" fill="#bbf7d0" stroke="#475569" stroke-width="3"/>
              <rect x="14" y="10" width="172" height="20" rx="8" fill="#86efac" stroke="#16a34a" stroke-width="1"/>
            </svg>`
        },
        {
            id: 'via_ilha', cat: 'viarios', sub: 'Vias', nome: 'Ilha de Canalização',
            layerId: 'layer_vias', widthM: 4.5, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70">
              <path data-primary="true" d="M10,60 Q60,5 110,60 Z" fill="#e2e8f0" stroke="#334155" stroke-width="3"/>
              <line x1="35" y1="56" x2="55" y2="32" stroke="#facc15" stroke-width="3"/>
              <line x1="60" y1="56" x2="72" y2="40" stroke="#facc15" stroke-width="3"/>
              <line x1="82" y1="56" x2="90" y2="47" stroke="#facc15" stroke-width="3"/>
            </svg>`
        },
        {
            id: 'via_rotatoria', cat: 'viarios', sub: 'Interseções', nome: 'Rotatória',
            layerId: 'layer_vias', widthM: 16, heightM: 16,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
              <rect x="85" y="0" width="70" height="240" fill="#525866"/>
              <rect x="0" y="85" width="240" height="70" fill="#525866"/>
              <circle data-primary="true" cx="120" cy="120" r="82" fill="#525866" stroke="#ffffff" stroke-width="2.5"/>
              <circle cx="120" cy="120" r="56" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="12,10"/>
              <circle cx="120" cy="120" r="34" fill="#86efac" stroke="#334155" stroke-width="3"/>
            </svg>`
        },
        {
            id: 'via_cruzamento', cat: 'viarios', sub: 'Interseções', nome: 'Cruzamento (+)',
            layerId: 'layer_vias', widthM: 14, heightM: 14,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220">
              <path data-primary="true" d="M70,0 H150 V70 H220 V150 H150 V220 H70 V150 H0 V70 H70 Z" fill="#525866"/>
              <line x1="110" y1="0" x2="110" y2="62" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="110" y1="158" x2="110" y2="220" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="0" y1="110" x2="62" y2="110" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="158" y1="110" x2="220" y2="110" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="70" y1="0" x2="70" y2="70" stroke="#ffffff" stroke-width="2"/>
              <line x1="150" y1="0" x2="150" y2="70" stroke="#ffffff" stroke-width="2"/>
              <line x1="70" y1="150" x2="70" y2="220" stroke="#ffffff" stroke-width="2"/>
              <line x1="150" y1="150" x2="150" y2="220" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="70" x2="70" y2="70" stroke="#ffffff" stroke-width="2"/>
              <line x1="150" y1="70" x2="220" y2="70" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="150" x2="70" y2="150" stroke="#ffffff" stroke-width="2"/>
              <line x1="150" y1="150" x2="220" y2="150" stroke="#ffffff" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'via_intersecao_t', cat: 'viarios', sub: 'Interseções', nome: 'Interseção em T',
            layerId: 'layer_vias', widthM: 14, heightM: 11,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180">
              <path data-primary="true" d="M0,0 H220 V80 H150 V180 H70 V80 H0 Z" fill="#525866"/>
              <line x1="0" y1="40" x2="220" y2="40" stroke="#facc15" stroke-width="2.5" stroke-dasharray="12,10"/>
              <line x1="110" y1="88" x2="110" y2="180" stroke="#facc15" stroke-width="2.5" stroke-dasharray="12,10"/>
              <line x1="70" y1="80" x2="150" y2="80" stroke="#ffffff" stroke-width="3"/>
            </svg>`
        },
        {
            id: 'via_intersecao_y', cat: 'viarios', sub: 'Interseções', nome: 'Interseção em Y',
            layerId: 'layer_vias', widthM: 14, heightM: 13,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200">
              <path data-primary="true" d="M15,25 L65,0 L110,75 L155,0 L205,25 L145,120 L145,200 L75,200 L75,120 Z" fill="#525866" stroke="#ffffff" stroke-width="2"/>
              <line x1="110" y1="120" x2="110" y2="200" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="40" y1="12" x2="110" y2="120" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
              <line x1="180" y1="12" x2="110" y2="120" stroke="#facc15" stroke-width="2.5" stroke-dasharray="10,8"/>
            </svg>`
        },
        {
            id: 'via_curva', cat: 'viarios', sub: 'Vias', nome: 'Curva 90°',
            layerId: 'layer_vias', widthM: 12, heightM: 12,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
              <path data-primary="true" d="M0,180 A180,180 0 0,1 180,0 L180,80 A100,100 0 0,0 80,180 Z" fill="#525866" stroke="#ffffff" stroke-width="2.5"/>
              <path d="M40,180 A140,140 0 0,1 180,40" fill="none" stroke="#facc15" stroke-width="2.5" stroke-dasharray="12,10"/>
            </svg>`
        },
        {
            id: 'via_retorno', cat: 'viarios', sub: 'Interseções', nome: 'Retorno Viário',
            layerId: 'layer_vias', widthM: 12, heightM: 8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140">
              <rect x="0" y="0" width="220" height="48" fill="#525866"/>
              <rect x="0" y="92" width="220" height="48" fill="#525866"/>
              <path data-primary="true" d="M80,48 H140 A22,22 0 0,1 140,92 H80 A22,22 0 0,1 80,48 Z" fill="#525866" stroke="#ffffff" stroke-width="2"/>
              <rect x="82" y="58" width="56" height="24" rx="12" fill="#86efac" stroke="#334155" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'via_entrada_saida', cat: 'viarios', sub: 'Acessos', nome: 'Entrada / Saída de Via',
            layerId: 'layer_vias', widthM: 10, heightM: 7,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140">
              <rect data-primary="true" x="0" y="55" width="200" height="85" fill="#525866"/>
              <path d="M55,55 Q85,55 100,0 H155 Q145,55 180,55 Z" fill="#525866" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="98" x2="200" y2="98" stroke="#facc15" stroke-width="2.5" stroke-dasharray="12,10"/>
            </svg>`
        },
        {
            id: 'via_lombada', cat: 'viarios', sub: 'Dispositivos', nome: 'Lombada / Ondulação',
            layerId: 'layer_vias', widthM: 7, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 50">
              <rect data-primary="true" x="2" y="2" width="176" height="46" rx="4" fill="#facc15" stroke="#1e293b" stroke-width="2"/>
              <polygon points="20,48 40,2 60,2 40,48" fill="#1e293b"/>
              <polygon points="75,48 95,2 115,2 95,48" fill="#1e293b"/>
              <polygon points="130,48 150,2 170,2 150,48" fill="#1e293b"/>
            </svg>`
        },
        {
            id: 'via_ciclovia', cat: 'viarios', sub: 'Vias', nome: 'Ciclovia / Ciclofaixa',
            layerId: 'layer_vias', widthM: 10, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 44">
              <rect data-primary="true" x="0" y="0" width="200" height="44" fill="#dc2626"/>
              <line x1="0" y1="2" x2="200" y2="2" stroke="#ffffff" stroke-width="2"/>
              <line x1="0" y1="42" x2="200" y2="42" stroke="#ffffff" stroke-width="2"/>
              <circle cx="88" cy="22" r="7" fill="none" stroke="#ffffff" stroke-width="2"/>
              <circle cx="114" cy="22" r="7" fill="none" stroke="#ffffff" stroke-width="2"/>
              <polyline points="88,22 99,14 109,22 99,22 88,22" fill="none" stroke="#ffffff" stroke-width="2"/>
            </svg>`
        },

        // ──────────────── B. ELEMENTOS URBANOS ────────────────
        {
            id: 'urb_calcada', cat: 'urbanos', sub: 'Passeios', nome: 'Calçada / Passeio Público',
            layerId: 'layer_urbanos', widthM: 10, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50">
              <rect data-primary="true" x="0" y="0" width="200" height="50" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
              <line x1="40" y1="0" x2="40" y2="50" stroke="#94a3b8" stroke-width="1"/>
              <line x1="80" y1="0" x2="80" y2="50" stroke="#94a3b8" stroke-width="1"/>
              <line x1="120" y1="0" x2="120" y2="50" stroke="#94a3b8" stroke-width="1"/>
              <line x1="160" y1="0" x2="160" y2="50" stroke="#94a3b8" stroke-width="1"/>
            </svg>`
        },
        {
            id: 'urb_meiofio', cat: 'urbanos', sub: 'Drenagem', nome: 'Meio-fio e Sarjeta',
            layerId: 'layer_urbanos', widthM: 10, heightM: 0.7,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 24">
              <rect data-primary="true" x="0" y="0" width="200" height="10" fill="#94a3b8" stroke="#334155" stroke-width="1.5"/>
              <rect x="0" y="10" width="200" height="14" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
            </svg>`
        },
        {
            id: 'urb_faixa_pedestres', cat: 'urbanos', sub: 'Travessia', nome: 'Faixa de Pedestres',
            layerId: 'layer_urbanos', widthM: 3.5, heightM: 7,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 160">
              <rect x="8" y="6"  width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
              <rect x="8" y="32" width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
              <rect x="8" y="58" width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
              <rect x="8" y="84" width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
              <rect x="8" y="110" width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
              <rect x="8" y="136" width="64" height="14" fill="#ffffff" stroke="#334155" stroke-width="1"/>
            </svg>`
        },
        {
            id: 'urb_praca', cat: 'urbanos', sub: 'Áreas Verdes', nome: 'Praça / Área Verde',
            layerId: 'layer_urbanos', widthM: 10, heightM: 8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
              <rect data-primary="true" x="4" y="4" width="172" height="132" rx="14" fill="#bbf7d0" stroke="#15803d" stroke-width="2.5"/>
              <circle cx="90" cy="70" r="24" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
              <circle cx="36" cy="36" r="14" fill="#22c55e" stroke="#14532d" stroke-width="1.5"/>
              <circle cx="144" cy="104" r="14" fill="#22c55e" stroke="#14532d" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'urb_muro', cat: 'urbanos', sub: 'Divisas', nome: 'Muro',
            layerId: 'layer_urbanos', widthM: 8, heightM: 0.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 16">
              <rect data-primary="true" x="0" y="2" width="200" height="12" fill="#78350f" stroke="#1e293b" stroke-width="2"/>
              <line x1="25" y1="2" x2="25" y2="14" stroke="#f59e0b" stroke-width="1.5"/>
              <line x1="75" y1="2" x2="75" y2="14" stroke="#f59e0b" stroke-width="1.5"/>
              <line x1="125" y1="2" x2="125" y2="14" stroke="#f59e0b" stroke-width="1.5"/>
              <line x1="175" y1="2" x2="175" y2="14" stroke="#f59e0b" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'urb_cerca', cat: 'urbanos', sub: 'Divisas', nome: 'Cerca / Alambrado',
            layerId: 'layer_urbanos', widthM: 8, heightM: 0.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 18">
              <line x1="0" y1="9" x2="200" y2="9" stroke="#334155" stroke-width="2" stroke-dasharray="6,4"/>
              <circle cx="10" cy="9" r="4" fill="#475569"/>
              <circle cx="55" cy="9" r="4" fill="#475569"/>
              <circle cx="100" cy="9" r="4" fill="#475569"/>
              <circle cx="145" cy="9" r="4" fill="#475569"/>
              <circle cx="190" cy="9" r="4" fill="#475569"/>
            </svg>`
        },
        {
            id: 'urb_portao', cat: 'urbanos', sub: 'Divisas', nome: 'Portão',
            layerId: 'layer_urbanos', widthM: 4, heightM: 0.6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 28">
              <rect x="4" y="4" width="12" height="20" fill="#475569"/>
              <rect x="124" y="4" width="12" height="20" fill="#475569"/>
              <line x1="16" y1="14" x2="124" y2="14" stroke="#1e293b" stroke-width="4"/>
              <line x1="16" y1="8" x2="124" y2="8" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="16" y1="20" x2="124" y2="20" stroke="#94a3b8" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'urb_residencia', cat: 'urbanos', sub: 'Edificações', nome: 'Residência',
            layerId: 'layer_urbanos', widthM: 8, heightM: 6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
              <rect data-primary="true" x="4" y="4" width="152" height="112" fill="#fed7aa" stroke="#431407" stroke-width="3"/>
              <line x1="4" y1="60" x2="156" y2="60" stroke="#9a3412" stroke-width="2.5"/>
              <line x1="4" y1="4" x2="40" y2="60" stroke="#9a3412" stroke-width="2"/>
              <line x1="4" y1="116" x2="40" y2="60" stroke="#9a3412" stroke-width="2"/>
              <line x1="156" y1="4" x2="120" y2="60" stroke="#9a3412" stroke-width="2"/>
              <line x1="156" y1="116" x2="120" y2="60" stroke="#9a3412" stroke-width="2"/>
              <text x="80" y="106" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#431407">RESIDÊNCIA</text>
            </svg>`
        },
        {
            id: 'urb_comercio', cat: 'urbanos', sub: 'Edificações', nome: 'Edificação Comercial',
            layerId: 'layer_urbanos', widthM: 10, heightM: 7,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120">
              <rect data-primary="true" x="4" y="4" width="172" height="112" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>
              <rect x="14" y="14" width="152" height="92" fill="none" stroke="#64748b" stroke-width="1.5" stroke-dasharray="6,4"/>
              <text x="90" y="65" text-anchor="middle" font-family="Arial" font-size="15" font-weight="bold" fill="#0f172a">COMÉRCIO</text>
            </svg>`
        },
        {
            id: 'urb_poste', cat: 'urbanos', sub: 'Mobiliário', nome: 'Poste de Iluminação',
            layerId: 'layer_urbanos', widthM: 0.9, heightM: 0.9,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
              <circle data-primary="true" cx="30" cy="30" r="14" fill="#fde047" stroke="#1e293b" stroke-width="3"/>
              <line x1="16" y1="16" x2="44" y2="44" stroke="#1e293b" stroke-width="2.5"/>
              <line x1="44" y1="16" x2="16" y2="44" stroke="#1e293b" stroke-width="2.5"/>
            </svg>`
        },
        {
            id: 'urb_arvore', cat: 'urbanos', sub: 'Vegetação', nome: 'Árvore',
            layerId: 'layer_urbanos', widthM: 3, heightM: 3,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
              <circle data-primary="true" cx="40" cy="40" r="32" fill="#22c55e" stroke="#14532d" stroke-width="2.5"/>
              <circle cx="32" cy="32" r="14" fill="#4ade80" opacity="0.65"/>
              <circle cx="40" cy="40" r="5" fill="#78350f"/>
            </svg>`
        },
        {
            id: 'urb_jardim', cat: 'urbanos', sub: 'Vegetação', nome: 'Jardim / Canteiro',
            layerId: 'layer_urbanos', widthM: 4, heightM: 2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60">
              <rect data-primary="true" x="3" y="3" width="114" height="54" rx="10" fill="#86efac" stroke="#166534" stroke-width="2"/>
              <circle cx="28" cy="30" r="10" fill="#22c55e"/>
              <circle cx="60" cy="24" r="11" fill="#16a34a"/>
              <circle cx="92" cy="34" r="10" fill="#22c55e"/>
            </svg>`
        },
        {
            id: 'urb_ponto_onibus', cat: 'urbanos', sub: 'Transporte', nome: 'Ponto de Ônibus / Abrigo',
            layerId: 'layer_urbanos', widthM: 3.5, heightM: 1.6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 56">
              <rect data-primary="true" x="4" y="6" width="112" height="44" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="3"/>
              <rect x="14" y="16" width="92" height="14" fill="#0284c7" opacity="0.35"/>
              <text x="60" y="42" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#0c4a6e">ÔNIBUS</text>
            </svg>`
        },
        {
            id: 'urb_bueiro', cat: 'urbanos', sub: 'Drenagem', nome: 'Bueiro / Boca de Lobo',
            layerId: 'layer_urbanos', widthM: 1.2, heightM: 0.8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 54">
              <rect data-primary="true" x="4" y="4" width="72" height="46" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/>
              <line x1="16" y1="8" x2="16" y2="46" stroke="#1e293b" stroke-width="3"/>
              <line x1="32" y1="8" x2="32" y2="46" stroke="#1e293b" stroke-width="3"/>
              <line x1="48" y1="8" x2="48" y2="46" stroke="#1e293b" stroke-width="3"/>
              <line x1="64" y1="8" x2="64" y2="46" stroke="#1e293b" stroke-width="3"/>
            </svg>`
        },
        {
            id: 'urb_caixa_inspecao', cat: 'urbanos', sub: 'Drenagem', nome: 'Caixa de Inspeção (PV)',
            layerId: 'layer_urbanos', widthM: 1.0, heightM: 1.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
              <circle data-primary="true" cx="30" cy="30" r="24" fill="#64748b" stroke="#0f172a" stroke-width="3"/>
              <circle cx="30" cy="30" r="16" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="4,3"/>
              <text x="30" y="34" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#ffffff">PV</text>
            </svg>`
        },

        // ──────────────── C. SINALIZAÇÃO DE TRÂNSITO ────────────────
        {
            id: 'sin_pare', cat: 'sinalizacao', sub: 'Regulamentação', nome: 'Placa PARE (R-1)',
            layerId: 'layer_sinal', widthM: 1.4, heightM: 1.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <polygon data-primary="true" points="30,6 70,6 94,30 94,70 70,94 30,94 6,70 6,30" fill="#dc2626" stroke="#ffffff" stroke-width="4"/>
              <text x="50" y="58" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#ffffff">PARE</text>
            </svg>`
        },
        {
            id: 'sin_preferencia', cat: 'sinalizacao', sub: 'Regulamentação', nome: 'Dê a Preferência (R-2)',
            layerId: 'layer_sinal', widthM: 1.4, heightM: 1.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <polygon points="8,14 92,14 50,88" fill="#ffffff" stroke="#dc2626" stroke-width="10"/>
            </svg>`
        },
        {
            id: 'sin_vel60', cat: 'sinalizacao', sub: 'Regulamentação', nome: 'Velocidade Máx. (R-19)',
            layerId: 'layer_sinal', widthM: 1.4, heightM: 1.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="#ffffff" stroke="#dc2626" stroke-width="10"/>
              <text x="50" y="52" text-anchor="middle" font-family="Arial" font-size="28" font-weight="bold" fill="#111827">60</text>
              <text x="50" y="70" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#111827">km/h</text>
            </svg>`
        },
        {
            id: 'sin_proibido_est', cat: 'sinalizacao', sub: 'Regulamentação', nome: 'Proibido Estacionar (R-6a)',
            layerId: 'layer_sinal', widthM: 1.4, heightM: 1.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="#ffffff" stroke="#dc2626" stroke-width="10"/>
              <text x="50" y="64" text-anchor="middle" font-family="Arial" font-size="44" font-weight="bold" fill="#111827">E</text>
              <line x1="22" y1="22" x2="78" y2="78" stroke="#dc2626" stroke-width="9"/>
            </svg>`
        },
        {
            id: 'sin_advertencia', cat: 'sinalizacao', sub: 'Advertência', nome: 'Placa Advertência (Cruzamento)',
            layerId: 'layer_sinal', widthM: 1.4, heightM: 1.4,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <polygon data-primary="true" points="50,6 94,50 50,94 6,50" fill="#facc15" stroke="#111827" stroke-width="4"/>
              <line x1="50" y1="28" x2="50" y2="72" stroke="#111827" stroke-width="8"/>
              <line x1="28" y1="50" x2="72" y2="50" stroke="#111827" stroke-width="8"/>
            </svg>`
        },
        {
            id: 'sin_indicacao', cat: 'sinalizacao', sub: 'Indicação', nome: 'Placa de Indicação',
            layerId: 'layer_sinal', widthM: 2.2, heightM: 1.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 76">
              <rect data-primary="true" x="4" y="4" width="132" height="68" rx="6" fill="#15803d" stroke="#ffffff" stroke-width="4"/>
              <text x="70" y="34" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#ffffff">CENTRO</text>
              <path d="M50,52 H88 L80,44 M88,52 L80,60" fill="none" stroke="#ffffff" stroke-width="3.5"/>
            </svg>`
        },
        {
            id: 'sin_semaforo', cat: 'sinalizacao', sub: 'Vertical', nome: 'Semáforo',
            layerId: 'layer_sinal', widthM: 0.9, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 120">
              <rect x="6" y="4" width="38" height="112" rx="10" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
              <circle cx="25" cy="26" r="12" fill="#ef4444"/>
              <circle cx="25" cy="60" r="12" fill="#facc15"/>
              <circle cx="25" cy="94" r="12" fill="#22c55e"/>
            </svg>`
        },
        {
            id: 'sin_linha_continua', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Linha Contínua Dupla',
            layerId: 'layer_sinal', widthM: 10, heightM: 0.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 18">
              <line x1="0" y1="5" x2="200" y2="5" stroke="#facc15" stroke-width="4"/>
              <line x1="0" y1="13" x2="200" y2="13" stroke="#facc15" stroke-width="4"/>
            </svg>`
        },
        {
            id: 'sin_linha_tracejada', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Linha Tracejada',
            layerId: 'layer_sinal', widthM: 10, heightM: 0.3,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 14">
              <line x1="0" y1="7" x2="200" y2="7" stroke="#facc15" stroke-width="5" stroke-dasharray="18,14"/>
            </svg>`
        },
        {
            id: 'sin_seta_reta', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Seta Direcional (Siga)',
            layerId: 'layer_sinal', widthM: 3.5, heightM: 1.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 50">
              <polygon data-primary="true" points="10,20 96,20 96,8 134,25 96,42 96,30 10,30" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'sin_seta_curva', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Seta Direcional (Conversão)',
            layerId: 'layer_sinal', widthM: 3.0, heightM: 2.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90">
              <path data-primary="true" d="M22,82 V38 Q22,20 42,20 H84 V8 L112,26 L84,44 V32 H44 Q34,32 34,42 V82 Z" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'sin_zebrado', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Marca de Canalização (Zebrado)',
            layerId: 'layer_sinal', widthM: 5, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 70">
              <rect x="2" y="2" width="156" height="66" fill="none" stroke="#facc15" stroke-width="3"/>
              <line x1="16" y1="66" x2="46" y2="4" stroke="#facc15" stroke-width="6"/>
              <line x1="46" y1="66" x2="76" y2="4" stroke="#facc15" stroke-width="6"/>
              <line x1="76" y1="66" x2="106" y2="4" stroke="#facc15" stroke-width="6"/>
              <line x1="106" y1="66" x2="136" y2="4" stroke="#facc15" stroke-width="6"/>
            </svg>`
        },
        {
            id: 'sin_estacionamento', cat: 'sinalizacao', sub: 'Horizontal', nome: 'Vaga de Estacionamento',
            layerId: 'layer_sinal', widthM: 5, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70">
              <polyline points="10,4 136,4 136,66 10,66" fill="none" stroke="#ffffff" stroke-width="4"/>
              <rect x="46" y="16" width="38" height="38" rx="4" fill="#2563eb"/>
              <text x="65" y="44" text-anchor="middle" font-family="Arial" font-size="24" font-weight="bold" fill="#ffffff">E</text>
            </svg>`
        },

        // ──────────────── D. VEÍCULOS (VISTA SUPERIOR / TOP VIEW) ────────────────
        // Corpo principal usa fill="#ffffff" para que a troca de cor preserve vidros, faróis, retrovisores e rodas!
        {
            id: 'veh_automovel', cat: 'veiculos', sub: 'Leves', nome: 'Automóvel (Sedan)',
            tipoVeiculo: 'Automóvel', layerId: 'layer_veiculos', widthM: 4.5, heightM: 1.9,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 100">
              <rect x="34" y="6" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="154" y="6" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="34" y="86" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="154" y="86" width="28" height="8" rx="3" fill="#1e293b"/>
              <path data-primary="true" d="M18,14 H196 Q212,16 214,32 V68 Q212,84 196,86 H18 Q8,82 8,66 V34 Q8,18 18,14 Z" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <polygon points="132,20 158,24 158,76 132,80" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
              <polygon points="44,24 62,22 62,78 44,76" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
              <rect x="66" y="24" width="62" height="52" rx="4" fill="none" stroke="#475569" stroke-width="1.5"/>
              <polygon points="68,18 126,18 122,22 72,22" fill="#475569"/>
              <polygon points="68,82 126,82 122,78 72,78" fill="#475569"/>
              <rect x="148" y="8" width="8" height="7" rx="2" fill="#cbd5e1" stroke="#111827" stroke-width="1"/>
              <rect x="148" y="85" width="8" height="7" rx="2" fill="#cbd5e1" stroke="#111827" stroke-width="1"/>
              <rect x="206" y="20" width="6" height="14" rx="2" fill="#fef08a"/>
              <rect x="206" y="66" width="6" height="14" rx="2" fill="#fef08a"/>
              <rect x="8" y="20" width="5" height="14" rx="1" fill="#ef4444"/>
              <rect x="8" y="66" width="5" height="14" rx="1" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_hatch', cat: 'veiculos', sub: 'Leves', nome: 'Automóvel (Hatch)',
            tipoVeiculo: 'Automóvel', layerId: 'layer_veiculos', widthM: 4.0, heightM: 1.8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
              <rect x="30" y="6" width="26" height="8" rx="3" fill="#1e293b"/>
              <rect x="140" y="6" width="26" height="8" rx="3" fill="#1e293b"/>
              <rect x="30" y="86" width="26" height="8" rx="3" fill="#1e293b"/>
              <rect x="140" y="86" width="26" height="8" rx="3" fill="#1e293b"/>
              <path data-primary="true" d="M16,14 H178 Q194,18 194,34 V66 Q194,82 178,86 H16 Q10,80 10,64 V36 Q10,20 16,14 Z" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <polygon points="122,20 148,24 148,76 122,80" fill="#334155"/>
              <polygon points="24,23 42,22 42,78 24,77" fill="#334155"/>
              <rect x="46" y="24" width="72" height="52" rx="4" fill="none" stroke="#475569" stroke-width="1.5"/>
              <rect x="187" y="20" width="5" height="12" rx="2" fill="#fef08a"/>
              <rect x="187" y="68" width="5" height="12" rx="2" fill="#fef08a"/>
              <rect x="10" y="20" width="5" height="12" rx="1" fill="#ef4444"/>
              <rect x="10" y="68" width="5" height="12" rx="1" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_moto', cat: 'veiculos', sub: 'Duas Rodas', nome: 'Motocicleta',
            tipoVeiculo: 'Motocicleta', layerId: 'layer_veiculos', widthM: 2.1, heightM: 0.85,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60">
              <rect x="8" y="23" width="30" height="14" rx="5" fill="#1e293b"/>
              <rect x="102" y="24" width="30" height="12" rx="5" fill="#1e293b"/>
              <line x1="94" y1="6" x2="98" y2="54" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
              <path data-primary="true" d="M24,22 H92 Q108,24 108,30 Q108,36 92,38 H24 Z" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>
              <ellipse cx="48" cy="30" rx="18" ry="8" fill="#334155"/>
              <circle cx="114" cy="30" r="4" fill="#fef08a" stroke="#111827" stroke-width="1"/>
              <rect x="14" y="26" width="5" height="8" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_caminhonete', cat: 'veiculos', sub: 'Utilitários', nome: 'Caminhonete / Pickup',
            tipoVeiculo: 'Caminhonete', layerId: 'layer_veiculos', widthM: 5.3, heightM: 2.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 104">
              <rect x="34" y="6" width="30" height="8" rx="3" fill="#1e293b"/>
              <rect x="180" y="6" width="30" height="8" rx="3" fill="#1e293b"/>
              <rect x="34" y="90" width="30" height="8" rx="3" fill="#1e293b"/>
              <rect x="180" y="90" width="30" height="8" rx="3" fill="#1e293b"/>
              <path data-primary="true" d="M10,14 H230 Q242,18 242,32 V72 Q242,86 230,90 H10 Z" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <rect x="16" y="20" width="76" height="64" rx="2" fill="#475569" stroke="#1e293b" stroke-width="1.5"/>
              <polygon points="156,20 182,24 182,80 156,84" fill="#334155"/>
              <rect x="100" y="24" width="52" height="56" rx="3" fill="none" stroke="#475569" stroke-width="1.5"/>
              <rect x="235" y="20" width="6" height="14" fill="#fef08a"/>
              <rect x="235" y="70" width="6" height="14" fill="#fef08a"/>
              <rect x="10" y="20" width="5" height="12" fill="#ef4444"/>
              <rect x="10" y="72" width="5" height="12" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_caminhao', cat: 'veiculos', sub: 'Pesados', nome: 'Caminhão',
            tipoVeiculo: 'Caminhão', layerId: 'layer_veiculos', widthM: 8.5, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 110">
              <rect x="36" y="6" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="78" y="6" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="242" y="6" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="36" y="96" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="78" y="96" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="242" y="96" width="34" height="8" rx="2" fill="#1e293b"/>
              <rect x="10" y="14" width="218" height="82" rx="3" fill="#e2e8f0" stroke="#111827" stroke-width="3"/>
              <line x1="65" y1="14" x2="65" y2="96" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="120" y1="14" x2="120" y2="96" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="175" y1="14" x2="175" y2="96" stroke="#94a3b8" stroke-width="1.5"/>
              <path data-primary="true" d="M232,16 H300 Q312,20 312,34 V76 Q312,90 300,94 H232 Z" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <polygon points="274,22 296,26 296,84 274,88" fill="#334155"/>
              <rect x="305" y="22" width="6" height="14" fill="#fef08a"/>
              <rect x="305" y="74" width="6" height="14" fill="#fef08a"/>
              <rect x="10" y="20" width="5" height="14" fill="#ef4444"/>
              <rect x="10" y="76" width="5" height="14" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_onibus', cat: 'veiculos', sub: 'Pesados', nome: 'Ônibus',
            tipoVeiculo: 'Ônibus', layerId: 'layer_veiculos', widthM: 12, heightM: 2.6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 104">
              <rect x="64" y="5" width="36" height="7" rx="2" fill="#1e293b"/>
              <rect x="280" y="5" width="36" height="7" rx="2" fill="#1e293b"/>
              <rect x="64" y="92" width="36" height="7" rx="2" fill="#1e293b"/>
              <rect x="280" y="92" width="36" height="7" rx="2" fill="#1e293b"/>
              <rect data-primary="true" x="10" y="12" width="360" height="80" rx="10" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <rect x="344" y="18" width="16" height="68" rx="3" fill="#334155"/>
              <rect x="16" y="20" width="10" height="64" rx="2" fill="#334155"/>
              <rect x="85" y="34" width="40" height="36" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
              <rect x="215" y="34" width="40" height="36" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
              <rect x="364" y="20" width="5" height="12" fill="#fef08a"/>
              <rect x="364" y="72" width="5" height="12" fill="#fef08a"/>
              <rect x="10" y="20" width="5" height="12" fill="#ef4444"/>
              <rect x="10" y="72" width="5" height="12" fill="#ef4444"/>
            </svg>`
        },
        {
            id: 'veh_bicicleta', cat: 'veiculos', sub: 'Duas Rodas', nome: 'Bicicleta',
            tipoVeiculo: 'Bicicleta', layerId: 'layer_veiculos', widthM: 1.75, heightM: 0.65,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48">
              <rect x="8" y="21" width="28" height="6" rx="3" fill="#1e293b"/>
              <rect x="84" y="21" width="28" height="6" rx="3" fill="#1e293b"/>
              <line x1="82" y1="6" x2="86" y2="42" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
              <line data-primary="true" x1="22" y1="24" x2="94" y2="24" stroke="#ffffff" stroke-width="5"/>
              <line x1="22" y1="24" x2="94" y2="24" stroke="#111827" stroke-width="2"/>
              <ellipse cx="44" cy="24" rx="8" ry="5" fill="#111827"/>
            </svg>`
        },
        {
            id: 'veh_utilitario', cat: 'veiculos', sub: 'Utilitários', nome: 'Veículo Utilitário / Van',
            tipoVeiculo: 'Utilitário', layerId: 'layer_veiculos', widthM: 5.0, heightM: 2.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 102">
              <rect x="34" y="6" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="172" y="6" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="34" y="88" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect x="172" y="88" width="28" height="8" rx="3" fill="#1e293b"/>
              <rect data-primary="true" x="10" y="14" width="220" height="74" rx="10" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <polygon points="180,20 206,24 206,78 180,82" fill="#334155"/>
              <line x1="164" y1="16" x2="164" y2="86" stroke="#64748b" stroke-width="1.5"/>
              <rect x="224" y="20" width="5" height="12" fill="#fef08a"/>
              <rect x="224" y="70" width="5" height="12" fill="#fef08a"/>
            </svg>`
        },
        {
            id: 'veh_reboque', cat: 'veiculos', sub: 'Pesados', nome: 'Reboque / Carretinha',
            tipoVeiculo: 'Reboque', layerId: 'layer_veiculos', widthM: 3.5, heightM: 1.8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 90">
              <rect x="64" y="6" width="28" height="7" rx="2" fill="#1e293b"/>
              <rect x="64" y="77" width="28" height="7" rx="2" fill="#1e293b"/>
              <polygon points="140,34 176,45 140,56" fill="none" stroke="#1e293b" stroke-width="3"/>
              <rect data-primary="true" x="10" y="14" width="132" height="62" rx="3" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <line x1="20" y1="22" x2="132" y2="22" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="20" y1="68" x2="132" y2="68" stroke="#94a3b8" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'veh_semirreboque', cat: 'veiculos', sub: 'Pesados', nome: 'Semirreboque',
            tipoVeiculo: 'Semirreboque', layerId: 'layer_veiculos', widthM: 13.5, heightM: 2.6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 104">
              <rect x="30" y="5" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect x="68" y="5" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect x="106" y="5" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect x="30" y="92" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect x="68" y="92" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect x="106" y="92" width="32" height="7" rx="2" fill="#1e293b"/>
              <rect data-primary="true" x="10" y="12" width="376" height="80" rx="4" fill="#ffffff" stroke="#111827" stroke-width="3"/>
              <line x1="85" y1="12" x2="85" y2="92" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="160" y1="12" x2="160" y2="92" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="235" y1="12" x2="235" y2="92" stroke="#94a3b8" stroke-width="1.5"/>
              <line x1="310" y1="12" x2="310" y2="92" stroke="#94a3b8" stroke-width="1.5"/>
              <circle cx="356" cy="52" r="7" fill="#334155"/>
            </svg>`
        },

        // ──────────────── E. ELEMENTOS PERICIAIS ────────────────
        {
            id: 'per_frenagem', cat: 'periciais', sub: 'Marcas de Pneu', nome: 'Marca de Frenagem',
            layerId: 'layer_vestigios', widthM: 8, heightM: 1.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 44">
              <line x1="6" y1="10" x2="214" y2="10" stroke="#111827" stroke-width="6" stroke-linecap="round"/>
              <line x1="6" y1="34" x2="214" y2="34" stroke="#111827" stroke-width="6" stroke-linecap="round"/>
            </svg>`
        },
        {
            id: 'per_derrapagem', cat: 'periciais', sub: 'Marcas de Pneu', nome: 'Marca de Derrapagem',
            layerId: 'layer_vestigios', widthM: 7, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 70">
              <path d="M8,54 Q90,48 192,14" fill="none" stroke="#111827" stroke-width="5" stroke-dasharray="14,5"/>
              <path d="M8,64 Q96,58 192,28" fill="none" stroke="#111827" stroke-width="5" stroke-dasharray="14,5"/>
            </svg>`
        },
        {
            id: 'per_arrastamento', cat: 'periciais', sub: 'Marcas no Solo', nome: 'Marca de Arrastamento',
            layerId: 'layer_vestigios', widthM: 5, heightM: 1.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 34">
              <path d="M6,12 L174,10 M12,20 L166,22 M18,27 L160,26" fill="none" stroke="#475569" stroke-width="2.5" stroke-dasharray="8,3,3,3"/>
            </svg>`
        },
        {
            id: 'per_friccao', cat: 'periciais', sub: 'Marcas no Solo', nome: 'Marca de Fricção / Sulco',
            layerId: 'layer_vestigios', widthM: 4, heightM: 0.9,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 30">
              <polyline points="6,15 34,9 66,21 98,11 130,19 154,14" fill="none" stroke="#334155" stroke-width="3.5"/>
            </svg>`
        },
        {
            id: 'per_vidros', cat: 'periciais', sub: 'Fragmentos', nome: 'Fragmentos de Vidro',
            layerId: 'layer_vestigios', widthM: 2.2, heightM: 2.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90">
              <polygon points="18,22 30,14 28,30" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
              <polygon points="48,16 64,22 52,34" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
              <polygon points="32,44 48,40 42,58" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
              <polygon points="64,46 78,56 60,64" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
              <polygon points="16,58 30,68 20,78" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
              <polygon points="46,68 58,76 44,82" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'per_plasticos', cat: 'periciais', sub: 'Fragmentos', nome: 'Fragmentos Plásticos',
            layerId: 'layer_vestigios', widthM: 2.0, heightM: 2.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90">
              <polygon points="14,24 34,16 30,34" fill="#fb923c" stroke="#9a3412" stroke-width="1.5"/>
              <polygon points="52,20 72,26 58,40" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5"/>
              <polygon points="28,54 46,48 40,68" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
              <polygon points="60,58 76,66 64,78" fill="#fb923c" stroke="#9a3412" stroke-width="1.5"/>
            </svg>`
        },
        {
            id: 'per_fluido', cat: 'periciais', sub: 'Manchas', nome: 'Mancha de Fluido / Óleo',
            layerId: 'layer_vestigios', widthM: 2.0, heightM: 1.6,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80">
              <path data-primary="true" d="M24,20 Q46,6 68,20 Q88,30 82,50 Q76,72 50,70 Q24,74 16,54 Q8,34 24,20 Z" fill="#7f1d1d" opacity="0.82" stroke="#450a0a" stroke-width="2"/>
            </svg>`
        },
        {
            id: 'per_impacto', cat: 'periciais', sub: 'Eventos', nome: 'Ponto de Impacto (PI)',
            layerId: 'layer_vestigios', widthM: 1.8, heightM: 1.8,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90">
              <polygon data-primary="true" points="45,4 55,28 82,16 66,40 88,52 62,58 72,84 48,66 30,86 32,60 6,54 28,38 14,16 38,28" fill="#ef4444" stroke="#7f1d1d" stroke-width="2"/>
              <text x="45" y="51" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#ffffff">PI</text>
            </svg>`
        },
        {
            id: 'per_pos_final', cat: 'periciais', sub: 'Eventos', nome: 'Posição Final (PF)',
            layerId: 'layer_vestigios', widthM: 4.5, heightM: 2.0,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 74">
              <rect x="6" y="6" width="148" height="62" rx="6" fill="none" stroke="#dc2626" stroke-width="3" stroke-dasharray="8,5"/>
              <text x="80" y="44" text-anchor="middle" font-family="Arial" font-size="18" font-weight="bold" fill="#dc2626">POS. FINAL</text>
            </svg>`
        },
        {
            id: 'per_referencia', cat: 'periciais', sub: 'Referência', nome: 'Ponto de Referência (PR)',
            layerId: 'layer_vestigios', widthM: 1.2, heightM: 1.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 70">
              <circle cx="35" cy="35" r="24" fill="#ffffff" stroke="#1d4ed8" stroke-width="3.5"/>
              <line x1="35" y1="4" x2="35" y2="66" stroke="#1d4ed8" stroke-width="2"/>
              <line x1="4" y1="35" x2="66" y2="35" stroke="#1d4ed8" stroke-width="2"/>
              <circle cx="35" cy="35" r="10" fill="#1d4ed8"/>
              <text x="35" y="39" text-anchor="middle" font-family="Arial" font-size="10" font-weight="bold" fill="#ffffff">PR</text>
            </svg>`
        },
        {
            id: 'per_seta_desloc', cat: 'periciais', sub: 'Trajetória', nome: 'Seta de Deslocamento',
            layerId: 'layer_vestigios', widthM: 5, heightM: 1.2,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 44">
              <line x1="8" y1="22" x2="148" y2="22" stroke="#dc2626" stroke-width="5"/>
              <polygon points="142,8 174,22 142,36" fill="#dc2626"/>
            </svg>`
        },
        {
            id: 'per_trajetoria', cat: 'periciais', sub: 'Trajetória', nome: 'Trajetória de Veículo',
            layerId: 'layer_vestigios', widthM: 7, heightM: 2.5,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80">
              <path d="M10,64 Q95,12 174,34" fill="none" stroke="#2563eb" stroke-width="4" stroke-dasharray="10,7"/>
              <polygon points="164,20 192,38 158,46" fill="#2563eb"/>
            </svg>`
        },
        {
            id: 'per_vitima', cat: 'periciais', sub: 'Vítima', nome: 'Vítima / Pedestre (Top View)',
            layerId: 'layer_vestigios', widthM: 1.75, heightM: 0.75,
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 56">
              <circle cx="20" cy="28" r="10" fill="#fde68a" stroke="#1e293b" stroke-width="2"/>
              <rect data-primary="true" x="32" y="16" width="38" height="24" rx="8" fill="#ef4444" stroke="#1e293b" stroke-width="2"/>
              <line x1="36" y1="16" x2="54" y2="6" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
              <line x1="36" y1="40" x2="54" y2="50" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
              <line x1="70" y1="21" x2="108" y2="16" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>
              <line x1="70" y1="35" x2="108" y2="40" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>
            </svg>`
        }
    ];

    // Modelos de Rosa dos Ventos (Item 11)
    const COMPASS_MODELS = {
        classica: {
            nome: 'Clássica (4 Pontas)',
            svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="62" fill="none" stroke="#222222" stroke-width="2"/>
              <circle cx="100" cy="100" r="52" fill="none" stroke="#222222" stroke-width="1"/>
              <polygon points="100,100 66,66 80,100 66,134 100,100 134,134 120,100 134,66" fill="#bdbdbd" stroke="#222222" stroke-width="1"/>
              <polygon data-primary="true" points="100,24 111,89 100,100 89,89" fill="#c62828" stroke="#222222" stroke-width="1.5"/>
              <polygon points="100,176 111,111 100,100 89,111" fill="#424242" stroke="#222222" stroke-width="1.5"/>
              <polygon points="176,100 111,111 100,100 111,89" fill="#424242" stroke="#222222" stroke-width="1.5"/>
              <polygon points="24,100 89,89 100,100 89,111" fill="#424242" stroke="#222222" stroke-width="1.5"/>
              <circle cx="100" cy="100" r="5" fill="#212121" stroke="#212121"/>
              <text x="100" y="17" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#c62828">N</text>
              <text x="100" y="196" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#212121">S</text>
              <text x="188" y="107" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#212121">L</text>
              <text x="12" y="107" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#212121">O</text>
            </svg>`
        },
        tecnica: {
            nome: 'Técnica (8 Pontos Cardeais/Colaterais)',
            svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
              <circle cx="110" cy="110" r="68" fill="none" stroke="#1e293b" stroke-width="2"/>
              <polygon points="110,110 74,74 96,110" fill="#94a3b8" stroke="#1e293b" stroke-width="1"/>
              <polygon points="110,110 146,74 110,96" fill="#94a3b8" stroke="#1e293b" stroke-width="1"/>
              <polygon points="110,110 146,146 124,110" fill="#94a3b8" stroke="#1e293b" stroke-width="1"/>
              <polygon points="110,110 74,146 110,124" fill="#94a3b8" stroke="#1e293b" stroke-width="1"/>
              <polygon data-primary="true" points="110,32 122,98 110,110 98,98" fill="#1d4ed8" stroke="#0f172a" stroke-width="1.5"/>
              <polygon points="110,188 122,122 110,110 98,122" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
              <polygon points="188,110 122,122 110,110 122,98" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
              <polygon points="32,110 98,98 110,110 98,122" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
              <text x="110" y="22" text-anchor="middle" font-family="Arial" font-size="20" font-weight="bold" fill="#1d4ed8">N</text>
              <text x="110" y="210" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#1e293b">S</text>
              <text x="204" y="116" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#1e293b">L</text>
              <text x="16" y="116" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#1e293b">O</text>
              <text x="165" y="64" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#475569">NE</text>
              <text x="165" y="166" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#475569">SE</text>
              <text x="55" y="166" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#475569">SO</text>
              <text x="55" y="64" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#475569">NO</text>
            </svg>`
        },
        setaNorte: {
            nome: 'Seta Norte Minimalista',
            svg: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="180" viewBox="0 0 120 180">
              <circle cx="60" cy="95" r="46" fill="none" stroke="#1e293b" stroke-width="2.5"/>
              <polygon data-primary="true" points="60,26 86,118 60,100 34,118" fill="#111827" stroke="#111827" stroke-width="2"/>
              <text x="60" y="20" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#111827">N</text>
            </svg>`
        },
        topografica: {
            nome: 'Topográfica Criminalística',
            svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
              <line x1="90" y1="28" x2="90" y2="152" stroke="#1e293b" stroke-width="2"/>
              <line x1="28" y1="90" x2="152" y2="90" stroke="#1e293b" stroke-width="2"/>
              <circle cx="90" cy="90" r="38" fill="none" stroke="#1e293b" stroke-width="1.5"/>
              <polygon data-primary="true" points="90,26 102,70 90,62 78,70" fill="#dc2626"/>
              <text x="90" y="20" text-anchor="middle" font-family="Arial" font-size="18" font-weight="bold" fill="#dc2626">N</text>
              <text x="90" y="170" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#1e293b">S</text>
              <text x="164" y="95" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#1e293b">L</text>
              <text x="16" y="95" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#1e293b">O</text>
            </svg>`
        }
    };

    const CUSTOM_KEY = 'croqui_custom_library_v1';

    function getCustomLibrary() {
        try {
            const raw = localStorage.getItem(CUSTOM_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (e) {
            return [];
        }
    }

    function saveCustomLibrary(arr) {
        try {
            localStorage.setItem(CUSTOM_KEY, JSON.stringify(arr || []));
        } catch (e) {
            console.warn('Erro ao salvar biblioteca personalizada:', e);
        }
    }

    /**
     * Insere um elemento da biblioteca no centro da área visível do canvas
     * com dimensões proporcionais à escala real configurada.
     */
    function cqInsertLibraryItem(itemId) {
        let item = LIBRARY_ITEMS.find(x => x.id === itemId);
        let isCustom = false;
        if (!item) {
            item = getCustomLibrary().find(x => x.id === itemId);
            isCustom = !!item;
        }
        if (!item) {
            global.showToast('Elemento não encontrado.', 'error');
            return;
        }

        if (typeof global.cqPushHistory === 'function') global.cqPushHistory(`inserir ${item.nome}`);
        if (typeof global.cqDesativarMedirAoInserir === 'function') global.cqDesativarMedirAoInserir();
        if (typeof global.cqDesativarModosAtivos === 'function') global.cqDesativarModosAtivos();

        const cssW = CQ.canvas ? (CQ.canvas.width / CQ.dpr) : CQ.sheet.width;
        const cssH = CQ.canvas ? (CQ.canvas.height / CQ.dpr) : CQ.sheet.height;
        const cx = (cssW / 2 - CQ.panX) / CQ.zoom;
        const cy = (cssH / 2 - CQ.panY) / CQ.zoom;

        const wPx = item.widthM ? Math.max(20, global.metersToPx(item.widthM)) : 90;
        const hPx = item.heightM ? Math.max(12, global.metersToPx(item.heightM)) : 90;

        // Se for SVG vetorial
        if (item.svg || (item.imagem && item.imagem.trim().startsWith('<svg'))) {
            const rawSvg = item.svg || item.imagem;
            const svgBlob = new Blob([rawSvg], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                const obj = {
                    type: 'svg',
                    img,
                    svgContent: rawSvg,
                    svgOriginal: rawSvg,
                    svgBaseColor: item.cat === 'veiculos' ? '#ffffff' : undefined,
                    name: item.nome,
                    category: item.cat,
                    layerId: item.layerId || CQ.activeLayerId || 'layer_veiculos',
                    x: cx - wPx / 2,
                    y: cy - hPx / 2,
                    w: wPx,
                    h: hPx,
                    rot: 0,
                    scaleX: 1,
                    scaleY: 1,
                    opacity: 1,
                    locked: false,
                    tipoVeiculoCroqui: item.tipoVeiculo || undefined
                };

                // Numeração automática de veículos (Item 16)
                if (item.cat === 'veiculos') {
                    obj.vehicleLabel = `V${CQ.vehicleCounter++}`;
                }

                CQ.objects.push(obj);
                CQ.selected = CQ.objects.length - 1;
                CQ.selectedIds = [CQ.selected];
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                if (typeof global.cqRender === 'function') global.cqRender();
                global.showToast(`✅ ${item.nome} inserido (${item.widthM || '?'}m × ${item.heightM || '?'}m)`, 'success');
            };
            img.src = url;
            return;
        }

        // Imagem raster personalizada (PNG/JPG/dataURL)
        if (item.imagem) {
            const img = new Image();
            img.onload = () => {
                const ratio = Math.min(wPx / img.naturalWidth, hPx / img.naturalHeight, 1);
                const w = Math.max(24, Math.round(img.naturalWidth * ratio));
                const h = Math.max(24, Math.round(img.naturalHeight * ratio));
                const obj = {
                    type: 'img',
                    img,
                    src: item.imagem,
                    name: item.nome,
                    category: item.cat || 'personalizada',
                    layerId: item.layerId || CQ.activeLayerId || 'layer_veiculos',
                    x: cx - w / 2,
                    y: cy - h / 2,
                    w, h,
                    rot: 0,
                    scaleX: 1,
                    scaleY: 1,
                    opacity: 1,
                    locked: false
                };
                CQ.objects.push(obj);
                CQ.selected = CQ.objects.length - 1;
                CQ.selectedIds = [CQ.selected];
                if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
                if (typeof global.cqRender === 'function') global.cqRender();
                global.showToast(`✅ ${item.nome} inserido!`, 'success');
            };
            img.src = item.imagem;
        }
    }

    function cqInsertCompass(modelKey) {
        const key = modelKey && COMPASS_MODELS[modelKey] ? modelKey : 'classica';
        const m = COMPASS_MODELS[key];
        if (typeof global.cqPushHistory === 'function') global.cqPushHistory('inserir rosa dos ventos');

        const svgBlob = new Blob([m.svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            const size = 86;
            const cssW = CQ.canvas ? (CQ.canvas.width / CQ.dpr) : CQ.sheet.width;
            const cssH = CQ.canvas ? (CQ.canvas.height / CQ.dpr) : CQ.sheet.height;
            const cx = (cssW / 2 - CQ.panX) / CQ.zoom;
            const cy = (cssH / 2 - CQ.panY) / CQ.zoom;
            CQ.objects.push({
                type: 'svg',
                img,
                svgContent: m.svg,
                svgOriginal: m.svg,
                name: `Rosa dos Ventos (${m.nome})`,
                isRosaVentos: true,
                compassModel: key,
                layerId: 'layer_textos',
                x: cx - size / 2,
                y: cy - size / 2,
                w: size,
                h: size,
                rot: 0,
                scaleX: 1,
                scaleY: 1,
                opacity: 1,
                locked: false
            });
            CQ.selected = CQ.objects.length - 1;
            CQ.selectedIds = [CQ.selected];
            if (typeof global.cqSyncUIFromState === 'function') global.cqSyncUIFromState();
            if (typeof global.cqRender === 'function') global.cqRender();
            global.showToast(`🧭 Rosa dos Ventos (${m.nome}) inserida!`, 'success');
        };
        img.src = url;
    }

    function cqAddCustomLibraryElement(nome, cat, imagemDataOrSvg, widthM, heightM) {
        const arr = getCustomLibrary();
        const entry = {
            id: `custom_${Date.now()}`,
            nome: nome || 'Elemento Personalizado',
            cat: cat || 'personalizada',
            sub: 'Personalizado',
            imagem: imagemDataOrSvg,
            widthM: Number(widthM) || 3,
            heightM: Number(heightM) || 3,
            layerId: cat === 'viarios' ? 'layer_vias'
                : cat === 'urbanos' ? 'layer_urbanos'
                : cat === 'sinalizacao' ? 'layer_sinal'
                : cat === 'periciais' ? 'layer_vestigios'
                : 'layer_veiculos'
        };
        arr.push(entry);
        saveCustomLibrary(arr);
        return entry;
    }

    function cqDeleteCustomLibraryElement(id) {
        const arr = getCustomLibrary().filter(x => x.id !== id);
        saveCustomLibrary(arr);
    }

    global.CQ_LIBRARY_ITEMS = LIBRARY_ITEMS;
    global.CQ_COMPASS_MODELS = COMPASS_MODELS;
    global.cqGetCustomLibrary = getCustomLibrary;
    global.cqInsertLibraryItem = cqInsertLibraryItem;
    global.cqInsertCompass = cqInsertCompass;
    global.cqAddCustomLibraryElement = cqAddCustomLibraryElement;
    global.cqDeleteCustomLibraryElement = cqDeleteCustomLibraryElement;

})(window);
