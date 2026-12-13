export const SCORE_KEYS = ['umami', 'strong', 'aroma', 'color', 'value'] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];

/** Drink kinds; their names are in the dictionaries (src/lib/i18n.ts). */
export const DRINKS = ['latte', 'usucha', 'koicha', 'strawberry', 'dirty', 'coconut', 'yuzu', 'hojicha', 'powder'] as const;
export type Drink = (typeof DRINKS)[number];

/** Pastel backdrop behind each drawn cup, like a product-photo set. */
export const DRINK_BG: Record<Drink, string> = {
  latte: '#e3ead0',
  usucha: '#e6e8d4',
  koicha: '#dde4c9',
  strawberry: '#f8dde3',
  dirty: '#ece1d3',
  coconut: '#eef0e1',
  yuzu: '#f8edc4',
  hojicha: '#efe1cf',
  powder: '#e3ead0',
};

/** Saved with the review as written here; shown through `milkLabel`. */
export const MILKS = ['นมวัว', 'นมโอ๊ต', 'นมอัลมอนด์', 'นมถั่วเหลือง', 'นมมะพร้าว', 'ไม่ใส่นม'];
export const SWEETS = [0, 25, 50, 75, 100];
export const GRADES = ['Ceremonial', 'Premium', 'Culinary'];

export const TIERS = ['S', 'A', 'B', 'C', 'D'] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_COLOR: Record<Tier, string> = { S: '#f2a7b8', A: '#f6c48f', B: '#f5e3a3', C: '#c5d59c', D: '#bcd3dc' };
export const MEDAL = ['#f2cf6b', '#d9dde0', '#e7b48a', '#dfe6c9', '#dfe6c9'];

/** Cup green follows the "colour" score: dull olive at 1, vivid matcha at 5. */
export const GREENS = ['#a9a660', '#99a852', '#8aa747', '#7ba43d', '#6c9e34'];

export const MAX_TAGS = 4;

/** Social accounts people can sign in with, in the order the buttons appear. */
export const PROVIDERS = ['line', 'google', 'facebook'] as const;
export type Provider = (typeof PROVIDERS)[number];
