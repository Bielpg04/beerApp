/** Content of the demo account (scripts/demo/seed.ts). The people are made up. */

export type DemoLanguage = 'ca' | 'es' | 'en';

/** The first one is the account that signs in; `.example` addresses never receive mail. */
export const DEMO_USERS = [
  { email: 'review@beerapp.example', username: 'demo_nuria', name: 'Núria Demo' },
  { email: 'pau@beerapp.example', username: 'demo_pau', name: 'Pau Ferrer' },
  { email: 'aina@beerapp.example', username: 'demo_aina', name: 'Aina Vidal' },
  { email: 'marc@beerapp.example', username: 'demo_marc', name: 'Marc Soler' },
  { email: 'laia@beerapp.example', username: 'demo_laia', name: 'Laia Roca' },
];

export interface DemoPost {
  by: string;
  /** Resolved against the catalog; a post whose beer is missing is skipped. */
  barcode: string;
  /** Up to a day ago it is exact; before that, only the day counts and it moves to the evening. */
  hoursAgo: number;
  serving: 'tap' | 'bottle' | 'can';
  volume: number;
  /** Index into the bars found nearby. */
  bar?: number;
  /** File in scripts/demo/photos. */
  photo?: string;
  /** Index into DEMO_LINES[language].captions. */
  line?: number;
  level?: 'verified' | 'partial' | 'unverified';
  with?: string[];
  reactions?: Record<string, 'cheers' | 'fire' | 'laugh' | 'drool'>;
  /** [username, index into DEMO_LINES[language].comments] */
  comments?: [string, number][];
}

const [ME, PAU, AINA, MARC, LAIA] = DEMO_USERS.map((u) => u.username) as [
  string,
  string,
  string,
  string,
  string,
];

const FEED: DemoPost[] = [
  {
    by: PAU,
    barcode: '0054095460003',
    hoursAgo: 0.6,
    serving: 'can',
    volume: 330,
    bar: 0,
    photo: 'ipa',
    line: 0,
    with: [ME],
    reactions: { [ME]: 'cheers', [AINA]: 'fire', [LAIA]: 'cheers' },
    comments: [
      [AINA, 0],
      [ME, 1],
    ],
  },
  {
    by: AINA,
    barcode: '5410228256465',
    hoursAgo: 3,
    serving: 'bottle',
    volume: 330,
    bar: 1,
    photo: 'tripel',
    line: 1,
    reactions: { [ME]: 'drool', [MARC]: 'drool' },
    comments: [[MARC, 2]],
  },
  {
    by: MARC,
    barcode: '0083820123609',
    hoursAgo: 20,
    serving: 'tap',
    volume: 500,
    bar: 2,
    photo: 'stout',
    line: 2,
    reactions: { [PAU]: 'cheers', [LAIA]: 'cheers' },
  },
  {
    by: LAIA,
    barcode: '4066600292531',
    hoursAgo: 27,
    serving: 'tap',
    volume: 500,
    bar: 3,
    photo: 'weiss',
    line: 3,
    level: 'partial',
    with: [AINA],
    reactions: { [ME]: 'cheers' },
  },
  {
    by: PAU,
    barcode: '8594404010816',
    hoursAgo: 50,
    serving: 'tap',
    volume: 400,
    bar: 4,
    photo: 'lager',
    line: 4,
    reactions: { [ME]: 'fire', [MARC]: 'cheers', [AINA]: 'cheers' },
  },
];

const MINE: DemoPost[] = [
  {
    by: ME,
    barcode: '5410204740018',
    hoursAgo: 26,
    serving: 'bottle',
    volume: 330,
    bar: 1,
    photo: 'two',
    line: 5,
    with: [PAU, AINA],
    reactions: { [PAU]: 'cheers', [AINA]: 'cheers', [LAIA]: 'fire' },
    comments: [
      [PAU, 3],
      [LAIA, 0],
    ],
  },
  {
    by: ME,
    barcode: '5412858000081',
    hoursAgo: 74,
    serving: 'bottle',
    volume: 330,
    bar: 5,
    photo: 'red',
    line: 6,
    reactions: { [MARC]: 'drool' },
  },
  {
    by: ME,
    barcode: '4105250022003',
    hoursAgo: 98,
    serving: 'tap',
    volume: 500,
    bar: 6,
    photo: 'pils',
    reactions: { [AINA]: 'cheers' },
  },
];

