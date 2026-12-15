'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ovalPoint } from './stadiumMath';
import { LightingTheme } from '@/types';
import { createPavilionFacadeMaps } from './pbrTextures';

const DEG = Math.PI / 180;

interface ColomboEnvironmentProps {
  lighting: LightingTheme;
}

function prng(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates an authentic Khettarama ground base texture with real street arteries,
 * stadium perimeter ring road, canal bed tint, and smooth radial fade into atmospheric horizon.
 */
function createKhettaramaGroundTexture(isNight: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  ctx.clearRect(0, 0, 1024, 1024);

  // Urban Khettarama terrain base fading softly toward horizon
  const baseGrad = ctx.createRadialGradient(cx, cy, 120, cx, cy, 508);
  if (isNight) {
    baseGrad.addColorStop(0, '#131924');
    baseGrad.addColorStop(0.55, '#0f1520');
    baseGrad.addColorStop(0.84, '#090d16');
    baseGrad.addColorStop(1, 'rgba(6, 9, 17, 0)');
  } else {
    baseGrad.addColorStop(0, '#6c706a');
    baseGrad.addColorStop(0.45, '#596352');
    baseGrad.addColorStop(0.82, '#4d5748');
    baseGrad.addColorStop(1, 'rgba(182, 162, 138, 0)');
  }
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 508, 0, Math.PI * 2);
  ctx.fill();

  // Main arterial Khettarama / Maligawatta asphalt roads matching Image 2 & Image 3
  ctx.strokeStyle = isNight ? '#1b202b' : '#3a4047';
  ctx.lineWidth = 16;
  ctx.beginPath();
  // South foreground road (Khettarama Road running SW -> NE)
  ctx.moveTo(110, 740);
  ctx.lineTo(480, 680);
  ctx.lineTo(890, 660);
  // Central South approach avenue (visible straight down in Image 3 night photo!)
  ctx.moveTo(520, 680);
  ctx.lineTo(525, 980);
  // West approach road
  ctx.moveTo(310, 520);
  ctx.lineTo(80, 440);
  ctx.stroke();

  // Warm golden street-lamp glow along Khettarama roads at night (signature look of Image 3!)
  if (isNight) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Stadium immediate concrete plaza & perimeter ring road
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.08, 0.96);
  ctx.beginPath();
  ctx.arc(0, 0, 172, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#1c2432' : '#96948c';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 188, 0, Math.PI * 2);
  ctx.lineWidth = 22;
  ctx.strokeStyle = isNight ? '#161c26' : '#3a4046';
  ctx.stroke();

  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 188, 0, Math.PI * 2);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = isNight ? 'rgba(248, 250, 252, 0.3)' : 'rgba(248, 250, 252, 0.65)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Generates an architectural Sri Lankan multi-story residential balcony facade texture
 * for the iconic 14-story white Khettarama apartment block directly behind Block B (Images 1, 2, 3!).
 */
