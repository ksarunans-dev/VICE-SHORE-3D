import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { isOccupiedByCoreExtraBuilding } from './buildings';
import { ProceduralTextures } from './textures';
import { groundHeightAt } from './terrain';
import { ControlMode } from './types';

export interface PlayerRig {
  root: THREE.Group;
  contactShadow: THREE.Mesh;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
}

export function createPlayerModel(textures: ProceduralTextures): PlayerRig {
  const root = new THREE.Group();

  // Contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  root.add(shadow);

  // Calibrated PBR materials (roughness varies >= 0.25 across skin, linen, rubber, metal)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd69f78,
    roughness: 0.56,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: textures.shirtFabric,
    roughness: 0.84,
    metalness: 0.0,
  });
  const teeMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.9,
    metalness: 0.0,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: 0x22495a,
    roughness: 0.86,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xeae6dc,
    roughness: 0.68,
    metalness: 0.04,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xc29b68,
    roughness: 0.92,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2c2018,
    roughness: 0.78,
    metalness: 0.05,
  });
  const frameGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe6c167,
    roughness: 0.2,
    metalness: 0.92,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x161c24,
    roughness: 0.08,
    metalness: 0.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const watchSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee3,
    roughness: 0.18,
    metalness: 0.94,
  });

  // Hips root (0.92m above ground)
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.17, 0.22, 4, 0.075), shortsMat);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Legs helper (100% curved capsule limbs & rounded sneakers)
  const makeLeg = (side: -1 | 1) => {
    const thighGroup = new THREE.Group();
    thighGroup.position.set(side * 0.105, -0.05, 0);

    const shortLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.12, 6, 14), shortsMat);
    shortLeg.position.y = -0.13;
    shortLeg.castShadow = true;
    thighGroup.add(shortLeg);

    const upperSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.09, 6, 12), skinMat);
    upperSkin.position.y = -0.32;
    upperSkin.castShadow = true;
    thighGroup.add(upperSkin);

    const shinGroup = new THREE.Group();
    shinGroup.position.y = -0.41;
    thighGroup.add(shinGroup);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.29, 6, 12), skinMat);
    calf.position.y = -0.195;
    calf.castShadow = true;
    shinGroup.add(calf);

    // Rounded Sneaker (upper + contoured sole, zero sharp edges)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.41, 0.04);
    const shoeUpper = new THREE.Mesh(new RoundedBoxGeometry(0.106, 0.076, 0.23, 4, 0.036), shoeMat);
    shoeUpper.position.y = -0.015;
    shoeUpper.castShadow = true;
    const shoeSole = new THREE.Mesh(new RoundedBoxGeometry(0.114, 0.026, 0.242, 3, 0.012), soleMat);
    shoeSole.position.y = -0.058;
    shoeGroup.add(shoeUpper, shoeSole);
    shinGroup.add(shoeGroup);

    hips.add(thighGroup);
    return { thighGroup, shinGroup };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso (layered open curved Cuban shirt over sculpted white tank)
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const innerTee = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.21, 8, 16), teeMat);
  innerTee.scale.set(1.12, 1, 0.72);
  innerTee.position.y = 0.24;
  innerTee.castShadow = true;
  torso.add(innerTee);

  const shirtBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.23, 6, 14), shirtMat);
  shirtBack.scale.set(1.18, 1, 0.62);
  shirtBack.position.set(0, 0.24, -0.032);
  shirtBack.castShadow = true;
  torso.add(shirtBack);

  [-0.084, 0.084].forEach((sx) => {
    const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.23, 6, 12), shirtMat);
    lapel.scale.set(0.92, 1, 1.12);
    lapel.position.set(sx, 0.24, -0.005);
    lapel.castShadow = true;
    torso.add(lapel);
  });

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.024, 10, 20, Math.PI * 1.4), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.8;
  collar.position.set(0, 0.48, 0.01);
  torso.add(collar);

  // Head + Neck + Curved Hair + Aviators
  const head = new THREE.Group();
  head.position.y = 0.51;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.04, 6, 12), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.116, 18, 16), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.y = 0.17;
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 12), skinMat);
  jaw.scale.set(0.94, 0.72, 1.02);
  jaw.position.set(0, 0.11, 0.025);
  head.add(jaw);

  // Textured layered curved hair (cleanly above forehead)
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
  hairCrown.scale.set(0.95, 1.0, 1.02);
  hairCrown.position.set(0, 0.205, -0.012);
  hairCrown.castShadow = true;
  head.add(hairCrown);

  const hairFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.085, 6, 12), hairMat);
  hairFront.rotation.z = Math.PI / 2;
  hairFront.rotation.x = 0.18;
  hairFront.position.set(0, 0.272, 0.036);
  head.add(hairFront);

  // Subtle rounded ears for natural silhouette
  [-0.108, 0.108].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skinMat);
    ear.scale.set(0.45, 0.95, 0.72);
    ear.position.set(ex, 0.165, -0.005);
    head.add(ear);
  });

  // Sleek Gold-Rimmed Aviator Sunglasses (low glare so lenses never look like white eye dots)
  const aviatorLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d2b38,
    roughness: 0.3,
    metalness: 0.15,
    clearcoat: 0.28,
    clearcoatRoughness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const leftLens = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 10), aviatorLensMat);
  leftLens.scale.set(1.08, 0.92, 0.24);
  leftLens.position.set(-0.04, 0.175, 0.109);
  const rightLens = leftLens.clone();
  rightLens.position.x = 0.04;
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.032, 4, 8), frameGoldMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.186, 0.111);
  const browBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.11, 4, 8), frameGoldMat);
  browBar.rotation.z = Math.PI / 2;
  browBar.position.set(0, 0.196, 0.109);
  head.add(leftLens, rightLens, bridge, browBar);

  // Arms (100% curved capsule segments & torus watch)
  const makeArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.22, 0.44, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.065, 6, 12), shirtMat);
    sleeve.position.y = -0.07;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.08, 6, 10), skinMat);
    upperArm.position.y = -0.18;
    upperArm.castShadow = true;
    armGroup.add(upperArm);

    const forearmGroup = new THREE.Group();
    forearmGroup.position.y = -0.26;
    armGroup.add(forearmGroup);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.17, 6, 10), skinMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    forearmGroup.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), skinMat);
    hand.scale.set(0.85, 1.1, 0.75);
    hand.position.y = -0.255;
    forearmGroup.add(hand);

    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 16), watchSteelMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.y = -0.21;
      forearmGroup.add(watch);
    }

    torso.add(armGroup);
    return { armGroup, forearmGroup };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  return {
    root,
    contactShadow: shadow,
    hips,
    torso,
    head,
    leftArm: leftArmRig.armGroup,
    leftForearm: leftArmRig.forearmGroup,
    rightArm: rightArmRig.armGroup,
    rightForearm: rightArmRig.forearmGroup,
    leftThigh: leftLeg.thighGroup,
    leftShin: leftLeg.shinGroup,
    rightThigh: rightLeg.thighGroup,
    rightShin: rightLeg.shinGroup,
    shirtMat,
    shortsMat,
  };
}

export function animatePlayerRig(
  rig: PlayerRig,
  speedRatio: number,
  walkPhase: number,
  elapsed: number,
  controlMode: ControlMode = 'foot',
  steerAngle = 0,
): void {
  if (controlMode === 'supercar') {
    rig.hips.position.y = 0.2;
    rig.hips.rotation.y = 0;
    rig.torso.rotation.x = -0.24;
    rig.torso.rotation.y = 0;
    rig.head.rotation.y = steerAngle * 0.45;
    rig.head.rotation.x = 0.14;
    rig.leftThigh.rotation.x = -1.68;
    rig.rightThigh.rotation.x = -1.68;
    rig.leftShin.rotation.x = 0.24;
    rig.rightShin.rotation.x = 0.24;
    rig.leftArm.rotation.set(-0.86, 0, -0.14);
    rig.rightArm.rotation.set(-0.86, 0, 0.14);
    rig.leftForearm.rotation.x = -0.42;
    rig.rightForearm.rotation.x = -0.42;
    return;
  }

  if (controlMode === 'car' || controlMode === 'npc_car') {
    rig.hips.position.y = 0.22;
    rig.hips.rotation.y = 0;
    rig.torso.rotation.x = -0.18;
    rig.torso.rotation.y = 0;
    rig.head.rotation.y = steerAngle * 0.45;
    rig.head.rotation.x = 0.08;
    rig.leftThigh.rotation.x = -1.56;
    rig.rightThigh.rotation.x = -1.56;
    rig.leftShin.rotation.x = 0.46;
    rig.rightShin.rotation.x = 0.46;
    rig.leftArm.rotation.set(-0.92, 0, -0.14);
    rig.rightArm.rotation.set(-0.92, 0, 0.14);
    rig.leftForearm.rotation.x = -0.45;
    rig.rightForearm.rotation.x = -0.45;
    return;
  }

  if (controlMode === 'suv') {
    rig.hips.position.y = 0.28;
    rig.hips.rotation.y = 0;
    rig.torso.rotation.x = -0.1;
    rig.torso.rotation.y = 0;
    rig.head.rotation.y = steerAngle * 0.45;
    rig.head.rotation.x = 0.04;
    rig.leftThigh.rotation.x = -1.46;
    rig.rightThigh.rotation.x = -1.46;
    rig.leftShin.rotation.x = 0.72;
    rig.rightShin.rotation.x = 0.72;
    rig.leftArm.rotation.set(-0.88, 0, -0.16);
    rig.rightArm.rotation.set(-0.88, 0, 0.16);
    rig.leftForearm.rotation.x = -0.42;
    rig.rightForearm.rotation.x = -0.42;
    return;
  }

  if (controlMode === 'bike') {
    rig.hips.position.y = 0.36;
    rig.hips.rotation.y = 0;
    rig.torso.rotation.x = 0.28;
    rig.torso.rotation.y = 0;
    rig.head.rotation.y = steerAngle * 0.45;
    rig.head.rotation.x = -0.14;
    rig.leftThigh.rotation.x = -0.82;
    rig.rightThigh.rotation.x = -0.82;
    rig.leftShin.rotation.x = 1.12;
    rig.rightShin.rotation.x = 1.12;
    rig.leftArm.rotation.set(-0.88, 0, -0.22);
    rig.rightArm.rotation.set(-0.88, 0, 0.22);
    rig.leftForearm.rotation.x = -0.32;
    rig.rightForearm.rotation.x = -0.32;
    return;
  }

  const moving = THREE.MathUtils.clamp(speedRatio, 0, 1.5);
  const stride = Math.sin(walkPhase);
  const strideOpp = Math.sin(walkPhase + Math.PI);

  // Subtle hip bob & sway
  const bob =
    moving > 0.05
      ? Math.abs(Math.sin(walkPhase)) * 0.042 * Math.min(moving, 1.2)
      : Math.sin(elapsed * 1.8) * 0.008;
  rig.hips.position.y = 0.92 + bob;
  rig.hips.rotation.y = stride * 0.06 * Math.min(moving, 1);

  // Legs
  const legSwing = 0.56 * Math.min(moving, 1.25);
  rig.leftThigh.rotation.x = stride * legSwing;
  rig.rightThigh.rotation.x = strideOpp * legSwing;
  rig.leftShin.rotation.x = Math.max(0, -stride * 0.65 * Math.min(moving, 1.25));
  rig.rightShin.rotation.x = Math.max(0, -strideOpp * 0.65 * Math.min(moving, 1.25));

  // Torso lean & breathing
  rig.torso.rotation.x = 0.06 * Math.min(moving, 1.2);
  rig.torso.rotation.y = -stride * 0.07 * Math.min(moving, 1);
  rig.head.rotation.y = Math.sin(elapsed * 0.55) * 0.08;
  rig.head.rotation.x = 0;

  // Arms
  const armSwing = 0.45 * Math.min(moving, 1.25);
  rig.leftArm.rotation.x = strideOpp * armSwing;
  rig.leftForearm.rotation.x = -0.22 - Math.max(0, strideOpp * 0.25);
  rig.leftArm.rotation.z = -0.07;

  rig.rightArm.rotation.x = stride * armSwing;
  rig.rightForearm.rotation.x = -0.22 - Math.max(0, stride * 0.25);
  rig.rightArm.rotation.z = 0.07;
}

