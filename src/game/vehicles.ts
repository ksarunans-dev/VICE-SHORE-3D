import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export interface FourWheelRig {
  kind: 'car' | 'suv' | 'supercar';
  root: THREE.Group;
  chassis: THREE.Group;
  flPivot: THREE.Group;
  frPivot: THREE.Group;
  wheels: THREE.Mesh[];
  seatAnchor: THREE.Group;
  paintMat: THREE.MeshPhysicalMaterial;
  wheelRadius: number;
}

export interface BikeRig {
  kind: 'bike';
  root: THREE.Group;
  frame: THREE.Group;
  frontFork: THREE.Group;
  frontWheel: THREE.Mesh;
  rearWheel: THREE.Mesh;
  seatAnchor: THREE.Group;
  paintMat: THREE.MeshPhysicalMaterial;
  wheelRadius: number;
}

export type AnyVehicleRig = FourWheelRig | BikeRig;

/**
 * Creates a smooth curved-shoulder tire via LatheGeometry (no sharp 90° sidewall edges)
 * with a recessed curved alloy wheel dish and rounded capsule spokes.
 */
function makeAlloyWheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material): THREE.Mesh {
  const hw = width * 0.5;
  const rRim = radius * 0.64;
  const rMid = radius * 0.88;
  const tirePts = [
    new THREE.Vector2(rRim * 0.96, -hw * 0.82),
    new THREE.Vector2(rMid, -hw * 0.98),
    new THREE.Vector2(radius * 0.98, -hw * 0.85),
    new THREE.Vector2(radius, -hw * 0.42),
    new THREE.Vector2(radius, hw * 0.42),
    new THREE.Vector2(radius * 0.98, hw * 0.85),
    new THREE.Vector2(rMid, hw * 0.98),
    new THREE.Vector2(rRim * 0.96, hw * 0.82),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 28);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  // Smooth curved alloy dish + center dome
  const rimPts = [
    new THREE.Vector2(0, -hw * 0.55),
    new THREE.Vector2(rRim * 0.42, -hw * 0.68),
    new THREE.Vector2(rRim * 0.98, -hw * 0.82),
    new THREE.Vector2(rRim, hw * 0.82),
    new THREE.Vector2(rRim * 0.42, hw * 0.68),
    new THREE.Vector2(0, hw * 0.55),
  ];
  const rim = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 20), rimMat);
  tire.add(rim);

  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 12, 10), rimMat);
  hubCap.scale.set(1, 0.55, 1);
  hubCap.position.y = hw * 0.55;
  tire.add(hubCap);

  const spokeGeo = new THREE.CapsuleGeometry(0.018, radius * 0.96, 4, 8);
  for (let s = 0; s < 5; s++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    const angle = (s / 5) * Math.PI;
    spoke.rotation.x = Math.PI / 2;
    spoke.rotation.z = angle;
    tire.add(spoke);
  }
  return tire;
}

/**
 * 1. Vice Coastal Convertible Sports Coupe (Coral Red, sculpted curved bodywork)
 */
export function createSportsCarModel(): FourWheelRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6483b,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.65,
  });
  const trimChromeMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.22, metalness: 0.88, envMapIntensity: 0.65 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0xd9c2a3, roughness: 0.76, metalness: 0.02 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.58, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x223b4d,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.6,
    envMapIntensity: 0.6,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.88, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9dfe6, roughness: 0.24, metalness: 0.85, envMapIntensity: 0.65 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2929,
    emissive: 0xd91818,
    emissiveIntensity: 0.5,
    roughness: 0.24,
  });

  const lowerPan = new THREE.Mesh(new RoundedBoxGeometry(1.94, 0.32, 4.34, 5, 0.14), paintMat);
  lowerPan.position.y = 0.41;
  lowerPan.castShadow = true;
  lowerPan.receiveShadow = true;
  chassis.add(lowerPan);

  const frontBody = new THREE.Mesh(new RoundedBoxGeometry(1.94, 0.34, 1.54, 5, 0.14), paintMat);
  frontBody.position.set(0, 0.62, 1.4);
  frontBody.castShadow = true;
  frontBody.receiveShadow = true;
  chassis.add(frontBody);

  const rearBody = new THREE.Mesh(new RoundedBoxGeometry(1.94, 0.34, 1.26, 5, 0.14), paintMat);
  rearBody.position.set(0, 0.62, -1.52);
  rearBody.castShadow = true;
  rearBody.receiveShadow = true;
  chassis.add(rearBody);

  [-0.84, 0.84].forEach((dx) => {
    const doorWall = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.32, 1.62, 4, 0.1), paintMat);
    doorWall.position.set(dx, 0.63, -0.12);
    doorWall.castShadow = true;
    chassis.add(doorWall);
  });

  const hood = new THREE.Mesh(new RoundedBoxGeometry(1.82, 0.18, 1.48, 4, 0.08), paintMat);
  hood.position.set(0, 0.77, 1.28);
  hood.rotation.x = 0.045;
  hood.castShadow = true;
  chassis.add(hood);

  const rearDeck = new THREE.Mesh(new RoundedBoxGeometry(1.84, 0.19, 1.06, 4, 0.085), paintMat);
  rearDeck.position.set(0, 0.77, -1.55);
  rearDeck.castShadow = true;
  chassis.add(rearDeck);

  const cabinFloor = new THREE.Mesh(new RoundedBoxGeometry(1.44, 0.04, 1.54, 3, 0.018), dashMat);
  cabinFloor.position.set(0, 0.58, -0.12);
  cabinFloor.receiveShadow = true;
  chassis.add(cabinFloor);

  [-0.38, 0.38].forEach((sx) => {
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.14, 0.54, 4, 0.065), leatherMat);
    seatBase.position.set(sx, 0.67, -0.22);
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.54, 0.16, 4, 0.07), leatherMat);
    seatBack.position.set(sx, 0.93, -0.4);
    seatBack.rotation.x = -0.2;
    seatBack.castShadow = true;
    const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.12, 5, 10), leatherMat);
    headrest.rotation.z = Math.PI / 2;
    headrest.position.set(sx, 1.21, -0.47);
    chassis.add(seatBase, seatBack, headrest);
  });

  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.24, 0.42, 4, 0.09), dashMat);
  dash.position.set(0, 0.88, 0.44);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 22), dashMat);
  wheel.position.set(-0.38, 0.96, 0.22);
  wheel.rotation.x = -0.35;
  chassis.add(dash, wheel);

  const windshield = new THREE.Mesh(new RoundedBoxGeometry(1.64, 0.56, 0.048, 3, 0.02), glassMat);
  windshield.position.set(0, 1.1, 0.54);
  windshield.rotation.x = -0.7;
  chassis.add(windshield);

  const topFrame = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 1.62, 5, 10), trimChromeMat);
  topFrame.rotation.z = Math.PI / 2;
  topFrame.position.set(0, 1.31, 0.35);
  chassis.add(topFrame);

  const grille = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.2, 0.09, 4, 0.04), trimChromeMat);
  grille.position.set(0, 0.46, 2.15);
  chassis.add(grille);

  [-0.72, 0.72].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.13, 0.09, 4, 0.04), headlightMat);
    hl.position.set(lx, 0.62, 2.14);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.12, 0.09, 4, 0.04), taillightMat);
    tl.position.set(lx, 0.64, -2.14);
    const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.016, 8, 16), trimChromeMat);
    pipe.position.set(lx * 0.72, 0.28, -2.18);
    chassis.add(hl, tl, pipe);
  });

  [-0.98, 0.98].forEach((mx) => {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.09, 0.11, 3, 0.04), paintMat);
    mirror.position.set(mx, 0.88, 0.52);
    chassis.add(mirror);
  });

  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-0.96, 0.36, 1.38);
  const flW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.96, 0.36, 1.38);
  const frW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  rlW.position.set(-0.96, 0.36, -1.34);

  const rrW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  rrW.position.set(0.96, 0.36, -1.34);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.38, 0.53, -0.18);
  chassis.add(seatAnchor);

  return { kind: 'car', root, chassis, flPivot, frPivot, wheels, seatAnchor, paintMat, wheelRadius: 0.36 };
}

