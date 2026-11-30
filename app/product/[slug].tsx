// Product details as a bottom sheet over the cabinet.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Bottle } from '@/components/Bottle';
import { Button } from '@/components/Button';
import { Txt } from '@/components/Txt';
import { api, type Product } from '@/lib/api';
import { success } from '@/lib/haptics';
import { colors, radius } from '@/lib/theme';

export default function ProductSheet() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const [p, setP] = useState<Product | null>(null);
  const [inCab, setInCab] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    Promise.all([api<Product>(`/v1/products/${slug}`), api<Product[]>('/v1/cabinet')]).then(([prod, cab]) => {
      setP(prod);
      setInCab(cab.some((c) => c.id === prod.id));
    }).catch(() => {});
  }, [slug]);

  const close = () => { setOpen(false); setTimeout(() => router.back(), 220); };

  async function toggle() {
    if (!p) return;
    setBusy(true);
    try {
      if (inCab) await api(`/v1/cabinet/${p.id}`, { method: 'DELETE' });
      else { await api('/v1/cabinet', { method: 'POST', json: { product_id: p.id } }); success(); }
      setInCab(!inCab);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      {open && <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
      </Animated.View>}
      {open && p && (
        <Animated.View entering={SlideInDown.springify().damping(20).stiffness(170)} exiting={SlideOutDown.duration(220)}
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.grab} />
          <Pressable onPress={close} hitSlop={12} style={styles.x} accessibilityRole="button" accessibilityLabel="Close">
            <Svg width={16} height={16} viewBox="0 0 16 16"><Path d="M2 2l12 12M14 2L2 14" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" /></Svg>
          </Pressable>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
              <View style={styles.art}><Bottle product={p} height={120} /></View>
              <View style={{ flex: 1 }}>
                <Txt v="label" color={colors.inkSoft}>{p.brand}</Txt>
                <Txt v="heading" color={colors.sage} style={{ fontSize: 21, lineHeight: 27 }}>{p.name}</Txt>
                {p.size ? <Txt v="small" color={colors.inkSoft} style={{ marginTop: 2 }}>{p.size}</Txt> : null}
              </View>
            </View>
            <Txt style={{ marginTop: 16 }}>{p.description}</Txt>
            {p.key_ingredients.length > 0 && <>
              <Txt v="label" color={colors.sage} style={styles.h}>Key ingredients</Txt>
              <View style={styles.tags}>{p.key_ingredients.map((k) => <View key={k} style={styles.tag}><Txt v="small">{k}</Txt></View>)}</View>
            </>}
            {p.goals.length > 0 && <>
              <Txt v="label" color={colors.sage} style={styles.h}>Good for</Txt>
              <View style={styles.tags}>{p.goals.map((k) => <View key={k} style={styles.tag}><Txt v="small">{k}</Txt></View>)}</View>
            </>}
            <Button title={inCab ? 'In my cabinet' : 'Add to my cabinet'} kind={inCab ? 'ghost' : 'primary'} onPress={toggle} loading={busy}
              style={{ marginTop: 22 }} />
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(28,42,36,0.38)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '82%', backgroundColor: colors.cream,
    borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 24, paddingTop: 12 },
  grab: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 16 },
  x: { position: 'absolute', right: 20, top: 18, zIndex: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.mist,
    alignItems: 'center', justifyContent: 'center' },
  art: { width: 110, height: 140, borderRadius: radius.md, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  h: { marginTop: 18, marginBottom: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: colors.mist },
});
