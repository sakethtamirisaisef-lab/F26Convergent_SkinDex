import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import { api, type Preferences, type QuizOptions } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/haptics';
import { colors } from '@/lib/theme';

export default function Quiz() {
  const insets = useSafeAreaInsets();
  const onboarding = useLocalSearchParams<{ onboarding?: string }>().onboarding === '1';
  const { me, setMe } = useAuth();
  const [opts, setOpts] = useState<QuizOptions | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [ings, setIngs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<QuizOptions>('/v1/quiz/options'), api<Preferences>('/v1/preferences')])
      .then(([o, p]) => { setOpts(o); setGoals(p.goals); setIngs(p.ingredients); })
      .catch((e) => setError(e.message));
  }, []);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/v1/preferences', { method: 'PUT', json: { goals, ingredients: ings } });
      success();
      if (me) setMe({ ...me, has_preferences: true });
      if (onboarding || !router.canGoBack()) router.replace('/cabinet'); else router.back();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  const close = () => (onboarding || !router.canGoBack() ? router.replace('/cabinet') : router.back());

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingHorizontal: 24, paddingBottom: 140 }}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.head}>
          <View style={{ flex: 1 }}>
            <Txt v="title" color={colors.sageDeep}>Skin Quiz</Txt>
            <Txt color={colors.inkSoft} style={{ marginTop: 4 }}>Pick what matters to you. It shapes your product picks.</Txt>
          </View>
          <PressableScale onPress={close} accessibilityLabel="Close" style={styles.close}>
            <Svg width={18} height={18} viewBox="0 0 18 18"><Path d="M2 2l14 14M16 2L2 16" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" /></Svg>
          </PressableScale>
        </Animated.View>

        {opts && (
          <>
            <Animated.View entering={FadeInDown.delay(120).duration(500)}>
              <Txt v="heading" color={colors.sageDeep} style={styles.section}>Your skin goals</Txt>
              <View style={styles.wrap}>
                {opts.goals.map((g) => <Chip key={g} label={g} selected={goals.includes(g)} onPress={() => toggle(goals, setGoals, g)} />)}
              </View>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(240).duration(500)}>
              <Txt v="heading" color={colors.sageDeep} style={styles.section}>Ingredients you like</Txt>
              <View style={styles.wrap}>
                {opts.ingredients.map((g) => <Chip key={g} label={g} selected={ings.includes(g)} onPress={() => toggle(ings, setIngs, g)} />)}
              </View>
            </Animated.View>
          </>
        )}
        {!!error && <Txt color={colors.clay} style={{ marginTop: 20 }}>{error}</Txt>}
      </ScrollView>

      <Animated.View entering={FadeInUp.delay(350).duration(500)} style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Txt v="small" color={colors.inkSoft}>{goals.length + ings.length} selected</Txt>
        <Button title="Save Preferences" onPress={save} loading={busy} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 28, marginBottom: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 14, paddingHorizontal: 24, backgroundColor: 'rgba(238,241,235,0.97)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
