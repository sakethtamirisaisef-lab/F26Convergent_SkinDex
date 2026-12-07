import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/lib/theme';

/** Sage at the top melting into soft white at the bottom (cabinet screens). */
export function GreenFade() {
  return (
    <LinearGradient pointerEvents="none" colors={[colors.sage, colors.sage, '#a9bfb3', '#e6ece5']}
      locations={[0, 0.5, 0.78, 1]} style={StyleSheet.absoluteFill} />
  );
}
