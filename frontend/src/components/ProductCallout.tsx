// The speech-bubble product card from the design: a white card with a line pointing at the product.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import type { Product } from '@/lib/api';
import { colors, font } from '@/lib/theme';
import { Button } from './Button';
import { ProductArt } from './ProductArt';
import { Txt } from './Txt';

export type Anchor = { x: number; top: number; bottom: number };

const CARD_H = 330;
const GAP = 34;

export function ProductCallout({ product, anchor, area, inCabinet, busy, onToggle, onClose, actionLabel }: {
  product: Product;
  anchor: Anchor;                       // product position inside `area`
  area: { width: number; height: number; topRoom: number; maxBottom: number }; // maxBottom: lowest visible y (above the nav bar)
  inCabinet: boolean;
  busy?: boolean;
  onToggle: () => void;
  onClose: () => void;
  actionLabel?: string;
}) {
  // open on whichever side has room on screen; prefer below
  const roomBelow = area.maxBottom - (anchor.bottom + GAP);
  const roomAbove = anchor.top - GAP + area.topRoom - 8;
  const below = roomBelow >= CARD_H || (roomAbove < CARD_H && roomBelow > roomAbove);
  const cardTop = below
    ? anchor.bottom + GAP
    : Math.max(-area.topRoom + 8, anchor.top - GAP - CARD_H);
  const lineFromY = below ? anchor.bottom - 4 : anchor.top + 4;
  const lineToY = below ? cardTop + 2 : cardTop + CARD_H - 2;
  const lineToX = Math.min(Math.max(anchor.x + (below ? 8 : 12), 70), area.width - 70);

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: -area.topRoom, height: area.height + area.topRoom + 40 }} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={StyleSheet.absoluteFill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(28,42,36,0.12)' }]} onPress={onClose}
          accessibilityRole="button" accessibilityLabel="Close product details" />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(80).duration(220)} exiting={FadeOut.duration(120)} pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, top: area.topRoom, height: area.height + 40 }}>
        <Svg width={area.width} height={area.height + 40}>
          <Line x1={anchor.x} y1={lineFromY} x2={lineToX} y2={lineToY} stroke="#fff" strokeWidth={3.5} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View entering={ZoomIn.springify().damping(17).stiffness(190)} exiting={ZoomOut.duration(150)}
        style={[styles.card, { top: cardTop + area.topRoom, minHeight: CARD_H }]}
        accessibilityViewIsModal>
        <Pressable onPress={onClose} hitSlop={12} style={styles.x} accessibilityRole="button" accessibilityLabel="Close">
          <Svg width={14} height={14} viewBox="0 0 14 14"><Path d="M2 2l10 10M12 2L2 12" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" /></Svg>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ width: 80, alignItems: 'center', justifyContent: 'flex-start' }}>
            <ProductArt product={product} height={108} />
          </View>
          <View style={{ flex: 1, paddingRight: 18 }}>
            <Txt style={{ fontFamily: font.semibold, fontSize: 13, letterSpacing: 1.6, textTransform: 'uppercase' }} color={colors.clay}>
              {product.brand}
            </Txt>
            <Txt style={{ fontFamily: font.semibold, fontSize: 20, lineHeight: 25, marginTop: 2 }} color={colors.sage}>{product.name}</Txt>
            <Txt v="small" style={{ marginTop: 4 }}>{product.short_name}</Txt>
            {product.size ? <Txt v="small">{product.size}</Txt> : null}
          </View>
        </View>
        <Txt v="small" style={{ marginTop: 12, fontSize: 13.5, lineHeight: 20 }}>{product.description}</Txt>
        {product.key_ingredients.length > 0 && (
          <Txt v="small" style={{ marginTop: 10, fontSize: 13.5 }}>
            <Txt v="label" color={colors.sage}>Key Ingredients:{'\n'}</Txt>
            {product.key_ingredients.join(', ')}
          </Txt>
        )}
        <Button title={actionLabel ?? (inCabinet ? 'In Your Cabinet  ✓' : 'Add to Your Cabinet')} kind={inCabinet ? 'ghost' : 'primary'}
          onPress={onToggle} loading={busy} style={{ marginTop: 16, height: 44 }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', left: 0, right: 0, backgroundColor: '#fff', borderRadius: 40, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 18,
    shadowColor: '#1c2a24', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  x: { position: 'absolute', right: 18, top: 18, zIndex: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.mist,
    alignItems: 'center', justifyContent: 'center' },
});
