import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

/** The soap bubbles from the welcome art, drifting slowly. */
function Bubble({ size, x, y, delay, color }: { size: number; x: number; y: number; delay: number; color: string }) {
  const t = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    t.value = withDelay(delay, withRepeat(withSequence(
      withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.sin) })), -1));
  }, [delay, reduce, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * t.value }, { translateX: 3 * t.value }, { scale: 1 + 0.04 * t.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, a]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={47} stroke={color} strokeWidth={2.2} fill="none" />
        <Path d="M20 36 A33 33 0 0 1 38 19" stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

export function Bubbles({ color = '#fff', style }: { color?: string; style?: any }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Bubble size={43} x={0} y={0} delay={0} color={color} />
      <Bubble size={25} x={53} y={18} delay={700} color={color} />
      <Bubble size={20} x={30} y={43} delay={1300} color={color} />
    </View>
  );
}
