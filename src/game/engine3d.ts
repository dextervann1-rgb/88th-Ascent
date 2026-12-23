import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  createAbyssMagmaPlane,
  createBlessingMesh,
  createEmberMesh,
  createEnemyMesh,
  createHeroRig,
  createLandingGuide,
  createLockOnReticle,
  createMaterialPalette,
  createPlatformMesh,
  createTowerRingSegment,
  disposeMaterialPalette,
  HeroRig,
  LandingGuideRig,
  LockOnReticleRig,
  MaterialPalette,
  updateMaterialPaletteForRealm,
} from './assets3d';
import { SoundEngine } from './audio';
import { BOSS_STANCES, SpireDirector } from './director';
import { commitRunToProfile, getTodayDateKey, getTotalForgeLevel } from './storage';
import {
  AbilityTrackKey,
  ActiveDirective,
  ActiveWardenInfo,
  BlessingKind,
  BossStanceId,
  CAMPAIGN_ZONES,
  CameraPreset,
  ContractDef,
  DailyQuestDef,
  DirectiveMetric,
  DistrictBanner,
  FloatingPopup,
  FLOOR_STEP_UNITS,
  GameMode,
  GamePhase,
  getZoneForFloor,
  HERO_CLASSES,
  HeroClassDef,
  HeroClassId,
  HudSnapshot,
  PlatformKind,
  ProfileState,
  RadarBlip,
  REALMS,
  RealmId,
  RealmTheme,
  RELICS,
  RelicDef,
  RelicId,
  RunGradeSummary,
  STYLE_RANK_ORDER,
  StyleRank,
  TARGET_FLOOR,
  TowerEventKind,
  TrialId,
  TRIALS,
} from './types';

// Reusable module-scope math objects (Zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetSky = new THREE.Color();
const _projVec = new THREE.Vector3();

const SHAFT_HALF_W = 6.2;
const PLAY_LIMIT_X = 5.45;
const GRAVITY = 38.0;
const MAX_FALL = 24.0;
const BASE_JUMP_VEL = 17.8;
const DOUBLE_JUMP_VEL = 16.4;
const GEYSER_JUMP_VEL = 26.2;
const STOMP_BOUNCE_VEL = 16.8;
const MOVE_SPEED = 9.4;
const GROUND_ACCEL = 78.0;
const AIR_ACCEL = 60.0;
const GROUND_FRICTION = 70.0;
const AIR_DRAG = 14.0;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.13;
const MAX_PARTICLES = 320;
const TOWER_SEG_H = 12;
const TOWER_SEG_COUNT = 7;

interface PlatformEntity {
  id: number;
  x: number;
  y: number;
  w: number;
  kind: PlatformKind;
  baseX: number;
  range: number;
  speed: number;
  phase: number;
  prevX: number;
  crumbleState: 'solid' | 'shaking' | 'gone';
  crumbleTimer: number;
  shrineUsed: boolean;
  mesh: THREE.Group;
  trackLine?: THREE.Line;
}

interface CollectibleEntity {
  id: number;
  x: number;
  y: number;
  kind: 'ember' | 'blessing';
  blessingKind?: BlessingKind;
  taken: boolean;
  seed: number;
  mesh: THREE.Group;
}

interface EnemyEntity {
  id: number;
  archetype: 'wisp' | 'sentinel' | 'stalker' | 'warden' | 'sovereign_boss';
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  range: number;
  speed: number;
  phase: number;
  radius: number;
  hp: number;
  maxHp: number;
  bossPhase: number;
  maxBossPhases: number;
  stance: BossStanceId;
  stanceTimer: number;
  hitsSinceAdapt: number;
  hitCooldown: number;
  wardenName?: string;
  alive: boolean;
  fireCooldown: number;
  telegraphTimer: number;
  laserBeam?: THREE.Mesh;
  mesh: THREE.Group;
}

interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  grazed?: boolean;
  isDeflected?: boolean;
  mesh: THREE.Mesh;
}

interface ActiveFloatingPopup extends FloatingPopup {
  ttl: number;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface ShockwaveRing {
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

function hashDateSeed(dateKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 888888;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class AmberAscent3DEngine {
  private container: HTMLElement;
  public sound: SoundEngine;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onProfileChange: (profile: ProfileState) => void;

  private profile: ProfileState;
  private realm: RealmTheme;
  private isSoftwareGl: boolean;
  private maxAnisotropy = 4;

  // Three.js core
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private palette: MaterialPalette;

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;

  // World groups & pooled visuals
  private worldGroup = new THREE.Group();
  private towerSegments: THREE.Group[] = [];
  private heroRig: HeroRig;
  private landingGuide: LandingGuideRig;
  private lockOnReticle: LockOnReticleRig;
  private glideWingsGroup: THREE.Group;
  private glideWingLeft: THREE.Mesh;
  private glideWingRight: THREE.Mesh;
  private parryDomeMesh: THREE.Mesh;
  private parryDomeMat: THREE.MeshBasicMaterial;
  private tetherBeamMesh: THREE.Mesh;
  private tetherBeamMat: THREE.MeshBasicMaterial;
  private tetherReticleGroup: THREE.Group;
  private tetherReticleMat: THREE.MeshBasicMaterial;
  private abyssPlane: THREE.Group;
  private recordBeaconGroup: THREE.Group;
  private recordBeaconMat: THREE.MeshBasicMaterial;
  private particleInstanced: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private starField: THREE.Points;

  // Loop & lifecycle
  private frameId = 0;
  private destroyed = false;
  private lastTimestamp = 0;
  private contextLost = false;

  // Simulation state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'campaign';
  private trial: TrialId = 'standard';
  private heroClass: HeroClassId = 'vanguard';
  private startZone = 1;
  private startFloor = 1;
  private dailySeedLabel = getTodayDateKey();
  private levelRng: (() => number) | null = null;
  private cameraPreset: CameraPreset = 'auto';
  private time = 0;
  private elapsedSeconds = 0;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private targetFov = 48;

  // 360° Free-Orbit, Zoom & Intelligent Auto-View camera director
  private orbitAzimuth = 0;
  private orbitTargetAzimuth = 0;
  private orbitPitch = 0;
  private orbitTargetPitch = 0;
  private orbitZoom = 1.0;
  private orbitTargetZoom = 1.0;
  private manualOrbitCooldown = 0;
  private autoViewFocus = 'Route';
  private cameraLookX = 0;
  private cameraLookYOffset = 0.5;
  private pointerOrbitActive = false;
  private pointerLastX = 0;
  private pointerLastY = 0;

  private nextId = 1;
  private platforms: PlatformEntity[] = [];
  private items: CollectibleEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];

  // Player physics (Double jump baseline + Wall-kick + Meteor Slam)
  private px = 0;
  private py = 0.6;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpsUsed = 0;
  private wallSliding = false;
  private wallSide: 1 | -1 = 1;
  private slamActive = false;
  private slamCooldown = 0;
  private scaleX = 1;
  private scaleY = 1;
  private hitFlash = 0;
  private invincible = 0;
  private standingPlatId: number | null = null;

  // Active abilities & dynamic controls
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private chronoTimer = 0;
  private chronoCooldown = 0;
  private fury = 0;
  private aegisAutoTimer = 0;

  // Kinetic Tether (Grapple / Zip-Strike), Solar Glide Wings & Grounded Parry Pulse
  private tetherTimer = 0;
  private tetherCooldown = 0;
  private tetherKind: 'none' | 'enemy' | 'ledge' = 'none';
  private tetherTargetX = 0;
  private tetherTargetY = 0;
  private tetherEnemyId: number | null = null;
  private tetherPreviewKind: 'none' | 'enemy' | 'ledge' = 'none';
  private tethersUsed = 0;
  private gliding = false;
  private glideLiftTimer = 0;
  private parryTimer = 0;
  private parryCooldown = 0;
  private smartAssist = true;
  private reducedShake = false;
  private steeringSensitivity = 1.0;
  private stickDeadzone = 0.08;
  private cameraRelativeSteering = true;
  private tetherAgilityTimer = 0;
  private airBrakeSparkCooldown = 0;
  private goldenTitheCount = 0;
  private activeDirective: ActiveDirective | null = null;
  private directivesCompleted = 0;
  private directiveCooldown = 2.5;
  private directiveCounter = 1;
  private directiveBaseFloor = 1;
  private pointerDownClientX = 0;
  private pointerDownClientY = 0;
  private pointerButton = 0;

  // Hardware Gamepad state
  private gamepadConnected = false;
  private gpPrevButtons: boolean[] = [];
  private gpAxisX = 0;
  private gpJumpHeld = false;

  // Intelligent SpireDirector & progression
  private director = new SpireDirector();
  private cameraY = 4.2;
  private cameraX = 0;
  private climbed = 0;
  private floor = 1;
  private currentZoneIndex = 1;
  private finalBossSpawned = false;
  private threatLevel = 1;
  private hearts = 3;
  private maxHearts = 3;
  private embers = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxComboReached = 0;
  private enemiesCrushed = 0;
  private wardensSlain = 0;
  private slamsLanded = 0;
  private airChain = 0;
  private grazeCount = 0;
  private parriesLanded = 0;
  private lockedEnemyId: number | null = null;
  private eightyEighthClaimed = false;
  private dashBoostMult = 1.0;
  private novasUsed = 0;
  private vampiricCounter = 0;
  private blessing: BlessingKind | null = null;
  private blessingTime = 0;
  private blessingMaxTime = 8;
  private activeRelics: RelicId[] = [];
  private draftChoices: RelicDef[] = [];
  private pendingEndlessContinue = false;
  private causeOfDefeat = '';
  private runBankedEmbers = 0;
  private newlyCompletedContracts: ContractDef[] = [];
  private newlyCompletedDailyQuests: DailyQuestDef[] = [];
  private runXpEarned = 0;
  private runRankedUpTo: number | null = null;
  private isNewRecordFloor = false;
  private recordFloorTarget = 0;
  private recordFloorBroken = false;
  private runGrade: RunGradeSummary | null = null;
  private isNewBestScore = false;
  private lastAnnouncedStyleRank: StyleRank = 'D';
  private activePopups: ActiveFloatingPopup[] = [];
  private popupCounter = 1;

  // Dynamic tower events
  private activeEvent: TowerEventKind = 'none';
  private eventTimer = 0;
  private nextEventCooldown = 18;
  private rainSpawnTimer = 0;

  // Generation cursors
  private highestPlatY = 0;
  private lastGenX = 0;
  private lastSafeX = 0;
  private lastSafeY = 0;
  private trailTimer = 0;
  private ambientTimer = 0;

  // Banner
  private banner: DistrictBanner | null = null;
  private bannerTimer = 0;
  private bannerCounter = 1;

  // HUD throttle
  private hudCooldown = 0;
  private lastHudKey = '';

  // Inputs (Keyboard + Touch + Multifunctional 360° Analog Joystick)
  private keyState = { left: false, right: false, jump: false, down: false };
  private touchState = { left: false, right: false, jump: false };
  private analogStick = { x: 0, y: 0, jumpLatched: false, slamLatched: false };
  private input = {
    left: false,
    right: false,
    analogX: 0,
    analogY: 0,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
  };

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    initialProfile: ProfileState,
    onHudChange: (snapshot: HudSnapshot) => void,
    onProfileChange: (profile: ProfileState) => void
  ) {
    this.container = container;
    this.sound = sound;
    this.profile = initialProfile;
    this.heroClass = initialProfile.selectedClass ?? 'vanguard';
    this.onHudChange = onHudChange;
    this.onProfileChange = onProfileChange;
    this.realm = REALMS.find((r) => r.id === initialProfile.selectedRealm) ?? REALMS[0];

    this.isSoftwareGl = detectSoftwareGl();

    // Renderer setup (Three.js r160+ PBR standard)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety handlers
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // Scene + Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.realm.fogColor);
    this.scene.fog = new THREE.FogExp2(this.realm.fogColor, this.realm.fogDensity);

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(48, width / Math.max(1, height), 0.1, 160);
    this.camera.position.set(0, 5, 19.5);

    // Post-processing (EffectComposer + UnrealBloomPass on GPU only)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
        0.52,
        0.45,
        0.72
      );
      this.composer.addPass(this.bloomPass);
    }

