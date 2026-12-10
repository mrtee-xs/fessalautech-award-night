export const EVENT_CONFIG = {
  shortOrg: 'FESSA LAUTECH',
  fullOrg: 'Faculty of Environmental Science Student Association',
  university: 'Ladoke Akintola University of Technology',
  titleMain: 'FESSA AWARD',
  titleScript: 'Night',
  subtitle: 'AND AFTER PARTY',
  dateLabel: 'Saturday, 19th December 2026',
  dateShort: 'SAT, 19 DEC 2026',
  time: process.env.NEXT_PUBLIC_EVENT_TIME?.trim() || '5:00 PM',
  venue: process.env.NEXT_PUBLIC_EVENT_VENUE?.trim() || 'Velvet Lounge & Club',
  entryBadge: 'FREE ENTRY',
  entryPolicy: 'Open to all students',
  attractions: ['Music', 'Dance', 'Hype', 'Giveaway', 'After Party'],
  hypeman: 'Bambashi',
  dj: 'DJ Bee',
  enquiries: ['08097391766', '08143532501'],
  hashtag: '#Fessaawardnight',
} as const;

export const LEVEL_OPTIONS = [
  '100L',
  '200L',
  '300L',
  '400L',
  '500L',
  'Postgraduate',
  'Other',
] as const;

export const FESSA_DEPARTMENTS = [
  'Architecture',
  'Fine & Applied Arts',
  'Urban & Regional Planning',
  'Estate Management',
  'Surveying & Geoinformatics',
  'Building',
  'Quantity Surveying',
] as const;

export const DIRECT_INVITE_LABEL = 'None / General Invite';
