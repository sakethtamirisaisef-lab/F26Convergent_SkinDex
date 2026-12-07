import React, { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { colors, font, radius } from '@/lib/theme';
import { PressableScale } from './PressableScale';
import { Txt } from './Txt';

type Kind = 'primary' | 'ghost' | 'cream' | 'quiet';

function Dot({ i, color }: { i: number; color: string }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(i * 120, withRepeat(withSequence(withTiming(-4, { duration: 260 }), withTiming(0, { duration: 260 })), -1));
  }, [i, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginHorizontal: 3 }, a]} />;
}

export function Button({ title, onPress, kind = 'primary', loading, disabled, style, icon }: {
  title: string; onPress?: () => void; kind?: Kind; loading?: boolean; disabled?: boolean; style?: ViewStyle; icon?: React.ReactNode;
}) {
  const k = kinds[kind];
  return (
    <PressableScale
      onPress={loading || disabled ? undefined : onPress}
      style={[styles.base, k.box, (disabled) && { opacity: 0.45 }, style]}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
    >
      {loading ? (
        <View style={{ flexDirection: 'row' }}>{[0, 1, 2].map((i) => <Dot key={i} i={i} color={k.text} />)}</View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {icon}
          <Txt style={{ fontFamily: font.medium, fontSize: kind === 'quiet' ? 15 : 17 }} color={k.text}>{title}</Txt>
        </View>
      )}
    </PressableScale>
  );
}

const kinds: Record<Kind, { box: ViewStyle; text: string }> = {
  primary: { box: { backgroundColor: colors.sageDeep, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 }, text: colors.white },
  cream: { box: { backgroundColor: colors.cream }, text: colors.sageDeep },
  ghost: { box: { borderWidth: 1.2, borderColor: colors.sage }, text: colors.sageDeep },
  quiet: { box: { height: 40 }, text: colors.white },
};

const styles = StyleSheet.create({
  base: { height: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
});
