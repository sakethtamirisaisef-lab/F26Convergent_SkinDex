import { Image } from 'expo-image';
import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import { colors, font, spring } from '@/lib/theme';

export const onboardingBg = require('../../assets/images/onboarding-bg.jpg');
export const BUTTON = '#4b6358';

/** Soft bubble photo behind both onboarding screens. */
export function OnboardingBackdrop() {
  return <Image source={onboardingBg} style={StyleSheet.absoluteFill} contentFit="cover" />;
}

const SEG = 3;
const SEG_W = 48;
const GAP = 3;

/**
 * Battery + three-segment line with a dropper that slides to the current step.
 * `from` → `to` animates on mount, so moving between screens feels like one filling bar.
 */
export function DropperProgress({ from, to }: { from: number; to: number }) {
  const p = useSharedValue(from);
  useEffect(() => {
    p.value = withDelay(250, withTiming(to, { duration: 700, easing: Easing.bezier(0.33, 0, 0.2, 1) }));
  }, [to, p]);
  const drop = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * (SEG_W + GAP) - GAP - 7 }] }));
  return (
    <View style={pg.wrap}>
      <Svg width={16} height={24} viewBox="0 0 16 24" style={{ marginRight: 2 }}>
        <Rect x={5.5} y={0.8} width={5} height={2.6} rx={0.8} fill={colors.sageDeep} />
        <Rect x={1.2} y={3.2} width={13.6} height={19.8} rx={1.8} fill="none" stroke={colors.sageDeep} strokeWidth={1.6} />
      </Svg>
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {Array.from({ length: SEG }).map((_, i) => <Seg key={i} i={i} p={p} />)}
      </View>
      <Animated.View style={[pg.dropper, drop]}>
        <Svg width={14} height={34} viewBox="0 0 14 34" fill="none">
          <Rect x={4} y={0.6} width={6} height={9} rx={2.4} fill={colors.sageDeep} />
          <Rect x={3} y={9.2} width={8} height={2.2} rx={0.8} fill={colors.sageDeep} />
          <Path d="M5 11.6h4v13.2l-2 3.6-2-3.6z" stroke={colors.sageDeep} strokeWidth={1.3} strokeLinejoin="round" />
          <Path d="M7 30.6c.9 1 .9 2.4 0 2.6-.9-.2-.9-1.6 0-2.6z" fill={colors.sage} />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Seg({ i, p }: { i: number; p: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, p.value - i)) * 100}%` }));
  return (
    <View style={pg.track}>
      <Animated.View style={[pg.fill, fill]} />
    </View>
  );
}

const pg = StyleSheet.create({
  wrap: { alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', height: 46, marginLeft: -8 },
  track: { width: SEG_W, height: 3.5, borderRadius: 2, backgroundColor: '#dfe5df', overflow: 'hidden', marginBottom: 1 },
  fill: { height: '100%', backgroundColor: colors.sage, borderRadius: 2 },
  dropper: { position: 'absolute', left: 18, bottom: 6 },
});

/** Outline circle that fills with a sage dot when chosen. */
export function Radio({ on, size = 19 }: { on: boolean; size?: number }) {
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => { s.value = withSpring(on ? 1 : 0, spring); }, [on, s]);
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: s.value }));
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: on ? colors.sageDeep : '#22302c',
      alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ width: size - 8, height: size - 8, borderRadius: size, backgroundColor: colors.sageDeep }, dot]} />
    </View>
  );
}

export function ContinueButton({ onPress, busy, style }: { onPress: () => void; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel="Continue"
      style={[cb.btn, busy && { opacity: 0.7 }, style]}>
      <Txt style={cb.label} color={colors.cream}>{busy ? 'Saving…' : 'Continue'}</Txt>
      <Svg width={52} height={16} viewBox="0 0 52 16" fill="none">
        <Path d="M1 8h49M43 1.5 50 8l-7 6.5" stroke={colors.cream} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </PressableScale>
  );
}

const cb = StyleSheet.create({
  btn: { alignSelf: 'center', width: 276, height: 52, borderRadius: 26, backgroundColor: BUTTON, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingLeft: 38, paddingRight: 30,
    shadowColor: '#1d2b26', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6 },
  label: { fontFamily: font.medium, fontSize: 21, lineHeight: 28 },
});

export const heading = { fontFamily: font.semibold, fontSize: 34, lineHeight: 50, letterSpacing: -0.2, color: '#4a6258' } as const;
