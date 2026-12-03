import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildNpcPersonFromSpec, NpcPerson, WorldBoxCollider } from './models';
import { ProceduralTextures } from './textures';
import { BuildingKind, WorldPoi } from './types';
import { worldHeightAt } from './worldGrid';

export const INTERIOR_STAGE_ORIGIN = { x: 0, y: -180, z: 0 } as const;

export type DoorMotionStyle = 'swing_single' | 'swing_double' | 'sliding_double';

export interface AnimatedDoorRig {
  group: THREE.Group;
  style: DoorMotionStyle;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group | null;
  panelSlideMax: number;
  openAmount: number;
  targetOpen: number;
  width: number;
  height: number;
}

export interface BuildingDoorTrigger {
  id: string;
  name: string;
  kind: BuildingKind;
  doorX: number;
  doorY: number;
  doorZ: number;
  faceYaw: number; // Direction pointing OUT from the building into the street (+Z local -> world)
  doorRig: AnimatedDoorRig;
}

export type InteriorActionType =
  | 'heal_rest'
  | 'snack_boost'
  | 'cash_bonus'
  | 'bank_vault'
  | 'change_outfit'
  | 'clear_wanted'
  | 'respray_vehicle'
  | 'refuel_tune'
  | 'summon_supercar'
  | 'summon_coupe'
  | 'travel_airport'
  | 'travel_megacity'
  | 'travel_village'
  | 'travel_sports'
  | 'police_desk_dialogue'
  | 'police_briefing_dialogue'
  | 'police_detective_dialogue'
  | 'buy_or_manage_property'
  | 'lottery';

export interface InteriorInteractiveObject {
  id: string;
  label: string;
  actionLabel: string;
  rewardHint: string;
  actionType: InteriorActionType;
  worldX: number;
  worldZ: number;
  radius: number;
  cooldownSec: number;
  lastUsedTime: number;
  indicatorMesh: THREE.Mesh;
}

export interface InteriorZoneRect {
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ActiveBuildingInterior {
  buildingId: string;
  kind: BuildingKind;
  name: string;
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  ceilingHeight: number;
  camMaxDist: number;
  colliders: WorldBoxCollider[];
  exitDoor: AnimatedDoorRig;
  exitDoorWorldPos: { x: number; z: number };
  spawnPos: { x: number; y: number; z: number; yaw: number };
  zones: InteriorZoneRect[];
  interactiveObjects: InteriorInteractiveObject[];
  update?: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  dispose: () => void;
}

export interface ExteriorBuildingPlacement {
  id: string;
  name: string;
  kind: BuildingKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  faceYaw: number;
}

export interface ResidentialPropertyConfig {
  id: string;
  name: string;
  kind: 'house' | 'large_house' | 'apartment';
  sizeLabel: 'Small House' | 'Large House' | 'Apartment';
  price: number;
  dailyDividend: number;
  x: number;
  z: number;
}

export const RESIDENTIAL_PROPERTIES: readonly ResidentialPropertyConfig[] = [
  {
    id: 'core-house-breeze',
    name: 'Palm Breeze Cottage',
    kind: 'house',
    sizeLabel: 'Small House',
    price: 250,
    dailyDividend: 65,
    x: -196,
    z: 368,
  },
  {
    id: 'core-house-coral',
    name: 'Coral Key Residence',
    kind: 'house',
    sizeLabel: 'Small House',
    price: 350,
    dailyDividend: 80,
    x: -198,
    z: -296,
  },
  {
    id: 'core-house-palm',
    name: 'West Palm Villa',
    kind: 'large_house',
    sizeLabel: 'Large House',
    price: 650,
    dailyDividend: 140,
    x: -175,
    z: -296,
  },
  {
    id: 'core-apt-sunset',
    name: 'Sunset Palms Apartments',
    kind: 'apartment',
    sizeLabel: 'Apartment',
    price: 850,
    dailyDividend: 190,
    x: -188,
    z: 86,
  },
];

/**
 * Additional enterable landmarks placed cleanly inside clear Vice Shore City & West Palm blocks
 * so all building categories including small houses, large villas, and apartments are reachable.
 */
export const CORE_EXTRA_BUILDINGS: readonly ExteriorBuildingPlacement[] = [
  {
    id: 'core-house-coral',
    name: 'Coral Key Residence',
    kind: 'house',
    x: -198,
    z: -296,
    width: 11.5,
    depth: 10.5,
    faceYaw: 0,
  },
  {
    id: 'core-house-palm',
    name: 'West Palm Villa',
    kind: 'large_house',
    x: -175,
    z: -296,
    width: 15.5,
    depth: 13.5,
    faceYaw: 0,
  },
  {
    id: 'core-apt-sunset',
    name: 'Sunset Palms Apartments',
    kind: 'apartment',
    x: -188,
    z: 86,
    width: 16,
    depth: 14,
    faceYaw: 0,
  },
  {
    id: 'core-house-breeze',
    name: 'Palm Breeze Cottage',
    kind: 'house',
    x: -196,
    z: 368,
    width: 10.5,
    depth: 9.5,
    faceYaw: Math.PI,
  },
  {
    id: 'core-supermarket-vice',
    name: 'Vice Fresh Supermarket',
    kind: 'supermarket',
    x: -188,
    z: -78,
    width: 16,
    depth: 12,
    faceYaw: 0,
  },
  {
    id: 'core-restaurant-bistro',
    name: 'Ocean Bistro & Grill',
    kind: 'restaurant',
    x: -68,
    z: -36,
    width: 9.2,
    depth: 9.0,
    faceYaw: 0,
  },
  {
    id: 'core-school-vice',
    name: 'Vice Shore College & Academy',
    kind: 'school',
    x: -188,
    z: 202,
    width: 18,
    depth: 13,
    faceYaw: Math.PI,
  },
  {
    id: 'core-bank-reserve',
    name: 'Vice National Reserve Bank',
    kind: 'bank',
    x: -198,
    z: -32,
    width: 14,
    depth: 12,
    faceYaw: 0,
  },
  {
    id: 'core-airport-skyway',
    name: 'Vice Shore Skyway Terminal',
    kind: 'airport',
    x: -188,
    z: 294,
    width: 20,
    depth: 14,
    faceYaw: 0,
  },
  {
    id: 'core-sports-club',
    name: 'Vice Shore Athletic Arena',
    kind: 'sports',
    x: -190,
    z: -372,
    width: 28,
    depth: 22,
    faceYaw: 0,
  },
];

// Upgrades for two existing Art Deco Ocean Drive hotels in models.ts (hz = -75 and +135, facade depth = 16 -> east edge x = -46)
export const CORE_HOTEL_ENTRANCES: readonly {
  id: string;
  name: string;
  x: number;
  z: number;
  faceYaw: number;
}[] = [
  { id: 'core-hotel-ocean-palm', name: 'Ocean Palm Grand Hotel', x: -46.0, z: -75, faceYaw: Math.PI / 2 },
  { id: 'core-hotel-coral-bay', name: 'Coral Bay Suites Hotel', x: -46.0, z: 135, faceYaw: Math.PI / 2 },
];

export function isOccupiedByCoreExtraBuilding(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < CORE_EXTRA_BUILDINGS.length; i++) {
    const b = CORE_EXTRA_BUILDINGS[i];
    if (
      x >= b.x - b.width * 0.5 - pad &&
      x <= b.x + b.width * 0.5 + pad &&
      z >= b.z - b.depth * 0.5 - pad &&
      z <= b.z + b.depth * 0.5 + pad
    ) {
      return true;
    }
  }
  return false;
}

export function poiToBuildingKind(poi: WorldPoi): BuildingKind | null {
  switch (poi.category) {
    case 'petrol':
      return 'petrol';
    case 'garage':
      return 'garage';
    case 'hospital':
      return 'hospital';
    case 'police':
      return 'police';
    case 'railway':
      return 'railway';
    case 'bus':
      return 'bus';
    case 'showroom':
      return 'showroom';
    case 'sports':
      return 'sports';
    case 'shop':
      if (poi.id.includes('shop-ocean') || poi.id.includes('megacity-shop')) return 'mall';
      if (poi.id.includes('village')) return 'supermarket';
      return 'restaurant';
    case 'residential':
      return poi.id.includes('apt')
        ? 'apartment'
        : poi.id.includes('palm')
          ? 'large_house'
          : 'house';
    case 'hotel':
      return 'hotel';
    case 'school':
      return 'school';
    case 'bank':
      return 'bank';
    case 'restaurant':
      return 'restaurant';
    case 'supermarket':
      return 'supermarket';
    case 'airport':
      return 'airport';
    case 'region':
      if (poi.region === 'airport') return 'airport';
      if (poi.region === 'village') return 'house';
      return null;
  }
}

export function createAnimatedDoorRig(opts: {
  style: DoorMotionStyle;
  width?: number;
  height?: number;
  frameColor?: number;
  leafColor?: number;
  glassTint?: number;
  emissiveSignColor?: number;
}): AnimatedDoorRig {
  const width = opts.width ?? (opts.style === 'swing_single' ? 1.5 : 2.6);
  const height = opts.height ?? 2.45;
  const frameColor = opts.frameColor ?? 0x1e293b;
  const leafColor = opts.leafColor ?? 0x334155;
  const glassTint = opts.glassTint ?? 0x67d3ea;
  const signColor = opts.emissiveSignColor ?? 0x49e7db;

  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.42, metalness: 0.45 });
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.48, metalness: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: glassTint,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.72,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
  const signMat = new THREE.MeshStandardMaterial({
    color: signColor,
    emissive: signColor,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });

  // Curved outer frame jambs & lintel
  const jambL = new THREE.Mesh(new RoundedBoxGeometry(0.18, height + 0.12, 0.26, 2, 0.05), frameMat);
  jambL.position.set(-width * 0.5 - 0.09, (height + 0.12) * 0.5, 0);
  const jambR = jambL.clone();
  jambR.position.x = width * 0.5 + 0.09;
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(width + 0.36, 0.22, 0.3, 2, 0.06), frameMat);
  lintel.position.set(0, height + 0.11, 0);
  const signStrip = new THREE.Mesh(new RoundedBoxGeometry(width * 0.78, 0.14, 0.34, 2, 0.04), signMat);
  signStrip.position.set(0, height + 0.28, 0.02);
  const threshold = new THREE.Mesh(new RoundedBoxGeometry(width + 0.25, 0.05, 0.48, 2, 0.02), frameMat);
  threshold.position.set(0, 0.025, 0.06);
  group.add(jambL, jambR, lintel, signStrip, threshold);

  const leftPivot = new THREE.Group();
  let rightPivot: THREE.Group | null = null;
  let panelSlideMax = 0;

  if (opts.style === 'swing_single') {
    leftPivot.position.set(-width * 0.5, 0, 0);
    const leaf = new THREE.Mesh(new RoundedBoxGeometry(width - 0.06, height - 0.04, 0.09, 2, 0.03), leafMat);
    leaf.position.set(width * 0.5, height * 0.5, 0);
    leaf.castShadow = true;
    const win = new THREE.Mesh(new RoundedBoxGeometry(width * 0.55, height * 0.45, 0.11, 2, 0.03), glassMat);
    win.position.set(width * 0.5, height * 0.62, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), handleMat);
    knob.position.set(width - 0.16, height * 0.45, 0.08);
    const knobBack = knob.clone();
    knobBack.position.z = -0.08;
    leftPivot.add(leaf, win, knob, knobBack);
    group.add(leftPivot);
  } else if (opts.style === 'swing_double') {
    const halfW = width * 0.5;
    leftPivot.position.set(-halfW, 0, 0);
    const leafL = new THREE.Mesh(new RoundedBoxGeometry(halfW - 0.04, height - 0.04, 0.08, 2, 0.03), leafMat);
    leafL.position.set(halfW * 0.5, height * 0.5, 0);
    const winL = new THREE.Mesh(new RoundedBoxGeometry(halfW * 0.68, height * 0.64, 0.1, 2, 0.03), glassMat);
    winL.position.set(halfW * 0.5, height * 0.54, 0);
    const barL = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.48, 4, 8), handleMat);
    barL.position.set(halfW - 0.16, height * 0.46, 0.08);
    leftPivot.add(leafL, winL, barL);

    rightPivot = new THREE.Group();
    rightPivot.position.set(halfW, 0, 0);
    const leafR = leafL.clone();
    leafR.position.x = -halfW * 0.5;
    const winR = winL.clone();
    winR.position.x = -halfW * 0.5;
    const barR = barL.clone();
    barR.position.x = -halfW + 0.16;
    rightPivot.add(leafR, winR, barR);
    group.add(leftPivot, rightPivot);
  } else {
    // sliding_double
    const halfW = width * 0.5;
    panelSlideMax = halfW * 0.88;
    leftPivot.position.set(-halfW * 0.5, 0, 0);
    const panelL = new THREE.Mesh(new RoundedBoxGeometry(halfW - 0.02, height - 0.05, 0.07, 2, 0.03), glassMat);
    panelL.position.set(0, height * 0.5, 0);
    const trimL = new THREE.Mesh(new RoundedBoxGeometry(halfW, 0.12, 0.09, 2, 0.02), frameMat);
    trimL.position.set(0, 0.08, 0);
    leftPivot.add(panelL, trimL);

    rightPivot = new THREE.Group();
    rightPivot.position.set(halfW * 0.5, 0, 0);
    const panelR = panelL.clone();
    const trimR = trimL.clone();
    rightPivot.add(panelR, trimR);
    group.add(leftPivot, rightPivot);
  }

  return {
    group,
    style: opts.style,
    leftPivot,
    rightPivot,
    panelSlideMax,
    openAmount: 0,
    targetOpen: 0,
    width,
    height,
  };
}

