// Draftaye money maths (whole file). Copied from the Draftaye source, public/shared/money.js.
// Only change: this three-line header was added and internal order labels were removed
// from comments. The code itself is unchanged (see draftaye/README.md).
// Draftaye money maths. Shared by the Worker (server) and the PWA (client).
//
// ROUNDING RULE (documented in README):
//  * All money is integer minor units (cents) of the quote's currency (default ZAR). No floats are ever stored.
//  * Money is stored in hundredths of the currency unit ("cents"). Currencies with 0 minor units (ISO 4217 as
//    Intl reports them: JPY, KRW, HUF, ISK, IDR) only ever hold whole units (multiples of 100): prices must be whole,
//    and line amounts and tax are rounded half away from zero to whole units. Every other currency: 2 decimals.
//  * Quantity is integer thousandths (qty_milli: 1.5 -> 1500). Unit price is integer cents.
//  * Line amount = round_half_away_from_zero(qty_milli * unit_price_cents / 1000).
//  * Only lines that count (non-optional, or optional AND selected) enter the totals.
//  * Lines are grouped by VAT rate. Per group, VAT is computed ONCE on the group sum:
//      - prices entered INCLUSIVE of VAT (SA default, VAT 404 principle 1):
//          VAT = round(incl * rate / (10000 + rate))  (the 15/115 "tax fraction")
//          excl = incl - VAT
//      - prices entered EXCLUSIVE of VAT:
//          VAT = round(excl * rate / 10000);  incl = excl + VAT
//  * Quote totals = sums over groups, so excl + VAT === incl exactly, always.
//  * Rates are integer basis points (1500 = 15%). Default 1500, configurable 0..10000.

import { formatNumberIn, symbolPlacement } from './locale.js';

export const DEFAULT_VAT_BP = 1500;
export const MAX_LINE_CENTS = 100_000_000_000; // R1 billion per line
export const MAX_QTY_MILLI = 1_000_000_000; // 1,000,000 units

/** Integer division n/d rounded half away from zero. n, d are safe integers, d > 0. */
export function divRound(n, d) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0) throw new RangeError('divRound: bad input');
  const sign = n < 0 ? -1 : 1;
  const a = Math.abs(n);
  const q = Math.floor(a / d);
  const r = a - q * d;
  return sign * (2 * r >= d ? q + 1 : q);
}

export function lineAmountCents(qtyMilli, unitPriceCents, step = 1) {
  const p = qtyMilli * unitPriceCents;
  if (!Number.isSafeInteger(p)) throw new RangeError('line too large');
  return divRound(p, 1000 * step) * step; // step 100 = whole units (0-decimal currencies)
}

export function lineCounts(li) {
  return !li.optional || !!li.selected;
}

/**
 * @param {Array<{qty_milli:number,unit_price_cents:number,vat_rate_bp:number,optional?:number|boolean,selected?:number|boolean}>} lines
 * @param {boolean} pricesIncludeVat
 */
export function computeTotals(lines, pricesIncludeVat, currency) {
  const step = moneyStep(currency); // 1 (cents) for every 2-decimal currency, as before; 100 for 0-decimal ones
  const groups = new Map();
  const lineAmounts = [];
  for (const li of lines) {
    const amt = lineAmountCents(li.qty_milli, li.unit_price_cents, step);
    lineAmounts.push(amt);
    if (!lineCounts(li)) continue;
    groups.set(li.vat_rate_bp, (groups.get(li.vat_rate_bp) || 0) + amt);
  }
  let excl = 0, vat = 0, incl = 0;
  const byRate = [];
  for (const [rate, sum] of [...groups.entries()].sort((a, b) => b[0] - a[0])) {
    let gExcl, gVat, gIncl;
    if (pricesIncludeVat) {
      gIncl = sum;
      gVat = divRound(sum * rate, (10000 + rate) * step) * step;
      gExcl = gIncl - gVat;
    } else {
      gExcl = sum;
      gVat = divRound(sum * rate, 10000 * step) * step;
      gIncl = gExcl + gVat;
    }
    byRate.push({ rate_bp: rate, excl_cents: gExcl, vat_cents: gVat, incl_cents: gIncl });
    excl += gExcl; vat += gVat; incl += gIncl;
  }
  return { excl_cents: excl, vat_cents: vat, incl_cents: incl, by_rate: byRate, line_amounts: lineAmounts };
}

