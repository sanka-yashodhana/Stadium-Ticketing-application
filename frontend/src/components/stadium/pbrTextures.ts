import * as THREE from 'three';

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photorealistic Corrugated Silver-White Stadium Roof (Albedo + Bump)
 * Matches the ribbed curved metal awnings of R. Premadasa Stadium.
 */
export function createCorrugatedRoofMaps() {
  const { canvas: cAlbedo, ctx: a } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);

  // Base galvanized aluminum-silver
  a.fillStyle = '#d8dde3';
  a.fillRect(0, 0, 512, 512);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 512, 512);

  // Fine corrugated parallel metal ribs
  const ribSpacing = 8;
  for (let x = 0; x < 512; x += ribSpacing) {
    const grad = a.createLinearGradient(x, 0, x + ribSpacing, 0);
    grad.addColorStop(0, '#bfc6cf');
    grad.addColorStop(0.35, '#eef2f6');
    grad.addColorStop(0.65, '#cfd6df');
    grad.addColorStop(1, '#a9b2bd');
    a.fillStyle = grad;
    a.fillRect(x, 0, ribSpacing, 512);

    const bGrad = b.createLinearGradient(x, 0, x + ribSpacing, 0);
    bGrad.addColorStop(0, '#303030');
    bGrad.addColorStop(0.45, '#f0f0f0');
    bGrad.addColorStop(1, '#303030');
    b.fillStyle = bGrad;
    b.fillRect(x, 0, ribSpacing, 512);
  }

  // Structural horizontal purlin seams & subtle tropical monsoon patina
  for (let y = 0; y < 512; y += 64) {
    a.fillStyle = 'rgba(70, 82, 98, 0.22)';
    a.fillRect(0, y, 512, 3);
    b.fillStyle = '#202020';
    b.fillRect(0, y, 512, 2);
  }

  // Subtle weathered grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    a.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(55,65,81,0.06)';
    a.fillRect(x, y, 3, 12);
  }

  return {
    map: finalizeTexture(cAlbedo, 10, 2, true),
    bumpMap: finalizeTexture(cBump, 10, 2, false),
  };
}

/**
 * Photorealistic R. Premadasa Multi-Story Aqua-Blue & Concrete Exterior Colonnade Facade
 * Matches the real Khettarama pale sky/aqua-blue painted concrete columns, parapets & dark galleries (Image 3).
 */
export function createStadiumFacadeMaps() {
  const { canvas: cAlbedo, ctx: a } = makeCanvas(1024, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(1024, 512);
  const { canvas: cEmissive, ctx: e } = makeCanvas(1024, 512);

  // Authentic R. Premadasa weathered aqua-blue / slate concrete base
  a.fillStyle = '#5e8fa8';
  a.fillRect(0, 0, 1024, 512);
  b.fillStyle = '#b8b8b8';
  b.fillRect(0, 0, 1024, 512);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 1024, 512);

  const bays = 12;
  const bayW = 1024 / bays;
  const levels = [
    { y: 38, h: 120 },
    { y: 196, h: 124 },
    { y: 358, h: 126 },
  ];

  levels.forEach((lvl, lvlIdx) => {
    // Pale aqua-blue concrete floor spandrel beam
    a.fillStyle = '#73a5bf';
    a.fillRect(0, lvl.y - 26, 1024, 26);
    a.fillStyle = 'rgba(12, 20, 30, 0.42)';
    a.fillRect(0, lvl.y, 1024, 14);

    for (let i = 0; i < bays; i++) {
      const x = i * bayW;
      // Deep recessed concourse gallery shadow
      const g = a.createLinearGradient(0, lvl.y, 0, lvl.y + lvl.h);
      g.addColorStop(0, '#141c24');
      g.addColorStop(0.58, '#263340');
      g.addColorStop(1, '#3d4f5e');
      a.fillStyle = g;
      a.fillRect(x + 12, lvl.y, bayW - 24, lvl.h);

      b.fillStyle = '#252525';
      b.fillRect(x + 12, lvl.y, bayW - 24, lvl.h);

      // Warm concourse ceiling lights inside galleries at night
      e.fillStyle = lvlIdx === 1 ? '#d97706' : '#92400e';
      e.fillRect(x + 18, lvl.y + 8, bayW - 36, 16);

      // Aqua-blue painted concrete balustrade parapet along bottom of each gallery
      a.fillStyle = lvlIdx === 2 ? '#5089a8' : '#6598b3';
      a.fillRect(x + 12, lvl.y + lvl.h - 34, bayW - 24, 34);
      b.fillStyle = '#c8c8c8';
      b.fillRect(x + 12, lvl.y + lvl.h - 34, bayW - 24, 34);

      // Diagonal concrete stair flight visible inside open bays
      if (i % 4 === 1 && lvlIdx > 0) {
        a.strokeStyle = '#8cb4c9';
        a.lineWidth = 13;
        a.beginPath();
        a.moveTo(x + 14, lvl.y + lvl.h - 10);
        a.lineTo(x + bayW - 14, lvl.y + 18);
        a.stroke();
      }

      // Prominent vertical sky-blue structural concrete column pier
      const colGrad = a.createLinearGradient(x, 0, x + 22, 0);
      colGrad.addColorStop(0, '#497891');
      colGrad.addColorStop(0.45, '#86b8d1');
      colGrad.addColorStop(1, '#447087');
      a.fillStyle = colGrad;
      a.fillRect(x - 10, 0, 22, 512);
      b.fillStyle = '#f2f2f2';
      b.fillRect(x - 10, 0, 22, 512);
    }
  });

  // Subtle tropical weathering & concrete texture grain
  for (let i = 0; i < 4000; i++) {
    const x = (i * 137) % 1024;
    const y = (i * 263) % 512;
    a.fillStyle = i % 3 === 0 ? 'rgba(235,248,255,0.06)' : 'rgba(15,25,35,0.08)';
    a.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(cAlbedo, 4, 1, true),
    bumpMap: finalizeTexture(cBump, 4, 1, false),
    emissiveMap: finalizeTexture(cEmissive, 4, 1, true),
  };
}