/**
 * 2. Beach Patrol Coastal 4x4 SUV / Buggy (Sunlit Gold-Yellow & Curved Tubular Roll Cage)
 */
export function createBeachSuvModel(): FourWheelRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ac2e,
    roughness: 0.34,
    metalness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.6,
  });
  const cageMat = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.55, metalness: 0.65 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.82 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8e99a6, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x233b4d,
    roughness: 0.14,
    clearcoat: 0.5,
    envMapIntensity: 0.6,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xffb32c,
    emissive: 0xff8c00,
    emissiveIntensity: 0.45,
  });

  // Open-cabin off-road lower floor pan, front/rear body blocks & sculpted door sills
  const lowerPan = new THREE.Mesh(new RoundedBoxGeometry(1.98, 0.28, 4.14, 4, 0.11), bodyMat);
  lowerPan.position.y = 0.54;
  lowerPan.castShadow = true;
  lowerPan.receiveShadow = true;
  chassis.add(lowerPan);

  const frontBody = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.44, 1.5, 5, 0.14), bodyMat);
  frontBody.position.set(0, 0.84, 1.32);
  frontBody.castShadow = true;
  frontBody.receiveShadow = true;
  chassis.add(frontBody);

  const rearBody = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.44, 1.24, 5, 0.14), bodyMat);
  rearBody.position.set(0, 0.84, -1.46);
  rearBody.castShadow = true;
  rearBody.receiveShadow = true;
  chassis.add(rearBody);

  [-0.86, 0.86].forEach((sx) => {
    const sideSill = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.34, 1.56, 4, 0.1), bodyMat);
    sideSill.position.set(sx, 0.83, -0.06);
    sideSill.castShadow = true;
    chassis.add(sideSill);
  });

  const cabinFloor = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.04, 1.44, 3, 0.018), cageMat);
  cabinFloor.position.set(0, 0.69, -0.08);
  cabinFloor.receiveShadow = true;
  chassis.add(cabinFloor);

  const hood = new THREE.Mesh(new RoundedBoxGeometry(1.88, 0.24, 1.36, 4, 0.1), bodyMat);
  hood.position.set(0, 1.11, 1.32);
  hood.castShadow = true;
  chassis.add(hood);

  // Curved tubular front bullbar bumper
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(2.08, 0.22, 0.24, 4, 0.09), cageMat);
  bumper.position.set(0, 0.52, 2.13);
  chassis.add(bumper);

  // Rounded tubular roll cage & light bar (full off-road headroom clearance)
  [-0.86, 0.86].forEach((rx) => {
    const barFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.98, 5, 10), cageMat);
    barFront.position.set(rx, 1.52, 0.52);
    barFront.rotation.x = -0.26;
    const barRear = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.96, 5, 10), cageMat);
    barRear.position.set(rx, 1.52, -1.45);
    const barTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 2.08, 5, 10), cageMat);
    barTop.rotation.x = Math.PI / 2;
    barTop.position.set(rx, 2.02, -0.45);
    chassis.add(barFront, barRear, barTop);
  });

  const roofCross = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.08, 1.25, 4, 0.036), cageMat);
  roofCross.position.set(0, 2.03, -0.35);
  roofCross.castShadow = true;
  chassis.add(roofCross);

  const lightBar = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.095, 0.125, 4, 0.042), amberMat);
  lightBar.position.set(0, 2.1, 0.28);
  chassis.add(lightBar);

  // Curved windshield, dash, steering wheel & two-part open seats
  const windshield = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.76, 0.05, 3, 0.022), glassMat);
  windshield.position.set(0, 1.52, 0.51);
  windshield.rotation.x = -0.26;
  chassis.add(windshield);

  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.24, 0.38, 4, 0.08), cageMat);
  dash.position.set(0, 1.12, 0.44);
  const suvWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 10, 22), cageMat);
  suvWheel.position.set(-0.42, 1.22, 0.22);
  suvWheel.rotation.x = -0.38;
  chassis.add(dash, suvWheel);

  [-0.42, 0.42].forEach((sx) => {
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.14, 0.52, 4, 0.065), seatMat);
    seatBase.position.set(sx, 0.78, -0.16);
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.54, 0.15, 4, 0.068), seatMat);
    seatBack.position.set(sx, 1.05, -0.35);
    seatBack.rotation.x = -0.14;
    seatBack.castShadow = true;
    const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 5, 10), seatMat);
    headrest.rotation.z = Math.PI / 2;
    headrest.position.set(sx, 1.35, -0.4);
    chassis.add(seatBase, seatBack, headrest);
  });

  // Rear mounted spare tire (curved Lathe sidewall)
  const spare = makeAlloyWheel(0.42, 0.26, tireMat, rimMat);
  spare.rotation.z = 0;
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.02, -2.18);
  chassis.add(spare);

  // Chunky off-road tires
  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-1.04, 0.44, 1.36);
  const flW = makeAlloyWheel(0.44, 0.3, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(1.04, 0.44, 1.36);
  const frW = makeAlloyWheel(0.44, 0.3, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.44, 0.3, tireMat, rimMat);
  rlW.position.set(-1.04, 0.44, -1.36);

  const rrW = makeAlloyWheel(0.44, 0.3, tireMat, rimMat);
  rrW.position.set(1.04, 0.44, -1.36);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.42, 0.62, -0.15);
  chassis.add(seatAnchor);

  return { kind: 'suv', root, chassis, flPivot, frPivot, wheels, seatAnchor, paintMat: bodyMat, wheelRadius: 0.44 };
}