export function updateAnimatedDoorRig(door: AnimatedDoorRig, dt: number): void {
  door.openAmount = THREE.MathUtils.damp(door.openAmount, door.targetOpen, 8.5, dt);
  if (Math.abs(door.openAmount - door.targetOpen) < 0.002) {
    door.openAmount = door.targetOpen;
  }

  if (door.style === 'swing_single') {
    door.leftPivot.rotation.y = -door.openAmount * 1.48;
  } else if (door.style === 'swing_double') {
    door.leftPivot.rotation.y = -door.openAmount * 1.45;
    if (door.rightPivot) {
      door.rightPivot.rotation.y = door.openAmount * 1.45;
    }
  } else {
    const halfW = door.width * 0.25;
    door.leftPivot.position.x = -halfW - door.openAmount * door.panelSlideMax;
    if (door.rightPivot) {
      door.rightPivot.position.x = halfW + door.openAmount * door.panelSlideMax;
    }
  }
}

export function getDoorStyleForKind(kind: BuildingKind): DoorMotionStyle {
  switch (kind) {
    case 'supermarket':
    case 'mall':
    case 'hospital':
    case 'airport':
    case 'showroom':
    case 'hotel':
      return 'sliding_double';
    case 'house':
    case 'petrol':
    case 'restaurant':
      return 'swing_single';
    case 'large_house':
    default:
      return 'swing_double';
  }
}

/**
 * Builds the 9 dedicated Core Vice Shore extra buildings + 2 Ocean Drive Hotel lobby doors
 * using rounded architectural geometry and animated entrance doors.
 */
export function populateCoreEnterableBuildings(
  scene: THREE.Scene,
  textures: ProceduralTextures,
): {
  colliders: WorldBoxCollider[];
  doors: BuildingDoorTrigger[];
  updatePropertySigns: (ownedIds: ReadonlySet<string>) => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  scene.add(root);
  const colliders: WorldBoxCollider[] = [];
  const doors: BuildingDoorTrigger[] = [];
  const propertySignMats = new Map<string, THREE.MeshStandardMaterial>();

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.78 });
  const warmSandMat = new THREE.MeshStandardMaterial({ color: 0xdecbb0, roughness: 0.8 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x269e9b, roughness: 0.56 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xde6552, roughness: 0.58 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xa64d3e, roughness: 0.82 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x4b5c6e, roughness: 0.62, metalness: 0.22 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, roughness: 0.36, metalness: 0.55 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x22a666, roughness: 0.68 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.84 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f7d47, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x5cc5e6,
    roughness: 0.14,
    metalness: 0.2,
    clearcoat: 0.75,
    transparent: true,
    opacity: 0.78,
  });

  // 1. Standalone Core Vice Shore Buildings
  for (let i = 0; i < CORE_EXTRA_BUILDINGS.length; i++) {
    const b = CORE_EXTRA_BUILDINGS[i];
    const g = new THREE.Group();
    const gy = worldHeightAt(b.x, b.z);
    g.position.set(b.x, gy, b.z);
    g.rotation.y = b.faceYaw;

    const halfW = b.width * 0.5;
    const halfD = b.depth * 0.5;

    let doorColor = 0x334155;
    let signColor = 0x49e7db;

    switch (b.kind) {
      case 'house': {
        const body = new THREE.Mesh(
          new RoundedBoxGeometry(b.width, 4.2, b.depth, 3, 0.45),
          i % 2 === 0 ? creamMat : warmSandMat,
        );
        body.position.y = 2.1;
        body.castShadow = true;
        body.receiveShadow = true;
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.72, 3.2, 4),
          i % 2 === 0 ? coralMat : tealMat,
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 5.65;
        roof.castShadow = true;
        const porch = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.25, 2.2, 2, 0.08), woodMat);
        porch.position.set(0, 0.14, halfD + 0.9);
        const porchRoof = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.24, 2.3, 2, 0.08), creamMat);
        porchRoof.position.set(0, 2.9, halfD + 0.9);
        const winL = new THREE.Mesh(new RoundedBoxGeometry(2.1, 1.4, 0.2, 2, 0.05), glassMat);
        winL.position.set(-3.2, 2.2, halfD + 0.02);
        const winR = winL.clone();
        winR.position.x = 3.2;
        [-3.6, 3.6].forEach((sx) => {
          const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), hedgeMat);
          shrub.scale.set(1.3, 0.75, 0.9);
          shrub.position.set(sx, 0.35, halfD + 0.85);
          g.add(shrub);
        });
        g.add(body, roof, porch, porchRoof, winL, winR);
        doorColor = 0x7c4a2d;
        signColor = 0xffd275;
        break;
      }

      case 'large_house': {
        // Grand two-story coastal villa: wide ground floor + second-story wing + wraparound balcony + twin columns
        const lowerWing = new THREE.Mesh(new RoundedBoxGeometry(b.width, 4.4, b.depth, 3, 0.5), creamMat);
        lowerWing.position.y = 2.2;
        lowerWing.castShadow = true;
        lowerWing.receiveShadow = true;

        const upperWing = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.78, 3.8, b.depth * 0.76, 3, 0.45), warmSandMat);
        upperWing.position.set(0, 6.1, -0.5);
        upperWing.castShadow = true;

        const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.58, 3.0, 4), coralMat);
        hipRoof.rotation.y = Math.PI / 4;
        hipRoof.position.set(0, 9.4, -0.5);
        hipRoof.castShadow = true;

        const balcony = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.84, 0.38, 2.4, 2, 0.12), creamMat);
        balcony.position.set(0, 4.35, halfD - 0.1);
        const rail = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.82, 0.65, 0.14, 2, 0.04), darkMetalMat);
        rail.position.set(0, 4.88, halfD + 0.98);

        const porch = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.28, 2.5, 2, 0.08), woodMat);
        porch.position.set(0, 0.14, halfD + 1.0);
        [-2.4, 2.4].forEach((px) => {
          const pillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 3.4, 5, 8), creamMat);
          pillar.position.set(px, 2.1, halfD + 1.15);
          pillar.castShadow = true;
          g.add(pillar);
        });

        [-4.6, 4.6].forEach((wx) => {
          const wLow = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.7, 0.22, 2, 0.06), glassMat);
          wLow.position.set(wx, 2.2, halfD + 0.04);
          const wHigh = new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.5, 0.22, 2, 0.06), glassMat);
          wHigh.position.set(wx * 0.72, 6.2, halfD * 0.76 - 0.45);
          const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), hedgeMat);
          shrub.scale.set(1.5, 0.8, 0.9);
          shrub.position.set(wx, 0.42, halfD + 0.9);
          g.add(wLow, wHigh, shrub);
        });

        g.add(lowerWing, upperWing, hipRoof, balcony, rail, porch);
        doorColor = 0x5c3620;
        signColor = 0xfacc15;
        break;
      }

      case 'apartment': {
        const tower = new THREE.Mesh(new RoundedBoxGeometry(b.width, 16.5, b.depth, 3, 1.0), warmSandMat);
        tower.position.y = 8.25;
        tower.castShadow = true;
        const crown = new THREE.Mesh(new RoundedBoxGeometry(b.width + 0.6, 1.1, b.depth + 0.6, 2, 0.35), tealMat);
        crown.position.y = 16.8;
        const lobbyCanopy = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.4, 3.2, 2, 0.15), tealMat);
        lobbyCanopy.position.set(0, 3.2, halfD + 1.4);
        for (let f = 1; f <= 3; f++) {
          const balc = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.78, 0.45, 1.2, 2, 0.12), creamMat);
          balc.position.set(0, 3.5 + f * 3.6, halfD + 0.45);
          const win = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.72, 1.6, 0.25, 2, 0.06), glassMat);
          win.position.set(0, 4.6 + f * 3.6, halfD + 0.05);
          g.add(balc, win);
        }
        g.add(tower, crown, lobbyCanopy);
        doorColor = 0x1f3a4d;
        signColor = 0x49e7db;
        break;
      }

      case 'supermarket': {
        const hall = new THREE.Mesh(new RoundedBoxGeometry(b.width, 5.8, b.depth, 3, 0.55), creamMat);
        hall.position.y = 2.9;
        hall.castShadow = true;
        const awning = new THREE.Mesh(new RoundedBoxGeometry(b.width + 0.4, 1.1, 2.6, 2, 0.25), emeraldMat);
        awning.position.set(0, 4.2, halfD + 0.9);
        const stripe = new THREE.Mesh(new RoundedBoxGeometry(b.width + 0.5, 0.6, b.depth + 0.5, 2, 0.2), coralMat);
        stripe.position.y = 5.65;
        const glassFront = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.72, 2.6, 0.22, 2, 0.06), glassMat);
        glassFront.position.set(0, 1.6, halfD + 0.04);
        g.add(hall, awning, stripe, glassFront);
        signColor = 0x34d399;
        break;
      }

      case 'restaurant': {
        const bistro = new THREE.Mesh(new RoundedBoxGeometry(b.width, 4.8, b.depth, 3, 0.45), coralMat);
        bistro.position.y = 2.4;
        bistro.castShadow = true;
        const awning = new THREE.Mesh(new RoundedBoxGeometry(b.width - 0.8, 0.42, 2.4, 2, 0.14), goldMat);
        awning.position.set(0, 3.05, halfD + 1.0);
        awning.rotation.x = 0.24;
        const sign = new THREE.Mesh(new RoundedBoxGeometry(5.8, 0.9, 0.3, 2, 0.12), creamMat);
        sign.position.set(0, 4.4, halfD + 0.15);
        g.add(bistro, awning, sign);
        doorColor = 0x6b3a24;
        signColor = 0xfbbf24;
        break;
      }

      case 'school': {
        const campus = new THREE.Mesh(new RoundedBoxGeometry(b.width, 7.6, b.depth, 3, 0.6), brickMat);
        campus.position.y = 3.8;
        campus.castShadow = true;
        const pediment = new THREE.Mesh(new RoundedBoxGeometry(8.5, 1.4, b.depth + 0.5, 2, 0.25), creamMat);
        pediment.position.y = 8.1;
        const cupola = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 2.6, 12), creamMat);
        cupola.position.y = 9.9;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
        dome.position.y = 11.2;
        [-2.8, 2.8].forEach((px) => {
          const pillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 3.8, 5, 8), creamMat);
          pillar.position.set(px, 2.1, halfD + 0.9);
          g.add(pillar);
        });
        const portico = new THREE.Mesh(new RoundedBoxGeometry(7.2, 0.55, 2.2, 2, 0.15), creamMat);
        portico.position.set(0, 4.2, halfD + 0.9);
        g.add(campus, pediment, cupola, dome, portico);
        doorColor = 0x542c22;
        signColor = 0xfbbf24;
        break;
      }

      case 'bank': {
        const vault = new THREE.Mesh(new RoundedBoxGeometry(b.width, 8.2, b.depth, 3, 0.55), creamMat);
        vault.position.y = 4.1;
        vault.castShadow = true;
        const cornice = new THREE.Mesh(new RoundedBoxGeometry(b.width + 0.8, 1.1, b.depth + 0.8, 2, 0.2), slateMat);
        cornice.position.y = 8.4;
        for (let c = -4.5; c <= 4.5; c += 3.0) {
          if (Math.abs(c) < 1.6) continue;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 6.2, 12), creamMat);
          col.position.set(c, 3.1, halfD + 0.85);
          g.add(col);
        }
        const goldEmblem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 18), goldMat);
        goldEmblem.rotation.x = Math.PI / 2;
        goldEmblem.position.set(0, 6.4, halfD + 0.2);
        g.add(vault, cornice, goldEmblem);
        doorColor = 0xb8860b;
        signColor = 0xfacc15;
        break;
      }

      case 'airport': {
        const concourse = new THREE.Mesh(new RoundedBoxGeometry(b.width, 6.4, b.depth, 3, 1.2), creamMat);
        concourse.position.y = 3.2;
        concourse.castShadow = true;
        const aeroWing = new THREE.Mesh(new RoundedBoxGeometry(b.width + 2.8, 0.7, b.depth + 3.2, 3, 0.35), slateMat);
        aeroWing.position.set(0, 6.6, 0.8);
        const glassCurtain = new THREE.Mesh(new RoundedBoxGeometry(b.width * 0.82, 4.2, 0.3, 2, 0.1), glassMat);
        glassCurtain.position.set(0, 3.0, halfD + 0.05);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 12.5, 12), creamMat);
        tower.position.set(halfW - 2.4, 6.25, -halfD + 2.4);
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.7, 2.1, 12), glassMat);
        cab.position.set(halfW - 2.4, 13.0, -halfD + 2.4);
        g.add(concourse, aeroWing, glassCurtain, tower, cab);
        signColor = 0x38bdf8;
        break;
      }

      case 'sports': {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 11.8, 7.2, 24), creamMat);
        bowl.position.y = 3.6;
        bowl.castShadow = true;
        const roofRing = new THREE.Mesh(new THREE.TorusGeometry(12.2, 1.35, 10, 28), tealMat);
        roofRing.rotation.x = Math.PI / 2;
        roofRing.position.y = 7.4;
        const arch = new THREE.Mesh(new RoundedBoxGeometry(6.8, 4.4, 3.2, 3, 0.4), darkMetalMat);
        arch.position.set(0, 2.2, halfD - 0.8);
        const marquee = new THREE.Mesh(new RoundedBoxGeometry(7.2, 0.9, 0.4, 2, 0.15), goldMat);
        marquee.position.set(0, 4.8, halfD + 0.7);
        g.add(bowl, roofRing, arch, marquee);
        signColor = 0x22c55e;
        break;
      }

      default:
        break;
    }

    // Property For-Sale / Owned lawn sign post for purchasable homes & apartments
    if (b.kind === 'house' || b.kind === 'large_house' || b.kind === 'apartment') {
      const signPost = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 1.25, 4, 8), darkMetalMat);
      signPost.position.set(halfW - 1.2, 0.68, halfD + 1.8);
      const signBoardMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.42,
        roughness: 0.35,
      });
      propertySignMats.set(b.id, signBoardMat);
      const signBoard = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.68, 0.14, 2, 0.04), signBoardMat);
      signBoard.position.set(halfW - 1.2, 1.38, halfD + 1.8);
      g.add(signPost, signBoard);
    }

    // Animated Entrance Door placed cleanly on local +Z facade
    const doorRig = createAnimatedDoorRig({
      style: getDoorStyleForKind(b.kind),
      leafColor: doorColor,
      emissiveSignColor: signColor,
    });
    const localDoorZ = halfD + 0.22;
    doorRig.group.position.set(0, 0, localDoorZ);
    g.add(doorRig.group);
    root.add(g);

    const doorWorldX = b.x + Math.sin(b.faceYaw) * (localDoorZ + 0.35);
    const doorWorldZ = b.z + Math.cos(b.faceYaw) * (localDoorZ + 0.35);

    doors.push({
      id: b.id,
      name: b.name,
      kind: b.kind,
      doorX: doorWorldX,
      doorY: gy,
      doorZ: doorWorldZ,
      faceYaw: b.faceYaw,
      doorRig,
    });

    colliders.push({
      minX: b.x - halfW,
      maxX: b.x + halfW,
      minZ: b.z - halfD,
      maxZ: b.z + halfD,
    });
  }

  // 2. Attach illuminated Lobby Canopies & Animated Sliding Doors to existing Ocean Drive Hotels
  for (let i = 0; i < CORE_HOTEL_ENTRANCES.length; i++) {
    const h = CORE_HOTEL_ENTRANCES[i];
    const gy = worldHeightAt(h.x, h.z);
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(h.x, gy, h.z);
    canopyGroup.rotation.y = h.faceYaw;

    const marquee = new THREE.Mesh(new RoundedBoxGeometry(5.6, 0.42, 2.6, 2, 0.14), tealMat);
    marquee.position.set(0, 3.15, 1.1);
    const signBar = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.55, 0.25, 2, 0.1), goldMat);
    signBar.position.set(0, 3.6, 2.2);
    const doorRig = createAnimatedDoorRig({
      style: 'sliding_double',
      width: 2.8,
      height: 2.55,
      emissiveSignColor: 0xfacc15,
    });
    doorRig.group.position.set(0, 0, 0.22);
    canopyGroup.add(marquee, signBar, doorRig.group);
    root.add(canopyGroup);

    doors.push({
      id: h.id,
      name: h.name,
      kind: 'hotel',
      doorX: h.x + Math.sin(h.faceYaw) * 0.55,
      doorY: gy,
      doorZ: h.z + Math.cos(h.faceYaw) * 0.55,
      faceYaw: h.faceYaw,
      doorRig,
    });
  }

  return {
    colliders,
    doors,
    updatePropertySigns: (ownedIds: ReadonlySet<string>) => {
      propertySignMats.forEach((mat, propId) => {
        const isOwned = ownedIds.has(propId);
        const colHex = isOwned ? 0x22c55e : 0xf59e0b;
        mat.color.setHex(colHex);
        mat.emissive.setHex(colHex);
      });
    },
    dispose: () => {
      scene.remove(root);
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
    },
  };
}

