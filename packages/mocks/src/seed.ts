/**
 * Seed data derived from the design prototypes. Money is integer cents.
 * Reviews/ratings/stats are intentionally empty (see content-rules skill) so the
 * UI hides those blocks rather than shipping invented social proof.
 */

export type Tier = 'STANDARD' | 'PREMIUM' | 'LUXURY';

export interface Variant {
  id: string;
  tier: Tier;
  price_cents: number;
  description_it: string;
  description_en: string;
  images: string[];
  active: boolean;
  is_default: boolean;
  same_day: boolean;
  exact_time: boolean;
}

export interface Product {
  slug: string;
  name: string;
  subtitle: string;
  /** Primary occasion slug (EN slug). */
  occasion: string;
  /** All occasion slugs; a product can belong to several. */
  occasions: string[];
  arrangement: string;
  /** Sales rank input for "Best sellers" (units this week). */
  popularity: number;
  /** ISO date, for "Newest". */
  created_at: string;
  category: 'Roses' | 'Seasonal' | 'Dried';
  flower_type: string;
  tags: string[];
  images: string[];
  variants: Variant[];
}

const UNSPLASH: Record<string, string> = {
  redroses: 'photo-1589095181425-c038b3871b6a',
  bouquet: 'photo-1572454591674-2739f30d8c40',
  orchid: 'photo-1561848355-890d054dc55a',
  peony: 'photo-1561181286-d3fee7d55364',
  tulips: 'photo-1776193550326-fb87ffba0442',
  sunflowers: 'photo-1778101410311-6cca527142d6',
  whiteroses: 'photo-1523693916903-027d144a2b7d',
  olivetree: 'photo-1763073064881-9bf81eadd3e2',
  dried: 'photo-1622658641558-235f26dd270b',
};

export const img = (key: string, w = 600, h = 750): string =>
  `https://images.unsplash.com/${UNSPLASH[key] ?? UNSPLASH.bouquet}?w=${w}&h=${h}&fit=crop&q=75&auto=format`;

/** Three fixed tiers around a Premium base price (cents). Ascending. */
function tiers(
  slug: string,
  key: string,
  premiumCents: number,
  descs: [string, string][],
): Variant[] {
  const spec: { tier: Tier; cents: number; def: boolean }[] = [
    { tier: 'STANDARD', cents: Math.round(premiumCents * 0.8), def: false },
    { tier: 'PREMIUM', cents: premiumCents, def: true },
    { tier: 'LUXURY', cents: Math.round(premiumCents * 1.4), def: false },
  ];
  return spec.map((s, i) => ({
    id: `${slug}-${s.tier.toLowerCase()}`,
    tier: s.tier,
    price_cents: s.cents,
    description_en: descs[i]?.[0] ?? '',
    description_it: descs[i]?.[1] ?? '',
    images: [img(key)],
    active: true,
    is_default: s.def,
    same_day: true,
    exact_time: true,
  }));
}

type P = Omit<Product, 'variants' | 'category' | 'images' | 'occasion'> & {
  key: string;
  premium: number;
  descs: [string, string][];
  category: Product['category'];
};

