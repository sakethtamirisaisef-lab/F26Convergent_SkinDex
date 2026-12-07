import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ContinueButton, DropperProgress, OnboardingBackdrop, Radio, heading } from '@/components/Onboarding';
import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import { api, type Preferences } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/haptics';
import { colors, font } from '@/lib/theme';

type Q = { key: 'skin_type' | 'concerns' | 'sensitivity' | 'main_goal'; title: string; options: string[]; multi?: boolean; tint: string; tight?: boolean };

const LIGHT = '#c7d4ca';
const DARK = '#9fb4a7';
const QUESTIONS: Q[] = [
  { key: 'skin_type', title: "What's your skin type?", options: ['Normal', 'Oily', 'Dry', 'Sensitive'], tint: LIGHT },
  { key: 'concerns', title: 'What are your main skin concerns?', options: ['Acne', 'Dryness', 'Redness', 'Excess oil', 'Dark spots', 'Uneven texture'],
    multi: true, tint: DARK, tight: true },
  { key: 'sensitivity', title: 'How sensitive is your skin?', options: ['Not sensitive', 'Very sensitive', 'Somewhat', 'Not sure'], tint: LIGHT },
  { key: 'main_goal', title: 'What is your biggest skincare goal?', options: ['Clearer skin', 'Even skin tone', 'More hydration', 'Healthier skin'], tint: DARK },
];

type Answers = { skin_type: string | null; concerns: string[]; sensitivity: string | null; main_goal: string | null };

export default function Quiz() {
  const insets = useSafeAreaInsets();
  const onboarding = useLocalSearchParams<{ onboarding?: string }>().onboarding === '1';
  const { me, setMe } = useAuth();
  const [a, setA] = useState<Answers>({ skin_type: null, concerns: [], sensitivity: null, main_goal: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Preferences>('/v1/preferences')
      .then((p) => setA({ skin_type: p.skin_type ?? null, concerns: p.concerns ?? [], sensitivity: p.sensitivity ?? null, main_goal: p.main_goal ?? null }))
      .catch(() => {});
  }, []);

  const pick = (q: Q, v: string) => setA((cur) => {
    if (q.multi) {
      const list = cur.concerns;
      return { ...cur, concerns: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] };
    }
    return { ...cur, [q.key]: cur[q.key] === v ? null : v };
  });
  const isOn = (q: Q, v: string) => (q.multi ? a.concerns.includes(v) : a[q.key] === v);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/v1/preferences', { method: 'PUT', json: { ...a, goals: [], ingredients: [] } });
      success();
      if (me) setMe({ ...me, has_preferences: true });
      if (onboarding) router.replace({ pathname: '/shelf', params: { onboarding: '1' } });
      else if (router.canGoBack()) router.back();
      else router.replace('/cabinet');
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <OnboardingBackdrop />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {onboarding ? <DropperProgress from={1} to={2} /> : (
          <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace('/cabinet'))} accessibilityLabel="Close" style={styles.close}>
            <Svg width={16} height={16} viewBox="0 0 18 18"><Path d="M2 2l14 14M16 2L2 16" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" /></Svg>
          </PressableScale>
        )}
        <Animated.Text entering={FadeInDown.duration(550)} style={[heading, styles.title]}>Let's get to know{'\n'}your skin</Animated.Text>

        {QUESTIONS.map((q, qi) => (
          <Animated.View key={q.key} entering={FadeInDown.delay(140 + qi * 90).duration(520)} style={[styles.card, { backgroundColor: q.tint }]}>
            <Txt style={styles.q} color="#2f4644">{q.title}</Txt>
            <View style={styles.grid}>
              {q.options.map((o) => (
                <PressableScale key={o} onPress={() => pick(q, o)} scaleTo={0.97} accessibilityRole={q.multi ? 'checkbox' : 'radio'}
                  accessibilityState={{ checked: isOn(q, o) }} style={[styles.opt, q.tight ? { height: 30 } : { height: 39 }]}>
                  <Radio on={isOn(q, o)} />
                  <Txt style={styles.optLabel} color="#3d5352" numberOfLines={1}>{o}</Txt>
                </PressableScale>
              ))}
            </View>
          </Animated.View>
        ))}

        {!!error && <Txt color={colors.clay} style={{ marginHorizontal: 32, marginTop: 6 }}>{error}</Txt>}
        <Animated.View entering={FadeInDown.delay(560).duration(500)}>
          <ContinueButton onPress={save} busy={busy} style={{ marginTop: 14 }} />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  close: { alignSelf: 'flex-end', marginRight: 20, marginTop: 8, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(250,250,245,0.9)',
    alignItems: 'center', justifyContent: 'center' },
  title: { marginLeft: 21, marginTop: 6, marginBottom: 6 },
  card: { marginHorizontal: 28, marginBottom: 14, borderRadius: 22, paddingTop: 16, paddingBottom: 12, paddingHorizontal: 20 },
  q: { fontFamily: font.semibold, fontSize: 15.5, lineHeight: 22, marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  opt: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 9 },
  optLabel: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, flexShrink: 1 },
});
