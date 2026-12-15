'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ovalPoint } from './stadiumMath';
import { LightingTheme } from '@/types';

const DEG = Math.PI / 180;

interface ColomboEnvironmentProps {
  lighting: LightingTheme;
}

/**
 * Clean, focused close-range ground texture with smooth radial alpha fade at the outer edge
 * so ONLY the immediate surroundings around R. Premadasa Stadium appear cleanly with zero harsh edges.
 */
function createImmediateGroundTexture(isNight: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  ctx.clearRect(0, 0, 1024, 1024);

  // Clean outer landscaped tropical turf / urban shoulder inside 118m close radius
  const baseGrad = ctx.createRadialGradient(cx, cy, 180, cx, cy, 505);
  if (isNight) {
    baseGrad.addColorStop(0, '#18202c');
    baseGrad.addColorStop(0.55, '#151c27');
    baseGrad.addColorStop(0.82, '#101620');
    baseGrad.addColorStop(1, 'rgba(7, 11, 21, 0)');
  } else {
    baseGrad.addColorStop(0, '#7b807a');
    baseGrad.addColorStop(0.58, '#5e6b56');
    baseGrad.addColorStop(0.84, '#4d5b49');
    baseGrad.addColorStop(1, 'rgba(180, 165, 146, 0)');
  }
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 505, 0, Math.PI * 2);
  ctx.fill();

  // Inner paved stadium concourse plaza apron right outside outer walls
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.08, 0.96);
  ctx.beginPath();
  ctx.arc(0, 0, 308, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#212a38' : '#9c9a92';
  ctx.fill();

  // Khettarama Perimeter Access Ring Road (dark asphalt)
  ctx.beginPath();
  ctx.arc(0, 0, 336, 0, Math.PI * 2);
  ctx.lineWidth = 42;
  ctx.strokeStyle = isNight ? '#171d27' : '#3d4248';
  ctx.stroke();

  // Dashed white lane divider along stadium ring road
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, 336, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isNight ? 'rgba(226, 232, 240, 0.35)' : 'rgba(241, 245, 249, 0.65)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

// Official R. Premadasa Gates 1–8 positioned accurately around the close stadium ring road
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

// Realistic Tropical Coconut Palm Tree (slender curved trunk + radiating arched fronds)
function TropicalPalm({ position, scale = 1, rotY = 0 }: { position: [number, number, number]; scale?: number; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={[scale, scale, scale]}>
      {/* Slender curved trunk */}
      <mesh position={[0, 2.8, 0]} rotation={[0.08, 0, 0.04]} castShadow>
        <cylinderGeometry args={[0.14, 0.24, 5.8, 7]} />
        <meshStandardMaterial color="#6b5643" roughness={0.92} />
      </mesh>
      {/* Crown of 7 arched tropical palm fronds */}
      <group position={[0.12, 5.65, 0.22]}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = (i / 7) * Math.PI * 2;
          return (
            <group key={i} rotation={[0, a, 0]}>
              <mesh position={[1.15, 0.15, 0]} rotation={[0, 0, -0.35]} castShadow>
                <boxGeometry args={[2.3, 0.08, 0.55]} />
                <meshStandardMaterial color="#2f6e39" roughness={0.85} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

// Realistic Layered Tropical Shade Tree (clean multi-canopy foliage — no chunky geometric balls!)
function TropicalShadeTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.42, 2.8, 8]} />
        <meshStandardMaterial color="#594737" roughness={0.95} />
      </mesh>
      {[
        [0, 3.4, 0, 2.5, 1.4, 2.4, '#295731'],
        [-1.2, 2.9, 0.8, 1.7, 1.15, 1.6, '#32693b'],
        [1.1, 3.0, -0.6, 1.8, 1.1, 1.7, '#244d2b'],
      ].map(([x, y, z, sx, sy, sz, col], idx) => (
        <mesh
          key={idx}
          position={[x as number, y as number, z as number]}
          scale={[sx as number, sy as number, sz as number]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color={col as string} roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

export function ColomboEnvironment({ lighting }: ColomboEnvironmentProps) {
  const isNight = lighting === 'night';

  const groundTex = useMemo(() => createImmediateGroundTexture(isNight), [isNight]);

  // Palm & shade tree positions neatly framing ONLY the close immediate stadium perimeter
  const palmPositions = useMemo(
    () => [
      { pos: [-78, 0, -48] as [number, number, number], s: 1.15, r: 0.4 },
      { pos: [-84, 0, -32] as [number, number, number], s: 1.0, r: 1.2 },
      { pos: [-86, 0, 16] as [number, number, number], s: 1.2, r: 2.1 },
      { pos: [-78, 0, 44] as [number, number, number], s: 1.05, r: 0.9 },
      { pos: [-45, 0, 76] as [number, number, number], s: 1.1, r: 1.8 },
      { pos: [48, 0, 74] as [number, number, number], s: 1.15, r: 2.5 },
      { pos: [84, 0, 28] as [number, number, number], s: 1.1, r: 0.3 },
      { pos: [82, 0, -34] as [number, number, number], s: 1.2, r: 1.5 },
      { pos: [38, 0, -76] as [number, number, number], s: 1.05, r: 2.8 },
      { pos: [-38, 0, -78] as [number, number, number], s: 1.1, r: 0.7 },
    ],
    []
  );

  const shadeTreePositions = useMemo(
    () => [
      { pos: [-26, 0, 82] as [number, number, number], s: 1.35 },
      { pos: [26, 0, 80] as [number, number, number], s: 1.45 },
      { pos: [84, 0, -6] as [number, number, number], s: 1.2 },
      { pos: [-82, 0, -8] as [number, number, number], s: 1.25 },
      { pos: [-56, 0, -66] as [number, number, number], s: 1.3 },
      { pos: [56, 0, -64] as [number, number, number], s: 1.25 },
    ],
    []
  );

  return (
    <group>
      {/* ===================== FOCUSED CLOSE-RANGE STADIUM GROUNDS PAD (Radius 115m with Smooth Edge Fade) ===================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <planeGeometry args={[232, 232]} />
        <meshStandardMaterial
          map={groundTex}
          transparent
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* ===================== GATES 1–8 IMMEDIATE ARCHITECTURAL ENTRY PORTALS ===================== */}
      {STADIUM_GATES.map((gate) => {
        const p = ovalPoint(73.5, gate.angle, 0);
        const rotY = Math.atan2(-p.x, -p.z);
        return (
          <group key={gate.label} position={[p.x, 0, p.z]} rotation={[0, rotY, 0]}>
            {/* Twin concrete gate pillars */}
            {[-3.4, 3.4].map((gx, idx) => (
              <mesh key={idx} position={[gx, 2.2, 0]} castShadow>
                <boxGeometry args={[0.9, 4.4, 0.9]} />
                <meshStandardMaterial color="#8fb5cb" roughness={0.78} />
              </mesh>
            ))}
            {/* Overhead gate lintel beam */}
            <mesh position={[0, 4.3, 0]} castShadow>
              <boxGeometry args={[8.0, 0.7, 1.1]} />
              <meshStandardMaterial
                color="#334155"
                emissive={isNight ? '#facc15' : '#000000'}
                emissiveIntensity={isNight ? 0.35 : 0}
                roughness={0.5}
              />
            </mesh>
          </group>
        );
      })}

      {/* ===================== CLOSE-RANGE KHETTARAMA CANAL EDGE (Immediate West Boundary) ===================== */}
      <group position={[-93, 0, 4]} rotation={[0, 0.12, 0]}>
        {/* Canal dark reflective water */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
          <planeGeometry args={[10, 128]} />
          <meshStandardMaterial
            color={isNight ? '#0e243d' : '#2c5a68'}
            roughness={0.18}
            metalness={0.62}
          />
        </mesh>
        {/* Concrete canal embankment curbs */}
        {[-5.3, 5.3].map((cx, idx) => (
          <mesh key={idx} position={[cx, 0.25, 0]}>
            <boxGeometry args={[0.7, 0.65, 128]} />
            <meshStandardMaterial color="#7d848c" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* ===================== CLOSE-RANGE OUTDOOR CRICKET PRACTICE NETS (Immediate SE Perimeter) ===================== */}
      <group position={[74, 0, 56]} rotation={[0, -0.45, 0]}>
        {/* Practice Turf */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[24, 18]} />
          <meshStandardMaterial color={isNight ? '#1e4a24' : '#3a7a3e'} roughness={0.9} />
        </mesh>
        {/* 4 Practice Clay Pitch Strips */}
        {[-6.6, -2.2, 2.2, 6.6].map((px, idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[px, 0.04, 0]}>
            <planeGeometry args={[2.0, 14.5]} />
            <meshStandardMaterial color={isNight ? '#827355' : '#ceb385'} roughness={0.94} />
          </mesh>
        ))}
        {/* Net Cage Mesh Dividers & Galvanized Posts */}
        {[-11.8, -4.4, 0, 4.4, 11.8].map((nx, idx) => (
          <group key={idx} position={[nx, 2.0, 0]}>
            <mesh>
              <boxGeometry args={[0.06, 4.0, 17.6]} />
              <meshStandardMaterial color="#14532d" transparent opacity={0.35} />
            </mesh>
            {[-8.8, 0, 8.8].map((pz, pIdx) => (
              <mesh key={pIdx} position={[0, 0, pz]}>
                <cylinderGeometry args={[0.06, 0.06, 4.1, 6]} />
                <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.38} />
              </mesh>
            ))}
          </group>
        ))}
        {/* White Shaded Practice Dugout Canopy */}
        <mesh position={[0, 2.7, 10.2]} castShadow>
          <boxGeometry args={[18, 0.24, 3.2]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.48} metalness={0.28} />
        </mesh>
      </group>

      {/* ===================== CLOSE-RANGE TEAM BUSES & STADIUM PARKING (Gate 1 & Gate 5) ===================== */}
      <group position={[-66, 0, 56]} rotation={[0, 0.52, 0]}>
        {[-3.2, 0, 3.2].map((bz, idx) => (
          <mesh key={idx} position={[0, 1.25, bz]} castShadow>
            <boxGeometry args={[7.4, 2.3, 2.1]} />
            <meshStandardMaterial color={idx === 0 ? '#1d4ed8' : '#e2e8f0'} roughness={0.42} />
          </mesh>
        ))}
      </group>

      {/* ===================== CLOSE-RANGE TROPICAL PALMS & SHADE TREES ===================== */}
      {palmPositions.map((t, idx) => (
        <TropicalPalm key={`palm-${idx}`} position={t.pos} scale={t.s} rotY={t.r} />
      ))}
      {shadeTreePositions.map((t, idx) => (
        <TropicalShadeTree key={`shade-${idx}`} position={t.pos} scale={t.s} />
      ))}
    </group>
  );
}
