import React, { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../theme';
import type { ThumbnailSegment } from '../store/RecentFilesStore';

interface Props {
  segments: ThumbnailSegment[];
  width: number;
  height: number;
  backgroundColor?: string;
}

const PADDING = 8;

export default function MiniCanvas({ segments, width, height, backgroundColor = Colors.background }: Props) {
  const pathMap = useMemo<Map<string, string>>(() => {
    const map = new Map<string, string>();
    // Guard: skip old-format data or empty arrays
    if (segments.length === 0 || !('x1' in segments[0])) { return map; }

    // Bounding box over all segment endpoints
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of segments) {
      if (s.x1 < minX) { minX = s.x1; }
      if (s.x1 > maxX) { maxX = s.x1; }
      if (s.y1 < minY) { minY = s.y1; }
      if (s.y1 > maxY) { maxY = s.y1; }
      if (s.x2 < minX) { minX = s.x2; }
      if (s.x2 > maxX) { maxX = s.x2; }
      if (s.y2 < minY) { minY = s.y2; }
      if (s.y2 > maxY) { maxY = s.y2; }
    }

    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;
    const drawW = width - PADDING * 2;
    const drawH = height - PADDING * 2;
    const scale = Math.min(drawW / rangeX, drawH / rangeY);
    const offX = PADDING + (drawW - rangeX * scale) / 2;
    const offY = PADDING + (drawH - rangeY * scale) / 2;

    function tx(v: number) { return (offX + (v - minX) * scale).toFixed(1); }
    function ty(v: number) { return (offY + (v - minY) * scale).toFixed(1); }

    // Group by color, then build one SVG path per color where EVERY segment
    // starts with its own M command — so no two segments are ever connected.
    // "Mx1,y1 Lx2,y2 Mx3,y3 Lx4,y4 ..." produces individual stitch lines.
    const buffers = new Map<string, string[]>();
    for (const seg of segments) {
      if (!buffers.has(seg.color)) { buffers.set(seg.color, []); }
      buffers.get(seg.color)!.push(`M${tx(seg.x1)},${ty(seg.y1)}L${tx(seg.x2)},${ty(seg.y2)}`);
    }

    for (const [color, parts] of buffers) {
      map.set(color, parts.join(' '));
    }

    return map;
  }, [segments, width, height]);

  return (
    <Svg width={width} height={height} style={{ backgroundColor }}>
      {Array.from(pathMap.entries()).map(([color, d]) => (
        <Path
          key={color}
          d={d}
          stroke={color}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}
