import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { NavBar } from '@/components/NavBar';
import { Txt } from '@/components/Txt';
import { api, todayISO, type Me, type Progress } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/haptics';
import { colors, font, radius, spring } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => { t.value = withTiming(on ? 1 : 0, { duration: 200 }); }, [on, t]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.value, [0, 1], [colors.line, colors.sage]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(t.value * 20, spring) }] }));
  return (
    <Pressable onPress={() => { tap(); onChange(!on); }} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={8}>
      <Animated.View style={[styles.track, track]}><Animated.View style={[styles.knob, knob]} /></Animated.View>
    </Pressable>
  );
}

export default function Profile() {
  const insets = useSafeAreaInsets();
  const { me, setMe, signOut } = useAuth();
  const progress = useApi<Progress>(`/v1/progress?today=${todayISO()}`);
  const p = progress.data;
  const [consentBusy, setConsentBusy] = useState(false);

  async function setConsent(v: boolean) {
    setConsentBusy(true);
    try { setMe(await api<Me>('/v1/me', { method: 'PATCH', json: { training_consent: v } })); } finally { setConsentBusy(false); }
  }

  async function out() { await signOut(); router.replace('/'); }

  function deleteAccount() {
    const go = async () => { await api('/v1/me', { method: 'DELETE' }); await signOut(); router.replace('/'); };
    const msg = 'This permanently removes every photo, note and check-in.';
    if (Platform.OS === 'web') { if (window.confirm(`Delete your Skindex account? ${msg}`)) go(); return; }
    Alert.alert('Delete your account?', msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: go }]);
  }

  const stats = [[p?.total_checkins, 'check-ins'], [p?.current_streak_days, 'day streak'], [p?.leaves, 'aloe leaves']] as const;
  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 22, paddingBottom: 140 }}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={styles.avatar}><Txt style={{ fontFamily: font.medium, fontSize: 26 }} color={colors.cream}>
            {(me?.display_name || me?.email || '?').slice(0, 1).toUpperCase()}</Txt></View>
          <View style={{ flex: 1 }}>
            <Txt v="title" color={colors.sageDeep}>{me?.display_name || 'You'}</Txt>
            <Txt v="small" color={colors.inkSoft}>{me?.email}</Txt>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={styles.stats}>
          {stats.map(([n, l]) => (
            <View key={l} style={styles.stat}>
              <Txt style={{ fontFamily: font.medium, fontSize: 26, lineHeight: 32 }} color={colors.sageDeep}>{n ?? '–'}</Txt>
              <Txt v="small">{l}</Txt>
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1 }}>
              <Txt v="heading">Help train Skindex</Txt>
              <Txt v="small" color={colors.inkSoft} style={{ marginTop: 4 }}>
                Let our dermatologists use your check-in photos, without your name, to improve skin insights for everyone. You can turn this off anytime.
              </Txt>
            </View>
            <View style={{ opacity: consentBusy ? 0.5 : 1 }}>
              <Toggle on={!!me?.training_consent} onChange={setConsent} label="Share photos for training" />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(500)} style={{ gap: 12, marginTop: 24 }}>
          <Button kind="ghost" title="Retake Skin Quiz" onPress={() => router.push('/quiz')} />
          <Button title="Log Out" onPress={out} />
          <Pressable onPress={deleteAccount} style={{ alignSelf: 'center', marginTop: 8 }} accessibilityRole="button" hitSlop={8}>
            <Txt v="small" color={colors.clay}>Delete my account and photos</Txt>
          </Pressable>
        </Animated.View>
      </ScrollView>
      <NavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 24 },
  stat: { flex: 1, padding: 14, borderRadius: radius.md, backgroundColor: colors.mistDeep },
  card: { marginTop: 18, padding: 18, borderRadius: radius.lg, backgroundColor: colors.mistDeep },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
});