export interface VehicleObstacle {
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  halfL: number;
}

export interface NpcWalkTarget {
  x: number;
  z: number;
  postAxis: 'z' | 'idle';
  minBound: number;
  maxBound: number;
  postSpeed: number;
}

export type NpcRole =
  | 'civilian'
  | 'resident'
  | 'doctor'
  | 'nurse'
  | 'patient'
  | 'paramedic'
  | 'police_officer'
  | 'detective';

export interface NpcSpec {
  x: number;
  z: number;
  axis: 'z' | 'x' | 'idle';
  minBound: number;
  maxBound: number;
  speed: number;
  shirt: number;
  shorts: number;
  skin: number;
  hair: number;
  hat: boolean;
  yaw?: number;
  role?: NpcRole;
  scale?: number;
}

export interface NpcPerson {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  axis: 'z' | 'x' | 'idle';
  minBound: number;
  maxBound: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  role?: NpcRole;
  walkTarget?: NpcWalkTarget | null;
}

interface SharedNpcAssets {
  shadowGeo: THREE.PlaneGeometry;
  pelvisGeo: RoundedBoxGeometry;
  upperLegGeo: THREE.CapsuleGeometry;
  lowerLegGeo: THREE.CapsuleGeometry;
  shoeGeo: RoundedBoxGeometry;
  chestGeo: THREE.CapsuleGeometry;
  neckGeo: THREE.CapsuleGeometry;
  skullGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  brimGeo: THREE.SphereGeometry;
  crownGeo: THREE.SphereGeometry;
  sleeveGeo: THREE.CapsuleGeometry;
  limbGeo: THREE.CapsuleGeometry;
  coatSkirtGeo: RoundedBoxGeometry;
  stethoRingGeo: THREE.TorusGeometry;
  stethoBellGeo: THREE.CylinderGeometry;
  nurseCapGeo: RoundedBoxGeometry;
  clipboardGeo: RoundedBoxGeometry;
  badgeGeo: RoundedBoxGeometry;
  dutyBeltGeo: RoundedBoxGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  getMat: (kind: string, color: number, roughness: number, metalness?: number) => THREE.MeshStandardMaterial;
}

let _sharedNpcAssets: SharedNpcAssets | null = null;
function getSharedNpcAssets(textures: ProceduralTextures): SharedNpcAssets {
  if (_sharedNpcAssets) return _sharedNpcAssets;
  const mark = <T extends THREE.BufferGeometry>(g: T): T => {
    g.userData.sharedNpcGeo = true;
    return g;
  };
  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (kind: string, color: number, roughness: number, metalness = 0): THREE.MeshStandardMaterial => {
    const key = `${kind}:${color}`;
    let mat = matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      matCache.set(key, mat);
    }
    return mat;
  };
  _sharedNpcAssets = {
    shadowGeo: mark(new THREE.PlaneGeometry(0.78, 0.78)),
    pelvisGeo: mark(new RoundedBoxGeometry(0.31, 0.15, 0.2, 3, 0.065)),
    upperLegGeo: mark(new THREE.CapsuleGeometry(0.068, 0.16, 5, 10)),
    lowerLegGeo: mark(new THREE.CapsuleGeometry(0.048, 0.36, 5, 10)),
    shoeGeo: mark(new RoundedBoxGeometry(0.098, 0.072, 0.2, 3, 0.032)),
    chestGeo: mark(new THREE.CapsuleGeometry(0.148, 0.19, 6, 12)),
    neckGeo: mark(new THREE.CapsuleGeometry(0.05, 0.065, 5, 10)),
    skullGeo: mark(new THREE.SphereGeometry(0.106, 14, 10)),
    hairGeo: mark(new THREE.SphereGeometry(0.111, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    brimGeo: mark(new THREE.SphereGeometry(0.195, 16, 10)),
    crownGeo: mark(new THREE.SphereGeometry(0.115, 14, 10)),
    sleeveGeo: mark(new THREE.CapsuleGeometry(0.054, 0.06, 5, 10)),
    limbGeo: mark(new THREE.CapsuleGeometry(0.038, 0.28, 5, 10)),
    coatSkirtGeo: mark(new RoundedBoxGeometry(0.34, 0.26, 0.23, 3, 0.075)),
    stethoRingGeo: mark(new THREE.TorusGeometry(0.095, 0.014, 8, 18, Math.PI * 1.35)),
    stethoBellGeo: mark(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12)),
    nurseCapGeo: mark(new RoundedBoxGeometry(0.16, 0.065, 0.075, 2, 0.02)),
    clipboardGeo: mark(new RoundedBoxGeometry(0.17, 0.22, 0.024, 2, 0.008)),
    badgeGeo: mark(new RoundedBoxGeometry(0.055, 0.065, 0.018, 2, 0.006)),
    dutyBeltGeo: mark(new RoundedBoxGeometry(0.34, 0.065, 0.225, 3, 0.025)),
    shadowMat: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    }),
    shoeMat: new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.78 }),
    hatMat: new THREE.MeshStandardMaterial({ color: 0xebdcb9, roughness: 0.85 }),
    getMat,
  };
  return _sharedNpcAssets;
}