const seedProducts: P[] = [
  {
    slug: 'rosa-classica',
    name: 'Rosa Classica',
    subtitle: 'Long-stem red roses, hand-tied',
    occasions: ['love-anniversary', 'birthday', 'valentines-day'],
    category: 'Roses',
    flower_type: 'roses',
    arrangement: 'bouquet',
    popularity: 142,
    created_at: '2025-09-01',
    tags: ['Same-day', 'Exact time'],
    key: 'redroses',
    premium: 4900,
    descs: [
      ['12 long-stem red roses', '12 rose rosse a stelo lungo'],
      ['18 long-stem red roses', '18 rose rosse a stelo lungo'],
      ['24 red roses + premium wrap', '24 rose rosse + confezione premium'],
    ],
  },
  {
    slug: 'giardino-dautunno',
    name: "Giardino d'autunno",
    subtitle: 'Garden roses, dahlias, eucalyptus',
    occasions: ['birthday', 'thank-you', 'congratulations'],
    category: 'Seasonal',
    flower_type: 'mixed',
    arrangement: 'bouquet',
    popularity: 96,
    created_at: '2025-10-10',
    tags: ['Same-day'],
    key: 'bouquet',
    premium: 5800,
    descs: [
      ['Seasonal garden bouquet', 'Mazzo di stagione'],
      ['Larger garden bouquet', 'Mazzo di stagione grande'],
      ['Deluxe garden bouquet', 'Mazzo di stagione deluxe'],
    ],
  },
  {
    slug: 'peonia-rosa',
    name: 'Peonia Rosa',
    subtitle: 'Blush peonies',
    occasions: ['love-anniversary', 'birthday', 'new-baby'],
    category: 'Seasonal',
    flower_type: 'peonies',
    arrangement: 'bouquet',
    popularity: 118,
    created_at: '2025-11-02',
    tags: ['Same-day', 'Exact time'],
    key: 'peony',
    premium: 6500,
    descs: [
      ['10 blush peonies', '10 peonie rosa'],
      ['15 blush peonies', '15 peonie rosa'],
      ['24 blush peonies', '24 peonie rosa'],
    ],
  },
  {
    slug: 'fiori-secchi',
    name: 'Fiori Secchi',
    subtitle: 'Dried bouquet, lasts 12+ months',
    occasions: ['thank-you', 'sympathy'],
    category: 'Dried',
    flower_type: 'dried',
    arrangement: 'bouquet',
    popularity: 45,
    created_at: '2025-08-15',
    tags: ['Courier'],
    key: 'dried',
    premium: 4500,
    descs: [
      ['Small dried bouquet', 'Mazzo secco piccolo'],
      ['Medium dried bouquet', 'Mazzo secco medio'],
      ['Large dried bouquet', 'Mazzo secco grande'],
    ],
  },
  {
    slug: 'tulipani-di-primavera',
    name: 'Tulipani di Primavera',
    subtitle: 'Fresh tulips in soft pastels',
    occasions: ['birthday', 'thank-you', 'congratulations', 'new-baby'],
    category: 'Seasonal',
    flower_type: 'tulips',
    arrangement: 'bouquet',
    popularity: 88,
    created_at: '2025-11-12',
    tags: ['Same-day', 'Exact time'],
    key: 'tulips',
    premium: 4200,
    descs: [
      ['15 pastel tulips', '15 tulipani pastello'],
      ['25 pastel tulips', '25 tulipani pastello'],
      ['40 pastel tulips', '40 tulipani pastello'],
    ],
  },
  {
    slug: 'girasoli-al-sole',
    name: 'Girasoli al Sole',
    subtitle: 'Sunflowers in a rustic basket',
    occasions: ['get-well', 'birthday', 'congratulations'],
    category: 'Seasonal',
    flower_type: 'sunflowers',
    arrangement: 'basket',
    popularity: 61,
    created_at: '2025-10-28',
    tags: ['Same-day'],
    key: 'sunflowers',
    premium: 3900,
    descs: [
      ['5 sunflowers', '5 girasoli'],
      ['8 sunflowers', '8 girasoli'],
      ['12 sunflowers', '12 girasoli'],
    ],
  },
  {
    slug: 'rose-bianche',
    name: 'Rose Bianche',
    subtitle: 'White roses in a keepsake box',
    occasions: ['sympathy', 'love-anniversary', 'new-baby'],
    category: 'Roses',
    flower_type: 'roses',
    arrangement: 'box',
    popularity: 72,
    created_at: '2025-11-18',
    tags: ['Same-day', 'Exact time'],
    key: 'whiteroses',
    premium: 5400,
    descs: [
      ['12 white roses in a box', '12 rose bianche in scatola'],
      ['18 white roses in a box', '18 rose bianche in scatola'],
      ['24 white roses in a box', '24 rose bianche in scatola'],
    ],
  },
  {
    slug: 'orchidea-bianca',
    name: 'Orchidea Bianca',
    subtitle: 'Phalaenopsis in a ceramic vase',
    occasions: ['get-well', 'sympathy', 'thank-you'],
    category: 'Seasonal',
    flower_type: 'plants',
    arrangement: 'vase',
    popularity: 54,
    created_at: '2025-09-20',
    tags: ['Same-day'],
    key: 'orchid',
    premium: 7100,
    descs: [
      ['Single-stem orchid', 'Orchidea a stelo singolo'],
      ['Double-stem orchid', 'Orchidea a doppio stelo'],
      ['Triple-stem orchid', 'Orchidea a triplo stelo'],
    ],
  },
  {
    slug: 'campo-toscano',
    name: 'Campo Toscano',
    subtitle: 'Olive tree in a terracotta pot',
    occasions: ['new-baby', 'thank-you', 'christmas'],
    category: 'Seasonal',
    flower_type: 'plants',
    arrangement: 'plant',
    popularity: 38,
    created_at: '2025-11-20',
    tags: ['Courier'],
    key: 'olivetree',
    premium: 5400,
    descs: [
      ['Small olive tree', 'Piccolo ulivo'],
      ['Medium olive tree', 'Ulivo medio'],
      ['Large olive tree', 'Grande ulivo'],
    ],
  },
];

