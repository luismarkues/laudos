import type {
  CroquiAiGeneratedScene,
  CroquiLayer,
  CroquiObject,
  Dano,
  Demanda,
  PdfExtractionResult,
  Veiculo,
} from '../../types/forensic';
import {
  mapColorNameToHex,
  mapVeiculoTipoToSubtype,
  VEHICLE_TYPES,
} from './silhuetas';

export interface LibraryItemDef {
  subtype: string;
  name: string;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  lineStyle?: 'solid' | 'dashed';
  isVehicle?: boolean;
  isEvidence?: boolean;
  autoNumber?: boolean;
}

export interface LibraryCategoryDef {
  id: string;
  name: string;
  layer: string;
  items: LibraryItemDef[];
}

export const DEFAULT_LAYERS: CroquiLayer[] = [
  { id: 'bg', name: '1. Fundo & Satélite', visible: true, locked: false },
  { id: 'roads', name: '2. Vias & Pavimento', visible: true, locked: false },
  { id: 'urban', name: '3. Urbanismo & Edificações', visible: true, locked: false },
  { id: 'signs', name: '4. Sinalização Viária', visible: true, locked: false },
  { id: 'vehicles', name: '5. Veículos Envolvidos', visible: true, locked: false },
  { id: 'evidence', name: '6. Vestígios & Impactos', visible: true, locked: false },
  { id: 'dimensions', name: '7. Medições & Cotas', visible: true, locked: false },
  { id: 'texts', name: '8. Textos & Identificações', visible: true, locked: false },
];

export const PALETTE: string[] = [
  '#ffffff',
  '#e2e8f0',
  '#94a3b8',
  '#475569',
  '#1e293b',
  '#0f172a',
  '#ef4444',
  '#dc2626',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
];