export function buildNpcPersonFromSpec(textures: ProceduralTextures, spec: NpcSpec, idx: number): NpcPerson {
  const a = getSharedNpcAssets(textures);
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(a.shadowGeo, a.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  root.add(shadow);

  const skinMat = a.getMat('skin', spec.skin, 0.58, 0.02);
  const shirtMat = a.getMat('shirt', spec.shirt, 0.84);
  const shortsMat = a.getMat('shorts', spec.shorts, 0.86);
  const hairMat = a.getMat('hair', spec.hair, 0.78);

  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  const pelvis = new THREE.Mesh(a.pelvisGeo, shortsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095, -0.04, 0);
    const upper = new THREE.Mesh(a.upperLegGeo, shortsMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    const lower = new THREE.Mesh(a.lowerLegGeo, skinMat);
    lower.position.y = -0.49;
    lower.castShadow = true;
    const foot = new THREE.Mesh(a.shoeGeo, a.shoeMat);
    foot.position.set(0, -0.75, 0.035);
    leg.add(upper, lower, foot);
    hips.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const torso = new THREE.Group();
  torso.position.y = 0.07;
  hips.add(torso);

  const chest = new THREE.Mesh(a.chestGeo, shirtMat);
  chest.scale.set(1.1, 1, 0.74);
  chest.position.y = 0.23;
  chest.castShadow = true;
  torso.add(chest);

  const head = new THREE.Group();
  head.position.y = 0.47;
  torso.add(head);

  const neck = new THREE.Mesh(a.neckGeo, skinMat);
  neck.position.y = 0.042;
  head.add(neck);

  const skull = new THREE.Mesh(a.skullGeo, skinMat);
  skull.scale.set(0.92, 1.06, 0.96);
  skull.position.y = 0.155;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(a.hairGeo, hairMat);
  hair.position.set(0, 0.175, -0.008);
  head.add(hair);

  if (spec.hat) {
    const brim = new THREE.Mesh(a.brimGeo, a.hatMat);
    brim.scale.set(1, 0.12, 1);
    brim.position.y = 0.235;
    const crown = new THREE.Mesh(a.crownGeo, a.hatMat);
    crown.scale.set(1, 0.65, 1);
    crown.position.y = 0.265;
    head.add(brim, crown);
  }

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.2, 0.41, 0);
    const sleeve = new THREE.Mesh(a.sleeveGeo, shirtMat);
    sleeve.position.y = -0.06;
    const limb = new THREE.Mesh(a.limbGeo, skinMat);
    limb.position.y = -0.3;
    arm.add(sleeve, limb);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const role: NpcRole = spec.role ?? 'civilian';
  if (role === 'doctor') {
    const coatMat = a.getMat('coat', 0xf8fafc, 0.72);
    const stethoMat = a.getMat('stetho', 0x1e293b, 0.45, 0.35);
    const silverMat = a.getMat('silver', 0xdce4ed, 0.25, 0.85);
    const clipMat = a.getMat('clip', 0x2563eb, 0.52);

    const skirt = new THREE.Mesh(a.coatSkirtGeo, coatMat);
    skirt.position.set(0, -0.05, 0);
    hips.add(skirt);

    const stetho = new THREE.Mesh(a.stethoRingGeo, stethoMat);
    stetho.position.set(0, 0.44, 0.06);
    stetho.rotation.x = Math.PI * 0.42;
    stetho.rotation.z = -Math.PI * 0.175;
    const bell = new THREE.Mesh(a.stethoBellGeo, silverMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0.04, 0.31, 0.13);
    const badge = new THREE.Mesh(a.badgeGeo, a.getMat('badge', 0xef4444, 0.45));
    badge.position.set(-0.08, 0.31, 0.13);
    torso.add(stetho, bell, badge);

    const clipboard = new THREE.Mesh(a.clipboardGeo, clipMat);
    clipboard.position.set(0, -0.39, 0.08);
    clipboard.rotation.x = -0.35;
    rightArm.add(clipboard);
  } else if (role === 'nurse') {
    const capMat = a.getMat('nursecap', 0xffffff, 0.65);
    const crossMat = a.getMat('redcross', 0xe11d48, 0.45);
    const clipMat = a.getMat('clip', 0x0284c7, 0.52);

    const cap = new THREE.Mesh(a.nurseCapGeo, capMat);
    cap.position.set(0, 0.275, -0.02);
    const capMark = new THREE.Mesh(a.badgeGeo, crossMat);
    capMark.scale.set(0.55, 0.55, 0.6);
    capMark.position.set(0, 0.275, 0.015);
    head.add(cap, capMark);

    const badge = new THREE.Mesh(a.badgeGeo, crossMat);
    badge.position.set(-0.08, 0.3, 0.13);
    torso.add(badge);

    const chart = new THREE.Mesh(a.clipboardGeo, clipMat);
    chart.position.set(0, -0.39, 0.08);
    chart.rotation.x = -0.35;
    rightArm.add(chart);
  } else if (role === 'paramedic') {
    const hiVisMat = a.getMat('hivis', 0xfacc15, 0.52);
    const redMat = a.getMat('redcross', 0xe11d48, 0.45);
    const capMat = a.getMat('emscap', 0x0b2545, 0.7);
    const stripe = new THREE.Mesh(a.badgeGeo, hiVisMat);
    stripe.scale.set(4.5, 0.7, 1.4);
    stripe.position.set(0, 0.22, 0.125);
    const cross = new THREE.Mesh(a.badgeGeo, redMat);
    cross.position.set(0.08, 0.33, 0.128);
    torso.add(stripe, cross);

    const emsCap = new THREE.Mesh(a.crownGeo, capMat);
    emsCap.scale.set(1.02, 0.48, 1.12);
    emsCap.position.set(0, 0.245, 0.01);
    head.add(emsCap);
  } else if (role === 'patient') {
    const gownMat = a.getMat('gown', spec.shirt, 0.85);
    const gownSkirt = new THREE.Mesh(a.coatSkirtGeo, gownMat);
    gownSkirt.scale.set(0.96, 0.9, 0.96);
    gownSkirt.position.set(0, -0.05, 0);
    hips.add(gownSkirt);
  } else if (role === 'police_officer') {
    const navyCapMat = a.getMat('pdcap', 0x0f2544, 0.68);
    const goldMat = a.getMat('pdbadge', 0xfacc15, 0.3, 0.78);
    const beltMat = a.getMat('pdbelt', 0x161b22, 0.62, 0.15);

    const cap = new THREE.Mesh(a.crownGeo, navyCapMat);
    cap.scale.set(1.04, 0.5, 1.14);
    cap.position.set(0, 0.245, 0.01);
    const capShield = new THREE.Mesh(a.badgeGeo, goldMat);
    capShield.scale.set(0.65, 0.65, 0.65);
    capShield.position.set(0, 0.258, 0.115);
    head.add(cap, capShield);

    const chestBadge = new THREE.Mesh(a.badgeGeo, goldMat);
    chestBadge.position.set(-0.085, 0.31, 0.128);
    torso.add(chestBadge);

    const belt = new THREE.Mesh(a.dutyBeltGeo, beltMat);
    belt.position.set(0, 0.075, 0);
    const buckle = new THREE.Mesh(a.badgeGeo, goldMat);
    buckle.scale.set(0.95, 0.65, 0.8);
    buckle.position.set(0, 0.075, 0.115);
    hips.add(belt, buckle);
  } else if (role === 'detective') {
    const blazerMat = a.getMat('detblazer', spec.shirt, 0.72);
    const goldMat = a.getMat('pdbadge', 0xfacc15, 0.3, 0.78);
    const caseMat = a.getMat('detcase', 0x475569, 0.55);

    const blazerTail = new THREE.Mesh(a.coatSkirtGeo, blazerMat);
    blazerTail.scale.set(0.98, 0.78, 0.98);
    blazerTail.position.set(0, -0.04, 0);
    hips.add(blazerTail);

    const shield = new THREE.Mesh(a.badgeGeo, goldMat);
    shield.position.set(-0.085, 0.29, 0.128);
    torso.add(shield);

    const caseFolder = new THREE.Mesh(a.clipboardGeo, caseMat);
    caseFolder.position.set(0, -0.39, 0.08);
    caseFolder.rotation.x = -0.35;
    rightArm.add(caseFolder);
  }

  const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
  const initialYaw = spec.yaw ?? (spec.axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  if (spec.scale && spec.scale !== 1) {
    root.scale.setScalar(spec.scale);
  }

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    x: spec.x,
    z: spec.z,
    yaw: initialYaw,
    axis: spec.axis,
    minBound: spec.minBound,
    maxBound: spec.maxBound,
    dir,
    speed: spec.speed,
    phase: idx * 1.15,
    role,
    walkTarget: null,
  };
}

export function createNpcCrowd(textures: ProceduralTextures): NpcPerson[] {
  const specs: NpcSpec[] = [
    // 1. Central Beach Shoreline & Sand (z = -115 .. +115)
    { x: -1.8, z: -8, axis: 'z', minBound: -48, maxBound: 34, speed: 1.45, shirt: 0x3ec4c1, shorts: 0xe6d4b3, skin: 0xd9a27b, hair: 0x291d16, hat: false },
    { x: 1.4, z: 22, axis: 'z', minBound: -16, maxBound: 68, speed: 1.32, shirt: 0xf27664, shorts: 0x264459, skin: 0xb57a54, hair: 0x1b1512, hat: true },
    { x: -6.2, z: -26, axis: 'z', minBound: -78, maxBound: 14, speed: 2.65, shirt: 0xf4f1ea, shorts: 0x1b2b38, skin: 0xe3b18d, hair: 0x5c3e26, hat: false },
    { x: -12.5, z: -13, axis: 'idle', minBound: -13, maxBound: -13, speed: 0, shirt: 0xffc65c, shorts: 0x2a6a78, skin: 0x8f593c, hair: 0x141110, hat: true, yaw: 1.4 },
    { x: -13.4, z: 19, axis: 'idle', minBound: 19, maxBound: 19, speed: 0, shirt: 0xe65f82, shorts: 0xf2ece1, skin: 0xdba580, hair: 0x734926, hat: false, yaw: 1.75 },
    { x: -11.2, z: 51, axis: 'idle', minBound: 51, maxBound: 51, speed: 0, shirt: 0xf29f4b, shorts: 0x234052, skin: 0xd8a07a, hair: 0x2d1e15, hat: false, yaw: 1.45 },
    { x: -5.4, z: 92, axis: 'z', minBound: 35, maxBound: 175, speed: 2.55, shirt: 0xe85a48, shorts: 0x1e262e, skin: 0xd9a47e, hair: 0x4f341f, hat: false },

    // 2. North & Far-North Beach + North Cove Lighthouse (z = -400 .. -125)
    { x: 0.4, z: -145, axis: 'z', minBound: -210, maxBound: -85, speed: 1.38, shirt: 0x2eb8a8, shorts: 0xebe3d3, skin: 0xc28660, hair: 0x211813, hat: false },
    { x: -4.2, z: -205, axis: 'z', minBound: -255, maxBound: -145, speed: 1.42, shirt: 0x6385e6, shorts: 0xebe4d5, skin: 0xb67c55, hair: 0x1d1613, hat: false },
    { x: -12.8, z: -212, axis: 'idle', minBound: -212, maxBound: -212, speed: 0, shirt: 0xffc65c, shorts: 0x2a4559, skin: 0xd9a27b, hair: 0x332216, hat: true, yaw: 1.5 },
    { x: -2.5, z: -332, axis: 'z', minBound: -385, maxBound: -285, speed: 1.45, shirt: 0x45a3e5, shorts: 0xebe3d3, skin: 0xdca782, hair: 0x2b1e16, hat: true },
    { x: -7.5, z: -362, axis: 'z', minBound: -395, maxBound: -315, speed: 2.35, shirt: 0xf27664, shorts: 0x1b2b38, skin: 0x996042, hair: 0x171312, hat: false },
    { x: -1.2, z: -350, axis: 'idle', minBound: -350, maxBound: -350, speed: 0, shirt: 0x52b87a, shorts: 0xd9cbb2, skin: 0xe3b18d, hair: 0x5c3e26, hat: true, yaw: 0.9 },
    { x: -13.0, z: -312, axis: 'idle', minBound: -312, maxBound: -312, speed: 0, shirt: 0xa274d9, shorts: 0xf2ece1, skin: 0xc98c66, hair: 0x241913, hat: false, yaw: 1.65 },

    // 3. South & Far-South Beach + Volleyball Court (z = +125 .. +400)
    { x: 1.1, z: 162, axis: 'z', minBound: 95, maxBound: 235, speed: 1.35, shirt: 0x77c454, shorts: 0x2a4559, skin: 0x9b6243, hair: 0x181312, hat: true },
    { x: -13.2, z: 243, axis: 'idle', minBound: 243, maxBound: 243, speed: 0, shirt: 0xff6f61, shorts: 0x22384a, skin: 0xc2855d, hair: 0x1e1714, hat: false, yaw: 0.0 },
    { x: -6.5, z: 247, axis: 'idle', minBound: 247, maxBound: 247, speed: 0, shirt: 0x35d0c4, shorts: 0xf0eadf, skin: 0xe3b18d, hair: 0x614023, hat: false, yaw: Math.PI },
    { x: -15.8, z: 245, axis: 'idle', minBound: 245, maxBound: 245, speed: 0, shirt: 0xe8d968, shorts: 0x264459, skin: 0xd9a17a, hair: 0x291d16, hat: true, yaw: 1.57 },
    { x: -2.4, z: 315, axis: 'z', minBound: 265, maxBound: 385, speed: 1.48, shirt: 0x4ca8e0, shorts: 0xe6d4b3, skin: 0xdba580, hair: 0x3a2618, hat: false },
    { x: -7.8, z: 355, axis: 'z', minBound: 295, maxBound: 392, speed: 2.45, shirt: 0xf4f1ea, shorts: 0x23384a, skin: 0xb57a54, hair: 0x1b1512, hat: false },
    { x: -13.4, z: 362, axis: 'idle', minBound: 362, maxBound: 362, speed: 0, shirt: 0xe65f82, shorts: 0x2c3b47, skin: 0x8f593c, hair: 0x141110, hat: true, yaw: 1.5 },

    // 4. Ocean Fishing Pier (x = 3..35, z = -120)
    { x: 10.5, z: -120.8, axis: 'x', minBound: 3.5, maxBound: 34.0, speed: 1.25, shirt: 0x4ca8e0, shorts: 0xd8c6a6, skin: 0xd69e76, hair: 0x3a2618, hat: true },
    { x: 24.0, z: -119.2, axis: 'x', minBound: 5.0, maxBound: 34.5, speed: 1.18, shirt: 0xf06565, shorts: 0x25384a, skin: 0x8c573c, hair: 0x151210, hat: false },
    { x: 33.5, z: -121.2, axis: 'idle', minBound: 33.5, maxBound: 33.5, speed: 0, shirt: 0xf7f4ed, shorts: 0x38788a, skin: 0xe0af8c, hair: 0x6b4528, hat: false, yaw: 1.57 },
    { x: 29.5, z: -118.8, axis: 'idle', minBound: 29.5, maxBound: 29.5, speed: 0, shirt: 0x3ec4c1, shorts: 0x264459, skin: 0xc2855d, hair: 0x211813, hat: true, yaw: -1.2 },

    // 5. Ocean Drive East & West Promenade Sidewalks (x = -28.2 and x = -44.8, full North-to-South)
    { x: -28.0, z: -18, axis: 'z', minBound: -108, maxBound: 85, speed: 1.55, shirt: 0x2b5a84, shorts: 0xd9cbb2, skin: 0xc98c66, hair: 0x241913, hat: false },
    { x: -28.9, z: 38, axis: 'z', minBound: -40, maxBound: 112, speed: 1.4, shirt: 0x52b87a, shorts: 0x242830, skin: 0xe0ae8a, hair: 0x452d1d, hat: true },
    { x: -27.7, z: -76, axis: 'z', minBound: -150, maxBound: -10, speed: 1.65, shirt: 0xf08c4f, shorts: 0x23384a, skin: 0x996042, hair: 0x171312, hat: false },
    { x: -28.6, z: 138, axis: 'z', minBound: 70, maxBound: 225, speed: 1.5, shirt: 0xa274d9, shorts: 0xebe4d8, skin: 0xd79f78, hair: 0x332216, hat: false },
    { x: -28.2, z: -175, axis: 'z', minBound: -245, maxBound: -125, speed: 1.48, shirt: 0xe8d968, shorts: 0x2c3b47, skin: 0xb87d56, hair: 0x1e1714, hat: true },
    { x: -28.4, z: -325, axis: 'z', minBound: -395, maxBound: -270, speed: 1.52, shirt: 0xf27664, shorts: 0x264459, skin: 0xdca782, hair: 0x2b1e16, hat: false },
    { x: -28.1, z: 320, axis: 'z', minBound: 268, maxBound: 392, speed: 1.46, shirt: 0x2eb8a8, shorts: 0xebe3d3, skin: 0x9c6343, hair: 0x141110, hat: true },
    { x: -44.8, z: -335, axis: 'z', minBound: -395, maxBound: -270, speed: 1.44, shirt: 0x6385e6, shorts: 0xd9cbb2, skin: 0xd9a17a, hair: 0x312016, hat: false },
    { x: -44.8, z: -190, axis: 'z', minBound: -250, maxBound: -130, speed: 1.58, shirt: 0xe67b45, shorts: 0x1f2e3b, skin: 0xb0754f, hair: 0x181312, hat: true },
    { x: -44.8, z: -55, axis: 'z', minBound: -112, maxBound: -8, speed: 1.5, shirt: 0x4ec4a8, shorts: 0x2a4559, skin: 0xe0ae8a, hair: 0x52341f, hat: false },
    { x: -44.8, z: 58, axis: 'z', minBound: 14, maxBound: 108, speed: 1.38, shirt: 0xf5d15b, shorts: 0x242830, skin: 0xc28660, hair: 0x211813, hat: false },
    { x: -44.8, z: 185, axis: 'z', minBound: 128, maxBound: 252, speed: 1.54, shirt: 0xf06565, shorts: 0xebe4d5, skin: 0xd8a07a, hair: 0x2d1e15, hat: true },
    { x: -44.8, z: 330, axis: 'z', minBound: 268, maxBound: 392, speed: 1.42, shirt: 0x365b8c, shorts: 0xdfd4bf, skin: 0x996042, hair: 0x171312, hat: false },

    // 6. Sunset Central Park & Fountain Plaza (x = -120 .. -58, z = 18 .. 100)
    { x: -78, z: 58, axis: 'z', minBound: 24, maxBound: 96, speed: 1.35, shirt: 0x4ec4a8, shorts: 0xebe4d4, skin: 0xd9a17a, hair: 0x261b14, hat: true },
    { x: -102, z: 62, axis: 'z', minBound: 22, maxBound: 98, speed: 2.25, shirt: 0xf26f5a, shorts: 0x1f2e3b, skin: 0xb0754f, hair: 0x181312, hat: false },
    { x: -84, z: 54, axis: 'idle', minBound: 54, maxBound: 54, speed: 0, shirt: 0xf5d15b, shorts: 0x2a4d61, skin: 0xe0ae8a, hair: 0x52341f, hat: false, yaw: -1.1 },
    { x: -96, z: 67, axis: 'idle', minBound: 67, maxBound: 67, speed: 0, shirt: 0x45a3e5, shorts: 0xf2ece1, skin: 0xc98c66, hair: 0x241913, hat: true, yaw: 2.1 },
    { x: -70, z: 38, axis: 'x', minBound: -84, maxBound: -58, speed: 1.28, shirt: 0xa274d9, shorts: 0x23384a, skin: 0xd79f78, hair: 0x332216, hat: false },
    { x: -108, z: 84, axis: 'x', minBound: -119, maxBound: -94, speed: 1.34, shirt: 0x52b87a, shorts: 0xd9cbb2, skin: 0x9c6343, hair: 0x141110, hat: true },
    { x: -64, z: 82, axis: 'z', minBound: 28, maxBound: 94, speed: 1.48, shirt: 0xe65f82, shorts: 0x264459, skin: 0xe3b18d, hair: 0x5c3e26, hat: false },
    { x: -116, z: 42, axis: 'z', minBound: 22, maxBound: 96, speed: 2.4, shirt: 0xf4f1ea, shorts: 0x1b2b38, skin: 0xb57a54, hair: 0x1b1512, hat: false },

    // 7. Sunset Boulevard East & West Sidewalks (x = -133.4 and x = -150.6, full North-to-South)
    { x: -133.4, z: -340, axis: 'z', minBound: -395, maxBound: -270, speed: 1.52, shirt: 0xf08c4f, shorts: 0x23384a, skin: 0xd69f78, hair: 0x312016, hat: false },
    { x: -133.4, z: -195, axis: 'z', minBound: -250, maxBound: -130, speed: 1.46, shirt: 0x3ec4c1, shorts: 0xebe4d5, skin: 0xb67c55, hair: 0x1d1613, hat: true },
    { x: -133.4, z: -65, axis: 'z', minBound: -112, maxBound: -8, speed: 1.62, shirt: 0x2b5a84, shorts: 0xd9cbb2, skin: 0xe0af8c, hair: 0x6b4528, hat: false },
    { x: -133.4, z: 60, axis: 'z', minBound: 10, maxBound: 112, speed: 1.4, shirt: 0xf27664, shorts: 0x264459, skin: 0x8c573c, hair: 0x151210, hat: false },
    { x: -133.4, z: 180, axis: 'z', minBound: 128, maxBound: 252, speed: 1.55, shirt: 0xe8d968, shorts: 0x2c3b47, skin: 0xdba580, hair: 0x734926, hat: true },
    { x: -133.4, z: 335, axis: 'z', minBound: 268, maxBound: 392, speed: 1.48, shirt: 0x77c454, shorts: 0x2a4559, skin: 0xc2855d, hair: 0x1e1714, hat: false },
    { x: -150.6, z: -320, axis: 'z', minBound: -395, maxBound: -270, speed: 1.45, shirt: 0xa274d9, shorts: 0xebe4d8, skin: 0xd9a47e, hair: 0x4f341f, hat: false },
    { x: -150.6, z: -60, axis: 'z', minBound: -112, maxBound: -8, speed: 2.35, shirt: 0xf4f1ea, shorts: 0x1e262e, skin: 0x9b6243, hair: 0x181312, hat: false },
    { x: -150.6, z: 75, axis: 'z', minBound: 10, maxBound: 112, speed: 1.5, shirt: 0x4ca8e0, shorts: 0xd8c6a6, skin: 0xd8a07a, hair: 0x2d1e15, hat: true },
    { x: -150.6, z: 205, axis: 'z', minBound: 128, maxBound: 252, speed: 1.42, shirt: 0xf06565, shorts: 0x25384a, skin: 0xb87d56, hair: 0x1e1714, hat: false },
    { x: -150.6, z: 345, axis: 'z', minBound: 268, maxBound: 392, speed: 1.56, shirt: 0x2eb8a8, shorts: 0xebe3d3, skin: 0xe3b18d, hair: 0x614023, hat: true },

    // 8. Bayshore Helipad Plaza (x = -212 .. -152, z = -222 .. -152)
    { x: -172, z: -182, axis: 'z', minBound: -214, maxBound: -162, speed: 1.4, shirt: 0x365b8c, shorts: 0x212933, skin: 0x9c6343, hair: 0x141110, hat: true },
    { x: -196, z: -194, axis: 'idle', minBound: -194, maxBound: -194, speed: 0, shirt: 0xe67b45, shorts: 0xdfd4bf, skin: 0xd69f78, hair: 0x312016, hat: false, yaw: 1.3 },
    { x: -198, z: -178, axis: 'z', minBound: -215, maxBound: -160, speed: 1.32, shirt: 0xf5d15b, shorts: 0x212933, skin: 0xd9a17a, hair: 0x261b14, hat: true },
    { x: -184, z: -158, axis: 'x', minBound: -206, maxBound: -160, speed: 1.42, shirt: 0x365b8c, shorts: 0xd9cbb2, skin: 0xb0754f, hair: 0x181312, hat: false },

    // 9. West Palm Parkway & West Palm Meadows (x = -234 .. -162, North, Central & South)
    { x: -214, z: -335, axis: 'z', minBound: -392, maxBound: -275, speed: 1.48, shirt: 0x52b87a, shorts: 0xebe4d4, skin: 0xe0ae8a, hair: 0x52341f, hat: true },
    { x: -182, z: -315, axis: 'z', minBound: -380, maxBound: -275, speed: 2.3, shirt: 0xf26f5a, shorts: 0x1f2e3b, skin: 0xc28660, hair: 0x211813, hat: false },
    { x: -229, z: -188, axis: 'z', minBound: -248, maxBound: -132, speed: 1.5, shirt: 0x45a3e5, shorts: 0x242830, skin: 0xd79f78, hair: 0x332216, hat: false },
    { x: -215, z: -55, axis: 'z', minBound: -112, maxBound: -8, speed: 1.44, shirt: 0xffc65c, shorts: 0x2a4d61, skin: 0x996042, hair: 0x171312, hat: true },
    { x: -180, z: -45, axis: 'z', minBound: -105, maxBound: -12, speed: 1.38, shirt: 0xe65f82, shorts: 0xf2ece1, skin: 0xdca782, hair: 0x2b1e16, hat: false },
    { x: -215, z: 62, axis: 'z', minBound: 10, maxBound: 112, speed: 1.52, shirt: 0x3ec4c1, shorts: 0x23384a, skin: 0xb57a54, hair: 0x1b1512, hat: false },
    { x: -185, z: 58, axis: 'x', minBound: -206, maxBound: -162, speed: 1.35, shirt: 0x77c454, shorts: 0xd9cbb2, skin: 0xe3b18d, hair: 0x5c3e26, hat: true },
    { x: -229, z: 185, axis: 'z', minBound: 132, maxBound: 248, speed: 1.46, shirt: 0xa274d9, shorts: 0x264459, skin: 0xc98c66, hair: 0x241913, hat: false },
    { x: -182, z: 205, axis: 'z', minBound: 136, maxBound: 248, speed: 2.25, shirt: 0xf4f1ea, shorts: 0x1b2b38, skin: 0x8f593c, hair: 0x141110, hat: false },
    { x: -214, z: 335, axis: 'z', minBound: 272, maxBound: 390, speed: 1.42, shirt: 0xf08c4f, shorts: 0xebe4d5, skin: 0xd9a27b, hair: 0x291d16, hat: true },
    { x: -178, z: 310, axis: 'idle', minBound: 310, maxBound: 310, speed: 0, shirt: 0x4ca8e0, shorts: 0x2a4559, skin: 0xb87d56, hair: 0x1e1714, hat: false, yaw: 0.7 },

    // 10. All 5 Cross-Avenues connecting Ocean Drive <-> Sunset Blvd <-> West Palm Pkwy
    { x: -92, z: -266.6, axis: 'x', minBound: -210, maxBound: -48, speed: 1.5, shirt: 0x2eb8a8, shorts: 0x23384a, skin: 0xd69f78, hair: 0x312016, hat: false },
    { x: -108, z: -126.6, axis: 'x', minBound: -210, maxBound: -48, speed: 1.45, shirt: 0xf27664, shorts: 0xd9cbb2, skin: 0x9c6343, hair: 0x141110, hat: true },
    { x: -86, z: 6.6, axis: 'x', minBound: -210, maxBound: -48, speed: 1.55, shirt: 0xe8d968, shorts: 0x242830, skin: 0xe0ae8a, hair: 0x52341f, hat: false },
    { x: -176, z: -6.6, axis: 'x', minBound: -212, maxBound: -48, speed: 1.48, shirt: 0x6385e6, shorts: 0xebe4d5, skin: 0xc2855d, hair: 0x1e1714, hat: false },
    { x: -94, z: 126.6, axis: 'x', minBound: -210, maxBound: -48, speed: 1.44, shirt: 0x52b87a, shorts: 0x264459, skin: 0xdba580, hair: 0x734926, hat: true },
    { x: -165, z: 253.4, axis: 'x', minBound: -212, maxBound: -48, speed: 1.52, shirt: 0xf06565, shorts: 0x1f2e3b, skin: 0xb0754f, hair: 0x181312, hat: false },

    // 11. Midtown Sub-Road (x = -80.5) North & South Sidewalks
    { x: -75.4, z: -310, axis: 'z', minBound: -410, maxBound: -160, speed: 1.46, shirt: 0x4ca8e0, shorts: 0x242830, skin: 0xd69f78, hair: 0x2b1e16, hat: false },
    { x: -85.6, z: -210, axis: 'z', minBound: -320, maxBound: -70, speed: 1.52, shirt: 0xf27664, shorts: 0xebe4d5, skin: 0xb67c55, hair: 0x1d1613, hat: true },
    { x: -75.4, z: -78, axis: 'z', minBound: -140, maxBound: -12, speed: 1.42, shirt: 0x2eb8a8, shorts: 0x23384a, skin: 0xe0ae8a, hair: 0x52341f, hat: false },
    { x: -75.4, z: 195, axis: 'z', minBound: 125, maxBound: 320, speed: 1.48, shirt: 0xa274d9, shorts: 0xd9cbb2, skin: 0x9c6343, hair: 0x141110, hat: false },
    { x: -85.6, z: 295, axis: 'z', minBound: 185, maxBound: 410, speed: 1.55, shirt: 0xe8d968, shorts: 0x264459, skin: 0xd9a27b, hair: 0x332216, hat: true },

    // 12. 5 Cross Sub-Roads (z = -330, -148, -60, +176, +330)
    { x: -112, z: -335.2, axis: 'x', minBound: -245, maxBound: -48, speed: 1.44, shirt: 0x52b87a, shorts: 0x23384a, skin: 0xc2855d, hair: 0x1e1714, hat: false },
    { x: -190, z: -324.8, axis: 'x', minBound: -250, maxBound: -88, speed: 1.5, shirt: 0xf08c4f, shorts: 0xebe4d5, skin: 0xd79f78, hair: 0x291d16, hat: true },
    { x: -96, z: -153.2, axis: 'x', minBound: -215, maxBound: -48, speed: 1.48, shirt: 0x6385e6, shorts: 0x242830, skin: 0x8f593c, hair: 0x141110, hat: false },
    { x: -178, z: -142.8, axis: 'x', minBound: -250, maxBound: -88, speed: 1.42, shirt: 0xe65f82, shorts: 0xf2ece1, skin: 0xe3b18d, hair: 0x5c3e26, hat: false },
    { x: -102, z: -65.2, axis: 'x', minBound: -215, maxBound: -48, speed: 1.56, shirt: 0x3ec4c1, shorts: 0x1b2b38, skin: 0xb57a54, hair: 0x1b1512, hat: true },
    { x: -188, z: -54.8, axis: 'x', minBound: -250, maxBound: -90, speed: 1.4, shirt: 0xf4f1ea, shorts: 0x264459, skin: 0xd8a07a, hair: 0x2d1e15, hat: false },
    { x: -115, z: 170.8, axis: 'x', minBound: -215, maxBound: -48, speed: 1.47, shirt: 0xf27664, shorts: 0xd9cbb2, skin: 0xc98c66, hair: 0x241913, hat: false },
    { x: -195, z: 181.2, axis: 'x', minBound: -250, maxBound: -90, speed: 1.52, shirt: 0x45a3e5, shorts: 0x1f2e3b, skin: 0xdca782, hair: 0x2b1e16, hat: true },
    { x: -105, z: 324.8, axis: 'x', minBound: -245, maxBound: -48, speed: 1.45, shirt: 0x77c454, shorts: 0x242830, skin: 0x9b6243, hair: 0x181312, hat: false },
    { x: -185, z: 335.2, axis: 'x', minBound: -250, maxBound: -88, speed: 1.5, shirt: 0xffc65c, shorts: 0x2a4559, skin: 0xd9a17a, hair: 0x312016, hat: true },

    // 13. West Palm Service Sub-Road (x = -158) & Core City POIs (Showroom, Petrol, Garage, Hospital, Police, Rail, Bus, Mall)
    { x: -153.5, z: -90, axis: 'z', minBound: -140, maxBound: -20, speed: 1.42, shirt: 0x2eb8a8, shorts: 0x23384a, skin: 0xe0af8c, hair: 0x6b4528, hat: false },
    { x: -153.5, z: 85, axis: 'z', minBound: 15, maxBound: 165, speed: 1.48, shirt: 0xf06565, shorts: 0xebe4d5, skin: 0xc28660, hair: 0x211813, hat: true },
    { x: -185, z: 22, axis: 'idle', minBound: 22, maxBound: 22, speed: 0, shirt: 0x1d4ea6, shorts: 0xe6d4b3, skin: 0xd69f78, hair: 0x291d16, hat: false, yaw: 0.2 }, // Vice Motors Showroom
    { x: -175, z: 38, axis: 'x', minBound: -195, maxBound: -162, speed: 1.32, shirt: 0xf5d15b, shorts: 0x242830, skin: 0xb0754f, hair: 0x181312, hat: false },
    { x: -168, z: -12, axis: 'idle', minBound: -12, maxBound: -12, speed: 0, shirt: 0xe6483b, shorts: 0x1e262e, skin: 0x996042, hair: 0x171312, hat: true, yaw: 2.8 }, // Petrol Station
    { x: -188, z: -96, axis: 'idle', minBound: -96, maxBound: -96, speed: 0, shirt: 0x365b8c, shorts: 0x22303c, skin: 0xd9a47e, hair: 0x4f341f, hat: false, yaw: 0.4 }, // Sunset Customs Garage
    { x: -175, z: 148, axis: 'x', minBound: -192, maxBound: -162, speed: 1.28, shirt: 0xf8fafc, shorts: 0x1e3a5f, skin: 0xe0ae8a, hair: 0x52341f, hat: false, role: 'doctor' }, // Vice Metro Hospital Doctor
    { x: -169, z: 146, axis: 'x', minBound: -186, maxBound: -161, speed: 1.22, shirt: 0x2ca6a4, shorts: 0x1e4d6b, skin: 0xc98c66, hair: 0x241913, hat: false, role: 'nurse' }, // Vice Metro Hospital Nurse
    { x: -160.5, z: 146.5, axis: 'idle', minBound: 146.5, maxBound: 146.5, speed: 0, shirt: 0x0f4c81, shorts: 0x0b2545, skin: 0xd49a73, hair: 0x1b1512, hat: false, yaw: 1.2, role: 'paramedic' }, // ER Ambulance Paramedic
    { x: -183, z: 149, axis: 'x', minBound: -193, maxBound: -168, speed: 1.05, shirt: 0x93c5fd, shorts: 0x64748b, skin: 0xd9a17a, hair: 0x38251a, hat: false, role: 'patient' }, // Hospital Outpatient
    { x: -172, z: -232, axis: 'x', minBound: -186, maxBound: -158, speed: 1.35, shirt: 0x1d4070, shorts: 0x102036, skin: 0xc98c66, hair: 0x241913, hat: false, role: 'police_officer' }, // Police HQ Patrol Officer
    { x: -162, z: -234, axis: 'idle', minBound: -234, maxBound: -234, speed: 0, shirt: 0x1d4070, shorts: 0x102036, skin: 0xd9a27b, hair: 0x1b1512, hat: false, yaw: 0.35, role: 'police_officer' }, // Police Parking Officer
    { x: -177, z: -230, axis: 'x', minBound: -188, maxBound: -166, speed: 1.18, shirt: 0xe87b54, shorts: 0x2a3b4d, skin: 0xe0ae8a, hair: 0x52341f, hat: false, role: 'civilian' }, // Police Plaza Civilian Visitor
    { x: -196, z: 234, axis: 'z', minBound: 220, maxBound: 262, speed: 1.44, shirt: 0xa274d9, shorts: 0xd9cbb2, skin: 0xd79f78, hair: 0x332216, hat: false }, // Vice Railway Station
    { x: -168, z: 235, axis: 'x', minBound: -182, maxBound: -156, speed: 1.38, shirt: 0x52b87a, shorts: 0x23384a, skin: 0x9c6343, hair: 0x141110, hat: true }, // Sunset Bus Terminal
    { x: -68, z: -9, axis: 'x', minBound: -80, maxBound: -54, speed: 1.36, shirt: 0xe65f82, shorts: 0xf2ece1, skin: 0xdba580, hair: 0x734926, hat: false }, // Ocean Mall & Surf Shop

    // 14. Residential Families & Residents (Coral Key Residence, West Palm Villa, Sunset Palms Apts, Palm Breeze Cottage)
    { x: -198, z: -286.5, axis: 'idle', minBound: -286.5, maxBound: -286.5, speed: 0, shirt: 0x2ca6a4, shorts: 0x22495a, skin: 0xd9a27b, hair: 0x2d1e15, hat: false, yaw: 0.25, role: 'resident' },
    { x: -195.8, z: -286.8, axis: 'idle', minBound: -286.8, maxBound: -286.8, speed: 0, shirt: 0xffc65c, shorts: 0x264459, skin: 0xdba580, hair: 0x3a2618, hat: true, yaw: -0.4, role: 'resident', scale: 0.82 },
    { x: -175, z: -284.5, axis: 'x', minBound: -188, maxBound: -164, speed: 1.15, shirt: 0xf27664, shorts: 0xf2ece1, skin: 0xe0ae8a, hair: 0x5c3e26, hat: false, role: 'resident' },
    { x: -177.2, z: -287.2, axis: 'idle', minBound: -287.2, maxBound: -287.2, speed: 0, shirt: 0x45a3e5, shorts: 0x242830, skin: 0xd49a73, hair: 0x241913, hat: false, yaw: 0.15, role: 'resident' },
    { x: -186, z: 75.5, axis: 'x', minBound: -198, maxBound: -172, speed: 1.22, shirt: 0x52b87a, shorts: 0x1e2e3d, skin: 0xc98c66, hair: 0x1b1512, hat: false, role: 'resident' },
    { x: -191.5, z: 76.2, axis: 'idle', minBound: 76.2, maxBound: 76.2, speed: 0, shirt: 0xe87b54, shorts: 0xe6d4b3, skin: 0xdba580, hair: 0x52341f, hat: true, yaw: 2.8, role: 'resident', scale: 0.84 },
    { x: -195, z: 358.5, axis: 'x', minBound: -205, maxBound: -184, speed: 1.12, shirt: 0xf5d15b, shorts: 0x264459, skin: 0xb87b56, hair: 0x181312, hat: true, role: 'resident' },
    { x: -197.5, z: 359.8, axis: 'idle', minBound: 359.8, maxBound: 359.8, speed: 0, shirt: 0x3ec4c1, shorts: 0xf2ece1, skin: 0xc98c66, hair: 0x241913, hat: false, yaw: 3.1, role: 'resident', scale: 0.82 },
  ];

  return specs.map((spec, idx) => buildNpcPersonFromSpec(textures, spec, idx));
}

export function createExitedNpcPerson(
  textures: ProceduralTextures,
  x: number,
  z: number,
  yaw: number,
  targetX: number,
  targetZ: number,
  role: NpcRole = 'civilian',
): NpcPerson {
  const minBound = Math.max(-395, targetZ - 65);
  const maxBound = Math.min(395, targetZ + 65);
  const npc = buildNpcPersonFromSpec(
    textures,
    {
      x,
      z,
      axis: 'z',
      minBound,
      maxBound,
      speed: 1.95,
      shirt: role === 'paramedic' ? 0x0f4c81 : role === 'police_officer' ? 0x1d4070 : 0x3a4a5e,
      shorts: role === 'paramedic' ? 0x0b2545 : role === 'police_officer' ? 0x102036 : 0x22303c,
      skin: 0xc9936d,
      hair: 0x231a15,
      hat: false,
      yaw,
      role,
    },
    0,
  );
  npc.walkTarget = {
    x: targetX,
    z: targetZ,
    postAxis: 'z',
    minBound,
    maxBound,
    postSpeed: 1.45,
  };
  return npc;
}

export function animateNpcCrowd(
  npcs: NpcPerson[],
  dt: number,
  elapsed: number,
  surfaceHeightAt: (x: number, z: number) => number,
  playerX = -999,
  playerZ = -999,
  playerSpeed = 0,
  alertActive = false,
  vehicleObstacles: readonly VehicleObstacle[] = [],
): void {
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const dxP = npc.x - playerX;
    const dzP = npc.z - playerZ;
    const distP = Math.hypot(dxP, dzP);
    const startled = !npc.walkTarget && distP < 5.8 && (playerSpeed > 5.2 || alertActive);

    if (npc.walkTarget) {
      const tx = npc.walkTarget.x - npc.x;
      const tz = npc.walkTarget.z - npc.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.25) {
        const step = Math.min(td, npc.speed * dt);
        npc.x += (tx / td) * step;
        npc.z += (tz / td) * step;
        const targetYaw = Math.atan2(tx, tz);
        let dYaw = targetYaw - npc.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        npc.yaw += dYaw * Math.min(1, dt * 8);
        npc.phase += dt * npc.speed * 3.4;
      } else {
        npc.axis = npc.walkTarget.postAxis;
        npc.minBound = npc.walkTarget.minBound;
        npc.maxBound = npc.walkTarget.maxBound;
        npc.speed = npc.walkTarget.postSpeed;
        npc.walkTarget = null;
      }
    } else if (startled && distP > 0.05) {
      const fleeSpeed = 3.8;
      const nx = dxP / distP;
      const nz = dzP / distP;
      const inCoreShore = npc.x > -255 && npc.x < 45 && npc.z > -445 && npc.z < 445;
      if (inCoreShore) {
        const onPier = Math.abs(npc.z + 120) < 3.0 && npc.x > 1.0;
        const maxX = onPier ? 35.2 : 7.5;
        const minX = onPier ? 2.5 : -248;
        npc.x = THREE.MathUtils.clamp(npc.x + nx * fleeSpeed * dt, minX, maxX);
        npc.z = onPier
          ? THREE.MathUtils.clamp(npc.z + nz * fleeSpeed * dt, -122.0, -118.0)
          : THREE.MathUtils.clamp(npc.z + nz * fleeSpeed * dt, -415, 415);
      } else {
        npc.x += nx * fleeSpeed * dt;
        npc.z += nz * fleeSpeed * dt;
      }
      npc.yaw = Math.atan2(nx, nz);
      npc.phase += dt * fleeSpeed * 3.4;
    } else if (npc.axis === 'z' && npc.speed > 0) {
      npc.z += npc.dir * npc.speed * dt;
      if (npc.z >= npc.maxBound) {
        npc.z = npc.maxBound;
        npc.dir = -1;
      } else if (npc.z <= npc.minBound) {
        npc.z = npc.minBound;
        npc.dir = 1;
      }
      const targetYaw = npc.dir > 0 ? 0 : Math.PI;
      let dYaw = targetYaw - npc.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      npc.yaw += dYaw * Math.min(1, dt * 6);
      npc.phase += dt * npc.speed * 3.1;
    } else if (npc.axis === 'x' && npc.speed > 0) {
      npc.x += npc.dir * npc.speed * dt;
      if (npc.x >= npc.maxBound) {
        npc.x = npc.maxBound;
        npc.dir = -1;
      } else if (npc.x <= npc.minBound) {
        npc.x = npc.minBound;
        npc.dir = 1;
      }
      const targetYaw = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      let dYaw = targetYaw - npc.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      npc.yaw += dYaw * Math.min(1, dt * 6);
      npc.phase += dt * npc.speed * 3.1;
    }

    // Solid separation from all parked & moving vehicles so pedestrians never clip inside cars
    for (let vIdx = 0; vIdx < vehicleObstacles.length; vIdx++) {
      const v = vehicleObstacles[vIdx];
      const dxV = npc.x - v.x;
      const dzV = npc.z - v.z;
      const maxReach = v.halfL + 1.0;
      if (Math.abs(dxV) > maxReach || Math.abs(dzV) > maxReach) continue;

      const s = Math.sin(v.yaw);
      const c = Math.cos(v.yaw);
      const localX = dxV * c - dzV * s;
      const localZ = dxV * s + dzV * c;
      const padX = v.halfW + 0.52;
      const padZ = v.halfL + 0.52;

      if (Math.abs(localX) < padX && Math.abs(localZ) < padZ) {
        const penX = padX - Math.abs(localX);
        const penZ = padZ - Math.abs(localZ);
        let pushLX = 0;
        let pushLZ = 0;
        if (penX <= penZ) {
          pushLX = localX >= 0 ? penX : -penX;
        } else {
          pushLZ = localZ >= 0 ? penZ : -penZ;
          if (npc.axis !== 'idle' && !npc.walkTarget) {
            npc.dir = npc.dir === 1 ? -1 : 1;
          }
        }
        npc.x += pushLX * c + pushLZ * s;
        npc.z += -pushLX * s + pushLZ * c;
      }
    }

    const y = surfaceHeightAt(npc.x, npc.z);
    npc.root.position.set(npc.x, y, npc.z);
    npc.root.rotation.y = npc.yaw;

    if (npc.speed > 0.1 || startled || npc.walkTarget) {
      const s = Math.sin(npc.phase);
      const amp = startled ? 0.72 : Math.min(0.65, npc.speed * 0.3);
      npc.hips.position.y = 0.88 + Math.abs(s) * 0.032;
      npc.leftLeg.rotation.x = s * amp;
      npc.rightLeg.rotation.x = -s * amp;
      npc.leftArm.rotation.x = -s * amp * 0.78;
      npc.rightArm.rotation.x = s * amp * 0.78;
      npc.torso.rotation.x = startled || npc.speed > 2.0 ? 0.12 : 0.04;
      npc.head.rotation.y = Math.sin(elapsed * 0.7 + i) * 0.12;
    } else {
      npc.hips.position.y = 0.88 + Math.sin(elapsed * 1.6 + i) * 0.008;
      npc.leftLeg.rotation.x = 0;
      npc.rightLeg.rotation.x = 0;
      npc.leftArm.rotation.x = Math.sin(elapsed * 1.1 + i) * 0.04;
      npc.rightArm.rotation.x = -Math.sin(elapsed * 1.1 + i) * 0.04;
      npc.head.rotation.y = Math.sin(elapsed * 0.6 + i * 2) * 0.25;
    }
  }
}

