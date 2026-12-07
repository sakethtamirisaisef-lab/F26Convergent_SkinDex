// Tab 2. Page one is the Derm Cabinet (the partner-curated artwork, every product tappable).
// Page two is Your Cabinet (what you've added). Swipe, or use the arrow at the bottom.
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance,
  StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat,
  withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { GreenFade } from '@/components/GreenFade';
import { NavBar } from '@/components/NavBar';
import { PressableScale } from '@/components/PressableScale';
import { ProductArt } from '@/components/ProductArt';
import { type Anchor, ProductCallout } from '@/components/ProductCallout';
import { Txt } from '@/components/Txt';
import { api, type Product } from '@/lib/api';
import { success } from '@/lib/haptics';
import { DERM_ART_ASPECT, artHeight, dermBoxes, dermCabinetArt, productImages } from '@/lib/productArt';
import { colors, font, spring } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

type Selected = { product: Product; anchor: Anchor; page: 0 | 1 };

// ---------------------------------------------------------------- Derm Cabinet
function PoppedProduct({ slug, box, w, h }: { slug: string; box: [number, number, number, number]; w: number; h: number }) {
  // the tapped product lifts out of the artwork
  const s = useSharedValue(1);
  useEffect(() => { s.value = withSpring(1.12, spring); }, [s]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -(s.value - 1) * 60 }, { scale: s.value }] }));
  const [l, t, r, b] = box;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: l * w, top: t * h, width: (r - l) * w, height: (b - t) * h,
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, zIndex: 5 }, a]}>
      <Image source={productImages[slug]} style={{ width: '100%', height: '100%' }} contentFit="contain" />
    </Animated.View>
  );
}