    // 3-Point Studio + Dynamic Hero Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      this.realm.hemiSkyColor,
      this.realm.hemiGroundColor,
      0.85
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(this.realm.keyLightColor, 1.55);
    this.keyLight.position.set(8, 16, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.keyLight.shadow.mapSize.set(1024, 1024);
      const d = 14;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 48;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(this.realm.rimLightColor, 0.9);
    this.rimLight.position.set(-10, 6, -8);
    this.scene.add(this.rimLight);

    this.heroLight = new THREE.PointLight(0xff8c2b, 4.2, 16, 1.8);
    this.heroLight.position.set(0, 2, 1.2);
    this.scene.add(this.heroLight);

    // Procedural PBR Material Palette
    this.palette = createMaterialPalette(this.realm, this.maxAnisotropy);

    // Infinite 3D Gothic Tower Ring Segments
    this.scene.add(this.worldGroup);
    for (let i = 0; i < TOWER_SEG_COUNT; i++) {
      const seg = createTowerRingSegment(this.palette, SHAFT_HALF_W);
      seg.position.y = (i - 1) * TOWER_SEG_H;
      this.towerSegments.push(seg);
      this.scene.add(seg);
    }

    // Distant 3D Starfield Points
    this.starField = this.createStarField();
    this.scene.add(this.starField);

    // Composite Hero Rig + Diegetic 3D Landing Guide & Solar-Snap Lock-On Reticle
    this.heroRig = createHeroRig(this.palette);
    this.scene.add(this.heroRig.root);

    this.landingGuide = createLandingGuide();
    this.scene.add(this.landingGuide.group);

    this.lockOnReticle = createLockOnReticle();
    this.scene.add(this.lockOnReticle.group);

    // 3D Solar Glide Wings (attached to Hero Rig back, dynamically fan open on hold-jump descent)
    this.glideWingsGroup = new THREE.Group();
    this.glideWingsGroup.position.set(0, 0.72, -0.26);
    const wingGeo = new THREE.ConeGeometry(0.32, 1.35, 4);
    wingGeo.rotateZ(Math.PI / 2);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.4,
      transparent: true,
      opacity: 0.82,
    });
    this.glideWingLeft = new THREE.Mesh(wingGeo, wingMat);
    this.glideWingLeft.position.set(-0.62, 0.08, 0);
    this.glideWingLeft.rotation.z = 0.28;
    this.glideWingRight = new THREE.Mesh(wingGeo, wingMat);
    this.glideWingRight.position.set(0.62, 0.08, 0);
    this.glideWingRight.rotation.z = Math.PI - 0.28;
    this.glideWingsGroup.add(this.glideWingLeft, this.glideWingRight);
    this.glideWingsGroup.scale.set(0.01, 0.01, 0.01);
    this.glideWingsGroup.visible = false;
    this.heroRig.bodyGroup.add(this.glideWingsGroup);

    // 3D Grounded Solar Parry Dome (geodesic golden pulse shield)
    this.parryDomeMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    });
    this.parryDomeMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), this.parryDomeMat);
    this.parryDomeMesh.position.set(0, 0.62, 0);
    this.parryDomeMesh.visible = false;
    this.heroRig.root.add(this.parryDomeMesh);

    // 3D Kinetic Tether Energy Beam & Holographic Latch Reticle
    this.tetherBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.tetherBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.04, 1, 8),
      this.tetherBeamMat
    );
    this.tetherBeamMesh.visible = false;
    this.scene.add(this.tetherBeamMesh);

    this.tetherReticleGroup = new THREE.Group();
    this.tetherReticleMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 4), this.tetherReticleMat);
    const tInner = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 4), this.tetherReticleMat);
    this.tetherReticleGroup.add(tRing, tInner);
    this.tetherReticleGroup.visible = false;
    this.scene.add(this.tetherReticleGroup);

    // Rising Molten Abyss Plane
    this.abyssPlane = createAbyssMagmaPlane(this.palette);
    this.abyssPlane.position.set(0, -6, 0);
    this.scene.add(this.abyssPlane);

    // 3D Personal Best Beacon Ring (shattered mid-run when player beats their highest floor)
    this.recordBeaconGroup = new THREE.Group();
    this.recordBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(SHAFT_HALF_W - 0.35, 0.065, 10, 48),
      this.recordBeaconMat
    );
    beaconRing.rotation.x = Math.PI / 2;
    const beaconGemGeo = new THREE.OctahedronGeometry(0.28, 0);
    const beaconLeft = new THREE.Mesh(beaconGemGeo, this.recordBeaconMat);
    beaconLeft.position.set(-(SHAFT_HALF_W - 0.5), 0, 0);
    const beaconRight = new THREE.Mesh(beaconGemGeo, this.recordBeaconMat);
    beaconRight.position.set(SHAFT_HALF_W - 0.5, 0, 0);
    this.recordBeaconGroup.add(beaconRing, beaconLeft, beaconRight);
    this.recordBeaconGroup.visible = false;
    this.scene.add(this.recordBeaconGroup);

    // Pooled InstancedMesh 3D Particles
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInstanced.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 0,
        r: 1,
        g: 0.6,
        b: 0.2,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      this.particleInstanced.setColorAt(i, _color.setHex(0xff6b1a));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleInstanced);

    // Pooled 3D Shockwave Rings
    const swGeo = new THREE.TorusGeometry(1, 0.06, 8, 32);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        maxScale: 4,
        mesh,
        mat,
      });
    }

    this.resetWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud(true);
  }

  private createStarField(): THREE.Points {
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = rand(-34, 34);
      positions[i * 3 + 1] = rand(-20, 90);
      positions[i * 3 + 2] = rand(-32, -9);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff3d6,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
    });
    return new THREE.Points(geo, mat);
  }

  public start(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handleCanvasPointerDown);
    dom.addEventListener('contextmenu', this.handleCanvasContextMenu);
    window.addEventListener('pointermove', this.handleCanvasPointerMove);
    window.addEventListener('pointerup', this.handleCanvasPointerUp);
    dom.addEventListener('wheel', this.handleCanvasWheel, { passive: false });

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    dom.removeEventListener('contextmenu', this.handleCanvasContextMenu);
    window.removeEventListener('pointermove', this.handleCanvasPointerMove);
    window.removeEventListener('pointerup', this.handleCanvasPointerUp);
    dom.removeEventListener('wheel', this.handleCanvasWheel);

    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearDynamicEntities();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
    this.landingGuide.outerRing.geometry.dispose();
    this.landingGuide.innerDisc.geometry.dispose();
    this.landingGuide.mat.dispose();
    (this.landingGuide.innerDisc.material as THREE.Material).dispose();
    this.lockOnReticle.ringOuter.geometry.dispose();
    this.lockOnReticle.ringInner.geometry.dispose();
    this.lockOnReticle.mat.dispose();
    (this.lockOnReticle.ringInner.material as THREE.Material).dispose();
    this.glideWingLeft.geometry.dispose();
    (this.glideWingLeft.material as THREE.Material).dispose();
    this.parryDomeMesh.geometry.dispose();
    this.parryDomeMat.dispose();
    this.tetherBeamMesh.geometry.dispose();
    this.tetherBeamMat.dispose();
    this.tetherReticleGroup.children.forEach((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.tetherReticleMat.dispose();
    const disposedRecordGeos = new Set<THREE.BufferGeometry>();
    this.recordBeaconGroup.children.forEach((child) => {
      if (child instanceof THREE.Mesh && !disposedRecordGeos.has(child.geometry)) {
        disposedRecordGeos.add(child.geometry);
        child.geometry.dispose();
      }
    });
    this.recordBeaconMat.dispose();
    this.shockwaves.forEach((s) => s.mat.dispose());
    this.envRT?.dispose();
    disposeMaterialPalette(this.palette);
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  public setSmartAssist(enabled: boolean): void {
    this.smartAssist = enabled;
  }

  public setReducedShake(enabled: boolean): void {
    this.reducedShake = enabled;
  }

  public setSteeringOptions(opts: {
    sensitivity: number;
    deadzone: number;
    cameraRelative: boolean;
  }): void {
    this.steeringSensitivity = clamp(opts.sensitivity, 0.75, 1.4);
    this.stickDeadzone = clamp(opts.deadzone, 0.04, 0.18);
    this.cameraRelativeSteering = opts.cameraRelative;
  }

  public pauseIfPlaying(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      this.emitHud(true);
    }
  }

  private getCameraSteerFlip(): number {
    if (!this.cameraRelativeSteering) return 1;
    // Align horizontal steering with screen perspective when orbiting behind the spire
    return Math.cos(this.orbitAzimuth) < -0.18 ? -1 : 1;
  }

  private getSteerAxis(): number {
    let raw = 0;
    if (Math.abs(this.input.analogX) > 0.02) {
      raw = this.input.analogX;
    } else if (Math.abs(this.gpAxisX) > this.stickDeadzone) {
      const mag = (Math.abs(this.gpAxisX) - this.stickDeadzone) / Math.max(0.1, 1 - this.stickDeadzone);
      raw = Math.sign(this.gpAxisX) * Math.pow(clamp(mag, 0, 1), 1.18);
    } else if (this.input.left && !this.input.right) {
      raw = -1;
    } else if (this.input.right && !this.input.left) {
      raw = 1;
    }
    if (Math.abs(raw) <= 0.01) return 0;
    const scaled = clamp(raw * this.steeringSensitivity, -1, 1);
    return scaled * this.getCameraSteerFlip();
  }

  private getEffectiveMoveSpeed(): number {
    const thrusterLvl = this.profile.upgrades.thrusters ?? 0;
    const speedUpgrade = 1 + thrusterLvl * 0.04; // Up to +20% top lateral speed
    const classMult = this.heroClass === 'strider' ? 1.1 : 1.0;
    const tetherMult = this.tetherAgilityTimer > 0 ? 1.14 : 1.0;
    const chronoMult = this.chronoTimer > 0 ? 1.08 : 1.0;
    return MOVE_SPEED * speedUpgrade * classMult * tetherMult * chronoMult;
  }

  private getForgeMasteryLevel(): number {
    return getTotalForgeLevel(this.profile.upgrades);
  }

  private getMasteryCooldownMult(): number {
    return this.getForgeMasteryLevel() >= 40 ? 0.9 : 1.0;
  }

  private getNovaCost(): number {
    return (this.profile.upgrades.crucible ?? 0) >= 5 ? 25 : 35;
  }

  private isFeverActive(): boolean {
    const threshold = (this.profile.upgrades.combo ?? 0) >= 5 ? 4 : 5;
    return this.combo >= threshold;
  }

  private getScoreMult(): number {
    const comboUpgradeMult = 1 + (this.profile.upgrades.combo ?? 0) * 0.1;
    const masteryScoreMult = this.getForgeMasteryLevel() >= 10 ? 1.1 : 1.0;
    return comboUpgradeMult * masteryScoreMult;
  }

  private getDashMaxCooldown(): number {
    const classDef = this.getHeroClassDef();
    const thrusterLvl = this.profile.upgrades.thrusters ?? 0;
    const chronoRelic = this.hasRelic('chrono_greaves') ? 0.65 : 1;
    return (
      2.2 *
      Math.max(0.45, 1 - thrusterLvl * 0.1) *
      chronoRelic *
      classDef.dashCooldownMult *
      this.getMasteryCooldownMult()
    );
  }

  private getParryMaxCooldown(): number {
    const wingsLvl = this.profile.upgrades.wings ?? 0;
    return Math.max(0.65, 1.6 * Math.max(0.45, 1 - wingsLvl * 0.1) * this.getMasteryCooldownMult());
  }

  private getChronoMaxCooldown(): number {
    const classDef = this.getHeroClassDef();
    const chronoLvl = this.profile.upgrades.chrono ?? 0;
    const chronoRelic = this.hasRelic('chrono_greaves') ? 0.65 : 1;
    return (
      10.0 *
      Math.max(0.5, 1 - chronoLvl * 0.09) *
      chronoRelic *
      classDef.chronoCooldownMult *
      this.getMasteryCooldownMult()
    );
  }

  public setProfile(profile: ProfileState): void {
    this.profile = profile;
    if (profile.selectedClass && profile.selectedClass !== this.heroClass && this.phase === 'title') {
      this.heroClass = profile.selectedClass;
      this.emitHud(true);
    }
    if (profile.selectedRealm !== this.realm.id) {
      this.applyRealm(profile.selectedRealm);
    }
  }

  private getHeroClassDef(): HeroClassDef {
    return HERO_CLASSES.find((c) => c.id === this.heroClass) ?? HERO_CLASSES[0];
  }

  private genRand(): number {
    return this.levelRng ? this.levelRng() : Math.random();
  }

  private genRange(min: number, max: number): number {
    return min + this.genRand() * (max - min);
  }

  private spawnPopup(
    worldX: number,
    worldY: number,
    text: string,
    accentHex: string,
    subtext?: string,
    scale = 1
  ): void {
    if (this.phase !== 'playing') return;
    _projVec.set(worldX, worldY, 0.25).project(this.camera);
    const xPct = clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86);
    const yPct = clamp((-_projVec.y * 0.5 + 0.5) * 100, 18, 76);
    this.activePopups.push({
      id: this.popupCounter++,
      text,
      subtext,
      xPct: Number(xPct.toFixed(1)),
      yPct: Number(yPct.toFixed(1)),
      accentHex,
      scale,
      ttl: 0.92,
    });
    if (this.activePopups.length > 6) {
      this.activePopups.shift();
    }
  }

  private rewardStyle(points: number, worldX = this.px, worldY = this.py + 1.4): void {
    const chronoFlowBoost =
      this.chronoTimer > 0 && (this.profile.upgrades.chrono ?? 0) >= 5 ? 1.35 : 1.0;
    const prevIdx = STYLE_RANK_ORDER.indexOf(this.lastAnnouncedStyleRank);
    const rank = this.director.addStylePoints(points * chronoFlowBoost);
    const nextIdx = STYLE_RANK_ORDER.indexOf(rank);
    if (nextIdx > prevIdx && nextIdx >= 3) {
      this.lastAnnouncedStyleRank = rank;
      const rankColor = rank === '88X' ? '#FDE047' : rank === 'SS' ? '#FB7185' : rank === 'S' ? '#FF6B1A' : '#38BDF8';
      this.spawnPopup(worldX, worldY + 0.4, `RANK ${rank}!`, rankColor, `${this.director.getStyleMultiplier().toFixed(2)}x SCORE`, 1.15);
      this.sound.playComboMilestone(10);
    }
  }

  private issueNextDirective(): void {
    const streak = this.directivesCompleted + 1;
    const tierScale = Math.min(4, Math.floor(this.directivesCompleted / 2));
    const templates: Array<{
      metric: DirectiveMetric;
      title: string;
      makeDetail: (t: number) => string;
      target: number;
      accentHex: string;
    }> = [
      {
        metric: 'embers',
        title: 'Ember Harvest',
        makeDetail: (t) => `Gather ${t} Embers`,
        target: 10 + tierScale * 4,
        accentHex: '#FDE047',
      },
      {
        metric: 'combo',
        title: 'Solar Rhythm',
        makeDetail: (t) => `Reach ${t}x Ember Combo`,
        target: 5 + Math.min(5, tierScale * 2),
        accentHex: '#FF6B1A',
      },
      {
        metric: 'enemies',
        title: 'Spire Purge',
        makeDetail: (t) => `Crush ${t} Spire Foes`,
        target: 2 + tierScale,
        accentHex: '#FB7185',
      },
      {
        metric: 'slams_parries',
        title: 'Kinetic Impact',
        makeDetail: (t) => `Land ${t} Slam or Parry`,
        target: 2 + Math.floor(tierScale / 2),
        accentHex: '#F97316',
      },
      {
        metric: 'tethers',
        title: 'Grapple Flow',
        makeDetail: (t) => `Use Kinetic Tether ${t}x`,
        target: 2 + Math.floor(tierScale / 2),
        accentHex: '#22D3EE',
      },
      {
        metric: 'climb_floors',
        title: 'Swift Ascent',
        makeDetail: (t) => `Climb +${t} Floors`,
        target: 3 + Math.min(3, tierScale),
        accentHex: '#34D399',
      },
    ];

    const pick = templates[(this.directiveCounter - 1) % templates.length];
    this.directiveBaseFloor = this.floor;
    this.activeDirective = {
      id: this.directiveCounter++,
      title: pick.title,
      detail: pick.makeDetail(pick.target),
      metric: pick.metric,
      progress: pick.metric === 'combo' ? Math.min(pick.target, this.combo) : 0,
      target: pick.target,
      rewardEmbers: 8 + Math.min(12, streak * 2),
      rewardScore: Math.round((160 + streak * 45) * this.getScoreMult()),
      accentHex: pick.accentHex,
      streak,
    };
    this.emitHud(true);
  }

  private advanceDirective(metric: DirectiveMetric, value: number, isAbsolute = false): void {
    const dir = this.activeDirective;
    if (!dir || dir.metric !== metric) return;
    dir.progress = isAbsolute
      ? Math.max(dir.progress, value)
      : dir.progress + value;
    if (dir.progress >= dir.target) {
      this.completeActiveDirective();
    }
  }

  private completeActiveDirective(): void {
    const dir = this.activeDirective;
    if (!dir) return;
    this.directivesCompleted += 1;
    this.activeDirective = null;
    this.directiveCooldown = 3.5;

    this.embers += dir.rewardEmbers;
    this.score += dir.rewardScore;
    this.addFury(35);
    this.rewardStyle(95, this.px, this.py + 1.3);

    let bonusNote = `+${dir.rewardEmbers} Embers · +35% Fury`;
    if (this.hearts < this.maxHearts) {
      this.hearts += 1;
      bonusNote = `+1 Heart · +${dir.rewardEmbers} Embers`;
    } else if (this.blessing !== 'shield') {
      this.grantBlessing('shield');
      bonusNote = `Aegis Shield · +${dir.rewardEmbers} Embers`;
    }

    const isOverdrive = this.directivesCompleted % 3 === 0;
    if (isOverdrive) {
      this.addFury(25);
      this.grantBlessing('surge');
      bonusNote = `OVERDRIVE · 2x Embers & +60% Fury`;
      this.showBanner(
        `SOVEREIGN OVERDRIVE x${Math.floor(this.directivesCompleted / 3)}`,
        '3 Directives Chain · Solar Surge 2x Embers + Bonus Fury',
        '#FDE047'
      );
      this.spawnShockwave(this.px, this.py + 0.6, 0xfde047, 6.0);
      this.burstParticles(this.px, this.py + 0.6, 30, 0xfde047, 4, 14, -4);
    }

    this.sound.playComboMilestone(isOverdrive ? 20 : 10);
    this.spawnShockwave(this.px, this.py + 0.6, 0x34d399, 4.4);
    this.burstParticles(this.px, this.py + 0.6, 22, 0x34d399, 3, 11, -4);
    this.spawnPopup(
      this.px,
      this.py + 1.5,
      isOverdrive ? `SOVEREIGN OVERDRIVE!` : `DIRECTIVE COMPLETE!`,
      isOverdrive ? '#FDE047' : '#34D399',
      bonusNote,
      isOverdrive ? 1.24 : 1.14
    );
    this.emitHud(true);
  }

  public applyRealm(realmId: RealmId): void {
    const next = REALMS.find((r) => r.id === realmId);
    if (!next) return;
    this.realm = next;
    this.scene.background = new THREE.Color(next.fogColor);
    this.scene.fog = new THREE.FogExp2(next.fogColor, next.fogDensity);
    this.keyLight.color.setHex(next.keyLightColor);
    this.hemiLight.color.setHex(next.hemiSkyColor);
    this.hemiLight.groundColor.setHex(next.hemiGroundColor);
    this.rimLight.color.setHex(next.rimLightColor);
    updateMaterialPaletteForRealm(this.palette, next, this.maxAnisotropy);
    this.emitHud(true);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    if (preset === 'auto') {
      this.manualOrbitCooldown = 0;
    } else if (preset !== 'orbit360') {
      this.orbitTargetPitch = 0;
    }
    this.sound.playUiClick();
    this.emitHud(true);
  }

  public cycleCameraPreset(): void {
    const order: CameraPreset[] = ['auto', 'dynamic', 'heroic', 'classic', 'orbit360'];
    const idx = order.indexOf(this.cameraPreset);
    this.setCameraPreset(order[(idx + 1) % order.length]);
  }

  public toggleAutoView(): void {
    if (this.cameraPreset === 'auto' && this.manualOrbitCooldown <= 0) {
      this.setCameraPreset('dynamic');
    } else {
      this.manualOrbitCooldown = 0;
      this.setCameraPreset('auto');
    }
  }

  public adjustOrbit(deltaAzimuthRad: number, deltaPitchRad = 0): void {
    this.orbitTargetAzimuth += deltaAzimuthRad;
    this.orbitTargetPitch = clamp(this.orbitTargetPitch + deltaPitchRad, -0.36, 0.48);
    if (this.cameraPreset === 'auto') {
      this.manualOrbitCooldown = 3.4;
      this.autoViewFocus = 'Manual';
    }
    this.emitHud(false);
  }

  public setOrbitAzimuthDeg(deg: number): void {
    this.orbitTargetAzimuth = (deg * Math.PI) / 180;
    if (this.cameraPreset === 'auto') {
      this.manualOrbitCooldown = 3.4;
      this.autoViewFocus = 'Manual';
    }
    this.emitHud(true);
  }

  public adjustZoom(delta: number): void {
    this.orbitTargetZoom = clamp(this.orbitTargetZoom + delta, 0.72, 1.45);
    if (this.cameraPreset === 'auto') {
      this.manualOrbitCooldown = 3.0;
    }
    this.emitHud(true);
  }

  public resetOrbit(): void {
    this.orbitTargetAzimuth = 0;
    this.orbitTargetPitch = 0;
    this.orbitTargetZoom = 1.0;
    this.manualOrbitCooldown = 0;
    this.sound.playUiClick();
    this.emitHud(true);
  }

  public startNewRun(
    mode: GameMode = this.mode,
    trial: TrialId = this.trial,
    startZone = 1,
    heroClass?: HeroClassId
  ): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.mode = mode;
    this.trial = mode === 'daily' ? 'solar_blitz' : trial;
    this.heroClass = heroClass ?? this.profile.selectedClass ?? 'vanguard';

    // Validate unlocked Zone Waystone for Campaign mode
    if (mode === 'campaign' && startZone > 1) {
      const zDef = CAMPAIGN_ZONES.find((z) => z.zone === startZone);
      if (zDef && this.profile.highestFloor >= zDef.floorStart) {
        this.startZone = zDef.zone;
        this.startFloor = zDef.floorStart;
      } else {
        this.startZone = 1;
        this.startFloor = 1;
      }
    } else {
      this.startZone = 1;
      this.startFloor = 1;
    }

    this.dailySeedLabel = getTodayDateKey();
    this.levelRng = mode === 'daily' ? createMulberry32(hashDateSeed(this.dailySeedLabel)) : null;

    this.resetWorld();
    this.phase = 'playing';
    this.clearInputs();

    const cDef = this.getHeroClassDef();
    if (mode === 'daily') {
      this.showBanner(
        `Daily Spire · ${this.dailySeedLabel}`,
        `Seeded Blitz Ascent · +25% Embers · ${cDef.name}`,
        '#38BDF8'
      );
    } else if (this.startZone > 1) {
      const zDef = CAMPAIGN_ZONES.find((z) => z.zone === this.startZone);
      if (zDef) {
        this.openRelicDraft(`WAYSTONE Z${zDef.zone} · ${zDef.name.toUpperCase()}`);
      }
    } else if (this.trial !== 'standard') {
      const tDef = TRIALS.find((t) => t.id === this.trial);
      if (tDef) {
        this.showBanner(`${tDef.name} Active`, `${tDef.rewardLabel} · ${cDef.name}`, tDef.accentHex);
      }
    }
    this.emitHud(true);
  }

  public continueIntoEndless(): void {
    if (this.phase !== 'victory') return;
    this.sound.unlock();
    this.sound.playDistrictClaim(6);
    this.mode = 'endless';
    this.pendingEndlessContinue = true;
    this.phase = 'playing';
    this.invincible = 1.6;
    this.vy = BASE_JUMP_VEL * 0.9;
    this.showBanner('ENDLESS SPIRE', 'Ascend beyond the Ember Throne', '#FDE047');
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      this.sound.playUiClick();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      this.sound.playUiClick();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.clearInputs();
    this.resetWorld();
    this.sound.playUiClick();
    this.emitHud(true);
  }

  public selectRelic(relicId: RelicId): void {
    if (this.phase !== 'relic_draft') return;
    if (!this.activeRelics.includes(relicId)) {
      this.activeRelics.push(relicId);
    }
    this.sound.playRelicPick();

    const relic = RELICS.find((r) => r.id === relicId);
    if (relic) {
      this.showBanner(`RELIC FORGED · ${relic.name}`, relic.summary, relic.accentHex);
    }
    if (relicId === 'aegis_capacitor') {
      this.grantBlessing('shield');
    }
    this.draftChoices = [];
    this.phase = 'playing';
    this.invincible = Math.max(this.invincible, 1.2);
    this.lastTimestamp = performance.now();
    this.spawnShockwave(this.px, this.py + 0.6, 0xfde047, 4.2);
    this.burstParticles(this.px, this.py + 0.6, 22, 0xfde047, 5, 11);
    this.emitHud(true);
  }

  public triggerDash(): void {
    if (this.phase !== 'playing') return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    this.sound.unlock();
    this.slamActive = false;
    this.director.recordAbilityUse('dash', this.time);

    const thrusterLvl = this.profile.upgrades.thrusters ?? 0;
    const maxCd = this.getDashMaxCooldown();

    this.dashCooldown = maxCd;
    this.dashTimer = 0.17 + thrusterLvl * 0.014;
    this.dashBoostMult = 1.0 + thrusterLvl * 0.08;

    // Evaluate SpireDirector Kinetic Synergies (Solar Overdrive / Chrono-Apex)
    const synergy = this.director.evaluateSynergy('dash', {
      currentTime: this.time,
      chronoActive: this.chronoTimer > 0,
      combo: this.combo,
      hitCount: 0,
    });
    if (synergy) {
      this.applySynergyRewards(synergy);
      this.dashBoostMult = synergy.dashBoostMult;
    }

    // True 360° directional dash + Camera-Relative Alignment + Solar-Snap Homing Lock-On Strike
    const camFlip = this.getCameraSteerFlip();
    const stickMag = Math.hypot(this.analogStick.x, this.analogStick.y);
    let rawDirX: number =
      this.input.left ? -camFlip : this.input.right ? camFlip : this.facing;
    let rawDirY: number = this.input.jumpHeld ? 0.42 : 0.2;
    if (stickMag > 0.22) {
      rawDirX = (this.analogStick.x * camFlip) / stickMag;
      rawDirY = clamp(this.analogStick.y / stickMag, -0.35, 0.88);
    }

    let lockSnapped = false;
    const lockTarget = this.findLockOnTarget();
    if (lockTarget) {
      const toX = lockTarget.x - this.px;
      const toY = lockTarget.y - (this.py + 0.55);
      const toLen = Math.max(0.01, Math.hypot(toX, toY));
      const nx = toX / toLen;
      const ny = toY / toLen;
      const aimLen = Math.max(0.01, Math.hypot(rawDirX, rawDirY));
      const dot = (rawDirX / aimLen) * nx + (rawDirY / aimLen) * ny;
      // Snap automatically if no stick deflection or aiming within ~55° cone of target
      if (stickMag <= 0.22 || dot >= 0.52) {
        rawDirX = nx;
        rawDirY = clamp(ny, -0.35, 0.92);
        lockSnapped = true;
      }
    }

    this.dashDirX = rawDirX;
    this.dashDirY = rawDirY;

    if (Math.abs(this.dashDirX) > 0.15) {
      this.facing = this.dashDirX >= 0 ? 1 : -1;
    }
    this.invincible = Math.max(this.invincible, 0.3);
    this.scaleX = 1.45;
    this.scaleY = 0.68;
    this.targetFov = synergy ? 59 : lockSnapped ? 57 : 55;
    this.addShake(synergy ? 0.42 : lockSnapped ? 0.34 : 0.26);
    if (lockSnapped) {
      this.sound.playLockOnStrike();
    } else {
      this.sound.playDash();
    }
    this.spawnShockwave(
      this.px,
      this.py + 0.6,
      synergy
        ? synergy.callout.kind === 'chrono_apex'
          ? 0x38bdf8
          : 0xfde047
        : lockSnapped
          ? 0x38bdf8
          : this.realm.trimEmissive,
      synergy ? 3.8 : lockSnapped ? 3.1 : 2.6
    );
    this.burstParticles(this.px, this.py + 0.6, synergy ? 30 : 20, 0xfde047, 3, 12);
    this.emitHud(true);
  }

  private findLockOnTarget(): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestScore = -Infinity;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - this.px;
      const dy = enemy.y - (this.py + 0.55);
      const dist = Math.hypot(dx, dy);
      if (dist > 8.2 || dist < 0.4) continue;
      const priority =
        enemy.archetype === 'sovereign_boss'
          ? 6
          : enemy.archetype === 'warden'
            ? 4.5
            : enemy.archetype === 'sentinel'
              ? 2.2
              : 1.0;
      const facingBonus = Math.sign(dx) === this.facing || Math.abs(dx) < 1.2 ? 1.8 : 0;
      const score = priority + facingBonus - dist * 0.42;
      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  public triggerMeteorSlam(): void {
    if (this.phase !== 'playing') return;
    if (this.onGround || this.slamActive || this.slamCooldown > 0) return;

    this.sound.unlock();
    this.director.recordAbilityUse('slam', this.time);
    this.dashTimer = 0;
    this.tetherTimer = 0;
    this.gliding = false;
    this.slamActive = true;
    this.slamCooldown = 1.3;
    this.vy = -26.5;
    this.vx *= 0.2;
    this.invincible = Math.max(this.invincible, 0.35);
    this.scaleX = 0.68;
    this.scaleY = 1.48;
    this.targetFov = 54;
    this.sound.playMeteorSlamStart();
    this.spawnShockwave(this.px, this.py + 0.5, 0xff6b1a, 2.2);
    this.emitHud(true);
  }

  /**
   * Context-Aware Dynamic Action:
   * Airborne -> Meteor Slam diving shockwave
   * Grounded -> Solar Parry Pulse (reflects projectiles & stuns close threats!)
   */
  public triggerParryOrSlam(): void {
    if (this.phase !== 'playing') return;
    if (!this.onGround) {
      this.triggerMeteorSlam();
      return;
    }
    if (this.parryCooldown > 0 || this.parryTimer > 0) return;

    this.sound.unlock();
    const wingsLvl = this.profile.upgrades.wings ?? 0;
    const hasSeraphim = wingsLvl >= 5;
    this.parryTimer = 0.34 + wingsLvl * 0.05;
    this.parryCooldown = this.getParryMaxCooldown();
    this.invincible = Math.max(this.invincible, this.parryTimer + 0.06);
    this.scaleX = 1.24;
    this.scaleY = 0.84;
    this.sound.playParryPulse();
    const parryRadius = hasSeraphim ? 4.5 : 3.1;
    this.spawnShockwave(this.px, this.py + 0.65, 0xfde047, hasSeraphim ? 4.4 : 3.0);
    this.burstParticles(this.px, this.py + 0.65, hasSeraphim ? 24 : 16, 0xfde047, 2.5, 8.5, -2);

    // Immediately deflect nearby enemy projectiles into homing golden counter-bolts
    let reflectedAny = false;
    for (const pr of this.projectiles) {
      if (pr.isDeflected || pr.life <= 0) continue;
      const d = Math.hypot(pr.x - this.px, pr.y - (this.py + 0.6));
      if (d <= parryRadius) {
        this.deflectProjectile(pr);
        reflectedAny = true;
      }
    }
    if (reflectedAny && hasSeraphim) {
      this.blessing = 'shield';
      this.blessingTime = Math.max(this.blessingTime, 4);
      this.blessingMaxTime = Math.max(this.blessingMaxTime, 4);
      this.spawnPopup(this.px, this.py + 1.5, 'SERAPHIM AEGIS!', '#38BDF8', undefined, 1.05);
    }
    // Knock back & rattle nearby ground-level enemies
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.x - this.px, enemy.y - (this.py + 0.6));
      if (d <= (hasSeraphim ? 3.7 : 2.65)) {
        this.damageOrDefeatEnemy(enemy, 'dash', 1);
        reflectedAny = true;
      }
    }
    if (!reflectedAny) {
      this.spawnPopup(this.px, this.py + 1.25, 'PARRY GUARD', '#FDE047', undefined, 0.92);
    }
    this.emitHud(true);
  }

  public triggerSmartMobility(): void {
    if (this.phase !== 'playing') return;
    if (this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.triggerDash();
      return;
    }
    if (this.tetherCooldown <= 0 && this.tetherTimer <= 0 && this.findTetherTarget()) {
      this.triggerTether();
    }
  }

  public triggerSmartUltimate(): void {
    if (this.phase !== 'playing') return;
    if (this.fury >= this.getNovaCost()) {
      this.triggerNova();
      return;
    }
    if (this.chronoCooldown <= 0 && this.chronoTimer <= 0) {
      this.triggerChrono();
    }
  }

  private getTetherReach(): number {
    const tetherLvl = this.profile.upgrades.tether ?? 0;
    return 11.2 + tetherLvl * 1.6 + (this.smartAssist ? 1.2 : 0);
  }

  private getTetherMaxCooldown(): number {
    const tetherLvl = this.profile.upgrades.tether ?? 0;
    const chronoRelic = this.hasRelic('chrono_greaves') ? 0.65 : 1;
    return (
      3.2 *
      Math.max(0.45, 1 - tetherLvl * 0.1) *
      chronoRelic *
      this.getMasteryCooldownMult()
    );
  }

  private findTetherTarget(): {
    kind: 'enemy' | 'ledge';
    x: number;
    y: number;
    enemyId: number | null;
  } | null {
    const reach = this.getTetherReach();
    let bestEnemy: EnemyEntity | null = null;
    let bestEnemyScore = -Infinity;

    // 1. Priority enemy target (prefer targets slightly above or ahead)
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - this.px;
      const dy = enemy.y - (this.py + 0.6);
      const dist = Math.hypot(dx, dy);
      if (dist > reach || dist < 1.2) continue;
      if (dy < -2.2) continue;
      const priority =
        enemy.archetype === 'sovereign_boss'
          ? 7.0
          : enemy.archetype === 'warden'
            ? 5.2
            : 2.2;
      const dirBonus = Math.sign(dx) === this.facing || Math.abs(dx) < 1.5 ? 1.4 : 0;
      const upBonus = dy > 0 ? 1.2 : 0;
      const sc = priority + dirBonus + upBonus - dist * 0.32;
      if (sc > bestEnemyScore) {
        bestEnemyScore = sc;
        bestEnemy = enemy;
      }
    }
    if (bestEnemy) {
      return { kind: 'enemy', x: bestEnemy.x, y: bestEnemy.y, enemyId: bestEnemy.id };
    }

    // 2. Fallback: Best reachable non-spike platform ledge above hero
    let bestPlat: PlatformEntity | null = null;
    let bestPlatScore = -Infinity;
    for (const pl of this.platforms) {
      if (pl.kind === 'spike') continue;
      if (pl.kind === 'crumble' && pl.crumbleState === 'gone') continue;
      const dx = pl.x - this.px;
      const dy = pl.y - this.py;
      if (dy < 1.6 || dy > reach * 0.95) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) continue;
      const kindBonus = pl.kind === 'bounce' ? 2.4 : pl.kind === 'shrine' ? 3.2 : 0.8;
      const dirBonus = Math.sign(dx) === this.facing || Math.abs(dx) < 1.6 ? 1.1 : 0;
      const sc = dy * 0.65 + kindBonus + dirBonus - Math.abs(dx) * 0.35;
      if (sc > bestPlatScore) {
        bestPlatScore = sc;
        bestPlat = pl;
      }
    }
    if (bestPlat) {
      return { kind: 'ledge', x: bestPlat.x, y: bestPlat.y + 0.35, enemyId: null };
    }
    return null;
  }

  public triggerTether(): void {
    if (this.phase !== 'playing') return;
    if (this.tetherCooldown > 0 || this.tetherTimer > 0) return;

    const target = this.findTetherTarget();
    if (!target) return;

    this.sound.unlock();
    this.slamActive = false;
    this.dashTimer = 0;
    this.gliding = false;
    this.tetherTimer = 0.24;
    this.tetherCooldown = this.getTetherMaxCooldown();
    this.tetherKind = target.kind;
    this.tetherTargetX = target.x;
    this.tetherTargetY = target.y;
    this.tetherEnemyId = target.enemyId;
    this.tethersUsed += 1;
    this.advanceDirective('tethers', 1);
    this.invincible = Math.max(this.invincible, 0.38);

    if (target.x !== this.px) {
      this.facing = target.x >= this.px ? 1 : -1;
    }
    if (this.hasRelic('tether_overcharge')) {
      this.dashCooldown = 0;
    }

    this.targetFov = 57;
    this.addShake(0.28);
    this.sound.playTetherFire();
    this.spawnShockwave(target.x, target.y, 0x22d3ee, 2.5);
    this.burstParticles(target.x, target.y, 16, 0x22d3ee, 2.5, 9, -2);
    this.emitHud(true);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.input.jumpJustPressed = true;
  }

  public setJumpButtonHeld(pressed: boolean): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const prevJump = this.keyState.jump || this.touchState.jump || this.analogStick.jumpLatched;
    this.touchState.jump = pressed;
    this.syncInputFlags(prevJump);
  }

  public setAnalogStick(x: number, y: number): void {
    this.sound.unlock();
    const cx = clamp(x, -1, 1);
    const cy = clamp(y, -1, 1);
    this.analogStick.x = Math.abs(cx) < 0.12 ? 0 : cx;
    this.analogStick.y = Math.abs(cy) < 0.12 ? 0 : cy;

    // Pushing joystick high upward triggers a clean arcade jump edge
    if (cy > 0.74 && !this.analogStick.jumpLatched) {
      this.analogStick.jumpLatched = true;
      this.input.jumpJustPressed = true;
    } else if (cy < 0.45) {
      if (this.analogStick.jumpLatched) {
        this.input.jumpJustReleased = true;
      }
      this.analogStick.jumpLatched = false;
    }

    // Pulling joystick sharply downward while airborne triggers Meteor Slam
    if (cy < -0.78 && !this.onGround && !this.analogStick.slamLatched) {
      this.analogStick.slamLatched = true;
      this.triggerMeteorSlam();
    } else if (cy > -0.45) {
      this.analogStick.slamLatched = false;
    }

    this.input.analogX = this.analogStick.x;
    this.input.analogY = this.analogStick.y;
  }

  public triggerNova(): void {
    if (this.phase !== 'playing') return;
    const novaCost = this.getNovaCost();
    if (this.fury < novaCost) return;

    this.sound.unlock();
    this.director.recordAbilityUse('nova', this.time);
    this.fury = Math.max(0, this.fury - novaCost);
    this.novasUsed += 1;
    const amp = this.hasRelic('nova_amplifier');
    const hasSupernova = (this.profile.upgrades.crucible ?? 0) >= 5;
    const blastRadius = (amp ? 11.5 : 8.5) + (hasSupernova ? 1.5 : 0);

    const synergy = this.director.evaluateSynergy('nova', {
      currentTime: this.time,
      chronoActive: this.chronoTimer > 0,
      combo: this.combo,
      hitCount: 1,
    });
    const bossDmgMult = synergy ? synergy.bossDamageMultiplier : 1;
    if (synergy) {
      this.applySynergyRewards(synergy);
    }

    this.vy = amp ? 22.0 : 18.8;
    this.jumpsUsed = 0;
    this.invincible = Math.max(this.invincible, 0.75);
    this.scaleX = 0.72;
    this.scaleY = 1.38;
    this.targetFov = 57;
    this.triggerHitstop(0.055);
    this.addShake(0.65);
    this.sound.playNova();
    this.spawnShockwave(this.px, this.py + 0.7, 0xfde047, blastRadius * 0.75);
    this.spawnShockwave(this.px, this.py + 0.7, this.realm.trimEmissive, blastRadius * 0.55);
    this.burstParticles(this.px, this.py + 0.7, 36, 0xfde047, 6, 16);

    // Vaporize enemies & deal massive damage to Spire Wardens / Boss in blast radius
    const baseNovaDmg = 3 + (hasSupernova ? 1 : 0);
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (Math.hypot(enemy.x - this.px, enemy.y - this.py) <= blastRadius) {
        this.damageOrDefeatEnemy(enemy, 'nova', Math.round(baseNovaDmg * bossDmgMult));
      }
    }
    for (const proj of this.projectiles) {
      proj.life = 0;
      this.burstParticles(proj.x, proj.y, 6, 0xfb7185, 2, 6);
    }

    // Pull every visible ember immediately into the hero
    for (const item of this.items) {
      if (!item.taken && item.kind === 'ember' && Math.abs(item.y - this.py) < 11) {
        this.collectItem(item);
      }
    }

    this.emitHud(true);
  }

  public triggerChrono(): void {
    if (this.phase !== 'playing') return;
    if (this.chronoCooldown > 0 || this.chronoTimer > 0) return;

    this.sound.unlock();
    const chronoLvl = this.profile.upgrades.chrono ?? 0;
    this.chronoTimer = 2.6 + chronoLvl * 0.45;
    this.chronoCooldown = this.getChronoMaxCooldown();
    if (chronoLvl >= 5) {
      this.jumpsUsed = 0;
      this.spawnPopup(this.px, this.py + 1.4, 'TIMELESS FLOW!', '#60A5FA', 'AIR JUMPS RESET', 1.05);
    }
    this.sound.playChronoStart();
    this.spawnShockwave(this.px, this.py + 0.6, 0x38bdf8, 5.4);
    this.burstParticles(this.px, this.py + 0.6, 20, 0x38bdf8, 3, 10);
    this.emitHud(true);
  }

  public setTouchControl(control: 'left' | 'right' | 'jump', pressed: boolean): void {
    this.sound.unlock();
    const prevJump = this.touchState.jump || this.keyState.jump;
    this.touchState[control] = pressed;
    this.syncInputFlags(prevJump);
  }

  private hasRelic(id: RelicId): boolean {
    return this.activeRelics.includes(id);
  }

  private clearInputs(): void {
    this.keyState.left = false;
    this.keyState.right = false;
    this.keyState.jump = false;
    this.keyState.down = false;
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.analogStick.x = 0;
    this.analogStick.y = 0;
    this.analogStick.jumpLatched = false;
    this.analogStick.slamLatched = false;
    this.input.left = false;
    this.input.right = false;
    this.input.analogX = 0;
    this.input.analogY = 0;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.jumpJustReleased = false;
  }

  private syncInputFlags(prevJumpHeld: boolean): void {
    this.input.left = this.keyState.left || this.touchState.left;
    this.input.right = this.keyState.right || this.touchState.right;
    const nextJump = this.keyState.jump || this.touchState.jump || this.analogStick.jumpLatched;
    if (nextJump && !prevJumpHeld) this.input.jumpJustPressed = true;
    if (!nextJump && prevJumpHeld) this.input.jumpJustReleased = true;
    this.input.jumpHeld = nextJump;
  }

  private handleCanvasContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    if (this.phase !== 'playing' && this.phase !== 'title') return;
    this.pointerOrbitActive = true;
    this.pointerButton = e.button;
    this.pointerDownClientX = e.clientX;
    this.pointerDownClientY = e.clientY;
    this.pointerLastX = e.clientX;
    this.pointerLastY = e.clientY;
  };

  private handleCanvasPointerMove = (e: PointerEvent): void => {
    if (!this.pointerOrbitActive) return;
    const dx = e.clientX - this.pointerLastX;
    const dy = e.clientY - this.pointerLastY;
    this.pointerLastX = e.clientX;
    this.pointerLastY = e.clientY;
    this.orbitTargetAzimuth -= dx * 0.0075;
    this.orbitTargetPitch = clamp(this.orbitTargetPitch + dy * 0.0045, -0.36, 0.48);
    if (this.cameraPreset === 'auto') {
      this.manualOrbitCooldown = 3.4;
      this.autoViewFocus = 'Manual';
    }
  };

  private handleCanvasPointerUp = (e: PointerEvent): void => {
    if (
      this.pointerOrbitActive &&
      this.pointerButton === 2 &&
      this.phase === 'playing' &&
      Math.hypot(e.clientX - this.pointerDownClientX, e.clientY - this.pointerDownClientY) < 12
    ) {
      this.triggerTether();
    }
    this.pointerOrbitActive = false;
  };

  private handleCanvasWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' && this.phase !== 'title') return;
    e.preventDefault();
    this.orbitTargetZoom = clamp(this.orbitTargetZoom + Math.sign(e.deltaY) * 0.07, 0.72, 1.45);
    if (this.cameraPreset === 'auto') {
      this.manualOrbitCooldown = 3.0;
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastTimestamp = performance.now();
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
  };

  private handleBlur = (): void => {
    this.clearInputs();
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud(true);
    }
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
      if (this.phase === 'playing') {
        this.phase = 'paused';
        this.emitHud(true);
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();

    if (
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === ' '
    ) {
      e.preventDefault();
    }

    if (key === 'escape' || key === 'p') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (key === 'm') {
      this.sound.toggleMute();
      return;
    }

    if (key === 'v' && (this.phase === 'playing' || this.phase === 'title')) {
      this.cycleCameraPreset();
      return;
    }

    if (this.phase === 'playing' || this.phase === 'title') {
      if (key === '[' || key === 'z') {
        this.adjustOrbit(-Math.PI / 8);
        return;
      }
      if (key === ']' || key === 'x') {
        this.adjustOrbit(Math.PI / 8);
        return;
      }
      if (key === '0') {
        this.resetOrbit();
        return;
      }
    }

    // Relic draft quick-select with 1, 2, 3
    if (this.phase === 'relic_draft' && !e.repeat) {
      if (key === '1' && this.draftChoices[0]) this.selectRelic(this.draftChoices[0].id);
      if (key === '2' && this.draftChoices[1]) this.selectRelic(this.draftChoices[1].id);
      if (key === '3' && this.draftChoices[2]) this.selectRelic(this.draftChoices[2].id);
      return;
    }

    if (
      (key === 'enter' || key === ' ') &&
      (this.phase === 'victory' || this.phase === 'defeat')
    ) {
      if (!e.repeat) {
        this.startNewRun(this.mode, this.trial, this.startZone, this.heroClass);
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.sound.unlock();
    if (!e.repeat) {
      if (key === 'g' || key === 'tab') {
        e.preventDefault();
        this.triggerTether();
        return;
      }
      if (key === 'shift' || key === 'e' || key === 'k') {
        this.triggerDash();
        return;
      }
      if (key === 'q' || key === 'f' || key === 'l') {
        this.triggerNova();
        return;
      }
      if (key === 'c' || key === 'r') {
        this.triggerChrono();
        return;
      }
      if (key === 's' || key === 'arrowdown') {
        this.triggerParryOrSlam();
      }
    }

    const prevJump = this.keyState.jump || this.touchState.jump || this.analogStick.jumpLatched;
    if (key === 'arrowleft' || key === 'a') this.keyState.left = true;
    if (key === 'arrowright' || key === 'd') this.keyState.right = true;
    if (key === 'arrowup' || key === 'w' || key === ' ') this.keyState.jump = true;
    if (key === 'arrowdown' || key === 's') this.keyState.down = true;
    this.syncInputFlags(prevJump);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();
    const prevJump = this.keyState.jump || this.touchState.jump || this.analogStick.jumpLatched;
    if (key === 'arrowleft' || key === 'a') this.keyState.left = false;
    if (key === 'arrowright' || key === 'd') this.keyState.right = false;
    if (key === 'arrowup' || key === 'w' || key === ' ') this.keyState.jump = false;
    if (key === 'arrowdown' || key === 's') this.keyState.down = false;
    this.syncInputFlags(prevJump);
  };

  private clearDynamicEntities(): void {
    for (const pl of this.platforms) {
      this.worldGroup.remove(pl.mesh);
      if (pl.trackLine) this.worldGroup.remove(pl.trackLine);
    }
    for (const it of this.items) this.worldGroup.remove(it.mesh);
    for (const en of this.enemies) {
      this.worldGroup.remove(en.mesh);
      if (en.laserBeam) this.worldGroup.remove(en.laserBeam);
    }
    for (const pr of this.projectiles) this.worldGroup.remove(pr.mesh);

    this.platforms = [];
    this.items = [];
    this.enemies = [];
    this.projectiles = [];
  }

  private resetWorld(): void {
    this.clearDynamicEntities();
    for (const p of this.particles) p.active = false;
    for (const sw of this.shockwaves) {
      sw.active = false;
      sw.mesh.visible = false;
    }

    const classDef = this.getHeroClassDef();
    const baseStartY = (this.startFloor - 1) * FLOOR_STEP_UNITS;

    this.nextId = 1;
    this.px = 0;
    this.py = baseStartY + 0.25;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
    this.wallSliding = false;
    this.slamActive = false;
    this.slamCooldown = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.hitFlash = 0;
    this.invincible = 0;
    this.standingPlatId = null;

    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.chronoTimer = 0;
    this.chronoCooldown = 0;
    this.tetherTimer = 0;
    this.tetherCooldown = 0;
    this.tetherAgilityTimer = 0;
    this.airBrakeSparkCooldown = 0;
    this.tetherKind = 'none';
    this.tetherEnemyId = null;
    this.tetherPreviewKind = 'none';
    this.tethersUsed = 0;
    this.gliding = false;
    this.glideLiftTimer = 0;
    this.parryTimer = 0;
    this.parryCooldown = 0;
    this.tetherBeamMesh.visible = false;
    this.tetherReticleGroup.visible = false;
    this.parryDomeMesh.visible = false;
    const trialFuryBonus = this.trial === 'solar_blitz' ? 40 : 0;
    this.fury = Math.min(
      100,
      (this.profile.upgrades.crucible ?? 0) * 15 + trialFuryBonus + classDef.startingFury
    );
    this.aegisAutoTimer = 0;
    this.goldenTitheCount = 0;
    this.activeDirective = null;
    this.directivesCompleted = 0;
    this.directiveCooldown = 2.5;
    this.directiveBaseFloor = this.startFloor;

    this.director.reset();
    this.cameraY = baseStartY + 4.2;
    this.cameraX = 0;
    this.climbed = baseStartY;
    this.floor = this.startFloor;
    this.currentZoneIndex = getZoneForFloor(this.startFloor).zone;
    this.finalBossSpawned = false;
    this.threatLevel = this.trial === 'standard' ? 1 : 2;
    const baseHearts = this.trial === 'iron_sovereign' ? 2 : 3;
    this.maxHearts =
      baseHearts +
      (this.profile.upgrades.vitality ?? 0) +
      classDef.extraMaxHearts +
      (this.startZone >= 2 ? 1 : 0);
    this.hearts = this.maxHearts;
    this.embers = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxComboReached = 0;
    this.enemiesCrushed = 0;
    this.wardensSlain = 0;
    this.slamsLanded = 0;
    this.airChain = 0;
    this.grazeCount = 0;
    this.parriesLanded = 0;
    this.lockedEnemyId = null;
    this.manualOrbitCooldown = 0;
    this.autoViewFocus = 'Route';
    this.eightyEighthClaimed = false;
    this.dashBoostMult = 1.0;
    this.novasUsed = 0;
    this.vampiricCounter = 0;
    const hasGrandmasterAegis = this.getForgeMasteryLevel() >= 50;
    const startWithShield = this.heroClass === 'vanguard' || hasGrandmasterAegis;
    const startShieldDur = hasGrandmasterAegis ? 12 : 10;
    this.blessing = startWithShield ? 'shield' : null;
    this.blessingTime = startWithShield ? startShieldDur : 0;
    this.blessingMaxTime = startWithShield ? startShieldDur : 8;
    this.activeRelics = [];
    this.draftChoices = [];
    this.pendingEndlessContinue = false;
    this.causeOfDefeat = '';
    this.runBankedEmbers = 0;
    this.newlyCompletedContracts = [];
    this.newlyCompletedDailyQuests = [];
    this.runXpEarned = 0;
    this.runRankedUpTo = null;
    this.isNewRecordFloor = false;
    this.recordFloorTarget =
      this.profile.totalRuns > 0 && this.profile.highestFloor >= 2 && this.profile.highestFloor > this.startFloor
        ? this.profile.highestFloor
        : 0;
    this.recordFloorBroken = false;
    if (this.recordFloorTarget >= 2) {
      this.recordBeaconGroup.position.set(0, (this.recordFloorTarget - 1) * FLOOR_STEP_UNITS + 0.5, 0);
      this.recordBeaconGroup.visible = true;
    } else {
      this.recordBeaconGroup.visible = false;
    }
    this.runGrade = null;
    this.isNewBestScore = false;
    this.lastAnnouncedStyleRank = 'D';
    this.activePopups = [];
    this.elapsedSeconds = 0;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.targetFov = 48;

    this.activeEvent = 'none';
    this.eventTimer = 0;
    this.nextEventCooldown = 16;
    this.banner = null;
    this.bannerTimer = 0;

    // Ground base sanctuary platform (or Zone Waystone Sanctuary ledge)
    const groundMesh = createPlatformMesh('normal', SHAFT_HALF_W * 2, this.palette);
    groundMesh.position.set(0, baseStartY, 0);
    this.worldGroup.add(groundMesh);
    this.platforms.push({
      id: this.nextId++,
      x: 0,
      y: baseStartY,
      w: SHAFT_HALF_W * 2,
      kind: 'normal',
      baseX: 0,
      range: 0,
      speed: 0,
      phase: 0,
      prevX: 0,
      crumbleState: 'solid',
      crumbleTimer: 0,
      shrineUsed: false,
      mesh: groundMesh,
    });

    this.highestPlatY = baseStartY;
    this.lastGenX = 0;
    this.lastSafeX = 0;
    this.lastSafeY = baseStartY;

    this.generateUpTo(baseStartY + 42);
    this.syncHeroVisuals(0.016);
  }

  private getFloorForY(y: number): number {
    const f = 1 + Math.floor(Math.max(0, y) / FLOOR_STEP_UNITS);
    return this.mode === 'campaign' ? Math.min(f, TARGET_FLOOR) : f;
  }

  private generateUpTo(targetY: number): void {
    const fortuneBonus = (this.profile.upgrades.fortune ?? 0) * 0.04;

    while (this.highestPlatY < targetY) {
      const f = this.getFloorForY(this.highestPlatY);
      const stepY = this.genRange(2.15 + Math.min(f - 1, 5) * 0.08, 2.72 + Math.min(f - 1, 5) * 0.1);
      const prevPlatY = this.highestPlatY;
      const prevPlatX = this.lastGenX;
      const y = this.highestPlatY + stepY;

      const w = clamp(this.genRange(3.0, 3.8) - Math.min(f - 1, 5) * 0.16, 2.15, 3.8);
      const maxDx = 4.6;
      let x = clamp(
        this.lastGenX + this.genRange(-maxDx, maxDx),
        -PLAY_LIMIT_X + w / 2,
        PLAY_LIMIT_X - w / 2
      );
      if (Math.abs(x - this.lastGenX) < 1.6) {
        x =
          this.lastGenX > 0
            ? this.genRange(-PLAY_LIMIT_X + w / 2, -0.8)
            : this.genRange(0.8, PLAY_LIMIT_X - w / 2);
      }

      // Decide safe platform archetype
      let kind: PlatformKind = 'normal';
      const roll = this.genRand();
      if (f >= 2 && roll < 0.055 + fortuneBonus * 0.5 && Math.abs(y % FLOOR_STEP_UNITS) > 6) {
        kind = 'shrine';
      } else if (roll < 0.14 + fortuneBonus) {
        kind = 'bounce';
      } else if (f >= 3 && roll < 0.28 + Math.min(f - 3, 4) * 0.04) {
        kind = 'crumble';
      } else if (f >= 2 && roll < 0.48 + Math.min(f - 2, 4) * 0.04) {
        kind = 'moving';
      }

      const range = kind === 'moving' ? this.genRange(1.1, 2.1) : 0;
      const baseX = clamp(x, -PLAY_LIMIT_X + w / 2 + range, PLAY_LIMIT_X - w / 2 - range);
      const mesh = createPlatformMesh(kind, w, this.palette);
      mesh.position.set(baseX, y, 0);
      this.worldGroup.add(mesh);

      let trackLine: THREE.Line | undefined;
      if (kind === 'moving') {
        const pts = [
          new THREE.Vector3(baseX - range, y - 0.25, -0.45),
          new THREE.Vector3(baseX + range, y - 0.25, -0.45),
        ];
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.4,
        });
        trackLine = new THREE.Line(lineGeo, lineMat);
        this.worldGroup.add(trackLine);
      }

      const plat: PlatformEntity = {
        id: this.nextId++,
        x: baseX,
        y,
        w,
        kind,
        baseX,
        range,
        speed: this.genRange(1.15, 1.95) + Math.min(f - 1, 6) * 0.08,
        phase: this.genRange(0, Math.PI * 2),
        prevX: baseX,
        crumbleState: 'solid',
        crumbleTimer: 0,
        shrineUsed: false,
        mesh,
        trackLine,
      };
      this.platforms.push(plat);
      this.spawnItemsForPlatform(plat, f);

      // Parabolic Ember Jump-Arcs guiding optimal flight lines between ledges
      if (Math.abs(baseX - prevPlatX) >= 2.0 && stepY >= 2.15 && this.genRand() < 0.34) {
        for (let k = 1; k <= 3; k++) {
          const t = k / 4;
          const arcX = prevPlatX + (baseX - prevPlatX) * t;
          const arcY = prevPlatY + (y - prevPlatY) * t + Math.sin(t * Math.PI) * 1.45 + 0.65;
          const arcMesh = createEmberMesh(this.palette);
          arcMesh.position.set(arcX, arcY, 0);
          this.worldGroup.add(arcMesh);
          this.items.push({
            id: this.nextId++,
            x: arcX,
            y: arcY,
            kind: 'ember',
            taken: false,
            seed: this.genRange(0, Math.PI * 2),
            mesh: arcMesh,
          });
        }
      }

      // Optional secondary platform (Treasure Vault ledge or Curse Spike hazard)
      const leftSpace = baseX - w / 2 - -PLAY_LIMIT_X;
      const rightSpace = PLAY_LIMIT_X - (baseX + w / 2);
      if (this.genRand() < 0.28 + Math.min(f, 5) * 0.04) {
        const sw = this.genRange(1.9, 2.5);
        let sx: number | null = null;
        if (leftSpace > sw + 0.9 && (leftSpace >= rightSpace || this.genRand() < 0.5)) {
          sx = this.genRange(-PLAY_LIMIT_X + sw / 2, baseX - w / 2 - sw / 2 - 0.7);
        } else if (rightSpace > sw + 0.9) {
          sx = this.genRange(baseX + w / 2 + sw / 2 + 0.7, PLAY_LIMIT_X - sw / 2);
        }
        if (sx !== null) {
          const isSpike = this.genRand() < 0.52 + Math.min(f, 5) * 0.05;
          const sideKind: PlatformKind = isSpike ? 'spike' : 'normal';
          const sy = y + this.genRange(-0.4, 0.4);
          const sMesh = createPlatformMesh(sideKind, sw, this.palette);
          sMesh.position.set(sx, sy, 0);
          this.worldGroup.add(sMesh);
          const sidePlat: PlatformEntity = {
            id: this.nextId++,
            x: sx,
            y: sy,
            w: sw,
            kind: sideKind,
            baseX: sx,
            range: 0,
            speed: 0,
            phase: 0,
            prevX: sx,
            crumbleState: 'solid',
            crumbleTimer: 0,
            shrineUsed: false,
            mesh: sMesh,
          };
          this.platforms.push(sidePlat);
          if (!isSpike) this.spawnItemsForPlatform(sidePlat, f);
        }
      }

      // Spawn intelligent 3D enemies based on Floor depth
      if (f >= 2 && kind === 'normal' && this.genRand() < 0.16 + Math.min(f, 6) * 0.03) {
        const rollE = this.genRand();
        let archetype: 'wisp' | 'sentinel' | 'stalker' = 'wisp';
        if (f >= 4 && rollE < 0.3) archetype = 'stalker';
        else if (f >= 3 && rollE < 0.62) archetype = 'sentinel';

        const eRange = archetype === 'sentinel' ? this.genRange(0.4, 0.8) : this.genRange(1.6, 2.8);
        const eBaseX = clamp(baseX, -PLAY_LIMIT_X + 0.9 + eRange, PLAY_LIMIT_X - 0.9 - eRange);
        const eY = y + 1.45;
        const eMesh = createEnemyMesh(archetype, this.palette);
        eMesh.position.set(eBaseX, eY, 0);
        this.worldGroup.add(eMesh);

        let laserBeam: THREE.Mesh | undefined;
        if (archetype === 'sentinel') {
          const beamGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
          beamGeo.rotateZ(Math.PI / 2);
          const beamMat = new THREE.MeshBasicMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: 0.55,
          });
          laserBeam = new THREE.Mesh(beamGeo, beamMat);
          laserBeam.visible = false;
          this.worldGroup.add(laserBeam);
        }

        const hp = archetype === 'sentinel' && f >= 34 ? 2 : 1;
        this.enemies.push({
          id: this.nextId++,
          archetype,
          x: eBaseX,
          y: eY,
          baseX: eBaseX,
          baseY: eY,
          range: eRange,
          speed: this.genRange(1.3, 2.1) + Math.min(f / 10, 8) * 0.15,
          phase: this.genRange(0, Math.PI * 2),
          radius: 0.56,
          hp,
          maxHp: hp,
          bossPhase: 1,
          maxBossPhases: 1,
          stance: 'hunter',
          stanceTimer: 6,
          hitsSinceAdapt: 0,
          hitCooldown: 0,
          alive: true,
          fireCooldown: Math.max(1.2, this.genRange(1.6, 2.7) - Math.min(f / 12, 6) * 0.1),
          telegraphTimer: 0,
          laserBeam,
          mesh: eMesh,
        });
      }

      this.lastGenX = baseX;
      this.highestPlatY = y;
    }
  }

  private spawnItemsForPlatform(plat: PlatformEntity, floorNum: number): void {
    if (plat.kind === 'spike') return;
    const fortuneBonus = (this.profile.upgrades.fortune ?? 0) * 0.035;
    const count =
      floorNum >= 5 ? 3 : this.genRand() < 0.55 ? 2 : this.genRand() < 0.55 ? 3 : 1;
    const spacing = Math.min(0.85, (plat.w - 0.6) / Math.max(1, count));
    const startX = plat.x - ((count - 1) * spacing) / 2;

    for (let i = 0; i < count; i++) {
      const mesh = createEmberMesh(this.palette);
      const ix = startX + i * spacing;
      const iy = plat.y + 0.95 + (i % 2 === 1 ? 0.35 : 0);
      mesh.position.set(ix, iy, 0);
      this.worldGroup.add(mesh);
      this.items.push({
        id: this.nextId++,
        x: ix,
        y: iy,
        kind: 'ember',
        taken: false,
        seed: this.genRange(0, Math.PI * 2),
        mesh,
      });
    }

    if (this.genRand() < 0.11 + fortuneBonus + (floorNum >= 4 ? 0.04 : 0)) {
      const kinds: BlessingKind[] = ['shield', 'double', 'surge'];
      const picked = kinds[Math.floor(this.genRand() * kinds.length)];
      const mesh = createBlessingMesh(picked, this.palette);
      const iy = plat.y + 2.1;
      mesh.position.set(plat.x, iy, 0);
      this.worldGroup.add(mesh);
      this.items.push({
        id: this.nextId++,
        x: plat.x,
        y: iy,
        kind: 'blessing',
        blessingKind: picked,
        taken: false,
        seed: this.genRange(0, Math.PI * 2),
        mesh,
      });
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size = 1,
    life = 0.5,
    gravity = -8
  ): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = life;
        p.maxLife = life;
        p.size = size;
        p.gravity = gravity;
        _color.setHex(colorHex);
        p.r = _color.r;
        p.g = _color.g;
        p.b = _color.b;
        return;
      }
    }
  }

  private burstParticles(
    x: number,
    y: number,
    count: number,
    colorHex: number,
    speedMin = 2,
    speedMax = 8,
    gravity = -12
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = rand(0, Math.PI * 2);
      const phi = rand(-0.6, 0.9);
      const spd = rand(speedMin, speedMax);
      this.spawnParticle(
        x,
        y,
        rand(-0.3, 0.3),
        Math.cos(theta) * spd,
        Math.sin(theta) * spd + rand(1, 3.5),
        Math.sin(phi) * spd * 0.5,
        colorHex,
        rand(0.65, 1.6),
        rand(0.3, 0.65),
        gravity
      );
    }
  }

  private spawnShockwave(x: number, y: number, colorHex: number, maxScale = 4): void {
    for (const sw of this.shockwaves) {
      if (!sw.active) {
        sw.active = true;
        sw.life = 0.38;
        sw.maxLife = 0.38;
        sw.maxScale = maxScale;
        sw.mat.color.setHex(colorHex);
        sw.mat.opacity = 0.9;
        sw.mesh.position.set(x, y, 0.25);
        sw.mesh.scale.set(0.3, 0.3, 0.3);
        sw.mesh.visible = true;
        return;
      }
    }
  }

  private addShake(amount: number): void {
    const scaled = this.reducedShake ? amount * 0.25 : amount;
    this.shakeMag = Math.max(this.shakeMag, scaled);
  }

  private triggerHitstop(duration: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
  }

  private showBanner(title: string, subtitle: string, accentHex: string): void {
    this.banner = {
      id: this.bannerCounter++,
      title,
      subtitle,
      accentHex,
    };
    this.bannerTimer = 2.8;
  }

  // ==================== LOOP & SOFTWARE WEBGL PACING ====================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.destroyed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.time += dt;
    this.pollGamepad(dt);

    if (!this.contextLost) {
      if (this.phase === 'title') {
        this.updateTitleScene(dt);
      } else if (this.phase === 'playing') {
        this.updatePlaying(dt);
      } else {
        this.updateParticles(dt * 0.4);
        this.updateShockwaves(dt * 0.4);
        this.animateVisualProps(dt * 0.3);
      }

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
    }

    this.scheduleNextFrame();
  };

  private pollGamepad(dt: number): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let gp: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i]!.connected) {
          gp = pads[i];
          break;
        }
      }
    } catch {
      return;
    }

    const wasConnected = this.gamepadConnected;
    this.gamepadConnected = gp !== null;
    if (!gp) {
      if (wasConnected) {
        this.gpAxisX = 0;
        this.gpJumpHeld = false;
        this.gpPrevButtons = [];
      }
      return;
    }

    const pressed = (idx: number) => Boolean(gp!.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.gpPrevButtons[idx];

    // Start / Menu button toggles Pause
    if (justPressed(9) && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
    }

    if (this.phase === 'playing') {
      // Left Stick X + D-Pad Left/Right (uses calibrated Control Studio deadzone)
      const rawLx = gp.axes[0] ?? 0;
      const dpadX = (pressed(15) ? 1 : 0) - (pressed(14) ? 1 : 0);
      this.gpAxisX = dpadX !== 0 ? dpadX : Math.abs(rawLx) > this.stickDeadzone ? rawLx : 0;

      // Right Stick -> Smooth 360° Camera Orbit
      const rx = gp.axes[2] ?? 0;
      const ry = gp.axes[3] ?? 0;
      if (Math.hypot(rx, ry) > 0.18) {
        this.adjustOrbit(-rx * 2.4 * dt, ry * 1.15 * dt);
      }

      // Jump / Hold to Solar Glide (A / Cross)
      const nextGpJump = pressed(0);
      if (nextGpJump && !this.gpJumpHeld) {
        this.input.jumpJustPressed = true;
      } else if (!nextGpJump && this.gpJumpHeld) {
        this.input.jumpJustReleased = true;
      }
      this.gpJumpHeld = nextGpJump;
      this.input.jumpHeld =
        this.keyState.jump ||
        this.touchState.jump ||
        this.analogStick.jumpLatched ||
        this.gpJumpHeld;

      // B / Circle -> Context Slam / Grounded Parry
      if (justPressed(1)) this.triggerParryOrSlam();
      // X / Square or RB -> Solar Dash
      if (justPressed(2) || justPressed(5)) this.triggerDash();
      // Y / Triangle -> Ember Nova
      if (justPressed(3)) this.triggerNova();
      // LB or LT -> Kinetic Tether Grapple
      if (justPressed(4) || justPressed(6)) this.triggerTether();
      // RT -> Chrono Slow
      if (justPressed(7)) this.triggerChrono();
    }

    this.gpPrevButtons = gp.buttons.map((b) => b.pressed);
  }

  private updateTitleScene(dt: number): void {
    // Cinematic slow pan & 360° user-draggable orbit around the living 3D obsidian spire!
    const flyY = 6 + Math.sin(this.time * 0.22) * 3.5;
    this.cameraY = THREE.MathUtils.damp(this.cameraY, flyY, 2.5, dt);

    if (!this.pointerOrbitActive) {
      this.orbitTargetAzimuth += dt * 0.18;
    }
    this.orbitAzimuth = THREE.MathUtils.damp(this.orbitAzimuth, this.orbitTargetAzimuth, 6, dt);
    this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.orbitTargetPitch, 6, dt);
    this.orbitZoom = THREE.MathUtils.damp(this.orbitZoom, this.orbitTargetZoom, 6, dt);

    const radius = 17.5 * this.orbitZoom;
    const camX = Math.sin(this.orbitAzimuth) * radius + 2.1;
    const camZ = Math.cos(this.orbitAzimuth) * radius;
    const camY = this.cameraY + 1.8 + this.orbitPitch * 8.5;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(-1.2, this.cameraY + 0.6, 0);

    // Floating hero preview standing proudly on the illuminated tower
    this.px = 1.6;
    this.py = flyY - 1.4 + Math.sin(this.time * 2.2) * 0.35;
    this.heroRig.crownGroup.visible = this.profile.victories > 0;
    this.abyssPlane.position.y = this.cameraY - 11;
    this.syncHeroVisuals(dt);
    this.recycleTowerSegments();
    this.animateVisualProps(dt);

    // Emit rising 3D realm sparks across the tower
    this.ambientTimer += dt;
    if (this.ambientTimer >= 0.06) {
      this.ambientTimer = 0;
      this.spawnParticle(
        rand(-8, 8),
        this.cameraY - 8,
        rand(-3.5, 2.5),
        rand(-0.5, 0.5),
        rand(2.4, 5.2),
        rand(-0.4, 0.4),
        Math.random() < 0.55 ? this.realm.particleColorA : this.realm.particleColorB,
        rand(0.7, 1.5),
        rand(2.2, 3.8),
        0.5
      );
    }

    this.updateParticles(dt);
    this.updateShockwaves(dt);
  }

  private updatePlaying(dt: number): void {
    this.elapsedSeconds += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    if (this.activePopups.length > 0) {
      for (let i = this.activePopups.length - 1; i >= 0; i--) {
        this.activePopups[i].ttl -= dt;
        if (this.activePopups[i].ttl <= 0) {
          this.activePopups.splice(i, 1);
        }
      }
    }

    // Hitstop freeze frame
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.35);
      this.updateShockwaves(dt * 0.5);
      this.updateCamera(dt);
      return;
    }

    // Chrono Slow time dilation
    const worldScale = this.chronoTimer > 0 ? 0.36 : 1.0;
    const playerScale = this.chronoTimer > 0 ? 0.86 : 1.0;
    const wDt = dt * worldScale;
    const pDt = dt * playerScale;

    if (this.chronoTimer > 0) {
      this.chronoTimer = Math.max(0, this.chronoTimer - dt);
    }
    if (this.chronoCooldown > 0) this.chronoCooldown = Math.max(0, this.chronoCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.slamCooldown > 0) this.slamCooldown = Math.max(0, this.slamCooldown - dt);
    if (this.tetherCooldown > 0) this.tetherCooldown = Math.max(0, this.tetherCooldown - dt);
    if (this.parryCooldown > 0) this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    if (this.parryTimer > 0) this.parryTimer = Math.max(0, this.parryTimer - dt);

    // Dynamic escalating Threat Level (1..12) across 88 floors + SpireDirector Flow Pacing
    const trialThreatBoost =
      this.trial === 'iron_sovereign' ? 1.5 : this.trial === 'solar_blitz' ? 1.0 : 0;
    const zoneDef = getZoneForFloor(this.floor);
    const feverNow = this.isFeverActive();
    this.director.update(dt, this.climbed, this.combo, feverNow);
    this.threatLevel = Math.min(
      12,
      Math.max(1, Math.floor(1 + trialThreatBoost + (zoneDef.zone - 1) * 1.2 + this.elapsedSeconds / 55))
    );

    // Live Spire Directives micro-loop
    if (!this.activeDirective) {
      this.directiveCooldown -= dt;
      if (this.directiveCooldown <= 0) {
        this.issueNextDirective();
      }
    }

    // Step adaptive procedural Spire music
    const hasLiveWarden = this.enemies.some(
      (e) => e.alive && (e.archetype === 'warden' || e.archetype === 'sovereign_boss')
    );
    this.sound.stepAdaptiveMusic(
      dt,
      this.threatLevel,
      hasLiveWarden,
      this.chronoTimer > 0,
      feverNow
    );

    // Aegis Capacitor relic auto-shield
    if (this.hasRelic('aegis_capacitor') && this.blessing !== 'shield') {
      this.aegisAutoTimer += dt;
      if (this.aegisAutoTimer >= 22) {
        this.aegisAutoTimer = 0;
        this.grantBlessing('shield');
      }
    }

    // Dynamic Tower Event Director
    this.updateTowerEvents(dt);

    // Combo decay (Eternal Fever Lv 5 Capstone slows decay by 30%)
    if (this.comboTimer > 0) {
      const decayMult = (this.profile.upgrades.combo ?? 0) >= 5 ? 0.7 : 1.0;
      this.comboTimer -= dt * decayMult;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.invincible > 0) this.invincible = Math.max(0, this.invincible - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.blessingTime > 0) {
      this.blessingTime -= dt;
      if (this.blessingTime <= 0) {
        this.blessing = null;
        this.blessingTime = 0;
      }
    }

    // 1. Update platforms (moving & crumble — faster with escalating Threat Level)
    const threatSpeedMult = 1 + (this.threatLevel - 1) * 0.055;
    for (const pl of this.platforms) {
      pl.prevX = pl.x;
      if (pl.kind === 'moving') {
        pl.x = pl.baseX + Math.sin(this.time * pl.speed * threatSpeedMult + pl.phase) * pl.range;
        pl.mesh.position.x = pl.x;
      } else if (pl.kind === 'crumble') {
        if (pl.crumbleState === 'shaking') {
          pl.crumbleTimer -= wDt;
          pl.mesh.position.x = pl.x + rand(-0.08, 0.08);
          if (pl.crumbleTimer <= 0) {
            pl.crumbleState = 'gone';
            pl.crumbleTimer = 3.0;
            pl.mesh.visible = false;
            this.sound.playCrumble();
            this.burstParticles(pl.x, pl.y, 12, 0x8c6239, 1.5, 5.5, -18);
          }
        } else if (pl.crumbleState === 'gone') {
          pl.crumbleTimer -= wDt;
          if (pl.crumbleTimer <= 0) {
            pl.crumbleState = 'solid';
            pl.mesh.visible = true;
            pl.mesh.position.x = pl.x;
          }
        }
      }
    }

    // Carry player on moving platform
    if (this.onGround && this.standingPlatId !== null) {
      const stand = this.platforms.find((pl) => pl.id === this.standingPlatId);
      if (stand && stand.kind === 'moving') {
        this.px += stand.x - stand.prevX;
      }
    }

    // 2. Player movement, Kinetic Tether, 360° Solar Dash, Double Jump, Solar Glide, Wall-Slide & Meteor Slam
    const prevY = this.py;
    const prevVy = this.vy;
    this.wallSliding = false;
    const wasGliding = this.gliding;
    this.gliding = false;

    if (this.tetherTimer > 0) {
      // High-speed Kinetic Tether zip-pull to enemy or upper ledge
      this.tetherTimer -= dt;
      if (this.tetherKind === 'enemy' && this.tetherEnemyId !== null) {
        const tgt = this.enemies.find((e) => e.id === this.tetherEnemyId && e.alive);
        if (tgt) {
          this.tetherTargetX = tgt.x;
          this.tetherTargetY = tgt.y;
        }
      }
      const dx = this.tetherTargetX - this.px;
      const dy = this.tetherTargetY - (this.py + 0.55);
      const dist = Math.hypot(dx, dy);
      const pullSpeed = 29.0;
      if (dist > 0.35) {
        this.vx = (dx / dist) * pullSpeed;
        this.vy = (dy / dist) * pullSpeed;
        this.px = clamp(this.px + this.vx * dt, -PLAY_LIMIT_X, PLAY_LIMIT_X);
        this.py += this.vy * dt;
      }
      this.onGround = false;
      this.spawnParticle(
        this.px,
        this.py + 0.6,
        0,
        -this.vx * 0.14,
        -this.vy * 0.14,
        0,
        0x22d3ee,
        1.3,
        0.24,
        -2
      );
      if (dist <= 1.05 || this.tetherTimer <= 0) {
        this.tetherTimer = 0;
        this.jumpsUsed = 0;
        this.targetFov = 48;
        if (this.tetherKind === 'enemy') {
          const tgt = this.enemies.find((e) => e.id === this.tetherEnemyId && e.alive);
          if (tgt) {
            const hasApexReel = (this.profile.upgrades.tether ?? 0) >= 5;
            this.damageOrDefeatEnemy(tgt, 'dash', hasApexReel ? 3 : 2);
            if (hasApexReel) {
              this.addFury(20);
            }
            this.rewardStyle(65, tgt.x, tgt.y + 0.9);
            this.spawnPopup(
              tgt.x,
              tgt.y + 0.9,
              hasApexReel ? 'APEX REEL!' : 'TETHER STRIKE!',
              '#22D3EE',
              hasApexReel ? '+20% FURY · AIR RESET' : '+AIR RESET',
              1.12
            );
            this.spawnShockwave(tgt.x, tgt.y, 0x22d3ee, 3.4);
            this.burstParticles(tgt.x, tgt.y, 20, 0x22d3ee, 3, 11, -4);
            if (this.hasRelic('tether_overcharge')) {
              for (const other of this.enemies) {
                if (!other.alive || other.id === tgt.id) continue;
                if (Math.hypot(other.x - tgt.x, other.y - tgt.y) <= 4.6) {
                  this.damageOrDefeatEnemy(other, 'dash', 1);
                  this.spawnShockwave(other.x, other.y, 0x38bdf8, 2.2);
                }
              }
            }
          }
          this.vy = 15.8;
          this.vx *= 0.35;
        } else {
          this.py = Math.max(this.py, this.tetherTargetY - 0.15);
          this.vy = 11.4;
          this.vx *= 0.32;
          this.rewardStyle(32, this.px, this.py + 0.9);
          this.spawnPopup(this.px, this.py + 1.0, 'TETHER VAULT!', '#22D3EE', undefined, 1.0);
          this.sound.playLedgeVault();
        }
        const tetherLvl = this.profile.upgrades.tether ?? 0;
        this.tetherAgilityTimer = 0.75 + tetherLvl * 0.25;
        this.tetherKind = 'none';
        this.tetherEnemyId = null;
      }
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      // Live Mid-Dash Curve Steering (scaled by Solar Thrusters & Steering Sensitivity!)
      const thrusterLvl = this.profile.upgrades.thrusters ?? 0;
      const curveInput = this.getSteerAxis();
      if (Math.abs(curveInput) > 0.08) {
        const curveStrength = (1.6 + thrusterLvl * 0.45) * dt;
        const nextX = this.dashDirX + curveInput * curveStrength;
        const len = Math.max(0.01, Math.hypot(nextX, this.dashDirY));
        this.dashDirX = nextX / len;
        this.dashDirY = clamp(this.dashDirY / len, -0.35, 0.92);
        if (Math.abs(this.dashDirX) > 0.15) {
          this.facing = this.dashDirX >= 0 ? 1 : -1;
        }
      }
      const dashSpeed = 24.5 * this.dashBoostMult;
      this.vx = this.dashDirX * dashSpeed;
      this.vy = this.dashDirY * dashSpeed;
      this.px = clamp(this.px + this.vx * dt, -PLAY_LIMIT_X, PLAY_LIMIT_X);
      this.py += this.vy * dt;
      this.onGround = false;
      this.spawnParticle(
        this.px,
        this.py + 0.55,
        rand(-0.2, 0.2),
        -this.vx * 0.16,
        rand(-0.5, 1.5),
        0,
        0xfde047,
        1.45,
        0.28,
        -2
      );
      if (this.dashTimer <= 0) {
        this.vx *= 0.48;
        this.vy = Math.max(this.vy, 5.4);
        this.targetFov = 48;
      }
    } else if (this.slamActive) {
      // High-velocity Steerable Meteor Ground Slam descent (scaled by Obsidian Bastion & Glide Pinions)
      const aegisLvl = this.profile.upgrades.aegis ?? 0;
      const wingsLvl = this.profile.upgrades.wings ?? 0;
      const slamSteerAxis = this.getSteerAxis();
      const slamSteerCap =
        (2.8 + aegisLvl * 0.9 + wingsLvl * 0.45) * (this.heroClass === 'vanguard' ? 1.2 : 1.0);
      this.vy = -27.5;
      if (Math.abs(slamSteerAxis) > 0.05) {
        const targetSlamVx = slamSteerAxis * slamSteerCap;
        this.vx = THREE.MathUtils.damp(this.vx, targetSlamVx, 11, pDt);
        this.facing = slamSteerAxis > 0 ? 1 : -1;
      } else {
        this.vx *= Math.pow(0.08, dt);
      }
      this.px = clamp(this.px + this.vx * pDt, -PLAY_LIMIT_X, PLAY_LIMIT_X);
      this.py += this.vy * pDt;
      this.onGround = false;
      this.spawnParticle(
        this.px + rand(-0.25, 0.25),
        this.py + 0.65,
        rand(-0.2, 0.2),
        rand(-1.5, 1.5),
        rand(5, 11),
        rand(-0.5, 0.5),
        0xff6b1a,
        1.5,
        0.25,
        -2
      );
    } else {
      if (this.tetherAgilityTimer > 0) {
        this.tetherAgilityTimer = Math.max(0, this.tetherAgilityTimer - dt);
      }
      if (this.airBrakeSparkCooldown > 0) {
        this.airBrakeSparkCooldown = Math.max(0, this.airBrakeSparkCooldown - dt);
      }

      // Commercial-grade steering with Counter-Steer Air-Brake, Apex Hang-Time Control,
      // Forge Mobility Upgrades, Camera-Relative Alignment, and Analog Precision Curve
      const wingsLvl = this.profile.upgrades.wings ?? 0;
      const canGlide =
        !this.onGround &&
        this.vy < -0.6 &&
        this.input.jumpHeld &&
        this.jumpsUsed >= 1 &&
        !this.wallSliding;
      if (canGlide) {
        this.gliding = true;
        if (!wasGliding) {
          this.glideLiftTimer = this.hasRelic('aether_pinions') ? 0.45 : 0;
          this.sound.playGlideOpen();
        }
      }

      const moveAxis = this.getSteerAxis();
      const effectiveSpeed = this.getEffectiveMoveSpeed();
      const nearApex = !this.onGround && !this.gliding && Math.abs(this.vy) < 3.8;
      const isCounterSteering =
        Math.abs(moveAxis) > 0.12 &&
        Math.abs(this.vx) > 2.2 &&
        Math.sign(moveAxis) !== Math.sign(this.vx);

      const wingsAirMult = 1 + wingsLvl * 0.1; // +10% air-turn & counter-steer per Glide Pinions level
      const striderAirMult = this.heroClass === 'strider' && !this.onGround ? 1.24 : 1.0;
      const glideAirBoost = this.gliding
        ? 1.45 + wingsLvl * 0.18 + (this.hasRelic('aether_pinions') ? 0.45 : 0)
        : 1.0;
      const apexSteerBoost = nearApex ? (this.heroClass === 'arcanist' ? 1.38 : 1.26) : 1.0;
      const counterSteerBoost = isCounterSteering
        ? this.heroClass === 'vanguard'
          ? 2.05
          : 1.85
        : 1.0;
      const chronoSteerBoost = this.chronoTimer > 0 ? 1.35 : 1.0;
      const tetherSteerBoost = this.tetherAgilityTimer > 0 ? 1.25 : 1.0;

      const accel =
        (this.onGround ? GROUND_ACCEL : AIR_ACCEL * wingsAirMult) *
        striderAirMult *
        glideAirBoost *
        apexSteerBoost *
        counterSteerBoost *
        chronoSteerBoost *
        tetherSteerBoost;

      if (Math.abs(moveAxis) > 0.02) {
        const targetVx = moveAxis * effectiveSpeed;
        const deltaVx = targetVx - this.vx;
        const step = Math.sign(deltaVx) * Math.min(Math.abs(deltaVx), accel * pDt);
        this.vx += step;
        this.facing = moveAxis > 0 ? 1 : -1;

        // Crisp air-brake visual spark burst when hard counter-steering mid-air
        if (isCounterSteering && !this.onGround && this.airBrakeSparkCooldown <= 0) {
          this.airBrakeSparkCooldown = 0.24;
          this.burstParticles(
            this.px - this.facing * 0.28,
            this.py + 0.45,
            5,
            this.gliding ? 0x38bdf8 : 0xfde047,
            1.4,
            4.2,
            -4
          );
        }
      } else {
        // Snappy air-brake deceleration during Chrono Slow or Glide for surgical landings
        const airBrakeMult =
          (this.gliding ? 1.55 : 1.0) *
          (this.chronoTimer > 0 ? 1.75 : 1.0) *
          (1 + wingsLvl * 0.08);
        const drag = this.onGround ? GROUND_FRICTION * 1.1 : AIR_DRAG * airBrakeMult;
        if (Math.abs(this.vx) <= drag * pDt) this.vx = 0;
        else this.vx -= Math.sign(this.vx) * drag * pDt;
      }

      // Wall-Slide detection along the 3D spire shaft walls
      const againstLeftWall = this.px <= -PLAY_LIMIT_X + 0.14 && moveAxis < -0.15;
      const againstRightWall = this.px >= PLAY_LIMIT_X - 0.14 && moveAxis > 0.15;
      if (!this.onGround && this.vy < -1.0 && (againstLeftWall || againstRightWall)) {
        this.wallSliding = true;
        this.wallSide = againstLeftWall ? -1 : 1;
        this.vy = Math.max(this.vy, -5.2);
        if (Math.random() < 0.45) {
          this.spawnParticle(
            this.px + this.wallSide * 0.35,
            this.py + 0.6,
            0,
            -this.wallSide * rand(1.2, 3.2),
            rand(1.0, 3.5),
            0,
            0xfde047,
            0.75,
            0.25,
            -6
          );
        }
      }

      if (this.onGround) this.coyoteTimer = COYOTE_TIME;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.input.jumpJustPressed) this.jumpBufferTimer = JUMP_BUFFER_TIME;
      else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      // Built-in Double Jump (2 base jumps) + Blessing (+1) + Phoenix Pinion (+1)
      const maxJumps = this.getMaxJumps();

      // Zone Physics Mutators (Thermal Updrafts, Curved Polarity, Low-Gravity Core)
      const activeMutator = zoneDef.mutator;
      const jumpBoost =
        (this.hasRelic('titan_spring') ? 1.13 : 1.0) *
        (this.activeEvent === 'updraft' ? 1.18 : 1.0) *
        (activeMutator === 'thermal_updrafts' ? 1.14 : 1.0);

      if (this.jumpBufferTimer > 0) {
        if (this.coyoteTimer > 0) {
          this.vy = BASE_JUMP_VEL * jumpBoost;
          this.onGround = false;
          this.standingPlatId = null;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.jumpsUsed = 1;
          this.scaleX = 0.76;
          this.scaleY = 1.3;
          this.sound.playJump();
          this.burstParticles(this.px, this.py, 7, this.realm.particleColorA, 1.5, 4.5, -8);
        } else if (this.wallSliding) {
          // Explosive Steerable Wall-Kick off the 3D spire wall!
          this.director.recordAbilityUse('wall_kick', this.time);
          const kickSteer = -this.wallSide * (this.heroClass === 'strider' ? 11.4 : 10.6);
          this.vx = kickSteer + moveAxis * 1.4;
          this.vy = BASE_JUMP_VEL * 0.96 * jumpBoost;
          this.facing = (-this.wallSide) as 1 | -1;
          this.wallSliding = false;
          this.jumpBufferTimer = 0;
          if (this.hasRelic('tempest_talons')) {
            this.jumpsUsed = 0;
            this.addFury(15);
          } else {
            this.jumpsUsed = Math.max(1, this.jumpsUsed - 1);
          }
          this.scaleX = 0.74;
          this.scaleY = 1.34;
          this.sound.playWallKick();
          this.spawnShockwave(
            this.px + this.wallSide * 0.3,
            this.py + 0.5,
            this.hasRelic('tempest_talons') ? 0x38bdf8 : 0xfde047,
            this.hasRelic('tempest_talons') ? 2.6 : 1.9
          );
          this.burstParticles(
            this.px + this.wallSide * 0.3,
            this.py + 0.5,
            12,
            this.hasRelic('tempest_talons') ? 0x38bdf8 : 0xfde047,
            2.5,
            7.5,
            -6
          );
        } else if (this.jumpsUsed < maxJumps) {
          // Crisp Built-in Double Jump (instant directional snap when steering opposite to drift!)
          this.director.markAirJump(this.time);
          this.vy = DOUBLE_JUMP_VEL * jumpBoost;
          if (Math.abs(moveAxis) > 0.25 && Math.sign(moveAxis) !== Math.sign(this.vx)) {
            this.vx = moveAxis * effectiveSpeed * 0.68;
          }
          this.jumpsUsed += 1;
          this.jumpBufferTimer = 0;
          this.scaleX = 0.72;
          this.scaleY = 1.36;
          this.sound.playDoubleJump();
          this.spawnShockwave(this.px, this.py + 0.1, 0x38bdf8, 2.1);
          this.burstParticles(this.px, this.py, 14, 0x38bdf8, 2.5, 7, -4);
        }
      }

      if (this.input.jumpJustReleased && this.vy > 6.5) {
        this.vy *= 0.56;
      }

      // Apply Zone Physics Mutators + Apex Hang-Time micro-gravity easing for pinpoint landings
      let gravMult = this.activeEvent === 'updraft' ? 0.84 : 1.0;
      if (activeMutator === 'low_gravity') gravMult *= 0.72;
      else if (activeMutator === 'thermal_updrafts') gravMult *= 0.88;
      if (nearApex) {
        gravMult *= this.heroClass === 'arcanist' ? 0.58 : 0.68;
      }

      if (activeMutator === 'curved_polarity' && !this.onGround) {
        const polarityForce = Math.sin(this.time * 0.9) * 4.4;
        this.vx = clamp(
          this.vx + polarityForce * pDt,
          -effectiveSpeed * 1.28,
          effectiveSpeed * 1.28
        );
      }

      const effGrav = GRAVITY * gravMult;
      this.vy = Math.max(-MAX_FALL, this.vy - effGrav * pDt);
      if (this.gliding) {
        const glideMaxFall = -(3.8 - Math.min(1.5, wingsLvl * 0.45));
        if (this.glideLiftTimer > 0) {
          this.glideLiftTimer = Math.max(0, this.glideLiftTimer - dt);
          this.vy = Math.max(this.vy, 1.2);
        } else {
          this.vy = Math.max(this.vy, glideMaxFall);
        }
        if (Math.random() < 0.45) {
          this.spawnParticle(
            this.px + rand(-0.65, 0.65),
            this.py + 0.72,
            -0.25,
            -this.vx * 0.12,
            rand(0.4, 1.8),
            0,
            0x38bdf8,
            0.78,
            0.26,
            -2
          );
        }
      }
      this.px = clamp(this.px + this.vx * pDt, -PLAY_LIMIT_X, PLAY_LIMIT_X);
      this.py += this.vy * pDt;
    }

    this.input.jumpJustPressed = false;
    this.input.jumpJustReleased = false;

    // 3. One-way Platform Collision (descending only)
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.standingPlatId = null;

    if (this.vy <= 0 && this.dashTimer <= 0) {
      for (const pl of this.platforms) {
        if (pl.kind === 'crumble' && pl.crumbleState === 'gone') continue;
        // Ledge Corner Forgiveness: generous +0.34m foot capture with gentle edge centering
        const halfW = pl.w / 2 + 0.34;
        if (Math.abs(this.px - pl.x) <= halfW && prevY >= pl.y - 0.18 && this.py <= pl.y + 0.09) {
          if (pl.kind === 'spike') {
            this.slamActive = false;
            this.py = pl.y + 0.05;
            this.vy = 14.5;
            this.scaleX = 1.28;
            this.scaleY = 0.72;
            this.damagePlayer('Curse Spikes');
            break;
          } else if (pl.kind === 'bounce') {
            const wasSlam = this.slamActive;
            this.slamActive = false;
            this.py = pl.y + 0.05;
            this.vy =
              GEYSER_JUMP_VEL *
              (this.hasRelic('titan_spring') ? 1.1 : 1.0) *
              (wasSlam ? 1.18 : 1.0);
            this.jumpsUsed = 0;
            this.scaleX = 0.66;
            this.scaleY = 1.48;
            this.targetFov = 55;
            this.addShake(wasSlam ? 0.42 : 0.24);
            this.sound.playGeyserBounce();
            this.spawnShockwave(pl.x, pl.y + 0.2, 0x34d399, wasSlam ? 4.2 : 3.0);
            this.burstParticles(pl.x, pl.y + 0.2, wasSlam ? 24 : 16, 0x34d399, 3, 11, -6);
            break;
          } else {
            const wasSlam = this.slamActive;
            this.slamActive = false;
            this.py = pl.y;
            this.vy = 0;
            this.onGround = true;
            this.jumpsUsed = 0;
            this.airChain = 0;
            // Subtle ledge-edge safety nudge so grazing a corner lands cleanly
            const maxSafeEdge = pl.w / 2 - 0.08;
            if (Math.abs(this.px - pl.x) > maxSafeEdge) {
              this.px = pl.x + Math.sign(this.px - pl.x) * maxSafeEdge;
            }
            this.standingPlatId = pl.id;
            this.lastSafeX = pl.x;
            this.lastSafeY = pl.y;

            if (wasSlam) {
              this.executeMeteorSlamImpact(this.px, pl.y);
            } else if (!wasOnGround && prevVy < -4.5) {
              const imp = clamp(-prevVy / 15, 0.5, 1.35);
              this.scaleX = 1 + 0.24 * imp;
              this.scaleY = 1 - 0.22 * imp;
              this.sound.playLand(imp);
              this.burstParticles(this.px, pl.y + 0.05, 5, this.realm.particleColorB, 1, 3.5, -10);
            }

            if (pl.kind === 'crumble' && pl.crumbleState === 'solid') {
              pl.crumbleState = 'shaking';
              pl.crumbleTimer = Math.max(0.32, 0.58 - (this.threatLevel - 1) * 0.025);
            }

            if (pl.kind === 'shrine' && !pl.shrineUsed) {
              pl.shrineUsed = true;
              if (this.hearts < this.maxHearts) {
                this.hearts += 1;
                this.spawnPopup(pl.x, pl.y + 1.1, 'SHRINE HEAL +1', '#34D399', 'RELIC AWAKENED', 1.08);
              } else {
                this.embers += 8;
                this.grantBlessing('surge');
                this.spawnPopup(pl.x, pl.y + 1.1, 'SHRINE SURGE', '#FDE047', '+8 EMBERS', 1.08);
              }
              this.openRelicDraft('ANCIENT SHRINE');
            }
            break;
          }
        }
      }
    }

    // Smart Assist Ledge-Mantle Forgiveness: softly vaults near-miss shoulder clips onto ledges
    if (
      this.smartAssist &&
      !this.onGround &&
      this.dashTimer <= 0 &&
      this.tetherTimer <= 0 &&
      !this.slamActive &&
      this.vy < 3.6 &&
      this.vy > -10.5
    ) {
      for (const pl of this.platforms) {
        if (pl.kind === 'spike') continue;
        if (pl.kind === 'crumble' && pl.crumbleState === 'gone') continue;
        const edgeDist = Math.abs(this.px - pl.x);
        const insideEdge = edgeDist >= pl.w / 2 - 0.15 && edgeDist <= pl.w / 2 + 0.48;
        const nearTop = this.py < pl.y - 0.12 && this.py >= pl.y - 0.72;
        const steeringToward = Math.sign(pl.x - this.px) === Math.sign(this.vx) || Math.abs(this.vx) < 0.8;
        if (insideEdge && nearTop && steeringToward) {
          this.py = pl.y + 0.08;
          this.px = pl.x + Math.sign(this.px - pl.x) * Math.max(0, pl.w / 2 - 0.18);
          this.vy = 7.4;
          this.jumpsUsed = 0;
          this.scaleX = 0.82;
          this.scaleY = 1.24;
          this.sound.playLedgeVault();
          this.burstParticles(this.px, pl.y + 0.1, 8, 0x38bdf8, 1.5, 5, -6);
          break;
        }
      }
    }

    // 4. Update enemies & projectiles
    this.updateEnemiesAndProjectiles(wDt, prevY);

    // 5. Collectibles & Magnet (+1.8m Radius & +12% Pull per level; Lv 5 Sovereign Vacuum in Fever)
    const classDef = this.getHeroClassDef();
    const magnetLvl = this.profile.upgrades.magnet ?? 0;
    const baseMagnet = magnetLvl * 1.8 + classDef.magnetBonus;
    const marketMagnet = this.floor >= 3 ? 2.6 : 0;
    const relicMagnet = this.hasRelic('magnet_core') ? 3.2 : 0;
    const surgeMagnet = this.blessing === 'surge' ? 5.2 : 0;
    const vacuumMagnet = magnetLvl >= 5 && this.isFeverActive() ? 18.0 : 0;
    const magnetR = Math.max(baseMagnet + marketMagnet + relicMagnet, surgeMagnet, vacuumMagnet);
    const pullSpeedMult = 1 + magnetLvl * 0.12;

    for (const item of this.items) {
      if (item.taken) continue;

      if (item.kind === 'ember' && magnetR > 0) {
        const dx = this.px - item.x;
        const dy = this.py + 0.6 - item.y;
        const dist = Math.hypot(dx, dy);
        if (dist < magnetR && dist > 0.05) {
          const pull = ((1 - dist / magnetR) * 14 + 6.5) * pullSpeedMult;
          item.x += (dx / dist) * pull * dt;
          item.y += (dy / dist) * pull * dt;
          item.mesh.position.set(item.x, item.y, 0);
        }
      }

      if (Math.hypot(this.px - item.x, this.py + 0.6 - item.y) < 0.92) {
        this.collectItem(item);
      }
    }

    // 6. Camera vertical ratchet + SpireDirector Smart Magma Rubber-Banding
    const desiredCamY = this.py + 2.6;
    if (desiredCamY > this.cameraY) {
      this.cameraY = THREE.MathUtils.damp(this.cameraY, desiredCamY, 7.5, dt);
    }
    const hasFinalBoss = this.enemies.some((e) => e.alive && e.archetype === 'sovereign_boss');
    const magmaRise = this.director.computeMagmaRiseRate({
      floor: this.floor,
      threatLevel: this.threatLevel,
      trial: this.trial,
      heroY: this.py,
      magmaY: this.abyssPlane.position.y,
      hasActiveWarden: hasLiveWarden,
      hasFinalBoss,
    });
    if (magmaRise > 0) {
      this.cameraY += magmaRise * wDt;
    }
    this.abyssPlane.position.y = this.cameraY - 9.4 + Math.sin(this.time * 3.2) * 0.14;
    this.abyssPlane.rotation.y += dt * 0.35;

    this.climbed = Math.max(this.climbed, this.py);
    // Signature "Eighty 8th Ascent" Milestone Surge (88 Embers or 880m altitude)
    if (!this.eightyEighthClaimed && (this.embers >= 88 || this.climbed * 10 >= 880)) {
      this.triggerEightyEighthMilestone();
    }
    const nextFloor = this.getFloorForY(this.climbed);
    if (nextFloor > this.floor) {
      this.claimFloor(nextFloor);
    }

    // Abyss fall check
    if (this.py < this.cameraY - 9.8) {
      this.handleAbyssFall();
    }

    // Generate ahead & prune far below
    this.generateUpTo(this.cameraY + 26);
    this.pruneBelow(this.cameraY - 16);

    // Hero trail particles
    this.trailTimer += dt;
    if (this.trailTimer >= 0.032) {
      this.trailTimer = 0;
      const fever = this.combo >= 5;
      this.spawnParticle(
        this.px + rand(-0.22, 0.22),
        this.py + 0.25,
        rand(-0.15, 0.15),
        rand(-0.8, 0.8),
        rand(-1.8, -0.4),
        rand(-0.3, 0.3),
        fever ? 0xfde047 : this.blessing === 'double' ? 0x38bdf8 : this.realm.particleColorA,
        fever ? rand(1.0, 1.8) : rand(0.6, 1.25),
        rand(0.25, 0.45),
        1.5
      );
    }

    // Smooth recovery of FOV & squash/stretch
    this.targetFov = THREE.MathUtils.damp(this.targetFov, 48, 4.5, dt);
    const spring = 1 - Math.exp(-15 * dt);
    this.scaleX += (1 - this.scaleX) * spring;
    this.scaleY += (1 - this.scaleY) * spring;

    // Update visuals & camera
    this.syncHeroVisuals(dt);
    this.recycleTowerSegments();
    this.animateVisualProps(wDt);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateCamera(dt);

    // Floor 88 Campaign victory is awarded upon vanquishing The 88th Apex Sovereign!
    this.hudCooldown -= dt;
    if (this.hudCooldown <= 0) {
      this.hudCooldown = 0.06;
      this.emitHud(false);
    }
  }

  private updateTowerEvents(dt: number): void {
    if (this.activeEvent !== 'none') {
      this.eventTimer -= dt;
      if (this.activeEvent === 'ember_rain') {
        this.rainSpawnTimer += dt;
        if (this.rainSpawnTimer >= 0.6) {
          this.rainSpawnTimer = 0;
          const mesh = createEmberMesh(this.palette);
          const rx = rand(-PLAY_LIMIT_X + 0.6, PLAY_LIMIT_X - 0.6);
          const ry = this.cameraY + rand(2.5, 7.5);
          mesh.position.set(rx, ry, 0);
          this.worldGroup.add(mesh);
          this.items.push({
            id: this.nextId++,
            x: rx,
            y: ry,
            kind: 'ember',
            taken: false,
            seed: rand(0, Math.PI * 2),
            mesh,
          });
        }
      } else if (this.activeEvent === 'meteor_storm') {
        this.rainSpawnTimer += dt;
        const cadence = Math.max(0.55, 1.15 - this.threatLevel * 0.05);
        if (this.rainSpawnTimer >= cadence) {
          this.rainSpawnTimer = 0;
          const mx = rand(-PLAY_LIMIT_X + 0.5, PLAY_LIMIT_X - 0.5);
          const my = this.cameraY + 10.5;
          const mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.32, 0),
            this.palette.projectileMat
          );
          mesh.position.set(mx, my, 0);
          this.worldGroup.add(mesh);
          this.projectiles.push({
            id: this.nextId++,
            x: mx,
            y: my,
            vx: rand(-1.8, 1.8),
            vy: -(7.2 + this.threatLevel * 0.45),
            life: 3.4,
            mesh,
          });
          this.sound.playLaserFire();
        }
      } else if (this.activeEvent === 'updraft' && Math.random() < 0.35) {
        this.spawnParticle(
          rand(-PLAY_LIMIT_X, PLAY_LIMIT_X),
          this.cameraY - 8,
          rand(-1, 1),
          0,
          rand(9, 14),
          0,
          0xfde047,
          0.9,
          0.9,
          2
        );
      }

      if (this.eventTimer <= 0) {
        this.activeEvent = 'none';
        this.nextEventCooldown = rand(15, 22);
        this.emitHud(true);
      }
      return;
    }

    this.nextEventCooldown -= dt;
    if (this.nextEventCooldown <= 0 && this.floor >= 2) {
      const events: TowerEventKind[] =
        this.threatLevel >= 3
          ? ['updraft', 'ember_rain', 'eclipse', 'meteor_storm']
          : ['updraft', 'ember_rain', 'eclipse'];
      this.activeEvent = events[Math.floor(Math.random() * events.length)];
      this.eventTimer = 10.0;
      if (this.activeEvent === 'updraft') {
        this.showBanner('Solar Updraft', 'Golden wind boosts jump height +20%', '#FDE047');
      } else if (this.activeEvent === 'ember_rain') {
        this.showBanner('Ember Rain', 'Bonus golden shards cascade through the spire', '#FF6B1A');
      } else if (this.activeEvent === 'meteor_storm') {
        this.showBanner('Meteor Storm', 'Dodge falling magma shards or Solar Dash through them', '#FB7185');
      } else {
        this.showBanner('Arcane Eclipse', '2x Score & accelerated Fury charge', '#A855F7');
      }
      this.sound.playBlessing();
      this.emitHud(true);
    }
  }

  private getMaxJumps(): number {
    // Built-in Double Jump (2) + Hero Class (+1 for Strider) + Mastery Lv 30 (+1) + Blessing (+1) + Phoenix Pinion Relic (+1)
    return (
      2 +
      this.getHeroClassDef().extraAirJumps +
      (this.getForgeMasteryLevel() >= 30 ? 1 : 0) +
      (this.blessing === 'double' ? 1 : 0) +
      (this.hasRelic('phoenix_pinion') ? 1 : 0)
    );
  }

  private triggerEightyEighthMilestone(): void {
    this.eightyEighthClaimed = true;
    this.score += 880;
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    this.fury = 100;
    this.invincible = Math.max(this.invincible, 2.0);
    this.rewardStyle(180, this.px, this.py + 1.5);
    this.sound.playEightyEighthFanfare();
    this.triggerHitstop(0.06);
    this.addShake(0.6);
    this.spawnShockwave(this.px, this.py + 0.6, 0xfde047, 7.2);
    this.spawnShockwave(this.px, this.py + 0.6, 0xff6b1a, 5.4);
    this.burstParticles(this.px, this.py + 0.6, 48, 0xfde047, 5, 16, -4);
    this.showBanner(
      'Eighty 8th Ascent Surge',
      '+880 Score · +1 Heart · 100% Solar Fury Overcharge',
      '#FDE047'
    );
    this.emitHud(true);
  }

  private applySynergyRewards(synergy: ReturnType<SpireDirector['evaluateSynergy']>): void {
    if (!synergy) return;
    const classDef = this.getHeroClassDef();
    const scaledPts = Math.round(
      synergy.scoreBonus * classDef.synergyScoreMult * this.director.getStyleMultiplier()
    );
    this.score += scaledPts;
    this.addFury(synergy.furyBonus);
    this.rewardStyle(85, this.px, this.py + 1.4);
    this.spawnPopup(this.px, this.py + 1.3, synergy.callout.title.toUpperCase(), synergy.callout.accentHex, `+${scaledPts}`, 1.1);
    if (synergy.healHeart) {
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
      this.spawnPopup(this.px, this.py + 1.85, '+1 HEART', '#34D399');
    }
    if (synergy.restoreAirJump) {
      this.jumpsUsed = Math.max(0, this.jumpsUsed - 1);
    }
    if (synergy.chronoRefundFraction > 0 && this.chronoCooldown > 0) {
      this.chronoCooldown = Math.max(0, this.chronoCooldown * (1 - synergy.chronoRefundFraction));
    }
    if (synergy.vortexRadius > 0) {
      for (const item of this.items) {
        if (
          !item.taken &&
          item.kind === 'ember' &&
          Math.hypot(item.x - this.px, item.y - this.py) <= synergy.vortexRadius
        ) {
          this.collectItem(item);
        }
      }
    }
    this.sound.playComboMilestone(10);
  }

  private executeMeteorSlamImpact(x: number, y: number): void {
    this.slamsLanded += 1;
    this.advanceDirective('slams_parries', 1);
    const crowned = this.hasRelic('meteor_crown');
    const classDef = this.getHeroClassDef();
    const aegisLvl = this.profile.upgrades.aegis ?? 0;
    const aegisRadiusMult = 1 + aegisLvl * 0.12;
    const hasShatterQuake = aegisLvl >= 5;
    const totalRadiusMult = classDef.slamRadiusMult * aegisRadiusMult;

    this.scaleX = 1.48;
    this.scaleY = 0.56;
    this.targetFov = crowned ? 56 : 54;
    this.triggerHitstop(crowned ? 0.055 : 0.045);
    this.addShake(crowned ? 0.68 : 0.52);
    this.sound.playMeteorSlamImpact();
    this.spawnShockwave(x, y + 0.15, 0xff6b1a, (crowned ? 7.6 : 5.2) * totalRadiusMult);
    this.spawnShockwave(x, y + 0.15, 0xfde047, (crowned ? 5.2 : 3.6) * totalRadiusMult);
    if (hasShatterQuake) {
      this.spawnShockwave(x, y + 0.25, 0xfb7185, (crowned ? 9.4 : 6.8) * totalRadiusMult);
    }
    this.burstParticles(x, y + 0.2, crowned ? 38 : 26, 0xff6b1a, 4, 15, -10);

    const blastR = (crowned ? 8.2 : 5.4) * totalRadiusMult;
    let hits = 0;
    for (const proj of this.projectiles) {
      if (!proj.isDeflected && Math.hypot(proj.x - x, proj.y - y) <= blastR) {
        this.deflectProjectile(proj);
        hits += 1;
      }
    }

    const synergy = this.director.evaluateSynergy('slam_impact', {
      currentTime: this.time,
      chronoActive: this.chronoTimer > 0,
      combo: this.combo,
      hitCount: hits,
    });
    const bossDmgMult = synergy ? synergy.bossDamageMultiplier : 1;
    if (synergy) {
      this.applySynergyRewards(synergy);
      this.spawnShockwave(x, y + 0.2, 0xff6b1a, 9.2);
    }

    const aegisBonusDmg = (aegisLvl >= 3 ? 1 : 0) + (hasShatterQuake ? 1 : 0);
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (Math.hypot(enemy.x - x, enemy.y - y) <= blastR) {
        this.damageOrDefeatEnemy(
          enemy,
          'slam',
          Math.round(((crowned ? 3 : 2) + aegisBonusDmg) * bossDmgMult)
        );
      }
    }
    for (const item of this.items) {
      if (!item.taken && item.kind === 'ember' && Math.hypot(item.x - x, item.y - y) <= blastR) {
        this.collectItem(item);
      }
    }

    if (crowned) {
      this.onGround = false;
      this.vy = 18.8;
      this.jumpsUsed = 0;
    }
  }

  private applyBossStanceVisual(enemy: EnemyEntity, stance: BossStanceId): void {
    enemy.stance = stance;
    const meta = BOSS_STANCES[stance];
    const ring = enemy.mesh.getObjectByName('stanceRing') as THREE.Mesh | undefined;
    if (ring && ring.material instanceof THREE.MeshStandardMaterial) {
      ring.material.color.setHex(meta.auraHex);
      ring.material.emissive.setHex(meta.auraHex);
    }
  }

  private createBossLaserBeam(colorHex: number): THREE.Mesh {
    const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.visible = false;
    this.worldGroup.add(beam);
    return beam;
  }

  private spawnSpireWarden(floorNum: number): void {
    if (this.enemies.some((e) => e.alive && (e.archetype === 'warden' || e.archetype === 'sovereign_boss'))) {
      return;
    }
    const names = [
      'Cinder Warden',
      'Magnetite Arbiter',
      'Eclipse Archon',
      'Astral Colossus',
      'Solar Dreadnought',
    ];
    const zoneIdx = getZoneForFloor(floorNum).zone;
    const wardenName = names[Math.min(names.length - 1, Math.floor((zoneIdx - 1) / 1.5))];
    const maxHp = Math.min(9, 4 + Math.floor(zoneIdx / 1.5));
    const wy = this.cameraY + 5.8;
    const mesh = createEnemyMesh('warden', this.palette);
    mesh.position.set(0, wy, 0);
    this.worldGroup.add(mesh);

    const initialStance = this.director.selectAdaptiveBossStance('hunter');
    const laserBeam = this.createBossLaserBeam(initialStance.auraHex);

    const warden: EnemyEntity = {
      id: this.nextId++,
      archetype: 'warden',
      x: 0,
      y: wy,
      baseX: 0,
      baseY: wy,
      range: 3.5,
      speed: 1.55 + Math.min(zoneIdx, 8) * 0.1,
      phase: 0,
      radius: 1.05,
      hp: maxHp,
      maxHp,
      bossPhase: 1,
      maxBossPhases: 1,
      stance: initialStance.id,
      stanceTimer: 6.5,
      hitsSinceAdapt: 0,
      hitCooldown: 0,
      wardenName,
      alive: true,
      fireCooldown: 2.0,
      telegraphTimer: 0,
      laserBeam,
      mesh,
    };
    this.applyBossStanceVisual(warden, initialStance.id);
    this.enemies.push(warden);

    this.sound.playWardenSpawn();
    this.addShake(0.45);
    this.spawnShockwave(0, wy, initialStance.auraHex, 5.5);
    this.showBanner(
      `Warden Engaged · ${wardenName}`,
      `${initialStance.adaptationCallout} · ${initialStance.counterHint}`,
      '#FB7185'
    );
  }

  private spawnFloor88FinalBoss(): void {
    if (this.finalBossSpawned) return;
    this.finalBossSpawned = true;

    // Build Sanctuary Summit Arena right below/around hero so Floor 88 fight is epic & fair
    const arenaY = Math.max(this.py - 1.2, this.cameraY - 3.0);
    const centerMesh = createPlatformMesh('normal', 7.4, this.palette);
    centerMesh.position.set(0, arenaY, 0);
    this.worldGroup.add(centerMesh);
    this.platforms.push({
      id: this.nextId++,
      x: 0,
      y: arenaY,
      w: 7.4,
      kind: 'normal',
      baseX: 0,
      range: 0,
      speed: 0,
      phase: 0,
      prevX: 0,
      crumbleState: 'solid',
      crumbleTimer: 0,
      shrineUsed: false,
      mesh: centerMesh,
    });
    for (const side of [-1, 1]) {
      const padX = side * 4.25;
      const padY = arenaY + 1.45;
      const padMesh = createPlatformMesh('bounce', 2.2, this.palette);
      padMesh.position.set(padX, padY, 0);
      this.worldGroup.add(padMesh);
      this.platforms.push({
        id: this.nextId++,
        x: padX,
        y: padY,
        w: 2.2,
        kind: 'bounce',
        baseX: padX,
        range: 0,
        speed: 0,
        phase: 0,
        prevX: padX,
        crumbleState: 'solid',
        crumbleTimer: 0,
        shrineUsed: false,
        mesh: padMesh,
      });
    }

    const wy = arenaY + 6.4;
    const mesh = createEnemyMesh('sovereign_boss', this.palette);
    mesh.position.set(0, wy, 0);
    this.worldGroup.add(mesh);

    const initialStance = this.director.selectAdaptiveBossStance('hunter');
    const laserBeam = this.createBossLaserBeam(0xfde047);

    const boss: EnemyEntity = {
      id: this.nextId++,
      archetype: 'sovereign_boss',
      x: 0,
      y: wy,
      baseX: 0,
      baseY: wy,
      range: 3.8,
      speed: 1.65,
      phase: 0,
      radius: 1.45,
      hp: 12,
      maxHp: 12,
      bossPhase: 1,
      maxBossPhases: 3,
      stance: initialStance.id,
      stanceTimer: 5.8,
      hitsSinceAdapt: 0,
      hitCooldown: 0,
      wardenName: 'The 88th Apex Sovereign',
      alive: true,
      fireCooldown: 1.8,
      telegraphTimer: 0,
      laserBeam,
      mesh,
    };
    this.applyBossStanceVisual(boss, initialStance.id);
    this.enemies.push(boss);

    this.sound.playWardenSpawn();
    this.addShake(0.75);
    this.spawnShockwave(0, wy, 0xfde047, 7.5);
    this.burstParticles(0, wy, 48, 0xfde047, 4, 15, -4);
    this.showBanner(
      'FLOOR 88 · THE 88TH APEX SOVEREIGN',
      '3-Phase Final Boss · Abyss Frozen · Break Its Counter-Stances!',
      '#FDE047'
    );
    this.emitHud(true);
  }

  private updateEnemiesAndProjectiles(wDt: number, prevHeroY: number): void {
    const threatMult = 1 + (this.threatLevel - 1) * 0.055;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (enemy.hitCooldown > 0) enemy.hitCooldown = Math.max(0, enemy.hitCooldown - wDt);

      if (enemy.archetype === 'warden' || enemy.archetype === 'sovereign_boss') {
        const isFinal = enemy.archetype === 'sovereign_boss';
        // Compute current boss phase (1 -> 2 -> 3) for The 88th Apex Sovereign
        if (isFinal) {
          const nextPhase = enemy.hp <= 4 ? 3 : enemy.hp <= 8 ? 2 : 1;
          if (nextPhase > enemy.bossPhase) {
            enemy.bossPhase = nextPhase;
            const nextStance = this.director.selectAdaptiveBossStance(enemy.stance);
            this.applyBossStanceVisual(enemy, nextStance.id);
            enemy.stanceTimer = 5.5;
            this.addShake(0.65);
            this.sound.playWardenSpawn();
            this.spawnShockwave(enemy.x, enemy.y, nextStance.auraHex, 6.2);
            const phaseTitle =
              nextPhase === 2 ? 'Phase II · Polarity Tempest' : 'Phase III · 88th Cataclysm';
            this.showBanner(
              `Sovereign ${phaseTitle}`,
              `${nextStance.adaptationCallout} · ${nextStance.counterHint}`,
              '#FDE047'
            );
            // Drop a helpful Blessing Orb on Phase 3 so player can unleash synergies
            if (nextPhase === 3) {
              const bMesh = createBlessingMesh('surge', this.palette);
              bMesh.position.set(0, this.py + 2.2, 0);
              this.worldGroup.add(bMesh);
              this.items.push({
                id: this.nextId++,
                x: 0,
                y: this.py + 2.2,
                kind: 'blessing',
                blessingKind: 'surge',
                taken: false,
                seed: 0,
                mesh: bMesh,
              });
            }
          }
        }

        // Periodic Adaptive Counter-Stance rotation
        enemy.stanceTimer -= wDt;
        if (enemy.stanceTimer <= 0) {
          enemy.stanceTimer = isFinal ? 5.6 : 6.6;
          const adapted = this.director.selectAdaptiveBossStance(enemy.stance);
          if (adapted.id !== enemy.stance) {
            this.applyBossStanceVisual(enemy, adapted.id);
            this.spawnShockwave(enemy.x, enemy.y, adapted.auraHex, 3.6);
            this.emitHud(true);
          }
        }

        // Dynamic weaving & phase-scaled flight
        const stanceSpeed =
          (enemy.stance === 'sky_repulsor' ? 1.32 : 1.0) * (1 + (enemy.bossPhase - 1) * 0.24);
        const targetY = isFinal
          ? enemy.baseY
          : Math.max(enemy.baseY, this.cameraY + 3.4);
        enemy.baseY = THREE.MathUtils.damp(enemy.baseY, targetY, 2.2, wDt);
        enemy.x = Math.sin(this.time * enemy.speed * stanceSpeed * threatMult) * enemy.range;
        enemy.y =
          enemy.baseY +
          Math.sin(this.time * (isFinal && enemy.bossPhase >= 2 ? 3.8 : 2.6)) *
            (isFinal ? 0.95 : 0.55);

        const rStance = enemy.mesh.getObjectByName('stanceRing');
        const rA = enemy.mesh.getObjectByName('spinRing');
        const rB = enemy.mesh.getObjectByName('spinRingB');
        if (rStance) rStance.rotation.z += wDt * (2.6 + enemy.bossPhase * 0.8);
        if (rA) rA.rotation.x += wDt * 2.8;
        if (rB) rB.rotation.y -= wDt * 3.4;

        // Predictive Trajectory Aiming + Sightline Telegraph
        const projSpeed = 7.8 + this.threatLevel * 0.24 + (enemy.bossPhase - 1) * 0.85;
        const aim = this.director.computePredictiveAim(
          enemy.x,
          enemy.y,
          this.px,
          this.py + 0.55,
          this.vx,
          this.vy,
          projSpeed,
          isFinal ? 0.92 : 0.8
        );

        const effectiveDt =
          enemy.stance === 'temporal_anchor' && this.chronoTimer > 0 ? wDt * 1.55 : wDt;
        enemy.fireCooldown -= effectiveDt;

        if (enemy.fireCooldown <= 0.65 && enemy.fireCooldown > 0 && enemy.laserBeam) {
          const dxL = aim.leadX - enemy.x;
          const dyL = aim.leadY - enemy.y;
          const len = Math.max(0.2, Math.hypot(dxL, dyL));
          enemy.laserBeam.visible = true;
          enemy.laserBeam.position.set(enemy.x + dxL / 2, enemy.y + dyL / 2, 0);
          enemy.laserBeam.rotation.z = Math.atan2(dyL, dxL);
          enemy.laserBeam.scale.set(len, 1, 1);
        } else if (enemy.fireCooldown <= 0) {
          if (enemy.laserBeam) enemy.laserBeam.visible = false;
          const baseCd = isFinal
            ? Math.max(1.05, 1.95 - (enemy.bossPhase - 1) * 0.35)
            : Math.max(1.35, 2.35 - this.threatLevel * 0.08);
          enemy.fireCooldown =
            enemy.stance === 'temporal_anchor' ? baseCd * 0.82 : baseCd;

          // Stance-specific predictive firing patterns
          let angles: number[] = [-0.24, 0, 0.24];
          if (enemy.stance === 'temporal_anchor' || (isFinal && enemy.bossPhase >= 2)) {
            angles = [-0.42, -0.21, 0, 0.21, 0.42];
          } else if (enemy.stance === 'aegis_parry') {
            angles = [-0.14, 0, 0.14];
            // Add flanking horizontal snare bolts
            this.fireDirectionalProjectile(enemy.x, enemy.y, 0, projSpeed * 0.85);
            this.fireDirectionalProjectile(enemy.x, enemy.y, Math.PI, projSpeed * 0.85);
          }

          for (const off of angles) {
            this.fireDirectionalProjectile(enemy.x, enemy.y, aim.angle + off, projSpeed);
          }
          if (isFinal && enemy.bossPhase === 3) {
            // Radial solar nova ring bursts on Phase 3
            for (let k = 0; k < 6; k++) {
              this.fireDirectionalProjectile(
                enemy.x,
                enemy.y,
                this.time + (k / 6) * Math.PI * 2,
                projSpeed * 0.72
              );
            }
          }
          this.sound.playLaserFire();
          this.spawnShockwave(enemy.x, enemy.y, BOSS_STANCES[enemy.stance].auraHex, 2.6);
        }
      } else if (enemy.archetype === 'wisp') {
        enemy.x = enemy.baseX + Math.sin(this.time * enemy.speed * threatMult + enemy.phase) * enemy.range;
        enemy.y = enemy.baseY + Math.sin(this.time * 4 + enemy.phase) * 0.25;
      } else if (enemy.archetype === 'sentinel') {
        enemy.x = enemy.baseX + Math.sin(this.time * 0.9 * threatMult + enemy.phase) * enemy.range;
        enemy.y = enemy.baseY + Math.sin(this.time * 2.4 + enemy.phase) * 0.2;
        const spinRing = enemy.mesh.getObjectByName('spinRing');
        if (spinRing) spinRing.rotation.z += wDt * 2.2;

        // Sentinel lock-on predictive laser telegraph & plasma shot
        const distToHero = Math.hypot(this.px - enemy.x, this.py + 0.6 - enemy.y);
        if (distToHero < 12.2) {
          enemy.fireCooldown -= wDt;
          if (enemy.fireCooldown <= 0.85 && enemy.fireCooldown > 0) {
            if (enemy.laserBeam) {
              const spd = 7.4 + (this.threatLevel - 1) * 0.26;
              const aim = this.director.computePredictiveAim(
                enemy.x,
                enemy.y,
                this.px,
                this.py + 0.55,
                this.vx,
                this.vy,
                spd,
                this.floor >= 45 ? 0.7 : 0.35
              );
              const dxL = aim.leadX - enemy.x;
              const dyL = aim.leadY - enemy.y;
              const len = Math.max(0.2, Math.hypot(dxL, dyL));
              enemy.laserBeam.visible = true;
              enemy.laserBeam.position.set(enemy.x + dxL / 2, enemy.y + dyL / 2, 0);
              enemy.laserBeam.rotation.z = Math.atan2(dyL, dxL);
              enemy.laserBeam.scale.set(len, 1, 1);
            }
          } else if (enemy.fireCooldown <= 0) {
            if (enemy.laserBeam) enemy.laserBeam.visible = false;
            enemy.fireCooldown = Math.max(1.4, rand(2.4, 3.3) - (this.threatLevel - 1) * 0.12);
            this.fireSentinelProjectile(enemy);
          }
        } else if (enemy.laserBeam) {
          enemy.laserBeam.visible = false;
        }
      } else if (enemy.archetype === 'stalker') {
        const dx = this.px - enemy.x;
        const distY = Math.abs(this.py - enemy.y);
        if (distY < 6.0) {
          enemy.x = clamp(
            enemy.x + Math.sign(dx) * Math.min(Math.abs(dx), 3.8 * threatMult * wDt),
            -PLAY_LIMIT_X,
            PLAY_LIMIT_X
          );
        } else {
          enemy.x = enemy.baseX + Math.sin(this.time * enemy.speed * threatMult + enemy.phase) * enemy.range;
        }
        enemy.y = enemy.baseY + Math.cos(this.time * 3.2 + enemy.phase) * 0.35;
      }

      enemy.mesh.position.set(enemy.x, enemy.y, 0);

      // Collision with Hero
      const dx = this.px - enemy.x;
      const dy = this.py + 0.55 - enemy.y;
      if (Math.hypot(dx, dy) < enemy.radius + 0.54) {
        const isStomp = this.vy < 0 && prevHeroY >= enemy.y + 0.1;
        const isDashing = this.dashTimer > 0;
        const isSlamming = this.slamActive;

        if (isStomp || isDashing || isSlamming) {
          const hitSource: AbilityTrackKey = isSlamming
            ? 'slam'
            : isDashing
              ? 'dash'
              : 'stomp';
          if (hitSource === 'stomp') this.director.recordAbilityUse('stomp', this.time);
          this.airChain += 1;
          const chainBounceBoost = 1 + Math.min(0.22, (this.airChain - 1) * 0.055);
          if (this.airChain >= 2) {
            const chainPts = Math.round(this.airChain * 55 * this.director.getStyleMultiplier());
            this.score += chainPts;
            this.addFury(6);
            this.rewardStyle(38, enemy.x, enemy.y + 0.8);
            this.spawnPopup(enemy.x, enemy.y + 0.9, `AIR x${this.airChain}!`, '#38BDF8', `+${chainPts}`);
          }
          this.damageOrDefeatEnemy(enemy, hitSource, isSlamming ? 2 : 1);
          if (isStomp || isSlamming) {
            this.slamActive = false;
            this.vy =
              STOMP_BOUNCE_VEL *
              (this.hasRelic('titan_spring') ? 1.15 : 1.0) *
              chainBounceBoost;
            this.jumpsUsed = 0;
            this.scaleX = 1.35;
            this.scaleY = 0.7;
          }
        } else {
          this.vy = 11.5;
          this.vx = dx >= 0 ? 7.5 : -7.5;
          const name =
            enemy.archetype === 'warden' || enemy.archetype === 'sovereign_boss'
              ? enemy.wardenName ?? 'Spire Warden'
              : enemy.archetype === 'sentinel'
                ? 'Ember Sentinel'
                : enemy.archetype === 'stalker'
                  ? 'Void Stalker'
                  : 'Cinder Wisp';
          this.damagePlayer(name);
        }
      }
    }

    // Update projectiles: Solar Parry Homing Counter-Bolts + Solar Graze Close-Dodge
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const stepDt = pr.isDeflected ? Math.max(wDt, 0.014) : wDt;
      pr.life -= stepDt;

      // Homing steering for Solar Parried golden counter-bolts
      if (pr.isDeflected) {
        let nearest: EnemyEntity | null = null;
        let bestD = 18;
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const d = Math.hypot(enemy.x - pr.x, enemy.y - pr.y);
          if (d < bestD) {
            bestD = d;
            nearest = enemy;
          }
        }
        if (nearest) {
          const toX = nearest.x - pr.x;
          const toY = nearest.y - pr.y;
          const len = Math.max(0.01, Math.hypot(toX, toY));
          pr.vx = THREE.MathUtils.damp(pr.vx, (toX / len) * 19.5, 10, stepDt);
          pr.vy = THREE.MathUtils.damp(pr.vy, (toY / len) * 19.5, 10, stepDt);
        }
      }

      pr.x += pr.vx * stepDt;
      pr.y += pr.vy * stepDt;
      pr.mesh.position.set(pr.x, pr.y, 0);
      pr.mesh.rotation.z += stepDt * (pr.isDeflected ? 14 : 8);

      if (
        pr.life <= 0 ||
        Math.abs(pr.x) > SHAFT_HALF_W + 1.5 ||
        Math.abs(pr.y - this.cameraY) > 16
      ) {
        this.worldGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.isDeflected) {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (Math.hypot(enemy.x - pr.x, enemy.y - pr.y) < enemy.radius + 0.55) {
            pr.life = 0;
            this.spawnPopup(enemy.x, enemy.y + 0.8, 'PARRY HIT!', '#FDE047', '2x DMG', 1.12);
            this.spawnShockwave(pr.x, pr.y, 0xfde047, 3.0);
            this.burstParticles(pr.x, pr.y, 16, 0xfde047, 3, 10, -4);
            this.damageOrDefeatEnemy(enemy, 'dash', 2);
            break;
          }
        }
        continue;
      }

      const projDist = Math.hypot(this.px - pr.x, this.py + 0.55 - pr.y);
      if (this.parryTimer > 0 && projDist < 2.25) {
        // Active Grounded Solar Parry Pulse deflects projectiles generously
        this.deflectProjectile(pr);
      } else if (projDist < 0.72) {
        if (this.dashTimer > 0 || this.slamActive || this.tetherTimer > 0) {
          // SOLAR PARRY: convert enemy projectile into a golden homing counter-bolt!
          this.deflectProjectile(pr);
        } else {
          pr.life = 0;
          this.damagePlayer('Sentinel Plasma');
        }
      } else if (!pr.grazed && projDist < 1.42 && (!this.onGround || this.dashTimer > 0)) {
        // Clutch Solar Graze Dodge: rewards bold aerial evasion!
        pr.grazed = true;
        this.grazeCount += 1;
        const grazePts = Math.round(120 * this.director.getStyleMultiplier());
        this.score += grazePts;
        this.addFury(15);
        this.dashCooldown = Math.max(0, this.dashCooldown - 0.75);
        this.director.recordEnemyCrushed(false);
        this.rewardStyle(45, this.px, this.py + 1.1);
        this.spawnPopup(this.px, this.py + 1.1, 'GRAZE!', '#38BDF8', `+${grazePts}`);
        this.sound.playGraze();
        this.spawnShockwave(this.px, this.py + 0.55, 0x38bdf8, 2.1);
        this.burstParticles(pr.x, pr.y, 10, 0x38bdf8, 2, 7, -2);
      }
    }
  }

  private deflectProjectile(pr: ProjectileEntity): void {
    if (pr.isDeflected) return;
    pr.isDeflected = true;
    pr.grazed = true;
    pr.life = 2.6;
    pr.mesh.material = this.palette.emberOuterMat;
    pr.mesh.scale.setScalar(1.45);

    // Aim immediately toward nearest live enemy or launch upward
    let target: EnemyEntity | null = null;
    let bestD = 18;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.x - pr.x, enemy.y - pr.y);
      if (d < bestD) {
        bestD = d;
        target = enemy;
      }
    }
    if (target) {
      const dx = target.x - pr.x;
      const dy = target.y - pr.y;
      const len = Math.max(0.01, Math.hypot(dx, dy));
      pr.vx = (dx / len) * 19.0;
      pr.vy = (dy / len) * 19.0;
    } else {
      pr.vx = -pr.vx * 1.6;
      pr.vy = Math.max(14, -pr.vy * 1.6);
    }

    this.parriesLanded += 1;
    this.advanceDirective('slams_parries', 1);
    const parryPts = Math.round(160 * this.director.getStyleMultiplier() * this.getScoreMult());
    this.score += parryPts;
    this.addFury(16);
    if ((this.profile.upgrades.thrusters ?? 0) >= 5) {
      this.dashCooldown = Math.max(0, this.dashCooldown * 0.5);
    } else {
      this.dashCooldown = Math.max(0, this.dashCooldown - 0.9);
    }
    this.rewardStyle(75, pr.x, pr.y + 0.6);
    this.spawnPopup(pr.x, pr.y + 0.7, 'SOLAR PARRY!', '#FDE047', `+${parryPts}`, 1.12);
    this.sound.playLockOnStrike();
    this.triggerHitstop(0.032);
    this.spawnShockwave(pr.x, pr.y, 0xfde047, 2.8);
    this.burstParticles(pr.x, pr.y, 14, 0xfde047, 3, 9, -2);
  }

  private fireDirectionalProjectile(x: number, y: number, angle: number, spd: number): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      this.palette.projectileMat
    );
    mesh.position.set(x, y, 0);
    this.worldGroup.add(mesh);
    this.projectiles.push({
      id: this.nextId++,
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 3.2,
      mesh,
    });
  }

  private fireSentinelProjectile(enemy: EnemyEntity): void {
    const spd = 7.4 + (this.threatLevel - 1) * 0.26;
    const aim = this.director.computePredictiveAim(
      enemy.x,
      enemy.y,
      this.px,
      this.py + 0.55,
      this.vx,
      this.vy,
      spd,
      this.floor >= 45 ? 0.72 : 0.35
    );
    if (this.threatLevel >= 5) {
      this.fireDirectionalProjectile(enemy.x, enemy.y, aim.angle - 0.14, spd);
      this.fireDirectionalProjectile(enemy.x, enemy.y, aim.angle + 0.14, spd);
    } else {
      this.fireDirectionalProjectile(enemy.x, enemy.y, aim.angle, spd);
    }
    this.sound.playLaserFire();
  }

  private damageOrDefeatEnemy(enemy: EnemyEntity, source: AbilityTrackKey, dmg = 1): void {
    if (!enemy.alive || enemy.hitCooldown > 0) return;

    const isBossType = enemy.archetype === 'warden' || enemy.archetype === 'sovereign_boss';
    let finalDmg = dmg;
    let isCounterCrit = false;

    if (isBossType) {
      const stanceMeta = BOSS_STANCES[enemy.stance];
      if (stanceMeta.vulnerableTo.includes(source)) {
        finalDmg = Math.max(2, dmg * 2);
        isCounterCrit = true;
      }
      enemy.hitsSinceAdapt += 1;
      if (enemy.hitsSinceAdapt >= 2) {
        enemy.hitsSinceAdapt = 0;
        const nextStance = this.director.selectAdaptiveBossStance(enemy.stance);
        this.applyBossStanceVisual(enemy, nextStance.id);
        enemy.stanceTimer = 6.0;
      }
    }

    enemy.hp -= finalDmg;
    if (isCounterCrit) {
      this.rewardStyle(90, enemy.x, enemy.y + 0.9);
      this.spawnPopup(enemy.x, enemy.y + 1.0, 'COUNTER 2x!', '#FDE047', 'STANCE BREAK', 1.15);
    }
    if (enemy.hp > 0) {
      enemy.hitCooldown = 0.28;
      this.sound.playWispStomp();
      this.triggerHitstop(isCounterCrit ? 0.055 : 0.04);
      this.addShake(isCounterCrit ? 0.5 : 0.34);
      this.addFury(isCounterCrit ? 18 : 12);
      this.spawnShockwave(enemy.x, enemy.y, isCounterCrit ? 0xfde047 : 0xff6b1a, isCounterCrit ? 3.4 : 2.4);
      this.burstParticles(enemy.x, enemy.y, isCounterCrit ? 22 : 14, 0xfde047, 3, 10, -6);
      this.emitHud(true);
      return;
    }
    this.defeatEnemy(enemy, source !== 'stomp');
  }

  private defeatEnemy(enemy: EnemyEntity, fromAbility: boolean): void {
    enemy.alive = false;
    enemy.mesh.visible = false;
    if (enemy.laserBeam) enemy.laserBeam.visible = false;

    const isFinalBoss = enemy.archetype === 'sovereign_boss';
    const isWarden = enemy.archetype === 'warden' || isFinalBoss;
    this.enemiesCrushed += 1;
    this.advanceDirective('enemies', 1);
    if (isWarden) this.wardensSlain += 1;
    this.director.recordEnemyCrushed(isWarden);

    // Thrusters Lv 5 Capstone: Twin Ignition refunds 50% Dash cooldown on any defeat
    if ((this.profile.upgrades.thrusters ?? 0) >= 5 && this.dashCooldown > 0) {
      this.dashCooldown *= 0.5;
    }

    const zoneDef = getZoneForFloor(this.floor);
    const eclipseZoneMult = zoneDef.mutator === 'eclipse_shroud' ? 1.35 : 1.0;
    const scoreMult =
      (this.floor >= 56 ? 2 : this.floor >= 23 ? 1.5 : 1) *
      (this.isFeverActive() ? 1.5 : 1) *
      (this.activeEvent === 'eclipse' ? 2 : 1) *
      eclipseZoneMult *
      this.director.getStyleMultiplier() *
      this.getScoreMult();
    const basePts = isFinalBoss ? 1200 : isWarden ? 360 : enemy.archetype === 'wisp' ? 35 : 55;
    const pts = Math.round(basePts * scoreMult);
    this.score += pts;
    this.embers += isFinalBoss ? 28 : isWarden ? 12 : 2;
    this.addFury(isWarden ? 45 : 18);

    if (this.hasRelic('vampiric_stomp')) {
      this.vampiricCounter += 1;
      if (this.vampiricCounter >= 3) {
        this.vampiricCounter = 0;
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        this.addFury(25);
        this.spawnPopup(this.px, this.py + 1.5, '+1 HEART', '#34D399', 'SANGUINE');
      }
    }

    if (isFinalBoss) {
      this.sound.playWardenDefeat();
      this.triggerHitstop(0.1);
      this.addShake(0.95);
      this.spawnShockwave(enemy.x, enemy.y, 0xfde047, 8.5);
      this.burstParticles(enemy.x, enemy.y, 64, 0xfde047, 5, 18, -4);
      this.triggerVictory();
      return;
    }

    if (isWarden) {
      this.sound.playWardenDefeat();
      this.triggerHitstop(0.075);
      this.addShake(0.75);
      this.spawnShockwave(enemy.x, enemy.y, 0xfde047, 6.2);
      this.burstParticles(enemy.x, enemy.y, 44, 0xfde047, 5, 16, -6);
      this.showBanner(
        `${enemy.wardenName ?? 'Warden'} Vanquished`,
        '+12 Embers & Mythic Relic Bounty',
        '#FDE047'
      );
      this.openRelicDraft('WARDEN BOUNTY');
    } else {
      this.sound.playWispStomp();
      if (!fromAbility) {
        this.triggerHitstop(0.045);
        this.addShake(0.32);
      }
      this.spawnShockwave(enemy.x, enemy.y, 0xfde047, 2.8);
      this.burstParticles(enemy.x, enemy.y, 18, 0xff6b1a, 3, 10, -8);
      this.emitHud(true);
    }
  }

  private addFury(amount: number): void {
    const zoneDef = getZoneForFloor(this.floor);
    const clutchBonus = this.hearts === 1 ? 1.35 : 1.0;
    const crucibleMult = 1 + (this.profile.upgrades.crucible ?? 0) * 0.15;
    const masteryFuryMult = this.getForgeMasteryLevel() >= 40 ? 1.25 : 1.0;
    const mult =
      (this.hasRelic('nova_amplifier') ? 1.45 : 1) *
      (this.activeEvent === 'eclipse' ? 1.5 : 1) *
      (zoneDef.mutator === 'eclipse_shroud' ? 1.3 : 1) *
      clutchBonus *
      crucibleMult *
      masteryFuryMult;
    this.fury = Math.min(100, this.fury + amount * mult);
  }

  private collectItem(item: CollectibleEntity): void {
    item.taken = true;
    item.mesh.visible = false;

    if (item.kind === 'ember') {
      const comboLvl = this.profile.upgrades.combo ?? 0;
      this.combo += 1;
      this.comboTimer = 2.6 + comboLvl * 0.75;
      this.maxComboReached = Math.max(this.maxComboReached, this.combo);

      const greedBonus = this.hasRelic('golden_greed') && Math.random() < 0.25 ? 1 : 0;
      const emberGain = (this.blessing === 'surge' ? 2 : 1) + greedBonus;
      this.embers += emberGain;
      this.advanceDirective('embers', emberGain);
      this.advanceDirective('combo', this.combo, true);

      // Vault Fortune Lv 5 Capstone: Golden Tithe (every 20 Embers erupts +5 Embers & +15% Fury)
      if ((this.profile.upgrades.fortune ?? 0) >= 5) {
        this.goldenTitheCount += emberGain;
        if (this.goldenTitheCount >= 20) {
          this.goldenTitheCount -= 20;
          this.embers += 5;
          this.addFury(15);
          this.spawnPopup(item.x, item.y + 1.0, 'GOLDEN TITHE!', '#34D399', '+5 EMBERS · +15% FURY', 1.08);
          this.spawnShockwave(item.x, item.y, 0x34d399, 3.0);
        }
      }

      const marketMult = this.floor >= 3 ? 1.5 : 1;
      const throneMult = this.floor >= 5 ? 2 : 1;
      const feverMult = this.isFeverActive() ? 1.5 : 1;
      const greedMult = this.hasRelic('golden_greed') ? 1.5 : 1;
      const eclipseMult = this.activeEvent === 'eclipse' ? 2 : 1;
      const pts = Math.round(
        (12 + Math.min(this.combo - 1, 8) * 3) *
          marketMult *
          throneMult *
          feverMult *
          greedMult *
          eclipseMult *
          this.director.getStyleMultiplier() *
          this.getScoreMult()
      );
      this.score += pts;
      this.addFury(8);
      this.rewardStyle(14 + Math.min(16, this.combo * 1.5), item.x, item.y + 0.5);
      this.sound.playEmber(this.combo);
      const feverTrigger = comboLvl >= 5 ? 4 : 5;
      if (this.combo === feverTrigger || this.combo === 10 || this.combo === 15) {
        this.sound.playComboMilestone(this.combo);
        this.spawnPopup(item.x, item.y + 0.9, `${this.combo}x FEVER!`, '#FDE047', undefined, 1.08);
      }
      this.burstParticles(item.x, item.y, 10, 0xfde047, 2, 7, -6);
    } else if (item.kind === 'blessing' && item.blessingKind) {
      this.grantBlessing(item.blessingKind);
      this.burstParticles(item.x, item.y, 16, 0x38bdf8, 3, 8, -4);
      this.spawnShockwave(item.x, item.y, 0x38bdf8, 2.5);
    }
  }

  private grantBlessing(kind: BlessingKind): void {
    const dur = this.floor >= 4 ? 12 : 8;
    this.blessing = kind;
    this.blessingTime = dur;
    this.blessingMaxTime = dur;
    this.sound.playBlessing();
    this.emitHud(true);
  }

  private claimFloor(newFloor: number): void {
    this.floor = newFloor;
    this.advanceDirective('climb_floors', Math.max(0, newFloor - this.directiveBaseFloor), true);

    // Shatter the 3D Personal Best Beacon Ring when climbing past previous highest floor!
    if (!this.recordFloorBroken && this.recordFloorTarget >= 2 && newFloor > this.recordFloorTarget) {
      this.recordFloorBroken = true;
      this.isNewRecordFloor = true;
      this.recordBeaconGroup.visible = false;
      this.score += Math.round(200 * this.getScoreMult());
      this.addFury(20);
      this.sound.playEightyEighthFanfare();
      this.addShake(0.32);
      this.spawnShockwave(this.px, this.py + 0.6, 0xfde047, 5.8);
      this.burstParticles(this.px, this.py + 0.6, 36, 0xfde047, 4, 15, -5);
      this.spawnPopup(
        this.px,
        this.py + 1.8,
        `NEW RECORD FLOOR ${newFloor}!`,
        '#FDE047',
        '+200 SCORE · +20% FURY',
        1.26
      );
    }

    const zoneDef = getZoneForFloor(newFloor);

    // Floor 88 Campaign Final Boss Arena Trigger!
    if (this.mode === 'campaign' && newFloor >= TARGET_FLOOR && !this.finalBossSpawned) {
      this.spawnFloor88FinalBoss();
      return;
    }

    // Zone Transition (every 11 floors: F12, F23, F34, F45, F56, F67, F78)
    if (zoneDef.zone > this.currentZoneIndex) {
      this.currentZoneIndex = zoneDef.zone;
      this.sound.playDistrictClaim(zoneDef.zone);
      this.triggerHitstop(0.055);
      this.addShake(0.45);
      this.spawnShockwave(this.px, this.py + 0.6, 0xfde047, 5.2);
      this.burstParticles(this.px, this.py + 0.6, 28, 0xfde047, 4, 12, -6);

      if (zoneDef.zone === 2) {
        this.maxHearts += 1;
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
      } else if (zoneDef.zone === 4 || zoneDef.zone === 7) {
        this.grantBlessing('shield');
      }

      // Heartstone Vitality Lv 5 Capstone: Immortal Hearth heals +1 Heart every new Zone
      if ((this.profile.upgrades.vitality ?? 0) >= 5 && this.hearts < this.maxHearts) {
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        this.spawnPopup(this.px, this.py + 1.5, 'IMMORTAL HEARTH +1', '#FB7185', undefined, 1.05);
      }

      // Adaptive Spire Warden encounters at Zones 3, 5, 7 (or every zone transition in Iron Sovereign)
      const shouldSpawnWarden =
        this.trial === 'iron_sovereign'
          ? zoneDef.zone >= 2
          : zoneDef.zone === 3 || zoneDef.zone === 5 || zoneDef.zone === 7;
      if (shouldSpawnWarden) {
        this.spawnSpireWarden(newFloor);
      }

      const label = `Zone ${zoneDef.zone} · ${zoneDef.name}`;
      const sub = `Mutator: ${zoneDef.mutatorLabel} · ${zoneDef.perkLabel}`;
      this.showBanner(label, sub, zoneDef.accentColor);
      this.openRelicDraft(label);
      return;
    }

    // Endless Spire milestone wardens & relic drafts beyond Floor 88
    if (this.mode === 'endless' && newFloor > TARGET_FLOOR && newFloor % 11 === 0) {
      this.sound.playDistrictClaim(8);
      this.spawnSpireWarden(newFloor);
      this.openRelicDraft(`Endless Floor ${newFloor}`);
      return;
    }

    this.emitHud(true);
  }

  private openRelicDraft(sourceTitle: string): void {
    const pool = RELICS.filter((r) => !this.activeRelics.includes(r.id));
    if (pool.length === 0) {
      this.score += 250;
      this.emitHud(true);
      return;
    }
    // Shuffle & pick up to 3 distinct relics
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.draftChoices = shuffled.slice(0, 3);
    this.phase = 'relic_draft';
    this.clearInputs();
    this.showBanner(sourceTitle, 'Choose a Kingdom Relic to forge into your ascent', '#FDE047');
    this.emitHud(true);
  }

  private damagePlayer(source: string): void {
    if (this.invincible > 0) return;

    const graceMult = 1 + (this.profile.upgrades.vitality ?? 0) * 0.06;
    if (this.blessing === 'shield') {
      this.blessing = null;
      this.blessingTime = 0;
      this.invincible = 1.1 * graceMult;
      this.sound.playShieldBreak();
      this.triggerHitstop(0.05);
      this.addShake(0.38);
      this.spawnShockwave(this.px, this.py + 0.6, 0x38bdf8, 3.6);
      this.burstParticles(this.px, this.py + 0.6, 18, 0x38bdf8, 3, 9, -8);
      this.emitHud(true);
      return;
    }

    this.hearts -= 1;
    this.combo = 0;
    this.director.recordPlayerHit();
    this.lastAnnouncedStyleRank = this.director.getStyleRank();
    this.invincible = 1.5 * graceMult;
    this.hitFlash = 0.25;
    this.sound.playHit();
    this.triggerHitstop(0.06);
    this.addShake(0.6);
    this.burstParticles(this.px, this.py + 0.6, 20, 0xef4444, 3, 10, -12);

    if (this.hearts <= 0) {
      this.triggerDefeat(source);
    } else {
      if (this.hearts === 1) {
        this.spawnPopup(this.px, this.py + 1.5, 'CLUTCH FOCUS!', '#FB7185', '+35% FURY');
      }
      this.emitHud(true);
    }
  }

  private handleAbyssFall(): void {
    this.hearts -= 1;
    this.combo = 0;
    this.sound.playHit();
    this.addShake(0.55);

    if (this.hearts <= 0) {
      this.triggerDefeat('Fell into the abyss');
      return;
    }

    // Respawn on safest visible platform or conjure a Sanctuary ledge
    const candidates = this.platforms.filter(
      (pl) =>
        pl.kind !== 'spike' &&
        (pl.kind !== 'crumble' || pl.crumbleState !== 'gone') &&
        pl.y > this.cameraY - 5.5 &&
        pl.y < this.cameraY + 3.5
    );

    let rx = clamp(this.lastSafeX, -4, 4);
    let ry = this.cameraY - 1.5;
    if (candidates.length > 0) {
      candidates.sort((a, b) => Math.abs(a.y - this.cameraY) - Math.abs(b.y - this.cameraY));
      rx = candidates[0].x;
      ry = candidates[0].y;
    } else {
      const sMesh = createPlatformMesh('normal', 4.2, this.palette);
      sMesh.position.set(0, ry, 0);
      this.worldGroup.add(sMesh);
      this.platforms.push({
        id: this.nextId++,
        x: 0,
        y: ry,
        w: 4.2,
        kind: 'normal',
        baseX: 0,
        range: 0,
        speed: 0,
        phase: 0,
        prevX: 0,
        crumbleState: 'solid',
        crumbleTimer: 0,
        shrineUsed: false,
        mesh: sMesh,
      });
      rx = 0;
    }

    this.px = rx;
    this.py = ry + 0.4;
    this.vx = 0;
    this.vy = 11.5;
    this.jumpsUsed = 0;
    this.invincible = 1.8;
    this.hitFlash = 0.22;
    this.spawnShockwave(rx, ry + 0.4, 0xf59e0b, 3.2);
    this.burstParticles(rx, ry + 0.4, 16, 0xf59e0b, 3, 8, -8);
    this.emitHud(true);
  }

  private getTrialMultiplier(): number {
    return TRIALS.find((t) => t.id === this.trial)?.rewardMultiplier ?? 1.0;
  }

  private triggerVictory(): void {
    this.phase = 'victory';
    this.clearInputs();
    this.sound.playVictory();
    this.spawnShockwave(this.px, this.py + 0.8, 0xfde047, 7.5);
    this.burstParticles(this.px, this.py + 0.8, 50, 0xfde047, 5, 16, -6);

    this.runGrade = this.director.computeRunGrade({
      won: true,
      floor: this.floor,
      startFloor: this.startFloor,
      elapsedSeconds: this.elapsedSeconds,
      enemiesCrushed: this.enemiesCrushed,
      wardensSlain: this.wardensSlain,
      parriesLanded: this.parriesLanded,
      grazeCount: this.grazeCount,
      maxCombo: this.maxComboReached,
    });

    const {
      updated,
      completedContracts,
      completedDailyQuests,
      totalBanked,
      isNewBestScore,
      isNewRecordFloor,
      xpEarned,
      rankedUpTo,
    } = commitRunToProfile(this.profile, {
      mode: this.mode,
      score: this.score,
      embers: this.embers,
      floor: this.floor,
      enemiesCrushed: this.enemiesCrushed,
      wardensSlain: this.wardensSlain,
      slamsLanded: this.slamsLanded,
      tethersUsed: this.tethersUsed,
      parriesLanded: this.parriesLanded,
      directivesCompleted: this.directivesCompleted,
      maxCombo: this.maxComboReached,
      novasUsed: this.novasUsed,
      trialMultiplier: this.getTrialMultiplier(),
      peakStyleRank: this.runGrade.peakStyleRank,
      won: true,
    });
    this.profile = updated;
    this.runBankedEmbers = totalBanked;
    this.newlyCompletedContracts = completedContracts;
    this.newlyCompletedDailyQuests = completedDailyQuests;
    this.runXpEarned = xpEarned;
    this.runRankedUpTo = rankedUpTo;
    this.isNewBestScore = isNewBestScore;
    this.isNewRecordFloor = this.isNewRecordFloor || isNewRecordFloor;
    this.onProfileChange(updated);
    this.emitHud(true);
  }

  private triggerDefeat(cause: string): void {
    this.phase = 'defeat';
    this.causeOfDefeat = cause;
    this.clearInputs();
    this.sound.playDefeat();

    this.runGrade = this.director.computeRunGrade({
      won: false,
      floor: this.floor,
      startFloor: this.startFloor,
      elapsedSeconds: this.elapsedSeconds,
      enemiesCrushed: this.enemiesCrushed,
      wardensSlain: this.wardensSlain,
      parriesLanded: this.parriesLanded,
      grazeCount: this.grazeCount,
      maxCombo: this.maxComboReached,
    });

    const {
      updated,
      completedContracts,
      completedDailyQuests,
      totalBanked,
      isNewBestScore,
      isNewRecordFloor,
      xpEarned,
      rankedUpTo,
    } = commitRunToProfile(this.profile, {
      mode: this.mode,
      score: this.score,
      embers: this.embers,
      floor: this.floor,
      enemiesCrushed: this.enemiesCrushed,
      wardensSlain: this.wardensSlain,
      slamsLanded: this.slamsLanded,
      tethersUsed: this.tethersUsed,
      parriesLanded: this.parriesLanded,
      directivesCompleted: this.directivesCompleted,
      maxCombo: this.maxComboReached,
      novasUsed: this.novasUsed,
      trialMultiplier: this.getTrialMultiplier(),
      peakStyleRank: this.runGrade.peakStyleRank,
      won: false,
    });
    this.profile = updated;
    this.runBankedEmbers = totalBanked;
    this.newlyCompletedContracts = completedContracts;
    this.newlyCompletedDailyQuests = completedDailyQuests;
    this.runXpEarned = xpEarned;
    this.runRankedUpTo = rankedUpTo;
    this.isNewBestScore = isNewBestScore;
    this.isNewRecordFloor = this.isNewRecordFloor || isNewRecordFloor;
    this.onProfileChange(updated);
    this.emitHud(true);
  }

  private pruneBelow(minY: number): void {
    for (let i = this.platforms.length - 1; i >= 0; i--) {
      if (this.platforms[i].y < minY) {
        const pl = this.platforms[i];
        this.worldGroup.remove(pl.mesh);
        if (pl.trackLine) this.worldGroup.remove(pl.trackLine);
        this.platforms.splice(i, 1);
      }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].taken || this.items[i].y < minY) {
        this.worldGroup.remove(this.items[i].mesh);
        this.items.splice(i, 1);
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive || this.enemies[i].y < minY) {
        const enemy = this.enemies[i];
        this.worldGroup.remove(enemy.mesh);
        if (enemy.laserBeam) this.worldGroup.remove(enemy.laserBeam);
        this.enemies.splice(i, 1);
      }
    }
  }

  // ==================== VISUAL SYNC & CAMERA ====================

  private syncHeroVisuals(dt: number): void {
    const rig = this.heroRig;
    rig.root.position.set(this.px, this.py, 0);

    // Invulnerability flicker
    const visible =
      this.invincible <= 0 || this.hitFlash > 0 || Math.floor(this.time * 18) % 2 === 0;
    rig.root.visible = visible;

    rig.bodyGroup.scale.set(this.scaleX, this.scaleY, this.scaleX);
    // Expressive agile bank tilt into horizontal velocity & active glide/dash steering
    const bankMult = this.gliding ? 0.036 : this.dashTimer > 0 ? 0.022 : 0.028;
    const targetRotZ = clamp(-this.vx * bankMult, -0.42, 0.42);
    const targetRotY = this.facing * 0.26;
    rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, targetRotZ, 14, dt);
    rig.bodyGroup.rotation.y = THREE.MathUtils.damp(rig.bodyGroup.rotation.y, targetRotY, 13, dt);

    // Flickering flame plumes
    const f1 = 1 + Math.sin(this.time * 22) * 0.14;
    const f2 = 1 + Math.cos(this.time * 19 + 1.1) * 0.16;
    rig.flameMain.scale.set(1, f1, 1);
    rig.flameSideL.scale.set(1, f2, 1);
    rig.flameSideR.scale.set(1, 2 - f2, 1);

    // Hit flash tint vs Fever gold boost
    if (this.hitFlash > 0) {
      rig.outerFlameMat.emissive.setHex(0xffffff);
      rig.outerFlameMat.emissiveIntensity = 3.2;
    } else if (this.combo >= 5) {
      rig.outerFlameMat.emissive.setHex(0xfde047);
      rig.outerFlameMat.emissiveIntensity = 2.6;
    } else {
      rig.outerFlameMat.emissive.setHex(0xff6b1a);
      rig.outerFlameMat.emissiveIntensity = 1.9;
    }

    // Crown & Shield & Fever rings
    rig.crownGroup.visible = this.floor >= TARGET_FLOOR || (this.phase === 'title' && this.profile.victories > 0);
    if (rig.crownGroup.visible) {
      rig.crownGroup.rotation.y += dt * 1.4;
      rig.crownGroup.position.y = 1.48 + Math.sin(this.time * 3.5) * 0.06;
    }

    const shielded = this.blessing === 'shield';
    rig.shieldRingA.visible = shielded;
    rig.shieldRingB.visible = shielded;
    if (shielded) {
      rig.shieldRingA.rotation.y += dt * 2.6;
      rig.shieldRingA.rotation.x += dt * 1.1;
      rig.shieldRingB.rotation.z -= dt * 2.2;
    }

    rig.feverRing.visible = this.isFeverActive() || this.blessing === 'surge';
    if (rig.feverRing.visible) {
      rig.feverRing.rotation.z += dt * 3.5;
    }

    // Diegetic 360° Orbiting Dash Orbs on the knight (3 crystalline charge orbs)
    const dashMaxCd = this.getDashMaxCooldown();
    const dashReadyFrac =
      this.dashCooldown <= 0.01 ? 1 : clamp(1 - this.dashCooldown / Math.max(0.1, dashMaxCd), 0, 1);
    const activeSyn = this.director.getActiveSynergy();
    const orbSpinSpeed = this.dashTimer > 0 ? 9.0 : dashReadyFrac >= 1 ? 3.2 : 1.5;
    rig.dashOrbsGroup.rotation.y += dt * orbSpinSpeed;
    rig.dashOrbsGroup.rotation.z = Math.sin(this.time * 2.2) * 0.16;

    for (let i = 0; i < rig.dashOrbMeshes.length; i++) {
      const orb = rig.dashOrbMeshes[i];
      const mat = rig.dashOrbMats[i];
      const orbThreshold = (i + 1) / rig.dashOrbMeshes.length;
      const charged = dashReadyFrac >= orbThreshold - 0.02;
      const targetScale = charged ? (this.dashTimer > 0 ? 1.35 : 1.05) : 0.42;
      orb.scale.setScalar(THREE.MathUtils.damp(orb.scale.x, targetScale, 10, dt));
      if (this.chronoTimer > 0 || activeSyn?.kind === 'chrono_apex') {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0ea5e9);
      } else if (activeSyn?.kind === 'solar_overdrive' || this.dashBoostMult > 1.1) {
        mat.color.setHex(0xfffbeb);
        mat.emissive.setHex(0xfde047);
      } else {
        mat.color.setHex(charged ? 0xfde047 : 0x52525b);
        mat.emissive.setHex(charged ? 0xff8c2b : 0x27272a);
      }
      mat.emissiveIntensity = charged ? 2.4 : 0.35;
      mat.opacity = charged ? 0.96 : 0.38;
    }

    // Move dynamic hero point light & shadow key light with player
    this.heroLight.position.set(this.px, this.py + 0.9, 1.5);
    this.heroLight.color.setHex(
      this.chronoTimer > 0 ? 0x38bdf8 : this.isFeverActive() ? 0xfde047 : this.realm.trimEmissive
    );
    this.heroLight.intensity = this.isFeverActive() ? 5.8 : 4.2;

    this.keyLight.position.set(8, this.cameraY + 12, 12);
    this.keyLight.target.position.set(0, this.cameraY, 0);
    this.keyLight.target.updateMatrixWorld();

    // Update Diegetic Velocity-Predictive 3D Landing Projection Ring below Hero
    if (this.phase === 'playing' && !this.onGround) {
      let dropPlat: PlatformEntity | null = null;
      let minDrop = 14;
      let predictedLandX = this.px;
      for (const pl of this.platforms) {
        if (pl.kind === 'crumble' && pl.crumbleState === 'gone') continue;
        if (pl.y > this.py + 0.08) continue;
        const drop = this.py - pl.y;
        if (drop >= minDrop) continue;
        // Project hero lateral velocity slightly forward to preview true steering touchdown
        const estFallTime = clamp(drop / Math.max(6, Math.abs(this.vy) + 7.5), 0, 0.26);
        const projX = clamp(this.px + this.vx * estFallTime, -PLAY_LIMIT_X, PLAY_LIMIT_X);
        const hitsDirect = Math.abs(this.px - pl.x) <= pl.w / 2 + 0.34;
        const hitsProjected = Math.abs(projX - pl.x) <= pl.w / 2 + 0.34;
        if (hitsProjected || hitsDirect) {
          minDrop = drop;
          dropPlat = pl;
          predictedLandX = hitsProjected
            ? clamp(projX, pl.x - pl.w / 2 + 0.12, pl.x + pl.w / 2 - 0.12)
            : this.px;
        }
      }
      if (dropPlat) {
        this.landingGuide.group.visible = true;
        this.landingGuide.group.position.set(predictedLandX, dropPlat.y, 0);
        const proximity = clamp(1 - minDrop / 10, 0.25, 1);
        const guideScale = 0.55 + proximity * 0.65;
        this.landingGuide.group.scale.set(guideScale, 1, guideScale);
        this.landingGuide.outerRing.rotation.z += dt * 3.0;
        const guideHex =
          dropPlat.kind === 'spike'
            ? 0xfb7185
            : dropPlat.kind === 'bounce'
              ? 0x34d399
              : dropPlat.kind === 'shrine'
                ? 0xfde047
                : 0x38bdf8;
        this.landingGuide.mat.color.setHex(guideHex);
        this.landingGuide.mat.opacity = 0.28 + proximity * 0.56;
        (this.landingGuide.innerDisc.material as THREE.MeshBasicMaterial).color.setHex(guideHex);
      } else {
        this.landingGuide.group.visible = false;
      }
    } else {
      this.landingGuide.group.visible = false;
    }

    // Update 3D Solar-Snap Lock-On Reticle on best dash-homing enemy
    const lockTarget = this.phase === 'playing' ? this.findLockOnTarget() : null;
    this.lockedEnemyId = lockTarget ? lockTarget.id : null;
    if (lockTarget && this.dashCooldown <= 0.5) {
      this.lockOnReticle.group.visible = true;
      this.lockOnReticle.group.position.set(lockTarget.x, lockTarget.y, 0.35);
      const isBoss =
        lockTarget.archetype === 'warden' || lockTarget.archetype === 'sovereign_boss';
      const sc = isBoss ? 1.45 : 0.92;
      this.lockOnReticle.group.scale.setScalar(sc);
      this.lockOnReticle.ringOuter.rotation.z += dt * 2.8;
      this.lockOnReticle.ringInner.rotation.z -= dt * 3.8;
      this.lockOnReticle.mat.color.setHex(this.dashCooldown <= 0.01 ? 0xfde047 : 0x38bdf8);
    } else {
      this.lockOnReticle.group.visible = false;
    }

    // Animate 3D Solar Glide Wings (fan open smoothly while gliding)
    const targetWingScale = this.gliding ? 1.05 : 0.01;
    const nextWingScale = THREE.MathUtils.damp(this.glideWingsGroup.scale.x, targetWingScale, 14, dt);
    this.glideWingsGroup.scale.set(nextWingScale, nextWingScale, nextWingScale);
    this.glideWingsGroup.visible = nextWingScale > 0.04;
    if (this.glideWingsGroup.visible) {
      const flutter = Math.sin(this.time * 16) * 0.09;
      this.glideWingLeft.rotation.z = 0.25 + flutter;
      this.glideWingRight.rotation.z = Math.PI - 0.25 - flutter;
    }

    // Animate 3D Grounded Solar Parry Dome
    if (this.parryTimer > 0) {
      this.parryDomeMesh.visible = true;
      const pulse = 1 + (0.34 - Math.min(0.34, this.parryTimer)) * 1.4;
      this.parryDomeMesh.scale.setScalar(pulse);
      this.parryDomeMesh.rotation.y += dt * 7;
      this.parryDomeMesh.rotation.x += dt * 4;
      this.parryDomeMat.opacity = clamp(this.parryTimer * 2.4, 0.15, 0.78);
    } else {
      this.parryDomeMesh.visible = false;
    }

    // Animate 3D Kinetic Tether Energy Beam & Holographic Target Reticle
    if (this.tetherTimer > 0) {
      this.tetherBeamMesh.visible = true;
      const sx = this.px;
      const sy = this.py + 0.65;
      const ex = this.tetherTargetX;
      const ey = this.tetherTargetY;
      const len = Math.max(0.1, Math.hypot(ex - sx, ey - sy));
      this.tetherBeamMesh.position.set((sx + ex) * 0.5, (sy + ey) * 0.5, 0.15);
      this.tetherBeamMesh.scale.set(1, len, 1);
      this.tetherBeamMesh.rotation.z = Math.atan2(ey - sy, ex - sx) - Math.PI / 2;
      this.tetherReticleGroup.visible = false;
      this.tetherPreviewKind = this.tetherKind;
    } else {
      this.tetherBeamMesh.visible = false;
      const tetherPreview =
        this.phase === 'playing' && this.tetherCooldown <= 0.45 ? this.findTetherTarget() : null;
      this.tetherPreviewKind = tetherPreview ? tetherPreview.kind : 'none';
      if (tetherPreview) {
        this.tetherReticleGroup.visible = true;
        this.tetherReticleGroup.position.set(tetherPreview.x, tetherPreview.y, 0.28);
        this.tetherReticleGroup.rotation.z += dt * 2.6;
        const ready = this.tetherCooldown <= 0.01;
        this.tetherReticleMat.color.setHex(
          tetherPreview.kind === 'enemy' ? (ready ? 0x22d3ee : 0x38bdf8) : ready ? 0x34d399 : 0x67e8f9
        );
        this.tetherReticleMat.opacity = ready ? 0.85 : 0.35;
      } else {
        this.tetherReticleGroup.visible = false;
      }
    }

    // Dynamic sky tint during Chrono Slow, Arcane Eclipse, or Eclipse Shroud Zone Mutator
    const curZone = getZoneForFloor(this.floor);
    if (this.chronoTimer > 0) {
      _targetSky.setHex(0x071a2f);
    } else if (this.activeEvent === 'eclipse' || curZone.mutator === 'eclipse_shroud') {
      _targetSky.setHex(0x130724);
    } else {
      _targetSky.setHex(this.realm.fogColor);
    }
    (this.scene.background as THREE.Color).lerp(_targetSky, Math.min(1, dt * 4));
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.scene.background as THREE.Color);
    }
  }

  private recycleTowerSegments(): void {
    const baseIdx = Math.floor(this.cameraY / TOWER_SEG_H) - 2;
    for (let i = 0; i < this.towerSegments.length; i++) {
      this.towerSegments[i].position.y = (baseIdx + i) * TOWER_SEG_H;
    }
    this.starField.position.y = this.cameraY * 0.72;
  }

  private animateVisualProps(dt: number): void {
    for (const item of this.items) {
      if (item.taken) continue;
      item.mesh.rotation.y += dt * 2.2;
      item.mesh.position.y = item.y + Math.sin(this.time * 3.4 + item.seed) * 0.14;
      if (item.kind === 'blessing') {
        const rA = item.mesh.getObjectByName('ringA');
        const rB = item.mesh.getObjectByName('ringB');
        if (rA) rA.rotation.x += dt * 2.6;
        if (rB) rB.rotation.y -= dt * 2.4;
      }
    }

    for (const pl of this.platforms) {
      if (pl.kind === 'shrine') {
        const crys = pl.mesh.getObjectByName('shrineCrystal');
        if (crys) {
          crys.rotation.y += dt * 1.8;
          crys.position.y = 1.35 + Math.sin(this.time * 3.2) * 0.12;
        }
      }
    }

    if (this.recordBeaconGroup.visible) {
      this.recordBeaconGroup.rotation.y += dt * 0.9;
      this.recordBeaconMat.opacity = 0.48 + Math.sin(this.time * 4.5) * 0.16;
    }
  }

  private updateParticles(dt: number): void {
    let anyChange = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChange = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = clamp(p.life / p.maxLife, 0, 1);
      const s = p.size * (0.25 + t * 0.75);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(this.time * 4 + i, this.time * 3 + i, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      _color.setRGB(p.r, p.g, p.b);
      this.particleInstanced.setColorAt(i, _color);
    }

    if (anyChange) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateShockwaves(dt: number): void {
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      const sc = 0.4 + progress * sw.maxScale;
      sw.mesh.scale.set(sc, sc, sc);
      sw.mat.opacity = (1 - progress) * 0.85;
    }
  }

  private updateCamera(dt: number): void {
    // Camera shake decay
    let sx = 0;
    let sy = 0;
    if (this.shakeMag > 0.01) {
      sx = rand(-this.shakeMag, this.shakeMag);
      sy = rand(-this.shakeMag, this.shakeMag);
      this.shakeMag *= Math.pow(0.0008, dt);
    } else {
      this.shakeMag = 0;
    }

    if (this.manualOrbitCooldown > 0 && !this.pointerOrbitActive) {
      this.manualOrbitCooldown = Math.max(0, this.manualOrbitCooldown - dt);
    }

    // Intelligent Auto-View Tactical Camera Director (rotates & adjusts to best angle automatically!)
    let desiredLookX = 0;
    let desiredLookYOffset = 0.45;
    let presetOffsetX = 0;
    let targetCamYOffset = 0.85;

    if (this.cameraPreset === 'auto' && !this.pointerOrbitActive && this.manualOrbitCooldown <= 0) {
      const liveBoss = this.enemies.find(
        (e) => e.alive && (e.archetype === 'sovereign_boss' || e.archetype === 'warden')
      );
      const magmaDist = Math.max(0, this.py - this.abyssPlane.position.y);

      if (liveBoss) {
        // Boss Duel Framing: keep both Hero and Boss cleanly in frame with dramatic 3D diagonal depth
        this.autoViewFocus = 'Boss Duel';
        const midX = (this.px + liveBoss.x) * 0.45;
        const bossRelX = clamp((liveBoss.x - this.px) / 6.5, -1, 1);
        const optimalAzimuth = clamp(-bossRelX * 0.28 + Math.sin(this.time * 0.45) * 0.06, -0.34, 0.34);
        const optimalPitch = clamp((liveBoss.y - this.py - 3.5) * 0.028, -0.08, 0.16);
        const optimalZoom = liveBoss.archetype === 'sovereign_boss' ? 1.18 : 1.12;

        this.orbitTargetAzimuth = THREE.MathUtils.damp(this.orbitTargetAzimuth, optimalAzimuth, 3.2, dt);
        this.orbitTargetPitch = THREE.MathUtils.damp(this.orbitTargetPitch, optimalPitch, 3.2, dt);
        this.orbitTargetZoom = THREE.MathUtils.damp(this.orbitTargetZoom, optimalZoom, 3.0, dt);

        presetOffsetX = midX * 0.38;
        desiredLookX = midX * 0.32;
        desiredLookYOffset = clamp((liveBoss.y - this.cameraY) * 0.22 + 0.55, 0.2, 1.5);
        targetCamYOffset = 0.95;
      } else if (this.wallSliding) {
        // Wall-Kick Framing: swing view out from the wall to reveal landing platforms across the shaft
        this.autoViewFocus = 'Wall-Kick';
        const optimalAzimuth = -this.wallSide * 0.36;
        this.orbitTargetAzimuth = THREE.MathUtils.damp(this.orbitTargetAzimuth, optimalAzimuth, 4.5, dt);
        this.orbitTargetPitch = THREE.MathUtils.damp(this.orbitTargetPitch, 0.06, 4.0, dt);
        this.orbitTargetZoom = THREE.MathUtils.damp(this.orbitTargetZoom, 1.06, 3.5, dt);

        presetOffsetX = this.px * 0.28;
        desiredLookX = -this.wallSide * 1.1;
        desiredLookYOffset = 0.8;
        targetCamYOffset = 0.9;
      } else if (this.phase === 'playing' && magmaDist < 4.2) {
        // Abyss Watch Framing: pull slightly wider & higher so both magma & escape ledges read clearly
        this.autoViewFocus = 'Abyss Watch';
        const routeBiasX = this.computeNextRouteBiasX();
        const optimalAzimuth = clamp(routeBiasX * 0.06, -0.26, 0.26);
        this.orbitTargetAzimuth = THREE.MathUtils.damp(this.orbitTargetAzimuth, optimalAzimuth, 3.4, dt);
        this.orbitTargetPitch = THREE.MathUtils.damp(this.orbitTargetPitch, 0.14, 3.4, dt);
        this.orbitTargetZoom = THREE.MathUtils.damp(this.orbitTargetZoom, 1.12, 3.4, dt);

        presetOffsetX = this.px * 0.3;
        desiredLookX = this.px * 0.18;
        desiredLookYOffset = 0.25;
        targetCamYOffset = 1.15;
      } else {
        // Tactical Route Framing: look slightly into the upcoming platform path & movement momentum
        this.autoViewFocus = this.slamActive
          ? 'Meteor Dive'
          : this.dashTimer > 0
            ? 'Solar Dash'
            : 'Route';
        const routeBiasX = this.computeNextRouteBiasX();
        const velBias = clamp(this.vx / MOVE_SPEED, -1, 1);
        const targetAz = clamp(
          (routeBiasX * 0.055 + velBias * 0.16) + Math.sin(this.time * 0.32) * 0.04,
          -0.34,
          0.34
        );
        const targetPt = this.slamActive
          ? 0.18
          : clamp(this.vy * 0.008 + 0.03, -0.08, 0.14);
        const speedZoom =
          this.dashTimer > 0
            ? 1.07
            : this.slamActive
              ? 1.09
              : this.combo >= 5
                ? 1.04
                : 0.98;

        this.orbitTargetAzimuth = THREE.MathUtils.damp(this.orbitTargetAzimuth, targetAz, 2.8, dt);
        this.orbitTargetPitch = THREE.MathUtils.damp(this.orbitTargetPitch, targetPt, 3.0, dt);
        this.orbitTargetZoom = THREE.MathUtils.damp(this.orbitTargetZoom, speedZoom, 2.8, dt);

        presetOffsetX = this.px * 0.36 + velBias * 0.55;
        desiredLookX = this.px * 0.2 + routeBiasX * 0.14;
        desiredLookYOffset = clamp(0.55 + (this.vy > 4 ? 0.45 : 0), 0.35, 1.15);
        targetCamYOffset = 0.85;
      }
    } else if (this.cameraPreset === 'orbit360' && !this.pointerOrbitActive) {
      this.autoViewFocus = '360° Orbit';
      this.orbitTargetAzimuth += dt * 0.42;
      desiredLookX = this.px * 0.22;
      targetCamYOffset = 1.2;
      desiredLookYOffset = 0.5;
    } else if (this.cameraPreset === 'dynamic') {
      this.autoViewFocus = 'Dynamic';
      presetOffsetX = this.px * 0.34;
      desiredLookX = this.px * 0.16;
      targetCamYOffset = 0.9;
    } else if (this.cameraPreset === 'heroic') {
      this.autoViewFocus = 'Heroic';
      presetOffsetX = this.px * 0.42 + 1.4;
      desiredLookX = this.px * 0.2;
      targetCamYOffset = -0.6;
      desiredLookYOffset = 1.4;
    } else if (this.cameraPreset === 'classic') {
      this.autoViewFocus = 'Classic';
    } else {
      this.autoViewFocus = 'Manual';
      presetOffsetX = this.px * 0.3;
      desiredLookX = this.px * 0.18;
    }

    this.orbitAzimuth = THREE.MathUtils.damp(this.orbitAzimuth, this.orbitTargetAzimuth, 6.8, dt);
    this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.orbitTargetPitch, 6.8, dt);
    this.orbitZoom = THREE.MathUtils.damp(this.orbitZoom, this.orbitTargetZoom, 6.2, dt);
    this.cameraX = THREE.MathUtils.damp(this.cameraX, presetOffsetX, 5.2, dt);
    this.cameraLookX = THREE.MathUtils.damp(this.cameraLookX, desiredLookX, 5.2, dt);
    this.cameraLookYOffset = THREE.MathUtils.damp(
      this.cameraLookYOffset,
      desiredLookYOffset,
      4.5,
      dt
    );

    // Responsive spherical distance scaled by 360° camera zoom
    const aspect = this.camera.aspect;
    const baseDist = (aspect < 0.75 ? 27.5 : aspect < 1.1 ? 22.5 : 19.2) * this.orbitZoom;

    // True 360° spherical orbit around the spire focal axis
    const orbitSin = Math.sin(this.orbitAzimuth);
    const orbitCos = Math.cos(this.orbitAzimuth);
    const camX = this.cameraLookX + this.cameraX * orbitCos + orbitSin * baseDist + sx;
    const camZ = orbitCos * baseDist - this.cameraX * orbitSin;
    const camY = this.cameraY + targetCamYOffset + this.orbitPitch * 9.5 + sy;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.cameraLookX, this.cameraY + this.cameraLookYOffset, 0);

    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.bloomPass) {
      const targetBloom = this.combo >= 5 || this.slamActive ? 0.76 : 0.48;
      this.bloomPass.strength = THREE.MathUtils.damp(this.bloomPass.strength, targetBloom, 4, dt);
    }
  }

  /**
   * Computes weighted horizontal direction toward the next reachable platforms/shrines above hero.
   */
  private computeNextRouteBiasX(): number {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const pl of this.platforms) {
      if (pl.kind === 'spike' || (pl.kind === 'crumble' && pl.crumbleState === 'gone')) continue;
      const dy = pl.y - this.py;
      if (dy < 0.8 || dy > 7.8) continue;
      const bonus = pl.kind === 'shrine' ? 2.4 : pl.kind === 'bounce' ? 1.8 : 1.0;
      const w = bonus / (0.8 + dy * 0.45);
      weightedSum += (pl.x - this.px) * w;
      totalWeight += w;
    }
    return totalWeight > 0 ? clamp(weightedSum / totalWeight, -4.5, 4.5) : 0;
  }

  private getThreatLabel(level: number): string {
    const labels = [
      'Tier I · Ember Trail',
      'Tier II · Rising Heat',
      'Tier III · Magma Surge',
      'Tier IV · Sentinel Watch',
      'Tier V · Crossfire Spire',
      'Tier VI · Void Pursuit',
      'Tier VII · Obsidian Storm',
      'Tier VIII · Sovereign Trial',
      'Tier IX · Apex Inferno',
      'Tier X · Cataclysm',
    ];
    return labels[Math.min(labels.length - 1, Math.max(0, level - 1))];
  }

  private computeRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(enemy.x - this.px, enemy.y - this.py);
      if (dist > 26) continue;

      _projVec.set(enemy.x, enemy.y, 0).project(this.camera);
      const isOffscreen =
        Math.abs(_projVec.x) > 0.78 || Math.abs(_projVec.y) > 0.78 || _projVec.z > 1;
      const isBoss = enemy.archetype === 'warden' || enemy.archetype === 'sovereign_boss';
      if (!isOffscreen && !isBoss) continue;

      // Convert NDC vector to screen perimeter bearing (0 = top, 90 = right, 180 = bottom, 270 = left)
      const sx = _projVec.z > 1 ? -_projVec.x : _projVec.x;
      const sy = _projVec.z > 1 ? -_projVec.y : _projVec.y;
      const rad = Math.atan2(sx, sy);
      const angleDeg = Math.round((((rad * 180) / Math.PI) % 360 + 360) % 360);

      blips.push({
        id: enemy.id,
        angleDeg,
        distanceNorm: Number(clamp(dist / 22, 0.1, 1).toFixed(2)),
        archetype: enemy.archetype,
      });
    }
    return blips.slice(0, 8);
  }

  private emitHud(force: boolean): void {
    const maxJumps = this.getMaxJumps();
    const jumpsRemaining = Math.max(0, maxJumps - this.jumpsUsed);

    const liveWarden = this.enemies.find(
      (e) => e.alive && (e.archetype === 'sovereign_boss' || e.archetype === 'warden')
    );
    const activeWarden: ActiveWardenInfo | null = liveWarden
      ? (() => {
          const st = BOSS_STANCES[liveWarden.stance];
          return {
            name: liveWarden.wardenName ?? 'Spire Warden',
            hp: liveWarden.hp,
            maxHp: liveWarden.maxHp,
            isFinalBoss: liveWarden.archetype === 'sovereign_boss',
            phase: liveWarden.bossPhase,
            maxPhases: liveWarden.maxBossPhases,
            stance: liveWarden.stance,
            stanceLabel: st.label,
            adaptationCallout: st.adaptationCallout,
            counterHint: st.counterHint,
          };
        })()
      : null;

    const normDeg = (((this.orbitTargetAzimuth * 180) / Math.PI) % 360 + 360) % 360;
    const magmaDist = Math.max(0, this.py - this.abyssPlane.position.y);
    const magmaPressurePct = Math.round(clamp((1 - magmaDist / 12) * 100, 0, 100));
    const abyssDanger = this.phase === 'playing' && magmaDist < 3.8;
    const zoneDef = getZoneForFloor(this.floor);
    const polaritySign =
      zoneDef.mutator === 'curved_polarity' ? Number(Math.sin(this.time * 0.9).toFixed(2)) : 0;

    const snap: HudSnapshot = {
      phase: this.phase,
      mode: this.mode,
      trial: this.trial,
      heroClass: this.heroClass,
      startZone: this.startZone,
      dailySeedLabel: this.dailySeedLabel,
      realmId: this.realm.id,
      cameraPreset: this.cameraPreset,
      hearts: Math.max(0, this.hearts),
      maxHearts: this.maxHearts,
      embers: this.embers,
      score: this.score,
      floor: this.floor,
      zoneIndex: zoneDef.zone,
      zoneName: zoneDef.name,
      zoneMutator: zoneDef.mutator,
      zoneMutatorLabel: zoneDef.mutatorLabel,
      polaritySign,
      altitudeMeters: Math.floor(this.climbed * 10),
      combo: this.combo,
      feverActive: this.isFeverActive(),
      fury: Math.floor(this.fury),
      novaCost: this.getNovaCost(),
      flowScore: this.director.getFlowScore(),
      flowBand: this.director.getFlowBand(),
      styleRank: this.director.getStyleRank(),
      stylePoints: this.director.getStyleProgressPct(),
      styleMultiplier: this.director.getStyleMultiplier(),
      parriesLanded: this.parriesLanded,
      clutchActive: this.phase === 'playing' && this.hearts === 1,
      popups: this.activePopups.map(({ id, text, subtext, xPct, yPct, accentHex, scale }) => ({
        id,
        text,
        subtext,
        xPct,
        yPct,
        accentHex,
        scale,
      })),
      activeSynergy: this.director.getActiveSynergy(),
      activeDirective: this.activeDirective ? { ...this.activeDirective } : null,
      directivesCompleted: this.directivesCompleted,
      jumpsRemaining,
      maxJumps,
      onGround: this.onGround,
      gliding: this.gliding,
      wallSliding: this.wallSliding,
      slamActive: this.slamActive,
      slamCooldown: Number(this.slamCooldown.toFixed(1)),
      parryActive: this.parryTimer > 0,
      parryCooldown: Number(this.parryCooldown.toFixed(1)),
      parryMaxCooldown: Number(this.getParryMaxCooldown().toFixed(2)),
      tetherActive: this.tetherTimer > 0,
      tetherCooldown: Number(this.tetherCooldown.toFixed(1)),
      tetherMaxCooldown: Number(this.getTetherMaxCooldown().toFixed(1)),
      tetherTargetKind: this.tetherPreviewKind,
      tethersUsed: this.tethersUsed,
      gamepadConnected: this.gamepadConnected,
      abyssDanger,
      magmaDistanceMeters: Number(magmaDist.toFixed(1)),
      magmaPressurePct,
      eightyEighthClaimed: this.eightyEighthClaimed,
      threatLevel: this.threatLevel,
      threatLabel: this.getThreatLabel(this.threatLevel),
      activeWarden,
      wardensSlain: this.wardensSlain,
      slamsLanded: this.slamsLanded,
      radarBlips: this.phase === 'playing' ? this.computeRadarBlips() : [],
      autoViewFocus: this.autoViewFocus,
      airChain: this.airChain,
      grazeCount: this.grazeCount,
      lockOnActive: this.lockedEnemyId !== null && this.dashCooldown <= 0.5,
      orbitAngleDeg: Math.round(normDeg),
      cameraZoom: Number(this.orbitTargetZoom.toFixed(2)),
      dashCooldown: Number(this.dashCooldown.toFixed(1)),
      dashMaxCooldown: Number(this.getDashMaxCooldown().toFixed(1)),
      chronoCooldown: Number(this.chronoCooldown.toFixed(1)),
      chronoMaxCooldown: Number(this.getChronoMaxCooldown().toFixed(1)),
      chronoActive: this.chronoTimer > 0,
      blessing: this.blessing,
      blessingTime: Math.ceil(this.blessingTime),
      blessingMaxTime: this.blessingMaxTime,
      activeEvent: this.activeEvent,
      eventTimer: Math.ceil(this.eventTimer),
      activeRelics: [...this.activeRelics],
      draftChoices: this.draftChoices,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      enemiesCrushed: this.enemiesCrushed,
      novasUsed: this.novasUsed,
      maxComboReached: this.maxComboReached,
      runBankedEmbers: this.runBankedEmbers,
      newlyCompletedContracts: this.newlyCompletedContracts,
      newlyCompletedDailyQuests: this.newlyCompletedDailyQuests,
      runXpEarned: this.runXpEarned,
      runRankedUpTo: this.runRankedUpTo,
      isNewRecordFloor: this.isNewRecordFloor,
      causeOfDefeat: this.causeOfDefeat,
      banner: this.banner,
      runGrade: this.runGrade,
      isNewBestScore: this.isNewBestScore,
    };
    const key = JSON.stringify(snap);
    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onHudChange(snap);
    }
  }
}
