// Tab 4: Community. Meet people nearby who share your skin conditions, join local circles, and chat.
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Avatar, COND_COLORS, colorFor } from '@/components/Avatar';
import { BubbleField } from '@/components/BubbleField';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { NavBar } from '@/components/NavBar';
import { PressableScale } from '@/components/PressableScale';
import { Segmented } from '@/components/Segmented';
import { type MapPin, SkinMap } from '@/components/SkinMap';
import { Txt } from '@/components/Txt';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/haptics';
import { colors, font, radius } from '@/lib/theme';

// ---------------------------------------------------------------- types + helpers
type City = { name: string; lat: number; lng: number };
type CProfile = { user_id: string; handle: string; city: string; lat: number; lng: number; conditions: string[]; bio: string; visible: boolean; is_demo: boolean };
type Person = CProfile & { distance_mi: number; shared: string[]; connection: null | { id: number; status: string; outgoing: boolean } };
type Conn = { id: number; status: string; outgoing: boolean; person: CProfile | null; last_message: null | { body: string; mine: boolean; created_at: string } };
type Circle = { condition: string; members: number; posts: number; joined: boolean };
type Post = { id: number; body: string; created_at: string; mine: boolean; author: CProfile | null };

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

function Progress({ step, total }: { step: number; total: number }) {
  // the design's dropper-on-a-line progress bar
  const x = useSharedValue(0);
  useEffect(() => { x.value = withTiming(step / (total - 1), { duration: 450 }); }, [step, total, x]);
  const drop = useAnimatedStyle(() => ({ left: `${x.value * 100}%` }));
  return (
    <View style={{ marginHorizontal: 50, marginTop: 30, height: 60, justifyContent: 'flex-end' }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }).map((_, i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? colors.sage : colors.line }} />)}
      </View>
      <Animated.View style={[{ position: 'absolute', bottom: 2, marginLeft: -8 }, drop]}>
        <Svg width={16} height={44} viewBox="0 0 16 44" fill="none" stroke={colors.sageDeep} strokeWidth={1.4}>
          <Path d="M5 2h6v10H5z" fill={colors.sageDeep} /><Path d="M6 12h4v18l-2 6-2-6z" /><Path d="M8 40v3" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- join flow
