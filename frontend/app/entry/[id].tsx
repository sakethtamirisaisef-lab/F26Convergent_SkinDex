// One check-in. Fresh check-ins "scan" until the model's result arrives. From here you can
// compare with another day, edit the entry, or delete it.
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useId, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence,
  withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { ProductArt } from '@/components/ProductArt';
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Segmented } from '@/components/Segmented';
import { Txt } from '@/components/Txt';
import { api, type Entry } from '@/lib/api';
import { success } from '@/lib/haptics';
import { colors, font, radius } from '@/lib/theme';

const FEELS = ['Comfortable', 'Dry', 'Oily', 'Sensitive'];
export const monthDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
};

function ScanOverlay({ size }: { size: number }) {
  const t = useSharedValue(0);
  const reduce = useReducedMotion();
  const gid = `scan${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  useEffect(() => { t.value = reduce ? 0.5 : withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) }), -1, true); }, [t, reduce]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: t.value * (size - 80) }] }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(105,140,125,0.18)' }]} />
      <Animated.View style={[{ height: 80 }, a]}>
        <Svg width="100%" height={80}>
          <Defs><LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.leafLight} stopOpacity={0} /><Stop offset="0.5" stopColor="#fff" stopOpacity={0.9} />
            <Stop offset="1" stopColor={colors.leafLight} stopOpacity={0} /></LinearGradient></Defs>
          <Rect width="100%" height={80} fill={`url(#${gid})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Bulb() {
  // the design's lightbulb: a gentle glow pulse invites comparing
  const g = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => { if (!reduce) g.value = withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0.3, { duration: 1100 })), -1); }, [g, reduce]);
  const rays = useAnimatedStyle(() => ({ opacity: 0.4 + 0.6 * g.value }));
  return (
    <View style={{ alignItems: 'center', marginTop: 20 }}>
      <Animated.View style={[{ position: 'absolute', top: -6 }, rays]}>
        <Svg width={200} height={60} viewBox="0 0 200 60" stroke="#f1c94a" strokeWidth={2} strokeLinecap="round">
          <Path d="M64 30 L44 22" /><Path d="M78 12 L66 -2" /><Path d="M122 12 L134 -2" /><Path d="M136 30 L156 22" />
        </Svg>
      </Animated.View>
      <Svg width={64} height={86} viewBox="0 0 64 86">
        <Defs><LinearGradient id="bulbg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.sage} /><Stop offset="1" stopColor="#dfe8e1" /></LinearGradient></Defs>
        <Path d="M32 4 C14 4 4 18 4 32 C4 44 12 50 18 58 L18 66 L46 66 L46 58 C52 50 60 44 60 32 C60 18 50 4 32 4 Z" fill="url(#bulbg)" stroke={colors.ink} strokeWidth={2.4} />
        <Path d="M24 48 L32 56 L40 48 M32 56 V66" stroke={colors.ink} strokeWidth={2} fill="none" />
        <Rect x={20} y={66} width={24} height={8} rx={3} fill="none" stroke={colors.ink} strokeWidth={2.4} />
        <Rect x={24} y={74} width={16} height={7} rx={3} fill="none" stroke={colors.ink} strokeWidth={2.4} />
      </Svg>
    </View>
  );
}

