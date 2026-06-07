import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  GestureDetector,
  usePinchGesture,
  usePanGesture,
  useTapGesture,
  useSimultaneousGestures,
  useExclusiveGestures,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import type { ColorThread } from '../parsers/dstParser';

const THREAD_COLORS = [
  '#e63946', '#2196f3', '#4caf50', '#ff9800',
  '#9c27b0', '#00bcd4', '#ff5722', '#607d8b',
  '#f06292', '#26a69a',
];

// --- AnimatedPath ---
// Defined outside the component so it is never re-created on re-render.
// Reanimated.createAnimatedComponent wraps react-native-svg's Path so that
// animated props (like strokeWidth) can be driven directly from the UI thread.
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface ThreadPathProps {
  d: string;
  color: string;
  scaleVal: SharedValue<number>;
}

// One AnimatedPath per thread colour.
// useAnimatedProps runs a worklet on the UI thread that keeps strokeWidth
// inversely proportional to the current zoom level, so stitches stay
// 1 visual pixel wide at any zoom level.
function ThreadPath({ d, color, scaleVal }: ThreadPathProps) {
  const animatedProps = useAnimatedProps(() => ({
    strokeWidth: 1 / scaleVal.value,
  }));
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      d={d}
      stroke={color}
      fill="none"
    />
  );
}

// --- StitchCanvas ---

interface StitchCanvasProps {
  threads: ColorThread[];
  width: number;
  height: number;
}

export default function StitchCanvas({ threads, width, height }: StitchCanvasProps) {
  const paths = useMemo(() => {
    if (width === 0 || height === 0) { return []; }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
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
    if (rangeX === 0 || rangeY === 0 || !isFinite(rangeX)) { return []; }

    const padding = 8;
    const scale = Math.min(
      (width - padding * 2) / rangeX,
      (height - padding * 2) / rangeY,
    );

    const offsetX = (width - rangeX * scale) / 2;
    const offsetY = (height - rangeY * scale) / 2;

    const tx = (x: number) => offsetX + (x - minX) * scale;
    const ty = (y: number) => offsetY + (maxY - y) * scale;

    return threads.map(thread => {
      if (thread.stitches.length === 0) {
        return { d: '', color: thread.hexColor ?? THREAD_COLORS[thread.colorIndex % THREAD_COLORS.length] };
      }
      const parts = new Array<string>(thread.stitches.length);
      const first = thread.stitches[0];
      parts[0] = `M ${tx(first.x).toFixed(1)} ${ty(first.y).toFixed(1)}`;
      for (let i = 1; i < thread.stitches.length; i++) {
        const s = thread.stitches[i];
        parts[i] = s.isMove
          ? `M ${tx(s.x).toFixed(1)} ${ty(s.y).toFixed(1)}`
          : `L ${tx(s.x).toFixed(1)} ${ty(s.y).toFixed(1)}`;
      }
      return {
        d: parts.join(' '),
        color: thread.hexColor ?? THREAD_COLORS[thread.colorIndex % THREAD_COLORS.length],
      };
    });
  }, [threads, width, height]);

  // --- Shared values ---
  const scaleVal = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTX = useSharedValue(0);
  const savedTY = useSharedValue(0);

  // --- Gestures (JS-thread callbacks, no 'worklet' directive) ---
  const pinchGesture = usePinchGesture({
    onUpdate: (e) => {
      scaleVal.value = Math.max(0.5, Math.min(savedScale.value * e.scale, 20));
    },
    onFinalize: () => {
      savedScale.value = scaleVal.value;
    },
  });

  const panGesture = usePanGesture({
    onUpdate: (e) => {
      translateX.value = savedTX.value + e.translationX;
      translateY.value = savedTY.value + e.translationY;
    },
    onFinalize: () => {
      savedTX.value = translateX.value;
      savedTY.value = translateY.value;
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onFinalize: () => {
      scaleVal.value = withSpring(1);
      savedScale.value = 1;
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      savedTX.value = 0;
      savedTY.value = 0;
    },
  });

  // Separate the simultaneous composition into its own variable first
  // (avoids calling a hook inside another hook's argument list)
  const zoomAndPan = useSimultaneousGestures(pinchGesture, panGesture);
  const gesture = useExclusiveGestures(doubleTap, zoomAndPan);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scaleVal.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height, overflow: 'hidden' }}>
        <Animated.View style={[{ width, height }, animatedStyle]}>
          <Svg width={width} height={height}>
            {paths.map((p, i) => (
              // ThreadPath keeps stroke visually 1px wide at any zoom level
              <ThreadPath
                key={i}
                d={p.d}
                color={p.color}
                scaleVal={scaleVal}
              />
            ))}
          </Svg>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
