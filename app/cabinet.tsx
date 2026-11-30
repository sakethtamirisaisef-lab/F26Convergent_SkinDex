import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bottle } from '@/components/Bottle';
import { Button } from '@/components/Button';
import { NavBar } from '@/components/NavBar';
import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import type { Product, Recommended } from '@/lib/api';
import { colors, radius } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const open = (p: Product) => router.push({ pathname: '/product/[slug]', params: { slug: p.slug } });

export default function Cabinet() {
  const insets = useSafeAreaInsets();
  const products = useApi<Product[]>('/v1/products?featured=true');
  const recs = useApi<Recommended[]>('/v1/products/recommended?limit=4');
  const shelves = [0, 1, 2].map((s) => (products.data ?? []).filter((p) => p.shelf === s));

  return (
    <View style={{ flex: 1, backgroundColor: colors.sage }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ paddingHorizontal: 24 }}>
          <Txt v="title" color={colors.cream} style={{ maxWidth: 300 }}>Featured by our dermatology partners</Txt>
        </Animated.View>

        {!!recs.data?.length && (
          <>
            <Animated.View entering={FadeInDown.delay(80).duration(500)}>
              <Txt v="heading" color={colors.white} style={{ marginTop: 22, marginBottom: 10, paddingHorizontal: 24 }}>Picked for you</Txt>
            </Animated.View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}>
              {recs.data.map((p, i) => (
                <Animated.View key={p.id} entering={FadeInRight.delay(120 + i * 80).springify().damping(18)}>
                  <PressableScale onPress={() => open(p)} style={styles.rec} accessibilityLabel={`${p.brand} ${p.name}`}>
                    <Bottle product={p} height={78} />
                    <View style={{ flex: 1 }}>
                      <Txt v="small" color={colors.inkSoft}>{p.brand}</Txt>
                      <Txt v="label" numberOfLines={2}>{p.name}</Txt>
                      {p.reasons[0] ? <Txt v="small" color={colors.sageDeep} numberOfLines={1} style={{ marginTop: 4 }}>{p.reasons[0]}</Txt> : null}
                    </View>
                  </PressableScale>
                </Animated.View>
              ))}
            </ScrollView>
          </>
        )}

        <Animated.View entering={FadeInUp.delay(150).duration(600)} style={styles.cabinet}>
          {shelves.map((row, s) => (
            <View key={s} style={{ marginBottom: s < 2 ? 14 : 0 }}>
              <View style={styles.row}>
                {row.map((p, i) => (
                  <Animated.View key={p.id} entering={FadeInDown.delay(250 + s * 120 + i * 60).springify().damping(14)}>
                    <PressableScale onPress={() => open(p)} scaleTo={0.9} accessibilityLabel={`${p.brand} ${p.name}`} style={{ alignItems: 'center' }}>
                      <Bottle product={p} height={p.category === 'serum' || p.category === 'exfoliant' ? 84 : 100} />
                    </PressableScale>
                  </Animated.View>
                ))}
              </View>
              <View style={styles.plank} />
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)} style={{ paddingHorizontal: 24, marginTop: 20 }}>
          <Txt color={colors.white} style={{ textAlign: 'center', marginBottom: 12 }}>Tap a product to see what’s inside.</Txt>
          <Button kind="cream" title="Retake Skin Quiz" onPress={() => router.push('/quiz')} />
        </Animated.View>
        {products.error ? <Txt color={colors.cream} style={{ margin: 24 }}>{products.error}</Txt> : null}
      </ScrollView>
      <NavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  rec: { width: 236, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.cream },
  cabinet: { marginHorizontal: 18, marginTop: 24, padding: 16, paddingBottom: 18, borderRadius: radius.lg, backgroundColor: '#e8ddcd',
    borderWidth: 6, borderColor: '#d6c5ae' },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', minHeight: 104, paddingHorizontal: 4 },
  plank: { height: 12, borderRadius: 4, backgroundColor: '#c9b597', marginTop: -2,
    shadowColor: '#5b4a33', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
});