/**
 * 3. Vice GT Widebody Supercar (Metallic Midnight Cobalt & Flowing Aerodynamic Curves)
 */
export function createSupercarModel(): FourWheelRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ea6,
    roughness: 0.26,
    metalness: 0.48,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.6,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.48, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162838,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 0.55,
    envMapIntensity: 0.55,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf0d27a, roughness: 0.24, metalness: 0.85, envMapIntensity: 0.65 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xe8f7ff,
    emissive: 0xa6e1ff,
    emissiveIntensity: 0.45,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2929,
    emissive: 0xe61c1c,
    emissiveIntensity: 0.5,
  });

  // Low wide sculpted curved supercar body
  const baseBody = new THREE.Mesh(new RoundedBoxGeometry(2.06, 0.48, 4.48, 5, 0.2), bodyMat);
  baseBody.position.y = 0.45;
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  chassis.add(baseBody);

  // Curved front carbon splitter
  const splitter = new THREE.Mesh(new RoundedBoxGeometry(2.08, 0.085, 0.56, 4, 0.038), carbonMat);
  splitter.position.set(0, 0.24, 2.08);
  chassis.add(splitter);

  // Supercar interior bucket seats, dashboard & steering wheel
  const superDash = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.2, 0.38, 4, 0.08), carbonMat);
  superDash.position.set(0, 0.76, 0.54);
  const superWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 20), carbonMat);
  superWheel.position.set(-0.36, 0.84, 0.34);
  superWheel.rotation.x = -0.4;
  chassis.add(superDash, superWheel);

  [-0.36, 0.36].forEach((sx) => {
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.14, 0.5, 4, 0.06), carbonMat);
    seatBase.position.set(sx, 0.28, -0.14);
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.52, 0.14, 4, 0.06), carbonMat);
    seatBack.position.set(sx, 0.58, -0.4);
    seatBack.rotation.x = -0.25;
    chassis.add(seatBase, seatBack);
  });

  // Smooth curved teardrop glass canopy + A/B pillars + roof cap with clear driver headroom
  const canopy = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.66, 2.16, 5, 0.22), glassMat);
  canopy.position.set(0, 0.94, -0.05);
  canopy.renderOrder = 2;
  chassis.add(canopy);

  [-0.76, 0.76].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.56, 4, 8), carbonMat);
    aPillar.position.set(px, 0.96, 0.8);
    aPillar.rotation.x = -0.44;
    const cPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.56, 4, 8), bodyMat);
    cPillar.position.set(px, 0.96, -0.98);
    cPillar.rotation.x = 0.42;
    chassis.add(aPillar, cPillar);
  });

  const roofCap = new THREE.Mesh(new RoundedBoxGeometry(1.46, 0.11, 1.38, 4, 0.05), bodyMat);
  roofCap.position.set(0, 1.3, -0.18);
  roofCap.castShadow = true;
  chassis.add(roofCap);

  // Rear curved carbon GT wing + sculpted capsule uprights
  const wing = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.065, 0.34, 4, 0.03), carbonMat);
  wing.position.set(0, 1.02, -2.04);
  wing.castShadow = true;
  chassis.add(wing);
  [-0.55, 0.55].forEach((wx) => {
    const strut = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.28, 4, 8), carbonMat);
    strut.position.set(wx, 0.84, -2.02);
    chassis.add(strut);
  });

  // Curved LED headlights & seamless rear lightbar
  [-0.75, 0.75].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.08, 0.09, 4, 0.035), ledMat);
    hl.position.set(lx, 0.52, 2.21);
    chassis.add(hl);
  });
  const rearBar = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.08, 0.09, 4, 0.035), tailMat);
  rearBar.position.set(0, 0.58, -2.21);
  chassis.add(rearBar);

  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-1.0, 0.35, 1.42);
  const flW = makeAlloyWheel(0.35, 0.26, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(1.0, 0.35, 1.42);
  const frW = makeAlloyWheel(0.35, 0.26, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.35, 0.28, tireMat, rimMat);
  rlW.position.set(-1.0, 0.35, -1.4);

  const rrW = makeAlloyWheel(0.35, 0.28, tireMat, rimMat);
  rrW.position.set(1.0, 0.35, -1.4);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.36, 0.04, -0.14);
  chassis.add(seatAnchor);

  return { kind: 'supercar', root, chassis, flPivot, frPivot, wheels, seatAnchor, paintMat: bodyMat, wheelRadius: 0.35 };
}

/**
 * 4. Vice Coastal Street-Scrambler Motorcycle (100% curved tank, seat, engine & tubular frame)
 */
