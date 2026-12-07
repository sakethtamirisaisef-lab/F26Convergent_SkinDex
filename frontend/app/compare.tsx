// Compare two check-ins: drag the slider between photos, then read what changed and what to expect.
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Txt } from '@/components/Txt';
import { api, type Entry } from '@/lib/api';
import { colors, font, radius } from '@/lib/theme';

type Comparison = {
  earlier_id: string; later_id: string; days_apart: number; feel: { before: string; after: string };
  findings: { id: string; name: string; before: number; after: number; delta: number }[];
  products_added: string[]; products_removed: string[]; products_kept: string[];
  expectations: { product: string; brand: string; note: string }[];
  summary: string; summary_source: 'ai' | 'built_in'; analysis_available: boolean;
};

const short = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

function Slider({ left, right, size }: { left: Entry; right: Entry; size: number }) {
  const [pos, setPos] = useState(0.5);
  const start = useRef(0.5);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { start.current = pos; },
    onPanResponderMove: (_, g) => setPos(Math.min(0.97, Math.max(0.03, start.current + g.dx / size))),
  }), [pos, size]);
  // a little nudge on open so people know it slides
  const hint = useSharedValue(0);
  useEffect(() => { hint.value = withSequence(withTiming(-14, { duration: 350 }), withTiming(10, { duration: 350 }), withTiming(0, { duration: 300 })); }, [hint]);
  const hintStyle = useAnimatedStyle(() => ({ transform: [{ translateX: hint.value }] }));
  return (
    <View style={[styles.slider, { width: size, height: size }]} {...pan.panHandlers}
      accessible accessibilityLabel={`Before and after: ${short(left.local_date)} and ${short(right.local_date)}. Drag to compare.`}>
      {right.photo_url ? <Image source={{ uri: right.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={[StyleSheet.absoluteFill, { width: size * pos, overflow: 'hidden' }]}>
        {left.photo_url ? <Image source={{ uri: left.photo_url }} style={{ width: size, height: size }} contentFit="cover" /> : null}
      </View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: size * pos - 1.5, width: 3, backgroundColor: '#fff' }, hintStyle]}>
        <View style={styles.handle}>
          <Svg width={22} height={14} viewBox="0 0 22 14" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M7 1L1 7l6 6M15 1l6 6-6 6" />
          </Svg>
        </View>
      </Animated.View>
      <View style={[styles.tag, { left: 10 }]}><Txt v="label">{short(left.local_date)}</Txt></View>
      <View style={[styles.tag, { right: 10 }]}><Txt v="label">{short(right.local_date)}</Txt></View>
    </View>
  );
}

function Delta({ f, i }: { f: Comparison['findings'][number]; i: number }) {
  const better = f.delta < 0; // findings are concerns, so lower is better
  const flat = Math.abs(f.delta) < 0.03;
  return (
    <Animated.View entering={FadeInDown.delay(200 + i * 120).springify().damping(18)} style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Txt>{f.name}</Txt>
        <Txt v="label" color={flat ? colors.inkSoft : better ? colors.sageDeep : colors.clay}>
          {flat ? 'about the same' : `${better ? '↓' : '↑'} ${Math.abs(Math.round(f.delta * 100))} pts`}
        </Txt>
      </View>
      <ProgressBar value={f.before} height={6} track={colors.white} fill={colors.line} delay={250 + i * 120} />
      <View style={{ height: 4 }} />
      <ProgressBar value={f.after} height={6} track={colors.white} fill={better || flat ? colors.sage : colors.clay} delay={400 + i * 120} />
    </Animated.View>
  );
}