/**
 * Builds a complete multi-room furnished, lit, collision-bounded 3D interior at INTERIOR_STAGE_ORIGIN
 * for any of the 17 required building categories.
 */
export function buildBuildingInterior(
  buildingId: string,
  kind: BuildingKind,
  name: string,
  textures: ProceduralTextures,
): ActiveBuildingInterior {
  const group = new THREE.Group();
  group.position.set(INTERIOR_STAGE_ORIGIN.x, INTERIOR_STAGE_ORIGIN.y, INTERIOR_STAGE_ORIGIN.z);

  const trackedDisposables: Array<{ dispose: () => void }> = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    trackedDisposables.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    trackedDisposables.push(g);
    return g;
  };

  // Size by building category
  const isLarge =
    kind === 'mall' ||
    kind === 'supermarket' ||
    kind === 'airport' ||
    kind === 'sports' ||
    kind === 'hospital' ||
    kind === 'bank';
  const roomW = kind === 'hospital' || kind === 'police' ? 24 : isLarge ? 20 : 15;
  const roomD = kind === 'hospital' || kind === 'police' ? 26 : isLarge ? 22 : 17;
  const ceilingH =
    kind === 'airport' || kind === 'mall' || kind === 'sports'
      ? 5.6
      : kind === 'hospital' || kind === 'police'
        ? 4.6
        : 4.4;
  const halfW = roomW * 0.5;
  const halfD = roomD * 0.5;
  const ox = INTERIOR_STAGE_ORIGIN.x;
  const oy = INTERIOR_STAGE_ORIGIN.y;
  const oz = INTERIOR_STAGE_ORIGIN.z;
  let customInteriorUpdate: ((dt: number, elapsed: number, playerX: number, playerZ: number) => void) | undefined;

  const colliders: WorldBoxCollider[] = [];
  const interactiveObjects: InteriorInteractiveObject[] = [];

  // Theme palette per building category
  const paletteMap: Record<
    BuildingKind,
    { floor: number; wall: number; trim: number; accent: number; light: number }
  > = {
    house: { floor: 0x9c7450, wall: 0xf4ede2, trim: 0x704c33, accent: 0x2ca6a4, light: 0xfff0d6 },
    apartment: { floor: 0x876749, wall: 0xefe9df, trim: 0x334155, accent: 0x38bdf8, light: 0xfff2dc },
    hospital: { floor: 0xd9e8ee, wall: 0xf7fbfd, trim: 0x2563eb, accent: 0xef4444, light: 0xf0f9ff },
    police: { floor: 0x6b7785, wall: 0xe6ebf0, trim: 0x1e3a8a, accent: 0x3b82f6, light: 0xeff6ff },
    supermarket: { floor: 0xdcd7cd, wall: 0xfaf7f0, trim: 0x15803d, accent: 0xf97316, light: 0xffffff },
    restaurant: { floor: 0x784930, wall: 0xf5e8d8, trim: 0x451a03, accent: 0xe11d48, light: 0xffe4bd },
    mall: { floor: 0xe5dfd4, wall: 0xfaf8f5, trim: 0x0f766e, accent: 0xf59e0b, light: 0xfff8eb },
    school: { floor: 0xb8966e, wall: 0xf4efe4, trim: 0x7c2d12, accent: 0x15803d, light: 0xfff5e0 },
    bank: { floor: 0xd4cfc5, wall: 0xf1ece1, trim: 0x334155, accent: 0xd97706, light: 0xfff3d4 },
    hotel: { floor: 0x855a44, wall: 0xf4ebe1, trim: 0x0f766e, accent: 0xeab308, light: 0xffe8c2 },
    petrol: { floor: 0x6d747d, wall: 0xf3f4f6, trim: 0xdc2626, accent: 0xf59e0b, light: 0xf8fafc },
    showroom: { floor: 0x252e3a, wall: 0xe2e8f0, trim: 0x0f172a, accent: 0x38bdf8, light: 0xeef8ff },
    garage: { floor: 0x4b525c, wall: 0xcbd5e1, trim: 0x991b1b, accent: 0xf59e0b, light: 0xfff1d6 },
    railway: { floor: 0x8c877e, wall: 0xefe9dc, trim: 0x1d4ed8, accent: 0xeab308, light: 0xfff4d8 },
    bus: { floor: 0x767d87, wall: 0xf1f5f9, trim: 0x0284c7, accent: 0xf59e0b, light: 0xf0f9ff },
    airport: { floor: 0x5c6773, wall: 0xf1f5f9, trim: 0x0369a1, accent: 0x38bdf8, light: 0xf0f9ff },
    sports: { floor: 0x2d6a4f, wall: 0xe2e8f0, trim: 0x1e293b, accent: 0x22c55e, light: 0xf0fdf4 },
  };
  const pal = paletteMap[kind];

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.floor,
      ...(kind === 'house' || kind === 'apartment' || kind === 'restaurant' ? { map: textures.woodPlanks } : {}),
      roughness: kind === 'showroom' || kind === 'bank' || kind === 'mall' ? 0.32 : 0.72,
      metalness: kind === 'showroom' ? 0.25 : 0.05,
    }),
  );
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.78 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.45, metalness: 0.25 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.42, metalness: 0.18 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.78 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.78 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.72 }));
  const cushionMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 }));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.65,
    }),
  );
  const ceilingLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.light,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
  );
  const exitSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.0,
      roughness: 0.3,
    }),
  );

  const addBoxCollider = (localX: number, localZ: number, w: number, d: number) => {
    colliders.push({
      minX: ox + localX - w * 0.5,
      maxX: ox + localX + w * 0.5,
      minZ: oz + localZ - d * 0.5,
      maxZ: oz + localZ + d * 0.5,
    });
  };

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    solidW?: number,
    solidD?: number,
  ): THREE.Mesh => {
    trackGeo(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    if (solidW !== undefined && solidD !== undefined) {
      addBoxCollider(x, z, solidW, solidD);
    }
    return m;
  };

  // Shell: Floor, Ceiling, 4 Perimeter Walls (South Wall has central doorway opening)
  addMesh(new THREE.PlaneGeometry(roomW, roomD), floorMat, 0, 0, 0).rotation.x = -Math.PI / 2;
  const ceiling = addMesh(new THREE.PlaneGeometry(roomW, roomD), wallMat, 0, ceilingH, 0);
  ceiling.rotation.x = Math.PI / 2;

  // North, West, East solid walls
  addMesh(new THREE.BoxGeometry(roomW + 0.5, ceilingH, 0.35), wallMat, 0, ceilingH * 0.5, -halfD);
  addMesh(new THREE.BoxGeometry(0.35, ceilingH, roomD + 0.5), wallMat, -halfW, ceilingH * 0.5, 0);
  addMesh(new THREE.BoxGeometry(0.35, ceilingH, roomD + 0.5), wallMat, halfW, ceilingH * 0.5, 0);

  // Baseboard trim along walls
  addMesh(new THREE.BoxGeometry(roomW, 0.22, 0.42), trimMat, 0, 0.11, -halfD + 0.05);
  addMesh(new THREE.BoxGeometry(0.42, 0.22, roomD), trimMat, -halfW + 0.05, 0.11, 0);
  addMesh(new THREE.BoxGeometry(0.42, 0.22, roomD), trimMat, halfW - 0.05, 0.11, 0);

  // South wall split around 3.0m exit doorway
  const doorGapHalf = 1.5;
  const sideWallW = halfW - doorGapHalf;
  addMesh(new THREE.BoxGeometry(sideWallW, ceilingH, 0.35), wallMat, -doorGapHalf - sideWallW * 0.5, ceilingH * 0.5, halfD);
  addMesh(new THREE.BoxGeometry(sideWallW, ceilingH, 0.35), wallMat, doorGapHalf + sideWallW * 0.5, ceilingH * 0.5, halfD);
  addMesh(new THREE.BoxGeometry(doorGapHalf * 2 + 0.4, ceilingH - 2.6, 0.35), wallMat, 0, 2.6 + (ceilingH - 2.6) * 0.5, halfD);

  // Glowing EXIT sign & Animated Interior Exit Door
  addMesh(new RoundedBoxGeometry(1.4, 0.36, 0.12, 2, 0.05), exitSignMat, 0, 2.95, halfD - 0.22);
  const exitDoor = createAnimatedDoorRig({
    style: getDoorStyleForKind(kind),
    width: 2.6,
    height: 2.5,
    emissiveSignColor: 0x22c55e,
  });
  exitDoor.group.position.set(0, 0, halfD - 0.14);
  group.add(exitDoor.group);

  // Warm/crisp indoor ceiling lights + PointLights (max 3 PointLights for mobile/SoftwareGL speed!)
  [-halfD * 0.48, 0, halfD * 0.48].forEach((lz) => {
    addMesh(new RoundedBoxGeometry(roomW * 0.45, 0.08, 0.65, 2, 0.03), ceilingLightMat, 0, ceilingH - 0.05, lz);
  });
  const pLightMain = new THREE.PointLight(pal.light, 34, 28, 1.4);
  pLightMain.position.set(0, ceilingH - 0.6, 0);
  const pLightBack = new THREE.PointLight(pal.light, 28, 24, 1.4);
  pLightBack.position.set(0, ceilingH - 0.6, -halfD * 0.55);
  group.add(pLightMain, pLightBack);

  // Helper to add interactive floor beacon + prop
  const registerInteract = (
    id: string,
    label: string,
    actionLabel: string,
    rewardHint: string,
    actionType: InteriorActionType,
    localX: number,
    localZ: number,
    radius = 2.6,
    cooldownSec = 10,
  ) => {
    const ringGeo = trackGeo(new THREE.RingGeometry(0.48, 0.66, 24));
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x49e7db,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(localX, 0.03, localZ);
    group.add(ring);

    interactiveObjects.push({
      id,
      label,
      actionLabel,
      rewardHint,
      actionType,
      worldX: ox + localX,
      worldZ: oz + localZ,
      radius,
      cooldownSec,
      lastUsedTime: -999,
      indicatorMesh: ring,
    });
  };

  // Central Interior Room Partition (creates 2 distinct connected rooms with wide open archway!)
  const partZ = -1.2;
  const archHalf = 2.4;
  const partSideW = halfW - archHalf;
  if (kind !== 'hospital' && kind !== 'police') {
    addMesh(new THREE.BoxGeometry(partSideW, ceilingH * 0.88, 0.28), wallMat, -archHalf - partSideW * 0.5, ceilingH * 0.44, partZ, partSideW, 0.35);
    addMesh(new THREE.BoxGeometry(partSideW, ceilingH * 0.88, 0.28), wallMat, archHalf + partSideW * 0.5, ceilingH * 0.44, partZ, partSideW, 0.35);
    addMesh(new THREE.BoxGeometry(archHalf * 2 + 0.4, 0.7, 0.32), trimMat, 0, ceilingH - 0.35, partZ);
  }

  const zones: InteriorZoneRect[] = [
    { label: 'Main Lobby', minX: ox - halfW, maxX: ox + halfW, minZ: oz + partZ, maxZ: oz + halfD },
    { label: 'Inner Room', minX: ox - halfW, maxX: ox + halfW, minZ: oz - halfD, maxZ: oz + partZ },
  ];

  // Helper furniture pieces (rounded & cozy)
  const addCounter = (x: number, z: number, w: number, d: number, topColorMat = trimMat) => {
    addMesh(new RoundedBoxGeometry(w, 0.95, d, 2, 0.08), woodMat, x, 0.475, z, w, d);
    addMesh(new RoundedBoxGeometry(w + 0.14, 0.12, d + 0.14, 2, 0.04), topColorMat, x, 1.0, z);
  };
  const addTableSet = (x: number, z: number) => {
    addMesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 16), woodMat, x, 0.76, z, 1.7, 1.7);
    addMesh(new THREE.CylinderGeometry(0.1, 0.28, 0.74, 10), steelMat, x, 0.37, z);
    [-1.15, 1.15].forEach((cx) => {
      addMesh(new RoundedBoxGeometry(0.55, 0.46, 0.55, 2, 0.08), cushionMat, x + cx, 0.23, z);
      addMesh(new RoundedBoxGeometry(0.55, 0.52, 0.1, 2, 0.04), cushionMat, x + cx + Math.sign(cx) * 0.22, 0.65, z);
    });
  };
  const addSofa = (x: number, z: number, len = 2.6, rotY = 0) => {
    const sg = new THREE.Group();
    const base = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(len, 0.45, 0.95, 3, 0.1)), cushionMat);
    base.position.y = 0.24;
    const back = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(len, 0.55, 0.24, 3, 0.08)), accentMat);
    back.position.set(0, 0.62, -0.35);
    sg.add(base, back);
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    group.add(sg);
    addBoxCollider(x, z, rotY === 0 ? len : 1.0, rotY === 0 ? 1.0 : len);
  };

  // Custom interior furnishings & interactive objects for each of the 17 building types!
  switch (kind) {
    case 'house': {
      zones[0].label = 'Living Room';
      zones[1].label = 'Kitchen & Master Suite';
      addSofa(-3.8, 3.0, 2.8, Math.PI / 2);
      addMesh(new RoundedBoxGeometry(1.1, 0.42, 1.8, 2, 0.08), woodMat, -1.9, 0.21, 3.0, 1.1, 1.8);
      addCounter(4.6, -4.5, 4.2, 1.1, steelMat);
      addMesh(new RoundedBoxGeometry(2.2, 0.65, 2.8, 3, 0.12), cushionMat, -4.4, 0.35, -5.2, 2.2, 2.8);
      addMesh(new RoundedBoxGeometry(1.2, 2.1, 0.7, 2, 0.08), woodMat, -6.2, 1.05, -3.2, 1.2, 0.7);
      registerInteract('house-espresso', 'Kitchen Espresso Counter', 'Make Espresso & Snack', 'Free 14s Stamina Boost', 'snack_boost', 4.6, -2.6);
      registerInteract('house-wardrobe', 'Bedroom Wardrobe', 'Change Outfit', 'Switch coastal outfit style', 'change_outfit', -5.2, -3.2);
      registerInteract('house-safe', 'Home Safe', 'Open Stash', '+$75 Household Dividend', 'cash_bonus', -5.2, -6.2, 2.6, 25);
      break;
    }

    case 'apartment': {
      zones[0].label = 'Apartment Concierge Lobby';
      zones[1].label = 'Penthouse Suite';
      addCounter(-3.8, 3.8, 3.6, 1.1);
      addSofa(3.8, 3.5, 2.6, -Math.PI / 2);
      addSofa(-3.6, -4.8, 2.8, 0);
      addMesh(new RoundedBoxGeometry(2.3, 0.7, 2.8, 3, 0.12), accentMat, 4.2, 0.35, -5.5, 2.3, 2.8);
      registerInteract('apt-bar', 'Penthouse Espresso Bar', 'Drink Espresso', 'Free 14s Stamina Boost', 'snack_boost', -3.6, -3.0);
      registerInteract('apt-closet', 'Penthouse Closet', 'Change Outfit', 'Switch outfit & clear BOLO', 'change_outfit', 2.4, -5.5);
      registerInteract('apt-safe', 'Penthouse Safe', 'Collect Rent Dividend', '+$100 Bonus', 'cash_bonus', 4.8, 3.5, 2.6, 25);
      break;
    }

    case 'hospital': {
      zones.length = 0;
      zones.push(
        { label: 'Reception & Waiting', minX: ox - halfW, maxX: ox + halfW, minZ: oz + 2.0, maxZ: oz + halfD },
        { label: 'Emergency Department', minX: ox - halfW, maxX: ox - 2.6, minZ: oz - halfD, maxZ: oz + 2.0 },
        { label: 'Examination Room 1', minX: ox + 2.6, maxX: ox + halfW, minZ: oz - 5.2, maxZ: oz + 2.0 },
        { label: 'Examination Room 2', minX: ox + 2.6, maxX: ox + halfW, minZ: oz - halfD, maxZ: oz - 5.2 },
        { label: 'Medical Corridor & Pharmacy', minX: ox - 2.6, maxX: ox + 2.6, minZ: oz - halfD, maxZ: oz + 2.0 },
      );

      const tealScrubMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.55 }));
      const sheetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
      const ecgScreenMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x10b981,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        }),
      );
      const erGlowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 0.95,
          roughness: 0.3,
        }),
      );
      const plantGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 }));

      // 1. Curved Partition Walls Separating Waiting Area, Emergency Department & Examination Rooms
      // Front separating walls at z = 2.0 (leaving wide 5.2m central corridor at x = -2.6..+2.6)
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, -7.3, ceilingH * 0.44, 2.0, 9.4, 0.34);
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, 7.3, ceilingH * 0.44, 2.0, 9.4, 0.34);
      addMesh(new RoundedBoxGeometry(5.6, 0.55, 0.32, 2, 0.05), trimMat, 0, ceilingH - 0.28, 2.0);
      // Observation glass bands along waiting/ward wall
      addMesh(new RoundedBoxGeometry(5.2, 1.35, 0.32, 2, 0.05), glassMat, -7.3, 2.1, 2.0);
      addMesh(new RoundedBoxGeometry(5.2, 1.35, 0.32, 2, 0.05), glassMat, 7.3, 2.1, 2.0);

      // West ER Corridor Wall (x = -2.6) with 3.2m wide Emergency Department doorway (z = -2.2..+1.0)
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 10.8, 2, 0.05), wallMat, -2.6, ceilingH * 0.44, -7.6, 0.34, 10.8);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 1.0, 2, 0.05), wallMat, -2.6, ceilingH * 0.44, 1.5, 0.34, 1.0);
      addMesh(new RoundedBoxGeometry(0.32, 0.9, 3.6, 2, 0.05), erGlowMat, -2.6, 3.25, -0.6); // Glowing ER Door Header

      // East Exam Wing Corridor Wall (x = +2.6) with Exam Room 1 (z = -2.2..+1.0) & Exam Room 2 (z = -10.2..-7.0) doorways
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 2.8, 2, 0.05), wallMat, 2.6, ceilingH * 0.44, -11.6, 0.34, 2.8);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 4.8, 2, 0.05), wallMat, 2.6, ceilingH * 0.44, -4.6, 0.34, 4.8);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 1.0, 2, 0.05), wallMat, 2.6, ceilingH * 0.44, 1.5, 0.34, 1.0);
      addMesh(new RoundedBoxGeometry(0.32, 0.75, 3.6, 2, 0.05), trimMat, 2.6, 3.2, -0.6);
      addMesh(new RoundedBoxGeometry(0.32, 0.75, 3.6, 2, 0.05), trimMat, 2.6, 3.2, -8.6);

      // Divider between Exam Room 1 and Exam Room 2 at z = -5.2
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, 7.3, ceilingH * 0.44, -5.2, 9.4, 0.34);

      // 2. Reception & Waiting Areas (South Lobby)
      addCounter(0, 5.4, 5.4, 1.2, trimMat);
      // Reception monitors, Red Cross desk crest & sanitizer bottle
      [-1.1, 1.1].forEach((mx) => {
        addMesh(new RoundedBoxGeometry(0.62, 0.42, 0.08, 2, 0.025), ecgScreenMat, mx, 1.32, 5.25);
        addMesh(new THREE.CylinderGeometry(0.05, 0.08, 0.24, 10), steelMat, mx, 1.12, 5.25);
      });
      addMesh(new RoundedBoxGeometry(0.2, 0.56, 0.08, 2, 0.02), erGlowMat, 0, 0.55, 6.03);
      addMesh(new RoundedBoxGeometry(0.56, 0.2, 0.08, 2, 0.02), erGlowMat, 0, 0.55, 6.03);

      // Left & Right Waiting Room Lounges (benches, coffee tables, potted plants)
      addSofa(-8.6, 7.6, 3.8, Math.PI / 2);
      addSofa(8.6, 7.6, 3.8, -Math.PI / 2);
      [-6.2, 6.2].forEach((tx) => {
        addMesh(new RoundedBoxGeometry(0.95, 0.42, 1.7, 3, 0.1), woodMat, tx, 0.21, 7.6, 0.95, 1.7);
        addMesh(new RoundedBoxGeometry(0.38, 0.04, 0.28, 2, 0.015), accentMat, tx, 0.44, 7.4);
      });
      [
        [-10.4, 11.2],
        [10.4, 11.2],
      ].forEach(([px, pz]) => {
        addMesh(new THREE.CylinderGeometry(0.38, 0.28, 0.58, 12), trimMat, px, 0.29, pz, 0.75, 0.75);
        addMesh(new THREE.SphereGeometry(0.52, 12, 10), plantGreenMat, px, 0.92, pz);
      });

      // Helper for realistic curved Hospital Beds + ECG monitor + IV drip stand
      const addHospitalBed = (bx: number, bz: number, blanketMat: THREE.Material) => {
        // Bed frame & curved side rails
        addMesh(new RoundedBoxGeometry(2.9, 0.42, 1.5, 3, 0.12), steelMat, bx, 0.36, bz, 2.9, 1.5);
        addMesh(new RoundedBoxGeometry(2.74, 0.26, 1.36, 3, 0.1), sheetMat, bx, 0.68, bz);
        addMesh(new RoundedBoxGeometry(1.78, 0.28, 1.38, 3, 0.1), blanketMat, bx + 0.38, 0.7, bz);
        // Pillow at West/head end or East/head end
        const pillowX = bx < 0 ? bx - 0.96 : bx + 0.96;
        addMesh(new RoundedBoxGeometry(0.54, 0.16, 0.94, 3, 0.07), sheetMat, pillowX, 0.88, bz);
        [-0.74, 0.74].forEach((rz) => {
          addMesh(new THREE.CapsuleGeometry(0.032, 1.6, 4, 8), steelMat, bx, 0.86, bz + rz).rotation.z = Math.PI / 2;
        });
        // Bedside ECG vital monitor & IV pole
        const equipX = bx < 0 ? bx - 1.55 : bx + 1.55;
        addMesh(new RoundedBoxGeometry(0.55, 1.15, 0.55, 3, 0.08), steelMat, equipX, 0.58, bz - 1.15, 0.55, 0.55);
        addMesh(new RoundedBoxGeometry(0.42, 0.34, 0.18, 2, 0.04), ecgScreenMat, equipX, 1.34, bz - 1.15);
        addMesh(new THREE.CylinderGeometry(0.028, 0.04, 1.9, 8), steelMat, equipX, 0.95, bz + 1.05);
        addMesh(new THREE.CapsuleGeometry(0.06, 0.14, 4, 8), glassMat, equipX, 1.72, bz + 0.94);
      };

      // 3. Emergency Department (West Wing): 2 Trauma Gurneys & Crash Cart
      addHospitalBed(-8.8, -2.8, accentMat);
      addHospitalBed(-8.8, -8.6, accentMat);
      // Crash Cart / Defibrillator
      addMesh(new RoundedBoxGeometry(1.05, 0.96, 0.8, 3, 0.08), accentMat, -5.6, 0.48, -5.8, 1.05, 0.8);
      addMesh(new RoundedBoxGeometry(0.55, 0.32, 0.38, 2, 0.05), ecgScreenMat, -5.6, 1.12, -5.8);

      // 4. Examination Rooms (East Wing): Exam Room 1 & Exam Room 2
      addHospitalBed(8.8, -1.6, tealScrubMat);
      // Overhead articulated exam lamp & doctor stool in Exam Room 1
      addMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), cushionMat, 7.6, 0.48, -3.4, 0.55, 0.55);
      addMesh(new THREE.CylinderGeometry(0.05, 0.22, 0.42, 10), steelMat, 7.6, 0.21, -3.4);
      addMesh(new THREE.CylinderGeometry(0.18, 0.36, 0.22, 14), ceilingLightMat, 8.8, 2.45, -1.6);
      addCounter(10.8, 0.5, 1.0, 2.4, steelMat);

      addHospitalBed(8.8, -9.0, tealScrubMat);
      // Curved MRI/Diagnostic Ring Scanner in Exam Room 2
      addMesh(new THREE.TorusGeometry(1.1, 0.24, 10, 24), steelMat, 5.2, 1.35, -11.4, 2.4, 0.9);
      addCounter(10.8, -6.8, 1.0, 2.2, steelMat);

      // 5. North Medical Corridor Pharmacy
      addCounter(0, -11.6, 3.8, 1.1, tealScrubMat);
      addMesh(new RoundedBoxGeometry(3.4, 2.2, 0.32, 3, 0.06), glassMat, 0, 1.75, -12.5);

      // Interactive Medical Stations
      registerInteract('hosp-desk', 'Medical Reception Desk', 'Check In & Clear Heat', 'Clear Wanted Record', 'clear_wanted', 0, 6.8, 2.8, 20);
      registerInteract('hosp-er', 'Emergency Trauma Bay', 'Emergency Treatment', 'Full Stamina & Turbo Boost', 'heal_rest', -5.2, -2.8, 2.8, 10);
      registerInteract('hosp-bed', 'Hospital Bed · Exam Room 1', 'Rest & Recover', 'Full Medical Recovery', 'heal_rest', 6.2, -1.6, 2.8, 10);
      registerInteract('hosp-pharmacy', 'Hospital Pharmacy', 'Grab Medkit ($25)', 'Extended 14s Stamina Boost', 'snack_boost', 0, -10.1, 2.6, 10);

      // 6. Animated Doctors, Nurses & Patients inside the Hospital
      const spawnInteriorNpc = (
        lx: number,
        lz: number,
        yaw: number,
        role: 'doctor' | 'nurse' | 'patient',
        shirt: number,
        shorts: number,
        skin: number,
        hair: number,
        idx: number,
      ): NpcPerson => {
        const npc = buildNpcPersonFromSpec(
          textures,
          { x: ox + lx, z: oz + lz, axis: 'idle', minBound: 0, maxBound: 0, speed: 0, shirt, shorts, skin, hair, hat: false, yaw, role },
          idx,
        );
        npc.root.position.set(ox + lx, oy, oz + lz);
        npc.root.rotation.y = yaw;
        group.add(npc.root);
        return npc;
      };

      // A. Receptionist Nurse behind front desk (faces +Z toward arriving visitors)
      const receptionNurse = spawnInteriorNpc(0, 4.1, 0, 'nurse', 0x2ca6a4, 0x1e4d6b, 0xe0ae8a, 0x3b2316, 1);

      // B. Seated Waiting Room Patients (hips bent seated onto waiting benches)
      const waitPatient1 = spawnInteriorNpc(-8.4, 6.9, Math.PI / 2, 'patient', 0x93c5fd, 0x64748b, 0xd49a73, 0x261a14, 2);
      const waitPatient2 = spawnInteriorNpc(-8.4, 8.3, Math.PI / 2, 'patient', 0xa5f3fc, 0x475569, 0xb87b56, 0x1a1412, 3);
      const waitPatient3 = spawnInteriorNpc(8.4, 7.6, -Math.PI / 2, 'patient', 0xbae6fd, 0x64748b, 0xe3b18d, 0x5c3e26, 4);
      [waitPatient1, waitPatient2, waitPatient3].forEach((wp) => {
        wp.hips.position.y = 0.56;
        wp.leftLeg.rotation.x = -1.38;
        wp.rightLeg.rotation.x = -1.38;
      });

      // C. Patients resting on ER Trauma Bed 1 & Exam Room 2 Bed
      const erPatient = spawnInteriorNpc(-8.8, -2.8, Math.PI / 2, 'patient', 0x93c5fd, 0x64748b, 0xd9a17a, 0x2a1d15, 5);
      erPatient.hips.position.set(-0.3, 0.9, 0);
      erPatient.hips.rotation.x = -Math.PI / 2;
      erPatient.root.children[0].visible = false; // hide standing contact shadow while on bed

      const examPatient2 = spawnInteriorNpc(8.8, -9.0, -Math.PI / 2, 'patient', 0xa5f3fc, 0x475569, 0xc98c66, 0x181312, 6);
      examPatient2.hips.position.set(-0.3, 0.9, 0);
      examPatient2.hips.rotation.x = -Math.PI / 2;
      examPatient2.root.children[0].visible = false;

      // D. Walking & Examining Medical Staff (ER Doctor + Rounds Nurse + Exam Room 2 Doctor)
      const erDoctor = spawnInteriorNpc(-6.4, -2.8, -Math.PI / 2, 'doctor', 0xf8fafc, 0x1e3a5f, 0xd49a73, 0x1e1815, 7);
      const wardNurse = spawnInteriorNpc(1.1, 1.4, Math.PI, 'nurse', 0x0284c7, 0x1e3a5f, 0xe0af8c, 0x4a2f1d, 8);
      const examDoctor2 = spawnInteriorNpc(6.6, -9.0, Math.PI / 2, 'doctor', 0xf8fafc, 0x334155, 0xb0754f, 0x141110, 9);

      const erWaypoints = [
        { x: ox - 6.4, z: oz - 2.8, inspectYaw: -Math.PI / 2 },
        { x: ox - 6.4, z: oz - 8.6, inspectYaw: -Math.PI / 2 },
      ];
      let erWpIdx = 0;
      let erPause = 2.8;

      const nurseWaypoints = [
        { x: ox + 1.1, z: oz + 1.4, inspectYaw: 0 },
        { x: ox + 0.2, z: oz - 0.8, inspectYaw: Math.PI / 2 },
        { x: ox + 6.4, z: oz - 1.6, inspectYaw: Math.PI / 2 },
        { x: ox + 0.4, z: oz - 1.2, inspectYaw: Math.PI },
        { x: ox + 0.4, z: oz - 8.6, inspectYaw: Math.PI / 2 },
        { x: ox + 6.4, z: oz - 8.2, inspectYaw: Math.PI / 2 },
        { x: ox + 0.4, z: oz - 8.6, inspectYaw: 0 },
      ];
      let nurseWpIdx = 2;
      let nursePause = 1.6;

      const stepPatrolStaff = (
        npc: NpcPerson,
        waypoints: Array<{ x: number; z: number; inspectYaw: number }>,
        wpIdx: number,
        pauseLeft: number,
        speed: number,
        dt: number,
        elapsed: number,
      ): { wpIdx: number; pauseLeft: number } => {
        const wp = waypoints[wpIdx];
        if (pauseLeft > 0) {
          const nextPause = Math.max(0, pauseLeft - dt);
          let dYaw = wp.inspectYaw - npc.yaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          npc.yaw += dYaw * Math.min(1, dt * 6);
          npc.root.rotation.y = npc.yaw;
          // Medical chart & stethoscope inspection animation
          npc.leftLeg.rotation.x = THREE.MathUtils.damp(npc.leftLeg.rotation.x, 0, 8, dt);
          npc.rightLeg.rotation.x = THREE.MathUtils.damp(npc.rightLeg.rotation.x, 0, 8, dt);
          npc.leftArm.rotation.x = THREE.MathUtils.damp(npc.leftArm.rotation.x, -0.45 + Math.sin(elapsed * 3.1) * 0.14, 8, dt);
          npc.rightArm.rotation.x = THREE.MathUtils.damp(npc.rightArm.rotation.x, -0.78 + Math.cos(elapsed * 2.6) * 0.12, 8, dt);
          npc.torso.rotation.x = THREE.MathUtils.damp(npc.torso.rotation.x, 0.11, 6, dt);
          npc.head.rotation.x = Math.sin(elapsed * 2.2) * 0.08 + 0.08;
          if (nextPause <= 0) {
            return { wpIdx: (wpIdx + 1) % waypoints.length, pauseLeft: 0 };
          }
          return { wpIdx, pauseLeft: nextPause };
        }

        const dx = wp.x - npc.x;
        const dz = wp.z - npc.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22) {
          return { wpIdx, pauseLeft: 3.0 };
        }
        const step = Math.min(dist, speed * dt);
        npc.x += (dx / dist) * step;
        npc.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        let dYaw = targetYaw - npc.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        npc.yaw += dYaw * Math.min(1, dt * 7);
        npc.phase += dt * speed * 3.2;

        const swing = Math.sin(npc.phase) * 0.52;
        npc.leftLeg.rotation.x = swing;
        npc.rightLeg.rotation.x = -swing;
        npc.leftArm.rotation.x = -swing * 0.65;
        npc.rightArm.rotation.x = THREE.MathUtils.damp(npc.rightArm.rotation.x, -0.35 + swing * 0.25, 8, dt);
        npc.torso.rotation.x = THREE.MathUtils.damp(npc.torso.rotation.x, 0.03, 6, dt);
        npc.head.rotation.x = 0;
        npc.root.position.set(npc.x, oy, npc.z);
        npc.root.rotation.y = npc.yaw;
        return { wpIdx, pauseLeft: 0 };
      };

      customInteriorUpdate = (dt: number, elapsed: number, playerX: number, playerZ: number) => {
        // 1. Animate ER Doctor & Rounds Nurse walking + examining patients
        const erState = stepPatrolStaff(erDoctor, erWaypoints, erWpIdx, erPause, 1.25, dt, elapsed);
        erWpIdx = erState.wpIdx;
        erPause = erState.pauseLeft;

        const nurseState = stepPatrolStaff(wardNurse, nurseWaypoints, nurseWpIdx, nursePause, 1.35, dt, elapsed);
        nurseWpIdx = nurseState.wpIdx;
        nursePause = nurseState.pauseLeft;

        // 2. Exam Room 2 Doctor continuous bedside checkup animation
        examDoctor2.torso.rotation.x = 0.1 + Math.sin(elapsed * 1.8) * 0.03;
        examDoctor2.rightArm.rotation.x = -0.82 + Math.sin(elapsed * 2.9) * 0.14;
        examDoctor2.leftArm.rotation.x = -0.42 + Math.cos(elapsed * 2.2) * 0.1;
        examDoctor2.head.rotation.y = Math.sin(elapsed * 1.1) * 0.18;

        // 3. Reception Nurse faces approaching player & gestures/types
        const distToDesk = Math.hypot(playerX - receptionNurse.x, playerZ - receptionNurse.z);
        const targetDeskYaw = distToDesk < 6.0 ? Math.atan2(playerX - receptionNurse.x, playerZ - receptionNurse.z) : 0;
        let dDesk = targetDeskYaw - receptionNurse.yaw;
        while (dDesk > Math.PI) dDesk -= Math.PI * 2;
        while (dDesk < -Math.PI) dDesk += Math.PI * 2;
        receptionNurse.yaw += dDesk * Math.min(1, dt * 6);
        receptionNurse.root.rotation.y = receptionNurse.yaw;
        receptionNurse.rightArm.rotation.x = distToDesk < 4.5 ? -1.05 + Math.sin(elapsed * 6.5) * 0.18 : -0.58 + Math.sin(elapsed * 4.2) * 0.1;
        receptionNurse.leftArm.rotation.x = -0.5 + Math.cos(elapsed * 3.8) * 0.08;

        // 4. Waiting Room & Bed Patients breathing / idle head motion
        [waitPatient1, waitPatient2, waitPatient3].forEach((wp, idx) => {
          wp.head.rotation.y = Math.sin(elapsed * 0.8 + idx * 1.7) * 0.22;
          wp.torso.rotation.x = Math.sin(elapsed * 1.6 + idx) * 0.025;
        });
        erPatient.torso.scale.z = 1 + Math.sin(elapsed * 2.1) * 0.035;
        examPatient2.torso.scale.z = 1 + Math.sin(elapsed * 1.9 + 1.1) * 0.035;

        // 5. Pulse bedside ECG monitors gently
        ecgScreenMat.emissiveIntensity = 0.65 + Math.max(0, Math.sin(elapsed * 5.2)) * 0.45;
      };
      break;
    }

    case 'police': {
      zones.length = 0;
      zones.push(
        { label: 'Reception & Public Lobby', minX: ox - halfW, maxX: ox + halfW, minZ: oz + 2.0, maxZ: oz + halfD },
        { label: 'Detective & Chief Offices', minX: ox - halfW, maxX: ox - 2.6, minZ: oz - 5.2, maxZ: oz + 2.0 },
        { label: 'Holding Cells & Lockers', minX: ox - halfW, maxX: ox - 2.6, minZ: oz - halfD, maxZ: oz - 5.2 },
        { label: 'Briefing & Meeting Room', minX: ox + 2.6, maxX: ox + halfW, minZ: oz - halfD, maxZ: oz + 2.0 },
        { label: 'Precinct Corridor & Dispatch', minX: ox - 2.6, maxX: ox + 2.6, minZ: oz - halfD, maxZ: oz + 2.0 },
      );

      const monitorGlowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.78,
          roughness: 0.25,
        }),
      );
      const policeRedGlowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 0.85,
          roughness: 0.3,
        }),
      );
      const plantGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 }));

      // 1. Curved Partition Walls Separating Lobby, Office Rooms, Holding Cells & Meeting Room
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, -7.3, ceilingH * 0.44, 2.0, 9.4, 0.34);
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, 7.3, ceilingH * 0.44, 2.0, 9.4, 0.34);
      addMesh(new RoundedBoxGeometry(5.6, 0.55, 0.32, 2, 0.05), trimMat, 0, ceilingH - 0.28, 2.0);
      addMesh(new RoundedBoxGeometry(5.4, 1.35, 0.32, 2, 0.05), glassMat, -7.3, 2.1, 2.0);
      addMesh(new RoundedBoxGeometry(5.4, 1.35, 0.32, 2, 0.05), glassMat, 7.3, 2.1, 2.0);

      // West Wing Corridor Wall (x = -2.6): Office Doorway (z = -2.2..+1.0) & Holding/Locker Doorway (z = -10.2..-7.0)
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 2.8, 2, 0.05), wallMat, -2.6, ceilingH * 0.44, -11.6, 0.34, 2.8);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 4.8, 2, 0.05), wallMat, -2.6, ceilingH * 0.44, -4.6, 0.34, 4.8);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 1.0, 2, 0.05), wallMat, -2.6, ceilingH * 0.44, 1.5, 0.34, 1.0);
      addMesh(new RoundedBoxGeometry(0.32, 0.72, 3.6, 2, 0.05), trimMat, -2.6, 3.2, -0.6);
      addMesh(new RoundedBoxGeometry(0.32, 0.72, 3.6, 2, 0.05), trimMat, -2.6, 3.2, -8.6);

      // Divider between Office Rooms & Holding Cells at z = -5.2
      addMesh(new RoundedBoxGeometry(9.4, ceilingH * 0.88, 0.28, 2, 0.05), wallMat, -7.3, ceilingH * 0.44, -5.2, 9.4, 0.34);
      // Glass partition between Detective Office & Chief's Office at z = -1.7 (wide pass-through on east side)
      addMesh(new RoundedBoxGeometry(5.2, 2.6, 0.22, 2, 0.04), glassMat, -9.2, 1.3, -1.7, 5.2, 0.26);

      // East Wing Corridor Wall (x = +2.6): Briefing & Meeting Room wide doorway (z = -6.8..-3.4)
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 6.2, 2, 0.05), wallMat, 2.6, ceilingH * 0.44, -9.9, 0.34, 6.2);
      addMesh(new RoundedBoxGeometry(0.28, ceilingH * 0.88, 5.4, 2, 0.05), wallMat, 2.6, ceilingH * 0.44, -0.7, 0.34, 5.4);
      addMesh(new RoundedBoxGeometry(0.32, 0.72, 3.8, 2, 0.05), trimMat, 2.6, 3.2, -5.1);

      // 2. Police Reception Desk & Public Lobby (South Zone)
      addCounter(0, 5.4, 5.8, 1.2, trimMat);
      addMesh(new RoundedBoxGeometry(5.4, 1.4, 0.14, 2, 0.04), glassMat, 0, 1.85, 5.85);
      // Gold precinct shield emblem & dual dispatch terminals on Reception desk
      addMesh(new THREE.CylinderGeometry(0.34, 0.26, 0.08, 16), goldMat, 0, 0.56, 6.02).rotation.x = Math.PI / 2;
      [-1.25, 1.25].forEach((mx) => {
        addMesh(new RoundedBoxGeometry(0.62, 0.42, 0.08, 2, 0.025), monitorGlowMat, mx, 1.32, 5.18);
        addMesh(new THREE.CylinderGeometry(0.05, 0.08, 0.24, 10), steelMat, mx, 1.12, 5.18);
      });

      // Civilian waiting benches, coffee tables & lobby plants
      addSofa(-8.6, 7.8, 3.8, Math.PI / 2);
      addSofa(8.6, 7.8, 3.8, -Math.PI / 2);
      [-6.2, 6.2].forEach((tx) => {
        addMesh(new RoundedBoxGeometry(0.95, 0.42, 1.7, 3, 0.1), woodMat, tx, 0.21, 7.8, 0.95, 1.7);
      });
      [
        [-10.5, 11.3],
        [10.5, 11.3],
      ].forEach(([px, pz]) => {
        addMesh(new THREE.CylinderGeometry(0.38, 0.28, 0.58, 12), trimMat, px, 0.29, pz, 0.75, 0.75);
        addMesh(new THREE.SphereGeometry(0.52, 12, 10), plantGreenMat, px, 0.92, pz);
      });

      // 3. West Wing Office Rooms (Detective Office & Chief's Office)
      const addOfficeDesk = (dx: number, dz: number) => {
        addCounter(dx, dz, 2.8, 1.15, woodMat);
        addMesh(new RoundedBoxGeometry(0.62, 0.42, 0.08, 2, 0.025), monitorGlowMat, dx - 0.5, 1.28, dz - 0.15);
        addMesh(new RoundedBoxGeometry(0.62, 0.42, 0.08, 2, 0.025), monitorGlowMat, dx + 0.5, 1.28, dz - 0.15);
        // Curved office swivel chair
        addMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), cushionMat, dx, 0.52, dz - 1.05, 0.56, 0.56);
        addMesh(new RoundedBoxGeometry(0.52, 0.62, 0.14, 3, 0.05), cushionMat, dx, 0.88, dz - 1.3);
      };
      addOfficeDesk(-8.6, 0.2);
      addOfficeDesk(-8.6, -3.2);
      // Evidence & case filing cabinets along West Wall
      [-3.8, -0.4].forEach((fz) => {
        addMesh(new RoundedBoxGeometry(0.9, 1.9, 1.4, 3, 0.08), steelMat, -11.35, 0.95, fz, 0.9, 1.4);
      });

      // 4. Holding Cells & Officer Lockers (Northwest Zone)
      for (let bx = -10.8; bx <= -4.4; bx += 0.64) {
        addMesh(new THREE.CylinderGeometry(0.045, 0.045, 3.3, 8), steelMat, bx, 1.65, -9.2);
      }
      addBoxCollider(-7.6, -9.2, 6.8, 0.35);
      addSofa(-7.6, -11.5, 3.4, 0);
      addMesh(new RoundedBoxGeometry(2.6, 2.2, 0.85, 3, 0.08), trimMat, -9.8, 1.1, -6.4, 2.6, 0.85);

      // 5. Tactical Briefing & Meeting Room (East Wing)
      // Curved Conference Table & 6 Swivel Chairs
      addMesh(new RoundedBoxGeometry(3.2, 0.16, 6.2, 4, 0.07), woodMat, 7.6, 0.82, -5.2, 3.2, 6.2);
      addMesh(new THREE.CylinderGeometry(0.45, 0.55, 0.74, 14), steelMat, 7.6, 0.37, -3.4);
      addMesh(new THREE.CylinderGeometry(0.45, 0.55, 0.74, 14), steelMat, 7.6, 0.37, -7.0);
      [-3.4, -5.2, -7.0].forEach((cz) => {
        addMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), cushionMat, 5.4, 0.52, cz, 0.56, 0.56);
        addMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), cushionMat, 9.8, 0.52, cz, 0.56, 0.56);
      });
      // Briefing Podium & Tactical City Map Screen on East Wall
      addMesh(new RoundedBoxGeometry(1.1, 1.18, 0.8, 3, 0.08), trimMat, 7.6, 0.59, -0.6, 1.1, 0.8);
      addMesh(new RoundedBoxGeometry(0.22, 2.4, 5.6, 3, 0.06), monitorGlowMat, 11.75, 2.1, -5.2);
      addMesh(new RoundedBoxGeometry(0.26, 0.3, 0.3, 2, 0.04), policeRedGlowMat, 11.72, 2.35, -4.2);
      addMesh(new RoundedBoxGeometry(0.26, 0.3, 0.3, 2, 0.04), goldMat, 11.72, 1.85, -6.1);

      // 6. North Corridor Break & Dispatch Station
      addCounter(0, -11.6, 4.2, 1.1, steelMat);

      // Interactive Precinct Stations (Dialogue, Missions, Wanted Management, Locker, Coffee)
      registerInteract(
        'pd-desk',
        'Precinct Reception Desk (Sgt. Vance)',
        'Talk to Sergeant / Wanted & Missions',
        'Dialogue · Clear Wanted · Missions',
        'police_desk_dialogue',
        0,
        6.9,
        3.0,
        1,
      );
      registerInteract(
        'pd-meeting',
        'Briefing Room Table (Capt. Morales)',
        'Join Briefing / Start Police Mission',
        'Patrol Missions · Dialogue',
        'police_briefing_dialogue',
        6.4,
        -1.2,
        3.0,
        1,
      );
      registerInteract(
        'pd-office',
        'Detective Office (Det. Reyes)',
        'Inspect Case Files & Clear Heat',
        'Detective Dialogue · Case Dispatch',
        'police_detective_dialogue',
        -6.6,
        0.5,
        2.9,
        1,
      );
      registerInteract('pd-coffee', 'Precinct Break Bar', 'Grab Officer Coffee', 'Free 14s Stamina Boost', 'snack_boost', 0, -10.1, 2.6, 10);
      registerInteract('pd-locker', 'Officer Locker Bay', 'Change Outfit', 'Switch Outfit & Clear BOLO', 'change_outfit', -6.8, -6.8, 2.6, 10);

      // 7. Animated Police Officers, Detective & Civilians inside the Precinct
      const spawnPdNpc = (
        lx: number,
        lz: number,
        yaw: number,
        role: 'police_officer' | 'detective' | 'civilian',
        shirt: number,
        shorts: number,
        skin: number,
        hair: number,
        idx: number,
      ): NpcPerson => {
        const npc = buildNpcPersonFromSpec(
          textures,
          { x: ox + lx, z: oz + lz, axis: 'idle', minBound: 0, maxBound: 0, speed: 0, shirt, shorts, skin, hair, hat: false, yaw, role },
          idx,
        );
        npc.root.position.set(ox + lx, oy, oz + lz);
        npc.root.rotation.y = yaw;
        group.add(npc.root);
        return npc;
      };

      // Desk Sergeant behind front Reception Counter
      const deskSgt = spawnPdNpc(0, 4.15, 0, 'police_officer', 0x1d4070, 0x102036, 0xd49a73, 0x241913, 1);
      // Lobby Civilians (one filing a report near desk, one seated on waiting bench)
      const lobbyCivilian = spawnPdNpc(2.2, 6.8, -0.45, 'civilian', 0xe87b54, 0x264459, 0xe0ae8a, 0x52341f, 2);
      const waitCivilian = spawnPdNpc(-8.4, 7.8, Math.PI / 2, 'civilian', 0x4ca8e0, 0x1f2e3b, 0xb87b56, 0x1a1412, 3);
      waitCivilian.hips.position.y = 0.56;
      waitCivilian.leftLeg.rotation.x = -1.38;
      waitCivilian.rightLeg.rotation.x = -1.38;

      // Detective inside West Office Room
      const officeDetective = spawnPdNpc(-6.8, -0.8, 0.55, 'detective', 0x334155, 0x1e293b, 0xc98c66, 0x1b1512, 4);

      // Captain & Seated Officers in East Tactical Briefing / Meeting Room
      const briefingCaptain = spawnPdNpc(7.6, -1.6, Math.PI, 'police_officer', 0x162f52, 0x102036, 0xd9a27b, 0x291d16, 5);
      const meetingOfficer = spawnPdNpc(5.4, -5.2, Math.PI / 2, 'police_officer', 0x1d4070, 0x102036, 0xa86f4c, 0x141110, 6);
      meetingOfficer.hips.position.y = 0.56;
      meetingOfficer.leftLeg.rotation.x = -1.38;
      meetingOfficer.rightLeg.rotation.x = -1.38;
      const meetingAdvisor = spawnPdNpc(9.8, -5.2, -Math.PI / 2, 'civilian', 0xf4f1ea, 0x242830, 0xe3b18d, 0x5c3e26, 7);
      meetingAdvisor.hips.position.y = 0.56;
      meetingAdvisor.leftLeg.rotation.x = -1.38;
      meetingAdvisor.rightLeg.rotation.x = -1.38;

      // Patrol Officer walking central precinct hallway
      const corridorOfficer = spawnPdNpc(0, -6.5, 0, 'police_officer', 0x1d4070, 0x102036, 0xc2855d, 0x211813, 8);
      let pdWalkZ = -6.5;
      let pdWalkDir = 1;

      customInteriorUpdate = (dt: number, elapsed: number, playerX: number, playerZ: number) => {
        const pxLocal = playerX - ox;
        const pzLocal = playerZ - oz;

        // 1. Desk Sergeant tracks visitor and greets
        const distDesk = Math.hypot(pxLocal - 0, pzLocal - 6.6);
        const sgtTargetYaw = distDesk < 4.8 ? Math.atan2(pxLocal, Math.max(0.4, pzLocal - 4.15)) : 0;
        let dSgt = sgtTargetYaw - deskSgt.yaw;
        while (dSgt > Math.PI) dSgt -= Math.PI * 2;
        while (dSgt < -Math.PI) dSgt += Math.PI * 2;
        deskSgt.yaw += dSgt * Math.min(1, dt * 6);
        deskSgt.root.rotation.y = deskSgt.yaw;
        deskSgt.rightArm.rotation.x = distDesk < 4.8 ? -1.15 + Math.sin(elapsed * 5.8) * 0.16 : -0.4 + Math.sin(elapsed * 2.8) * 0.08;
        deskSgt.head.rotation.y = Math.sin(elapsed * 1.1) * 0.16;

        // 2. Detective tracks visitor in Office Room
        const distOff = Math.hypot(pxLocal + 6.8, pzLocal + 0.8);
        const detTargetYaw = distOff < 4.6 ? Math.atan2(pxLocal + 6.8, pzLocal + 0.8) : 0.55;
        let dDet = detTargetYaw - officeDetective.yaw;
        while (dDet > Math.PI) dDet -= Math.PI * 2;
        while (dDet < -Math.PI) dDet += Math.PI * 2;
        officeDetective.yaw += dDet * Math.min(1, dt * 5);
        officeDetective.root.rotation.y = officeDetective.yaw;
        officeDetective.rightArm.rotation.x = -0.68 + Math.sin(elapsed * 3.4) * 0.12;
        officeDetective.head.rotation.y = Math.sin(elapsed * 1.3 + 0.6) * 0.18;

        // 3. Briefing Captain leads tactical meeting, seated staff nod along
        const distMeet = Math.hypot(pxLocal - 7.6, pzLocal + 1.6);
        const capTargetYaw = distMeet < 4.2 ? Math.atan2(pxLocal - 7.6, pzLocal + 1.6) : Math.PI;
        let dCap = capTargetYaw - briefingCaptain.yaw;
        while (dCap > Math.PI) dCap -= Math.PI * 2;
        while (dCap < -Math.PI) dCap += Math.PI * 2;
        briefingCaptain.yaw += dCap * Math.min(1, dt * 5);
        briefingCaptain.root.rotation.y = briefingCaptain.yaw;
        briefingCaptain.rightArm.rotation.x = -0.95 + Math.sin(elapsed * 3.2) * 0.25;
        briefingCaptain.leftArm.rotation.x = -0.45 + Math.cos(elapsed * 2.4) * 0.12;
        meetingOfficer.head.rotation.x = Math.sin(elapsed * 2.1) * 0.12;
        meetingAdvisor.head.rotation.y = Math.sin(elapsed * 1.4 + 0.8) * 0.2;

        // 4. Lobby civilians idle & head turns
        lobbyCivilian.head.rotation.y = Math.sin(elapsed * 1.0 + 0.4) * 0.22;
        lobbyCivilian.rightArm.rotation.x = -0.3 + Math.sin(elapsed * 2.2) * 0.08;
        waitCivilian.head.rotation.y = Math.sin(elapsed * 0.75 + 1.9) * 0.26;

        // 5. Corridor Officer patrolling central hallway with periodic clipboard pause
        const cycle = (elapsed * 0.25) % 4;
        const moving = cycle < 2.8;
        if (moving) {
          pdWalkZ += pdWalkDir * 1.35 * dt;
          if (pdWalkZ > 1.0) {
            pdWalkZ = 1.0;
            pdWalkDir = -1;
          } else if (pdWalkZ < -8.8) {
            pdWalkZ = -8.8;
            pdWalkDir = 1;
          }
        }
        corridorOfficer.root.position.set(ox, oy, oz + pdWalkZ);
        const walkYaw = pdWalkDir > 0 ? 0 : Math.PI;
        let dWalk = walkYaw - corridorOfficer.yaw;
        while (dWalk > Math.PI) dWalk -= Math.PI * 2;
        while (dWalk < -Math.PI) dWalk += Math.PI * 2;
        corridorOfficer.yaw += dWalk * Math.min(1, dt * 6);
        corridorOfficer.root.rotation.y = corridorOfficer.yaw;
        const stride = moving ? Math.sin(elapsed * 6.8) : 0;
        corridorOfficer.leftLeg.rotation.x = stride * 0.48;
        corridorOfficer.rightLeg.rotation.x = -stride * 0.48;
        corridorOfficer.leftArm.rotation.x = -stride * 0.36;
        corridorOfficer.rightArm.rotation.x = moving ? stride * 0.36 : -0.65;
      };
      break;
    }

    case 'supermarket': {
      zones[0].label = 'Checkout Lanes';
      zones[1].label = 'Grocery & Cold Drinks';
      [-4.5, 4.5].forEach((cx) => {
        addCounter(cx, 5.0, 1.4, 3.8, steelMat);
      });
      [-6.0, 0, 6.0].forEach((ax) => {
        addMesh(new RoundedBoxGeometry(1.5, 2.1, 5.6, 2, 0.1), accentMat, ax, 1.05, -5.2, 1.5, 5.6);
      });
      registerInteract('mkt-drinks', 'Chilled Beverage Cooler', 'Buy Fresh Juice ($25)', '14s Stamina & Turbo', 'snack_boost', -2.6, -5.0);
      registerInteract('mkt-self', 'Self-Checkout Kiosk', 'Claim Loyalty Cashback', '+$60 Store Credit', 'cash_bonus', 2.8, 5.0, 2.6, 22);
      registerInteract('mkt-produce', 'Bakery Counter', 'Sample Artisan Snack', 'Free Mini Boost', 'heal_rest', 2.6, -5.0);
      break;
    }

    case 'restaurant': {
      zones[0].label = 'Main Dining Room';
      zones[1].label = 'Open Chef Kitchen';
      addTableSet(-4.2, 3.6);
      addTableSet(4.2, 3.6);
      addCounter(0, -4.6, 6.8, 1.2, steelMat);
      addMesh(new RoundedBoxGeometry(3.2, 1.2, 1.1, 2, 0.08), steelMat, 0, 2.8, -6.5, 3.2, 1.1);
      registerInteract('rest-chef', 'Chef Counter', "Order Chef's Special ($25)", '14s Stamina & Turbo Boost', 'snack_boost', 0, -3.0);
      registerInteract('rest-booth', 'Ocean Booth', 'Relax & Recharge', 'Full Energy Refresh', 'heal_rest', -4.2, 1.8);
      registerInteract('rest-tip', 'Espresso & Tip Jar', 'Sip Espresso', '+$45 Musician Tip Bonus', 'cash_bonus', 4.2, 1.8, 2.6, 22);
      break;
    }

    case 'mall': {
      zones[0].label = 'Grand Atrium Plaza';
      zones[1].label = 'Boutique & Surf Wing';
      addMesh(new THREE.CylinderGeometry(2.2, 2.4, 0.7, 20), trimMat, 0, 0.35, 4.4, 4.4, 4.4);
      addMesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 20), glassMat, 0, 0.72, 4.4);
      addCounter(-5.6, -4.8, 4.0, 1.2, goldMat);
      addCounter(5.6, -4.8, 4.0, 1.2, trimMat);
      addMesh(new RoundedBoxGeometry(0.6, 2.4, 0.25, 2, 0.08), accentMat, -6.4, 1.2, -7.2);
      registerInteract('mall-boutique', 'Designer Fitting Room', 'Change Outfit', 'New Look + Clear BOLO', 'change_outfit', -5.6, -3.1);
      registerInteract('mall-food', 'Food Court Espresso Bar', 'Buy Pretzel & Shake ($25)', '14s Speed & Turbo', 'snack_boost', 5.6, -3.1);
      registerInteract('mall-atrium', 'Atrium Sweepstakes Kiosk', 'Enter Mall Raffle', 'Win $20–$120 Cash', 'lottery', 0, 1.6, 2.6, 14);
      break;
    }

    case 'school': {
      zones[0].label = 'Campus Hall & Trophies';
      zones[1].label = 'Lecture Classroom';
      addMesh(new RoundedBoxGeometry(2.6, 2.1, 0.9, 2, 0.08), goldMat, -4.8, 1.05, 4.0, 2.6, 0.9);
      addCounter(0, -3.4, 2.8, 1.0, woodMat);
      addMesh(new RoundedBoxGeometry(6.8, 2.2, 0.15, 2, 0.04), trimMat, 0, 2.2, -7.8);
      [-3.5, 0, 3.5].forEach((dx) => {
        addCounter(dx, -5.8, 1.4, 0.85, woodMat);
      });
      registerInteract('sch-podium', 'Dean Lecture Podium', 'Claim Study Grant', '+$120 Scholarship Cash', 'cash_bonus', 0, -2.1, 2.6, 25);
      registerInteract('sch-trophy', 'Athletics Trophy Case', 'Inspire Sprint Boost', 'Free Stamina Boost', 'heal_rest', -3.2, 4.0);
      registerInteract('sch-vend', 'Campus Snack Vending', 'Grab Campus Snack ($25)', '14s Turbo Boost', 'snack_boost', 4.6, 4.0);
      break;
    }

    case 'bank': {
      zones[0].label = 'Marble Teller Hall';
      zones[1].label = 'Steel Bullion Vault';
      addCounter(0, 3.4, 7.6, 1.2, goldMat);
      addMesh(new RoundedBoxGeometry(7.2, 1.8, 0.18, 2, 0.04), glassMat, 0, 1.9, 3.4);
      const vaultDoor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.9, 1.9, 0.45, 24)), steelMat);
      vaultDoor.rotation.z = Math.PI / 2;
      vaultDoor.position.set(-3.4, 1.9, -4.4);
      group.add(vaultDoor);
      addBoxCollider(-3.4, -4.4, 0.8, 2.2);
      addMesh(new RoundedBoxGeometry(3.2, 1.2, 1.8, 2, 0.1), goldMat, 0, 0.6, -7.2, 3.2, 1.8);
      registerInteract('bank-teller', 'Bank Teller Window', 'Collect Interest', '+$150 Account Dividend', 'cash_bonus', 0, 1.8, 2.6, 25);
      registerInteract('bank-vault', 'Open Gold Vault', 'Inspect Bullion Reserves', '+$250 Vault Bonus (1★ Heat!)', 'bank_vault', 0, -5.4, 2.8, 30);
      registerInteract('bank-atm', 'Lobby ATM', 'Withdraw Quick Cash', '+$75 Bonus', 'lottery', 5.8, 4.8, 2.6, 15);
      break;
    }

    case 'hotel': {
      zones[0].label = 'Grand Art Deco Lobby';
      zones[1].label = 'Oceanview VIP Suite';
      addCounter(-3.8, 3.6, 3.8, 1.2, goldMat);
      addSofa(3.8, 3.8, 2.8, -Math.PI / 2);
      addMesh(new RoundedBoxGeometry(2.6, 0.72, 3.0, 3, 0.12), accentMat, 0, 0.36, -5.6, 2.6, 3.0);
      registerInteract('htl-concierge', 'Hotel Valet Desk', 'Call VIP Vice GT', 'Summons Supercar outside', 'summon_supercar', -3.8, 2.0);
      registerInteract('htl-suite', 'King VIP Suite', 'Rest in Luxury Suite', 'Full Energy & Refresh', 'heal_rest', 0, -3.4);
      registerInteract('htl-wardrobe', 'Suite Dressing Mirror', 'Change Outfit', 'Switch Coastal Outfit', 'change_outfit', 4.6, -5.4);
      break;
    }

    case 'petrol': {
      zones[0].label = 'Mini-Mart Counter';
      zones[1].label = 'Drinks & Auto Care';
      addCounter(-3.4, 3.0, 3.8, 1.1, accentMat);
      addMesh(new RoundedBoxGeometry(1.4, 2.0, 4.4, 2, 0.08), steelMat, 3.8, -4.6, -4.6); // fixed below
      group.children[group.children.length - 1].position.set(3.8, 1.0, -4.6);
      addBoxCollider(3.8, -4.6, 1.4, 4.4);
      addMesh(new RoundedBoxGeometry(1.4, 2.0, 4.4, 2, 0.08), trimMat, -3.8, 1.0, -4.6, 1.4, 4.4);
      registerInteract('pet-cashier', 'Fuel & Nitro Register', 'Refuel & Tune Up', '100% Fuel + Boost', 'refuel_tune', -3.4, 1.5);
      registerInteract('pet-slush', 'Slushie & Snack Rack', 'Buy Road Snack ($25)', '14s Turbo Boost', 'snack_boost', 2.2, -4.6);
      registerInteract('pet-lotto', 'Lucky Lotto Terminal', 'Play Scratcher ($20)', 'Win up to $120 Cash', 'lottery', 3.6, 4.0, 2.6, 12);
      break;
    }

    case 'showroom': {
      zones[0].label = 'Turntable Gallery';
      zones[1].label = 'VIP Spec Lounge';
      addMesh(new THREE.CylinderGeometry(3.8, 4.1, 0.32, 28), steelMat, 0, 0.16, 2.8, 6.2, 6.2);
      // Display hypercar sculpture on turntable
      addMesh(new RoundedBoxGeometry(2.1, 0.85, 4.5, 4, 0.35), accentMat, 0, 0.82, 2.8);
      addMesh(new RoundedBoxGeometry(1.6, 0.52, 2.0, 3, 0.25), glassMat, 0, 1.32, 2.6);
      addSofa(-4.5, -5.0, 2.8, 0);
      addCounter(3.8, -5.0, 3.4, 1.1, goldMat);
      registerInteract('shw-gt', 'Turntable Hypercar Stand', 'Test Drive Vice GT', 'Spawns Supercar outside', 'summon_supercar', 0, -0.8);
      registerInteract('shw-coupe', 'Coastal Spec Kiosk', 'Test Drive Vice Coupe', 'Spawns Coupe outside', 'summon_coupe', 3.8, -3.4);
      registerInteract('shw-paint', 'Custom Spec Paint Booth', 'Custom Respray ($100)', 'New Color + Clear BOLO', 'respray_vehicle', -4.5, -3.3);
      break;
    }

    case 'garage': {
      zones[0].label = 'Customs Service Bay';
      zones[1].label = 'Lift & Paint Booth';
      addCounter(-4.6, 3.5, 3.4, 1.1, accentMat);
      [-1.8, 1.8].forEach((lx) => {
        addMesh(new THREE.CapsuleGeometry(0.18, 2.6, 4, 8), accentMat, lx, 1.3, -5.0, 0.5, 0.5);
      });
      addMesh(new RoundedBoxGeometry(3.8, 0.22, 4.8, 2, 0.08), steelMat, 0, 1.65, -5.0);
      addMesh(new RoundedBoxGeometry(2.0, 0.85, 4.2, 4, 0.32), goldMat, 0, 2.18, -5.0);
      registerInteract('gar-paint', 'Spray & Respray Console', 'Respray Vehicle ($100)', 'New Paint + Clear BOLO', 'respray_vehicle', -4.6, 2.0);
      registerInteract('gar-lift', 'Hydraulic Tune Lift', 'Full Service & Nitro', '100% Fuel + Speed Boost', 'refuel_tune', 0, -2.5);
      registerInteract('gar-tools', 'Mechanics Coffee Bench', 'Grab Workshop Espresso', 'Free Stamina Boost', 'snack_boost', 4.6, -4.6);
      break;
    }

    case 'railway': {
      zones[0].label = 'Grand Ticket Hall';
      zones[1].label = 'Express Boarding Platform';
      addCounter(-4.6, 3.4, 3.6, 1.2, trimMat);
      addMesh(new RoundedBoxGeometry(6.2, 1.9, 0.25, 2, 0.06), steelMat, 0, 2.6, -7.8);
      addMesh(new RoundedBoxGeometry(5.6, 1.3, 0.28, 2, 0.04), goldMat, 0, 2.6, -7.75);
      addSofa(4.2, 3.8, 2.8, -Math.PI / 2);
      registerInteract('rail-megacity', 'High-Speed Ticket Kiosk', 'Express Rail to Mega City', 'Fast travel (-10km, 0)', 'travel_megacity', -4.6, 1.9);
      registerInteract('rail-village', 'Countryside Rail Desk', 'Express Rail to Village', 'Fast travel (-30km, -20km)', 'travel_village', 0, -5.4);
      registerInteract('rail-cafe', 'Platform Espresso Cart', 'Buy Commuter Coffee ($25)', '14s Stamina Boost', 'snack_boost', 4.2, 2.0);
      break;
    }

    case 'bus': {
      zones[0].label = 'Bus Ticket Concourse';
      zones[1].label = 'Coach Boarding Gates';
      addCounter(-4.4, 3.6, 3.6, 1.1, trimMat);
      addSofa(3.8, 3.8, 2.8, -Math.PI / 2);
      addSofa(-4.2, -5.0, 2.8, 0);
      addSofa(4.2, -5.0, 2.8, 0);
      registerInteract('bus-airport', 'Airport Shuttle Desk', 'Coach to Intl Airport', 'Fast travel (+20km, 0)', 'travel_airport', -4.4, 2.0);
      registerInteract('bus-sports', 'Stadium Express Gate', 'Coach to Olympic Arena', 'Fast travel (-20km, 0)', 'travel_sports', 0, -5.4);
      registerInteract('bus-locker', 'Lost & Found Lockers', 'Check Coin Return', '+$65 Transit Rebate', 'cash_bonus', 3.8, 2.0, 2.6, 22);
      break;
    }

    case 'airport': {
      zones[0].label = 'Check-In Concourse';
      zones[1].label = 'International Departure Gate';
      addCounter(-5.6, 3.8, 4.6, 1.2, trimMat);
      addCounter(5.6, 3.8, 4.6, 1.2, trimMat);
      // Panoramic runway window along north wall
      addMesh(new RoundedBoxGeometry(roomW * 0.85, 3.4, 0.25, 2, 0.08), glassMat, 0, 2.4, -halfD + 0.25);
      addSofa(-4.8, -5.4, 3.4, 0);
      addSofa(4.8, -5.4, 3.4, 0);
      registerInteract('air-charter', 'Skyway Express Gate A1', 'Board Jet to Intl Airport', 'Fly to (+20km, 0)', 'travel_airport', 0, -6.2);
      registerInteract('air-lounge', 'First Class Lounge', 'Refresh & Change Attire', 'Free Boost + Outfit', 'change_outfit', -4.8, -3.5);
      registerInteract('air-dutyfree', 'Duty-Free Bistro', 'Grab Flight Espresso ($25)', '14s Turbo Boost', 'snack_boost', 5.6, 2.2);
      break;
    }

    case 'sports': {
      zones[0].label = 'Player Locker Tunnel';
      zones[1].label = 'VIP Pitch Viewing Deck';
      [-5.6, 5.6].forEach((lx) => {
        addMesh(new RoundedBoxGeometry(1.4, 2.2, 5.2, 2, 0.08), trimMat, lx, 1.1, 4.2, 1.4, 5.2);
      });
      addMesh(new RoundedBoxGeometry(4.8, 0.5, 1.8, 2, 0.08), goldMat, 0, 0.25, -5.8, 4.8, 1.8);
      addMesh(new RoundedBoxGeometry(8.5, 2.6, 0.25, 2, 0.06), glassMat, 0, 2.2, -halfD + 0.25);
      registerInteract('spt-locker', 'Team Locker Row', 'Change Team Jersey', 'Switch Outfit + Clear BOLO', 'change_outfit', -3.8, 4.0);
      registerInteract('spt-hydration', 'Electrolyte Station', 'Hydrate & Sprint', 'Free Stamina Boost', 'heal_rest', 3.8, 4.0);
      registerInteract('spt-podium', 'Championship Podium', 'Claim Match Appearance Fee', '+$150 Fan Bonus', 'cash_bonus', 0, -4.0, 2.8, 25);
      break;
    }
  }

  return {
    buildingId,
    kind,
    name,
    group,
    bounds: {
      minX: ox - halfW + 0.65,
      maxX: ox + halfW - 0.65,
      minZ: oz - halfD + 0.65,
      maxZ: oz + halfD - 0.65,
    },
    ceilingHeight: ceilingH,
    camMaxDist: isLarge ? 4.1 : 3.2,
    colliders,
    exitDoor,
    exitDoorWorldPos: { x: ox, z: oz + halfD - 0.14 },
    spawnPos: { x: ox, y: oy, z: oz + halfD - 2.35, yaw: Math.PI },
    zones,
    interactiveObjects,
    update: customInteriorUpdate,
    dispose: () => {
      for (let i = 0; i < trackedDisposables.length; i++) {
        trackedDisposables[i].dispose();
      }
    },
  };
}
