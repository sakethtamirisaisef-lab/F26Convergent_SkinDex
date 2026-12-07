import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Product } from '@/lib/api';
import { colors } from '@/lib/theme';

// Simple drawn bottles, so the cabinet never depends on brand photography.
const TINTS = ['#ffffff', '#f3e6df', '#e3ecf2', '#f1ead9', '#e9f0e6', '#f6e3e3'];

function tint(p: Product) {
  let h = 0;
  for (const c of p.brand) h = (h * 31 + c.charCodeAt(0)) % 997;
  return TINTS[h % TINTS.length];
}

function shape(p: Product): 'pump' | 'dropper' | 'tube' | 'jar' {
  if (p.category === 'serum' || p.category === 'exfoliant') return 'dropper';
  if (p.category === 'sunscreen' || p.category === 'ointment') return 'tube';
  if (p.slug.includes('cream')) return 'jar';
  return 'pump';
}

export function Bottle({ product, height = 96 }: { product: Product; height?: number }) {
  const t = tint(product);
  const stroke = colors.ink;
  const s = shape(product);
  const w = height * 0.5;
  return (
    <Svg width={w} height={height} viewBox="0 0 50 100">
      {s === 'pump' && (
        <G>
          <Path d="M22 4 H34 V8 H26 V16 H22 Z" fill={colors.sageDeep} />
          <Rect x={19} y={14} width={12} height={10} rx={2} fill={colors.sageDeep} />
          <Rect x={8} y={24} width={34} height={74} rx={8} fill={t} stroke={stroke} strokeOpacity={0.15} />
          <Rect x={13} y={48} width={24} height={26} rx={3} fill={colors.sage} opacity={0.85} />
          <Rect x={16} y={54} width={18} height={3} rx={1.5} fill={colors.cream} />
          <Rect x={16} y={61} width={12} height={3} rx={1.5} fill={colors.cream} opacity={0.8} />
        </G>
      )}
      {s === 'dropper' && (
        <G>
          <Rect x={20} y={6} width={10} height={16} rx={5} fill={colors.ink} />
          <Rect x={17} y={22} width={16} height={10} rx={2} fill={colors.sageDeep} />
          <Rect x={10} y={32} width={30} height={66} rx={6} fill="#c99f6e" opacity={0.85} />
          <Rect x={14} y={52} width={22} height={28} rx={2} fill={t} />
          <Rect x={17} y={58} width={16} height={3} rx={1.5} fill={colors.sageDeep} />
          <Rect x={17} y={65} width={10} height={3} rx={1.5} fill={colors.sageDeep} opacity={0.7} />
        </G>
      )}
      {s === 'tube' && (
        <G>
          <Rect x={16} y={84} width={18} height={14} rx={3} fill={colors.sageDeep} />
          <Path d="M8 6 H42 L36 84 H14 Z" fill={t} stroke={stroke} strokeOpacity={0.15} />
          <Rect x={8} y={6} width={34} height={5} fill={colors.line} />
          <Rect x={15} y={30} width={20} height={4} rx={2} fill={colors.sage} />
          <Rect x={17} y={39} width={14} height={3} rx={1.5} fill={colors.sage} opacity={0.6} />
        </G>
      )}
      {s === 'jar' && (
        <G>
          <Rect x={4} y={50} width={42} height={12} rx={4} fill={colors.sageDeep} />
          <Rect x={6} y={60} width={38} height={38} rx={8} fill={t} stroke={stroke} strokeOpacity={0.15} />
          <Circle cx={25} cy={79} r={8} fill={colors.sage} opacity={0.8} />
        </G>
      )}
    </Svg>
  );
}