function createKhettaramaFlatsTexture(isNight: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#475569' : '#e5e7eb';
  ctx.fillRect(0, 0, 512, 512);

  const floors = 14;
  const units = 12;
  const fh = 512 / floors;
  const uw = 512 / units;

  for (let f = 0; f < floors; f++) {
    const fy = f * fh;
    // White horizontal balcony slab band
    ctx.fillStyle = isNight ? '#64748b' : '#f1f5f9';
    ctx.fillRect(0, fy, 512, 6);

    for (let u = 0; u < units; u++) {
      const ux = u * uw;
      const lit = isNight && prng(f * 31 + u * 17) > 0.42;
      ctx.fillStyle = lit ? '#fde68a' : isNight ? '#1e293b' : '#4b5563';
      ctx.fillRect(ux + 5, fy + 8, uw - 10, fh - 14);

      // Vertical white partition pier
      ctx.fillStyle = isNight ? '#475569' : '#d1d5db';
      ctx.fillRect(ux, fy, 4, fh);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const STADIUM_GATES = [
  { label: 'Gate 1', angle: 326 * DEG },
  { label: 'Gate 2', angle: 272 * DEG },
  { label: 'Gate 3', angle: 222 * DEG },
  { label: 'Gate 4', angle: 174 * DEG },
  { label: 'Gate 5', angle: 118 * DEG },
  { label: 'Gate 6', angle: 64 * DEG },
  { label: 'Gate 7', angle: 38 * DEG },
  { label: 'Gate 8', angle: 12 * DEG },
];

export function ColomboEnvironment({ lighting }: ColomboEnvironmentProps) {
  const isNight = lighting === 'night';

  const groundTex = useMemo(() => createKhettaramaGroundTexture(isNight), [isNight]);
  const flatsTex = useMemo(() => createKhettaramaFlatsTexture(isNight), [isNight]);
  const windowMaps = useMemo(() => createPavilionFacadeMaps(), []);

  const canalMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const housesRef = useRef<THREE.InstancedMesh>(null);
  const houseRoofsRef = useRef<THREE.InstancedMesh>(null);
  const houseLightsRef = useRef<THREE.InstancedMesh>(null);
  const streetLightsRef = useRef<THREE.InstancedMesh>(null);
  const treesTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treesCanopyRef = useRef<THREE.InstancedMesh>(null);
  const skylineRef = useRef<THREE.InstancedMesh>(null);
  const skylineWindowsRef = useRef<THREE.InstancedMesh>(null);

  // Subtle realistic water shimmer on the Khettarama Canal
  useFrame(({ clock }) => {
    if (canalMatRef.current) {
      const t = clock.getElapsedTime();
      canalMatRef.current.roughness = 0.14 + Math.sin(t * 1.4) * 0.03;
    }
  });

  // 1. Authentic Winding Khettarama / St. Sebastian Canal Ribbon (East -> curving behind Grand Stand -> NW toward CBD, matching Images 2 & 3!)
  const canalGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(145, 0.02, 108),
      new THREE.Vector3(114, 0.02, 62),
      new THREE.Vector3(96, 0.02, 12),
      new THREE.Vector3(82, 0.02, -38),
      new THREE.Vector3(44, 0.02, -78),
      new THREE.Vector3(-4, 0.02, -104),
      new THREE.Vector3(-34, 0.02, -148),
      new THREE.Vector3(-46, 0.02, -205),
    ]);
    const segs = 64;
    const halfW = 5.4;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const perp = new THREE.Vector3(-tan.z, 0, tan.x);

      const left = pt.clone().addScaledVector(perp, halfW);
      const right = pt.clone().addScaledVector(perp, -halfW);
      positions.push(left.x, 0.02, left.z, right.x, 0.02, right.z);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = (i + 1) * 2;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 2. Dense Authentic Khettarama / Maligawatta Low-Rise Urban Neighborhood (radius 76..180m)
  const neighborhoodData = useMemo(() => {
    const items: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rot: number;
      wallCol: string;
      roofCol: string;
      lit: boolean;
    }> = [];

    const wallPalette = ['#d6d3cb', '#cbd5e1', '#e7d5c3', '#c8d4d8', '#d9c5b2', '#d4d4d8'];
    const roofPalette = ['#8b4c39', '#64748b', '#7c533e', '#475569', '#5b6770', '#965a44'];

    for (let i = 0; i < 340; i++) {
      const angle = prng(i + 11) * Math.PI * 2;
      const dist = 78 + prng(i + 511) * 112;
      const x = Math.cos(angle) * dist * 1.1;
      const z = Math.sin(angle) * dist * 1.0;

      // Clear exact zones for authentic landmarks so nothing overlaps!
      if (Math.hypot(x + 28, z + 96) < 28) continue; // 14-story Khettarama Flats plot
      if (Math.hypot(x + 68, z + 52) < 24) continue; // Floodlit West Practice Ground
      if (Math.hypot(x - 95, z - 28) < 20) continue; // White Buddhist Stupa / Temple garden
      if (x > 55 && x < 125 && z > -75 && z < -20) continue; // Blue-roofed warehouse zone
      // Leave canal corridor clear
      if (x > 66 && x < 118 && z > -55 && z < 75 && Math.abs((x - 88) + z * 0.28) < 12) continue;
      if (Math.abs(x - 4) < 14 && z > 72 && z < 165) continue; // South approach avenue

      const w = 4.2 + prng(i + 1001) * 7.8;
      const d = 4.2 + prng(i + 1501) * 7.8;
      const h = 3.2 + prng(i + 2001) * 7.2;
      const rot = Math.round(prng(i + 2501) * 4) * (Math.PI / 4) + (prng(i + 2701) - 0.5) * 0.2;
      const wallCol = wallPalette[i % wallPalette.length];
      const roofCol = roofPalette[(i * 3) % roofPalette.length];

      items.push({ x, z, w, h, d, rot, wallCol, roofCol, lit: prng(i + 3001) > 0.35 });
    }
    return items;
  }, []);

  // 3. Streetlights along Khettarama Roads (warm amber glow points matching Image 3!)
  const streetLampPositions = useMemo(() => {
    const pts: Array<[number, number]> = [];
    // Perimeter ring road lamps
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const p = ovalPoint(74, a, 0);
      pts.push([p.x, p.z]);
    }
    // South & SW arterial road lamps
    for (let i = 0; i < 12; i++) {
      pts.push([4 + (i % 2 === 0 ? -7 : 7), 82 + i * 9]);
      pts.push([-65 - i * 8, 72 + i * 3]);
      pts.push([55 + i * 9, 64 + i * 1.5]);
    }
    return pts;
  }, []);

  // 4. Lush Tropical Colombo Foliage around Canal Banks, White Stupa Grove, and Gates
  const treeList = useMemo(() => {
    const list: Array<{ x: number; z: number; s: number }> = [];
    // Dense green grove around the White Buddhist Stupa (East side, matching Image 2!)
    for (let i = 0; i < 34; i++) {
      const a = prng(i + 6000) * Math.PI * 2;
      const r = 10 + prng(i + 6100) * 20;
      list.push({ x: 94 + Math.cos(a) * r, z: 26 + Math.sin(a) * r, s: 2.2 + prng(i + 6200) * 2.2 });
    }
    // Canal bank & immediate perimeter tropical trees
    for (let i = 0; i < 95; i++) {
      const a = prng(i + 7000) * Math.PI * 2;
      const dist = 70 + prng(i + 7200) * 85;
      const x = Math.cos(a) * dist * 1.08;
      const z = Math.sin(a) * dist * 0.98;
      if (Math.hypot(x + 68, z + 52) < 18) continue;
      if (Math.hypot(x + 28, z + 96) < 20) continue;
      list.push({ x, z, s: 1.8 + prng(i + 7400) * 2.3 });
    }
    return list;
  }, []);

  // 5. Authentic Distant Colombo CBD Skyline Towers along the North-West Ocean Horizon (Images 1, 2, 3!)
  const cbdSkyline = useMemo(() => {
    const towers: Array<{ x: number; z: number; w: number; h: number; d: number }> = [];
    // Arc of realistic Colombo skyline high-rises across the NW/N horizon (-155°..-45°)
    for (let i = 0; i < 38; i++) {
      const frac = i / 37;
      const a = THREE.MathUtils.lerp(205 * DEG, 335 * DEG, frac);
      const dist = 235 + prng(i + 8000) * 35;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      // Leave clear framing space for Lotus Tower at ~255 deg
      if (Math.abs(a - 255 * DEG) < 4 * DEG) continue;
      const isCluster = Math.abs(a - 275 * DEG) < 26 * DEG || Math.abs(a - 232 * DEG) < 16 * DEG;
      const h = (isCluster ? 28 : 14) + prng(i + 8200) * (isCluster ? 44 : 20);
      const w = 6 + prng(i + 8400) * 9;
      const d = 6 + prng(i + 8600) * 9;
      towers.push({ x, z, w, h, d });
    }
    return towers;
  }, []);

  // Populate InstancedMeshes cleanly once
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    if (housesRef.current && houseRoofsRef.current && houseLightsRef.current) {
      neighborhoodData.forEach((b, i) => {
        dummy.position.set(b.x, b.h / 2, b.z);
        dummy.rotation.set(0, b.rot, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        housesRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(isNight ? '#1b2230' : b.wallCol);
        housesRef.current!.setColorAt(i, col);

        // Low pitched / flat rooftop cap
        dummy.position.set(b.x, b.h + 0.35, b.z);
        dummy.scale.set(b.w * 1.04, 0.7, b.d * 1.04);
        dummy.updateMatrix();
        houseRoofsRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(isNight ? '#131924' : b.roofCol);
        houseRoofsRef.current!.setColorAt(i, col);

        // Night window light band
        if (isNight && b.lit) {
          dummy.position.set(b.x, b.h * 0.65, b.z);
          dummy.scale.set(b.w * 1.02, Math.max(0.65, b.h * 0.16), b.d * 1.02);
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        houseLightsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      housesRef.current.instanceMatrix.needsUpdate = true;
      if (housesRef.current.instanceColor) housesRef.current.instanceColor.needsUpdate = true;
      houseRoofsRef.current.instanceMatrix.needsUpdate = true;
      if (houseRoofsRef.current.instanceColor) houseRoofsRef.current.instanceColor.needsUpdate = true;
      houseLightsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (streetLightsRef.current) {
      streetLampPositions.forEach(([x, z], i) => {
        dummy.position.set(x, 3.2, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(isNight ? 1 : 0, isNight ? 1 : 0, isNight ? 1 : 0);
        dummy.updateMatrix();
        streetLightsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      streetLightsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (treesTrunkRef.current && treesCanopyRef.current) {
      treeList.forEach((t, i) => {
        dummy.position.set(t.x, t.s * 0.55, t.z);
        dummy.rotation.set(0, i * 0.6, 0);
        dummy.scale.set(t.s * 0.16, t.s * 1.1, t.s * 0.16);
        dummy.updateMatrix();
        treesTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, t.s * 1.35, t.z);
        dummy.scale.set(t.s * 1.05, t.s * 0.72, t.s * 1.05);
        dummy.updateMatrix();
        treesCanopyRef.current!.setMatrixAt(i, dummy.matrix);
      });
      treesTrunkRef.current.instanceMatrix.needsUpdate = true;
      treesCanopyRef.current.instanceMatrix.needsUpdate = true;
    }

    if (skylineRef.current && skylineWindowsRef.current) {
      cbdSkyline.forEach((t, i) => {
        dummy.position.set(t.x, t.h / 2, t.z);
        dummy.rotation.set(0, Math.atan2(-t.x, -t.z), 0);
        dummy.scale.set(t.w, t.h, t.d);
        dummy.updateMatrix();
        skylineRef.current!.setMatrixAt(i, dummy.matrix);

        if (isNight) {
          dummy.position.set(t.x, t.h * 0.6, t.z);
          dummy.scale.set(t.w * 1.02, t.h * 0.45, t.d * 1.02);
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        skylineWindowsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      skylineRef.current.instanceMatrix.needsUpdate = true;
      skylineWindowsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [neighborhoodData, streetLampPositions, treeList, cbdSkyline, isNight]);

  // Landmark coordinates matched directly to Images 1, 2, and 3!
  // 14-Story White Khettarama Flats directly behind Block B / Grand Stand
  const flatsPos = new THREE.Vector3(-26, 0, -96);
  const flatsRotY = Math.atan2(-flatsPos.x, -flatsPos.z);

  // Iconic Colombo Lotus Tower (Nelum Kuluna) on the NW Colombo CBD horizon (Image 2!)
  const lotusPos = new THREE.Vector3(-64, 0, -245);

  return (
    <group>
      {/* ===================== KHETTARAMA URBAN TERRAIN & ARTERIAL ROADS (Smooth Atmospheric Fade) ===================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <planeGeometry args={[460, 460]} />
        <meshStandardMaterial
          map={groundTex}
          transparent
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* Distant Indian Ocean Shimmer beyond Colombo CBD Skyline (Images 1 & 2!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, -320]}>
        <planeGeometry args={[860, 180]} />
        <meshStandardMaterial
          color={isNight ? '#0a1426' : '#a8b7c4'}
          roughness={0.22}
          metalness={0.58}
        />
      </mesh>

      {/* ===================== WINDING REFLECTIVE KHETTARAMA / ST. SEBASTIAN CANAL (Images 2 & 3!) ===================== */}
      <mesh geometry={canalGeo}>
        <meshStandardMaterial
          ref={canalMatRef}
          color={isNight ? '#152b44' : '#c29c74'}
          emissive={isNight ? '#1e3a5f' : '#e0a96d'}
          emissiveIntensity={isNight ? 0.28 : 0.22}
          roughness={0.14}
          metalness={0.78}
        />
      </mesh>

      {/* ===================== ICONIC WHITE BUDDHIST STUPA / DAGOBA IN EAST GROVE (Images 2 & 3!) ===================== */}
      <group position={[94, 0, 26]}>
        {/* White walled courtyard terrace */}
        <mesh position={[0, 0.45, 0]} receiveShadow>
          <boxGeometry args={[18, 0.9, 18]} />
          <meshStandardMaterial color={isNight ? '#475569' : '#d6d3cb'} roughness={0.85} />
        </mesh>
        {/* Stepped circular Maluwa base */}
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[5.4, 6.2, 1.2, 24]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        {/* Classic Sri Lankan White Bell-Shaped Stupa Dome */}
        <mesh position={[0, 4.4, 0]} castShadow>
          <sphereGeometry args={[4.6, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#fef3c7"
            emissiveIntensity={isNight ? 0.35 : 0.05}
            roughness={0.55}
          />
        </mesh>
        {/* Harmika & Conical Pinnacle Spire (Kotha) */}
        <mesh position={[0, 9.2, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.4, 1.2, 8]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>
        <mesh position={[0, 11.6, 0]} castShadow>
          <coneGeometry args={[1.0, 4.0, 12]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#facc15"
            emissiveIntensity={isNight ? 0.55 : 0.12}
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>
        {isNight && (
          <pointLight position={[0, 7, 0]} color="#fff7d6" intensity={45} distance={36} decay={1.8} />
        )}
      </group>

      {/* ===================== 14-STORY WHITE KHETTARAMA APARTMENTS BEHIND BLOCK B (Images 1, 2, 3!) ===================== */}
      <group position={[flatsPos.x, 0, flatsPos.z]} rotation={[0, flatsRotY, 0]}>
        <mesh position={[0, 18.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[38, 37, 11]} />
          <meshStandardMaterial
            map={flatsTex}
            emissiveMap={isNight ? flatsTex : undefined}
            emissive={isNight ? '#fde68a' : '#000000'}
            emissiveIntensity={isNight ? 0.42 : 0}
            roughness={0.74}
          />
        </mesh>
        {/* Rooftop water tank & red-accent corner penthouse matching Image 1! */}
        <mesh position={[15.5, 38.6, 0]}>
          <boxGeometry args={[6.2, 3.2, 8.0]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.65} />
        </mesh>
        <mesh position={[18.8, 35.8, 0]}>
          <boxGeometry args={[0.8, 4.2, 4.5]} />
          <meshStandardMaterial color="#dc2626" roughness={0.6} />
        </mesh>
      </group>

      {/* ===================== FLOODLIT OUTDOOR PRACTICE GROUND BEHIND SOUTH/BLOCK B WEST (Image 3 Night Glow!) ===================== */}
      <group position={[-68, 0, -52]} rotation={[0, 0.42, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
          <planeGeometry args={[30, 18]} />
          <meshStandardMaterial
            color={isNight ? '#3f7d2f' : '#3d7d38'}
            emissive={isNight ? '#4d9e32' : '#000000'}
            emissiveIntensity={isNight ? 0.65 : 0}
            roughness={0.88}
          />
        </mesh>
        {/* 4 Clay Practice Strips */}
        {[-7.5, -2.5, 2.5, 7.5].map((px, idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[px, 0.06, 0]}>
            <planeGeometry args={[2.0, 13.5]} />
            <meshStandardMaterial color={isNight ? '#b59d6c' : '#d2b482'} roughness={0.92} />
          </mesh>
        ))}
        {/* Practice Net Enclosure & Shaded Shelter */}
        {[-14.5, -5, 0, 5, 14.5].map((nx, idx) => (
          <mesh key={idx} position={[nx, 2.0, 0]}>
            <boxGeometry args={[0.06, 4.0, 17.5]} />
            <meshStandardMaterial color="#166534" transparent opacity={0.34} />
          </mesh>
        ))}
        {isNight && (
          <pointLight position={[0, 14, 0]} color="#d9f99d" intensity={95} distance={48} decay={1.6} />
        )}
      </group>

      {/* ===================== BLUE-ROOFED WAREHOUSES ACROSS NORTH-EAST CANAL (Images 1 & 2!) ===================== */}
      {[
        { pos: [78, 0, -58] as [number, number, number], size: [22, 5.5, 11] as [number, number, number], rot: 0.25 },
        { pos: [104, 0, -42] as [number, number, number], size: [26, 6.0, 12] as [number, number, number], rot: 0.32 },
        { pos: [112, 0, -24] as [number, number, number], size: [18, 5.0, 10] as [number, number, number], rot: 0.28 },
      ].map((wh, idx) => (
        <group key={`wh-${idx}`} position={wh.pos} rotation={[0, wh.rot, 0]}>
          <mesh position={[0, wh.size[1] / 2, 0]} castShadow>
            <boxGeometry args={wh.size} />
            <meshStandardMaterial color={isNight ? '#263244' : '#d1d5db'} roughness={0.82} />
          </mesh>
          <mesh position={[0, wh.size[1] + 0.35, 0]}>
            <boxGeometry args={[wh.size[0] + 0.6, 0.7, wh.size[2] + 0.6]} />
            <meshStandardMaterial color={isNight ? '#1e3a8a' : '#2563eb'} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* ===================== GATES 1–8 ARCHITECTURAL ENTRY PORTALS ===================== */}
      {STADIUM_GATES.map((gate) => {
        const p = ovalPoint(72.5, gate.angle, 0);
        const rotY = Math.atan2(-p.x, -p.z);
        return (
          <group key={gate.label} position={[p.x, 0, p.z]} rotation={[0, rotY, 0]}>
            {[-3.2, 3.2].map((gx, idx) => (
              <mesh key={idx} position={[gx, 2.2, 0]} castShadow>
                <boxGeometry args={[0.85, 4.4, 0.85]} />
                <meshStandardMaterial color="#8fb5cb" roughness={0.78} />
              </mesh>
            ))}
            <mesh position={[0, 4.2, 0]} castShadow>
              <boxGeometry args={[7.6, 0.65, 1.0]} />
              <meshStandardMaterial
                color="#334155"
                emissive={isNight ? '#facc15' : '#000000'}
                emissiveIntensity={isNight ? 0.4 : 0}
                roughness={0.5}
              />
            </mesh>
          </group>
        );
      })}

      {/* ===================== ICONIC COLOMBO LOTUS TOWER (NELUM KULUNA) ON DISTANT NW HORIZON (Image 2!) ===================== */}
      <group position={[lotusPos.x, 0, lotusPos.z]}>
        <mesh position={[0, 38, 0]}>
          <cylinderGeometry args={[1.6, 3.4, 76, 12]} />
          <meshStandardMaterial
            color={isNight ? '#1a4236' : '#3a6658'}
            emissive="#10b981"
            emissiveIntensity={isNight ? 0.38 : 0.04}
            roughness={0.6}
          />
        </mesh>
        <mesh position={[0, 78, 0]}>
          <sphereGeometry args={[5.2, 16, 14]} />
          <meshStandardMaterial
            color="#d9468f"
            emissive="#f43f5e"
            emissiveIntensity={isNight ? 1.1 : 0.18}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 84, 0]}>
          <coneGeometry args={[4.0, 8.0, 12]} />
          <meshStandardMaterial
            color="#ec4899"
            emissive="#ec4899"
            emissiveIntensity={isNight ? 0.95 : 0.15}
          />
        </mesh>
        <mesh position={[0, 99, 0]}>
          <cylinderGeometry args={[0.22, 0.75, 24, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 111.5, 0]}>
          <sphereGeometry args={[0.7, 8, 8]} />
          <meshBasicMaterial color="#ef4444" toneMapped={false} />
        </mesh>
      </group>

      {/* ===================== INSTANCED KHETTARAMA URBAN NEIGHBORHOOD, TREES & DISTANT COLOMBO CBD ===================== */}
      <instancedMesh ref={housesRef} args={[undefined, undefined, neighborhoodData.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={houseRoofsRef} args={[undefined, undefined, neighborhoodData.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} />
      </instancedMesh>
      <instancedMesh ref={houseLightsRef} args={[undefined, undefined, neighborhoodData.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#fbbf24" />
      </instancedMesh>

      {/* Warm Amber Street-Lamp Glow Points along Khettarama Roads at Night */}
      <instancedMesh ref={streetLightsRef} args={[undefined, undefined, streetLampPositions.length]} frustumCulled={false}>
        <sphereGeometry args={[0.55, 6, 6]} />
        <meshBasicMaterial color="#fcd34d" toneMapped={false} />
      </instancedMesh>

      {/* Lush Tropical Colombo Canopy Trees */}
      <instancedMesh ref={treesTrunkRef} args={[undefined, undefined, treeList.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.6, 1, 1, 6]} />
        <meshStandardMaterial color="#574435" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={treesCanopyRef} args={[undefined, undefined, treeList.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color={isNight ? '#10291b' : '#2c5a30'} roughness={0.92} />
      </instancedMesh>

      {/* Distant Colombo CBD High-Rise Skyline Silhouette along NW Ocean Horizon */}
      <instancedMesh ref={skylineRef} args={[undefined, undefined, cbdSkyline.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={isNight ? '#111827' : '#858e99'}
          roughness={0.75}
        />
      </instancedMesh>
      <instancedMesh ref={skylineWindowsRef} args={[undefined, undefined, cbdSkyline.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={windowMaps.emissiveMap}
          emissiveMap={windowMaps.emissiveMap}
          emissive="#fde68a"
          emissiveIntensity={0.65}
          transparent
          opacity={0.75}
        />
      </instancedMesh>
    </group>
  );
}
