import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/lib/theme';
import { Txt } from './Txt';

const STEPS = ['Photo', 'Check-in', 'Save'];

function Step({ label, state, i }: { label: string; state: 'done' | 'active' | 'todo'; i: number }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withDelay(200 + i * 120, withTiming(state === 'todo' ? 0 : 1, { duration: 500 }));
  }, [state, i, fill]);
  const a = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <View style={{ height: 8, alignSelf: 'stretch', borderRadius: 4, backgroundColor: colors.white, overflow: 'hidden' }}>
        <Animated.View style={[{ height: '100%', borderRadius: 4, backgroundColor: colors.sage }, a]} />
      </View>
      <Txt v="small" color={state === 'todo' ? colors.inkSoft : colors.ink} style={{ fontSize: 12 }}>{label}</Txt>
    </View>
  );
}

export function ScreenHeader({ title, step, onBack, dark }: { title: string; step?: number; onBack?: () => void; dark?: boolean }) {
  return (
    <View style={{ paddingHorizontal: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 48 }}>
        <Pressable onPress={onBack ?? (() => router.back())} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 44 }}>
          <Svg width={26} height={26} viewBox="0 0 26 26" fill="none" stroke={dark ? colors.cream : colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M22 13H4M11 6l-7 7 7 7" />
          </Svg>
        </Pressable>
        <Txt v="title" color={colors.sage} style={{ flex: 1, textAlign: 'center', marginRight: 44 }}>{title}</Txt>
      </View>
      {step !== undefined && (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, paddingHorizontal: 20 }}>
          {STEPS.map((s, i) => <Step key={s} label={s} i={i} state={i < step ? 'done' : i === step ? 'active' : 'todo'} />)}
        </View>
      )}
    </View>
  );
}
