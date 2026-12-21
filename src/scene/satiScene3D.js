/**
 * SATI Studio-Grade 3D Low-Poly Fortune-Teller Tent Engine (Three.js + GLTFLoader + Bloom IBL)
 * - โหลดโมเดล 3D Low-Poly (.glb) ทั้ง 4 ชุดผ่าน GLTFLoader:
 *   1. /models/sanctuary_room.glb  (กระโจมหมอดู + พรมแขวนผนัง 3 ผืน + ลูกแก้วคริสตัลขาตั้ง 3 ขา + โพชัน)
 *   2. /models/divination_table.glb (โต๊ะแปดเหลี่ยมผ้ากำมะหยี่ขอบทอง + พู่ห้อย + เชิงเทียน)
 *   3. /models/sati_custom.glb (ถ้ามี) หรือ /models/sati_archmage.glb (หมอดูสติ ผ้าโพกศีรษะและชุดปักทอง)
 *   4. /models/player_hands.glb    (มือผู้เล่นสวมกำไลทองและแหวนอัญมณีซ้าย/ขวา)
 * - ใช้ RoomEnvironment IBL + 2048x2048 PCFSoftShadow + EffectComposer (UnrealBloomPass + OutputPass)
 * - ผสาน Procedural CanvasTexture สำหรับลายปักเสื้อคลุม ผ้ากำมะหยี่ปูโต๊ะ พรมแขวน และผนังกระโจม
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCardBackTexture, createCardFrontTexture } from '../data/tarot78.js';
import {
  createRobeEmbroideryTexture,
  createVelvetTableClothTexture,
  createTapestryTexture,
  createTentWallTexture,
  createSanctuaryPBRSurfaceMaps
} from './proceduralTextures.js';

export const CAM_POS = {
  login: new THREE.Vector3(0, 4.1, 8.1),
  loginLook: new THREE.Vector3(0, 2.0, -2.0),
  ledger: new THREE.Vector3(0, 2.9, 3.6),
  ledgerLook: new THREE.Vector3(0, 0.95, 1.25),
  ritualStart: new THREE.Vector3(0, 4.05, 7.15),
  ritualStartLook: new THREE.Vector3(0, 1.72, -1.10),
  view1P: new THREE.Vector3(0, 3.22, 4.44),
  view1PLook: new THREE.Vector3(0, 1.42, -0.50),
  view2P: new THREE.Vector3(0, 5.25, 2.05),
  view2PLook: new THREE.Vector3(0, 0.95, 0.15)
};

export function createSati3DEngine(options = {}) {
  const {
    canvas,
    state,
    qualityMode: initialQualityOption,
    onCardPicked,
    onSpreadCardInspect,
    onCrystalInspect,
    onDiscardInspect,
    onModelsLoaded,
    onSpreadProjection: directOnSpreadProjection,
    callbacks
  } = options || {};
  const onSpreadProjection = typeof directOnSpreadProjection === 'function'
    ? directOnSpreadProjection
    : (typeof callbacks?.onSpreadProjection === 'function' ? callbacks.onSpreadProjection : null);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#241826');
  scene.fog = new THREE.FogExp2('#291c2b', 0.014);

  const isCompactDevice = () =>
    (typeof window !== 'undefined' && window.innerWidth < 820) ||
    (typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));

  const normalizeQualityMode = (mode) =>
    mode === 'high' || mode === 'low' || mode === 'auto' ? mode : 'auto';

  const setDocumentPerfDataset = (val) => {
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset) {
      document.documentElement.dataset.satiPerf = val;
    }
  };

  let qualityMode = normalizeQualityMode(initialQualityOption ?? state?.graphicsQuality);
  let adaptiveDprCapOverride = null;
  let adaptiveShadowsDisabled = false;
  let slowFrameCount = 0;

  const resolveQualityConfig = (mode) => {
    const normalized = normalizeQualityMode(mode);
    const compact = isCompactDevice();
    if (normalized === 'high') {
      return {
        mode: 'high',
        useTransmission: true,
        useBloom: true,
        shadowMapSize: 1536,
        shadowsEnabled: true,
        dprCap: 1.75,
        particlesVisible: true,
        perfTag: 'high'
      };
    }
    if (normalized === 'low') {
      return {
        mode: 'low',
        useTransmission: false,
        useBloom: false,
        shadowMapSize: 512,
        shadowsEnabled: false,
        dprCap: 1.0,
        particlesVisible: false,
        perfTag: 'low'
      };
    }
    return {
      mode: 'auto',
      useTransmission: false,
      useBloom: !compact,
      shadowMapSize: compact ? 512 : 1024,
      shadowsEnabled: true,
      dprCap: compact ? 1.25 : 1.5,
      particlesVisible: true,
      perfTag: compact ? 'low' : 'auto'
    };
  };

  const initialQualityCfg = resolveQualityConfig(qualityMode);
  let useTransmissionCrystal = initialQualityCfg.useTransmission;
  let useBloomComposer = initialQualityCfg.useBloom;

  const getCappedDpr = () => {
    let cap = resolveQualityConfig(qualityMode).dprCap;
    if (qualityMode === 'auto' && adaptiveDprCapOverride !== null) {
      cap = Math.min(cap, adaptiveDprCapOverride);
    }
    const rawDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    return Math.min(rawDpr, cap);
  };

  let cachedViewport = null;
  function updateCachedViewport(fallbackW = 0, fallbackH = 0) {
    let rect = null;
    if (typeof canvas?.getBoundingClientRect === 'function') {
      rect = canvas.getBoundingClientRect();
    }
    const left = Number.isFinite(Number(rect?.left)) ? Number(rect.left) : 0;
    const top = Number.isFinite(Number(rect?.top)) ? Number(rect.top) : 0;
    const winW = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
    const winH = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
    const rectW = Number(rect?.width) || 0;
    const rectH = Number(rect?.height) || 0;
    let width = rectW || Number(canvas?.clientWidth) || Number(fallbackW) || winW || Number(canvas?.width) || 0;
    let height = rectH || Number(canvas?.clientHeight) || Number(fallbackH) || winH || Number(canvas?.height) || 0;
    if (
      Number.isFinite(fallbackW) &&
      Number.isFinite(fallbackH) &&
      fallbackW > 0 &&
      fallbackH > 0 &&
      winW > 0 &&
      winH > 0 &&
      (Math.abs(width - fallbackW) > 1 || Math.abs(height - fallbackH) > 1)
    ) {
      width = fallbackW;
      height = fallbackH;
    }
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      cachedViewport = { left, top, width, height };
    } else {
      cachedViewport = null;
    }
    return cachedViewport;
  }

  const initViewport = updateCachedViewport();
  const winW0 = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
  const winH0 = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
  const initWidth = initViewport ? initViewport.width : Math.max(1, winW0 || 1);
  const initHeight = initViewport ? initViewport.height : Math.max(1, winH0 || 1);

  const currentCamPos = CAM_POS.ritualStart.clone();
  const currentCamLook = CAM_POS.ritualStartLook.clone();
  let targetCamPos = CAM_POS.ritualStart.clone();
  let targetCamLook = CAM_POS.ritualStartLook.clone();
  let cameraDampSpeed = 3.8;
  let animFrameId = null;
  let isDisposed = false;
  let contextLost = false;
  let currentAspect = initWidth / Math.max(1, initHeight);
  let camAspectZOffset = 0;
  let camAspectYOffset = 0;

  const camera = new THREE.PerspectiveCamera(48, currentAspect, 0.1, 50);
  camera.position.copy(currentCamPos);
  camera.lookAt(currentCamLook);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(initWidth, initHeight);
  renderer.setPixelRatio(getCappedDpr());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.84;
  renderer.shadowMap.enabled = initialQualityCfg.shadowsEnabled;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if ('transmissionResolutionScale' in renderer) {
    renderer.transmissionResolutionScale = isCompactDevice() ? 0.35 : 0.55;
  }

  // Image-Based Lighting (RoomEnvironment) for soft warm gold & crystal reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  pmremGenerator.dispose();

  // Post-Processing Pipeline: RenderPass -> Subtle Warm Glow Bloom -> ToneMapped OutputPass
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(getCappedDpr());
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(initWidth * 0.5)), Math.max(1, Math.floor(initHeight * 0.5))),
    0.13,
    0.40,
    0.94
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(0, 0);
  let pointerMoved = false;
  let pointerValid = false;
  let pointerBlockedByUI = false;
  let frameCounter = 0;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const cardBackTex = createCardBackTexture();
  cardBackTex.anisotropy = maxAniso;

  // Studio Procedural Canvas Textures mapped onto GLB materials by material.name
  const textureMapByMaterial = {
    RobeEmbroidered: createRobeEmbroideryTexture(),
    TableVelvet: createVelvetTableClothTexture(),
    TapestrySunEye: createTapestryTexture('sun_eye'),
    TapestrySacredOrb: createTapestryTexture('sacred_orb'),
    TapestryStarNight: createTapestryTexture('star_night'),
    TentWalls: createTentWallTexture()
  };

  // Stylized Low-Poly PBR Surface Library (Color Grain + Bump Depth) multiplying cleanly with Blender Base Colors
  const pbrSurfaceLib = createSanctuaryPBRSurfaceMaps();
  Object.values(pbrSurfaceLib).forEach((entry) => {
    if (entry?.map) entry.map.anisotropy = maxAniso;
    if (entry?.bumpMap) entry.bumpMap.anisotropy = maxAniso;
  });
  const pbrCategoryByMaterial = {
    SanctuaryDoorWood: 'wood',
    SanctuaryDoorPanel: 'wood',
    SanctuaryDoorFrame: 'wood',
    TableWalnut: 'wood',
    TableWalnutDark: 'wood',
    FloorOak: 'wood',
    FloorOakDark: 'wood',
    SideTableWalnut: 'wood',
    SatiThroneWood: 'wood',
    LimestoneMain: 'sandstone',
    LimestoneDark: 'sandstone',
    LimestoneTrim: 'sandstone',
    CurtainDustyRose: 'fabric',
    CurtainFold: 'fabric',
    RugBurgundy: 'fabric',
    SatiBurgundy: 'fabric',
    SatiBurgundyMid: 'fabric',
    SatiBurgundyDeep: 'fabric',
    SatiIvoryTunic: 'fabric',
    SatiIvoryShadow: 'fabric',
    SatiThroneVelvet: 'fabric',
    SleeveBurgundy: 'fabric',
    SleeveIvory: 'fabric',
    CandleBrass: 'metal',
    BrassMount: 'metal',
    CrystalStandBronze: 'metal',
    TableAntiqueGold: 'metal',
    SatiAntiqueGold: 'metal',
    SatiGoldDeep: 'metal',
    RugGoldTrim: 'metal',
    SleeveAntiqueGold: 'metal',
    WroughtIron: 'metal',
    BookWine: 'leatherWax',
    BookForest: 'leatherWax',
    BookOchre: 'leatherWax',
    CandleWax: 'leatherWax',
    ShelfCandleWax: 'leatherWax'
  };

  let satiGroup = null;
  let satiTorso = null;
  let satiHead = null;
  let satiJaw = null;
  let satiMouthOpen = null;
  let satiMoodSmile = null;
  let satiMoodConcerned = null;
  let satiBrowL = null;
  let satiBrowR = null;
  let satiEyelidL = null;
  let satiEyelidR = null;
  let satiLeftArm = null;
  let satiRightArm = null;
  let satiLeftForearm = null;
  let satiRightForearm = null;
  let satiTorsoBaseY = 0;
  let satiHeadBaseY = 1.47;
  let satiBrowLBaseY = 0.164;
  let satiBrowRBaseY = 0.164;
  let satiGroupBaseY = 0.14;
  let satiHasRigNodes = false;
  let satiNextBlinkAt = 2.6;
  let satiBlinkEndAt = 0;
  let exprHappyWeight = 0;
  let exprConcernedWeight = 0;
  let satiShuffleState = {
    active: false,
    startTime: 0,
    duration: 1.85,
    packetMeshes: [],
    dealtFan: false,
    onDone: null
  };
  let satiMixer = null;
  let satiActions = {};
  let activeSatiClip = '';
  let satiEyeLBone = null;
  let satiEyeRBone = null;
  let satiHeadBone = null;
  let gazeX = 0;
  let gazeY = 0;
  let elapsedTime = 0;
  let playerLeftHand = null;
  let playerRightHand = null;
  let arcaneParticles = null;
  let particleTex = null;
  let hoverGlowTex = null;
  let hoverHighlightMesh = null;
  let hoverBeaconMesh = null;
  let cardBurstPoints = null;
  const CARD_BURST_POOL_SIZE = 36;
  let cardBurstVelX = null;
  let cardBurstVelY = null;
  let cardBurstVelZ = null;
  let cardBurstAge = null;
  let cardBurstLife = null;
  let cardBurstCursor = 0;
  let glowHaloTex = null;

  const candleLights = [];
  const glowHalos = [];
  const orbSpinMeshes = [];
  const orbCoreMeshes = [];
  const tabletopCrystalMeshes = [];
  const crystalMaterials = [];
  let crystalTapBoostUntil = 0;
  let tabletopCrystalLight = null;
  const CORE_COLOR_VIOLET = new THREE.Color('#f0a856');
  const CORE_COLOR_CYAN = new THREE.Color('#ffe8b8');
  const TABLE_CRYSTAL_LIGHT_COLOR = new THREE.Color('#ffd48c');
  const CRYSTAL_DEFAULT_EMISSIVE = new THREE.Color('#e09f4c');
  const CRYSTAL_HALO_DEFAULT_COLOR = new THREE.Color('#ffca7e');
  const _rainbowCoreColor = new THREE.Color();
  const _rainbowShellColor = new THREE.Color();
  const _rainbowLightColor = new THREE.Color();

  // Pre-allocated zero-GC scratch objects for 60 FPS animate3D loop
  const _restLeftPos = new THREE.Vector3();
  const _restRightPos = new THREE.Vector3();
  const _targetLeftPos = new THREE.Vector3();
  const _targetRightPos = new THREE.Vector3();
  const _tmpSpreadTarget = new THREE.Vector3();
  const _projWorldVec = new THREE.Vector3();
  const _projCamVec = new THREE.Vector3();
  const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const _tmpQuat = new THREE.Quaternion();
  const FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
  const BASE_HAND_SCALE = 1.88;
  const PROJECTION_DELTA_THRESHOLD = 0.35;
  let handRigL = null;
  let handRigR = null;
  let lastProjectedSpread = [];

  function applyCrystalMaterialQuality(mat) {
    if (!mat) return;
    mat.emissiveIntensity = useTransmissionCrystal ? 0.16 : 0.26;
    mat.transmission = useTransmissionCrystal ? 0.92 : 0;
    mat.opacity = useTransmissionCrystal ? 0.92 : 0.74;
    mat.needsUpdate = true;
  }

  function createFacetedCrystalMaterial(hasVertexColors = false) {
    const mat = new THREE.MeshPhysicalMaterial({
      name: 'CrystalOrbIridescent',
      color: 0xfff6e5,
      emissive: new THREE.Color('#e09f4c'),
      emissiveIntensity: useTransmissionCrystal ? 0.16 : 0.26,
      transmission: useTransmissionCrystal ? 0.92 : 0,
      ior: 1.52,
      thickness: 1.0,
      dispersion: 0.08,
      roughness: 0.08,
      metalness: 0.04,
      iridescence: 0.55,
      iridescenceIOR: 1.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.05,
      flatShading: true,
      transparent: true,
      opacity: useTransmissionCrystal ? 0.92 : 0.74,
      depthWrite: false,
      vertexColors: hasVertexColors
    });
    crystalMaterials.push(mat);
    return mat;
  }

  function createNebulaCoreMaterial() {
    return new THREE.MeshStandardMaterial({
      name: 'CrystalOrbCore',
      color: 0xfae6be,
      emissive: new THREE.Color('#e8a452'),
      emissiveIntensity: 0.68,
      roughness: 0.12,
      metalness: 0.04,
      flatShading: true
    });
  }
  let fanCardMeshes = [];
  let spreadCardMeshes = [];
  let discardCardMeshes = [];
  let hoveredCardMesh = null;
  let isFanSettled = false;
  let wasPickingForFan = Boolean(state?.isPicking);
  let lastShadowUpdateAt = 0;
  let playerShuffleGatherUntil = 0;
  let playerShuffleUntil = 0;
  const activeTimers = new Set();

  function requestShadowUpdate(immediate = true) {
    if (isDisposed || !renderer.shadowMap.enabled) return;
    renderer.shadowMap.needsUpdate = true;
    if (immediate) {
      lastShadowUpdateAt = elapsedTime;
    }
  }

  function syncPixelRatio() {
    const dpr = getCappedDpr();
    renderer.setPixelRatio(dpr);
    composer.setPixelRatio(dpr);
  }

  // Balanced Warm Cozy Sanctuary Lighting (<= 4 Active Real-Time Lights, comfortable non-glare contrast)
  const hemiLight = new THREE.HemisphereLight('#f2d6b8', '#422430', 0.62);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffd8ac', 0.84);
  keyLight.position.set(1.8, 5.4, 3.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(initialQualityCfg.shadowMapSize, initialQualityCfg.shadowMapSize);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -4.5;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 4.5;
  keyLight.shadow.camera.bottom = -4.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const warmTableSpot = new THREE.SpotLight('#ffbe78', 2.25, 12, Math.PI / 3.0, 0.82, 1.45);
  warmTableSpot.position.set(0, 4.1, 0.9);
  warmTableSpot.target.position.set(0, 0.98, -0.25);
  scene.add(warmTableSpot, warmTableSpot.target);

  function applyQualityMode(nextMode) {
    const cfg = resolveQualityConfig(nextMode);
    qualityMode = cfg.mode;
    slowFrameCount = 0;
    adaptiveDprCapOverride = null;
    adaptiveShadowsDisabled = false;
    useTransmissionCrystal = cfg.useTransmission;
    useBloomComposer = cfg.useBloom;

    crystalMaterials.forEach(applyCrystalMaterialQuality);
    if (arcaneParticles) {
      arcaneParticles.visible = cfg.particlesVisible;
    }
    glowHalos.forEach((h) => {
      h.visible = cfg.particlesVisible || h.userData?.haloType === 'crystal';
    });

    renderer.shadowMap.enabled = cfg.shadowsEnabled;
    renderer.shadowMap.autoUpdate = false;
    if (cfg.shadowsEnabled) {
      if (keyLight.shadow.mapSize.x !== cfg.shadowMapSize || keyLight.shadow.mapSize.y !== cfg.shadowMapSize) {
        keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
      requestShadowUpdate(true);
    }

    syncPixelRatio();
    setDocumentPerfDataset(cfg.perfTag);
    return qualityMode;
  }

  function enhanceStudioLowPolyGLB(rootObj) {
    rootObj.traverse((child) => {
      if (!child.isMesh) return;

      child.castShadow = true;
      child.receiveShadow = true;
      if (!child.material) return;

      const matName = (child.material.name || '').replace(/\.\d+$/, '');

      // Upgrade Iridescent Crystal Orb to MeshPhysicalMaterial preserving COLOR_0 vertexColors
      if (matName === 'CrystalOrbIridescent') {
        const phys = createFacetedCrystalMaterial(Boolean(child.geometry?.attributes?.color));
        child.material = phys;
        child.castShadow = false;
        orbSpinMeshes.push(child);
        return;
      }

      if (matName === 'CrystalOrbCore') {
        child.material = createNebulaCoreMaterial();
        child.castShadow = false;
        orbCoreMeshes.push(child);
        return;
      } else if (matName === 'TurbanJewelGlow') {
        child.material.emissiveIntensity = 1.0;
      } else if (matName === 'CandleFlame') {
        child.material.emissiveIntensity = 1.35;
        child.castShadow = false;
      }

      // Bind procedural CanvasTextures for tapestry art, velvet table, robe embroidery & tent walls
      const procTex = textureMapByMaterial[matName];
      if (procTex) {
        child.material.map = procTex;
        child.material.color.setHex(0xffffff);
        if (matName.startsWith('Tapestry')) {
          child.material.side = THREE.DoubleSide;
        }
      } else {
        // Apply stylized Low-Poly PBR grain + bump depth while preserving Blender's authored Base Color!
        const pbrKey = pbrCategoryByMaterial[matName];
        const pbrSet = pbrKey ? pbrSurfaceLib[pbrKey] : null;
        if (pbrSet && child.geometry?.attributes?.uv) {
          child.material.map = pbrSet.map;
          child.material.bumpMap = pbrSet.bumpMap;
          child.material.bumpScale = pbrSet.bumpScale;
        }
      }

      if (child.geometry?.attributes?.color && child.material.vertexColors !== true) {
        child.material.vertexColors = true;
      }
      child.material.flatShading = true;
      child.material.needsUpdate = true;
    });
  }

  function addGlowHalo(worldPos, scale, colorHex, baseOpacity, haloType = 'candle', phaseIdx = 0) {
    if (!glowHaloTex) glowHaloTex = createBokehDustTexture();
    const mat = new THREE.SpriteMaterial({
      map: glowHaloTex,
      color: colorHex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(worldPos);
    sprite.scale.set(scale, scale, 1);
    sprite.userData = {
      baseScale: scale,
      baseOpacity,
      haloType,
      phaseIdx
    };
    sprite.visible = resolveQualityConfig(qualityMode).particlesVisible || haloType === 'crystal';
    scene.add(sprite);
    glowHalos.push(sprite);
    return sprite;
  }

  function registerFlickerFlame(parentObj, nodeName, baseIntensity, haloIdx = 0) {
    const flameObj = parentObj.getObjectByName(nodeName);
    if (!flameObj) return;
    candleLights.push({
      flame: flameObj,
      baseY: flameObj.position.y,
      baseScaleX: flameObj.scale.x || 1,
      baseScaleY: flameObj.scale.y || 1,
      baseScaleZ: flameObj.scale.z || 1,
      baseIntensity
    });
    flameObj.updateMatrixWorld?.(true);
    const wp = new THREE.Vector3();
    flameObj.getWorldPosition?.(wp);
    wp.y += 0.03;
    addGlowHalo(wp, 0.30, '#ffb960', 0.28, 'candle', haloIdx);
  }

  function createBokehDustTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx && typeof ctx.createRadialGradient === 'function') {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255, 248, 224, 1.0)');
      g.addColorStop(0.38, 'rgba(255, 228, 158, 0.68)');
      g.addColorStop(1, 'rgba(255, 212, 120, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Build Soft Glowing Rising Golden Stardust Motes in the Sanctuary
  function createArcaneParticles() {
    const count = 96;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8.5;
      positions[i * 3 + 1] = 0.65 + Math.random() * 4.5;
      positions[i * 3 + 2] = -4.6 + Math.random() * 6.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleTex = createBokehDustTexture();
    const mat = new THREE.PointsMaterial({
      color: '#ffe29e',
      map: particleTex,
      size: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.38
    });
    arcaneParticles = new THREE.Points(geo, mat);
    arcaneParticles.visible = resolveQualityConfig(qualityMode).particlesVisible;
    scene.add(arcaneParticles);

    // Reusable high-contrast cyan-violet/white hover halo under the aimed fan card
    if (!hoverGlowTex) hoverGlowTex = createCardHoverGlowTexture();
    const hoverGeo = new THREE.PlaneGeometry(0.31, 0.44);
    const hoverMat = new THREE.MeshBasicMaterial({
      map: hoverGlowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    hoverHighlightMesh = new THREE.Mesh(hoverGeo, hoverMat);
    hoverHighlightMesh.rotation.order = 'YXZ';
    hoverHighlightMesh.visible = false;
    scene.add(hoverHighlightMesh);

    const beaconGeo = new THREE.OctahedronGeometry(0.032, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    hoverBeaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    hoverBeaconMesh.visible = false;
    scene.add(hoverBeaconMesh);

    // Pooled zero-GC golden sparkle burst triggered at card flip mid-arc
    const burstPos = new Float32Array(CARD_BURST_POOL_SIZE * 3);
    cardBurstVelX = new Float32Array(CARD_BURST_POOL_SIZE);
    cardBurstVelY = new Float32Array(CARD_BURST_POOL_SIZE);
    cardBurstVelZ = new Float32Array(CARD_BURST_POOL_SIZE);
    cardBurstAge = new Float32Array(CARD_BURST_POOL_SIZE);
    cardBurstLife = new Float32Array(CARD_BURST_POOL_SIZE);
    for (let i = 0; i < CARD_BURST_POOL_SIZE; i++) {
      burstPos[i * 3 + 1] = -999;
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    const burstMat = new THREE.PointsMaterial({
      color: '#f7df9d',
      map: particleTex,
      size: 0.056,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.72
    });
    cardBurstPoints = new THREE.Points(burstGeo, burstMat);
    cardBurstPoints.visible = false;
    scene.add(cardBurstPoints);
  }

  function createCardHoverGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const g = c.getContext('2d');
    if (g) {
      g.clearRect(0, 0, c.width, c.height);
      const drawRoundBorder = (pad, lw, color, radius) => {
        const x = pad;
        const y = pad;
        const w = c.width - pad * 2;
        const h = c.height - pad * 2;
        g.beginPath();
        g.moveTo(x + radius, y);
        g.lineTo(x + w - radius, y);
        g.quadraticCurveTo(x + w, y, x + w, y + radius);
        g.lineTo(x + w, y + h - radius);
        g.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        g.lineTo(x + radius, y + h);
        g.quadraticCurveTo(x, y + h, x, y + h - radius);
        g.lineTo(x, y + radius);
        g.quadraticCurveTo(x, y, x + radius, y);
        g.closePath();
        g.strokeStyle = color;
        g.lineWidth = lw;
        g.stroke();
      };
      drawRoundBorder(12, 20, 'rgba(168, 85, 247, 0.42)', 14);
      drawRoundBorder(14, 11, 'rgba(56, 189, 248, 0.82)', 12);
      drawRoundBorder(15, 4, 'rgba(255, 255, 255, 0.98)', 11);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function triggerCardFlipBurst(worldPos) {
    if (!cardBurstPoints || !worldPos || !cardBurstLife || !cardBurstAge) return;
    if (!resolveQualityConfig(qualityMode).particlesVisible) return;
    const posAttr = cardBurstPoints.geometry?.getAttribute?.('position');
    if (!posAttr?.array) return;
    const arr = posAttr.array;
    const emitCount = 16;
    for (let n = 0; n < emitCount; n++) {
      const idx = (cardBurstCursor + n) % CARD_BURST_POOL_SIZE;
      const angle = (n / emitCount) * Math.PI * 2 + Math.random() * 0.45;
      const speed = 0.22 + Math.random() * 0.34;
      arr[idx * 3] = worldPos.x + Math.cos(angle) * 0.05;
      arr[idx * 3 + 1] = worldPos.y + 0.08 + Math.random() * 0.06;
      arr[idx * 3 + 2] = worldPos.z + Math.sin(angle) * 0.05;
      cardBurstVelX[idx] = Math.cos(angle) * speed;
      cardBurstVelY[idx] = 0.32 + Math.random() * 0.38;
      cardBurstVelZ[idx] = Math.sin(angle) * speed;
      cardBurstAge[idx] = 0;
      cardBurstLife[idx] = 0.55 + Math.random() * 0.20;
    }
    cardBurstCursor = (cardBurstCursor + emitCount) % CARD_BURST_POOL_SIZE;
    posAttr.needsUpdate = true;
    if (cardBurstPoints.material) cardBurstPoints.material.opacity = 0.78;
    cardBurstPoints.visible = true;
  }

  function extractHandRig(handObj, suffix) {
    if (!handObj) return null;
    const rig = { root: handObj, bones: {} };
    ['Wrist', 'Palm', ...FINGER_NAMES.flatMap((f) => [`${f}1`, `${f}2`])].forEach((bKey) => {
      const node = handObj.getObjectByName(`${bKey}_${suffix}`);
      if (node) {
        rig.bones[bKey] = {
          node,
          baseQuat: node.quaternion.clone(),
          curCurl: 0,
          curSplay: 0
        };
      }
    });
    return rig;
  }

  function poseHandFingers(rig, curls, splays, damp) {
    if (!rig?.bones) return;
    FINGER_NAMES.forEach((fName, idx) => {
      const b1 = rig.bones[`${fName}1`];
      const b2 = rig.bones[`${fName}2`];
      const targetC = curls[idx] ?? 0;
      const targetS = splays?.[idx] ?? 0;
      if (b1) {
        b1.curCurl += (targetC * 0.72 - b1.curCurl) * damp;
        b1.curSplay += (targetS - b1.curSplay) * damp;
        _tmpEuler.set(-b1.curCurl, b1.curSplay, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        b1.node.quaternion.copy(b1.baseQuat).multiply(_tmpQuat);
      }
      if (b2) {
        b2.curCurl += (targetC * 0.96 - b2.curCurl) * damp;
        _tmpEuler.set(-b2.curCurl, 0, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        b2.node.quaternion.copy(b2.baseQuat).multiply(_tmpQuat);
      }
    });
  }

  const MODEL_ASSET_VERSION = 'v8-pbr-uv';

  // Load all 4 Blender-crafted Low-Poly GLB models directly from /models/*.glb
  async function loadAllGLBModels() {
    const loader = new GLTFLoader();
    const loadGLB = (url) =>
      new Promise((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      });

    const [roomGltf, tableGltf, satiGltf, handsGltf] = await Promise.all([
      loadGLB(`/models/sanctuary_room.glb?v=${MODEL_ASSET_VERSION}`),
      loadGLB(`/models/divination_table.glb?v=${MODEL_ASSET_VERSION}`),
      loadGLB(`/models/sati_archmage.glb?v=${MODEL_ASSET_VERSION}`),
      loadGLB(`/models/player_hands.glb?v=${MODEL_ASSET_VERSION}`)
    ]);

    // 1. Luminous Warm Sanctuary GLB + Twin Lantern Warm Glow Halos
    const roomScene = roomGltf.scene;
    enhanceStudioLowPolyGLB(roomScene);
    for (let i = 0; i < 3; i++) {
      registerFlickerFlame(roomScene, `ShelfFlame_${i}`, 0.72, i);
    }
    addGlowHalo(new THREE.Vector3(-1.44, 2.52, -2.42), 0.95, '#ffb45c', 0.32, 'lantern', 0);
    addGlowHalo(new THREE.Vector3( 1.44, 2.52, -2.42), 0.95, '#ffb45c', 0.32, 'lantern', 1);
    scene.add(roomScene);

    // 2. Octagonal Divination Table GLB + Candle Glow Halos + Crystal Aura Halo
    const tableScene = tableGltf.scene;
    enhanceStudioLowPolyGLB(tableScene);
    for (let i = 0; i < 6; i++) {
      registerFlickerFlame(tableScene, `CandleFlame_${i}`, 0.85, i + 3);
    }
    // Register TabletopCrystalBall meshes for hover/tap scrying raycast (F4/F9)
    const tabletopOrbObj = tableScene.getObjectByName('TabletopCrystalBall');
    if (tabletopOrbObj) {
      tabletopOrbObj.traverse((child) => {
        if (child.isMesh) {
          tabletopCrystalMeshes.push(child);
        }
      });
    }
    // Center Tabletop Crystal Ball PointLight & Soft Peach-Gold Halo (F5)
    tabletopCrystalLight = new THREE.PointLight('#ffc878', 0.88, 4.6, 1.5);
    tabletopCrystalLight.position.set(0, 1.24, -0.92);
    tabletopCrystalLight.castShadow = false;
    scene.add(tabletopCrystalLight);
    addGlowHalo(new THREE.Vector3(0, 1.24, -0.92), 0.72, '#ffca7e', 0.24, 'crystal', 0);

    scene.add(tableScene);

    // 3. Wise Warm-Lit Sage Sati GLB + Living Facial & Arm Rig
    satiGroup = satiGltf.scene;
    enhanceStudioLowPolyGLB(satiGroup);
    satiGroup.scale.setScalar(1.26);
    satiGroup.position.set(0, 0.14, -2.18);
    satiGroupBaseY = 0.14;
    satiTorso = satiGroup.getObjectByName('SatiTorso');
    satiHead = satiGroup.getObjectByName('SatiHead');
    satiJaw = satiGroup.getObjectByName('SatiJaw');
    satiMouthOpen = satiGroup.getObjectByName('SatiMouthOpen');
    satiMoodSmile = satiGroup.getObjectByName('SatiMoodSmile');
    satiMoodConcerned = satiGroup.getObjectByName('SatiMoodConcerned');
    satiBrowL = satiGroup.getObjectByName('SatiBrowL');
    satiBrowR = satiGroup.getObjectByName('SatiBrowR');
    satiEyelidL = satiGroup.getObjectByName('SatiEyelidL');
    satiEyelidR = satiGroup.getObjectByName('SatiEyelidR');
    satiLeftArm = satiGroup.getObjectByName('SatiLeftArm');
    satiRightArm = satiGroup.getObjectByName('SatiRightArm');
    satiLeftForearm = satiGroup.getObjectByName('SatiLeftForearm');
    satiRightForearm = satiGroup.getObjectByName('SatiRightForearm');
    if (satiTorso) satiTorsoBaseY = satiTorso.position.y;
    if (satiHead) satiHeadBaseY = satiHead.position.y;
    if (satiBrowL) satiBrowLBaseY = satiBrowL.position.y;
    if (satiBrowR) satiBrowRBaseY = satiBrowR.position.y;
    if (satiMoodConcerned) {
      satiMoodConcerned.scale.setScalar(1);
      satiMoodConcerned.visible = false;
    }
    if (satiMoodSmile) {
      satiMoodSmile.scale.setScalar(1);
      satiMoodSmile.visible = true;
    }
    if (satiEyelidL) satiEyelidL.scale.y = 0.15;
    if (satiEyelidR) satiEyelidR.scale.y = 0.15;
    if (satiMouthOpen) satiMouthOpen.scale.y = 0.12;
    satiHasRigNodes = Boolean(!satiMixer && satiHead && satiLeftArm && satiRightArm);
    scene.add(satiGroup);

    // 4. Player First-Person Hands GLB
    const handsScene = handsGltf.scene;
    enhanceStudioLowPolyGLB(handsScene);
    handsScene.traverse((child) => {
      if (child.isSkinnedMesh || child.isMesh) {
        child.frustumCulled = false;
        child.castShadow = true;
      }
    });
    playerLeftHand = handsScene.getObjectByName('PlayerLeftHand');
    playerRightHand = handsScene.getObjectByName('PlayerRightHand');
    if (playerLeftHand) playerLeftHand.scale.setScalar(BASE_HAND_SCALE);
    if (playerRightHand) playerRightHand.scale.setScalar(BASE_HAND_SCALE);
    handRigL = extractHandRig(playerLeftHand, 'L');
    handRigR = extractHandRig(playerRightHand, 'R');
    scene.add(handsScene);

    if (!isDisposed) {
      requestShadowUpdate(true);
      needsWarmupRender = true;
    }
    state.modelsLoaded = true;
    if (onModelsLoaded) onModelsLoaded();
  }

  function getViewportDimensions() {
    if (
      cachedViewport &&
      Number.isFinite(cachedViewport.width) &&
      Number.isFinite(cachedViewport.height) &&
      cachedViewport.width > 0 &&
      cachedViewport.height > 0
    ) {
      return cachedViewport;
    }
    const winW = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
    const winH = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
    const width = winW || Number(canvas?.width) || 0;
    const height = winH || Number(canvas?.height) || 0;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return null;
    }
    return { left: 0, top: 0, width, height };
  }

  function hasSpreadProjectionChanged(nextItems) {
    if (nextItems.length !== lastProjectedSpread.length) return true;
    for (let i = 0; i < nextItems.length; i += 1) {
      const next = nextItems[i];
      const prev = lastProjectedSpread[i];
      if (
        next.slotIdx !== prev.slotIdx ||
        next.totalSlots !== prev.totalSlots ||
        next.visible !== prev.visible ||
        next.reversed !== prev.reversed ||
        next.cardName !== prev.cardName ||
        Math.abs(next.xPct - prev.xPct) > PROJECTION_DELTA_THRESHOLD ||
        Math.abs(next.yPct - prev.yPct) > PROJECTION_DELTA_THRESHOLD
      ) {
        return true;
      }
    }
    return false;
  }

  function emitSpreadProjection() {
    if (typeof onSpreadProjection !== 'function' || isDisposed) return;

    if (!Array.isArray(spreadCardMeshes) || spreadCardMeshes.length === 0) {
      if (lastProjectedSpread.length > 0) {
        lastProjectedSpread = [];
        onSpreadProjection([]);
      }
      return;
    }

    if (
      !camera ||
      typeof camera.updateMatrixWorld !== 'function' ||
      !camera.matrixWorldInverse ||
      !camera.projectionMatrix
    ) {
      return;
    }

    if (!getViewportDimensions()) return;

    camera.updateMatrixWorld();
    const totalSlotsFallback = spreadCardMeshes.length;
    const isScreenAllowed = !state?.screen || state.screen === 'game';
    const nextItems = [];

    for (let idx = 0; idx < spreadCardMeshes.length; idx += 1) {
      const mesh = spreadCardMeshes[idx];
      if (!mesh || typeof mesh.getWorldPosition !== 'function') continue;
      if (typeof mesh.updateMatrixWorld === 'function') {
        mesh.updateMatrixWorld();
      }

      mesh.getWorldPosition(_projWorldVec);
      if (
        !Number.isFinite(_projWorldVec.x) ||
        !Number.isFinite(_projWorldVec.y) ||
        !Number.isFinite(_projWorldVec.z)
      ) {
        continue;
      }

      // Project bottom-front edge of the card in camera view (+Z edge on top face)
      const scaleY = Number.isFinite(mesh.scale?.y) ? mesh.scale.y : 1;
      const scaleZ = Number.isFinite(mesh.scale?.z) ? mesh.scale.z : 1;
      _projWorldVec.y += 0.007 * scaleY;
      _projWorldVec.z += 0.17 * scaleZ;

      let isInFront = true;
      if (typeof _projCamVec.applyMatrix4 === 'function') {
        _projCamVec.copy(_projWorldVec).applyMatrix4(camera.matrixWorldInverse);
        isInFront = Number.isFinite(_projCamVec.z) && _projCamVec.z < -0.05;
      }

      if (typeof _projWorldVec.project !== 'function') continue;
      _projWorldVec.project(camera);

      const ndcValid =
        Number.isFinite(_projWorldVec.x) &&
        Number.isFinite(_projWorldVec.y) &&
        Number.isFinite(_projWorldVec.z);
      const rawXPct = ndcValid ? (_projWorldVec.x * 0.5 + 0.5) * 100 : 50;
      const rawYPct = ndcValid ? (-_projWorldVec.y * 0.5 + 0.5) * 100 : 50;

      const visible = Boolean(
        isScreenAllowed &&
        mesh.visible !== false &&
        isInFront &&
        ndcValid &&
        _projWorldVec.z >= -1 &&
        _projWorldVec.z <= 1 &&
        rawXPct >= 0 &&
        rawXPct <= 100 &&
        rawYPct >= 0 &&
        rawYPct <= 100
      );

      const xPct = Math.round(Math.max(0, Math.min(100, rawXPct)) * 100) / 100;
      const yPct = Math.round(Math.max(0, Math.min(100, rawYPct)) * 100) / 100;
      const cardData = mesh.userData?.cardData;

      nextItems.push({
        slotIdx: typeof mesh.userData?.slotIdx === 'number' ? mesh.userData.slotIdx : idx,
        totalSlots: typeof mesh.userData?.totalSlots === 'number' ? mesh.userData.totalSlots : totalSlotsFallback,
        xPct,
        yPct,
        visible,
        reversed: Boolean(mesh.userData?.reversed ?? cardData?.reversed),
        cardName: String(cardData?.name || cardData?.th || '')
      });
    }

    if (hasSpreadProjectionChanged(nextItems)) {
      lastProjectedSpread = nextItems.map((item) => ({ ...item }));
      onSpreadProjection(nextItems);
    }
  }

  function updateCameraForAspect() {
    const rawW = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
    const rawH = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
    const fallbackW = Number(canvas?.clientWidth) || Number(canvas?.width) || cachedViewport?.width || 1;
    const fallbackH = Number(canvas?.clientHeight) || Number(canvas?.height) || cachedViewport?.height || 1;
    const w = Math.max(1, Number.isFinite(rawW) && rawW > 0 ? rawW : fallbackW);
    const h = Math.max(1, Number.isFinite(rawH) && rawH > 0 ? rawH : fallbackH);
    const aspect = w / h;
    currentAspect = aspect;
    camera.aspect = aspect;

    if (aspect < 0.75) {
      // Mobile portrait viewports (aspect ~0.46 to 0.75): keep intimate table FOV >= 58 without backing camera too far
      const portraitFactor = Math.min(1, Math.max(0, (0.75 - aspect) / 0.30));
      camera.fov = 58;
      camAspectZOffset = 0.85 + portraitFactor * 1.15;
      camAspectYOffset = camAspectZOffset * 0.36;
    } else if (aspect < 1.0) {
      // Near-square / Tablet viewports (aspect 0.75 to 1.0)
      const squareFactor = (1.0 - aspect) / 0.25;
      camera.fov = 48 + squareFactor * 6;
      camAspectZOffset = squareFactor * 0.65;
      camAspectYOffset = squareFactor * 0.65 * 0.36;
    } else {
      // Desktop / Landscape viewports (aspect >= 1.0)
      camera.fov = 44;
      camAspectZOffset = 0;
      camAspectYOffset = 0;
    }
    spreadCardMeshes.forEach((m) => {
      if (m.userData.isSpreadCard && m.userData.totalSlots && m.userData.targetPos && Math.abs(m.userData.targetPos.x) <= 0.9) {
        applySpreadCardPose(m, m.userData.slotIdx, m.userData.totalSlots);
      }
    });

    isFanSettled = false;
    camera.updateProjectionMatrix();
    if (qualityMode === 'auto' && !adaptiveShadowsDisabled && adaptiveDprCapOverride === null) {
      const cfg = resolveQualityConfig('auto');
      useBloomComposer = cfg.useBloom;
      setDocumentPerfDataset(cfg.perfTag);
      if (renderer.shadowMap.enabled && (keyLight.shadow.mapSize.x !== cfg.shadowMapSize || keyLight.shadow.mapSize.y !== cfg.shadowMapSize)) {
        keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
        requestShadowUpdate(true);
      }
    }
    syncPixelRatio();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    updateCachedViewport(w, h);
    emitSpreadProjection();
  }

  function setCameraTarget(posVec, lookVec, dampSpeed = 3.8) {
    targetCamPos = posVec.clone();
    targetCamLook = lookVec.clone();
    cameraDampSpeed = Number.isFinite(dampSpeed) && dampSpeed > 0.2 ? dampSpeed : 3.8;
  }

  function snapCamera(posVec, lookVec) {
    currentCamPos.copy(posVec);
    currentCamLook.copy(lookVec);
    targetCamPos = posVec.clone();
    targetCamLook = lookVec.clone();
    camera.position.copy(currentCamPos);
    camera.lookAt(currentCamLook);
  }

  function disposeCardMesh(m, disposedGeos, disposedMats) {
    if (!m) return;
    scene.remove(m);
    if (m.geometry) {
      if (disposedGeos) {
        if (!disposedGeos.has(m.geometry)) {
          disposedGeos.add(m.geometry);
          m.geometry.dispose();
        }
      } else {
        m.geometry.dispose();
      }
    }
    if (m.material) {
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => {
          if (!mat) return;
          if (disposedMats) {
            if (!disposedMats.has(mat)) {
              disposedMats.add(mat);
              mat.dispose();
            }
          } else {
            mat.dispose();
          }
        });
      } else {
        if (disposedMats) {
          if (!disposedMats.has(m.material)) {
            disposedMats.add(m.material);
            m.material.dispose();
          }
        } else {
          m.material?.dispose();
        }
      }
    }
  }

  function clearFanCardsOnly() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    fanCardMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    fanCardMeshes = [];
    if (hoveredCardMesh?.userData?.isFanCard) {
      hoveredCardMesh = null;
    }
    isFanSettled = false;
    requestShadowUpdate(true);
  }

  function clear3DCards() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    fanCardMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    spreadCardMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    fanCardMeshes = [];
    spreadCardMeshes = [];
    hoveredCardMesh = null;
    isFanSettled = false;
    requestShadowUpdate(true);
    emitSpreadProjection();
  }

  function clearDiscardPile3D() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    discardCardMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    discardCardMeshes = [];
    requestShadowUpdate(true);
  }

  function syncDiscardPile3D(discardList = state.discardPile) {
    clearDiscardPile3D();
    const totalUsed = Array.isArray(discardList) ? discardList.length : 0;
    if (totalUsed <= 0) return;

    const layers = Math.min(totalUsed, 24);
    const geo = new THREE.BoxGeometry(0.22, 0.012, 0.34);
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#c9a456',
      roughness: 0.44,
      metalness: 0.36,
      flatShading: true
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      roughness: 0.78,
      metalness: 0.03,
      flatShading: true
    });
    const mats = [edgeMat, edgeMat, backMat, backMat, edgeMat, edgeMat];

    for (let i = 0; i < layers; i++) {
      const mesh = new THREE.Mesh(geo, mats);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      const jitterX = Math.sin(i * 1.7) * 0.012;
      const jitterZ = Math.cos(i * 2.1) * 0.012;
      mesh.position.set(-1.30 + jitterX, 1.015 + i * 0.0125, -0.58 + jitterZ);
      mesh.rotation.y = 0.24 + Math.sin(i * 1.4) * 0.06;
      mesh.userData = {
        isDiscardPile: true,
        layerIndex: i,
        discardCount: totalUsed
      };
      scene.add(mesh);
      discardCardMeshes.push(mesh);
    }
    requestShadowUpdate(true);
  }

  function spawn78CardFan(preserveSpread = false) {
    if (preserveSpread) clearFanCardsOnly();
    else clear3DCards();
    const total = state.remainingDeck.length;
    if (total === 0) return;

    const geo = new THREE.BoxGeometry(0.22, 0.014, 0.34);
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#c9a456',
      roughness: 0.44,
      metalness: 0.36,
      flatShading: true
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      roughness: 0.78,
      metalness: 0.03,
      flatShading: true
    });

    let radius = 1.62;
    let startAngle = Math.PI * 0.16;
    let endAngle = Math.PI * 0.84;
    if (currentAspect < 0.75) {
      const portraitFactor = Math.min(1, Math.max(0, (0.75 - currentAspect) / 0.30));
      radius = 1.62 - portraitFactor * 0.26;
      startAngle = Math.PI * (0.16 + portraitFactor * 0.06);
      endAngle = Math.PI * (0.84 - portraitFactor * 0.06);
    }

    state.remainingDeck.forEach((cardData, idx) => {
      // Lazy front-face material: render face-down cards with shared backMat on fan spawn for zero hitch!
      const mats = [edgeMat, edgeMat, backMat, backMat, edgeMat, edgeMat];
      const mesh = new THREE.Mesh(geo, mats);
      mesh.castShadow = false;
      mesh.receiveShadow = true;

      const t = total > 1 ? idx / (total - 1) : 0.5;
      const angle = startAngle + t * (endAngle - startAngle);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius * 0.85 + 0.18;

      mesh.position.set(x, 1.02 + idx * 0.0008, z);
      mesh.rotation.y = -angle + Math.PI / 2;
      mesh.userData = {
        cardData,
        slotIndex: idx,
        baseX: x,
        baseY: 1.02 + idx * 0.0008,
        baseZ: z,
        baseRotY: -angle + Math.PI / 2,
        isFanCard: true
      };
      scene.add(mesh);
      fanCardMeshes.push(mesh);
    });
    hoveredCardMesh = null;
    isFanSettled = false;
    requestShadowUpdate(true);
  }

  function applySpreadCardPose(mesh, slotIdx, totalSlots) {
    const isPortrait = currentAspect < 0.75;
    const portraitFactor = isPortrait ? Math.min(1, Math.max(0, (0.75 - currentAspect) / 0.30)) : 0;
    let tx = 0;
    let tz = 0;
    let cardScale = 1.0;

    if (totalSlots === 10) {
      const row = slotIdx < 5 ? 0 : 1;
      const col = slotIdx % 5;
      tx = (col - 2) * 0.34;
      tz = row === 0 ? -0.34 : 0.16;
      cardScale = 1.0 + portraitFactor * 0.24;
    } else if (totalSlots === 3) {
      tx = (slotIdx - 1) * (isPortrait ? 0.44 : 0.42);
      tz = -0.1;
      cardScale = 1.0 + portraitFactor * 0.36;
    } else {
      tx = 0;
      tz = -0.1;
      cardScale = 1.0 + portraitFactor * 0.48;
    }

    const isReversed = Boolean(mesh.userData.reversed ?? mesh.userData.cardData?.reversed);
    mesh.scale.setScalar(cardScale);
    mesh.userData.slotIdx = slotIdx;
    mesh.userData.totalSlots = totalSlots;
    mesh.userData.reversed = isReversed;
    mesh.userData.targetPos = new THREE.Vector3(tx, 1.05, tz);
    mesh.userData.targetRotX = Math.PI;
    mesh.userData.targetRotY = isReversed ? Math.PI : 0;
    mesh.userData.targetRotZ = 0;
    mesh.userData.flipping = true;
    mesh.userData.burstTriggered = false;
  }

  function placeSpreadCardIn3D(mesh, cardData, slotIdx, totalSlots) {
    if (!mesh || !mesh.userData) return;
    fanCardMeshes = fanCardMeshes.filter((m) => m !== mesh);
    if (hoveredCardMesh === mesh) {
      hoveredCardMesh = null;
      isFanSettled = false;
    }
    mesh.userData.isFanCard = false;
    mesh.userData.isSpreadCard = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Lazily generate & attach high-res Tarot Card Front only for actually drawn cards
    const activeData = cardData || mesh.userData.cardData;
    if (activeData) {
      mesh.userData.cardData = activeData;
    }
    mesh.userData.reversed = Boolean(activeData?.reversed);
    if (activeData && Array.isArray(mesh.material) && mesh.material.length >= 4) {
      const frontTex = createCardFrontTexture(activeData);
      frontTex.anisotropy = maxAniso;
      mesh.material[3] = new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.60,
        metalness: 0.04,
        flatShading: true
      });
    }

    applySpreadCardPose(mesh, slotIdx, totalSlots);
    spreadCardMeshes.push(mesh);
    requestShadowUpdate(true);
    emitSpreadProjection();
  }

  function clearSatiShufflePackets() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    satiShuffleState.packetMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    satiShuffleState.packetMeshes = [];
  }

  function playSatiShuffleFromDiscard3D(onDone) {
    clearSatiShufflePackets();
    clearFanCardsOnly();
    satiShuffleState.active = true;
    satiShuffleState.startTime = elapsedTime;
    satiShuffleState.duration = 1.85;
    satiShuffleState.dealtFan = false;
    satiShuffleState.onDone = typeof onDone === 'function' ? onDone : null;

    const packets = [];
    // Hijack top up to 14 discard meshes off the table so Sati physically gathers the discard pile!
    if (discardCardMeshes.length > 0) {
      const startIdx = Math.max(0, discardCardMeshes.length - 14);
      const excess = discardCardMeshes.slice(0, startIdx);
      const taken = discardCardMeshes.slice(startIdx);
      discardCardMeshes = [];
      const dGeos = new Set();
      const dMats = new Set();
      excess.forEach((m) => disposeCardMesh(m, dGeos, dMats));
      taken.forEach((m, idx) => {
        m.userData = {
          ...m.userData,
          shufStartPos: m.position.clone(),
          shufStartRotY: m.rotation.y,
          shufIdx: idx
        };
        packets.push(m);
      });
    }

    if (packets.length === 0) {
      const geo = new THREE.BoxGeometry(0.22, 0.012, 0.34);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: '#c9a456',
        roughness: 0.44,
        metalness: 0.36,
        flatShading: true
      });
      const backMat = new THREE.MeshStandardMaterial({
        map: cardBackTex,
        roughness: 0.78,
        metalness: 0.03,
        flatShading: true
      });
      const mats = [edgeMat, edgeMat, backMat, backMat, edgeMat, edgeMat];
      for (let i = 0; i < 12; i += 1) {
        const mesh = new THREE.Mesh(geo, mats);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.position.set(-1.30 + Math.sin(i * 1.4) * 0.015, 1.02 + i * 0.013, -0.58 + Math.cos(i * 1.8) * 0.015);
        mesh.rotation.y = 0.22 + Math.sin(i) * 0.05;
        mesh.userData = {
          shufStartPos: mesh.position.clone(),
          shufStartRotY: mesh.rotation.y,
          shufIdx: i
        };
        scene.add(mesh);
        packets.push(mesh);
      }
    }

    satiShuffleState.packetMeshes = packets;
    requestShadowUpdate(true);
  }

  function playPlayerHandShuffle3D(onDone) {
    state.isPlayerShuffling = true;
    isFanSettled = false;
    playerShuffleGatherUntil = elapsedTime + 0.86;
    playerShuffleUntil = elapsedTime + 1.55;
    requestShadowUpdate(true);

    const midTimer = setTimeout(() => {
      activeTimers.delete(midTimer);
      if (isDisposed) return;
      spawn78CardFan(true);
      // Start fresh fan slightly centered so animate3D glides cards smoothly into the neat arc
      fanCardMeshes.forEach((m, idx) => {
        m.position.set(idx % 2 === 0 ? -0.10 : 0.10, m.userData.baseY + 0.05, 1.30);
        m.rotation.y = 0;
      });
      isFanSettled = false;
      syncDiscardPile3D(state.discardPile);
      requestShadowUpdate(true);
    }, 880);
    activeTimers.add(midTimer);

    const endTimer = setTimeout(() => {
      activeTimers.delete(endTimer);
      state.isPlayerShuffling = false;
      isFanSettled = false;
      playerShuffleGatherUntil = 0;
      playerShuffleUntil = 0;
      requestShadowUpdate(true);
      if (!isDisposed && onDone) onDone();
    }, 1580);
    activeTimers.add(endTimer);
  }

  function tuckNatalSpreadAway3D() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    spreadCardMeshes.forEach((m) => disposeCardMesh(m, disposedGeos, disposedMats));
    spreadCardMeshes = [];
    if (hoveredCardMesh?.userData?.isSpreadCard) {
      hoveredCardMesh = null;
    }
    requestShadowUpdate(true);
    emitSpreadProjection();
  }

  function updatePointerFromEvent(e, forceFresh = false) {
    let vp = forceFresh ? updateCachedViewport() : getViewportDimensions();
    if (!forceFresh) {
      const winW = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
      const winH = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
      if (
        winW > 0 &&
        winH > 0 &&
        cachedViewport &&
        cachedViewport.left === 0 &&
        cachedViewport.top === 0 &&
        (cachedViewport.width !== winW || cachedViewport.height !== winH)
      ) {
        vp = updateCachedViewport();
      }
    }
    const fallbackW = typeof window !== 'undefined' ? Number(window.innerWidth) : 0;
    const fallbackH = typeof window !== 'undefined' ? Number(window.innerHeight) : 0;
    const left = vp && Number.isFinite(vp.left) ? vp.left : 0;
    const top = vp && Number.isFinite(vp.top) ? vp.top : 0;
    const vw = vp ? vp.width : Math.max(1, fallbackW || 1);
    const vh = vp ? vp.height : Math.max(1, fallbackH || 1);
    const nx = ((e.clientX - left) / vw) * 2 - 1;
    const ny = -((e.clientY - top) / vh) * 2 + 1;
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return false;
    pointer.x = nx;
    pointer.y = ny;
    pointerValid = true;
    return true;
  }

  function onPointerMove(e) {
    const blocked = Boolean(e.target?.closest?.('.pointer-auto') || e.target?.closest?.('dialog'));
    pointerBlockedByUI = blocked;
    if (blocked) {
      if (hoveredCardMesh) {
        hoveredCardMesh = null;
        isFanSettled = false;
      }
      state.isHoveringCrystal = false;
      pointerMoved = false;
      if (typeof document !== 'undefined' && document.body?.style && document.body.style.cursor !== 'default') {
        document.body.style.cursor = 'default';
      }
      return;
    }
    if (updatePointerFromEvent(e, false)) {
      pointerMoved = true;
    }
  }

  function onPointerDown(e) {
    if (state.screen !== 'game' || state.isAnimatingShuffle || state.isPlayerShuffling) return;
    if (e.target?.closest?.('.pointer-auto') || e.target?.closest?.('dialog')) return;
    if (!updatePointerFromEvent(e, true)) return;
    camera.updateMatrixWorld?.();
    raycaster.setFromCamera(pointer, camera);

    if (state.isPicking) {
      const hits = raycaster.intersectObjects(fanCardMeshes, false);
      if (hits.length > 0 && onCardPicked) {
        onCardPicked(hits[0].object);
        return;
      }
    } else {
      const hits = raycaster.intersectObjects(spreadCardMeshes, false);
      if (hits.length > 0 && onSpreadCardInspect) {
        const mesh = hits[0].object;
        onSpreadCardInspect(mesh.userData.cardData, mesh.userData.posLabel || 'หน้าไพ่บนโต๊ะ');
        return;
      }
    }

    if (discardCardMeshes.length > 0) {
      const discardHits = raycaster.intersectObjects(discardCardMeshes, false);
      if (discardHits.length > 0 && onDiscardInspect) {
        onDiscardInspect();
        return;
      }
    }

    if (tabletopCrystalMeshes.length > 0) {
      const crystalHits = raycaster.intersectObjects(tabletopCrystalMeshes, false);
      if (crystalHits.length > 0) {
        state.isHoveringCrystal = true;
        crystalTapBoostUntil = elapsedTime + 1.85;
        if (onCrystalInspect) onCrystalInspect();
      }
    }
  }

  const clock = new THREE.Clock();

  function onVisibilityChange() {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      clock.stop();
    } else if (!isDisposed && !contextLost) {
      clock.start();
    }
  }

  function onWebglContextLost(e) {
    e?.preventDefault?.();
    contextLost = true;
  }

  function onWebglContextRestored() {
    contextLost = false;
    clock.start();
    updateCameraForAspect();
    requestShadowUpdate(true);
  }

  let renderPaused = false;
  let needsWarmupRender = true;

  function setRenderPaused(paused) {
    const next = Boolean(paused);
    if (renderPaused && !next) {
      // Flush accumulated clock delta on resume so animations never jump
      clock.getDelta();
    }
    renderPaused = next;
  }

  function animate3D() {
    if (isDisposed) return;
    animFrameId = requestAnimationFrame(animate3D);
    if (contextLost || (typeof document !== 'undefined' && document.hidden)) return;
    if (renderPaused && !needsWarmupRender) return;
    const isWarmupTick = renderPaused && needsWarmupRender;
    if (isWarmupTick) needsWarmupRender = false;

    frameCounter = (frameCounter + 1) | 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsedTime += dt;
    const t = elapsedTime;

    // Faster Adaptive FPS Quality Guard in 'auto' mode:
    // 12 slow frames (dt > 0.036) -> disable bloom -> cap DPR to 1.0 -> disable shadows + set satiPerf='low'
    if (qualityMode === 'auto') {
      if (dt > 0.036) {
        slowFrameCount += 1;
        if (slowFrameCount >= 12) {
          if (useBloomComposer) {
            useBloomComposer = false;
          } else if (adaptiveDprCapOverride === null || adaptiveDprCapOverride > 1.0) {
            adaptiveDprCapOverride = 1.0;
            syncPixelRatio();
          } else if (renderer.shadowMap.enabled || !adaptiveShadowsDisabled) {
            renderer.shadowMap.enabled = false;
            adaptiveShadowsDisabled = true;
            setDocumentPerfDataset('low');
          }
          slowFrameCount = 0;
        }
      } else {
        slowFrameCount = Math.max(0, slowFrameCount - 1);
      }
    }

    const camDamp = 1 - Math.exp(-cameraDampSpeed * dt);
    currentCamPos.lerp(targetCamPos, camDamp);
    currentCamLook.lerp(targetCamLook, camDamp);
    camera.position.copy(currentCamPos);

    let lookY = currentCamLook.y;
    let lookZ = currentCamLook.z;
    if ((state.screen === 'game' || state.screen === 'ritual') && currentAspect < 1.0) {
      const squareFactor = Math.min(1, Math.max(0, (1.0 - currentAspect) / 0.25));
      const portraitFactor = currentAspect < 0.75 ? Math.min(1, Math.max(0, (0.75 - currentAspect) / 0.30)) : 0;
      if (state.cameraMode === '2P') {
        camera.position.z += squareFactor * 0.10 - portraitFactor * 0.22;
        camera.position.y += squareFactor * -0.15 - portraitFactor * 0.12;
        lookY += squareFactor * 0.02 + portraitFactor * 0.03;
        lookZ += squareFactor * 0.02 + portraitFactor * 0.04;
      } else {
        camera.position.z += squareFactor * 0.34 - portraitFactor * 0.22;
        camera.position.y += squareFactor * 0.30 + portraitFactor * 0.48;
        lookY += squareFactor * -0.04 - portraitFactor * 0.18;
        lookZ += squareFactor * 0.08 + portraitFactor * 0.26;
      }
    } else if (camAspectZOffset !== 0 || camAspectYOffset !== 0) {
      camera.position.z += camAspectZOffset;
      camera.position.y += camAspectYOffset;
    }
    camera.lookAt(currentCamLook.x, lookY, lookZ);

    if (state.screen === 'login') {
      camera.position.x = Math.sin(t * 0.25) * 0.72;
      camera.lookAt(CAM_POS.loginLook);
    }

    // rAF-throttled pointer hover raycasting (skip when stale or outside game screen; every 2nd frame in 'low' mode)
    if (state.screen !== 'game') {
      if (state.isHoveringCrystal) state.isHoveringCrystal = false;
      if (hoveredCardMesh) {
        hoveredCardMesh = null;
        isFanSettled = false;
      }
      if (pointerMoved) {
        pointerMoved = false;
        if (typeof document !== 'undefined' && document.body?.style && document.body.style.cursor !== 'default') {
          document.body.style.cursor = 'default';
        }
      }
    } else if (!pointerBlockedByUI && pointerMoved && pointerValid && (qualityMode !== 'low' || (frameCounter & 1) === 0)) {
      pointerMoved = false;
      raycaster.setFromCamera(pointer, camera);
      const targets = state.isPicking ? fanCardMeshes : spreadCardMeshes;
      const hits = targets.length > 0 ? raycaster.intersectObjects(targets, false) : [];
      const nextHovered = hits.length > 0 ? hits[0].object : null;
      if (nextHovered !== hoveredCardMesh) {
        hoveredCardMesh = nextHovered;
        isFanSettled = false;
      }

      let hoveringCrystal = false;
      let hoveringDiscard = false;
      if (!hoveredCardMesh && tabletopCrystalMeshes.length > 0) {
        const crystalHits = raycaster.intersectObjects(tabletopCrystalMeshes, false);
        hoveringCrystal = crystalHits.length > 0;
      }
      if (!hoveredCardMesh && !hoveringCrystal && discardCardMeshes.length > 0) {
        const discardHits = raycaster.intersectObjects(discardCardMeshes, false);
        hoveringDiscard = discardHits.length > 0;
      }
      state.isHoveringCrystal = hoveringCrystal;
      if (typeof document !== 'undefined' && document.body?.style) {
        document.body.style.cursor = (hoveredCardMesh || hoveringCrystal || hoveringDiscard) ? 'pointer' : 'default';
      }
    }

    // Candle flicker (emissive flame position + subtle scale pulse; no per-flame PointLight)
    for (let idx = 0; idx < candleLights.length; idx += 1) {
      const c = candleLights[idx];
      const flick = Math.sin(t * 9 + idx * 2) * 0.1 + Math.cos(t * 14 + idx) * 0.06;
      c.flame.position.y = c.baseY + flick * 0.08;
      const pulseY = 1 + flick * 0.55;
      const pulseXZ = 1 - flick * 0.22;
      c.flame.scale.set(c.baseScaleX * pulseXZ, c.baseScaleY * pulseY, c.baseScaleZ * pulseXZ);
    }

    const isCrystalHandCupping = Boolean(state.isHoveringCrystal) || t < crystalTapBoostUntil;
    const isCrystalThinking = Boolean(state.isThinking);
    const isCrystalSurging = isCrystalHandCupping || isCrystalThinking;

    if (isCrystalThinking) {
      const hueCore = (t * 0.30) % 1.0;
      const hueShell = (t * 0.30 + 0.22) % 1.0;
      const hueLight = (t * 0.30 + 0.45) % 1.0;
      _rainbowCoreColor.setHSL(hueCore, 0.92, 0.58);
      _rainbowShellColor.setHSL(hueShell, 0.88, 0.56);
      _rainbowLightColor.setHSL(hueLight, 0.85, 0.68);
    }

    // Iridescent Crystal Orbs outer shell spin smoothly on static 3-legged wooden/brass stands
    orbSpinMeshes.forEach((orbMesh, idx) => {
      const spinSpeed = isCrystalSurging ? 0.95 : 0.38;
      orbMesh.rotation.y = (idx % 2 === 0 ? 1 : -1) * t * spinSpeed;
    });

    // Outer faceted crystal shell rainbow sheen while Sati is thinking
    const shellPulse = Math.sin(t * 4.2) * 0.5 + 0.5;
    for (let idx = 0; idx < crystalMaterials.length; idx += 1) {
      const mat = crystalMaterials[idx];
      if (!mat) continue;
      if (isCrystalThinking) {
        mat.emissive.copy(_rainbowShellColor);
        mat.emissiveIntensity = 0.46 + shellPulse * 0.22;
        mat.iridescence = 1.0;
      } else {
        mat.emissive.copy(CRYSTAL_DEFAULT_EMISSIVE);
        mat.emissiveIntensity = useTransmissionCrystal ? 0.16 : 0.26;
        mat.iridescence = 0.55;
      }
    }

    // Inner counter-rotating luminous amber-peach or rainbow thinking core
    orbCoreMeshes.forEach((coreMesh, idx) => {
      coreMesh.rotation.y = (idx % 2 === 0 ? -1 : 1) * t * (isCrystalSurging ? 1.45 : 0.68);
      coreMesh.rotation.x = Math.sin(t * 1.3 + idx * 1.2) * 0.32;
      coreMesh.rotation.z = Math.cos(t * 1.0 + idx * 1.5) * 0.22;

      const pulse = Math.sin(t * (isCrystalSurging ? 4.2 : 2.0) + idx * 1.8) * 0.5 + 0.5;
      if (coreMesh.material) {
        if (isCrystalThinking) {
          coreMesh.material.emissiveIntensity = 1.15 + pulse * 0.38;
          coreMesh.material.emissive.copy(_rainbowCoreColor);
        } else {
          coreMesh.material.emissiveIntensity = (isCrystalSurging ? 0.88 : 0.62) + pulse * 0.28;
          coreMesh.material.emissive.copy(CORE_COLOR_VIOLET).lerp(CORE_COLOR_CYAN, pulse * (isCrystalSurging ? 0.72 : 0.52));
        }
      }
    });

    // Center Tabletop Crystal Ball breathing PointLight casting gentle warm amber or rainbow glow [0.72, 1.38] (F5)
    if (tabletopCrystalLight) {
      const breathe = Math.sin(t * 1.8) * 0.5 + 0.5;
      const tapPulse = t < crystalTapBoostUntil ? 0.30 : 0.0;
      const hoverBoost = state.isHoveringCrystal ? 0.18 : 0.0;
      const thinkBoost = isCrystalThinking ? (0.16 + Math.sin(t * 3.6) * 0.12) : 0.0;
      tabletopCrystalLight.intensity = Math.min(1.38, Math.max(0.72, 0.78 + breathe * 0.22 + hoverBoost + tapPulse + thinkBoost));
      if (isCrystalThinking) {
        tabletopCrystalLight.color.copy(_rainbowLightColor);
      } else {
        tabletopCrystalLight.color.copy(TABLE_CRYSTAL_LIGHT_COLOR).lerp(CORE_COLOR_CYAN, breathe * 0.22 + (isCrystalSurging ? 0.22 : 0));
      }
    }

    // Additive Warm Radial Glow Halos around Lanterns, Candles & Tabletop Crystal Ball
    for (let idx = 0; idx < glowHalos.length; idx += 1) {
      const halo = glowHalos[idx];
      if (!halo.visible) continue;
      const ud = halo.userData || {};
      const pIdx = ud.phaseIdx || 0;
      let scaleMul = 1.0;
      let op = ud.baseOpacity || 0.28;
      if (ud.haloType === 'crystal') {
        const cb = Math.sin(t * (isCrystalThinking ? 3.6 : 1.8)) * 0.5 + 0.5;
        scaleMul = (isCrystalThinking ? 1.16 : isCrystalSurging ? 1.18 : 0.96) + cb * (isCrystalThinking ? 0.12 : 0.10);
        op = Math.min(0.42, (isCrystalThinking ? 0.32 : isCrystalSurging ? 0.38 : 0.22) + cb * (isCrystalThinking ? 0.10 : 0.08));
        if (halo.material?.color) {
          halo.material.color.copy(isCrystalThinking ? _rainbowLightColor : CRYSTAL_HALO_DEFAULT_COLOR);
        }
      } else if (ud.haloType === 'lantern') {
        const lb = Math.sin(t * 2.4 + pIdx * 1.7) * 0.05;
        scaleMul = 1.0 + lb;
        op = 0.32 + lb * 0.4;
      } else {
        const fl = Math.sin(t * 9 + pIdx * 2) * 0.07 + Math.cos(t * 14 + pIdx) * 0.04;
        scaleMul = 1.0 + fl * 0.6;
        op = Math.max(0.18, (ud.baseOpacity || 0.28) + fl * 0.4);
      }
      const s = (ud.baseScale || 0.4) * scaleMul;
      halo.scale.set(s, s, 1);
      if (halo.material) halo.material.opacity = op;
    }

    // Gentle Rising Positive-Energy Golden Stardust Motes
    if (arcaneParticles && arcaneParticles.visible) {
      arcaneParticles.rotation.y = t * 0.025;
      const posAttr = arcaneParticles.geometry?.getAttribute?.('position');
      if (posAttr?.array) {
        const arr = posAttr.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] += dt * (0.06 + ((i / 3) % 5) * 0.018);
          if (arr[i + 1] > 5.15) arr[i + 1] = 0.65;
        }
        posAttr.needsUpdate = true;
      }
    }

    // Sati Physical Discard-Pile Gather -> Two-Handed Shuffle -> Table Fan Sweep
    let shufPhase = 'none';
    let shufU = 0;
    if (satiShuffleState.active) {
      shufU = (t - satiShuffleState.startTime) / satiShuffleState.duration;
      if (shufU < 0.30) {
        shufPhase = 'gather';
        const gu = Math.min(1, shufU / 0.30);
        const smooth = gu * gu * (3 - 2 * gu);
        const arcLift = Math.sin(smooth * Math.PI) * 0.34;
        const pkts = satiShuffleState.packetMeshes;
        for (let idx = 0; idx < pkts.length; idx += 1) {
          const m = pkts[idx];
          const sp = m.userData?.shufStartPos;
          if (!sp) continue;
          const targetX = (idx - pkts.length * 0.5) * 0.008;
          const targetY = 1.44 + idx * 0.011;
          const targetZ = -1.18 + (idx % 2) * 0.015;
          m.position.set(
            sp.x + (targetX - sp.x) * smooth,
            sp.y + (targetY - sp.y) * smooth + arcLift,
            sp.z + (targetZ - sp.z) * smooth
          );
          m.rotation.y = (m.userData.shufStartRotY || 0) * (1 - smooth);
          m.rotation.x = smooth * 0.22;
        }
      } else if (shufU < 0.74) {
        shufPhase = 'shuffle';
        const su = (shufU - 0.30) / 0.44;
        const weave = Math.sin(su * Math.PI * 6);
        const pkts = satiShuffleState.packetMeshes;
        for (let idx = 0; idx < pkts.length; idx += 1) {
          const m = pkts[idx];
          const half = idx % 2 === 0 ? -1 : 1;
          const cascade = Math.sin(su * Math.PI * 8 + idx * 0.65);
          m.position.set(
            half * (0.14 - Math.abs(weave) * 0.10),
            1.44 + (idx % 7) * 0.012 + Math.max(0, cascade) * 0.06,
            -1.16 + Math.cos(su * Math.PI * 4 + idx * 0.3) * 0.04
          );
          m.rotation.y = half * 0.26 * (1 - Math.abs(weave) * 0.5);
          m.rotation.x = 0.28 + cascade * 0.14;
          m.rotation.z = half * weave * 0.16;
        }
      } else if (shufU < 1.0) {
        shufPhase = 'deal';
        if (!satiShuffleState.dealtFan) {
          satiShuffleState.dealtFan = true;
          clearSatiShufflePackets();
          if (state.remainingDeck?.length > 0 && fanCardMeshes.length === 0) {
            spawn78CardFan(false);
            fanCardMeshes.forEach((m, idx) => {
              m.position.set((idx - 39) * 0.008, 1.30 + idx * 0.001, -1.04);
              m.rotation.y = 0;
            });
            isFanSettled = false;
          }
        }
      } else {
        shufPhase = 'done';
        clearSatiShufflePackets();
        const doneCb = satiShuffleState.onDone;
        satiShuffleState.active = false;
        satiShuffleState.onDone = null;
        if (doneCb) doneCb();
      }
    }

    // Fortune-Teller Sati Living Animation (Breathing, Blink, Mood Expression, Lip-Sync, Gaze & Arm Poise)
    if (satiGroup) {
      if (satiMixer) {
        const desiredClip = state.isAnimatingShuffle
          ? 'Shuffle'
          : state.isThinking
            ? 'Thinking'
            : state.isSpeaking
              ? 'Talk'
              : 'Idle';
        if (desiredClip !== activeSatiClip && satiActions[desiredClip]) {
          const prevAction = satiActions[activeSatiClip];
          const nextAction = satiActions[desiredClip];
          nextAction.reset();
          nextAction.play();
          if (prevAction && prevAction !== nextAction) {
            prevAction.crossFadeTo(nextAction, desiredClip === 'Shuffle' ? 0.20 : 0.34, true);
          }
          activeSatiClip = desiredClip;
        }
        satiMixer.update(dt);
      } else if (satiHasRigNodes) {
        const rigDamp = 1 - Math.exp(-8.5 * dt);
        const followActive = state.screen === 'game' && !state.isAnimatingShuffle && !state.isThinking;
        const targetGX = followActive ? THREE.MathUtils.clamp(pointer.x, -1, 1) : 0;
        const targetGY = followActive ? THREE.MathUtils.clamp(pointer.y, -1, 1) : 0;
        gazeX += (targetGX - gazeX) * 0.08;
        gazeY += (targetGY - gazeY) * 0.08;

        // 1. Subtle breathing torso & relaxed seat poise
        if (satiTorso) {
          const breath = Math.sin(t * 1.45);
          satiTorso.scale.y = 1 + breath * 0.012;
          satiTorso.position.y = satiTorsoBaseY + breath * 0.004;
        }

        // 2. Smooth Facial Mood Blending ('happy' | 'concerned' | 'neutral')
        const activeExpr = state.satiExpression || 'neutral';
        const targetHappy = activeExpr === 'happy' ? 1 : 0;
        const targetConcerned = activeExpr === 'concerned' ? 1 : 0;
        const exprDamp = 1 - Math.exp(-6.0 * dt);
        exprHappyWeight += (targetHappy - exprHappyWeight) * exprDamp;
        exprConcernedWeight += (targetConcerned - exprConcernedWeight) * exprDamp;

        // Eyebrow tilt (L = -X side, R = +X side; +rotZ tilts inner side up -> empathetic concern!)
        if (satiBrowL && satiBrowR) {
          const browShiftY = exprHappyWeight * 0.007 - exprConcernedWeight * 0.004;
          const concernTilt = exprConcernedWeight * 0.16;
          const happyTilt = exprHappyWeight * 0.06;
          satiBrowL.position.y = satiBrowLBaseY + browShiftY;
          satiBrowR.position.y = satiBrowRBaseY + browShiftY;
          satiBrowL.rotation.z = concernTilt - happyTilt;
          satiBrowR.rotation.z = -concernTilt + happyTilt;
        }

        // 3. Natural Eye Blinking every 2.8 - 5.4s
        if (t >= satiNextBlinkAt) {
          satiBlinkEndAt = t + 0.16;
          satiNextBlinkAt = t + 2.8 + Math.random() * 2.6;
        }
        let blinkAmount = 0;
        if (t < satiBlinkEndAt) {
          const bp = 1 - (satiBlinkEndAt - t) / 0.16;
          blinkAmount = Math.sin(Math.max(0, Math.min(1, bp)) * Math.PI);
        }
        const lidScaleY = 0.15 + blinkAmount * 0.92;
        if (satiEyelidL) satiEyelidL.scale.y = lidScaleY;
        if (satiEyelidR) satiEyelidR.scale.y = lidScaleY;

        // 4. Speaking Lip-Sync (Jaw oscillation + mouth interior cavity)
        let jawDrop = 0;
        if (state.isSpeaking && !state.isAnimatingShuffle) {
          const syllA = Math.max(0, Math.sin(t * 14.5));
          const syllB = 0.5 + 0.5 * Math.sin(t * 9.2 + 0.8);
          const phraseEnv = 0.55 + 0.45 * Math.sin(t * 2.7);
          jawDrop = Math.min(0.14, (0.03 + syllA * syllB * 0.11) * phraseEnv);
        }
        if (satiJaw) {
          satiJaw.rotation.x += (jawDrop - satiJaw.rotation.x) * (1 - Math.exp(-18.0 * dt));
        }
        if (satiMouthOpen) {
          const targetMouthScaleY = 0.12 + (jawDrop / 0.14) * 1.05;
          satiMouthOpen.scale.y += (targetMouthScaleY - satiMouthOpen.scale.y) * (1 - Math.exp(-18.0 * dt));
        }
        if (satiMoodSmile && satiMoodConcerned) {
          const showConcerned = exprConcernedWeight > 0.35;
          const mouthWide = jawDrop > 0.065;
          satiMoodConcerned.visible = showConcerned && !mouthWide;
          satiMoodSmile.visible = !showConcerned && !mouthWide;
        }

        // 5. Head Orientation (follows discard pile during gather -> turns to player -> nods while speaking)
        let targetHeadYaw = THREE.MathUtils.clamp(Math.sin(t * 0.55) * 0.04 + gazeX * 0.14, -0.18, 0.18);
        let targetHeadPitch = THREE.MathUtils.clamp(Math.sin(t * 0.9) * 0.025 - gazeY * 0.06, -0.08, 0.09) + exprConcernedWeight * 0.045;
        let targetHeadRoll = Math.sin(t * 0.7) * 0.015;
        if (shufPhase === 'gather') {
          targetHeadYaw = -0.34;
          targetHeadPitch = 0.16;
          targetHeadRoll = -0.05;
        } else if (state.isAnimatingShuffle || shufPhase === 'shuffle') {
          targetHeadYaw = Math.sin(t * 5.0) * 0.04;
          targetHeadPitch = 0.11;
        } else if (state.isSpeaking) {
          targetHeadPitch += Math.sin(t * 4.2) * 0.045;
          targetHeadRoll += Math.sin(t * 2.1) * 0.03;
        } else if (state.isThinking) {
          targetHeadYaw = Math.sin(t * 1.8) * 0.06;
          targetHeadPitch = 0.12;
        }
        satiHead.position.y = satiHeadBaseY + Math.sin(t * 1.45) * 0.006;
        satiHead.rotation.y += (targetHeadYaw - satiHead.rotation.y) * rigDamp;
        satiHead.rotation.x += (targetHeadPitch - satiHead.rotation.x) * rigDamp;
        satiHead.rotation.z += (targetHeadRoll - satiHead.rotation.z) * rigDamp;

        // 6. Articulated Shoulder + Forearm Gestures (Resting near Tabletop Crystal -> Gather -> Shuffle -> Deal -> Speak)
        let tArmLX = 0.26 + Math.sin(t * 1.45) * 0.015;
        let tArmLY = 0.0;
        let tArmLZ = 0.0;
        let tArmRX = 0.26 + Math.sin(t * 1.45 + 0.5) * 0.015;
        let tArmRY = 0.0;
        let tArmRZ = 0.0;
        let tForeLX = 0.14;
        let tForeLY = 0.0;
        let tForeRX = 0.14;
        let tForeRY = 0.0;

        if (shufPhase === 'gather') {
          tArmLX = -0.32;
          tArmLY = -0.38;
          tArmLZ = 0.10;
          tArmRX = -0.24;
          tArmRY = -0.45;
          tArmRZ = -0.08;
          tForeLX = -0.10;
          tForeRX = -0.14;
        } else if (shufPhase === 'shuffle' || (state.isAnimatingShuffle && shufPhase !== 'deal')) {
          const wv = Math.sin(t * 14.0);
          const cw = Math.cos(t * 14.0);
          tArmLX = -0.18 + wv * 0.14;
          tArmRX = -0.18 - wv * 0.14;
          tArmLY = 0.14;
          tArmRY = -0.14;
          tArmLZ = cw * 0.08;
          tArmRZ = -cw * 0.08;
          tForeLX = -0.36 + cw * 0.20;
          tForeRX = -0.36 - cw * 0.20;
        } else if (shufPhase === 'deal') {
          tArmLX = -0.10;
          tArmRX = -0.10;
          tArmLY = -0.36;
          tArmRY = 0.36;
          tForeLX = 0.08;
          tForeLY = -0.22;
          tForeRX = 0.08;
          tForeRY = 0.22;
        } else if (state.isSpeaking) {
          tArmLX = 0.12 + Math.sin(t * 2.8) * 0.05;
          tArmRX = 0.12 + Math.cos(t * 2.8) * 0.05;
          tArmLZ = Math.sin(t * 2.0) * 0.04;
          tArmRZ = -Math.sin(t * 2.0) * 0.04;
          tForeLX = -0.16 + Math.sin(t * 3.2) * 0.08;
          tForeRX = -0.16 + Math.cos(t * 3.2) * 0.08;
          tForeLY = -0.06;
          tForeRY = 0.06;
        } else if (state.isThinking) {
          tArmLX = 0.14 + Math.sin(t * 3.0) * 0.04;
          tArmRX = 0.14 + Math.cos(t * 3.0) * 0.04;
          tForeLX = -0.12 + Math.sin(t * 2.5) * 0.05;
          tForeRX = -0.12 + Math.cos(t * 2.5) * 0.05;
        }

        satiLeftArm.rotation.x += (tArmLX - satiLeftArm.rotation.x) * rigDamp;
        satiLeftArm.rotation.y += (tArmLY - satiLeftArm.rotation.y) * rigDamp;
        satiLeftArm.rotation.z += (tArmLZ - satiLeftArm.rotation.z) * rigDamp;
        satiRightArm.rotation.x += (tArmRX - satiRightArm.rotation.x) * rigDamp;
        satiRightArm.rotation.y += (tArmRY - satiRightArm.rotation.y) * rigDamp;
        satiRightArm.rotation.z += (tArmRZ - satiRightArm.rotation.z) * rigDamp;
        if (satiLeftForearm) {
          satiLeftForearm.rotation.x += (tForeLX - satiLeftForearm.rotation.x) * rigDamp;
          satiLeftForearm.rotation.y += (tForeLY - satiLeftForearm.rotation.y) * rigDamp;
        }
        if (satiRightForearm) {
          satiRightForearm.rotation.x += (tForeRX - satiRightForearm.rotation.x) * rigDamp;
          satiRightForearm.rotation.y += (tForeRY - satiRightForearm.rotation.y) * rigDamp;
        }
      } else {
        satiGroup.position.y = satiGroupBaseY + Math.sin(t * 1.6) * 0.014;
      }
    }

    // Fan cards hover lift & mobile portrait scale ergonomics (skip transform writes once settled)
    const cardDamp = 1 - Math.exp(-11.0 * dt);
    const spreadDamp = 1 - Math.exp(-8.5 * dt);
    const fanPortraitScale = currentAspect < 0.75
      ? 1.0 + Math.min(1, Math.max(0, (0.75 - currentAspect) / 0.30)) * 0.14
      : 1.0;
    const isPlayerShufflingNow = Boolean(state.isPlayerShuffling && t < playerShuffleUntil);
    const isGatheringShuffle = Boolean(state.isPlayerShuffling && t < playerShuffleGatherUntil);
    const isPickingNow = Boolean(state.isPicking);
    if (isPickingNow !== wasPickingForFan) {
      wasPickingForFan = isPickingNow;
      isFanSettled = false;
      if (!isPickingNow && hoveredCardMesh?.userData?.isFanCard) {
        hoveredCardMesh = null;
      }
    }
    const hasFanHover = Boolean(isPickingNow && hoveredCardMesh?.userData?.isFanCard);
    if (isGatheringShuffle) {
      isFanSettled = false;
      for (let idx = 0; idx < fanCardMeshes.length; idx += 1) {
        const m = fanCardMeshes[idx];
        m.scale.setScalar(fanPortraitScale);
        const gatherSide = idx % 2 === 0 ? -0.14 : 0.14;
        const weaveWave = Math.sin(t * 22 + idx * 0.5) * 0.05;
        m.position.x += (gatherSide - m.position.x) * cardDamp;
        m.position.z += (1.28 - m.position.z) * cardDamp;
        m.position.y += (1.08 + Math.abs(weaveWave) + (idx % 6) * 0.004 - m.position.y) * cardDamp;
        m.rotation.y += ((gatherSide * 0.8) - m.rotation.y) * cardDamp;
      }
    } else if (hasFanHover || !isFanSettled) {
      let allSettled = !hasFanHover;
      for (let idx = 0; idx < fanCardMeshes.length; idx += 1) {
        const m = fanCardMeshes[idx];
        if (Math.abs(m.scale.x - fanPortraitScale) > 0.0005) {
          m.scale.setScalar(fanPortraitScale);
          allSettled = false;
        }
        if (m.userData.baseX !== undefined) {
          const dx = m.userData.baseX - m.position.x;
          const dz = m.userData.baseZ - m.position.z;
          const dr = m.userData.baseRotY - m.rotation.y;
          if (Math.abs(dx) > 0.0005) {
            m.position.x += dx * cardDamp;
            allSettled = false;
          } else if (dx !== 0) {
            m.position.x = m.userData.baseX;
          }
          if (Math.abs(dz) > 0.0005) {
            m.position.z += dz * cardDamp;
            allSettled = false;
          } else if (dz !== 0) {
            m.position.z = m.userData.baseZ;
          }
          if (Math.abs(dr) > 0.0005) {
            m.rotation.y += dr * cardDamp;
            allSettled = false;
          } else if (dr !== 0) {
            m.rotation.y = m.userData.baseRotY;
          }
        }
        const isAimed = m === hoveredCardMesh && isPickingNow;
        const targetY = isAimed ? m.userData.baseY + 0.20 + Math.sin(t * 5.5) * 0.014 : m.userData.baseY;
        const dy = targetY - m.position.y;
        if (Math.abs(dy) > 0.0005) {
          m.position.y += dy * cardDamp;
          allSettled = false;
        } else if (dy !== 0) {
          m.position.y = targetY;
        }
        const targetRotX = isAimed ? -0.18 : 0;
        const drx = targetRotX - m.rotation.x;
        if (Math.abs(drx) > 0.0005) {
          m.rotation.x += drx * cardDamp;
          allSettled = false;
        } else if (drx !== 0) {
          m.rotation.x = targetRotX;
        }
      }
      if (allSettled) {
        isFanSettled = true;
      }
    }

    // High-contrast arcane hover frame + floating diamond beacon above aimed fan card
    if (hoverHighlightMesh) {
      if (hasFanHover && hoveredCardMesh) {
        hoverHighlightMesh.position.set(
          hoveredCardMesh.position.x,
          hoveredCardMesh.position.y - 0.012,
          hoveredCardMesh.position.z
        );
        hoverHighlightMesh.rotation.set(-Math.PI / 2 + hoveredCardMesh.rotation.x, hoveredCardMesh.rotation.y, 0);
        hoverHighlightMesh.scale.setScalar(fanPortraitScale);
        if (hoverHighlightMesh.material) {
          hoverHighlightMesh.material.opacity = 0.78 + 0.20 * Math.sin(t * 5.8);
        }
        hoverHighlightMesh.visible = true;
      } else if (hoverHighlightMesh.visible) {
        if (hoverHighlightMesh.material) {
          hoverHighlightMesh.material.opacity = Math.max(0, hoverHighlightMesh.material.opacity - dt * 6.0);
          if (hoverHighlightMesh.material.opacity <= 0.01) {
            hoverHighlightMesh.material.opacity = 0;
            hoverHighlightMesh.visible = false;
          }
        } else {
          hoverHighlightMesh.visible = false;
        }
      }
    }
    if (hoverBeaconMesh) {
      if (hasFanHover && hoveredCardMesh) {
        hoverBeaconMesh.position.set(
          hoveredCardMesh.position.x - Math.sin(hoveredCardMesh.rotation.y) * 0.14,
          hoveredCardMesh.position.y + 0.16 + Math.sin(t * 6.0) * 0.018,
          hoveredCardMesh.position.z - Math.cos(hoveredCardMesh.rotation.y) * 0.14
        );
        hoverBeaconMesh.rotation.y = t * 2.8;
        hoverBeaconMesh.visible = true;
      } else {
        hoverBeaconMesh.visible = false;
      }
    }

    // Spread cards flip & glide animation (arc upward mid-flip so corners never clip table)
    let hasActiveSpreadMotion = false;
    spreadCardMeshes.forEach((m) => {
      if (m.userData.targetPos) {
        const flipSin = Math.max(0, Math.sin(m.rotation.x));
        const flipLift = flipSin * 0.18 * (Number.isFinite(m.scale?.y) ? m.scale.y : 1);
        _tmpSpreadTarget.set(
          m.userData.targetPos.x,
          m.userData.targetPos.y + flipLift,
          m.userData.targetPos.z
        );
        m.position.lerp(_tmpSpreadTarget, spreadDamp);
        m.rotation.x += (m.userData.targetRotX - m.rotation.x) * spreadDamp;
        m.rotation.y += (m.userData.targetRotY - m.rotation.y) * spreadDamp;
        if (m.userData.targetRotZ !== undefined) {
          m.rotation.z += (m.userData.targetRotZ - m.rotation.z) * spreadDamp;
        }
        if (m.userData.flipping && !m.userData.burstTriggered && m.rotation.x >= Math.PI * 0.45) {
          m.userData.burstTriggered = true;
          triggerCardFlipBurst(m.position);
        }
        if (
          m.position.distanceToSquared(_tmpSpreadTarget) > 1e-6 ||
          Math.abs(m.rotation.x - m.userData.targetRotX) > 0.001 ||
          Math.abs(m.rotation.y - m.userData.targetRotY) > 0.001
        ) {
          hasActiveSpreadMotion = true;
        }
      }
    });

    // Update pooled card-flip golden sparkle burst particles
    if (cardBurstPoints && cardBurstPoints.visible && cardBurstLife && cardBurstAge) {
      const posAttr = cardBurstPoints.geometry?.getAttribute?.('position');
      if (posAttr?.array) {
        const arr = posAttr.array;
        const drag = Math.exp(-3.2 * dt);
        let activeCount = 0;
        let maxRemain = 0;
        for (let i = 0; i < CARD_BURST_POOL_SIZE; i++) {
          const life = cardBurstLife[i];
          if (life <= 0) continue;
          const age = cardBurstAge[i] + dt;
          if (age >= life) {
            cardBurstLife[i] = 0;
            cardBurstAge[i] = 0;
            arr[i * 3 + 1] = -999;
            continue;
          }
          cardBurstAge[i] = age;
          arr[i * 3] += cardBurstVelX[i] * dt;
          arr[i * 3 + 1] += cardBurstVelY[i] * dt;
          arr[i * 3 + 2] += cardBurstVelZ[i] * dt;
          cardBurstVelX[i] *= drag;
          cardBurstVelY[i] = cardBurstVelY[i] * drag - 0.14 * dt;
          cardBurstVelZ[i] *= drag;
          activeCount += 1;
          const rem = 1 - age / life;
          if (rem > maxRemain) maxRemain = rem;
        }
        posAttr.needsUpdate = true;
        if (activeCount === 0) {
          cardBurstPoints.visible = false;
        } else if (cardBurstPoints.material) {
          cardBurstPoints.material.opacity = Math.min(0.82, maxRemain * 0.85);
        }
      }
    }

    // Articulated First-Person Player Hands (Zero-GC, Mobile/2P Adaptive, Finger Wave, Card Grab & Crystal Cupping!)
    if (playerRightHand && playerLeftHand) {
      const visible = state.screen === 'game';
      playerLeftHand.visible = visible;
      playerRightHand.visible = visible;
      if (visible) {
        const isPortrait = currentAspect < 0.75;
        const mobileXScale = isPortrait ? 0.54 : currentAspect < 1.0 ? 0.78 : 1.0;
        const handScale = BASE_HAND_SCALE * (isPortrait ? 0.84 : currentAspect < 1.0 ? 0.90 : 1.0);
        const hDampFast = 1 - Math.exp(-16.0 * dt);
        const hDampSoft = 1 - Math.exp(-9.0 * dt);
        const fingerDamp = 1 - Math.exp(-12.5 * dt);

        playerLeftHand.scale.setScalar(handScale);
        playerRightHand.scale.setScalar(handScale);

        const is2P = state.cameraMode === '2P';
        const restX = is2P ? 1.15 * mobileXScale : isPortrait ? 0.44 : 0.72 * mobileXScale;
        const restY = is2P ? 0.72 : isPortrait ? 1.22 : 1.40;
        const restZ = is2P ? 3.05 : isPortrait ? 2.80 : 2.12;
        _restLeftPos.set(-restX, restY + Math.sin(t * 1.9) * 0.014, restZ);
        _restRightPos.set(restX, restY + Math.sin(t * 1.9 + 1.1) * 0.014, restZ);

        // Organic idle finger curls [Thumb, Index, Middle, Ring, Pinky]
        const idleBase = [0.14, 0.10, 0.16, 0.22, 0.28];
        const idleCurlsL = idleBase.map((base, i) => base + Math.sin(t * 2.0 - i * 0.48) * 0.055);
        const idleCurlsR = idleBase.map((base, i) => base + Math.sin(t * 2.0 - i * 0.48 + 0.9) * 0.055);
        // Right-hand rule: +rotX dips sleeve downward (-Y) & reveals dorsal hand; -rotY(L)/+rotY(R) splays elbows outward to shoulders!
        let targetRotLX = isPortrait ? 0.24 : 0.22;
        let targetRotLY = isPortrait ? -0.18 : -0.24;
        let targetRotLZ = -0.06;
        let targetRotRX = isPortrait ? 0.24 : 0.22;
        let targetRotRY = isPortrait ? 0.18 : 0.24;
        let targetRotRZ = 0.06;
        let targetCurlsL = idleCurlsL;
        let targetCurlsR = idleCurlsR;
        let targetSplaysL = [0, 0.02, 0, -0.02, -0.04];
        let targetSplaysR = [0, -0.02, 0, 0.02, 0.04];

        const grabActive = !is2P && state.handGrab && t - state.handGrab.startTime < 0.38;
        if (isPlayerShufflingNow && !is2P) {
          // Two-handed player card weave / riffle shuffle in the foreground
          const weave = Math.sin(t * 16.0);
          const liftL = Math.max(0, weave) * 0.08;
          const liftR = Math.max(0, -weave) * 0.08;
          const shufX = 0.28 * (isPortrait ? 0.82 : mobileXScale);
          _targetLeftPos.set(-shufX + Math.sin(t * 10) * 0.04, 1.24 + liftL, isPortrait ? 1.56 : 1.38);
          _targetRightPos.set(shufX - Math.sin(t * 10) * 0.04, 1.24 + liftR, isPortrait ? 1.56 : 1.38);
          targetRotLX = 0.16 + liftL * 0.6;
          targetRotLY = -0.34;
          targetRotLZ = -0.18;
          targetRotRX = 0.16 + liftR * 0.6;
          targetRotRY = 0.34;
          targetRotRZ = 0.18;
          targetCurlsL = [0.46 + liftL, 0.52, 0.48, 0.48, 0.44];
          targetCurlsR = [0.46 + liftR, 0.52, 0.48, 0.48, 0.44];
          playerLeftHand.position.lerp(_targetLeftPos, hDampFast);
          playerRightHand.position.lerp(_targetRightPos, hDampFast);
        } else if (grabActive) {
          // 3-phase draw: reach (0..0.42) -> pinch & lift (0.42..0.75) -> glide home (0.75..1.0)
          const u = Math.max(0, Math.min(1, (t - state.handGrab.startTime) / 0.38));
          const reachLift = Math.sin(u * Math.PI);
          const pinchAmt = u < 0.45 ? u / 0.45 : Math.max(0, 1 - (u - 0.45) / 0.55);
          const gp = state.handGrab.pos;
          const grabX = THREE.MathUtils.clamp(gp.x * (isPortrait ? 0.76 : 1.0), -1.35 * mobileXScale, 1.35 * mobileXScale);
          const grabY = (isPortrait ? 1.20 : 1.24) + reachLift * 0.14;
          const grabZ = Math.max(isPortrait ? 1.48 : 1.25, gp.z + (isPortrait ? 0.44 : 0.34));

          const pinchCurls = [0.42 * pinchAmt + 0.12, 0.65 * pinchAmt + 0.14, 0.52 * pinchAmt + 0.18, 0.56 * pinchAmt + 0.20, 0.60 * pinchAmt + 0.22];
          if (state.handGrab.side === 'left') {
            _targetLeftPos.set(grabX, grabY, grabZ);
            _targetRightPos.copy(_restRightPos);
            targetRotLX = 0.10 + reachLift * 0.08;
            targetRotLY = -grabX * 0.14 - 0.18;
            targetCurlsL = pinchCurls;
          } else {
            _targetRightPos.set(grabX, grabY, grabZ);
            _targetLeftPos.copy(_restLeftPos);
            targetRotRX = 0.10 + reachLift * 0.08;
            targetRotRY = -grabX * 0.14 + 0.18;
            targetCurlsR = pinchCurls;
          }
          playerLeftHand.position.lerp(_targetLeftPos, hDampFast);
          playerRightHand.position.lerp(_targetRightPos, hDampFast);
        } else if (!is2P && isCrystalHandCupping) {
          // Symmetric Crystal Ball Flanking along eye-to-orb sightline (sleeves drop & splay cleanly outward!) (F9)
          const breatheY = Math.sin(t * 2.6) * 0.018;
          const flankX = 0.44 * (isPortrait ? 0.85 : mobileXScale);
          _targetLeftPos.set(-flankX, 1.52 + breatheY, 0.44);
          _targetRightPos.set(flankX, 1.52 - breatheY, 0.44);
          targetRotLX = 0.16;
          targetRotLY = -0.36;
          targetRotLZ = -0.14;
          targetRotRX = 0.16;
          targetRotRY = 0.36;
          targetRotRZ = 0.14;
          targetCurlsL = FINGER_NAMES.map((_, i) => 0.42 + Math.sin(t * 3.0 - i * 0.45) * 0.10);
          targetCurlsR = FINGER_NAMES.map((_, i) => 0.42 + Math.sin(t * 3.0 - i * 0.45 + 0.8) * 0.10);
          playerLeftHand.position.lerp(_targetLeftPos, hDampSoft);
          playerRightHand.position.lerp(_targetRightPos, hDampSoft);
        } else if (is2P) {
          _targetLeftPos.copy(_restLeftPos);
          _targetRightPos.copy(_restRightPos);
          targetRotLX = 0.12;
          targetRotLY = -0.20;
          targetRotRX = 0.12;
          targetRotRY = 0.20;
          playerLeftHand.position.lerp(_targetLeftPos, hDampSoft);
          playerRightHand.position.lerp(_targetRightPos, hDampSoft);
        } else {
          // Hover card poise or organic idle cursor tracking
          const isHovering = Boolean(hoveredCardMesh && state.isPicking);
          const rawFocusX = hoveredCardMesh ? hoveredCardMesh.position.x : pointer.x * 1.15;
          const focusX = THREE.MathUtils.clamp(rawFocusX * mobileXScale, -1.25 * mobileXScale, 1.25 * mobileXScale);
          const focusZ = hoveredCardMesh ? hoveredCardMesh.position.z + 0.42 : 2.18;
          const focusY = hoveredCardMesh ? 1.32 : _restLeftPos.y;

          if (isHovering || Math.abs(pointer.x) > 0.18) {
            if (focusX < 0) {
              _targetLeftPos.set(Math.min(-0.14 * mobileXScale, focusX), focusY, focusZ);
              _targetRightPos.copy(_restRightPos);
              targetRotLX = isHovering ? 0.12 : 0.20;
              targetRotLY = THREE.MathUtils.clamp(-focusX * 0.18 - 0.22, -0.48, 0.15);
              if (isHovering) {
                targetCurlsL = [0.16, 0.06, 0.18, 0.28, 0.34];
                targetSplaysL = [0.06, 0.05, 0, -0.05, -0.08];
              }
            } else {
              _targetRightPos.set(Math.max(0.14 * mobileXScale, focusX), focusY, focusZ);
              _targetLeftPos.copy(_restLeftPos);
              targetRotRX = isHovering ? 0.12 : 0.20;
              targetRotRY = THREE.MathUtils.clamp(-focusX * 0.18 + 0.22, -0.15, 0.48);
              if (isHovering) {
                targetCurlsR = [0.16, 0.06, 0.18, 0.28, 0.34];
                targetSplaysR = [-0.06, -0.05, 0, 0.05, 0.08];
              }
            }
          } else {
            _targetLeftPos.copy(_restLeftPos);
            _targetRightPos.copy(_restRightPos);
            targetRotLY = (isPortrait ? -0.32 : -0.24) - pointer.x * 0.08;
            targetRotRY = (isPortrait ? 0.32 : 0.24) - pointer.x * 0.08;
          }
          playerLeftHand.position.lerp(_targetLeftPos, hDampSoft);
          playerRightHand.position.lerp(_targetRightPos, hDampSoft);
        }

        playerLeftHand.rotation.x += (targetRotLX - playerLeftHand.rotation.x) * hDampSoft;
        playerLeftHand.rotation.y += (targetRotLY - playerLeftHand.rotation.y) * hDampSoft;
        playerLeftHand.rotation.z += (targetRotLZ - playerLeftHand.rotation.z) * hDampSoft;
        playerRightHand.rotation.x += (targetRotRX - playerRightHand.rotation.x) * hDampSoft;
        playerRightHand.rotation.y += (targetRotRY - playerRightHand.rotation.y) * hDampSoft;
        playerRightHand.rotation.z += (targetRotRZ - playerRightHand.rotation.z) * hDampSoft;

        poseHandFingers(handRigL, targetCurlsL, targetSplaysL, fingerDamp);
        poseHandFingers(handRigR, targetCurlsR, targetSplaysR, fingerDamp);
      }
    }

    const hasAnimatedShadowCasters = Boolean(
      satiGroup ||
      (playerLeftHand?.visible && playerRightHand?.visible) ||
      hasActiveSpreadMotion
    );
    if (
      renderer.shadowMap.enabled &&
      qualityMode !== 'low' &&
      hasAnimatedShadowCasters &&
      t - lastShadowUpdateAt >= 0.12
    ) {
      requestShadowUpdate(true);
    }

    if (useBloomComposer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    emitSpreadProjection();
  }

  createArcaneParticles();
  applyQualityMode(qualityMode);
  updateCameraForAspect();
  window.addEventListener('resize', updateCameraForAspect);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerdown', onPointerDown);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof canvas?.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', onWebglContextLost);
    canvas.addEventListener('webglcontextrestored', onWebglContextRestored);
  }

  loadAllGLBModels().catch((err) => {
    console.error('Error loading GLB models:', err);
  });
  animate3D();

  function setQualityMode(mode) {
    if (isDisposed) return qualityMode;
    return applyQualityMode(mode);
  }

  function getQualityMode() {
    return qualityMode;
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    lastProjectedSpread = [];
    hoveredCardMesh = null;

    activeTimers.forEach((tid) => clearTimeout(tid));
    activeTimers.clear();
    if (state) state.isPlayerShuffling = false;

    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }

    window.removeEventListener('resize', updateCameraForAspect);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof canvas?.removeEventListener === 'function') {
      canvas.removeEventListener('webglcontextlost', onWebglContextLost);
      canvas.removeEventListener('webglcontextrestored', onWebglContextRestored);
    }

    clear3DCards();
    clearDiscardPile3D();
    clearSatiShufflePackets();
    satiShuffleState.active = false;
    satiShuffleState.onDone = null;

    if (tabletopCrystalLight) {
      scene.remove(tabletopCrystalLight);
      tabletopCrystalLight.dispose?.();
      tabletopCrystalLight = null;
    }
    keyLight.shadow?.dispose?.();
    orbCoreMeshes.forEach((m) => {
      m.geometry?.dispose?.();
      m.material?.dispose?.();
    });
    orbCoreMeshes.length = 0;
    orbSpinMeshes.length = 0;
    tabletopCrystalMeshes.length = 0;
    crystalMaterials.length = 0;

    glowHalos.forEach((h) => {
      scene.remove(h);
      h.material?.dispose?.();
    });
    glowHalos.length = 0;
    glowHaloTex?.dispose?.();
    glowHaloTex = null;

    if (hoverBeaconMesh) {
      hoverBeaconMesh.geometry?.dispose?.();
      hoverBeaconMesh.material?.dispose?.();
      scene.remove(hoverBeaconMesh);
      hoverBeaconMesh = null;
    }

    if (hoverHighlightMesh) {
      hoverHighlightMesh.geometry?.dispose?.();
      hoverHighlightMesh.material?.dispose?.();
      scene.remove(hoverHighlightMesh);
      hoverHighlightMesh = null;
    }
    hoverGlowTex?.dispose?.();
    hoverGlowTex = null;

    if (cardBurstPoints) {
      cardBurstPoints.geometry?.dispose?.();
      cardBurstPoints.material?.dispose?.();
      scene.remove(cardBurstPoints);
      cardBurstPoints = null;
    }

    if (arcaneParticles) {
      arcaneParticles.geometry?.dispose();
      arcaneParticles.material?.dispose();
      scene.remove(arcaneParticles);
      arcaneParticles = null;
    }
    particleTex?.dispose?.();
    particleTex = null;

    cardBackTex?.dispose?.();
    Object.values(textureMapByMaterial).forEach((tex) => tex?.dispose?.());
    Object.values(pbrSurfaceLib).forEach((entry) => {
      entry?.map?.dispose?.();
      entry?.bumpMap?.dispose?.();
    });

    if (scene.environment) {
      scene.environment.dispose?.();
    }

    if (composer && composer.dispose) {
      composer.dispose();
    }

    renderer.dispose();
    scene.clear();
  }

  return {
    getElapsedTime: () => elapsedTime,
    getFanCardMeshes: () => fanCardMeshes,
    getDiscardCardMeshes: () => discardCardMeshes,
    setCameraTarget,
    snapCamera,
    setRenderPaused,
    setQualityMode,
    getQualityMode,
    spawn78CardFan,
    placeSpreadCardIn3D,
    tuckNatalSpreadAway3D,
    clear3DCards,
    syncDiscardPile3D,
    clearDiscardPile3D,
    playPlayerHandShuffle3D,
    playSatiShuffleFromDiscard3D,
    dispose
  };
}
