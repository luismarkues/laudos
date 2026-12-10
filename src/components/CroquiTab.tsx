import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowRight,
  BringToFront,
  Car,
  Circle as CircleIcon,
  Copy,
  DraftingCompass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCheck2,
  FileDown,
  FileUp,
  FolderOpen,
  Grid3X3,
  Hand,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Magnet,
  Maximize2,
  Minus,
  MousePointer2,
  MoveHorizontal,
  MoveVertical,
  Paintbrush,
  Pencil,
  Pentagon,
  Plus,
  Redo2,
  RotateCw,
  Ruler,
  Save,
  Search,
  SendToBack,
  Sparkles,
  Square,
  Stamp,
  ListChecks,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Unlock,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CroquiBackgroundMeta,
  CroquiCustomSymbol,
  CroquiCustomTexture,
  CroquiLayer,
  CroquiLegendCustomItem,
  CroquiObject,
  CroquiProjectState,
  CroquiReportMeta,
  Demanda,
  FichaLocalPdfAttachment,
  ForensicDatabase,
  Usuario,
  Veiculo,
  VehicleCustomImageMap,
} from '../types/forensic';
import { api } from '../lib/api';
import { AiEngineSelect } from './AiEngineSelect';
import { normalizeDemandaCode } from '../lib/forensicUtils';
import { compressImageIfNeeded } from '../lib/localIndexedDb';
import {
  CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY,
  CROQUI_PROJECT_STORAGE_PREFIX,
  loadPersistedCroquiAssets,
  loadPersistedCroquiProject,
  persistCroquiAssets,
  persistCroquiProject,
} from '../lib/croquiPersistence';
import {
  buildLocalBaseCroquiObjects,
  convertAiSceneToObjects,
  createVehicleCroquiObject,
  DEFAULT_LAYERS,
  generateCroquiId,
  LIBRARY_CATEGORIES,
  PALETTE,
  type LibraryItemDef,
} from '../lib/croqui/library';
import {
  drawVehiclePreviewCanvas,
  loadCustomVehicleImagesFromStorage,
  mapColorNameToHex,
  mapVeiculoTipoToSubtype,
  prepareVehicleImagePng,
  renderBaseVehiclePngDataUrl,
  setCustomVehicleImageForType,
  setCustomVehicleImages,
  VEHICLE_TYPES,
  type VehicleSubtype,
} from '../lib/croqui/silhuetas';
import {
  canObjectUseTexture,
  defaultTexSize,
  loadTextureImageFile,
  TEXTURE_DEFS,
} from '../lib/croqui/textures';
import {
  applyGridSnap,
  createReportObject,
  hitTestHandles,
  hitTestObject,
  isReportObject,
  renderCroquiViewport,
  reportBaseSize,
  screenToWorld,
  setVehicleSideView,
  syncReportObjects,
  worldToLocal,
  type CroquiCamera,
  type CroquiGridConfig,
  type CroquiInteractionOverlay,
  type CroquiRenderContextState,
  type HandleName,
} from '../lib/croqui/renderer';
import {
  exportLandscapeDataUrl,
  exportLandscapeSvg,
  generateLandscapeExportCanvas,
} from '../lib/croqui/exportLandscape';

interface CroquiTabProps {
  db: ForensicDatabase;
  usuario: Usuario;
  demanda: Demanda | null;
  fichaLocalPdf: FichaLocalPdfAttachment | null;
  onChangeFichaLocalPdf: (attachment: FichaLocalPdfAttachment | null) => void;
  onSaveCroquiToGaleria: (payload: {
    demandaCode: string;
    dataUrl: string;
    nomeArquivo: string;
    legenda: string;
  }) => Promise<void>;
  onOpenVeiculos: () => void;
  onGoToDemanda: () => void;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
}

type ToolId =
  | 'select'
  | 'pan'
  | 'dim-h'
  | 'dim-v'
  | 'dim-free'
  | 'line'
  | 'dashed'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'arc'
  | 'polygon'
  | 'freehand'
  | 'text';

const STORAGE_PREFIX = CROQUI_PROJECT_STORAGE_PREFIX;
const CUSTOM_SYMBOLS_KEY = CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY;

function buildDefaultReportMeta(
  demanda: Demanda | null,
  usuario: Usuario
): CroquiReportMeta {
  const localText = demanda
    ? [demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro]
        .filter(Boolean)
        .join(', ') || 'Local da Perícia'
    : 'Local da Perícia';
  const dateText = demanda
    ? [demanda.dtatendimento, demanda.horaPericia].filter(Boolean).join(' ') ||
      new Date().toLocaleDateString('pt-BR')
    : new Date().toLocaleDateString('pt-BR');
  return {
    org: 'INSTITUTO DE CRIMINALÍSTICA — DPTC',
    caseNum: demanda?.demanda || 'Sem demanda',
    date: dateText,
    location: localText,
    expert: `${usuario.cargoUsuario || 'Perito Criminal'} ${usuario.nomeUsuario}`,
    notes: 'Croqui ilustrativo elaborado com base no exame de local.',
    legendTitle: 'LEGENDA',
    customLegendItems: [],
    showStamp: true,
    showLegend: true,
    stampGeom: null,
    legendGeom: null,
  };
}

const VehicleThumb: React.FC<{
  subtype: string;
  view: 'top' | 'side';
  color?: string;
  width?: number;
  height?: number;
  version?: number;
  customSrcOverride?: string;
}> = ({ subtype, view, color, width = 104, height = 40, version = 0, customSrcOverride }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const redraw = () => {
      if (ref.current) {
        drawVehiclePreviewCanvas(
          ref.current,
          subtype,
          view,
          color,
          width,
          height,
          redraw,
          customSrcOverride
        );
      }
    };
    redraw();
  }, [subtype, view, color, width, height, version, customSrcOverride]);
  return (
    <canvas
      ref={ref}
      className="bg-white rounded border border-slate-200 mx-auto block"
      title={view === 'top' ? 'Vista superior' : 'Vista lateral'}
    />
  );
};

