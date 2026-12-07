import { router, usePathname } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, spring } from '@/lib/theme';
import { PressableScale } from './PressableScale';

const TABS = [
  { href: '/profile', label: 'Profile' },
  { href: '/cabinet', label: 'Medicine cabinet' },
  { href: '/journey', label: 'Skin log' },
  { href: '/community', label: 'Community' },
] as const;
const SLOT = 72;

function Icon({ i, active }: { i: number; active: boolean }) {
  const c = colors.ink;
  if (i === 0) return (
    <Svg width={30} height={30} viewBox="0 0 30 30"><Circle cx={15} cy={15} r={13.5} fill={c} />
      <Circle cx={15} cy={12} r={5} fill={colors.cream} />
      <Path d="M6.5 24 C8.5 18.5 21.5 18.5 23.5 24" fill={colors.cream} /></Svg>);
  if (i === 1) return (
    <Svg width={26} height={30} viewBox="0 0 26 30"><Path d="M10 1 H17 V4 H13 V8 H10 Z" fill={c} />
      <Rect x={8} y={7} width={9} height={5} rx={1.5} fill={c} /><Rect x={4} y={12} width={17} height={18} rx={4} fill={c} /></Svg>);
  if (i === 3) return (
    <Svg width={34} height={30} viewBox="0 0 34 30"><Circle cx={11} cy={9} r={5.5} fill={c} /><Circle cx={24} cy={10} r={4.5} fill={c} />
      <Path d="M1 27c1-7 5.5-10 10-10s9 3 10 10z" fill={c} /><Path d="M19 27c.6-5.6 3.2-8.6 6.2-8.6S32 21 33 27z" fill={c} /></Svg>);
  return (
    <Svg width={28} height={30} viewBox="0 0 28 30"><Rect x={2} y={1} width={24} height={28} rx={4} fill={c} />
      <Rect x={7} y={8} width={14} height={2.6} rx={1.3} fill={colors.cream} />
      <Rect x={7} y={14} width={14} height={2.6} rx={1.3} fill={colors.cream} />
      <Rect x={7} y={20} width={9} height={2.6} rx={1.3} fill={colors.cream} /></Svg>);
}

export function NavBar() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const idx = Math.max(0, TABS.findIndex((t) => path.startsWith(t.href) || (t.href === '/journey' && path.startsWith('/aloe'))));
  const x = useSharedValue(idx * SLOT);
  useEffect(() => { x.value = withSpring(idx * SLOT, spring); }, [idx, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        <Animated.View style={[styles.indicator, ind]} />
        {TABS.map((t, i) => (
          <PressableScale key={t.href} style={styles.slot} accessibilityRole="tab" accessibilityLabel={t.label}
            accessibilityState={{ selected: i === idx }}
            onPress={() => { if (i !== idx) router.replace(t.href); }}>
            <Icon i={i} active={i === idx} />
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row', padding: 8, borderRadius: 999, backgroundColor: 'rgba(250,250,245,0.96)',
    shadowColor: '#1c2a24', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  indicator: { position: 'absolute', left: 8, top: 8, width: SLOT, height: 56, borderRadius: 28, backgroundColor: '#b9cbbf' },
  slot: { width: SLOT, height: 56, alignItems: 'center', justifyContent: 'center' },
});
