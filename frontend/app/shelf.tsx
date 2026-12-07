import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ContinueButton, DropperProgress, OnboardingBackdrop, Radio, heading } from '@/components/Onboarding';
import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import { api, type Product } from '@/lib/api';
import { success } from '@/lib/haptics';
import { productImages, shelfImages } from '@/lib/productArt';
import { colors, font } from '@/lib/theme';

// What we suggest before anyone types: the everyday products people most often already own.
const STARTERS: [string, string][] = [
  ['cerave-daily-moisturizing-lotion', 'Daily Moisturizing Lotion'],
  ['glow-recipe-niacinamide-drops', 'Watermelon Glow\nNiacinamide Dew Drops'],
  ['bubble-cosmic-silk-toner', 'Hydrating Milky Toner'],
  ['garnier-deep-pore-wash', 'Deep Pore\nFacial Cleanser'],
  ['tower-28-sos-gel-cleanser', 'Daily Balancing\nGel Cleanser'],
  ['the-ordinary-hyaluronic-acid-b5', '2% Hyaluronic\nAcid + B5'],
];
const LABELS = Object.fromEntries(STARTERS);

export default function Shelf() {
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState<Product[]>([]);
  const [owned, setOwned] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<Product[]>('/v1/products'), api<Product[]>('/v1/cabinet')])
      .then(([p, c]) => { setAll(p); const ids = new Set(c.map((x) => x.id)); setOwned(ids); setPicked(new Set(ids)); })
      .catch((e) => setError(e.message));
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const bySlug = new Map(all.map((p) => [p.slug, p]));
      return STARTERS.map(([s]) => bySlug.get(s)).filter(Boolean) as Product[];
    }
    return all.filter((p) => `${p.brand} ${p.name} ${p.short_name} ${p.category}`.toLowerCase().includes(q)).slice(0, 12);
  }, [all, query]);

  const toggle = (id: number) => setPicked((cur) => {
    const n = new Set(cur);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  async function done() {
    setBusy(true);
    setError('');
    try {
      for (const id of picked) if (!owned.has(id)) await api('/v1/cabinet', { method: 'POST', json: { product_id: id } });
      if (picked.size) success();
      router.replace('/cabinet');
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <OnboardingBackdrop />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DropperProgress from={2} to={3} />
        <Animated.Text entering={FadeInDown.duration(550)} style={[heading, styles.title]}>What's on your{'\n'}skincare shelf?</Animated.Text>

        <Animated.View entering={FadeInDown.delay(110).duration(520)} style={styles.search}>
          <Svg width={22} height={30} viewBox="0 0 22 30" fill="none">
            <Circle cx={10} cy={9.5} r={7.6} stroke="#fff" strokeWidth={2} />
            <Path d="M13.6 16.4 18.4 27.6a1.9 1.9 0 0 1-3.4 1.4L10.6 17.6" stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
          </Svg>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search for products" placeholderTextColor="rgba(255,255,255,0.92)"
            autoCorrect={false} style={[styles.searchInput, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        </Animated.View>

        <View style={styles.grid}>
          {shown.map((p, i) => {
            const on = picked.has(p.id);
            const img = shelfImages[p.slug] ?? productImages[p.slug];
            return (
              <Animated.View key={p.id} entering={FadeInDown.delay(200 + i * 70).duration(480)} layout={LinearTransition.springify().damping(20)}
                style={styles.cell}>
                <PressableScale onPress={() => toggle(p.id)} scaleTo={0.96} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                  accessibilityLabel={`${p.brand} ${p.name}`} style={[styles.card, on && styles.cardOn]}>
                  <View style={styles.radio}><Radio on={on} size={23} /></View>
                  <View style={styles.art}>
                    {img ? <Image source={img} style={{ width: '100%', height: '100%' }} contentFit="contain" /> : null}
                  </View>
                  <Txt style={styles.name} color="#43574f" numberOfLines={3}>{LABELS[p.slug] ?? p.name}</Txt>
                </PressableScale>
              </Animated.View>
            );
          })}
          {!shown.length && all.length > 0 && (
            <Animated.View entering={FadeIn} style={{ width: '100%', alignItems: 'center', paddingVertical: 30 }}>
              <Txt color={colors.inkSoft}>No match yet. Try a brand or product type.</Txt>
            </Animated.View>
          )}
        </View>

        {!!error && <Txt color={colors.clay} style={{ marginHorizontal: 32, marginTop: 6 }}>{error}</Txt>}
        <Animated.View entering={FadeInDown.delay(620).duration(500)}>
          <ContinueButton onPress={done} busy={busy} style={{ marginTop: 22 }} />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginLeft: 21, marginTop: 10, marginBottom: 14 },
  search: { marginHorizontal: 24, height: 50, borderRadius: 25, backgroundColor: '#6b8c7b', flexDirection: 'row', alignItems: 'center',
    paddingLeft: 20, gap: 12 },
  searchInput: { flex: 1, height: '100%', color: '#fff', fontFamily: font.regular, fontSize: 19, paddingTop: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 44, marginTop: 24, justifyContent: 'space-between', rowGap: 10 },
  cell: { width: '47%' },
  card: { height: 153, backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', paddingTop: 10, paddingHorizontal: 6,
    borderWidth: 2, borderColor: 'transparent',
    shadowColor: '#24342d', shadowOpacity: 0.18, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  cardOn: { borderColor: colors.sage },
  radio: { position: 'absolute', top: 9, left: 8, zIndex: 2 },
  art: { width: 96, height: 92 },
  name: { fontFamily: font.regular, fontSize: 11, lineHeight: 13.5, textAlign: 'center', marginTop: 6 },
});