export function createMotorbikeModel(): BikeRig {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  root.add(frame);

  const tankMat = new THREE.MeshPhysicalMaterial({
    color: 0x1ca8b8,
    roughness: 0.26,
    metalness: 0.48,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.65,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.4, metalness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.22, metalness: 0.88, envMapIntensity: 0.65 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.78, metalness: 0.04 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9, metalness: 0.04 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.45,
    roughness: 0.18,
  });

  const engineBlock = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.34, 0.44, 4, 0.1), metalMat);
  engineBlock.position.set(0, 0.46, 0.04);
  engineBlock.castShadow = true;
  frame.add(engineBlock);

  const spine = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 1.05, 6, 12), metalMat);
  spine.rotation.x = Math.PI / 2 - 0.18;
  spine.position.set(0, 0.68, 0.02);
  frame.add(spine);

  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 10, 16), tankMat);
  tank.rotation.x = Math.PI / 2 + 0.12;
  tank.scale.set(1.05, 1, 0.88);
  tank.position.set(0, 0.84, 0.25);
  tank.castShadow = true;
  frame.add(tank);

  const saddle = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.64, 4, 0.055), saddleMat);
  saddle.position.set(0, 0.78, -0.28);
  saddle.rotation.x = -0.05;
  saddle.castShadow = true;
  frame.add(saddle);

  const rearFender = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.065, 10, 18, Math.PI * 0.65), tankMat);
  rearFender.rotation.y = Math.PI / 2;
  rearFender.rotation.z = 0.45;
  rearFender.position.set(0, 0.38, -0.68);
  frame.add(rearFender);

  const exhaust = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.88, 6, 12), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.1;
  exhaust.position.set(0.2, 0.36, -0.4);
  exhaust.castShadow = true;
  frame.add(exhaust);

  const tailLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xff2929, emissive: 0xd91818, emissiveIntensity: 0.9 }),
  );
  tailLamp.scale.set(1.25, 0.8, 0.7);
  tailLamp.position.set(0, 0.73, -0.78);
  frame.add(tailLamp);

  const makeBikeWheel = () => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.078, 12, 24), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.04, 6, 12), chromeMat);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    const spokeGeo = new THREE.CapsuleGeometry(0.013, 0.42, 4, 8);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.rotation.z = (i / 4) * Math.PI;
      wheel.add(spoke);
    }
    return wheel;
  };

  const rearWheel = makeBikeWheel();
  rearWheel.position.set(0, 0.35, -0.68);
  frame.add(rearWheel);

  const frontFork = new THREE.Group();
  frontFork.position.set(0, 0.85, 0.56);
  frame.add(frontFork);

  [-0.1, 0.1].forEach((fx) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.62, 5, 10), chromeMat);
    leg.position.set(fx, -0.25, 0.08);
    leg.rotation.x = -0.34;
    frontFork.add(leg);
  });

  const handlebar = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.68, 6, 12), metalMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.1, -0.02);
  frontFork.add(handlebar);

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), lampMat);
  headlight.scale.set(1, 1, 0.72);
  headlight.position.set(0, -0.02, 0.12);
  const hlHousing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 18), chromeMat);
  hlHousing.position.set(0, -0.02, 0.1);
  frontFork.add(headlight, hlHousing);

  const frontWheel = makeBikeWheel();
  frontWheel.position.set(0, -0.5, 0.18);
  frontFork.add(frontWheel);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(0, 0.48, -0.24);
  frame.add(seatAnchor);

  return { kind: 'bike', root, frame, frontFork, frontWheel, rearWheel, seatAnchor, paintMat: tankMat, wheelRadius: 0.34 };
}

export interface TrafficCarRig {
  root: THREE.Group;
  chassis: THREE.Group;
  flPivot: THREE.Group;
  frPivot: THREE.Group;
  wheels: THREE.Mesh[];
  seatAnchor: THREE.Group;
  driverGroup: THREE.Group;
  paintMat: THREE.MeshPhysicalMaterial;
  wheelRadius: number;
  redLightMat?: THREE.MeshStandardMaterial;
  whiteLightMat?: THREE.MeshStandardMaterial;
  blueLightMat?: THREE.MeshStandardMaterial;
}

/**
 * Moving & Parked NPC Ocean Drive Traffic Cruiser (smooth curved sedan bodywork, interior seats, cabin glass, lights, steerable wheels)
 */
export function createTrafficSedanModel(paintHex: number, showDriver = true): TrafficCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    envMapIntensity: 0.6,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x22272f, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4dce4, roughness: 0.26, metalness: 0.84 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2c3a,
    roughness: 0.14,
    metalness: 0.2,
    clearcoat: 0.55,
    envMapIntensity: 0.55,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.28, metalness: 0.85, envMapIntensity: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff7e0,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.45,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2929,
    emissive: 0xd91818,
    emissiveIntensity: 0.5,
  });
  const driverShirtMat = new THREE.MeshStandardMaterial({ color: 0x3a4a5e, roughness: 0.85 });
  const driverSkinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.6 });
  const driverHairMat = new THREE.MeshStandardMaterial({ color: 0x231a15, roughness: 0.8 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.88, 0.58, 4.3, 5, 0.18), paintMat);
  body.position.y = 0.56;
  body.castShadow = true;
  body.receiveShadow = true;
  chassis.add(body);

  // Curved Dashboard, Steering Wheel, and Open Front Bucket Seats
  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.22, 0.36, 4, 0.08), interiorMat);
  dash.position.set(0, 0.9, 0.44);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 20), interiorMat);
  wheel.position.set(-0.34, 0.98, 0.24);
  wheel.rotation.x = -0.35;
  chassis.add(dash, wheel);

  [-0.34, 0.34].forEach((sx) => {
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.14, 0.48, 4, 0.06), interiorMat);
    seatBase.position.set(sx, 0.56, -0.18);
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.48, 0.14, 4, 0.06), interiorMat);
    seatBack.position.set(sx, 0.84, -0.36);
    seatBack.rotation.x = -0.18;
    chassis.add(seatBase, seatBack);
  });

  // Curved cabin glass & rounded roof so seated player fits cleanly underneath
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.68, 2.04, 5, 0.2), glassMat);
  cabin.position.set(0, 1.19, -0.15);
  cabin.renderOrder = 2;
  chassis.add(cabin);

  // Curved structural pillars connecting body to roof
  [-0.75, 0.75].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.6, 4, 8), paintMat);
    aPillar.position.set(px, 1.19, 0.76);
    aPillar.rotation.x = -0.22;
    const bPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.6, 4, 8), paintMat);
    bPillar.position.set(px, 1.19, -0.15);
    const cPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.62, 4, 8), paintMat);
    cPillar.position.set(px, 1.19, -1.04);
    cPillar.rotation.x = 0.24;
    chassis.add(aPillar, bPillar, cPillar);
  });

  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.11, 1.76, 4, 0.05), paintMat);
  roof.position.set(0, 1.56, -0.18);
  roof.castShadow = true;
  chassis.add(roof);

  // Rounded aero mirrors & grille
  [-0.98, 0.98].forEach((mx) => {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.08, 0.09, 3, 0.036), paintMat);
    mirror.position.set(mx, 0.88, 0.55);
    chassis.add(mirror);
  });
  const grille = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.18, 0.08, 4, 0.036), trimMat);
  grille.position.set(0, 0.52, 2.13);
  chassis.add(grille);

  // Toggleable interior NPC driver silhouette (100% curved)
  const driverGroup = new THREE.Group();
  const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 6, 12), driverShirtMat);
  driverTorso.scale.set(1.12, 1, 0.72);
  driverTorso.position.set(-0.34, 0.82, -0.12);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), driverSkinMat);
  driverHead.position.set(-0.34, 1.04, -0.06);
  const driverHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    driverHairMat,
  );
  driverHair.position.set(-0.34, 1.05, -0.07);
  driverGroup.add(driverTorso, driverHead, driverHair);
  driverGroup.visible = showDriver;
  chassis.add(driverGroup);

  [-0.68, 0.68].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.08, 4, 0.036), headMat);
    hl.position.set(lx, 0.62, 2.12);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.12, 0.08, 4, 0.036), tailMat);
    tl.position.set(lx, 0.64, -2.12);
    chassis.add(hl, tl);
  });

  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-0.94, 0.35, 1.34);
  const flW = makeAlloyWheel(0.35, 0.24, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.94, 0.35, 1.34);
  const frW = makeAlloyWheel(0.35, 0.24, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.35, 0.24, tireMat, rimMat);
  rlW.position.set(-0.94, 0.35, -1.32);

  const rrW = makeAlloyWheel(0.35, 0.24, tireMat, rimMat);
  rrW.position.set(0.94, 0.35, -1.32);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.34, 0.24, -0.18);
  chassis.add(seatAnchor);

  return {
    root,
    chassis,
    flPivot,
    frPivot,
    wheels,
    seatAnchor,
    driverGroup,
    paintMat,
    wheelRadius: 0.35,
  };
}