function DermCabinet({ products, mine, selected, onSelect }: {
  products: Product[]; mine: Set<number>; selected: Selected | null; onSelect: (p: Product, a: Anchor) => void;
}) {
  const [w, setW] = useState(0);
  const h = w / DERM_ART_ASPECT;
  const bySlug = useMemo(() => Object.fromEntries(products.map((p) => [p.slug, p])), [products]);
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={w ? { width: '100%', height: h } : { width: '100%', aspectRatio: DERM_ART_ASPECT }}>
      {w > 0 && (
        <>
          <Image source={dermCabinetArt} style={{ width: w, height: h }} contentFit="contain" transition={300} />
          {Object.entries(dermBoxes).map(([slug, box]) => {
            const p = bySlug[slug];
            if (!p) return null;
            const [l, t, r, b] = box;
            const active = selected?.page === 0 && selected.product.slug === slug;
            return (
              <React.Fragment key={slug}>
                <Pressable
                  onPress={() => onSelect(p, { x: ((l + r) / 2) * w, top: t * h, bottom: b * h })}
                  accessibilityRole="button" accessibilityLabel={`${p.brand} ${p.name}`}
                  style={{ position: 'absolute', left: l * w - 4, top: t * h - 4, width: (r - l) * w + 8, height: (b - t) * h + 8 }} />
                {mine.has(p.id) && !active && (
                  <Animated.View entering={ZoomIn.springify()} pointerEvents="none" style={[styles.badge, { left: r * w - 12, top: t * h - 6 }]}>
                    <Svg width={10} height={10} viewBox="0 0 16 16"><Path d="M3 8.5l3.2 3.2L13 4.5" stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" /></Svg>
                  </Animated.View>
                )}
                {active && <PoppedProduct slug={slug} box={box} w={w} h={h} />}
              </React.Fragment>
            );
          })}
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- Your Cabinet
const PER_SHELF = 5;

function Grain({ w, h }: { w: number; h: number }) {
  // a few soft wood-grain lines, like the artwork
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      {[0.18, 0.34, 0.52, 0.7, 0.86].map((f, i) => (
        <Path key={i} fill="none" stroke="#c9ae88" strokeWidth={1.6} opacity={0.5}
          d={`M${w * f} 0 C ${w * f - 30} ${h * 0.25}, ${w * f + 34} ${h * 0.45}, ${w * f - 8} ${h * 0.65} S ${w * f + 20} ${h * 0.9}, ${w * f - 6} ${h}`} />
      ))}
    </Svg>
  );
}

function YourCabinet({ items, selected, onSelect, onBrowse }: {
  items: Product[]; selected: Selected | null; onSelect: (p: Product, a: Anchor) => void; onBrowse: () => void;
}) {
  const [w, setW] = useState(0);
  const h = w * 1.22;
  const inset = Math.round(w * 0.07);
  const innerW = w - inset * 2;
  const shelfYs = [0.47, 0.71, 0.95].map((f) => f * h); // shelf surfaces, top to bottom
  const gap = shelfYs[1] - shelfYs[0];                    // room between shelves
  const scale = (h * 0.215) / 200;                        // a typical bottle (~200 artwork px) fills most of a shelf
  // fill from the bottom shelf up, like setting things down
  const shelves: Product[][] = [[], [], []];
  items.slice(0, PER_SHELF * 3).forEach((p, i) => { shelves[2 - Math.floor(i / PER_SHELF)].push(p); });
  const slotW = innerW / PER_SHELF;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ width: '100%', height: h || 300 }}>
      {w > 0 && (
        <>
          <View style={[styles.arch, { width: w, height: h, borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2 }]}>
            <Grain w={w} h={h} />
            <View style={[styles.archInner, { left: inset, right: inset, top: inset, bottom: 0,
              borderTopLeftRadius: innerW / 2, borderTopRightRadius: innerW / 2 }]}>
              <Grain w={innerW} h={h - inset} />
            </View>
            {shelfYs.map((y, i) => <View key={i} style={[styles.shelf, { top: y, left: inset - 4, right: inset - 4 }]} />)}
          </View>

          {shelves.map((row, s) => row.map((p, i) => {
            const ph = Math.min(gap - 14, Math.max(44, artHeight(p.slug) * scale));
            const cx = inset + slotW * (i + 0.5);
            const top = shelfYs[s] - ph;
            const active = selected?.page === 1 && selected.product.id === p.id;
            return (
              <Animated.View key={p.id} entering={FadeInDown.delay(70 * (s * PER_SHELF + i)).springify().damping(15)}
                style={{ position: 'absolute', top, left: cx - slotW / 2, width: slotW, height: ph, alignItems: 'center',
                  justifyContent: 'flex-end', zIndex: active ? 5 : 1 }}>
                <PressableScale onPress={() => onSelect(p, { x: cx, top, bottom: shelfYs[s] })} scaleTo={0.92}
                  accessibilityLabel={`${p.brand} ${p.name}`}
                  style={active ? { transform: [{ translateY: -8 }, { scale: 1.1 }] } : undefined}>
                  <ProductArt product={p} height={ph} />
                </PressableScale>
              </Animated.View>
            );
          }))}

          {items.length === 0 && (
            <Animated.View entering={FadeIn.delay(200)} style={[styles.empty, { top: h * 0.2, left: inset + 14, right: inset + 14 }]}>
              <Txt v="heading" color={colors.sageDeep} style={{ textAlign: 'center' }}>Your cabinet is empty</Txt>
              <Txt v="small" color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 6, marginBottom: 14 }}>
                Tap any product in the Derm Cabinet and add it here.
              </Txt>
              <Button title="Browse Derm Cabinet" onPress={onBrowse} style={{ height: 44 }} />
            </Animated.View>
          )}
          {items.length > PER_SHELF * 3 && (
            <Txt v="small" color={colors.cream} style={{ position: 'absolute', top: h + 8, left: 0, right: 0, textAlign: 'center' }}>
              Showing {PER_SHELF * 3} of {items.length} products
            </Txt>
          )}
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- page switch
function Arrow({ dir }: { dir: 'left' | 'right' }) {
  const x = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    x.value = withRepeat(withSequence(withTiming(dir === 'right' ? 4 : -4, { duration: 600, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 600, easing: Easing.inOut(Easing.sin) })), -1);
  }, [dir, reduce, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Animated.View style={a}>
      <Svg width={20} height={14} viewBox="0 0 20 14" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d={dir === 'right' ? 'M1 7h17M12 1l6 6-6 6' : 'M19 7H2M8 1L2 7l6 6'} />
      </Svg>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- screen
type Box = { y: number; w: number; h: number };

export default function Cabinet() {
  const insets = useSafeAreaInsets();
  const { width, height: winH } = useWindowDimensions();
  const params = useLocalSearchParams<{ view?: string }>();
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState<0 | 1>(params.view === 'mine' ? 1 : 0);
  const featured = useApi<Product[]>('/v1/products?featured=true');
  const cabinet = useApi<Product[]>('/v1/cabinet');
  const [selected, setSelected] = useState<Selected | null>(null);
  const [busy, setBusy] = useState(false);
  const [boxes, setBoxes] = useState<Record<0 | 1, Box>>({ 0: { y: 0, w: 0, h: 0 }, 1: { y: 0, w: 0, h: 0 } });

  const mine = useMemo(() => new Set((cabinet.data ?? []).map((p) => p.id)), [cabinet.data]);
  const contentW = Math.min(width - 28, 440);

  useEffect(() => {
    if (params.view === 'mine') setTimeout(() => pager.current?.scrollTo({ x: width, animated: false }), 0);
  }, [params.view, width]);

  const goTo = useCallback((p: 0 | 1) => {
    setSelected(null);
    pager.current?.scrollTo({ x: p * width, animated: true });
    setPage(p);
  }, [width]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / width) as 0 | 1;
    if (p !== page) { setPage(p); setSelected(null); }
  };

  async function toggle(p: Product) {
    setBusy(true);
    try {
      if (mine.has(p.id)) {
        await api(`/v1/cabinet/${p.id}`, { method: 'DELETE' });
        cabinet.setData((cabinet.data ?? []).filter((x) => x.id !== p.id));
        if (selected?.page === 1) setSelected(null);
      } else {
        cabinet.setData(await api<Product[]>('/v1/cabinet', { method: 'POST', json: { product_id: p.id } }));
        success();
      }
    } finally {
      setBusy(false);
    }
  }

  const header = (pg: 0 | 1) => (
    <Animated.View entering={FadeInDown.duration(450)} style={{ width: contentW, alignSelf: 'center', marginBottom: 18 }}>
      {pg === 0 ? (
        <Txt style={{ fontFamily: font.semibold, fontSize: 26, lineHeight: 34 }} color={colors.white}>
          {'Featured by Our\nDermatology Partners'}
        </Txt>
      ) : (
        <>
          <Txt style={{ fontFamily: font.semibold, fontSize: 36, lineHeight: 44, textAlign: 'center' }} color={colors.white}>Your Cabinet</Txt>
          <Txt color={colors.white} style={{ textAlign: 'center', fontSize: 19, lineHeight: 26 }}>Here are some products for you!</Txt>
        </>
      )}
    </Animated.View>
  );

  const footerBottom = Math.max(insets.bottom, 12) + 84;

  return (
    <View style={{ flex: 1, backgroundColor: colors.sage }}>
      <GreenFade />
      <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd}
        onScrollEndDrag={onScrollEnd} scrollEnabled={!selected} contentOffset={{ x: page * width, y: 0 }}>
        {([0, 1] as const).map((pg) => (
          <ScrollView key={pg} style={{ width }} scrollEnabled={!selected} showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: footerBottom + 70 }}>
            {header(pg)}
            <View style={{ width: contentW, alignSelf: 'center', zIndex: 10 }}
              onLayout={(e) => { const l = e.nativeEvent.layout; setBoxes((b) => ({ ...b, [pg]: { y: l.y, w: l.width, h: l.height } })); }}>
              {pg === 0 ? (
                <DermCabinet products={featured.data ?? []} mine={mine} selected={selected}
                  onSelect={(p, anchor) => setSelected({ product: p, anchor, page: 0 })} />
              ) : (
                <YourCabinet items={cabinet.data ?? []} selected={selected} onBrowse={() => goTo(0)}
                  onSelect={(p, anchor) => setSelected({ product: p, anchor, page: 1 })} />
              )}
              {selected && selected.page === pg && (
                <ProductCallout
                  product={selected.product} anchor={selected.anchor}
                  area={{ width: boxes[pg].w, height: boxes[pg].h, topRoom: boxes[pg].y, maxBottom: winH - (Math.max(insets.bottom, 12) + 96) - boxes[pg].y }}
                  inCabinet={mine.has(selected.product.id)} busy={busy}
                  actionLabel={pg === 1 ? 'Remove from Your Cabinet' : undefined}
                  onToggle={() => toggle(selected.product)} onClose={() => setSelected(null)} />
              )}
            </View>
            {featured.error && pg === 0 ? <Txt color={colors.cream} style={{ margin: 24 }}>{featured.error}</Txt> : null}
          </ScrollView>
        ))}
      </ScrollView>

      {!selected && (
        <Animated.View entering={FadeIn.delay(400)} pointerEvents="box-none" style={[styles.footer, { bottom: footerBottom }]}>
          <View pointerEvents="none" style={[styles.dots, page === 0 ? { left: 4 } : { right: 4 }]}>
            {[0, 1].map((i) => <View key={i} style={[styles.dot, i === page && styles.dotOn]} />)}
          </View>
          <PressableScale onPress={() => goTo(page === 0 ? 1 : 0)} style={[styles.switch, { marginLeft: page === 0 ? 'auto' : 0 }]}
            accessibilityRole="button" accessibilityLabel={page === 0 ? 'Go to Your Cabinet' : 'Go to Derm Cabinet'}>
            {page === 1 && <Arrow dir="left" />}
            <Txt v="label" style={{ fontSize: 14 }}>{page === 0 ? `Your Cabinet${mine.size ? ` (${mine.size})` : ''}` : 'Derm Cabinet'}</Txt>
            {page === 0 && <Arrow dir="right" />}
          </PressableScale>
        </Animated.View>
      )}
      <NavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: colors.sageDeep, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#fff', zIndex: 4 },
  arch: { position: 'absolute', left: 0, top: 0, backgroundColor: '#cfb998', overflow: 'hidden' },
  archInner: { position: 'absolute', backgroundColor: '#e4d3b8', overflow: 'hidden' },
  shelf: { position: 'absolute', height: 10, backgroundColor: '#8a7056', borderRadius: 2,
    shadowColor: '#4a3a28', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  empty: { position: 'absolute', backgroundColor: 'rgba(250,250,245,0.92)', borderRadius: 26, padding: 18 },
  footer: { position: 'absolute', left: 22, right: 22, height: 42, flexDirection: 'row', alignItems: 'center' },
  dots: { position: 'absolute', top: 18, flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(250,250,245,0.45)' },
  dotOn: { width: 18, backgroundColor: colors.cream },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, height: 42, borderRadius: 21, backgroundColor: colors.cream,
    shadowColor: '#1c2a24', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
});