export const products: Product[] = seedProducts.map(({ key, premium, descs, ...p }) => ({
  ...p,
  occasion: p.occasions[0]!,
  images: [img(key)],
  variants: tiers(p.slug, key, premium, descs),
}));

export interface Addon {
  id: string;
  name_en: string;
  name_it: string;
  price_cents: number;
}

export const addons: Addon[] = [
  { id: 'card', name_en: 'Handwritten card', name_it: 'Biglietto scritto a mano', price_cents: 0 },
  {
    id: 'chocolates',
    name_en: 'Box of chocolates',
    name_it: 'Scatola di cioccolatini',
    price_cents: 1200,
  },
  { id: 'vase', name_en: 'Glass vase', name_it: 'Vaso di vetro', price_cents: 1800 },
];

export interface Occasion {
  /** EN slug (canonical id in URLs and in product.occasions). */
  slug: string;
  slug_it: string;
  name_en: string;
  name_it: string;
  intro_en: string;
  intro_it: string;
  seo_title_en: string;
  seo_title_it: string;
  seo_description_en: string;
  seo_description_it: string;
  image: string;
  sort: number;
  /** Recurring yearly window (MM-DD). When set, the occasion is promoted inside it. */
  season?: { start: string; end: string };
}

const occ = (
  slug: string,
  slug_it: string,
  name_en: string,
  name_it: string,
  image: string,
  sort: number,
  season?: Occasion['season'],
): Occasion => ({
  slug,
  slug_it,
  name_en,
  name_it,
  intro_en: `Flowers for ${name_en.toLowerCase()}, hand-tied in Rome and delivered with a photo before they leave.`,
  intro_it: `Fiori per ${name_it.toLowerCase()}, composti a Roma e consegnati con la foto prima della partenza.`,
  seo_title_en: `${name_en} Flowers — Delivered in Rome & Italy | Roma Fiorita`,
  seo_title_it: `Fiori ${name_it} — Consegna a Roma e in Italia | Roma Fiorita`,
  seo_description_en: `Order ${name_en.toLowerCase()} flowers online. All-in prices, same-day delivery in Rome, next-day across Italy.`,
  seo_description_it: `Ordina online fiori per ${name_it.toLowerCase()}. Prezzi tutto incluso, consegna in giornata a Roma, il giorno dopo in tutta Italia.`,
  image: `https://images.unsplash.com/${image}?w=600&h=750&fit=crop&q=75&auto=format`,
  sort,
  season,
});

export const occasions: Occasion[] = [
  occ(
    'love-anniversary',
    'amore-anniversario',
    'Love & anniversary',
    'Amore e anniversario',
    'photo-1533616688419-b7a585564566',
    1,
  ),
  occ('birthday', 'compleanno', 'Birthday', 'Compleanno', 'photo-1522673607200-164d1b6ce486', 2),
  occ('thank-you', 'grazie', 'Thank you', 'Grazie', 'photo-1562690868-60bbe7293e94', 3),
  occ('sympathy', 'cordoglio', 'Sympathy', 'Cordoglio', 'photo-1561848355-890d054dc55a', 4),
  occ(
    'new-baby',
    'nuovo-arrivo',
    'New baby',
    'Nuovo arrivo',
    'photo-1582794543139-8ac9cb0f7b11',
    5,
  ),
  occ(
    'get-well',
    'pronta-guarigione',
    'Get well',
    'Pronta guarigione',
    'photo-1763073064881-9bf81eadd3e2',
    6,
  ),
  occ(
    'congratulations',
    'congratulazioni',
    'Congratulations',
    'Congratulazioni',
    'photo-1572454591674-2739f30d8c40',
    7,
  ),
  occ(
    'valentines-day',
    'san-valentino',
    "Valentine's Day",
    'San Valentino',
    'photo-1589095181425-c038b3871b6a',
    8,
    { start: '01-25', end: '02-14' },
  ),
  occ('christmas', 'natale', 'Christmas', 'Natale', 'photo-1561181286-d3fee7d55364', 9, {
    start: '11-15',
    end: '12-25',
  }),
];