/** Parse a user-typed Rand amount ("1 234,50", "1234.5", "R 99") into integer cents. Returns null if invalid. */
export function parseRandToCents(input) {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  let s = String(input ?? '').trim().replace(/^R\s*/i, '').replace(/[\s\u00a0]/g, '');
  if (!s) return null;
  let neg = false;
  if (s.startsWith('-')) { neg = true; s = s.slice(1); }
  // Accept both "," and "." as decimal separator; treat the LAST one as decimal if followed by 1-2 digits.
  const m = s.match(/^(\d{1,3}(?:[.,']\d{3})*|\d+)(?:[.,](\d{1,2}))?$/);
  if (!m) return null;
  const whole = m[1].replace(/[.,']/g, '');
  const frac = (m[2] || '').padEnd(2, '0');
  const cents = Number(whole) * 100 + Number(frac || 0);
  if (!Number.isSafeInteger(cents)) return null;
  return neg ? -cents : cents;
}

/** Parse a quantity like "1,5" or "2.25" into integer thousandths. */
export function parseQtyToMilli(input) {
  const s = String(input ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(s)) return null;
  const [w, f = ''] = s.split('.');
  const v = Number(w) * 1000 + Number(f.padEnd(3, '0'));
  return Number.isSafeInteger(v) ? v : null;
}

// ---------- Currencies (2-decimal only) ----------
// symbol: shown in the webapp and on the share page. pdf: symbol for the PDF (Helvetica / WinAnsi); every value here
// is ASCII or one of the WinAnsi-encodable "€" / "£". The PDF renderer still falls back to the ISO code if a symbol
// cannot be encoded. Amounts always use the South African number style the app already uses ("1 234,50"),
// so a seller's documents look consistent whatever the currency.
export const DEFAULT_CURRENCY = 'ZAR';
export const CURRENCIES = {
  ZAR: { symbol: 'R', pdf: 'R' },
  USD: { symbol: 'US$', pdf: 'US$' },
  EUR: { symbol: '€', pdf: '€' },
  GBP: { symbol: '£', pdf: '£' },
  AUD: { symbol: 'A$', pdf: 'A$' },
  NAD: { symbol: 'N$', pdf: 'N$' },
  BWP: { symbol: 'P', pdf: 'P' },
  MZN: { symbol: 'MT', pdf: 'MT' },
  ZMW: { symbol: 'K', pdf: 'K' },
  SZL: { symbol: 'E', pdf: 'E' },
  LSL: { symbol: 'M', pdf: 'M' },
  CAD: { symbol: 'C$', pdf: 'C$' },
  NZD: { symbol: 'NZ$', pdf: 'NZ$' },
  CHF: { symbol: 'CHF', pdf: 'CHF' },
  AED: { symbol: 'AED', pdf: 'AED' },
  // Every other currency in the ECB reference table. Symbols that are ambiguous ("kr") or written after the
  // amount locally (Kč, zł, Ft, lei) use the ISO code. The PDF prints the ISO code when Helvetica cannot encode a symbol.
  JPY: { symbol: '¥', pdf: '¥', digits: 0 },
  KRW: { symbol: '₩', pdf: 'KRW', digits: 0 },
  HUF: { symbol: 'HUF', pdf: 'HUF', digits: 0 },
  ISK: { symbol: 'ISK', pdf: 'ISK', digits: 0 },
  IDR: { symbol: 'Rp', pdf: 'Rp', digits: 0 },
  CZK: { symbol: 'CZK', pdf: 'CZK' },
  DKK: { symbol: 'DKK', pdf: 'DKK' },
  SEK: { symbol: 'SEK', pdf: 'SEK' },
  NOK: { symbol: 'NOK', pdf: 'NOK' },
  PLN: { symbol: 'PLN', pdf: 'PLN' },
  RON: { symbol: 'RON', pdf: 'RON' },
  TRY: { symbol: '₺', pdf: 'TRY' },
  BRL: { symbol: 'R$', pdf: 'R$' },
  CNY: { symbol: 'CN¥', pdf: 'CN¥' },
  HKD: { symbol: 'HK$', pdf: 'HK$' },
  ILS: { symbol: '₪', pdf: 'ILS' },
  INR: { symbol: '₹', pdf: 'INR' },
  MXN: { symbol: 'MX$', pdf: 'MX$' },
  MYR: { symbol: 'RM', pdf: 'RM' },
  PHP: { symbol: '₱', pdf: 'PHP' },
  SGD: { symbol: 'S$', pdf: 'S$' },
  THB: { symbol: '฿', pdf: 'THB' },
};
/** ISO 4217 minor units: 0 for JPY, KRW, HUF, ISK, IDR (as Intl reports them); 2 for every other currency. */
export const minorDigits = (c) => (CURRENCIES[c]?.digits === 0 ? 0 : 2);
/** Smallest amount in stored hundredths: 1 for 2-decimal currencies, 100 for 0-decimal ones. */
export const moneyStep = (c) => (minorDigits(c) === 0 ? 100 : 1);
export const CURRENCY_CODES = Object.keys(CURRENCIES);
export const isCurrency = (c) => typeof c === 'string' && Object.prototype.hasOwnProperty.call(CURRENCIES, c);
export const normCurrency = (c) => (isCurrency(c) ? c : DEFAULT_CURRENCY);
export const currencySymbol = (c) => CURRENCIES[normCurrency(c)].symbol;

function groupedAmount(cents, digits = 2) {
  const a = Math.abs(cents);
  const whole = Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return digits === 0 ? whole : `${whole},${String(a % 100).padStart(2, '0')}`;
}

/**
 * Format integer cents in a currency: "<symbol> 1 234,50" (non-breaking spaces). ZAR stays exactly "R 1 234,50".
 * opts.pdf: use the PDF symbol; opts.symbol: override the symbol (e.g. ISO code fallback).
 */
export function formatMoney(cents, currency = DEFAULT_CURRENCY, opts = {}) {
  const cur = CURRENCIES[normCurrency(currency)];
  const sym = opts.symbol ?? (opts.pdf ? cur.pdf : cur.symbol);
  // opts.locale (e.g. 'en-GB', 'en-US') formats the number in that country's style: "£1,234.50",
  // "US$1,234.50", "CHF 1'234.50" (a space only after a letter symbol). No locale = the South African style, unchanged.
  const digits = minorDigits(normCurrency(currency));
  if (opts.locale) {
    // Where the country writes the currency sign after the amount ("1.234,56 €" in Germany, France,
    // Spain ...), it goes after the amount; elsewhere it stays in front, as before ("£1,234.50", "US$1,234.50").
    const num = formatNumberIn(opts.locale, cents, digits);
    const place = symbolPlacement(opts.locale);
    if (place.after) return `${cents < 0 ? '-' : ''}${num}\u00a0${sym}`;
    return `${cents < 0 ? '-' : ''}${sym}${/[A-Za-z]$/.test(sym) || place.space ? '\u00a0' : ''}${num}`;
  }
  return `${cents < 0 ? '-' : ''}${sym}\u00a0${groupedAmount(cents, digits)}`;
}

/** Parse a typed amount in a currency: bare numbers, or with that currency's symbol or ISO code (prefix or suffix). */
export function parseMoneyToCents(input, currency = DEFAULT_CURRENCY) {
  if (typeof input === 'number') return parseRandToCents(input);
  const code = normCurrency(currency);
  let s = String(input ?? '').trim();
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const mark of [code, CURRENCIES[code].symbol].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`^(-?)\\s*${esc(mark)}\\s*|\\s*${esc(mark)}$`, 'i');
    if (re.test(s)) { s = s.replace(re, '$1'); break; }
  }
  const cents = parseRandToCents(s);
  // A 0-decimal currency (JPY ...) takes whole amounts only
  if (cents !== null && cents % moneyStep(code) !== 0) return null;
  return cents;
}

/** Format cents as ZAR. SA convention: "R 1 234,50" (space thousands, comma decimal) for both EN-ZA and AF. */
export function formatZAR(cents) {
  return formatMoney(cents, 'ZAR');
}

export function formatQty(milli, locale = '') {
  if (locale) return new Intl.NumberFormat(locale, { maximumFractionDigits: 3, useGrouping: false }).format(`${Math.floor(milli / 1000)}.${String(milli % 1000).padStart(3, '0')}`);
  const w = Math.floor(milli / 1000);
  const f = milli % 1000;
  if (!f) return String(w);
  return `${w},${String(f).padStart(3, '0').replace(/0+$/, '')}`;
}

export function formatRate(bp, locale = '') {
  if (locale) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }).format(`${Math.floor(bp / 100)}.${String(bp % 100).padStart(2, '0')}`)}%`;
  const w = Math.floor(bp / 100), f = bp % 100;
  return f ? `${w},${String(f).padStart(2, '0').replace(/0$/, '')}%` : `${w}%`;
}
