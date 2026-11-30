import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Bubbles } from '@/components/Bubbles';
import { Button } from '@/components/Button';
import { Txt } from '@/components/Txt';
import { useAuth, usingSupabase } from '@/lib/auth';
import { success } from '@/lib/haptics';
import { colors, font } from '@/lib/theme';

function Field({ label, ...props }: React.ComponentProps<typeof TextInput> & { label: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 16 }}>
      <Txt v="label" color={colors.cream} style={{ marginLeft: 6, marginBottom: 6 }}>{label}</Txt>
      <TextInput
        {...props}
        onFocus={(e) => { setFocus(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); props.onBlur?.(e); }}
        placeholderTextColor="#9fb3a8"
        style={[styles.input, focus && styles.inputFocus]}
      />
    </View>
  );
}

export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signup' | 'login'>(params.mode === 'login' ? 'login' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { signUp, signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const su = mode === 'signup';

  async function submit() {
    setError('');
    if (su && !name.trim()) return setError('Enter your name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (usingSupabase && password.length < 8) return setError('Use at least 8 characters for your password.');
    setBusy(true);
    try {
      if (su) await signUp(name.trim(), email.trim().toLowerCase(), password);
      else await signIn(email.trim().toLowerCase(), password);
      success();
      router.replace('/');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.sage }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={12}>
          <Svg width={26} height={26} viewBox="0 0 26 26" fill="none" stroke={colors.cream} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M22 13H4M11 6l-7 7 7 7" />
          </Svg>
        </Pressable>
        <View style={{ position: 'absolute', right: 30, top: insets.top + 60, width: 80, height: 70 }}><Bubbles /></View>

        <View style={{ paddingHorizontal: 34, marginTop: 72 }}>
          <Animated.View key={mode} entering={FadeInDown.duration(450)}>
            <Txt v="display" color={colors.cream}>{su ? 'Create your account' : 'Welcome back'}</Txt>
            <Txt color={colors.white} style={{ marginTop: 6, marginBottom: 30 }}>
              {su ? 'Your photos and notes stay private to you.' : 'Log in to see your skin journey.'}
            </Txt>
          </Animated.View>

          <Animated.View layout={LinearTransition.springify().damping(18)}>
            {su && (
              <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(180)}>
                <Field label="Name" value={name} onChangeText={setName} autoComplete="given-name" textContentType="givenName" returnKeyType="next" />
              </Animated.View>
            )}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"
              autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
              autoComplete={su ? 'new-password' : 'current-password'} textContentType={su ? 'newPassword' : 'password'}
              returnKeyType="go" onSubmitEditing={submit}
              placeholder={usingSupabase ? undefined : 'Any password works in development'} />

            {!!error && (
              <Animated.View entering={FadeInDown.duration(250)} style={styles.error}>
                <Txt v="small" color={colors.white}>{error}</Txt>
              </Animated.View>
            )}

            <Button title={su ? 'Sign Up' : 'Log In'} onPress={submit} loading={busy} style={{ alignSelf: 'center', width: 210, marginTop: 10 }} />
            <Pressable onPress={() => { setMode(su ? 'login' : 'signup'); setError(''); }} style={{ marginTop: 22, alignSelf: 'center' }}
              accessibilityRole="button" hitSlop={8}>
              <Txt color={colors.white}>
                {su ? 'Already have an account? ' : 'New here? '}
                <Txt color={colors.white} style={{ fontFamily: font.medium, textDecorationLine: 'underline' }}>{su ? 'Log In' : 'Create an account'}</Txt>
              </Txt>
            </Pressable>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  back: { marginLeft: 18, marginTop: 8, width: 44, height: 36, justifyContent: 'center' },
  input: { ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null), height: 50, borderRadius: 25, backgroundColor: colors.cream, paddingHorizontal: 20, fontFamily: font.regular, fontSize: 15, color: colors.ink },
  inputFocus: { shadowColor: colors.cream, shadowOpacity: 0.8, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, borderWidth: 2, borderColor: 'rgba(250,250,245,0.55)' },
  error: { padding: 12, borderRadius: 14, backgroundColor: 'rgba(49,73,76,0.45)', marginBottom: 14 },
});