export default function Compare() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [otherId, setOtherId] = useState<string | null>(null);
  const [result, setResult] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const size = Math.min(width - 40, 420);

  useEffect(() => {
    api<{ items: Entry[] }>('/v1/entries?limit=60').then((r) => {
      setEntries(r.items);
      const i = r.items.findIndex((e) => e.id === id);
      const pick = r.items[i + 1] ?? r.items[i - 1];   // the day before, else the day after
      if (pick) setOtherId(pick.id);
    }).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (!otherId) return;
    setLoading(true); setResult(null); setError('');
    api<Comparison>(`/v1/entries/${id}/compare/${otherId}`).then(setResult).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [id, otherId]);

  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const left = result ? byId[result.earlier_id] : null;
  const right = result ? byId[result.later_id] : null;
  const others = entries.filter((e) => e.id !== id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title="Compare" onBack={() => (router.canGoBack() ? router.back() : router.replace('/journey'))} />

        <Txt v="label" color={colors.inkSoft} style={{ marginHorizontal: 22, marginTop: 14, marginBottom: 8 }}>Compare with</Txt>
        {others.length === 0 ? (
          <Txt color={colors.inkSoft} style={{ marginHorizontal: 22 }}>Check in on another day and you can compare the two here.</Txt>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            {others.map((e, i) => {
              const on = e.id === otherId;
              return (
                <Animated.View key={e.id} entering={FadeInRight.delay(i * 50)}>
                  <PressableScale onPress={() => setOtherId(e.id)} style={[styles.thumb, on && styles.thumbOn]} accessibilityLabel={`Compare with ${short(e.local_date)}`}
                    accessibilityState={{ selected: on }}>
                    {e.photo_url ? <Image source={{ uri: e.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                    <View style={styles.thumbDate}><Txt v="small" style={{ fontSize: 11 }}>{short(e.local_date)}</Txt></View>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </ScrollView>
        )}

        <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
          {left && right ? <Animated.View entering={FadeIn.duration(400)} style={{ alignSelf: 'center' }}><Slider left={left} right={right} size={size} /></Animated.View>
            : <View style={[styles.slider, { width: size, height: size, alignSelf: 'center' }]} />}

          {error ? <Txt color={colors.clay} style={{ marginTop: 16 }}>{error}</Txt> : null}

          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill={colors.sage}><Path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" /><Path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></Svg>
              <Txt v="heading">What changed</Txt>
              {result && <View style={styles.source}><Txt v="small" style={{ fontSize: 11 }} color={colors.sageDeep}>{result.summary_source === 'ai' ? 'AI summary' : 'Skindex summary'}</Txt></View>}
            </View>
            {loading && <Txt color={colors.inkSoft} style={{ marginTop: 10 }}>Comparing your two days…</Txt>}
            {result && (
              <Animated.View entering={FadeIn.duration(500)}>
                <Txt style={{ marginTop: 10, fontSize: 15.5, lineHeight: 24 }}>{result.summary}</Txt>
                <View style={styles.chips}>
                  <View style={styles.chip}><Txt v="small">{result.days_apart === 0 ? 'Same day' : `${result.days_apart} days apart`}</Txt></View>
                  <View style={styles.chip}><Txt v="small">{result.feel.before} → {result.feel.after}</Txt></View>
                </View>
                {result.findings.map((f, i) => <Delta key={f.id} f={f} i={i} />)}
                {result.findings.length > 0 && <Txt v="small" color={colors.inkSoft} style={{ marginTop: 8 }}>Top bar: {left && short(left.local_date)}. Bottom bar: {right && short(right.local_date)}.</Txt>}
              </Animated.View>
            )}
          </View>

          {result && (result.products_added.length + result.products_removed.length + result.products_kept.length > 0) && (
            <Animated.View entering={FadeInDown.delay(300)} style={styles.card}>
              <Txt v="heading">Your routine</Txt>
              {result.products_added.map((p) => <Txt key={`a${p}`} style={{ marginTop: 8 }}><Txt color={colors.sageDeep} style={{ fontFamily: font.semibold }}>+ </Txt>{p} <Txt v="small" color={colors.inkSoft}>added</Txt></Txt>)}
              {result.products_removed.map((p) => <Txt key={`r${p}`} style={{ marginTop: 8 }}><Txt color={colors.clay} style={{ fontFamily: font.semibold }}>– </Txt>{p} <Txt v="small" color={colors.inkSoft}>stopped</Txt></Txt>)}
              {result.products_kept.map((p) => <Txt key={`k${p}`} style={{ marginTop: 8 }} color={colors.inkSoft}>• {p}  <Txt v="small" color={colors.inkSoft}>both days</Txt></Txt>)}
            </Animated.View>
          )}

          {result && result.expectations.length > 0 && (
            <Animated.View entering={FadeInDown.delay(400)} style={[styles.card, { backgroundColor: '#dfe8e1' }]}>
              <Txt v="heading">What to expect</Txt>
              {result.expectations.map((x) => (
                <View key={x.product} style={{ marginTop: 10 }}>
                  <Txt v="label" color={colors.sageDeep}>{x.brand} · {x.product}</Txt>
                  <Txt v="small" style={{ marginTop: 2 }}>{x.note}</Txt>
                </View>
              ))}
            </Animated.View>
          )}
          <Txt v="small" color={colors.inkSoft} style={{ marginTop: 16, textAlign: 'center' }}>
            Comparisons describe your photos and routine. They aren’t a diagnosis.
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  slider: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.mistDeep },
  handle: { position: 'absolute', top: '50%', left: -20, marginTop: -21, width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  tag: { position: 'absolute', bottom: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(250,250,245,0.92)' },
  thumb: { width: 64, height: 64, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.mistDeep, borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: colors.sageDeep },
  thumbDate: { position: 'absolute', left: 3, right: 3, bottom: 3, borderRadius: 8, backgroundColor: 'rgba(250,250,245,0.9)', alignItems: 'center' },
  card: { marginTop: 16, padding: 18, borderRadius: radius.lg, backgroundColor: colors.mistDeep },
  source: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: colors.white },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.white },
});
