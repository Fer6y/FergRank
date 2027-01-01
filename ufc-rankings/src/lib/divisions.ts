// Shared division short codes for compact badges.
export const DIVISION_SHORT: Record<string, string> = {
  Heavyweight: 'HW',
  'Light Heavyweight': 'LHW',
  Middleweight: 'MW',
  Welterweight: 'WW',
  Lightweight: 'LW',
  Featherweight: 'FW',
  Bantamweight: 'BW',
  Flyweight: 'FLW',
  "Women's Strawweight": 'WSW',
  "Women's Flyweight": 'WFLW',
  "Women's Bantamweight": 'WBW',
};

// Championship weight limit in pounds: the giant numeral on the division page.
export const WEIGHT_LIMIT: Record<string, number> = {
  Heavyweight: 265,
  'Light Heavyweight': 205,
  Middleweight: 185,
  Welterweight: 170,
  Lightweight: 155,
  Featherweight: 145,
  Bantamweight: 135,
  Flyweight: 125,
  "Women's Strawweight": 115,
  "Women's Flyweight": 125,
  "Women's Bantamweight": 135,
};

export const shortDivision = (d: string) => DIVISION_SHORT[d] || d;
