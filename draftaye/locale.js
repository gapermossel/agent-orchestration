// Currency/tax defaults, time zone, date/number format and the phone country code
// follow the organisation's country. South Africa stays exactly as before (SAST, "R 1 234,50", en-ZA/af-ZA dates).
// No dependency and no network: a small in-repo table plus the browser/Workers Intl API.

// Country calling codes (ITU-T E.164), every ISO 3166-1 alpha-2 code in countries.js.
const CALLING = {
  AD: '376', AE: '971', AF: '93', AG: '1', AI: '1', AL: '355', AM: '374', AO: '244', AQ: '672', AR: '54', AS: '1', AT: '43', AU: '61',
  AW: '297', AX: '358', AZ: '994', BA: '387', BB: '1', BD: '880', BE: '32', BF: '226', BG: '359', BH: '973', BI: '257', BJ: '229',
  BL: '590', BM: '1', BN: '673', BO: '591', BQ: '599', BR: '55', BS: '1', BT: '975', BV: '47', BW: '267', BY: '375', BZ: '501',
  CA: '1', CC: '61', CD: '243', CF: '236', CG: '242', CH: '41', CI: '225', CK: '682', CL: '56', CM: '237', CN: '86', CO: '57',
  CR: '506', CU: '53', CV: '238', CW: '599', CX: '61', CY: '357', CZ: '420', DE: '49', DJ: '253', DK: '45', DM: '1', DO: '1',
  DZ: '213', EC: '593', EE: '372', EG: '20', EH: '212', ER: '291', ES: '34', ET: '251', FI: '358', FJ: '679', FK: '500', FM: '691',
  FO: '298', FR: '33', GA: '241', GB: '44', GD: '1', GE: '995', GF: '594', GG: '44', GH: '233', GI: '350', GL: '299', GM: '220',
  GN: '224', GP: '590', GQ: '240', GR: '30', GS: '500', GT: '502', GU: '1', GW: '245', GY: '592', HK: '852', HM: '672', HN: '504',
  HR: '385', HT: '509', HU: '36', ID: '62', IE: '353', IL: '972', IM: '44', IN: '91', IO: '246', IQ: '964', IR: '98', IS: '354',
  IT: '39', JE: '44', JM: '1', JO: '962', JP: '81', KE: '254', KG: '996', KH: '855', KI: '686', KM: '269', KN: '1', KP: '850',
  KR: '82', KW: '965', KY: '1', KZ: '7', LA: '856', LB: '961', LC: '1', LI: '423', LK: '94', LR: '231', LS: '266', LT: '370',
  LU: '352', LV: '371', LY: '218', MA: '212', MC: '377', MD: '373', ME: '382', MF: '590', MG: '261', MH: '692', MK: '389', ML: '223',
  MM: '95', MN: '976', MO: '853', MP: '1', MQ: '596', MR: '222', MS: '1', MT: '356', MU: '230', MV: '960', MW: '265', MX: '52',
  MY: '60', MZ: '258', NA: '264', NC: '687', NE: '227', NF: '672', NG: '234', NI: '505', NL: '31', NO: '47', NP: '977', NR: '674',
  NU: '683', NZ: '64', OM: '968', PA: '507', PE: '51', PF: '689', PG: '675', PH: '63', PK: '92', PL: '48', PM: '508', PN: '64',
  PR: '1', PS: '970', PT: '351', PW: '680', PY: '595', QA: '974', RE: '262', RO: '40', RS: '381', RU: '7', RW: '250', SA: '966',
  SB: '677', SC: '248', SD: '249', SE: '46', SG: '65', SH: '290', SI: '386', SJ: '47', SK: '421', SL: '232', SM: '378', SN: '221',
  SO: '252', SR: '597', SS: '211', ST: '239', SV: '503', SX: '1', SY: '963', SZ: '268', TC: '1', TD: '235', TF: '262', TG: '228',
  TH: '66', TJ: '992', TK: '690', TL: '670', TM: '993', TN: '216', TO: '676', TR: '90', TT: '1', TV: '688', TW: '886', TZ: '255',
  UA: '380', UG: '256', UM: '1', US: '1', UY: '598', UZ: '998', VA: '39', VC: '1', VE: '58', VG: '1', VI: '1', VN: '84', VU: '678',
  WF: '681', WS: '685', YE: '967', YT: '262', ZA: '27', ZM: '260', ZW: '263',
};

