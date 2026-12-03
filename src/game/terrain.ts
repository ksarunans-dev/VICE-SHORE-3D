import * as THREE from 'three';
import { ProceduralTextures } from './textures';

/**
 * Wide Open-World continuous coastal & inland height function:
 *   x <= -29   : Flat Ocean Drive, Sunset Blvd, West Palm Pkwy, Parks & Helipad Plaza (+2.05m)
 *   -29 .. -19 : Gentle sand dunes + 5 smooth beach access ramps at z = -260, -120, 0, +120, +260
 *   -19 .. +4  : Wide sunlit open beach (+0.85m .. +0.18m)
 *   +4  .. +16 : Wet intertidal foreshore (+0.18m .. -0.75m)
 *   x > +16    : Submerged Atlantic seabed
 */
export function groundHeightAt(x: number, z: number): number {
  const gentleUndulation =
    Math.sin(z * 0.045) * 0.14 +
    Math.cos(z * 0.11 + x * 0.08) * 0.06 +
    Math.sin(x * 0.15 - z * 0.03) * 0.04;

  if (x <= -29) {
    return 2.05;
  }
  if (x < -19) {
    const t = THREE.MathUtils.smoothstep(x, -29, -19);
    // Smooth driveable access ramps at 5 cross avenues
    const rampDist = Math.min(
      Math.abs(z),
      Math.abs(z - 120),
      Math.abs(z + 120),
      Math.abs(z - 260),
      Math.abs(z + 260),
    );
    const isRamp = 1 - THREE.MathUtils.smoothstep(rampDist, 5, 11);
    const dune = (Math.sin(z * 0.08) * 0.25 + 0.18) * (1 - isRamp);
    return (
      THREE.MathUtils.lerp(2.05, 0.85, t) +
      dune * (1 - Math.abs(t - 0.5) * 1.4) +
      gentleUndulation * t * (1 - isRamp * 0.7)
    );
  }
  if (x < 4) {
    const t = (x - -19) / 23;
    return THREE.MathUtils.lerp(0.85, 0.18, t) + gentleUndulation * 0.7;
  }
  if (x < 16) {
    const t = (x - 4) / 12;
    return THREE.MathUtils.lerp(0.18, -0.75, t) + gentleUndulation * 0.25;
  }
  const depth = Math.min(8.5, (x - 16) * 0.11);
  return -0.75 - depth;
}

export const BASE_WATER_LEVEL = 0.04;

