// Skindex design tokens. Colors come straight from the original Figma prototype.
export const colors = {
  sage: '#698c7d',
  sageDeep: '#4a6258',
  ink: '#31494c',
  inkSoft: '#5a7369',
  cream: '#fafaf5',
  mist: '#eef1eb',
  mistDeep: '#d3ddd5',
  leaf: '#8fb3a0',
  leafLight: '#b9d1c2',
  line: '#c9d6cd',
  clay: '#b0705e', // only for "worth a dermatologist's look"
  white: '#ffffff',
};

export const font = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
};

export const radius = { sm: 12, md: 20, lg: 28, pill: 999 };

// One spring for the whole app so every motion feels related.
export const spring = { damping: 18, stiffness: 220, mass: 0.9 };
export const softSpring = { damping: 22, stiffness: 120, mass: 1 };
