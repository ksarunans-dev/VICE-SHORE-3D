import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BeachAudioEngine } from './audio';
import {
  ActiveBuildingInterior,
  buildBuildingInterior,
  BuildingDoorTrigger,
  InteriorInteractiveObject,
  INTERIOR_STAGE_ORIGIN,
  populateCoreEnterableBuildings,
  updateAnimatedDoorRig,
} from './buildings';
import {
  animateNpcCrowd,
  animatePlayerRig,
  CollectibleItem,
  createBeachCollectibles,
  createExitedNpcPerson,
  createNpcCrowd,
  createPlayerModel,
  NpcPerson,
  PlayerRig,
  populateBeachEnvironment,
  VehicleObstacle,
} from './models';
import { createPostProcessingPipeline, PostProcessingHandle } from './postprocessing';
import { BASE_WATER_LEVEL, createBeachTerrain, createOceanWater, createSkyDome } from './terrain';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  ActiveJobInfo,
  BuildingKind,
  BuildingTransitionState,
  CameraPreset,
  ControlMode,
  EngineSettings,
  GamePhase,
  GpsRoutePoint,
  HudSnapshot,
  InsideBuildingInfo,
  LightingMood,
  NearbyCarPrompt,
  NearbyDoorPrompt,
  NearbyInteriorObjectPrompt,
  PoliceDialogueContext,
  VehicleKind,
  VehicleTransitionState,
  WaypointPoint,
} from './types';
import {
  AnyVehicleRig,
  BikeRig,
  createAmbulanceModel,
  createBeachSuvModel,
  createEnterablePoliceCruiserModel,
  createMotorbikeModel,
  createPoliceCruiserModel,
  createSportsCarModel,
  createSupercarModel,
  createTrafficSedanModel,
  FourWheelRig,
  PoliceCarRig,
  TrafficCarRig,
} from './vehicles';
import {
  computeGpsRoute,
  getRegionAt,
  isDeepOceanBlocked,
  REGION_META,
  tileFromWorld,
  WORLD_MAX,
  WORLD_MIN,
  WORLD_POIS,
  worldHeightAt,
} from './worldGrid';
import { WorldStreamManager } from './worldStreamer';

// Pre-allocated math helpers — zero GC in the render loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _camDesiredLook = new THREE.Vector3();
const _particleMatrix = new THREE.Matrix4();
const _particlePos = new THREE.Vector3();
const _particleQuat = new THREE.Quaternion();
const _particleScale = new THREE.Vector3();
const _tmpColor = new THREE.Color();

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  isWater: boolean;
}

interface VehicleSimState {
  kind: VehicleKind;
  label: string;
  rig: AnyVehicleRig;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  yaw: number;
  speed: number;
  steer: number;
  wheelSpin: number;
  lean: number;
  maxSpeed: number;
  boostSpeed: number;
  reverseSpeed: number;
  turnRate: number;
  exitOffset: number;
  paintName: string;
}

type NpcCarMode =
  | 'ai_moving'
  | 'ai_parked'
  | 'stopping_for_enter'
  | 'npc_exiting'
  | 'player_entering'
  | 'player_driving'
  | 'player_exiting'
  | 'abandoned';

interface TrafficVehicleState {
  id: number;
  label: string;
  paintName: string;
  initialColor: number;
  rig: TrafficCarRig;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  dir: 1 | -1;
  spawnDir: 1 | -1;
  yaw: number;
  spawnYaw: number;
  baseSpeed: number;
  currentSpeed: number;
  steer: number;
  lean: number;
  wheelSpin: number;
  isParked: boolean;
  initialParked: boolean;
  occupiedByNpc: boolean;
  initialOccupiedByNpc: boolean;
  occupiedByPlayer: boolean;
  isAmbulance?: boolean;
  isPolice?: boolean;
  mode: NpcCarMode;
  maxSpeed: number;
  boostSpeed: number;
  reverseSpeed: number;
  turnRate: number;
}

interface PoliceCruiserState {
  id: number;
  rig: PoliceCarRig;
  x: number;
  z: number;
  patrolX: number;
  dir: 1 | -1;
  yaw: number;
  speed: number;
  wheelSpin: number;
}

interface LightingPresetConfig {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunDir: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  exposure: number;
}

const LIGHTING_PRESETS: Record<LightingMood, LightingPresetConfig> = {
  noon: {
    zenith: new THREE.Color('#206ec7'),
    horizon: new THREE.Color('#b6dcf5'),
    fog: new THREE.Color('#b8dbf0'),
    fogDensity: 0.00095,
    sunColor: new THREE.Color('#fff5e0'),
    sunIntensity: 1.38,
    sunDir: new THREE.Vector3(0.45, 0.78, -0.32).normalize(),
    hemiSky: new THREE.Color('#8ec8f5'),
    hemiGround: new THREE.Color('#c9ae84'),
    hemiIntensity: 0.54,
    exposure: 0.86,
  },
  golden: {
    zenith: new THREE.Color('#3b5ca0'),
    horizon: new THREE.Color('#f2bc8a'),
    fog: new THREE.Color('#ebb88c'),
    fogDensity: 0.00105,
    sunColor: new THREE.Color('#ffb56b'),
    sunIntensity: 1.28,
    sunDir: new THREE.Vector3(0.75, 0.34, -0.45).normalize(),
    hemiSky: new THREE.Color('#f0a672'),
    hemiGround: new THREE.Color('#7a5b42'),
    hemiIntensity: 0.48,
    exposure: 0.88,
  },
  morning: {
    zenith: new THREE.Color('#4989d6'),
    horizon: new THREE.Color('#c8e2f5'),
    fog: new THREE.Color('#cae2f2'),
    fogDensity: 0.0011,
    sunColor: new THREE.Color('#ffedd2'),
    sunIntensity: 1.18,
    sunDir: new THREE.Vector3(0.65, 0.52, 0.42).normalize(),
    hemiSky: new THREE.Color('#add6f7'),
    hemiGround: new THREE.Color('#b5a288'),
    hemiIntensity: 0.5,
    exposure: 0.86,
  },
};

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onContextLost: (lost: boolean) => void;
  onPauseToggle: () => void;
  onPhoneToggle: () => void;
  onMapToggle: () => void;
  onSettingsChanged: (settings: EngineSettings) => void;
  onPoliceDialogue?: (ctx: PoliceDialogueContext) => void;
}