export function createBeachTerrain(textures: ProceduralTextures): THREE.Mesh {
  const widthX = 460;
  const lengthZ = 940;
  const segX = 210;
  const segZ = 280;

  const geo = new THREE.PlaneGeometry(widthX, lengthZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  // Center X at -110 => spans x in [-340, +120], z in [-470, +470]
  const offsetX = -110;
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cityGround = new THREE.Color('#b8b0a2');
  const plazaTarmac = new THREE.Color('#c2bdb4');
  const parkGrass = new THREE.Color('#6fa159');
  const meadowGrass = new THREE.Color('#7da565');
  const drySand = new THREE.Color('#dec7a0');
  const warmSand = new THREE.Color('#cfb384');
  const dampSand = new THREE.Color('#a68b65');
  const wetSand = new THREE.Color('#7f6a4d');
  const seabedColor = new THREE.Color('#4f7d7b');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + offsetX;
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setXYZ(i, x, y, z);

    if (x < -29) {
      // Sunset Central Park lush lawn (x: -124..-54, z: 14..106)
      const inCentralPark = x > -124 && x < -54 && z > 14 && z < 106;
      // Bayshore Helipad Plaza concrete tarmac (x: -212..-152, z: -222..-152)
      const inHelipadPlaza = x > -212 && x < -152 && z > -222 && z < -152;
      // West Palm Meadows open green parkland west of Sunset Blvd
      const inMeadow = x < -154 && !inHelipadPlaza;

      if (inCentralPark) {
        tmpColor.copy(parkGrass);
      } else if (inHelipadPlaza) {
        tmpColor.copy(plazaTarmac);
      } else if (inMeadow) {
        tmpColor.copy(meadowGrass);
      } else {
        tmpColor.copy(cityGround);
      }
    } else if (x < -12) {
      const t = THREE.MathUtils.smoothstep(x, -29, -22);
      tmpColor.copy(cityGround).lerp(drySand, t);
    } else if (x < 3) {
      const t = THREE.MathUtils.smoothstep(x, -12, 3);
      tmpColor.copy(drySand).lerp(warmSand, t);
    } else if (x < 8.5) {
      const t = THREE.MathUtils.smoothstep(x, 3, 8.5);
      tmpColor.copy(warmSand).lerp(dampSand, t);
    } else if (x < 13) {
      const t = THREE.MathUtils.smoothstep(x, 8.5, 13);
      tmpColor.copy(dampSand).lerp(wetSand, t);
    } else {
      const t = THREE.MathUtils.smoothstep(x, 13, 24);
      tmpColor.copy(wetSand).lerp(seabedColor, t);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.sandAlbedo,
    normalMap: textures.sandNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.sandRoughness,
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldSandPos;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWorldSandPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldSandPos;')
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float wetMask = smoothstep(3.5, 9.2, vWorldSandPos.x);
        roughnessFactor = mix(roughnessFactor, 0.16, wetMask);
        `,
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

export interface OceanWaterHandle {
  mesh: THREE.Mesh;
  update: (elapsed: number) => void;
}

export function createOceanWater(): OceanWaterHandle {
  const geo = new THREE.PlaneGeometry(320, 980, 140, 220);
  geo.rotateX(-Math.PI / 2);

  const centerX = 162;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) + centerX);
  }
  geo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color('#2cd4cb') },
    uDeepColor: { value: new THREE.Color('#095c8c') },
    uFoamColor: { value: new THREE.Color('#f7fcff') },
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1db2be'),
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 0.92,
    clearcoatRoughness: 0.07,
    transparent: true,
    opacity: 0.87,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uShallowColor = uniforms.uShallowColor;
    shader.uniforms.uDeepColor = uniforms.uDeepColor;
    shader.uniforms.uFoamColor = uniforms.uFoamColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;
        `,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float w1 = cos(position.x * 0.48 + uTime * 1.65 + sin(position.z * 0.08) * 1.5);
        float w2 = cos(position.z * 0.25 - uTime * 1.15);
        float shoreAtten = smoothstep(3.0, 14.0, position.x);
        objectNormal = normalize(vec3(-w1 * 0.14 * shoreAtten, 1.0, -w2 * 0.07 * shoreAtten));
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swell = sin(transformed.x * 0.48 + uTime * 1.65 + sin(transformed.z * 0.08) * 1.5) * 0.14;
        float chop = sin(transformed.z * 0.25 - uTime * 1.15) * 0.07;
        float ripple = sin(transformed.x * 1.7 + transformed.z * 1.3 + uTime * 2.6) * 0.025;
        float shoreRamp = smoothstep(2.5, 13.0, transformed.x);
        float shoreWash = sin(uTime * 0.85 + transformed.z * 0.04) * 0.06 * (1.0 - smoothstep(4.0, 11.0, transformed.x));
        transformed.y += (swell + chop + ripple) * shoreRamp + shoreWash;
        vWaveCrest = (swell + chop) * shoreRamp;
        vOceanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uFoamColor;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float depthT = smoothstep(5.5, 36.0, vOceanWorldPos.x);
        vec3 waterTint = mix(uShallowColor, uDeepColor, depthT);

        float washPhase = sin(vOceanWorldPos.z * 0.07 + uTime * 0.9) * 0.9;
        float shoreBand = 1.0 - smoothstep(0.0, 2.2, abs(vOceanWorldPos.x - (7.6 + washPhase)));
        float foamNoise = 0.5 + 0.5 * sin(vOceanWorldPos.z * 2.8 + uTime * 2.4) * cos(vOceanWorldPos.x * 3.1 - uTime * 1.7);
        float crestFoam = smoothstep(0.11, 0.19, vWaveCrest) * 0.55;
        float foam = clamp(shoreBand * (0.55 + 0.45 * foamNoise) + crestFoam, 0.0, 1.0);

        diffuseColor.rgb = mix(waterTint, uFoamColor, foam * 0.88);
        diffuseColor.a = mix(0.28, 0.93, smoothstep(4.2, 11.5, vOceanWorldPos.x));
        diffuseColor.a = max(diffuseColor.a, foam * 0.85);
        `,
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = BASE_WATER_LEVEL;
  mesh.receiveShadow = true;

  return {
    mesh,
    update: (elapsed: number) => {
      uniforms.uTime.value = elapsed;
    },
  };
}

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  setPalette: (zenith: THREE.Color, horizon: THREE.Color, sunDir: THREE.Vector3, sunColor: THREE.Color) => void;
  update: (elapsed: number) => void;
}

export function createSkyDome(): SkyDomeHandle {
  const geo = new THREE.SphereGeometry(720, 32, 20);
  const uniforms = {
    uZenith: { value: new THREE.Color('#2b7de0') },
    uHorizon: { value: new THREE.Color('#d2ecfa') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.65, -0.35).normalize() },
    uSunColor: { value: new THREE.Color('#fff4d6') },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(h, 0.52));

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunAmt, 14.0) * 0.18;
        sky += uSunColor * smoothstep(0.9984, 0.9995, sunAmt) * 0.65;

        if (dir.y > 0.04) {
          vec2 uv = dir.xz / (dir.y + 0.22) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
          float c = noise(uv * 2.1) * 0.6 + noise(uv * 4.5) * 0.4;
          float cloudMask = smoothstep(0.56, 0.82, c) * smoothstep(0.04, 0.24, dir.y);
          vec3 cloudCol = mix(vec3(0.98, 0.99, 1.0), uSunColor, 0.16);
          sky = mix(sky, cloudCol, cloudMask * 0.58);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);

  return {
    mesh,
    setPalette: (zenith, horizon, sunDir, sunColor) => {
      uniforms.uZenith.value.copy(zenith);
      uniforms.uHorizon.value.copy(horizon);
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSunColor.value.copy(sunColor);
    },
    update: (elapsed: number) => {
      uniforms.uTime.value = elapsed;
    },
  };
}
