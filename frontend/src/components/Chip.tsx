import React, { useEffect } from 'react';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { colors, font, spring } from '@/lib/theme';
import { PressableScale } from './PressableScale';

export function Chip({ label, selected, onPress, size = 'md' }: {
  label: string; selected: boolean; onPress: () => void; size?: 'sm' | 'md';
}) {
  const p = useSharedValue(selected ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    p.value = withTiming(selected ? 1 : 0, { duration: 220 });
    if (selected) { pop.value = 1.08; pop.value = withSpring(1, spring); }
  }, [selected, p, pop]);
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], ['rgba(255,255,255,0)', colors.sage]),
    borderColor: interpolateColor(p.value, [0, 1], [colors.line, colors.sage]),
    transform: [{ scale: pop.value }],
  }));
  const txt = useAnimatedStyle(() => ({ color: interpolateColor(p.value, [0, 1], [colors.ink, colors.white]) }));
  const sm = size === 'sm';
  return (
    <PressableScale onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={label}>
      <Animated.View style={[{ borderWidth: 1.2, borderRadius: 999, paddingHorizontal: sm ? 12 : 15, paddingVertical: sm ? 5 : 8 }, box]}>
        <Animated.Text style={[{ fontFamily: selected ? font.medium : font.regular, fontSize: sm ? 12.5 : 14 }, txt]}>{label}</Animated.Text>
      </Animated.View>
    </PressableScale>
  );
}