/**
 * 10-part Art Deco Vice Beach Lifeguard Tower (bottom-center grounded at y=0)
 */
export function createLifeguardTower(textures: ProceduralTextures, accentHex: number): THREE.Group {
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    color: 0xbda88e,
    roughness: 0.88,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    color: 0xf4efe4,
    roughness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf2,
    roughness: 0.35,
    metalness: 0.45,
  });
  const buoyMat = new THREE.MeshStandardMaterial({
    color: 0xe83b28,
    roughness: 0.32,
    metalness: 0.05,
  });

  // 4 Timber Pilings
  const legOffsets: [number, number][] = [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), postMat);
    leg.position.set(lx, 1.1, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  });

  // Deck Platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 3.2), postMat);
  deck.position.y = 2.05;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Access Staircase
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.36), postMat);
    step.position.set(0, 0.38 + s * 0.36, 2.35 - s * 0.25);
    step.castShadow = true;
    group.add(step);
  }

  // Cabin Body
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.0, 2.15), cabinMat);
  cabin.position.y = 3.1;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  // Accent Deco Stripe & Window Frame
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.36, 2.24), accentMat);
  stripe.position.y = 2.5;
  group.add(stripe);

  const windowBand = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.65, 1.7),
    new THREE.MeshPhysicalMaterial({ color: 0x1e3545, roughness: 0.15, metalness: 0.3, clearcoat: 0.8 }),
  );
  windowBand.position.y = 3.35;
  group.add(windowBand);

  // Angled Sun Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 2.85), roofMat);
  roof.position.y = 4.28;
  roof.rotation.z = -0.09;
  roof.castShadow = true;
  group.add(roof);

  // Red Rescue Torpedo Buoy mounted on side
  const buoy = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 6, 10), buoyMat);
  buoy.position.set(1.22, 2.85, 0.55);
  buoy.rotation.x = 0.25;
  group.add(buoy);

  return group;
}