// Local currency (ISO 4217) for countries whose currency Draftaye offers (money.js CURRENCIES). Any other country:
// LOCAL_CURRENCY is unknown here, its new organisations start in USD (changeable in Settings); plan prices then show an
// approximate USD price (was ZAR only).
const LOCAL_CURRENCY = {};
const add = (cur, list) => list.split(' ').forEach((c) => { LOCAL_CURRENCY[c] = cur; });
add('ZAR', 'ZA');
add('EUR', 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SK SI AD MC SM VA ME AX GF GP MQ RE YT BL MF PM TF');
add('GBP', 'GB IM JE GG');
add('USD', 'US PR AS GU MP VI UM EC SV TL MH FM PW BQ TC VG IO');
add('AUD', 'AU CX CC NF KI NR TV HM');
add('NZD', 'NZ CK NU PN TK');
add('CAD', 'CA'); add('CHF', 'CH LI'); add('AED', 'AE'); add('NAD', 'NA'); add('BWP', 'BW'); add('MZN', 'MZ');
add('ZMW', 'ZM'); add('SZL', 'SZ'); add('LSL', 'LS');
// The countries of every other currency in the ECB reference table.
// Bulgaria is not listed by the ECB (no BGN rate in that file): it uses the euro since 1 January 2026.
add('EUR', 'BG');
add('JPY', 'JP'); add('KRW', 'KR'); add('HUF', 'HU'); add('ISK', 'IS'); add('IDR', 'ID'); add('CZK', 'CZ');
add('DKK', 'DK GL FO'); add('SEK', 'SE'); add('NOK', 'NO SJ BV'); add('PLN', 'PL'); add('RON', 'RO'); add('TRY', 'TR');
add('BRL', 'BR'); add('CNY', 'CN'); add('HKD', 'HK'); add('ILS', 'IL'); add('INR', 'IN'); add('MXN', 'MX'); add('MYR', 'MY');
add('PHP', 'PH'); add('SGD', 'SG'); add('THB', 'TH');

// One IANA zone for countries that have a single one. Countries not listed span several zones (US, CA, AU, BR, RU,
// MX, ID, ES with the Canaries, PT with the Azores, ...) or are unlisted: screens use the browser's zone and the
// server uses the zone captured from the owner's browser when the country was set (orgs.time_zone).
const ZONE = {
  ZA: 'Africa/Johannesburg', GB: 'Europe/London', IE: 'Europe/Dublin', DE: 'Europe/Berlin', FR: 'Europe/Paris', NL: 'Europe/Amsterdam',
  BE: 'Europe/Brussels', LU: 'Europe/Luxembourg', AT: 'Europe/Vienna', CH: 'Europe/Zurich', LI: 'Europe/Vaduz', IT: 'Europe/Rome',
  MT: 'Europe/Malta', MC: 'Europe/Monaco', DK: 'Europe/Copenhagen', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', FI: 'Europe/Helsinki',
  IS: 'Atlantic/Reykjavik', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SK: 'Europe/Bratislava', HU: 'Europe/Budapest',
  SI: 'Europe/Ljubljana', HR: 'Europe/Zagreb', RO: 'Europe/Bucharest', BG: 'Europe/Sofia', GR: 'Europe/Athens', CY: 'Asia/Nicosia',
  EE: 'Europe/Tallinn', LV: 'Europe/Riga', LT: 'Europe/Vilnius', IM: 'Europe/Isle_of_Man', JE: 'Europe/Jersey', GG: 'Europe/Guernsey',
  NA: 'Africa/Windhoek', BW: 'Africa/Gaborone', ZW: 'Africa/Harare', ZM: 'Africa/Lusaka', MZ: 'Africa/Maputo', LS: 'Africa/Maseru',
  SZ: 'Africa/Mbabane', MW: 'Africa/Blantyre', AO: 'Africa/Luanda', KE: 'Africa/Nairobi', TZ: 'Africa/Dar_es_Salaam',
  UG: 'Africa/Kampala', RW: 'Africa/Kigali', NG: 'Africa/Lagos', GH: 'Africa/Accra', EG: 'Africa/Cairo', MU: 'Indian/Mauritius',
  AE: 'Asia/Dubai', QA: 'Asia/Qatar', SA: 'Asia/Riyadh', IL: 'Asia/Jerusalem', IN: 'Asia/Kolkata', SG: 'Asia/Singapore',
  MY: 'Asia/Kuala_Lumpur', TH: 'Asia/Bangkok', PH: 'Asia/Manila', HK: 'Asia/Hong_Kong', CN: 'Asia/Shanghai', TW: 'Asia/Taipei',
  KR: 'Asia/Seoul', JP: 'Asia/Tokyo', NZ: 'Pacific/Auckland',
};
// Multi-zone countries: the zone the server uses when no zone was captured from a browser (flagged in the report).
const MAIN_ZONE = {
  US: 'America/New_York', CA: 'America/Toronto', AU: 'Australia/Sydney', BR: 'America/Sao_Paulo', MX: 'America/Mexico_City',
  RU: 'Europe/Moscow', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', ID: 'Asia/Jakarta', CL: 'America/Santiago', AR: 'America/Argentina/Buenos_Aires',
  EC: 'America/Guayaquil', KZ: 'Asia/Almaty',
};

export const callingCode = (country) => CALLING[country] || '';
export const localCurrency = (country) => LOCAL_CURRENCY[country] || '';
/** The zone of a single-zone country, else ''. */
export const countryZone = (country) => ZONE[country] || '';
export const isZone = (z) => { if (typeof z !== 'string' || !z || z.length > 64) return false; try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };

/** The zone stored on an organisation when its country is set: the country's own zone, else the owner's browser zone, else the country's main zone, else UTC. */
export function zoneForCountry(country, browserZone) {
  return ZONE[country] || (isZone(browserZone) ? browserZone : '') || MAIN_ZONE[country] || 'UTC';
}

/**
 * Defaults for a NEW organisation in `country` (applied at sign-up, or when the country is first set on an organisation
 * nobody has configured yet). South Africa: rand, VAT registered at 15%, tax named VAT/BTW. Anywhere else: the local
 * currency when Draftaye offers it (else USD), tax off, no rate and no tax name until the owner sets them.
 */
export function countryDefaults(country) {
  if (country === 'ZA') return { currency: 'ZAR', vat_registered: 1, vat_rate_bp: 1500, tax_name: 'VAT' };
  return { currency: LOCAL_CURRENCY[country] || 'USD', vat_registered: 0, vat_rate_bp: 0, tax_name: '' };
}
/** Neutral defaults of an organisation created without a country (sign-up from outside the app). */
export const NO_COUNTRY_DEFAULTS = Object.freeze({ currency: 'USD', vat_registered: 0, vat_rate_bp: 0, tax_name: '' });

/** Region of a BCP 47 tag ("en-GB" -> "GB"), or ''. */
export function regionOf(tag) {
  const m = /^[a-z]{2,3}(?:-[A-Za-z]{4})?-([A-Z]{2})\b/i.exec(String(tag || ''));
  return m ? m[1].toUpperCase() : '';
}

/** Number/date locale for a country ('' = the South African style the app always used). */
export function countryLocale(country) {
  if (!country || country === 'ZA') return '';
  const tag = `en-${country}`;
  try { return Intl.NumberFormat.supportedLocalesOf([tag])[0] || 'en'; } catch { return 'en'; }
}

const clean = (s) => s.replace(/\u202f/g, '\u00a0'); // narrow no-break space (fr/ch styles) is not in the PDF font

/** "1,234.50" / "1.234,50" in a locale; exact (decimal string in, no floats). */
export function formatNumberIn(locale, cents, digits = 2) {
  const a = Math.abs(cents);
  const s = digits === 0 ? String(Math.floor(a / 100)) : `${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
  return clean(new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(s));
}

/** A short zone label: SAST for South Africa (as always), else the locale's short name (GMT, BST, CET, EST, GMT+4 ...). */
export function zoneLabel(zone, locale, at = new Date()) {
  if (zone === 'Africa/Johannesburg') return 'SAST';
  try { return new Intl.DateTimeFormat(locale || 'en', { timeZone: zone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || zone; } catch { return zone; }
}

/** Today's date (YYYY-MM-DD) in a zone. */
export function todayIn(zone, d = new Date()) {
  if (!zone || zone === 'Africa/Johannesburg') return new Date(d.getTime() + 2 * 3600 * 1000).toISOString().slice(0, 10);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/**
 * The formats for one organisation (or none). `locale` '' and zone Africa/Johannesburg = the South African style the
 * app always used, byte for byte: ZA organisations, and server-side output for organisations without a country.
 */
export function makeFmt({ country = null, lang = 'en', zone = null, browserLocale = '', browserZone = '' } = {}) {
  let locale, z;
  if (country === 'ZA') { locale = ''; z = 'Africa/Johannesburg'; }
  else if (country) { locale = countryLocale(country); z = ZONE[country] || (isZone(zone) ? zone : '') || (isZone(browserZone) ? browserZone : '') || MAIN_ZONE[country] || 'UTC'; }
  else if (browserLocale || browserZone) { // signed-in screen before a country is set: the browser's own style
    const r = regionOf(browserLocale);
    locale = r === 'ZA' || !browserLocale ? '' : (Intl.NumberFormat.supportedLocalesOf([browserLocale])[0] || 'en');
    z = isZone(browserZone) ? browserZone : 'Africa/Johannesburg';
  } else { locale = ''; z = isZone(zone) ? zone : 'Africa/Johannesburg'; }
  if (lang === 'af') locale = ''; // Afrikaans exists only for ZA organisations
  const dateLoc = locale || (lang === 'af' ? 'af-ZA' : 'en-ZA');
  const cl = locale ? clean : (x) => x; // the South African style stays byte for byte as before
  return {
    locale, zone: z, dateLocale: dateLoc,
    date: (ymd) => (ymd ? new Intl.DateTimeFormat(dateLoc, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(ymd + 'T00:00:00Z')) : ''),
    /** Server style: "18 Nov 2026, 10:57 SAST". */
    dateTime: (iso) => (iso ? `${cl(new Intl.DateTimeFormat(dateLoc, { timeZone: z, year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)))} ${zoneLabel(z, dateLoc, new Date(iso))}` : ''),
    /** Screen style: "18 Nov, 10:57 SAST". */
    time: (iso) => (iso ? `${cl(new Intl.DateTimeFormat(dateLoc, { timeZone: z, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)))} ${zoneLabel(z, dateLoc, new Date(iso))}` : ''),
    today: (d) => todayIn(z, d),
    zoneLabel: (at) => zoneLabel(z, dateLoc, at),
  };
}

// The country's own convention for where the currency sign goes. Text stays English (the language
// ruling: English everywhere, Afrikaans only for ZA), so only the sign position follows the country, read from the
// country's main language in Intl (e.g. de-DE "1.234,56 €", nl-NL "€ 1.234,56"). Countries not listed keep the sign first.
const NATIVE_LANG = {
  DE: 'de', AT: 'de', CH: 'de', LI: 'de', LU: 'fr', FR: 'fr', MC: 'fr', BE: 'fr', NL: 'nl', ES: 'es', IT: 'it', PT: 'pt',
  FI: 'fi', SE: 'sv', NO: 'nb', DK: 'da', IS: 'is', PL: 'pl', CZ: 'cs', SK: 'sk', HU: 'hu', SI: 'sl', HR: 'hr', EE: 'et',
  LV: 'lv', LT: 'lt', GR: 'el', CY: 'el', RO: 'ro', BG: 'bg',
};
const placeCache = new Map();
export function symbolPlacement(locale) {
  const region = regionOf(locale);
  if (placeCache.has(region)) return placeCache.get(region);
  let out = { after: false, space: false };
  const lang = NATIVE_LANG[region];
  if (lang) {
    try {
      const parts = new Intl.NumberFormat(`${lang}-${region}`, { style: 'currency', currency: 'EUR' }).formatToParts(1234.5);
      const ci = parts.findIndex((p) => p.type === 'currency');
      const ii = parts.findIndex((p) => p.type === 'integer');
      out = { after: ci > ii, space: ci >= 0 && ci < ii && parts[ci + 1]?.type === 'literal' };
    } catch { /* keep the sign first */ }
  }
  placeCache.set(region, out);
  return out;
}