export interface PoliceCarRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  redLightMat: THREE.MeshStandardMaterial;
  blueLightMat: THREE.MeshStandardMaterial;
  wheelRadius: number;
}

/**
 * Vice Metro Coastal Patrol Cruiser (curved hull, curved canopy & lightbar, tubular push bumper, rounded officer silhouette)
 */
export function createPoliceCruiserModel(): PoliceCarRig {
  const root = new THREE.Group();

  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f4f8,
    roughness: 0.32,
    metalness: 0.2,
    clearcoat: 0.45,
    envMapIntensity: 0.55,
  });
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x16222f,
    roughness: 0.34,
    metalness: 0.35,
    clearcoat: 0.45,
    envMapIntensity: 0.55,
  });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.45, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.22, metalness: 0.88 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2ca6a4, roughness: 0.5 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.82 });
  const officerCapMat = new THREE.MeshStandardMaterial({ color: 0x12263a, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182b3a,
    roughness: 0.14,
    clearcoat: 0.55,
    envMapIntensity: 0.55,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.28, metalness: 0.85, envMapIntensity: 0.6 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe5ad,
    emissiveIntensity: 0.55,
    roughness: 0.18,
  });
  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: 0xffa629,
    emissive: 0xff8800,
    emissiveIntensity: 0.45,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2929,
    emissive: 0xd91818,
    emissiveIntensity: 0.55,
  });
  const redLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2b38,
    emissive: 0xff1f2d,
    emissiveIntensity: 0.2,
  });
  const blueLightMat = new THREE.MeshStandardMaterial({
    color: 0x2b8bff,
    emissive: 0x1f7eff,
    emissiveIntensity: 0.2,
  });

  // Main curved lower cruiser body
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.58, 4.42, 5, 0.18), darkMat);
  body.position.y = 0.56;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Curved white cruiser doors strictly between front and rear wheel wells
  const doors = new THREE.Mesh(new RoundedBoxGeometry(1.93, 0.48, 1.76, 4, 0.1), whiteMat);
  doors.position.set(0, 0.57, -0.02);
  root.add(doors);

  // Curved teal police stripe contained cleanly within the white doors
  const badgeStripe = new THREE.Mesh(new RoundedBoxGeometry(1.946, 0.1, 1.74, 3, 0.03), stripeMat);
  badgeStripe.position.set(0, 0.62, -0.02);
  root.add(badgeStripe);

  // Curved interior seats, dashboard, and rounded officer silhouette
  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.22, 0.36, 4, 0.08), interiorMat);
  dash.position.set(0, 0.9, 0.46);
  const seatL = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.44, 0.16, 4, 0.065), interiorMat);
  seatL.position.set(-0.36, 1.02, -0.35);
  const seatR = seatL.clone();
  seatR.position.x = 0.36;
  const officerTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.15, 6, 12), officerCapMat);
  officerTorso.scale.set(1.12, 1, 0.72);
  officerTorso.position.set(-0.36, 0.96, -0.08);
  const officerHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), skinMat);
  officerHead.position.set(-0.36, 1.16, -0.04);
  const officerCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), officerCapMat);
  officerCap.scale.set(1.02, 0.45, 1.1);
  officerCap.position.set(-0.36, 1.24, -0.04);
  root.add(dash, seatL, seatR, officerTorso, officerHead, officerCap);

  // Curved cabin glass shell
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.46, 2.04, 5, 0.17), glassMat);
  cabin.position.set(0, 1.04, -0.14);
  cabin.renderOrder = 2;
  root.add(cabin);

  // Curved tubular roof pillars & side mirrors
  [-0.75, 0.75].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.38, 4, 8), darkMat);
    aPillar.position.set(px, 1.05, 0.77);
    aPillar.rotation.x = -0.22;
    const bPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.38, 4, 8), whiteMat);
    bPillar.position.set(px, 1.05, -0.14);
    const cPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.4, 4, 8), darkMat);
    cPillar.position.set(px, 1.05, -1.05);
    cPillar.rotation.x = 0.24;
    root.add(aPillar, bPillar, cPillar);
  });

  [-0.99, 0.99].forEach((mx) => {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.08, 0.1, 3, 0.036), darkMat);
    mirror.position.set(mx, 0.88, 0.58);
    root.add(mirror);
  });

  // Curved roof cap
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.11, 1.98, 4, 0.05), whiteMat);
  roof.position.set(0, 1.3, -0.14);
  roof.castShadow = true;
  root.add(roof);

  // Curved Roof Lightbar
  const barBase = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.06, 0.24, 3, 0.026), darkMat);
  barBase.position.set(0, 1.375, -0.05);
  const redBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.095, 0.22, 4, 0.042), redLightMat);
  redBeacon.position.set(-0.34, 1.425, -0.05);
  const centerBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.095, 0.22, 4, 0.042), whiteMat);
  centerBeacon.position.set(0, 1.425, -0.05);
  const blueBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.095, 0.22, 4, 0.042), blueLightMat);
  blueBeacon.position.set(0.34, 1.425, -0.05);
  root.add(barBase, redBeacon, centerBeacon, blueBeacon);

  // Curved Front Grille, Headlights, Turn Signals & Tubular Steel Push Bumper
  const grille = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.22, 0.07, 4, 0.032), grilleMat);
  grille.position.set(0, 0.58, 2.195);
  const grilleTrim = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.26, 0.05, 4, 0.022), chromeMat);
  grilleTrim.position.set(0, 0.58, 2.18);
  root.add(grilleTrim, grille);

  [-0.66, 0.66].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.13, 0.07, 4, 0.032), headLightMat);
    hl.position.set(lx, 0.6, 2.195);
    const corner = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.12, 0.07, 3, 0.03), amberSignalMat);
    corner.position.set(lx * 1.28, 0.6, 2.19);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.13, 0.07, 4, 0.032), tailLightMat);
    tl.position.set(lx, 0.63, -2.195);
    const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 8, 16), chromeMat);
    pipe.position.set(lx * 0.72, 0.28, -2.22);
    root.add(hl, corner, tl, pipe);
  });

  // Curved tubular steel push bumper (capsule uprights & horizontal wrap-around tubes)
  [-0.44, 0.44].forEach((px) => {
    const upright = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 5, 10), grilleMat);
    upright.position.set(px, 0.54, 2.28);
    root.add(upright);
  });
  const topPushBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.96, 5, 10), grilleMat);
  topPushBar.rotation.z = Math.PI / 2;
  topPushBar.position.set(0, 0.66, 2.31);
  const lowPushBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.96, 5, 10), grilleMat);
  lowPushBar.rotation.z = Math.PI / 2;
  lowPushBar.position.set(0, 0.42, 2.31);
  root.add(topPushBar, lowPushBar);

  const wheels: THREE.Mesh[] = [];
  (
    [
      [-0.94, 1.38],
      [0.94, 1.38],
      [-0.94, -1.34],
      [0.94, -1.34],
    ] as [number, number][]
  ).forEach(([wx, wz]) => {
    const w = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
    w.position.set(wx, 0.36, wz);
    wheels.push(w);
    root.add(w);
  });

  return { root, wheels, redLightMat, blueLightMat, wheelRadius: 0.36 };
}

