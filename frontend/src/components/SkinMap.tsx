// A light, dependency-free slippy map: raster tiles + our own pins, radius ring, pan and zoom.
// Works the same on iOS, Android and web. Tiles: OpenStreetMap's standard tiles (fine for development and demos).
// For production traffic, switch TILE_URL to a keyed provider (MapTiler, Stadia Maps, Mapbox) per their terms.
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { colors, font, spring } from '@/lib/theme';
import { Txt } from './Txt';

export const TILE_URL = (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const T = 256;

export type MapPin = { id: string; lat: number; lng: number; label: string; color: string; selected?: boolean };

const project = (lat: number, lng: number, z: number) => {
  const s = T * 2 ** z;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
};
const metersPerPx = (lat: number, z: number) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;

function Pin({ pin, x, y, onPress }: { pin: MapPin; x: number; y: number; onPress: () => void }) {
  const s = useSharedValue(0);
  useEffect(() => { s.value = withSpring(pin.selected ? 1.25 : 1, spring); }, [pin.selected, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - s.value) * 8 }, { scale: s.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - 18, top: y - 44, width: 36, height: 46, zIndex: pin.selected ? 20 : 10, transformOrigin: 'bottom' }, a]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${pin.label} on the map`} hitSlop={6}>
        <Svg width={36} height={46} viewBox="0 0 36 46">
          <Path d="M18 45 C18 45 3 28 3 17 a15 15 0 0 1 30 0 C33 28 18 45 18 45Z" fill={pin.selected ? colors.ink : colors.sage} stroke="#fff" strokeWidth={2} />
        </Svg>
        <View style={[styles.pinFace, { backgroundColor: pin.color }]}>
          <Txt style={{ fontFamily: font.semibold, fontSize: 12, lineHeight: 15 }} color="#fff">{pin.label.slice(0, 1).toUpperCase()}</Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function SkinMap({ center, radiusKm, pins, height, width, onPin, showYou = true, initialZoom = 12 }: {
  center: { lat: number; lng: number }; radiusKm?: number; pins: MapPin[]; height: number; width: number;
  onPin?: (id: string) => void; showYou?: boolean; initialZoom?: number;
}) {
  const [z, setZ] = useState(initialZoom);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const startOff = useRef(off);
  useEffect(() => { setOff({ x: 0, y: 0 }); }, [center.lat, center.lng]);
  useEffect(() => { setZ(initialZoom); }, [initialZoom]);

  const c = project(center.lat, center.lng, z);
  const cx = c.x - off.x, cy = c.y - off.y;                // world px at the view's centre
  const left = cx - width / 2, top = cy - height / 2;
  const tiles = useMemo(() => {
    const out: { x: number; y: number; key: string }[] = [];
    const n = 2 ** z;
    for (let tx = Math.floor(left / T); tx <= Math.floor((left + width) / T); tx++)
      for (let ty = Math.floor(top / T); ty <= Math.floor((top + height) / T); ty++)
        if (ty >= 0 && ty < n) out.push({ x: tx, y: ty, key: `${z}/${tx}/${ty}` });
    return out;
  }, [z, left, top, width, height]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
    onPanResponderGrant: () => { startOff.current = off; },
    onPanResponderMove: (_, g) => setOff({ x: startOff.current.x + g.dx, y: startOff.current.y + g.dy }),
  }), [off]);

  // pulsing radius ring around "you"
  const pulse = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => { if (!reduce) pulse.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1); }, [pulse, reduce]);
  const ringR = radiusKm ? Math.min(Math.max(width, height), (radiusKm * 1000) / metersPerPx(center.lat, z)) : 0;
  const you = { x: c.x - left, y: c.y - top };
  const pulseStyle = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - pulse.value), transform: [{ scale: 0.2 + 0.8 * pulse.value }] }));

  return (
    <View style={[styles.map, { height, width }]} {...pan.panHandlers}>
      {tiles.map((t) => {
        const n = 2 ** z; const wx = ((t.x % n) + n) % n;
        return <Image key={t.key} source={{ uri: TILE_URL(z, wx, t.y) }} style={{ position: 'absolute', left: t.x * T - left, top: t.y * T - top, width: T, height: T }}
          transition={200} cachePolicy="memory-disk" />;
      })}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(105,140,125,0.10)' }]} />

      {showYou && ringR > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', left: you.x - ringR, top: you.y - ringR, width: ringR * 2, height: ringR * 2 }}>
          <View style={[StyleSheet.absoluteFill, styles.ring]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.ringPulse, pulseStyle]} />
        </View>
      )}
      {pins.map((p) => {
        const w = project(p.lat, p.lng, z);
        return <Pin key={p.id} pin={p} x={w.x - left} y={w.y - top} onPress={() => onPin?.(p.id)} />;
      })}
      {showYou && <View pointerEvents="none" style={[styles.you, { left: you.x - 9, top: you.y - 9 }]} />}

      <View style={styles.zoom}>
        <Pressable onPress={() => setZ((v) => Math.min(15, v + 1))} style={styles.zbtn} accessibilityLabel="Zoom in"><Txt style={{ fontSize: 20 }}>+</Txt></Pressable>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />
        <Pressable onPress={() => setZ((v) => Math.max(9, v - 1))} style={styles.zbtn} accessibilityLabel="Zoom out"><Txt style={{ fontSize: 20 }}>–</Txt></Pressable>
      </View>
      <Txt style={styles.attrib}>© OpenStreetMap contributors</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden', borderRadius: 26, backgroundColor: '#e8ece4' },
  pinFace: { position: 'absolute', left: 8, top: 5, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
  ring: { borderRadius: 9999, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: 'rgba(250,250,245,0.28)' },
  ringPulse: { borderRadius: 9999, backgroundColor: colors.sage },
  you: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: colors.ink, borderWidth: 3, borderColor: '#fff',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4 },
  zoom: { position: 'absolute', right: 10, top: 10, borderRadius: 14, backgroundColor: 'rgba(250,250,245,0.95)', overflow: 'hidden' },
  zbtn: { width: 38, height: 36, alignItems: 'center', justifyContent: 'center' },
  attrib: { position: 'absolute', right: 8, bottom: 4, fontSize: 9, color: colors.inkSoft, backgroundColor: 'rgba(250,250,245,0.7)', paddingHorizontal: 4, borderRadius: 4 },
});