/**
 * Photorealistic Architectural Glass & Concrete Main Pavilion Curtain Wall
 */
export function createPavilionFacadeMaps() {
  const { canvas: cAlbedo, ctx: a } = makeCanvas(1024, 512);
  const { canvas: cEmissive, ctx: e } = makeCanvas(1024, 512);

  a.fillStyle = '#182232';
  a.fillRect(0, 0, 1024, 512);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 1024, 512);

  const floors = 4;
  const floorH = 512 / floors;
  const panes = 24;
  const paneW = 1024 / panes;

  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Concrete floor spandrel
    a.fillStyle = '#cbc5b8';
    a.fillRect(0, fy, 1024, 24);

    for (let p = 0; p < panes; p++) {
      const px = p * paneW;
      // Reflective tinted architectural glass
      const g = a.createLinearGradient(px, fy + 24, px, fy + floorH);
      g.addColorStop(0, '#2a3c55');
      g.addColorStop(0.45, '#172336');
      g.addColorStop(1, '#0e1726');
      a.fillStyle = g;
      a.fillRect(px + 3, fy + 26, paneW - 6, floorH - 28);

      // Subtle warm hospitality suite lights inside VIP boxes
      if ((p + f * 3) % 3 !== 0) {
        e.fillStyle = f === 0 ? '#fde68a' : '#fbbf24';
        e.fillRect(px + 6, fy + 34, paneW - 12, floorH - 48);
      }

      // Vertical aluminum mullion
      a.fillStyle = '#94a3b8';
      a.fillRect(px, fy + 24, 3, floorH - 24);
    }
  }

  return {
    map: finalizeTexture(cAlbedo, 1, 1, true),
    emissiveMap: finalizeTexture(cEmissive, 1, 1, true),
  };
}

/**
 * Photorealistic Tiered Stadium Seating Texture (Thousands of Blue/Yellow Molded Seats + Concrete Stair Aisles)
 * Used in Aerial View so the stadium bowl looks genuinely architectural rather than flat solid-colored blocks!
 */
export function createSeatingBowlTexture(primaryHex: string, accentHex: string) {
  const { canvas, ctx } = makeCanvas(512, 256);

  // Concrete step riser base
  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, 512, 256);

  const rows = 16;
  const rowH = 256 / rows;
  const cols = 48;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const ry = r * rowH;
    // Ambient occlusion shadow under each concrete terrace step
    ctx.fillStyle = '#252930';
    ctx.fillRect(0, ry, 512, 4);
    ctx.fillStyle = '#6c727d';
    ctx.fillRect(0, ry + 4, 512, 3);

    for (let c = 0; c < cols; c++) {
      // Concrete radial stairways every 16 seats (authentic R. Premadasa block layout!)
      const isStair = c === 0 || c === 16 || c === 32 || c === 47;
      const cx = c * colW;

      if (isStair) {
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(cx, ry + 2, colW, rowH - 2);
        // Yellow safety step nose stripe
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx + 1, ry + rowH - 3, colW - 2, 2);
      } else {
        const seatColor = r < 2 || (r > 6 && r < 9) ? accentHex : primaryHex;
        // Seat shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(cx + 1, ry + 5, colW - 2, rowH - 5);
        // Individual molded seat cushion + backrest highlight
        ctx.fillStyle = seatColor;
        ctx.fillRect(cx + 1.5, ry + 6, colW - 3, rowH - 7);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(cx + 2, ry + 6, colW - 4, 2.5);
      }
    }
  }

  return finalizeTexture(canvas, 2, 1, true);
}

/**
 * Weathered Poured Architectural Concrete Texture (for stepped seat bowls & concourse)
 */
export function createConcreteDeckTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#7c828a';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = 'rgba(20, 24, 30, 0.25)';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = 'rgba(235, 240, 245, 0.08)';
    ctx.fillRect(0, y + 4, 512, 3);
  }

  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 151) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,20,25,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(canvas, 3, 2, true);
}

/**
 * Authentic Colombo Raw Poured Cement Terrace Texture (for C Lower & D Lower Concrete Cement Steps)
 */
export function createCementStepsTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  // Natural light weathered cement grey
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle poured concrete formwork seams & expansion joints
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(35, 40, 46, 0.22)';
    ctx.fillRect(x, 0, 2, 512);
  }
  // Step nosing wear & shadow edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillStyle = 'rgba(20, 25, 30, 0.24)';
  ctx.fillRect(0, 496, 512, 16);

  // Fine tropical concrete aggregate & weathered rainwater streaks
  for (let i = 0; i < 9000; i++) {
    const x = (i * 89) % 512;
    const y = (i * 197) % 512;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(245, 247, 250, 0.08)'
        : i % 3 === 1
        ? 'rgba(40, 45, 52, 0.09)'
        : 'rgba(115, 118, 112, 0.08)';
    ctx.fillRect(x, y, 2, 3);
  }

  return finalizeTexture(canvas, 6, 1, true);
}

/**
 * Soft Radial Optical Lens Glow Texture (for floodlights — no sharp square cards!)
 */
export function createFloodlightGlowTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255, 252, 235, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 242, 195, 0.65)');
  grad.addColorStop(0.55, 'rgba(254, 215, 130, 0.18)');
  grad.addColorStop(1, 'rgba(254, 215, 130, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
