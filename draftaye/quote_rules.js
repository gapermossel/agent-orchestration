// Draftaye quote rules (excerpt). Copied from the Draftaye source, src/lib/quotes.js:
// the pure rule functions only (document title, tax shown, zero-rated lines, input
// validation, payment-instruction text, expiry check). Database loaders and the
// document snapshot builder are left out.
//
// Added so this file runs on its own (everything else is the source text):
//  * this header;
//  * the import of DEFAULT_VAT_BP, MAX_LINE_CENTS, MAX_QTY_MILLI and lineAmountCents
//    from ./money.js (the source imports them from public/shared/money.js);
//  * the helpers `str` and `newId`, copied from src/lib/util.js;
//  * a minimal stand-in for the HttpError class (src/lib/util.js);
//  * a stand-in for STRINGS (public/shared/strings.js; only the document title);
//  * orgLang and todaySast, copied from public/shared/countries.js and src/lib/util.js.
import { DEFAULT_VAT_BP, MAX_LINE_CENTS, MAX_QTY_MILLI, lineAmountCents } from './money.js';

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

// --- helpers copied from src/lib/util.js ---
export function newId(prefix = '') {
  return prefix + crypto.randomUUID().replace(/-/g, '');
}
export function str(v, max = 500) {
  if (v === undefined || v === null) return '';
  return String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
}


// --- copied helpers and stand-ins (see header) ---
const STRINGS = { en: { 'doc.title': 'QUOTE' }, af: { 'doc.title': 'KWOTASIE' } };
const afAllowed = (country) => country === 'ZA';
const orgLang = (lang, country) => (lang === 'af' && afAllowed(country) ? 'af' : 'en');
function todaySast(d = new Date()) {
  return new Date(d.getTime() + 2 * 3600 * 1000).toISOString().slice(0, 10);
}

// --- from src/lib/quotes.js ---
export const DOC_TYPE = 'quote';
/** The ONLY titles a quote document can carry. Never "Tax Invoice". */
export function docTitle(lang) {
  return (STRINGS[lang] || STRINGS.en)['doc.title'];
}
const FORBIDDEN_TITLE = /(tax\s*invoice|invoice|faktuur|belastingfaktuur|vat\s*invoice|btw[-\s]*faktuur)/i;

export const MAX_LINES = 200;

/**
 * A quote made while the seller is NOT registered for tax omits the tax completely: every rate is 0 and prices are
 * taken as final, so the total is exactly the sum of the line amounts (no hidden 15%). Mutates and returns input.
 */
export function applyTaxShown(input, taxShown) {
  if (taxShown) return input;
  input.vat_rate_bp = 0;
  input.prices_include_vat = 1;
  for (const l of input.lines) l.vat_rate_bp = 0;
  return input;
}

/**
 * ZERO-RATED (2026-11-12): on a quote that shows tax, the standard (quote-level) rate must be above 0%, and a line may
 * be at 0% only when it is marked zero_rated (the line's "Zero-rated" / "Nultarief" control). A marked line is always
 * 0%. Unregistered quotes are untouched (applyTaxShown zeroes them afterwards). Mutates and returns input.
 */
export function enforceZeroRated(input, taxShown) {
  if (!taxShown) return input;
  if (!(input.vat_rate_bp > 0)) {
    throw new HttpError(400, 'zero_standard_rate', 'The standard tax rate must be more than 0%. For a 0% line, mark that line Zero-rated.');
  }
  input.lines.forEach((l, i) => {
    if (l.zero_rated) l.vat_rate_bp = 0;
    else if (l.vat_rate_bp === 0) throw new HttpError(400, 'zero_rate_unmarked', `Line ${i + 1}: 0% is only allowed when the line is marked Zero-rated`);
  });
  return input;
}

