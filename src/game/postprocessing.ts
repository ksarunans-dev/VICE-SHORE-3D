import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * 4K-calibrated optical lens softness + edge dispersion + ultra-fine subpixel sheen.
 */
const MonitorHandheldShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(3840, 2160) },
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uIntensity;
    varying vec2 vUv;

    void main() {
      vec4 centerCol = texture2D(tDiffuse, vUv);
      if (uIntensity < 0.01) {
        gl_FragColor = centerCol;
        return;
      }

      vec2 offset = vUv - 0.5;
      float dist = length(offset);

      // Subtle optical edge softness while keeping center sharp at 4K
      float blurRadius = mix(0.45, 1.85, smoothstep(0.16, 0.74, dist)) * uIntensity;
      vec2 texel = blurRadius / max(uResolution, vec2(1.0));

      vec3 blurred = centerCol.rgb * 0.44;
      blurred += texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb * 0.14;
      blurred += texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb * 0.14;
      blurred += texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb * 0.14;
      blurred += texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb * 0.14;

      float chroma = 0.0012 * dist * uIntensity;
      float r = texture2D(tDiffuse, vUv + offset * chroma).r;
      float b = texture2D(tDiffuse, vUv - offset * chroma).b;
      vec3 col = vec3(mix(blurred.r, r, 0.4), blurred.g, mix(blurred.b, b, 0.4));

      // Ultra-fine 4K monitor lattice shimmer
      vec2 px = vUv * uResolution;
      float grid = 0.988 + 0.012 * sin(px.y * 3.14159) * cos(px.x * 3.14159);
      col *= mix(1.0, grid, 0.3 * uIntensity);

      float vig = 1.0 - smoothstep(0.48, 0.94, dist) * 0.14 * uIntensity;
      col *= vig;

      gl_FragColor = vec4(col, centerCol.a);
    }
  `,
};

export interface PostProcessingHandle {
  composer: EffectComposer;
  setFxEnabled: (enabled: boolean) => void;
  update: (elapsed: number) => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createPostProcessingPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  pixelRatio: number,
): PostProcessingHandle {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width * pixelRatio, height * pixelRatio),
    0.04,
    0.22,
    2.2,
  );
  composer.addPass(bloomPass);

  const monitorPass = new ShaderPass(MonitorHandheldShader);
  monitorPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
  composer.addPass(monitorPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    setFxEnabled: (enabled: boolean) => {
      monitorPass.uniforms.uIntensity.value = enabled ? 1.0 : 0.0;
    },
    update: (elapsed: number) => {
      monitorPass.uniforms.uTime.value = elapsed;
    },
    resize: (w: number, h: number, pr: number) => {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass.resolution.set(w * pr, h * pr);
      monitorPass.uniforms.uResolution.value.set(w * pr, h * pr);
    },
    dispose: () => {
      composer.dispose();
    },
  };
}