/**
 * Multi-part Coconut Palm Tree (curved trunk + coconut cluster + 9 arched feather fronds)
 */
export function createPalmTree(seed: number, scale = 1): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x877059,
    roughness: 0.92,
    metalness: 0.0,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x3b8c42,
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e24,
    roughness: 0.8,
  });

  const height = (6.8 + (seed % 5) * 0.55) * scale;
  const leanX = Math.sin(seed * 1.7) * 0.85;
  const leanZ = Math.cos(seed * 2.3) * 0.55;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.3, height * 0.35, leanZ * 0.3),
    new THREE.Vector3(leanX * 0.75, height * 0.7, leanZ * 0.75),
    new THREE.Vector3(leanX, height, leanZ),
  ]);

  const trunkGeo = new THREE.TubeGeometry(curve, 10, 0.22 * scale, 8, false);
  // Taper trunk top
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const center = curve.getPoint(t);
    const shrink = THREE.MathUtils.lerp(1.15, 0.48, t);
    pos.setX(i, center.x + (pos.getX(i) - center.x) * shrink);
    pos.setZ(i, center.z + (pos.getZ(i) - center.z) * shrink);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);
  group.add(crown);

  // Coconuts
  for (let c = 0; c < 3; c++) {
    const angle = (c / 3) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 8, 8), coconutMat);
    nut.position.set(Math.cos(angle) * 0.22 * scale, -0.12 * scale, Math.sin(angle) * 0.22 * scale);
    crown.add(nut);
  }

  // Arched Palm Fronds
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.42, 1.1, 0.18, 2.35);
  frondShape.lineTo(0, 2.85);
  frondShape.lineTo(-0.18, 2.35);
  frondShape.quadraticCurveTo(-0.42, 1.1, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 6);
  // Bend frond downward smoothly along length
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const bend = Math.pow(fy / 2.85, 1.8) * 1.15;
    fPos.setZ(i, fPos.getZ(i) - bend);
  }
  frondGeo.computeVertexNormals();

  const frondCount = 9;
  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (seed % 3) * 0.3;
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = yaw;
    frondPivot.rotation.x = 0.72 + (f % 2) * 0.22;
    const frondMesh = new THREE.Mesh(frondGeo, frondMat);
    frondMesh.scale.setScalar(scale);
    frondMesh.castShadow = true;
    frondPivot.add(frondMesh);
    crown.add(frondPivot);
  }

  return { group, crown };
}

