// Product photos (cut out from the Derm Cabinet artwork) and where each product sits in that artwork.
// Boxes are fractions of the artwork: [left, top, right, bottom]. Generated from cabinet.webp.
export const productImages: Record<string, number> = {
  'aquaphor-healing-ointment': require('../../assets/products/aquaphor-healing-ointment.png'),
  'bubble-cosmic-silk-toner': require('../../assets/products/bubble-cosmic-silk-toner.png'),
  'byoma-hydrating-serum': require('../../assets/products/byoma-hydrating-serum.png'),
  'cerave-daily-moisturizing-lotion': require('../../assets/products/cerave-daily-moisturizing-lotion.png'),
  'cetaphil-gentle-skin-cleanser': require('../../assets/products/cetaphil-gentle-skin-cleanser.png'),
  'circe-phytofacial': require('../../assets/products/circe-phytofacial.png'),
  'drunk-elephant-b-goldi-drops': require('../../assets/products/drunk-elephant-b-goldi-drops.png'),
  'garnier-deep-pore-wash': require('../../assets/products/garnier-deep-pore-wash.png'),
  'glow-recipe-niacinamide-drops': require('../../assets/products/glow-recipe-niacinamide-drops.png'),
  'glow-recipe-watermelon-toner': require('../../assets/products/glow-recipe-watermelon-toner.png'),
  'herbivore-green-magic': require('../../assets/products/herbivore-green-magic.png'),
  'la-mer-uv-fluid-spf50': require('../../assets/products/la-mer-uv-fluid-spf50.png'),
  'neutrogena-hydro-boost-serum': require('../../assets/products/neutrogena-hydro-boost-serum.png'),
  'neutrogena-hydro-boost-water-gel': require('../../assets/products/neutrogena-hydro-boost-water-gel.png'),
  'partner-face-oil': require('../../assets/products/partner-face-oil.png'),
  'paul-mitchell-super-skinny-serum': require('../../assets/products/paul-mitchell-super-skinny-serum.png'),
  'the-ordinary-hyaluronic-acid-b5': require('../../assets/products/the-ordinary-hyaluronic-acid-b5.png'),
  'the-ordinary-glycolic-acid-toner': require('../../assets/products/the-ordinary-glycolic-acid-toner.png'),
  'tower-28-sos-gel-cleanser': require('../../assets/products/tower-28-sos-gel-cleanser.png'),
};

// Clean product shots (with brand marks) for the onboarding shelf picker.
export const shelfImages: Record<string, number> = {
  'bubble-cosmic-silk-toner': require('../../assets/shelf/bubble-cosmic-silk-toner.png'),
  'cerave-daily-moisturizing-lotion': require('../../assets/shelf/cerave-daily-moisturizing-lotion.png'),
  'garnier-deep-pore-wash': require('../../assets/shelf/garnier-deep-pore-wash.png'),
  'glow-recipe-niacinamide-drops': require('../../assets/shelf/glow-recipe-niacinamide-drops.png'),
  'the-ordinary-hyaluronic-acid-b5': require('../../assets/shelf/the-ordinary-hyaluronic-acid-b5.png'),
  'tower-28-sos-gel-cleanser': require('../../assets/shelf/tower-28-sos-gel-cleanser.png'),
};

export const dermCabinetArt = require('../../assets/images/derm-cabinet.png');
export const DERM_ART_ASPECT = 685 / 965;

export const dermBoxes: Record<string, [number, number, number, number]> = {
  'aquaphor-healing-ointment': [0.2219, 0.0912, 0.346, 0.315],
  'bubble-cosmic-silk-toner': [0.5212, 0.5067, 0.6102, 0.6694],
  'byoma-hydrating-serum': [0.5285, 0.829, 0.6204, 0.9824],
  'cerave-daily-moisturizing-lotion': [0.1007, 0.1057, 0.2453, 0.313],
  'cetaphil-gentle-skin-cleanser': [0.7212, 0.4487, 0.8759, 0.6715],
  'circe-phytofacial': [0.4102, 0.8808, 0.527, 0.972],
  'drunk-elephant-b-goldi-drops': [0.6015, 0.5347, 0.6891, 0.6715],
  'garnier-deep-pore-wash': [0.6175, 0.7741, 0.727, 0.9793],
  'glow-recipe-niacinamide-drops': [0.3007, 0.8083, 0.3971, 0.972],
  'glow-recipe-watermelon-toner': [0.5504, 0.0902, 0.638, 0.313],
  'herbivore-green-magic': [0.3372, 0.1492, 0.4453, 0.315],
  'la-mer-uv-fluid-spf50': [0.7372, 0.772, 0.8555, 0.9803],
  'neutrogena-hydro-boost-serum': [0.1839, 0.5492, 0.2657, 0.6756],
  'neutrogena-hydro-boost-water-gel': [0.2511, 0.5917, 0.3942, 0.6756],
  'partner-face-oil': [0.6336, 0.1751, 0.7182, 0.315],
  'paul-mitchell-super-skinny-serum': [0.1036, 0.4176, 0.181, 0.6549],
  'the-ordinary-glycolic-acid-toner': [0.438, 0.1399, 0.5401, 0.315],
  'tower-28-sos-gel-cleanser': [0.0905, 0.7461, 0.1796, 0.971],
};

// size of each cutout in artwork pixels, so products keep their relative sizes on Your Cabinet shelves
export const artHeight = (slug: string) => { const b = dermBoxes[slug]; return b ? (b[3] - b[1]) * 965 : 150; };
export const artWidth = (slug: string) => { const b = dermBoxes[slug]; return b ? (b[2] - b[0]) * 685 : 60; };