/** The rest of my last four months: barcode, serving, volume. */
const HISTORY: [string, DemoPost['serving'], number][] = [
  ['4053400206714', 'bottle', 330],
  ['5412343152332', 'bottle', 330],
  ['5410908000029', 'bottle', 330],
  ['8411327001960', 'bottle', 330],
  ['5410263924817', 'bottle', 330],
  ['3434880008509', 'can', 330],
  ['5410228168195', 'tap', 250],
  ['0711556098464', 'tap', 500],
  ['8594404001234', 'tap', 500],
  ['8594403110166', 'bottle', 500],
  ['5601164594401', 'bottle', 330],
  ['3364699783796', 'bottle', 330],
  ['52100390', 'bottle', 330],
  ['5061309108014', 'can', 330],
  ['7310401006758', 'can', 500],
  ['9001511100617', 'can', 500],
  ['4260212130025', 'bottle', 330],
  ['5010153773671', 'tap', 330],
  ['0054095460003', 'can', 330],
  ['0083820123609', 'tap', 500],
  ['4066600292531', 'tap', 500],
  ['8594404010816', 'tap', 400],
];
const PHOTOS = ['lager', 'ipa', 'weiss', 'stout', 'tripel', 'pils'];

/** Days before last Saturday, plus one week: every weekend and a few weekdays. */
const DAYS = [
  6, 7, 10, 13, 14, 20, 21, 22, 27, 28, 32, 34, 35, 41, 42, 45, 48, 49, 55, 56, 62, 63, 66, 69, 70, 76, 77,
  83, 84, 88, 90, 91, 97, 98, 104, 105, 111, 112,
];

/** When a post was drunk: nobody wants a demo profile that says "you drink on Mondays at 10 am". */
export function drunkAt(post: DemoPost, now: Date): Date {
  const at = new Date(now.getTime() - post.hoursAgo * 3_600_000);
  if (post.hoursAgo < 24) return at;
  const spread = Math.round(post.hoursAgo);
  at.setHours(19 + (spread % 4), (spread * 7) % 60, 0, 0);
  return at;
}

export const demoPosts = (now: Date): DemoPost[] => [
  ...FEED,
  ...MINE,
  ...DAYS.map((day, i): DemoPost => {
    const [barcode, serving, volume] = HISTORY[i % HISTORY.length]!;
    return {
      by: ME,
      barcode,
      hoursAgo: (day + ((now.getDay() + 1) % 7)) * 24,
      serving,
      volume,
      bar: i % 11,
      photo: i < 12 ? PHOTOS[i % PHOTOS.length] : undefined,
      level: i % 7 === 3 ? 'partial' : i % 9 === 5 ? 'unverified' : 'verified',
      with: i % 3 === 0 ? [[PAU, AINA, MARC, LAIA][i % 4]!] : undefined,
    };
  }),
];

export const DEMO_LINES: Record<DemoLanguage, { bios: string[]; captions: string[]; comments: string[] }> = {
  ca: {
    bios: ['Tasto, apunto i repeteixo 🍻'],
    captions: [
      'La primera ronda 🎉',
      'Dolça, amb cos i molt perillosa',
      'Ben tirada, com ha de ser',
      'Terrassa i sol: no cal res més',
      'Un clàssic que no falla mai',
      'Per fi tots junts! 🍻',
      'Per beure a poc a poc, davant la llar de foc',
    ],
    comments: ['Guarda-me’n una!', 'La pròxima la pago jo 😄', 'Boníssima, la meva preferida', 'Quina nit!'],
  },
  es: {
    bios: ['Pruebo, apunto y repito 🍻'],
    captions: [
      'La primera ronda 🎉',
      'Dulce, con cuerpo y muy peligrosa',
      'Bien tirada, como debe ser',
      'Terraza y sol: no hace falta más',
      'Un clásico que nunca falla',
      '¡Por fin todos juntos! 🍻',
      'Para beber despacio, junto a la chimenea',
    ],
    comments: ['¡Guárdame una!', 'La próxima la pago yo 😄', 'Buenísima, mi favorita', '¡Qué noche!'],
  },
  en: {
    bios: ['I taste, I log, I repeat 🍻'],
    captions: [
      'First round 🎉',
      'Sweet, full-bodied and dangerous',
      'A proper pour',
      'Sun and a terrace: all you need',
      'A classic that never lets you down',
      'Together at last! 🍻',
      'One to sip slowly by the fire',
    ],
    comments: ['Save me one!', 'Next one’s on me 😄', 'So good, my favourite', 'What a night!'],
  },
};
