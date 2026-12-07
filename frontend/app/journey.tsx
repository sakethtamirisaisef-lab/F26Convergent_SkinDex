import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Aloe } from '@/components/Aloe';
import { BubbleField } from '@/components/BubbleField';
import { Button } from '@/components/Button';
import { NavBar } from '@/components/NavBar';
import { PressableScale } from '@/components/PressableScale';
import { ProgressBar } from '@/components/ProgressBar';
import { Txt } from '@/components/Txt';
import { todayISO, type Entry, type Progress } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, font, radius } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function longToday() {
  const d = new Date();
  const n = d.getDate();
  const suf = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `${d.toLocaleDateString('en-US', { weekday: 'long' })}, ${d.toLocaleDateString('en-US', { month: 'long' })} ${n}${suf}`;
}

function shortDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function CameraGlyph({ color = colors.cream, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinejoin="round">
      <Path d="M4 7h3l2-2.5h6L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
      <Rect x={8.5} y={9.5} width={7} height={7} rx={3.5} />
    </Svg>
  );
}

function EntryCard({ e, i }: { e: Entry; i: number }) {
  const flagged = e.analysis?.flagged;
  return (
    <Animated.View entering={FadeInRight.delay(120 + i * 70).springify().damping(18)}>
      <PressableScale onPress={() => router.push(`/entry/${e.id}`)} style={styles.entry} accessibilityLabel={`Check-in from ${shortDate(e.local_date)}`}>
        {e.photo_url ? <Image source={{ uri: e.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /> : null}
        <View style={styles.pill}>
          <Svg width={13} height={13} viewBox="0 0 13 13" fill="none" stroke={colors.ink} strokeWidth={1.2}>
            <Rect x={0.8} y={1.8} width={11.4} height={10.4} rx={1.5} /><Path d="M.8 5h11.4M3.8 0v3M9.2 0v3" />
          </Svg>
          <Txt v="label" style={{ fontSize: 12.5 }}>{shortDate(e.local_date)}</Txt>
          {flagged ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.clay }} /> : null}
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export default function Journey() {
  const insets = useSafeAreaInsets();
  const { me } = useAuth();
  const progress = useApi<Progress>(`/v1/progress?today=${todayISO()}`);
  const entries = useApi<{ items: Entry[] }>('/v1/entries?limit=12');
  const p = progress.data;
  const left = p ? p.leaf_every - p.checkins_this_leaf : 0;
  const items = entries.data?.items ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <BubbleField />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 22 }}>
          <Animated.View entering={FadeInDown.duration(500)}>
            <Image source={require('../assets/images/logo.png')} contentFit="contain" style={{ width: 92, height: 34, marginLeft: -4 }} />
            <Txt v="title" color={colors.sage} style={{ fontSize: 30, lineHeight: 38, marginTop: 2 }}>
              Your skin Journey
            </Txt>
            <Txt color={colors.ink}>{me?.display_name ? `Hi ${me.display_name}! ` : ''}Little check-in on how your skin is doing</Txt>
            <View style={styles.date}>
              <Svg width={22} height={22} viewBox="0 0 13 13" fill="none" stroke={colors.ink} strokeWidth={0.9}>
                <Rect x={0.8} y={1.8} width={11.4} height={10.4} rx={1.5} /><Path d="M.8 5h11.4M3.8 0v3M9.2 0v3" />
              </Svg>
              <Txt>{longToday()}</Txt>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(550)} style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt v="heading" style={{ fontSize: 20 }}>Today’s Skin</Txt>
              {p?.checked_in_today ? <Txt v="label" color={colors.sageDeep}>Checked in</Txt> : null}
            </View>
            <Txt v="small" color={colors.inkSoft} style={{ marginTop: 2, marginBottom: 16 }}>
              {p?.checked_in_today ? 'Nice. Add another if your skin changed today.' : 'A moment for you and your skin.'}
            </Txt>
            <Button title="Add today’s picture" onPress={() => router.push('/scan')} icon={<CameraGlyph />} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(200).duration(550)}>
          <PressableScale onPress={() => router.push('/aloe')} accessibilityLabel="Open your aloe" scaleTo={0.98}
            style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
            <Aloe leaves={p?.leaves ?? 0} partial={p ? p.checkins_this_leaf / p.leaf_every : 0} size={112}
              pot={p && p.total_checkins >= 30 ? 'gold' : p && p.total_checkins >= 10 ? 'terracotta' : 'cream'} bloom={!!p && p.total_checkins >= 20} />
            <View style={{ flex: 1 }}>
              <Txt v="heading" style={{ fontSize: 19 }}>Your little aloe</Txt>
              <Txt color={colors.ink} style={{ marginBottom: 12 }}>
                {p ? `${p.checkins_this_leaf} of ${p.leaf_every} check-ins` : ' '}
              </Txt>
              <ProgressBar value={p ? p.checkins_this_leaf / p.leaf_every : 0} />
              <Txt v="small" color={colors.ink} style={{ marginTop: 10 }}>
                {!p ? ' ' : p.checkins_this_leaf === 0 && p.leaves > 0 ? `New leaf! ${p.leaves} grown so far.`
                  : left === 1 ? 'one more till you grow a leaf!' : `${WORDS[left] ?? left} more to grow a leaf`}
              </Txt>
              {p && p.current_streak_days > 1 ? (
                <Txt v="label" color={colors.sageDeep} style={{ marginTop: 6 }}>{p.current_streak_days}-day streak</Txt>
              ) : null}
            </View>
          </PressableScale>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(300).duration(500)}>
            <Txt v="heading" color={colors.sage} style={{ fontSize: 22, marginTop: 26, marginBottom: 12 }}>Your recent entries</Txt>
          </Animated.View>
        </View>

        {items.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 14 }}
            snapToInterval={274} decelerationRate="fast">
            {items.map((e, i) => <EntryCard key={e.id} e={e} i={i} />)}
          </ScrollView>
        ) : (
          <Animated.View entering={FadeInDown.delay(380).duration(500)} style={[styles.entry, styles.empty, { marginHorizontal: 22 }]}>
            <Txt color={colors.sageDeep} style={{ textAlign: 'center', fontFamily: font.medium }}>
              {entries.loading ? ' ' : 'No check-ins yet. Your first photo starts the timeline.'}
            </Txt>
          </Animated.View>
        )}
        {entries.error ? <Txt color={colors.clay} style={{ margin: 22 }}>{entries.error}</Txt> : null}
      </ScrollView>
      <NavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  date: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  card: { marginTop: 18, padding: 20, borderRadius: radius.lg, backgroundColor: 'rgba(196,212,201,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  entry: { width: 260, height: 160, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.mistDeep },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 30 },
  pill: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cream,
    borderRadius: 14, paddingHorizontal: 14, height: 30 },
});