export const CroquiTab: React.FC<CroquiTabProps> = ({
  db,
  usuario,
  demanda,
  fichaLocalPdf,
  onChangeFichaLocalPdf,
  onSaveCroquiToGaleria,
  onOpenVeiculos,
  onGoToDemanda,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const customSymInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportInputRef = useRef<HTMLInputElement | null>(null);
  const fichaInputRef = useRef<HTMLInputElement | null>(null);
  const texUploadInputRef = useRef<HTMLInputElement | null>(null);
  const hadSavedOnLoadRef = useRef<boolean>(false);
  const autoGeneratedKeyRef = useRef<string | null>(null);
  const projectLoadedRef = useRef<boolean>(false);
  const loadedDemandaRef = useRef<string>('');
  const saveTimerRef = useRef<number | null>(null);

  const demandaCode = demanda ? normalizeDemandaCode(demanda.demanda) || demanda.demanda : '';

  const veiculosDemanda = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.veiculos.filter(
      (v) =>
        v.demandaveiculo === demanda.demanda ||
        (norm && normalizeDemandaCode(v.demandaveiculo) === norm)
    );
  }, [db.veiculos, demanda]);

  const danosDemanda = useMemo(() => {
    const ids = new Set(veiculosDemanda.map((v) => v.ordemveiculo));
    return db.danos.filter((d) => ids.has(d.codVeiculo));
  }, [db.danos, veiculosDemanda]);

  const tipoObj = demanda
    ? db.tipos.find((t) => t.codTipo === demanda.tipo)
    : undefined;

  // Mutable CAD engine state kept in ref for smooth 60fps pointer manipulation + React version counter for inspector/UI sync
  const cadRef = useRef<{
    objects: CroquiObject[];
    selectedIds: string[];
    layers: CroquiLayer[];
    camera: CroquiCamera;
    scale: { ppm: number; unit: string };
    grid: CroquiGridConfig;
    background: CroquiBackgroundMeta & { image: HTMLImageElement | null };
    report: CroquiReportMeta;
    tool: ToolId;
    rotSnap: number;
    clipboardStyle: Partial<CroquiObject> | null;
    counters: { vehicle: number; evidence: number };
    history: string[];
    historyIndex: number;
    textures: Record<string, CroquiCustomTexture>;
  }>({
    objects: [],
    selectedIds: [],
    layers: JSON.parse(JSON.stringify(DEFAULT_LAYERS)),
    camera: { x: 460, y: 310, zoom: 0.9 },
    scale: { ppm: 40, unit: 'm' },
    grid: { visible: true, snap: true, stepMeters: 1.0, color: '#94a3b8', alpha: 0.35 },
    background: {
      image: null,
      dataUrl: null,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      scale: 1,
      rotation: 0,
      opacity: 0.7,
      locked: true,
    },
    report: buildDefaultReportMeta(demanda, usuario),
    tool: 'select',
    rotSnap: 15,
    clipboardStyle: null,
    counters: { vehicle: 1, evidence: 1 },
    history: [],
    historyIndex: -1,
    textures: {},
  });

  const interactionRef = useRef<{
    isPointerDown: boolean;
    startScreen: { x: number; y: number };
    lastScreen: { x: number; y: number };
    startWorld: { x: number; y: number };
    currentWorld: { x: number; y: number };
    mode: string | null;
    activeHandle: HandleName | null;
    initialObjectsState: CroquiObject[] | null;
    initialBgPos: { x: number; y: number } | null;
    tempObject: CroquiObject | null;
    polyPoints: Array<{ x: number; y: number }>;
    calibratePoints: Array<{ x: number; y: number }>;
    snapGuides: Array<{ type: 'v' | 'h'; pos: number }>;
    touches: Map<number, { x: number; y: number }>;
    pinchStartDist: number;
    pinchStartZoom: number;
    pinchCenter: { x: number; y: number };
    spacePressed: boolean;
  }>({
    isPointerDown: false,
    startScreen: { x: 0, y: 0 },
    lastScreen: { x: 0, y: 0 },
    startWorld: { x: 0, y: 0 },
    currentWorld: { x: 0, y: 0 },
    mode: null,
    activeHandle: null,
    initialObjectsState: null,
    initialBgPos: null,
    tempObject: null,
    polyPoints: [],
    calibratePoints: [],
    snapGuides: [],
    touches: new Map(),
    pinchStartDist: 0,
    pinchStartZoom: 1,
    pinchCenter: { x: 0, y: 0 },
    spacePressed: false,
  });

  const [uiTick, setUiTick] = useState(0);
  const [rightTab, setRightTab] = useState<'props' | 'stamp' | 'layers'>('props');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [libSearch, setLibSearch] = useState('');
  const [libCatFilter, setLibCatFilter] = useState<string>('all');
  const [defaultVehicleView, setDefaultVehicleView] = useState<'top' | 'side'>('top');
  const [customSymbols, setCustomSymbols] = useState<CroquiCustomSymbol[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_SYMBOLS_KEY);
      return raw ? (JSON.parse(raw) as CroquiCustomSymbol[]) : [];
    } catch {
      return [];
    }
  });
  const [customVehImgs, setCustomVehImgs] = useState<VehicleCustomImageMap>(() =>
    loadCustomVehicleImagesFromStorage()
  );
  const assetsRef = useRef<{
    vehicleImages: VehicleCustomImageMap;
    customSymbols: CroquiCustomSymbol[];
  }>({
    vehicleImages: customVehImgs,
    customSymbols,
  });
  const [customVehVersion, setCustomVehVersion] = useState(0);
  const [coordsLabel, setCoordsLabel] = useState({ x: '0.00m', y: '0.00m' });
  const [calibrateModeBanner, setCalibrateModeBanner] = useState(false);

  // AI Ficha de Local generation state
  const [aiExtraPrompt, setAiExtraPrompt] = useState('');
  const [generatingCroquiAi, setGeneratingCroquiAi] = useState(false);
  const [lastAiSummary, setLastAiSummary] = useState<string | null>(null);

  // New Element Creator Modal
  const [newElementModalOpen, setNewElementModalOpen] = useState(false);
  const [newElCategory, setNewElCategory] = useState<'roads' | 'urban' | 'signs' | 'vehicles' | 'evidence'>('urban');
  const [newElName, setNewElName] = useState('');
  const [newElW, setNewElW] = useState('3.0');
  const [newElH, setNewElH] = useState('3.0');
  const [newElFill, setNewElFill] = useState('#3b82f6');
  const [newElStroke, setNewElStroke] = useState('#0f172a');
  const [newElRecolorWhite, setNewElRecolorWhite] = useState(true);
  const [newElShapeMode, setNewElShapeMode] = useState<'image' | 'rect' | 'circle'>('image');
  const [newElTopDataUrl, setNewElTopDataUrl] = useState('');
  const [newElSideDataUrl, setNewElSideDataUrl] = useState('');
  const [newElBusy, setNewElBusy] = useState(false);

  // Vehicle Image Replacement Modal (White = Vehicle Color)
  const [vehImgModalOpen, setVehImgModalOpen] = useState(false);
  const [vehImgSelectedType, setVehImgSelectedType] = useState<VehicleSubtype>('veh-sedan');
  const [vehImgPreviewColor, setVehImgPreviewColor] = useState<string>('#2563eb');
  const [vehImgBusyView, setVehImgBusyView] = useState<'top' | 'side' | null>(null);
  const singleVehImgInputRef = useRef<HTMLInputElement | null>(null);

  // React Dialogs (Zero native alert/confirm/prompt)
  const [textModal, setTextModal] = useState<{
    title: string;
    initialValue: string;
    onConfirm: (val: string) => void;
  } | null>(null);
  const [textModalInput, setTextModalInput] = useState('');

  const [calibrateModal, setCalibrateModal] = useState<{
    distPx: number;
    metersInput: string;
  } | null>(null);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Landscape Finalize Preview Modal + Realistic Image Generation
  const [landscapeModalOpen, setLandscapeModalOpen] = useState(false);
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [exportIncludeGrid, setExportIncludeGrid] = useState(false);
  const [landscapePreviewUrl, setLandscapePreviewUrl] = useState<string>('');
  const [landscapeDimensions, setLandscapeDimensions] = useState({ w: 0, h: 0 });
  const [landscapeViewMode, setLandscapeViewMode] = useState<'realistic' | 'technical'>('realistic');
  const [realisticStylePreset, setRealisticStylePreset] = useState<'aerial-photo' | '3d-forensic'>('aerial-photo');
  const [realisticHighQuality, setRealisticHighQuality] = useState(false);
  const [realisticCustomPrompt, setRealisticCustomPrompt] = useState('');
  const [realisticImageUrl, setRealisticImageUrl] = useState<string>('');
  const [realisticModelUsed, setRealisticModelUsed] = useState<string>('');
  const [realisticError, setRealisticError] = useState<string>('');
  const [generatingRealistic, setGeneratingRealistic] = useState(false);
  const [savingToGaleria, setSavingToGaleria] = useState(false);

  const bumpUi = useCallback(() => setUiTick((t) => t + 1), []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const cad = cadRef.current;
    const renderState: CroquiRenderContextState = {
      objects: cad.objects,
      selectedIds: cad.selectedIds,
      layers: cad.layers,
      camera: cad.camera,
      scale: cad.scale,
      grid: cad.grid,
      background: cad.background,
      report: cad.report,
      textures: cad.textures,
      tool: cad.tool,
    };
    const inter = interactionRef.current;
    const overlay: CroquiInteractionOverlay = {
      tempObject: inter.tempObject,
      polyPoints: inter.polyPoints,
      currentWorld: inter.currentWorld,
      startWorld: inter.startWorld,
      mode: inter.mode,
      calibratePoints: inter.calibratePoints,
      snapGuides: inter.snapGuides,
    };
    renderCroquiViewport(canvas, wrapper, renderState, overlay, () => {
      drawCanvas();
    });
  }, []);

  useEffect(() => {
    assetsRef.current = {
      vehicleImages: customVehImgs,
      customSymbols,
    };
  }, [customVehImgs, customSymbols]);

  // Hydrate saved vehicle silhouettes & custom elements from IndexedDB + server on mount
  useEffect(() => {
    let cancelled = false;
    void loadPersistedCroquiAssets()
      .then((bundle) => {
        if (cancelled) return;
        assetsRef.current = {
          vehicleImages: bundle.vehicleImages,
          customSymbols: bundle.customSymbols,
        };
        setCustomVehicleImages(bundle.vehicleImages);
        setCustomVehImgs({ ...bundle.vehicleImages });
        setCustomVehVersion((v) => v + 1);
        setCustomSymbols([...bundle.customSymbols]);
        drawCanvas();
      })
      .catch((err) => {
        console.error('Erro ao carregar silhuetas e elementos salvos:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [drawCanvas]);

  const saveAssetsBundle = useCallback(
    async (
      nextVehImgs: VehicleCustomImageMap,
      nextSymbols: CroquiCustomSymbol[],
      notifyText?: string
    ) => {
      assetsRef.current = {
        vehicleImages: nextVehImgs,
        customSymbols: nextSymbols,
      };
      setCustomVehicleImages(nextVehImgs);
      setCustomVehImgs({ ...nextVehImgs });
      setCustomVehVersion((v) => v + 1);
      setCustomSymbols([...nextSymbols]);
      drawCanvas();
      try {
        await persistCroquiAssets({
          vehicleImages: nextVehImgs,
          customSymbols: nextSymbols,
        });
        if (notifyText) onNotify(notifyText);
      } catch (err) {
        onNotify(
          err instanceof Error
            ? err.message
            : 'Falha ao salvar permanentemente silhuetas/elementos.',
          'error'
        );
      }
    },
    [drawCanvas, onNotify]
  );

  const buildProjectPayload = useCallback(
    (targetCode = demandaCode): CroquiProjectState => {
      const cad = cadRef.current;
      syncReportObjects(cad.objects, cad.report);
      return {
        version: '3.0',
        demandaCode: targetCode,
        scale: cad.scale,
        grid: cad.grid,
        layers: cad.layers,
        report: cad.report,
        background: {
          dataUrl: cad.background.dataUrl,
          x: cad.background.x,
          y: cad.background.y,
          width: cad.background.width,
          height: cad.background.height,
          scale: cad.background.scale,
          rotation: cad.background.rotation,
          opacity: cad.background.opacity,
          locked: cad.background.locked,
        },
        counters: cad.counters,
        textures: cad.textures,
        objects: cad.objects,
      };
    },
    [demandaCode]
  );

  const serializeProject = useCallback((): string => {
    return JSON.stringify(buildProjectPayload());
  }, [buildProjectPayload]);

  const saveProjectNow = useCallback(
    async (opts?: { keepalive?: boolean; showToast?: boolean; targetDemandaCode?: string }) => {
      const targetCode = opts?.targetDemandaCode || demandaCode;
      if (!targetCode) return;
      if (!projectLoadedRef.current || loadedDemandaRef.current !== targetCode) return;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (!opts?.keepalive) {
        setSaveStatus('saving');
      }

      try {
        const payload = buildProjectPayload(targetCode);
        await persistCroquiProject(targetCode, payload, { keepalive: opts?.keepalive });
        const timeStr = new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        });
        if (!opts?.keepalive) {
          setSaveStatus('saved');
          setLastSavedLabel(timeStr);
        }
        if (opts?.showToast) {
          onNotify(`Croqui da demanda ${targetCode} salvo com sucesso.`);
        }
      } catch (err) {
        if (!opts?.keepalive) {
          setSaveStatus('error');
          onNotify(
            err instanceof Error ? err.message : 'Erro ao salvar o croqui.',
            'error'
          );
        }
      }
    },
    [buildProjectPayload, demandaCode, onNotify]
  );

  const saveAutoLocal = useCallback(() => {
    if (!demandaCode || !projectLoadedRef.current || loadedDemandaRef.current !== demandaCode) {
      return;
    }
    try {
      const serialized = serializeProject();
      if (serialized.length < 2_500_000) {
        localStorage.setItem(`${STORAGE_PREFIX}${demandaCode}`, serialized);
      } else {
        localStorage.removeItem(`${STORAGE_PREFIX}${demandaCode}`);
      }
    } catch {
      // ignore localStorage quota overflow
    }
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void saveProjectNow();
    }, 350);
  }, [demandaCode, saveProjectNow, serializeProject]);

  const pushHistory = useCallback(() => {
    const cad = cadRef.current;
    const snapshot = JSON.stringify({
      objects: cad.objects,
      counters: { ...cad.counters },
    });
    if (cad.historyIndex < cad.history.length - 1) {
      cad.history = cad.history.slice(0, cad.historyIndex + 1);
    }
    cad.history.push(snapshot);
    if (cad.history.length > 50) cad.history.shift();
    cad.historyIndex = cad.history.length - 1;
    saveAutoLocal();
    bumpUi();
  }, [bumpUi, saveAutoLocal]);

  const centerCameraOnScene = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cad = cadRef.current;
    const objs = cad.objects.filter((o) => !isReportObject(o));
    if (objs.length === 0) {
      cad.camera = { x: rect.width / 2, y: rect.height / 2, zoom: 0.85 };
      drawCanvas();
      bumpUi();
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    objs.forEach((o) => {
      const pad = Math.max(o.width, o.height) * 0.55 + 40;
      minX = Math.min(minX, o.x - pad);
      maxX = Math.max(maxX, o.x + pad);
      minY = Math.min(minY, o.y - pad);
      maxY = Math.max(maxY, o.y + pad);
    });
    const spanW = Math.max(200, maxX - minX);
    const spanH = Math.max(150, maxY - minY);
    const zoom = Math.min(1.4, Math.max(0.25, Math.min((rect.width - 80) / spanW, (rect.height - 80) / spanH)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    cad.camera = {
      x: rect.width / 2 - cx * zoom,
      y: rect.height / 2 - cy * zoom,
      zoom,
    };
    drawCanvas();
    bumpUi();
  }, [bumpUi, drawCanvas]);

  const applyObjectsWithReportOverlay = useCallback(
    (newObjects: CroquiObject[], counters: { vehicle: number; evidence: number }) => {
      const cad = cadRef.current;
      cad.objects = [...newObjects];
      cad.counters = { ...counters };
      cad.selectedIds = [];

      // Keep stamp & legend nicely framed in landscape corners
      if (cad.report.showStamp !== false) {
        const stampObj = createReportObject(
          'stamp',
          { x: 0, y: 0, zoom: 1 },
          cad.objects,
          cad.report,
          { x: -14 * cad.scale.ppm, y: -9.5 * cad.scale.ppm }
        );
        cad.objects.push(stampObj);
      }
      if (cad.report.showLegend !== false) {
        const legendObj = createReportObject(
          'legend',
          { x: 0, y: 0, zoom: 1 },
          cad.objects,
          cad.report,
          { x: -14 * cad.scale.ppm, y: -5.2 * cad.scale.ppm }
        );
        cad.objects.push(legendObj);
      }
      syncReportObjects(cad.objects, cad.report);
      pushHistory();
      centerCameraOnScene();
    },
    [centerCameraOnScene, pushHistory]
  );

  // Flush pending croqui save when leaving/closing page
  useEffect(() => {
    const flushSave = () => {
      if (projectLoadedRef.current && loadedDemandaRef.current) {
        void saveProjectNow({
          keepalive: true,
          targetDemandaCode: loadedDemandaRef.current,
        });
      }
    };
    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('pagehide', flushSave);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('pagehide', flushSave);
    };
  }, [saveProjectNow]);

  // Load saved croqui for active demanda (IndexedDB + server), or initialize base scene from demanda + vehicles
  useEffect(() => {
    if (!demanda || !demandaCode) {
      projectLoadedRef.current = false;
      loadedDemandaRef.current = '';
      return;
    }

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    let cancelled = false;
    projectLoadedRef.current = false;
    loadedDemandaRef.current = '';
    setSaveStatus('loading');
    setLastSavedLabel(null);

    const cad = cadRef.current;
    cad.report = buildDefaultReportMeta(demanda, usuario);
    cad.history = [];
    cad.historyIndex = -1;
    cad.selectedIds = [];
    setLastAiSummary(null);

    void (async () => {
      let saved: CroquiProjectState | null = null;
      try {
        saved = await loadPersistedCroquiProject(demandaCode);
      } catch (err) {
        console.error('Erro ao carregar croqui salvo:', err);
      }
      if (cancelled) return;

      hadSavedOnLoadRef.current = Boolean(saved);
      if (saved) {
        cad.scale = saved.scale || { ppm: 40, unit: 'm' };
        cad.grid = saved.grid || {
          visible: true,
          snap: true,
          stepMeters: 1.0,
          color: '#94a3b8',
          alpha: 0.35,
        };
        cad.layers = saved.layers || JSON.parse(JSON.stringify(DEFAULT_LAYERS));
        cad.report = { ...buildDefaultReportMeta(demanda, usuario), ...(saved.report || {}) };
        cad.counters = saved.counters || { vehicle: veiculosDemanda.length + 1, evidence: 1 };
        cad.textures = saved.textures || {};
        cad.objects = Array.isArray(saved.objects) ? saved.objects : [];

        if (saved.background?.dataUrl) {
          const img = new Image();
          img.onload = () => {
            if (!cancelled) {
              cad.background.image = img;
              drawCanvas();
            }
          };
          img.src = saved.background.dataUrl;
          cad.background = {
            ...saved.background,
            image: img.complete ? img : null,
          };
        } else {
          cad.background = {
            image: null,
            dataUrl: null,
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            scale: 1,
            rotation: 0,
            opacity: 0.7,
            locked: true,
          };
        }

        // Ensure stamp & legend objects exist if enabled
        (['stamp', 'legend'] as const).forEach((kind) => {
          const want = kind === 'stamp' ? cad.report.showStamp : cad.report.showLegend;
          if (want !== false && !cad.objects.some((o) => o.type === kind)) {
            cad.objects.push(
              createReportObject(kind, cad.camera, cad.objects, cad.report)
            );
          }
        });
        syncReportObjects(cad.objects, cad.report);

        const initialSnapshot = JSON.stringify({
          objects: cad.objects,
          counters: { ...cad.counters },
        });
        cad.history = [initialSnapshot];
        cad.historyIndex = 0;

        loadedDemandaRef.current = demandaCode;
        projectLoadedRef.current = true;
        setSaveStatus('saved');
        if (saved.updatedAt) {
          const dt = new Date(saved.updatedAt);
          if (Number.isFinite(dt.getTime())) {
            setLastSavedLabel(
              dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
            );
          }
        }
        requestAnimationFrame(() => centerCameraOnScene());
        bumpUi();
        return;
      }

      const base = buildLocalBaseCroquiObjects({
        demanda,
        veiculos: veiculosDemanda,
        danos: danosDemanda,
        fichaExtraction: fichaLocalPdf?.extraction,
        ppm: cad.scale.ppm,
      });
      cad.background = {
        image: null,
        dataUrl: null,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        scale: 1,
        rotation: 0,
        opacity: 0.7,
        locked: true,
      };
      loadedDemandaRef.current = demandaCode;
      projectLoadedRef.current = true;
      applyObjectsWithReportOverlay(base.objects, base.counters);
      void saveProjectNow({ targetDemandaCode: demandaCode });
    })();

    return () => {
      if (projectLoadedRef.current && loadedDemandaRef.current === demandaCode) {
        const payload = buildProjectPayload(demandaCode);
        void persistCroquiProject(demandaCode, payload, { keepalive: true }).catch(() => {});
      }
      cancelled = true;
      projectLoadedRef.current = false;
      loadedDemandaRef.current = '';
    };
  }, [demandaCode]); // Intentional: re-init cleanly when switching demand

  // Fill stamp defaults only if currently empty (never overwrite manual edits)
  useEffect(() => {
    if (!demanda || !projectLoadedRef.current) return;
    const cad = cadRef.current;
    let changed = false;
    if (!cad.report.caseNum?.trim()) {
      cad.report.caseNum = demanda.demanda;
      changed = true;
    }
    if (!cad.report.expert?.trim()) {
      cad.report.expert = `${usuario.cargoUsuario || 'Perito Criminal'} ${usuario.nomeUsuario}`;
      changed = true;
    }
    if (changed) drawCanvas();
  }, [demanda, usuario, drawCanvas]);

  // ResizeObserver for crisp DPR rendering
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const ro = new ResizeObserver(() => drawCanvas());
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [drawCanvas]);

  const undo = useCallback(() => {
    const cad = cadRef.current;
    if (cad.historyIndex <= 0) return;
    cad.historyIndex--;
    const parsed = JSON.parse(cad.history[cad.historyIndex]) as {
      objects: CroquiObject[];
      counters?: { vehicle: number; evidence: number };
    };
    cad.objects = parsed.objects;
    cad.counters = parsed.counters || { vehicle: 1, evidence: 1 };
    cad.selectedIds = [];
    saveAutoLocal();
    drawCanvas();
    bumpUi();
  }, [bumpUi, drawCanvas, saveAutoLocal]);

  const redo = useCallback(() => {
    const cad = cadRef.current;
    if (cad.historyIndex >= cad.history.length - 1) return;
    cad.historyIndex++;
    const parsed = JSON.parse(cad.history[cad.historyIndex]) as {
      objects: CroquiObject[];
      counters?: { vehicle: number; evidence: number };
    };
    cad.objects = parsed.objects;
    cad.counters = parsed.counters || { vehicle: 1, evidence: 1 };
    cad.selectedIds = [];
    saveAutoLocal();
    drawCanvas();
    bumpUi();
  }, [bumpUi, drawCanvas, saveAutoLocal]);

  const duplicateSelected = useCallback(() => {
    const cad = cadRef.current;
    if (cad.selectedIds.length === 0) return;
    const newIds: string[] = [];
    cad.selectedIds.forEach((id) => {
      const orig = cad.objects.find((o) => o.id === id);
      if (!orig) return;
      const copy: CroquiObject = JSON.parse(JSON.stringify(orig));
      copy.id = generateCroquiId();
      copy.x += 25;
      copy.y += 25;
      if (copy.isVehicle) copy.tag = `V${cad.counters.vehicle++}`;
      cad.objects.push(copy);
      newIds.push(copy.id);
    });
    cad.selectedIds = newIds;
    pushHistory();
    drawCanvas();
  }, [drawCanvas, pushHistory]);

  const deleteSelected = useCallback(() => {
    const cad = cadRef.current;
    if (cad.selectedIds.length === 0) return;
    cad.objects = cad.objects.filter(
      (o) => !cad.selectedIds.includes(o.id) || Boolean(o.locked)
    );
    cad.selectedIds = [];
    pushHistory();
    drawCanvas();
  }, [drawCanvas, pushHistory]);

  // Keyboard shortcuts while canvas/tab is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        interactionRef.current.spacePressed = true;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (cadRef.current.selectedIds.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key.toLowerCase() === 'v') {
        cadRef.current.tool = 'select';
        bumpUi();
      } else if (e.key.toLowerCase() === 'h') {
        cadRef.current.tool = 'pan';
        bumpUi();
      } else if (e.key === 'Escape') {
        interactionRef.current.polyPoints = [];
        interactionRef.current.calibratePoints = [];
        interactionRef.current.mode = null;
        setCalibrateModeBanner(false);
        cadRef.current.tool = 'select';
        drawCanvas();
        bumpUi();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        interactionRef.current.spacePressed = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [bumpUi, deleteSelected, drawCanvas, duplicateSelected, redo, undo]);

  const setTool = (toolName: ToolId) => {
    cadRef.current.tool = toolName;
    interactionRef.current.polyPoints = [];
    bumpUi();
    drawCanvas();
  };

  const addLibraryItemToCenter = (
    item: LibraryItemDef,
    layerId: string,
    viewOverride?: 'top' | 'side'
  ) => {
    const wrapper = wrapperRef.current;
    const cad = cadRef.current;
    const rect = wrapper?.getBoundingClientRect() || { width: 900, height: 600 };
    const center = screenToWorld(rect.width / 2, rect.height / 2, cad.camera);
    const ppm = cad.scale.ppm;

    const chosenView = viewOverride ?? defaultVehicleView;
    const isSide = Boolean(item.isVehicle && chosenView === 'side');
    const vehSpec =
      item.isVehicle && item.subtype in VEHICLE_TYPES
        ? VEHICLE_TYPES[item.subtype as VehicleSubtype]
        : null;

    const widthMeters = isSide && vehSpec ? vehSpec.l : item.w;
    const heightMeters = isSide && vehSpec ? vehSpec.h : item.h;

    const newObj: CroquiObject = {
      id: generateCroquiId(),
      type: 'symbol',
      subtype: item.subtype,
      name: item.name,
      layer: layerId,
      x: applyGridSnap(center.x, cad.grid, ppm),
      y: applyGridSnap(center.y, cad.grid, ppm),
      width: widthMeters * ppm,
      height: heightMeters * ppm,
      rotation: 0,
      fill: item.fill,
      stroke: item.stroke,
      strokeWidth: 1.5,
      opacity: 1,
      locked: false,
    };

    if (item.lineStyle) newObj.lineStyle = item.lineStyle;
    if (item.isVehicle) {
      newObj.isVehicle = true;
      newObj.tag = `V${cad.counters.vehicle++}`;
      newObj.model = item.name;
      newObj.plate = '';
      newObj.driver = '';
      newObj.sideMain = isSide;
      if (isSide && vehSpec) {
        newObj.topShape = { ratio: vehSpec.w / vehSpec.l, rotation: 0 };
      }
    }
    if (item.isEvidence) {
      newObj.isEvidence = true;
      newObj.desc = item.name;
      if (item.autoNumber) {
        newObj.tag = `${cad.counters.evidence++}`;
      } else if (item.subtype === 'ev-impact') {
        newObj.tag = 'PI';
      } else if (item.subtype === 'ev-ref') {
        newObj.tag = 'PR';
      }
    }

    cad.objects.push(newObj);
    cad.selectedIds = [newObj.id];
    cad.tool = 'select';
    pushHistory();
    drawCanvas();
  };

  const insertCustomSymbolToCenter = (
    sym: CroquiCustomSymbol,
    viewOverride?: 'top' | 'side'
  ) => {
    const cad = cadRef.current;
    const wrapper = wrapperRef.current;
    const rect = wrapper?.getBoundingClientRect() || { width: 900, height: 600 };
    const center = screenToWorld(rect.width / 2, rect.height / 2, cad.camera);
    const ppm = cad.scale.ppm;
    const isVeh = Boolean(sym.isVehicle || sym.category === 'vehicles');
    const isSide = Boolean(isVeh && (viewOverride ?? defaultVehicleView) === 'side');
    const chosenDataUrl =
      isSide && sym.sideDataUrl ? sym.sideDataUrl : sym.dataUrl;

    const obj: CroquiObject = {
      id: generateCroquiId(),
      type: 'custom-image',
      name: sym.name,
      layer:
        sym.layer ||
        (sym.category === 'roads'
          ? 'roads'
          : sym.category === 'signs'
            ? 'signs'
            : sym.category === 'vehicles'
              ? 'vehicles'
              : sym.category === 'evidence'
                ? 'evidence'
                : 'urban'),
      dataUrl: chosenDataUrl,
      customTopDataUrl: sym.dataUrl,
      customSideDataUrl: sym.sideDataUrl,
      recolorWhite: sym.recolorWhite ?? true,
      fill: sym.fill || '#3b82f6',
      stroke: sym.stroke || '#0f172a',
      x: applyGridSnap(center.x, cad.grid, ppm),
      y: applyGridSnap(center.y, cad.grid, ppm),
      width: (isSide ? Math.max(sym.w, sym.h) : sym.w) * ppm,
      height: (isSide ? Math.max(1.1, sym.w * 0.85) : sym.h) * ppm,
      rotation: 0,
      opacity: 1,
      locked: false,
    };

    if (isVeh) {
      obj.isVehicle = true;
      obj.tag = `V${cad.counters.vehicle++}`;
      obj.model = sym.name;
      obj.sideMain = isSide;
    } else if (sym.isEvidence || sym.category === 'evidence') {
      obj.isEvidence = true;
      obj.desc = sym.name;
      obj.tag = `${cad.counters.evidence++}`;
    }

    cad.objects.push(obj);
    cad.selectedIds = [obj.id];
    cad.tool = 'select';
    pushHistory();
    drawCanvas();
  };

  const insertRegisteredVehicle = (
    veiculo: Veiculo,
    index: number,
    viewOverride?: 'top' | 'side'
  ) => {
    const cad = cadRef.current;
    const useSide = (viewOverride ?? defaultVehicleView) === 'side';
    const existing = cad.objects.find(
      (o) =>
        o.isVehicle &&
        (o.veiculoOrdem === veiculo.ordemveiculo || o.tag === `V${index + 1}`)
    );
    if (existing) {
      if (Boolean(existing.sideMain) !== useSide) {
        setVehicleSideView(existing, useSide);
        pushHistory();
      }
      cad.selectedIds = [existing.id];
      drawCanvas();
      bumpUi();
      onNotify(
        `Veículo V${index + 1} selecionado em ${useSide ? 'Vista Lateral' : 'Vista Superior'}.`
      );
      return;
    }

    const wrapper = wrapperRef.current;
    const rect = wrapper?.getBoundingClientRect() || { width: 900, height: 600 };
    const center = screenToWorld(rect.width / 2, rect.height / 2, cad.camera);
    const obj = createVehicleCroquiObject({
      veiculo,
      index,
      ppm: cad.scale.ppm,
      x: applyGridSnap(center.x + (index % 3) * 35, cad.grid, cad.scale.ppm),
      y: applyGridSnap(center.y + (index % 2) * 35, cad.grid, cad.scale.ppm),
      rotation: useSide ? 0 : 90,
      sideView: useSide,
    });
    cad.objects.push(obj);
    cad.selectedIds = [obj.id];
    cad.counters.vehicle = Math.max(cad.counters.vehicle, veiculosDemanda.length + 1);
    cad.tool = 'select';
    pushHistory();
    drawCanvas();
  };

  const insertAllRegisteredVehicles = () => {
    const cad = cadRef.current;
    if (veiculosDemanda.length === 0) {
      onNotify('Nenhum veículo cadastrado nesta demanda.', 'error');
      return;
    }
    const useSide = defaultVehicleView === 'side';
    let added = 0;
    veiculosDemanda.forEach((v, idx) => {
      const exists = cad.objects.some(
        (o) =>
          o.isVehicle &&
          (o.veiculoOrdem === v.ordemveiculo || o.tag === `V${idx + 1}`)
      );
      if (!exists) {
        const obj = createVehicleCroquiObject({
          veiculo: v,
          index: idx,
          ppm: cad.scale.ppm,
          x: (-4 + idx * 5) * cad.scale.ppm,
          y: (idx % 2 === 0 ? 1.8 : -1.8) * cad.scale.ppm,
          rotation: useSide ? 0 : idx % 2 === 0 ? 90 : -90,
          sideView: useSide,
        });
        cad.objects.push(obj);
        added++;
      }
    });
    cad.counters.vehicle = Math.max(cad.counters.vehicle, veiculosDemanda.length + 1);
    if (added > 0) {
      pushHistory();
      centerCameraOnScene();
      onNotify(`${added} veículo(s) cadastrado(s) inserido(s) no croqui.`);
    } else {
      onNotify('Todos os veículos cadastrados já estão presentes no croqui.');
    }
  };

  const handleGenerateFromFichaAi = useCallback(
    async (overrideFicha?: FichaLocalPdfAttachment | null) => {
      if (!demanda) return;
      const activeFicha = overrideFicha !== undefined ? overrideFicha : fichaLocalPdf;
      setGeneratingCroquiAi(true);
      try {
        const scene = await api.gerarCroquiIa({
          demandaObj: demanda,
          veiculos: veiculosDemanda,
          danos: danosDemanda,
          tipoExame: tipoObj?.descricao,
          fichaLocalPdfDataUrl: activeFicha?.dataUrl,
          fichaExtraction: activeFicha?.extraction,
          promptComplementar: aiExtraPrompt.trim() || undefined,
        });

        const cad = cadRef.current;
        const ppm = scene.scalePpm || cad.scale.ppm || 40;
        cad.scale.ppm = ppm;
        const built = convertAiSceneToObjects({
          scene,
          veiculos: veiculosDemanda,
          ppm,
        });
        setLastAiSummary(scene.resumoCenario);
        applyObjectsWithReportOverlay(built.objects, built.counters);
        onNotify(
          activeFicha
            ? 'Croqui editável gerado com base na Ficha de Local e veículos cadastrados.'
            : 'Croqui editável gerado com base nos dados e veículos da demanda.'
        );
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Falha ao gerar croqui com IA.',
          'error'
        );
      } finally {
        setGeneratingCroquiAi(false);
      }
    },
    [
      aiExtraPrompt,
      applyObjectsWithReportOverlay,
      danosDemanda,
      demanda,
      fichaLocalPdf,
      onNotify,
      tipoObj?.descricao,
      veiculosDemanda,
    ]
  );

  // If user arrives at Croqui with a Ficha de Local already attached and no saved croqui yet, build editable elements automatically
  useEffect(() => {
    if (!demanda || !demandaCode) return;
    if (!projectLoadedRef.current || loadedDemandaRef.current !== demandaCode) return;
    if (hadSavedOnLoadRef.current) return;
    if (!fichaLocalPdf || (!fichaLocalPdf.dataUrl && !fichaLocalPdf.extraction)) return;
    if (generatingCroquiAi) return;
    const key = `${demandaCode}:${fichaLocalPdf.fileName}`;
    if (autoGeneratedKeyRef.current === key) return;
    autoGeneratedKeyRef.current = key;
    void handleGenerateFromFichaAi(fichaLocalPdf);
  }, [demanda, demandaCode, fichaLocalPdf, generatingCroquiAi, handleGenerateFromFichaAi, saveStatus]);

  const handleResetLocalBase = () => {
    if (!demanda) return;
    const base = buildLocalBaseCroquiObjects({
      demanda,
      veiculos: veiculosDemanda,
      danos: danosDemanda,
      fichaExtraction: fichaLocalPdf?.extraction,
      ppm: cadRef.current.scale.ppm,
    });
    setLastAiSummary(null);
    applyObjectsWithReportOverlay(base.objects, base.counters);
    onNotify('Base editável reconstituída com a pista e veículos cadastrados.');
  };

  const handleAttachFichaPdf = async (file: File | null | undefined) => {
    if (!file) return;
    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      onNotify('Selecione um arquivo PDF (.pdf) válido para a Ficha de Local.', 'error');
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo PDF local.'));
        reader.readAsDataURL(file);
      });
      const nextAttachment: FichaLocalPdfAttachment = {
        fileName: file.name,
        dataUrl,
        extraction: fichaLocalPdf?.extraction,
      };
      onChangeFichaLocalPdf(nextAttachment);
      autoGeneratedKeyRef.current = `${demandaCode}:${file.name}`;
      onNotify(`Ficha de Local "${file.name}" vinculada. Gerando elementos editáveis...`);
      void handleGenerateFromFichaAi(nextAttachment);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erro ao carregar PDF.',
        'error'
      );
    } finally {
      if (fichaInputRef.current) fichaInputRef.current.value = '';
    }
  };

  const triggerRealisticCroquiRender = useCallback(
    async (
      baseDataUrl: string,
      opts?: {
        stylePreset?: 'aerial-photo' | '3d-forensic';
        highQuality?: boolean;
        customPrompt?: string;
      }
    ) => {
      if (!demanda || !baseDataUrl) return;
      setGeneratingRealistic(true);
      setRealisticError('');
      try {
        const cad = cadRef.current;
        const vehicleDescriptions = cad.objects
          .filter((o) => o.isVehicle)
          .map((o) => {
            const viewTxt = o.sideMain ? 'vista lateral' : 'vista superior';
            return `- ${o.tag || 'Veículo'}: ${o.model || o.name || 'Veículo'} | Cor hex: ${o.fill || '#3b82f6'} | Placa: ${o.plate || 'N/I'} | Posição (${(o.x / cad.scale.ppm).toFixed(1)}m, ${(o.y / cad.scale.ppm).toFixed(1)}m) | ${viewTxt}`;
          });

        const res = await api.gerarCroquiRealistaIa({
          baseCroquiImageDataUrl: baseDataUrl,
          demandaObj: demanda,
          veiculos: veiculosDemanda,
          tipoExame: tipoObj?.descricao,
          sceneSummary: lastAiSummary || undefined,
          vehicleDescriptions,
          stylePreset: opts?.stylePreset ?? realisticStylePreset,
          customPrompt:
            (opts?.customPrompt !== undefined
              ? opts.customPrompt
              : realisticCustomPrompt
            ).trim() || undefined,
          highQuality: opts?.highQuality ?? realisticHighQuality,
        });
        setRealisticImageUrl(res.imageDataUrl);
        setRealisticModelUsed(res.modelUsed);
        setLandscapeViewMode('realistic');
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Falha ao gerar o croqui com imagens realistas.';
        setRealisticError(msg);
      } finally {
        setGeneratingRealistic(false);
      }
    },
    [
      demanda,
      lastAiSummary,
      realisticCustomPrompt,
      realisticHighQuality,
      realisticStylePreset,
      tipoObj?.descricao,
      veiculosDemanda,
    ]
  );

  const openLandscapeFinalizeModal = () => {
    const cad = cadRef.current;
    const renderState: CroquiRenderContextState = {
      objects: cad.objects,
      selectedIds: [],
      layers: cad.layers,
      camera: cad.camera,
      scale: cad.scale,
      grid: cad.grid,
      background: cad.background,
      report: cad.report,
      textures: cad.textures,
      tool: 'select',
    };
    const expCanvas = generateLandscapeExportCanvas(renderState, {
      scaleFactor: exportScale,
      includeGrid: exportIncludeGrid,
    });
    const baseDataUrl = expCanvas.toDataURL('image/png');
    setLandscapeDimensions({ w: expCanvas.width, h: expCanvas.height });
    setLandscapePreviewUrl(baseDataUrl);
    setRealisticImageUrl('');
    setRealisticError('');
    setLandscapeViewMode('realistic');
    setLandscapeModalOpen(true);

    // Prepare compact <= 1.5MB PNG reference for Gemini image-to-image rendering
    const aiRefCanvas = generateLandscapeExportCanvas(renderState, {
      scaleFactor: 1,
      includeGrid: false,
    });
    const aiRefDataUrl = aiRefCanvas.toDataURL('image/png');
    void triggerRealisticCroquiRender(aiRefDataUrl);
  };

  useEffect(() => {
    if (!landscapeModalOpen) return;
    const cad = cadRef.current;
    const renderState: CroquiRenderContextState = {
      objects: cad.objects,
      selectedIds: [],
      layers: cad.layers,
      camera: cad.camera,
      scale: cad.scale,
      grid: cad.grid,
      background: cad.background,
      report: cad.report,
      textures: cad.textures,
      tool: 'select',
    };
    const expCanvas = generateLandscapeExportCanvas(renderState, {
      scaleFactor: exportScale,
      includeGrid: exportIncludeGrid,
    });
    setLandscapeDimensions({ w: expCanvas.width, h: expCanvas.height });
    setLandscapePreviewUrl(expCanvas.toDataURL('image/png'));
  }, [landscapeModalOpen, exportScale, exportIncludeGrid]);

  const convertDataUrlToFormat = async (
    srcDataUrl: string,
    format: 'png' | 'jpg'
  ): Promise<string> => {
    if (format === 'png' && srcDataUrl.startsWith('data:image/png')) {
      return srcDataUrl;
    }
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao converter imagem.'));
      el.src = srcDataUrl;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || 1600;
    c.height = img.naturalHeight || 900;
    const ctx = c.getContext('2d');
    if (!ctx) return srcDataUrl;
    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return format === 'jpg'
      ? c.toDataURL('image/jpeg', 0.92)
      : c.toDataURL('image/png');
  };

  const handleDownloadLandscape = async (format: 'png' | 'jpg' | 'svg') => {
    const cad = cadRef.current;
    const renderState: CroquiRenderContextState = {
      objects: cad.objects,
      selectedIds: [],
      layers: cad.layers,
      camera: cad.camera,
      scale: cad.scale,
      grid: cad.grid,
      background: cad.background,
      report: cad.report,
      textures: cad.textures,
      tool: 'select',
    };
    const safeDemanda = (demandaCode || 'croqui').replace(/[^0-9A-Za-z_-]/g, '_');
    const a = document.createElement('a');
    if (format === 'svg') {
      const svgText = exportLandscapeSvg(renderState, {
        scaleFactor: exportScale,
        includeGrid: exportIncludeGrid,
      });
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `Croqui_${safeDemanda}_Paisagem.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    let dataUrl: string;
    let suffix = 'Paisagem';
    if (landscapeViewMode === 'realistic' && realisticImageUrl) {
      dataUrl = await convertDataUrlToFormat(realisticImageUrl, format);
      suffix = 'Realista_Paisagem';
    } else {
      dataUrl = exportLandscapeDataUrl(renderState, format, {
        scaleFactor: exportScale,
        includeGrid: exportIncludeGrid,
      });
    }
    a.href = dataUrl;
    a.download = `Croqui_${safeDemanda}_${suffix}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveLandscapeGaleria = async () => {
    if (!demanda) return;
    setSavingToGaleria(true);
    try {
      const safeDemanda = (demandaCode || 'croqui').replace(/[^0-9A-Za-z_-]/g, '_');
      if (landscapeViewMode === 'realistic' && realisticImageUrl) {
        let dataUrl = realisticImageUrl;
        let ext = realisticImageUrl.startsWith('data:image/jpeg') ? 'jpg' : 'png';
        if (dataUrl.length > 2_400_000) {
          dataUrl = await convertDataUrlToFormat(dataUrl, 'jpg');
          ext = 'jpg';
        }
        await onSaveCroquiToGaleria({
          demandaCode: demanda.demanda,
          dataUrl,
          nomeArquivo: `Croqui_${safeDemanda}_Realista_Paisagem.${ext}`,
          legenda: `Croqui ilustrativo realista em formato paisagem (Demanda ${demanda.demanda}).`,
        });
        setLandscapeModalOpen(false);
        return;
      }

      const cad = cadRef.current;
      const renderState: CroquiRenderContextState = {
        objects: cad.objects,
        selectedIds: [],
        layers: cad.layers,
        camera: cad.camera,
        scale: cad.scale,
        grid: cad.grid,
        background: cad.background,
        report: cad.report,
        textures: cad.textures,
        tool: 'select',
      };
      let dataUrl = exportLandscapeDataUrl(renderState, 'png', {
        scaleFactor: Math.min(2, exportScale),
        includeGrid: exportIncludeGrid,
      });
      let ext = 'png';
      if (dataUrl.length > 2_400_000) {
        dataUrl = exportLandscapeDataUrl(renderState, 'jpg', {
          scaleFactor: Math.min(2, exportScale),
          includeGrid: exportIncludeGrid,
        });
        ext = 'jpg';
      }
      await onSaveCroquiToGaleria({
        demandaCode: demanda.demanda,
        dataUrl,
        nomeArquivo: `Croqui_${safeDemanda}_Paisagem.${ext}`,
        legenda: `Croqui ilustrativo do local da perícia (Demanda ${demanda.demanda}).`,
      });
      setLandscapeModalOpen(false);
    } finally {
      setSavingToGaleria(false);
    }
  };

  const toggleReportObjectVisible = (kind: 'stamp' | 'legend') => {
    const cad = cadRef.current;
    const existing = cad.objects.filter((o) => o.type === kind);
    const key = kind === 'stamp' ? 'stampGeom' : 'legendGeom';
    if (existing.length === 0) {
      const o = createReportObject(kind, cad.camera, cad.objects, cad.report);
      cad.objects.push(o);
      cad.selectedIds = [o.id];
    } else {
      const f = existing[0];
      cad.report[key] = {
        x: f.x,
        y: f.y,
        width: f.width,
        rotation: f.rotation || 0,
      };
      const ids = new Set(existing.map((o) => o.id));
      cad.objects = cad.objects.filter((o) => !ids.has(o.id));
      cad.selectedIds = cad.selectedIds.filter((id) => !ids.has(id));
    }
    syncReportObjects(cad.objects, cad.report);
    pushHistory();
    drawCanvas();
  };

  const rotateReportObject90 = (kind: 'stamp' | 'legend') => {
    const cad = cadRef.current;
    const o = cad.objects.find((x) => x.type === kind);
    if (!o) return;
    o.rotation = (((((o.rotation || 0) + 90) + 180) % 360) + 360) % 360 - 180;
    pushHistory();
    drawCanvas();
  };

  // Canvas pointer handlers
  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const inter = interactionRef.current;
    const cad = cadRef.current;
    inter.touches.set(e.pointerId, pt);

    if (inter.touches.size === 2) {
      const pts = Array.from(inter.touches.values());
      inter.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      inter.pinchStartZoom = cad.camera.zoom;
      inter.pinchCenter = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      inter.mode = 'pinch';
      return;
    }

    inter.isPointerDown = true;
    inter.startScreen = pt;
    inter.lastScreen = pt;
    const world = screenToWorld(pt.x, pt.y, cad.camera);
    inter.startWorld = world;
    inter.currentWorld = world;

    if (e.button === 1 || inter.spacePressed || cad.tool === 'pan') {
      inter.mode = 'pan';
      return;
    }

    if (inter.mode === 'calibrate') {
      if (inter.calibratePoints.length === 0) {
        inter.calibratePoints.push(world);
      } else {
        const p1 = inter.calibratePoints[0];
        const distPx = Math.hypot(world.x - p1.x, world.y - p1.y);
        inter.calibratePoints = [];
        inter.mode = null;
        setCalibrateModeBanner(false);
        if (distPx > 5) {
          setCalibrateModal({ distPx, metersInput: '3.50' });
        }
      }
      drawCanvas();
      return;
    }

    if (cad.tool === 'select') {
      if (cad.selectedIds.length === 1) {
        const selObj = cad.objects.find((o) => o.id === cad.selectedIds[0]);
        if (selObj) {
          const handle = hitTestHandles(world.x, world.y, selObj, cad.camera.zoom);
          if (handle) {
            inter.mode = handle === 'rotate' ? 'rotate' : 'resize';
            inter.activeHandle = handle;
            inter.initialObjectsState = [{ ...selObj }];
            return;
          }
        }
      }

      const visibleLayerIds = new Set(
        cad.layers.filter((l) => l.visible).map((l) => l.id)
      );
      const lockedLayerIds = new Set(
        cad.layers.filter((l) => l.locked).map((l) => l.id)
      );

      let hitObj: CroquiObject | null = null;
      for (let i = cad.objects.length - 1; i >= 0; i--) {
        const o = cad.objects[i];
        if (
          visibleLayerIds.has(o.layer) &&
          !lockedLayerIds.has(o.layer) &&
          hitTestObject(world.x, world.y, o, cad.camera.zoom)
        ) {
          hitObj = o;
          break;
        }
      }

      if (hitObj) {
        if (e.shiftKey) {
          if (cad.selectedIds.includes(hitObj.id)) {
            cad.selectedIds = cad.selectedIds.filter((id) => id !== hitObj!.id);
          } else {
            cad.selectedIds.push(hitObj.id);
          }
        } else if (!cad.selectedIds.includes(hitObj.id)) {
          cad.selectedIds = [hitObj.id];
        }
        inter.mode = 'drag';
        inter.initialObjectsState = cad.selectedIds
          .map((id) => cad.objects.find((item) => item.id === id))
          .filter((x): x is CroquiObject => Boolean(x))
          .map((o) => ({ ...o }));
        bumpUi();
        drawCanvas();
        return;
      }

      if (cad.background.image && !cad.background.locked) {
        inter.mode = 'drag-bg';
        inter.initialBgPos = { x: cad.background.x, y: cad.background.y };
        return;
      }

      cad.selectedIds = [];
      inter.mode = 'marquee';
      bumpUi();
      drawCanvas();
      return;
    }

    if (cad.tool === 'text') {
      const snapped = {
        x: applyGridSnap(world.x, cad.grid, cad.scale.ppm),
        y: applyGridSnap(world.y, cad.grid, cad.scale.ppm),
      };
      inter.isPointerDown = false;
      setTextModalInput('VIA PRINCIPAL');
      setTextModal({
        title: 'Inserir Texto / Identificação Técnica',
        initialValue: 'VIA PRINCIPAL',
        onConfirm: (val) => {
          if (!val.trim()) return;
          const txtObj: CroquiObject = {
            id: generateCroquiId(),
            type: 'text',
            layer: 'texts',
            text: val.trim(),
            x: snapped.x,
            y: snapped.y,
            width: 100,
            height: 30,
            rotation: 0,
            fontSize: 15,
            fontFamily: 'Inter, sans-serif',
            bold: true,
            italic: false,
            underline: false,
            textAlign: 'center',
            hasBg: true,
            fill: '#0f172a',
            stroke: '#0f172a',
            opacity: 1,
          };
          cadRef.current.objects.push(txtObj);
          cadRef.current.selectedIds = [txtObj.id];
          cadRef.current.tool = 'select';
          pushHistory();
          drawCanvas();
        },
      });
      return;
    }

    if (cad.tool === 'polygon') {
      const ptSnap = {
        x: applyGridSnap(world.x, cad.grid, cad.scale.ppm),
        y: applyGridSnap(world.y, cad.grid, cad.scale.ppm),
      };
      inter.polyPoints.push(ptSnap);
      drawCanvas();
      return;
    }

    const sx = applyGridSnap(world.x, cad.grid, cad.scale.ppm);
    const sy = applyGridSnap(world.y, cad.grid, cad.scale.ppm);
    inter.mode = 'draw';

    if (cad.tool === 'freehand') {
      inter.tempObject = {
        id: generateCroquiId(),
        type: 'freehand',
        layer: 'evidence',
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        rotation: 0,
        points: [{ x: world.x, y: world.y }],
        stroke: '#dc2626',
        strokeWidth: 2.5,
        opacity: 1,
      };
    } else if (cad.tool.startsWith('dim-')) {
      inter.tempObject = {
        id: generateCroquiId(),
        type: 'dimension',
        dimMode: cad.tool as 'dim-h' | 'dim-v' | 'dim-free',
        layer: 'dimensions',
        x: sx,
        y: sy,
        width: 1,
        height: 24,
        rotation: cad.tool === 'dim-v' ? 90 : 0,
        stroke: '#dc2626',
        decimals: 2,
        keepHorizontal: true,
        manualText: '',
        opacity: 1,
      };
    } else {
      inter.tempObject = {
        id: generateCroquiId(),
        type: cad.tool as 'rect' | 'circle' | 'line' | 'dashed' | 'arrow' | 'arc',
        layer: 'roads',
        x: sx,
        y: sy,
        width: 1,
        height: 1,
        rotation: 0,
        fill: '#cbd5e1',
        noFill:
          cad.tool === 'line' ||
          cad.tool === 'dashed' ||
          cad.tool === 'arrow' ||
          cad.tool === 'arc',
        stroke: '#0f172a',
        strokeWidth: 2,
        opacity: 1,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const inter = interactionRef.current;
    const cad = cadRef.current;

    if (inter.touches.has(e.pointerId)) {
      inter.touches.set(e.pointerId, pt);
    }

    const world = screenToWorld(pt.x, pt.y, cad.camera);
    inter.currentWorld = world;
    setCoordsLabel({
      x: `${(world.x / cad.scale.ppm).toFixed(2)}m`,
      y: `${(world.y / cad.scale.ppm).toFixed(2)}m`,
    });

    if (inter.mode === 'pinch' && inter.touches.size === 2) {
      const pts = Array.from(inter.touches.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const newCenter = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      const factor = dist / (inter.pinchStartDist || 1);
      const newZoom = Math.min(5, Math.max(0.15, inter.pinchStartZoom * factor));
      const worldBefore = screenToWorld(
        inter.pinchCenter.x,
        inter.pinchCenter.y,
        cad.camera
      );
      cad.camera.zoom = newZoom;
      cad.camera.x = newCenter.x - worldBefore.x * newZoom;
      cad.camera.y = newCenter.y - worldBefore.y * newZoom;
      inter.pinchCenter = newCenter;
      drawCanvas();
      bumpUi();
      return;
    }

    if (inter.mode === 'calibrate') {
      drawCanvas();
      return;
    }

    if (cad.tool === 'polygon' && inter.polyPoints.length > 0) {
      drawCanvas();
      return;
    }

    if (!inter.isPointerDown) return;

    const dxScreen = pt.x - inter.lastScreen.x;
    const dyScreen = pt.y - inter.lastScreen.y;
    inter.lastScreen = pt;

    if (inter.mode === 'pan') {
      cad.camera.x += dxScreen;
      cad.camera.y += dyScreen;
      drawCanvas();
      return;
    }

    if (inter.mode === 'drag-bg') {
      cad.background.x += dxScreen / cad.camera.zoom;
      cad.background.y += dyScreen / cad.camera.zoom;
      drawCanvas();
      return;
    }

    if (inter.mode === 'drag' && inter.initialObjectsState) {
      const dxW = world.x - inter.startWorld.x;
      const dyW = world.y - inter.startWorld.y;
      inter.snapGuides = [];

      inter.initialObjectsState.forEach((initObj, idx) => {
        const target = cad.objects.find((o) => o.id === initObj.id);
        if (!target || target.locked) return;

        let nx = applyGridSnap(initObj.x + dxW, cad.grid, cad.scale.ppm);
        let ny = applyGridSnap(initObj.y + dyW, cad.grid, cad.scale.ppm);

        if (idx === 0) {
          const tol = 6 / cad.camera.zoom;
          for (const other of cad.objects) {
            if (cad.selectedIds.includes(other.id)) continue;
            if (Math.abs(nx - other.x) < tol) {
              nx = other.x;
              inter.snapGuides.push({ type: 'v', pos: other.x });
            }
            if (Math.abs(ny - other.y) < tol) {
              ny = other.y;
              inter.snapGuides.push({ type: 'h', pos: other.y });
            }
          }
        }
        target.x = nx;
        target.y = ny;
      });
      bumpUi();
      drawCanvas();
      return;
    }

    if (inter.mode === 'rotate' && inter.initialObjectsState) {
      const obj = cad.objects.find((o) => o.id === cad.selectedIds[0]);
      if (obj) {
        let deg =
          (Math.atan2(world.y - obj.y, world.x - obj.x) * 180) / Math.PI + 90;
        const step = cad.rotSnap || 1;
        deg = Math.round(deg / step) * step;
        obj.rotation = (((deg + 180) % 360) + 360) % 360 - 180;
        bumpUi();
        drawCanvas();
      }
      return;
    }

    if (
      inter.mode === 'resize' &&
      inter.initialObjectsState &&
      inter.activeHandle
    ) {
      const init = inter.initialObjectsState[0];
      const obj = cad.objects.find((o) => o.id === init.id);
      if (obj) {
        const h = inter.activeHandle;
        const hasE = h.includes('e');
        const hasW = h.includes('w');
        const hasN = h.includes('n');
        const hasS = h.includes('s');
        const horiz = hasE || hasW;
        const vert = hasN || hasS;
        const fromCenter = Boolean(e.altKey);
        const hw0 = init.width / 2;
        const hh0 = init.height / 2;

        const local = worldToLocal(world.x, world.y, init);
        const grab = worldToLocal(inter.startWorld.x, inter.startWorld.y, init);
        const px = local.x - (grab.x - (hasE ? hw0 : hasW ? -hw0 : 0));
        const py = local.y - (grab.y - (hasS ? hh0 : hasN ? -hh0 : 0));

        let newW = init.width;
        let newH = init.height;
        if (horiz)
          newW = fromCenter ? Math.abs(px) * 2 : hasE ? px + hw0 : hw0 - px;
        if (vert)
          newH = fromCenter ? Math.abs(py) * 2 : hasS ? py + hh0 : hh0 - py;
        newW = Math.max(8, newW);
        newH = Math.max(8, newH);

        if (isReportObject(obj)) {
          const base = reportBaseSize(obj.type as 'stamp' | 'legend', cad.objects);
          const ratio = base.h / base.w;
          if (!horiz) newW = newH / ratio;
          else if (vert) newW = Math.max(newW, newH / ratio);
          newW = Math.max(60, newW);
          newH = newW * ratio;
        }

        if (
          cad.grid.snap &&
          obj.type !== 'dimension' &&
          !isReportObject(obj)
        ) {
          const step = cad.grid.stepMeters * cad.scale.ppm * 0.5;
          newW = Math.max(step, Math.round(newW / step) * step);
          newH = Math.max(step, Math.round(newH / step) * step);
        }

        const heightEditable =
          obj.type !== 'dimension' &&
          obj.type !== 'line' &&
          obj.type !== 'dashed' &&
          obj.type !== 'arrow';
        const finalH = heightEditable ? newH : init.height;

        let cx = 0;
        let cy = 0;
        if (!fromCenter) {
          if (horiz) cx = hasE ? -hw0 + newW / 2 : hw0 - newW / 2;
          if (vert && heightEditable)
            cy = hasS ? -hh0 + finalH / 2 : hh0 - finalH / 2;
        }
        const rad = ((init.rotation || 0) * Math.PI) / 180;
        obj.x = init.x + cx * Math.cos(rad) - cy * Math.sin(rad);
        obj.y = init.y + cx * Math.sin(rad) + cy * Math.cos(rad);
        obj.width = newW;
        if (heightEditable) obj.height = newH;
        bumpUi();
        drawCanvas();
      }
      return;
    }

    if (inter.mode === 'draw' && inter.tempObject) {
      const t = inter.tempObject;
      const sx = applyGridSnap(inter.startWorld.x, cad.grid, cad.scale.ppm);
      const sy = applyGridSnap(inter.startWorld.y, cad.grid, cad.scale.ppm);
      const ex = applyGridSnap(world.x, cad.grid, cad.scale.ppm);
      const ey = applyGridSnap(world.y, cad.grid, cad.scale.ppm);

      if (t.type === 'freehand' && t.points) {
        t.points.push({ x: world.x, y: world.y });
      } else if (t.type === 'dimension') {
        if (t.dimMode === 'dim-h') {
          t.x = (sx + ex) / 2;
          t.y = sy;
          t.width = Math.max(10, Math.abs(ex - sx));
          t.rotation = 0;
        } else if (t.dimMode === 'dim-v') {
          t.x = sx;
          t.y = (sy + ey) / 2;
          t.width = Math.max(10, Math.abs(ey - sy));
          t.rotation = 90;
        } else {
          t.x = (sx + ex) / 2;
          t.y = (sy + ey) / 2;
          t.width = Math.max(10, Math.hypot(ex - sx, ey - sy));
          t.rotation = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI;
        }
      } else if (
        t.type === 'line' ||
        t.type === 'dashed' ||
        t.type === 'arrow'
      ) {
        t.x = (sx + ex) / 2;
        t.y = (sy + ey) / 2;
        t.width = Math.max(10, Math.hypot(ex - sx, ey - sy));
        t.height = 12;
        t.rotation = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI;
      } else {
        t.x = (sx + ex) / 2;
        t.y = (sy + ey) / 2;
        t.width = Math.max(10, Math.abs(ex - sx));
        t.height = Math.max(10, Math.abs(ey - sy));
      }
      drawCanvas();
      return;
    }

    if (inter.mode === 'marquee') {
      drawCanvas();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const inter = interactionRef.current;
    const cad = cadRef.current;
    inter.touches.delete(e.pointerId);
    if (inter.touches.size === 0 && inter.mode === 'pinch') {
      inter.mode = null;
    }
    if (!inter.isPointerDown) return;
    inter.isPointerDown = false;
    inter.snapGuides = [];

    if (
      inter.mode === 'drag' ||
      inter.mode === 'rotate' ||
      inter.mode === 'resize'
    ) {
      pushHistory();
    }

    if (inter.mode === 'marquee') {
      const x1 = Math.min(inter.startWorld.x, inter.currentWorld.x);
      const x2 = Math.max(inter.startWorld.x, inter.currentWorld.x);
      const y1 = Math.min(inter.startWorld.y, inter.currentWorld.y);
      const y2 = Math.max(inter.startWorld.y, inter.currentWorld.y);
      const visibleLayers = new Set(
        cad.layers.filter((l) => l.visible && !l.locked).map((l) => l.id)
      );
      cad.selectedIds = cad.objects
        .filter(
          (o) =>
            visibleLayers.has(o.layer) &&
            o.x >= x1 &&
            o.x <= x2 &&
            o.y >= y1 &&
            o.y <= y2
        )
        .map((o) => o.id);
      bumpUi();
    }

    if (inter.mode === 'draw' && inter.tempObject) {
      const t = inter.tempObject;
      if (t.type === 'freehand' && t.points && t.points.length > 2) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        t.points.forEach((p) => {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        });
        t.x = (minX + maxX) / 2;
        t.y = (minY + maxY) / 2;
        t.width = Math.max(12, maxX - minX);
        t.height = Math.max(12, maxY - minY);
        t.points = t.points.map((p) => ({ x: p.x - t.x, y: p.y - t.y }));
        cad.objects.push(t);
        cad.selectedIds = [t.id];
        pushHistory();
      } else if (t.width > 8 || t.height > 8) {
        cad.objects.push(t);
        cad.selectedIds = [t.id];
        if (t.type !== 'freehand') cad.tool = 'select';
        pushHistory();
      }
      inter.tempObject = null;
      bumpUi();
    }

    if (inter.mode !== 'calibrate') {
      inter.mode = null;
    }
    drawCanvas();
  };

  const handleDoubleClick = () => {
    const inter = interactionRef.current;
    const cad = cadRef.current;
    if (cad.tool === 'polygon' && inter.polyPoints.length >= 3) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      inter.polyPoints.forEach((p) => {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      });
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const polyObj: CroquiObject = {
        id: generateCroquiId(),
        type: 'polygon',
        layer: 'urban',
        x: cx,
        y: cy,
        width: Math.max(16, maxX - minX),
        height: Math.max(16, maxY - minY),
        rotation: 0,
        points: inter.polyPoints.map((p) => ({ x: p.x - cx, y: p.y - cy })),
        fill: '#cbd5e1',
        stroke: '#334155',
        strokeWidth: 2,
        opacity: 1,
      };
      inter.polyPoints = [];
      cad.objects.push(polyObj);
      cad.selectedIds = [polyObj.id];
      cad.tool = 'select';
      pushHistory();
      drawCanvas();
      return;
    }

    if (cad.selectedIds.length === 1) {
      const obj = cad.objects.find((o) => o.id === cad.selectedIds[0]);
      if (obj && (obj.type === 'stamp' || obj.type === 'legend')) {
        setRightTab('stamp');
        bumpUi();
        return;
      }
      if (obj && obj.type === 'text') {
        setTextModalInput(obj.text || '');
        setTextModal({
          title: 'Editar Texto Técnico',
          initialValue: obj.text || '',
          onConfirm: (val) => {
            obj.text = val;
            pushHistory();
            drawCanvas();
          },
        });
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const cad = cadRef.current;
    const worldBefore = screenToWorld(pt.x, pt.y, cad.camera);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const newZoom = Math.min(5, Math.max(0.15, cad.camera.zoom * factor));
    cad.camera.zoom = newZoom;
    cad.camera.x = pt.x - worldBefore.x * newZoom;
    cad.camera.y = pt.y - worldBefore.y * newZoom;
    drawCanvas();
    bumpUi();
  };

  // Upload handlers
  const handleBgImageUpload = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler imagem de fundo.'));
        reader.readAsDataURL(file);
      });
      const dataUrl =
        rawDataUrl.length > 650_000
          ? await compressImageIfNeeded(rawDataUrl)
          : rawDataUrl;
      const img = new Image();
      img.onload = () => {
        const cad = cadRef.current;
        cad.background = {
          image: img,
          dataUrl,
          x: 0,
          y: 0,
          width: img.width,
          height: img.height,
          scale: Math.min(1, 1000 / Math.max(img.width, img.height)),
          rotation: 0,
          opacity: 0.65,
          locked: false,
        };
        drawCanvas();
        bumpUi();
        void saveProjectNow();
        onNotify('Imagem aérea / planta de fundo carregada e salva no croqui.');
      };
      img.src = dataUrl;
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Imagem de fundo inválida.',
        'error'
      );
    } finally {
      if (bgFileInputRef.current) bgFileInputRef.current.value = '';
    }
  };

  const handleCustomSymbolUpload = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await prepareVehicleImagePng(file);
      const sym: CroquiCustomSymbol = {
        id: `sym_${Date.now().toString(36)}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: 'urban',
        layer: 'urban',
        w: 3.0,
        h: 3.0,
        fill: '#3b82f6',
        stroke: '#0f172a',
        recolorWhite: true,
        isCustom: true,
        dataUrl,
      };
      const updated = [...assetsRef.current.customSymbols, sym];
      insertCustomSymbolToCenter(sym);
      await saveAssetsBundle(
        assetsRef.current.vehicleImages,
        updated,
        `Elemento "${sym.name}" salvo na biblioteca e inserido no croqui.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Elemento personalizado inválido.',
        'error'
      );
    } finally {
      if (customSymInputRef.current) customSymInputRef.current.value = '';
    }
  };

  const handleSaveNewElementFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newElName.trim();
    if (!cleanName) {
      onNotify('Informe o nome do novo elemento.', 'error');
      return;
    }
    const wMeters = Math.max(0.2, parseFloat(newElW.replace(',', '.')) || 2);
    const hMeters = Math.max(0.2, parseFloat(newElH.replace(',', '.')) || 2);
    const layerId =
      newElCategory === 'roads'
        ? 'roads'
        : newElCategory === 'signs'
          ? 'signs'
          : newElCategory === 'vehicles'
            ? 'vehicles'
            : newElCategory === 'evidence'
              ? 'evidence'
              : 'urban';

    if (newElShapeMode !== 'image') {
      // Create editable geometric vector shape directly onto canvas
      const cad = cadRef.current;
      const rect = wrapperRef.current?.getBoundingClientRect() || {
        width: 900,
        height: 600,
      };
      const center = screenToWorld(rect.width / 2, rect.height / 2, cad.camera);
      const obj: CroquiObject = {
        id: generateCroquiId(),
        type: newElShapeMode === 'circle' ? 'circle' : 'rect',
        name: cleanName,
        layer: layerId,
        x: applyGridSnap(center.x, cad.grid, cad.scale.ppm),
        y: applyGridSnap(center.y, cad.grid, cad.scale.ppm),
        width: wMeters * cad.scale.ppm,
        height: hMeters * cad.scale.ppm,
        rotation: 0,
        fill: newElFill,
        stroke: newElStroke,
        strokeWidth: 1.5,
        opacity: 1,
        locked: false,
        isEvidence: newElCategory === 'evidence',
        desc: newElCategory === 'evidence' ? cleanName : undefined,
        tag:
          newElCategory === 'evidence'
            ? `${cad.counters.evidence++}`
            : undefined,
      };
      cad.objects.push(obj);
      cad.selectedIds = [obj.id];
      pushHistory();
      drawCanvas();
      setNewElementModalOpen(false);
      onNotify(`Elemento geométrico "${cleanName}" inserido no croqui.`);
      return;
    }

    if (!newElTopDataUrl && !newElSideDataUrl) {
      onNotify(
        'Selecione uma imagem (PNG, JPG ou SVG) ou escolha uma forma geométrica.',
        'error'
      );
      return;
    }

    const sym: CroquiCustomSymbol = {
      id: `sym_${Date.now().toString(36)}`,
      name: cleanName,
      category: newElCategory,
      layer: layerId,
      w: wMeters,
      h: hMeters,
      fill: newElFill,
      stroke: newElStroke,
      isVehicle: newElCategory === 'vehicles',
      isEvidence: newElCategory === 'evidence',
      isCustom: true,
      dataUrl: newElTopDataUrl || newElSideDataUrl,
      sideDataUrl: newElSideDataUrl || undefined,
      recolorWhite: newElRecolorWhite,
    };

    const updated = [...assetsRef.current.customSymbols, sym];
    insertCustomSymbolToCenter(sym);
    setNewElementModalOpen(false);
    setNewElName('');
    setNewElTopDataUrl('');
    setNewElSideDataUrl('');
    await saveAssetsBundle(
      assetsRef.current.vehicleImages,
      updated,
      `Elemento "${cleanName}" salvo permanentemente na biblioteca e inserido no croqui.`
    );
  };

  const handleExportProjectJson = () => {
    const raw = serializeProject();
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeDemanda = (demandaCode || 'croqui').replace(/[^0-9A-Za-z_-]/g, '_');
    a.download = `Croqui_${safeDemanda}.croqui.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Projeto editável .croqui.json exportado.');
  };

  const handleImportProjectJson = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text) as Partial<CroquiProjectState>;
      if (!Array.isArray(data.objects)) {
        throw new Error('Arquivo .croqui.json inválido.');
      }
      const cad = cadRef.current;
      if (data.scale) cad.scale = data.scale;
      if (data.grid) cad.grid = data.grid;
      if (data.layers) cad.layers = data.layers;
      if (data.report) Object.assign(cad.report, data.report);
      if (data.counters) cad.counters = data.counters;
      cad.textures = data.textures || {};
      cad.objects = data.objects;
      cad.selectedIds = [];
      pushHistory();
      centerCameraOnScene();
      void saveProjectNow();
      onNotify('Projeto .croqui.json importado e salvo para edição.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao importar arquivo JSON do croqui.',
        'error'
      );
    } finally {
      if (jsonImportInputRef.current) jsonImportInputRef.current.value = '';
    }
  };

  const filteredCategories = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return LIBRARY_CATEGORIES.filter(
      (cat) => libCatFilter === 'all' || cat.id === libCatFilter
    )
      .map((cat) => {
        const customForCat = customSymbols.filter(
          (s) => (s.category || 'urban') === cat.id && s.name.toLowerCase().includes(q)
        );
        return {
          ...cat,
          items: cat.items.filter((i) => i.name.toLowerCase().includes(q)),
          customItems: customForCat,
        };
      })
      .filter((c) => c.items.length > 0 || c.customItems.length > 0);
  }, [customSymbols, libCatFilter, libSearch]);

  if (!demanda) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md text-center space-y-3">
          <DraftingCompass className="w-8 h-8 text-[#004258] mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900">
            Nenhuma demanda selecionada
          </h3>
          <p className="text-xs text-slate-600">
            Selecione ou cadastre uma demanda na aba Demanda para elaborar o croqui pericial com os veículos cadastrados e a Ficha de Local.
          </p>
          <button
            type="button"
            onClick={onGoToDemanda}
            className="px-4 py-2 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
          >
            Ir para Dados da Demanda
          </button>
        </div>
      </div>
    );
  }

  // Current snapshot for UI controls
  void uiTick;
  const cad = cadRef.current;
  const selectedObjects = cad.objects.filter((o) => cad.selectedIds.includes(o.id));
  const singleObj = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const ppm = cad.scale.ppm;

  const alignSelected = (
    mode: 'left' | 'right' | 'center-h' | 'top' | 'bottom' | 'center-v'
  ) => {
    if (selectedObjects.length < 2) return;
    const xs = selectedObjects.map((o) => o.x);
    const ys = selectedObjects.map((o) => o.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    selectedObjects.forEach((o) => {
      if (mode === 'left') o.x = minX;
      if (mode === 'right') o.x = maxX;
      if (mode === 'center-h') o.x = (minX + maxX) / 2;
      if (mode === 'top') o.y = minY;
      if (mode === 'bottom') o.y = maxY;
      if (mode === 'center-v') o.y = (minY + maxY) / 2;
    });
    pushHistory();
    drawCanvas();
  };

  const renderCarimboLegendaEditor = () => {
    const vehicleLegendObjs = cad.objects.filter((o) => o.isVehicle);
    const evidenceLegendObjs = cad.objects.filter((o) => o.isEvidence);
    const customLegendItems: CroquiLegendCustomItem[] = Array.isArray(
      cad.report.customLegendItems
    )
      ? cad.report.customLegendItems
      : [];

    const updateReportAndRedraw = (patch: Partial<CroquiReportMeta>) => {
      Object.assign(cad.report, patch);
      syncReportObjects(cad.objects, cad.report);
      saveAutoLocal();
      drawCanvas();
      bumpUi();
    };

    return (
      <div className="space-y-3">
        {/* Carimbo Técnico */}
        <div className="border border-slate-200 rounded-md p-2.5 space-y-2 bg-slate-50">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase text-slate-700 flex items-center gap-1">
              <Stamp className="w-3.5 h-3.5 text-[#004258]" />
              Carimbo Técnico
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleReportObjectVisible('stamp')}
                className={`px-2 py-0.5 text-[10px] font-medium rounded border cursor-pointer ${
                  cad.report.showStamp
                    ? 'bg-[#004258] text-white border-[#004258]'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                {cad.report.showStamp ? 'Visível' : 'Oculto'}
              </button>
              {cad.report.showStamp && (
                <button
                  type="button"
                  onClick={() => rotateReportObject90('stamp')}
                  title="Girar carimbo 90°"
                  className="p-1 bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 text-slate-600" />
                </button>
              )}
            </div>
          </div>

          <label className="block text-[11px] text-slate-600">
            Órgão / Instituição
            <input
              type="text"
              value={cad.report.org}
              onChange={(e) => updateReportAndRedraw({ org: e.target.value })}
              className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="block text-[11px] text-slate-600">
              Demanda / Ocorrência
              <input
                type="text"
                value={cad.report.caseNum}
                onChange={(e) => updateReportAndRedraw({ caseNum: e.target.value })}
                className="w-full mt-0.5 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
              />
            </label>
            <label className="block text-[11px] text-slate-600">
              Data / Hora
              <input
                type="text"
                value={cad.report.date}
                onChange={(e) => updateReportAndRedraw({ date: e.target.value })}
                className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
              />
            </label>
          </div>

          <label className="block text-[11px] text-slate-600">
            Local do Exame
            <input
              type="text"
              value={cad.report.location}
              onChange={(e) => updateReportAndRedraw({ location: e.target.value })}
              className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
            />
          </label>

          <label className="block text-[11px] text-slate-600">
            Perito Criminal
            <input
              type="text"
              value={cad.report.expert}
              onChange={(e) => updateReportAndRedraw({ expert: e.target.value })}
              className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
            />
          </label>

          <label className="block text-[11px] text-slate-600">
            Observações
            <textarea
              rows={2}
              value={cad.report.notes}
              onChange={(e) => updateReportAndRedraw({ notes: e.target.value })}
              className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
            />
          </label>
        </div>

        {/* Legenda do Croqui */}
        <div className="border border-slate-200 rounded-md p-2.5 space-y-2.5 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase text-slate-700 flex items-center gap-1">
              <ListChecks className="w-3.5 h-3.5 text-[#004258]" />
              Legenda do Croqui
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleReportObjectVisible('legend')}
                className={`px-2 py-0.5 text-[10px] font-medium rounded border cursor-pointer ${
                  cad.report.showLegend
                    ? 'bg-[#004258] text-white border-[#004258]'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                {cad.report.showLegend ? 'Visível' : 'Oculta'}
              </button>
              {cad.report.showLegend && (
                <button
                  type="button"
                  onClick={() => rotateReportObject90('legend')}
                  title="Girar legenda 90°"
                  className="p-1 bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 text-slate-600" />
                </button>
              )}
            </div>
          </div>

          <label className="block text-[11px] text-slate-600">
            Título da Legenda
            <input
              type="text"
              value={cad.report.legendTitle ?? 'LEGENDA'}
              placeholder="LEGENDA"
              onChange={(e) => updateReportAndRedraw({ legendTitle: e.target.value })}
              className="w-full mt-0.5 px-2 py-1 text-xs font-semibold bg-white border border-slate-200 rounded"
            />
          </label>

          {/* Auto items from Vehicles & Evidence currently on the canvas */}
          {(vehicleLegendObjs.length > 0 || evidenceLegendObjs.length > 0) && (
            <div className="space-y-1.5 pt-1 border-t border-slate-100">
              <div className="text-[10px] font-semibold uppercase text-slate-500">
                Itens Automáticos (Veículos e Vestígios)
              </div>
              {vehicleLegendObjs.map((obj) => (
                <div
                  key={obj.id}
                  className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded p-1.5"
                >
                  <input
                    type="color"
                    value={obj.fill && obj.fill.startsWith('#') ? obj.fill : '#3b82f6'}
                    onChange={(e) => {
                      obj.fill = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="w-5 h-5 p-0 border border-slate-300 rounded cursor-pointer shrink-0"
                    title="Cor na legenda e no veículo"
                  />
                  <input
                    type="text"
                    value={obj.tag || ''}
                    placeholder="V1"
                    onChange={(e) => {
                      obj.tag = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="w-11 px-1.5 py-0.5 text-[11px] font-mono bg-white border border-slate-200 rounded shrink-0"
                    title="Código na legenda"
                  />
                  <input
                    type="text"
                    value={obj.model || obj.name || ''}
                    placeholder="Modelo / descrição"
                    onChange={(e) => {
                      obj.model = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-white border border-slate-200 rounded"
                  />
                </div>
              ))}
              {evidenceLegendObjs.map((obj) => (
                <div
                  key={obj.id}
                  className="flex items-center gap-1.5 bg-amber-50/50 border border-amber-200 rounded p-1.5"
                >
                  <input
                    type="color"
                    value={obj.fill && obj.fill.startsWith('#') ? obj.fill : '#ef4444'}
                    onChange={(e) => {
                      obj.fill = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="w-5 h-5 p-0 border border-slate-300 rounded cursor-pointer shrink-0"
                    title="Cor do marcador"
                  />
                  <input
                    type="text"
                    value={obj.tag || ''}
                    placeholder="PI"
                    onChange={(e) => {
                      obj.tag = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="w-11 px-1.5 py-0.5 text-[11px] font-mono bg-white border border-slate-200 rounded shrink-0"
                    title="Marcador na legenda"
                  />
                  <input
                    type="text"
                    value={obj.desc || obj.name || ''}
                    placeholder="Descrição do vestígio"
                    onChange={(e) => {
                      obj.desc = e.target.value;
                      syncReportObjects(cad.objects, cad.report);
                      saveAutoLocal();
                      drawCanvas();
                      bumpUi();
                    }}
                    className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-white border border-slate-200 rounded"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Custom Manual Legend Rows */}
          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase text-slate-500">
                Itens Adicionais da Legenda
              </span>
              <button
                type="button"
                onClick={() => {
                  const next: CroquiLegendCustomItem[] = [
                    ...customLegendItems,
                    {
                      id: `leg_${Date.now().toString(36)}`,
                      tag: `${customLegendItems.length + 1}`,
                      color: '#0f172a',
                      text: 'Novo item da legenda',
                    },
                  ];
                  updateReportAndRedraw({ customLegendItems: next });
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#004258] hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Adicionar item
              </button>
            </div>

            {customLegendItems.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                Clique em &ldquo;+ Adicionar item&rdquo; para incluir observações ou símbolos extras na legenda.
              </p>
            ) : (
              <div className="space-y-1.5">
                {customLegendItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded p-1.5"
                  >
                    <input
                      type="color"
                      value={item.color || '#0f172a'}
                      onChange={(e) => {
                        const next = customLegendItems.map((row, rIdx) =>
                          rIdx === idx ? { ...row, color: e.target.value } : row
                        );
                        updateReportAndRedraw({ customLegendItems: next });
                      }}
                      className="w-5 h-5 p-0 border border-slate-300 rounded cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={item.tag}
                      placeholder="Sigla"
                      onChange={(e) => {
                        const next = customLegendItems.map((row, rIdx) =>
                          rIdx === idx ? { ...row, tag: e.target.value } : row
                        );
                        updateReportAndRedraw({ customLegendItems: next });
                      }}
                      className="w-11 px-1.5 py-0.5 text-[11px] font-mono bg-white border border-slate-200 rounded shrink-0"
                    />
                    <input
                      type="text"
                      value={item.text}
                      placeholder="Descrição"
                      onChange={(e) => {
                        const next = customLegendItems.map((row, rIdx) =>
                          rIdx === idx ? { ...row, text: e.target.value } : row
                        );
                        updateReportAndRedraw({ customLegendItems: next });
                      }}
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-white border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = customLegendItems.filter((_, rIdx) => rIdx !== idx);
                        updateReportAndRedraw({ customLegendItems: next });
                      }}
                      title="Remover item da legenda"
                      className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F4F6F8]">
      {/* Top CAD Action Bar */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#004258]/10 text-[#004258] rounded-md text-xs font-medium whitespace-nowrap">
            <DraftingCompass className="w-3.5 h-3.5 shrink-0" />
            <span>Croqui</span>
            <span className="font-mono font-semibold">{demanda.demanda}</span>
          </div>

          <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden bg-slate-50">
            <button
              type="button"
              disabled={cad.historyIndex <= 0}
              onClick={undo}
              title="Desfazer (Ctrl+Z)"
              className="p-1.5 text-slate-700 hover:bg-white disabled:opacity-35 border-r border-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={cad.historyIndex >= cad.history.length - 1}
              onClick={redo}
              title="Refazer (Ctrl+Y)"
              className="p-1.5 text-slate-700 hover:bg-white disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => {
                cad.grid.visible = !cad.grid.visible;
                drawCanvas();
                bumpUi();
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border-r border-slate-200 cursor-pointer whitespace-nowrap ${
                cad.grid.visible
                  ? 'bg-[#004258]/10 text-[#004258]'
                  : 'bg-white text-slate-600'
              }`}
              title="Exibir/ocultar grade métrica"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Grade
            </button>
            <button
              type="button"
              onClick={() => {
                cad.grid.snap = !cad.grid.snap;
                bumpUi();
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                cad.grid.snap
                  ? 'bg-[#004258]/10 text-[#004258]'
                  : 'bg-white text-slate-600'
              }`}
              title="Alinhamento magnético na grade"
            >
              <Magnet className="w-3.5 h-3.5" />
              Snap
            </button>
          </div>

          <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => {
                cad.camera.zoom = Math.max(0.15, cad.camera.zoom * 0.85);
                drawCanvas();
                bumpUi();
              }}
              className="p-1.5 text-slate-600 hover:bg-slate-50 border-r border-slate-200 cursor-pointer"
              title="Reduzir zoom"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
              {Math.round(cad.camera.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                cad.camera.zoom = Math.min(5, cad.camera.zoom * 1.18);
                drawCanvas();
                bumpUi();
              }}
              className="p-1.5 text-slate-600 hover:bg-slate-50 border-l border-r border-slate-200 cursor-pointer"
              title="Ampliar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={centerCameraOnScene}
              className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Enquadrar croqui na tela"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => toggleReportObjectVisible('stamp')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border-r border-slate-200 cursor-pointer whitespace-nowrap ${
                cad.report.showStamp
                  ? 'bg-[#004258]/10 text-[#004258]'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Stamp className="w-3.5 h-3.5" />
              Carimbo
            </button>
            {cad.report.showStamp && (
              <button
                type="button"
                onClick={() => rotateReportObject90('stamp')}
                title="Girar carimbo 90°"
                className="p-1.5 text-slate-600 hover:bg-slate-50 border-r border-slate-200 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleReportObjectVisible('legend')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                cad.report.showLegend
                  ? 'bg-[#004258]/10 text-[#004258]'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              Legenda
            </button>
            {cad.report.showLegend && (
              <button
                type="button"
                onClick={() => rotateReportObject90('legend')}
                title="Girar legenda 90°"
                className="p-1.5 text-slate-600 hover:bg-slate-50 border-l border-slate-200 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => bgFileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#004258]" />
            Imagem Fundo
          </button>

          <button
            type="button"
            onClick={() => setVehImgModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
            title="Trocar imagens (Superior e Lateral) das silhuetas de veículos — branco assume a cor do veículo"
          >
            <Car className="w-3.5 h-3.5 text-[#004258]" />
            Imagens Veículos
          </button>

          <button
            type="button"
            onClick={() => {
              interactionRef.current.mode = 'calibrate';
              interactionRef.current.calibratePoints = [];
              setCalibrateModeBanner(true);
              drawCanvas();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-md cursor-pointer whitespace-nowrap ${
              calibrateModeBanner
                ? 'bg-amber-100 border-amber-400 text-amber-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Clique em 2 pontos na tela para calibrar a escala métrica"
          >
            <Ruler className="w-3.5 h-3.5 text-[#004258]" />
            1m = {Math.round(ppm)}px
          </button>

          <button
            type="button"
            disabled={saveStatus === 'saving' || saveStatus === 'loading'}
            onClick={() => void saveProjectNow({ showToast: true })}
            title="Salvar croqui desta demanda agora"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#004258] bg-sky-50 hover:bg-sky-100 disabled:opacity-60 border border-sky-200 rounded-md cursor-pointer whitespace-nowrap"
          >
            {saveStatus === 'saving' || saveStatus === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {saveStatus === 'saving'
                ? 'Salvando...'
                : saveStatus === 'loading'
                  ? 'Carregando...'
                  : 'Salvar Croqui'}
            </span>
          </button>

          {saveStatus === 'saved' && lastSavedLabel && (
            <span className="text-[11px] text-emerald-700 font-medium whitespace-nowrap">
              Salvo às {lastSavedLabel}
            </span>
          )}
          {saveStatus === 'error' && (
            <span className="text-[11px] text-red-600 font-medium whitespace-nowrap">
              Erro ao salvar
            </span>
          )}

          <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => jsonImportInputRef.current?.click()}
              title="Abrir arquivo .croqui.json editável"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 border-r border-slate-200 cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Abrir JSON
            </button>
            <button
              type="button"
              onClick={handleExportProjectJson}
              title="Baixar projeto editável (.croqui.json)"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Exportar JSON
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            Limpar
          </button>

          <button
            type="button"
            onClick={openLandscapeFinalizeModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Gerar Croqui Realista (Paisagem)
          </button>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={bgFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleBgImageUpload(e.target.files?.[0])}
      />
      <input
        ref={customSymInputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        className="hidden"
        onChange={(e) => void handleCustomSymbolUpload(e.target.files?.[0])}
      />
      <input
        ref={singleVehImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const obj =
            cadRef.current.objects.find((o) => o.id === cadRef.current.selectedIds[0]) ||
            null;
          if (!file || !obj || !obj.isVehicle) return;
          try {
            const pngUrl = await prepareVehicleImagePng(file);
            if (obj.sideMain) {
              obj.customSideDataUrl = pngUrl;
            } else {
              obj.customTopDataUrl = pngUrl;
            }
            if (obj.type === 'custom-image') {
              obj.dataUrl = pngUrl;
            }
            obj.recolorWhite = true;
            pushHistory();
            drawCanvas();
            bumpUi();
            onNotify(
              `Imagem ${obj.sideMain ? 'lateral' : 'superior'} aplicada ao veículo (branco assume a cor selecionada).`
            );
          } catch (err) {
            onNotify(
              err instanceof Error ? err.message : 'Falha ao processar imagem do veículo.',
              'error'
            );
          }
        }}
      />
      <input
        ref={jsonImportInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportProjectJson(e.target.files?.[0])}
      />
      <input
        ref={fichaInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => void handleAttachFichaPdf(e.target.files?.[0])}
      />
      <input
        ref={texUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file || !singleObj || !canObjectUseTexture(singleObj)) return;
          try {
            const dataUrl = await loadTextureImageFile(file);
            const id = `img_${Date.now().toString(36)}`;
            cad.textures[id] = {
              name: file.name.replace(/\.[^/.]+$/, ''),
              dataUrl,
            };
            singleObj.texture = id;
            singleObj.noFill = false;
            singleObj.texSize = singleObj.texSize || 2;
            pushHistory();
            drawCanvas();
          } catch (err) {
            onNotify(
              err instanceof Error ? err.message : 'Imagem de textura inválida.',
              'error'
            );
          }
        }}
      />

      {/* Main 3-Column CAD Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar: Ficha de Local + Veículos Cadastrados + Biblioteca A-E */}
        <aside className="w-72 bg-white border-r border-slate-200 flex flex-col min-h-0 shrink-0">
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Ficha de Local + Geração Editável */}
            <section className="border border-slate-200 rounded-lg p-3 space-y-2 bg-slate-50/70">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                  Base: Ficha de Local
                </h3>
                {fichaLocalPdf && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 whitespace-nowrap">
                    Anexada
                  </span>
                )}
              </div>

              {fichaLocalPdf ? (
                <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-white border border-slate-200 rounded text-xs">
                  <span className="truncate text-slate-700 font-medium" title={fichaLocalPdf.fileName}>
                    {fichaLocalPdf.fileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeFichaLocalPdf(null)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    title="Remover Ficha de Local"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 leading-snug">
                  Se houver Ficha de Local (.PDF), anexe abaixo para gerar todos os elementos editáveis automaticamente a partir dela.
                </p>
              )}

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => fichaInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#004258] bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {fichaLocalPdf ? 'Trocar PDF' : 'Anexar Ficha PDF'}
                </button>
                <button
                  type="button"
                  onClick={handleResetLocalBase}
                  title="Montar pista base com os veículos cadastrados (sem IA)"
                  className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Base Rápida
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10px] font-medium text-slate-600">Motor de IA</span>
                <AiEngineSelect compact onNotify={onNotify} />
              </div>

              <input
                type="text"
                value={aiExtraPrompt}
                onChange={(e) => setAiExtraPrompt(e.target.value)}
                placeholder="Detalhe opcional (ex: cruzamento em T, semáforo)..."
                className="w-full px-2 py-1.5 text-[11px] bg-white border border-slate-200 rounded focus:outline-none focus:border-[#004258]"
              />

              <button
                type="button"
                disabled={generatingCroquiAi}
                onClick={() => void handleGenerateFromFichaAi()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer"
              >
                {generatingCroquiAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {generatingCroquiAi
                  ? 'Elaborando Croqui Editável...'
                  : fichaLocalPdf
                    ? 'Gerar Croqui da Ficha de Local'
                    : 'Gerar Croqui pelos Dados/Veículos'}
              </button>

              {lastAiSummary && (
                <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded p-2 leading-snug">
                  {lastAiSummary}
                </p>
              )}
            </section>

            {/* Veículos Cadastrados na Demanda */}
            <section className="border border-slate-200 rounded-lg p-3 space-y-2 bg-white">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1">
                  <Car className="w-3.5 h-3.5 text-[#004258]" />
                  Veículos ({veiculosDemanda.length})
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVehImgModalOpen(true)}
                    className="text-[11px] font-medium text-[#004258] hover:underline cursor-pointer"
                  >
                    Imagens
                  </button>
                  <button
                    type="button"
                    onClick={onOpenVeiculos}
                    className="text-[11px] font-medium text-[#004258] hover:underline cursor-pointer"
                  >
                    Editar
                  </button>
                </div>
              </div>

              {/* Global Default View Toggle for Vehicle Insertion */}
              <div className="flex items-center justify-between gap-2 bg-slate-50 p-1 rounded border border-slate-200 text-[11px]">
                <span className="text-slate-600 pl-1">Inserir como:</span>
                <div className="inline-flex rounded overflow-hidden border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setDefaultVehicleView('top')}
                    className={`px-2 py-0.5 font-medium cursor-pointer ${
                      defaultVehicleView === 'top'
                        ? 'bg-[#004258] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Superior
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultVehicleView('side')}
                    className={`px-2 py-0.5 font-medium cursor-pointer border-l border-slate-200 ${
                      defaultVehicleView === 'side'
                        ? 'bg-[#004258] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Lateral
                  </button>
                </div>
              </div>

              {veiculosDemanda.length === 0 ? (
                <div className="text-[11px] text-slate-500 space-y-1.5">
                  <p>Nenhum veículo cadastrado nesta demanda.</p>
                  <button
                    type="button"
                    onClick={onOpenVeiculos}
                    className="w-full py-1 text-[11px] font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded cursor-pointer"
                  >
                    + Cadastrar Veículos
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {veiculosDemanda.map((v, idx) => {
                    const tag = `V${idx + 1}`;
                    const onCanvasObj = cad.objects.find(
                      (o) =>
                        o.isVehicle &&
                        (o.veiculoOrdem === v.ordemveiculo || o.tag === tag)
                    );
                    const sub = mapVeiculoTipoToSubtype(v.tipo, v.descricao);
                    const vColor = mapColorNameToHex(v.cor, VEHICLE_TYPES[sub].color);
                    return (
                      <div
                        key={v.ordemveiculo}
                        className={`p-2 rounded border text-xs space-y-1.5 ${
                          onCanvasObj
                            ? 'bg-sky-50/70 border-sky-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#004258]">
                                {tag}
                              </span>
                              <span className="truncate font-medium text-slate-800">
                                {v.tipo} {v.descricao}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {v.placa ? `Placa ${v.placa}` : 'Sem placa'} · {v.cor || 'Cor N/I'}
                            </div>
                          </div>
                          {onCanvasObj && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                              {onCanvasObj.sideMain ? 'Lat.' : 'Sup.'}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => insertRegisteredVehicle(v, idx, 'top')}
                            className="p-1 rounded border border-slate-200 bg-white hover:border-[#004258] hover:bg-sky-50/60 cursor-pointer flex flex-col items-center gap-0.5"
                            title="Inserir ou alternar para Vista Superior"
                          >
                            <VehicleThumb
                              subtype={sub}
                              view="top"
                              color={vColor}
                              width={86}
                              height={32}
                              version={customVehVersion}
                            />
                            <span className="text-[10px] font-medium text-[#004258]">
                              + Superior
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => insertRegisteredVehicle(v, idx, 'side')}
                            className="p-1 rounded border border-slate-200 bg-white hover:border-[#004258] hover:bg-sky-50/60 cursor-pointer flex flex-col items-center gap-0.5"
                            title="Inserir ou alternar para Vista Lateral"
                          >
                            <VehicleThumb
                              subtype={sub}
                              view="side"
                              color={vColor}
                              width={86}
                              height={32}
                              version={customVehVersion}
                            />
                            <span className="text-[10px] font-medium text-[#004258]">
                              + Lateral
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={insertAllRegisteredVehicles}
                    className="w-full py-1.5 text-[11px] font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded cursor-pointer"
                  >
                    Inserir Todos ({defaultVehicleView === 'top' ? 'Superior' : 'Lateral'})
                  </button>
                </div>
              )}
            </section>

            {/* Biblioteca de Elementos Editáveis A–E */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                  Biblioteca Técnica
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setNewElCategory(
                      libCatFilter !== 'all'
                        ? (libCatFilter as 'roads' | 'urban' | 'signs' | 'vehicles' | 'evidence')
                        : 'urban'
                    );
                    setNewElName('');
                    setNewElTopDataUrl('');
                    setNewElSideDataUrl('');
                    setNewElShapeMode('image');
                    setNewElementModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Novo Elemento
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder="Filtrar vias, sinais, veículos..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-[#004258]"
                />
              </div>

              {/* Compact Category Tabs */}
              <div className="flex flex-wrap gap-1">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'roads', label: 'Viários' },
                  { id: 'urban', label: 'Urbanos' },
                  { id: 'signs', label: 'Sinaliz.' },
                  { id: 'vehicles', label: 'Veículos' },
                  { id: 'evidence', label: 'Perícia' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLibCatFilter(tab.id)}
                    className={`px-2 py-0.5 text-[10px] font-medium rounded border cursor-pointer ${
                      libCatFilter === tab.id
                        ? 'bg-[#004258] text-white border-[#004258]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredCategories.map((cat) => (
                  <details
                    key={cat.id}
                    open={
                      Boolean(libSearch.trim()) ||
                      libCatFilter !== 'all' ||
                      cat.id === 'roads' ||
                      cat.id === 'vehicles' ||
                      cat.id === 'evidence'
                    }
                    className="border border-slate-200 rounded-md overflow-hidden bg-white"
                  >
                    <summary className="px-2.5 py-2 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 cursor-pointer select-none flex items-center justify-between">
                      <span>{cat.name}</span>
                      {cat.id === 'vehicles' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setVehImgModalOpen(true);
                          }}
                          className="text-[10px] font-medium text-[#004258] hover:underline"
                        >
                          Trocar Imagens
                        </button>
                      )}
                    </summary>

                    {cat.id === 'vehicles' ? (
                      <div className="p-1.5 space-y-1.5">
                        {cat.items.map((item, i) => (
                          <div
                            key={`${item.subtype}-${i}`}
                            className="p-2 rounded border border-slate-200 bg-white space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-medium text-slate-800 truncate">
                                {item.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.subtype in VEHICLE_TYPES) {
                                    setVehImgSelectedType(item.subtype as VehicleSubtype);
                                    setVehImgPreviewColor(item.fill || '#3b82f6');
                                    setVehImgModalOpen(true);
                                  }
                                }}
                                title="Trocar imagem Superior/Lateral (branco = cor)"
                                className="text-[10px] text-[#004258] hover:underline cursor-pointer shrink-0"
                              >
                                Trocar img
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => addLibraryItemToCenter(item, cat.layer, 'top')}
                                className="p-1 rounded border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-[#004258] cursor-pointer flex flex-col items-center gap-0.5"
                              >
                                <VehicleThumb
                                  subtype={item.subtype}
                                  view="top"
                                  color={item.fill}
                                  width={86}
                                  height={32}
                                  version={customVehVersion}
                                />
                                <span className="text-[10px] font-medium text-[#004258]">
                                  + Superior
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => addLibraryItemToCenter(item, cat.layer, 'side')}
                                className="p-1 rounded border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-[#004258] cursor-pointer flex flex-col items-center gap-0.5"
                              >
                                <VehicleThumb
                                  subtype={item.subtype}
                                  view="side"
                                  color={item.fill}
                                  width={86}
                                  height={32}
                                  version={customVehVersion}
                                />
                                <span className="text-[10px] font-medium text-[#004258]">
                                  + Lateral
                                </span>
                              </button>
                            </div>
                          </div>
                        ))}

                        {cat.customItems.map((sym, cIdx) => (
                          <div
                            key={`${sym.name}-c-${cIdx}`}
                            className="p-2 rounded border border-sky-200 bg-sky-50/40 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-medium text-slate-800 truncate">
                                {sym.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = assetsRef.current.customSymbols.filter(
                                    (s) => s !== sym
                                  );
                                  void saveAssetsBundle(
                                    assetsRef.current.vehicleImages,
                                    next,
                                    `Elemento "${sym.name}" excluído.`
                                  );
                                }}
                                title="Excluir elemento personalizado"
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => insertCustomSymbolToCenter(sym, 'top')}
                                className="p-1 rounded border border-slate-200 bg-white hover:bg-sky-50 cursor-pointer flex flex-col items-center gap-0.5"
                              >
                                <img
                                  src={sym.dataUrl}
                                  alt={`${sym.name} superior`}
                                  className="h-8 object-contain"
                                />
                                <span className="text-[10px] font-medium text-[#004258]">
                                  + Superior
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => insertCustomSymbolToCenter(sym, 'side')}
                                className="p-1 rounded border border-slate-200 bg-white hover:bg-sky-50 cursor-pointer flex flex-col items-center gap-0.5"
                              >
                                <img
                                  src={sym.sideDataUrl || sym.dataUrl}
                                  alt={`${sym.name} lateral`}
                                  className="h-8 object-contain"
                                />
                                <span className="text-[10px] font-medium text-[#004258]">
                                  + Lateral
                                </span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-1.5 grid grid-cols-2 gap-1.5">
                        {cat.items.map((item, i) => (
                          <button
                            key={`${item.subtype}-${i}`}
                            type="button"
                            onClick={() => addLibraryItemToCenter(item, cat.layer)}
                            className="p-2 rounded border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#004258]/50 text-left flex flex-col justify-between gap-1 cursor-pointer transition-colors"
                          >
                            <div className="text-[11px] font-medium text-slate-800 leading-tight line-clamp-2">
                              {item.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {item.w}m × {item.h}m
                            </div>
                          </button>
                        ))}

                        {cat.customItems.map((sym, idx) => (
                          <div
                            key={`${sym.name}-${idx}`}
                            className="relative group p-2 rounded border border-sky-200 bg-sky-50/40 hover:bg-sky-50 text-left flex flex-col justify-between gap-1"
                          >
                            <button
                              type="button"
                              onClick={() => insertCustomSymbolToCenter(sym)}
                              className="text-left cursor-pointer space-y-1 w-full"
                            >
                              <div className="text-[11px] font-medium text-slate-800 truncate pr-4">
                                {sym.name}
                              </div>
                              <img
                                src={sym.dataUrl}
                                alt={sym.name}
                                className="w-10 h-10 object-contain mx-auto"
                              />
                              <div className="text-[10px] font-mono text-slate-400">
                                {sym.w}m × {sym.h}m
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = assetsRef.current.customSymbols.filter(
                                  (s) => s !== sym
                                );
                                void saveAssetsBundle(
                                  assetsRef.current.vehicleImages,
                                  next,
                                  `Elemento "${sym.name}" removido.`
                                );
                              }}
                              title="Remover elemento"
                              className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </details>
                ))}
              </div>
            </section>
          </div>
        </aside>

        {/* Center CAD Viewport + Left Drawing Strip */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          {calibrateModeBanner && (
            <div className="bg-amber-50 border-b border-amber-300 px-4 py-1.5 text-xs text-amber-900 flex items-center justify-between">
              <span>
                <strong>Calibração de Escala:</strong> clique em 2 pontos de referência no desenho para definir a distância real em metros.
              </span>
              <button
                type="button"
                onClick={() => {
                  interactionRef.current.mode = null;
                  interactionRef.current.calibratePoints = [];
                  setCalibrateModeBanner(false);
                  drawCanvas();
                }}
                className="text-amber-800 font-medium underline cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}

          <div className="flex-1 flex min-h-0">
            {/* Vertical Drawing Tools Strip */}
            <div className="w-11 bg-white border-r border-slate-200 py-2 flex flex-col items-center gap-1 overflow-y-auto shrink-0">
              {(
                [
                  { id: 'select', label: 'Selecionar (V)', icon: MousePointer2 },
                  { id: 'pan', label: 'Mover Prancheta (H)', icon: Hand },
                  { id: 'dim-h', label: 'Cota Horizontal', icon: MoveHorizontal },
                  { id: 'dim-v', label: 'Cota Vertical', icon: MoveVertical },
                  { id: 'dim-free', label: 'Cota Livre', icon: Ruler },
                  { id: 'line', label: 'Linha Contínua', icon: Minus },
                  { id: 'dashed', label: 'Linha Tracejada', icon: Minus },
                  { id: 'arrow', label: 'Seta Vetorial', icon: ArrowRight },
                  { id: 'rect', label: 'Retângulo', icon: Square },
                  { id: 'circle', label: 'Círculo / Elipse', icon: CircleIcon },
                  { id: 'polygon', label: 'Polígono (duplo clique fecha)', icon: Pentagon },
                  { id: 'freehand', label: 'Traço Livre', icon: Pencil },
                  { id: 'text', label: 'Inserir Texto (T)', icon: TypeIcon },
                ] as Array<{ id: ToolId; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((toolItem) => {
                const Icon = toolItem.icon;
                const active = cad.tool === toolItem.id;
                return (
                  <button
                    key={toolItem.id}
                    type="button"
                    onClick={() => setTool(toolItem.id)}
                    title={toolItem.label}
                    className={`w-8 h-8 rounded flex items-center justify-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#004258] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            {/* Interactive Canvas Container */}
            <div
              ref={wrapperRef}
              className="flex-1 relative bg-slate-100 min-w-0 min-h-0 overflow-hidden"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onDoubleClick={handleDoubleClick}
                onWheel={handleWheel}
                className="w-full h-full block touch-none"
                style={{
                  cursor:
                    cad.tool === 'pan'
                      ? 'grab'
                      : cad.tool === 'select'
                        ? 'default'
                        : 'crosshair',
                }}
              />
              {generatingCroquiAi && (
                <div className="absolute inset-0 bg-slate-900/25 backdrop-blur-[1px] flex items-center justify-center pointer-events-auto z-10">
                  <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-5 py-3.5 flex items-center gap-3 text-xs font-medium text-slate-800">
                    <Loader2 className="w-4 h-4 animate-spin text-[#004258]" />
                    <span>
                      Elaborando elementos editáveis a partir da Ficha de Local e veículos cadastrados...
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Coordinate & Selection Bar */}
          <div className="bg-white border-t border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>X: {coordsLabel.x}</span>
              <span>Y: {coordsLabel.y}</span>
              <span>Escala: 1m = {Math.round(ppm)}px</span>
            </div>
            <div className="truncate max-w-md">
              {selectedObjects.length === 0
                ? 'Clique para selecionar · Arraste para mover · Roda do mouse para zoom'
                : singleObj
                  ? `${singleObj.name || singleObj.type} (${(singleObj.width / ppm).toFixed(2)}m × ${(singleObj.height / ppm).toFixed(2)}m)`
                  : `${selectedObjects.length} objetos selecionados`}
            </div>
          </div>
        </div>

        {/* Right Inspector Sidebar: Propriedades, Carimbo/Legenda & Camadas */}
        <aside className="w-80 bg-white border-l border-slate-200 flex flex-col min-h-0 shrink-0">
          <div className="flex border-b border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('props')}
              className={`flex-1 py-2.5 text-[11px] font-semibold border-b-2 cursor-pointer ${
                rightTab === 'props'
                  ? 'border-[#004258] text-[#004258]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Propriedades
            </button>
            <button
              type="button"
              onClick={() => setRightTab('stamp')}
              className={`flex-1 py-2.5 text-[11px] font-semibold border-b-2 cursor-pointer inline-flex items-center justify-center gap-1 ${
                rightTab === 'stamp'
                  ? 'border-[#004258] text-[#004258]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Stamp className="w-3 h-3" />
              Carimbo/Legenda
            </button>
            <button
              type="button"
              onClick={() => setRightTab('layers')}
              className={`flex-1 py-2.5 text-[11px] font-semibold border-b-2 cursor-pointer inline-flex items-center justify-center gap-1 ${
                rightTab === 'layers'
                  ? 'border-[#004258] text-[#004258]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Layers className="w-3 h-3" />
              Camadas
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {rightTab === 'stamp' ? (
              renderCarimboLegendaEditor()
            ) : rightTab === 'layers' ? (
              <div className="space-y-2">
                {cad.layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex items-center justify-between px-2.5 py-2 border border-slate-200 rounded-md bg-slate-50 text-xs"
                  >
                    <span className="font-medium text-slate-800 truncate flex-1">
                      {layer.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          layer.visible = !layer.visible;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className={`p-1 rounded hover:bg-white cursor-pointer ${
                          layer.visible ? 'text-[#004258]' : 'text-slate-400'
                        }`}
                        title="Exibir / Ocultar camada"
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          layer.locked = !layer.locked;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className={`p-1 rounded hover:bg-white cursor-pointer ${
                          layer.locked ? 'text-amber-600' : 'text-slate-400'
                        }`}
                        title="Bloquear / Desbloquear camada"
                      >
                        {layer.locked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}

                {/* Aerial Background Settings */}
                {cad.background.dataUrl && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-2 bg-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase text-slate-600">
                        Imagem de Fundo
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          cad.background.dataUrl = null;
                          cad.background.image = null;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="text-[11px] text-red-600 hover:underline cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                    <label className="block text-[11px] text-slate-600">
                      Opacidade ({Math.round(cad.background.opacity * 100)}%)
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={cad.background.opacity}
                        onChange={(e) => {
                          cad.background.opacity = parseFloat(e.target.value);
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-slate-600">
                      Escala ({cad.background.scale.toFixed(2)}x)
                      <input
                        type="range"
                        min={0.1}
                        max={4}
                        step={0.05}
                        value={cad.background.scale}
                        onChange={(e) => {
                          cad.background.scale = parseFloat(e.target.value);
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cad.background.locked}
                        onChange={(e) => {
                          cad.background.locked = e.target.checked;
                          saveAutoLocal();
                          bumpUi();
                        }}
                      />
                      Travar posição do fundo
                    </label>
                  </div>
                )}

                {/* Scale & Grid Precision Settings */}
                <div className="border border-slate-200 rounded-md p-2.5 space-y-2 bg-white">
                  <div className="text-[11px] font-semibold uppercase text-slate-600">
                    Escala & Grade (m)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-600">
                      Pixels / 1m
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={Math.round(cad.scale.ppm)}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (v > 5) {
                            cad.scale.ppm = v;
                            saveAutoLocal();
                            drawCanvas();
                            bumpUi();
                          }
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs border border-slate-200 rounded"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600">
                      Passo Grade (m)
                      <input
                        type="number"
                        min={0.25}
                        max={10}
                        step={0.25}
                        value={cad.grid.stepMeters}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (v > 0.1) {
                            cad.grid.stepMeters = v;
                            saveAutoLocal();
                            drawCanvas();
                            bumpUi();
                          }
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs border border-slate-200 rounded"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : selectedObjects.length === 0 ? (
              <div className="text-xs text-slate-500 space-y-3">
                <p>
                  Selecione qualquer objeto no croqui para ajustar coordenadas, dimensões em metros, rotação, cores, texturas ou dados de veículos.
                </p>
                {renderCarimboLegendaEditor()}
              </div>
            ) : (
              <div className="space-y-3">
                {(singleObj?.type === 'stamp' || singleObj?.type === 'legend') &&
                  renderCarimboLegendaEditor()}
                {/* Multi-select alignment */}
                {selectedObjects.length >= 2 && (
                  <div className="border border-slate-200 rounded-md p-2 bg-slate-50 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Alinhar Seleção ({selectedObjects.length})
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      <button type="button" onClick={() => alignSelected('left')} title="Alinhar esquerda" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignStartVertical className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => alignSelected('center-h')} title="Centralizar horizontal" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignCenterVertical className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => alignSelected('right')} title="Alinhar direita" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignEndVertical className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => alignSelected('top')} title="Alinhar topo" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignStartHorizontal className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => alignSelected('center-v')} title="Centralizar vertical" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignCenterHorizontal className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => alignSelected('bottom')} title="Alinhar base" className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex justify-center"><AlignEndHorizontal className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                )}

                {/* Quick Actions: Order, Duplicate, Lock, Delete */}
                <div className="grid grid-cols-5 gap-1">
                  <button
                    type="button"
                    title="Trazer para frente"
                    onClick={() => {
                      cad.selectedIds.forEach((id) => {
                        const idx = cad.objects.findIndex((o) => o.id === id);
                        if (idx > -1) cad.objects.push(cad.objects.splice(idx, 1)[0]);
                      });
                      pushHistory();
                      drawCanvas();
                    }}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded flex justify-center cursor-pointer"
                  >
                    <BringToFront className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                  <button
                    type="button"
                    title="Enviar para trás"
                    onClick={() => {
                      cad.selectedIds.forEach((id) => {
                        const idx = cad.objects.findIndex((o) => o.id === id);
                        if (idx > -1) cad.objects.unshift(cad.objects.splice(idx, 1)[0]);
                      });
                      pushHistory();
                      drawCanvas();
                    }}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded flex justify-center cursor-pointer"
                  >
                    <SendToBack className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                  <button
                    type="button"
                    title="Duplicar (Ctrl+D)"
                    onClick={duplicateSelected}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded flex justify-center cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                  <button
                    type="button"
                    title="Bloquear / Desbloquear"
                    onClick={() => {
                      selectedObjects.forEach((o) => {
                        o.locked = !o.locked;
                      });
                      pushHistory();
                      drawCanvas();
                    }}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded flex justify-center cursor-pointer"
                  >
                    {selectedObjects.every((o) => o.locked) ? (
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-slate-700" />
                    )}
                  </button>
                  <button
                    type="button"
                    title="Excluir selecionado (Del)"
                    onClick={deleteSelected}
                    className="p-1.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  </button>
                </div>

                {/* Single Object Geometry & Transforms */}
                {singleObj && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Posição & Dimensões (m)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-slate-600">
                        X (m)
                        <input
                          type="number"
                          step="0.1"
                          value={(singleObj.x / ppm).toFixed(2)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (Number.isFinite(v)) {
                              singleObj.x = v * ppm;
                              pushHistory();
                              drawCanvas();
                            }
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                        />
                      </label>
                      <label className="text-[11px] text-slate-600">
                        Y (m)
                        <input
                          type="number"
                          step="0.1"
                          value={(singleObj.y / ppm).toFixed(2)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (Number.isFinite(v)) {
                              singleObj.y = v * ppm;
                              pushHistory();
                              drawCanvas();
                            }
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                        />
                      </label>
                      <label className="text-[11px] text-slate-600">
                        {singleObj.isVehicle && singleObj.sideMain
                          ? 'Comprimento (m)'
                          : 'Largura (m)'}
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={(singleObj.width / ppm).toFixed(2)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (v > 0) {
                              singleObj.width = Math.max(4, v * ppm);
                              pushHistory();
                              drawCanvas();
                            }
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                        />
                      </label>
                      <label className="text-[11px] text-slate-600">
                        {singleObj.isVehicle && singleObj.sideMain
                          ? 'Altura (m)'
                          : 'Comprimento (m)'}
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={(singleObj.height / ppm).toFixed(2)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (v > 0) {
                              singleObj.height = Math.max(4, v * ppm);
                              pushHistory();
                              drawCanvas();
                            }
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Rotation Controls */}
                <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase text-slate-600">
                      Rotação (°)
                    </span>
                    <input
                      type="number"
                      value={singleObj ? Math.round(singleObj.rotation || 0) : 0}
                      onChange={(e) => {
                        const deg = parseFloat(e.target.value) || 0;
                        selectedObjects.forEach((o) => {
                          o.rotation = deg;
                        });
                        pushHistory();
                        drawCanvas();
                      }}
                      className="w-16 px-2 py-0.5 text-xs font-mono border border-slate-200 rounded text-right"
                    />
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-[11px]">
                    {[-90, -45, 0, 45, 90].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          selectedObjects.forEach((o) => {
                            o.rotation = val;
                          });
                          pushHistory();
                          drawCanvas();
                        }}
                        className="py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded font-mono cursor-pointer"
                      >
                        {val}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Vehicle-specific Properties */}
                {singleObj?.isVehicle && (
                  <div className="border border-sky-200 bg-sky-50/50 rounded-md p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-[#004258]">
                      Dados do Veículo
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="text-[11px] text-slate-600">
                        Código
                        <input
                          type="text"
                          value={singleObj.tag || ''}
                          onChange={(e) => {
                            singleObj.tag = e.target.value;
                            saveAutoLocal();
                            drawCanvas();
                            bumpUi();
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
                        />
                      </label>
                      <label className="text-[11px] text-slate-600">
                        Placa
                        <input
                          type="text"
                          value={singleObj.plate || ''}
                          onChange={(e) => {
                            singleObj.plate = e.target.value.toUpperCase();
                            saveAutoLocal();
                            drawCanvas();
                            bumpUi();
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
                        />
                      </label>
                    </div>
                    <label className="block text-[11px] text-slate-600">
                      Silhueta
                      <select
                        value={singleObj.subtype || 'veh-sedan'}
                        onChange={(e) => {
                          const nextSub = e.target.value as VehicleSubtype;
                          singleObj.subtype = nextSub;
                          const T = VEHICLE_TYPES[nextSub];
                          if (T) {
                            singleObj.width = (singleObj.sideMain ? T.l : T.w) * ppm;
                            singleObj.height = (singleObj.sideMain ? T.h : T.l) * ppm;
                          }
                          pushHistory();
                          drawCanvas();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                      >
                        {Object.entries(VEHICLE_TYPES).map(([k, spec]) => (
                          <option key={k} value={k}>
                            {spec.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] text-slate-600">
                      Modelo / Descrição
                      <input
                        type="text"
                        value={singleObj.model || ''}
                        onChange={(e) => {
                          singleObj.model = e.target.value;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                      />
                    </label>
                    <label className="block text-[11px] text-slate-600">
                      Condutor
                      <input
                        type="text"
                        value={singleObj.driver || ''}
                        onChange={(e) => {
                          singleObj.driver = e.target.value;
                          saveAutoLocal();
                          bumpUi();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                      />
                    </label>

                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-medium text-slate-600">
                        Vista do Veículo no Croqui
                      </div>
                      <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded border border-slate-200">
                        <button
                          type="button"
                          onClick={() => {
                            setVehicleSideView(singleObj, false);
                            pushHistory();
                            drawCanvas();
                            bumpUi();
                          }}
                          className={`py-1 text-[11px] font-medium rounded cursor-pointer ${
                            !singleObj.sideMain
                              ? 'bg-[#004258] text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Vista Superior
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVehicleSideView(singleObj, true);
                            pushHistory();
                            drawCanvas();
                            bumpUi();
                          }}
                          className={`py-1 text-[11px] font-medium rounded cursor-pointer ${
                            singleObj.sideMain
                              ? 'bg-[#004258] text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Vista Lateral
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!singleObj.sideMain}
                            checked={Boolean(singleObj.sideFlip)}
                            onChange={(e) => {
                              singleObj.sideFlip = e.target.checked;
                              pushHistory();
                              drawCanvas();
                              bumpUi();
                            }}
                          />
                          Espelhar vista lateral
                        </label>
                      </div>
                    </div>

                    <div className="border-t border-sky-200 pt-2 space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-700">
                        Imagem do Veículo (Branco = Cor)
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => singleVehImgInputRef.current?.click()}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium text-[#004258] bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          Trocar {singleObj.sideMain ? 'Lateral' : 'Superior'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (singleObj.subtype && singleObj.subtype in VEHICLE_TYPES) {
                              setVehImgSelectedType(singleObj.subtype as VehicleSubtype);
                            }
                            setVehImgPreviewColor(singleObj.fill || '#2563eb');
                            setVehImgModalOpen(true);
                          }}
                          className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                        >
                          Todas Imagens
                        </button>
                      </div>

                      {(singleObj.customTopDataUrl || singleObj.customSideDataUrl) && (
                        <div className="flex flex-wrap gap-1.5">
                          {singleObj.subtype && singleObj.subtype in VEHICLE_TYPES && (
                            <button
                              type="button"
                              onClick={() => {
                                const sub = singleObj.subtype as VehicleSubtype;
                                const view = singleObj.sideMain ? 'side' : 'top';
                                const dataUrl = singleObj.sideMain
                                  ? singleObj.customSideDataUrl
                                  : singleObj.customTopDataUrl;
                                if (dataUrl) {
                                  const nextMap = setCustomVehicleImageForType(
                                    sub,
                                    view,
                                    dataUrl
                                  );
                                  void saveAssetsBundle(
                                    { ...nextMap },
                                    assetsRef.current.customSymbols,
                                    `Imagem salva como padrão (${view === 'side' ? 'Lateral' : 'Superior'}) de ${VEHICLE_TYPES[sub].name}.`
                                  );
                                }
                              }}
                              className="flex-1 px-2 py-1 text-[10px] font-medium text-[#004258] bg-white hover:bg-sky-50 border border-sky-200 rounded cursor-pointer"
                            >
                              Definir padrão do tipo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (singleObj.sideMain) {
                                delete singleObj.customSideDataUrl;
                              } else {
                                delete singleObj.customTopDataUrl;
                              }
                              pushHistory();
                              drawCanvas();
                              bumpUi();
                            }}
                            className="px-2 py-1 text-[10px] font-medium text-red-600 bg-white hover:bg-red-50 border border-red-200 rounded cursor-pointer"
                          >
                            Restaurar vista
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Custom Image Recolor Toggle */}
                {singleObj?.type === 'custom-image' && !singleObj.isVehicle && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Imagem Personalizada
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={singleObj.recolorWhite !== false}
                        onChange={(e) => {
                          singleObj.recolorWhite = e.target.checked;
                          pushHistory();
                          drawCanvas();
                          bumpUi();
                        }}
                      />
                      Branco na imagem = Cor selecionada
                    </label>
                  </div>
                )}

                {/* Lane Line style */}
                {singleObj?.subtype === 'lane-line' && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Estilo da Faixa
                    </div>
                    <select
                      value={singleObj.lineStyle === 'dashed' ? 'dashed' : 'solid'}
                      onChange={(e) => {
                        singleObj.lineStyle =
                          e.target.value === 'dashed' ? 'dashed' : 'solid';
                        pushHistory();
                        drawCanvas();
                      }}
                      className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                    >
                      <option value="solid">Contínua</option>
                      <option value="dashed">Tracejada</option>
                    </select>
                  </div>
                )}

                {/* Evidence Metadata */}
                {singleObj?.isEvidence && (
                  <div className="border border-amber-200 bg-amber-50/50 rounded-md p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-amber-900">
                      Vestígio / Legenda
                    </div>
                    <label className="block text-[11px] text-slate-600">
                      Marcador (ex: PI, PR, 1)
                      <input
                        type="text"
                        value={singleObj.tag || ''}
                        onChange={(e) => {
                          singleObj.tag = e.target.value;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
                      />
                    </label>
                    <label className="block text-[11px] text-slate-600">
                      Descrição na Legenda
                      <input
                        type="text"
                        value={singleObj.desc || ''}
                        onChange={(e) => {
                          singleObj.desc = e.target.value;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                      />
                    </label>
                  </div>
                )}

                {/* Text Content & Formatting */}
                {singleObj?.type === 'text' && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Texto Técnico
                    </div>
                    <textarea
                      rows={3}
                      value={singleObj.text || ''}
                      onChange={(e) => {
                        singleObj.text = e.target.value;
                        saveAutoLocal();
                        drawCanvas();
                        bumpUi();
                      }}
                      className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-slate-600">
                        Tamanho
                        <input
                          type="number"
                          min={8}
                          max={48}
                          value={singleObj.fontSize || 14}
                          onChange={(e) => {
                            singleObj.fontSize = parseInt(e.target.value, 10) || 14;
                            pushHistory();
                            drawCanvas();
                          }}
                          className="w-full mt-0.5 px-2 py-1 text-xs border border-slate-200 rounded"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-700 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(singleObj.hasBg)}
                          onChange={(e) => {
                            singleObj.hasBg = e.target.checked;
                            pushHistory();
                            drawCanvas();
                          }}
                        />
                        Caixa branca
                      </label>
                    </div>
                  </div>
                )}

                {/* Dimension Controls */}
                {singleObj?.type === 'dimension' && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-slate-600">
                      Cota Métrica
                    </div>
                    <label className="block text-[11px] text-slate-600">
                      Texto Manual (vazio = auto)
                      <input
                        type="text"
                        value={singleObj.manualText || ''}
                        placeholder="Ex: 7,50 m"
                        onChange={(e) => {
                          singleObj.manualText = e.target.value;
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-full mt-0.5 px-2 py-1 text-xs border border-slate-200 rounded"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(singleObj.keepHorizontal)}
                        onChange={(e) => {
                          singleObj.keepHorizontal = e.target.checked;
                          pushHistory();
                          drawCanvas();
                        }}
                      />
                      Manter texto na horizontal
                    </label>
                  </div>
                )}

                {/* Texture Selector */}
                {singleObj && canObjectUseTexture(singleObj) && (
                  <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase text-slate-600">
                        Textura / Pavimento
                      </span>
                      <button
                        type="button"
                        onClick={() => texUploadInputRef.current?.click()}
                        className="text-[11px] text-[#004258] hover:underline cursor-pointer"
                      >
                        + Imagem
                      </button>
                    </div>
                    <select
                      value={singleObj.texture || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          singleObj.texture = val;
                          singleObj.noFill = false;
                          if (!singleObj.texSize) singleObj.texSize = defaultTexSize(val);
                        } else {
                          delete singleObj.texture;
                          delete singleObj.texSize;
                        }
                        pushHistory();
                        drawCanvas();
                      }}
                      className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                    >
                      <option value="">Cor sólida (sem textura)</option>
                      <optgroup label="Texturas técnicas">
                        {Object.entries(TEXTURE_DEFS).map(([id, def]) => (
                          <option key={id} value={id}>
                            {def.name}
                          </option>
                        ))}
                      </optgroup>
                      {Object.keys(cad.textures).length > 0 && (
                        <optgroup label="Minhas imagens">
                          {Object.entries(cad.textures).map(([id, t]) => (
                            <option key={id} value={id}>
                              {t.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                )}

                {/* Fill & Stroke Colors */}
                <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
                  <div className="text-[11px] font-semibold uppercase text-slate-600 flex items-center gap-1">
                    <Paintbrush className="w-3 h-3" />
                    Cores & Estilo
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          selectedObjects.forEach((o) => {
                            o.fill = hex;
                            o.noFill = false;
                            delete o.texture;
                          });
                          pushHistory();
                          drawCanvas();
                        }}
                        style={{ backgroundColor: hex }}
                        className="h-5 rounded border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                      Preench.
                      <input
                        type="color"
                        value={
                          singleObj?.fill && singleObj.fill.startsWith('#')
                            ? singleObj.fill
                            : '#94a3b8'
                        }
                        onChange={(e) => {
                          selectedObjects.forEach((o) => {
                            o.fill = e.target.value;
                            o.noFill = false;
                            delete o.texture;
                          });
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-7 h-6 p-0 border border-slate-200 rounded cursor-pointer"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                      Borda
                      <input
                        type="color"
                        value={
                          singleObj?.stroke && singleObj.stroke.startsWith('#')
                            ? singleObj.stroke
                            : '#0f172a'
                        }
                        onChange={(e) => {
                          selectedObjects.forEach((o) => {
                            o.stroke = e.target.value;
                          });
                          saveAutoLocal();
                          drawCanvas();
                          bumpUi();
                        }}
                        className="w-7 h-6 p-0 border border-slate-200 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="block text-[11px] text-slate-600">
                    Opacidade (
                    {Math.round(
                      ((singleObj?.opacity !== undefined ? singleObj.opacity : 1) as number) *
                        100
                    )}
                    %)
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={singleObj?.opacity ?? 1}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        selectedObjects.forEach((o) => {
                          o.opacity = val;
                        });
                        saveAutoLocal();
                        drawCanvas();
                        bumpUi();
                      }}
                      className="w-full"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Text Edit / Insert Modal */}
      {textModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setTextModal(null);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              textModal.onConfirm(textModalInput);
              setTextModal(null);
            }}
            className="w-full max-w-sm bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{textModal.title}</h3>
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <textarea
                rows={3}
                autoFocus
                value={textModalInput}
                onChange={(e) => setTextModalInput(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Calibrate Scale Modal */}
      {calibrateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCalibrateModal(null);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const meters = parseFloat(calibrateModal.metersInput.replace(',', '.'));
              if (meters > 0) {
                cadRef.current.scale.ppm =
                  Math.round((calibrateModal.distPx / meters) * 100) / 100;
                saveAutoLocal();
                drawCanvas();
                bumpUi();
                onNotify(`Escala calibrada: 1m = ${cadRef.current.scale.ppm}px`);
              }
              setCalibrateModal(null);
            }}
            className="w-full max-w-sm bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Calibrar Escala Real</h3>
              <button
                type="button"
                onClick={() => setCalibrateModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              <p className="text-xs text-slate-600">
                Distância marcada: <strong>{Math.round(calibrateModal.distPx)} pixels</strong>. Informe a medida real em metros:
              </p>
              <input
                type="text"
                autoFocus
                value={calibrateModal.metersInput}
                onChange={(e) =>
                  setCalibrateModal({ ...calibrateModal, metersInput: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCalibrateModal(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
              >
                Aplicar Escala
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Clear Scene Modal */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmClearOpen(false);
          }}
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Limpar Prancheta do Croqui</h3>
            </div>
            <div className="p-4 text-xs text-slate-600">
              Deseja limpar os elementos desenhados neste croqui? Você poderá desfazer (Ctrl+Z) ou gerar novamente pelos veículos e Ficha de Local.
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const cadCur = cadRef.current;
                  cadCur.objects = [];
                  cadCur.selectedIds = [];
                  cadCur.counters = { vehicle: 1, evidence: 1 };
                  if (cadCur.report.showStamp) {
                    cadCur.objects.push(
                      createReportObject('stamp', cadCur.camera, cadCur.objects, cadCur.report)
                    );
                  }
                  if (cadCur.report.showLegend) {
                    cadCur.objects.push(
                      createReportObject('legend', cadCur.camera, cadCur.objects, cadCur.report)
                    );
                  }
                  pushHistory();
                  drawCanvas();
                  void saveProjectNow();
                  setConfirmClearOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
              >
                Limpar Tudo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Element Creator Modal (Viários, Urbanos, Sinalização, Veículos, Perícia) */}
      {newElementModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewElementModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveNewElementFromModal(e)}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Inserir Novo Elemento no Croqui
                </h3>
                <p className="text-xs text-slate-500">
                  Crie elementos viários, urbanos, sinalizações, vestígios ou veículos editáveis na biblioteca.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewElementModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-slate-700 font-medium">
                  Categoria
                  <select
                    value={newElCategory}
                    onChange={(e) =>
                      setNewElCategory(
                        e.target.value as 'roads' | 'urban' | 'signs' | 'vehicles' | 'evidence'
                      )
                    }
                    className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="roads">Elementos Viários</option>
                    <option value="urban">Elementos Urbanos</option>
                    <option value="signs">Sinalização</option>
                    <option value="vehicles">Veículos (Superior & Lateral)</option>
                    <option value="evidence">Vestígios / Perícia</option>
                  </select>
                </label>

                <label className="block text-slate-700 font-medium">
                  Modo de Criação
                  <select
                    value={newElShapeMode}
                    onChange={(e) =>
                      setNewElShapeMode(e.target.value as 'image' | 'rect' | 'circle')
                    }
                    className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="image">Imagem (PNG / JPG / SVG)</option>
                    <option value="rect">Retângulo Vetorial Editável</option>
                    <option value="circle">Círculo Vetorial Editável</option>
                  </select>
                </label>
              </div>

              <label className="block text-slate-700 font-medium">
                Nome do Elemento
                <input
                  type="text"
                  required
                  value={newElName}
                  onChange={(e) => setNewElName(e.target.value)}
                  placeholder={
                    newElCategory === 'vehicles'
                      ? 'Ex: Ambulância UTI, Trator, Carreta...'
                      : newElCategory === 'roads'
                        ? 'Ex: Trevo Viário, Ponte, Pista Dupla...'
                        : 'Ex: Quiosque, Banca, Abrigo de Ônibus...'
                  }
                  className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:border-[#004258]"
                />
              </label>

              <div className="grid grid-cols-4 gap-2.5">
                <label className="block text-slate-700">
                  Largura (m)
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    value={newElW}
                    onChange={(e) => setNewElW(e.target.value)}
                    className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                  />
                </label>
                <label className="block text-slate-700">
                  Comp. / Alt. (m)
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    value={newElH}
                    onChange={(e) => setNewElH(e.target.value)}
                    className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                  />
                </label>
                <label className="block text-slate-700">
                  Cor Base
                  <input
                    type="color"
                    value={newElFill}
                    onChange={(e) => setNewElFill(e.target.value)}
                    className="w-full mt-1 h-8 p-0.5 border border-slate-300 rounded cursor-pointer"
                  />
                </label>
                <label className="block text-slate-700">
                  Borda
                  <input
                    type="color"
                    value={newElStroke}
                    onChange={(e) => setNewElStroke(e.target.value)}
                    className="w-full mt-1 h-8 p-0.5 border border-slate-300 rounded cursor-pointer"
                  />
                </label>
              </div>

              {newElShapeMode === 'image' && (
                <div className="border border-slate-200 rounded-md p-3 bg-slate-50 space-y-3">
                  {newElCategory === 'vehicles' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-white border border-slate-200 rounded p-2.5 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700">
                          Imagem Vista Superior
                        </div>
                        {newElTopDataUrl ? (
                          <img
                            src={newElTopDataUrl}
                            alt="Prévia superior"
                            className="h-16 w-full object-contain bg-slate-100 rounded border border-slate-200"
                          />
                        ) : (
                          <div className="h-16 flex items-center justify-center text-[11px] text-slate-400 bg-slate-50 border border-dashed border-slate-300 rounded">
                            Sem imagem
                          </div>
                        )}
                        <label className="inline-flex w-full items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#004258] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded cursor-pointer">
                          <Upload className="w-3 h-3" />
                          {newElBusy ? 'Processando...' : 'Carregar Superior'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={async (ev) => {
                              const f = ev.target.files?.[0];
                              ev.target.value = '';
                              if (!f) return;
                              setNewElBusy(true);
                              try {
                                const url = await prepareVehicleImagePng(f);
                                setNewElTopDataUrl(url);
                              } catch (err) {
                                onNotify(
                                  err instanceof Error ? err.message : 'Imagem inválida.',
                                  'error'
                                );
                              } finally {
                                setNewElBusy(false);
                              }
                            }}
                          />
                        </label>
                      </div>

                      <div className="bg-white border border-slate-200 rounded p-2.5 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700">
                          Imagem Vista Lateral
                        </div>
                        {newElSideDataUrl ? (
                          <img
                            src={newElSideDataUrl}
                            alt="Prévia lateral"
                            className="h-16 w-full object-contain bg-slate-100 rounded border border-slate-200"
                          />
                        ) : (
                          <div className="h-16 flex items-center justify-center text-[11px] text-slate-400 bg-slate-50 border border-dashed border-slate-300 rounded">
                            Opcional (ou igual)
                          </div>
                        )}
                        <label className="inline-flex w-full items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#004258] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded cursor-pointer">
                          <Upload className="w-3 h-3" />
                          {newElBusy ? 'Processando...' : 'Carregar Lateral'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={async (ev) => {
                              const f = ev.target.files?.[0];
                              ev.target.value = '';
                              if (!f) return;
                              setNewElBusy(true);
                              try {
                                const url = await prepareVehicleImagePng(f);
                                setNewElSideDataUrl(url);
                              } catch (err) {
                                onNotify(
                                  err instanceof Error ? err.message : 'Imagem inválida.',
                                  'error'
                                );
                              } finally {
                                setNewElBusy(false);
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded p-3 flex items-center gap-3">
                      {newElTopDataUrl ? (
                        <img
                          src={newElTopDataUrl}
                          alt="Prévia elemento"
                          className="w-16 h-16 object-contain bg-slate-100 rounded border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 flex items-center justify-center text-[10px] text-slate-400 bg-slate-50 border border-dashed border-slate-300 rounded shrink-0 text-center px-1">
                          Prévia
                        </div>
                      )}
                      <div className="flex-1 space-y-1.5">
                        <div className="text-[11px] text-slate-600">
                          Envie uma imagem PNG (preferencialmente transparente) ou com fundo branco liso (removido automaticamente).
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#004258] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {newElBusy ? 'Processando...' : 'Selecionar Imagem'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={async (ev) => {
                              const f = ev.target.files?.[0];
                              ev.target.value = '';
                              if (!f) return;
                              setNewElBusy(true);
                              try {
                                const url = await prepareVehicleImagePng(f);
                                setNewElTopDataUrl(url);
                              } catch (err) {
                                onNotify(
                                  err instanceof Error ? err.message : 'Imagem inválida.',
                                  'error'
                                );
                              } finally {
                                setNewElBusy(false);
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newElRecolorWhite}
                      onChange={(e) => setNewElRecolorWhite(e.target.checked)}
                    />
                    Substituir pixels brancos da imagem pela cor selecionada (ideal para silhuetas editáveis)
                  </label>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewElementModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={newElBusy}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded cursor-pointer"
              >
                Salvar e Inserir no Croqui
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Vehicle Image Replacement Modal (White = Vehicle Color) */}
      {vehImgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setVehImgModalOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Imagens dos Veículos (Superior & Lateral)
                </h3>
                <p className="text-xs text-slate-500">
                  Substitua as imagens mantendo a carroceria em branco — os tons brancos assumem automaticamente a cor do veículo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVehImgModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-slate-700 font-medium">
                  Tipo de Veículo
                  <select
                    value={vehImgSelectedType}
                    onChange={(e) =>
                      setVehImgSelectedType(e.target.value as VehicleSubtype)
                    }
                    className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    {Object.entries(VEHICLE_TYPES).map(([sub, spec]) => (
                      <option key={sub} value={sub}>
                        {spec.name} ({customVehImgs[sub]?.topPng || customVehImgs[sub]?.sidePng ? 'Personalizado' : 'Padrão'})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="text-slate-700 font-medium">
                    Testar Recolorização (Branco = Cor)
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {['#ffffff', '#2563eb', '#dc2626', '#64748b', '#eab308', '#1e293b'].map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setVehImgPreviewColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded border cursor-pointer ${
                            vehImgPreviewColor === c
                              ? 'ring-2 ring-[#004258] border-white'
                              : 'border-slate-300'
                          }`}
                          title={`Simular cor ${c}`}
                        />
                      )
                    )}
                    <input
                      type="color"
                      value={vehImgPreviewColor}
                      onChange={(e) => setVehImgPreviewColor(e.target.value)}
                      className="w-7 h-6 p-0 border border-slate-300 rounded cursor-pointer"
                      title="Escolher outra cor"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['top', 'side'] as const).map((viewKey) => {
                  const hasCustom = Boolean(
                    viewKey === 'top'
                      ? customVehImgs[vehImgSelectedType]?.topPng
                      : customVehImgs[vehImgSelectedType]?.sidePng
                  );
                  const viewLabel = viewKey === 'top' ? 'Vista Superior' : 'Vista Lateral';
                  return (
                    <div
                      key={viewKey}
                      className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{viewLabel}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            hasCustom
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {hasCustom ? 'Personalizada' : 'Vetor Padrão'}
                        </span>
                      </div>

                      <div className="bg-white border border-slate-200 rounded p-2 flex items-center justify-center">
                        <VehicleThumb
                          subtype={vehImgSelectedType}
                          view={viewKey}
                          color={vehImgPreviewColor}
                          width={220}
                          height={90}
                          version={customVehVersion}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {vehImgBusyView === viewKey
                            ? 'Processando PNG...'
                            : `Enviar Nova Imagem (${viewLabel})`}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={async (ev) => {
                              const file = ev.target.files?.[0];
                              ev.target.value = '';
                              if (!file) return;
                              setVehImgBusyView(viewKey);
                              try {
                                const pngDataUrl = await prepareVehicleImagePng(file);
                                const updated = setCustomVehicleImageForType(
                                  vehImgSelectedType,
                                  viewKey,
                                  pngDataUrl
                                );
                                await saveAssetsBundle(
                                  { ...updated },
                                  assetsRef.current.customSymbols,
                                  `${viewLabel} de ${VEHICLE_TYPES[vehImgSelectedType].name} atualizada e salva.`
                                );
                              } catch (err) {
                                onNotify(
                                  err instanceof Error
                                    ? err.message
                                    : 'Falha ao processar imagem.',
                                  'error'
                                );
                              } finally {
                                setVehImgBusyView(null);
                              }
                            }}
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const dataUrl = renderBaseVehiclePngDataUrl(
                                vehImgSelectedType,
                                viewKey
                              );
                              if (!dataUrl) return;
                              const a = document.createElement('a');
                              a.href = dataUrl;
                              a.download = `${vehImgSelectedType}_${viewKey}_base_branco.png`;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                            }}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            PNG base (branco)
                          </button>

                          <button
                            type="button"
                            disabled={!hasCustom}
                            onClick={() => {
                              const updated = setCustomVehicleImageForType(
                                vehImgSelectedType,
                                viewKey,
                                undefined
                              );
                              void saveAssetsBundle(
                                { ...updated },
                                assetsRef.current.customSymbols,
                                `${viewLabel} de ${VEHICLE_TYPES[vehImgSelectedType].name} restaurada ao padrão.`
                              );
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-red-600 bg-white hover:bg-red-50 disabled:opacity-40 border border-red-200 rounded cursor-pointer"
                          >
                            Restaurar Padrão
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  void saveAssetsBundle(
                    {},
                    assetsRef.current.customSymbols,
                    'Todas as imagens de veículos foram restauradas ao padrão.'
                  );
                }}
                className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded cursor-pointer"
              >
                Restaurar Todos ao Padrão
              </button>
              <button
                type="button"
                onClick={() => setVehImgModalOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Landscape Final Image Preview & Export Modal (Realistic Croqui + Technical CAD) */}
      {landscapeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLandscapeModalOpen(false);
          }}
        >
          <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Imagem Final do Croqui (Formato Paisagem)
                </h3>
                <p className="text-xs text-slate-500">
                  Demanda {demanda.demanda} · Croqui realista em paisagem (16:9) ou planta técnica editável ({landscapeDimensions.w} × {landscapeDimensions.h} px)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLandscapeViewMode('realistic')}
                    className={`px-3 py-1 rounded font-medium cursor-pointer ${
                      landscapeViewMode === 'realistic'
                        ? 'bg-[#004258] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Croqui Realista (IA)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLandscapeViewMode('technical')}
                    className={`px-3 py-1 rounded font-medium cursor-pointer ${
                      landscapeViewMode === 'technical'
                        ? 'bg-[#004258] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Croqui Técnico (CAD)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setLandscapeModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {landscapeViewMode === 'realistic' && (
              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
                <label className="inline-flex items-center gap-1.5 text-slate-700">
                  Estilo:
                  <select
                    value={realisticStylePreset}
                    onChange={(e) =>
                      setRealisticStylePreset(
                        e.target.value as 'aerial-photo' | '3d-forensic'
                      )
                    }
                    className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="aerial-photo">Vista Aérea Fotorrealista</option>
                    <option value="3d-forensic">Ilustração 3D Pericial</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={realisticHighQuality}
                    onChange={(e) => setRealisticHighQuality(e.target.checked)}
                  />
                  Alta Definição (2K)
                </label>

                <input
                  type="text"
                  value={realisticCustomPrompt}
                  onChange={(e) => setRealisticCustomPrompt(e.target.value)}
                  placeholder="Ajuste opcional (ex: dia nublado, piso molhado, árvore à direita)..."
                  className="flex-1 min-w-[200px] px-2.5 py-1 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-[#004258]"
                />

                <button
                  type="button"
                  disabled={generatingRealistic}
                  onClick={() => {
                    const cadCur = cadRef.current;
                    const aiRefCanvas = generateLandscapeExportCanvas(
                      {
                        objects: cadCur.objects,
                        selectedIds: [],
                        layers: cadCur.layers,
                        camera: cadCur.camera,
                        scale: cadCur.scale,
                        grid: cadCur.grid,
                        background: cadCur.background,
                        report: cadCur.report,
                        textures: cadCur.textures,
                        tool: 'select',
                      },
                      { scaleFactor: 1, includeGrid: false }
                    );
                    void triggerRealisticCroquiRender(aiRefCanvas.toDataURL('image/png'));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded cursor-pointer whitespace-nowrap"
                >
                  {generatingRealistic ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {generatingRealistic
                    ? 'Renderizando Realista...'
                    : realisticImageUrl
                      ? 'Regenerar Realista'
                      : 'Gerar Croqui Realista'}
                </button>
              </div>
            )}

            <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center relative min-h-[320px]">
              {landscapeViewMode === 'realistic' ? (
                realisticImageUrl ? (
                  <div className="relative flex flex-col items-center gap-1.5">
                    <img
                      src={realisticImageUrl}
                      alt="Croqui Realista em Formato Paisagem"
                      className="max-w-full max-h-[56vh] object-contain bg-white border border-slate-300 shadow-sm rounded"
                    />
                    {realisticModelUsed && (
                      <span className="text-[11px] text-slate-500">
                        Imagem renderizada em formato paisagem (16:9) fiel aos veículos e elementos posicionados no croqui.
                      </span>
                    )}
                    {generatingRealistic && (
                      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px] rounded flex items-center justify-center">
                        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-slate-800 shadow-lg">
                          <Loader2 className="w-4 h-4 animate-spin text-[#004258]" />
                          <span>Atualizando renderização realista do croqui...</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : generatingRealistic ? (
                  <div className="bg-white border border-slate-200 rounded-lg px-6 py-5 flex flex-col items-center gap-2.5 text-center shadow-sm max-w-md">
                    <Loader2 className="w-6 h-6 animate-spin text-[#004258]" />
                    <div className="text-xs font-semibold text-slate-800">
                      Renderizando croqui com imagens realistas em paisagem...
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Convertendo vias, elementos urbanos, sinalizações e veículos cadastrados mantendo posições e rótulos técnicos.
                    </p>
                  </div>
                ) : realisticError ? (
                  <div className="bg-white border border-red-200 rounded-lg p-5 max-w-md text-center space-y-3 shadow-sm">
                    <div className="text-xs font-semibold text-red-700">
                      Não foi possível renderizar a imagem realista
                    </div>
                    <p className="text-xs text-slate-600">{realisticError}</p>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const cadCur = cadRef.current;
                          const aiRefCanvas = generateLandscapeExportCanvas(
                            {
                              objects: cadCur.objects,
                              selectedIds: [],
                              layers: cadCur.layers,
                              camera: cadCur.camera,
                              scale: cadCur.scale,
                              grid: cadCur.grid,
                              background: cadCur.background,
                              report: cadCur.report,
                              textures: cadCur.textures,
                              tool: 'select',
                            },
                            { scaleFactor: 1, includeGrid: false }
                          );
                          void triggerRealisticCroquiRender(
                            aiRefCanvas.toDataURL('image/png')
                          );
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#004258] rounded cursor-pointer"
                      >
                        Tentar Novamente
                      </button>
                      <button
                        type="button"
                        onClick={() => setLandscapeViewMode('technical')}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded cursor-pointer"
                      >
                        Ver Croqui Técnico
                      </button>
                    </div>
                  </div>
                ) : null
              ) : landscapePreviewUrl ? (
                <img
                  src={landscapePreviewUrl}
                  alt="Prévia Técnica do Croqui em Paisagem"
                  className="max-w-full max-h-[58vh] object-contain bg-white border border-slate-300 shadow-sm rounded"
                />
              ) : null}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              {landscapeViewMode === 'technical' ? (
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    Qualidade:
                    <select
                      value={exportScale}
                      onChange={(e) => setExportScale(Number(e.target.value) as 1 | 2 | 3)}
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      <option value={1}>Padrão (1x)</option>
                      <option value={2}>Alta Resolução (2x)</option>
                      <option value={3}>Impressão (3x)</option>
                    </select>
                  </label>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportIncludeGrid}
                      onChange={(e) => setExportIncludeGrid(e.target.checked)}
                    />
                    Incluir grade métrica
                  </label>
                </div>
              ) : (
                <div className="text-xs text-slate-600">
                  {realisticImageUrl
                    ? 'Exportação e galeria utilizarão a imagem realista em formato paisagem.'
                    : 'Aguardando renderização realista (você também pode alternar para o Croqui Técnico).'}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadLandscape('png')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadLandscape('jpg')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Baixar JPG
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadLandscape('svg')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  SVG
                </button>
                <button
                  type="button"
                  disabled={
                    savingToGaleria ||
                    (landscapeViewMode === 'realistic' &&
                      !realisticImageUrl &&
                      generatingRealistic)
                  }
                  onClick={() => void handleSaveLandscapeGaleria()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer"
                >
                  {savingToGaleria ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileCheck2 className="w-3.5 h-3.5" />
                  )}
                  {savingToGaleria ? 'Salvando...' : 'Salvar na Galeria do Laudo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
