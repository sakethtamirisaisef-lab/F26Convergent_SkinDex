import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { tap } from '@/lib/haptics';
import { spring } from '@/lib/theme';

const AP = Animated.createAnimatedComponent(Pressable);

/** Every tappable thing in Skindex gives under the finger the same way. */
export function PressableScale({ style, scaleTo = 0.96, haptic = true, onPress, ...rest }:
  PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AP
      {...rest}
      onPressIn={(e) => { s.value = withSpring(scaleTo, spring); rest.onPressIn?.(e); }}
      onPressOut={(e) => { s.value = withSpring(1, spring); rest.onPressOut?.(e); }}
      onPress={(e) => { if (haptic) tap(); onPress?.(e); }}
      style={[style, a]}
    />
  );
}