export function createBeachUmbrellaSet(textures: ProceduralTextures, index: number): THREE.Group {
  const group = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xbfa584, roughness: 0.75 });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: textures.umbrellaStripes,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const chairWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    roughness: 0.82,
  });
  const towelMat = new THREE.MeshStandardMaterial({
    color: index % 2 === 0 ? 0xff7b6b : 0x26b4b0,
    roughness: 0.9,
  });

  // Umbrella pole + octagonal canopy + finial
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 2.35, 8), poleMat);
  pole.position.y = 1.15;
  pole.castShadow = true;
  group.add(pole);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.48, 8, 1, true), canopyMat);
  canopy.position.y = 2.18;
  canopy.castShadow = true;
  group.add(canopy);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), poleMat);
  finial.position.y = 2.44;
  group.add(finial);

  // Two wooden beach loungers
  [-0.78, 0.78].forEach((offsetZ) => {
    const chair = new THREE.Group();
    chair.position.set(0.55, 0, offsetZ);
    chair.rotation.y = -0.15;

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.62), chairWoodMat);
    base.position.y = 0.24;
    base.castShadow = true;
    base.receiveShadow = true;
    chair.add(base);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.62), chairWoodMat);
    backrest.position.set(-0.62, 0.46, 0);
    backrest.rotation.z = 0.68;
    backrest.castShadow = true;
    chair.add(backrest);

    const towel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.52), towelMat);
    towel.position.set(0.08, 0.295, 0);
    chair.add(towel);

    group.add(chair);
  });

  return group;
}

export interface CollectibleItem {
  id: number;
  name: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
}

export function createBeachCollectibles(textures: ProceduralTextures): CollectibleItem[] {
  const spots: Array<{ x: number; z: number; kind: 'conch' | 'shades' | 'bottle' | 'coin'; name: string }> = [
    { x: 2.5, z: -26, kind: 'conch', name: 'Spiral Queen Conch' },
    { x: -5.5, z: -58, kind: 'shades', name: 'Vintage Vice Aviators' },
    { x: 4.8, z: -92, kind: 'bottle', name: 'Message in a Bottle' },
    { x: 1.5, z: 28, kind: 'coin', name: 'Sunken Spanish Doubloon' },
    { x: -4.0, z: 66, kind: 'conch', name: 'Sunlit Coral Shell' },
    { x: 3.8, z: 102, kind: 'bottle', name: 'Key West Drift Bottle' },
    { x: -34.0, z: -155, kind: 'shades', name: 'Ocean Drive Retro Shades' },
    { x: 2.8, z: -205, kind: 'coin', name: 'North Cove Gold Coin' },
    { x: -35.0, z: 175, kind: 'bottle', name: 'South Boulevard Flask' },
    { x: 3.2, z: 225, kind: 'conch', name: 'Tidepool Coral Conch' },
    { x: -83.0, z: 60, kind: 'coin', name: 'Central Park Fountain Coin' },
    { x: -175.0, z: -186, kind: 'shades', name: 'Bayshore Helipad Shades' },
    { x: -2.0, z: -344, kind: 'bottle', name: 'Lighthouse Keeper Bottle' },
    { x: -10.0, z: 256, kind: 'conch', name: 'Volleyball Beach Conch' },
    { x: -142.0, z: -55, kind: 'coin', name: 'Sunset Blvd Gold Medallion' },
    { x: -208.0, z: 195, kind: 'shades', name: 'West Palm Meadow Aviators' },
  ];

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf6c7b6, roughness: 0.36, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c24b, roughness: 0.18, metalness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8be0cf,
    roughness: 0.1,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });

  return spots.map((spot, idx) => {
    const group = new THREE.Group();
    const y = groundHeightAt(spot.x, spot.z);
    group.position.set(spot.x, y, spot.z);

    // Subtle gleam ring on sand
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.32, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    group.add(ring);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.48),
      new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.35 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    const visual = new THREE.Group();
    visual.position.y = 0.24;
    if (spot.kind === 'conch') {
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), shellMat);
      body.rotation.z = Math.PI / 2.4;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 14, Math.PI * 1.2), shellMat);
      lip.position.set(-0.04, -0.02, 0.06);
      visual.add(body, lip);
    } else if (spot.kind === 'shades') {
      const rim1 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), goldMat);
      rim1.position.x = -0.075;
      const rim2 = rim1.clone();
      rim2.position.x = 0.075;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.014), goldMat);
      visual.add(rim1, rim2, bar);
    } else if (spot.kind === 'bottle') {
      const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.24, 12), glassMat);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.1, 10), glassMat);
      neck.position.y = 0.16;
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 8), shellMat);
      cork.position.y = 0.22;
      visual.add(flask, neck, cork);
      visual.rotation.z = 0.35;
    } else {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 18), goldMat);
      coin.rotation.x = Math.PI / 2;
      visual.add(coin);
    }
    visual.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    group.add(visual);

    return {
      id: idx,
      name: spot.name,
      mesh: group,
      position: group.position,
      collected: false,
    };
  });
}

