'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraViewMode, SeatInfo, StadiumSection } from '@/types';
import { getFirstPersonSeatPose, getSectionCameraPose } from './stadiumMath';

interface CameraRigProps {
  viewMode: CameraViewMode;
  activeSection: StadiumSection | null;
  focusedBay: number | null;
  previewSeat: SeatInfo | null;
  resetCounter: number;
}

const AERIAL_CAMERA_POS = new THREE.Vector3(24, 62, 126);
const AERIAL_MOBILE_POS = new THREE.Vector3(26, 74, 146);
const AERIAL_TARGET = new THREE.Vector3(0, 7, -8);

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

export function CameraRig({
  viewMode,
  activeSection,
  focusedBay,
  previewSeat,
  resetCounter,
}: CameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const startPos = useRef(AERIAL_CAMERA_POS.clone());
  const startTarget = useRef(AERIAL_TARGET.clone());
  const desiredPos = useRef(AERIAL_CAMERA_POS.clone());
  const desiredTarget = useRef(AERIAL_TARGET.clone());
  const startFov = useRef(45);
  const desiredFov = useRef(45);
  const progress = useRef(1);
  const duration = useRef(1.0);
  const arcLift = useRef(0);
  const isTransitioning = useRef(false);

  useEffect(() => {
    const controls = controlsRef.current;
    const persp = camera as THREE.PerspectiveCamera;
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 640;
    const mobileBaseFov = isSmallScreen ? 54 : 47;

    startPos.current.copy(camera.position);
    if (controls) {
      startTarget.current.copy(controls.target);
    }
    if (persp.isPerspectiveCamera) {
      startFov.current = persp.fov;
    }

    if (viewMode === 'aerial') {
      desiredPos.current.copy(isSmallScreen ? AERIAL_MOBILE_POS : AERIAL_CAMERA_POS);
      desiredTarget.current.copy(AERIAL_TARGET);
      desiredFov.current = mobileBaseFov;
      duration.current = 1.0;
      arcLift.current = 12;
    } else if (viewMode === 'section' && activeSection) {
      const { position, target } = getSectionCameraPose(
        activeSection.geometry,
        focusedBay,
        activeSection.baysCount || 6
      );
      desiredPos.current.copy(position);
      desiredTarget.current.copy(target);
      desiredFov.current = mobileBaseFov;
      const travelDist = startPos.current.distanceTo(position);
      duration.current = travelDist > 45 ? 1.05 : 0.72;
      arcLift.current = travelDist > 45 ? 10 : 1.5;
    } else if (viewMode === 'seat' && activeSection && previewSeat) {
      const { position, target } = getFirstPersonSeatPose(
        activeSection.geometry,
        previewSeat.rowIndex,
        previewSeat.seatNumber,
        activeSection.baysCount || 6
      );
      const lookDir = target.clone().sub(position).normalize();
      const fpTarget = position.clone().addScaledVector(lookDir, 0.45);
      desiredPos.current.copy(position);
      desiredTarget.current.copy(fpTarget);
      // Natural wide human peripheral vision FOV when sitting inside the stadium seat!
      desiredFov.current = typeof window !== 'undefined' && window.innerWidth < 640 ? 64 : 58;
      duration.current = 1.15;
      // Gentle swoop down into the seat from slightly above eye-level (cinema landing!)
      arcLift.current = 2.4;
    }

    progress.current = 0;
    isTransitioning.current = true;
  }, [viewMode, activeSection, focusedBay, previewSeat, resetCounter, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const persp = camera as THREE.PerspectiveCamera;
    if (!controls) return;

    if (isTransitioning.current) {
      progress.current = Math.min(1, progress.current + Math.min(delta, 0.05) / duration.current);
      const t = easeInOutQuart(progress.current);

      camera.position.lerpVectors(startPos.current, desiredPos.current, t);
      if (arcLift.current > 0) {
        camera.position.y += Math.sin(t * Math.PI) * arcLift.current;
      }

      controls.target.lerpVectors(startTarget.current, desiredTarget.current, t);

      if (persp.isPerspectiveCamera) {
        persp.fov = THREE.MathUtils.lerp(startFov.current, desiredFov.current, t);
        persp.updateProjectionMatrix();
      }

      if (progress.current >= 1) {
        camera.position.copy(desiredPos.current);
        controls.target.copy(desiredTarget.current);
        if (persp.isPerspectiveCamera) {
          persp.fov = desiredFov.current;
          persp.updateProjectionMatrix();
        }
        isTransitioning.current = false;
      }
    }

    controls.update();
  });

  const handleControlStart = () => {
    isTransitioning.current = false;
  };

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={viewMode === 'seat' ? 0.055 : 0.07}
      onStart={handleControlStart}
      rotateSpeed={viewMode === 'seat' ? -0.42 : 0.65}
      enableZoom={viewMode !== 'seat'}
      enablePan={viewMode !== 'seat'}
      minDistance={viewMode === 'seat' ? 0.25 : viewMode === 'section' ? 3.5 : 48}
      maxDistance={viewMode === 'seat' ? 0.65 : viewMode === 'section' ? 52 : 215}
      minPolarAngle={viewMode === 'seat' ? 0.45 : 0.16}
      maxPolarAngle={viewMode === 'seat' ? Math.PI * 0.66 : Math.PI * 0.46}
    />
  );
}