/** Validate + normalise quote input from the PWA. Throws HttpError(400). `taxShown` is the quote's tax state. */
export function normaliseQuoteInput(body, org, { taxShown = true } = {}) {
  const b = body || {};
  // Afrikaans only for a ZA organisation; anything else is coerced to English (server-enforced).
  const lang = orgLang(b.lang === 'af' || b.lang === 'en' ? b.lang : org.lang, org.country ?? null);
  const cover_title = str(b.cover_title, 160);
  if (FORBIDDEN_TITLE.test(cover_title)) {
    throw new HttpError(400, 'title_forbidden', 'A quote cannot be titled as an invoice. Documents are always titled QUOTE / KWOTASIE.');
  }
  // A new quote never inherits a stored default of 0%: it uses 15% and the seller is told to set a positive default.
  const inherit = b.vat_rate_bp === undefined || b.vat_rate_bp === null || b.vat_rate_bp === '';
  const default_rate_fixed = inherit && !(org.vat_rate_bp > 0);
  let vat_rate_bp = inherit ? (default_rate_fixed ? DEFAULT_VAT_BP : org.vat_rate_bp) : Number(b.vat_rate_bp);
  if (!Number.isInteger(vat_rate_bp) || vat_rate_bp < 0 || vat_rate_bp > 10000) throw new HttpError(400, 'bad_vat', 'Tax rate must be 0–100%');
  const prices_include_vat = b.prices_include_vat === undefined ? (org.prices_include_vat ? 1 : 0) : b.prices_include_vat ? 1 : 0;
  let expiry_date = b.expiry_date ? str(b.expiry_date, 10) : null;
  if (expiry_date && !/^\d{4}-\d{2}-\d{2}$/.test(expiry_date)) throw new HttpError(400, 'bad_expiry', 'Expiry must be YYYY-MM-DD');
  const rawLines = Array.isArray(b.lines) ? b.lines : [];
  if (rawLines.length > MAX_LINES) throw new HttpError(400, 'too_many_lines', `At most ${MAX_LINES} lines`);
  const lines = rawLines.map((l, i) => {
    const description = str(l.description, 1000);
    const qty_milli = Number(l.qty_milli);
    const unit_price_cents = Number(l.unit_price_cents);
    const lr = l.vat_rate_bp === undefined || l.vat_rate_bp === null || l.vat_rate_bp === '' ? vat_rate_bp : Number(l.vat_rate_bp);
    if (!description) throw new HttpError(400, 'bad_line', `Line ${i + 1}: description required`);
    if (!Number.isSafeInteger(qty_milli) || qty_milli <= 0 || qty_milli > MAX_QTY_MILLI) throw new HttpError(400, 'bad_line', `Line ${i + 1}: bad quantity`);
    if (!Number.isSafeInteger(unit_price_cents) || Math.abs(unit_price_cents) > MAX_LINE_CENTS) throw new HttpError(400, 'bad_line', `Line ${i + 1}: bad price`);
    if (!Number.isInteger(lr) || lr < 0 || lr > 10000) throw new HttpError(400, 'bad_line', `Line ${i + 1}: bad tax rate`);
    if (Math.abs(lineAmountCents(qty_milli, unit_price_cents)) > MAX_LINE_CENTS) throw new HttpError(400, 'bad_line', `Line ${i + 1}: amount too large`);
    const optional = l.optional ? 1 : 0;
    return {
      zero_rated: l.zero_rated === true || l.zero_rated === 1 ? 1 : 0, // not stored: a 0% line on a taxed quote IS zero-rated
      id: typeof l.id === 'string' && /^li_[a-f0-9]{32}$/.test(l.id) ? l.id : newId('li_'),
      position: i,
      description,
      qty_milli,
      unit: str(l.unit, 20),
      unit_price_cents,
      vat_rate_bp: lr,
      optional,
      selected: optional ? (l.selected ? 1 : 0) : 1,
    };
  });
  return applyTaxShown({
    lang,
    cover_title,
    intro: str(b.intro, 4000),
    terms: str(b.terms, 8000),
    expiry_date,
    vat_rate_bp,
    default_rate_fixed,
    prices_include_vat,
    lines,
    client_id: typeof b.client_id === 'string' ? b.client_id : null,
    client: b.client && typeof b.client === 'object' ? {
      name: str(b.client.name, 160),
      company: str(b.client.company, 160),
      email: str(b.client.email, 254).toLowerCase(),
      phone: str(b.client.phone, 40),
      address: str(b.client.address, 400),
    } : null,
    client_ref: typeof b.client_ref === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(b.client_ref) ? b.client_ref : null,
  }, taxShown);
}

/** The payment instructions a quote prints. Drafts: the organisation's current text. Sent and later: the text
 *  frozen when it was first sent (NULL for quotes sent before this feature: nothing, exactly as before). '' = print nothing. */
export function quotePayInstr(quote, org) {
  const v = quote.status === 'draft' ? org?.payment_instructions : quote.payment_instructions;
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

export function isExpired(quote, today = todaySast()) {
  return !!quote.expiry_date && quote.expiry_date < today;
}
