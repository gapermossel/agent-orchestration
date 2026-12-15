# Draftaye — code snippets

> **View only. All rights reserved. Not licensed for reuse.** The code snippets in this repo's `snippets/` and `draftaye/` folders may be viewed, but they are not licensed for copying, modification or reuse. See [`NOTICE`](../NOTICE).

Draftaye is a quote web app for South African small businesses. It makes branded
quotes in rand, in English and Afrikaans, and gives the client a share link where
they can accept or decline without an account. It runs on Cloudflare Workers with
D1, R2 and KV. It is not on sale yet.

The files below are excerpts copied from the Draftaye source for reading. Each
file's header says where it comes from and what, if anything, was added so it can
stand on its own. The only other edits are in comments: internal order labels
were removed. No code was changed. Nothing here is the full app.

| File | What it does | Why it is interesting |
|---|---|---|
| `money.js` (+ `locale.js`) | Money as integer cents, quantities as integer thousandths, VAT worked out once per VAT-rate group, and parsing and formatting of typed amounts in many currencies and country styles. Whole file, plus `locale.js`, which it imports. | No floats touch money. Inclusive prices use the 15/115 tax fraction, and excl + VAT always equals incl exactly. Currencies without decimals (JPY, KRW, ...) round to whole units. |
| `quote_rules.js` | The quote rules: the document is always titled QUOTE / KWOTASIE and can never be titled as an invoice; a seller who is not tax-registered shows no tax; 0% is allowed only on lines marked zero-rated; input validation; payment-instruction text; expiry. | Business rules are enforced on the server, and each refusal names the problem. |
| `accept_quote.js` | The share-page route where a client accepts or declines a quote. | The audit record, the status change and the event are written in one database batch, each conditional on the quote still being open at the revision the client saw. A double submit records one acceptance. |
| `signin_throttle.js` | Rate limits and sign-in throttling: a lock per account and IP (or known device), an account-wide slowdown that asks unknown browsers for a small proof of work, and known-device cookies. | Someone who knows an email address cannot lock the owner out. Keys are hashes of the typed address, so answers do not reveal whether an account exists. |
| `password_rules.js` | Password rules shared by the server and the app: length 10 to 200, a block list of common passwords, repeated or sequential patterns, and passwords based on the email address. | Follows the NIST SP 800-63B style: a length rule plus a block list, with no composition rules. |

## Try it

`money.js`, `quote_rules.js`, `password_rules.js` and `signin_throttle.js` load
with Node 18 or later, for example:

```js
import { computeTotals, formatZAR } from './money.js';
const lines = [{ qty_milli: 1500, unit_price_cents: 33333, vat_rate_bp: 1500 }];
console.log(formatZAR(computeTotals(lines, true, 'ZAR').incl_cents));
```

`accept_quote.js` is for reading only.
