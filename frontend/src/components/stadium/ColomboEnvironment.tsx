'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { LightingTheme } from '@/types';

interface ColomboEnvironmentProps {
  lighting: LightingTheme;
}

/**
 * Radial circular alpha feather mask so the 1:1 drone ground orthophoto blends seamlessly
 * at its outer perimeter into the 360° photographic Colombo skyline dome (zero square edges!).
 */
function createRadialGroundAlphaMask(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 512, 512);

  const grad = ctx.createRadialGradient(256, 256, 175, 256, 256, 252);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.68, '#ffffff');
  grad.addColorStop(0.88, '#999999');
  grad.addColorStop(1, '#000000');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 256, 252, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a true 360° unstretched (1:1 aspect ratio) photographic horizon panorama from the
 * 16:9 Colombo aerial photograph:
 * - Crops the duplicate near-field rooftops from the lower ~42% so the distant Colombo city
 *   horizon sits right at ground level (Y ≈ 0) where the drone orthophoto feathers out.
 * - Places the full untouched 16:9 Colombo CBD + Lotus Tower + Sunset/Night sky across the
 *   ~106° Northwest hero arc behind Grand Stand (covering the entire 16:9 aerial viewport at
 *   exact 1:1 unstretched proportions — zero fat/stretched buildings!).
 * - Extends the outer low-rise Colombo suburban flanks smoothly around the remaining 254°
 *   with wide cross-fades so orbiting 360° has continuous photographic horizon and zero duplicate
 *   Lotus Towers or seams.
 */
