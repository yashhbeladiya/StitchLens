import React, { useMemo } from 'react';
import { View, useWindowDimensions, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ColorThread } from '../parsers/dstParser';

// Default colour palette — used because DST files don't store actual thread colours.
// One colour per thread segment, cycling through the list if there are more threads than colours.
const THREAD_COLORS = [
  '#e63946', // red
  '#2196f3', // blue
  '#4caf50', // green
  '#ff9800', // orange
  '#9c27b0', // purple
  '#00bcd4', // cyan
  '#ff5722', // deep orange
  '#607d8b', // slate
  '#f06292', // pink
  '#26a69a', // teal
];

interface StitchCanvasProps {
  threads: ColorThread[];
}

export default function StitchCanvas({ threads }: StitchCanvasProps) {
  const { width } = useWindowDimensions();
  const canvasWidth = width - 32; // 16dp padding on each side

  // useMemo caches this entire computation.
  // It only reruns when `threads` or `canvasWidth` changes.
  const { paths, svgHeight } = useMemo(() => {
    // --- Step 1: find the bounding box across all threads ---
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const thread of threads) {
      for (const s of thread.stitches) {
        if (s.x < minX) { minX = s.x; }
        if (s.x > maxX) { maxX = s.x; }
        if (s.y < minY) { minY = s.y; }
        if (s.y > maxY) { maxY = s.y; }
      }
    }

    const rangeX = maxX - minX;
    const rangeY = maxY - minY;

    if (rangeX === 0 || rangeY === 0 || !isFinite(rangeX)) {
      return { paths: [], svgHeight: canvasWidth };
    }

    // --- Step 2: scale so the design fills the full canvas width ---
    // Using rangeX as the scale base ensures the design never appears
    // cramped to one side regardless of aspect ratio.
    const scale = canvasWidth / rangeX;
    const svgH = Math.round(rangeY * scale);

    // --- Step 3: coordinate transform functions ---
    // tx: shift so minX maps to 0, then scale to pixels
    const tx = (x: number) => Math.round((x - minX) * scale);
    // ty: flip Y axis (DST Y increases up; SVG Y increases down) then scale
    const ty = (y: number) => Math.round((maxY - y) * scale);

    // --- Step 4: build one SVG path string per thread ---
    const builtPaths = threads.map(thread => {
      if (thread.stitches.length === 0) {
        return { d: '', color: THREAD_COLORS[thread.colorIndex % THREAD_COLORS.length] };
      }

      const parts = new Array<string>(thread.stitches.length);
      const first = thread.stitches[0];
      parts[0] = `M ${tx(first.x)} ${ty(first.y)}`;
      for (let i = 1; i < thread.stitches.length; i++) {
        const s = thread.stitches[i];
        // isMove = true after a jump: lift the pen and move without drawing
        parts[i] = s.isMove
          ? `M ${tx(s.x)} ${ty(s.y)}`
          : `L ${tx(s.x)} ${ty(s.y)}`;
      }

      return {
        d: parts.join(' '),
        color: THREAD_COLORS[thread.colorIndex % THREAD_COLORS.length],
      };
    });

    return { paths: builtPaths, svgHeight: svgH };
  }, [threads, canvasWidth]);

  return (
    <View style={[styles.container, { height: svgHeight }]}>
      <Svg width={canvasWidth} height={svgHeight}>
        {paths.map((p, i) => (
          <Path
            key={i}
            d={p.d}
            stroke={p.color}
            strokeWidth={1.2}
            fill="none"
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
});
