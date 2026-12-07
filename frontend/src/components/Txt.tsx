import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, font } from '@/lib/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'label';
const styles: Record<Variant, TextStyle> = {
  display: { fontFamily: font.medium, fontSize: 31, lineHeight: 40, letterSpacing: -0.4 },
  title: { fontFamily: font.medium, fontSize: 26, lineHeight: 33, letterSpacing: -0.3 },
  heading: { fontFamily: font.medium, fontSize: 18, lineHeight: 25 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
};

export function Txt({ v = 'body', color = colors.ink, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[styles[v], { color }, style]} />;
}
