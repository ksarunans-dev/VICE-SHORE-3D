import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  BuildingDoorTrigger,
  createAnimatedDoorRig,
  getDoorStyleForKind,
  poiToBuildingKind,
} from './buildings';
import { buildNpcPersonFromSpec, NpcPerson, NpcSpec, WorldBoxCollider } from './models';
import { ProceduralTextures } from './textures';
import { GpsRoutePoint, RegionId, WorldPoi } from './types';
import {
  bridgeHeightAt,
  getRegionAt,
  getRoadInfoAt,
  isDeepOceanBlocked,
  REGION_META,
  WORLD_MAX,
  WORLD_MIN,
  WORLD_POIS,
  WORLD_ROAD_SEGMENTS,
  worldHeightAt,
} from './worldGrid';

export const STREAM_CHUNK_SIZE = 500; // 500m x 500m streaming sub-chunks inside the 10km x 10km tiles
const LOD0_RADIUS = 950;
const LOD1_RADIUS = 2300;
const LOD2_RADIUS = 4200;
const UNLOAD_RADIUS = 4600;

type LodLevel = 0 | 1 | 2;

interface StreamedChunk {
  key: string;
  cx: number;
  cz: number;
  centerX: number;
  centerZ: number;
  lod: LodLevel;
  group: THREE.Group;
  colliders: WorldBoxCollider[];
  npcs: NpcPerson[];
  doors: BuildingDoorTrigger[];
}

// Reusable temp vectors/matrices (zero GC in loop)
const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _col = new THREE.Color();

const NPC_CLOTHES_PALETTE: ReadonlyArray<{ shirt: number; shorts: number; skin: number; hair: number; hat: boolean }> = [
  { shirt: 0x3ec4c1, shorts: 0xe6d4b3, skin: 0xd9a27b, hair: 0x291d16, hat: false },
  { shirt: 0xf27664, shorts: 0x264459, skin: 0xb57a54, hair: 0x1b1512, hat: true },
  { shirt: 0xf4f1ea, shorts: 0x1b2b38, skin: 0xe3b18d, hair: 0x5c3e26, hat: false },
  { shirt: 0xffc65c, shorts: 0x2a6a78, skin: 0x8f593c, hair: 0x141110, hat: true },
  { shirt: 0x4ca8e0, shorts: 0xd9cbb2, skin: 0xc98c66, hair: 0x241913, hat: false },
  { shirt: 0x52b87a, shorts: 0x242830, skin: 0xe0ae8a, hair: 0x452d1d, hat: true },
  { shirt: 0xa274d9, shorts: 0xebe4d8, skin: 0xd79f78, hair: 0x332216, hat: false },
  { shirt: 0xe65f82, shorts: 0x1f2e3b, skin: 0x9c6343, hair: 0x181312, hat: false },
];

function disposeGroupGeometries(group: THREE.Group): void {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.geometry.userData?.sharedNpcGeo) {
        mesh.geometry.dispose();
      }
    }
  });
}

export class WorldStreamManager {
  private scene: THREE.Scene;
  private textures: ProceduralTextures;
  private root = new THREE.Group();
  private chunks = new Map<string, StreamedChunk>();
  private permanentProps = new THREE.Group();
  private permanentColliders: WorldBoxCollider[] = [];
  private permanentDoors: BuildingDoorTrigger[] = [];

  // Shared PBR materials (zero per-chunk material leak)
  private terrainMat: THREE.MeshStandardMaterial;
  private asphaltMat: THREE.MeshStandardMaterial;
  private bridgeMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshStandardMaterial;
  private whiteFacadeMat: THREE.MeshStandardMaterial;
  private warmFacadeMat: THREE.MeshStandardMaterial;
  private decoCoralMat: THREE.MeshStandardMaterial;
  private decoTealMat: THREE.MeshStandardMaterial;
  private skylineSlateMat: THREE.MeshStandardMaterial;
  private darkTrimMat: THREE.MeshStandardMaterial;
  private glassMat: THREE.MeshPhysicalMaterial;
  private redAccentMat: THREE.MeshStandardMaterial;
  private blueAccentMat: THREE.MeshStandardMaterial;
  private goldAccentMat: THREE.MeshStandardMaterial;
  private emeraldMat: THREE.MeshStandardMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private snowMat: THREE.MeshStandardMaterial;
  private pineMat: THREE.MeshStandardMaterial;
  private sandRockMat: THREE.MeshStandardMaterial;
  private curbMat: THREE.MeshStandardMaterial;
  private villageRoadMat: THREE.MeshStandardMaterial;

  // Dynamic 3D GPS Beacon + Ground Route Chevrons + Commuter Train
  private gpsBeacon: THREE.Group;
  private gpsBeaconRing: THREE.Mesh;
  private gpsChevrons: THREE.Mesh[] = [];
  private commuterTrain!: THREE.Group;
  private trainZ = 180;
  private trainDir: 1 | -1 = 1;

  // Core Vice Shore Hub terrain vs populated street/building bounds
  private isInsideCoreTerrain(x: number, z: number): boolean {
    return x > -334 && x < 114 && z > -464 && z < 464;
  }

  private isInsideCoreProps(x: number, z: number): boolean {
    return x > -255 && x < 115 && z > -465 && z < 465;
  }

