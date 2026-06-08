import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Rect, Circle, Line, Path, Defs, LinearGradient, Stop, Ellipse,
} from 'react-native-svg';
import { Colors } from '../theme';

interface Props {
  size?: number;
  showText?: boolean;
  textColor?: string;
}

export default function AppLogo({ size = 40, showText = true, textColor }: Props) {
  return (
    <View style={styles.row}>
      {/* Square icon with embroidery-hoop + lens + needle motif */}
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <Defs>
          <LinearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6366F1" />
            <Stop offset="1" stopColor="#4338CA" />
          </LinearGradient>
        </Defs>

        {/* Background rounded square */}
        <Rect x={0} y={0} width={56} height={56} rx={14} fill="url(#bgGrad)" />

        {/* Subtle embroidery grid lines */}
        <Line x1={14} y1={8}  x2={14} y2={48} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <Line x1={28} y1={8}  x2={28} y2={48} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <Line x1={42} y1={8}  x2={42} y2={48} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <Line x1={8}  y1={14} x2={48} y2={14} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <Line x1={8}  y1={28} x2={48} y2={28} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <Line x1={8}  y1={42} x2={48} y2={42} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />

        {/* Cross-stitch X marks in lower-right area */}
        <Line x1={28} y1={28} x2={42} y2={42} stroke="rgba(255,255,255,0.18)" strokeWidth={1.2} />
        <Line x1={42} y1={28} x2={28} y2={42} stroke="rgba(255,255,255,0.18)" strokeWidth={1.2} />

        {/* Magnifying glass circle (lens) */}
        <Circle cx={24} cy={23} r={12} fill="none" stroke="white" strokeWidth={2.5} />

        {/* Lens handle */}
        <Line x1={33} y1={32} x2={45} y2={44} stroke="white" strokeWidth={3} strokeLinecap="round" />

        {/* Golden needle through the lens */}
        <Line x1={15} y1={32} x2={33} y2={14} stroke="#F59E0B" strokeWidth={2.2} strokeLinecap="round" />

        {/* Needle eye (oval at tip) */}
        <Ellipse
          cx={33} cy={14} rx={3.2} ry={1.8}
          fill="none" stroke="#F59E0B" strokeWidth={1.6}
          rotation={-45} originX={33} originY={14}
        />

        {/* Thread knot at needle tail */}
        <Circle cx={15} cy={32} r={2.2} fill="#F59E0B" />

        {/* Thread curve coming off needle */}
        <Path
          d="M 15 32 Q 10 38 12 44"
          stroke="#F59E0B" strokeWidth={1.4} fill="none" strokeLinecap="round"
          strokeDasharray="2,2"
        />
      </Svg>

      {showText && (
        <View style={styles.textWrap}>
          <Text style={[styles.wordStitch, { fontSize: size * 0.42, color: textColor ?? Colors.textPrimary }]}>
            Stitch
          </Text>
          <Text style={[styles.wordLens, { fontSize: size * 0.42, color: textColor ?? Colors.primary }]}>
            Lens
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordStitch: {
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  wordLens: {
    fontWeight: '700',
    letterSpacing: -0.4,
  },
});