/** Old single-occasion slugs (backend seed + previous routes) → canonical slug. */
export const LEGACY_OCCASION_SLUGS: Record<string, string> = {
  love: 'love-anniversary',
  thanks: 'thank-you',
  baby: 'new-baby',
  getwell: 'get-well',
};

export interface FilterOption {
  slug: string;
  name_en: string;
  name_it: string;
}

export const flowerTypes: FilterOption[] = [
  { slug: 'roses', name_en: 'Roses', name_it: 'Rose' },
  { slug: 'tulips', name_en: 'Tulips', name_it: 'Tulipani' },
  { slug: 'peonies', name_en: 'Peonies', name_it: 'Peonie' },
  { slug: 'sunflowers', name_en: 'Sunflowers', name_it: 'Girasoli' },
  { slug: 'mixed', name_en: 'Mixed', name_it: 'Misti' },
  { slug: 'dried', name_en: 'Dried', name_it: 'Secchi' },
  { slug: 'plants', name_en: 'Plants', name_it: 'Piante' },
];

/** Admin dropdown labels (phase 3 replaces this with the editable list). */
export const FLOWER_TYPES = flowerTypes.map((f) => f.name_en);

export const arrangements: FilterOption[] = [
  { slug: 'bouquet', name_en: 'Bouquet', name_it: 'Bouquet' },
  { slug: 'box', name_en: 'Box', name_it: 'Scatola' },
  { slug: 'vase', name_en: 'Vase', name_it: 'Vaso' },
  { slug: 'basket', name_en: 'Basket', name_it: 'Cesto' },
  { slug: 'plant', name_en: 'Plant', name_it: 'Pianta' },
];

export type AdminStatus =
  | 'new'
  | 'awaiting'
  | 'photo-sent'
  | 'approved'
  | 'out-for-delivery'
  | 'delivered'
  | 'declined'
  | 'refunded';

export interface AdminOrder {
  id: string;
  placed: string;
  sender: string;
  country: string;
  email: string;
  recipient: string;
  area: string;
  address: string;
  product: string;
  tier: Tier;
  imageKey: string;
  /** Human label: "Morning 09:00–13:00" / "Evening 16:00–20:00" / "Midnight 00:00". */
  slot: string;
  /** Delivery bucket (schedule groups by date → shift). */
  shift?: 'MORNING' | 'EVENING' | 'MIDNIGHT';
  rider: string;
  total_cents: number;
  status: AdminStatus;
  card_message: string;
  bouquet_photo: string | null;
}

