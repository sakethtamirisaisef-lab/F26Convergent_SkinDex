import React from 'react';
import { View } from 'react-native';

import { colors, font } from '@/lib/theme';
import { Txt } from './Txt';

export const COND_COLORS: Record<string, string> = {
  Acne: '#d98c6f', Eczema: '#6f9cc4', Rosacea: '#d47585', Psoriasis: '#9384c2',
  Hyperpigmentation: '#bf9a62', 'Sensitive Skin': '#6fa58b', 'Dry Skin': '#a8916f', 'Oily Skin': '#5fa3a0',
};
export const colorFor = (p: { conditions: string[] }) => COND_COLORS[p.conditions[0]] ?? colors.sage;

/** Initial on a circle colored by the person's first skin topic. */
export function Avatar({ p, size = 44 }: { p: { handle: string; conditions: string[] }; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(p), alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' }}>
      <Txt style={{ fontFamily: font.semibold, fontSize: size * 0.42, lineHeight: size * 0.55 }} color="#fff">{p.handle.slice(0, 1).toUpperCase()}</Txt>
    </View>
  );
}
