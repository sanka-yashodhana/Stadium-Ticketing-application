'use client';

import React from 'react';
import { StadiumSection } from '@/types';
import { formatLkr } from '@/lib/api';

interface RealPhotoOverlayProps {
  sections: StadiumSection[];
  hoveredSectionCode: string | null;
  onHoverSection: (code: string | null) => void;
  onSelectSection: (section: StadiumSection) => void;
}

/**
 * Interactive polygons mapped directly onto the Official SLC R. Premadasa Seating & Gate Plan
 * (`premadasa-official-map.jpg`, 1:1 square viewBox 0 0 1000 1000).
 */
const OFFICIAL_MAP_POLYGONS: Record<
  string,
  { points: string; labelX: number; labelY: number }
> = {
  'GS-TOP': { points: '318,62 465,44 618,74 595,146 465,126 340,142', labelX: 468, labelY: 95 },
  'GS-LOWER': { points: '342,146 465,130 592,150 564,218 465,202 368,214', labelX: 468, labelY: 176 },
  'CORP-BOX': { points: '630,78 758,155 870,325 802,354 712,212 604,148', labelX: 748, labelY: 205 },
  'A-UPPER': { points: '600,152 708,216 798,356 760,372 680,245 584,186', labelX: 690, labelY: 256 },
  'A-LOWER': { points: '582,190 676,250 755,374 724,386 652,276 570,222', labelX: 658, labelY: 288 },
  'NORTH-AC-U': { points: '810,364 880,340 902,520 854,698 784,664 824,518', labelX: 855, labelY: 520 },
  'NORTH-AC-L': { points: '732,392 806,366 820,518 780,660 712,626 742,516', labelX: 768, labelY: 518 },
  'C-LOWER': { points: '706,636 772,672 642,812 436,852 438,778 604,746', labelX: 602, labelY: 758 },
  'C-UPPER': { points: '776,676 844,708 692,882 430,934 434,856 646,816', labelX: 646, labelY: 842 },
  'D-LOWER': { points: '208,632 392,772 374,838 265,786 146,670', labelX: 274, labelY: 738 },
  'D-UPPER': { points: '142,674 262,790 370,844 364,926 205,856 76,714', labelX: 224, labelY: 816 },
  'SOUTH-L': { points: '112,374 186,396 168,518 204,624 140,662 94,522', labelX: 150, labelY: 518 },
  'SOUTH-U': { points: '40,346 108,372 90,522 136,664 68,700 18,524', labelX: 66, labelY: 522 },
  'B-LOWER': { points: '336,150 358,216 254,284 192,384 122,360 202,232', labelX: 244, labelY: 272 },
  'B-UPPER': { points: '306,68 334,146 198,228 118,356 44,332 146,162', labelX: 185, labelY: 198 },
};

export function RealPhotoOverlay({
  sections,
  hoveredSectionCode,
  onHoverSection,
  onSelectSection,
}: RealPhotoOverlayProps) {
  return (
    <div className="fixed inset-0 z-[5] bg-[#060911] flex items-center justify-center overflow-hidden px-3 pt-24 pb-36 sm:pt-20 sm:pb-28">
      <div className="relative w-[min(92vw,58dvh)] h-[min(92vw,58dvh)] sm:w-[min(84vw,72dvh)] sm:h-[min(84vw,72dvh)] rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-white">
        <img
          src="/images/premadasa-official-map.jpg"
          alt="Official R. Premadasa Stadium 35,000 Capacity Gate & Stand Map"
          className="w-full h-full object-contain select-none"
          draggable={false}
        />
        <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full">
          {sections.map((sec) => {
            const poly = OFFICIAL_MAP_POLYGONS[sec.code];
            if (!poly) return null;
            const isHovered = hoveredSectionCode === sec.code;
            return (
              <g
                key={sec.code}
                className="cursor-pointer transition-all"
                onMouseEnter={() => onHoverSection(sec.code)}
                onMouseLeave={() => onHoverSection(null)}
                onClick={() => onSelectSection(sec)}
              >
                <polygon
                  points={poly.points}
                  fill={isHovered ? 'rgba(234, 255, 59, 0.45)' : 'rgba(15, 23, 42, 0.02)'}
                  stroke={isHovered ? '#0f172a' : 'transparent'}
                  strokeWidth={isHovered ? 3 : 1}
                />
                {isHovered && (
                  <g transform={`translate(${poly.labelX}, ${poly.labelY})`}>
                    <rect
                      x={-68}
                      y={-15}
                      width={136}
                      height={30}
                      rx={15}
                      fill="#060911"
                      stroke="#eaff3b"
                      strokeWidth={1.8}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fill="#eaff3b"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {`${sec.displayNumber} · ${formatLkr(sec.priceLkr)}`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
