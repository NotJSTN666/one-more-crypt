// The beanie giveaway (December 14 to 24, 2026): its dates, what each phase shows, and where
// the shop ships. Entries live on the server (giveaway_entries in supabase/schema.sql): one for
// entering, one for each Daily finished while it's open, one for each new player brought with
// an invite link. The winner is drawn on December 25 by hand (the draw SQL is in schema.sql).

export const GIVEAWAY_ID = 'beanie-2026';
/** Opens at midnight Central on December 14 (06:00 UTC). */
export const GIVEAWAY_OPENS = Date.UTC(2026, 11, 14, 6);
/** Closes at midnight Central at the end of December 24. */
export const GIVEAWAY_CLOSES = Date.UTC(2026, 11, 25, 6);
/** The winner has until the end of January 8 (Central) to claim, then the card goes away. */
export const GIVEAWAY_CLAIM_BY = Date.UTC(2027, 0, 9, 6);
/** The Dailies that count: #62 (December 14) to #72 (December 24). */
export const GIVEAWAY_DAILIES: [number, number] = [62, 72];
export const GIVEAWAY_RULES_URL = './giveaway/';

export type GiveawayPhase = 'soon' | 'open' | 'closed' | 'over';

/** Where the giveaway is at `now`: not yet, taking entries, waiting for (or past) the draw, or gone. */
export function giveawayPhase(now = Date.now()): GiveawayPhase {
  if (now < GIVEAWAY_OPENS) return 'soon';
  if (now < GIVEAWAY_CLOSES) return 'open';
  if (now < GIVEAWAY_CLAIM_BY) return 'closed';
  return 'over';
}

/** Does a Daily of this number add an entry? */
export function dailyCounts(dailyNo: number): boolean {
  return dailyNo >= GIVEAWAY_DAILIES[0] && dailyNo <= GIVEAWAY_DAILIES[1];
}

/** What the server says about the giveaway, for this player. */
export interface GiveawayState {
  entered: boolean;
  dailies: number;
  friends: number;
  entries: number;
  /** The winner's public name once drawn. */
  winner: string | null;
  won: boolean;
  /** The winner's claim link (only ever sent to the winner). */
  claim: string | null;
}

/** A state from the server, checked field by field (anything odd reads as nothing). */
export function readGiveawayState(v: unknown): GiveawayState | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const n = (x: unknown) => Math.max(0, Math.floor(Number(x) || 0));
  const claim = typeof o.claim === 'string' && /^https:\/\//.test(o.claim) ? o.claim : null;
  return {
    entered: o.entered === true,
    dailies: n(o.dailies),
    friends: n(o.friends),
    entries: n(o.entries),
    winner: typeof o.winner === 'string' && o.winner ? o.winner.slice(0, 24) : null,
    won: o.won === true,
    claim,
  };
}

/** The countries the shop ships to, as its checkout lists them. */
export const SHIPS_TO = [
  'Albania', 'Andorra', 'Angola', 'Anguilla', 'Antigua & Barbuda', 'Argentina', 'Armenia', 'Aruba', 'Australia', 'Austria',
  'Azerbaijan', 'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belgium', 'Belize', 'Benin', 'Bermuda', 'Bolivia',
  'Bosnia & Herzegovina', 'Botswana', 'Bouvet Island', 'Brazil', 'British Indian Ocean Territory', 'British Virgin Islands',
  'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi', 'Cambodia', 'Cameroon', 'Canada', 'Cape Verde', 'Cayman Islands',
  'Central African Republic', 'Chile', 'China', 'Colombia', 'Comoros', 'Congo - Brazzaville', 'Congo - Kinshasa',
  'Cook Islands', 'Costa Rica', "Côte d'Ivoire", 'Croatia', 'Curaçao', 'Cyprus', 'Czechia', 'Denmark', 'Dominica',
  'Dominican Republic', 'Egypt', 'El Salvador', 'Equatorial Guinea', 'Estonia', 'Eswatini', 'Ethiopia', 'Falkland Islands',
  'Faroe Islands', 'Fiji', 'Finland', 'France', 'French Guiana', 'French Polynesia', 'French Southern Territories', 'Gabon',
  'Gambia', 'Georgia', 'Germany', 'Ghana', 'Gibraltar', 'Greece', 'Greenland', 'Grenada', 'Guadeloupe', 'Guatemala',
  'Guernsey', 'Guinea', 'Guinea-Bissau', 'Guyana', 'Haiti', 'Honduras', 'Hong Kong SAR China', 'Hungary', 'Iceland', 'India',
  'Indonesia', 'Ireland', 'Isle of Man', 'Israel', 'Italy', 'Jamaica', 'Japan', 'Jersey', 'Jordan', 'Kazakhstan', 'Kenya',
  'Kiribati', 'Kosovo', 'Kuwait', 'Kyrgyzstan', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia', 'Liechtenstein', 'Lithuania',
  'Luxembourg', 'Macao SAR China', 'Malawi', 'Malaysia', 'Maldives', 'Mali', 'Malta', 'Martinique', 'Mauritania', 'Mauritius',
  'Mayotte', 'Mexico', 'Moldova', 'Monaco', 'Montenegro', 'Montserrat', 'Morocco', 'Mozambique', 'Myanmar (Burma)', 'Namibia',
  'Nauru', 'Nepal', 'Netherlands', 'New Caledonia', 'New Zealand', 'Nicaragua', 'Niger', 'Nigeria', 'Niue', 'North Macedonia',
  'Norway', 'Oman', 'Pakistan', 'Panama', 'Paraguay', 'Peru', 'Philippines', 'Pitcairn Islands', 'Poland', 'Portugal', 'Qatar',
  'Réunion', 'Romania', 'Rwanda', 'San Marino', 'São Tomé & Príncipe', 'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles',
  'Sierra Leone', 'Singapore', 'Sint Maarten', 'Slovakia', 'Slovenia', 'Somalia', 'South Africa',
  'South Georgia & South Sandwich Islands', 'South Korea', 'Spain', 'Sri Lanka', 'St. Barthélemy', 'St. Helena',
  'St. Kitts & Nevis', 'St. Lucia', 'St. Martin', 'St. Pierre & Miquelon', 'St. Vincent & Grenadines', 'Suriname',
  'Svalbard & Jan Mayen', 'Sweden', 'Switzerland', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Togo', 'Tokelau', 'Tonga',
  'Trinidad & Tobago', 'Tunisia', 'Türkiye', 'Turks & Caicos Islands', 'Tuvalu', 'Uganda', 'United Arab Emirates',
  'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Vanuatu', 'Vatican City', 'Vietnam', 'Wallis & Futuna',
  'Western Sahara', 'Zambia', 'Zimbabwe',
] as const;
