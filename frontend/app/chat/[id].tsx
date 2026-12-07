// A one-to-one conversation with someone you've connected with.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import { Txt } from '@/components/Txt';
import { api } from '@/lib/api';
import { colors, font } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';

type Msg = { id: number; body: string; mine: boolean; created_at: string };
type Thread = { connection: { id: number; person: { user_id: string; handle: string; city: string; conditions: string[]; is_demo: boolean } | null }; messages: Msg[] };

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [t, setT] = useState<Thread | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(() => api<Thread>(`/v1/community/connections/${id}/messages`).then(setT).catch(() => {}), [id]);
  useEffect(() => { load(); const iv = setInterval(load, 4000); return () => clearInterval(iv); }, [load]);
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50); }, [t?.messages.length]);

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    try { setT(await api<Thread>(`/v1/community/connections/${id}/messages`, { method: 'POST', json: { body: draft } })); setDraft(''); }
    finally { setSending(false); }
  }

  function safety() {
    const p = t?.connection.person;
    if (!p) return;
    const block = async () => { await api(`/v1/community/connections/${id}/block`, { method: 'POST' }); router.back(); };
    const report = async () => { await api('/v1/community/report', { method: 'POST', json: { user_id: p.user_id, reason: 'Reported from chat' } }); router.back(); };
    if (Platform.OS === 'web') { if (window.confirm(`Block ${p.handle}? They won't be able to message you.`)) block(); return; }
    Alert.alert(p.handle, undefined, [{ text: 'Block', style: 'destructive', onPress: block }, { text: 'Report', style: 'destructive', onPress: report }, { text: 'Cancel', style: 'cancel' }]);
  }

  const p = t?.connection.person;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.mist }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.head, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Svg width={26} height={26} viewBox="0 0 26 26" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round"><Path d="M22 13H4M11 6l-7 7 7 7" /></Svg>
        </Pressable>
        {p && <Avatar p={p} size={38} />}
        <View style={{ flex: 1 }}>
          <Txt v="heading" style={{ fontSize: 17 }}>{p?.handle}</Txt>
          <Txt v="small" color={colors.inkSoft}>{p?.conditions.join(' · ')}</Txt>
        </View>
        <Pressable onPress={safety} hitSlop={10} accessibilityRole="button" accessibilityLabel="Block or report"><Txt style={{ fontSize: 22 }} color={colors.inkSoft}>⋯</Txt></Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 8 }}>
        <Txt v="small" color={colors.inkSoft} style={{ textAlign: 'center', marginBottom: 8 }}>
          You both care about {p?.conditions[0]?.toLowerCase() ?? 'your skin'}. Share experiences, not medical advice.
        </Txt>
        {t?.messages.map((m) => (
          <Animated.View key={m.id} entering={FadeInUp.springify().damping(18)} style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
            <Txt color={m.mine ? colors.white : colors.ink}>{m.body}</Txt>
          </Animated.View>
        ))}
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Message…" placeholderTextColor="#8aa597" multiline maxLength={2000}
          onSubmitEditing={send} style={[styles.input, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        <PressableScale onPress={send} disabled={sending || !draft.trim()} style={[styles.send, (!draft.trim()) && { opacity: 0.4 }]} accessibilityLabel="Send">
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="#fff"><Path d="M3 11l18-8-8 18-2-8z" /></Svg>
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  bubble: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.sageDeep, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#fff', borderBottomLeftRadius: 6 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: '#fff' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: colors.mist, paddingHorizontal: 16, paddingTop: 12, fontFamily: font.regular, fontSize: 15, color: colors.ink },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sageDeep, alignItems: 'center', justifyContent: 'center' },
});