const email = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@mail.com`;

/** Seed times → the shift model (mock only; real labels come from the API). */
function mockShift(time: string): Pick<AdminOrder, 'slot' | 'shift'> {
  if (!/^\d/.test(time)) return { slot: 'Midnight 00:00', shift: 'MIDNIGHT' };
  return Number(time.slice(0, 2)) < 14
    ? { slot: 'Morning 09:00–13:00', shift: 'MORNING' }
    : { slot: 'Evening 16:00–20:00', shift: 'EVENING' };
}

/** Rome placeholders only — no Florence leftovers (content-rules). */
export const adminOrders: AdminOrder[] = [
  [
    'RF-2026-24833',
    '11:20',
    'Tanvir Ahmed',
    'Bangladesh',
    'Sara Moretti',
    'EUR',
    'Viale Europa 21, 00144',
    'Tramonto',
    'tulips',
    '16:30',
    4200,
    'new',
    'Sara',
    'Congratulations on the new job! Proud of you.',
  ],
  [
    'RF-2026-24835',
    '11:48',
    'Claire Dubois',
    'France',
    'Marta Galli',
    'Testaccio',
    'Via Marmorata 40, 00153',
    'Avorio',
    'orchid',
    '17:45',
    7100,
    'awaiting',
    'Marco',
    'Get well soon — the office isn’t the same without you.',
  ],
  [
    'RF-2026-24838',
    '12:15',
    'Daniel Kim',
    'South Korea',
    'Lucia Ferri',
    'San Lorenzo',
    'Via dei Volsci 12, 00185',
    'Peonia Rosa',
    'peony',
    '19:30',
    6500,
    'awaiting',
    'Luca',
    '100 days together. Many more to come.',
  ],
  [
    'RF-2026-24821',
    '09:40',
    'Jonas Müller',
    'Germany',
    'Giulia Conti',
    'Prati',
    'Via Cola di Rienzo 88, 00192',
    'Peonia Rosa',
    'peony',
    '12:30',
    7400,
    'photo-sent',
    'Luca',
    'Happy birthday, amore.',
  ],
  [
    'RF-2026-24826',
    '10:05',
    'Priya Shah',
    'United Kingdom',
    'Elena Rossi',
    'Monti',
    'Via del Boschetto 9, 00184',
    "Giardino d'autunno",
    'bouquet',
    '13:15',
    5800,
    'approved',
    'Luca',
    'Thank you for everything this year.',
  ],
  [
    'RF-2026-24817',
    '08:12',
    'Sofia Ricci',
    'Canada',
    'Anna Ricci',
    'Trastevere',
    'Via della Lungaretta 14, 00153',
    'Rosa Classica',
    'redroses',
    '09:00',
    4900,
    'out-for-delivery',
    'Marco',
    'Buon compleanno, mamma.',
  ],
  [
    'RF-2026-24812',
    '07:50',
    'Olivia Martin',
    'Australia',
    'Paola Esposito',
    'Testaccio',
    'Via Galvani 55, 00153',
    'Campo Toscano',
    'olivetree',
    'Next day',
    5400,
    'delivered',
    'Courier',
    'For your new garden. Love from Sydney.',
  ],
].map(
  ([
    id,
    placed,
    sender,
    country,
    recipient,
    area,
    address,
    product,
    imageKey,
    slot,
    total,
    status,
    rider,
    card,
  ]) => ({
    id: id as string,
    placed: placed as string,
    sender: sender as string,
    country: country as string,
    email: email(sender as string),
    recipient: recipient as string,
    area: area as string,
    address: address as string,
    product: product as string,
    tier: 'PREMIUM' as Tier,
    imageKey: imageKey as string,
    ...mockShift(slot as string),
    rider: rider as string,
    total_cents: total as number,
    status: status as AdminStatus,
    card_message: card as string,
    bouquet_photo: null,
  }),
);

/** Admin catalogue rows: product + ops metadata (sold this week, cold-room stock). */
export const adminCatalogue = products.map((p, i) => ({
  slug: p.slug,
  name: p.name,
  imageKey: ['redroses', 'bouquet', 'peony', 'dried'][i] ?? 'bouquet',
  variants: p.variants,
  occasion: p.occasion,
  flower_type: p.flower_type,
  sold_this_week: [142, 96, 118, 45][i] ?? 0,
  stock: [310, 180, 64, 22][i] ?? 0,
  active: true,
  same_day: true,
  exact_time: p.variants.some((v) => v.exact_time),
  seo_title: '',
  seo_description: '',
}));

/** Shop settings — cut-off and city come from here, never hard-coded in UI. */
export const settings = {
  city: 'Roma',
  same_day_cutoff_hour: 16, // Europe/Rome; the backend owns the real value
  timezone: 'Europe/Rome',
};

/** Empty by default — never fabricate reviews/stats (content-rules). */
export const reviews: unknown[] = [];
export const stats = { bouquets_sent: null, countries: null, founded_year: null };
export const business = {
  name: '',
  address: '',
  piva: '',
  pec: '',
  phone: '',
  whatsapp: '+393297837545',
  email: 'ciao@romafiorita.com',
  payment_methods: [] as string[],
};

/** Rome delivery areas (client list). CAPs stay empty until the client supplies them. */
export interface DeliveryArea {
  slug: string;
  name_it: string;
  name_en: string;
  postcodes: string[];
}
export const deliveryAreas: DeliveryArea[] = [
  ['eur', 'EUR'],
  ['garbatella', 'Garbatella'],
  ['tomba-di-nerone', 'Tomba di Nerone'],
  ['tor-di-quinto', 'Tor di Quinto'],
  ['parioli', 'Parioli'],
  ['fidene', 'Fidene'],
  ['settebagni', 'Settebagni'],
  ['bufalotta', 'Bufalotta'],
  ['san-basilio', 'San Basilio'],
  ['casal-monastero', 'Casal Monastero'],
  ['settecamini', 'Settecamini'],
  ['tor-sapienza', 'Tor Sapienza'],
  ['cinecitta', 'Cinecittà'],
  ['portuense', 'Portuense'],
].map(([slug, name]) => ({ slug: slug!, name_it: name!, name_en: name!, postcodes: [] }));

/** Delivery settings mirror (placeholders until the client confirms; backend owns the real values). */
export const deliverySettings = {
  shifts: {
    MORNING: { start: '09:00', end: '13:00', fee_cents: 0, capacity: 20 },
    EVENING: { start: '16:00', end: '20:00', fee_cents: 0, capacity: 20 },
  },
  midnight: { fee_cents: 900, capacity: 5 },
};
