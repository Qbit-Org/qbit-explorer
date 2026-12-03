export const defaultMempoolFeeColors = [
  '007d3d',
  '557d00',
  '5d7d01',
  '637d02',
  '6d7d04',
  '757d05',
  '7d7d06',
  '867d08',
  '8c7d09',
  '957d0b',
  '9b7d0c',
  'a67d0e',
  'aa7d0f',
  'b27d10',
  'bb7d11',
  'bf7d12',
  'bf7815',
  'bf7319',
  'be6c1e',
  'be6820',
  'bd6125',
  'bd5c28',
  'bc552d',
  'bc4f30',
  'bc4a34',
  'bb4339',
  'bb3d3c',
  'bb373f',
  'ba3243',
  'b92b48',
  'b9254b',
  'b8214d',
  'b71d4f',
  'b61951',
  'b41453',
  'b30e55',
  'b10857',
  'b00259',
  'ae005b',
];

export const contrastMempoolFeeColors = [
  '06adef',
  '0082e6',
  '0984df',
  '1285d9',
  '1a87d2',
  '2388cb',
  '2c8ac5',
  '358bbe',
  '3e8db7',
  '468eb0',
  '4f90aa',
  '5892a3',
  '61939c',
  '6a9596',
  '72968f',
  '7b9888',
  '849982',
  '8d9b7b',
  '959c74',
  '9e9e6e',
  'a79f67',
  'b0a160',
  'b9a35a',
  'c1a453',
  'caa64c',
  'd3a745',
  'dca93f',
  'e5aa38',
  'edac31',
  'f6ad2b',
  'ffaf24',
  'ffb01e',
  'ffb118',
  'ffb212',
  'ffb30c',
  'ffb406',
  'ffb500',
  'ffb600',
  'ffb700',
 ];

// Categorical palette for charts with many series (pool ranking and
// dominance; the mempool fee bands use mempoolBandColors below): qbit.org
// hues first (green, Bitcoin orange, slate, amber), then 13 hues in three
// tones (base, light, dark), so neighbouring pools stay apart. No mempool
// blue/purple accents.
export const chartColors = [
  '#1ab553',
  '#f7931a',
  '#94a3b8',
  '#c9821a',
  '#2bb3a3',
  '#ff7a6b',
  '#4f8ff0',
  '#a3c43a',
  '#e3608f',
  '#fcd34d',
  '#b08968',
  '#6fd3e0',
  '#7d8a82',
  '#3ddc7a',
  '#ffad4d',
  '#cbd5e1',
  '#e0a84a',
  '#6ee0d2',
  '#ffaa9e',
  '#93c5fd',
  '#c8e07a',
  '#f29bbb',
  '#fde68a',
  '#d4b896',
  '#a5ecf4',
  '#a7b3ab',
  '#0f813b',
  '#b8650a',
  '#64748b',
  '#8f5a0f',
  '#187a70',
  '#c2463a',
  '#2c64b8',
  '#6f8a1f',
  '#a83a63',
  '#c9a227',
  '#7a5c3e',
  '#2f97a5',
  '#4b5650',
];
// pools take the same palette from its first (brand) colour
export const originalChartColors = chartColors.slice();

// Ordered ramp for the mempool fee bands (one colour per feeLevels band, low
// to high fee rate): deep green through the brand green, lime, yellow, orange
// and red to pink, like the block fee-rate percentile ramp. Interpolated in
// OKLab; it moves fastest through the common low bands (yellow at 12, orange
// at 40, red at 90 sat/vB) and every step is at least 3.7:1 against the dark
// page. Theme-independent, as upstream's band palette was.
export const mempoolBandColors = [
  '#0f813b', '#139243', '#16a34b', '#1ab553', '#57be4e', '#7cc747', '#9ccf3e', '#bed143',
  '#ded248', '#fcd34d', '#fcc342', '#fbb336', '#f9a32a', '#f7931a', '#f08628', '#e87931',
  '#e16c37', '#d95f3c', '#d1513f', '#d4544e', '#d7575c', '#da596a', '#dd5c76', '#e05e83',
  '#e3608f', '#e66a96', '#e9759d', '#eb7ea5', '#ee88ac', '#f092b4', '#f29bbb', '#f4a4c1',
  '#f5acc7', '#f7b5cc', '#f8bed2', '#f9c6d8', '#facfde', '#fad7e4', '#fbe0ea',
];

// the unknown pool is neutral grey; the pool charts leave it out of the palette
export const poolsColor = {
  'unknown': '#7d8a82',
};

export const feeLevels = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200,
  250, 300, 350, 400, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1600, 1800, 2000];

export interface Language {
  code: string;
  name: string;
}

export const languages: Language[] = [
  { code: 'en', name: 'English' },
];

export const specialBlocks = {
  '0': {
    labelEvent: 'Genesis',
    labelEventCompleted: 'The Genesis of qbit',
    networks: ['mainnet', 'testnet', 'testnet4', 'signet', 'regtest'],
  },
};