function createSeamlessHorizonPanorama(
  sourceTex: THREE.Texture,
  isNight: boolean
): THREE.Texture {
  const img = sourceTex.image as HTMLImageElement | undefined;
  if (!img || !img.width || !img.height) return sourceTex;

  const w = img.width;
  const h = img.height;
  // Keep sky + Lotus Tower + CBD skyline + distant horizon base; trim duplicate foreground roofs
  const srcH = Math.floor(h * (isNight ? 0.60 : 0.56));
  // 3.4x width matches 2*PI*300 / 165 cylinder circumference-to-height ratio (zero horizontal stretch!)
  const totalW = Math.round(w * 3.4);

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = srcH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceTex;

  // Helper to draw a horizontal slice of `img` (optionally mirrored) at target X
  const drawStrip = (
    sx: number,
    sw: number,
    dx: number,
    dw: number,
    mirror: boolean,
    alpha = 1
  ) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (mirror) {
      ctx.translate(dx + dw, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, 0, sw, srcH, 0, 0, dw, srcH);
    } else {
      ctx.drawImage(img, sx, 0, sw, srcH, dx, 0, dw, srcH);
    }
    ctx.restore();
  };

  // 1. Fill background around 360° using wide low-rise Colombo suburban flank strips (no skyscrapers/Lotus Tower)
  const leftFlankW = Math.floor(w * 0.16);
  const rightFlankX = Math.floor(w * 0.83);
  const rightFlankW = w - rightFlankX;

  const heroX = Math.floor((totalW - w) / 2);

  // Tile outward from hero left edge (heroX down to 0) using alternating mirrored left flank
  let cursorL = heroX;
  let mirrorL = true;
  while (cursorL > -leftFlankW) {
    const drawX = cursorL - leftFlankW;
    drawStrip(0, leftFlankW, drawX, leftFlankW + 2, mirrorL, 1);
    cursorL -= leftFlankW;
    mirrorL = !mirrorL;
  }

  // Tile outward from hero right edge (heroX + w up to totalW) using alternating mirrored right flank
  let cursorR = heroX + w;
  let mirrorR = true;
  while (cursorR < totalW + rightFlankW) {
    drawStrip(rightFlankX, rightFlankW, cursorR - 1, rightFlankW + 2, mirrorR, 1);
    cursorR += rightFlankW;
    mirrorR = !mirrorR;
  }

  // 2. Draw the 100% untouched hero Colombo CBD + Lotus Tower + Sunset/Night photograph in the center
  ctx.drawImage(img, 0, 0, w, srcH, heroX, 0, w, srcH);

  // 3. Cross-fade the wrap-around seam at x = 0 / totalW so 360° rotation has zero seam
  const seamW = Math.min(120, Math.floor(leftFlankW * 0.6));
  for (let x = 0; x < seamW; x++) {
    const t = 1 - x / seamW;
    drawStrip(rightFlankX, 1, x, 1, false, t * 0.5);
  }

  // 4. Smooth top-edge blend into zenith sky cap
  const topGrad = ctx.createLinearGradient(0, 0, 0, srcH * 0.18);
  topGrad.addColorStop(0, isNight ? 'rgba(5, 8, 16, 1)' : 'rgba(214, 154, 102, 1)');
  topGrad.addColorStop(1, isNight ? 'rgba(5, 8, 16, 0)' : 'rgba(214, 154, 102, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, totalW, srcH * 0.18);

  // 5. Subtle bottom ground-horizon haze blend where orthophoto edge (Y=0) meets cylinder base
  const botGrad = ctx.createLinearGradient(0, srcH * 0.86, 0, srcH);
  botGrad.addColorStop(0, isNight ? 'rgba(7, 10, 18, 0)' : 'rgba(46, 44, 36, 0)');
  botGrad.addColorStop(1, isNight ? 'rgba(7, 10, 18, 0.85)' : 'rgba(46, 44, 36, 0.72)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, srcH * 0.86, totalW, srcH * 0.14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  // Flip U horizontally because viewing CylinderGeometry from inside (BackSide) reverses +X/-X
  tex.repeat.set(-1, 1);
  tex.offset.set(1, 0);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

export function ColomboEnvironment({ lighting }: ColomboEnvironmentProps) {
  const isNight = lighting === 'night';

  const [dayGroundTex, nightGroundTex, sunsetRawTex, nightRawTex] = useTexture([
    '/images/khettarama-day-ground.jpg',
    '/images/khettarama-night-ground.jpg',
    '/images/colombo-sunset-horizon.jpg',
    '/images/colombo-night-horizon.jpg',
  ]);

  const alphaMask = useMemo(() => createRadialGroundAlphaMask(), []);

  const { sunsetHorizon, nightHorizon } = useMemo(() => {
    [dayGroundTex, nightGroundTex].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
    });
    return {
      sunsetHorizon: createSeamlessHorizonPanorama(sunsetRawTex, false),
      nightHorizon: createSeamlessHorizonPanorama(nightRawTex, true),
    };
  }, [dayGroundTex, nightGroundTex, sunsetRawTex, nightRawTex]);

  const activeGroundTex = isNight ? nightGroundTex : dayGroundTex;
  const activeHorizonTex = isNight ? nightHorizon : sunsetHorizon;

  return (
    <group>
      {/* Base under-skirt matching outer terrain tone so feathered edge blends invisibly */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.24, 0]}>
        <circleGeometry args={[312, 72]} />
        <meshBasicMaterial color={isNight ? '#070a12' : '#2e2c24'} fog={false} />
      </mesh>

      {/* ===================== REAL PHOTOGRAPHIC KHETTARAMA DRONE ORTHOPHOTO GROUND ===================== */}
      {/* Calibrated 586x586 at [1.8, -0.12, -9.4] so our 3D R. Premadasa Stadium locks pixel-for-pixel
          inside the stadium perimeter ring road, with the real canal, white Stupa, practice turf,
          Khettarama Flats, blue warehouses, and Colombo streets surrounding it! */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[1.8, -0.12, -9.4]}
        receiveShadow
      >
        <planeGeometry args={[586, 586]} />
        <meshStandardMaterial
          map={activeGroundTex}
          alphaMap={alphaMask}
          transparent
          color={isNight ? '#e2e8f0' : '#ffffff'}
          emissiveMap={isNight ? activeGroundTex : undefined}
          emissive={isNight ? '#ffffff' : '#000000'}
          emissiveIntensity={isNight ? 0.68 : 0}
          roughness={0.95}
          metalness={0.0}
        />
      </mesh>

      {/* ===================== 360° PHOTOGRAPHIC COLOMBO SKYLINE & LOTUS TOWER HORIZON ===================== */}
      {/* Base Y = -5..+160 (center Y = 77.5, radius 300) aligns the distant Colombo CBD skyline & Lotus Tower
          right at the true ground horizon behind Grand Stand & Khettarama Flats in both Sky & Seat views! */}
      <mesh position={[0, 77.5, 0]} rotation={[0, 0.14, 0]}>
        <cylinderGeometry args={[300, 300, 165, 96, 1, true]} />
        <meshBasicMaterial
          map={activeHorizonTex}
          side={THREE.BackSide}
          fog={false}
          toneMapped={false}
        />
      </mesh>

      {/* Upper Sky Dome Cap matching top of photographic panorama */}
      <mesh position={[0, 159.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[304, 64]} />
        <meshBasicMaterial
          color={isNight ? '#050810' : '#d69a66'}
          side={THREE.DoubleSide}
          fog={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
