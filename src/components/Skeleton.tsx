import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { Colors, Radius } from '../theme';

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: object;
}

export function Skeleton({ width = '100%', height = 16, radius = 8, style }: SkeletonProps) {
  const anim = useSharedValue(0);

  useEffect(() => {
    anim.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [anim]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: interpolate(anim.value, [0, 1], [0.35, 0.8]),
  }));

  return (
    <Animated.View
      style={[
        { width: width as never, height, borderRadius: radius, backgroundColor: Colors.border },
        animStyle,
        style,
      ]}
    />
  );
}

interface SkeletonCardProps {
  cardWidth: number;
}

export function SkeletonCard({ cardWidth }: SkeletonCardProps) {
  return (
    <View style={[styles.card, { width: cardWidth }]}>
      {/* Thumbnail area */}
      <Skeleton height={110} radius={Radius.md} style={styles.thumbSkeleton} />

      {/* Color dots row */}
      <View style={styles.dotsRow}>
        {[0, 1, 2, 3].map(i => (
          <Skeleton key={i} width={14} height={14} radius={7} />
        ))}
      </View>

      {/* File name */}
      <Skeleton width="80%" height={13} radius={4} style={styles.nameSkeleton} />
      <Skeleton width="55%" height={11} radius={4} style={styles.metaSkeleton} />
      <Skeleton width="35%" height={10} radius={4} style={styles.dateSkeleton} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 12,
  },
  thumbSkeleton:  { marginBottom: 10 },
  dotsRow:        { flexDirection: 'row', gap: 5, marginBottom: 10 },
  nameSkeleton:   { marginBottom: 6 },
  metaSkeleton:   { marginBottom: 5 },
  dateSkeleton:   {},
});
