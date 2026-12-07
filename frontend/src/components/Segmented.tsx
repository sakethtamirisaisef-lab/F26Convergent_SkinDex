import React, { useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { tap } from '@/lib/haptics';
import { colors, font, spring } from '@/lib/theme';

/** Pill that slides between options (how does your skin feel?). */
export function Segmented({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  const [boxes, setBoxes] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useRef(false);
  const target = boxes[value];
  useEffect(() => {
    if (!target) return;
    if (!placed.current) { x.value = target.x; w.value = target.w; placed.current = true; return; }
    x.value = withSpring(target.x, spring);
    w.value = withSpring(target.w, spring);
  }, [target?.x, target?.w, x, w]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value }));
  const onLayout = (o: string) => (e: LayoutChangeEvent) => {
    const { x: ox, width } = e.nativeEvent.layout;
    setBoxes((b) => ({ ...b, [o]: { x: ox, w: width } }));
  };
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup">
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 16, backgroundColor: colors.sage }, pill]} />
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onLayout={onLayout(o)} onPress={() => { tap(); onChange(o); }} accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{ flex: o.length > 8 ? 1.45 : 1, height: 32, borderRadius: 16, borderWidth: 1, borderColor: on ? 'transparent' : colors.sage,
              alignItems: 'center', justifyContent: 'center' }}>
            <Animated.Text style={{ fontFamily: on ? font.medium : font.regular, fontSize: 13, color: on ? colors.white : colors.sage }}>{o}</Animated.Text>
          </Pressable>
        );
      })}
    </View>
  );
}