export class BeachGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private postProcessing: PostProcessingHandle | null = null;
  private textures: ProceduralTextures;
  private audio: BeachAudioEngine;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private skyDome: ReturnType<typeof createSkyDome>;
  private oceanWater: ReturnType<typeof createOceanWater>;
  private envHandles: ReturnType<typeof populateBeachEnvironment>;
  private coreBuildingsHandle: ReturnType<typeof populateCoreEnterableBuildings>;
  private worldStreamer: WorldStreamManager;

  private playerRig: PlayerRig;
  private npcs: NpcPerson[];
  private streamedNpcsScratch: NpcPerson[] = [];
  private streamedDoorsScratch: BuildingDoorTrigger[] = [];
  private npcVehicleObstacles: VehicleObstacle[] = [];
  private activeInterior: ActiveBuildingInterior | null = null;
  private buildingTransitionState: BuildingTransitionState = 'none';
  private buildingTransitionTimer = 0;
  private buildingTransitionTarget: BuildingDoorTrigger | null = null;
  private savedExteriorReturn: {
    buildingId: string;
    name: string;
    kind: BuildingKind;
    x: number;
    z: number;
    yaw: number;
  } | null = null;
  private vehicles: Record<VehicleKind, VehicleSimState>;
  private vehicleList: VehicleSimState[];
  private trafficCars: TrafficVehicleState[] = [];
  private policeCars: PoliceCruiserState[] = [];
  private collectibles: CollectibleItem[];
  private missionBeaconGroup: THREE.Group;

  // Particle pool
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleIdx = 0;

  // Game & Actor Simulation State
  private phase: GamePhase = 'title';
  private settings: EngineSettings = {
    cameraPreset: 'closeup',
    lightingMood: 'noon',
    handheldCamFx: true,
    muted: false,
    radioEnabled: false,
  };

  private controlMode: ControlMode = 'foot';
  private activeNpcCarId: number | null = null;
  private vehicleTransitionState: VehicleTransitionState = 'none';
  private transitionTarget:
    | { kind: 'player_vehicle'; vehicleKind: VehicleKind }
    | { kind: 'npc_car'; carId: number; hadNpcDriver: boolean }
    | null = null;
  private transitionTimer = 0;
  private transitionDuration = 0.45;
  private transitionStage: 'brake' | 'npc_exit' | 'step_in' | 'step_out' = 'step_in';
  private transitionFromPos = new THREE.Vector3();
  private transitionFromYaw = 0;
  private transitionToPos = new THREE.Vector3();
  private transitionToYaw = 0;

  private playerPos = new THREE.Vector3(-2.5, 0, 12);
  private playerYaw = Math.PI;
  private playerSpeed = 0;
  private walkPhase = 0;

  // Camera orbit & smoothing
  private camYawOffset = 0.24;
  private camPitch = 0.14;
  private camZoom = 1.0;
  private currentCamPos = new THREE.Vector3(-0.2, 2.0, 15.8);
  private currentCamLook = new THREE.Vector3(-1.2, 1.1, 10.5);
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Metrics, Wanted, Cash & Jobs
  private distanceMeters = 0;
  private treasuresFound = 0;
  private cash = 500;
  private wantedStars: 0 | 1 | 2 | 3 = 0;
  private heatCooldown = 0;
  private heatMaxCooldown = 14;
  private restrictedCooldown = 0;
  private bustTimer = 0;
  private stuntCooldown = 0;
  private snackBoostTimer = 0;
  private hornAlertTimer = 0;
  private outfitName = 'Tropical Mint';
  private passiveMode = false;
  private activeJob: ActiveJobInfo | null = null;
  private waypoint: WaypointPoint | null = null;
  private gpsRoute: GpsRoutePoint[] = [];
  private gpsNextInstruction: string | null = null;
  private loadedChunksCount = 0;
  private activeLodCounts = { lod0: 0, lod1: 0, lod2: 0 };
  private fuelPct = 100;
  private poiCooldown = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private hudEmitAccum = 0;

  // Input
  private heldKeys = new Set<string>();
  private touchFwd = 0;
  private touchSteer = 0;
  private touchBoost = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_PRESETS.noon.exposure;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.callbacks.onContextLost(false);
    });

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(LIGHTING_PRESETS.noon.fog.getHex(), LIGHTING_PRESETS.noon.fogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.15, 4800);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(
      LIGHTING_PRESETS.noon.hemiSky,
      LIGHTING_PRESETS.noon.hemiGround,
      LIGHTING_PRESETS.noon.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(LIGHTING_PRESETS.noon.sunColor, LIGHTING_PRESETS.noon.sunIntensity);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 120;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8be2ff, 0.22);
    this.rimLight.position.set(30, 14, 25);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.audio = new BeachAudioEngine();

    this.skyDome = createSkyDome();
    this.skyDome.mesh.scale.setScalar(5.5);
    this.scene.add(this.skyDome.mesh);

    const terrain = createBeachTerrain(this.textures);
    this.scene.add(terrain);

    this.oceanWater = createOceanWater();
    this.scene.add(this.oceanWater.mesh);

    this.envHandles = populateBeachEnvironment(this.scene, this.textures);
    this.coreBuildingsHandle = populateCoreEnterableBuildings(this.scene, this.textures);
    this.worldStreamer = new WorldStreamManager(this.scene, this.textures);

    this.playerRig = createPlayerModel(this.textures);
    this.scene.add(this.playerRig.root);

    this.npcs = createNpcCrowd(this.textures);
    this.npcs.forEach((npc) => this.scene.add(npc.root));

    // Create 4 Open-World Vehicles
    const carRig = createSportsCarModel();
    const suvRig = createBeachSuvModel();
    const supercarRig = createSupercarModel();
    const bikeRig = createMotorbikeModel();

    this.vehicles = {
      car: {
        kind: 'car',
        label: 'Vice Coupe',
        rig: carRig,
        pos: new THREE.Vector3(-25.8, 0, 4.2),
        spawnPos: new THREE.Vector3(-25.8, 0, 4.2),
        spawnYaw: Math.PI * 0.65,
        yaw: Math.PI * 0.65,
        speed: 0,
        steer: 0,
        wheelSpin: 0,
        lean: 0,
        maxSpeed: 38.0,
        boostSpeed: 58.5,
        reverseSpeed: -11.0,
        turnRate: 2.35,
        exitOffset: -1.65,
        paintName: 'Coral Red',
      },
      bike: {
        kind: 'bike',
        label: 'Coastal Scrambler',
        rig: bikeRig,
        pos: new THREE.Vector3(-8.2, 0, 6.2),
        spawnPos: new THREE.Vector3(-8.2, 0, 6.2),
        spawnYaw: Math.PI - 0.2,
        yaw: Math.PI - 0.2,
        speed: 0,
        steer: 0,
        wheelSpin: 0,
        lean: 0,
        maxSpeed: 40.0,
        boostSpeed: 64.0,
        reverseSpeed: -6.5,
        turnRate: 2.85,
        exitOffset: -1.15,
        paintName: 'Aqua Teal',
      },
      suv: {
        kind: 'suv',
        label: 'Beach Patrol 4x4',
        rig: suvRig,
        pos: new THREE.Vector3(-10.2, 0, -17.5),
        spawnPos: new THREE.Vector3(-10.2, 0, -17.5),
        spawnYaw: Math.PI + 0.18,
        yaw: Math.PI + 0.18,
        speed: 0,
        steer: 0,
        wheelSpin: 0,
        lean: 0,
        maxSpeed: 34.0,
        boostSpeed: 48.6,
        reverseSpeed: -9.5,
        turnRate: 2.1,
        exitOffset: -1.8,
        paintName: 'Sunlit Gold',
      },
      supercar: {
        kind: 'supercar',
        label: 'Vice GT Supercar',
        rig: supercarRig,
        pos: new THREE.Vector3(-31.0, 2.08, -18.5),
        spawnPos: new THREE.Vector3(-31.0, 2.08, -18.5),
        spawnYaw: Math.PI,
        yaw: Math.PI,
        speed: 0,
        steer: 0,
        wheelSpin: 0,
        lean: 0,
        maxSpeed: 68.0,
        boostSpeed: 97.3, // 350 km/h top speed!
        reverseSpeed: -14.0,
        turnRate: 2.55,
        exitOffset: -1.75,
        paintName: 'Cobalt Blue',
      },
    };
    this.vehicleList = [this.vehicles.car, this.vehicles.bike, this.vehicles.suv, this.vehicles.supercar];
    this.vehicleList.forEach((v) => this.scene.add(v.rig.root));

    // Spawn 14 moving NPC traffic cruisers + 6 parked NPC cars + 4 Vice Metro Ambulances (2 moving, 2 parked at Hospital)
    const trafficSpecs: Array<{
      x: number;
      z: number;
      dir: 1 | -1;
      yaw?: number;
      speed: number;
      color: number;
      label: string;
      paintName: string;
      isParked: boolean;
      occupiedByNpc: boolean;
      isAmbulance?: boolean;
    }> = [
      // Ocean Drive northbound & southbound (moving)
      { x: -33.8, z: 320, dir: -1, speed: 12.2, color: 0xf4f1ea, label: 'Oceanic Sedan', paintName: 'Pearl White', isParked: false, occupiedByNpc: true },
      { x: -33.8, z: 165, dir: -1, speed: 11.4, color: 0x3ec4b8, label: 'Shoreline Coupe', paintName: 'Coastal Teal', isParked: false, occupiedByNpc: true },
      { x: -33.8, z: -25, dir: -1, speed: 13.0, color: 0x243b55, label: 'Vice Sedan', paintName: 'Midnight Navy', isParked: false, occupiedByNpc: true },
      { x: -33.8, z: -195, dir: -1, speed: 11.8, color: 0xd9a74a, label: 'Palm Cruiser', paintName: 'Sunlit Gold', isParked: false, occupiedByNpc: true },
      { x: -33.8, z: -340, dir: -1, speed: 12.5, color: 0x4ca8e0, label: 'Marina Sedan', paintName: 'Sky Blue', isParked: false, occupiedByNpc: true },
      { x: -40.2, z: -360, dir: 1, speed: 11.6, color: 0xe36652, label: 'Coral Coupe', paintName: 'Coral Red', isParked: false, occupiedByNpc: true },
      { x: -40.2, z: -185, dir: 1, speed: 12.6, color: 0xbac4ce, label: 'Silverline Sedan', paintName: 'Pearl Silver', isParked: false, occupiedByNpc: true },
      { x: -40.2, z: 32, dir: 1, speed: 11.0, color: 0x366899, label: 'Atlantic Sedan', paintName: 'Cobalt Blue', isParked: false, occupiedByNpc: true },
      { x: -40.2, z: 215, dir: 1, speed: 12.4, color: 0x7c3948, label: 'Sunset Cruiser', paintName: 'Burgundy', isParked: false, occupiedByNpc: true },
      // Sunset Boulevard northbound & southbound (moving)
      { x: -138.8, z: 260, dir: -1, speed: 12.8, color: 0x2c6e78, label: 'Boulevard Sedan', paintName: 'Lagoon Green', isParked: false, occupiedByNpc: true },
      { x: -138.8, z: -40, dir: -1, speed: 11.9, color: 0xd97352, label: 'Vice Taxi Sedan', paintName: 'Sunset Orange', isParked: false, occupiedByNpc: true },
      { x: -138.8, z: -310, dir: -1, speed: 12.4, color: 0xe8e2d5, label: 'City Sedan', paintName: 'Ivory Cream', isParked: false, occupiedByNpc: true },
      { x: -145.2, z: -240, dir: 1, speed: 12.0, color: 0x334e6e, label: 'Metro Sedan', paintName: 'Slate Blue', isParked: false, occupiedByNpc: true },
      { x: -145.2, z: 110, dir: 1, speed: 12.7, color: 0xd9aa4c, label: 'Gold Coast Sedan', paintName: 'Amber Gold', isParked: false, occupiedByNpc: true },
      // 6 Parked NPC Cars (mix of empty and NPC-occupied curbside vehicles)
      { x: -30.8, z: 21.0, dir: 1, yaw: 0, speed: 0, color: 0x2ca6a4, label: 'Oceanic Cruiser (Parked)', paintName: 'Coastal Teal', isParked: true, occupiedByNpc: false },
      { x: -30.8, z: -41.0, dir: -1, yaw: Math.PI, speed: 0, color: 0xe67b45, label: 'Sunset Coupe (Parked)', paintName: 'Tangerine', isParked: true, occupiedByNpc: true },
      { x: -30.8, z: -95.0, dir: -1, yaw: Math.PI, speed: 0, color: 0xf4f1ea, label: 'Pier Sedan (Parked)', paintName: 'Pearl White', isParked: true, occupiedByNpc: false },
      { x: -68.0, z: 124.2, dir: 1, yaw: Math.PI / 2, speed: 0, color: 0xd9a74a, label: 'Parkway Sedan (Parked)', paintName: 'Sunlit Gold', isParked: true, occupiedByNpc: true },
      { x: -170.0, z: -206.0, dir: 1, yaw: Math.PI / 2, speed: 0, color: 0x4ca8e0, label: 'Bayshore Sedan (Parked)', paintName: 'Sky Blue', isParked: true, occupiedByNpc: false },
      { x: -135.6, z: 164.0, dir: 1, yaw: 0, speed: 0, color: 0xe36652, label: 'Boulevard Coupe (Parked)', paintName: 'Coral Red', isParked: true, occupiedByNpc: true },
      // 4 Emergency Ambulances (2 stationed at Vice Metro Hospital ER Bay & Sunset Blvd, 2 patrolling city avenues)
      { x: -162.8, z: 141.0, dir: 1, yaw: 0, speed: 0, color: 0xf7fafc, label: 'Vice ER Ambulance (Parked)', paintName: 'EMS White & Red', isParked: true, occupiedByNpc: false, isAmbulance: true },
      { x: -146.5, z: 138.0, dir: 1, yaw: 0, speed: 0, color: 0xf7fafc, label: 'Metro Paramedic Ambulance (Parked)', paintName: 'EMS White & Red', isParked: true, occupiedByNpc: true, isAmbulance: true },
      { x: -40.2, z: -90.0, dir: 1, speed: 13.8, color: 0xf7fafc, label: 'Ocean Drive Ambulance', paintName: 'EMS White & Red', isParked: false, occupiedByNpc: true, isAmbulance: true },
      { x: -138.8, z: 85.0, dir: -1, speed: 13.6, color: 0xf7fafc, label: 'Vice Medevac Ambulance', paintName: 'EMS White & Red', isParked: false, occupiedByNpc: true, isAmbulance: true },
      // 3 Enterable Police Cruisers (2 in Vice Metro Police HQ Parking Bay, 1 patrolling Sunset Blvd)
      { x: -161.2, z: -239.0, dir: 1, yaw: 0, speed: 0, color: 0x16222f, label: 'Vice Police Cruiser (Parked)', paintName: 'Precinct Navy & White', isParked: true, occupiedByNpc: false, isPolice: true },
      { x: -161.2, z: -245.5, dir: 1, yaw: 0, speed: 0, color: 0x16222f, label: 'Police Patrol Interceptor (Parked)', paintName: 'Precinct Navy & White', isParked: true, occupiedByNpc: true, isPolice: true },
      { x: -145.2, z: -195.0, dir: 1, speed: 13.8, color: 0x16222f, label: 'Sunset Police Patrol Unit', paintName: 'Precinct Navy & White', isParked: false, occupiedByNpc: true, isPolice: true },
    ];
    this.trafficCars = trafficSpecs.map((spec, idx) => {
      const yaw = spec.yaw ?? (spec.dir > 0 ? 0 : Math.PI);
      const rig = spec.isPolice
        ? createEnterablePoliceCruiserModel(spec.occupiedByNpc)
        : spec.isAmbulance
          ? createAmbulanceModel(spec.occupiedByNpc)
          : createTrafficSedanModel(spec.color, spec.occupiedByNpc);
      this.scene.add(rig.root);
      return {
        id: idx,
        label: spec.label,
        paintName: spec.paintName,
        initialColor: spec.color,
        rig,
        x: spec.x,
        z: spec.z,
        spawnX: spec.x,
        spawnZ: spec.z,
        dir: spec.dir,
        spawnDir: spec.dir,
        yaw,
        spawnYaw: yaw,
        baseSpeed: spec.speed,
        currentSpeed: spec.isParked ? 0 : spec.speed,
        steer: 0,
        lean: 0,
        wheelSpin: 0,
        isParked: spec.isParked,
        initialParked: spec.isParked,
        occupiedByNpc: spec.occupiedByNpc,
        initialOccupiedByNpc: spec.occupiedByNpc,
        occupiedByPlayer: false,
        isAmbulance: Boolean(spec.isAmbulance),
        isPolice: Boolean(spec.isPolice),
        mode: spec.isParked ? 'ai_parked' : 'ai_moving',
        maxSpeed: spec.isPolice ? 40.0 : spec.isAmbulance ? 38.0 : 34.0,
        boostSpeed: spec.isPolice ? 54.0 : spec.isAmbulance ? 52.0 : 46.5,
        reverseSpeed: -10.5,
        turnRate: spec.isPolice ? 2.4 : spec.isAmbulance ? 2.15 : 2.25,
      };
    });

    // Spawn 3 Vice Metro Police Patrol Cruisers
    const policeSpecs: Array<{ x: number; z: number; dir: 1 | -1 }> = [
      { x: -33.8, z: -90, dir: -1 },
      { x: -40.2, z: 135, dir: 1 },
      { x: -138.8, z: -155, dir: -1 },
    ];
    this.policeCars = policeSpecs.map((ps, idx) => {
      const rig = createPoliceCruiserModel();
      this.scene.add(rig.root);
      return {
        id: idx,
        rig,
        x: ps.x,
        z: ps.z,
        patrolX: ps.x,
        dir: ps.dir,
        yaw: ps.dir > 0 ? 0 : Math.PI,
        speed: 11.2,
        wheelSpin: 0,
      };
    });

    this.collectibles = createBeachCollectibles(this.textures);
    this.collectibles.forEach((c) => this.scene.add(c.mesh));

    // Curved 3D Dispatch / Mission Target Beacon Ring
    this.missionBeaconGroup = new THREE.Group();
    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.16, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.2,
      }),
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = 0.25;
    const beaconColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beaconColumn.position.y = 7.0;
    this.missionBeaconGroup.add(beaconRing, beaconColumn);
    this.missionBeaconGroup.visible = false;
    this.scene.add(this.missionBeaconGroup);

    // Particle pool
    const poolSize = 64;
    const partGeo = new THREE.SphereGeometry(0.055, 6, 5);
    const partMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, poolSize);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < poolSize; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -50, 0),
        vel: new THREE.Vector3(),
        age: 0,
        life: 0.5,
        size: 1,
        isWater: false,
      });
      _particleMatrix.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _particleMatrix);
      this.particleMesh.setColorAt(i, _tmpColor.set(0xebd4aa));
    }
    this.particleMesh.computeBoundingSphere();
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.postProcessing = createPostProcessingPipeline(
        this.renderer,
        this.scene,
        this.camera,
        width,
        height,
        pixelRatio,
      );
      this.postProcessing.setFxEnabled(this.settings.handheldCamFx);
    }

    this.loadOfflineSave();
    this.applyLightingMood(this.settings.lightingMood);
    this.audio.setMuted(this.settings.muted);
    if (this.postProcessing) {
      this.postProcessing.setFxEnabled(this.settings.handheldCamFx);
    }
    this.syncActorHeights();
    this.refreshNpcVehicleObstacles();
    this.worldStreamer.update(this.playerPos.x, this.playerPos.z, 0, 0, this.gpsRoute, this.waypoint);
    this.worldStreamer.fillStreamedNpcs(this.streamedNpcsScratch);
    animateNpcCrowd(
      this.npcs,
      0,
      0,
      this.surfaceHeightAt,
      -999,
      -999,
      0,
      false,
      this.npcVehicleObstacles,
    );
    if (this.streamedNpcsScratch.length > 0) {
      animateNpcCrowd(
        this.streamedNpcsScratch,
        0,
        0,
        this.surfaceHeightAt,
        -999,
        -999,
        0,
        false,
        this.npcVehicleObstacles,
      );
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });

    this.callbacks.onSettingsChanged({ ...this.settings });
    this.emitHud();
    this.tick();
  }

  private loadOfflineSave(): void {
    try {
      const raw = window.localStorage.getItem('vice_shore_offline_save_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        cash?: number;
        collectedIds?: number[];
        outfitName?: string;
        passiveMode?: boolean;
        vehiclePaints?: Record<string, { name: string; hex: number }>;
        settings?: Partial<EngineSettings>;
      };
      if (typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)) {
        this.cash = Math.max(0, Math.floor(parsed.cash));
      }
      if (Array.isArray(parsed.collectedIds)) {
        const set = new Set(parsed.collectedIds);
        let found = 0;
        this.collectibles.forEach((c) => {
          if (set.has(c.id)) {
            c.collected = true;
            c.mesh.visible = false;
            found++;
          }
        });
        this.treasuresFound = found;
      }
      if (typeof parsed.passiveMode === 'boolean') {
        this.passiveMode = parsed.passiveMode;
      }
      if (typeof parsed.outfitName === 'string') {
        const outfitMap: Record<string, { shirtHex: number; shortsHex: number }> = {
          'Tropical Mint': { shirtHex: 0xffffff, shortsHex: 0x22495a },
          'Coral Sunset': { shirtHex: 0xff8a75, shortsHex: 0x1e2e3d },
          'Stealth Charcoal': { shirtHex: 0x4b5563, shortsHex: 0x181c24 },
          'Vice Cobalt': { shirtHex: 0x5ca4ff, shortsHex: 0xe6d4b3 },
          'Gold Coast': { shirtHex: 0xffe07d, shortsHex: 0x264b5c },
        };
        const match = outfitMap[parsed.outfitName];
        if (match) {
          this.outfitName = parsed.outfitName;
          this.playerRig.shirtMat.color.setHex(match.shirtHex);
          this.playerRig.shortsMat.color.setHex(match.shortsHex);
        }
      }
      if (parsed.vehiclePaints) {
        (['car', 'bike', 'suv', 'supercar'] as VehicleKind[]).forEach((kind) => {
          const vp = parsed.vehiclePaints?.[kind];
          if (vp && typeof vp.hex === 'number' && typeof vp.name === 'string') {
            this.vehicles[kind].paintName = vp.name;
            this.vehicles[kind].rig.paintMat.color.setHex(vp.hex);
          }
        });
      }
      if (parsed.settings) {
        if (parsed.settings.cameraPreset) this.setCameraPreset(parsed.settings.cameraPreset, false);
        if (parsed.settings.lightingMood) this.settings.lightingMood = parsed.settings.lightingMood;
        if (typeof parsed.settings.handheldCamFx === 'boolean') {
          this.settings.handheldCamFx = parsed.settings.handheldCamFx;
        }
        if (typeof parsed.settings.muted === 'boolean') {
          this.settings.muted = parsed.settings.muted;
        }
      }
    } catch {
      // Ignore unavailable or malformed localStorage in restricted contexts
    }
  }

  private saveOfflineState(): void {
    try {
      const vehiclePaints: Record<string, { name: string; hex: number }> = {};
      (['car', 'bike', 'suv', 'supercar'] as VehicleKind[]).forEach((kind) => {
        vehiclePaints[kind] = {
          name: this.vehicles[kind].paintName,
          hex: this.vehicles[kind].rig.paintMat.color.getHex(),
        };
      });
      window.localStorage.setItem(
        'vice_shore_offline_save_v1',
        JSON.stringify({
          cash: this.cash,
          collectedIds: this.collectibles.filter((c) => c.collected).map((c) => c.id),
          outfitName: this.outfitName,
          passiveMode: this.passiveMode,
          vehiclePaints,
          settings: this.settings,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private surfaceHeightAt = (x: number, z: number): number => {
    // Wooden Ocean Fishing Pier deck at z = -120, x in [-1.5, 37]
    if (x >= -1.5 && x <= 37 && Math.abs(z - -120) <= 2.75) {
      return 1.99;
    }
    // Bayshore Stunt Ramp at x in [-169.6, -162.4], z in [-173.2, -162.8]
    if (x >= -169.6 && x <= -162.4 && z >= -173.2 && z <= -162.8) {
      const t = (z - -173.2) / 10.4;
      return 2.05 + t * 1.85;
    }
    return worldHeightAt(x, z);
  };

  public startWalk(): void {
    this.audio.init();
    this.phase = 'playing';
    this.showToast('Explore Vice Shore · Press F near any vehicle or P to open your Phone');
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'playing') {
      this.audio.init();
    } else {
      this.audio.updateEngineSound(false, 'car', 0);
    }
    this.heldKeys.clear();
  }

  public setTouchInput(fwd: number, steer: number, boost: boolean): void {
    this.touchFwd = THREE.MathUtils.clamp(fwd, -1, 1);
    this.touchSteer = THREE.MathUtils.clamp(steer, -1, 1);
    this.touchBoost = boost;
  }

  public restartWalk(): void {
    if (this.activeInterior) {
      this.exitBuildingAction(true);
    }
    this.buildingTransitionState = 'none';
    this.buildingTransitionTarget = null;
    this.exitVehicle(true);
    this.vehicleTransitionState = 'none';
    this.transitionTarget = null;
    this.activeNpcCarId = null;
    this.playerPos.set(-2.5, this.surfaceHeightAt(-2.5, 12), 12);
    this.playerYaw = Math.PI;
    this.playerSpeed = 0;

    for (let i = 0; i < this.vehicleList.length; i++) {
      const v = this.vehicleList[i];
      v.pos.set(v.spawnPos.x, this.surfaceHeightAt(v.spawnPos.x, v.spawnPos.z), v.spawnPos.z);
      v.yaw = v.spawnYaw;
      v.speed = 0;
      v.steer = 0;
      v.lean = 0;
    }

    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      tc.x = tc.spawnX;
      tc.z = tc.spawnZ;
      tc.dir = tc.spawnDir;
      tc.yaw = tc.spawnYaw;
      tc.steer = 0;
      tc.lean = 0;
      tc.isParked = tc.initialParked;
      tc.occupiedByNpc = tc.initialOccupiedByNpc;
      tc.occupiedByPlayer = false;
      tc.mode = tc.initialParked ? 'ai_parked' : 'ai_moving';
      tc.currentSpeed = tc.isParked ? 0 : tc.baseSpeed;
      tc.rig.driverGroup.visible = tc.occupiedByNpc;
      tc.rig.paintMat.color.setHex(tc.initialColor);
    }

    this.distanceMeters = 0;
    this.treasuresFound = 0;
    this.cash = 500;
    this.wantedStars = 0;
    this.heatCooldown = 0;
    this.bustTimer = 0;
    this.activeJob = null;
    this.waypoint = null;
    this.collectibles.forEach((c) => {
      c.collected = false;
      c.mesh.visible = true;
    });
    this.phase = 'playing';
    this.audio.init();
    this.saveOfflineState();
    this.showToast('Fresh open-world coastal patrol');
    this.emitHud();
  }

  public summonVehicle(kind: VehicleKind): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.vehicleTransitionState !== 'none') return;
    if (this.controlMode !== 'foot') {
      this.exitVehicle(true);
    }
    this.enterVehicle(kind, true);
  }

  private getActiveNpcCar(): TrafficVehicleState | null {
    if (this.activeNpcCarId === null) return null;
    return this.trafficCars.find((c) => c.id === this.activeNpcCarId) ?? null;
  }

  private findNearbyCarPrompt(): NearbyCarPrompt | null {
    if (this.controlMode !== 'foot' || this.vehicleTransitionState !== 'none') {
      return null;
    }

    let best: NearbyCarPrompt | null = null;
    let bestDist = 5.6;

    // Check player's 4 coastal vehicles
    for (let i = 0; i < this.vehicleList.length; i++) {
      const v = this.vehicleList[i];
      const d = Math.hypot(this.playerPos.x - v.pos.x, this.playerPos.z - v.pos.z);
      if (d < 5.2 && d < bestDist) {
        bestDist = d;
        best = {
          targetType: 'player_vehicle',
          id: v.kind,
          label: v.label,
          isParked: true,
          occupiedByNpc: false,
          isBike: v.kind === 'bike',
          available: true,
          distance: Math.round(d * 10) / 10,
        };
      }
    }

    // Check moving & parked NPC sedans
    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      const d = Math.hypot(this.playerPos.x - tc.x, this.playerPos.z - tc.z);
      if (d < bestDist) {
        bestDist = d;
        const canEnter =
          !tc.occupiedByPlayer &&
          (tc.mode === 'ai_moving' || tc.mode === 'ai_parked' || tc.mode === 'abandoned');
        best = {
          targetType: 'npc_car',
          id: tc.id,
          label: tc.label.replace(' (Parked)', ''),
          isParked: tc.isParked || tc.mode === 'abandoned',
          occupiedByNpc: tc.occupiedByNpc,
          isBike: false,
          available: canEnter,
          distance: Math.round(d * 10) / 10,
        };
      }
    }

    // Check active Police Cruisers (marked unavailable so player cannot hijack occupied police units)
    if (!best) {
      for (let i = 0; i < this.policeCars.length; i++) {
        const pc = this.policeCars[i];
        const d = Math.hypot(this.playerPos.x - pc.x, this.playerPos.z - pc.z);
        if (d < 4.6) {
          best = {
            targetType: 'npc_car',
            id: -100 - pc.id,
            label: 'Police Cruiser (Occupied)',
            isParked: false,
            occupiedByNpc: true,
            isBike: false,
            available: false,
            distance: Math.round(d * 10) / 10,
          };
          break;
        }
      }
    }

    return best;
  }

  private getDriverDoorSpot(x: number, z: number, yaw: number, dist: number): { x: number; z: number } {
    return {
      x: x - Math.cos(yaw) * dist,
      z: z + Math.sin(yaw) * dist,
    };
  }

  private spawnExitedNpcForCar(tc: TrafficVehicleState): void {
    tc.rig.driverGroup.visible = false;
    tc.occupiedByNpc = false;

    const doorRaw = this.getDriverDoorSpot(tc.x, tc.z, tc.yaw, 1.38);
    const doorPos = this.resolveWorldPos(doorRaw.x, doorRaw.z, 0.45, undefined, undefined, undefined, tc.id);
    const asideRaw = this.getDriverDoorSpot(tc.x, tc.z, tc.yaw, 3.1);
    let targetX = asideRaw.x;
    const targetZ = THREE.MathUtils.clamp(asideRaw.z + tc.dir * 1.4, -395, 395);

    // Guide exited driver onto the nearest sidewalk if near Ocean Drive or Sunset Blvd
    if (tc.x > -46 && tc.x < -27) {
      targetX = tc.x > -36 ? -28.1 : -44.8;
    } else if (tc.x > -152 && tc.x < -132) {
      targetX = tc.x > -142 ? -133.4 : -150.6;
    }
    const safeTarget = this.resolveWorldPos(targetX, targetZ, 0.48, undefined, undefined, undefined, tc.id);

    const exitYaw = Math.atan2(safeTarget.x - doorPos.x, safeTarget.z - doorPos.z);
    const npc = createExitedNpcPerson(
      this.textures,
      doorPos.x,
      doorPos.z,
      exitYaw,
      safeTarget.x,
      safeTarget.z,
      tc.isPolice ? 'police_officer' : tc.isAmbulance ? 'paramedic' : 'civilian',
    );
    npc.root.position.set(doorPos.x, this.surfaceHeightAt(doorPos.x, doorPos.z), doorPos.z);
    npc.root.rotation.y = exitYaw;
    this.scene.add(npc.root);
    this.npcs.push(npc);
  }

  private beginPlayerStepInToNpcCar(tc: TrafficVehicleState, hadNpcDriver: boolean): void {
    tc.mode = 'player_entering';
    this.vehicleTransitionState = 'entering';
    this.transitionTarget = { kind: 'npc_car', carId: tc.id, hadNpcDriver };
    this.transitionStage = 'step_in';
    this.transitionDuration = 0.42;
    this.transitionTimer = 0.42;
    this.transitionFromPos.copy(this.playerPos);
    this.transitionFromYaw = this.playerYaw;
    const carGroundY = this.surfaceHeightAt(tc.x, tc.z);
    const seatLocalX = -0.34;
    const seatLocalZ = -0.18;
    const seatWorldX = tc.x + Math.cos(tc.yaw) * seatLocalX + Math.sin(tc.yaw) * seatLocalZ;
    const seatWorldZ = tc.z - Math.sin(tc.yaw) * seatLocalX + Math.cos(tc.yaw) * seatLocalZ;
    this.transitionToPos.set(seatWorldX, carGroundY, seatWorldZ);
    this.transitionToYaw = tc.yaw;
    this.playerSpeed = 0;
  }

  private beginPlayerStepInToVehicle(kind: VehicleKind): void {
    const v = this.vehicles[kind];
    this.vehicleTransitionState = 'entering';
    this.transitionTarget = { kind: 'player_vehicle', vehicleKind: kind };
    this.transitionStage = 'step_in';
    this.transitionDuration = 0.36;
    this.transitionTimer = 0.36;
    this.transitionFromPos.copy(this.playerPos);
    this.transitionFromYaw = this.playerYaw;
    const carGroundY = this.surfaceHeightAt(v.pos.x, v.pos.z);
    const seatOffset = v.rig.seatAnchor.position;
    const seatWorldX = v.pos.x + Math.cos(v.yaw) * seatOffset.x + Math.sin(v.yaw) * seatOffset.z;
    const seatWorldZ = v.pos.z - Math.sin(v.yaw) * seatOffset.x + Math.cos(v.yaw) * seatOffset.z;
    this.transitionToPos.set(seatWorldX, carGroundY, seatWorldZ);
    this.transitionToYaw = v.yaw;
    this.playerSpeed = 0;
  }

  public enterCarAction(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.vehicleTransitionState !== 'none') return;
    if (this.controlMode !== 'foot') {
      this.showToast('Already driving · Press EXIT CAR to leave');
      return;
    }

    const prompt = this.findNearbyCarPrompt();
    if (!prompt) {
      this.showToast('Walk closer to a parked or moving car, or open Phone (P) -> Garage');
      return;
    }
    if (!prompt.available) {
      this.showToast(`${prompt.label} is unavailable`);
      return;
    }

    if (prompt.targetType === 'player_vehicle') {
      this.beginPlayerStepInToVehicle(prompt.id as VehicleKind);
      this.emitHud();
      return;
    }

    const tc = this.trafficCars.find((c) => c.id === prompt.id);
    if (!tc || tc.occupiedByPlayer) {
      this.showToast('Vehicle is occupied or unavailable');
      return;
    }

    if (tc.mode === 'ai_moving') {
      tc.mode = 'stopping_for_enter';
      this.vehicleTransitionState = 'stopping';
      this.transitionStage = 'brake';
      this.transitionTarget = { kind: 'npc_car', carId: tc.id, hadNpcDriver: true };
      this.transitionTimer = 1.1;
      this.transitionDuration = 1.1;
      this.showToast(`Stopping ${tc.label}...`);
      this.emitHud();
    } else if (tc.occupiedByNpc) {
      this.spawnExitedNpcForCar(tc);
      tc.mode = 'npc_exiting';
      this.vehicleTransitionState = 'npc_exiting';
      this.transitionStage = 'npc_exit';
      this.transitionTarget = { kind: 'npc_car', carId: tc.id, hadNpcDriver: true };
      this.transitionTimer = 0.62;
      this.transitionDuration = 0.62;
      this.showToast('Driver exiting vehicle...');
      this.emitHud();
    } else {
      this.beginPlayerStepInToNpcCar(tc, false);
      this.emitHud();
    }
  }

  public exitCarAction(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.controlMode === 'foot' || this.vehicleTransitionState !== 'none') return;

    this.vehicleTransitionState = 'exiting';
    this.transitionStage = 'brake';
    this.transitionDuration = 0.65;
    this.transitionTimer = 0.65;

    if (this.controlMode === 'npc_car') {
      const tc = this.getActiveNpcCar();
      if (!tc) {
        this.exitVehicle(false);
        return;
      }
      tc.mode = 'player_exiting';
      this.transitionTarget = { kind: 'npc_car', carId: tc.id, hadNpcDriver: false };
    } else {
      this.transitionTarget = { kind: 'player_vehicle', vehicleKind: this.controlMode };
    }
    this.emitHud();
  }

  public switchVehicleAction(target?: VehicleKind): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.vehicleTransitionState !== 'none') return;

    if (!target) {
      if (this.controlMode === 'foot') {
        this.enterCarAction();
      } else {
        this.exitCarAction();
      }
      return;
    }

    if (this.controlMode === target) {
      this.exitCarAction();
      return;
    }

    if (this.controlMode !== 'foot') {
      this.exitVehicle(true);
    }
    this.enterVehicle(target, true);
  }

  private findClearVehicleSpot(baseX: number, baseZ: number, kind: VehicleKind): { x: number; z: number } {
    const radius = kind === 'bike' ? 1.05 : 1.75;
    const minVehicleClear = kind === 'bike' ? 3.8 : 5.4;
    const offsets: [number, number][] = [
      [-4.4, 0],
      [4.4, 0],
      [0, -6.2],
      [0, 6.2],
      [-5.8, -5.0],
      [5.8, 5.0],
      [-7.5, 0],
      [7.5, 0],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const candidate = this.resolveWorldPos(baseX + offsets[i][0], baseZ + offsets[i][1], radius, kind, this.playerYaw);
      let clear = true;
      for (let j = 0; j < this.vehicleList.length; j++) {
        const other = this.vehicleList[j];
        if (other.kind === kind) continue;
        if (Math.hypot(candidate.x - other.pos.x, candidate.z - other.pos.z) < minVehicleClear) {
          clear = false;
          break;
        }
      }
      if (clear) {
        for (let t = 0; t < this.trafficCars.length; t++) {
          if (Math.hypot(candidate.x - this.trafficCars[t].x, candidate.z - this.trafficCars[t].z) < minVehicleClear) {
            clear = false;
            break;
          }
        }
      }
      if (clear) {
        for (let p = 0; p < this.policeCars.length; p++) {
          if (Math.hypot(candidate.x - this.policeCars[p].x, candidate.z - this.policeCars[p].z) < minVehicleClear) {
            clear = false;
            break;
          }
        }
      }
      if (clear) {
        return { x: candidate.x, z: candidate.z };
      }
    }
    const fallback = this.resolveWorldPos(baseX - 5.2, baseZ + 5.2, radius, kind, this.playerYaw);
    return { x: fallback.x, z: fallback.z };
  }

  private enterVehicle(kind: VehicleKind, summonNearby: boolean): void {
    const v = this.vehicles[kind];
    if (summonNearby) {
      const spot = this.findClearVehicleSpot(this.playerPos.x, this.playerPos.z, kind);
      v.pos.set(spot.x, this.surfaceHeightAt(spot.x, spot.z), spot.z);
      v.yaw = this.playerYaw;
      v.speed = 0;
    }

    this.activeNpcCarId = null;
    this.controlMode = kind;
    this.playerSpeed = 0;
    this.playerRig.contactShadow.visible = false;
    this.playerRig.root.parent?.remove(this.playerRig.root);
    v.rig.seatAnchor.add(this.playerRig.root);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0, 0);

    this.showToast(`Driving ${v.label} · WASD Drive · Space Horn · F Exit`);
    this.audio.playHorn();
    this.emitHud();
  }

  private enterNpcCarImmediate(tc: TrafficVehicleState, wasOccupiedByNpc: boolean): void {
    tc.occupiedByPlayer = true;
    tc.occupiedByNpc = false;
    tc.isParked = false;
    tc.mode = 'player_driving';
    tc.currentSpeed = 0;
    tc.rig.driverGroup.visible = false;

    this.activeNpcCarId = tc.id;
    this.controlMode = 'npc_car';
    this.playerSpeed = 0;
    this.playerPos.set(tc.x, this.surfaceHeightAt(tc.x, tc.z), tc.z);
    this.playerYaw = tc.yaw;

    this.playerRig.contactShadow.visible = false;
    this.playerRig.root.parent?.remove(this.playerRig.root);
    tc.rig.seatAnchor.add(this.playerRig.root);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0, 0);

    if (wasOccupiedByNpc) {
      this.addWantedHeat(1, 'NPC Vehicle Borrowed');
    }
    this.showToast(`Driving ${tc.label.replace(' (Parked)', '')} · WASD Drive · Space Horn · F Exit`);
    this.audio.playHorn();
    this.emitHud();
  }

  private exitVehicle(silent: boolean): void {
    if (this.controlMode === 'foot') return;
    this.vehicleTransitionState = 'none';
    this.transitionTarget = null;

    let exitBaseX = this.playerPos.x;
    let exitBaseZ = this.playerPos.z;
    let exitYaw = this.playerYaw;
    let exitOffset = -1.65;
    let ignoreKind: VehicleKind | undefined;
    let ignoreTrafficId: number | undefined;

    if (this.controlMode === 'npc_car') {
      const tc = this.getActiveNpcCar();
      if (tc) {
        tc.occupiedByPlayer = false;
        tc.isParked = true;
        tc.occupiedByNpc = false;
        tc.mode = 'abandoned';
        tc.currentSpeed = 0;
        exitBaseX = tc.x;
        exitBaseZ = tc.z;
        exitYaw = tc.yaw;
        ignoreTrafficId = tc.id;
      }
      this.activeNpcCarId = null;
    } else {
      const v = this.vehicles[this.controlMode];
      exitBaseX = v.pos.x;
      exitBaseZ = v.pos.z;
      exitYaw = v.yaw;
      exitOffset = v.exitOffset;
      ignoreKind = v.kind;
    }

    this.controlMode = 'foot';
    this.playerRig.contactShadow.visible = true;
    this.audio.updateEngineSound(false, 'car', 0);

    this.playerRig.root.parent?.remove(this.playerRig.root);
    this.scene.add(this.playerRig.root);
    const resolved = this.resolveWorldPos(
      exitBaseX + Math.cos(exitYaw) * exitOffset,
      exitBaseZ - Math.sin(exitYaw) * exitOffset,
      0.55,
      ignoreKind,
      undefined,
      undefined,
      ignoreTrafficId,
    );
    this.playerPos.set(resolved.x, this.surfaceHeightAt(resolved.x, resolved.z), resolved.z);
    this.playerYaw = exitYaw;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    if (!silent) {
      this.showToast('On foot along Vice Shore');
    }
    this.emitHud();
  }

  public setCameraPreset(preset: CameraPreset, persist = true): void {
    this.settings = { ...this.settings, cameraPreset: preset };
    if (preset === 'closeup') {
      this.camYawOffset = 0.24;
      this.camPitch = 0.14;
      this.camZoom = 1.0;
    } else if (preset === 'handheld') {
      this.camYawOffset = 0.36;
      this.camPitch = 0.08;
      this.camZoom = 0.85;
    } else if (preset === 'wide') {
      this.camYawOffset = 0.45;
      this.camPitch = 0.25;
      this.camZoom = 1.65;
    } else if (preset === 'hood') {
      this.camYawOffset = 0.0;
      this.camPitch = 0.03;
      this.camZoom = 1.0;
    }
    this.callbacks.onSettingsChanged({ ...this.settings });
    if (persist) this.saveOfflineState();
  }

  public setLightingMood(mood: LightingMood): void {
    this.settings = { ...this.settings, lightingMood: mood };
    this.applyLightingMood(mood);
    this.callbacks.onSettingsChanged({ ...this.settings });
    this.saveOfflineState();
  }

  public toggleHandheldFx(): void {
    const next = !this.settings.handheldCamFx;
    this.settings = { ...this.settings, handheldCamFx: next };
    if (this.postProcessing) {
      this.postProcessing.setFxEnabled(next);
    }
    this.callbacks.onSettingsChanged({ ...this.settings });
    this.saveOfflineState();
  }

  public toggleMute(): void {
    this.audio.init();
    const next = !this.settings.muted;
    this.settings = { ...this.settings, muted: next };
    this.audio.setMuted(next);
    this.callbacks.onSettingsChanged({ ...this.settings });
    this.saveOfflineState();
  }

  public toggleRadio(): void {
    this.audio.init();
    const next = !this.settings.radioEnabled;
    this.settings = { ...this.settings, radioEnabled: next };
    this.audio.setRadioEnabled(next);
    this.audio.playChime('phone');
    this.showToast(next ? 'Vice Wave FM: On' : 'Vice Wave FM: Off');
    this.callbacks.onSettingsChanged({ ...this.settings });
    this.emitHud();
  }

  public triggerHornAction(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    const activeCar = this.getActiveNpcCar();
    if (this.controlMode === 'npc_car' && activeCar?.isPolice) {
      this.audio.playPoliceSiren();
    } else if (this.controlMode === 'npc_car' && activeCar?.isAmbulance) {
      this.audio.playAmbulanceSiren();
    } else {
      this.audio.playHorn();
    }
    this.hornAlertTimer = 1.6;
  }

  public capturePhotoDataUrl(): string | null {
    try {
      this.audio.init();
      this.audio.playCameraShutter();
      if (this.postProcessing && !this.isSoftwareGl) {
        this.postProcessing.update(this.elapsed);
        this.postProcessing.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      const dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.92);
      this.showToast('Snapmatic photo saved to Phone gallery');
      return dataUrl;
    } catch {
      return null;
    }
  }

  public teleportTo(worldX: number, worldZ: number, label?: string): void {
    if (this.phase !== 'playing') return;
    if (this.activeInterior) {
      this.exitBuildingAction(true);
    }
    const radius = this.controlMode === 'foot' ? 0.55 : this.controlMode === 'bike' ? 0.95 : 1.65;
    const ignoreKind =
      this.controlMode !== 'foot' && this.controlMode !== 'npc_car' ? this.controlMode : undefined;
    const ignoreTrafficId = this.controlMode === 'npc_car' && this.activeNpcCarId !== null ? this.activeNpcCarId : undefined;
    const resolved = this.resolveWorldPos(worldX, worldZ, radius, ignoreKind, undefined, undefined, ignoreTrafficId);
    const y = this.surfaceHeightAt(resolved.x, resolved.z);

    if (this.controlMode === 'npc_car') {
      const tc = this.getActiveNpcCar();
      if (tc) {
        tc.x = resolved.x;
        tc.z = resolved.z;
        tc.currentSpeed = 0;
        tc.rig.root.position.set(tc.x, y, tc.z);
        this.playerPos.set(tc.x, y, tc.z);
      }
    } else if (this.controlMode !== 'foot') {
      const v = this.vehicles[this.controlMode];
      v.pos.set(resolved.x, y, resolved.z);
      v.speed = 0;
      this.playerPos.copy(v.pos);
    } else {
      this.playerPos.set(resolved.x, y, resolved.z);
      this.playerSpeed = 0;
    }
    this.syncActorHeights();
    this.showToast(label ? `Fast traveled to ${label}` : 'Fast traveled via GPS Map');
    this.emitHud();
  }

  public setWaypoint(worldX: number, worldZ: number, label: string): void {
    const cx = THREE.MathUtils.clamp(worldX, WORLD_MIN + 200, WORLD_MAX - 200);
    const cz = THREE.MathUtils.clamp(worldZ, WORLD_MIN + 200, WORLD_MAX - 200);
    this.waypoint = { x: cx, z: cz, label };
    this.gpsRoute = computeGpsRoute(this.playerPos.x, this.playerPos.z, cx, cz, label);
    this.updateGpsInstruction();
    this.audio.playChime('phone');
    this.showToast(`GPS Route set: ${label}`);
    this.emitHud();
  }

  public clearWaypoint(): void {
    this.waypoint = null;
    this.gpsRoute = [];
    this.gpsNextInstruction = null;
    this.emitHud();
  }

  public startCoastalJob(
    title: string,
    targetX: number,
    targetZ: number,
    reward: number,
    timeLimitSec: number,
    isPoliceMission = false,
  ): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    this.audio.playChime('phone');
    this.activeJob = {
      title,
      targetX,
      targetZ,
      reward,
      timeLeft: timeLimitSec,
      isPoliceMission,
    };
    this.waypoint = { x: targetX, z: targetZ, label: title };
    this.gpsRoute = computeGpsRoute(this.playerPos.x, this.playerPos.z, targetX, targetZ, title);
    this.updateGpsInstruction();
    this.missionBeaconGroup.position.set(targetX, this.surfaceHeightAt(targetX, targetZ), targetZ);
    this.missionBeaconGroup.visible = true;
    this.showToast(isPoliceMission ? `Police Dispatch: ${title} (+$${reward})` : `Job Started: ${title} (+$${reward})`);
    this.emitHud();
  }

  public startPoliceMission(
    title: string,
    targetX: number,
    targetZ: number,
    reward: number,
    timeLimitSec: number,
  ): void {
    this.startCoastalJob(title, targetX, targetZ, reward, timeLimitSec, true);
  }

  public cancelActiveJob(): void {
    if (!this.activeJob) return;
    this.activeJob = null;
    this.waypoint = null;
    this.gpsRoute = [];
    this.gpsNextInstruction = null;
    this.missionBeaconGroup.visible = false;
    this.showToast('Active dispatch mission cancelled');
    this.emitHud();
  }

  public clearWantedLevel(payBail = true): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.wantedStars <= 0) {
      this.audio.playChime('phone');
      this.showToast('Clean Citizen Record Verified · 0 Stars');
      this.emitHud();
      return;
    }
    const bailCost = this.wantedStars * 75;
    if (payBail && this.cash >= bailCost) {
      this.cash -= bailCost;
      this.showToast(`Bail Paid (-$${bailCost}) · Wanted Stars Cleared!`);
    } else {
      this.showToast('Precinct Waiver Granted · Wanted Stars Cleared!');
    }
    this.wantedStars = 0;
    this.heatCooldown = 0;
    this.bustTimer = 0;
    this.audio.playChime('treasure');
    this.saveOfflineState();
    this.emitHud();
  }

  public triggerPracticeWanted(stars: 1 | 2 | 3): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.passiveMode) {
      this.passiveMode = false;
    }
    this.wantedStars = stars;
    this.heatCooldown = this.heatMaxCooldown;
    this.bustTimer = 0;
    this.audio.playPoliceSiren();
    this.showToast(`TEST ALERT ${'★'.repeat(stars)} · Police Pursuit Drill Active`);
    this.saveOfflineState();
    this.emitHud();
  }

  public resprayActiveVehicle(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    const cost = 100;
    if (this.cash < cost) {
      this.showToast(`Need $${cost} for Coastal Respray`);
      return;
    }
    const palette: Array<{ name: string; hex: number }> = [
      { name: 'Miami Sunset', hex: 0xff614a },
      { name: 'Emerald Mint', hex: 0x1fba9c },
      { name: 'Midnight Violet', hex: 0x6942c2 },
      { name: 'Pearl Silver', hex: 0xcbd5e1 },
      { name: 'Cobalt Blue', hex: 0x1d4ea6 },
      { name: 'Sunlit Gold', hex: 0xe6ac2e },
    ];

    let labelResprayed = '';
    let colorName = '';

    if (this.controlMode === 'npc_car') {
      const tc = this.getActiveNpcCar();
      if (!tc) return;
      const nextIdx = (palette.findIndex((p) => p.name === tc.paintName) + 1) % palette.length;
      const chosen = palette[nextIdx];
      tc.rig.paintMat.color.setHex(chosen.hex);
      tc.paintName = chosen.name;
      labelResprayed = tc.label.replace(' (Parked)', '');
      colorName = chosen.name;
    } else {
      const targetKind: VehicleKind = this.controlMode !== 'foot' ? this.controlMode : 'supercar';
      const v = this.vehicles[targetKind];
      const nextIdx = (palette.findIndex((p) => p.name === v.paintName) + 1) % palette.length;
      const chosen = palette[nextIdx];
      v.rig.paintMat.color.setHex(chosen.hex);
      v.paintName = chosen.name;
      labelResprayed = v.label;
      colorName = chosen.name;
    }

    this.cash -= cost;
    this.wantedStars = 0;
    this.heatCooldown = 0;
    this.bustTimer = 0;
    this.audio.playChime('treasure');
    this.showToast(`Resprayed ${labelResprayed} (${colorName}) · BOLO Heat Cleared!`);
    this.saveOfflineState();
    this.emitHud();
  }

  public buyCoastalSnack(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    const cost = 25;
    if (this.cash < cost) {
      this.showToast(`Need $${cost} for Vice Beach Snack`);
      return;
    }
    this.cash -= cost;
    this.snackBoostTimer = 14;
    this.audio.playChime('treasure');
    this.showToast('Vice Taco & Espresso! 14s Stamina & Turbo Boost');
    this.saveOfflineState();
    this.emitHud();
  }

  public changeOutfit(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    const outfits: Array<{ name: string; shirtHex: number; shortsHex: number }> = [
      { name: 'Tropical Mint', shirtHex: 0xffffff, shortsHex: 0x22495a },
      { name: 'Coral Sunset', shirtHex: 0xff8a75, shortsHex: 0x1e2e3d },
      { name: 'Stealth Charcoal', shirtHex: 0x4b5563, shortsHex: 0x181c24 },
      { name: 'Vice Cobalt', shirtHex: 0x5ca4ff, shortsHex: 0xe6d4b3 },
      { name: 'Gold Coast', shirtHex: 0xffe07d, shortsHex: 0x264b5c },
    ];
    const nextIdx = (outfits.findIndex((o) => o.name === this.outfitName) + 1) % outfits.length;
    const chosen = outfits[nextIdx];
    this.outfitName = chosen.name;
    this.playerRig.shirtMat.color.setHex(chosen.shirtHex);
    this.playerRig.shortsMat.color.setHex(chosen.shortsHex);
    if (this.wantedStars > 0 && this.controlMode === 'foot') {
      this.wantedStars = 0;
      this.heatCooldown = 0;
      this.bustTimer = 0;
      this.showToast(`Changed to ${chosen.name} · Clothing BOLO Cleared!`);
    } else {
      this.showToast(`Outfit: ${chosen.name}`);
    }
    this.audio.playChime('phone');
    this.saveOfflineState();
    this.emitHud();
  }

  public togglePassiveMode(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    this.passiveMode = !this.passiveMode;
    if (this.passiveMode && this.wantedStars > 0) {
      this.wantedStars = 0;
      this.heatCooldown = 0;
      this.bustTimer = 0;
    }
    this.audio.playChime('phone');
    this.showToast(
      this.passiveMode
        ? 'Passive Mode ON · Police Heat Disabled'
        : 'Passive Mode OFF · Normal World Heat',
    );
    this.saveOfflineState();
    this.emitHud();
  }

  private applyLightingMood(mood: LightingMood): void {
    const cfg = LIGHTING_PRESETS[mood];
    this.skyDome.setPalette(cfg.zenith, cfg.horizon, cfg.sunDir, cfg.sunColor);
    this.fog.color.copy(cfg.fog);
    this.fog.density = cfg.fogDensity;
    this.sunLight.color.copy(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.copy(cfg.hemiSky);
    this.hemiLight.groundColor.copy(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private spawnBurst(x: number, y: number, z: number, count: number, isWater: boolean): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIdx];
      this.particleIdx = (this.particleIdx + 1) % this.particles.length;
      p.active = true;
      p.age = 0;
      p.life = isWater ? 0.45 + Math.random() * 0.25 : 0.35 + Math.random() * 0.25;
      p.pos.set(x + (Math.random() - 0.5) * 0.25, y + 0.05, z + (Math.random() - 0.5) * 0.25);
      p.vel.set((Math.random() - 0.5) * 2.2, 1.3 + Math.random() * 1.9, (Math.random() - 0.5) * 2.2);
      p.size = isWater ? 0.65 + Math.random() * 0.55 : 0.5 + Math.random() * 0.45;
      p.isWater = isWater;
    }
  }

  private syncActorHeights(): void {
    this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.controlMode === 'foot') {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    for (let i = 0; i < this.vehicleList.length; i++) {
      const v = this.vehicleList[i];
      v.pos.y = this.surfaceHeightAt(v.pos.x, v.pos.z);
      v.rig.root.position.copy(v.pos);
      v.rig.root.rotation.y = v.yaw;
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      n.root.position.set(n.x, this.surfaceHeightAt(n.x, n.z), n.z);
      n.root.rotation.y = n.yaw;
    }

    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      tc.rig.root.position.set(tc.x, this.surfaceHeightAt(tc.x, tc.z), tc.z);
      tc.rig.root.rotation.y = tc.yaw;
    }

    for (let i = 0; i < this.policeCars.length; i++) {
      const pc = this.policeCars[i];
      pc.rig.root.position.set(pc.x, this.surfaceHeightAt(pc.x, pc.z), pc.z);
      pc.rig.root.rotation.y = pc.yaw;
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    if (this.postProcessing) {
      this.postProcessing.resize(width, height, pixelRatio);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    this.heldKeys.add(code);

    if (e.repeat) return;

    if (code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.callbacks.onPauseToggle();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Tab' || code === 'KeyG') {
      e.preventDefault();
      this.audio.init();
      this.audio.playChime('phone');
      this.callbacks.onMapToggle();
    } else if (code === 'KeyP') {
      this.audio.init();
      this.audio.playChime('phone');
      this.callbacks.onPhoneToggle();
    } else if (code === 'KeyR') {
      this.toggleRadio();
    } else if (code === 'Space') {
      e.preventDefault();
      if (this.controlMode !== 'foot') {
        this.triggerHornAction();
      }
    } else if (code === 'KeyF') {
      this.handlePrimaryInteractKey('F');
    } else if (code === 'KeyE') {
      this.handlePrimaryInteractKey('E');
    } else if (code === 'KeyC') {
      const order: CameraPreset[] = ['closeup', 'handheld', 'wide', 'hood'];
      const next = order[(order.indexOf(this.settings.cameraPreset) + 1) % order.length];
      this.setCameraPreset(next);
    } else if (code === 'KeyV') {
      this.toggleHandheldFx();
    } else if (code === 'KeyM') {
      this.toggleMute();
    }
  }

  private handlePrimaryInteractKey(key: 'F' | 'E'): void {
    if (this.activeInterior) {
      const doorPrompt = this.findNearbyDoorPrompt();
      const obj = this.findNearbyInteriorObject();
      if (key === 'E') {
        if (obj) {
          this.interactInteriorObjectAction();
        } else if (doorPrompt) {
          this.exitBuildingAction();
        }
      } else {
        if (doorPrompt) {
          this.exitBuildingAction();
        } else if (obj) {
          this.interactInteriorObjectAction();
        } else {
          this.exitBuildingAction();
        }
      }
      return;
    }

    const carPrompt = this.findNearbyCarPrompt();
    const doorPrompt = this.findNearbyDoorPrompt();
    if (this.controlMode === 'foot' && doorPrompt && !doorPrompt.blockedReason) {
      if (!carPrompt || doorPrompt.distance <= carPrompt.distance || key === 'E') {
        this.enterBuildingAction();
        return;
      }
    }
    this.switchVehicleAction();
  }

  private findNearbyDoorPrompt(): NearbyDoorPrompt | null {
    if (this.buildingTransitionState !== 'none' || this.vehicleTransitionState !== 'none') {
      return null;
    }

    if (this.activeInterior) {
      const d = Math.hypot(
        this.playerPos.x - this.activeInterior.exitDoorWorldPos.x,
        this.playerPos.z - this.activeInterior.exitDoorWorldPos.z,
      );
      if (d < 3.6) {
        return {
          buildingId: this.activeInterior.buildingId,
          name: this.activeInterior.name,
          kind: this.activeInterior.kind,
          action: 'exit',
          blockedReason: null,
          distance: Math.round(d * 10) / 10,
        };
      }
      return null;
    }

    this.worldStreamer.fillActiveBuildingDoors(this.streamedDoorsScratch);
    let best: BuildingDoorTrigger | null = null;
    let bestDist = 4.0;

    const scanList = (list: BuildingDoorTrigger[]) => {
      for (let i = 0; i < list.length; i++) {
        const door = list[i];
        const d = Math.hypot(this.playerPos.x - door.doorX, this.playerPos.z - door.doorZ);
        if (d < bestDist) {
          bestDist = d;
          best = door;
        }
      }
    };
    scanList(this.coreBuildingsHandle.doors);
    scanList(this.streamedDoorsScratch);

    if (!best) return null;
    const found: BuildingDoorTrigger = best;
    return {
      buildingId: found.id,
      name: found.name,
      kind: found.kind,
      action: 'enter',
      blockedReason: this.controlMode !== 'foot' ? 'Exit vehicle first to enter' : null,
      distance: Math.round(bestDist * 10) / 10,
    };
  }

  private findNearbyInteriorObject(): InteriorInteractiveObject | null {
    if (!this.activeInterior || this.buildingTransitionState !== 'none') return null;
    let best: InteriorInteractiveObject | null = null;
    let bestDist = Infinity;
    const objs = this.activeInterior.interactiveObjects;
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i];
      const d = Math.hypot(this.playerPos.x - o.worldX, this.playerPos.z - o.worldZ);
      if (d <= o.radius && d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  private getCurrentInteriorZoneLabel(): string {
    if (!this.activeInterior) return '';
    const zones = this.activeInterior.zones;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (
        this.playerPos.x >= z.minX &&
        this.playerPos.x <= z.maxX &&
        this.playerPos.z >= z.minZ &&
        this.playerPos.z <= z.maxZ
      ) {
        return z.label;
      }
    }
    return zones[0]?.label ?? 'Interior';
  }

  public enterBuildingAction(): void {
    if (this.phase !== 'playing') return;
    this.audio.init();
    if (this.buildingTransitionState !== 'none' || this.vehicleTransitionState !== 'none') return;
    if (this.activeInterior) {
      this.exitBuildingAction();
      return;
    }
    if (this.controlMode !== 'foot') {
      this.showToast('Exit vehicle first to enter buildings');
      return;
    }

    this.worldStreamer.fillActiveBuildingDoors(this.streamedDoorsScratch);
    let targetDoor: BuildingDoorTrigger | null = null;
    let bestDist = 4.2;
    const scanList = (list: BuildingDoorTrigger[]) => {
      for (let i = 0; i < list.length; i++) {
        const door = list[i];
        const d = Math.hypot(this.playerPos.x - door.doorX, this.playerPos.z - door.doorZ);
        if (d < bestDist) {
          bestDist = d;
          targetDoor = door;
        }
      }
    };
    scanList(this.coreBuildingsHandle.doors);
    scanList(this.streamedDoorsScratch);

    if (!targetDoor) {
      this.showToast('Walk closer to a building entrance door');
      return;
    }

    const chosen: BuildingDoorTrigger = targetDoor;
    chosen.doorRig.targetOpen = 1;
    this.buildingTransitionTarget = chosen;
    this.buildingTransitionState = 'entering';
    this.buildingTransitionTimer = 0.34;
    this.audio.playChime('phone');
    this.emitHud();
  }

  public exitBuildingAction(immediate = false): void {
    if (!this.activeInterior) return;
    if (!immediate) {
      if (this.phase !== 'playing' || this.buildingTransitionState !== 'none') return;
      this.audio.init();
      this.activeInterior.exitDoor.targetOpen = 1;
      this.buildingTransitionState = 'exiting';
      this.buildingTransitionTimer = 0.3;
      this.audio.playChime('phone');
      this.emitHud();
      return;
    }

    this.scene.remove(this.activeInterior.group);
    this.activeInterior.dispose();
    this.activeInterior = null;
    this.buildingTransitionState = 'none';
    this.fog.density = LIGHTING_PRESETS[this.settings.lightingMood].fogDensity;

    if (this.savedExteriorReturn) {
      const ret = this.savedExteriorReturn;
      const y = this.surfaceHeightAt(ret.x, ret.z);
      this.playerPos.set(ret.x, y, ret.z);
      this.playerYaw = ret.yaw;
      this.playerSpeed = 0;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.currentCamPos.set(
        ret.x - Math.sin(ret.yaw + 0.24) * 3.9,
        y + 2.0,
        ret.z - Math.cos(ret.yaw + 0.24) * 3.9,
      );
      this.currentCamLook.set(ret.x, y + 1.15, ret.z);
    }

    if (this.buildingTransitionTarget) {
      this.buildingTransitionTarget.doorRig.openAmount = 1;
      this.buildingTransitionTarget.doorRig.targetOpen = 0;
      this.buildingTransitionTarget = null;
    }
    this.savedExteriorReturn = null;
    this.emitHud();
  }

  private completeEnterBuilding(door: BuildingDoorTrigger): void {
    if (this.activeInterior) {
      this.scene.remove(this.activeInterior.group);
      this.activeInterior.dispose();
      this.activeInterior = null;
    }

    const outX = door.doorX + Math.sin(door.faceYaw) * 2.25;
    const outZ = door.doorZ + Math.cos(door.faceYaw) * 2.25;
    this.savedExteriorReturn = {
      buildingId: door.id,
      name: door.name,
      kind: door.kind,
      x: outX,
      z: outZ,
      yaw: door.faceYaw,
    };

    const interior = buildBuildingInterior(door.id, door.kind, door.name, this.textures);
    this.activeInterior = interior;
    this.scene.add(interior.group);
    this.fog.density = 0.00012;

    this.playerPos.set(interior.spawnPos.x, interior.spawnPos.y, interior.spawnPos.z);
    this.playerYaw = interior.spawnPos.yaw;
    this.playerSpeed = 0;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.camYawOffset = 0.1;
    this.camPitch = 0.12;
    this.currentCamPos.set(interior.spawnPos.x, interior.spawnPos.y + 1.75, interior.spawnPos.z + 2.15);
    this.currentCamLook.set(interior.spawnPos.x, interior.spawnPos.y + 1.15, interior.spawnPos.z - 2.4);

    this.buildingTransitionState = 'none';
    this.showToast(`Entered ${door.name}`);
    this.emitHud();
  }

  public interactInteriorObjectAction(): void {
    if (this.phase !== 'playing' || !this.activeInterior) return;
    this.audio.init();
    const obj = this.findNearbyInteriorObject();
    if (!obj) {
      this.showToast('Walk up to an interior counter, bed, or terminal to interact');
      return;
    }
    const elapsedSince = this.elapsed - obj.lastUsedTime;
    if (elapsedSince < obj.cooldownSec) {
      const waitSec = Math.ceil(obj.cooldownSec - elapsedSince);
      this.showToast(`${obj.label} ready in ${waitSec}s`);
      return;
    }
    obj.lastUsedTime = this.elapsed;

    switch (obj.actionType) {
      case 'heal_rest':
        this.snackBoostTimer = 14;
        this.audio.playChime('treasure');
        this.showToast(`${obj.label}: Full Stamina Restored (14s Sprint Boost)`);
        break;
      case 'snack_boost':
        if (obj.actionLabel.includes('$25')) {
          this.buyCoastalSnack();
        } else {
          this.snackBoostTimer = 14;
          this.audio.playChime('treasure');
          this.showToast(`${obj.label}: Complimentary 14s Stamina Boost`);
        }
        break;
      case 'cash_bonus': {
        const match = obj.rewardHint.match(/\$(\d+)/);
        const amt = match ? parseInt(match[1], 10) : 75;
        this.cash += amt;
        this.audio.playChime('treasure');
        this.saveOfflineState();
        this.showToast(`${obj.label}: +$${amt}`);
        break;
      }
      case 'bank_vault':
        this.cash += 250;
        this.audio.playChime('treasure');
        this.saveOfflineState();
        if (!this.passiveMode) {
          this.addWantedHeat(1, 'Bank Vault Inspection Alarm');
        } else {
          this.showToast('Bank Vault Audit Complete! +$250');
        }
        break;
      case 'change_outfit':
        this.changeOutfit();
        break;
      case 'clear_wanted':
        if (this.wantedStars > 0) {
          this.wantedStars = 0;
          this.heatCooldown = 0;
          this.bustTimer = 0;
          this.audio.playChime('treasure');
          this.showToast(`${obj.label}: Police Wanted Stars Cleared!`);
        } else {
          this.audio.playChime('phone');
          this.showToast(`${obj.label}: Clean Citizen Record Verified`);
        }
        break;
      case 'respray_vehicle':
        this.resprayActiveVehicle();
        break;
      case 'refuel_tune':
        this.fuelPct = 100;
        this.snackBoostTimer = 10;
        this.audio.playChime('treasure');
        this.showToast(`${obj.label}: Vehicles 100% Fueled & Tuned`);
        break;
      case 'lottery': {
        if (this.cash < 20) {
          this.showToast('Need $20 to play terminal');
          obj.lastUsedTime = -999;
          return;
        }
        this.cash -= 20;
        const prizes = [25, 45, 75, 120];
        const win = prizes[Math.floor(Math.random() * prizes.length)];
        this.cash += win;
        this.audio.playChime('treasure');
        this.saveOfflineState();
        this.showToast(`${obj.label}: Won $${win}!`);
        break;
      }
      case 'summon_supercar':
      case 'summon_coupe': {
        const kind: VehicleKind = obj.actionType === 'summon_supercar' ? 'supercar' : 'car';
        this.exitBuildingAction(true);
        const spot = this.findClearVehicleSpot(this.playerPos.x, this.playerPos.z, kind);
        const v = this.vehicles[kind];
        v.pos.set(spot.x, this.surfaceHeightAt(spot.x, spot.z), spot.z);
        v.yaw = this.playerYaw;
        v.speed = 0;
        this.audio.playChime('treasure');
        this.showToast(`${v.label} delivered right outside!`);
        break;
      }
      case 'travel_airport':
        this.teleportTo(20000, 0, 'Vice International Airport');
        return;
      case 'travel_megacity':
        this.teleportTo(-9850, 320, 'Grand Metro Rail Hub');
        return;
      case 'travel_village':
        this.teleportTo(-30000, -20000, 'Palmwood Village Square');
        return;
      case 'travel_sports':
        this.teleportTo(-20000, 0, 'Vice Olympic Sports Arena');
        return;
      case 'police_desk_dialogue':
        obj.lastUsedTime = -999;
        this.audio.playChime('phone');
        this.callbacks.onPoliceDialogue?.({
          stationId: 'sergeant_desk',
          officerName: 'Sgt. Mara Vance',
          officerTitle: 'Watch Desk Sergeant',
          roomLabel: 'Reception & Public Lobby',
        });
        return;
      case 'police_briefing_dialogue':
        obj.lastUsedTime = -999;
        this.audio.playChime('phone');
        this.callbacks.onPoliceDialogue?.({
          stationId: 'captain_briefing',
          officerName: 'Capt. Diego Morales',
          officerTitle: 'Precinct Watch Commander',
          roomLabel: 'Briefing & Meeting Room',
        });
        return;
      case 'police_detective_dialogue':
        obj.lastUsedTime = -999;
        this.audio.playChime('phone');
        this.callbacks.onPoliceDialogue?.({
          stationId: 'detective_office',
          officerName: 'Det. Elena Reyes',
          officerTitle: 'Senior Coastal Detective',
          roomLabel: 'Detective & Chief Offices',
        });
        return;
    }
    this.emitHud();
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private handleBlur(): void {
    this.heldKeys.clear();
    this.dragging = false;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.audio.init();
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.camYawOffset -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.05, 0.72);
  }

  private handlePointerUp(): void {
    this.dragging = false;
  }

  private handleWheel(e: WheelEvent): void {
    this.camZoom = THREE.MathUtils.clamp(this.camZoom + e.deltaY * 0.0008, 0.55, 2.4);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.phase !== 'paused') {
      this.elapsed += dt;
      this.updateEnvironment(dt);
      this.updateSimulation(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.updateShadowFollow();

      const shoreProx = 1 - THREE.MathUtils.clamp(Math.abs(this.playerPos.x - 7) / 28, 0, 1);
      this.audio.updateSurfModulation(this.elapsed, shoreProx);
    }

    if (this.postProcessing && !this.isSoftwareGl) {
      this.postProcessing.update(this.elapsed);
      this.postProcessing.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateEnvironment(dt: number): void {
    this.skyDome.mesh.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.skyDome.update(this.elapsed);
    this.oceanWater.update(this.elapsed);
    if (this.playerPos.x > 22_000) {
      this.oceanWater.mesh.position.x = 42_250;
      this.oceanWater.mesh.position.z = Math.round(this.playerPos.z / 500) * 500;
    } else {
      this.oceanWater.mesh.position.x = 0;
      this.oceanWater.mesh.position.z = 0;
    }

    const streamStats = this.worldStreamer.update(
      this.playerPos.x,
      this.playerPos.z,
      dt,
      this.elapsed,
      this.gpsRoute,
      this.waypoint,
    );
    this.loadedChunksCount = streamStats.loadedChunks;
    this.activeLodCounts = {
      lod0: streamStats.lod0,
      lod1: streamStats.lod1,
      lod2: streamStats.lod2,
    };

    for (let i = 0; i < this.envHandles.palmCrowns.length; i++) {
      const p = this.envHandles.palmCrowns[i];
      p.crown.rotation.z = Math.sin(this.elapsed * 1.15 + p.phase) * 0.045;
      p.crown.rotation.x = Math.cos(this.elapsed * 0.9 + p.phase) * 0.032;
    }

    for (let i = 0; i < this.envHandles.seagulls.length; i++) {
      const g = this.envHandles.seagulls[i];
      const ang = this.elapsed * g.speed + g.phase;
      const nx = 6 + Math.cos(ang) * g.radius;
      const nz = g.centerZ + Math.sin(ang) * g.radius;
      g.group.position.set(nx, g.alt + Math.sin(this.elapsed * 2 + g.phase) * 0.45, nz);
      g.group.rotation.y = -ang;
      g.group.rotation.z = 0.2;
    }

    for (let i = 0; i < this.collectibles.length; i++) {
      const c = this.collectibles[i];
      if (!c.collected) {
        const visual = c.mesh.children[2];
        if (visual) {
          visual.rotation.y += dt * 1.4;
          visual.position.y = 0.24 + Math.sin(this.elapsed * 2.5 + c.id) * 0.045;
        }
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastMessage = null;
      }
    }
  }

  private clampOpenWorldX(x: number, z: number): number {
    let cx = THREE.MathUtils.clamp(x, WORLD_MIN + 200, WORLD_MAX - 200);
    if (isDeepOceanBlocked(cx, z)) {
      if (cx > 10 && cx < 370) cx = 10.2;
      else if (cx >= 370 && cx < 740) cx = 726;
      else if (cx > 42_000) cx = 42_000;
    }
    return cx;
  }

  private resolvedPosScratch = { x: 0, z: 0 };

  private resolveCapsulePair(
    rx: number,
    rz: number,
    aOffsets: readonly number[],
    aSin: number,
    aCos: number,
    aRadius: number,
    bx: number,
    bz: number,
    bOffsets: readonly number[],
    bSin: number,
    bCos: number,
    bRadius: number,
  ): { x: number; z: number } {
    let nx = rx;
    let nz = rz;
    const minSep = aRadius + bRadius;
    const minSepSq = minSep * minSep;

    for (let i = 0; i < aOffsets.length; i++) {
      const ax = nx + aSin * aOffsets[i];
      const az = nz + aCos * aOffsets[i];
      for (let j = 0; j < bOffsets.length; j++) {
        const cx = bx + bSin * bOffsets[j];
        const cz = bz + bCos * bOffsets[j];
        const dx = ax - cx;
        const dz = az - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < minSepSq) {
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = minSep - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            nx += minSep * 0.5;
            nz += minSep * 0.5;
          }
        }
      }
    }
    return { x: nx, z: nz };
  }

  private resolveWorldPos(
    x: number,
    z: number,
    radius: number,
    ignoreVehicleKind?: VehicleKind,
    actorYaw?: number,
    ignorePoliceId?: number,
    ignoreTrafficId?: number,
  ): { x: number; z: number } {
    let rx = this.clampOpenWorldX(x, z);
    let rz = THREE.MathUtils.clamp(z, WORLD_MIN + 200, WORLD_MAX - 200);

    const isBike = ignoreVehicleKind === 'bike';
    const selfOffsets: readonly number[] =
      actorYaw !== undefined ? (isBike ? [-0.55, 0.55] : [-1.32, 0, 1.32]) : [0];
    const selfRadius = actorYaw !== undefined ? (isBike ? 0.58 : 1.06) : radius;
    const selfSin = actorYaw !== undefined ? Math.sin(actorYaw) : 0;
    const selfCos = actorYaw !== undefined ? Math.cos(actorYaw) : 1;

    // 1. Static buildings & landmark colliders + streamed LOD0 POI colliders
    const staticColliders = this.envHandles.colliders;
    const streamedColliders = this.worldStreamer.getActiveColliders();
    const resolveBoxList = (colliders: typeof staticColliders) => {
      for (let s = 0; s < selfOffsets.length; s++) {
        const ox = selfSin * selfOffsets[s];
        const oz = selfCos * selfOffsets[s];
        let sx = rx + ox;
        let sz = rz + oz;
        for (let i = 0; i < colliders.length; i++) {
          const b = colliders[i];
          const closestX = sx < b.minX ? b.minX : sx > b.maxX ? b.maxX : sx;
          const closestZ = sz < b.minZ ? b.minZ : sz > b.maxZ ? b.maxZ : sz;
          const dx = sx - closestX;
          const dz = sz - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < selfRadius * selfRadius) {
            if (distSq > 0.00001) {
              const dist = Math.sqrt(distSq);
              const push = selfRadius - dist;
              sx += (dx / dist) * push;
              sz += (dz / dist) * push;
            } else {
              const penLeft = Math.abs(sx - b.minX);
              const penRight = Math.abs(b.maxX - sx);
              const penTop = Math.abs(sz - b.minZ);
              const penBottom = Math.abs(b.maxZ - sz);
              const minPen = Math.min(penLeft, penRight, penTop, penBottom);
              if (minPen === penRight) sx = b.maxX + selfRadius;
              else if (minPen === penLeft) sx = b.minX - selfRadius;
              else if (minPen === penBottom) sz = b.maxZ + selfRadius;
              else sz = b.minZ - selfRadius;
            }
          }
        }
        rx = sx - ox;
        rz = sz - oz;
      }
    };
    resolveBoxList(staticColliders);
    resolveBoxList(this.coreBuildingsHandle.colliders);
    resolveBoxList(streamedColliders);

    const carOffsets: readonly number[] = [-1.32, 0, 1.32];
    const bikeOffsets: readonly number[] = [-0.55, 0.55];

    // 2. Solid 3-sphere capsule collision against other player vehicles so cars never clip or fuse
    for (let i = 0; i < this.vehicleList.length; i++) {
      const ov = this.vehicleList[i];
      if (ignoreVehicleKind && ov.kind === ignoreVehicleKind) continue;
      const otherOffsets = ov.kind === 'bike' ? bikeOffsets : carOffsets;
      const otherRadius = ov.kind === 'bike' ? 0.58 : 1.06;
      const pushed = this.resolveCapsulePair(
        rx,
        rz,
        selfOffsets,
        selfSin,
        selfCos,
        selfRadius,
        ov.pos.x,
        ov.pos.z,
        otherOffsets,
        Math.sin(ov.yaw),
        Math.cos(ov.yaw),
        otherRadius,
      );
      rx = pushed.x;
      rz = pushed.z;
    }

    // 3. Solid 3-sphere capsule collision against moving & parked NPC sedans
    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      if (ignoreTrafficId !== undefined && tc.id === ignoreTrafficId) continue;
      const pushed = this.resolveCapsulePair(
        rx,
        rz,
        selfOffsets,
        selfSin,
        selfCos,
        selfRadius,
        tc.x,
        tc.z,
        carOffsets,
        Math.sin(tc.yaw),
        Math.cos(tc.yaw),
        1.04,
      );
      rx = pushed.x;
      rz = pushed.z;
    }

    // 4. Solid 3-sphere capsule collision against patrolling/chasing Police Cruisers
    for (let i = 0; i < this.policeCars.length; i++) {
      const pc = this.policeCars[i];
      if (ignorePoliceId !== undefined && pc.id === ignorePoliceId) continue;
      const pushed = this.resolveCapsulePair(
        rx,
        rz,
        selfOffsets,
        selfSin,
        selfCos,
        selfRadius,
        pc.x,
        pc.z,
        carOffsets,
        Math.sin(pc.yaw),
        Math.cos(pc.yaw),
        1.06,
      );
      rx = pushed.x;
      rz = pushed.z;
    }

    this.resolvedPosScratch.x = this.clampOpenWorldX(rx, rz);
    this.resolvedPosScratch.z = THREE.MathUtils.clamp(rz, WORLD_MIN + 200, WORLD_MAX - 200);
    return this.resolvedPosScratch;
  }

  private addWantedHeat(starsToRaise: 1 | 2 | 3, reason: string): void {
    if (this.passiveMode) return;
    if (this.wantedStars < starsToRaise) {
      this.wantedStars = starsToRaise;
      this.showToast(`WANTED ${'★'.repeat(this.wantedStars)} · ${reason}`);
      this.audio.playChime('phone');
    }
    this.heatCooldown = this.heatMaxCooldown;
  }

  private updateGpsInstruction(): void {
    if (!this.waypoint) {
      this.gpsNextInstruction = null;
      return;
    }
    while (this.gpsRoute.length > 2) {
      const nextPt = this.gpsRoute[1];
      if (Math.hypot(nextPt.x - this.playerPos.x, nextPt.z - this.playerPos.z) < 75) {
        this.gpsRoute.shift();
      } else {
        break;
      }
    }
    if (this.gpsRoute.length > 0) {
      this.gpsRoute[0] = { x: this.playerPos.x, z: this.playerPos.z };
    }
    const targetPt = this.gpsRoute.length >= 2 ? this.gpsRoute[1] : this.waypoint;
    const dx = targetPt.x - this.playerPos.x;
    const dz = targetPt.z - this.playerPos.z;
    const dist = Math.round(Math.hypot(dx, dz));
    const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const norm = ((deg % 360) + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const dirStr = dirs[Math.round(norm / 45) % 8];
    const distLabel = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`;
    const via = this.gpsRoute.length >= 2 && this.gpsRoute[1].roadKind
      ? ` via ${this.gpsRoute[1].roadKind.replace('_', ' ')}`
      : '';
    this.gpsNextInstruction = `Head ${dirStr} · ${distLabel}${via}`;
  }

  private refreshNpcVehicleObstacles(): void {
    const total = this.vehicleList.length + this.trafficCars.length + this.policeCars.length;
    while (this.npcVehicleObstacles.length < total) {
      this.npcVehicleObstacles.push({ x: 0, z: 0, yaw: 0, halfW: 1.0, halfL: 2.2 });
    }
    this.npcVehicleObstacles.length = total;
    let idx = 0;
    for (let i = 0; i < this.vehicleList.length; i++) {
      const v = this.vehicleList[i];
      const obs = this.npcVehicleObstacles[idx++];
      obs.x = v.pos.x;
      obs.z = v.pos.z;
      obs.yaw = v.yaw;
      obs.halfW = v.kind === 'bike' ? 0.48 : 1.05;
      obs.halfL = v.kind === 'bike' ? 1.15 : 2.25;
    }
    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      const obs = this.npcVehicleObstacles[idx++];
      obs.x = tc.x;
      obs.z = tc.z;
      obs.yaw = tc.yaw;
      obs.halfW = 1.0;
      obs.halfL = 2.22;
    }
    for (let i = 0; i < this.policeCars.length; i++) {
      const pc = this.policeCars[i];
      const obs = this.npcVehicleObstacles[idx++];
      obs.x = pc.x;
      obs.z = pc.z;
      obs.yaw = pc.yaw;
      obs.halfW = 1.0;
      obs.halfL = 2.28;
    }
  }

  private updateSimulation(dt: number): void {
    if (this.hornAlertTimer > 0) this.hornAlertTimer = Math.max(0, this.hornAlertTimer - dt);
    if (this.restrictedCooldown > 0) this.restrictedCooldown = Math.max(0, this.restrictedCooldown - dt);
    if (this.stuntCooldown > 0) this.stuntCooldown = Math.max(0, this.stuntCooldown - dt);
    if (this.snackBoostTimer > 0) this.snackBoostTimer = Math.max(0, this.snackBoostTimer - dt);
    if (this.poiCooldown > 0) this.poiCooldown = Math.max(0, this.poiCooldown - dt);

    // 1. Animate reactive Core & Streamed Open-World NPC pedestrians, building doors & active interior staff
    this.updateBuildingDoors(dt);
    this.activeInterior?.update?.(dt, this.elapsed, this.playerPos.x, this.playerPos.z);
    this.refreshNpcVehicleObstacles();
    animateNpcCrowd(
      this.npcs,
      dt,
      this.elapsed,
      this.surfaceHeightAt,
      this.playerPos.x,
      this.playerPos.z,
      this.playerSpeed,
      this.hornAlertTimer > 0,
      this.npcVehicleObstacles,
    );
    this.worldStreamer.fillStreamedNpcs(this.streamedNpcsScratch);
    if (this.streamedNpcsScratch.length > 0) {
      animateNpcCrowd(
        this.streamedNpcsScratch,
        dt,
        this.elapsed,
        this.surfaceHeightAt,
        this.playerPos.x,
        this.playerPos.z,
        this.playerSpeed,
        this.hornAlertTimer > 0,
        this.npcVehicleObstacles,
      );
    }

    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];

      if (tc.mode === 'ai_moving') {
        let desiredSpd = tc.baseSpeed;
        let hardStop = false;

        const dxP = Math.abs(this.playerPos.x - tc.x);
        const dzP = (this.playerPos.z - tc.z) * tc.dir;
        if (dxP < 2.75 && dzP > 0 && dzP < 12.5) {
          desiredSpd = 0;
          if (dzP < 5.2) hardStop = true;
        }

        if (desiredSpd > 0) {
          for (let vIdx = 0; vIdx < this.vehicleList.length; vIdx++) {
            const pv = this.vehicleList[vIdx];
            if (Math.abs(pv.pos.x - tc.x) < 3.15) {
              const dzV = (pv.pos.z - tc.z) * tc.dir;
              if (dzV > -1.5 && dzV < 13.0) {
                desiredSpd = 0;
                if (dzV < 5.4) hardStop = true;
                break;
              }
            }
          }
        }

        if (desiredSpd > 0) {
          for (let j = 0; j < this.trafficCars.length; j++) {
            if (i === j) continue;
            const other = this.trafficCars[j];
            if (Math.abs(other.x - tc.x) < 2.2) {
              const dzT = (other.z - tc.z) * tc.dir;
              if (dzT > 0 && dzT < 13.0) {
                desiredSpd = 0;
                if (dzT < 5.3) hardStop = true;
                break;
              }
            }
          }
        }

        if (desiredSpd > 0) {
          for (let p = 0; p < this.policeCars.length; p++) {
            const pc = this.policeCars[p];
            if (Math.abs(pc.x - tc.x) < 2.6) {
              const dzPol = (pc.z - tc.z) * tc.dir;
              if (dzPol > -1.0 && dzPol < 12.5) {
                desiredSpd = 0;
                if (dzPol < 5.2) hardStop = true;
                break;
              }
            }
          }
        }

        if (hardStop) {
          tc.currentSpeed = 0;
        } else {
          tc.currentSpeed = THREE.MathUtils.damp(tc.currentSpeed, desiredSpd, 6.0, dt);
        }

        const step = tc.currentSpeed * tc.dir * dt;
        tc.z += step;
        if (tc.z > 415) tc.z = -415;
        if (tc.z < -415) tc.z = 415;
        tc.wheelSpin += Math.abs(step) / tc.rig.wheelRadius;
      } else if (tc.mode === 'stopping_for_enter') {
        tc.currentSpeed = THREE.MathUtils.damp(tc.currentSpeed, 0, 10.5, dt);
        if (Math.abs(tc.currentSpeed) < 0.25) tc.currentSpeed = 0;
        const step = tc.currentSpeed * tc.dir * dt;
        tc.z += step;
        tc.wheelSpin += Math.abs(step) / tc.rig.wheelRadius;
      } else if (tc.mode === 'ai_parked' || tc.mode === 'abandoned' || tc.mode === 'npc_exiting' || tc.mode === 'player_entering') {
        tc.currentSpeed = 0;
      }

      if (tc.mode !== 'player_driving' && tc.mode !== 'player_exiting') {
        tc.rig.chassis.rotation.x = THREE.MathUtils.damp(tc.rig.chassis.rotation.x, 0, 8, dt);
        tc.rig.chassis.rotation.z = THREE.MathUtils.damp(tc.rig.chassis.rotation.z, 0, 8, dt);
      }

      if (tc.isAmbulance && tc.rig.redLightMat && tc.rig.whiteLightMat) {
        const beaconsOn = tc.mode === 'ai_moving' || tc.mode === 'player_driving';
        const flash = beaconsOn && Math.sin(this.elapsed * 14 + i) > 0;
        tc.rig.redLightMat.emissiveIntensity = beaconsOn ? (flash ? 1.8 : 0.25) : 0.2;
        tc.rig.whiteLightMat.emissiveIntensity = beaconsOn ? (flash ? 0.25 : 1.6) : 0.15;
      } else if (tc.isPolice && tc.rig.redLightMat && tc.rig.blueLightMat) {
        const beaconsOn = tc.mode === 'ai_moving' || tc.mode === 'player_driving';
        const flash = beaconsOn && Math.sin(this.elapsed * 16 + i) > 0;
        tc.rig.redLightMat.emissiveIntensity = beaconsOn ? (flash ? 1.8 : 0.2) : 0.22;
        tc.rig.blueLightMat.emissiveIntensity = beaconsOn ? (flash ? 0.2 : 1.8) : 0.22;
      }

      tc.rig.root.position.set(tc.x, this.surfaceHeightAt(tc.x, tc.z), tc.z);
      tc.rig.root.rotation.y = tc.yaw;
      tc.rig.flPivot.rotation.y = tc.steer;
      tc.rig.frPivot.rotation.y = tc.steer;
      for (let w = 0; w < tc.rig.wheels.length; w++) {
        tc.rig.wheels[w].rotation.x = tc.wheelSpin;
      }
    }

    // 1b. Police Cruisers Patrol / Chase Simulation (with solid vehicle & building avoidance)
    let anyPoliceClose = false;
    let closestPoliceDist = Infinity;
    for (let i = 0; i < this.policeCars.length; i++) {
      const pc = this.policeCars[i];
      const distToPlayer = Math.hypot(this.playerPos.x - pc.x, this.playerPos.z - pc.z);
      if (distToPlayer < closestPoliceDist) closestPoliceDist = distToPlayer;

      if (this.wantedStars > 0 && this.phase === 'playing') {
        if (distToPlayer < 48) anyPoliceClose = true;
        const flash = Math.sin(this.elapsed * 16 + i) > 0;
        pc.rig.redLightMat.emissiveIntensity = flash ? 1.8 : 0.15;
        pc.rig.blueLightMat.emissiveIntensity = flash ? 0.15 : 1.8;

        const targetX = this.playerPos.x <= -28 ? this.playerPos.x : -33.8;
        const dx = targetX - pc.x;
        const dz = this.playerPos.z - pc.z;
        const d = Math.hypot(dx, dz);
        if (d > 5.4) {
          const chaseSpd = 16.5 + this.wantedStars * 2.5;
          pc.speed = THREE.MathUtils.damp(pc.speed, chaseSpd, 3.2, dt);
          const desiredYaw = Math.atan2(dx, dz);
          let dYaw = desiredYaw - pc.yaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          pc.yaw += dYaw * Math.min(1, dt * 3.8);
          const step = pc.speed * dt;
          const nextX = THREE.MathUtils.clamp(pc.x + Math.sin(pc.yaw) * step, -242, -29.5);
          const nextZ = THREE.MathUtils.clamp(pc.z + Math.cos(pc.yaw) * step, -405, 405);
          const resolved = this.resolveWorldPos(nextX, nextZ, 1.7, undefined, pc.yaw, pc.id);
          if (Math.hypot(resolved.x - nextX, resolved.z - nextZ) > 0.35) {
            pc.speed *= 0.45;
          }
          pc.x = THREE.MathUtils.clamp(resolved.x, -242, -29.5);
          pc.z = THREE.MathUtils.clamp(resolved.z, -405, 405);
          pc.wheelSpin += step / pc.rig.wheelRadius;
        } else {
          pc.speed = THREE.MathUtils.damp(pc.speed, 0, 5, dt);
        }
      } else {
        pc.rig.redLightMat.emissiveIntensity = 0.2;
        pc.rig.blueLightMat.emissiveIntensity = 0.2;

        let patrolDesired = 11.2;
        for (let t = 0; t < this.trafficCars.length; t++) {
          const tc = this.trafficCars[t];
          if (Math.abs(tc.x - pc.x) < 2.6) {
            const dzT = (tc.z - pc.z) * pc.dir;
            if (dzT > 0 && dzT < 12.0) {
              patrolDesired = 0;
              break;
            }
          }
        }
        if (patrolDesired > 0) {
          for (let vIdx = 0; vIdx < this.vehicleList.length; vIdx++) {
            const pv = this.vehicleList[vIdx];
            if (Math.abs(pv.pos.x - pc.x) < 3.15) {
              const dzV = (pv.pos.z - pc.z) * pc.dir;
              if (dzV > -1.0 && dzV < 12.5) {
                patrolDesired = 0;
                break;
              }
            }
          }
        }

        pc.speed = THREE.MathUtils.damp(pc.speed, patrolDesired, 4.5, dt);
        pc.x = THREE.MathUtils.damp(pc.x, pc.patrolX, 2.5, dt);
        const targetYaw = pc.dir > 0 ? 0 : Math.PI;
        let dYaw = targetYaw - pc.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        pc.yaw += dYaw * Math.min(1, dt * 4);
        const step = pc.speed * pc.dir * dt;
        pc.z += step;
        if (pc.z > 415) pc.z = -415;
        if (pc.z < -415) pc.z = 415;
        pc.wheelSpin += Math.abs(step) / pc.rig.wheelRadius;
      }

      pc.rig.root.position.set(pc.x, this.surfaceHeightAt(pc.x, pc.z), pc.z);
      pc.rig.root.rotation.y = pc.yaw;
      for (let w = 0; w < pc.rig.wheels.length; w++) {
        pc.rig.wheels[w].rotation.x = pc.wheelSpin;
      }
    }

    // 2. Player / Vehicle Simulation
    if (this.phase === 'title') {
      const titleZ = this.playerPos.z - 2.1 * dt;
      this.playerPos.z = titleZ < -90 ? 70 : titleZ;
      this.playerPos.x = -2.2 + Math.sin(this.elapsed * 0.35) * 1.4;
      this.playerYaw = Math.PI + Math.cos(this.elapsed * 0.35) * 0.14;
      this.playerSpeed = 2.1;
      this.walkPhase += dt * 6.4;
      this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      animatePlayerRig(this.playerRig, this.playerSpeed / 2.6, this.walkPhase, this.elapsed, 'foot');
    } else if (this.phase === 'playing') {
      const keyFwd =
        (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
        (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
      const keySteer =
        (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
        (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
      const keyBoost = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

      const fwd = THREE.MathUtils.clamp(keyFwd + this.touchFwd, -1, 1);
      const steerInput = THREE.MathUtils.clamp(keySteer + this.touchSteer, -1, 1);
      const isBoost = keyBoost || this.touchBoost;

      if (this.buildingTransitionState !== 'none') {
        this.updateBuildingTransitions(dt);
      } else if (this.vehicleTransitionState !== 'none') {
        this.updateVehicleTransitions(dt);
      } else if (this.activeInterior !== null) {
        // Walking inside a building interior (floor at INTERIOR_STAGE_ORIGIN.y)
        this.audio.updateEngineSound(false, 'car', 0);

        const strafe = -steerInput;
        let moveX = 0;
        let moveZ = 0;
        let targetSpeed = 0;

        if (fwd !== 0 || strafe !== 0) {
          _v1.subVectors(this.currentCamLook, this.currentCamPos);
          _v1.y = 0;
          if (_v1.lengthSq() < 0.001) _v1.set(0, 0, -1);
          _v1.normalize();
          _v2.set(-_v1.z, 0, _v1.x);

          moveX = _v1.x * fwd + _v2.x * strafe;
          moveZ = _v1.z * fwd + _v2.z * strafe;
          const len = Math.hypot(moveX, moveZ);
          if (len > 0.001) {
            moveX /= len;
            moveZ /= len;
            targetSpeed = isBoost ? 4.8 : 2.5;

            const desiredYaw = Math.atan2(moveX, moveZ);
            let diff = desiredYaw - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.playerYaw += diff * Math.min(1, dt * 10);
            this.camYawOffset -= diff * Math.min(1, dt * 6);
          }
        }

        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 9, dt);
        if (this.playerSpeed > 0.08) {
          const step = this.playerSpeed * dt;
          const resolved = this.resolveInteriorPos(
            this.playerPos.x + moveX * step,
            this.playerPos.z + moveZ * step,
            0.48,
          );
          this.distanceMeters += Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
          this.walkPhase += dt * (this.playerSpeed * 2.85);
          this.audio.playFootstep(false, this.playerSpeed > 3.6);
        }

        this.playerPos.y = INTERIOR_STAGE_ORIGIN.y;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
        animatePlayerRig(this.playerRig, this.playerSpeed / 2.5, this.walkPhase, this.elapsed, 'foot');
      } else if (this.controlMode === 'npc_car') {
        const tc = this.getActiveNpcCar();
        if (!tc) {
          this.exitVehicle(true);
        } else {
          const snackMult = this.snackBoostTimer > 0 ? 1.12 : 1.0;
          const maxSpd = (isBoost ? tc.boostSpeed : tc.maxSpeed) * snackMult;
          const targetSpd = fwd > 0 ? maxSpd * fwd : fwd < 0 ? tc.reverseSpeed * Math.abs(fwd) : 0;
          tc.currentSpeed = THREE.MathUtils.damp(tc.currentSpeed, targetSpd, fwd !== 0 ? 1.85 : 2.1, dt);

          const highSpeedDamp = 1 - THREE.MathUtils.clamp((Math.abs(tc.currentSpeed) - 22) / 80, 0, 0.54);
          const maxSteer = 0.46 * highSpeedDamp;
          tc.steer = THREE.MathUtils.damp(tc.steer, steerInput * maxSteer, 8.5, dt);
          const speedSign = tc.currentSpeed >= 0 ? 1 : -1;
          const turnRate = tc.steer * Math.min(1, Math.abs(tc.currentSpeed) / 3.0) * tc.turnRate * speedSign;
          tc.yaw += turnRate * dt;

          const totalStep = tc.currentSpeed * dt;
          const subSteps = Math.max(1, Math.ceil(Math.abs(totalStep) / 1.15));
          const subStep = totalStep / subSteps;
          let curX = tc.x;
          let curZ = tc.z;
          let blocked = false;
          for (let s = 0; s < subSteps; s++) {
            const nextX = curX + Math.sin(tc.yaw) * subStep;
            const nextZ = curZ + Math.cos(tc.yaw) * subStep;
            const resolved = this.resolveWorldPos(nextX, nextZ, 1.65, undefined, tc.yaw, undefined, tc.id);
            if (Math.hypot(resolved.x - nextX, resolved.z - nextZ) > 0.2) {
              blocked = true;
            }
            curX = resolved.x;
            curZ = resolved.z;
          }

          const moved = Math.hypot(curX - tc.x, curZ - tc.z);
          this.distanceMeters += moved;
          if (blocked && Math.abs(tc.currentSpeed) > 8.5) {
            for (let ti = 0; ti < this.trafficCars.length; ti++) {
              if (this.trafficCars[ti].id === tc.id) continue;
              if (Math.hypot(curX - this.trafficCars[ti].x, curZ - this.trafficCars[ti].z) < 5.4) {
                this.addWantedHeat(1, 'Traffic Collision');
                break;
              }
            }
            for (let pi = 0; pi < this.policeCars.length; pi++) {
              if (Math.hypot(curX - this.policeCars[pi].x, curZ - this.policeCars[pi].z) < 5.6) {
                this.addWantedHeat(2, 'Police Cruiser Rammed');
                break;
              }
            }
            tc.currentSpeed *= 0.35;
          }
          tc.x = curX;
          tc.z = curZ;
          tc.wheelSpin += totalStep / tc.rig.wheelRadius;
          tc.rig.chassis.rotation.x = THREE.MathUtils.damp(tc.rig.chassis.rotation.x, -fwd * 0.032, 6, dt);
          tc.rig.chassis.rotation.z = THREE.MathUtils.damp(tc.rig.chassis.rotation.z, -turnRate * 0.045, 6, dt);

          const carGroundY = this.surfaceHeightAt(tc.x, tc.z);
          tc.rig.root.position.set(tc.x, carGroundY, tc.z);
          tc.rig.root.rotation.y = tc.yaw;
          tc.rig.flPivot.rotation.y = tc.steer;
          tc.rig.frPivot.rotation.y = tc.steer;
          for (let w = 0; w < tc.rig.wheels.length; w++) {
            tc.rig.wheels[w].rotation.x = tc.wheelSpin;
          }

          this.playerPos.set(tc.x, carGroundY, tc.z);
          this.playerYaw = tc.yaw;
          this.playerSpeed = Math.abs(tc.currentSpeed);
          this.audio.updateEngineSound(true, 'car', tc.currentSpeed / tc.maxSpeed);
          animatePlayerRig(this.playerRig, 0, 0, this.elapsed, 'npc_car', tc.steer);

          if (Math.abs(tc.currentSpeed) > 4.2 && Math.random() > 0.62) {
            const onSand = tc.x > -24;
            const inWater = carGroundY < BASE_WATER_LEVEL + 0.08;
            if (onSand || inWater) {
              this.spawnBurst(tc.x, carGroundY + 0.05, tc.z, 2, inWater);
            }
          }
        }
      } else if (this.controlMode !== 'foot') {
        const v = this.vehicles[this.controlMode];
        const snackMult = this.snackBoostTimer > 0 ? 1.12 : 1.0;
        const maxSpd = (isBoost ? v.boostSpeed : v.maxSpeed) * snackMult;
        const targetSpd = fwd > 0 ? maxSpd * fwd : fwd < 0 ? v.reverseSpeed * Math.abs(fwd) : 0;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, fwd !== 0 ? 1.75 : 1.85, dt);

        // Speed-sensitive steering so 350 km/h high-speed cruising feels stable and smooth
        const highSpeedDamp = 1 - THREE.MathUtils.clamp((Math.abs(v.speed) - 25) / 85, 0, 0.58);
        const maxSteer = (v.kind === 'bike' ? 0.52 : 0.46) * highSpeedDamp;
        v.steer = THREE.MathUtils.damp(v.steer, steerInput * maxSteer, 8.5, dt);
        const speedSign = v.speed >= 0 ? 1 : -1;
        const turnRate = v.steer * Math.min(1, Math.abs(v.speed) / 3.2) * v.turnRate * speedSign;
        v.yaw += turnRate * dt;

        // Sub-step high-speed movement (>1.15m per frame) so 350 km/h vehicles never tunnel through colliders
        const totalStep = v.speed * dt;
        const radius = v.kind === 'bike' ? 0.95 : 1.65;
        const subSteps = Math.max(1, Math.ceil(Math.abs(totalStep) / 1.15));
        const subStep = totalStep / subSteps;
        let curX = v.pos.x;
        let curZ = v.pos.z;
        let blocked = false;
        for (let s = 0; s < subSteps; s++) {
          const nextX = curX + Math.sin(v.yaw) * subStep;
          const nextZ = curZ + Math.cos(v.yaw) * subStep;
          const resolved = this.resolveWorldPos(nextX, nextZ, radius, v.kind, v.yaw);
          if (Math.hypot(resolved.x - nextX, resolved.z - nextZ) > 0.2) {
            blocked = true;
          }
          curX = resolved.x;
          curZ = resolved.z;
        }

        const moved = Math.hypot(curX - v.pos.x, curZ - v.pos.z);
        this.distanceMeters += moved;
        if (blocked && Math.abs(v.speed) > 9.0) {
          // Check if collision was with traffic or police
          for (let ti = 0; ti < this.trafficCars.length; ti++) {
            if (Math.hypot(curX - this.trafficCars[ti].x, curZ - this.trafficCars[ti].z) < 5.4) {
              this.addWantedHeat(1, 'Traffic Collision');
              break;
            }
          }
          for (let pi = 0; pi < this.policeCars.length; pi++) {
            if (Math.hypot(curX - this.policeCars[pi].x, curZ - this.policeCars[pi].z) < 5.6) {
              this.addWantedHeat(2, 'Police Cruiser Rammed');
              break;
            }
          }
          v.speed *= 0.35;
        }
        v.pos.x = curX;
        v.pos.z = curZ;
        v.wheelSpin += totalStep / v.rig.wheelRadius;

        if (v.rig.kind === 'bike') {
          const desiredLean = -v.steer * Math.min(1, Math.abs(v.speed) / 10) * 0.52;
          v.lean = THREE.MathUtils.damp(v.lean, desiredLean, 8, dt);
          (v.rig as BikeRig).frame.rotation.z = v.lean;
        } else {
          const rig4 = v.rig as FourWheelRig;
          rig4.chassis.rotation.x = THREE.MathUtils.damp(rig4.chassis.rotation.x, -fwd * 0.032, 6, dt);
          rig4.chassis.rotation.z = THREE.MathUtils.damp(rig4.chassis.rotation.z, -turnRate * 0.045, 6, dt);
        }

        this.playerPos.copy(v.pos);
        this.playerYaw = v.yaw;
        this.playerSpeed = Math.abs(v.speed);
        this.audio.updateEngineSound(true, v.kind, v.speed / v.maxSpeed);
        animatePlayerRig(this.playerRig, 0, 0, this.elapsed, v.kind, v.steer);

        if (Math.abs(v.speed) > 4.2 && Math.random() > 0.62) {
          const onSand = v.pos.x > -24;
          const inWater = v.pos.y < BASE_WATER_LEVEL + 0.08;
          if (onSand || inWater) {
            this.spawnBurst(v.pos.x, v.pos.y + 0.05, v.pos.z, 2, inWater);
          }
        }
      } else {
        // On Foot Walking / Jogging
        this.audio.updateEngineSound(false, 'car', 0);

        const strafe = -steerInput;
        let moveX = 0;
        let moveZ = 0;
        let targetSpeed = 0;

        if (fwd !== 0 || strafe !== 0) {
          _v1.subVectors(this.currentCamLook, this.currentCamPos);
          _v1.y = 0;
          if (_v1.lengthSq() < 0.001) _v1.set(0, 0, -1);
          _v1.normalize();
          _v2.set(-_v1.z, 0, _v1.x);

          moveX = _v1.x * fwd + _v2.x * strafe;
          moveZ = _v1.z * fwd + _v2.z * strafe;
          const len = Math.hypot(moveX, moveZ);
          if (len > 0.001) {
            moveX /= len;
            moveZ /= len;
            targetSpeed = isBoost ? 5.8 : 2.6;

            const desiredYaw = Math.atan2(moveX, moveZ);
            let diff = desiredYaw - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.playerYaw += diff * Math.min(1, dt * 10);
            this.camYawOffset -= diff * Math.min(1, dt * 6);
          }
        }

        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 9, dt);
        if (this.playerSpeed > 0.08) {
          const step = this.playerSpeed * dt;
          const resolved = this.resolveWorldPos(this.playerPos.x + moveX * step, this.playerPos.z + moveZ * step, 0.52);
          this.distanceMeters += Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
          this.walkPhase += dt * (this.playerSpeed * 2.85);

          const inWater = this.playerPos.y < BASE_WATER_LEVEL + 0.04;
          this.audio.playFootstep(inWater, this.playerSpeed > 3.6);
          if (Math.sin(this.walkPhase) > 0.94 && Math.random() > 0.45) {
            this.spawnBurst(this.playerPos.x, this.playerPos.y, this.playerPos.z, inWater ? 3 : 2, inWater);
          }
        }

        this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
        animatePlayerRig(this.playerRig, this.playerSpeed / 2.6, this.walkPhase, this.elapsed, 'foot');
      }
    }

    // 3. Update all 4 vehicle rigs & wheel rotations
    for (let i = 0; i < this.vehicleList.length; i++) {
      const v = this.vehicleList[i];
      if (this.controlMode !== v.kind && this.vehicleTransitionState !== 'exiting') {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 2.5, dt);
      }
      v.pos.y = this.surfaceHeightAt(v.pos.x, v.pos.z);
      v.rig.root.position.copy(v.pos);
      v.rig.root.rotation.y = v.yaw;

      if (v.rig.kind === 'bike') {
        const b = v.rig as BikeRig;
        b.frontFork.rotation.y = v.steer * 0.7;
        b.frontWheel.rotation.z = -v.wheelSpin;
        b.rearWheel.rotation.z = -v.wheelSpin;
      } else {
        const c = v.rig as FourWheelRig;
        c.flPivot.rotation.y = v.steer;
        c.frPivot.rotation.y = v.steer;
        for (let w = 0; w < c.wheels.length; w++) {
          c.wheels[w].rotation.x = v.wheelSpin;
        }
      }
    }

    // 4. Collectibles, Stunt Ramp, Active Job, Wanted Evade & Waypoint Checks
    if (this.phase === 'playing') {
      // Restricted Bayshore Helipad Airspace alert
      const helipadDist = Math.hypot(this.playerPos.x - -184, this.playerPos.z - -188);
      if (helipadDist < 12.5 && this.restrictedCooldown <= 0) {
        this.restrictedCooldown = 12;
        this.addWantedHeat(1, 'Restricted Helipad Zone');
      }

      // Bayshore Stunt Ramp cash bonus
      if (
        this.controlMode !== 'foot' &&
        this.playerSpeed > 12 &&
        this.stuntCooldown <= 0 &&
        this.playerPos.x >= -170 &&
        this.playerPos.x <= -162 &&
        this.playerPos.z >= -165.5 &&
        this.playerPos.z <= -160
      ) {
        this.stuntCooldown = 8;
        this.cash += 150;
        this.audio.playChime('treasure');
        this.saveOfflineState();
        this.showToast('Bayshore Stunt Jump! +$150');
      }

      // Wanted Heat Cooldown / Bust logic
      if (this.wantedStars > 0) {
        if (anyPoliceClose) {
          this.heatCooldown = this.heatMaxCooldown;
        } else {
          this.heatCooldown = Math.max(0, this.heatCooldown - dt);
          if (this.heatCooldown <= 0) {
            this.wantedStars = 0;
            this.bustTimer = 0;
            this.cash += 200;
            this.audio.playChime('treasure');
            this.saveOfflineState();
            this.showToast('Police Pursuit Evaded! +$200 Bonus');
            this.emitHud();
          }
        }

        if (closestPoliceDist < 4.3 && this.playerSpeed < 1.8) {
          this.bustTimer += dt;
          if (this.bustTimer >= 2.2) {
            const fine = Math.min(this.cash, 100);
            this.cash -= fine;
            this.wantedStars = 0;
            this.heatCooldown = 0;
            this.bustTimer = 0;
            if (this.controlMode !== 'foot') {
              this.exitVehicle(true);
            }
            this.saveOfflineState();
            this.showToast(`Busted by Vice Metro! -$${fine} fine`);
            this.emitHud();
          }
        } else {
          this.bustTimer = 0;
        }
      }

      // Active Coastal Job / Police Dispatch Mission Timer & Completion
      if (this.activeJob) {
        this.activeJob.timeLeft = Math.max(0, this.activeJob.timeLeft - dt);
        this.missionBeaconGroup.rotation.y += dt * 1.8;
        const jobDist = Math.hypot(this.playerPos.x - this.activeJob.targetX, this.playerPos.z - this.activeJob.targetZ);
        if (jobDist < 14) {
          const reward = this.activeJob.reward;
          const title = this.activeJob.title;
          const wasPolice = Boolean(this.activeJob.isPoliceMission);
          this.cash += reward;
          this.activeJob = null;
          this.waypoint = null;
          this.missionBeaconGroup.visible = false;
          this.audio.playChime('treasure');
          this.saveOfflineState();
          this.showToast(wasPolice ? `Patrol Completed: ${title}! +$${reward}` : `Completed ${title}! +$${reward}`);
          this.emitHud();
        } else if (this.activeJob.timeLeft <= 0) {
          this.showToast(`Time expired on ${this.activeJob.title}`);
          this.activeJob = null;
          this.waypoint = null;
          this.missionBeaconGroup.visible = false;
          this.emitHud();
        }
      } else if (this.missionBeaconGroup.visible) {
        this.missionBeaconGroup.visible = false;
      }

      if (this.controlMode !== 'foot' && this.playerSpeed > 3) {
        this.fuelPct = Math.max(12, this.fuelPct - dt * 0.08);
      }

      if (this.poiCooldown <= 0) {
        for (let i = 0; i < WORLD_POIS.length; i++) {
          const poi = WORLD_POIS[i];
          if (poi.category !== 'petrol' && poi.category !== 'garage' && poi.category !== 'hospital') continue;
          const d = Math.hypot(this.playerPos.x - poi.x, this.playerPos.z - poi.z);
          if (d < 11.5) {
            this.poiCooldown = 14;
            if (poi.category === 'petrol') {
              this.fuelPct = 100;
              this.snackBoostTimer = 6;
              this.audio.playChime('treasure');
              this.showToast(`Refueled at ${poi.name} · 100% Tank & Turbo`);
            } else if (poi.category === 'garage') {
              this.fuelPct = 100;
              this.audio.playChime('phone');
              this.showToast(`Serviced at ${poi.name} · Vehicle Tuned`);
            } else if (poi.category === 'hospital' && this.wantedStars === 0) {
              this.snackBoostTimer = 5;
              this.audio.playChime('phone');
              this.showToast(`Visited ${poi.name} · Stamina Restored`);
            }
            break;
          }
        }
      }

      if (this.waypoint) {
        this.updateGpsInstruction();
        const wDist = Math.hypot(this.playerPos.x - this.waypoint.x, this.playerPos.z - this.waypoint.z);
        if (wDist < 16) {
          const arrivedLabel = this.waypoint.label;
          this.waypoint = null;
          this.gpsRoute = [];
          this.gpsNextInstruction = null;
          this.audio.playChime('phone');
          this.showToast(`Arrived at ${arrivedLabel}`);
          this.emitHud();
        }
      }

      for (let i = 0; i < this.collectibles.length; i++) {
        const c = this.collectibles[i];
        if (c.collected) continue;
        const pDist = Math.hypot(this.playerPos.x - c.position.x, this.playerPos.z - c.position.z);
        const pickupRange = this.controlMode !== 'foot' ? 3.2 : 1.65;
        if (pDist < pickupRange) {
          c.collected = true;
          c.mesh.visible = false;
          this.treasuresFound += 1;
          this.cash += 250;
          this.audio.playChime('treasure');
          this.spawnBurst(c.position.x, c.position.y + 0.25, c.position.z, 12, false);
          this.saveOfflineState();
          this.showToast(`Found ${c.name}! +$250 (${this.treasuresFound}/${this.collectibles.length})`);
          this.emitHud();
        }
      }
    }
  }

  private findNearestTreasure(): { item: CollectibleItem; dist: number } | null {
    let best: CollectibleItem | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.collectibles.length; i++) {
      const c = this.collectibles[i];
      if (c.collected) continue;
      const d = Math.hypot(this.playerPos.x - c.position.x, this.playerPos.z - c.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best ? { item: best, dist: bestDist } : null;
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _particleMatrix.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _particleMatrix);
        continue;
      }
      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const shrink = (1 - p.age / p.life) * p.size;
      _particlePos.copy(p.pos);
      _particleScale.set(shrink, shrink, shrink);
      _particleMatrix.compose(_particlePos, _particleQuat, _particleScale);
      this.particleMesh.setMatrixAt(i, _particleMatrix);
      this.particleMesh.setColorAt(i, _tmpColor.setHex(p.isWater ? 0xe6fbff : 0xebd4aa));
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const panAngle = this.playerYaw + 0.38 + Math.sin(this.elapsed * 0.18) * 0.14;
      const dist = 4.35;
      _camDesiredPos.set(
        this.playerPos.x - Math.sin(panAngle) * dist + 0.85,
        this.playerPos.y + 1.55,
        this.playerPos.z - Math.cos(panAngle) * dist,
      );
      _camDesiredLook.set(this.playerPos.x, this.playerPos.y + 1.05, this.playerPos.z - 1.2);
    } else {
      const preset = this.settings.cameraPreset;
      const totalYaw = this.playerYaw + this.camYawOffset;

      if (preset === 'hood') {
        const fwdX = Math.sin(this.playerYaw + this.camYawOffset * 0.35);
        const fwdZ = Math.cos(this.playerYaw + this.camYawOffset * 0.35);
        if (this.controlMode !== 'foot') {
          const hoodH = this.controlMode === 'suv' ? 1.52 : this.controlMode === 'bike' ? 1.25 : 1.18;
          const hoodDist = this.controlMode === 'bike' ? 0.55 : 1.25;
          _camDesiredPos.set(this.playerPos.x + fwdX * hoodDist, this.playerPos.y + hoodH, this.playerPos.z + fwdZ * hoodDist);
          _camDesiredLook.set(
            this.playerPos.x + fwdX * 18,
            this.playerPos.y + hoodH - 0.15 + this.camPitch * 4,
            this.playerPos.z + fwdZ * 18,
          );
        } else {
          // Over-the-shoulder close cinematic front-walk cam
          _camDesiredPos.set(
            this.playerPos.x - Math.sin(totalYaw) * 2.1 + Math.cos(totalYaw) * 0.42,
            Math.max(this.surfaceHeightAt(this.playerPos.x, this.playerPos.z) + 0.65, this.playerPos.y + 1.48),
            this.playerPos.z - Math.cos(totalYaw) * 2.1 - Math.sin(totalYaw) * 0.42,
          );
          _camDesiredLook.set(this.playerPos.x + fwdX * 3.5, this.playerPos.y + 1.32, this.playerPos.z + fwdZ * 3.5);
        }
      } else {
        const vehicleDistAdd =
          this.controlMode === 'bike' ? 1.3 : this.controlMode !== 'foot' ? 2.6 : 0;
        const baseDist = (preset === 'handheld' ? 3.2 : preset === 'wide' ? 7.8 : 3.9) + vehicleDistAdd;
        const dist = baseDist * this.camZoom;

        const horiz = Math.cos(this.camPitch) * dist;
        const vert =
          Math.sin(this.camPitch) * dist +
          (this.controlMode === 'suv'
            ? 2.05
            : this.controlMode === 'car' || this.controlMode === 'supercar' || this.controlMode === 'npc_car'
              ? 1.75
              : preset === 'handheld'
                ? 1.25
                : 1.48);
        const rightX = Math.cos(totalYaw) * (this.controlMode === 'foot' ? 0.55 : 0.0);
        const rightZ = -Math.sin(totalYaw) * (this.controlMode === 'foot' ? 0.55 : 0.0);

        const cx = this.playerPos.x - Math.sin(totalYaw) * horiz + rightX;
        const cz = this.playerPos.z - Math.cos(totalYaw) * horiz + rightZ;
        const minGroundY =
          (this.activeInterior ? INTERIOR_STAGE_ORIGIN.y : this.surfaceHeightAt(cx, cz)) + 0.65;

        _camDesiredPos.set(cx, Math.max(minGroundY, this.playerPos.y + vert), cz);
        _camDesiredLook.set(
          this.playerPos.x,
          this.playerPos.y + (preset === 'wide' ? 1.05 : 1.18),
          this.playerPos.z,
        );
      }
    }

    if (this.activeInterior) {
      const b = this.activeInterior.bounds;
      const maxIndDist = this.activeInterior.camMaxDist;
      const dx = _camDesiredPos.x - this.playerPos.x;
      const dz = _camDesiredPos.z - this.playerPos.z;
      const hLen = Math.hypot(dx, dz);
      if (hLen > maxIndDist) {
        const sc = maxIndDist / hLen;
        _camDesiredPos.x = this.playerPos.x + dx * sc;
        _camDesiredPos.z = this.playerPos.z + dz * sc;
      }
      _camDesiredPos.x = THREE.MathUtils.clamp(_camDesiredPos.x, b.minX + 0.4, b.maxX - 0.4);
      _camDesiredPos.z = THREE.MathUtils.clamp(_camDesiredPos.z, b.minZ + 0.4, b.maxZ - 0.4);
      _camDesiredPos.y = THREE.MathUtils.clamp(
        _camDesiredPos.y,
        INTERIOR_STAGE_ORIGIN.y + 0.9,
        INTERIOR_STAGE_ORIGIN.y + this.activeInterior.ceilingHeight - 0.45,
      );
    }

    if (this.settings.handheldCamFx) {
      const swayAmp = this.settings.cameraPreset === 'handheld' ? 0.032 : 0.015;
      _camDesiredPos.x += Math.sin(this.elapsed * 1.45) * swayAmp;
      _camDesiredPos.y += Math.cos(this.elapsed * 2.15) * swayAmp * 0.65;
      _camDesiredLook.y += Math.sin(this.elapsed * 1.8) * swayAmp * 0.35;
    }

    const dampFactor = this.settings.cameraPreset === 'hood' ? 14 : this.controlMode !== 'foot' ? 8.2 : 6.5;
    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camDesiredPos.x, dampFactor, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camDesiredPos.y, dampFactor, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camDesiredPos.z, dampFactor, dt);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, _camDesiredLook.x, 10.5, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, _camDesiredLook.y, 10.5, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, _camDesiredLook.z, 10.5, dt);

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);

    const speedBoostFov =
      this.controlMode !== 'foot' ? Math.min(14, this.playerSpeed * 0.55) : this.playerSpeed > 3.8 ? 4 : 0;
    const targetFov = (this.settings.cameraPreset === 'wide' ? 54 : 44) + speedBoostFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateShadowFollow(): void {
    const cfg = LIGHTING_PRESETS[this.settings.lightingMood];
    _v3.copy(cfg.sunDir).multiplyScalar(45);
    this.sunLight.position.set(
      this.playerPos.x + _v3.x,
      this.playerPos.y + _v3.y,
      this.playerPos.z + _v3.z,
    );
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.target.updateMatrixWorld();
  }

  private getZoneName(x: number, z: number): string {
    // Core Vice Shore Hub keeps classic street names
    if (x >= -260 && x <= 60 && z >= -450 && z <= 450) {
      if (x > 1.0 && Math.abs(z - -120) <= 5.5) return 'Ocean Fishing Pier';
      if (z < -315 && x > -25) return 'North Cove Lighthouse';
      if (x > 4.5) return 'Vice Shore Surf';
      if (x < -152 && x > -215 && z > -226 && z < -150) return 'Bayshore Helipad Plaza';
      if (x <= -195) return 'West Palm Parkway';
      if (x <= -150) return 'West Palm Meadows';
      if (x <= -132) return 'Sunset Boulevard';
      if (x < -54 && z > 12 && z < 108) return 'Sunset Central Park';
      if (x <= -45) return 'Downtown Vice District';
      if (x <= -29) {
        if (z < -120) return 'Ocean Drive North';
        if (z > 120) return 'Ocean Drive South';
        return 'Ocean Drive Strip';
      }
      if (x <= -20) return 'Coastal Boardwalk';
      if (Math.abs(z - 245) < 22) return 'South Volleyball Beach';
      if (z < -140) return 'North Cove Beach';
      if (z > 130) return 'South Boulevard Shore';
      if (Math.abs(z - -22) < 16) return 'Lifeguard Station';
      return 'Vice Central Beach';
    }

    for (let i = 0; i < WORLD_POIS.length; i++) {
      const p = WORLD_POIS[i];
      if (Math.hypot(x - p.x, z - p.z) < 260) {
        return p.name;
      }
    }
    const { col, row } = tileFromWorld(x, z);
    const regionId = getRegionAt(x, z);
    return `${REGION_META[regionId].label} · T[${col},${row}]`;
  }

  private resolveInteriorPos(x: number, z: number, radius: number): { x: number; z: number } {
    const interior = this.activeInterior;
    if (!interior) return { x, z };
    let sx = THREE.MathUtils.clamp(x, interior.bounds.minX + radius, interior.bounds.maxX - radius);
    let sz = THREE.MathUtils.clamp(z, interior.bounds.minZ + radius, interior.bounds.maxZ - radius);

    const cols = interior.colliders;
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      const closestX = sx < b.minX ? b.minX : sx > b.maxX ? b.maxX : sx;
      const closestZ = sz < b.minZ ? b.minZ : sz > b.maxZ ? b.maxZ : sz;
      const dx = sx - closestX;
      const dz = sz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          sx += (dx / dist) * push;
          sz += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(sx - b.minX);
          const penRight = Math.abs(b.maxX - sx);
          const penTop = Math.abs(sz - b.minZ);
          const penBottom = Math.abs(b.maxZ - sz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penRight) sx = b.maxX + radius;
          else if (minPen === penLeft) sx = b.minX - radius;
          else if (minPen === penBottom) sz = b.maxZ + radius;
          else sz = b.minZ - radius;
        }
      }
    }
    this.resolvedPosScratch.x = THREE.MathUtils.clamp(sx, interior.bounds.minX + radius, interior.bounds.maxX - radius);
    this.resolvedPosScratch.z = THREE.MathUtils.clamp(sz, interior.bounds.minZ + radius, interior.bounds.maxZ - radius);
    return this.resolvedPosScratch;
  }

  private updateBuildingDoors(dt: number): void {
    if (this.activeInterior) {
      const ed = this.activeInterior.exitDoorWorldPos;
      const dist = Math.hypot(this.playerPos.x - ed.x, this.playerPos.z - ed.z);
      this.activeInterior.exitDoor.targetOpen =
        this.buildingTransitionState === 'exiting' || dist < 4.4 ? 1 : 0;
      updateAnimatedDoorRig(this.activeInterior.exitDoor, dt);

      const objs = this.activeInterior.interactiveObjects;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        const ready = this.elapsed - o.lastUsedTime >= o.cooldownSec;
        const sc = ready ? 1.0 + Math.sin(this.elapsed * 3.2 + i) * 0.08 : 0.72;
        o.indicatorMesh.scale.setScalar(sc);
        (o.indicatorMesh.material as THREE.MeshBasicMaterial).color.setHex(ready ? 0x49e7db : 0x64748b);
      }
      return;
    }

    this.worldStreamer.fillActiveBuildingDoors(this.streamedDoorsScratch);
    const updateList = (list: BuildingDoorTrigger[]) => {
      for (let i = 0; i < list.length; i++) {
        const door = list[i];
        const d = Math.hypot(this.playerPos.x - door.doorX, this.playerPos.z - door.doorZ);
        const shouldOpen =
          (this.buildingTransitionState === 'entering' && this.buildingTransitionTarget?.id === door.id) ||
          (this.controlMode === 'foot' && d < 5.0);
        door.doorRig.targetOpen = shouldOpen ? 1 : 0;
        updateAnimatedDoorRig(door.doorRig, dt);
      }
    };
    updateList(this.coreBuildingsHandle.doors);
    updateList(this.streamedDoorsScratch);
  }

  private updateBuildingTransitions(dt: number): void {
    this.buildingTransitionTimer -= dt;
    if (this.buildingTransitionState === 'entering') {
      const target = this.buildingTransitionTarget;
      if (!target) {
        this.buildingTransitionState = 'none';
        return;
      }
      this.walkPhase += dt * 9;
      const inX = target.doorX - Math.sin(target.faceYaw) * 0.65;
      const inZ = target.doorZ - Math.cos(target.faceYaw) * 0.65;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, inX, 7, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, inZ, 7, dt);
      this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = target.faceYaw + Math.PI;
      animatePlayerRig(this.playerRig, 0.65, this.walkPhase, this.elapsed, 'foot');

      if (this.buildingTransitionTimer <= 0) {
        this.completeEnterBuilding(target);
      }
    } else if (this.buildingTransitionState === 'exiting') {
      if (!this.activeInterior) {
        this.buildingTransitionState = 'none';
        return;
      }
      this.walkPhase += dt * 9;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, this.activeInterior.exitDoorWorldPos.x, 8, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, this.activeInterior.exitDoorWorldPos.z - 0.3, 8, dt);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = 0;
      animatePlayerRig(this.playerRig, 0.65, this.walkPhase, this.elapsed, 'foot');

      if (this.buildingTransitionTimer <= 0) {
        this.exitBuildingAction(true);
      }
    }
  }

  private updateVehicleTransitions(dt: number): void {
    const target = this.transitionTarget;
    if (!target) {
      this.vehicleTransitionState = 'none';
      return;
    }

    if (this.vehicleTransitionState === 'stopping' && target.kind === 'npc_car') {
      const tc = this.trafficCars.find((c) => c.id === target.carId);
      if (!tc) {
        this.vehicleTransitionState = 'none';
        this.transitionTarget = null;
        return;
      }
      this.transitionTimer -= dt;
      // Stand beside driver side looking toward the stopping car
      const doorLookYaw = Math.atan2(tc.x - this.playerPos.x, tc.z - this.playerPos.z);
      this.playerYaw = doorLookYaw;
      this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      animatePlayerRig(this.playerRig, 0, 0, this.elapsed, 'foot');

      if (Math.abs(tc.currentSpeed) < 0.35 || this.transitionTimer <= 0) {
        tc.currentSpeed = 0;
        this.spawnExitedNpcForCar(tc);
        tc.mode = 'npc_exiting';
        this.vehicleTransitionState = 'npc_exiting';
        this.transitionStage = 'npc_exit';
        this.transitionDuration = 0.62;
        this.transitionTimer = 0.62;
        this.showToast('Driver exiting vehicle...');
      }
      return;
    }

    if (this.vehicleTransitionState === 'npc_exiting' && target.kind === 'npc_car') {
      const tc = this.trafficCars.find((c) => c.id === target.carId);
      if (!tc) {
        this.vehicleTransitionState = 'none';
        this.transitionTarget = null;
        return;
      }
      this.transitionTimer -= dt;
      const doorLookYaw = Math.atan2(tc.x - this.playerPos.x, tc.z - this.playerPos.z);
      this.playerYaw = doorLookYaw;
      this.playerPos.y = this.surfaceHeightAt(this.playerPos.x, this.playerPos.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      animatePlayerRig(this.playerRig, 0, 0, this.elapsed, 'foot');

      if (this.transitionTimer <= 0) {
        this.beginPlayerStepInToNpcCar(tc, target.hadNpcDriver);
      }
      return;
    }

    if (this.vehicleTransitionState === 'entering') {
      this.transitionTimer -= dt;
      const progress = 1 - THREE.MathUtils.clamp(this.transitionTimer / Math.max(0.01, this.transitionDuration), 0, 1);
      const ease = progress * (2 - progress);
      this.playerPos.lerpVectors(this.transitionFromPos, this.transitionToPos, ease);
      let dYaw = this.transitionToYaw - this.transitionFromYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.playerYaw = this.transitionFromYaw + dYaw * ease;
      this.walkPhase += dt * 11;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      animatePlayerRig(this.playerRig, 0.85 * (1 - ease * 0.4), this.walkPhase, this.elapsed, 'foot');

      if (this.transitionTimer <= 0) {
        this.vehicleTransitionState = 'none';
        this.transitionTarget = null;
        if (target.kind === 'npc_car') {
          const tc = this.trafficCars.find((c) => c.id === target.carId);
          if (tc) {
            this.enterNpcCarImmediate(tc, target.hadNpcDriver);
          }
        } else {
          this.enterVehicle(target.vehicleKind, false);
        }
      }
      return;
    }

    if (this.vehicleTransitionState === 'exiting') {
      if (this.transitionStage === 'brake') {
        let curSpeed = 0;
        let vx = this.playerPos.x;
        let vz = this.playerPos.z;
        let vyaw = this.playerYaw;
        let exitOffset = -1.65;
        let ignoreKind: VehicleKind | undefined;
        let ignoreTrafficId: number | undefined;

        if (target.kind === 'npc_car') {
          const tc = this.trafficCars.find((c) => c.id === target.carId);
          if (!tc) {
            this.exitVehicle(false);
            return;
          }
          tc.currentSpeed = THREE.MathUtils.damp(tc.currentSpeed, 0, 12, dt);
          if (Math.abs(tc.currentSpeed) < 0.4) tc.currentSpeed = 0;
          const step = tc.currentSpeed * dt;
          if (Math.abs(step) > 0.001) {
            const res = this.resolveWorldPos(tc.x + Math.sin(tc.yaw) * step, tc.z + Math.cos(tc.yaw) * step, 1.65, undefined, tc.yaw, undefined, tc.id);
            tc.x = res.x;
            tc.z = res.z;
            tc.wheelSpin += step / tc.rig.wheelRadius;
          }
          const gy = this.surfaceHeightAt(tc.x, tc.z);
          tc.rig.root.position.set(tc.x, gy, tc.z);
          tc.rig.root.rotation.y = tc.yaw;
          for (let w = 0; w < tc.rig.wheels.length; w++) {
            tc.rig.wheels[w].rotation.x = tc.wheelSpin;
          }
          this.playerPos.set(tc.x, gy, tc.z);
          this.playerSpeed = Math.abs(tc.currentSpeed);
          this.audio.updateEngineSound(true, 'car', tc.currentSpeed / tc.maxSpeed);
          animatePlayerRig(this.playerRig, 0, 0, this.elapsed, 'npc_car', tc.steer);
          curSpeed = Math.abs(tc.currentSpeed);
          vx = tc.x;
          vz = tc.z;
          vyaw = tc.yaw;
          ignoreTrafficId = tc.id;
        } else {
          const v = this.vehicles[target.vehicleKind];
          v.speed = THREE.MathUtils.damp(v.speed, 0, 12, dt);
          if (Math.abs(v.speed) < 0.4) v.speed = 0;
          const step = v.speed * dt;
          if (Math.abs(step) > 0.001) {
            const radius = v.kind === 'bike' ? 0.95 : 1.65;
            const res = this.resolveWorldPos(v.pos.x + Math.sin(v.yaw) * step, v.pos.z + Math.cos(v.yaw) * step, radius, v.kind, v.yaw);
            v.pos.x = res.x;
            v.pos.z = res.z;
            v.wheelSpin += step / v.rig.wheelRadius;
          }
          v.pos.y = this.surfaceHeightAt(v.pos.x, v.pos.z);
          this.playerPos.copy(v.pos);
          this.playerSpeed = Math.abs(v.speed);
          this.audio.updateEngineSound(true, v.kind, v.speed / v.maxSpeed);
          animatePlayerRig(this.playerRig, 0, 0, this.elapsed, v.kind, v.steer);
          curSpeed = Math.abs(v.speed);
          vx = v.pos.x;
          vz = v.pos.z;
          vyaw = v.yaw;
          exitOffset = v.exitOffset;
          ignoreKind = v.kind;
        }

        this.transitionTimer -= dt;
        if (curSpeed < 1.1 || this.transitionTimer <= 0.35) {
          // Detach player from seat and begin smooth step-out beside vehicle
          this.playerRig.root.parent?.remove(this.playerRig.root);
          this.scene.add(this.playerRig.root);
          this.playerRig.contactShadow.visible = true;
          this.audio.updateEngineSound(false, 'car', 0);

          const startDoor = this.getDriverDoorSpot(vx, vz, vyaw, 0.5);
          const safeBeside = this.resolveWorldPos(
            vx + Math.cos(vyaw) * exitOffset,
            vz - Math.sin(vyaw) * exitOffset,
            0.55,
            ignoreKind,
            undefined,
            undefined,
            ignoreTrafficId,
          );
          this.transitionFromPos.set(startDoor.x, this.surfaceHeightAt(startDoor.x, startDoor.z), startDoor.z);
          this.transitionToPos.set(safeBeside.x, this.surfaceHeightAt(safeBeside.x, safeBeside.z), safeBeside.z);
          this.transitionFromYaw = vyaw;
          this.transitionToYaw = vyaw;
          this.transitionStage = 'step_out';
          this.transitionDuration = 0.34;
          this.transitionTimer = 0.34;

          if (target.kind === 'npc_car') {
            const tc = this.trafficCars.find((c) => c.id === target.carId);
            if (tc) {
              tc.occupiedByPlayer = false;
              tc.isParked = true;
              tc.occupiedByNpc = false;
              tc.mode = 'abandoned';
              tc.currentSpeed = 0;
            }
            this.activeNpcCarId = null;
          }
          this.controlMode = 'foot';
          this.playerSpeed = 0;
        }
      } else {
        // Step-out animation to beside the parked vehicle
        this.transitionTimer -= dt;
        const progress = 1 - THREE.MathUtils.clamp(this.transitionTimer / Math.max(0.01, this.transitionDuration), 0, 1);
        const ease = progress * (2 - progress);
        this.playerPos.lerpVectors(this.transitionFromPos, this.transitionToPos, ease);
        this.playerYaw = this.transitionToYaw;
        this.walkPhase += dt * 10;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
        animatePlayerRig(this.playerRig, 0.75 * (1 - ease * 0.5), this.walkPhase, this.elapsed, 'foot');

        if (this.transitionTimer <= 0) {
          this.vehicleTransitionState = 'none';
          this.transitionTarget = null;
          this.playerPos.copy(this.transitionToPos);
          this.playerRig.root.position.copy(this.playerPos);
          animatePlayerRig(this.playerRig, 0, 0, this.elapsed, 'foot');
          this.showToast('Exited vehicle · Walking controls restored');
          this.emitHud();
        }
      }
    }
  }

  private emitHud(): void {
    const nearest = this.findNearestTreasure();
    const nearbyCarPrompt = this.activeInterior ? null : this.findNearbyCarPrompt();
    const nearbyVehicle: VehicleKind | null =
      nearbyCarPrompt && nearbyCarPrompt.targetType === 'player_vehicle'
        ? (nearbyCarPrompt.id as VehicleKind)
        : null;

    const nearbyDoorPrompt = this.findNearbyDoorPrompt();
    const nearbyObj = this.findNearbyInteriorObject();
    const nearbyInteriorObject: NearbyInteriorObjectPrompt | null = nearbyObj
      ? {
          id: nearbyObj.id,
          label: nearbyObj.label,
          actionLabel: nearbyObj.actionLabel,
          rewardHint: nearbyObj.rewardHint,
        }
      : null;

    const insideBuilding: InsideBuildingInfo | null = this.activeInterior
      ? {
          id: this.activeInterior.buildingId,
          name: this.activeInterior.name,
          kind: this.activeInterior.kind,
          roomLabel: this.getCurrentInteriorZoneLabel(),
        }
      : null;

    const activeNpcCar = this.controlMode === 'npc_car' ? this.getActiveNpcCar() : null;
    const activeNpcCarLabel = activeNpcCar ? activeNpcCar.label.replace(' (Parked)', '') : null;

    const boloLabel =
      this.controlMode === 'foot'
        ? `${this.outfitName} · ${insideBuilding ? insideBuilding.roomLabel : 'On Foot'}`
        : this.controlMode === 'npc_car'
          ? `${activeNpcCar?.paintName ?? 'City'} ${activeNpcCarLabel ?? 'Sedan'}`
          : `${this.vehicles[this.controlMode].paintName} ${this.vehicles[this.controlMode].label}`;
    const heatEvadePct =
      this.wantedStars > 0
        ? Math.round((1 - this.heatCooldown / this.heatMaxCooldown) * 100)
        : 0;

    const refX = this.activeInterior && this.savedExteriorReturn ? this.savedExteriorReturn.x : this.playerPos.x;
    const refZ = this.activeInterior && this.savedExteriorReturn ? this.savedExteriorReturn.z : this.playerPos.z;
    const regionId = getRegionAt(refX, refZ);
    const { col: tileCol, row: tileRow } = tileFromWorld(refX, refZ);

    this.callbacks.onHudUpdate({
      distanceMeters: Math.floor(this.distanceMeters),
      treasuresFound: this.treasuresFound,
      totalTreasures: this.collectibles.length,
      nearestTreasureDist: nearest ? Math.round(nearest.dist) : null,
      inShallowWater: !this.activeInterior && this.playerPos.y < BASE_WATER_LEVEL + 0.05,
      speedMode:
        this.controlMode !== 'foot'
          ? 'drive'
          : this.playerSpeed > 3.6
            ? 'jog'
            : this.playerSpeed > 0.25
              ? 'walk'
              : 'idle',
      controlMode: this.controlMode,
      speedKmh: Math.round(this.playerSpeed * 3.6),
      nearbyVehicle,
      nearbyCarPrompt,
      vehicleTransitionState: this.vehicleTransitionState,
      activeNpcCarLabel,
      nearbyDoorPrompt,
      nearbyInteriorObject,
      insideBuilding,
      buildingTransitionState: this.buildingTransitionState,
      playerX: Math.round(refX * 10) / 10,
      playerZ: Math.round(refZ * 10) / 10,
      playerYaw: this.playerYaw,
      zoneName: insideBuilding ? `${insideBuilding.name} · ${insideBuilding.roomLabel}` : this.getZoneName(refX, refZ),
      regionId,
      regionLabel: REGION_META[regionId].label,
      tileCol,
      tileRow,
      loadedChunks: this.loadedChunksCount,
      activeLodCounts: this.activeLodCounts,
      gpsRoute: this.gpsRoute,
      gpsNextInstruction: this.gpsNextInstruction,
      fuelPct: Math.round(this.fuelPct),
      cash: this.cash,
      wantedStars: this.wantedStars,
      heatEvadePct,
      boloLabel,
      outfitName: this.outfitName,
      passiveMode: this.passiveMode,
      activeJob: this.activeJob ? { ...this.activeJob } : null,
      waypoint: this.waypoint,
      vehicles: this.vehicleList.map((v) => ({
        kind: v.kind,
        label: v.label,
        x: Math.round(v.pos.x * 10) / 10,
        z: Math.round(v.pos.z * 10) / 10,
      })),
      traffic: this.trafficCars.map((tc) => ({
        id: tc.id,
        x: Math.round(tc.x * 10) / 10,
        z: Math.round(tc.z * 10) / 10,
        yaw: tc.yaw,
        isParked: tc.isParked || tc.mode === 'abandoned',
        isAmbulance: Boolean(tc.isAmbulance),
        isPolice: Boolean(tc.isPolice),
      })),
      police: this.policeCars.map((pc) => ({
        id: pc.id,
        x: Math.round(pc.x * 10) / 10,
        z: Math.round(pc.z * 10) / 10,
        yaw: pc.yaw,
      })),
      treasures: this.collectibles.map((c) => ({
        id: c.id,
        x: Math.round(c.position.x * 10) / 10,
        z: Math.round(c.position.z * 10) / 10,
        collected: c.collected,
      })),
      radioEnabled: this.settings.radioEnabled,
      toastMessage: this.toastMessage,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);

    if (this.activeInterior) {
      this.scene.remove(this.activeInterior.group);
      this.activeInterior.dispose();
      this.activeInterior = null;
    }
    this.coreBuildingsHandle.dispose();
    this.worldStreamer.dispose();
    this.audio.dispose();
    this.postProcessing?.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
