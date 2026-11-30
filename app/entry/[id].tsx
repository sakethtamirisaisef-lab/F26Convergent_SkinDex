// One check-in. Right after saving, the photo "scans" until the model's result arrives, then the findings reveal.
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useId, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Txt } from '@/components/Txt';
import { api, type Entry } from '@/lib/api';
import { success } from '@/lib/haptics';
import { colors, radius } from '@/lib/theme';

function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function ScanOverlay({ size }: { size: number }) {
  const t = useSharedValue(0);
  const reduce = useReducedMotion();
  const gid = `scan${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  useEffect(() => {
    t.value = reduce ? 0.5 : withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [t, reduce]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: t.value * (size - 80) }] }));
  return (
    <Animated.View exiting={undefined} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(105,140,125,0.18)' }]} />
      <Animated.View style={[{ height: 80 }, a]}>
        <Svg width="100%" height={80}>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.leafLight} stopOpacity={0} />
              <Stop offset="0.5" stopColor={colors.white} stopOpacity={0.9} />
              <Stop offset="1" stopColor={colors.leafLight} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={80} fill={`url(#${gid})`} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

export default function EntryScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [holding, setHolding] = useState(!!fresh);
  useEffect(() => { if (!fresh) return; const t = setTimeout(() => setHolding(false), 1800); return () => clearTimeout(t); }, [fresh]);
  const [error, setError] = useState('');
  const size = Math.min(width - 40, 420);

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const e = await api<Entry>(`/v1/entries/${id}`);
        if (!alive) return;
        setEntry(e);
        if (e.analysis?.status === 'pending' && tries++ < 40) timer = setTimeout(load, 1200);

      } catch (err: any) {
        if (alive) setError(err.message);
      }
    };
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, [id, fresh]);

  async function remove() {
    const go = async () => {
      await api(`/v1/entries/${id}`, { method: 'DELETE' });
      router.replace('/journey');
    };
    if (Platform.OS === 'web') { if (window.confirm('Delete this check-in and its photo?')) go(); return; }
    Alert.alert('Delete this check-in?', 'The photo and note are removed for good.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: go }]);
  }

  const real = entry?.analysis;
  const a = real && holding && real.status !== 'pending' ? { ...real, status: 'pending' as const } : real;
  const pending = a?.status === 'pending';
  useEffect(() => { if (fresh && !holding && real?.status === 'done') success(); }, [fresh, holding, real?.status]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title={fresh ? 'Saved' : 'Check-in'} step={fresh ? 2 : undefined}
          onBack={() => (fresh || !router.canGoBack() ? router.replace('/journey') : router.back())} />
        {error ? <Txt color={colors.clay} style={{ margin: 20 }}>{error}</Txt> : null}
        {entry && (
          <View style={{ paddingHorizontal: 20 }}>
            <Animated.View entering={FadeIn.duration(500)} style={[styles.photo, { width: size, height: size }]}>
              {entry.photo_url ? <Image source={{ uri: entry.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : null}
              {pending ? <ScanOverlay size={size} /> : null}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(150).duration(450)}>
              <Txt v="heading" style={{ marginTop: 18 }}>{longDate(entry.local_date)}</Txt>
              <View style={styles.tags}>
                <View style={[styles.tag, { backgroundColor: colors.sage }]}><Txt v="label" color={colors.white}>{entry.feel}</Txt></View>
                {entry.products.map((p) => <View key={p.id} style={styles.tag}><Txt v="small" color={colors.sageDeep}>{p.short_name}</Txt></View>)}
              </View>
              {entry.note ? <Txt style={{ marginTop: 12 }}>{entry.note}</Txt> : null}
            </Animated.View>

            <View style={styles.card}>
              {pending && (
                <Animated.View entering={FadeIn}>
                  <Txt v="heading">Looking at your skin…</Txt>
                  <Txt v="small" color={colors.inkSoft} style={{ marginTop: 4 }}>This takes a few seconds.</Txt>
                </Animated.View>
              )}
              {a?.status === 'done' && (
                <Animated.View entering={FadeIn.duration(400)}>
                  <Txt v="heading">What we noticed</Txt>
                  {a.findings.length === 0 && <Txt color={colors.inkSoft} style={{ marginTop: 8 }}>Nothing stood out today. Keep it up.</Txt>}
                  {a.findings.map((f, i) => (
                    <Animated.View key={f.id} entering={FadeInDown.delay(150 + i * 160).springify().damping(18)} style={{ marginTop: 14 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                        <Txt>{f.name}</Txt>
                        <Txt v="label" color={colors.inkSoft}>{Math.round(f.score * 100)}%</Txt>
                      </View>
                      <ProgressBar value={f.score} height={8} track={colors.white} fill={colors.sage} delay={300 + i * 160} />
                    </Animated.View>
                  ))}
                  {a.flagged && (
                    <Animated.View entering={FadeInDown.delay(700)} style={styles.flag}>
                      <Txt v="label" color={colors.white}>Worth showing a dermatologist</Txt>
                      <Txt v="small" color={colors.white} style={{ marginTop: 2 }}>Something in this photo is worth a professional look.</Txt>
                    </Animated.View>
                  )}
                  <Txt v="small" color={colors.inkSoft} style={{ marginTop: 16 }}>
                    Skindex insights aren’t a diagnosis. If something worries you, see a dermatologist.
                  </Txt>
                </Animated.View>
              )}
              {(a?.status === 'skipped' || a?.status === 'failed' || (pending === false && !a)) && (
                <Animated.View entering={FadeIn}>
                  <Txt v="heading">Check-in saved</Txt>
                  <Txt color={colors.inkSoft} style={{ marginTop: 4 }}>Skin insights will show up here once analysis is available.</Txt>
                </Animated.View>
              )}
            </View>

            <Button title={fresh ? 'Back to my skin log' : 'Done'} onPress={() => router.replace('/journey')} style={{ marginTop: 22 }} />
            <Button kind="ghost" title="Delete entry" onPress={remove} style={{ marginTop: 12 }} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.mistDeep, marginTop: 16 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, borderWidth: 1, borderColor: colors.sage },
  card: { marginTop: 20, padding: 20, borderRadius: radius.lg, backgroundColor: colors.mistDeep },
  flag: { marginTop: 16, padding: 14, borderRadius: 16, backgroundColor: colors.clay },
});
