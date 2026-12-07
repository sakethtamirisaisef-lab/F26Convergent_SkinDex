// Your aloe: growth stages, milestones and what's next. Opened from the aloe card on the skin log.
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Aloe, type PotKind } from '@/components/Aloe';
import { BubbleField } from '@/components/BubbleField';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Txt } from '@/components/Txt';
import { todayISO, type Progress } from '@/lib/api';
import { colors, font, radius } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const MILESTONES = [
  { at: 5, reward: 'Grow your first full leaf' },
  { at: 10, reward: 'Unlock a new pot' },
  { at: 20, reward: 'Your aloe blooms' },
  { at: 30, reward: 'Unlock the golden pot' },
  { at: 50, reward: 'Aloe legend status' },
];
const STAGES = [
  { name: 'Sprout', from: 0, leaves: 0, partial: 0.4 },
  { name: 'Growing', from: 5, leaves: 1, partial: 1 },
  { name: 'Thriving', from: 10, leaves: 4, partial: 1 },
];
export const potFor = (n: number): PotKind => (n >= 30 ? 'gold' : n >= 10 ? 'terracotta' : 'cream');

export default function AloeScreen() {
  const insets = useSafeAreaInsets();
  const { data: p } = useApi<Progress>(`/v1/progress?today=${todayISO()}`);
  const total = p?.total_checkins ?? 0;
  const next = MILESTONES.find((m) => m.at > total) ?? MILESTONES[MILESTONES.length - 1];
  const prevAt = [...MILESTONES].reverse().find((m) => m.at <= total)?.at ?? 0;
  const stage = [...STAGES].reverse().find((s) => total >= s.from) ?? STAGES[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <BubbleField />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title="" onBack={() => (router.canGoBack() ? router.back() : router.replace('/journey'))} />
        <View style={{ paddingHorizontal: 24 }}>
          <Animated.View entering={FadeInDown.duration(450)}>
            <Txt style={{ fontFamily: font.semibold, fontSize: 38, lineHeight: 46 }} color={colors.sage}>Your aloe</Txt>
            <Txt color={colors.sage} style={{ fontSize: 17 }}>grows with your check-ins</Txt>
          </Animated.View>

          <Animated.View entering={ZoomIn.delay(150).springify().damping(14)} style={{ alignItems: 'center', marginTop: 18 }}>
            <Aloe leaves={p?.leaves ?? 0} partial={p ? p.checkins_this_leaf / p.leaf_every : 0} size={250}
              pot={potFor(total)} bloom={total >= 20} />
            <View style={styles.pill}><Txt style={{ fontFamily: font.medium, fontSize: 18 }} color={colors.inkSoft}>
              {total} total check-in{total === 1 ? '' : 's'}</Txt></View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(250).duration(500)} style={styles.milestone}>
            <Svg width={62} height={70} viewBox="0 0 62 70" fill="none" stroke={colors.ink} strokeWidth={3} strokeLinejoin="round">
              <Path d="M31 34 C31 16 18 6 4 6 C4 22 14 32 31 34 Z" /><Path d="M31 34 C31 16 44 6 58 6 C58 22 48 32 31 34 Z" />
              <Path d="M31 34 V44" /><Rect x={14} y={44} width={34} height={23} rx={2} /><Rect x={20} y={50} width={22} height={11} />
            </Svg>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: font.medium, fontSize: 19 }} color={colors.white}>Next Milestone</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 }}>
                <Txt v="small" color={colors.ink}>{next.at} check-ins</Txt>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink }} />
                <Txt v="small" color={colors.ink}>{next.reward}</Txt>
              </View>
              <ProgressBar value={(total - prevAt) / Math.max(1, next.at - prevAt)} height={16} track={colors.white} fill={colors.ink} />
            </View>
          </Animated.View>

          <Txt v="heading" style={{ fontSize: 22, marginTop: 26, marginBottom: 12 }}>Watch it grow</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {STAGES.map((s, i) => {
              const current = s === stage;
              const reached = total >= s.from;
              return (
                <Animated.View key={s.name} entering={FadeInDown.delay(350 + i * 90).springify().damping(16)}
                  style={[styles.stage, current && { backgroundColor: '#a9bfb3' }]}>
                  <View style={{ opacity: reached ? 1 : 0.45 }}>
                    <Aloe leaves={s.leaves} partial={s.partial} size={78} pot={i === 2 ? 'terracotta' : 'cream'} />
                  </View>
                  <Txt v="small" style={{ marginTop: 4 }} color={reached ? colors.ink : colors.inkSoft}>{s.name}</Txt>
                  <Txt v="small" style={{ fontSize: 11 }} color={colors.inkSoft}>{s.from}+ check-ins</Txt>
                  {current && <View style={styles.check}><Svg width={14} height={14} viewBox="0 0 16 16"><Path d="M3 8.5l3.2 3.2L13 4.5" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" /></Svg></View>}
                </Animated.View>
              );
            })}
          </View>

          <Txt v="heading" style={{ fontSize: 18, marginTop: 24, marginBottom: 8 }}>All milestones</Txt>
          {MILESTONES.map((m) => (
            <View key={m.at} style={styles.row}>
              <View style={[styles.dot, total >= m.at && { backgroundColor: colors.sage, borderColor: colors.sage }]} />
              <Txt style={{ flex: 1 }} color={total >= m.at ? colors.ink : colors.inkSoft}>{m.reward}</Txt>
              <Txt v="small" color={colors.inkSoft}>{m.at}</Txt>
            </View>
          ))}

          <Button title="Back to skin journey" onPress={() => router.replace('/journey')} style={{ marginTop: 26, alignSelf: 'center', width: 260 }} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { marginTop: 10, paddingHorizontal: 22, paddingVertical: 8, borderRadius: 999, backgroundColor: '#b8c9bf',
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 26, padding: 20, borderRadius: radius.lg, backgroundColor: '#8aa597' },
  stage: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.4, borderColor: colors.sage, backgroundColor: 'rgba(255,255,255,0.35)' },
  check: { position: 'absolute', top: -8, right: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.inkSoft, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: colors.line },
});
