import { Image } from 'expo-image';
import React from 'react';

import type { Product } from '@/lib/api';
import { artHeight, artWidth, productImages } from '@/lib/productArt';
import { Bottle } from './Bottle';

/** The product's photo when we have one, otherwise a drawn bottle. Sized by height. */
export function ProductArt({ product, height }: { product: Product; height: number }) {
  const src = productImages[product.slug];
  if (!src) return <Bottle product={product} height={height} />;
  const w = (artWidth(product.slug) / artHeight(product.slug)) * height;
  return <Image source={src} style={{ width: w, height }} contentFit="contain" accessibilityIgnoresInvertColors />;
}