  constructor(scene: THREE.Scene, textures: ProceduralTextures) {
    this.scene = scene;
    this.textures = textures;
    this.scene.add(this.root);
    this.root.add(this.permanentProps);

    this.terrainMat = new THREE.MeshStandardMaterial({
      map: textures.sandAlbedo,
      normalMap: textures.sandNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: textures.sandRoughness,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: textures.asphaltRoad,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.bridgeMat = new THREE.MeshStandardMaterial({
      color: 0x5c6672,
      roughness: 0.62,
      metalness: 0.25,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.34,
      metalness: 0.78,
    });
    this.whiteFacadeMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd3,
      roughness: 0.76,
      metalness: 0.05,
    });
    this.warmFacadeMat = new THREE.MeshStandardMaterial({
      color: 0xded2b8,
      roughness: 0.8,
      metalness: 0.04,
    });
    this.decoCoralMat = new THREE.MeshStandardMaterial({
      color: 0xd9beb4,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.decoTealMat = new THREE.MeshStandardMaterial({
      color: 0xb2ccca,
      roughness: 0.74,
      metalness: 0.08,
    });
    this.skylineSlateMat = new THREE.MeshStandardMaterial({
      color: 0x7e94a8,
      roughness: 0.56,
      metalness: 0.24,
    });
    this.darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.35,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x4fb8d6,
      roughness: 0.12,
      metalness: 0.22,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.78,
    });
    this.redAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe6483b,
      roughness: 0.42,
      metalness: 0.12,
    });
    this.blueAccentMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.38,
      metalness: 0.18,
    });
    this.goldAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.2,
    });
    this.emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.75,
      metalness: 0.04,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlanks,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.72,
      metalness: 0.04,
    });
    this.pineMat = new THREE.MeshStandardMaterial({
      color: 0x28593a,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.sandRockMat = new THREE.MeshStandardMaterial({
      color: 0xb86b43,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0xcfc7b8,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.villageRoadMat = new THREE.MeshStandardMaterial({
      color: 0x726554,
      roughness: 0.9,
      metalness: 0.02,
    });

    // Build permanent Grand Bay Bridges, Coastal Railway Line, Commuter Train & Core Hub POIs
    this.buildGrandBayBridge(-480);
    this.buildGrandBayBridge(480);
    this.buildCoreRailwayAndTrain();

    // Build Core Hub POIs (Petrol Station, Showroom, Garage, Hospital, Police HQ, Rail Station, Bus Terminal, Shop)
    const corePois = WORLD_POIS.filter(
      (p) =>
        p.x >= -260 &&
        p.x <= 60 &&
        p.z >= -420 &&
        p.z <= 420 &&
        !p.id.startsWith('core-') &&
        !['poi-pier', 'poi-park', 'poi-helipad', 'poi-lighthouse', 'poi-volleyball'].includes(p.id),
    );
    corePois.forEach((poi) => {
      const { group, collider, door } = this.buildPoiPrefab(poi, 0);
      this.permanentProps.add(group);
      if (collider) this.permanentColliders.push(collider);
      if (door) this.permanentDoors.push(door);
    });

    // Create 3D GPS Sky Beacon
    this.gpsBeacon = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x49e7db,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 65, 16, 1, true), beamMat);
    beam.position.y = 32.5;
    this.gpsBeaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.28, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x49e7db }),
    );
    this.gpsBeaconRing.rotation.x = Math.PI / 2;
    this.gpsBeaconRing.position.y = 2.6;
    this.gpsBeacon.add(beam, this.gpsBeaconRing);
    this.gpsBeacon.visible = false;
    this.scene.add(this.gpsBeacon);

    // Create 14 GPS Ground Guidance Chevrons
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 1.3);
    chevShape.lineTo(1.1, -0.5);
    chevShape.lineTo(0.45, -0.5);
    chevShape.lineTo(0, 0.35);
    chevShape.lineTo(-0.45, -0.5);
    chevShape.lineTo(-1.1, -0.5);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    chevGeo.rotateX(-Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({
      color: 0x3bf0e4,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(chevGeo, chevMat);
      m.visible = false;
      this.scene.add(m);
      this.gpsChevrons.push(m);
    }
  }

  private buildGrandBayBridge(zCenter: number): void {
    const group = new THREE.Group();
    const spanLen = 945; // x from -40 to +905
    const segs = 28;
    const dx = spanLen / segs;

    // Curved arched deck segments
    for (let i = 0; i < segs; i++) {
      const xMid = -40 + (i + 0.5) * dx;
      const yMid = bridgeHeightAt(xMid, zCenter) ?? 2.05;
      const yNext = bridgeHeightAt(xMid + dx * 0.5, zCenter) ?? 2.05;
      const yPrev = bridgeHeightAt(xMid - dx * 0.5, zCenter) ?? 2.05;
      const slope = Math.atan2(yNext - yPrev, dx);

      const deck = new THREE.Mesh(new RoundedBoxGeometry(dx + 0.6, 0.65, 16.5, 2, 0.16), this.bridgeMat);
      deck.position.set(xMid, yMid - 0.32, zCenter);
      deck.rotation.z = slope;
      deck.receiveShadow = true;
      deck.castShadow = true;
      group.add(deck);

      const roadTop = new THREE.Mesh(new THREE.PlaneGeometry(dx + 0.5, 14.2), this.asphaltMat);
      roadTop.rotation.x = -Math.PI / 2;
      roadTop.rotation.y = slope;
      roadTop.position.set(xMid, yMid + 0.02, zCenter);
      roadTop.receiveShadow = true;
      group.add(roadTop);

      // Guardrails
      [-7.6, 7.6].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, dx, 4, 6), this.steelMat);
        rail.rotation.z = Math.PI / 2 + slope;
        rail.position.set(xMid, yMid + 0.85, zCenter + rz);
        group.add(rail);
      });
    }

    // Twin Suspension Pylon Towers over the bay channel
    [220, 620].forEach((px) => {
      const deckY = bridgeHeightAt(px, zCenter) ?? 5.5;
      [-8.0, 8.0].forEach((pz) => {
        const tower = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 26, 6, 10), this.steelMat);
        tower.position.set(px, deckY + 7.5, zCenter + pz);
        tower.castShadow = true;
        group.add(tower);
      });
      const crossBeam = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.4, 17, 2, 0.35), this.steelMat);
      crossBeam.position.set(px, deckY + 18.5, zCenter);
      group.add(crossBeam);
    });

    this.permanentProps.add(group);
  }

  private buildCoreRailwayAndTrain(): void {
    // Dual Steel Railway Track running along x = -242 from z = -900 to +900
    const railGroup = new THREE.Group();
    const ballast = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1800), this.bridgeMat);
    ballast.rotation.x = -Math.PI / 2;
    ballast.position.set(-242, 2.07, 0);
    ballast.receiveShadow = true;
    railGroup.add(ballast);

    [-243.1, -240.9].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1800), this.steelMat);
      rail.position.set(rx, 2.16, 0);
      railGroup.add(rail);
    });

    // Instanced wooden sleepers
    const sleeperCount = 300;
    const sleeperGeo = new THREE.BoxGeometry(3.4, 0.1, 0.32);
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, this.woodMat, sleeperCount);
    for (let i = 0; i < sleeperCount; i++) {
      _pos.set(-242, 2.11, -895 + i * 6);
      _quat.identity();
      _scale.setScalar(1);
      _m4.compose(_pos, _quat, _scale);
      sleeperInst.setMatrixAt(i, _m4);
    }
    sleeperInst.computeBoundingSphere();
    railGroup.add(sleeperInst);
    this.permanentProps.add(railGroup);

    // Sleek 3-Car Express Train (rounded Capsule/RoundedBox coaches)
    this.commuterTrain = new THREE.Group();
    const trainBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.75,
    });
    const trainStripeMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
    [-16, 0, 16].forEach((offsetZ, idx) => {
      const car = new THREE.Group();
      const shell = new THREE.Mesh(new RoundedBoxGeometry(2.8, 3.1, 14.4, 4, 0.65), trainBodyMat);
      shell.position.y = 1.95;
      shell.castShadow = true;
      const stripe = new THREE.Mesh(new RoundedBoxGeometry(2.86, 0.45, 13.8, 2, 0.15), trainStripeMat);
      stripe.position.y = 1.5;
      const glass = new THREE.Mesh(new RoundedBoxGeometry(2.84, 0.9, 12.2, 2, 0.18), this.glassMat);
      glass.position.y = 2.35;
      car.add(shell, stripe, glass);
      if (idx === 0 || idx === 2) {
        const nose = new THREE.Mesh(new THREE.SphereGeometry(1.38, 12, 10), trainStripeMat);
        nose.scale.set(0.95, 1.0, 1.35);
        nose.position.set(0, 1.75, idx === 2 ? 7.0 : -7.0);
        car.add(nose);
      }
      car.position.z = offsetZ;
      this.commuterTrain.add(car);
    });
    this.commuterTrain.position.set(-242, 2.22, this.trainZ);
    this.scene.add(this.commuterTrain);
  }

  public update(
    playerX: number,
    playerZ: number,
    dt: number,
    elapsed: number,
    gpsRoute: GpsRoutePoint[],
    waypoint: { x: number; z: number } | null,
  ): { loadedChunks: number; lod0: number; lod1: number; lod2: number } {
    // 1. Animate Regional Commuter Train along x = -242
    this.trainZ += this.trainDir * 24 * dt;
    if (this.trainZ > 780) this.trainDir = -1;
    if (this.trainZ < -780) this.trainDir = 1;
    this.commuterTrain.position.set(-242, 2.22, this.trainZ);

    // 2. Update 3D GPS Beacon & Ground Guidance Chevrons
    if (waypoint) {
      const wy = worldHeightAt(waypoint.x, waypoint.z);
      this.gpsBeacon.position.set(waypoint.x, wy, waypoint.z);
      this.gpsBeacon.visible = true;
      this.gpsBeaconRing.rotation.z = elapsed * 2.2;
      this.gpsBeaconRing.position.y = 2.6 + Math.sin(elapsed * 3.0) * 0.45;
    } else {
      this.gpsBeacon.visible = false;
    }

    let chevIdx = 0;
    if (gpsRoute.length >= 2) {
      // Sample 14 directional chevrons along route starting near player
      for (let s = 0; s < gpsRoute.length - 1 && chevIdx < this.gpsChevrons.length; s++) {
        const a = gpsRoute[s];
        const b = gpsRoute[s + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 1) continue;
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        const step = Math.max(24, segLen / 8);
        for (let d = 16; d < segLen && chevIdx < this.gpsChevrons.length; d += step) {
          const t = d / segLen;
          const cx = THREE.MathUtils.lerp(a.x, b.x, t);
          const cz = THREE.MathUtils.lerp(a.z, b.z, t);
          if (Math.hypot(cx - playerX, cz - playerZ) > 360) continue;
          const m = this.gpsChevrons[chevIdx++];
          m.position.set(cx, worldHeightAt(cx, cz) + 0.22, cz);
          m.rotation.y = yaw;
          m.visible = true;
        }
      }
    }
    for (let i = chevIdx; i < this.gpsChevrons.length; i++) {
      this.gpsChevrons[i].visible = false;
    }

    // 3. Additive Chunk Streaming & 3-Tier LOD Management
    const minCx = Math.max(
      Math.floor((WORLD_MIN - STREAM_CHUNK_SIZE) / STREAM_CHUNK_SIZE),
      Math.floor((playerX - LOD2_RADIUS) / STREAM_CHUNK_SIZE),
    );
    const maxCx = Math.min(
      Math.ceil(WORLD_MAX / STREAM_CHUNK_SIZE),
      Math.floor((playerX + LOD2_RADIUS) / STREAM_CHUNK_SIZE),
    );
    const minCz = Math.max(
      Math.floor((WORLD_MIN - STREAM_CHUNK_SIZE) / STREAM_CHUNK_SIZE),
      Math.floor((playerZ - LOD2_RADIUS) / STREAM_CHUNK_SIZE),
    );
    const maxCz = Math.min(
      Math.ceil(WORLD_MAX / STREAM_CHUNK_SIZE),
      Math.floor((playerZ + LOD2_RADIUS) / STREAM_CHUNK_SIZE),
    );

    // Unload far chunks (> UNLOAD_RADIUS)
    this.chunks.forEach((chunk, key) => {
      const dist = Math.hypot(chunk.centerX - playerX, chunk.centerZ - playerZ);
      if (dist > UNLOAD_RADIUS) {
        this.root.remove(chunk.group);
        disposeGroupGeometries(chunk.group);
        this.chunks.delete(key);
      }
    });

    // Collect pending builds/LOD upgrades and prioritize closest chunks first
    const pending: Array<{
      cx: number;
      cz: number;
      key: string;
      dist: number;
      desiredLod: LodLevel;
      existing?: StreamedChunk;
    }> = [];

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const centerX = (cx + 0.5) * STREAM_CHUNK_SIZE;
        const centerZ = (cz + 0.5) * STREAM_CHUNK_SIZE;
        if (centerX < WORLD_MIN - 250 || centerX > WORLD_MAX + 250) continue;
        if (centerZ < WORLD_MIN - 250 || centerZ > WORLD_MAX + 250) continue;

        const dist = Math.hypot(centerX - playerX, centerZ - playerZ);
        if (dist > LOD2_RADIUS) continue;

        const desiredLod: LodLevel = dist <= LOD0_RADIUS ? 0 : dist <= LOD1_RADIUS ? 1 : 2;
        const key = `${cx}_${cz}`;
        const existing = this.chunks.get(key);
        if (!existing || existing.lod !== desiredLod) {
          pending.push({ cx, cz, key, dist, desiredLod, existing });
        }
      }
    }

    pending.sort((a, b) => a.dist - b.dist);
    const hasImmediateHole = pending.length > 0 && pending[0].dist < 750 && !pending[0].existing;
    const budget = hasImmediateHole ? 6 : 2;

    for (let i = 0; i < Math.min(budget, pending.length); i++) {
      const item = pending[i];
      if (item.existing) {
        this.root.remove(item.existing.group);
        disposeGroupGeometries(item.existing.group);
      }
      const built = this.buildChunk(item.cx, item.cz, item.desiredLod);
      this.chunks.set(item.key, built);
      this.root.add(built.group);
    }

    let lod0 = 0;
    let lod1 = 0;
    let lod2 = 0;
    this.chunks.forEach((c) => {
      if (c.lod === 0) lod0++;
      else if (c.lod === 1) lod1++;
      else lod2++;
    });

    return {
      loadedChunks: this.chunks.size,
      lod0,
      lod1,
      lod2,
    };
  }

  public getActiveColliders(): WorldBoxCollider[] {
    const out: WorldBoxCollider[] = [...this.permanentColliders];
    this.chunks.forEach((c) => {
      if (c.lod === 0 && c.colliders.length > 0) {
        for (let i = 0; i < c.colliders.length; i++) {
          out.push(c.colliders[i]);
        }
      }
    });
    return out;
  }

  public fillStreamedNpcs(out: NpcPerson[]): NpcPerson[] {
    out.length = 0;
    this.chunks.forEach((c) => {
      if (c.lod === 0 && c.npcs.length > 0) {
        for (let i = 0; i < c.npcs.length; i++) {
          out.push(c.npcs[i]);
        }
      }
    });
    return out;
  }

  public fillActiveBuildingDoors(out: BuildingDoorTrigger[]): BuildingDoorTrigger[] {
    out.length = 0;
    for (let i = 0; i < this.permanentDoors.length; i++) {
      out.push(this.permanentDoors[i]);
    }
    this.chunks.forEach((c) => {
      if (c.lod === 0 && c.doors.length > 0) {
        for (let i = 0; i < c.doors.length; i++) {
          out.push(c.doors[i]);
        }
      }
    });
    return out;
  }

  private buildChunk(cx: number, cz: number, lod: LodLevel): StreamedChunk {
    const centerX = (cx + 0.5) * STREAM_CHUNK_SIZE;
    const centerZ = (cz + 0.5) * STREAM_CHUNK_SIZE;
    const group = new THREE.Group();
    const colliders: WorldBoxCollider[] = [];
    const npcs: NpcPerson[] = [];
    const doors: BuildingDoorTrigger[] = [];

    // 1. Streamed Terrain Grid (higher segs at LOD 0, medium at LOD 1, low at LOD 2)
    const segs = lod === 0 ? 22 : lod === 1 ? 10 : 4;
    const geo = new THREE.PlaneGeometry(STREAM_CHUNK_SIZE, STREAM_CHUNK_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centerX;
      const wz = pos.getZ(i) + centerZ;
      const inCore = this.isInsideCoreTerrain(wx, wz);
      let y = worldHeightAt(wx, wz);
      if (inCore) {
        y -= 0.75; // Sink cleanly beneath permanent high-res Vice Shore mesh
      }
      pos.setXYZ(i, wx, y, wz);

      const region = getRegionAt(wx, wz);
      const road = getRoadInfoAt(wx, wz);
      if (road && road.dist <= road.halfWidth + 2.5) {
        _col.setHex(
          road.kind === 'village_road'
            ? 0x7a6b58
            : road.kind === 'mountain_road'
              ? 0x4b5563
              : 0x3b4048,
        );
      } else {
        _col.setHex(REGION_META[region].groundHex);
        if (region === 'megacity') {
          // Alternate vibrant city parks, concrete plazas & boulevard blocks (matches Vice Shore!)
          const blockPatch = Math.sin(wx * 0.014) * Math.cos(wz * 0.014);
          if (blockPatch > 0.28) {
            _col.setHex(0x6ea35a); // Green urban park block
          } else if (blockPatch > -0.15) {
            _col.setHex(0xb8b0a2); // Warm coastal stone plaza
          } else {
            _col.setHex(0x9ca4ad); // Downtown concrete block
          }
        } else if (region === 'snow' && y > 18) {
          _col.lerp(new THREE.Color(0xffffff), Math.min(1, (y - 18) / 28));
        } else if (region === 'snow') {
          _col.lerp(new THREE.Color(0x94a3b8), 0.25);
        } else {
          // Subtle natural biome tonal variation
          const tone = 0.94 + Math.sin(wx * 0.02 + wz * 0.017) * 0.06;
          _col.multiplyScalar(tone);
        }
      }
      colors[i * 3] = _col.r;
      colors[i * 3 + 1] = _col.g;
      colors[i * 3 + 2] = _col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    terrainMesh.receiveShadow = lod === 0;
    group.add(terrainMesh);

    // 2. Road Ribbons passing through this chunk (LOD 0 & LOD 1)
    if (lod <= 1) {
      const minX = centerX - STREAM_CHUNK_SIZE * 0.5;
      const maxX = centerX + STREAM_CHUNK_SIZE * 0.5;
      const minZ = centerZ - STREAM_CHUNK_SIZE * 0.5;
      const maxZ = centerZ + STREAM_CHUNK_SIZE * 0.5;

      for (let i = 0; i < WORLD_ROAD_SEGMENTS.length; i++) {
        const seg = WORLD_ROAD_SEGMENTS[i];
        if (seg.kind === 'bridge') continue; // Permanent Grand Bay Suspension Bridges handle bridges cleanly
        const sMinX = Math.min(seg.a.x, seg.b.x) - seg.width;
        const sMaxX = Math.max(seg.a.x, seg.b.x) + seg.width;
        const sMinZ = Math.min(seg.a.z, seg.b.z) - seg.width;
        const sMaxZ = Math.max(seg.a.z, seg.b.z) + seg.width;
        if (sMaxX < minX || sMinX > maxX || sMaxZ < minZ || sMinZ > maxZ) continue;

        // Place crisp road strip slice inside chunk
        const horizontal = Math.abs(seg.b.x - seg.a.x) > Math.abs(seg.b.z - seg.a.z);
        if (horizontal) {
          let rx0 = Math.max(minX, Math.min(seg.a.x, seg.b.x));
          let rx1 = Math.min(maxX, Math.max(seg.a.x, seg.b.x));
          const rz = (seg.a.z + seg.b.z) * 0.5;
          // Trim portion already covered by Vice Shore core streets (x in [-228..60], z in [-430..430])
          if (rz > -430 && rz < 430 && rx0 < 60 && rx1 > -228) {
            if (rx0 < -228) rx1 = Math.min(rx1, -228);
            else continue;
          }
          if (rx1 > rx0 + 4 && rz >= minZ - 15 && rz <= maxZ + 15) {
            const len = rx1 - rx0;
            const mx = (rx0 + rx1) * 0.5;
            const my = worldHeightAt(mx, rz) + 0.08;
            const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, seg.width), this.asphaltMat);
            strip.rotation.x = -Math.PI / 2;
            strip.position.set(mx, my, rz);
            strip.receiveShadow = lod === 0;
            group.add(strip);
          }
        } else {
          let rz0 = Math.max(minZ, Math.min(seg.a.z, seg.b.z));
          let rz1 = Math.min(maxZ, Math.max(seg.a.z, seg.b.z));
          const rx = (seg.a.x + seg.b.x) * 0.5;
          // Trim portion already covered by Vice Shore north-south avenues
          if (rx > -235 && rx < 60 && rz0 < 430 && rz1 > -430) {
            if (rz0 < -430 && rz1 > -430) rz1 = -430;
            else if (rz1 > 430 && rz0 < 430) rz0 = 430;
            else if (rz0 >= -430 && rz1 <= 430) continue;
          }
          if (rz1 > rz0 + 4 && rx >= minX - 15 && rx <= maxX + 15) {
            const len = rz1 - rz0;
            const mz = (rz0 + rz1) * 0.5;
            const my = worldHeightAt(rx, mz) + 0.08;
            const strip = new THREE.Mesh(new THREE.PlaneGeometry(seg.width, len), this.asphaltMat);
            strip.rotation.x = -Math.PI / 2;
            strip.position.set(rx, my, mz);
            strip.receiveShadow = lod === 0;
            group.add(strip);
          }
        }
      }
    }

    // 3. Streamed POIs inside this chunk
    const minX = centerX - STREAM_CHUNK_SIZE * 0.5;
    const maxX = centerX + STREAM_CHUNK_SIZE * 0.5;
    const minZ = centerZ - STREAM_CHUNK_SIZE * 0.5;
    const maxZ = centerZ + STREAM_CHUNK_SIZE * 0.5;

    for (let i = 0; i < WORLD_POIS.length; i++) {
      const poi = WORLD_POIS[i];
      if (poi.x >= minX && poi.x < maxX && poi.z >= minZ && poi.z < maxZ) {
        // Core hub POIs are already permanently mounted
        if (poi.x >= -260 && poi.x <= 60 && poi.z >= -420 && poi.z <= 420) continue;
        const { group: poiMesh, collider, door } = this.buildPoiPrefab(poi, lod);
        group.add(poiMesh);
        if (collider && lod === 0) colliders.push(collider);
        if (door && lod === 0) doors.push(door);
      }
    }

    // 4. Procedural Biome Props, Local Sub-Roads & Streamed Pedestrians
    const region = getRegionAt(centerX, centerZ);
    this.populateChunkBiomeProps(group, colliders, npcs, centerX, centerZ, region, lod);

    return {
      key: `${cx}_${cz}`,
      cx,
      cz,
      centerX,
      centerZ,
      lod,
      group,
      colliders,
      npcs,
      doors,
    };
  }

  private regionHasSubRoads(region: RegionId): boolean {
    return (
      region === 'megacity' ||
      region === 'village' ||
      region === 'industrial' ||
      region === 'airport' ||
      region === 'racing' ||
      region === 'sports' ||
      region === 'beach'
    );
  }

  private regionHasSecondarySubGrid(region: RegionId): boolean {
    return region === 'megacity' || region === 'village' || region === 'industrial' || region === 'sports';
  }

  private isOnLocalSubRoad(
    wx: number,
    wz: number,
    centerX: number,
    centerZ: number,
    region: RegionId,
    lod: LodLevel,
  ): boolean {
    if (!this.regionHasSubRoads(region) || lod >= 2) return false;
    const dx = Math.abs(wx - centerX);
    const dz = Math.abs(wz - centerZ);
    if (dx < 6.8 || dz < 6.8) return true;
    if (lod === 0 && this.regionHasSecondarySubGrid(region)) {
      if (Math.abs(dx - 125) < 6.0 || Math.abs(dz - 125) < 6.0) return true;
    }
    return false;
  }

  private addTerrainHuggingSubRoad(
    group: THREE.Group,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    width: number,
    mat: THREE.Material,
    addCurbs: boolean,
    receiveShadow: boolean,
  ): void {
    const steps = 10;
    const isHorizontal = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const sx0 = THREE.MathUtils.lerp(x0, x1, t0);
      const sz0 = THREE.MathUtils.lerp(z0, z1, t0);
      const sx1 = THREE.MathUtils.lerp(x0, x1, t1);
      const sz1 = THREE.MathUtils.lerp(z0, z1, t1);
      const mx = (sx0 + sx1) * 0.5;
      const mz = (sz0 + sz1) * 0.5;
      if (this.isInsideCoreProps(mx, mz) || isDeepOceanBlocked(mx, mz)) continue;

      const road = getRoadInfoAt(mx, mz);
      if (road && road.dist < road.halfWidth + 1.8) continue;

      const y0 = worldHeightAt(sx0, sz0);
      const y1 = worldHeightAt(sx1, sz1);
      if (y0 < 0.85 || y1 < 0.85) continue;

      const dy = y1 - y0;
      const flatLen = Math.hypot(sx1 - sx0, sz1 - sz0);
      const segLen = Math.hypot(flatLen, dy) + 0.35;
      const yMid = (y0 + y1) * 0.5 + 0.075;
      const slope = Math.atan2(dy, flatLen);

      if (isHorizontal) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(segLen, width), mat);
        strip.rotation.order = 'ZXY';
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = slope;
        strip.position.set(mx, yMid, mz);
        strip.receiveShadow = receiveShadow;
        group.add(strip);

        if (addCurbs) {
          const offset = width * 0.5 + 0.95;
          [-offset, offset].forEach((oz) => {
            const curb = new THREE.Mesh(new RoundedBoxGeometry(segLen, 0.14, 1.8, 1, 0.04), this.curbMat);
            curb.rotation.z = slope;
            curb.position.set(mx, yMid + 0.03, mz + oz);
            curb.receiveShadow = receiveShadow;
            group.add(curb);
          });
        }
      } else {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, segLen), mat);
        strip.rotation.x = -Math.PI / 2 - slope;
        strip.position.set(mx, yMid, mz);
        strip.receiveShadow = receiveShadow;
        group.add(strip);

        if (addCurbs) {
          const offset = width * 0.5 + 0.95;
          [-offset, offset].forEach((ox) => {
            const curb = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.14, segLen, 1, 0.04), this.curbMat);
            curb.rotation.x = -slope;
            curb.position.set(mx + ox, yMid + 0.03, mz);
            curb.receiveShadow = receiveShadow;
            group.add(curb);
          });
        }
      }
    }
  }

  private populateChunkSubRoads(
    group: THREE.Group,
    centerX: number,
    centerZ: number,
    region: RegionId,
    lod: LodLevel,
  ): void {
    if (!this.regionHasSubRoads(region) || lod >= 2) return;
    if (isDeepOceanBlocked(centerX, centerZ)) return;

    const half = STREAM_CHUNK_SIZE * 0.5;
    const mat = region === 'village' ? this.villageRoadMat : this.asphaltMat;
    const primaryW = region === 'village' || region === 'beach' ? 7.2 : 8.8;
    const secondaryW = region === 'village' ? 6.2 : 7.4;
    const withCurbs = lod === 0 && (region === 'megacity' || region === 'village' || region === 'sports');

    // Primary East-West and North-South local sub-roads cutting through the 500m chunk
    this.addTerrainHuggingSubRoad(group, centerX - half, centerZ, centerX + half, centerZ, primaryW, mat, withCurbs, lod === 0);
    this.addTerrainHuggingSubRoad(group, centerX, centerZ - half, centerX, centerZ + half, primaryW, mat, withCurbs, lod === 0);

    // Secondary neighborhood sub-road grid at LOD 0
    if (lod === 0 && this.regionHasSecondarySubGrid(region)) {
      this.addTerrainHuggingSubRoad(group, centerX - half, centerZ - 125, centerX + half, centerZ - 125, secondaryW, mat, withCurbs, true);
      this.addTerrainHuggingSubRoad(group, centerX - half, centerZ + 125, centerX + half, centerZ + 125, secondaryW, mat, withCurbs, true);
      this.addTerrainHuggingSubRoad(group, centerX - 125, centerZ - half, centerX - 125, centerZ + half, secondaryW, mat, withCurbs, true);
      this.addTerrainHuggingSubRoad(group, centerX + 125, centerZ - half, centerX + 125, centerZ + half, secondaryW, mat, withCurbs, true);
    }
  }

  private populateChunkNpcs(
    group: THREE.Group,
    colliders: WorldBoxCollider[],
    npcs: NpcPerson[],
    centerX: number,
    centerZ: number,
    region: RegionId,
    seed: number,
  ): void {
    if (isDeepOceanBlocked(centerX, centerZ)) return;

    const candidateSpecs: Array<{
      dx: number;
      dz: number;
      axis: 'x' | 'z' | 'idle';
      span: number;
      speed: number;
    }> = [];

    if (region === 'megacity') {
      candidateSpecs.push(
        { dx: -95, dz: 6.2, axis: 'x', span: 68, speed: 1.48 },
        { dx: 82, dz: -6.2, axis: 'x', span: 64, speed: 1.54 },
        { dx: 6.2, dz: -88, axis: 'z', span: 66, speed: 1.44 },
        { dx: -6.2, dz: 92, axis: 'z', span: 64, speed: 1.5 },
        { dx: -130.8, dz: -65, axis: 'z', span: 48, speed: 1.42 },
        { dx: 130.8, dz: 72, axis: 'z', span: 48, speed: 1.46 },
        { dx: -68, dz: -130.8, axis: 'x', span: 46, speed: 1.4 },
        { dx: 74, dz: 130.8, axis: 'x', span: 46, speed: 1.52 },
      );
    } else if (region === 'village') {
      candidateSpecs.push(
        { dx: -72, dz: 5.2, axis: 'x', span: 55, speed: 1.32 },
        { dx: 68, dz: -5.2, axis: 'x', span: 52, speed: 1.28 },
        { dx: 5.2, dz: -78, axis: 'z', span: 54, speed: 1.35 },
        { dx: -5.2, dz: 84, axis: 'z', span: 52, speed: 1.3 },
        { dx: -130.2, dz: 54, axis: 'z', span: 42, speed: 1.26 },
        { dx: 48, dz: -130.2, axis: 'x', span: 40, speed: 1.38 },
      );
    } else if (region === 'sports' || region === 'racing' || region === 'airport') {
      candidateSpecs.push(
        { dx: -82, dz: 6.0, axis: 'x', span: 60, speed: 1.55 },
        { dx: 78, dz: -6.0, axis: 'x', span: 60, speed: 1.48 },
        { dx: 6.0, dz: -82, axis: 'z', span: 58, speed: 1.5 },
        { dx: -6.0, dz: 82, axis: 'z', span: 58, speed: 1.44 },
        { dx: 38, dz: 38, axis: 'idle', span: 0, speed: 0 },
      );
    } else if (region === 'industrial') {
      candidateSpecs.push(
        { dx: -76, dz: 6.0, axis: 'x', span: 54, speed: 1.38 },
        { dx: 6.0, dz: 78, axis: 'z', span: 54, speed: 1.42 },
        { dx: 130.4, dz: -55, axis: 'z', span: 44, speed: 1.34 },
        { dx: -68, dz: 130.4, axis: 'x', span: 44, speed: 1.4 },
      );
    } else if (region === 'beach') {
      candidateSpecs.push(
        { dx: -65, dz: 5.4, axis: 'x', span: 50, speed: 1.36 },
        { dx: 62, dz: -5.4, axis: 'x', span: 50, speed: 1.32 },
        { dx: -5.4, dz: -70, axis: 'z', span: 52, speed: 1.4 },
        { dx: 5.4, dz: 68, axis: 'z', span: 50, speed: 1.35 },
      );
    } else {
      // Trailhead walkers / explorers in Forest, Snow Mountains & Desert
      candidateSpecs.push(
        { dx: -38, dz: -18, axis: 'x', span: 28, speed: 1.25 },
        { dx: 32, dz: 24, axis: 'z', span: 28, speed: 1.28 },
      );
    }

    const isSpotClear = (wx: number, wz: number): boolean => {
      if (this.isInsideCoreProps(wx, wz) || isDeepOceanBlocked(wx, wz)) return false;
      if (worldHeightAt(wx, wz) < 0.85) return false;
      const road = getRoadInfoAt(wx, wz);
      if (road && road.dist < road.halfWidth + 0.8) return false;
      for (let c = 0; c < colliders.length; c++) {
        const b = colliders[c];
        if (wx > b.minX - 1.2 && wx < b.maxX + 1.2 && wz > b.minZ - 1.2 && wz < b.maxZ + 1.2) {
          return false;
        }
      }
      return true;
    };

    for (let i = 0; i < candidateSpecs.length; i++) {
      const c = candidateSpecs[i];
      const wx = centerX + c.dx;
      const wz = centerZ + c.dz;
      const halfSpan = c.span * 0.5;
      const minBound = (c.axis === 'x' ? wx : wz) - halfSpan;
      const maxBound = (c.axis === 'x' ? wx : wz) + halfSpan;
      const endAX = c.axis === 'x' ? minBound : wx;
      const endAZ = c.axis === 'z' ? minBound : wz;
      const endBX = c.axis === 'x' ? maxBound : wx;
      const endBZ = c.axis === 'z' ? maxBound : wz;
      if (!isSpotClear(wx, wz) || !isSpotClear(endAX, endAZ) || !isSpotClear(endBX, endBZ)) {
        continue;
      }

      const pal = NPC_CLOTHES_PALETTE[(seed + i) % NPC_CLOTHES_PALETTE.length];
      const spec: NpcSpec = {
        x: wx,
        z: wz,
        axis: c.axis,
        minBound,
        maxBound,
        speed: c.speed,
        shirt: pal.shirt,
        shorts: pal.shorts,
        skin: pal.skin,
        hair: pal.hair,
        hat: pal.hat,
        yaw: c.axis === 'idle' ? ((seed + i) % 6) * 1.04 : undefined,
      };
      const npc = buildNpcPersonFromSpec(this.textures, spec, seed + i);
      npc.root.position.set(npc.x, worldHeightAt(npc.x, npc.z), npc.z);
      npc.root.rotation.y = npc.yaw;
      group.add(npc.root);
      npcs.push(npc);
    }
  }

  private populateChunkBiomeProps(
    group: THREE.Group,
    colliders: WorldBoxCollider[],
    npcs: NpcPerson[],
    centerX: number,
    centerZ: number,
    region: RegionId,
    lod: LodLevel,
  ): void {
    const seed = Math.abs(Math.floor(centerX * 0.13 + centerZ * 0.29));
    const facadePalette = [
      this.decoCoralMat,
      this.decoTealMat,
      this.warmFacadeMat,
      this.skylineSlateMat,
      this.whiteFacadeMat,
    ];

    if (lod === 2) {
      // Distant horizon multi-tone skyline silhouettes (never plain white boxes)
      if (region === 'megacity' && seed % 2 === 0) {
        for (let t = 0; t < 2; t++) {
          const ox = t === 0 ? -95 : 105;
          const oz = t === 0 ? -80 : 95;
          const bx = centerX + ox;
          const bz = centerZ + oz;
          if (this.isInsideCoreProps(bx, bz)) continue;
          const h = 38 + ((seed + t * 5) % 5) * 14;
          const mat = facadePalette[(seed + t) % facadePalette.length];
          const block = new THREE.Mesh(new RoundedBoxGeometry(36, h, 36, 1, 2.2), mat);
          block.position.set(bx, worldHeightAt(bx, bz) + h * 0.5, bz);
          group.add(block);
        }
      }
      return;
    }

    // Build local neighborhood sub-roads cleanly before populating props and pedestrians
    this.populateChunkSubRoads(group, centerX, centerZ, region, lod);

    // Instanced trees/rocks for Forest, Village, Snow, Beach, Sports
    const count = lod === 0 ? 28 : 10;
    if (region === 'forest' || region === 'snow' || region === 'village' || region === 'sports' || region === 'beach') {
      const coneGeo = new THREE.ConeGeometry(2.5, 7.8, 7);
      coneGeo.translate(0, 5.0, 0);
      const trunkGeo = new THREE.CylinderGeometry(0.42, 0.55, 2.8, 6);
      trunkGeo.translate(0, 1.4, 0);
      const foliageMat = region === 'snow' ? this.snowMat : this.pineMat;
      const foliageInst = new THREE.InstancedMesh(coneGeo, foliageMat, count);
      const trunkInst = new THREE.InstancedMesh(trunkGeo, this.woodMat, count);

      let placed = 0;
      for (let i = 0; i < count; i++) {
        const px = centerX + (((seed + i * 73) % 420) - 210);
        const pz = centerZ + (((seed + i * 137) % 420) - 210);
        if (getRoadInfoAt(px, pz) || this.isOnLocalSubRoad(px, pz, centerX, centerZ, region, lod)) continue;
        if (this.isInsideCoreProps(px, pz) || isDeepOceanBlocked(px, pz)) continue;
        const py = worldHeightAt(px, pz);
        if (py < 0.85) continue;
        const sc = 0.85 + ((i * 7) % 5) * 0.14;
        _pos.set(px, py - 0.1, pz);
        _euler.set(0, i * 1.1, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc, sc);
        _m4.compose(_pos, _quat, _scale);
        foliageInst.setMatrixAt(placed, _m4);
        trunkInst.setMatrixAt(placed, _m4);
        placed++;
      }
      foliageInst.count = placed;
      trunkInst.count = placed;
      foliageInst.computeBoundingSphere();
      trunkInst.computeBoundingSphere();
      group.add(foliageInst, trunkInst);

      // Village cozy cottages sitting neatly inside sub-road blocks
      if (region === 'village' && lod === 0) {
        const cottageSlots: Array<[number, number]> = [
          [-56, -56],
          [56, 56],
          [-56, 56],
        ];
        for (let b = 0; b < cottageSlots.length; b++) {
          const bx = centerX + cottageSlots[b][0];
          const bz = centerZ + cottageSlots[b][1];
          if (this.isInsideCoreProps(bx, bz) || getRoadInfoAt(bx, bz)) continue;
          const by = worldHeightAt(bx, bz);
          if (by < 0.85) continue;
          const wall = new THREE.Mesh(new RoundedBoxGeometry(9.5, 4.4, 8.0, 2, 0.45), this.warmFacadeMat);
          wall.position.set(bx, by + 2.2, bz);
          wall.castShadow = true;
          wall.receiveShadow = true;
          const roof = new THREE.Mesh(new THREE.ConeGeometry(7.0, 3.4, 4), b % 2 === 0 ? this.redAccentMat : this.decoTealMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.set(bx, by + 5.9, bz);
          roof.castShadow = true;
          group.add(wall, roof);
          colliders.push({ minX: bx - 4.8, maxX: bx + 4.8, minZ: bz - 4.0, maxZ: bz + 4.0 });
        }
      }
    } else if (region === 'desert') {
      const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
      const rockInst = new THREE.InstancedMesh(rockGeo, this.sandRockMat, count);
      let placed = 0;
      for (let i = 0; i < count; i++) {
        const px = centerX + (((seed + i * 89) % 420) - 210);
        const pz = centerZ + (((seed + i * 151) % 420) - 210);
        if (getRoadInfoAt(px, pz)) continue;
        const py = worldHeightAt(px, pz);
        const sc = 0.9 + ((i * 5) % 6) * 0.35;
        _pos.set(px, py + sc * 0.4, pz);
        _euler.set(0, i * 0.8, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc * 1.4, sc * 0.65, sc);
        _m4.compose(_pos, _quat, _scale);
        rockInst.setMatrixAt(placed, _m4);
        placed++;
      }
      rockInst.count = placed;
      rockInst.computeBoundingSphere();
      group.add(rockInst);
    } else if (region === 'megacity' || region === 'industrial') {
      if (lod === 0 && region === 'megacity') {
        // Urban boulevard trees lining the primary E-W sub-road sidewalks (clearly clear of road & curbs)
        const treeGeo = new THREE.SphereGeometry(2.3, 8, 6);
        treeGeo.translate(0, 4.4, 0);
        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.38, 3.0, 6);
        trunkGeo.translate(0, 1.5, 0);
        const leafInst = new THREE.InstancedMesh(treeGeo, this.pineMat, 12);
        const trkInst = new THREE.InstancedMesh(trunkGeo, this.woodMat, 12);
        let tPlaced = 0;
        for (let t = 0; t < 12; t++) {
          const tx = centerX - 205 + t * 37;
          const tz = centerZ + (t % 2 === 0 ? -14 : 14);
          if (
            this.isInsideCoreProps(tx, tz) ||
            getRoadInfoAt(tx, tz) ||
            this.isOnLocalSubRoad(tx, tz, centerX, centerZ, region, lod)
          ) {
            continue;
          }
          const ty = worldHeightAt(tx, tz);
          _pos.set(tx, ty - 0.05, tz);
          _quat.identity();
          _scale.set(1, 1.05 + (t % 3) * 0.12, 1);
          _m4.compose(_pos, _quat, _scale);
          leafInst.setMatrixAt(tPlaced, _m4);
          trkInst.setMatrixAt(tPlaced, _m4);
          tPlaced++;
        }
        leafInst.count = tPlaced;
        trkInst.count = tPlaced;
        leafInst.computeBoundingSphere();
        trkInst.computeBoundingSphere();
        group.add(leafInst, trkInst);
      }

      // Multi-part Art Deco & Glass Towers placed strictly inside the 125m x 125m sub-road block quadrants
      const buildingSlots: Array<[number, number]> =
        lod === 0
          ? [
              [-62, -62],
              [62, -62],
              [-62, 62],
              [62, 62],
              [-185, -185],
              [185, 185],
            ]
          : [
              [-65, -65],
              [65, -65],
              [-65, 65],
              [65, 65],
            ];

      for (let b = 0; b < buildingSlots.length; b++) {
        const bx = centerX + buildingSlots[b][0];
        const bz = centerZ + buildingSlots[b][1];
        if (this.isInsideCoreProps(bx, bz) || getRoadInfoAt(bx, bz) || isDeepOceanBlocked(bx, bz)) continue;
        const by = worldHeightAt(bx, bz);
        if (by < 0.85) continue;
        const w = 24 + ((seed + b * 2) % 4) * 5;
        const h =
          region === 'megacity'
            ? 24 + ((seed + b * 7) % 6) * 10
            : 12 + ((seed + b * 3) % 3) * 4;
        const d = 24 + ((seed + b * 3) % 4) * 4;
        const mat =
          region === 'megacity'
            ? facadePalette[(seed + b) % facadePalette.length]
            : b % 2 === 0
              ? this.darkTrimMat
              : this.skylineSlateMat;

        const bMesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 1.4), mat);
        bMesh.position.set(bx, by + h * 0.5, bz);
        bMesh.castShadow = lod === 0;
        bMesh.receiveShadow = lod === 0;
        group.add(bMesh);

        // Glass window band & Art Deco rooftop crown so towers never look like flat boxes
        const crown = new THREE.Mesh(
          new RoundedBoxGeometry(w * 0.72, 3.2, d * 0.72, 2, 0.7),
          b % 2 === 0 ? this.blueAccentMat : this.darkTrimMat,
        );
        crown.position.set(bx, by + h + 1.4, bz);
        group.add(crown);

        if (lod === 0) {
          const glassBand = new THREE.Mesh(
            new RoundedBoxGeometry(w + 0.5, h * 0.62, d + 0.5, 2, 1.1),
            this.glassMat,
          );
          glassBand.position.set(bx, by + h * 0.54, bz);
          group.add(glassBand);

          colliders.push({
            minX: bx - w * 0.5,
            maxX: bx + w * 0.5,
            minZ: bz - d * 0.5,
            maxZ: bz + d * 0.5,
          });
        }
      }
    }

    // Spawn curved animated pedestrians across LOD 0 chunks
    if (lod === 0) {
      this.populateChunkNpcs(group, colliders, npcs, centerX, centerZ, region, seed);
    }
  }

  /**
   * Builds composite multi-part 3D prefabs for every POI & Region Landmark with animated enterable doors!
   */
  private buildPoiPrefab(
    poi: WorldPoi,
    lod: LodLevel,
  ): { group: THREE.Group; collider: WorldBoxCollider | null; door: BuildingDoorTrigger | null } {
    const group = new THREE.Group();
    const y = worldHeightAt(poi.x, poi.z);
    group.position.set(poi.x, y, poi.z);

    if (lod >= 1) {
      const markerH = poi.category === 'region' || poi.category === 'sports' ? 28 : 13;
      const lodMat =
        poi.category === 'sports'
          ? this.emeraldMat
          : poi.category === 'petrol'
            ? this.redAccentMat
            : poi.category === 'police' || poi.category === 'bus'
              ? this.blueAccentMat
              : poi.category === 'hospital'
                ? this.decoCoralMat
                : this.skylineSlateMat;
      const simple = new THREE.Mesh(
        new RoundedBoxGeometry(18, markerH, 18, 2, 1.6),
        lodMat,
      );
      simple.position.y = markerH * 0.5;
      group.add(simple);
      return { group, collider: null, door: null };
    }

    let collider: WorldBoxCollider | null = null;
    let doorLocal: { x: number; z: number; yaw: number } | null = null;

    switch (poi.category) {
      case 'petrol': {
        // Multi-part Drive-In Petrol Station: Canopy + 4 Pillars + 2 Pump Islands + Kiosk Shop
        const canopy = new THREE.Mesh(new RoundedBoxGeometry(15, 1.1, 10, 3, 0.35), this.redAccentMat);
        canopy.position.set(0, 5.2, 0);
        canopy.castShadow = true;
        const fascia = new THREE.Mesh(new RoundedBoxGeometry(15.2, 0.45, 10.2, 2, 0.15), this.goldAccentMat);
        fascia.position.set(0, 5.8, 0);
        group.add(canopy, fascia);

        [[-5.5, -3.5], [5.5, -3.5], [-5.5, 3.5], [5.5, 3.5]].forEach(([px, pz]) => {
          const pillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 4.4, 5, 8), this.steelMat);
          pillar.position.set(px, 2.5, pz);
          pillar.castShadow = true;
          group.add(pillar);
        });

        [-2.8, 2.8].forEach((ix) => {
          const pump = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.9, 0.7, 3, 0.18), this.whiteFacadeMat);
          pump.position.set(ix, 0.95, 0);
          pump.castShadow = true;
          group.add(pump);
        });

        const shop = new THREE.Mesh(new RoundedBoxGeometry(7.5, 3.8, 4.5, 3, 0.4), this.warmFacadeMat);
        shop.position.set(0, 1.9, -7.8);
        shop.castShadow = true;
        group.add(shop);
        collider = { minX: poi.x - 4, maxX: poi.x + 4, minZ: poi.z - 10.2, maxZ: poi.z - 5.4 };
        doorLocal = { x: 0, z: -5.45, yaw: 0 };
        break;
      }

      case 'garage': {
        // Sunset Customs Repair & Respray Garage
        const hall = new THREE.Mesh(new RoundedBoxGeometry(14, 5.6, 10, 3, 0.5), this.darkTrimMat);
        hall.position.set(0, 2.8, -2);
        hall.castShadow = true;
        const sign = new THREE.Mesh(new RoundedBoxGeometry(10, 1.3, 0.6, 2, 0.2), this.goldAccentMat);
        sign.position.set(0, 6.1, 2.9);
        const bayArch = new THREE.Mesh(new RoundedBoxGeometry(8.5, 3.6, 1.2, 3, 0.35), this.redAccentMat);
        bayArch.position.set(0, 1.8, 3.1);
        group.add(hall, sign, bayArch);
        collider = { minX: poi.x - 7, maxX: poi.x + 7, minZ: poi.z - 7, maxZ: poi.z + 2.2 };
        doorLocal = { x: 0, z: 3.15, yaw: 0 };
        break;
      }

      case 'hospital': {
        // Multi-part Hospital + Red Cross Tower + Emergency Department Ambulance Canopy & Bay
        const main = new THREE.Mesh(new RoundedBoxGeometry(16, 11, 12, 3, 0.7), this.whiteFacadeMat);
        main.position.y = 5.5;
        main.castShadow = true;
        const winUpper = new THREE.Mesh(new RoundedBoxGeometry(13.2, 2.2, 12.2, 2, 0.25), this.glassMat);
        winUpper.position.y = 5.2;
        const crossV = new THREE.Mesh(new RoundedBoxGeometry(1.1, 3.4, 0.5, 2, 0.15), this.redAccentMat);
        crossV.position.set(0, 8.6, 6.1);
        const crossH = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.1, 0.5, 2, 0.15), this.redAccentMat);
        crossH.position.set(0, 8.6, 6.1);
        const canopy = new THREE.Mesh(new RoundedBoxGeometry(7.6, 0.6, 4.6, 2, 0.22), this.blueAccentMat);
        canopy.position.set(0, 3.45, 8.0);
        const erStrip = new THREE.Mesh(new RoundedBoxGeometry(5.2, 0.34, 0.24, 2, 0.08), this.redAccentMat);
        erStrip.position.set(0, 3.48, 10.25);
        const bayPad = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.08, 7.2, 2, 0.04), this.redAccentMat);
        bayPad.position.set(12.2, 0.05, 3.0);
        group.add(main, winUpper, crossV, crossH, canopy, erStrip, bayPad);
        collider = { minX: poi.x - 8, maxX: poi.x + 8, minZ: poi.z - 6, maxZ: poi.z + 6 };
        doorLocal = { x: 0, z: 6.1, yaw: 0 };
        break;
      }

      case 'police': {
        // Police Station Precinct + Blue/Red Light Beacon + Police Parking Bay
        const body = new THREE.Mesh(new RoundedBoxGeometry(14, 7.5, 11, 3, 0.6), this.whiteFacadeMat);
        body.position.y = 3.75;
        body.castShadow = true;
        const stripe = new THREE.Mesh(new RoundedBoxGeometry(14.3, 1.1, 11.3, 2, 0.2), this.blueAccentMat);
        stripe.position.y = 6.2;
        const glassBand = new THREE.Mesh(new RoundedBoxGeometry(12.2, 1.6, 11.12, 2, 0.2), this.glassMat);
        glassBand.position.y = 4.1;
        const canopy = new THREE.Mesh(new RoundedBoxGeometry(6.4, 0.55, 3.8, 2, 0.2), this.blueAccentMat);
        canopy.position.set(0, 3.35, 7.2);
        const beaconL = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), this.redAccentMat);
        beaconL.position.set(-1.1, 7.8, 5.2);
        const beaconR = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), this.blueAccentMat);
        beaconR.position.set(1.1, 7.8, 5.2);

        // Marked Police Parking Apron on east side (+10.8 local X)
        const parkingPad = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.08, 12.6, 2, 0.04), this.darkTrimMat);
        parkingPad.position.set(10.8, 0.05, -0.5);
        const parkingStripe = new THREE.Mesh(new RoundedBoxGeometry(6.0, 0.09, 0.24, 2, 0.02), this.blueAccentMat);
        parkingStripe.position.set(10.8, 0.06, -0.5);
        const parkingStopN = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 2.2, 4, 8), this.goldAccentMat);
        parkingStopN.rotation.z = Math.PI / 2;
        parkingStopN.position.set(10.8, 0.12, -5.8);
        const parkingStopS = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 2.2, 4, 8), this.goldAccentMat);
        parkingStopS.rotation.z = Math.PI / 2;
        parkingStopS.position.set(10.8, 0.12, 4.8);
        group.add(body, stripe, glassBand, canopy, beaconL, beaconR, parkingPad, parkingStripe, parkingStopN, parkingStopS);
        collider = { minX: poi.x - 7, maxX: poi.x + 7, minZ: poi.z - 5.5, maxZ: poi.z + 5.5 };
        doorLocal = { x: 0, z: 5.6, yaw: 0 };
        break;
      }

      case 'railway': {
        // Covered Railway Station Platform + Clock Arch
        const platform = new THREE.Mesh(new RoundedBoxGeometry(9, 0.8, 22, 3, 0.25), this.warmFacadeMat);
        platform.position.y = 0.4;
        const hall = new THREE.Mesh(new RoundedBoxGeometry(6.5, 4.8, 16, 3, 0.5), this.whiteFacadeMat);
        hall.position.set(1.0, 3.0, 0);
        hall.castShadow = true;
        const roof = new THREE.Mesh(new RoundedBoxGeometry(11.5, 0.6, 22, 3, 0.25), this.blueAccentMat);
        roof.position.y = 5.8;
        group.add(platform, hall, roof);
        collider = { minX: poi.x - 3, maxX: poi.x + 4.5, minZ: poi.z - 8, maxZ: poi.z + 8 };
        doorLocal = { x: 4.35, z: 0, yaw: Math.PI / 2 };
        break;
      }

      case 'bus': {
        // Bus Terminal Canopy + Parked City Transit Bus
        const canopy = new THREE.Mesh(new RoundedBoxGeometry(14, 0.65, 18, 3, 0.25), this.blueAccentMat);
        canopy.position.y = 4.9;
        canopy.castShadow = true;
        const kiosk = new THREE.Mesh(new RoundedBoxGeometry(5, 3.5, 8, 3, 0.4), this.whiteFacadeMat);
        kiosk.position.set(4.0, 1.75, 0);
        const busBody = new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.7, 9.5, 4, 0.48), this.goldAccentMat);
        busBody.position.set(-2.5, 1.65, 0);
        busBody.castShadow = true;
        const busWin = new THREE.Mesh(new RoundedBoxGeometry(2.64, 0.9, 8.2, 2, 0.15), this.glassMat);
        busWin.position.set(-2.5, 2.25, 0);
        group.add(canopy, kiosk, busBody, busWin);
        collider = { minX: poi.x + 1.5, maxX: poi.x + 6.5, minZ: poi.z - 4, maxZ: poi.z + 4 };
        doorLocal = { x: 1.4, z: 0, yaw: -Math.PI / 2 };
        break;
      }

      case 'showroom': {
        // Glass Vehicle Showroom + Turntable Plinth + Display Hypercar Silhouette
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8.0, 0.4, 24), this.darkTrimMat);
        plinth.position.y = 0.2;
        const glassWall = new THREE.Mesh(new RoundedBoxGeometry(14, 5.2, 11, 3, 0.9), this.glassMat);
        glassWall.position.y = 2.8;
        const roof = new THREE.Mesh(new RoundedBoxGeometry(15.5, 0.7, 12.5, 3, 0.35), this.whiteFacadeMat);
        roof.position.y = 5.6;
        const displayCar = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.95, 4.4, 4, 0.35), this.redAccentMat);
        displayCar.position.set(0, 0.9, 0);
        group.add(plinth, glassWall, roof, displayCar);
        collider = { minX: poi.x - 7, maxX: poi.x + 7, minZ: poi.z - 5.5, maxZ: poi.z + 5.5 };
        doorLocal = { x: 0, z: 5.6, yaw: 0 };
        break;
      }

      case 'shop': {
        // Colorful Retail Shops & Cafes
        const block = new THREE.Mesh(new RoundedBoxGeometry(12, 5.4, 10, 3, 0.45), this.warmFacadeMat);
        block.position.y = 2.7;
        block.castShadow = true;
        const awning = new THREE.Mesh(new RoundedBoxGeometry(11.6, 0.45, 2.8, 2, 0.18), this.redAccentMat);
        awning.position.set(0, 3.1, 5.8);
        awning.rotation.x = 0.28;
        const sign = new THREE.Mesh(new RoundedBoxGeometry(8.5, 1.1, 0.4, 2, 0.15), this.goldAccentMat);
        sign.position.set(0, 5.9, 4.8);
        group.add(block, awning, sign);
        collider = { minX: poi.x - 6, maxX: poi.x + 6, minZ: poi.z - 5, maxZ: poi.z + 5 };
        doorLocal = { x: 0, z: 5.1, yaw: 0 };
        break;
      }

      case 'sports': {
        // Olympic Sports Arena Bowl + Turf Pitch + 4 Floodlight Towers
        const turf = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 0.2, 32), this.emeraldMat);
        turf.position.y = 0.15;
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(52, 42, 16, 28, 1, true),
          this.whiteFacadeMat,
        );
        bowl.position.y = 8;
        const roofRing = new THREE.Mesh(new THREE.TorusGeometry(48, 3.2, 8, 32), this.blueAccentMat);
        roofRing.rotation.x = Math.PI / 2;
        roofRing.position.y = 16.5;
        group.add(turf, bowl, roofRing);

        if (poi.id !== 'poi-park' && poi.id !== 'poi-volleyball') {
          doorLocal = { x: 0, z: 42.5, yaw: 0 };
        }

        [[-42, -42], [42, -42], [-42, 42], [42, 42]].forEach(([tx, tz]) => {
          const mast = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 24, 5, 8), this.steelMat);
          mast.position.set(tx, 12, tz);
          const head = new THREE.Mesh(new RoundedBoxGeometry(5, 2, 1.5, 2, 0.3), this.goldAccentMat);
          head.position.set(tx, 25, tz);
          group.add(mast, head);
        });
        break;
      }

      case 'region':
      default: {
        // Signature Regional Landmarks (Airport, Racing, Industrial, Village, Snow, Desert, Mega City)
        if (poi.region === 'airport') {
          const runway = new THREE.Mesh(new THREE.PlaneGeometry(34, 340), this.asphaltMat);
          runway.rotation.x = -Math.PI / 2;
          runway.position.set(45, 0.08, 0);
          const terminal = new THREE.Mesh(new RoundedBoxGeometry(36, 12, 18, 3, 1.2), this.whiteFacadeMat);
          terminal.position.set(-32, 6, 0);
          const towerStem = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 30, 12), this.whiteFacadeMat);
          towerStem.position.set(-22, 15, -35);
          const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 4.2, 4.5, 14), this.glassMat);
          towerCab.position.set(-22, 31, -35);
          const jetBody = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 18, 8, 12), this.whiteFacadeMat);
          jetBody.rotation.x = Math.PI / 2;
          jetBody.position.set(8, 2.8, 15);
          const jetWing = new THREE.Mesh(new RoundedBoxGeometry(22, 0.45, 4.2, 2, 0.2), this.steelMat);
          jetWing.position.set(8, 2.6, 15);
          group.add(runway, terminal, towerStem, towerCab, jetBody, jetWing);
          doorLocal = { x: -32, z: 9.1, yaw: 0 };
        } else if (poi.region === 'racing') {
          const track = new THREE.Mesh(new THREE.RingGeometry(48, 66, 40), this.asphaltMat);
          track.rotation.x = -Math.PI / 2;
          track.position.y = 0.1;
          const gantryL = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 10, 4, 8), this.redAccentMat);
          gantryL.position.set(-48, 5, 0);
          const gantryR = gantryL.clone();
          gantryR.position.set(-66, 5, 0);
          const banner = new THREE.Mesh(new RoundedBoxGeometry(20, 2.2, 1.1, 2, 0.2), this.goldAccentMat);
          banner.position.set(-57, 9.5, 0);
          const stand = new THREE.Mesh(new RoundedBoxGeometry(12, 8, 34, 3, 0.6), this.whiteFacadeMat);
          stand.position.set(-80, 4, 0);
          group.add(track, gantryL, gantryR, banner, stand);
        } else if (poi.region === 'industrial') {
          const hall = new THREE.Mesh(new RoundedBoxGeometry(28, 12, 22, 3, 0.8), this.darkTrimMat);
          hall.position.set(-14, 6, 0);
          const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 26, 12), this.redAccentMat);
          stack1.position.set(-22, 13, -12);
          const stack2 = stack1.clone();
          stack2.position.z = 12;
          const silo1 = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 14, 16), this.steelMat);
          silo1.position.set(16, 7, -8);
          const silo2 = silo1.clone();
          silo2.position.z = 8;
          group.add(hall, stack1, stack2, silo1, silo2);
        } else if (poi.region === 'village') {
          [[-16, -12], [16, -12], [-16, 14]].forEach(([cx, cz]) => {
            const wall = new THREE.Mesh(new RoundedBoxGeometry(8, 4.2, 7, 3, 0.35), this.warmFacadeMat);
            wall.position.set(cx, 2.1, cz);
            const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.2, 4), this.redAccentMat);
            roof.rotation.y = Math.PI / 4;
            roof.position.set(cx, 5.6, cz);
            group.add(wall, roof);
          });
          doorLocal = { x: -16, z: 17.6, yaw: 0 };
        } else if (poi.region === 'snow') {
          const lodge = new THREE.Mesh(new RoundedBoxGeometry(18, 6.5, 12, 3, 0.5), this.woodMat);
          lodge.position.set(0, 3.25, -14);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.2, 4), this.snowMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.set(0, 8.8, -14);
          group.add(lodge, roof);
        } else if (poi.region === 'desert') {
          const mesa = new THREE.Mesh(new THREE.CylinderGeometry(14, 20, 14, 10), this.sandRockMat);
          mesa.position.set(22, 7, -18);
          const pool = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 0.25, 20), this.glassMat);
          pool.position.set(-14, 0.15, 10);
          group.add(mesa, pool);
        } else {
          // Mega City Skyscraper Plaza Landmark
          const tower = new THREE.Mesh(new RoundedBoxGeometry(22, 54, 22, 3, 1.6), this.whiteFacadeMat);
          tower.position.set(-18, 27, -18);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 14, 12), this.blueAccentMat);
          spire.position.set(-18, 61, -18);
          group.add(tower, spire);
        }
        break;
      }
    }

    let door: BuildingDoorTrigger | null = null;
    const kind = poiToBuildingKind(poi);
    if (doorLocal && kind) {
      const doorRig = createAnimatedDoorRig({
        style: getDoorStyleForKind(kind),
      });
      doorRig.group.position.set(doorLocal.x, 0, doorLocal.z);
      doorRig.group.rotation.y = doorLocal.yaw;
      group.add(doorRig.group);
      door = {
        id: poi.id,
        name: poi.name,
        kind,
        doorX: poi.x + doorLocal.x,
        doorY: y,
        doorZ: poi.z + doorLocal.z,
        faceYaw: doorLocal.yaw,
        doorRig,
      };
    }

    return { group, collider, door };
  }

  public dispose(): void {
    this.chunks.forEach((c) => {
      this.root.remove(c.group);
      disposeGroupGeometries(c.group);
    });
    this.chunks.clear();
    disposeGroupGeometries(this.permanentProps);
    this.scene.remove(this.root);
    this.scene.remove(this.gpsBeacon);
    this.scene.remove(this.commuterTrain);
    this.gpsChevrons.forEach((m) => this.scene.remove(m));
  }
}