/**
 * Vice Metro Emergency Ambulance (100% curved cab & medical module, red cross badges,
 * flashing roof beacons, rear medical bay windows, paramedic driver, and enterable driver seatAnchor)
 */
export function createAmbulanceModel(showDriver = true): TrafficCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7fafc,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.65,
  });
  const redStripeMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.34,
    metalness: 0.14,
  });
  const blueBandMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.38,
    metalness: 0.16,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1e8,
    roughness: 0.22,
    metalness: 0.86,
    envMapIntensity: 0.65,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b3446,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 0.58,
    envMapIntensity: 0.55,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd2d9e0, roughness: 0.26, metalness: 0.84, envMapIntensity: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.55,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2929,
    emissive: 0xd91818,
    emissiveIntensity: 0.55,
  });
  const redLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2b38,
    emissive: 0xff1f2d,
    emissiveIntensity: 0.35,
  });
  const whiteLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
  });

  // Curved lower frame & step bumper
  const chassisPan = new THREE.Mesh(new RoundedBoxGeometry(2.04, 0.42, 4.92, 5, 0.15), paintMat);
  chassisPan.position.set(0, 0.52, -0.05);
  chassisPan.castShadow = true;
  chassisPan.receiveShadow = true;
  chassis.add(chassisPan);

  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.26, 0.32, 4, 0.1), darkTrimMat);
  frontBumper.position.set(0, 0.44, 2.38);
  const rearStep = new THREE.Mesh(new RoundedBoxGeometry(2.06, 0.16, 0.3, 4, 0.06), chromeMat);
  rearStep.position.set(0, 0.38, -2.55);
  chassis.add(frontBumper, rearStep);

  // Curved front cab hood + nose
  const cabHood = new THREE.Mesh(new RoundedBoxGeometry(1.96, 0.58, 1.38, 5, 0.2), paintMat);
  cabHood.position.set(0, 0.78, 1.66);
  cabHood.castShadow = true;
  chassis.add(cabHood);

  // Curved cab interior (dash, seats, steering wheel) + glass cabin
  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.24, 0.38, 4, 0.08), darkTrimMat);
  dash.position.set(0, 1.02, 1.24);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 20), darkTrimMat);
  steeringWheel.position.set(-0.38, 1.12, 1.02);
  steeringWheel.rotation.x = -0.35;
  chassis.add(dash, steeringWheel);

  [-0.38, 0.38].forEach((sx) => {
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.14, 0.48, 4, 0.06), darkTrimMat);
    seatBase.position.set(sx, 0.74, 0.66);
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.52, 0.14, 4, 0.06), darkTrimMat);
    seatBack.position.set(sx, 1.02, 0.46);
    seatBack.rotation.x = -0.15;
    chassis.add(seatBase, seatBack);
  });

  const cabGlass = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.64, 1.08, 5, 0.18), glassMat);
  cabGlass.position.set(0, 1.32, 0.92);
  cabGlass.renderOrder = 2;
  const cabRoof = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.16, 1.08, 4, 0.075), paintMat);
  cabRoof.position.set(0, 1.66, 0.88);
  cabRoof.castShadow = true;
  chassis.add(cabGlass, cabRoof);

  // Curved A-pillars & side mirrors
  [-0.86, 0.86].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.58, 4, 8), paintMat);
    aPillar.position.set(px, 1.32, 1.35);
    aPillar.rotation.x = -0.26;
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.2, 0.1, 3, 0.04), darkTrimMat);
    mirror.position.set(px * 1.2, 1.18, 1.24);
    chassis.add(aPillar, mirror);
  });

  // Curved Rear Medical Box Module
  const medBox = new THREE.Mesh(new RoundedBoxGeometry(2.1, 1.44, 2.86, 5, 0.2), paintMat);
  medBox.position.set(0, 1.34, -0.98);
  medBox.castShadow = true;
  medBox.receiveShadow = true;
  chassis.add(medBox);

  // Emergency Red + Blue Wrap Stripes around cab & medical module
  const sideStripe = new THREE.Mesh(new RoundedBoxGeometry(2.14, 0.2, 2.74, 4, 0.05), redStripeMat);
  sideStripe.position.set(0, 1.02, -0.98);
  const accentBlue = new THREE.Mesh(new RoundedBoxGeometry(2.13, 0.09, 2.74, 3, 0.03), blueBandMat);
  accentBlue.position.set(0, 0.84, -0.98);
  const hoodStripe = new THREE.Mesh(new RoundedBoxGeometry(1.98, 0.11, 1.3, 3, 0.04), redStripeMat);
  hoodStripe.position.set(0, 0.82, 1.64);
  chassis.add(sideStripe, accentBlue, hoodStripe);

  // Curved Red Cross Emblems on Left, Right, Rear, and Roof
  [-1.06, 1.06].forEach((cx) => {
    const cv = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.54, 0.18, 2, 0.025), redStripeMat);
    cv.position.set(cx, 1.5, -1.0);
    const ch = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.18, 0.54, 2, 0.025), redStripeMat);
    ch.position.set(cx, 1.5, -1.0);
    chassis.add(cv, ch);
  });
  const roofCrossA = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.06, 0.72, 2, 0.025), redStripeMat);
  roofCrossA.position.set(0, 2.06, -1.1);
  const roofCrossB = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.06, 0.24, 2, 0.025), redStripeMat);
  roofCrossB.position.set(0, 2.06, -1.1);
  chassis.add(roofCrossA, roofCrossB);

  // Curved rear ambulance doors & tinted medical bay windows
  [-0.48, 0.48].forEach((rx) => {
    const rearWin = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.44, 0.08, 3, 0.03), glassMat);
    rearWin.position.set(rx, 1.56, -2.4);
    chassis.add(rearWin);
  });

  // Curved Roof Lightbars (Front Cab & Rear Module Beacons)
  const barBase = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.07, 0.26, 3, 0.03), darkTrimMat);
  barBase.position.set(0, 2.08, 0.02);
  const beaconL = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.12, 0.24, 4, 0.05), redLightMat);
  beaconL.position.set(-0.42, 2.14, 0.02);
  const beaconC = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.12, 0.24, 4, 0.05), whiteLightMat);
  beaconC.position.set(0, 2.14, 0.02);
  const beaconR = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.12, 0.24, 4, 0.05), redLightMat);
  beaconR.position.set(0.42, 2.14, 0.02);
  const rearFlashL = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.12, 0.1, 3, 0.04), redLightMat);
  rearFlashL.position.set(-0.72, 1.94, -2.38);
  const rearFlashR = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.12, 0.1, 3, 0.04), whiteLightMat);
  rearFlashR.position.set(0.72, 1.94, -2.38);
  chassis.add(barBase, beaconL, beaconC, beaconR, rearFlashL, rearFlashR);

  // Front grille, headlights, taillights
  const grille = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.26, 0.09, 4, 0.04), chromeMat);
  grille.position.set(0, 0.72, 2.35);
  chassis.add(grille);

  [-0.74, 0.74].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.16, 0.09, 4, 0.04), headMat);
    hl.position.set(lx, 0.74, 2.35);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.36, 0.09, 4, 0.04), tailMat);
    tl.position.set(lx * 1.18, 0.88, -2.41);
    chassis.add(hl, tl);
  });

  // Interior Paramedic Driver Silhouette (100% curved)
  const paramedicUniformMat = new THREE.MeshStandardMaterial({ color: 0x0f4c81, roughness: 0.76 });
  const driverSkinMat = new THREE.MeshStandardMaterial({ color: 0xd49a73, roughness: 0.58 });
  const driverCapMat = new THREE.MeshStandardMaterial({ color: 0x0b2545, roughness: 0.72 });
  const driverGroup = new THREE.Group();
  const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 6, 12), paramedicUniformMat);
  driverTorso.scale.set(1.12, 1, 0.72);
  driverTorso.position.set(-0.38, 1.0, 0.68);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), driverSkinMat);
  driverHead.position.set(-0.38, 1.22, 0.72);
  const driverCap = new THREE.Mesh(new THREE.SphereGeometry(0.114, 14, 10), driverCapMat);
  driverCap.scale.set(1.02, 0.46, 1.12);
  driverCap.position.set(-0.38, 1.29, 0.72);
  driverGroup.add(driverTorso, driverHead, driverCap);
  driverGroup.visible = showDriver;
  chassis.add(driverGroup);

  // Heavy-duty rounded wheels
  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-0.98, 0.38, 1.62);
  const flW = makeAlloyWheel(0.38, 0.26, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.98, 0.38, 1.62);
  const frW = makeAlloyWheel(0.38, 0.26, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.38, 0.26, tireMat, rimMat);
  rlW.position.set(-0.98, 0.38, -1.42);

  const rrW = makeAlloyWheel(0.38, 0.26, tireMat, rimMat);
  rrW.position.set(0.98, 0.38, -1.42);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.38, 0.42, 0.66);
  chassis.add(seatAnchor);

  return {
    root,
    chassis,
    flPivot,
    frPivot,
    wheels,
    seatAnchor,
    driverGroup,
    paintMat,
    wheelRadius: 0.38,
    redLightMat,
    whiteLightMat,
  };
}