export default function EntryScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState('');
  const [holding, setHolding] = useState(!!fresh);
  const [editing, setEditing] = useState(false);
  const [feel, setFeel] = useState('Comfortable');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const size = Math.min(width - 40, 420);

  useEffect(() => { if (!fresh) return; const t = setTimeout(() => setHolding(false), 1800); return () => clearTimeout(t); }, [fresh]);
  useEffect(() => {
    let alive = true; let tries = 0; let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const e = await api<Entry>(`/v1/entries/${id}`);
        if (!alive) return;
        setEntry(e); setFeel(e.feel); setNote(e.note);
        if (e.analysis?.status === 'pending' && tries++ < 40) timer = setTimeout(load, 1200);
      } catch (err: any) { if (alive) setError(err.message); }
    };
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, [id]);

  const real = entry?.analysis;
  const a = real && holding && real.status !== 'pending' ? { ...real, status: 'pending' as const } : real;
  const pending = a?.status === 'pending';
  useEffect(() => { if (fresh && !holding && real?.status === 'done') success(); }, [fresh, holding, real?.status]);

  async function saveEdit() {
    setSaving(true);
    try { setEntry(await api<Entry>(`/v1/entries/${id}`, { method: 'PATCH', json: { feel, note } })); setEditing(false); success(); }
    catch (e: any) { setError(e.message); } finally { setSaving(false); }
  }

  function remove() {
    const go = async () => { await api(`/v1/entries/${id}`, { method: 'DELETE' }); router.replace('/journey'); };
    if (Platform.OS === 'web') { if (window.confirm('Delete this check-in and its photo?')) go(); return; }
    Alert.alert('Delete this check-in?', 'The photo and note are removed for good.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: go }]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title={entry ? monthDay(entry.local_date) : ' '} step={fresh ? 2 : undefined}
          onBack={() => (fresh || !router.canGoBack() ? router.replace('/journey') : router.back())} />
        {error ? <Txt color={colors.clay} style={{ margin: 20 }}>{error}</Txt> : null}
        {entry && (
          <View style={{ paddingHorizontal: 20 }}>
            <Animated.View entering={FadeIn.duration(500)} style={[styles.photo, { width: size, height: size }]}>
              {entry.photo_url ? <Image source={{ uri: entry.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : null}
              {pending ? <ScanOverlay size={size} /> : null}
            </Animated.View>

            {editing ? (
              <Animated.View entering={FadeInDown.duration(300)} style={{ marginTop: 16 }}>
                <Segmented options={FEELS} value={feel} onChange={setFeel} />
              </Animated.View>
            ) : (
              <View style={styles.feel}><Txt style={{ fontFamily: font.medium, fontSize: 15 }} color={colors.white}>{entry.feel}</Txt></View>
            )}

            {(pending || a?.status === 'done') && (
              <View style={styles.card}>
                {pending ? (
                  <Animated.View entering={FadeIn}><Txt v="heading">Looking at your skin…</Txt>
                    <Txt v="small" color={colors.inkSoft} style={{ marginTop: 4 }}>This takes a few seconds.</Txt></Animated.View>
                ) : a && (
                  <Animated.View entering={FadeIn.duration(400)}>
                    <Txt v="heading">What we noticed</Txt>
                    {a.findings.length === 0 && <Txt color={colors.inkSoft} style={{ marginTop: 8 }}>Nothing stood out today. Keep it up.</Txt>}
                    {a.findings.map((f, i) => (
                      <Animated.View key={f.id} entering={FadeInDown.delay(150 + i * 160).springify().damping(18)} style={{ marginTop: 12 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                          <Txt>{f.name}</Txt><Txt v="label" color={colors.inkSoft}>{Math.round(f.score * 100)}%</Txt>
                        </View>
                        <ProgressBar value={f.score} height={8} track={colors.white} fill={colors.sage} delay={300 + i * 160} />
                      </Animated.View>
                    ))}
                    {a.flagged && <View style={styles.flag}><Txt v="label" color={colors.white}>Worth showing a dermatologist</Txt></View>}
                    <Txt v="small" color={colors.inkSoft} style={{ marginTop: 12 }}>Skindex insights aren’t a diagnosis. If something worries you, see a dermatologist.</Txt>
                  </Animated.View>
                )}
              </View>
            )}

            <Txt v="heading" style={styles.h}>My notes</Txt>
            {editing ? (
              <TextInput value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Leave a little note…" placeholderTextColor="#8aa597"
                style={[styles.notes, { fontFamily: font.regular, fontSize: 16, color: colors.ink, textAlignVertical: 'top' },
                  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
            ) : (
              <View style={styles.notes}><Txt style={{ fontSize: 17, lineHeight: 26 }} color={entry.note ? colors.ink : colors.inkSoft}>{entry.note || 'No notes for this day.'}</Txt></View>
            )}

            {entry.products.length > 0 && <>
              <Txt v="heading" style={styles.h}>Products Used</Txt>
              <View style={styles.products}>
                {entry.products.map((p) => (
                  <View key={p.id} style={styles.product}>
                    <View style={styles.productArt}><ProductArt product={p} height={46} /></View>
                    <Txt v="small" style={{ flex: 1, textAlign: 'center' }} numberOfLines={2}>{p.short_name}</Txt>
                    <View style={styles.tick}><Svg width={12} height={12} viewBox="0 0 16 16"><Path d="M3 8.5l3.2 3.2L13 4.5" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" /></Svg></View>
                  </View>
                ))}
              </View>
            </>}

            {editing ? (
              <View style={{ marginTop: 24, gap: 10 }}>
                <Button title="Save changes" onPress={saveEdit} loading={saving} />
                <Button kind="ghost" title="Cancel" onPress={() => { setEditing(false); setFeel(entry.feel); setNote(entry.note); }} />
              </View>
            ) : (
              <>
                <Bulb />
                <Button title="Compare with another day" onPress={() => router.push({ pathname: '/compare', params: { id: entry.id } })}
                  style={{ marginTop: 14, alignSelf: 'center', paddingHorizontal: 34 }} />
                <Pressable onPress={() => setEditing(true)} style={{ alignSelf: 'center', marginTop: 14 }} accessibilityRole="button" hitSlop={8}>
                  <Txt style={{ fontSize: 17 }} color={colors.sage}>Edit entry</Txt>
                </Pressable>
                <Pressable onPress={remove} style={{ alignSelf: 'center', marginTop: 18 }} accessibilityRole="button" hitSlop={8}>
                  <Txt v="small" color={colors.clay}>Delete entry</Txt>
                </Pressable>
              </>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.mistDeep, marginTop: 16, alignSelf: 'center' },
  feel: { alignSelf: 'flex-start', marginTop: 16, paddingHorizontal: 22, paddingVertical: 7, borderRadius: 20, backgroundColor: colors.sage,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } },
  card: { marginTop: 16, padding: 18, borderRadius: radius.lg, backgroundColor: colors.mistDeep },
  flag: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: colors.clay },
  h: { fontSize: 21, marginTop: 20, marginBottom: 8 },
  notes: { minHeight: 80, borderWidth: 1.2, borderColor: colors.sage, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 16 },
  products: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  product: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 10, borderRadius: 16, backgroundColor: colors.mistDeep, overflow: 'hidden' },
  productArt: { width: 58, height: 64, backgroundColor: '#88a395', alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