export interface WorldBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CoastalEnvironmentHandles {
  palmCrowns: Array<{ crown: THREE.Group; phase: number }>;
  seagulls: Array<{ group: THREE.Group; centerZ: number; radius: number; speed: number; alt: number; phase: number }>;
  colliders: WorldBoxCollider[];
}

export function populateBeachEnvironment(scene: THREE.Scene, textures: ProceduralTextures): CoastalEnvironmentHandles {
  const palmCrowns: Array<{ crown: THREE.Group; phase: number }> = [];
  const seagulls: Array<{ group: THREE.Group; centerZ: number; radius: number; speed: number; alt: number; phase: number }> = [];
  const colliders: WorldBoxCollider[] = [];

  const crossZs = [-260, -120, 0, 120, 260];
  const subCrossZs = [-330, -148, -60, 176, 330];
  const nearCrossZ = (z: number, pad: number) => {
    for (let i = 0; i < crossZs.length; i++) {
      if (Math.abs(z - crossZs[i]) < pad) return true;
    }
    return false;
  };
  const nearAnyCrossZ = (z: number, pad: number) => {
    if (nearCrossZ(z, pad)) return true;
    for (let i = 0; i < subCrossZs.length; i++) {
      if (Math.abs(z - subCrossZs[i]) < pad) return true;
    }
    return false;
  };

  // 1. Wide Road Network: Ocean Drive (x=-37), Sunset Blvd (x=-142), West Palm Pkwy (x=-222) + Sub-Roads
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoad,
    roughness: 0.78,
    metalness: 0.04,
  });

  const oceanDrive = new THREE.Mesh(new THREE.PlaneGeometry(14, 860), roadMat);
  oceanDrive.rotation.x = -Math.PI / 2;
  oceanDrive.position.set(-37, 2.08, 0);
  oceanDrive.receiveShadow = true;
  scene.add(oceanDrive);

  const sunsetBlvd = new THREE.Mesh(new THREE.PlaneGeometry(14, 860), roadMat);
  sunsetBlvd.rotation.x = -Math.PI / 2;
  sunsetBlvd.position.set(-142, 2.08, 0);
  sunsetBlvd.receiveShadow = true;
  scene.add(sunsetBlvd);

  const westParkway = new THREE.Mesh(new THREE.PlaneGeometry(12, 860), roadMat);
  westParkway.rotation.x = -Math.PI / 2;
  westParkway.position.set(-222, 2.08, 0);
  westParkway.receiveShadow = true;
  scene.add(westParkway);

  // Midtown Sub-Road (x = -80.5) & West Palm Service Sub-Road (x = -158)
  const midtownNorth = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 426), roadMat);
  midtownNorth.rotation.x = -Math.PI / 2;
  midtownNorth.position.set(-80.5, 2.075, -217);
  midtownNorth.receiveShadow = true;
  scene.add(midtownNorth);

  const midtownSouth = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 314), roadMat);
  midtownSouth.rotation.x = -Math.PI / 2;
  midtownSouth.position.set(-80.5, 2.075, 273);
  midtownSouth.receiveShadow = true;
  scene.add(midtownSouth);

  const serviceSubRoad = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 660), roadMat);
  serviceSubRoad.rotation.x = -Math.PI / 2;
  serviceSubRoad.position.set(-158, 2.072, 0);
  serviceSubRoad.receiveShadow = true;
  scene.add(serviceSubRoad);

  // 5 Cross-Avenues connecting West Mega City border <-> West Palm Pkwy <-> Sunset Blvd <-> Ocean Drive + Beach Ramps
  crossZs.forEach((cz) => {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(235, 12), roadMat);
    cross.rotation.x = -Math.PI / 2;
    cross.position.set(-147.5, 2.076, cz);
    cross.receiveShadow = true;
    scene.add(cross);

    const rampDeck = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.22, 10),
      new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.85 }),
    );
    rampDeck.position.set(-24, 1.48, cz);
    rampDeck.rotation.z = -0.115;
    rampDeck.receiveShadow = true;
    rampDeck.castShadow = true;
    scene.add(rampDeck);
  });

  // 5 Cross Sub-Roads connecting West Mega City <-> West Palm Pkwy <-> Sunset Blvd <-> Midtown Sub-Road <-> Ocean Drive
  subCrossZs.forEach((sz) => {
    const subCross = new THREE.Mesh(new THREE.PlaneGeometry(228, 8.5), roadMat);
    subCross.rotation.x = -Math.PI / 2;
    subCross.position.set(-151, 2.074, sz);
    subCross.receiveShadow = true;
    scene.add(subCross);
  });

  // Sidewalk Promenade Curbs on Ocean Drive, Sunset Blvd, Midtown Sub-Road & Cross Sub-Roads
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.86 });
  [
    { x: -28.4, w: 3.5, z: 0, l: 860 },
    { x: -45.5, w: 3.2, z: 0, l: 860 },
    { x: -133.4, w: 3.2, z: 0, l: 860 },
    { x: -150.6, w: 3.2, z: 0, l: 860 },
    { x: -75.4, w: 2.0, z: -217, l: 424 },
    { x: -85.6, w: 2.0, z: -217, l: 424 },
    { x: -75.4, w: 2.0, z: 273, l: 312 },
    { x: -85.6, w: 2.0, z: 273, l: 312 },
  ].forEach((c) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.22, c.l), curbMat);
    curb.position.set(c.x, 2.02, c.z);
    curb.receiveShadow = true;
    scene.add(curb);
  });

  subCrossZs.forEach((sz) => {
    [-5.1, 5.1].forEach((dz) => {
      const subCurb = new THREE.Mesh(new THREE.BoxGeometry(74, 0.16, 1.8), curbMat);
      subCurb.position.set(-94, 2.02, sz + dz);
      subCurb.receiveShadow = true;
      scene.add(subCurb);
    });
  });

  // Wooden Ocean Fishing Pier at z = -120 extending over the surf
  const pierWoodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.86 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(38, 0.28, 5.4), pierWoodMat);
  pierDeck.position.set(18, 1.85, -120);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  scene.add(pierDeck);

  for (let px = 2; px <= 35; px += 5.5) {
    [-2.2, 2.2].forEach((pz) => {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.8, 8), pierWoodMat);
      piling.position.set(px, -0.45, -120 + pz);
      piling.castShadow = true;
      scene.add(piling);
    });
  }

  // Boardwalk wooden posts along the dune edge (InstancedMesh)
  const postCount = 152;
  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 1.05, 8);
  const postMat = new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.9 });
  const postsInst = new THREE.InstancedMesh(postGeo, postMat, postCount);
  postsInst.castShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const z = -415 + i * 5.5;
    const x = -22.5 + Math.sin(z * 0.04) * 1.1;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, nearCrossZ(z, 7.5) ? -20 : y + 0.45, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.06, Math.random() * Math.PI, (Math.random() - 0.5) * 0.06);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postsInst.setMatrixAt(i, dummy.matrix);
  }
  postsInst.computeBoundingSphere();
  scene.add(postsInst);

  // 2. Art Deco Pastel Hotels along Ocean Drive (x = -54, opening wide for Sunset Central Park at z = 14..106)
  const hotelColors = [0xd9beb4, 0xb8d1ce, 0xded2b2, 0xc9bcd4, 0xd9cabf];
  for (let h = 0; h < 28; h++) {
    const hz = -405 + h * 30;
    if (nearAnyCrossZ(hz, 12.5)) continue;
    if (hz > 10 && hz < 110) continue; // Open entrance to Sunset Central Park!

    const hotelGroup = new THREE.Group();
    const width = 12 + (h % 3) * 3;
    const height = 10 + (h % 4) * 4.5;
    const depth = 16;

    const facadeMat = new THREE.MeshStandardMaterial({
      color: hotelColors[h % hotelColors.length],
      roughness: 0.82,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: h % 2 === 0 ? 0x2ca6a4 : 0xeb6e5b,
      roughness: 0.52,
    });
    const winMat = new THREE.MeshPhysicalMaterial({
      color: 0x355c72,
      roughness: 0.2,
      metalness: 0.28,
      clearcoat: 0.55,
      envMapIntensity: 0.5,
    });

    const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), facadeMat);
    mainBlock.position.y = height / 2;
    mainBlock.castShadow = true;
    mainBlock.receiveShadow = true;
    hotelGroup.add(mainBlock);

    const crownFin = new THREE.Mesh(new THREE.BoxGeometry(depth * 0.65, 2.2, 2.4), trimMat);
    crownFin.position.set(2.5, height + 0.9, 0);
    hotelGroup.add(crownFin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(0.4, height * 0.68, width * 0.78), winMat);
    glassBand.position.set(depth / 2 + 0.05, height * 0.52, 0);
    hotelGroup.add(glassBand);

    hotelGroup.position.set(-54, 2.05, hz);
    scene.add(hotelGroup);

    colliders.push({
      minX: -54 - depth / 2,
      maxX: -54 + depth / 2,
      minZ: hz - width / 2,
      maxZ: hz + width / 2,
    });
  }

  // Tall Downtown Vice Skyline Towers between Midtown Sub-Road & Sunset Blvd (skipping Central Park & cross avenues/sub-roads)
  const towerColors = [0xc2ced9, 0xcfd7de, 0xd9cfc4, 0xb5c6d4];
  for (let t = 0; t < 20; t++) {
    const tz = -380 + t * 40;
    if (nearAnyCrossZ(tz, 16.5)) continue;
    if (tz > 4 && tz < 116) continue; // Keep Sunset Central Park wide open!
    const h = 24 + (t % 5) * 9;
    const w = 18 + (t % 3) * 4;
    const tx = -98 - (t % 3) * 8;
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(22, h, w),
      new THREE.MeshStandardMaterial({ color: towerColors[t % towerColors.length], roughness: 0.68, metalness: 0.18 }),
    );
    tower.position.set(tx, 2.05 + h / 2, tz);
    tower.castShadow = true;
    scene.add(tower);

    colliders.push({
      minX: tx - 11,
      maxX: tx + 11,
      minZ: tz - w / 2,
      maxZ: tz + w / 2,
    });
  }

  // Sunset Central Park & Fountain Plaza (x = -90, z = 60) — wide open walkable/drivable park
  {
    const parkPlaza = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14.5, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0xd9d0c1, roughness: 0.84 }),
    );
    parkPlaza.position.set(-90, 2.06, 60);
    parkPlaza.receiveShadow = true;
    scene.add(parkPlaza);

    const fountainStone = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.72 });
    const fountainWater = new THREE.MeshPhysicalMaterial({
      color: 0x3ad6cf,
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 0.75,
      envMapIntensity: 0.55,
    });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.75, 24), fountainStone);
    basin.position.set(-90, 2.45, 60);
    basin.castShadow = true;
    basin.receiveShadow = true;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.12, 24), fountainWater);
    pool.position.set(-90, 2.82, 60);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 2.2, 16), fountainStone);
    pedestal.position.set(-90, 3.35, 60);
    pedestal.castShadow = true;
    const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.8, 0.45, 18), fountainStone);
    upperBowl.position.set(-90, 4.15, 60);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 12), fountainWater);
    spire.position.set(-90, 4.85, 60);
    scene.add(basin, pool, pedestal, upperBowl, spire);

    colliders.push({ minX: -94.6, maxX: -85.4, minZ: 55.4, maxZ: 64.6 });

    // Park benches & palms framing the open lawn
    const benchMat = new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.82 });
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bx = -90 + Math.cos(ang) * 10.5;
      const bz = 60 + Math.sin(ang) * 10.5;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.65), benchMat);
      bench.position.set(bx, 2.34, bz);
      bench.rotation.y = -ang + Math.PI / 2;
      bench.castShadow = true;
      scene.add(bench);
    }

    const parkPalms: [number, number][] = [
      [-65, 24],
      [-115, 24],
      [-65, 96],
      [-115, 96],
      [-62, 60],
      [-118, 60],
    ];
    parkPalms.forEach(([px, pz], idx) => {
      const { group, crown } = createPalmTree(idx + 30, 1.08);
      group.position.set(px, 2.0, pz);
      scene.add(group);
      palmCrowns.push({ crown, phase: idx * 0.9 });
    });
  }

  // Bayshore Helipad & Stunt Plaza (x = -184, z = -188)
  {
    const padMat = new THREE.MeshStandardMaterial({ color: 0x525d68, roughness: 0.78 });
    const yellowPaintMat = new THREE.MeshStandardMaterial({ color: 0xe6b83c, roughness: 0.58 });
    const padCircle = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.1, 32), padMat);
    padCircle.position.set(-184, 2.08, -188);
    padCircle.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.6, 32), yellowPaintMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-184, 2.14, -188);
    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 7.2), yellowPaintMat);
    hLeft.position.set(-186.4, 2.13, -188);
    const hRight = hLeft.clone();
    hRight.position.x = -181.6;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 1.1), yellowPaintMat);
    hBar.position.set(-184, 2.13, -188);
    scene.add(padCircle, ring, hLeft, hRight, hBar);

    // Multi-part Coastal Patrol Helicopter parked on Helipad
    const heli = new THREE.Group();
    const heliBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x267f8c,
      roughness: 0.3,
      metalness: 0.35,
      clearcoat: 0.45,
      envMapIntensity: 0.55,
    });
    const heliGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b3446,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 0.65,
      envMapIntensity: 0.55,
    });
    const heliMetalMat = new THREE.MeshStandardMaterial({ color: 0x273038, roughness: 0.45, metalness: 0.72 });
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.8, 8, 14), heliBodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(0.95, 1.05, 0.92);
    hull.position.set(0, 1.48, 0);
    hull.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), heliGlassMat);
    canopy.scale.set(0.9, 0.85, 1.25);
    canopy.position.set(0, 1.56, 1.35);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 4.6, 10), heliBodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.68, -3.4);
    tailBoom.castShadow = true;
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.65), yellowPaintMat);
    tailFin.position.set(0, 2.2, -5.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.65, 10), heliMetalMat);
    mast.position.set(0, 2.65, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.05, 0.28), heliMetalMat);
    blade1.position.set(0, 2.95, 0);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 9.2), heliMetalMat);
    blade2.position.set(0, 2.95, 0);
    const skidL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), heliMetalMat);
    skidL.rotation.x = Math.PI / 2;
    skidL.position.set(-1.05, 0.14, 0.2);
    const skidR = skidL.clone();
    skidR.position.x = 1.05;
    heli.add(hull, canopy, tailBoom, tailFin, mast, blade1, blade2, skidL, skidR);
    heli.position.set(-184, 2.13, -188);
    heli.rotation.y = 0.55;
    scene.add(heli);

    colliders.push({ minX: -186.5, maxX: -181.5, minZ: -192.5, maxZ: -184.0 });

    // Wide wooden stunt ramp inside Bayshore Plaza
    const stuntRamp = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.3, 10.5),
      new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.8 }),
    );
    stuntRamp.position.set(-166, 2.75, -168);
    stuntRamp.rotation.x = 0.18;
    stuntRamp.castShadow = true;
    stuntRamp.receiveShadow = true;
    scene.add(stuntRamp);
  }

  // North Cove Lighthouse & Point (x = 4, z = -345)
  {
    const lh = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b4, roughness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.72 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xd95645, roughness: 0.58 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffefc2,
      emissive: 0xffd275,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      clearcoat: 0.6,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 1.8, 8), stoneMat);
    base.position.y = 0.9;
    base.castShadow = true;
    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.2, 6.2, 16), whiteMat);
    lowerShaft.position.y = 4.9;
    lowerShaft.castShadow = true;
    const redBand = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.75, 3.6, 16), coralMat);
    redBand.position.y = 9.8;
    redBand.castShadow = true;
    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.48, 3.2, 16), whiteMat);
    upperShaft.position.y = 13.2;
    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.5, 0.4, 16), stoneMat);
    balcony.position.y = 15.0;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.9, 12), glassMat);
    lantern.position.y = 16.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.5, 12), coralMat);
    roof.position.y = 17.8;
    lh.add(base, lowerShaft, redBand, upperShaft, balcony, lantern, roof);
    lh.position.set(4, groundHeightAt(4, -345) - 0.15, -345);
    scene.add(lh);

    colliders.push({ minX: 1.2, maxX: 6.8, minZ: -347.8, maxZ: -342.2 });
  }

  // South Beach Volleyball Court & Pavilion (x = -9, z = +245)
  {
    const courtY = groundHeightAt(-9, 245);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
    const postWood = new THREE.MeshStandardMaterial({ map: textures.woodPlanks, roughness: 0.84 });
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf2,
      roughness: 0.8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), postWood);
    postL.position.set(-13.5, courtY + 1.15, 245);
    postL.castShadow = true;
    const postR = postL.clone();
    postR.position.x = -4.5;
    const net = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 0.95), netMat);
    net.position.set(-9, courtY + 1.85, 245);
    const borderN = new THREE.Mesh(new THREE.BoxGeometry(9, 0.05, 0.12), lineMat);
    borderN.position.set(-9, courtY + 0.04, 238);
    const borderS = borderN.clone();
    borderS.position.z = 252;
    scene.add(postL, postR, net, borderN, borderS);
  }

  // Streetlights along Ocean Drive & Sunset Boulevard (InstancedMesh)
  const lampCount = 72;
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.4, metalness: 0.85 });
  const lampInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 8), lampMat, lampCount);
  for (let i = 0; i < 36; i++) {
    const z = -400 + i * 23;
    dummy.position.set(-29.2, 4.7, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(-134.2, 4.7, z);
    dummy.updateMatrix();
    lampInst.setMatrixAt(36 + i, dummy.matrix);
  }
  lampInst.computeBoundingSphere();
  scene.add(lampInst);

  // 3. Coconut Palm Trees along Ocean Drive, Sunset Blvd & West Palm Meadows
  for (let p = 0; p < 84; p++) {
    const z = -405 + p * 9.8 + ((p * 17) % 5) - 2.5;
    if (nearCrossZ(z, 8.5)) continue;
    const lanePick = p % 4;
    const x =
      lanePick === 0
        ? -27.2
        : lanePick === 1
          ? -19.5 - (p % 3) * 1.1
          : lanePick === 2
            ? -132.5
            : -165 - (p % 5) * 12;
    if (x < -150 && x > -215 && z > -226 && z < -148) continue; // Keep Helipad Plaza clear
    if (isOccupiedByCoreExtraBuilding(x, z, 2.5)) continue; // Keep new enterable buildings clear
    const y = groundHeightAt(x, z);
    const { group, crown } = createPalmTree(p + 3, 0.9 + (p % 3) * 0.12);
    group.position.set(x, y - 0.1, z);
    scene.add(group);
    palmCrowns.push({ crown, phase: p * 0.85 });
  }

  // 4. Three Art Deco Lifeguard Towers along the coastline
  const towerPositions: Array<{ x: number; z: number; accent: number }> = [
    { x: -10.5, z: -22, accent: 0x26b2ba },
    { x: -11.5, z: 54, accent: 0xf26b5b },
    { x: -10.8, z: -175, accent: 0xf0b238 },
  ];
  towerPositions.forEach((tp) => {
    const tower = createLifeguardTower(textures, tp.accent);
    const y = groundHeightAt(tp.x, tp.z);
    tower.position.set(tp.x, y - 0.08, tp.z);
    tower.rotation.y = Math.PI * 0.04;
    scene.add(tower);
    colliders.push({
      minX: tp.x - 1.55,
      maxX: tp.x + 1.55,
      minZ: tp.z - 1.55,
      maxZ: tp.z + 1.55,
    });
  });

  // 5. Beach Umbrellas & Lounger Sets
  const umbrellaZs = [-310, -210, -155, -72, -45, -14, 18, 40, 78, 155, 215, 310, 360];
  umbrellaZs.forEach((uz, idx) => {
    const ux = -14.5 + (idx % 2) * 2.1;
    const set = createBeachUmbrellaSet(textures, idx);
    set.position.set(ux, groundHeightAt(ux, uz) - 0.02, uz);
    set.rotation.y = (idx % 3) * 0.12 - 0.12;
    scene.add(set);
  });

  // 6. Instanced Sea Oats / Dune Grass Tufts along upper dunes
  const grassCount = 360;
  const bladeGeo = new THREE.ConeGeometry(0.14, 0.95, 5);
  bladeGeo.translate(0, 0.45, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x89a85b, roughness: 0.88 });
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const gColor = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const z = -405 + (i / grassCount) * 810 + Math.sin(i * 4.1) * 2.5;
    const x = -25.5 + Math.cos(i * 3.7) * 3.2;
    const y = groundHeightAt(x, z);
    const sc = 0.75 + (i % 5) * 0.12;
    dummy.position.set(x, nearCrossZ(z, 7.5) ? -20 : y - 0.05, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
    dummy.scale.set(sc, sc * 1.15, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    gColor.setHSL(0.24 + (i % 7) * 0.012, 0.34, 0.42 + (i % 4) * 0.05);
    grassInst.setColorAt(i, gColor);
  }
  grassInst.computeBoundingSphere();
  scene.add(grassInst);

  // 7. Instanced Coastal Pebbles & Shoreline Rocks
  const rockCount = 96;
  const rockGeo = new THREE.DodecahedronGeometry(0.28, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xa49b8e, roughness: 0.76, metalness: 0.04 });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  const rColor = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const z = -395 + i * 8.2 + Math.sin(i * 2.1) * 2;
    const x = i % 4 === 0 ? 5.2 + (i % 3) * 1.4 : -20 + (i % 5) * 2.2;
    const y = groundHeightAt(x, z);
    const s = 0.65 + (i % 5) * 0.25;
    dummy.position.set(x, y + 0.04, z);
    dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    dummy.scale.set(s * 1.3, s * 0.55, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    rColor.setHSL(0.08, 0.08, 0.5 + (i % 5) * 0.06);
    rockInst.setColorAt(i, rColor);
  }
  rockInst.computeBoundingSphere();
  scene.add(rockInst);

  // 8. Gliding Coastal Seagulls
  const gullWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 });
  const gullWingGeo = new THREE.BoxGeometry(0.45, 0.03, 0.14);
  for (let g = 0; g < 14; g++) {
    const gull = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), gullWhiteMat);
    body.rotation.x = Math.PI / 2;
    const lw = new THREE.Mesh(gullWingGeo, gullWhiteMat);
    lw.position.set(-0.24, 0.02, 0);
    lw.rotation.z = 0.18;
    const rw = new THREE.Mesh(gullWingGeo, gullWhiteMat);
    rw.position.set(0.24, 0.02, 0);
    rw.rotation.z = -0.18;
    gull.add(body, lw, rw);
    scene.add(gull);
    seagulls.push({
      group: gull,
      centerZ: -310 + g * 48,
      radius: 16 + (g % 3) * 8,
      speed: 0.28 + (g % 3) * 0.08,
      alt: 12 + (g % 4) * 3.5,
      phase: g * 1.4,
    });
  }

  return { palmCrowns, seagulls, colliders };
}
