'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { OVAL_SCALE_X, OVAL_SCALE_Z, ovalPoint } from './stadiumMath';
import { LightingTheme } from '@/types';
import { createConcreteDeckTexture } from './pbrTextures';

const DEG = Math.PI / 180;

interface CricketGroundProps {
  lighting: LightingTheme;
  matchTitle: string;
}

export function CricketGround({ lighting, matchTitle }: CricketGroundProps) {
  const isNight = lighting === 'night';

  const turfTexture = useTexture('/images/premadasa-turf-albedo.jpg');
  useMemo(() => {
    turfTexture.anisotropy = 16;
    turfTexture.colorSpace = THREE.SRGBColorSpace;
  }, [turfTexture]);

  const concreteApronTex = useMemo(() => createConcreteDeckTexture(), []);

  // Broadcast LED Perimeter Advertising Board texture
  const ledTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 2048, 0);
    grad.addColorStop(0, '#0a1636');
    grad.addColorStop(0.25, '#163578');
    grad.addColorStop(0.5, '#0b1838');
    grad.addColorStop(0.75, '#1b3d85');
    grad.addColorStop(1, '#0a1636');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 128);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 2048, 8);
    ctx.fillRect(0, 120, 2048, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const banner = `  SRI LANKA CRICKET   •   R. PREMADASA STADIUM (35,000)   •   ${matchTitle.toUpperCase()}   •   COLOMBO  `;
    ctx.fillText(banner, 24, 66);
    ctx.fillText(banner, 1050, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [matchTitle]);

  // Smooth live animated scrolling LED boundary boards (like live international matches!)
  useFrame((_, delta) => {
    ledTexture.offset.x = (ledTexture.offset.x + delta * 0.04) % 1;
  });

  // Curved LED perimeter ring + Green Wire-Mesh Boundary Fence (matching Image 2 & Image 4!)
  const { ledRingGeo, fenceRingGeo } = useMemo(() => {
    const buildRing = (r: number, y0: number, y1: number) => {
      const segs = 112;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = t * Math.PI * 2;
        const pBot = ovalPoint(r, a, y0);
        const pTop = ovalPoint(r, a, y1);
        positions.push(pBot.x, pBot.y, pBot.z, pTop.x, pTop.y, pTop.z);
        uvs.push(t * 4, 0, t * 4, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        const b = (i + 1) * 2;
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    return {
      ledRingGeo: buildRing(40.3, 0.04, 1.02),
      fenceRingGeo: buildRing(42.2, 0.05, 1.55),
    };
  }, []);

  return (
    <group>
      {/* Main Oval Cricket Outfield — Rotated 90° so the 5-strip pitch square aligns East-West between South & North Stands (Image 1 & 3)! */}
      <mesh
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        scale={[OVAL_SCALE_Z, OVAL_SCALE_X, 1]}
        position={[0, 0.06, 0]}
        receiveShadow
      >
        <circleGeometry args={[42.4, 96]} />
        <meshStandardMaterial
          map={turfTexture}
          color={isNight ? '#cdd8ce' : '#ffffff'}
          roughness={0.92}
          metalness={0.0}
        />
      </mesh>

      {/* Painted Outfield Sponsor Logos matching Real Aerial Footage (Image 3) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-17, 0.075, -10]}>
        <planeGeometry args={[6.2, 3.4]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.9} transparent opacity={0.78} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0.075, 11]}>
        <planeGeometry args={[6.8, 3.6]} />
        <meshStandardMaterial color="#ea580c" roughness={0.9} transparent opacity={0.82} />
      </mesh>

      {/* Sand/Concrete Boundary Track & Under-Stand Apron */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[OVAL_SCALE_X, OVAL_SCALE_Z, 1]}
        position={[0, 0.015, 0]}
        receiveShadow
      >
        <ringGeometry args={[41.2, 66.0, 96]} />
        <meshStandardMaterial
          map={concreteApronTex}
          color={isNight ? '#444b54' : '#b8b2a2'}
          roughness={0.94}
        />
      </mesh>

      {/* Broadcast LED Perimeter Advertising Ring */}
      <mesh geometry={ledRingGeo}>
        <meshStandardMaterial
          map={ledTexture}
          emissiveMap={ledTexture}
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.82 : 0.25}
          roughness={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Authentic Green Wire-Mesh Perimeter Spectator Fence around Lower Bowl (Images 2 & 4!) */}
      <mesh geometry={fenceRingGeo}>
        <meshStandardMaterial
          color="#15803d"
          transparent
          opacity={0.38}
          roughness={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Authentic 3D Wooden Cricket Stumps & Bails at East-West Pitch Ends (North A/C & South Ends) */}
      {[-6.5, 6.5].map((xPos, endIdx) => (
        <group key={endIdx} position={[xPos, 0.06, 0]}>
          {[-0.22, 0, 0.22].map((zOff, sIdx) => (
            <mesh key={sIdx} position={[0, 0.42, zOff]} castShadow>
              <cylinderGeometry args={[0.03, 0.03, 0.84, 10]} />
              <meshStandardMaterial color="#e8d6b3" roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.48, 8]} />
            <meshStandardMaterial color="#d97706" roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Dark Sight Screens at North Stand A/C End (8 deg) and South Stand End (174 deg) facing inward */}
      {[
        { angle: 8 * DEG, width: 12.5, height: 5.0 },
        { angle: 174 * DEG, width: 12.5, height: 5.0 },
      ].map((ss, idx) => {
        const p = ovalPoint(42.0, ss.angle, ss.height / 2 + 0.15);
        const rotY = Math.atan2(-p.x, -p.z);
        return (
          <group key={idx} position={[p.x, p.y, p.z]} rotation={[0, rotY, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[ss.width, ss.height, 0.45]} />
              <meshStandardMaterial color="#161a20" roughness={0.88} metalness={0.15} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
