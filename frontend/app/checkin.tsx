import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ProductArt } from '@/components/ProductArt';
import { Button } from '@/components/Button';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Segmented } from '@/components/Segmented';
import { Txt } from '@/components/Txt';
import { api, todayISO, type Entry, type Product } from '@/lib/api';
import { success } from '@/lib/haptics';
import { colors, font, radius, spring } from '@/lib/theme';

const FEELS = ['Comfortable', 'Dry', 'Oily', 'Sensitive'];
const STARTERS = ['cetaphil-gentle-skin-cleanser', 'cerave-daily-moisturizing-lotion'];

function Check({ on }: { on: boolean }) {
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => { s.value = on ? withSpring(1, { ...spring, damping: 11 }) : withTiming(0, { duration: 150 }); }, [on, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: s.value }));
  return (
    <View style={[styles.check, !on && { backgroundColor: 'transparent', borderWidth: 1.6, borderColor: colors.ink }]}>
      <Animated.View style={a}>
        <Svg width={16} height={16} viewBox="0 0 16 16"><Path d="M3 8.5l3.2 3.2L13 4.5" stroke={colors.cream} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </Animated.View>
    </View>
  );
}

export default function CheckIn() {
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const insets = useSafeAreaInsets();
  const [feel, setFeel] = useState('Comfortable');
  const [note, setNote] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [used, setUsed] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [cab, all] = await Promise.all([api<Product[]>('/v1/cabinet'), api<Product[]>('/v1/products')]);
        const starters = STARTERS.map((s) => all.find((p) => p.slug === s)).filter(Boolean) as Product[];
        const list = [...starters.filter((s) => !cab.some((c) => c.id === s.id)), ...cab];
        const last = await api<{ items: Entry[] }>('/v1/entries?limit=1');
        const prev = last.items[0]?.products.map((p) => p.id);
        setProducts(list);
        setUsed(prev ? list.filter((p) => prev.includes(p.id)).map((p) => p.id) : list.slice(0, 2).map((p) => p.id));
      } catch {}
    })();
  }, []);

  async function save() {
    if (!uri) return router.replace('/scan');
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      if (Platform.OS === 'web') {
        form.append('photo', await (await fetch(uri)).blob(), 'checkin.jpg');
      } else {
        form.append('photo', { uri, name: 'checkin.jpg', type: 'image/jpeg' } as any);
      }
      form.append('feel', feel);
      form.append('note', note);
      form.append('local_date', todayISO());
      form.append('product_ids', used.join(','));
      const e = await api<Entry>('/v1/entries', { method: 'POST', body: form });
      success();
      router.replace({ pathname: '/entry/[id]', params: { id: e.id, fresh: '1' } });
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.mist }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Check-in" step={1} onBack={() => router.replace('/scan')} />

        <View style={{ paddingHorizontal: 20 }}>
          <Animated.View entering={FadeInDown.duration(450)} style={styles.photoRow}>
            {uri ? <Animated.View entering={ZoomIn.springify().damping(16)}><Image source={{ uri }} style={styles.thumb} contentFit="cover" /></Animated.View> : null}
            <View style={{ flex: 1, gap: 6 }}>
              <Txt v="heading">Today’s photo</Txt>
              <PressableScale onPress={() => router.replace('/scan')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLabel="Retake">
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.6} strokeLinecap="round">
                  <Path d="M4 10a8 8 0 0 1 14-4l2 2M20 4v4h-4M20 14a8 8 0 0 1-14 4l-2-2M4 20v-4h4" />
                </Svg>
                <Txt>Retake</Txt>
              </PressableScale>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(450)}>
            <Txt v="heading" style={styles.q}>How does your skin feel?</Txt>
            <Segmented options={FEELS} value={feel} onChange={setFeel} />
          </Animated.View>

          {products.length > 0 && (
            <Animated.View entering={FadeInDown.delay(200).duration(450)}>
              <Txt v="heading" style={styles.q}>What have you been using?</Txt>
              {products.map((p) => {
                const on = used.includes(p.id);
                return (
                  <PressableScale key={p.id} onPress={() => setUsed(on ? used.filter((x) => x !== p.id) : [...used, p.id])}
                    style={styles.product} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Used ${p.short_name}`}>
                    <View style={styles.productArt}><ProductArt product={p} height={72} /></View>
                    <Txt v="heading" style={{ flex: 1, textAlign: 'center', fontFamily: font.regular }}>{p.short_name}</Txt>
                    <Check on={on} />
                  </PressableScale>
                );
              })}
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(300).duration(450)}>
            <Txt v="heading" style={styles.q}>Anything else to add?</Txt>
            <TextInput value={note} onChangeText={setNote} placeholder="Leave a little note…" placeholderTextColor="#8aa597"
              multiline maxLength={2000} style={styles.note} />
          </Animated.View>

          {!!error && <Txt color={colors.clay} style={{ marginTop: 14 }}>{error}</Txt>}
          <Button title="Save entry" onPress={save} loading={busy} style={{ alignSelf: 'center', width: 200, marginTop: 26 }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 20, padding: 10, borderRadius: radius.lg, backgroundColor: colors.mistDeep },
  thumb: { width: 120, height: 96, borderRadius: 20 },
  q: { marginTop: 24, marginBottom: 12 },
  product: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, borderRadius: radius.lg, backgroundColor: colors.mistDeep, paddingRight: 20, overflow: 'hidden' },
  productArt: { width: 116, height: 88, backgroundColor: '#88a395', alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg },
  check: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  note: { ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null), minHeight: 70, borderWidth: 1, borderColor: colors.sage, borderRadius: 14, padding: 14, fontFamily: font.regular, fontSize: 14, color: colors.ink, textAlignVertical: 'top' },
});
