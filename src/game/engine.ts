import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArenaData, buildCoastalArena } from './arena';
import { tacticalAudio } from './audio';
import {
  createFirstPersonViewmodel,
  createLootCrateMesh,
  createMysteryBoxMesh,
  createOperatorRig,
  FirstPersonViewmodel,
  MysteryBoxRig,
  OperatorRig,
} from './models';
import { createGunTextures, createProceduralTextures, GunTextureSet, ProceduralTextureSet } from './textures';
import {
  buildVerdanskArena,
  CargoPlaneRig,
  createCargoPlaneMesh,
  createParachuteMesh,
  VERDANSK_HALF,
  VerdanskArenaData,
} from './verdansk';
import {
  AttachmentMap,
  BrLootBanner,
  BrStage,
  CameraPerspective,
  computeEffectiveWeapon,
  ControlSettings,
  createDefaultAttachmentMap,
  DEFAULT_CONTROLS,
  EffectiveWeapon,
  FloatingDamage,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  LoadoutConfig,
  MatchMode,
  MinimapEntity,
  MUZZLE_LIST,
  ProjectedMarker,
  SIGHT_LIST,
  WEAPON_LIST,
  WeaponId,
  WEAPONS,
  ZOMBIE_WEAPON_PRICES,
} from './types';

// Reusable scratch math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _right = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _aimPoint = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camIdeal = new THREE.Vector3();
const _camLook = new THREE.Vector3();

const BOT_NAMES = ['Viper-1', 'Kestrel', 'Sable', 'Rook', 'Jackal', 'Cinder', 'Talon', 'Ghost', 'Kodiak', 'Nomad'];
const ALLY_NAMES = ['Echo-1', 'Frost', 'Mako'];
const BOT_WEAPONS: WeaponId[] = [
  'm4v',
  'm4a1',
  'ak47x',
  'famas',
  'scar',
  'vx9',
  'mp5',
  'mp5k',
  'p90',
  'dmr14',
  'breach12',
  'krm262',
];

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scaleEnd: number;
  baseScale: number;
}

interface Grenade {
  kind: 'frag' | 'flash';
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  beepTimer: number;
  fromPlayer: boolean;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface LootDrop {
  id: number;
  kind: 'plate' | 'ammo';
  mesh: THREE.Group;
  pos: THREE.Vector3;
  life: number;
}

interface BotActor {
  id: string;
  name: string;
  team: 'ally' | 'enemy' | 'zombie' | 'ffa';
  rig: OperatorRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  weapon: WeaponId;
  alive: boolean;
  respawnTimer: number;
  waypointIdx: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  burstLeft: number;
  burstPause: number;
  hitFlashTimer: number;
  recoilKick: number;
  muzzleTimer: number;
  revealTimer: number;
  spottedFireTimer: number;
  alert: boolean;
  reactionTimer: number;
  lastSawPlayer: THREE.Vector3;
  hasSeenPlayer: boolean;
  stunTimer: number;
  attackCooldown: number;
  brStage: BrStage;
  dropDelay: number;
  parachuteMesh: THREE.Group | null;
}

interface SlotAmmo {
  mag: number;
  reserve: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  bounced: boolean;
}

interface PendingShellEject {
  delay: number;
  isShotgun: boolean;
}

export class StrikepointEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private gunTextures: GunTextureSet;
  private maxAniso = 4;
  private yardArena: ArenaData;
  private verdanskArena: VerdanskArenaData | null = null;
  private arena: ArenaData;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  // Game callbacks
  private onHudUpdate: (snap: HudSnapshot) => void;
  private hudEmitTimer = 0;

