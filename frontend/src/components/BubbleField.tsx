// Soft soap bubbles drifting behind the skin log, like the design's background. Decorative only.
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useId } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

function Bubble({ size, x, y, delay, drift }: { size: number; x: number; y: number; delay: number; drift: number }) {
  const t = useSharedValue(0);
  const reduce = useReducedMotion();
  const id = `b${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  useEffect(() => {
    if (reduce) return;
    t.value = withDelay(delay, withRepeat(withSequence(
      withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 7000, easing: Easing.inOut(Easing.sin) })), -1));
  }, [delay, reduce, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -drift * t.value }, { translateX: drift * 0.4 * t.value }, { scale: 1 + 0.03 * t.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, a]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0.72" stopColor="#ffffff" stopOpacity={0} />
            <Stop offset="0.93" stopColor="#7f9c8f" stopOpacity={0.28} />
            <Stop offset="1" stopColor="#5c7a6d" stopOpacity={0.4} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={49} fill={`url(#${id})`} />
        <Path d="M24 30 A32 32 0 0 1 44 16" stroke="#fff" strokeOpacity={0.75} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        <Path d="M74 78 A32 32 0 0 1 60 84" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

export function BubbleField() {
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={['#e7eee8', '#eef1eb', '#f4f6f1']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <Bubble size={width * 0.62} x={width * 0.18} y={150} delay={0} drift={14} />
      <Bubble size={width * 0.34} x={width * 0.72} y={360} delay={1200} drift={18} />
      <Bubble size={width * 0.22} x={width * 0.05} y={520} delay={600} drift={12} />
      <Bubble size={width * 0.48} x={width * 0.55} y={620} delay={1800} drift={16} />
      <Bubble size={width * 0.16} x={width * 0.82} y={90} delay={900} drift={10} />
    </View>
  );
}