export const LIBRARY_CATEGORIES: LibraryCategoryDef[] = [
  {
    id: 'roads',
    name: 'A. Elementos Viários',
    layer: 'roads',
    items: [
      { subtype: 'lane-line', name: 'Faixa Contínua', w: 0.15, h: 12.0, fill: '#ffffff', stroke: '#ffffff', lineStyle: 'solid' },
      { subtype: 'lane-line', name: 'Faixa Tracejada', w: 0.15, h: 12.0, fill: '#ffffff', stroke: '#ffffff', lineStyle: 'dashed' },
      { subtype: 'single-lane', name: 'Faixa de Rolamento', w: 3.5, h: 12.0, fill: '#525866', stroke: '#ffffff' },
      { subtype: 'road-single', name: 'Pista Simples (2 Faixas)', w: 7.0, h: 12.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'road-double', name: 'Pista Dupla c/ Canteiro', w: 15.0, h: 12.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'median', name: 'Canteiro Central', w: 2.0, h: 12.0, fill: '#86efac', stroke: '#475569' },
      { subtype: 'island', name: 'Ilha de Canalização', w: 4.5, h: 2.5, fill: '#e2e8f0', stroke: '#334155' },
      { subtype: 'cross-plus', name: 'Cruzamento em +', w: 16.0, h: 16.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'cross-t', name: 'Interseção em T', w: 16.0, h: 12.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'cross-y', name: 'Interseção em Y', w: 16.0, h: 14.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'roundabout', name: 'Rotatória', w: 18.0, h: 18.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'u-turn', name: 'Retorno Viário', w: 12.0, h: 8.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'ramp', name: 'Entrada / Saída de Via', w: 10.0, h: 7.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'road-curve', name: 'Curva 90°', w: 12.0, h: 12.0, fill: '#475569', stroke: '#ffffff' },
      { subtype: 'shoulder', name: 'Acostamento', w: 2.5, h: 12.0, fill: '#64748b', stroke: '#facc15' },
      { subtype: 'speed-bump', name: 'Lombada / Ondulação', w: 7.0, h: 1.5, fill: '#eab308', stroke: '#0f172a' },
      { subtype: 'bike-lane', name: 'Ciclovia', w: 2.2, h: 12.0, fill: '#b91c1c', stroke: '#ffffff' },
    ],
  },
  {
    id: 'urban',
    name: 'B. Elementos Urbanos',
    layer: 'urban',
    items: [
      { subtype: 'sidewalk', name: 'Calçada Reta', w: 2.5, h: 12.0, fill: '#cbd5e1', stroke: '#64748b' },
      { subtype: 'passeio', name: 'Passeio (pontas curvas)', w: 2.5, h: 12.0, fill: '#cbd5e1', stroke: '#64748b' },
      { subtype: 'curb', name: 'Meio-fio e Sarjeta', w: 0.7, h: 10.0, fill: '#94a3b8', stroke: '#334155' },
      { subtype: 'crosswalk', name: 'Faixa de Pedestres', w: 7.0, h: 3.0, fill: '#ffffff', stroke: '#1e293b' },
      { subtype: 'plaza', name: 'Praça / Área Verde', w: 10.0, h: 8.0, fill: '#bbf7d0', stroke: '#15803d' },
      { subtype: 'garden', name: 'Jardim / Canteiro', w: 5.0, h: 3.0, fill: '#86efac', stroke: '#166534' },
      { subtype: 'house', name: 'Residência / Edificação', w: 8.0, h: 10.0, fill: '#e2e8f0', stroke: '#334155' },
      { subtype: 'commercial', name: 'Edifício Comercial', w: 12.0, h: 8.0, fill: '#cbd5e1', stroke: '#1e293b' },
      { subtype: 'kiosk', name: 'Banca / Quiosque', w: 4.0, h: 3.0, fill: '#f59e0b', stroke: '#78350f' },
      { subtype: 'wall', name: 'Muro de Alvenaria', w: 8.0, h: 0.4, fill: '#78716c', stroke: '#1c1917' },
      { subtype: 'fence', name: 'Cerca / Alambrado', w: 8.0, h: 0.4, fill: '#475569', stroke: '#334155' },
      { subtype: 'gate', name: 'Portão de Acesso', w: 4.0, h: 0.6, fill: '#475569', stroke: '#1e293b' },
      { subtype: 'pole', name: 'Poste de Iluminação', w: 0.6, h: 0.6, fill: '#f59e0b', stroke: '#0f172a' },
      { subtype: 'tree', name: 'Árvore / Vegetação', w: 3.2, h: 3.2, fill: '#22c55e', stroke: '#14532d' },
      { subtype: 'bus-stop', name: 'Ponto de Ônibus', w: 4.0, h: 1.8, fill: '#38bdf8', stroke: '#0369a1' },
      { subtype: 'manhole', name: 'Bueiro / Caixa Inspeção', w: 0.9, h: 0.9, fill: '#475569', stroke: '#0f172a' },
    ],
  },
  {
    id: 'signs',
    name: 'C. Sinalização Viária',
    layer: 'signs',
    items: [
      { subtype: 'sign-stop', name: 'Placa PARE (R-1)', w: 1.2, h: 1.2, fill: '#dc2626', stroke: '#ffffff' },
      { subtype: 'sign-yield', name: 'Dê a Preferência (R-2)', w: 1.2, h: 1.2, fill: '#ffffff', stroke: '#dc2626' },
      { subtype: 'sign-speed', name: 'Velocidade Máx. 60', w: 1.2, h: 1.2, fill: '#ffffff', stroke: '#dc2626' },
      { subtype: 'sign-warn', name: 'Placa Advertência', w: 1.2, h: 1.2, fill: '#facc15', stroke: '#0f172a' },
      { subtype: 'traffic-light', name: 'Semáforo', w: 0.8, h: 2.0, fill: '#1e293b', stroke: '#0f172a' },
      { subtype: 'cone', name: 'Cone de Sinalização', w: 0.6, h: 0.6, fill: '#f97316', stroke: '#ffffff' },
      { subtype: 'barrier', name: 'Cavalete / Barreira', w: 2.2, h: 0.8, fill: '#facc15', stroke: '#0f172a' },
      { subtype: 'double-yellow', name: 'Faixa Amarela Dupla', w: 0.4, h: 12.0, fill: '#facc15', stroke: '#facc15' },
      { subtype: 'arrow-straight', name: 'Seta Direcional Reta', w: 1.0, h: 3.5, fill: '#ffffff', stroke: '#0f172a' },
      { subtype: 'arrow-turn', name: 'Seta Conversão', w: 1.6, h: 3.5, fill: '#ffffff', stroke: '#0f172a' },
      { subtype: 'zebra-island', name: 'Zebrado Canalização', w: 3.0, h: 6.0, fill: '#facc15', stroke: '#0f172a' },
      { subtype: 'parking-box', name: 'Vaga Estacionamento', w: 2.4, h: 5.0, fill: 'transparent', stroke: '#ffffff' },
    ],
  },
  {
    id: 'vehicles',
    name: 'D. Veículos (Superior + Lateral)',
    layer: 'vehicles',
    items: [
      { subtype: 'veh-sedan', name: 'Automóvel Sedan', w: 1.85, h: 4.5, fill: '#3b82f6', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-hatch', name: 'Automóvel Hatch', w: 1.78, h: 3.9, fill: '#e2e8f0', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-suv', name: 'SUV / Caminhonete', w: 2.05, h: 5.1, fill: '#475569', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-moto', name: 'Motocicleta', w: 0.85, h: 2.1, fill: '#ef4444', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-truck', name: 'Caminhão Baú', w: 2.5, h: 8.5, fill: '#f8fafc', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-semi', name: 'Carreta / Semirreboque', w: 2.6, h: 14.5, fill: '#cbd5e1', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-bus', name: 'Ônibus Urbano/Rodov.', w: 2.55, h: 12.0, fill: '#7CFC00', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-bike', name: 'Bicicleta', w: 0.65, h: 1.75, fill: '#10b981', stroke: '#0f172a', isVehicle: true },
      { subtype: 'veh-police', name: 'Viatura Policial / Perícia', w: 1.9, h: 4.6, fill: '#ffffff', stroke: '#0f172a', isVehicle: true },
    ],
  },
  {
    id: 'evidence',
    name: 'E. Elementos Periciais',
    layer: 'evidence',
    items: [
      { subtype: 'ev-brake', name: 'Marca de Frenagem Dupla', w: 1.6, h: 8.0, fill: '#1e293b', stroke: '#0f172a', isEvidence: true },
      { subtype: 'ev-skid', name: 'Marca de Derrapagem', w: 1.2, h: 6.0, fill: '#334155', stroke: '#0f172a', isEvidence: true },
      { subtype: 'ev-drag', name: 'Rastro de Arrasto', w: 0.8, h: 6.0, fill: '#475569', stroke: '#0f172a', isEvidence: true },
      { subtype: 'ev-glass', name: 'Fragmentos de Vidro', w: 2.0, h: 2.0, fill: '#38bdf8', stroke: '#0284c7', isEvidence: true },
      { subtype: 'ev-fluid', name: 'Mancha de Fluido / Óleo', w: 1.8, h: 1.4, fill: '#7f1d1d', stroke: '#450a0a', isEvidence: true },
      { subtype: 'ev-blood', name: 'Mancha Hemática', w: 1.4, h: 1.2, fill: '#991b1b', stroke: '#450a0a', isEvidence: true },
      { subtype: 'ev-impact', name: 'Ponto de Impacto (PI)', w: 1.6, h: 1.6, fill: '#ef4444', stroke: '#fef08a', isEvidence: true },
      { subtype: 'ev-victim', name: 'Vítima / Pedestre', w: 0.9, h: 1.8, fill: '#ef4444', stroke: '#0f172a', isEvidence: true },
      { subtype: 'ev-object', name: 'Pertence / Objeto', w: 0.9, h: 0.9, fill: '#f59e0b', stroke: '#0f172a', isEvidence: true },
      { subtype: 'ev-marker', name: 'Marcador Numerado (1,2..)', w: 1.1, h: 1.1, fill: '#facc15', stroke: '#0f172a', isEvidence: true, autoNumber: true },
      { subtype: 'ev-ref', name: 'Ponto de Referência (PR)', w: 1.3, h: 1.3, fill: '#2563eb', stroke: '#ffffff', isEvidence: true },
      { subtype: 'ev-traj-pre', name: 'Trajetória Pré-Impacto', w: 1.0, h: 5.0, fill: '#2563eb', stroke: '#1d4ed8' },
      { subtype: 'ev-traj-post', name: 'Trajetória Pós-Impacto', w: 1.0, h: 4.0, fill: '#dc2626', stroke: '#991b1b' },
      { subtype: 'compass', name: 'Rosa dos Ventos (Norte)', w: 3.0, h: 3.0, fill: '#0f172a', stroke: '#dc2626' },
    ],
  },
];

export function findLibraryItemBySubtype(subtype: string): { item: LibraryItemDef; layer: string } | null {
  for (const cat of LIBRARY_CATEGORIES) {
    const found = cat.items.find((i) => i.subtype === subtype);
    if (found) return { item: found, layer: cat.layer };
  }
  return null;
}

export function generateCroquiId(): string {
  return `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createVehicleCroquiObject(params: {
  veiculo: Veiculo;
  index: number;
  ppm: number;
  x: number;
  y: number;
  rotation?: number;
  subtypeOverride?: string;
  fillOverride?: string;
  sideView?: boolean;
  sideFlip?: boolean;
}): CroquiObject {
  const { veiculo, index, ppm, x, y, rotation = 90, sideView = false, sideFlip = false } = params;
  const detectedSubtype =
    params.subtypeOverride && params.subtypeOverride in VEHICLE_TYPES
      ? (params.subtypeOverride as keyof typeof VEHICLE_TYPES)
      : mapVeiculoTipoToSubtype(veiculo.tipo, veiculo.descricao);
  const spec = VEHICLE_TYPES[detectedSubtype];
  const colorHex = params.fillOverride || mapColorNameToHex(veiculo.cor, spec.color);
  const modelText = [veiculo.tipo, veiculo.descricao].filter(Boolean).join(' ').trim() || spec.name;

  return {
    id: generateCroquiId(),
    type: 'symbol',
    subtype: detectedSubtype,
    name: modelText,
    layer: 'vehicles',
    x,
    y,
    width: (sideView ? spec.l : spec.w) * ppm,
    height: (sideView ? spec.h : spec.l) * ppm,
    rotation: sideView ? 0 : rotation,
    fill: colorHex,
    stroke: '#0f172a',
    strokeWidth: 1.5,
    opacity: 1,
    locked: false,
    isVehicle: true,
    veiculoOrdem: veiculo.ordemveiculo,
    tag: `V${index + 1}`,
    plate: (veiculo.placa || '').toUpperCase(),
    model: modelText,
    driver: veiculo.condutor || '',
    sideMain: sideView,
    sideFlip,
  };
}

export function convertAiSceneToObjects(params: {
  scene: CroquiAiGeneratedScene;
  veiculos: Veiculo[];
  ppm: number;
}): {
  objects: CroquiObject[];
  counters: { vehicle: number; evidence: number };
} {
  const { scene, veiculos, ppm } = params;
  const objects: CroquiObject[] = [];
  let evCount = 1;

  for (const el of scene.elements) {
    const x = (Number(el.xM) || 0) * ppm;
    const y = (Number(el.yM) || 0) * ppm;
    const wMeters = Math.max(0.15, Number(el.widthM) || 1);
    const hMeters = Math.max(0.15, Number(el.heightM) || 1);
    const rotation = Number(el.rotationDeg) || 0;

    if (el.kind === 'text') {
      objects.push({
        id: generateCroquiId(),
        type: 'text',
        name: el.name || 'Texto Técnico',
        layer: 'texts',
        text: el.text || el.name || 'Identificação',
        x,
        y,
        width: Math.max(60, wMeters * ppm),
        height: 28,
        rotation,
        fontSize: el.fontSize || 14,
        fontFamily: 'Inter, sans-serif',
        bold: true,
        italic: false,
        underline: false,
        textAlign: 'center',
        hasBg: true,
        fill: el.fill || '#0f172a',
        stroke: el.stroke || '#0f172a',
        opacity: 1,
        locked: false,
      });
      continue;
    }

    if (el.kind === 'dimension') {
      objects.push({
        id: generateCroquiId(),
        type: 'dimension',
        dimMode: Math.abs(Math.abs(rotation) - 90) < 10 ? 'dim-v' : 'dim-free',
        name: el.name || 'Cota Métrica',
        layer: 'dimensions',
        x,
        y,
        width: Math.max(24, wMeters * ppm),
        height: 24,
        rotation,
        stroke: el.stroke || '#dc2626',
        decimals: 2,
        keepHorizontal: true,
        manualText: el.manualText || '',
        opacity: 1,
        locked: false,
      });
      continue;
    }

    if (el.kind === 'arrow' || el.kind === 'line' || el.kind === 'dashed' || el.kind === 'rect') {
      objects.push({
        id: generateCroquiId(),
        type: el.kind,
        name: el.name || el.kind,
        layer: el.layer || 'roads',
        x,
        y,
        width: wMeters * ppm,
        height: el.kind === 'rect' ? hMeters * ppm : 12,
        rotation,
        fill: el.fill || '#cbd5e1',
        stroke: el.stroke || '#0f172a',
        strokeWidth: 2,
        noFill: el.kind !== 'rect',
        texture: el.texture,
        opacity: 1,
        locked: false,
      });
      continue;
    }

    const libMatch = el.subtype ? findLibraryItemBySubtype(el.subtype) : null;
    const subtype = libMatch ? libMatch.item.subtype : el.subtype || 'road-single';
    const layer = el.layer || libMatch?.layer || 'roads';
    const isEvidence = Boolean(libMatch?.item.isEvidence || layer === 'evidence');
    const isCompass = subtype === 'compass';

    const newObj: CroquiObject = {
      id: generateCroquiId(),
      type: 'symbol',
      subtype,
      name: el.name || libMatch?.item.name || subtype,
      layer: isCompass ? 'evidence' : layer,
      x,
      y,
      width: (wMeters || libMatch?.item.w || 2) * ppm,
      height: (hMeters || libMatch?.item.h || 2) * ppm,
      rotation,
      fill: el.fill || libMatch?.item.fill || '#475569',
      stroke: el.stroke || libMatch?.item.stroke || '#0f172a',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    };

    if (el.lineStyle || libMatch?.item.lineStyle) {
      newObj.lineStyle = el.lineStyle || libMatch?.item.lineStyle;
    }
    if (el.texture) {
      newObj.texture = el.texture;
    }
    if (isEvidence && !isCompass) {
      newObj.isEvidence = true;
      newObj.desc = el.desc || el.name || libMatch?.item.name || 'Vestígio';
      if (el.tag) {
        newObj.tag = el.tag;
      } else if (subtype === 'ev-impact') {
        newObj.tag = 'PI';
      } else if (subtype === 'ev-ref') {
        newObj.tag = 'PR';
      } else if (libMatch?.item.autoNumber) {
        newObj.tag = String(evCount++);
      }
    }

    objects.push(newObj);
  }

  // Ensure compass exists if AI omitted it
  if (!objects.some((o) => o.subtype === 'compass')) {
    objects.push({
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'compass',
      name: 'Rosa dos Ventos (Norte)',
      layer: 'evidence',
      x: 13 * ppm,
      y: -7 * ppm,
      width: 2.6 * ppm,
      height: 2.6 * ppm,
      rotation: 0,
      fill: '#0f172a',
      stroke: '#dc2626',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    });
  }

  // Insert all vehicles mapped to registered veiculos
  const placedIndices = new Set<number>();
  for (const aiVeh of scene.vehicles) {
    const idx = Number(aiVeh.veiculoIndex);
    const v = veiculos[idx];
    if (!v || placedIndices.has(idx)) continue;
    placedIndices.add(idx);
    objects.push(
      createVehicleCroquiObject({
        veiculo: v,
        index: idx,
        ppm,
        x: (Number(aiVeh.xM) || 0) * ppm,
        y: (Number(aiVeh.yM) || 0) * ppm,
        rotation: Number(aiVeh.rotationDeg) || 90,
        subtypeOverride: aiVeh.subtype,
        fillOverride: aiVeh.fill,
        sideView: Boolean(aiVeh.sideView),
        sideFlip: Boolean(aiVeh.sideFlip),
      })
    );
  }

  // Guarantee any remaining registered vehicle not returned by AI is still placed cleanly
  veiculos.forEach((v, idx) => {
    if (placedIndices.has(idx)) return;
    objects.push(
      createVehicleCroquiObject({
        veiculo: v,
        index: idx,
        ppm,
        x: (-4 + idx * 5) * ppm,
        y: (idx % 2 === 0 ? -1.6 : 1.6) * ppm,
        rotation: idx % 2 === 0 ? 90 : -90,
      })
    );
  });

  // Sort layers in visual z-order: roads -> urban -> signs -> evidence -> vehicles -> dimensions -> texts
  const orderWeight: Record<string, number> = {
    bg: 0,
    roads: 1,
    urban: 2,
    signs: 3,
    evidence: 4,
    vehicles: 5,
    dimensions: 6,
    texts: 7,
  };
  objects.sort((a, b) => (orderWeight[a.layer] ?? 9) - (orderWeight[b.layer] ?? 9));

  return {
    objects,
    counters: {
      vehicle: veiculos.length + 1,
      evidence: evCount,
    },
  };
}

export function buildLocalBaseCroquiObjects(params: {
  demanda: Demanda;
  veiculos: Veiculo[];
  danos: Dano[];
  fichaExtraction?: PdfExtractionResult;
  ppm: number;
}): {
  objects: CroquiObject[];
  counters: { vehicle: number; evidence: number };
} {
  const { demanda, veiculos, ppm } = params;
  const objects: CroquiObject[] = [];

  // Base horizontal landscape road + sidewalks + center lane divider
  objects.push(
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'sidewalk',
      name: 'Calçada Norte',
      layer: 'urban',
      x: 0,
      y: -5 * ppm,
      width: 2.5 * ppm,
      height: 28 * ppm,
      rotation: 90,
      fill: '#cbd5e1',
      stroke: '#64748b',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'sidewalk',
      name: 'Calçada Sul',
      layer: 'urban',
      x: 0,
      y: 5 * ppm,
      width: 2.5 * ppm,
      height: 28 * ppm,
      rotation: 90,
      fill: '#cbd5e1',
      stroke: '#64748b',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'road-single',
      name: 'Pista de Rolamento',
      layer: 'roads',
      x: 0,
      y: 0,
      width: 7.5 * ppm,
      height: 28 * ppm,
      rotation: 90,
      fill: '#475569',
      stroke: '#ffffff',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'lane-line',
      name: 'Faixa Divisória Central',
      layer: 'roads',
      x: 0,
      y: 0,
      width: 0.16 * ppm,
      height: 28 * ppm,
      rotation: 90,
      fill: '#facc15',
      stroke: '#facc15',
      lineStyle: 'dashed',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'arrow-straight',
      name: 'Sentido Fluxo Oeste-Leste',
      layer: 'signs',
      x: -10 * ppm,
      y: 1.8 * ppm,
      width: 0.9 * ppm,
      height: 3.0 * ppm,
      rotation: 90,
      fill: '#ffffff',
      stroke: '#0f172a',
      strokeWidth: 1.2,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'arrow-straight',
      name: 'Sentido Fluxo Leste-Oeste',
      layer: 'signs',
      x: 10 * ppm,
      y: -1.8 * ppm,
      width: 0.9 * ppm,
      height: 3.0 * ppm,
      rotation: -90,
      fill: '#ffffff',
      stroke: '#0f172a',
      strokeWidth: 1.2,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'compass',
      name: 'Rosa dos Ventos (Norte)',
      layer: 'evidence',
      x: 12.5 * ppm,
      y: -7.6 * ppm,
      width: 2.5 * ppm,
      height: 2.5 * ppm,
      rotation: 0,
      fill: '#0f172a',
      stroke: '#dc2626',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'dimension',
      dimMode: 'dim-v',
      name: 'Largura da Via',
      layer: 'dimensions',
      x: -12.5 * ppm,
      y: 0,
      width: 7.5 * ppm,
      height: 24,
      rotation: 90,
      stroke: '#dc2626',
      decimals: 2,
      keepHorizontal: true,
      manualText: '',
      opacity: 1,
      locked: false,
    },
    {
      id: generateCroquiId(),
      type: 'text',
      name: 'Identificação da Via',
      layer: 'texts',
      text: demanda.endereco ? demanda.endereco.toUpperCase() : 'VIA DO LOCAL DO FATO',
      x: 0,
      y: -7.2 * ppm,
      width: 220,
      height: 28,
      rotation: 0,
      fontSize: 13,
      fontFamily: 'Inter, sans-serif',
      bold: true,
      italic: false,
      underline: false,
      textAlign: 'center',
      hasBg: true,
      fill: '#0f172a',
      stroke: '#0f172a',
      opacity: 1,
      locked: false,
    }
  );

  // Place impact marker if 2+ vehicles
  if (veiculos.length >= 2) {
    objects.push({
      id: generateCroquiId(),
      type: 'symbol',
      subtype: 'ev-impact',
      name: 'Ponto de Impacto (PI)',
      layer: 'evidence',
      x: 0,
      y: 0,
      width: 1.5 * ppm,
      height: 1.5 * ppm,
      rotation: 0,
      fill: '#ef4444',
      stroke: '#fef08a',
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
      isEvidence: true,
      tag: 'PI',
      desc: 'Ponto de Impacto',
    });
  }

  veiculos.forEach((v, idx) => {
    const xM = veiculos.length === 1 ? 0 : -4 + idx * 5.2;
    const yM = idx % 2 === 0 ? 1.8 : -1.8;
    objects.push(
      createVehicleCroquiObject({
        veiculo: v,
        index: idx,
        ppm,
        x: xM * ppm,
        y: yM * ppm,
        rotation: idx % 2 === 0 ? 90 : -90,
      })
    );
  });

  return {
    objects,
    counters: {
      vehicle: veiculos.length + 1,
      evidence: 1,
    },
  };
}