function Join({ onJoined }: { onJoined: (p: CProfile) => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { me } = useAuth();
  const [opts, setOpts] = useState<{ conditions: string[]; cities: City[] } | null>(null);
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [conds, setConds] = useState<string[]>([]);
  const [handle, setHandle] = useState(me?.display_name ?? '');
  const [bio, setBio] = useState('');
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api('/v1/community/options').then(setOpts).catch((e) => setError(e.message)); }, []);
  const matches = useMemo(() => (opts && query && !city ? opts.cities.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())).slice(0, 5) : []), [opts, query, city]);

  async function locate() {
    setLocating(true); setError('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('Location permission was not given. You can type your city instead.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const c = await api<City>(`/v1/community/cities/nearest?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
      setCity(c); setQuery(c.name);
    } catch (e: any) { setError(e.message); } finally { setLocating(false); }
  }

  async function finish() {
    if (!city) return;
    setBusy(true); setError('');
    try { const p = await api<CProfile>('/v1/community/me', { method: 'PUT', json: { handle: handle.trim() || 'Skindex member', city: city.name, conditions: conds, bio } }); success(); onJoined(p); }
    catch (e: any) { setError(e.message); setBusy(false); }
  }

  const mapW = width - 20;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#f7f8f3' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 150 }} keyboardShouldPersistTaps="handled">
        <Progress step={step} total={3} />
        {step === 0 && (
          <Animated.View key="s0" entering={FadeInRight.duration(350)}>
            <Txt style={styles.q}>Where are you located?</Txt>
            <View style={styles.search}>
              <Svg width={30} height={36} viewBox="0 0 30 36"><Path d="M15 35 C15 35 2 21 2 13 a13 13 0 0 1 26 0 C28 21 15 35 15 35Z" fill={colors.sage} /><Path d="M15 10a3 3 0 1 0 .01 0" fill="#fff" /></Svg>
              <TextInput value={query} onChangeText={(t) => { setQuery(t); setCity(null); }} placeholder="Search your city" placeholderTextColor="#8aa597"
                style={[styles.searchInput, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} autoCorrect={false} />
            </View>
            {matches.map((c) => (
              <Pressable key={c.name} onPress={() => { setCity(c); setQuery(c.name); }} style={styles.suggest} accessibilityRole="button">
                <Txt>{c.name}</Txt>
              </Pressable>
            ))}
            <Pressable onPress={locate} style={{ marginHorizontal: 30, marginTop: 10 }} accessibilityRole="button">
              <Txt v="label" color={colors.sageDeep}>{locating ? 'Finding you…' : '◎  Use my location'}</Txt>
            </Pressable>
            <View style={{ marginTop: 18, alignItems: 'center' }}>
              <SkinMap center={city ?? { lat: 30.2672, lng: -97.7431 }} radiusKm={city ? 6 : undefined} pins={[]} width={mapW} height={mapW * 0.95}
                showYou={!!city} initialZoom={city ? 12 : 4} />
            </View>
            <Txt v="small" color={colors.inkSoft} style={{ marginHorizontal: 30, marginTop: 10 }}>
              Only your city is shared. Your pin is shifted a few kilometers so it never points to your home.
            </Txt>
          </Animated.View>
        )}
        {step === 1 && opts && (
          <Animated.View key="s1" entering={FadeInRight.duration(350)} style={{ paddingHorizontal: 30 }}>
            <Txt style={[styles.q, { marginHorizontal: 0 }]}>What do you want to connect about?</Txt>
            <Txt color={colors.inkSoft} style={{ marginBottom: 16 }}>We’ll introduce you to people nearby who get it.</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {opts.conditions.map((c) => <Chip key={c} label={c} selected={conds.includes(c)} onPress={() => setConds(conds.includes(c) ? conds.filter((x) => x !== c) : [...conds, c])} />)}
            </View>
          </Animated.View>
        )}
        {step === 2 && (
          <Animated.View key="s2" entering={FadeInRight.duration(350)} style={{ paddingHorizontal: 30 }}>
            <Txt style={[styles.q, { marginHorizontal: 0 }]}>Say hi to your neighbors</Txt>
            <Txt v="label" style={{ marginBottom: 6 }}>Name people will see</Txt>
            <TextInput value={handle} onChangeText={setHandle} maxLength={40} style={[styles.field, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
            <Txt v="label" style={{ marginTop: 16, marginBottom: 6 }}>A line about you (optional)</Txt>
            <TextInput value={bio} onChangeText={setBio} maxLength={280} multiline placeholder="e.g. Figuring out my acne, love a coffee meetup"
              placeholderTextColor="#8aa597" style={[styles.field, { minHeight: 90, textAlignVertical: 'top', paddingTop: 14 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
            <View style={styles.privacy}>
              <Txt v="label" color={colors.sageDeep}>You’re in control</Txt>
              <Txt v="small" style={{ marginTop: 4 }}>Your skin photos and log are never shared. People only see your name, city, the topics you picked and your line. You can hide or leave anytime.</Txt>
            </View>
          </Animated.View>
        )}
        {!!error && <Txt color={colors.clay} style={{ marginHorizontal: 30, marginTop: 12 }}>{error}</Txt>}
      </ScrollView>
      <View style={[styles.joinFooter, { paddingBottom: insets.bottom + 92 }]}>
        {step > 0 && <Button kind="ghost" title="Back" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
        <Button title={step === 0 ? 'Search Skindex' : step === 1 ? 'Continue' : 'Join'} loading={busy}
          disabled={(step === 0 && !city) || (step === 1 && conds.length === 0)}
          onPress={() => (step < 2 ? setStep(step + 1) : finish())} style={{ flex: 2 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------- nearby
const RADII = [{ label: '5 mi', km: 8, zoom: 12 }, { label: '15 mi', km: 24, zoom: 11 }, { label: '40 mi', km: 64, zoom: 10 }];

function PersonCard({ p, selected, onConnect, busy, onPress }: { p: Person; selected: boolean; onConnect: () => void; busy: boolean; onPress: () => void }) {
  const c = p.connection;
  const label = !c ? 'Connect' : c.status === 'accepted' ? 'Message' : c.outgoing ? 'Requested' : 'Accept';
  return (
    <Animated.View layout={LinearTransition.springify().damping(18)} entering={FadeInDown.springify().damping(18)}>
      <PressableScale onPress={onPress} scaleTo={0.98} style={[styles.person, selected && styles.personOn]} accessibilityLabel={`${p.handle}, ${p.distance_mi} miles away`}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Avatar p={p} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Txt v="heading" style={{ fontSize: 17 }}>{p.handle}</Txt>
              {p.is_demo && <View style={styles.demo}><Txt style={{ fontSize: 10, fontFamily: font.medium }} color={colors.inkSoft}>DEMO</Txt></View>}
            </View>
            <Txt v="small" color={colors.inkSoft}>{p.distance_mi} mi away · {p.city.split(',')[0]}</Txt>
          </View>
          <Button kind={label === 'Requested' ? 'ghost' : 'primary'} title={label} loading={busy} disabled={label === 'Requested'}
            onPress={onConnect} style={{ height: 38, paddingHorizontal: 16 }} />
        </View>
        {p.bio ? <Txt v="small" style={{ marginTop: 10 }}>{p.bio}</Txt> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {p.conditions.map((x) => (
            <View key={x} style={[styles.tag, p.shared.includes(x) && { backgroundColor: COND_COLORS[x] ?? colors.sage, borderColor: 'transparent' }]}>
              <Txt v="small" style={{ fontSize: 12 }} color={p.shared.includes(x) ? '#fff' : colors.inkSoft}>{p.shared.includes(x) ? '✓ ' : ''}{x}</Txt>
            </View>
          ))}
        </View>
      </PressableScale>
    </Animated.View>
  );
}

function Nearby({ me }: { me: CProfile }) {
  const { width } = useWindowDimensions();
  const [radiusIdx, setRadiusIdx] = useState(1);
  const [filter, setFilter] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const r = RADII[radiusIdx];

  const load = useCallback(() => {
    api<{ people: Person[] }>(`/v1/community/nearby?radius_km=${r.km}${filter ? `&condition=${encodeURIComponent(filter)}` : ''}`)
      .then((d) => setPeople(d.people)).catch(() => {});
  }, [r.km, filter]);
  useEffect(load, [load]);

  async function connect(p: Person) {
    if (p.connection?.status === 'accepted') return router.push({ pathname: '/chat/[id]', params: { id: String(p.connection.id) } });
    setBusy(p.user_id);
    try {
      const c = p.connection && !p.connection.outgoing
        ? await api<Conn>(`/v1/community/connections/${p.connection.id}/accept`, { method: 'POST' })
        : await api<Conn>('/v1/community/connections', { method: 'POST', json: { user_id: p.user_id } });
      success();
      setPeople((ps) => ps.map((x) => (x.user_id === p.user_id ? { ...x, connection: { id: c.id, status: c.status, outgoing: c.outgoing } } : x)));
    } finally { setBusy(null); }
  }

  const pins: MapPin[] = people.map((p) => ({ id: p.user_id, lat: p.lat, lng: p.lng, label: p.handle, color: colorFor(p), selected: p.user_id === selected }));
  const ordered = selected ? [...people.filter((p) => p.user_id === selected), ...people.filter((p) => p.user_id !== selected)] : people;
  const sharedCount = people.filter((p) => p.shared.length).length;

  return (
    <View>
      <Animated.View entering={FadeIn.duration(500)} style={{ alignItems: 'center', marginTop: 14 }}>
        <SkinMap center={me} radiusKm={r.km} pins={pins} width={width - 32} height={300} onPin={setSelected} initialZoom={r.zoom} />
        <View style={styles.mapBadge}>
          <Txt v="label" color={colors.white}>{people.length} people · {sharedCount} share your skin goals</Txt>
        </View>
      </Animated.View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginTop: 14 }}>
        {RADII.map((x, i) => <Chip key={x.label} size="sm" label={x.label} selected={i === radiusIdx} onPress={() => setRadiusIdx(i)} />)}
        <View style={{ width: 1, backgroundColor: colors.line, marginHorizontal: 4 }} />
        <Chip size="sm" label="Everyone" selected={!filter} onPress={() => setFilter(null)} />
        {[...me.conditions, ...Object.keys(COND_COLORS).filter((c) => !me.conditions.includes(c))].map((c) => (
          <Chip key={c} size="sm" label={c} selected={filter === c} onPress={() => setFilter(filter === c ? null : c)} />
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, marginTop: 14, gap: 10 }}>
        {ordered.map((p) => <PersonCard key={p.user_id} p={p} selected={p.user_id === selected} busy={busy === p.user_id}
          onConnect={() => connect(p)} onPress={() => setSelected(p.user_id)} />)}
        {people.length === 0 && <Txt color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 20 }}>No one here yet. Try a wider radius.</Txt>}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- circles
function Circles({ me }: { me: CProfile }) {
  const [data, setData] = useState<{ city: string; circles: Circle[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => { api('/v1/community/circles').then(setData).catch(() => {}); }, []);
  useEffect(() => { if (open) api<Post[]>(`/v1/community/circles/${encodeURIComponent(open)}/posts`).then(setPosts).catch(() => {}); }, [open]);

  async function send() {
    if (!open || !draft.trim()) return;
    setSending(true);
    try { setPosts(await api<Post[]>(`/v1/community/circles/${encodeURIComponent(open)}/posts`, { method: 'POST', json: { body: draft } })); setDraft(''); success(); }
    finally { setSending(false); }
  }

  if (open) return (
    <Animated.View entering={FadeInRight.duration(300)} style={{ paddingHorizontal: 16, marginTop: 14 }}>
      <Pressable onPress={() => setOpen(null)} accessibilityRole="button"><Txt v="label" color={colors.sageDeep}>← All circles</Txt></Pressable>
      <View style={[styles.circleHead, { backgroundColor: COND_COLORS[open] ?? colors.sage }]}>
        <Txt style={{ fontFamily: font.semibold, fontSize: 22 }} color="#fff">{open} Circle</Txt>
        <Txt v="small" color="#fff">{data?.city} · a space to share what’s working</Txt>
      </View>
      <View style={styles.composer}>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Share a tip, question or meetup…" placeholderTextColor="#8aa597" multiline maxLength={1000}
          style={[{ flex: 1, fontFamily: font.regular, fontSize: 14, color: colors.ink, minHeight: 40 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        <Button title="Post" onPress={send} loading={sending} disabled={!draft.trim()} style={{ height: 38, paddingHorizontal: 18 }} />
      </View>
      {posts.map((p, i) => (
        <Animated.View key={p.id} entering={FadeInDown.delay(i * 60)} style={styles.post}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {p.author ? <Avatar p={p.author} size={34} /> : null}
            <Txt v="label" style={{ flex: 1 }}>{p.mine ? 'You' : p.author?.handle ?? 'Member'}</Txt>
            <Txt v="small" color={colors.inkSoft}>{ago(p.created_at)}</Txt>
          </View>
          <Txt style={{ marginTop: 8 }}>{p.body}</Txt>
        </Animated.View>
      ))}
      {posts.length === 0 && <Txt color={colors.inkSoft} style={{ marginTop: 16 }}>Be the first to post in this circle.</Txt>}
    </Animated.View>
  );

  return (
    <View style={{ paddingHorizontal: 16, marginTop: 14, gap: 10 }}>
      <Txt color={colors.inkSoft}>Local circles in {data?.city ?? me.city}: people near you, organized by skin topic.</Txt>
      {data?.circles.map((c, i) => (
        <Animated.View key={c.condition} entering={FadeInDown.delay(i * 50).springify().damping(18)}>
          <PressableScale onPress={() => setOpen(c.condition)} style={styles.circle} scaleTo={0.98} accessibilityLabel={`${c.condition} circle`}>
            <View style={[styles.circleDot, { backgroundColor: COND_COLORS[c.condition] ?? colors.sage }]} />
            <View style={{ flex: 1 }}>
              <Txt v="heading" style={{ fontSize: 17 }}>{c.condition}</Txt>
              <Txt v="small" color={colors.inkSoft}>{c.members} member{c.members === 1 ? '' : 's'} · {c.posts} post{c.posts === 1 ? '' : 's'}</Txt>
            </View>
            {c.joined && <View style={styles.yours}><Txt v="small" style={{ fontSize: 11 }} color={colors.sageDeep}>Your topic</Txt></View>}
            <Txt color={colors.inkSoft}>›</Txt>
          </PressableScale>
        </Animated.View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- chats
function Chats() {
  const [conns, setConns] = useState<Conn[] | null>(null);
  useEffect(() => { api<Conn[]>('/v1/community/connections').then(setConns).catch(() => setConns([])); }, []);
  async function accept(c: Conn) { await api(`/v1/community/connections/${c.id}/accept`, { method: 'POST' }); setConns((cs) => cs?.map((x) => (x.id === c.id ? { ...x, status: 'accepted' } : x)) ?? null); }
  return (
    <View style={{ paddingHorizontal: 16, marginTop: 14, gap: 10 }}>
      {conns?.length === 0 && <Txt color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 20 }}>No conversations yet. Connect with someone nearby to start one.</Txt>}
      {conns?.map((c, i) => c.person && (
        <Animated.View key={c.id} entering={FadeInDown.delay(i * 60)}>
          <PressableScale onPress={() => c.status === 'accepted' && router.push({ pathname: '/chat/[id]', params: { id: String(c.id) } })} style={styles.circle} scaleTo={0.98}>
            <Avatar p={c.person} />
            <View style={{ flex: 1 }}>
              <Txt v="heading" style={{ fontSize: 16 }}>{c.person.handle}</Txt>
              <Txt v="small" color={colors.inkSoft} numberOfLines={1}>
                {c.status === 'pending' ? (c.outgoing ? 'Request sent' : 'Wants to connect') : c.last_message ? `${c.last_message.mine ? 'You: ' : ''}${c.last_message.body}` : 'Say hello 👋'}
              </Txt>
            </View>
            {c.status === 'pending' && !c.outgoing && <Button title="Accept" onPress={() => accept(c)} style={{ height: 36, paddingHorizontal: 14 }} />}
            {c.last_message && <Txt v="small" color={colors.inkSoft}>{ago(c.last_message.created_at)}</Txt>}
          </PressableScale>
        </Animated.View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- screen
export default function Community() {
  const insets = useSafeAreaInsets();
  const [me, setMe] = useState<CProfile | null | undefined>(undefined);
  const [tab, setTab] = useState('Nearby');
  const [menu, setMenu] = useState(false);
  useEffect(() => { api<CProfile | null>('/v1/community/me').then(setMe).catch(() => setMe(null)); }, []);

  async function toggleVisible() {
    if (!me) return;
    setMe(await api<CProfile>('/v1/community/me', { method: 'PUT', json: { handle: me.handle, city: me.city, conditions: me.conditions, bio: me.bio, visible: !me.visible } }));
  }
  async function leave() { await api('/v1/community/me', { method: 'DELETE' }); setMe(null); setMenu(false); }

  return (
    <View style={{ flex: 1, backgroundColor: colors.mist }}>
      {me === null ? <Join onJoined={setMe} /> : me ? (
        <>
          <BubbleField />
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
            <Animated.View entering={FadeInDown.duration(450)} style={{ paddingHorizontal: 20, flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: font.semibold, fontSize: 32, lineHeight: 40 }} color={colors.sage}>Your Community</Txt>
                <Txt color={colors.ink}>People near {me.city.split(',')[0]} who get it.</Txt>
              </View>
              <PressableScale onPress={() => setMenu(!menu)} style={styles.gear} accessibilityLabel="Community settings">
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.8}><Path d="M4 7h16M4 12h16M4 17h16" /></Svg>
              </PressableScale>
            </Animated.View>
            {menu && (
              <Animated.View entering={FadeInDown.duration(250)} style={styles.menu}>
                <Pressable onPress={toggleVisible} style={styles.menuRow}><Txt>{me.visible ? 'Hide me from the map' : 'Show me on the map'}</Txt></Pressable>
                <Pressable onPress={leave} style={styles.menuRow}><Txt color={colors.clay}>Leave the community</Txt></Pressable>
              </Animated.View>
            )}
            <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
              <Segmented options={['Nearby', 'Circles', 'Chats']} value={tab} onChange={setTab} />
            </View>
            {tab === 'Nearby' && <Nearby me={me} />}
            {tab === 'Circles' && <Circles me={me} />}
            {tab === 'Chats' && <Chats />}
            <Txt v="small" color={colors.inkSoft} style={{ textAlign: 'center', marginTop: 24, marginHorizontal: 30 }}>
              Community members share experiences, not medical advice. Be kind. Report anything that feels off.
            </Txt>
          </ScrollView>
        </>
      ) : null}
      <NavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  q: { fontFamily: font.semibold, fontSize: 32, lineHeight: 44, color: '#3f584e', marginHorizontal: 30, marginTop: 28, marginBottom: 18 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: 24, height: 60, borderRadius: 30, borderWidth: 1.4, borderColor: colors.sage, paddingHorizontal: 20, backgroundColor: '#fff' },
  searchInput: { flex: 1, fontFamily: font.regular, fontSize: 20, color: colors.sage },
  suggest: { marginHorizontal: 30, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  field: { height: 50, borderRadius: 18, borderWidth: 1.2, borderColor: colors.sage, paddingHorizontal: 16, fontFamily: font.regular, fontSize: 15, color: colors.ink, backgroundColor: '#fff' },
  privacy: { marginTop: 20, padding: 16, borderRadius: radius.md, backgroundColor: colors.mistDeep },
  joinFooter: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 24, paddingTop: 12, backgroundColor: 'rgba(247,248,243,0.96)' },
  mapBadge: { position: 'absolute', left: 28, top: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(49,73,76,0.82)' },
  person: { padding: 16, borderRadius: radius.lg, backgroundColor: 'rgba(250,250,245,0.92)', borderWidth: 1.5, borderColor: 'transparent' },
  personOn: { borderColor: colors.sage, backgroundColor: '#fff' },
  demo: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.mistDeep },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  circle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: 'rgba(250,250,245,0.92)' },
  circleDot: { width: 40, height: 40, borderRadius: 20 },
  yours: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.mistDeep },
  circleHead: { marginTop: 12, padding: 18, borderRadius: radius.lg },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: '#fff' },
  post: { marginTop: 10, padding: 14, borderRadius: radius.md, backgroundColor: 'rgba(250,250,245,0.92)' },
  gear: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(250,250,245,0.9)', alignItems: 'center', justifyContent: 'center' },
  menu: { marginHorizontal: 20, marginTop: 10, borderRadius: radius.md, backgroundColor: '#fff', overflow: 'hidden' },
  menuRow: { padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