  // Shared VFX geometries & materials
  private tracerGeo = new THREE.BoxGeometry(0.055, 0.055, 1);
  private tracerMatPlayer = new THREE.MeshBasicMaterial({
    color: 0xffde8a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private tracerMatEnemy = new THREE.MeshBasicMaterial({
    color: 0xff6b57,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private tracerMatAlly = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private tracerMatRay = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private tracerMatRayPurple = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private smokeGeo = new THREE.DodecahedronGeometry(0.28, 0);
  private shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.056, 7);
  private shotgunShellGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.078, 8);
  private shellMatBrass = new THREE.MeshStandardMaterial({ color: 0xd9a83e, roughness: 0.28, metalness: 0.94 });
  private shellMatRed = new THREE.MeshStandardMaterial({ color: 0x992626, roughness: 0.44, metalness: 0.22 });
  private shellCasings: ShellCasing[] = [];
  private pendingShellEjects: PendingShellEject[] = [];
  private tracers: Tracer[] = [];
  private particles: Particle[] = [];
  private grenades: Grenade[] = [];
  private shockwaves: Shockwave[] = [];
  private lootDrops: LootDrop[] = [];
  private nextLootId = 1;

  // State
  private phase: GamePhase = 'lobby';
  private perspective: CameraPerspective = 'tpp';
  private mode: MatchMode = 'tdm';
  private targetKills = 30;
  private waveNumber = 1;
  private waveKillsRemaining = 8;
  private waveBreakTimer = 0;
  private pointerLocked = false;
  private pointerLockFailed = false;
  private dragAiming = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private gunsmithFocus = false;

  // Battle Royale (Warzone Verdansk) & Zombies Mystery Box state
  private brZoneMesh: THREE.Mesh;
  private brZoneRadius = 42;
  private brZoneTargetRadius = 8;
  private brZoneCenterX = 0;
  private brZoneCenterZ = 0;
  private brZonePhase = 1;
  private brInStorm = false;
  private brStormTick = 0;
  private brStage: BrStage = 'ground';
  private brCash = 0;
  private brStamina = 100;
  private isTacSprinting = false;
  private isCrouching = false;
  private isDiving = false;
  private diveTimer = 0;
  private isMantling = false;
  private mantleTimer = 0;
  private mantleTargetY = 0;
  private brPlane: CargoPlaneRig;
  private brPlaneProgress = 0;
  private brPlaneStart = new THREE.Vector3(-185, 146, -155);
  private brPlaneEnd = new THREE.Vector3(185, 146, 145);
  private brPlanePos = new THREE.Vector3();
  private brPlaneYaw = 0;
  private readonly brPlaneDuration = 34;
  private playerParachute: THREE.Group;
  private mysteryBox: MysteryBoxRig;
  private readonly mysteryBoxPos = new THREE.Vector3(0, 0, 19.5);
  private readonly mysteryBoxCost = 950;
  private zombiePoints = 650;
  private mysteryBoxState: 'idle' | 'spinning' | 'won_wonder' | 'won_gun' = 'idle';
  private mysteryBoxTimer = 0;
  private mysteryBoxLabel = '';
  private gunShopGroup: THREE.Group;
  private gunShopBeacon: THREE.Mesh;
  private gunShopLight: THREE.PointLight;
  private readonly gunShopPos = new THREE.Vector3(-23.2, 0, 0);
  private gunShopOpen = false;
  private brLootBanner: BrLootBanner | null = null;
  private brLootBannerTimer = 0;
  private respawnShieldTimer = 0;

  // Match scoreboard & feedback
  private playerKills = 0;
  private allyKills = 0;
  private enemyKills = 0;
  private deaths = 0;
  private streak = 0;
  private matchTime = 0;
  private stats = {
    damageDealt: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    longestStreak: 0,
  };
  private killFeed: KillFeedItem[] = [];
  private nextKillId = 1;
  private floatingDamages: FloatingDamage[] = [];
  private nextDmgId = 1;
  private hitmarkerKind: HudSnapshot['hitmarkerKind'] = 'none';
  private hitmarkerSeq = 0;
  private damageDirAngle: number | null = null;
  private damageDirAlpha = 0;
  private hurtFlash = 0;
  private camShake = 0;

  // Player state
  private playerRig: OperatorRig;
  private playerPos = new THREE.Vector3(0, 0, 29.5);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI; // facing north (-Z)
  private playerPitch = 0.05;
  private playerOnGround = true;
  private coyoteTimer = 0;
  private playerHp = 100;
  private maxHp = 100;
  private playerArmor = 100;
  private maxArmor = 100;
  private playerPlates = 3;
  private maxPlates = 4;
  private platingTimer = 0;
  private platingDuration = 1.05;
  private lastHurtTime = -10;
  private playerRespawnTimer = 0;

  // Movement feel
  private isSprinting = false;
  private isSliding = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDir = new THREE.Vector3();
  private stepTimer = 0;
  private shoulderSide: 1 | -1 = 1;
  private shoulderOffsetCur = 0.88;

  // Weapons & Loadout
  private primaryWeapon: WeaponId = 'm4v';
  private secondaryWeapon: WeaponId = 'vx9';
  private attachments: AttachmentMap = createDefaultAttachmentMap();
  private activeSlot: 0 | 1 | 2 = 0;
  private slotOwned: [boolean, boolean] = [true, true];
  private slotAmmo: [SlotAmmo, SlotAmmo] = [
    { mag: 30, reserve: 150 },
    { mag: 32, reserve: 192 },
  ];
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadDuration = 1.75;
  private recoilKick = 0;
  private spreadBloom = 0;
  private muzzleTimer = 0;
  private shotQueued = false;
  private fpViewmodel: FirstPersonViewmodel;
  private swayX = 0;
  private swayY = 0;

  // Tactical abilities
  private grenadesCount = 3;
  private maxGrenades = 3;
  private grenadeRechargeTimer = 0;
  private readonly grenadeRechargeDuration = 6.5;
  private flashCount = 2;
  private readonly maxFlashes = 2;
  private flashRechargeTimer = 0;
  private readonly flashRechargeDuration = 8.0;
  private blindFlash = 0;
  private blastAirTimer = 0;
  private uavCharge = 55;
  private uavActiveTimer = 0;
  private uavRingMesh: THREE.Mesh;

  // Camera smoothing
  private curFov = 68;
  private camCurPos = new THREE.Vector3(0, 3.2, 34);
  private camCurLook = new THREE.Vector3(0, 1.5, 24);
  private lobbyAngle = 0.45;

  // Bots
  private bots: BotActor[] = [];
  private raycaster = new THREE.Raycaster();
  private botHitboxes: THREE.Object3D[] = [];

  // Input
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;

  // Controls & Aim Assist
  private controls: ControlSettings = { ...DEFAULT_CONTROLS };
  private aimAssistActive = false;
  private aimAssistFriction = 1;
  private recentAimMoveTimer = 0;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onPointerLockErrorBound: () => void;

  constructor(
    container: HTMLElement,
    initialLoadout: LoadoutConfig,
    onHudUpdate: (snap: HudSnapshot) => void,
    initialControls?: ControlSettings,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.primaryWeapon = initialLoadout.primary;
    this.secondaryWeapon = initialLoadout.secondary;
    this.mode = initialLoadout.mode;
    this.perspective = initialLoadout.perspective;
    this.attachments = { ...createDefaultAttachmentMap(), ...initialLoadout.attachments };
    if (initialControls) {
      this.controls = {
        lookSens: THREE.MathUtils.clamp(initialControls.lookSens, 0.2, 2.5),
        adsSens: THREE.MathUtils.clamp(initialControls.adsSens, 0.2, 1.8),
        aimAssistEnabled: Boolean(initialControls.aimAssistEnabled),
        aimAssistStrength: THREE.MathUtils.clamp(initialControls.aimAssistStrength, 0, 1),
      };
    }

    // Detect software WebGL strictly from GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    // Scene & Coastal Sky
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7d8e3, 0.0082);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(this.maxAniso);
    this.gunTextures = createGunTextures(this.maxAniso);
    this.scene.background = this.textures.skyTexture;

    this.camera = new THREE.PerspectiveCamera(
      68,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.04,
      720,
    );
    this.scene.add(this.camera);

    // First-person viewmodel parented to camera
    this.fpViewmodel = createFirstPersonViewmodel(this.gunTextures);
    this.fpViewmodel.root.visible = false;
    this.camera.add(this.fpViewmodel.root);

    // 3-Point Sunlit Coastal Lighting Rig
    const hemi = new THREE.HemisphereLight(0x9bc8e8, 0x8e7f6e, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe7bf, 2.25);
    sun.position.set(42, 58, 30);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 155;
    const d = 44;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x8cc2eb, 0.55);
    rim.position.set(-36, 20, -40);
    this.scene.add(rim);

    // Arenas (Yard for TDM/Frontline/Zombies, Verdansk created lazily for Warzone BR)
    this.yardArena = buildCoastalArena(this.textures);
    this.arena = this.yardArena;
    this.scene.add(this.arena.group);

    // UAV Expanding Sonar Ring
    this.uavRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.45, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.uavRingMesh.rotation.x = -Math.PI / 2;
    this.uavRingMesh.position.y = 0.12;
    this.uavRingMesh.visible = false;
    this.scene.add(this.uavRingMesh);

    // Battle Royale Shrinking Toxic Green Warzone Gas Wall
    this.brZoneMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 190, 56, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x84cc16,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.brZoneMesh.position.y = 95;
    this.brZoneMesh.visible = false;
    this.scene.add(this.brZoneMesh);

    // Warzone C-130 Cargo Plane & Player Parachute
    this.brPlane = createCargoPlaneMesh();
    this.brPlane.group.visible = false;
    this.scene.add(this.brPlane.group);

    this.playerParachute = createParachuteMesh(0xf59e0b);
    this.playerParachute.visible = false;
    this.scene.add(this.playerParachute);

    // Zombies Mystery Box (glowing golden crate with 1% Wonder Weapon roll!)
    this.mysteryBox = createMysteryBoxMesh();
    this.mysteryBox.group.position.copy(this.mysteryBoxPos);
    this.mysteryBox.group.visible = false;
    this.scene.add(this.mysteryBox.group);

    // Zombies Side-Wall Gun Shop Kiosk (CODM-style wall-buy armory!)
    const shop = new THREE.Group();
    shop.position.copy(this.gunShopPos);
    shop.rotation.y = Math.PI / 2; // face +X toward the center yard
    const metalDark = new THREE.MeshStandardMaterial({ color: 0x1e252d, roughness: 0.48, metalness: 0.65 });
    const metalTrim = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.55, roughness: 0.35 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 0.36), metalDark);
    backWall.position.set(0, 1.55, -0.8);
    backWall.castShadow = true;
    shop.add(backWall);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.05, 1.1), metalDark);
    counter.position.set(0, 0.525, 0.2);
    counter.castShadow = true;
    shop.add(counter);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.26, 2.2), metalDark);
    awning.position.set(0, 3.15, 0.15);
    awning.rotation.x = 0.1;
    shop.add(awning);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.1, 0.12), metalTrim);
    strip.position.set(0, 3.0, 1.18);
    shop.add(strip);
    for (const rx of [-1.7, 0, 1.7]) {
      const gunSil = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.22, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 }),
      );
      gunSil.position.set(rx, 2.0, -0.58);
      shop.add(gunSil);
    }
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#091117';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#34d399';
    sctx.lineWidth = 8;
    sctx.strokeRect(8, 8, 496, 112);
    sctx.fillStyle = '#ecfdf5';
    sctx.font = 'bold 64px sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('GUN SHOP', 256, 68);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.95),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    signBoard.position.set(0, 3.72, 0.2);
    shop.add(signBoard);
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.45, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.52 }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.set(0, 0.06, 1.35);
    shop.add(floorRing);
    const shopLight = new THREE.PointLight(0x34d399, 2.6, 14);
    shopLight.position.set(0, 2.6, 1.1);
    shop.add(shopLight);
    shop.visible = false;
    this.scene.add(shop);
    this.gunShopGroup = shop;
    this.gunShopBeacon = floorRing;
    this.gunShopLight = shopLight;

    // Player Rig
    this.playerRig = createOperatorRig('player', 'player', this.gunTextures);
    const initAtt = this.attachments[this.primaryWeapon] || WEAPONS[this.primaryWeapon].defaultAttachments;
    this.playerRig.setWeapon(this.primaryWeapon, initAtt.sight, initAtt.muzzle);
    this.fpViewmodel.setWeapon(this.primaryWeapon, initAtt.sight, initAtt.muzzle);
    this.scene.add(this.playerRig.root);

    // Enemy Squad Bots
    this.initBots();

    // Reset positions & ammo
    this.resetMatchState(initialLoadout, 'lobby');

    // Pre-compile shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input listeners
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => this.handleMouseUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => {
      if (this.phase === 'playing') e.preventDefault();
    };
    this.onPointerLockChangeBound = () => this.handlePointerLockChange();
    this.onPointerLockErrorBound = () => {
      this.pointerLockFailed = true;
      this.emitHud();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('pointerlockerror', this.onPointerLockErrorBound);

    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNext();
  }

  public getMinimapObstacles() {
    return this.arena.minimapObstacles;
  }

  public getArenaHalfSize() {
    return this.arena.halfSize;
  }

  public updateLoadoutPreview(loadout: LoadoutConfig, previewWeaponId?: WeaponId, gunsmithMode = false) {
    this.primaryWeapon = loadout.primary;
    this.secondaryWeapon = loadout.secondary;
    this.mode = loadout.mode;
    this.perspective = loadout.perspective;
    this.attachments = { ...this.attachments, ...loadout.attachments };
    this.gunsmithFocus = gunsmithMode;
    this.activeSlot = 0;
    const shownId = previewWeaponId || this.primaryWeapon;
    const att = this.attachments[shownId] || WEAPONS[shownId].defaultAttachments;
    this.playerRig.setWeapon(shownId, att.sight, att.muzzle);
    this.fpViewmodel.setWeapon(shownId, att.sight, att.muzzle);
    this.slotAmmo = [
      { mag: WEAPONS[this.primaryWeapon].magSize, reserve: WEAPONS[this.primaryWeapon].reserveStart },
      { mag: WEAPONS[this.secondaryWeapon].magSize, reserve: WEAPONS[this.secondaryWeapon].reserveStart },
    ];
    this.emitHud();
  }

  public setPerspective(mode: CameraPerspective) {
    if (this.perspective === mode) return;
    this.perspective = mode;
    this.swayX = 0;
    this.swayY = 0;
    tacticalAudio.playReloadClick('start');
    this.emitHud();
  }

  public toggleCameraMode() {
    this.setPerspective(this.perspective === 'tpp' ? 'fpp' : 'tpp');
  }

  public startMatch(loadout: LoadoutConfig) {
    tacticalAudio.unlock();
    this.gunsmithFocus = false;
    this.resetMatchState(loadout, 'playing');
    this.requestPointerLockSafe();
    this.emitHud();
  }

  public resumeMatch() {
    tacticalAudio.unlock();
    this.gunShopOpen = false;
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestPointerLockSafe();
      this.emitHud();
    }
  }

  public setGunShopOpen(open: boolean) {
    if (this.phase !== 'playing' || this.mode !== 'zombies') return;
    this.gunShopOpen = open;
    if (open) {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.exitPointerLockSafe();
    } else {
      this.requestPointerLockSafe();
    }
    this.emitHud();
  }

  public buyGunShopWeapon(weaponId: WeaponId) {
    if (this.phase !== 'playing' || this.mode !== 'zombies') return;
    const price = ZOMBIE_WEAPON_PRICES[weaponId];
    if (!price || this.zombiePoints < price) return;
    this.zombiePoints -= price;

    // Place into an empty slot first, otherwise replace active slot
    let slot: 0 | 1;
    if (!this.slotOwned[0]) slot = 0;
    else if (!this.slotOwned[1]) slot = 1;
    else slot = this.activeSlot === 1 ? 1 : 0;

    if (slot === 0) this.primaryWeapon = weaponId;
    else this.secondaryWeapon = weaponId;
    this.slotOwned[slot] = true;
    this.slotAmmo[slot] = {
      mag: WEAPONS[weaponId].magSize,
      reserve: WEAPONS[weaponId].reserveStart,
    };
    this.activeSlot = slot;
    const att = this.attachments[weaponId] || WEAPONS[weaponId].defaultAttachments;
    this.playerRig.setWeapon(weaponId, att.sight, att.muzzle);
    this.fpViewmodel.setWeapon(weaponId, att.sight, att.muzzle);
    this.reloadTimer = 0;
    tacticalAudio.playSupplyBoxOpen();
    this.emitHud();
  }

  public buyGunShopAmmo() {
    if (this.phase !== 'playing' || this.mode !== 'zombies') return;
    const cost = 300;
    if (this.zombiePoints < cost || (!this.slotOwned[0] && !this.slotOwned[1])) return;
    this.zombiePoints -= cost;
    if (this.slotOwned[0]) {
      this.slotAmmo[0].mag = WEAPONS[this.primaryWeapon].magSize;
      this.slotAmmo[0].reserve = WEAPONS[this.primaryWeapon].reserveStart;
    }
    if (this.slotOwned[1]) {
      this.slotAmmo[1].mag = WEAPONS[this.secondaryWeapon].magSize;
      this.slotAmmo[1].reserve = WEAPONS[this.secondaryWeapon].reserveStart;
    }
    tacticalAudio.playPickup();
    this.emitHud();
  }

  public buyGunShopPlates() {
    if (this.phase !== 'playing' || this.mode !== 'zombies') return;
    const cost = 250;
    if (this.zombiePoints < cost) return;
    this.zombiePoints -= cost;
    this.playerPlates = Math.min(this.maxPlates, this.playerPlates + 2);
    this.playerArmor = this.maxArmor;
    tacticalAudio.playArmorInsert();
    this.emitHud();
  }

  public returnToLobby() {
    this.exitPointerLockSafe();
    this.fpViewmodel.root.visible = false;
    this.resetMatchState(
      {
        primary: this.primaryWeapon,
        secondary: this.secondaryWeapon,
        mode: this.mode,
        perspective: this.perspective,
        attachments: this.attachments,
      },
      'lobby',
    );
    this.emitHud();
  }

  public toggleMute(): boolean {
    tacticalAudio.unlock();
    const m = tacticalAudio.toggleMute();
    this.emitHud();
    return m;
  }

  public setControls(next: ControlSettings) {
    this.controls = {
      lookSens: THREE.MathUtils.clamp(next.lookSens, 0.2, 2.5),
      adsSens: THREE.MathUtils.clamp(next.adsSens, 0.2, 1.8),
      aimAssistEnabled: Boolean(next.aimAssistEnabled),
      aimAssistStrength: THREE.MathUtils.clamp(next.aimAssistStrength, 0, 1),
    };
    if (!this.controls.aimAssistEnabled || this.controls.aimAssistStrength <= 0) {
      this.aimAssistActive = false;
      this.aimAssistFriction = 1;
    }
    this.emitHud();
  }

  private requestPointerLockSafe() {
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            this.pointerLockFailed = true;
            this.emitHud();
          });
        }
      }
    } catch {
      this.pointerLockFailed = true;
    }
  }

  private exitPointerLockSafe() {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  private handlePointerLockChange() {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (locked) {
      this.pointerLockFailed = false;
    }
    this.emitHud();
  }

  private ensureArenaForMode(mode: MatchMode) {
    const wantVerdansk = mode === 'br';
    if (wantVerdansk) {
      if (!this.verdanskArena) {
        this.verdanskArena = buildVerdanskArena(this.maxAniso);
        this.verdanskArena.group.visible = false;
        this.scene.add(this.verdanskArena.group);
      }
      this.yardArena.group.visible = false;
      this.verdanskArena.group.visible = true;
      this.arena = this.verdanskArena;
      this.scene.fog = new THREE.FogExp2(0x9fb8c9, 0.0021);
    } else {
      if (this.verdanskArena) this.verdanskArena.group.visible = false;
      this.yardArena.group.visible = true;
      this.arena = this.yardArena;
      this.scene.fog = new THREE.FogExp2(0xc7d8e3, 0.0082);
    }
  }

  private initBots() {
    this.bots.forEach((b) => {
      this.scene.remove(b.rig.root);
      if (b.parachuteMesh) this.scene.remove(b.parachuteMesh);
    });
    this.bots = [];
    this.botHitboxes = [];

    const spawnBot = (
      id: string,
      name: string,
      team: BotActor['team'],
      sp: THREE.Vector3,
      idx: number,
      airDrop = false,
    ) => {
      const rigKind = team === 'ally' ? 'ally' : team === 'zombie' ? 'zombie' : 'enemy';
      const rig = createOperatorRig(rigKind, id, this.gunTextures);
      const weapon = BOT_WEAPONS[idx % BOT_WEAPONS.length];
      if (team !== 'zombie') {
        const bAtt = WEAPONS[weapon].defaultAttachments;
        rig.setWeapon(weapon, bAtt.sight, bAtt.muzzle);
      }
      this.scene.add(rig.root);
      this.botHitboxes.push(rig.bodyHitbox, rig.headHitbox);

      let parachuteMesh: THREE.Group | null = null;
      if (airDrop) {
        parachuteMesh = createParachuteMesh(0x334155);
        parachuteMesh.visible = false;
        this.scene.add(parachuteMesh);
      }

      const isZ = team === 'zombie';
      const isBr = this.mode === 'br';
      const maxHp = isZ ? 85 + this.waveNumber * 22 : 100;
      const maxArmor = isZ ? 0 : isBr ? 100 : 55;

      this.bots.push({
        id,
        name,
        team,
        rig,
        pos: sp.clone(),
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: maxHp,
        maxHp,
        armor: maxArmor,
        maxArmor,
        weapon,
        alive: true,
        respawnTimer: 0,
        waypointIdx: (idx * 2) % this.arena.waypoints.length,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        strafeTimer: 1.5,
        fireCooldown: 0.65 + (idx % 4) * 0.15,
        burstLeft: 4,
        burstPause: 0,
        hitFlashTimer: 0,
        recoilKick: 0,
        muzzleTimer: 0,
        revealTimer: 0,
        spottedFireTimer: 0,
        alert: isZ,
        reactionTimer: 0.35,
        lastSawPlayer: new THREE.Vector3(),
        hasSeenPlayer: isZ,
        stunTimer: 0,
        attackCooldown: 0,
        brStage: airDrop ? 'plane' : 'ground',
        dropDelay: 1.5 + idx * 1.45,
        parachuteMesh,
      });
    };

    const northBase = [
      new THREE.Vector3(-4.5, 0, 28.5),
      new THREE.Vector3(4.5, 0, 28.5),
      new THREE.Vector3(0, 0, 26.8),
    ];
    const southBase = [
      new THREE.Vector3(-5.0, 0, -28.5),
      new THREE.Vector3(5.0, 0, -28.5),
      new THREE.Vector3(-2.0, 0, -26.5),
      new THREE.Vector3(2.0, 0, -26.5),
    ];

    if (this.mode === 'tdm' || this.mode === 'frontline') {
      for (let i = 0; i < 3; i++) {
        spawnBot(`ally-${i}`, ALLY_NAMES[i], 'ally', northBase[i], i);
      }
      for (let i = 0; i < 4; i++) {
        const sp =
          this.mode === 'frontline'
            ? southBase[i]
            : this.arena.spawnPoints[i % this.arena.spawnPoints.length];
        spawnBot(`bot-${i}`, BOT_NAMES[i % BOT_NAMES.length], 'enemy', sp, i + 3);
      }
    } else if (this.mode === 'br') {
      // Warzone Verdansk: 14 rival operators jump from the C-130 Cargo Plane alongside you!
      for (let i = 0; i < 14; i++) {
        const sp =
          this.phase === 'playing'
            ? this.brPlaneStart.clone()
            : this.arena.spawnPoints[i % this.arena.spawnPoints.length].clone();
        spawnBot(`bot-${i}`, BOT_NAMES[i % BOT_NAMES.length], 'ffa', sp, i, this.phase === 'playing');
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const sp = this.arena.spawnPoints[i % this.arena.spawnPoints.length];
        spawnBot(`zombie-${i}`, 'Zombie', 'zombie', sp, i);
      }
    }
  }

  private resetMatchState(loadout: LoadoutConfig, nextPhase: GamePhase) {
    this.phase = nextPhase;
    this.primaryWeapon = loadout.primary;
    this.secondaryWeapon = loadout.secondary;
    this.mode = loadout.mode;
    this.perspective = loadout.perspective;
    this.attachments = { ...this.attachments, ...loadout.attachments };
    this.targetKills = 30;
    this.waveNumber = 1;
    this.waveKillsRemaining = 8;
    this.waveBreakTimer = 0;
    this.gunShopOpen = false;
    this.brLootBanner = null;
    this.brLootBannerTimer = 0;

    // Swap arena: Verdansk for Warzone Battle Royale, Coastal Yard for all other modes
    this.ensureArenaForMode(this.mode === 'br' && nextPhase === 'playing' ? 'br' : 'tdm');

    this.playerKills = 0;
    this.allyKills = 0;
    this.enemyKills = 0;
    this.deaths = 0;
    this.streak = 0;
    this.matchTime = 0;
    this.respawnShieldTimer = this.mode === 'frontline' ? 2.2 : 0;

    // Warzone armor carrier: 3-plate (150) vest in BR, 2-plate (100) in arena modes
    this.maxArmor = this.mode === 'br' ? 150 : 100;
    this.maxPlates = this.mode === 'br' ? 6 : 4;

    // Reset Battle Royale Verdansk gas ring & C-130 plane drop
    if (this.mode === 'br' && nextPhase === 'playing') {
      if (this.verdanskArena) this.verdanskArena.resetSupplyBoxes();
      this.brZoneRadius = 185;
      this.brZoneTargetRadius = 26;
      this.brZonePhase = 1;
      // Pick final circle center near one of the major POIs
      const hubs = [
        [56, 8], [32, 56], [-68, -28], [-82, 8], [76, 102], [16, -26], [-10, -108],
      ];
      const hub = hubs[Math.floor(Math.random() * hubs.length)];
      this.brZoneCenterX = hub[0] + (Math.random() - 0.5) * 18;
      this.brZoneCenterZ = hub[1] + (Math.random() - 0.5) * 18;
      this.brInStorm = false;
      this.brStormTick = 0;
      this.brCash = 0;
      this.brStamina = 100;
      this.isTacSprinting = false;
      this.isCrouching = false;
      this.isDiving = false;
      this.diveTimer = 0;
      this.isMantling = false;
      this.mantleTimer = 0;

      // Random diagonal C-130 flight path across Verdansk
      const a = Math.random() * Math.PI * 2;
      this.brPlaneStart.set(Math.cos(a) * -190, 146, Math.sin(a) * -190);
      this.brPlaneEnd.set(Math.cos(a) * 190, 146, Math.sin(a) * 190);
      this.brPlaneProgress = 0;
      this.brPlanePos.copy(this.brPlaneStart);
      this.brPlaneYaw = Math.atan2(
        this.brPlaneEnd.x - this.brPlaneStart.x,
        this.brPlaneEnd.z - this.brPlaneStart.z,
      );
      this.brPlane.group.position.copy(this.brPlanePos);
      this.brPlane.group.rotation.y = this.brPlaneYaw;
      this.brPlane.group.visible = true;
      this.brStage = 'plane';

      this.brZoneMesh.visible = true;
      this.brZoneMesh.position.set(this.brZoneCenterX, 95, this.brZoneCenterZ);
      this.brZoneMesh.scale.set(this.brZoneRadius, 1, this.brZoneRadius);
    } else {
      this.brStage = 'ground';
      this.brZoneMesh.visible = false;
      this.brPlane.group.visible = false;
      this.brInStorm = false;
      this.isTacSprinting = false;
      this.isCrouching = false;
      this.isDiving = false;
      this.isMantling = false;
    }
    this.playerParachute.visible = false;

    // Reset Zombies Mystery Box & side Gun Shop
    this.zombiePoints = 650;
    this.mysteryBoxState = 'idle';
    this.mysteryBoxTimer = 0;
    this.mysteryBoxLabel = '';
    this.mysteryBox.group.visible = nextPhase === 'playing' && this.mode === 'zombies';
    this.gunShopGroup.visible = nextPhase === 'playing' && this.mode === 'zombies';
    this.mysteryBox.lidPivot.rotation.x = 0;
    this.mysteryBox.spinner.visible = false;
    (this.mysteryBox.beacon.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);

    this.stats = {
      damageDealt: 0,
      headshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      longestStreak: 0,
    };
    this.killFeed = [];
    this.floatingDamages = [];
    this.hitmarkerKind = 'none';
    this.damageDirAngle = null;
    this.damageDirAlpha = 0;
    this.hurtFlash = 0;
    this.camShake = 0;

    // Reset player
    if (this.mode === 'br' && nextPhase === 'playing') {
      this.playerPos.copy(this.brPlaneStart);
      this.playerYaw = this.brPlaneYaw;
      this.playerPitch = 0.25;
      this.playerOnGround = false;
    } else {
      this.playerPos.copy(this.arena.playerSpawn);
      this.playerYaw = Math.PI;
      this.playerPitch = 0.04;
      this.playerOnGround = true;
    }
    this.playerVel.set(0, 0, 0);
    this.playerHp = this.maxHp;
    this.playerArmor = this.maxArmor;
    this.playerPlates = this.mode === 'br' ? 3 : 3;
    this.platingTimer = 0;
    this.playerRespawnTimer = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    // Battle Royale & Zombies spawn knife-only (must loot Supply Boxes in BR or buy from Gun Shop in Zombies!)
    const startKnifeOnly = nextPhase === 'playing' && (this.mode === 'br' || this.mode === 'zombies');
    if (startKnifeOnly) {
      this.slotOwned = [false, false];
      this.activeSlot = 2;
      this.slotAmmo = [
        { mag: 0, reserve: 0 },
        { mag: 0, reserve: 0 },
      ];
      this.playerRig.setKarambitMode(true);
      this.fpViewmodel.setKarambitMode(true);
    } else {
      this.slotOwned = [true, true];
      this.activeSlot = 0;
      this.slotAmmo = [
        { mag: WEAPONS[this.primaryWeapon].magSize, reserve: WEAPONS[this.primaryWeapon].reserveStart },
        { mag: WEAPONS[this.secondaryWeapon].magSize, reserve: WEAPONS[this.secondaryWeapon].reserveStart },
      ];
      const startAtt = this.attachments[this.primaryWeapon] || WEAPONS[this.primaryWeapon].defaultAttachments;
      this.playerRig.setWeapon(this.primaryWeapon, startAtt.sight, startAtt.muzzle);
      this.fpViewmodel.setWeapon(this.primaryWeapon, startAtt.sight, startAtt.muzzle);
    }
    this.fpViewmodel.root.visible = nextPhase === 'playing' && this.perspective === 'fpp' && this.brStage === 'ground';
    this.playerRig.root.visible = this.brStage !== 'plane';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.recoilKick = 0;
    this.spreadBloom = 0;
    this.grenadesCount = this.maxGrenades;
    this.grenadeRechargeTimer = 0;
    this.flashCount = this.maxFlashes;
    this.flashRechargeTimer = 0;
    this.blindFlash = 0;
    this.uavCharge = 55;
    this.uavActiveTimer = 0;
    this.uavRingMesh.visible = false;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;

    // Clear dynamic VFX
    this.tracers.forEach((t) => this.scene.remove(t.mesh));
    this.tracers = [];
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles = [];
    this.grenades.forEach((g) => this.scene.remove(g.mesh));
    this.grenades = [];
    this.shockwaves.forEach((s) => this.scene.remove(s.mesh));
    this.shockwaves = [];
    this.lootDrops.forEach((l) => this.scene.remove(l.mesh));
    this.lootDrops = [];

    // Rebuild bots cleanly for the chosen game mode
    this.initBots();
  }

  private getActiveWeaponId(): WeaponId {
    return this.activeSlot === 1 ? this.secondaryWeapon : this.primaryWeapon;
  }

  private getEffectiveActiveWeapon(): EffectiveWeapon {
    const id = this.getActiveWeaponId();
    const att = this.attachments[id] || WEAPONS[id].defaultAttachments;
    return computeEffectiveWeapon(id, att);
  }

  private switchSlot(slot: 0 | 1 | 2) {
    if (this.phase !== 'playing' || slot === this.activeSlot) return;
    if (slot !== 2 && !this.slotOwned[slot]) return;
    this.activeSlot = slot;
    this.reloadTimer = 0;
    this.platingTimer = 0;
    this.fireCooldown = slot === 2 ? 0.2 : 0.22;
    if (slot === 2) {
      this.playerRig.setKarambitMode(true);
      this.fpViewmodel.setKarambitMode(true);
      tacticalAudio.playKnifeDraw();
    } else {
      const wId = this.getActiveWeaponId();
      const att = this.attachments[wId] || WEAPONS[wId].defaultAttachments;
      this.playerRig.setWeapon(wId, att.sight, att.muzzle);
      this.fpViewmodel.setWeapon(wId, att.sight, att.muzzle);
      tacticalAudio.playReloadClick('start');
    }
    this.emitHud();
  }

  private performKarambitSlash() {
    this.fireCooldown = 0.36;
    this.platingTimer = 0;
    this.fpViewmodel.triggerKnifeSlash();
    this.playerRig.triggerKnifeSlash();
    tacticalAudio.playKnifeSlash();

    // Crisp forward lunge impulse for Rivals-style melee rush
    this.camera.getWorldDirection(_fwd);
    _fwd.y = 0;
    if (_fwd.lengthSq() > 0.001) {
      _fwd.normalize();
      this.playerVel.addScaledVector(_fwd, 2.8);
    }

    // Check melee strike cone in front of player (3.8m reach)
    this.camera.getWorldPosition(_v1);
    this.camera.getWorldDirection(_v2);
    let bestBot: BotActor | null = null;
    let bestDist = 3.85;
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.team === 'ally') continue;
      _aimPoint.set(b.pos.x, b.pos.y + 1.25, b.pos.z);
      _v3.subVectors(_aimPoint, _v1);
      const dist = _v3.length();
      if (dist > bestDist) continue;
      _v3.multiplyScalar(1 / Math.max(0.01, dist));
      if (_v2.dot(_v3) > 0.62) {
        bestDist = dist;
        bestBot = b;
      }
    }

    if (bestBot) {
      const isCrit = bestDist < 2.25;
      const dmg = isCrit ? 115 : 68;
      const hitPt = bestBot.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
      const kind = this.damageBot(bestBot, dmg, isCrit, hitPt, 'Karambit');
      this.spawnSparks(hitPt, 0xf8fafc, 8, 6);
      tacticalAudio.playKnifeHit();
      this.hitmarkerKind = kind;
      this.hitmarkerSeq++;
      tacticalAudio.playHitmarker(kind);
    }
  }

  private startReload() {
    if (this.phase !== 'playing' || this.activeSlot === 2 || this.reloadTimer > 0 || this.playerRespawnTimer > 0) return;
    const spec = WEAPONS[this.getActiveWeaponId()];
    const ammo = this.slotAmmo[this.activeSlot];
    if (ammo.mag >= spec.magSize || ammo.reserve <= 0) return;
    this.platingTimer = 0;
    this.reloadDuration = spec.reloadTime;
    this.reloadTimer = spec.reloadTime;
    tacticalAudio.playReloadClick('start');
  }

  private startArmorPlate() {
    if (this.phase !== 'playing' || this.playerRespawnTimer > 0) return;
    if (this.mode === 'br' && this.brStage === 'ground' && this.tryOpenNearbySupplyBox()) {
      return;
    }
    if (this.mode === 'zombies' && this.playerPos.distanceTo(this.gunShopPos) <= 4.6) {
      this.setGunShopOpen(!this.gunShopOpen);
      return;
    }
    if (this.platingTimer > 0 || this.brStage !== 'ground') return;
    if (this.playerPlates <= 0 || this.playerArmor >= this.maxArmor) return;
    this.reloadTimer = 0;
    this.platingTimer = this.platingDuration;
    tacticalAudio.playReloadClick('start');
  }

  private tryOpenNearbySupplyBox(): boolean {
    if (!this.verdanskArena) return false;
    for (const box of this.verdanskArena.supplyBoxes) {
      if (box.opened) continue;
      if (box.pos.distanceTo(this.playerPos) <= 3.4) {
        box.opened = true;
        box.lidPivot.rotation.x = -1.45;
        box.glow.visible = false;
        this.brCash += 1500;
        this.playerPlates = Math.min(this.maxPlates, this.playerPlates + 2);
        this.grenadesCount = this.maxGrenades;
        this.flashCount = this.maxFlashes;
        this.uavCharge = Math.min(100, this.uavCharge + 25);

        // Award a RANDOM weapon with a RANDOM sight & RANDOM muzzle!
        const pool = WEAPON_LIST.filter(
          (w) =>
            (!this.slotOwned[0] || w.id !== this.primaryWeapon) &&
            (!this.slotOwned[1] || w.id !== this.secondaryWeapon),
        );
        const pickedWeapon = (pool.length > 0 ? pool : WEAPON_LIST)[
          Math.floor(Math.random() * (pool.length > 0 ? pool.length : WEAPON_LIST.length))
        ];
        const pickedSight = SIGHT_LIST[Math.floor(Math.random() * SIGHT_LIST.length)];
        const pickedMuzzle = MUZZLE_LIST[Math.floor(Math.random() * MUZZLE_LIST.length)];

        // Fill empty slot first, otherwise replace active gun slot
        let slot: 0 | 1;
        if (!this.slotOwned[0]) slot = 0;
        else if (!this.slotOwned[1]) slot = 1;
        else slot = this.activeSlot === 1 ? 1 : 0;

        if (slot === 0) this.primaryWeapon = pickedWeapon.id;
        else this.secondaryWeapon = pickedWeapon.id;
        this.slotOwned[slot] = true;
        this.attachments[pickedWeapon.id] = { sight: pickedSight.id, muzzle: pickedMuzzle.id };
        this.slotAmmo[slot] = {
          mag: pickedWeapon.magSize,
          reserve: pickedWeapon.reserveStart,
        };
        if (this.slotOwned[0] && slot !== 0) this.slotAmmo[0].reserve += WEAPONS[this.primaryWeapon].magSize;
        if (this.slotOwned[1] && slot !== 1) this.slotAmmo[1].reserve += WEAPONS[this.secondaryWeapon].magSize;

        this.activeSlot = slot;
        this.reloadTimer = 0;
        this.playerRig.setWeapon(pickedWeapon.id, pickedSight.id, pickedMuzzle.id);
        this.fpViewmodel.setWeapon(pickedWeapon.id, pickedSight.id, pickedMuzzle.id);

        const rarity: BrLootBanner['rarity'] =
          pickedSight.id === 'scope3x' || pickedWeapon.stats.dmg >= 88
            ? 'epic'
            : pickedSight.id === 'holo' || pickedMuzzle.id === 'suppressor'
            ? 'rare'
            : 'common';
        this.brLootBanner = {
          weaponName: pickedWeapon.name,
          sightName: pickedSight.name,
          muzzleName: pickedMuzzle.name,
          rarity,
        };
        this.brLootBannerTimer = 3.2;

        tacticalAudio.playSupplyBoxOpen();
        this.spawnSparks(box.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfbbf24, 18, 7.5);
        this.emitHud();
        return true;
      }
    }
    return false;
  }

  private throwGrenade(quickJump = false) {
    if (this.phase !== 'playing' || this.grenadesCount <= 0 || this.playerRespawnTimer > 0) return;
    this.grenadesCount--;
    this.platingTimer = 0;

    const gMesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: quickJump ? 0x1e293b : 0x3f4c3a, roughness: 0.45, metalness: 0.58 }),
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.06, 10),
      new THREE.MeshStandardMaterial({
        color: quickJump ? 0x38bdf8 : 0xef4444,
        emissive: quickJump ? 0x0ea5e9 : 0xef4444,
        emissiveIntensity: 0.95,
      }),
    );
    gMesh.add(body, band);

    let startPos: THREE.Vector3;
    let vel: THREE.Vector3;
    let fuse: number;

    if (quickJump) {
      // Famous Rivals Quick Grenade Jump: drops a fast-fuse blast grenade right below feet!
      startPos = this.playerPos.clone().add(new THREE.Vector3(0, 0.65, 0));
      this.camera.getWorldDirection(_fwd);
      _fwd.y = 0;
      if (_fwd.lengthSq() > 0.001) _fwd.normalize();
      // Place slightly behind travel direction so explosion launches you forward + skyward!
      startPos.addScaledVector(_fwd, -0.35);
      vel = this.playerVel.clone().multiplyScalar(0.35);
      vel.y = -4.5;
      fuse = 0.42;
      if (this.playerOnGround) {
        this.playerVel.y = 5.4; // Crisp pre-hop right into the blast!
        this.playerOnGround = false;
      }
    } else {
      startPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0));
      this.camera.getWorldDirection(_fwd);
      startPos.addScaledVector(_fwd, 0.65);
      vel = _fwd.clone().multiplyScalar(21.5);
      vel.y += 6.2;
      fuse = 1.52;
    }

    gMesh.position.copy(startPos);
    this.scene.add(gMesh);

    this.grenades.push({
      kind: 'frag',
      mesh: gMesh,
      pos: startPos,
      vel,
      fuse,
      beepTimer: 0.2,
      fromPlayer: true,
    });
    tacticalAudio.playSlide();
  }

  private throwFlashbang() {
    if (this.phase !== 'playing' || this.flashCount <= 0 || this.playerRespawnTimer > 0) return;
    this.flashCount--;
    this.platingTimer = 0;

    // Distinct brushed-aluminum M84 flashbang canister with yellow/white band
    const fMesh = new THREE.Group();
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.72 }),
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.116, 0.06, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.9,
      }),
    );
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 }),
    );
    topCap.position.y = 0.19;
    fMesh.add(can, band, topCap);

    const startPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0));
    this.camera.getWorldDirection(_fwd);
    startPos.addScaledVector(_fwd, 0.65);
    const vel = _fwd.clone().multiplyScalar(22.5);
    vel.y += 5.4;

    fMesh.position.copy(startPos);
    this.scene.add(fMesh);

    this.grenades.push({
      kind: 'flash',
      mesh: fMesh,
      pos: startPos,
      vel,
      fuse: 0.98,
      beepTimer: 0.2,
      fromPlayer: true,
    });
    tacticalAudio.playSlide();
  }

  private triggerUav() {
    if (this.phase !== 'playing' || this.uavCharge < 100 || this.playerRespawnTimer > 0) return;
    this.uavCharge = 0;
    this.uavActiveTimer = 7.0;
    this.uavRingMesh.visible = true;
    this.uavRingMesh.position.set(this.playerPos.x, this.playerPos.y + 0.18, this.playerPos.z);
    this.uavRingMesh.scale.set(1, 1, 1);
    (this.uavRingMesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
    this.bots.forEach((b) => {
      if (b.alive && b.team !== 'ally') b.revealTimer = 7.0;
    });
    tacticalAudio.playUavPulse();
    this.emitHud();
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.keys.has(e.code)) return;
    this.keys.add(e.code);

    if (e.code === 'Escape') {
      if (this.gunShopOpen) {
        this.setGunShopOpen(false);
        return;
      }
      if (this.phase === 'playing') {
        this.phase = 'paused';
        this.exitPointerLockSafe();
        this.emitHud();
      } else if (this.phase === 'paused') {
        this.resumeMatch();
      }
      return;
    }

    if (e.code === 'KeyM' && this.mode !== 'br') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;
    if (this.gunShopOpen) {
      if (e.code === 'KeyE') this.setGunShopOpen(false);
      return;
    }

    if (e.code === 'Digit1') this.switchSlot(0);
    else if (e.code === 'Digit2') this.switchSlot(1);
    else if (e.code === 'Digit3') this.switchSlot(2);
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyE') this.startArmorPlate();
    else if (e.code === 'KeyF') this.toggleCameraMode();
    else if (e.code === 'KeyG' && this.brStage === 'ground') this.throwGrenade(e.shiftKey);
    else if (e.code === 'KeyX' && this.brStage === 'ground') this.throwGrenade(true);
    else if (e.code === 'KeyT' && this.brStage === 'ground') this.throwFlashbang();
    else if (e.code === 'KeyB') this.tryOpenMysteryBox();
    else if (e.code === 'KeyZ' && this.mode === 'br' && this.brStage === 'ground') {
      this.tryDolphinDive();
    } else if (e.code === 'KeyI') {
      if (this.activeSlot === 2) {
        this.fpViewmodel.triggerKnifeInspect();
        tacticalAudio.playKnifeDraw();
      }
    } else if (e.code === 'KeyV') this.triggerUav();
    else if (e.code === 'KeyQ') {
      if (this.perspective === 'tpp') {
        this.shoulderSide = this.shoulderSide === 1 ? -1 : 1;
      }
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.tryStartSlide();
    } else if (e.code === 'Space') {
      this.tryJump();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent) {
    tacticalAudio.unlock();
    if (this.phase !== 'playing' || this.gunShopOpen) return;

    if (!this.pointerLocked && !this.pointerLockFailed) {
      this.requestPointerLockSafe();
    }

    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.shotQueued = true;
      if (!this.pointerLocked) {
        this.dragAiming = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    } else if (e.button === 2) {
      if (this.activeSlot === 2) {
        this.fpViewmodel.triggerKnifeInspect();
        tacticalAudio.playKnifeDraw();
      } else {
        this.mouseDownRight = true;
      }
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.dragAiming = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.phase !== 'playing' || this.gunShopOpen) return;
    const isAds = this.mouseDownRight && !this.isSliding;
    const activeWId = this.getActiveWeaponId();
    const activeAtt = this.attachments[activeWId] || WEAPONS[activeWId].defaultAttachments;
    const baseHipSens = 0.0022;
    const isSniperWeapon = activeWId === 'ksr50' || activeWId === 'dlq33';
    const baseAdsSens =
      isSniperWeapon && activeAtt.sight === 'scope3x'
        ? 0.00112
        : activeAtt.sight === 'scope3x'
        ? 0.00138
        : 0.00185;
    const userMult = isAds ? this.controls.adsSens : this.controls.lookSens;
    const friction = this.controls.aimAssistEnabled ? this.aimAssistFriction : 1;
    const sens = (isAds ? baseAdsSens : baseHipSens) * userMult * friction;

    if (this.pointerLocked) {
      // Clamp sudden browser pointer-lock spikes so the camera never overshoots wildly
      const dx = THREE.MathUtils.clamp(e.movementX, -140, 140);
      const dy = THREE.MathUtils.clamp(e.movementY, -140, 140);
      if (dx !== 0 || dy !== 0) {
        this.recentAimMoveTimer = 0.25;
      }
      this.playerYaw -= dx * sens;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + dy * sens, -0.78, 0.72);
      this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00045, -0.028, 0.028);
      this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00035, -0.02, 0.02);
    } else if (this.dragAiming) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastPointerX, -140, 140);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastPointerY, -140, 140);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (dx !== 0 || dy !== 0) {
        this.recentAimMoveTimer = 0.25;
      }
      this.playerYaw -= dx * sens * 1.4;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + dy * sens * 1.4, -0.78, 0.72);
      this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00045, -0.028, 0.028);
      this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00035, -0.02, 0.02);
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) > 6) {
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = ((this.activeSlot + dir + 3) % 3) as 0 | 1 | 2;
      this.switchSlot(next);
    }
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private tryStartSlide() {
    if (this.brStage !== 'ground' || this.playerRespawnTimer > 0) return;
    if (this.isSliding) {
      // Pressing C again during slide cancels into crouch stance
      this.isSliding = false;
      this.isCrouching = true;
      return;
    }
    const moveLen = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.mode === 'br' && moveLen < 3.0) {
      this.isCrouching = !this.isCrouching;
      return;
    }
    if (this.slideCooldown > 0 || !this.playerOnGround || moveLen < 2.0) return;
    this.isCrouching = false;
    this.isSliding = true;
    this.slideTimer = this.mode === 'br' ? 0.62 : 0.52;
    this.slideCooldown = this.mode === 'br' ? 0.35 : 0.48;
    this.slideDir.set(this.playerVel.x, 0, this.playerVel.z).normalize();
    tacticalAudio.playSlide();
  }

  private tryDolphinDive() {
    if (this.isDiving || this.isSliding || !this.playerOnGround || this.playerRespawnTimer > 0) return;
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    this.isDiving = true;
    this.isCrouching = false;
    this.diveTimer = 0.62;
    this.playerVel.x = fwdX * 15.2;
    this.playerVel.z = fwdZ * 15.2;
    this.playerVel.y = 5.4;
    this.playerOnGround = false;
    tacticalAudio.playSlide();
  }

  private jumpFromPlane() {
    if (this.brStage !== 'plane') return;
    this.brStage = 'freefall';
    this.playerPos.copy(this.brPlanePos);
    this.playerPos.y -= 3.2;
    this.playerVel.set(Math.sin(this.brPlaneYaw) * 14, -10, Math.cos(this.brPlaneYaw) * 14);
    this.playerPitch = 0.32;
    this.playerRig.root.visible = true;
    this.playerParachute.visible = false;
    tacticalAudio.playPlaneJump();
    this.emitHud();
  }

  private tryJump() {
    if (this.playerRespawnTimer > 0) return;

    // Warzone Plane -> Freefall -> Parachute deploy / cut!
    if (this.mode === 'br') {
      if (this.brStage === 'plane') {
        this.jumpFromPlane();
        return;
      }
      if (this.brStage === 'freefall') {
        this.brStage = 'parachute';
        this.playerParachute.visible = true;
        tacticalAudio.playParachuteOpen();
        this.emitHud();
        return;
      }
      if (this.brStage === 'parachute') {
        const floorY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
        if (this.playerPos.y - floorY > 14) {
          this.brStage = 'freefall';
          this.playerParachute.visible = false;
          tacticalAudio.playParachuteCut();
          this.emitHud();
        }
        return;
      }
    }

    // Warzone Mantle / Vault onto nearby wall or crate ledge (0.55m - 2.35m tall)
    if (this.mode === 'br' && !this.isMantling) {
      const fx = Math.sin(this.playerYaw);
      const fz = Math.cos(this.playerYaw);
      const probeX = this.playerPos.x + fx * 1.15;
      const probeZ = this.playerPos.z + fz * 1.15;
      const ledgeY = this.arena.groundHeightAt(probeX, probeZ, this.playerPos.y + 1.85);
      const diff = ledgeY - this.playerPos.y;
      if (diff >= 0.6 && diff <= 2.35) {
        this.isMantling = true;
        this.mantleTimer = 0.28;
        this.mantleTargetY = ledgeY;
        this.playerPos.x += fx * 0.7;
        this.playerPos.z += fz * 0.7;
        this.isSliding = false;
        this.isCrouching = false;
        tacticalAudio.playMantle();
        return;
      }
    }

    // Slide-Cancel straight into fresh Warzone sprint/jump momentum!
    if (this.isSliding) {
      this.isSliding = false;
      this.isCrouching = false;
      this.brStamina = Math.min(100, this.brStamina + 28);
      const boostSpd = this.mode === 'br' ? 14.2 : this.activeSlot === 2 ? 18.2 : 16.4;
      this.playerVel.x = this.slideDir.x * boostSpd;
      this.playerVel.z = this.slideDir.z * boostSpd;
      this.blastAirTimer = Math.max(this.blastAirTimer, 0.35);
      this.playerVel.y = this.mode === 'br' ? 7.8 : 9.0;
      this.playerOnGround = false;
      this.coyoteTimer = 0;
      return;
    }

    if (this.playerOnGround || this.coyoteTimer > 0) {
      this.isCrouching = false;
      this.playerVel.y = 9.0;
      this.playerOnGround = false;
      this.coyoteTimer = 0;
    }
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number, actorHeight: number) {
    const cList = this.arena.colliders;
    for (let i = 0; i < cList.length; i++) {
      const b = cList[i];
      if (pos.y >= b.maxY - 0.16 || pos.y + actorHeight <= b.minY + 0.05) continue;

      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest edge
          const penL = pos.x - b.minX;
          const penR = b.maxX - pos.x;
          const penN = pos.z - b.minZ;
          const penS = b.maxZ - pos.z;
          const minPen = Math.min(penL, penR, penN, penS);
          if (minPen === penL) pos.x = b.minX - radius;
          else if (minPen === penR) pos.x = b.maxX + radius;
          else if (minPen === penN) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
    // Keep strictly inside arena yard
    const lim = this.arena.halfSize - radius - 0.1;
    pos.x = THREE.MathUtils.clamp(pos.x, -lim, lim);
    pos.z = THREE.MathUtils.clamp(pos.z, -lim, lim);
  }

  private tryOpenMysteryBox() {
    if (this.phase !== 'playing' || this.mode !== 'zombies' || this.playerRespawnTimer > 0) return;
    if (this.mysteryBoxState === 'spinning') return;
    if (this.playerPos.distanceTo(this.mysteryBoxPos) > 4.0) return;
    if (this.zombiePoints < this.mysteryBoxCost) return;

    this.zombiePoints -= this.mysteryBoxCost;
    this.mysteryBoxState = 'spinning';
    this.mysteryBoxTimer = 1.85;
    this.mysteryBoxLabel = 'Rolling...';
    this.mysteryBox.spinner.visible = true;
    (this.mysteryBox.beacon.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
    tacticalAudio.playMysteryBoxSpin();
    this.emitHud();
  }

  private resolveMysteryBoxReward() {
    const r = Math.random();
    let awarded: WeaponId;
    let isWonder = false;

    // Exact 1% combined chance for Wonder Weapons (Ray Gun / Ray Shotgun / Laser Gun)!
    if (r < 0.01) {
      isWonder = true;
      if (r < 0.0034) awarded = 'raygun';
      else if (r < 0.0067) awarded = 'rayshotgun';
      else awarded = 'lasergun';
    } else {
      const pool = WEAPON_LIST.filter((w) => w.id !== this.primaryWeapon && w.id !== this.secondaryWeapon);
      awarded = pool[Math.floor(Math.random() * pool.length)].id;
    }

    // Place Mystery Box reward into empty slot first, otherwise replace active slot
    let slot: 0 | 1;
    if (!this.slotOwned[0]) slot = 0;
    else if (!this.slotOwned[1]) slot = 1;
    else slot = this.activeSlot === 1 ? 1 : 0;

    if (slot === 0) this.primaryWeapon = awarded;
    else this.secondaryWeapon = awarded;
    this.slotOwned[slot] = true;

    this.slotAmmo[slot] = {
      mag: WEAPONS[awarded].magSize,
      reserve: WEAPONS[awarded].reserveStart,
    };

    const att = this.attachments[awarded] || WEAPONS[awarded].defaultAttachments;
    this.activeSlot = slot;
    this.playerRig.setWeapon(awarded, att.sight, att.muzzle);
    this.fpViewmodel.setWeapon(awarded, att.sight, att.muzzle);
    this.reloadTimer = 0;

    this.mysteryBoxState = isWonder ? 'won_wonder' : 'won_gun';
    this.mysteryBoxLabel = WEAPONS[awarded].name;
    this.mysteryBoxTimer = 2.6;
    this.mysteryBox.spinner.visible = false;

    if (isWonder) {
      (this.mysteryBox.beacon.material as THREE.MeshBasicMaterial).color.setHex(0x22d3ee);
      this.spawnSparks(this.mysteryBoxPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x22d3ee, 24, 9);
      tacticalAudio.playWonderWin();
    } else {
      tacticalAudio.playPickup();
    }
    this.emitHud();
  }

  private spawnTracer(
    start: THREE.Vector3,
    end: THREE.Vector3,
    kind: boolean | 'ally' | 'ray' | 'rayPurple',
    lengthScale = 1,
  ) {
    _v1.subVectors(end, start);
    const totalDist = _v1.length();
    if (totalDist < 0.2) return;
    const isBeam = kind === 'ray' || kind === 'rayPurple';
    const len = isBeam ? totalDist : Math.min(totalDist, 3.8 * lengthScale);
    const mat =
      kind === 'ray'
        ? this.tracerMatRay
        : kind === 'rayPurple'
        ? this.tracerMatRayPurple
        : kind === 'ally'
        ? this.tracerMatAlly
        : kind
        ? this.tracerMatPlayer
        : this.tracerMatEnemy;
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.scale.set(isBeam ? 1.8 : 1, isBeam ? 1.8 : 1, len);
    const midFrac = isBeam ? 0.5 : Math.min(0.85, 0.35 + Math.random() * 0.25);
    mesh.position.copy(start).addScaledVector(_v1, midFrac);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: isBeam ? 0.14 : 0.08, maxLife: isBeam ? 0.14 : 0.08 });
  }

  private spawnSparks(pos: THREE.Vector3, colorHex: number, count: number, speed = 5.5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(pos);
      const baseScale = 0.65 + Math.random() * 0.85;
      mesh.scale.setScalar(baseScale);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed * 2,
        1.5 + Math.random() * speed,
        (Math.random() - 0.5) * speed * 2,
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0.28 + Math.random() * 0.22, maxLife: 0.45, gravity: 15, scaleEnd: 0.1, baseScale });
    }
  }

  private spawnSmoke(pos: THREE.Vector3, colorHex: number, count: number, spread = 2.6, baseScale = 1.1) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 1,
        metalness: 0,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(baseScale * (0.7 + Math.random() * 0.6));
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * spread,
        0.9 + Math.random() * 2.2,
        (Math.random() - 0.5) * spread,
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0.55 + Math.random() * 0.4, maxLife: 0.9, gravity: -0.6, scaleEnd: 2.5, baseScale });
    }
  }

  private firePlayerWeapon() {
    if (this.activeSlot === 2) return;
    const eff = this.getEffectiveActiveWeapon();
    const spec = eff.base;
    const wId = spec.id;
    const ammo = this.slotAmmo[this.activeSlot];

    if (ammo.mag <= 0) {
      this.startReload();
      return;
    }

    ammo.mag--;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilKick = Math.min(1, this.recoilKick + (eff.suppressed ? 0.44 : 0.55));
    this.muzzleTimer = eff.suppressed ? 0.032 : 0.055;
    this.platingTimer = 0;
    this.stats.shotsFired++;

    const isAds = this.mouseDownRight && !this.isSliding;
    const baseSpread = isAds ? eff.spreadAds : eff.spreadHip;
    const totalSpread = baseSpread + this.spreadBloom * (isAds ? 0.35 : 0.95);
    this.spreadBloom = Math.min(0.055, this.spreadBloom + (isAds ? 0.004 : 0.011));

    // Recoil kick affected by Muzzle Compensator / Suppressor!
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - eff.recoilPitch * (isAds ? 0.65 : 1), -0.78, 0.72);
    this.playerYaw += (Math.random() - 0.5) * eff.recoilYaw * (isAds ? 0.5 : 1);
    this.camShake = Math.max(
      this.camShake,
      (wId === 'dlq33'
        ? 0.165
        : wId === 'ksr50'
        ? 0.14
        : wId === 'krm262'
        ? 0.145
        : wId === 'breach12'
        ? 0.12
        : wId === 'ak47x'
        ? 0.048
        : 0.032) * eff.muzzle.recoilMult,
    );

    tacticalAudio.playShot(wId, 1, eff.suppressed);

    // Trigger mechanical weapon bolt / slide / pump / bolt-handle cycle & brass ejection!
    this.fpViewmodel.triggerShotCycle(wId);
    this.playerRig.triggerShotCycle();
    if (wId === 'ksr50' || wId === 'dlq33') {
      this.pendingShellEjects.push({ delay: wId === 'dlq33' ? 0.3 : 0.28, isShotgun: false });
    } else if (wId === 'breach12' || wId === 'krm262') {
      this.pendingShellEjects.push({ delay: wId === 'krm262' ? 0.2 : 0.18, isShotgun: true });
    } else {
      this.spawnShellCasing(false);
    }

    if (this.perspective === 'fpp') {
      this.fpViewmodel.triggerFlash(eff.flashScale);
    }

    // 1. Raycast center of camera to find exact aim target point
    this.camera.getWorldPosition(_v1);
    this.camera.getWorldDirection(_v2);
    const wallDistCenter = this.arena.raycastAABB(_v1, _v2, eff.range);
    _aimPoint.copy(_v1).addScaledVector(_v2, wallDistCenter);

    this.raycaster.set(_v1, _v2);
    this.raycaster.far = wallDistCenter;
    const centerBotHits = this.raycaster.intersectObjects(this.botHitboxes, false);
    if (centerBotHits.length > 0) {
      _aimPoint.copy(centerBotHits[0].point);
    }

    // Muzzle world origin for tracers (FP viewmodel muzzle in FPP, operator gun in TPP)
    if (this.perspective === 'fpp') {
      this.fpViewmodel.muzzlePoint.getWorldPosition(_v3);
    } else {
      this.playerRig.muzzlePoint.getWorldPosition(_v3);
    }

    let anyHit = false;
    let bestMarker: HudSnapshot['hitmarkerKind'] = 'none';
    const markerPriority = { none: 0, hit: 1, head: 2, break: 3, kill: 4 };

    for (let p = 0; p < spec.pellets; p++) {
      const dir = _v4.copy(_v2);
      const sx = (Math.random() - 0.5) * 2 * totalSpread;
      const sy = (Math.random() - 0.5) * 2 * totalSpread;
      _right.crossVectors(_v2, _up).normalize();
      dir.addScaledVector(_right, sx);
      dir.y += sy;
      dir.normalize();

      const wallDist = this.arena.raycastAABB(_v1, dir, eff.range);
      this.raycaster.set(_v1, dir);
      this.raycaster.far = wallDist;

      const hits = this.raycaster.intersectObjects(this.botHitboxes, false);
      let endPt = _v1.clone().addScaledVector(dir, wallDist);

      if (wId === 'lasergun') {
        // Piercing laser beam cuts straight through every enemy/zombie along the line!
        const hitIds = new Set<string>();
        for (const h of hits) {
          const aid = h.object.userData.actorId as string;
          if (hitIds.has(aid)) continue;
          const bot = this.bots.find((b) => b.id === aid && b.alive && b.team !== 'ally');
          if (!bot) continue;
          hitIds.add(aid);
          anyHit = true;
          const isHead = (h.object.userData.part as 'head' | 'body') === 'head';
          const dmg = Math.round(spec.damage * (isHead ? spec.headshotMult : 1));
          const res = this.damageBot(bot, dmg, isHead, h.point, spec.name);
          if (markerPriority[res] > markerPriority[bestMarker]) bestMarker = res;
          this.spawnSparks(h.point, 0x22d3ee, 5, 5.5);
        }
        this.spawnTracer(_v3, endPt, 'ray', 1.8);
        continue;
      }

      const aliveHit = hits.find((h) => {
        const aid = h.object.userData.actorId as string;
        return this.bots.some((b) => b.id === aid && b.alive && b.team !== 'ally');
      });

      if (aliveHit) {
        const actorId = aliveHit.object.userData.actorId as string;
        const part = aliveHit.object.userData.part as 'head' | 'body';
        const bot = this.bots.find((b) => b.id === actorId && b.alive && b.team !== 'ally');
        endPt = aliveHit.point.clone();

        if (bot) {
          anyHit = true;
          const isHead = part === 'head';
          const falloff =
            spec.id === 'breach12' || spec.id === 'krm262'
              ? THREE.MathUtils.clamp(1.12 - aliveHit.distance / eff.range, 0.35, 1)
              : spec.id === 'vx9' || spec.id === 'mp5k' || spec.id === 'mp5' || spec.id === 'p90'
              ? THREE.MathUtils.clamp(1.06 - aliveHit.distance / eff.range, 0.55, 1)
              : 1;
          const dmg = Math.round(spec.damage * (isHead ? spec.headshotMult : 1) * falloff);
          const result = this.damageBot(bot, dmg, isHead, aliveHit.point, spec.name);
          if (markerPriority[result] > markerPriority[bestMarker]) {
            bestMarker = result;
          }
          this.spawnSparks(
            aliveHit.point,
            wId === 'raygun'
              ? 0x22d3ee
              : wId === 'rayshotgun'
              ? 0xc084fc
              : isHead
              ? 0xf59e0b
              : result === 'break'
              ? 0x38bdf8
              : 0xef4444,
            4,
            4.8,
          );
        }
      } else if (wallDist < eff.range) {
        this.spawnSparks(endPt, wId === 'raygun' ? 0x22d3ee : wId === 'rayshotgun' ? 0xc084fc : 0xe2d5be, 2, 3.2);
      }

      if (wId === 'raygun') {
        // Explosive plasma splash around impact!
        const wave = new THREE.Mesh(
          new THREE.SphereGeometry(1, 14, 10),
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        wave.position.copy(endPt);
        this.scene.add(wave);
        this.shockwaves.push({ mesh: wave, life: 0.2, maxLife: 0.2, maxRadius: 3.8 });
        this.bots.forEach((b) => {
          if (!b.alive || b.team === 'ally') return;
          const d = b.pos.distanceTo(endPt);
          if (d > 0.2 && d < 4.2) {
            const sdmg = Math.round(125 * (1 - d / 4.6));
            const r = this.damageBot(b, sdmg, false, b.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), spec.name);
            if (markerPriority[r] > markerPriority[bestMarker]) bestMarker = r;
          }
        });
      }

      if (p === 0 || p % 2 === 0 || wId === 'rayshotgun') {
        const tracerKind: boolean | 'ray' | 'rayPurple' =
          wId === 'raygun' ? 'ray' : wId === 'rayshotgun' ? 'rayPurple' : true;
        this.spawnTracer(_v3, endPt, tracerKind, spec.tracerLength / 3.2);
      }
    }

    if (anyHit) {
      this.stats.shotsHit++;
      this.hitmarkerKind = bestMarker;
      this.hitmarkerSeq++;
      tacticalAudio.playHitmarker(bestMarker === 'none' ? 'hit' : bestMarker);
    }

    if (ammo.mag === 0 && ammo.reserve > 0) {
      this.startReload();
    }
  }

  private damageBot(
    bot: BotActor,
    amount: number,
    headshot: boolean,
    hitPos: THREE.Vector3,
    weaponLabel: string,
  ): 'hit' | 'head' | 'break' | 'kill' {
    if (!bot.alive) return 'hit';
    this.stats.damageDealt += amount;
    this.uavCharge = Math.min(100, this.uavCharge + (headshot ? 6.5 : 3.2));

    let armorBroken = false;
    let remaining = amount;
    if (bot.armor > 0) {
      const absorb = Math.min(bot.armor, remaining);
      bot.armor -= absorb;
      remaining -= absorb;
      if (bot.armor === 0) armorBroken = true;
    }
    if (remaining > 0) {
      bot.hp = Math.max(0, bot.hp - remaining);
    }

    bot.hitFlashTimer = 0.08;
    bot.rig.setHitFlash(true);
    bot.alert = true;
    bot.lastSawPlayer.copy(this.playerPos);
    bot.hasSeenPlayer = true;

    // Project floating damage number to screen %
    const proj = hitPos.clone().add(new THREE.Vector3(0, 0.25, 0)).project(this.camera);
    if (proj.z < 1) {
      const sx = (proj.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 3;
      const sy = (-proj.y * 0.5 + 0.5) * 100 - 2;
      this.floatingDamages.push({
        id: this.nextDmgId++,
        amount,
        x: THREE.MathUtils.clamp(sx, 12, 88),
        y: THREE.MathUtils.clamp(sy, 12, 84),
        headshot,
        armorBreak: armorBroken,
        createdAt: this.elapsed,
      });
      if (this.floatingDamages.length > 6) this.floatingDamages.shift();
    }

    if (this.mode === 'zombies') {
      this.zombiePoints += 20;
    }

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.respawnTimer = this.mode === 'br' ? 9999 : this.mode === 'zombies' ? 2.1 : 3.0;
      bot.rig.root.visible = false;
      this.spawnSmoke(
        bot.pos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        this.mode === 'zombies' ? 0x4b5c42 : 0x4b5563,
        5,
        2.2,
        0.9,
      );
      this.spawnLootDrop(bot.pos, Math.random() < 0.68 ? 'plate' : 'ammo');

      this.playerKills++;
      if (this.mode === 'tdm' || this.mode === 'frontline') {
        this.allyKills++;
      }
      if (this.mode === 'zombies') {
        this.zombiePoints += headshot ? 150 : 100;
      }
      if (this.mode === 'br') {
        this.brCash += 2000;
      }
      this.streak++;
      if (headshot) this.stats.headshots++;
      if (this.streak > this.stats.longestStreak) this.stats.longestStreak = this.streak;
      this.uavCharge = Math.min(100, this.uavCharge + 18);
      this.camShake = Math.max(this.camShake, 0.085);

      this.pushKillFeed('You', bot.name, weaponLabel, headshot, true);

      if ((this.mode === 'tdm' || this.mode === 'frontline') && this.allyKills >= this.targetKills) {
        this.finishMatch('victory');
      } else if (this.mode === 'br') {
        const remaining = this.bots.filter((b) => b.alive && b.team !== 'ally').length;
        if (remaining === 0) {
          this.finishMatch('victory');
        }
      } else if (this.mode === 'zombies') {
        if (this.waveKillsRemaining > 0) {
          this.waveKillsRemaining--;
          if (this.waveKillsRemaining <= 0) {
            // Start crisp 5-second intermission break before the next wave spawns
            this.waveBreakTimer = 5.0;
            for (const z of this.bots) {
              if (z.team === 'zombie' && z.alive) {
                z.alive = false;
                z.respawnTimer = 0.6;
                z.rig.root.visible = false;
              }
            }
            this.grenadesCount = this.maxGrenades;
            this.flashCount = this.maxFlashes;
            this.playerPlates = Math.min(this.maxPlates, this.playerPlates + 1);
            this.zombiePoints += 350;
            tacticalAudio.playSupplyBoxOpen();
          }
        }
      }
      return 'kill';
    }

    if (armorBroken) return 'break';
    if (headshot) return 'head';
    return 'hit';
  }

  private damagePlayer(amount: number, sourcePos: THREE.Vector3, killerName: string, weaponLabel: string) {
    if (this.phase !== 'playing' || this.playerRespawnTimer > 0 || this.respawnShieldTimer > 0) return;

    this.lastHurtTime = this.elapsed;
    this.platingTimer = 0; // Taking fire cancels plating
    this.hurtFlash = Math.min(0.85, this.hurtFlash + 0.42);
    this.camShake = Math.max(this.camShake, 0.09);

    // Direction angle relative to player camera forward
    const dx = sourcePos.x - this.playerPos.x;
    const dz = sourcePos.z - this.playerPos.z;
    const worldAngle = Math.atan2(dx, dz);
    this.damageDirAngle = worldAngle - this.playerYaw;
    this.damageDirAlpha = 1.0;

    let rem = amount;
    if (this.playerArmor > 0) {
      const absorb = Math.min(this.playerArmor, rem);
      this.playerArmor -= absorb;
      rem -= absorb;
      if (this.playerArmor === 0) {
        tacticalAudio.playHitmarker('break');
      }
    }
    if (rem > 0) {
      this.playerHp = Math.max(0, this.playerHp - rem);
    }
    tacticalAudio.playPlayerHurt();

    if (this.playerHp <= 0) {
      this.deaths++;
      this.streak = 0;
      this.enemyKills++;
      this.pushKillFeed(killerName, 'You', weaponLabel, false, true);
      this.spawnSmoke(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0x4b5563, 6, 2.4, 1.0);
      this.playerRig.root.visible = false;
      this.playerRespawnTimer = this.mode === 'zombies' || this.mode === 'br' ? 0 : 2.1;

      if (this.mode === 'zombies' || this.mode === 'br') {
        this.finishMatch('defeat');
      } else if (this.enemyKills >= this.targetKills) {
        this.finishMatch('defeat');
      }
    }
  }

  private finishMatch(outcome: 'victory' | 'defeat') {
    this.phase = outcome;
    this.exitPointerLockSafe();
    this.emitHud();
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, playerInvolved: boolean) {
    this.killFeed.unshift({
      id: this.nextKillId++,
      killer,
      victim,
      weapon,
      headshot,
      playerInvolved,
      time: this.elapsed,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private spawnLootDrop(pos: THREE.Vector3, kind: 'plate' | 'ammo') {
    const mesh = createLootCrateMesh(kind);
    mesh.position.set(pos.x, this.arena.groundHeightAt(pos.x, pos.z, pos.y + 0.5), pos.z);
    this.scene.add(mesh);
    this.lootDrops.push({
      id: this.nextLootId++,
      kind,
      mesh,
      pos: mesh.position.clone(),
      life: 18,
    });
  }

  private updatePlayer(dt: number) {
    if (this.playerRespawnTimer > 0) {
      this.playerRespawnTimer -= dt;
      if (this.playerRespawnTimer <= 0) {
        // Respawn on North Base in Frontline, or farthest spawn from hostile bots otherwise
        let best = this.arena.playerSpawn;
        if (this.mode === 'frontline') {
          best = new THREE.Vector3((Math.random() - 0.5) * 6, 0, 28.5);
          this.respawnShieldTimer = 2.2;
        } else {
          let bestDist = -1;
          for (const sp of this.arena.spawnPoints) {
            let minD = 999;
            for (const b of this.bots) {
              if (!b.alive || b.team === 'ally') continue;
              minD = Math.min(minD, sp.distanceTo(b.pos));
            }
            if (minD > bestDist) {
              bestDist = minD;
              best = sp;
            }
          }
        }
        this.playerPos.copy(best);
        this.playerVel.set(0, 0, 0);
        this.playerHp = this.maxHp;
        this.playerArmor = this.maxArmor;
        this.playerPlates = Math.max(this.playerPlates, 2);
        this.grenadesCount = this.maxGrenades;
        if (this.slotOwned[0]) this.slotAmmo[0].mag = WEAPONS[this.primaryWeapon].magSize;
        if (this.slotOwned[1]) this.slotAmmo[1].mag = WEAPONS[this.secondaryWeapon].magSize;
        this.reloadTimer = 0;
        this.platingTimer = 0;
        this.playerRig.root.visible = true;
      }
      return;
    }

    // === WARZONE PLANE / FREEFALL / PARACHUTE PHYSICS ===
    if (this.mode === 'br' && this.brStage !== 'ground') {
      this.isSprinting = false;
      this.isTacSprinting = false;
      this.isSliding = false;
      this.isCrouching = false;

      if (this.brStage === 'plane') {
        this.playerPos.copy(this.brPlanePos);
        this.playerPos.y -= 1.5;
        this.playerRig.root.visible = false;
        this.fpViewmodel.root.visible = false;
        this.playerParachute.visible = false;
        return;
      }

      let inF = 0;
      let inR = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inF -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inR += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inR -= 1;
      _fwd.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
      _right.set(-Math.cos(this.playerYaw), 0, Math.sin(this.playerYaw));
      _v1.set(0, 0, 0).addScaledVector(_fwd, inF).addScaledVector(_right, inR);
      if (_v1.lengthSq() > 0) _v1.normalize();

      const floorY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      const agl = this.playerPos.y - floorY;

      if (this.brStage === 'freefall') {
        // Look down to dive super fast, look up/level to glide toward distant Verdansk POIs
        const diveFactor = THREE.MathUtils.clamp((this.playerPitch + 0.25) / 0.95, 0, 1);
        const fallSpd = THREE.MathUtils.lerp(18.5, 52.0, diveFactor);
        const horizSpd = THREE.MathUtils.lerp(34.0, 11.5, diveFactor);
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, (_v1.x || _fwd.x * 0.55) * horizSpd, 4.5, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, (_v1.z || _fwd.z * 0.55) * horizSpd, 4.5, dt);
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, -fallSpd, 6, dt);
        // Auto-deploy safety parachute right above ground
        if (agl <= 24) {
          this.brStage = 'parachute';
          this.playerParachute.visible = true;
          tacticalAudio.playParachuteOpen();
        }
      } else {
        // Steerable Warzone Parachute canopy glide
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x * 19.5 + _fwd.x * 4.5, 4.2, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z * 19.5 + _fwd.z * 4.5, 4.2, dt);
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, -8.8, 5.5, dt);
      }

      this.playerPos.addScaledVector(this.playerVel, dt);
      const lim = this.arena.halfSize - 2;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -lim, lim);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -lim, lim);

      const newFloor = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.playerPos.y <= newFloor) {
        this.playerPos.y = newFloor;
        this.playerVel.set(0, 0, 0);
        this.playerOnGround = true;
        this.brStage = 'ground';
        this.playerParachute.visible = false;
        this.fpViewmodel.root.visible = this.perspective === 'fpp';
        tacticalAudio.playFootstep(true);
        this.spawnSmoke(this.playerPos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xc2b9aa, 6, 2.5, 0.65);
      }

      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.visible = true;
      this.playerRig.setPose({
        time: this.elapsed,
        speedNorm: 0.2,
        isSliding: false,
        isAirborne: true,
        isAds: false,
        aimPitch: this.brStage === 'freefall' ? 0.55 : 0,
        reloadProg: 0,
        platingProg: 0,
        recoilKick: 0,
      });
      this.playerParachute.position.copy(this.playerPos);
      this.playerParachute.rotation.y = this.playerYaw;
      return;
    }

    const spec = WEAPONS[this.getActiveWeaponId()];
    const isAds = this.mouseDownRight && !this.isSliding && !this.isDiving;

    // Input direction relative to yaw
    let inF = 0;
    let inR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inR -= 1;

    _fwd.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    _right.set(-Math.cos(this.playerYaw), 0, Math.sin(this.playerYaw));

    _v1.set(0, 0, 0);
    _v1.addScaledVector(_fwd, inF);
    _v1.addScaledVector(_right, inR);
    if (_v1.lengthSq() > 0) _v1.normalize();

    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const canSprint =
      wantsSprint &&
      inF > 0 &&
      !isAds &&
      !this.mouseDownLeft &&
      !this.isSliding &&
      !this.isDiving &&
      this.platingTimer <= 0;

    if (this.mode === 'br') {
      if (canSprint && this.brStamina > 6) {
        this.isTacSprinting = true;
        this.isSprinting = true;
        this.isCrouching = false;
        this.brStamina = Math.max(0, this.brStamina - dt * 23);
      } else {
        this.isTacSprinting = false;
        this.isSprinting = canSprint;
        this.brStamina = Math.min(100, this.brStamina + dt * (canSprint ? 8 : 26));
      }
    } else {
      this.isTacSprinting = false;
      this.isSprinting = canSprint;
    }

    const isKarambit = this.activeSlot === 2;
    const baseSpeedMult = isKarambit ? 1.18 : spec.moveSpeedMult;
    let targetSpeed = 9.2 * baseSpeedMult;
    if (this.isTacSprinting) targetSpeed *= 1.56; // Fast Warzone Tac Sprint!
    else if (this.isSprinting) targetSpeed *= 1.38;
    else if (this.isCrouching) targetSpeed *= 0.56;
    else if (isAds && !isKarambit) targetSpeed *= 0.62;
    else if (this.platingTimer > 0) targetSpeed *= this.mode === 'br' ? 0.78 : 0.66;

    // Auto-recharge grenades & flashbangs
    if (this.grenadesCount < this.maxGrenades) {
      this.grenadeRechargeTimer += dt;
      if (this.grenadeRechargeTimer >= this.grenadeRechargeDuration) {
        this.grenadeRechargeTimer = 0;
        this.grenadesCount++;
      }
    } else {
      this.grenadeRechargeTimer = 0;
    }

    if (this.flashCount < this.maxFlashes) {
      this.flashRechargeTimer += dt;
      if (this.flashRechargeTimer >= this.flashRechargeDuration) {
        this.flashRechargeTimer = 0;
        this.flashCount++;
      }
    } else {
      this.flashRechargeTimer = 0;
    }

    if (this.blastAirTimer > 0) this.blastAirTimer = Math.max(0, this.blastAirTimer - dt);

    // Mantle smooth vertical climb
    if (this.isMantling) {
      this.mantleTimer -= dt;
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, this.mantleTargetY, 16, dt);
      if (this.mantleTimer <= 0) {
        this.playerPos.y = this.mantleTargetY;
        this.isMantling = false;
        this.playerOnGround = true;
      }
    } else if (this.isDiving) {
      this.diveTimer -= dt;
      this.playerVel.y -= 22.5 * dt;
      this.playerPos.addScaledVector(this.playerVel, dt);
      if (this.diveTimer <= 0) {
        this.isDiving = false;
        this.isCrouching = true;
      }
    } else if (this.isSliding) {
      this.slideTimer -= dt;
      const slideSpd = (isKarambit ? 18.2 : this.mode === 'br' ? 15.8 : 16.6) * (0.5 + 0.5 * Math.max(0, this.slideTimer / 0.58));
      this.playerVel.x = this.slideDir.x * slideSpd;
      this.playerVel.z = this.slideDir.z * slideSpd;
      if (Math.random() < 0.45) {
        this.spawnSmoke(this.playerPos.clone().add(new THREE.Vector3(0, 0.14, 0)), 0xd6cfc2, 1, 0.9, 0.45);
      }
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    } else if (!this.playerOnGround && this.blastAirTimer > 0) {
      this.playerVel.x += _v1.x * 16 * dt;
      this.playerVel.z += _v1.z * 16 * dt;
      const hSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
      const maxAir = 22.0;
      if (hSpd > maxAir) {
        this.playerVel.x = (this.playerVel.x / hSpd) * maxAir;
        this.playerVel.z = (this.playerVel.z / hSpd) * maxAir;
      }
    } else {
      const accel = this.playerOnGround ? 18 : 8.5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x * targetSpeed, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z * targetSpeed, accel, dt);
    }

    if (!this.isMantling) {
      if (!this.isDiving) {
        this.playerVel.y -= 22.5 * dt;
        this.playerPos.addScaledVector(this.playerVel, dt);
      }
      this.resolveHorizontalCollisions(this.playerPos, 0.44, this.isSliding || this.isCrouching ? 1.1 : 1.85);

      const floorY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.playerOnGround = true;
        this.coyoteTimer = 0.14;
        this.blastAirTimer = 0;
      } else {
        this.playerOnGround = false;
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.playerOnGround && !this.isSliding && horizSpeed > 1.8) {
      this.stepTimer -= dt * (this.isTacSprinting ? 1.65 : this.isSprinting ? 1.45 : 1);
      if (this.stepTimer <= 0) {
        tacticalAudio.playFootstep(this.isSprinting);
        this.stepTimer = 0.38;
      }
    }

    if (this.elapsed - this.lastHurtTime > 4.2 && this.playerHp < this.maxHp) {
      this.playerHp = Math.min(this.maxHp, this.playerHp + 18 * dt);
    }

    if (this.platingTimer > 0) {
      this.platingTimer -= dt;
      if (this.platingTimer <= 0) {
        this.platingTimer = 0;
        if (this.playerPlates > 0) {
          this.playerPlates--;
          this.playerArmor = Math.min(this.maxArmor, this.playerArmor + 50);
          tacticalAudio.playArmorInsert();
        }
      }
    }

    if (this.reloadTimer > 0 && this.activeSlot !== 2) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const ammo = this.slotAmmo[this.activeSlot];
        const needed = spec.magSize - ammo.mag;
        const take = Math.min(needed, ammo.reserve);
        ammo.mag += take;
        ammo.reserve -= take;
        tacticalAudio.playReloadClick('end');
      }
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
    this.spreadBloom = THREE.MathUtils.damp(this.spreadBloom, 0, 9.5, dt);
    this.recentAimMoveTimer = Math.max(0, this.recentAimMoveTimer - dt);

    if (this.activeSlot !== 2) {
      this.updateAimAssist(dt, isAds, horizSpeed);
    } else {
      this.aimAssistActive = false;
      this.aimAssistFriction = 1;
    }

    const wantsFire = this.activeSlot === 2 ? this.shotQueued : spec.automatic ? this.mouseDownLeft : this.shotQueued;
    this.shotQueued = false;
    if (wantsFire && this.fireCooldown <= 0 && this.reloadTimer <= 0 && !this.isDiving) {
      if (this.activeSlot === 2) {
        this.performKarambitSlash();
      } else {
        this.firePlayerWeapon();
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.setPose({
      time: this.elapsed,
      speedNorm: THREE.MathUtils.clamp(horizSpeed / 8.5, 0, 1.35),
      isSliding: this.isSliding || this.isDiving,
      isAirborne: !this.playerOnGround,
      isAds,
      aimPitch: this.playerPitch,
      reloadProg: this.reloadTimer > 0 ? 1 - this.reloadTimer / this.reloadDuration : 0,
      platingProg: this.platingTimer > 0 ? 1 - this.platingTimer / this.platingDuration : 0,
      recoilKick: this.recoilKick,
    });

    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 11, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 11, dt);

    const eff = this.getEffectiveActiveWeapon();
    this.playerRig.muzzleFlash.scale.setScalar(Math.max(0.45, eff.flashScale * 1.15));
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.playerRig.muzzleFlash.visible = this.perspective === 'tpp';
      this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI;
    } else {
      this.playerRig.muzzleFlash.visible = false;
    }
  }

  private updateAimAssist(dt: number, isAds: boolean, horizSpeed: number) {
    const strength = this.controls.aimAssistStrength;
    if (
      !this.controls.aimAssistEnabled ||
      strength <= 0.01 ||
      this.phase !== 'playing' ||
      this.playerRespawnTimer > 0
    ) {
      this.aimAssistActive = false;
      this.aimAssistFriction = THREE.MathUtils.damp(this.aimAssistFriction, 1, 14, dt);
      return;
    }

    const eff = this.getEffectiveActiveWeapon();
    const maxDist = Math.min(eff.range, 68);
    const maxCone = isAds ? 0.175 : 0.135; // ~10 deg ADS / ~7.7 deg hipfire

    const origin = this.camera.position;
    this.camera.getWorldDirection(_v3);

    let bestAngle = maxCone;
    let bestDirX = 0;
    let bestDirY = 0;
    let bestDirZ = 0;
    let found = false;

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.team === 'ally') continue;

      // Upper chest target point (slightly elevated if crosshair already aims near head height)
      const chestY = b.pos.y + 1.38;
      _aimPoint.set(b.pos.x, chestY, b.pos.z);
      _v4.subVectors(_aimPoint, origin);
      const dist = _v4.length();
      if (dist < 1.8 || dist > maxDist) continue;
      _v4.multiplyScalar(1 / dist);

      const dot = THREE.MathUtils.clamp(_v3.dot(_v4), -1, 1);
      const angle = Math.acos(dot);
      if (angle >= bestAngle) continue;

      // Strict LOS verification so aim assist never tugs through cover
      const wallDist = this.arena.raycastAABB(origin, _v4, dist);
      if (wallDist < dist - 0.55) continue;

      bestAngle = angle;
      bestDirX = _v4.x;
      bestDirY = _v4.y;
      bestDirZ = _v4.z;
      found = true;
    }

    if (!found) {
      this.aimAssistActive = false;
      this.aimAssistFriction = THREE.MathUtils.damp(this.aimAssistFriction, 1, 14, dt);
      return;
    }

    const closeness = THREE.MathUtils.clamp(1 - bestAngle / maxCone, 0, 1);
    const smoothCloseness = closeness * closeness * (3 - 2 * closeness);
    this.aimAssistActive = true;

    // 1. Slowdown friction to prevent overshooting while tracking on target
    const targetFriction = 1 - smoothCloseness * (0.58 * strength);
    this.aimAssistFriction = THREE.MathUtils.damp(this.aimAssistFriction, targetFriction, 18, dt);

    // 2. Gentle rotational tracking while actively engaging (ADS, firing, moving, or aiming)
    const isEngaging = isAds || this.mouseDownLeft || horizSpeed > 1.2 || this.recentAimMoveTimer > 0;
    if (!isEngaging) return;

    const desiredYaw = Math.atan2(bestDirX, bestDirZ);
    const desiredPitch = -Math.asin(THREE.MathUtils.clamp(bestDirY, -1, 1));

    let yawDiff = desiredYaw - this.playerYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const pitchDiff = desiredPitch - this.playerPitch;

    const basePull = (isAds ? 4.4 : 2.8) * (this.mouseDownLeft ? 1.25 : 1);
    // Keep pull strongest near the inner cone and taper smoothly at dead center
    const centerTaper = THREE.MathUtils.clamp(bestAngle / 0.015, 0.25, 1);
    const pullFactor = THREE.MathUtils.clamp(basePull * strength * smoothCloseness * centerTaper * dt, 0, 0.22);

    this.playerYaw += yawDiff * pullFactor;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + pitchDiff * pullFactor, -0.78, 0.72);
  }

  private updateCamera(dt: number) {
    if (this.phase === 'lobby') {
      this.fpViewmodel.root.visible = false;
      this.playerRig.root.visible = true;
      // Zoom smoothly onto the weapon & operator when browsing Gunsmith!
      if (this.gunsmithFocus) {
        this.lobbyAngle += dt * 0.08;
        const dist = 2.6;
        const cx = this.playerPos.x + Math.sin(0.55 + Math.sin(this.lobbyAngle) * 0.25) * dist;
        const cz = this.playerPos.z - Math.cos(0.55 + Math.sin(this.lobbyAngle) * 0.25) * dist;
        _camIdeal.set(cx, this.playerPos.y + 1.56, cz);
        _camLook.set(this.playerPos.x - 0.55, this.playerPos.y + 1.38, this.playerPos.z - 0.35);
      } else {
        this.lobbyAngle += dt * 0.16;
        const dist = 5.4;
        const cx = this.playerPos.x + Math.sin(this.lobbyAngle) * dist;
        const cz = this.playerPos.z + Math.cos(this.lobbyAngle) * dist - 1.2;
        _camIdeal.set(cx, this.playerPos.y + 2.35, cz);
        _camLook.set(this.playerPos.x - 1.2, this.playerPos.y + 1.35, this.playerPos.z);
      }
      this.camera.position.lerp(_camIdeal, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_camLook);
      const targetLobbyFov = this.gunsmithFocus ? 42 : 54;
      this.curFov = THREE.MathUtils.damp(this.curFov, targetLobbyFov, 7, dt);
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
      this.playerRig.setPose({
        time: this.elapsed,
        speedNorm: 0,
        isSliding: false,
        isAirborne: false,
        isAds: this.gunsmithFocus,
        aimPitch: 0,
        reloadProg: 0,
        platingProg: 0,
        recoilKick: 0,
      });
      return;
    }

    // === WARZONE PLANE & SKYDIVING CAMERA ===
    if (this.mode === 'br' && this.brStage !== 'ground' && this.phase === 'playing') {
      this.fpViewmodel.root.visible = false;
      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      const cosP = Math.cos(this.playerPitch);
      const sinP = Math.sin(this.playerPitch);
      _fwd.set(sinY * cosP, -sinP, cosY * cosP).normalize();

      if (this.brStage === 'plane') {
        const targetFov = 74;
        this.curFov = THREE.MathUtils.damp(this.curFov, targetFov, 6, dt);
        this.camera.fov = this.curFov;
        this.camera.updateProjectionMatrix();

        _camIdeal.copy(this.brPlanePos).addScaledVector(_fwd, -26);
        _camIdeal.y += 9.5;
        this.camCurPos.lerp(_camIdeal, 1 - Math.exp(-10 * dt));
        _camLook.copy(this.brPlanePos);
        this.camCurLook.lerp(_camLook, 1 - Math.exp(-12 * dt));
        this.camera.position.copy(this.camCurPos);
        this.camera.lookAt(this.camCurLook);
        this.playerRig.root.visible = false;
        return;
      }

      const diveFov = this.brStage === 'freefall' ? 84 : 72;
      this.curFov = THREE.MathUtils.damp(this.curFov, diveFov, 6, dt);
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
      const camBack = this.brStage === 'parachute' ? 9.5 : 7.2;
      _camIdeal.copy(this.playerPos).addScaledVector(_fwd, -camBack);
      _camIdeal.y += this.brStage === 'parachute' ? 4.8 : 2.6;
      this.camCurPos.lerp(_camIdeal, 1 - Math.exp(-12 * dt));
      _camLook.copy(this.playerPos).addScaledVector(_fwd, 14);
      this.camCurLook.lerp(_camLook, 1 - Math.exp(-14 * dt));
      this.camera.position.copy(this.camCurPos);
      this.camera.lookAt(this.camCurLook);
      this.playerRig.root.visible = true;
      return;
    }

    const eff = this.getEffectiveActiveWeapon();
    const spec = eff.base;
    const isAds = this.mouseDownRight && !this.isSliding && !this.isDiving && this.phase === 'playing' && this.activeSlot !== 2;
    const isScope3x = isAds && eff.sight.id === 'scope3x';
    const isSniperWeapon = spec.id === 'ksr50' || spec.id === 'dlq33';
    const isSniperScoped = isScope3x;
    const targetFov = isAds
      ? isScope3x
        ? isSniperWeapon
          ? 20
          : 27
        : eff.adsFov
      : this.isTacSprinting
      ? 80
      : this.isSliding || this.isDiving
      ? 79
      : this.isSprinting
      ? 74
      : this.perspective === 'fpp'
      ? 72
      : 68;
    this.curFov = THREE.MathUtils.damp(this.curFov, targetFov, 13 * eff.adsSpeedMult, dt);
    if (Math.abs(this.camera.fov - this.curFov) > 0.05) {
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
    }

    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const cosP = Math.cos(this.playerPitch);
    const sinP = Math.sin(this.playerPitch);

    _fwd.set(sinY * cosP, -sinP, cosY * cosP).normalize();
    _right.set(-cosY, 0, sinY).normalize();

    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 16, dt);

    if (this.perspective === 'fpp' && this.playerRespawnTimer <= 0) {
      const eyeY = this.playerPos.y + (this.isSliding || this.isDiving ? 0.96 : this.isCrouching ? 1.18 : 1.62);
      _camIdeal.set(this.playerPos.x, eyeY, this.playerPos.z);
      if (this.camShake > 0.002) {
        _camIdeal.x += (Math.random() - 0.5) * this.camShake * 0.65;
        _camIdeal.y += (Math.random() - 0.5) * this.camShake * 0.65;
      }
      this.camCurPos.copy(_camIdeal);
      _camLook.copy(_camIdeal).addScaledVector(_fwd, 32);
      this.camera.position.copy(this.camCurPos);
      this.camera.lookAt(_camLook);

      this.playerRig.root.visible = false;
      this.fpViewmodel.root.visible = !isSniperScoped;

      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      this.fpViewmodel.updatePose({
        dt,
        time: this.elapsed,
        speedNorm: THREE.MathUtils.clamp(horizSpeed / 8.5, 0, 1.35),
        isAds,
        isSliding: this.isSliding || this.isDiving,
        isSprinting: this.isSprinting || this.isTacSprinting,
        reloadProg: this.reloadTimer > 0 ? 1 - this.reloadTimer / this.reloadDuration : 0,
        platingProg: this.platingTimer > 0 ? 1 - this.platingTimer / this.platingDuration : 0,
        recoilKick: this.recoilKick,
        swayX: this.swayX,
        swayY: this.swayY,
        adsSpeedMult: eff.adsSpeedMult,
      });
      return;
    }

    this.fpViewmodel.root.visible = false;

    const targetShoulderX = this.shoulderSide * (isAds ? 0.62 : 0.92);
    this.shoulderOffsetCur = THREE.MathUtils.damp(this.shoulderOffsetCur, targetShoulderX, 12, dt);

    const camBack = isAds ? (isSniperScoped ? 1.5 : 2.55) : this.isSliding ? 4.4 : 4.25;
    const pivotY = this.playerPos.y + (this.isSliding || this.isDiving ? 1.2 : this.isCrouching ? 1.36 : isAds ? 1.66 : 1.72);
    const pivotPos = _v1.set(this.playerPos.x, pivotY, this.playerPos.z).addScaledVector(_right, this.shoulderOffsetCur);

    _v2.set(this.playerPos.x, pivotY, this.playerPos.z);
    _v3.copy(pivotPos).sub(_v2);
    const shDist = _v3.length();
    if (shDist > 0.05) {
      _v3.normalize();
      const shWall = this.arena.raycastAABB(_v2, _v3, shDist + 0.25);
      if (shWall < shDist + 0.25) {
        pivotPos.copy(_v2).addScaledVector(_v3, Math.max(0.1, shWall - 0.25));
      }
    }

    _v4.copy(_fwd).negate();
    const maxBack = this.arena.raycastAABB(pivotPos, _v4, camBack + 0.35);
    const safeBack = Math.max(0.65, Math.min(camBack, maxBack - 0.35));
    _camIdeal.copy(pivotPos).addScaledVector(_v4, safeBack);
    _camIdeal.y = Math.max(this.arena.groundHeightAt(_camIdeal.x, _camIdeal.z, pivotY) + 0.35, _camIdeal.y);

    if (this.camShake > 0.002) {
      _camIdeal.x += (Math.random() - 0.5) * this.camShake;
      _camIdeal.y += (Math.random() - 0.5) * this.camShake;
    }

    this.camCurPos.lerp(_camIdeal, 1 - Math.exp(-26 * dt));
    _camLook.copy(pivotPos).addScaledVector(_fwd, 28);
    this.camCurLook.lerp(_camLook, 1 - Math.exp(-32 * dt));

    this.camera.position.copy(this.camCurPos);
    this.camera.lookAt(this.camCurLook);

    this.playerRig.root.visible = this.playerRespawnTimer <= 0 && !isSniperScoped;
  }

  private updateBots(dt: number) {
    const canEngagePlayer = this.phase === 'playing' && this.playerRespawnTimer <= 0;

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive) {
        if (this.mode === 'br') continue;
        if (this.mode === 'zombies' && this.waveBreakTimer > 0) continue;
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          let best = this.arena.spawnPoints[0];
          if (this.mode === 'frontline') {
            if (b.team === 'ally') {
              best = new THREE.Vector3((Math.random() - 0.5) * 8, 0, 27.5);
            } else {
              best = new THREE.Vector3((Math.random() - 0.5) * 10, 0, -27.5);
            }
          } else {
            let bestD = -1;
            for (const sp of this.arena.spawnPoints) {
              const d = sp.distanceTo(this.playerPos);
              if (d > bestD) {
                bestD = d;
                best = sp;
              }
            }
          }
          b.pos.copy(best);
          if (b.team === 'zombie') {
            b.maxHp = 85 + this.waveNumber * 22;
            b.maxArmor = 0;
          } else {
            b.maxHp = 100;
            b.maxArmor = 60;
          }
          b.hp = b.maxHp;
          b.armor = b.maxArmor;
          b.alive = true;
          b.rig.root.visible = true;
          b.hasSeenPlayer = false;
          b.alert = false;
          b.reactionTimer = b.team === 'zombie' ? 0.1 : 0.45;
          b.hitFlashTimer = 0;
          b.stunTimer = 0;
          b.attackCooldown = 0;
          b.rig.setHitFlash(false);
        }
        continue;
      }

      b.revealTimer = Math.max(0, b.revealTimer - dt);
      b.spottedFireTimer = Math.max(0, b.spottedFireTimer - dt);
      b.stunTimer = Math.max(0, b.stunTimer - dt);
      b.attackCooldown = Math.max(0, b.attackCooldown - dt);
      if (b.hitFlashTimer > 0) {
        b.hitFlashTimer -= dt;
        if (b.hitFlashTimer <= 0) b.rig.setHitFlash(false);
      }
      b.recoilKick = THREE.MathUtils.damp(b.recoilKick, 0, 12, dt);

      // === WARZONE BOT C-130 AIRDROP & PARACHUTE ===
      if (this.mode === 'br' && this.phase === 'playing' && b.brStage !== 'ground') {
        if (b.brStage === 'plane') {
          b.pos.copy(this.brPlanePos);
          b.rig.root.visible = false;
          if (b.parachuteMesh) b.parachuteMesh.visible = false;
          if (this.matchTime >= b.dropDelay) {
            b.brStage = 'parachute';
            b.pos.y -= 4;
            const spreadAng = Math.random() * Math.PI * 2;
            b.vel.set(Math.cos(spreadAng) * 18, -11.5, Math.sin(spreadAng) * 18);
            b.rig.root.visible = true;
            if (b.parachuteMesh) b.parachuteMesh.visible = true;
          }
          continue;
        }
        b.pos.addScaledVector(b.vel, dt);
        const lim = this.arena.halfSize - 6;
        b.pos.x = THREE.MathUtils.clamp(b.pos.x, -lim, lim);
        b.pos.z = THREE.MathUtils.clamp(b.pos.z, -lim, lim);
        const floorY = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
        if (b.pos.y <= floorY) {
          b.pos.y = floorY;
          b.vel.set(0, 0, 0);
          b.brStage = 'ground';
          if (b.parachuteMesh) b.parachuteMesh.visible = false;
        }
        b.rig.root.position.copy(b.pos);
        if (b.parachuteMesh) b.parachuteMesh.position.copy(b.pos);
        continue;
      }

      // Gentle BR gas damage for bots lingering outside safe zone
      if (this.mode === 'br' && this.phase === 'playing') {
        const dz = Math.hypot(b.pos.x - this.brZoneCenterX, b.pos.z - this.brZoneCenterZ);
        if (dz > this.brZoneRadius) {
          b.hp -= dt * 7.5;
          if (b.hp <= 0) {
            this.killBotByBot(b, 'Gas', 'Storm', false);
            continue;
          }
        }
      }

      const desiredMove = _v2.set(0, 0, 0);
      const isStunned = b.stunTimer > 0;

      // === ZOMBIE SHAMBLING MELEE AI ===
      if (b.team === 'zombie') {
        const toPlayer = _v1.subVectors(this.playerPos, b.pos);
        const distToPlayer = toPlayer.length();
        b.alert = true;

        if (isStunned) {
          const wobble = this.elapsed * 2.5 + i * 1.7;
          desiredMove.set(Math.cos(wobble) * 0.25, 0, Math.sin(wobble) * 0.25);
        } else if (canEngagePlayer) {
          const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
          b.yaw = this.lerpAngle(b.yaw, targetYaw, 1 - Math.exp(-6.5 * dt));

          // Direct relentless chase with subtle weaving
          const nx = toPlayer.x / Math.max(0.01, distToPlayer);
          const nz = toPlayer.z / Math.max(0.01, distToPlayer);
          const weave = Math.sin(this.elapsed * 1.9 + i * 1.4) * 0.22;
          desiredMove.set(nx - nz * weave, 0, nz + nx * weave);

          if (Math.random() < dt * 0.14 && distToPlayer < 24) {
            tacticalAudio.playZombieGrowl(Math.max(0.18, 1 - distToPlayer / 34) * 0.55);
          }

          if (distToPlayer < 2.15 && b.attackCooldown <= 0) {
            b.attackCooldown = Math.max(0.75, 1.15 - this.waveNumber * 0.04);
            b.recoilKick = 0.85;
            const dmg = 16 + this.waveNumber * 3;
            tacticalAudio.playZombieGrowl(0.75);
            this.damagePlayer(dmg, b.pos, b.name, 'Claws');
          }
        } else {
          // Idle shamble on lobby screen
          const goal = this.arena.waypoints[b.waypointIdx];
          const dx = goal.x - b.pos.x;
          const dz = goal.z - b.pos.z;
          const dGoal = Math.hypot(dx, dz);
          if (dGoal < 2.2) {
            b.waypointIdx = (b.waypointIdx + 1) % this.arena.waypoints.length;
          } else {
            desiredMove.set(dx / dGoal, 0, dz / dGoal);
            b.yaw = this.lerpAngle(b.yaw, Math.atan2(desiredMove.x, desiredMove.z), 1 - Math.exp(-4 * dt));
          }
        }

        if (desiredMove.lengthSq() > 0) desiredMove.normalize();
        const zSpeed = Math.min(5.75, 2.75 + this.waveNumber * 0.28);
        b.vel.x = THREE.MathUtils.damp(b.vel.x, desiredMove.x * zSpeed, 7, dt);
        b.vel.z = THREE.MathUtils.damp(b.vel.z, desiredMove.z * zSpeed, 7, dt);
        b.pos.addScaledVector(b.vel, dt);

        for (let j = 0; j < this.bots.length; j++) {
          if (i === j || !this.bots[j].alive) continue;
          const sx = b.pos.x - this.bots[j].pos.x;
          const sz = b.pos.z - this.bots[j].pos.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.01 && sd < 1.35) {
            const push = (1.35 - sd) * 0.5;
            b.pos.x += (sx / sd) * push;
            b.pos.z += (sz / sd) * push;
          }
        }

        this.resolveHorizontalCollisions(b.pos, 0.48, 1.85);
        const gy = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
        b.pos.y = THREE.MathUtils.damp(b.pos.y, gy, 16, dt);

        const hSpd = Math.hypot(b.vel.x, b.vel.z);
        b.rig.root.position.copy(b.pos);
        b.rig.root.rotation.y = b.yaw;
        b.rig.setPose({
          time: this.elapsed + i * 1.3,
          speedNorm: THREE.MathUtils.clamp(hSpd / 4.2, 0, 1),
          isSliding: false,
          isAirborne: false,
          isAds: false,
          aimPitch: 0,
          reloadProg: 0,
          platingProg: 0,
          recoilKick: b.recoilKick,
          isStunned,
        });
        b.rig.muzzleFlash.visible = false;
        continue;
      }

      // === TACTICAL AI TARGET SELECTION (ally / enemy / ffa) ===
      let targetPosRef: THREE.Vector3 | null = null;
      let targetBot: BotActor | null = null;
      let bestTargetDist = this.mode === 'br' ? 85 : 46;
      let seesTarget = false;

      // Consider player for enemy & ffa bots (only after landing!)
      if (canEngagePlayer && this.brStage === 'ground' && (b.team === 'enemy' || b.team === 'ffa')) {
        const dp = b.pos.distanceTo(this.playerPos);
        if (dp < bestTargetDist) {
          const eyeOrigin = _v3.set(b.pos.x, b.pos.y + 1.55, b.pos.z);
          const aimAt = _v4.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
          const rayDir = _fwd.subVectors(aimAt, eyeOrigin).normalize();
          if (this.arena.raycastAABB(eyeOrigin, rayDir, dp) >= dp - 0.6) {
            bestTargetDist = dp;
            targetPosRef = this.playerPos;
            targetBot = null;
            seesTarget = true;
            b.lastSawPlayer.copy(this.playerPos);
            b.hasSeenPlayer = true;
            b.alert = true;
          }
        }
      }

      // Consider rival bots (ally->enemy, enemy->ally, ffa->other ffa)
      for (let j = 0; j < this.bots.length; j++) {
        if (i === j) continue;
        const other = this.bots[j];
        if (!other.alive || other.brStage !== 'ground') continue;
        const isHostile =
          (b.team === 'ally' && other.team === 'enemy') ||
          (b.team === 'enemy' && other.team === 'ally') ||
          (b.team === 'ffa' && other.team === 'ffa');
        if (!isHostile) continue;
        const db = b.pos.distanceTo(other.pos);
        if (db < bestTargetDist) {
          const eyeOrigin = _v3.set(b.pos.x, b.pos.y + 1.55, b.pos.z);
          const aimAt = _v4.set(other.pos.x, other.pos.y + 1.25, other.pos.z);
          const rayDir = _fwd.subVectors(aimAt, eyeOrigin).normalize();
          if (this.arena.raycastAABB(eyeOrigin, rayDir, db) >= db - 0.6) {
            bestTargetDist = db;
            targetPosRef = other.pos;
            targetBot = other;
            seesTarget = true;
          }
        }
      }

      if (isStunned) {
        const wobble = this.elapsed * 2.3 + i * 1.9;
        desiredMove.set(Math.cos(wobble) * 0.3, 0, Math.sin(wobble) * 0.3);
      } else if (seesTarget && targetPosRef && this.phase === 'playing') {
        const toTarget = _v1.subVectors(targetPosRef, b.pos);
        const targetYaw = Math.atan2(toTarget.x, toTarget.z);
        b.yaw = this.lerpAngle(b.yaw, targetYaw, 1 - Math.exp(-9 * dt));

        b.strafeTimer -= dt;
        if (b.strafeTimer <= 0) {
          b.strafeDir = -b.strafeDir;
          b.strafeTimer = 1.1 + Math.random() * 1.4;
        }
        _right.set(-Math.cos(b.yaw), 0, Math.sin(b.yaw));
        desiredMove.addScaledVector(_right, b.strafeDir * 0.9);
        if (bestTargetDist > 18) desiredMove.addScaledVector(toTarget.normalize(), 0.55);
        else if (bestTargetDist < 7.5) desiredMove.addScaledVector(toTarget.normalize(), -0.5);

        b.reactionTimer = Math.max(0, b.reactionTimer - dt);
        b.fireCooldown = Math.max(0, b.fireCooldown - dt);
        b.burstPause = Math.max(0, b.burstPause - dt);
        if (b.reactionTimer <= 0 && b.fireCooldown <= 0 && b.burstPause <= 0) {
          this.fireBotWeapon(b, targetBot);
        }
      } else {
        b.reactionTimer = 0.28 + Math.random() * 0.2;
        let goal = b.hasSeenPlayer ? b.lastSawPlayer : this.arena.waypoints[b.waypointIdx];
        // In BR, steer bots inward toward the shrinking safe zone
        if (this.mode === 'br') {
          const distFromZone = Math.hypot(b.pos.x - this.brZoneCenterX, b.pos.z - this.brZoneCenterZ);
          if (distFromZone > this.brZoneRadius * 0.78) {
            goal = _v4.set(this.brZoneCenterX, 0, this.brZoneCenterZ);
          }
        }
        const dx = goal.x - b.pos.x;
        const dz = goal.z - b.pos.z;
        const dGoal = Math.hypot(dx, dz);
        if (dGoal < 2.2) {
          b.hasSeenPlayer = false;
          b.waypointIdx = (b.waypointIdx + 1 + Math.floor(Math.random() * 3)) % this.arena.waypoints.length;
        } else {
          desiredMove.set(dx / dGoal, 0, dz / dGoal);
          const targetYaw = Math.atan2(desiredMove.x, desiredMove.z);
          b.yaw = this.lerpAngle(b.yaw, targetYaw, 1 - Math.exp(-5.5 * dt));
        }
      }

      if (desiredMove.lengthSq() > 0) desiredMove.normalize();
      const botSpeed = b.team === 'ffa' ? 4.8 : 4.5;
      b.vel.x = THREE.MathUtils.damp(b.vel.x, desiredMove.x * botSpeed, 8, dt);
      b.vel.z = THREE.MathUtils.damp(b.vel.z, desiredMove.z * botSpeed, 8, dt);
      b.pos.addScaledVector(b.vel, dt);

      for (let j = 0; j < this.bots.length; j++) {
        if (i === j || !this.bots[j].alive) continue;
        const sx = b.pos.x - this.bots[j].pos.x;
        const sz = b.pos.z - this.bots[j].pos.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.01 && sd < 1.55) {
          const push = (1.55 - sd) * 0.5;
          b.pos.x += (sx / sd) * push;
          b.pos.z += (sz / sd) * push;
        }
      }

      this.resolveHorizontalCollisions(b.pos, 0.48, 1.85);
      const gy = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
      b.pos.y = THREE.MathUtils.damp(b.pos.y, gy, 16, dt);

      const hSpd = Math.hypot(b.vel.x, b.vel.z);
      b.rig.root.position.copy(b.pos);
      b.rig.root.rotation.y = b.yaw;
      b.rig.setPose({
        time: this.elapsed + i * 1.1,
        speedNorm: THREE.MathUtils.clamp(hSpd / 6.2, 0, 1),
        isSliding: false,
        isAirborne: false,
        isAds: seesTarget,
        aimPitch: 0,
        reloadProg: 0,
        platingProg: 0,
        recoilKick: b.recoilKick,
        isStunned,
      });

      if (b.muzzleTimer > 0) {
        b.muzzleTimer -= dt;
        b.rig.muzzleFlash.visible = true;
      } else {
        b.rig.muzzleFlash.visible = false;
      }
    }
  }

  private killBotByBot(victim: BotActor, killerName: string, weaponLabel: string, killerIsAlly: boolean) {
    victim.alive = false;
    victim.respawnTimer = this.mode === 'br' ? 9999 : 3.0;
    victim.rig.root.visible = false;
    if (victim.parachuteMesh) victim.parachuteMesh.visible = false;
    this.spawnSmoke(victim.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0x4b5563, 4, 2.0, 0.85);
    this.spawnLootDrop(victim.pos, Math.random() < 0.65 ? 'plate' : 'ammo');
    this.pushKillFeed(killerName, victim.name, weaponLabel, false, killerIsAlly);

    if (this.mode === 'tdm' || this.mode === 'frontline') {
      if (victim.team === 'enemy') {
        this.allyKills++;
        if (this.allyKills >= this.targetKills && this.phase === 'playing') {
          this.finishMatch('victory');
        }
      } else if (victim.team === 'ally') {
        this.enemyKills++;
        if (this.enemyKills >= this.targetKills && this.phase === 'playing') {
          this.finishMatch('defeat');
        }
      }
    } else if (this.mode === 'br' && this.phase === 'playing') {
      const remaining = this.bots.filter((b) => b.alive && b.team !== 'ally').length;
      if (remaining === 0 && this.playerRespawnTimer <= 0) {
        this.finishMatch('victory');
      }
    }
  }

  private fireBotWeapon(b: BotActor, targetBot: BotActor | null) {
    const spec = WEAPONS[b.weapon];
    b.muzzleTimer = 0.06;
    b.recoilKick = 0.45;
    b.spottedFireTimer = 2.6;
    b.fireCooldown = 1 / Math.min(6.2, spec.fireRate);
    b.burstLeft--;
    if (b.burstLeft <= 0) {
      b.burstLeft = 3 + Math.floor(Math.random() * 3);
      b.burstPause = 0.65 + Math.random() * 0.55;
    }

    b.rig.muzzlePoint.getWorldPosition(_v1);
    const tPos = targetBot ? targetBot.pos : this.playerPos;
    const isMovingTarget = !targetBot && this.isSliding;
    const targetPt = _v2.set(
      tPos.x + (Math.random() - 0.5) * (isMovingTarget ? 2.2 : 1.1),
      tPos.y + 1.15 + (Math.random() - 0.5) * 0.6,
      tPos.z + (Math.random() - 0.5) * (isMovingTarget ? 2.2 : 1.1),
    );
    const dist = _v1.distanceTo(targetPt);
    tacticalAudio.playShot(b.weapon, Math.max(0.1, 1 - dist / 54) * 0.48);
    this.spawnTracer(_v1, targetPt, b.team === 'ally' ? 'ally' : false, 0.9);

    const hitChance =
      (isMovingTarget ? 0.22 : 0.42) *
      THREE.MathUtils.clamp(1.15 - dist / 46, 0.22, 0.95) *
      (b.team === 'ally' ? 0.85 : 0.95);
    if (Math.random() < hitChance) {
      const dmg = Math.round(
        spec.damage * (b.weapon === 'breach12' || b.weapon === 'krm262' ? 0.95 : 0.34),
      );
      if (targetBot) {
        if (targetBot.armor > 0) {
          const absorb = Math.min(targetBot.armor, dmg);
          targetBot.armor -= absorb;
          targetBot.hp = Math.max(0, targetBot.hp - (dmg - absorb));
        } else {
          targetBot.hp = Math.max(0, targetBot.hp - dmg);
        }
        targetBot.hitFlashTimer = 0.08;
        targetBot.rig.setHitFlash(true);
        if (targetBot.hp <= 0) {
          this.killBotByBot(targetBot, b.name, spec.name, b.team === 'ally');
        }
      } else {
        this.damagePlayer(dmg, b.pos, b.name, spec.name);
      }
    }
  }

  private updateGrenadesAndVfx(dt: number) {
    // Grenades physics & detonation
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.beepTimer -= dt;
      g.vel.y -= 21 * dt;
      g.pos.addScaledVector(g.vel, dt);

      const floorY = this.arena.groundHeightAt(g.pos.x, g.pos.z, g.pos.y) + 0.18;
      if (g.pos.y < floorY) {
        g.pos.y = floorY;
        if (Math.abs(g.vel.y) > 2.0) tacticalAudio.playGrenadeBounce();
        g.vel.y = -g.vel.y * 0.42;
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }

      // Bounce off vertical container walls
      const prevX = g.pos.x;
      const prevZ = g.pos.z;
      this.resolveHorizontalCollisions(g.pos, 0.22, 0.36);
      if (Math.abs(g.pos.x - prevX) > 0.002) {
        g.vel.x = -g.vel.x * 0.52;
        tacticalAudio.playGrenadeBounce();
      }
      if (Math.abs(g.pos.z - prevZ) > 0.002) {
        g.vel.z = -g.vel.z * 0.52;
        tacticalAudio.playGrenadeBounce();
      }

      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      if (g.fuse <= 0) {
        if (g.kind === 'flash') this.detonateFlashbang(g);
        else this.detonateGrenade(g);
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const t = 1 - Math.max(0, s.life / s.maxLife);
      const r = 0.5 + t * s.maxRadius;
      s.mesh.scale.setScalar(r);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.72;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // UAV Expanding Sonar Ring
    if (this.uavActiveTimer > 0) {
      this.uavActiveTimer = Math.max(0, this.uavActiveTimer - dt);
      if (this.uavRingMesh.visible) {
        const nextS = this.uavRingMesh.scale.x + dt * 62;
        this.uavRingMesh.scale.set(nextS, nextS, 1);
        const op = Math.max(0, 1 - nextS / 58) * 0.78;
        (this.uavRingMesh.material as THREE.MeshBasicMaterial).opacity = op;
        if (op <= 0.01) this.uavRingMesh.visible = false;
      }
    }

    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.tracers.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const prog = 1 - Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.baseScale, p.scaleEnd, prog));
      const mat = p.mesh.material as THREE.Material & { opacity?: number };
      if (mat.opacity !== undefined) mat.opacity = (1 - prog) * 0.85;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    // Delayed bolt-action / pump-action shell ejections
    for (let i = this.pendingShellEjects.length - 1; i >= 0; i--) {
      const pe = this.pendingShellEjects[i];
      pe.delay -= dt;
      if (pe.delay <= 0) {
        this.spawnShellCasing(pe.isShotgun);
        this.pendingShellEjects.splice(i, 1);
      }
    }

    // Ejected spinning brass & shotgun shell casings
    for (let i = this.shellCasings.length - 1; i >= 0; i--) {
      const c = this.shellCasings[i];
      c.life -= dt;
      c.vel.y -= 13.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      const gY = this.arena.groundHeightAt(c.mesh.position.x, c.mesh.position.z, c.mesh.position.y) + 0.02;
      if (c.mesh.position.y <= gY && c.vel.y < 0) {
        c.mesh.position.y = gY;
        c.vel.y *= -0.38;
        c.vel.x *= 0.56;
        c.vel.z *= 0.56;
        c.rotVel.multiplyScalar(0.5);
        c.bounced = true;
      }
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.shellCasings.splice(i, 1);
      }
    }

    // Loot pickups
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const l = this.lootDrops[i];
      l.life -= dt;
      l.mesh.rotation.y += dt * 1.9;
      l.mesh.position.y = l.pos.y + Math.sin(this.elapsed * 3.2 + l.id) * 0.06;

      if (this.phase === 'playing' && this.playerRespawnTimer <= 0 && l.pos.distanceTo(this.playerPos) < 2.2) {
        if (l.kind === 'plate') {
          this.playerPlates = Math.min(this.maxPlates, this.playerPlates + 1);
        } else {
          if (this.slotOwned[0]) this.slotAmmo[0].reserve += WEAPONS[this.primaryWeapon].magSize;
          if (this.slotOwned[1]) this.slotAmmo[1].reserve += WEAPONS[this.secondaryWeapon].magSize;
          if (this.grenadesCount < this.maxGrenades) this.grenadesCount++;
          if (this.flashCount < this.maxFlashes) this.flashCount++;
        }
        tacticalAudio.playPickup();
        this.scene.remove(l.mesh);
        this.lootDrops.splice(i, 1);
        continue;
      }

      if (l.life <= 0) {
        this.scene.remove(l.mesh);
        this.lootDrops.splice(i, 1);
      }
    }
  }

  private detonateGrenade(g: Grenade) {
    const distToPlayer = g.pos.distanceTo(this.playerPos);
    tacticalAudio.playGrenadeExplosion(Math.max(0.25, 1 - distToPlayer / 45));
    this.camShake = Math.max(this.camShake, Math.max(0.06, 0.36 * (1 - distToPlayer / 26)));

    this.spawnSparks(g.pos, 0xff9b26, 18, 12);
    this.spawnSmoke(g.pos, 0x3b3f46, 10, 4.8, 1.5);

    const wave = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffa630,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    wave.position.copy(g.pos);
    this.scene.add(wave);
    this.shockwaves.push({ mesh: wave, life: 0.34, maxLife: 0.34, maxRadius: 8.5 });

    const radius = 8.6;
    let bestMarker: HudSnapshot['hitmarkerKind'] = 'none';
    const prio = { none: 0, hit: 1, head: 2, break: 3, kill: 4 };
    this.bots.forEach((b) => {
      if (!b.alive || b.team === 'ally') return;
      const d = b.pos.distanceTo(g.pos);
      if (d < radius) {
        const dmg = Math.round(145 * (1 - d / (radius * 1.15)));
        const r = this.damageBot(b, dmg, false, b.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 'Frag');
        if (prio[r] > prio[bestMarker]) bestMarker = r;
      }
    });
    if (bestMarker !== 'none') {
      this.hitmarkerKind = bestMarker;
      this.hitmarkerSeq++;
      tacticalAudio.playHitmarker(bestMarker);
    }

    // === FAMOUS ROBLOX RIVALS GRENADE JUMP IMPULSE ===
    if (g.fromPlayer && distToPlayer < 7.6 && this.playerRespawnTimer <= 0) {
      const proximity = THREE.MathUtils.clamp(1 - distToPlayer / 7.6, 0, 1);
      const boostDir = _v1.set(
        this.playerPos.x - g.pos.x,
        Math.max(0.9, this.playerPos.y + 0.6 - g.pos.y),
        this.playerPos.z - g.pos.z,
      );
      if (boostDir.lengthSq() < 0.001) boostDir.set(0, 1, 0);
      boostDir.normalize();

      const horizPush = (8.5 + 8.5 * proximity);
      const vertPush = Math.max(this.playerVel.y + 9.5 * proximity, 11.2 + 5.8 * proximity);
      this.playerVel.x = this.playerVel.x * 0.45 + boostDir.x * horizPush;
      this.playerVel.z = this.playerVel.z * 0.45 + boostDir.z * horizPush;
      this.playerVel.y = Math.min(18.5, vertPush);
      this.playerOnGround = false;
      this.isSliding = false;
      this.blastAirTimer = 1.4;
      this.curFov = Math.min(92, this.curFov + 11 * proximity);
      tacticalAudio.playBlastJump();

      // Fun low self-damage cap so grenade jumps stay exhilarating and never kill you!
      const rawSelf = Math.round(12 * proximity);
      if (rawSelf > 0 && this.playerHp > 16) {
        this.playerHp = Math.max(15, this.playerHp - rawSelf);
        this.hurtFlash = Math.max(this.hurtFlash, 0.16);
      }
    }
  }

  private detonateFlashbang(g: Grenade) {
    const distToPlayer = g.pos.distanceTo(this.playerPos);

    // Check if player is facing the flashbang closely for a mild tactical self-flash
    let playerBlindAmt = 0;
    if (distToPlayer < 12.5 && this.playerRespawnTimer <= 0) {
      const eye = _v1.set(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
      const toFlash = _v2.subVectors(g.pos, eye);
      const d = toFlash.length();
      if (d > 0.05) {
        toFlash.divideScalar(d);
        const wall = this.arena.raycastAABB(eye, toFlash, d);
        if (wall >= d - 0.5) {
          this.camera.getWorldDirection(_fwd);
          const facing = THREE.MathUtils.clamp(_fwd.dot(toFlash), 0, 1);
          const prox = THREE.MathUtils.clamp(1 - d / 12.5, 0, 1);
          playerBlindAmt = prox * (0.2 + 0.65 * facing) * 0.68;
          this.blindFlash = Math.max(this.blindFlash, playerBlindAmt);
        }
      }
    }

    tacticalAudio.playFlashbang(Math.max(0.25, 1 - distToPlayer / 44), playerBlindAmt);
    this.camShake = Math.max(this.camShake, Math.max(0.03, 0.18 * (1 - distToPlayer / 24)));
    this.spawnSparks(g.pos, 0xffffff, 22, 10.5);

    const flashSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flashSphere.position.copy(g.pos);
    this.scene.add(flashSphere);
    this.shockwaves.push({ mesh: flashSphere, life: 0.28, maxLife: 0.28, maxRadius: 7.5 });

    // Stun & blind bots within 14m with clear line-of-sight!
    const radius = 14;
    let stunnedAny = false;
    this.bots.forEach((b) => {
      if (!b.alive || b.team === 'ally') return;
      const eye = _v1.set(b.pos.x, b.pos.y + 1.5, b.pos.z);
      const toFlash = _v2.subVectors(g.pos, eye);
      const d = toFlash.length();
      if (d < radius && d > 0.05) {
        toFlash.divideScalar(d);
        const wall = this.arena.raycastAABB(eye, toFlash, d);
        if (wall >= d - 0.7) {
          const prox = THREE.MathUtils.clamp(1 - d / radius, 0.25, 1);
          b.stunTimer = Math.max(b.stunTimer, 1.8 + 2.1 * prox);
          b.revealTimer = Math.max(b.revealTimer, 3.0);
          stunnedAny = true;
        }
      }
    });
    if (stunnedAny) {
      this.hitmarkerKind = 'break';
      this.hitmarkerSeq++;
      tacticalAudio.playHitmarker('hit');
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private emitHud() {
    const spec = WEAPONS[this.getActiveWeaponId()];
    const ammo = this.activeSlot === 1 ? this.slotAmmo[1] : this.slotAmmo[0];
    const isAds = this.mouseDownRight && !this.isSliding && this.phase === 'playing' && this.activeSlot !== 2;
    const speedNorm = Math.hypot(this.playerVel.x, this.playerVel.z) / 9;

    // Cull expired floating damage & killfeed entries
    this.floatingDamages = this.floatingDamages.filter((f) => this.elapsed - f.createdAt < 0.72);
    this.killFeed = this.killFeed.filter((k) => this.elapsed - k.time < 6.0);

    // Project 3D enemy markers (visible when revealed by UAV or close LOS)
    const markers: ProjectedMarker[] = [];
    const minimapEntities: MinimapEntity[] = [
      { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw, kind: 'player', alert: false },
    ];

    for (let i = 0; i < this.lootDrops.length; i++) {
      const l = this.lootDrops[i];
      minimapEntities.push({ x: l.pos.x, z: l.pos.z, yaw: 0, kind: 'loot', alert: l.kind === 'plate' });
    }

    if (this.mode === 'zombies') {
      minimapEntities.push({
        x: this.mysteryBoxPos.x,
        z: this.mysteryBoxPos.z,
        yaw: 0,
        kind: 'mysterybox',
        alert: this.zombiePoints >= this.mysteryBoxCost,
      });
      minimapEntities.push({
        x: this.gunShopPos.x,
        z: this.gunShopPos.z,
        yaw: 0,
        kind: 'gunshop',
        alert: this.zombiePoints >= 400,
      });
    }

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive) continue;
      const revealed = b.revealTimer > 0 || b.spottedFireTimer > 0;
      minimapEntities.push({
        x: b.pos.x,
        z: b.pos.z,
        yaw: b.yaw,
        kind: b.team === 'ally' ? 'ally' : b.team === 'zombie' ? 'zombie' : 'enemy',
        alert: b.team === 'ally' || b.team === 'zombie' ? true : revealed,
      });

      if (this.phase === 'playing' && b.team !== 'ally') {
        const dist = b.pos.distanceTo(this.playerPos);
        const showOverhead = revealed || (dist < 26 && b.alert);
        if (showOverhead) {
          _v1.set(b.pos.x, b.pos.y + 2.38, b.pos.z).project(this.camera);
          if (_v1.z > 0 && _v1.z < 1 && Math.abs(_v1.x) < 1.05 && Math.abs(_v1.y) < 1.05) {
            markers.push({
              id: b.id,
              x: (_v1.x * 0.5 + 0.5) * 100,
              y: (-_v1.y * 0.5 + 0.5) * 100,
              distance: Math.round(dist),
              hpRatio: b.hp / b.maxHp,
              armorRatio: b.maxArmor > 0 ? b.armor / b.maxArmor : 0,
              name: b.name,
              revealed: b.revealTimer > 0,
            });
          }
        }
      }
    }

    const activeWId = this.getActiveWeaponId();
    const activeAtt = this.attachments[activeWId] || WEAPONS[activeWId].defaultAttachments;
    const brAliveCount =
      this.mode === 'br'
        ? this.bots.filter((b) => b.alive && b.team !== 'ally').length + (this.playerRespawnTimer <= 0 ? 1 : 0)
        : 0;
    const nearMysteryBox =
      this.mode === 'zombies' && this.playerPos.distanceTo(this.mysteryBoxPos) <= 4.0;
    const nearGunShop =
      this.mode === 'zombies' && this.playerPos.distanceTo(this.gunShopPos) <= 4.6;

    let nearSupplyBox = false;
    if (this.mode === 'br' && this.verdanskArena && this.brStage === 'ground') {
      for (const box of this.verdanskArena.supplyBoxes) {
        if (!box.opened) {
          minimapEntities.push({ x: box.pos.x, z: box.pos.z, yaw: 0, kind: 'loot', alert: true });
          if (box.pos.distanceTo(this.playerPos) <= 3.4) {
            nearSupplyBox = true;
          }
        }
      }
    }

    const floorHere = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    const brAltitude = Math.max(0, Math.round(this.playerPos.y - floorHere));
    const brSpeed = Math.round(this.playerVel.length());
    const brPoiName =
      this.mode === 'br' && this.verdanskArena
        ? this.verdanskArena.getPoiNameAt(this.playerPos.x, this.playerPos.z)
        : '';

    this.onHudUpdate({
      phase: this.phase,
      perspective: this.perspective,
      pointerLocked: this.pointerLocked,
      pointerLockFailed: this.pointerLockFailed,
      mode: this.mode,
      targetKills: this.targetKills,
      playerKills: this.playerKills,
      allyKills: this.allyKills,
      enemyKills: this.enemyKills,
      deaths: this.deaths,
      streak: this.streak,
      matchTime: this.matchTime,
      hp: Math.ceil(this.playerHp),
      maxHp: this.maxHp,
      armor: Math.ceil(this.playerArmor),
      maxArmor: this.maxArmor,
      plates: this.playerPlates,
      maxPlates: this.maxPlates,
      platingProgress: this.platingTimer > 0 ? 1 - this.platingTimer / this.platingDuration : 0,
      grenades: this.grenadesCount,
      maxGrenades: this.maxGrenades,
      grenadeRecharge:
        this.grenadesCount < this.maxGrenades ? this.grenadeRechargeTimer / this.grenadeRechargeDuration : 1,
      flashes: this.flashCount,
      maxFlashes: this.maxFlashes,
      flashRecharge:
        this.flashCount < this.maxFlashes ? this.flashRechargeTimer / this.flashRechargeDuration : 1,
      blindFlash: this.blindFlash,
      uavCharge: Math.floor(this.uavCharge),
      uavActiveTimer: this.uavActiveTimer,
      activeSlot: this.activeSlot,
      hasPrimary: this.slotOwned[0],
      hasSecondary: this.slotOwned[1],
      primaryWeapon: this.primaryWeapon,
      secondaryWeapon: this.secondaryWeapon,
      activeSight: activeAtt.sight,
      activeMuzzle: activeAtt.muzzle,
      ammoInMag: ammo.mag,
      magSize: spec.magSize,
      reserveAmmo: ammo.reserve,
      reloadingProgress: this.reloadTimer > 0 ? 1 - this.reloadTimer / this.reloadDuration : 0,
      isAds,
      isSliding: this.isSliding,
      isSprinting: this.isSprinting,
      isTacSprinting: this.isTacSprinting,
      isCrouching: this.isCrouching,
      isDiving: this.isDiving,
      isMantling: this.isMantling,
      nearSupplyBox,
      brLootBanner: this.brLootBanner,
      shoulderSide: this.shoulderSide,
      spreadNorm: THREE.MathUtils.clamp(
        (isAds ? 0.14 : 0.34) + this.spreadBloom * 12 + (isAds ? 0 : speedNorm * 0.28) + (this.recoilKick * 0.3),
        0.08,
        1,
      ),
      aimAssistActive: this.aimAssistActive,
      hitmarkerKind: this.hitmarkerKind,
      hitmarkerSeq: this.hitmarkerSeq,
      damageDirAngle: this.damageDirAngle,
      damageDirAlpha: this.damageDirAlpha,
      hurtFlash: this.hurtFlash,
      waveNumber: this.waveNumber,
      brAlive: brAliveCount,
      brStage: this.brStage,
      brAltitude,
      brSpeed,
      brPlaneProgress: this.brPlaneProgress,
      brPlaneStartX: this.brPlaneStart.x,
      brPlaneStartZ: this.brPlaneStart.z,
      brPlaneEndX: this.brPlaneEnd.x,
      brPlaneEndZ: this.brPlaneEnd.z,
      brPlaneX: this.brPlanePos.x,
      brPlaneZ: this.brPlanePos.z,
      brPlaneYaw: this.brPlaneYaw,
      brZoneRadius: this.brZoneRadius,
      brZoneTargetRadius: this.brZoneTargetRadius,
      brZoneCenterX: this.brZoneCenterX,
      brZoneCenterZ: this.brZoneCenterZ,
      brZonePhase: this.brZonePhase,
      brInStorm: this.brInStorm,
      brCash: this.brCash,
      brPoiName,
      brStamina: Math.round(this.brStamina),
      brMapHalf: this.mode === 'br' ? VERDANSK_HALF : this.arena.halfSize,
      zombiePoints: this.zombiePoints,
      zombiesLeft: this.mode === 'zombies' ? Math.max(0, this.waveKillsRemaining) : 0,
      waveBreakTimer: this.mode === 'zombies' ? this.waveBreakTimer : 0,
      nearGunShop,
      gunShopOpen: this.gunShopOpen,
      nearMysteryBox,
      mysteryBoxState: this.mysteryBoxState,
      mysteryBoxLabel: this.mysteryBoxLabel,
      mysteryBoxCost: this.mysteryBoxCost,
      respawnShield: this.respawnShieldTimer > 0,
      killFeed: [...this.killFeed],
      floatingDamages: [...this.floatingDamages],
      markers,
      minimapEntities,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      stats: { ...this.stats },
      muted: tacticalAudio.isMuted(),
    });
  }

  private scheduleNext() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Fade screen feedback timers
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.65);
    this.blindFlash = Math.max(0, this.blindFlash - dt * 0.72);
    this.damageDirAlpha = Math.max(0, this.damageDirAlpha - dt * 0.95);

    if (this.phase === 'playing') {
      this.matchTime += dt;
      this.respawnShieldTimer = Math.max(0, this.respawnShieldTimer - dt);

      // Battle Royale C-130 Cargo Plane flight & toxic green Warzone Gas closing
      if (this.mode === 'br') {
        if (this.brPlaneProgress < 1) {
          this.brPlaneProgress = Math.min(1, this.brPlaneProgress + dt / this.brPlaneDuration);
          this.brPlanePos.lerpVectors(this.brPlaneStart, this.brPlaneEnd, this.brPlaneProgress);
          this.brPlane.group.position.copy(this.brPlanePos);
          this.brPlane.group.rotation.y = this.brPlaneYaw;
          for (const prop of this.brPlane.propellers) {
            prop.rotation.z += dt * 32;
          }
          if (this.brPlaneProgress >= 1) {
            if (this.brStage === 'plane') this.jumpFromPlane();
            this.brPlane.group.visible = false;
          }
        }

        // Wait 6 seconds before closing gas so players land safely
        if (this.matchTime > 6 && this.brZoneRadius > this.brZoneTargetRadius) {
          this.brZoneRadius = Math.max(this.brZoneTargetRadius, this.brZoneRadius - dt * 1.15);
          this.brZoneMesh.scale.set(this.brZoneRadius, 1, this.brZoneRadius);
        }
        const playerZoneDist = Math.hypot(
          this.playerPos.x - this.brZoneCenterX,
          this.playerPos.z - this.brZoneCenterZ,
        );
        this.brInStorm =
          this.brStage === 'ground' && playerZoneDist > this.brZoneRadius && this.playerRespawnTimer <= 0;
        if (this.brInStorm) {
          this.brStormTick -= dt;
          if (this.brStormTick <= 0) {
            this.brStormTick = 1.0;
            tacticalAudio.playGasWarning();
            this.damagePlayer(
              7,
              new THREE.Vector3(this.brZoneCenterX, this.playerPos.y, this.brZoneCenterZ),
              'Gas',
              'Storm',
            );
          }
        } else {
          this.brStormTick = 0.4;
        }
      } else {
        this.brInStorm = false;
      }

      // Fade BR random weapon loot banner
      if (this.brLootBannerTimer > 0) {
        this.brLootBannerTimer -= dt;
        if (this.brLootBannerTimer <= 0) {
          this.brLootBanner = null;
        }
      }

      // Zombies 5-second wave break countdown, Mystery Box & side Gun Shop beacon
      if (this.mode === 'zombies') {
        const shopPulse = 0.42 + Math.sin(this.elapsed * 4.2) * 0.16;
        (this.gunShopBeacon.material as THREE.MeshBasicMaterial).opacity = shopPulse;
        this.gunShopLight.intensity = 2.1 + Math.sin(this.elapsed * 3.5) * 0.55;

        if (this.waveBreakTimer > 0 && !this.gunShopOpen) {
          this.waveBreakTimer = Math.max(0, this.waveBreakTimer - dt);
          if (this.waveBreakTimer <= 0) {
            this.waveNumber++;
            this.waveKillsRemaining = 6 + this.waveNumber * 3;
            tacticalAudio.playUavPulse();
          }
        }

        const lidTarget = this.mysteryBoxState === 'idle' ? 0 : -1.52;
        this.mysteryBox.lidPivot.rotation.x = THREE.MathUtils.damp(
          this.mysteryBox.lidPivot.rotation.x,
          lidTarget,
          8,
          dt,
        );
        const pulse = 1 + Math.sin(this.elapsed * 3.8) * 0.14;
        this.mysteryBox.glowLight.intensity =
          this.mysteryBoxState === 'won_wonder' ? 3.8 * pulse : this.mysteryBoxState === 'spinning' ? 2.8 : 1.35 * pulse;

        if (this.mysteryBoxState === 'spinning') {
          this.mysteryBoxTimer -= dt;
          this.mysteryBox.spinner.rotation.y += dt * 11;
          this.mysteryBox.spinner.position.y = 1.15 + Math.sin(this.elapsed * 9) * 0.14;
          if (this.mysteryBoxTimer <= 0) {
            this.resolveMysteryBoxReward();
          }
        } else if (this.mysteryBoxState === 'won_gun' || this.mysteryBoxState === 'won_wonder') {
          this.mysteryBoxTimer -= dt;
          if (this.mysteryBoxTimer <= 0) {
            this.mysteryBoxState = 'idle';
            this.mysteryBoxLabel = '';
            (this.mysteryBox.beacon.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
          }
        }
      }

      if (!this.gunShopOpen) {
        this.updatePlayer(dt);
        this.updateBots(dt);
        this.updateGrenadesAndVfx(dt);
      }
    } else if (this.phase === 'lobby') {
      // Gentle living world animation on the lobby screen
      this.updateBots(dt * 0.35);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05; // 20 Hz crisp HUD sync without thrashing React
      this.emitHud();
    }

    this.scheduleNext();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('wheel', this.onWheelBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('pointerlockerror', this.onPointerLockErrorBound);

    this.textures.dispose();
    this.gunTextures.dispose();
    this.shellGeo.dispose();
    this.shotgunShellGeo.dispose();
    this.shellMatBrass.dispose();
    this.shellMatRed.dispose();
    this.tracerGeo.dispose();
    this.tracerMatPlayer.dispose();
    this.tracerMatEnemy.dispose();
    this.sparkGeo.dispose();
    this.smokeGeo.dispose();
    this.renderer.dispose();
  }

  private spawnShellCasing(isShotgun: boolean) {
    if (this.shellCasings.length >= 28) {
      const oldest = this.shellCasings.shift();
      if (oldest) this.scene.remove(oldest.mesh);
    }
    const origin = _v1;
    if (this.perspective === 'fpp' && this.playerRespawnTimer <= 0) {
      this.fpViewmodel.ejectionPoint.getWorldPosition(origin);
    } else {
      this.playerRig.ejectionPoint.getWorldPosition(origin);
    }

    const mesh = new THREE.Mesh(
      isShotgun ? this.shotgunShellGeo : this.shellGeo,
      isShotgun ? this.shellMatRed : this.shellMatBrass,
    );
    mesh.position.copy(origin);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.PI / 2);
    this.scene.add(mesh);

    // Eject cleanly up & to the operator's right side
    this.camera.getWorldDirection(_v2);
    _right.crossVectors(_v2, _up).normalize();
    const vel = new THREE.Vector3()
      .addScaledVector(_right, (isShotgun ? 2.8 : 2.3) + Math.random() * 1.1)
      .addScaledVector(_up, (isShotgun ? 2.1 : 1.7) + Math.random() * 0.9)
      .addScaledVector(_v2, -0.3 + Math.random() * 0.7);
    if (this.phase === 'playing') {
      vel.addScaledVector(this.playerVel, 0.35);
    }

    this.shellCasings.push({
      mesh,
      vel,
      rotVel: new THREE.Vector3(11 + Math.random() * 12, 8 + Math.random() * 10, 14 + Math.random() * 12),
      life: 1.5,
      maxLife: 1.5,
      bounced: false,
    });
  }
}
