// Face scan: live front camera, oval guide, and a scan sweep when the photo is taken.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Txt } from '@/components/Txt';
import { thud } from '@/lib/haptics';
import { colors, radius } from '@/lib/theme';

async function squareJpeg(uri: string, w: number, h: number) {
  const side = Math.min(w, h);
  const ctx = ImageManipulator.manipulate(uri).crop({ originX: (w - side) / 2, originY: (h - side) / 2, width: side, height: side })
    .resize({ width: 1080, height: 1080 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.88, format: SaveFormat.JPEG });
  return out.uri;
}

export default function Scan() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState('');
  const reduce = useReducedMotion();
  const gid = `sweep${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const winW = Math.min(width, 430);
  const winH = winW * 1.02;
  const ovalW = winW * 0.56;
  const ovalH = winH * 0.78;

  // idle: the guide breathes; capture: a line sweeps through the oval
  const breathe = useSharedValue(0);
  const sweep = useSharedValue(-1);
  const white = useSharedValue(0);
  useEffect(() => {
    if (!reduce) breathe.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breathe, reduce]);
  const ovalStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.value * 0.015 }], opacity: 0.75 + breathe.value * 0.25 }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: sweep.value < 0 ? 0 : 1 - Math.max(0, sweep.value - 0.85) * 6,
    transform: [{ translateY: (Math.max(0, sweep.value) - 0.5) * ovalH }],
  }));
  const whiteStyle = useAnimatedStyle(() => ({ opacity: white.value }));

  async function capture() {
    if (busy) return;
    if (!ready || !cam.current) return pick();
    setBusy(true);
    setError('');
    thud();
    try {
      if (flash) white.value = withTiming(1, { duration: 120 });
      sweep.value = 0;
      sweep.value = withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) });
      const shot = await cam.current.takePictureAsync({ quality: 0.9 });
      white.value = withTiming(0, { duration: 400 });
      const uri = await squareJpeg(shot.uri, shot.width, shot.height);
      setTimeout(() => router.replace({ pathname: '/checkin', params: { uri } }), reduce ? 0 : 650);
    } catch (e: any) {
      white.value = withTiming(0, { duration: 200 });
      sweep.value = -1;
      setError("Couldn't take the photo. Try again, or upload one instead.");
      setBusy(false);
    }
  }

  async function pick() {
    setError('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setBusy(true);
    try {
      const uri = await squareJpeg(a.uri, a.width, a.height);
      router.replace({ pathname: '/checkin', params: { uri } });
    } catch {
      setError("That photo couldn't be opened. Try another.");
      setBusy(false);
    }
  }

  const granted = perm?.granted;
  return (
    <View style={{ flex: 1, backgroundColor: colors.mist, paddingTop: insets.top }}>
      <ScreenHeader title="Today’s Skin" step={0} />

      <Animated.View entering={FadeIn.duration(500)} style={[styles.window, { width: winW, height: winH, marginTop: 18 }]}>
        {granted ? (
          <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="front" mirror onCameraReady={() => setReady(true)}
            onMountError={() => setError('The camera isn’t available here. Upload a photo instead.')} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.permission]}>
            <Txt v="heading" color={colors.sageDeep} style={{ textAlign: 'center' }}>Let Skindex use your camera</Txt>
            <Txt color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 6, marginBottom: 18 }}>
              Your photo stays private to you. You can also upload one.
            </Txt>
            <Button title={perm?.canAskAgain === false ? 'Camera blocked in settings' : 'Turn on camera'} onPress={requestPerm}
              disabled={perm?.canAskAgain === false} />
          </View>
        )}

        {/* dim outside the oval */}
        <Svg pointerEvents="none" width={winW} height={winH} style={StyleSheet.absoluteFill}>
          <Path fillRule="evenodd" fill="rgba(238,241,235,0.28)"
            d={`M0 0H${winW}V${winH}H0Z M${winW / 2 - ovalW / 2} ${winH * 0.44} a${ovalW / 2} ${ovalH / 2} 0 1 0 ${ovalW} 0 a${ovalW / 2} ${ovalH / 2} 0 1 0 ${-ovalW} 0Z`} />
        </Svg>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: winW / 2 - ovalW / 2, top: winH * 0.44 - ovalH / 2, width: ovalW, height: ovalH }, ovalStyle]}>
          <Svg width={ovalW} height={ovalH}>
            <Ellipse cx={ovalW / 2} cy={ovalH / 2} rx={ovalW / 2 - 1} ry={ovalH / 2 - 1} stroke={colors.white} strokeWidth={1.6} fill="none" />
          </Svg>
        </Animated.View>
        {/* scan sweep, clipped to the oval's box */}
        <View pointerEvents="none" style={{ position: 'absolute', left: winW / 2 - ovalW / 2, top: winH * 0.44 - ovalH / 2, width: ovalW, height: ovalH,
          borderRadius: ovalW / 2, overflow: 'hidden', justifyContent: 'center' }}>
          <Animated.View style={[{ height: 60, width: '100%' }, lineStyle]}>
            <Svg width="100%" height={60}>
              <Defs>
                <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.leafLight} stopOpacity={0} />
                  <Stop offset="0.8" stopColor={colors.leafLight} stopOpacity={0.45} />
                  <Stop offset="1" stopColor={colors.white} stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width="100%" height={60} fill={`url(#${gid})`} />
            </Svg>
          </Animated.View>
        </View>
      </Animated.View>

      <Txt color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 14 }}>
        {busy ? 'Hold still…' : 'Face a window for natural light'}
      </Txt>
      {!!error && <Animated.View entering={FadeInDown}><Txt color={colors.clay} style={{ textAlign: 'center', marginTop: 6, paddingHorizontal: 30 }}>{error}</Txt></Animated.View>}

      <View style={[styles.controls, { paddingBottom: insets.bottom + 22 }]}>
        <PressableScale onPress={pick} style={styles.side} accessibilityLabel="Upload a photo">
          <Svg width={34} height={30} viewBox="0 0 34 30" fill="none" stroke={colors.inkSoft} strokeWidth={1.6} strokeLinejoin="round">
            <Rect x={1} y={1} width={32} height={28} rx={3} /><Path d="M1 23l9-9 7 7 5-5 11 11" /><Path d="M24 9.5a2.5 2.5 0 1 0 0-.01" />
          </Svg>
          <Txt v="small" color={colors.inkSoft}>Upload</Txt>
        </PressableScale>

        <PressableScale onPress={capture} scaleTo={0.9} accessibilityLabel="Take photo" style={styles.shutterRing}>
          <View style={[styles.shutter, busy && { backgroundColor: colors.leafLight }]} />
        </PressableScale>

        <PressableScale onPress={() => setFlash((f) => !f)} style={styles.side} accessibilityLabel={flash ? 'Screen flash on' : 'Screen flash off'}
          accessibilityRole="switch" accessibilityState={{ checked: flash }}>
          <Svg width={26} height={30} viewBox="0 0 26 30" fill={flash ? colors.sage : 'none'} stroke={flash ? colors.sage : colors.inkSoft} strokeWidth={1.6} strokeLinejoin="round">
            <Path d="M15 1L3 17h9l-2 12 13-17h-9z" />
            {!flash && <Path d="M2 3l22 25" stroke={colors.inkSoft} />}
          </Svg>
          <Txt v="small" color={colors.inkSoft}>{flash ? 'Flash on' : 'Flash off'}</Txt>
        </PressableScale>
      </View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#fff' }, whiteStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { alignSelf: 'center', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.mistDeep },
  permission: { alignItems: 'center', justifyContent: 'center', padding: 30 },
  controls: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 20 },
  side: { alignItems: 'center', gap: 6, width: 80 },
  shutterRing: { width: 86, height: 86, borderRadius: 43, borderWidth: 2, borderColor: colors.inkSoft, alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.white },
});
