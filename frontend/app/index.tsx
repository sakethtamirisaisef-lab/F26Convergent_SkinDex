// Splash -> welcome. Signed-in users go straight to their skin log.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bubbles } from '@/components/Bubbles';
import { Button } from '@/components/Button';
import { Txt } from '@/components/Txt';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function Welcome() {
  const { me } = useAuth();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<'logo' | 'welcome'>('logo');
  const logoO = useSharedValue(0);
  const logoS = useSharedValue(0.92);
  const veil = useSharedValue(1);

  useEffect(() => {
    if (me) return;
    const ease = Easing.out(Easing.cubic);
    logoO.value = withTiming(1, { duration: 700, easing: ease });
    logoS.value = withTiming(1, { duration: 1100, easing: ease });
    veil.value = withDelay(1500, withTiming(0, { duration: 700, easing: Easing.inOut(Easing.quad) }));
    const t = setTimeout(() => setStage('welcome'), 1550);
    return () => clearTimeout(t);
  }, [me, logoO, logoS, veil]);

  const logoStyle = useAnimatedStyle(() => ({ opacity: logoO.value, transform: [{ scale: logoS.value }] }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  if (me) return <Redirect href={me.has_preferences ? '/cabinet' : { pathname: '/quiz', params: { onboarding: '1' } }} />;

  const artH = Math.min(height, width * (852 / 393));
  return (
    <View style={{ flex: 1, backgroundColor: colors.sage }}>
      <Image source={require('../assets/images/welcome-face.png')} contentFit="cover"
        style={{ position: 'absolute', top: 0, left: 0, width, height: artH }} />
      <LinearGradient colors={['rgba(105,140,125,0)', 'rgba(105,140,125,0.55)', colors.sage]} locations={[0.35, 0.55, 0.72]}
        style={StyleSheet.absoluteFill} />

      {stage === 'welcome' && (
        <View style={[styles.content, { paddingBottom: insets.bottom + 18 }]}>
          <Animated.View entering={FadeIn.delay(150).duration(900)} style={{ width: 90, height: 70, marginBottom: 6 }}>
            <Bubbles />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250).duration(700).springify().damping(18)}>
            <Txt v="display" color={colors.cream} style={{ maxWidth: 260 }}>Your skin journey, in one place</Txt>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(420).duration(700).springify().damping(18)}>
            <Txt v="heading" color={colors.white} style={{ marginTop: 14, maxWidth: 260, fontSize: 17, lineHeight: 26 }}>
              Track progress, get personalized care, and connect with your dermatologist
            </Txt>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(620).duration(700).springify().damping(16)} style={{ marginTop: 40, alignItems: 'center' }}>
            <Button title="Get Started" onPress={() => router.push({ pathname: '/auth', params: { mode: 'signup' } })} style={{ width: 210 }} />
            <Button kind="quiet" title="Log In" onPress={() => router.push({ pathname: '/auth', params: { mode: 'login' } })} style={{ marginTop: 10 }} />
          </Animated.View>
        </View>
      )}

      <Animated.View pointerEvents={stage === 'logo' ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, styles.splash, veilStyle]}>
        <LinearGradient colors={['#dfe9e1', colors.mist]} style={StyleSheet.absoluteFill} />
        <Animated.View style={logoStyle}>
          <Image source={require('../assets/images/logo.png')} contentFit="contain" style={{ width: Math.min(300, width * 0.75), height: 110 }} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 40 },
  splash: { alignItems: 'center', justifyContent: 'center' },
});