export const fiatCurrencies = {
  AUD: {
    name: 'Australian Dollar',
    code: 'AUD',
    indexed: true,
  },
  CAD: {
    name: 'Canadian Dollar',
    code: 'CAD',
    indexed: true,
  },
  CHF: {
    name: 'Swiss Franc',
    code: 'CHF',
    indexed: true,
  },
  EUR: {
    name: 'Euro',
    code: 'EUR',
    indexed: true,
  },
  GBP: {
    name: 'Pound Sterling',
    code: 'GBP',
    indexed: true,
  },
  JPY: {
    name: 'Japanese Yen',
    code: 'JPY',
    indexed: true,
  },
  USD: {
    name: 'US Dollar',
    code: 'USD',
    indexed: true,
  },
  BGN: {
    name: 'Bulgarian Lev',
    code: 'BGN',
    indexed: true,
  },
  BRL: {
    name: 'Brazilian Real',
    code: 'BRL',
    indexed: true,
  },
  CNY: {
    name: 'Chinese Yuan',
    code: 'CNY',
    indexed: true,
  },
  CZK: {
    name: 'Czech Koruna',
    code: 'CZK',
    indexed: true,
  },
  DKK: {
    name: 'Danish Krone',
    code: 'DKK',
    indexed: true,
  },
  HKD: {
    name: 'Hong Kong Dollar',
    code: 'HKD',
    indexed: true,
  },
  HRK: {
    name: 'Croatian Kuna',
    code: 'HRK',
    indexed: true,
  },
  HUF: {
    name: 'Hungarian Forint',
    code: 'HUF',
    indexed: true,
  },
  IDR: {
    name: 'Indonesian Rupiah',
    code: 'IDR',
    indexed: true,
  },
  ILS: {
    name: 'Israeli Shekel',
    code: 'ILS',
    indexed: true,
  },
  INR: {
    name: 'Indian Rupee',
    code: 'INR',
    indexed: true,
  },
  ISK: {
    name: 'Icelandic Krona',
    code: 'ISK',
    indexed: true,
  },
  KRW: {
    name: 'South Korean Won',
    code: 'KRW',
    indexed: true,
  },
  MXN: {
    name: 'Mexican Peso',
    code: 'MXN',
    indexed: true,
  },
  MYR: {
    name: 'Malaysian Ringgit',
    code: 'MYR',
    indexed: true,
  },
  NOK: {
    name: 'Norwegian Krone',
    code: 'NOK',
    indexed: true,
  },
  NZD: {
    name: 'New Zealand Dollar',
    code: 'NZD',
    indexed: true,
  },
  PHP: {
    name: 'Philippine Peso',
    code: 'PHP',
    indexed: true,
  },
  PLN: {
    name: 'Polish Zloty',
    code: 'PLN',
    indexed: true,
  },
  RON: {
    name: 'Romanian Leu',
    code: 'RON',
    indexed: true,
  },
  RUB: {
    name: 'Russian Ruble',
    code: 'RUB',
    indexed: true,
  },
  SEK: {
    name: 'Swedish Krona',
    code: 'SEK',
    indexed: true,
  },
  SGD: {
    name: 'Singapore Dollar',
    code: 'SGD',
    indexed: true,
  },
  THB: {
    name: 'Thai Baht',
    code: 'THB',
    indexed: true,
  },
  TRY: {
    name: 'Turkish Lira',
    code: 'TRY',
    indexed: true,
  },
  ZAR: {
    name: 'South African Rand',
    code: 'ZAR',
    indexed: true,
  },
};

export interface Timezone {
  offset: string;
  name: string;
}

export const timezones: Timezone[] = [
  { offset: '-12', name: 'Anywhere on Earth (AoE)' },
  { offset: '-11', name: 'Samoa Standard Time (SST)' },
  { offset: '-10', name: 'Hawaii Standard Time (HST)' },
  { offset: '-9', name: 'Alaska Standard Time (AKST)' },
  { offset: '-8', name: 'Pacific Standard Time (PST)' },
  { offset: '-7', name: 'Mountain Standard Time (MST)' },
  { offset: '-6', name: 'Central Standard Time (CST)' },
  { offset: '-5', name: 'Eastern Standard Time (EST)' },
  { offset: '-4', name: 'Atlantic Standard Time (AST)' },
  { offset: '-3', name: 'Argentina Time (ART)' },
  { offset: '-2', name: 'Fernando de Noronha Time (FNT)' },
  { offset: '-1', name: 'Azores Time (AZOT)' },
  { offset: '+0', name: 'Greenwich Mean Time (GMT)' },
  { offset: '+1', name: 'Central European Time (CET)' },
  { offset: '+2', name: 'Eastern European Time (EET)' },
  { offset: '+3', name: 'Moscow Standard Time (MSK)' },
  { offset: '+4', name: 'Armenia Time (AMT)' },
  { offset: '+5', name: 'Pakistan Standard Time (PKT)' },
  { offset: '+6', name: 'Xinjiang Time (XJT)' },
  { offset: '+7', name: 'Indochina Time (ICT)' },
  { offset: '+8', name: 'Hong Kong Time (HKT)' },
  { offset: '+9', name: 'Japan Standard Time (JST)' },
  { offset: '+10', name: 'Australian Eastern Standard Time (AEST)' },
  { offset: '+11', name: 'Norfolk Time (NFT)' },
  { offset: '+12', name: 'New Zealand Standard Time (NZST)' },
  { offset: '+13', name: 'Tonga Time (TOT)' },
  { offset: '+14', name: 'Line Islands Time (LINT)' }
];