/**
 * Enterable & Drivable Vice Metro Police Patrol Cruiser (100% curved hull, lightbar,
 * push bumper, officer driver silhouette, steerable wheels, and seatAnchor)
 */
export function createEnterablePoliceCruiserModel(showDriver = true): TrafficCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0x16222f,
    roughness: 0.32,
    metalness: 0.34,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.6,
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fb,
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.5,
    envMapIntensity: 0.6,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.44, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.22, metalness: 0.88 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182b3a,
    roughness: 0.14,
    clearcoat: 0.55,
    envMapIntensity: 0.55,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.28, metalness: 0.85, envMapIntensity: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe5ad, emissiveIntensity: 0.55 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2929, emissive: 0xd91818, emissiveIntensity: 0.55 });
  const redLightMat = new THREE.MeshStandardMaterial({ color: 0xff2b38, emissive: 0xff1f2d, emissiveIntensity: 0.28 });
  const blueLightMat = new THREE.MeshStandardMaterial({ color: 0x2b8bff, emissive: 0x1f7eff, emissiveIntensity: 0.28 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.58, 4.44, 5, 0.18), paintMat);
  body.position.y = 0.56;
  body.castShadow = true;
  body.receiveShadow = true;
  chassis.add(body);

  const doors = new THREE.Mesh(new RoundedBoxGeometry(1.93, 0.48, 1.76, 4, 0.1), whiteMat);
  doors.position.set(0, 0.57, -0.02);
  const badgeStripe = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.1, 1.74, 3, 0.03), stripeMat);
  badgeStripe.position.set(0, 0.62, -0.02);
  [-0.975, 0.975].forEach((bx) => {
    const star = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.16, 0.16, 2, 0.02), goldMat);
    star.position.set(bx, 0.62, 0.24);
    chassis.add(star);
  });
  chassis.add(doors, badgeStripe);

  // Curved interior dash, steering wheel & seats
  const dash = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.22, 0.36, 4, 0.08), darkTrimMat);
  dash.position.set(0, 0.9, 0.46);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 20), darkTrimMat);
  wheel.position.set(-0.36, 0.96, 0.28);
  wheel.rotation.x = -0.35;
  chassis.add(dash, wheel);

  [-0.36, 0.36].forEach((sx) => {
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.46, 0.15, 4, 0.065), darkTrimMat);
    seatBack.position.set(sx, 0.99, -0.35);
    chassis.add(seatBack);
  });

  // Curved glass cabin & roof
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.46, 2.04, 5, 0.17), glassMat);
  cabin.position.set(0, 1.04, -0.14);
  cabin.renderOrder = 2;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.11, 1.98, 4, 0.05), whiteMat);
  roof.position.set(0, 1.3, -0.14);
  roof.castShadow = true;
  chassis.add(cabin, roof);

  [-0.75, 0.75].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.38, 4, 8), paintMat);
    aPillar.position.set(px, 1.05, 0.77);
    aPillar.rotation.x = -0.22;
    const bPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.38, 4, 8), whiteMat);
    bPillar.position.set(px, 1.05, -0.14);
    const cPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.4, 4, 8), paintMat);
    cPillar.position.set(px, 1.05, -1.05);
    cPillar.rotation.x = 0.24;
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.08, 0.1, 3, 0.036), darkTrimMat);
    mirror.position.set(px * 1.32, 0.88, 0.58);
    chassis.add(aPillar, bPillar, cPillar, mirror);
  });

  // Curved Lightbar
  const barBase = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.06, 0.24, 3, 0.026), darkTrimMat);
  barBase.position.set(0, 1.375, -0.05);
  const redBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.095, 0.22, 4, 0.042), redLightMat);
  redBeacon.position.set(-0.34, 1.425, -0.05);
  const centerBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.095, 0.22, 4, 0.042), whiteMat);
  centerBeacon.position.set(0, 1.425, -0.05);
  const blueBeacon = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.095, 0.22, 4, 0.042), blueLightMat);
  blueBeacon.position.set(0.34, 1.425, -0.05);
  chassis.add(barBase, redBeacon, centerBeacon, blueBeacon);

  // Grille, Headlights, Taillights & Push Bumper
  const grille = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.22, 0.07, 4, 0.032), darkTrimMat);
  grille.position.set(0, 0.58, 2.21);
  const grilleTrim = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.26, 0.05, 4, 0.022), chromeMat);
  grilleTrim.position.set(0, 0.58, 2.195);
  chassis.add(grilleTrim, grille);

  [-0.66, 0.66].forEach((lx) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.13, 0.07, 4, 0.032), headMat);
    hl.position.set(lx, 0.6, 2.21);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.13, 0.07, 4, 0.032), tailMat);
    tl.position.set(lx, 0.63, -2.21);
    chassis.add(hl, tl);
  });

  [-0.44, 0.44].forEach((px) => {
    const upright = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 5, 10), darkTrimMat);
    upright.position.set(px, 0.54, 2.29);
    chassis.add(upright);
  });
  const topPushBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.96, 5, 10), darkTrimMat);
  topPushBar.rotation.z = Math.PI / 2;
  topPushBar.position.set(0, 0.66, 2.32);
  const lowPushBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.96, 5, 10), darkTrimMat);
  lowPushBar.rotation.z = Math.PI / 2;
  lowPushBar.position.set(0, 0.42, 2.32);
  chassis.add(topPushBar, lowPushBar);

  // Officer Driver Silhouette
  const officerUniformMat = new THREE.MeshStandardMaterial({ color: 0x162f52, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.58 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f2544, roughness: 0.68 });
  const driverGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.15, 6, 12), officerUniformMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.set(-0.36, 0.96, -0.08);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), skinMat);
  head.position.set(-0.36, 1.16, -0.04);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.114, 14, 10), capMat);
  cap.scale.set(1.02, 0.48, 1.12);
  cap.position.set(-0.36, 1.24, -0.04);
  driverGroup.add(torso, head, cap);
  driverGroup.visible = showDriver;
  chassis.add(driverGroup);

  const wheels: THREE.Mesh[] = [];
  const flPivot = new THREE.Group();
  flPivot.position.set(-0.94, 0.36, 1.38);
  const flW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  flPivot.add(flW);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.94, 0.36, 1.38);
  const frW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  frPivot.add(frW);

  const rlW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  rlW.position.set(-0.94, 0.36, -1.34);

  const rrW = makeAlloyWheel(0.36, 0.24, tireMat, rimMat);
  rrW.position.set(0.94, 0.36, -1.34);

  wheels.push(flW, frW, rlW, rrW);
  root.add(flPivot, frPivot, rlW, rrW);

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.36, 0.4, -0.08);
  chassis.add(seatAnchor);

  return {
    root,
    chassis,
    flPivot,
    frPivot,
    wheels,
    seatAnchor,
    driverGroup,
    paintMat,
    wheelRadius: 0.36,
    redLightMat,
    blueLightMat,
  };
}
