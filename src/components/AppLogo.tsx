import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Circle, Line, Defs, ClipPath } from 'react-native-svg';
import { Colors } from '../theme';

interface Props {
  size?: number;
  showText?: boolean;
  textColor?: string;
}

export default function AppLogo({ size = 40, showText = true, textColor }: Props) {
  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <Defs>
          {/* Clip region = inside the lens circle */}
          <ClipPath id="lensClip">
            <Circle cx={24} cy={22} r={10.5} />
          </ClipPath>
        </Defs>

        {/* Background: flat deep ink, no gradient */}
        <Rect x={0} y={0} width={56} height={56} rx={13} fill="#1B2E4A" />

        {/* Cross-stitch grid inside the lens, clipped to the circle */}
        <Line x1={13} y1={17} x2={35} y2={17} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />
        <Line x1={13} y1={22} x2={35} y2={22} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />
        <Line x1={13} y1={27} x2={35} y2={27} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />
        <Line x1={19} y1={11} x2={19} y2={33} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />
        <Line x1={24} y1={11} x2={24} y2={33} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />
        <Line x1={29} y1={11} x2={29} y2={33} stroke="rgba(255,255,255,0.30)" strokeWidth={0.9} strokeDasharray="2.2,1.6" clipPath="url(#lensClip)" />

        {/* Lens ring */}
        <Circle cx={24} cy={22} r={11} fill="rgba(255,255,255,0.04)" stroke="white" strokeWidth={2.5} />

        {/* Handle — thread copper */}
        <Line x1={33} y1={31} x2={44} y2={42} stroke="#C4763B" strokeWidth={3.5} strokeLinecap="round" />
        <Circle cx={44.5} cy={42.5} r={2} fill="#C4763B" />
      </Svg>

      {showText && (
        <View style={styles.textWrap}>
          <Text style={[styles.wordStitch, { fontSize: size * 0.42, color: textColor ?? Colors.textPrimary }]}>
            Stitch
          </Text>
          <Text style={[styles.wordLens, { fontSize: size * 0.42, color: textColor ?? Colors.accent }]}>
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
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  wordLens: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
