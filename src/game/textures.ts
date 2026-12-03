import * as THREE from 'three';

export interface ProceduralTextures {
  sandAlbedo: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  sandRoughness: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  shirtFabric: THREE.CanvasTexture;
  furCoat: THREE.CanvasTexture;
  umbrellaStripes: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // 1. High-Res 1024px Sunlit Sand Albedo + Micro Shell Flecks (4K crisp)
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 1024;
  sandCanvas.height = 1024;
  const sCtx = sandCanvas.getContext('2d')!;
  const sImg = sCtx.createImageData(1024, 1024);
  const sd = sImg.data;
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const idx = (y * 1024 + x) * 4;
      const ripple =
        Math.sin((x * 0.05 + Math.sin(y * 0.022) * 2.2) * Math.PI * 0.25) * 6 +
        Math.sin((y * 0.035 + x * 0.018) * 0.8) * 3;
      const grain = (Math.random() - 0.5) * 20;
      const speck = Math.random() > 0.992 ? 26 : Math.random() < 0.008 ? -28 : 0;
      const delta = ripple + grain + speck;
      sd[idx] = Math.min(255, Math.max(0, 212 + delta));
      sd[idx + 1] = Math.min(255, Math.max(0, 189 + delta * 0.92));
      sd[idx + 2] = Math.min(255, Math.max(0, 150 + delta * 0.82));
      sd[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  const sandAlbedo = configureTexture(new THREE.CanvasTexture(sandCanvas), true, aniso, 56, 112);

  // 2. High-Res Sand Normal Map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = 512;
  normalCanvas.height = 512;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(512, 512);
  const nd = nImg.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const dx = Math.cos(x * 0.09 + Math.sin(y * 0.04) * 2.2) * 0.28 + (Math.random() - 0.5) * 0.22;
      const dy = Math.sin(y * 0.07) * 0.12 + (Math.random() - 0.5) * 0.22;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      nd[idx] = Math.floor(((dx / len) * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.floor(((dy / len) * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.floor(((1 / len) * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  const sandNormal = configureTexture(new THREE.CanvasTexture(normalCanvas), false, aniso, 56, 112);

  // 3. Sand Roughness Map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(256, 256);
  const rd = rImg.data;
  for (let i = 0; i < 256 * 256; i++) {
    const idx = i * 4;
    const v = 200 + Math.floor(Math.random() * 48);
    rd[idx] = v;
    rd[idx + 1] = v;
    rd[idx + 2] = v;
    rd[idx + 3] = 255;
  }
  rCtx.putImageData(rImg, 0, 0);
  const sandRoughness = configureTexture(new THREE.CanvasTexture(roughCanvas), false, aniso, 56, 112);

  // 4. Crisp 4K Sunlit Ocean Drive Asphalt Road Texture
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rdCtx = roadCanvas.getContext('2d')!;
  rdCtx.fillStyle = '#3c4047';
  rdCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 48 + Math.floor(Math.random() * 34);
    rdCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rdCtx.fillRect(x, y, 2, 2);
  }
  // White shoulder edge lines
  rdCtx.fillStyle = '#eceef0';
  rdCtx.fillRect(16, 0, 8, 512);
  rdCtx.fillRect(488, 0, 8, 512);
  // Double yellow center line
  rdCtx.fillStyle = '#f2c138';
  rdCtx.fillRect(247, 0, 6, 512);
  rdCtx.fillRect(259, 0, 6, 512);
  // Dashed lane dividers
  rdCtx.fillStyle = 'rgba(240,242,245,0.85)';
  for (let y = 16; y < 512; y += 64) {
    rdCtx.fillRect(132, y, 5, 28);
    rdCtx.fillRect(375, y, 5, 28);
  }
  const asphaltRoad = configureTexture(new THREE.CanvasTexture(roadCanvas), true, aniso, 1, 24);

  // 5. Tropical Vice Camp Shirt Fabric
  const shirtCanvas = document.createElement('canvas');
  shirtCanvas.width = 512;
  shirtCanvas.height = 512;
  const shCtx = shirtCanvas.getContext('2d')!;
  shCtx.fillStyle = '#f2eadb';
  shCtx.fillRect(0, 0, 512, 512);
  shCtx.strokeStyle = 'rgba(180, 165, 140, 0.18)';
  shCtx.lineWidth = 1;
  for (let i = 0; i < 512; i += 6) {
    shCtx.beginPath();
    shCtx.moveTo(i, 0);
    shCtx.lineTo(i, 512);
    shCtx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    const cx = (i * 89) % 512;
    const cy = (i * 137) % 512;
    shCtx.save();
    shCtx.translate(cx, cy);
    shCtx.rotate((i * 0.7) % Math.PI);
    shCtx.fillStyle = i % 3 === 0 ? '#e36b5b' : '#2a8f88';
    shCtx.beginPath();
    shCtx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2);
    shCtx.fill();
    shCtx.beginPath();
    shCtx.ellipse(12, 10, 18, 6, 0.6, 0, Math.PI * 2);
    shCtx.fill();
    shCtx.restore();
  }
  const shirtFabric = configureTexture(new THREE.CanvasTexture(shirtCanvas), true, aniso, 2, 2);

  // 6. Golden Retriever Fur Coat Texture
  const furCanvas = document.createElement('canvas');
  furCanvas.width = 512;
  furCanvas.height = 512;
  const fCtx = furCanvas.getContext('2d')!;
  fCtx.fillStyle = '#d69d52';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 5 + Math.random() * 10;
    const tone = Math.random();
    fCtx.strokeStyle =
      tone > 0.65
        ? 'rgba(240, 200, 130, 0.55)'
        : tone > 0.3
          ? 'rgba(195, 132, 58, 0.45)'
          : 'rgba(150, 96, 36, 0.35)';
    fCtx.lineWidth = 1.5;
    fCtx.beginPath();
    fCtx.moveTo(x, y);
    fCtx.lineTo(x + (Math.random() - 0.5) * 2.5, y + len);
    fCtx.stroke();
  }
  const furCoat = configureTexture(new THREE.CanvasTexture(furCanvas), true, aniso, 2, 2);

  // 7. Striped Beach Umbrella Texture
  const umbCanvas = document.createElement('canvas');
  umbCanvas.width = 512;
  umbCanvas.height = 512;
  const uCtx = umbCanvas.getContext('2d')!;
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    uCtx.fillStyle = i % 2 === 0 ? '#1896a3' : '#f7f3e8';
    uCtx.fillRect((i * 512) / stripes, 0, 512 / stripes + 1, 512);
  }
  const umbrellaStripes = configureTexture(new THREE.CanvasTexture(umbCanvas), true, aniso, 1, 1);

  // 8. Sun-bleached Coastal Boardwalk Wood Planks
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#c5b093';
  wCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 12; p++) {
    const py = p * 42.6;
    wCtx.fillStyle = p % 2 === 0 ? '#cbb79b' : '#bda687';
    wCtx.fillRect(0, py + 1, 512, 40);
    wCtx.fillStyle = 'rgba(85, 65, 45, 0.35)';
    wCtx.fillRect(0, py, 512, 2);
    for (let g = 0; g < 22; g++) {
      wCtx.strokeStyle = 'rgba(110, 88, 62, 0.16)';
      wCtx.beginPath();
      wCtx.moveTo(0, py + 4 + Math.random() * 34);
      wCtx.lineTo(512, py + 4 + Math.random() * 34);
      wCtx.stroke();
    }
  }
  const woodPlanks = configureTexture(new THREE.CanvasTexture(woodCanvas), true, aniso, 2, 2);

  // 9. Soft Radial Contact Shadow Alpha
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 128;
  csCanvas.height = 128;
  const csCtx = csCanvas.getContext('2d')!;
  const grad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(20, 18, 15, 0.62)');
  grad.addColorStop(0.55, 'rgba(20, 18, 15, 0.25)');
  grad.addColorStop(1, 'rgba(20, 18, 15, 0.0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    sandAlbedo,
    sandNormal,
    sandRoughness,
    asphaltRoad,
    shirtFabric,
    furCoat,
    umbrellaStripes,
    woodPlanks,
    contactShadow,
    dispose: () => {
      sandAlbedo.dispose();
      sandNormal.dispose();
      sandRoughness.dispose();
      asphaltRoad.dispose();
      shirtFabric.dispose();
      furCoat.dispose();
      umbrellaStripes.dispose();
      woodPlanks.dispose();
      contactShadow.dispose();
    },
  };
}
