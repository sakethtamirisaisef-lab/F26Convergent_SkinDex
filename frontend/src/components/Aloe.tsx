import React, { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '@/lib/theme';

// Leaf layout, centre-out. Each check-in feeds the newest leaf; every 5 grows a full one.
const SLOTS = [
  { a: -6, h: 1.0 }, { a: 15, h: 0.92 }, { a: -27, h: 0.86 }, { a: 33, h: 0.8 },
  { a: -45, h: 0.72 }, { a: 50, h: 0.66 }, { a: -60, h: 0.58 }, { a: 64, h: 0.54 }, { a: 4, h: 0.78 },
];

function Leaf({ slot, grow, index, height, base }: { slot: typeof SLOTS[number]; grow: number; index: number; height: number; base: number }) {
  const gid = `leaf${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const s = useSharedValue(0);
  const sway = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    s.value = withDelay(150 + index * 90, withSpring(grow, { damping: 12, stiffness: 90 }));
    if (!reduce) {
      sway.value = withDelay(index * 230, withRepeat(withSequence(
        withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: 2600, easing: Easing.inOut(Easing.sin) })), -1, true));
    }
  }, [grow, index, reduce, s, sway]);
  const h = height * slot.h;
  const w = h * 0.3;
  const a = useAnimatedStyle(() => ({
    transform: [{ rotate: `${slot.a + sway.value * 1.6}deg` }, { scaleY: s.value }, { scaleX: 0.6 + 0.4 * s.value }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', bottom: base, left: '50%', marginLeft: -w / 2, width: w, height: h,
      transformOrigin: 'bottom' }, a]}>
      <Svg width={w} height={h} viewBox="0 0 30 100">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={colors.sage} />
            <Stop offset="1" stopColor={colors.leaf} />
          </LinearGradient>
        </Defs>
        <Path d="M15 100 C1 74 3 30 15 0 C27 30 29 74 15 100 Z" fill={`url(#${gid})`} />
        <Path d="M15 96 L15 12" stroke={colors.sageDeep} strokeOpacity={0.25} strokeWidth={1.4} />
        <Circle cx={10} cy={62} r={1.6} fill={colors.cream} opacity={0.75} />
        <Circle cx={20} cy={46} r={1.4} fill={colors.cream} opacity={0.75} />
        <Circle cx={11} cy={34} r={1.2} fill={colors.cream} opacity={0.75} />
      </Svg>
    </Animated.View>
  );
}

export const POTS = { cream: [colors.cream, colors.mistDeep], terracotta: ['#d9895f', '#b96c47'], gold: ['#e8c766', '#c9a43e'] } as const;
export type PotKind = keyof typeof POTS;

export function Aloe({ leaves, partial, size = 120, pot = 'cream', bloom = false }:
  { leaves: number; partial: number; size?: number; pot?: PotKind; bloom?: boolean }) {
  // three starter leaves so a new user's plant isn't bare, then one per completed set of check-ins
  const full = Math.min(3 + leaves, SLOTS.length - 1);
  const potH = size * 0.36;
  const leafH = size * 0.62;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`Aloe with ${leaves} grown leaves`}>
      {SLOTS.slice(0, full + 1).map((slot, i) => (
        <Leaf key={i} slot={slot} index={i} height={leafH} base={potH - 4}
          grow={i < full ? 1 : Math.max(0.12, partial)} />
      ))}
      {bloom && (
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <Path d="M52 70 C54 45 58 28 62 10" stroke={colors.sage} strokeWidth={2} fill="none" />
          {[0, 1, 2, 3, 4].map((i) => <Circle key={i} cx={61 + (i % 2) * 3} cy={10 + i * 4} r={2.6} fill="#e98a4a" />)}
        </Svg>
      )}
      <Svg width={size} height={potH} viewBox="0 0 100 36" style={{ position: 'absolute', bottom: 0 }}>
        <Path d="M16 6 L84 6 L76 34 Q75 36 72 36 L28 36 Q25 36 24 34 Z" fill={POTS[pot][0]} />
        <Rect x={12} y={0} width={76} height={9} rx={4} fill={POTS[pot][1]} />
        <Path d="M22 16 L78 16" stroke={colors.line} strokeWidth={1.2} />
      </Svg>
    </View>
  );
}
