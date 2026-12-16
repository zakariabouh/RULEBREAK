import * as THREE from 'three';

export interface ProceduralTextures {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  padGlyph: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer
): ProceduralTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Subtle Monument-Valley architectural stone panel albedo + bump
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sctx = stoneCanvas.getContext('2d')!;
  sctx.fillStyle = '#e8ecf2';
  sctx.fillRect(0, 0, 256, 256);

  // Subtle grain
  for (let i = 0; i < 1400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const shade = 222 + ((i * 19) % 24);
    sctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    sctx.fillRect(x, y, 2, 2);
  }
  // Clean geometric bevel border
  sctx.strokeStyle = 'rgba(130, 145, 168, 0.35)';
  sctx.lineWidth = 4;
  sctx.strokeRect(4, 4, 248, 248);
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  sctx.lineWidth = 2;
  sctx.strokeRect(8, 8, 240, 240);

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.anisotropy = maxAniso;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  bctx.strokeStyle = '#555555';
  bctx.lineWidth = 4;
  bctx.strokeRect(4, 4, 248, 248);

  const stoneBump = new THREE.CanvasTexture(bumpCanvas);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.anisotropy = maxAniso;

  // 2. Pad glyph texture (concentric diamond + chevrons)
  const padCanvas = document.createElement('canvas');
  padCanvas.width = 256;
  padCanvas.height = 256;
  const pctx = padCanvas.getContext('2d')!;
  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, 256, 256);
  pctx.strokeStyle = '#404040';
  pctx.lineWidth = 8;
  pctx.strokeRect(20, 20, 216, 216);
  pctx.beginPath();
  pctx.moveTo(128, 44);
  pctx.lineTo(212, 128);
  pctx.lineTo(128, 212);
  pctx.lineTo(44, 128);
  pctx.closePath();
  pctx.stroke();
  pctx.beginPath();
  pctx.arc(128, 128, 26, 0, Math.PI * 2);
  pctx.fillStyle = '#202020';
  pctx.fill();

  const padGlyph = new THREE.CanvasTexture(padCanvas);
  padGlyph.colorSpace = THREE.SRGBColorSpace;
  padGlyph.anisotropy = maxAniso;

  // 3. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const grad = shctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(4, 7, 15, 0.72)');
  grad.addColorStop(0.55, 'rgba(4, 7, 15, 0.28)');
  grad.addColorStop(1, 'rgba(4, 7, 15, 0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);

  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneAlbedo,
    stoneBump,
    padGlyph,
    contactShadow,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      padGlyph.dispose();
      contactShadow.dispose();
    },
  };
}
