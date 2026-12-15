// Draftaye client accept / decline (excerpt). Copied unchanged from the Draftaye
// source, src/routes/share.js: the route a client uses on the share page to accept
// or decline a quote, with no account.
//
// Why it is interesting: the three writes (audit record, quote status, event) run
// in one database batch, and each is conditional on the quote still being open AND
// still at the revision the client saw. A double submit or a stale page therefore
// records exactly one acceptance, and an edited quote cannot be accepted from an
// old page.
//
// This is an excerpt for reading, not a standalone module: `share`, `HttpError`,
// `loadShared`, `entitlements`, `applySelection`, `WORDING_VERSION` and the helpers
// come from the surrounding source file and its imports.
share.post('/:token/respond', async (c) => {
  if (c.req.header('X-QB-Req') !== '1') throw new HttpError(403, 'csrf', 'Missing header');
  const token = c.req.param('token');
  const ip = clientIp(c.req.raw);
  await rateLimit(c.env, 'respond', `${token}:${ip}`);
  let b;
  try { b = await c.req.json(); } catch { throw new HttpError(400, 'bad_json', 'JSON required'); }
  const data = await loadShared(c.env, token);
  if (!data) throw new HttpError(404, 'not_found', 'Not found');
  const { q, org } = data;
  const action = b.action === 'accept' ? 'accept' : b.action === 'decline' ? 'decline' : null;
  if (!action) throw new HttpError(400, 'bad_action', 'accept or decline');
  if (action === 'accept' && !entitlements(org.tier).clickAccept) throw new HttpError(402, 'tier_accept', 'Not available');
  const name = str(b.name, 160), email = str(b.email, 254).toLowerCase();
  if (name.length < 2 || !isEmail(email)) throw new HttpError(400, 'need_identity', 'Full name and email required');
  if (action === 'accept' && b.agree !== true) throw new HttpError(400, 'need_agree', 'Confirmation required');
  if (q.status === 'expired') throw new HttpError(409, 'expired', 'Quote expired');
  if (!['sent', 'viewed'].includes(q.status)) throw new HttpError(409, 'closed', `Quote is ${q.status}`);
  // Integrity without a fingerprint: the client posts the revision it was shown. Any edit to a shared quote bumps
  // quotes.revision, so a stale page (older revision, or an old page that posts no revision) is refused. The writes
  // below are also conditional on the stored quote still being open AND still at that revision (atomic in the batch).
  const seenRevision = Number(b.revision);
  if (!Number.isSafeInteger(seenRevision) || seenRevision !== q.revision) throw new HttpError(409, 'changed', 'Quote changed; reload');
  const optionalIds = new Set(data.lines.filter((l) => l.optional).map((l) => l.id));
  const sel = Array.isArray(b.selected_optional) ? [...new Set(b.selected_optional.filter((id) => optionalIds.has(id)))].sort() : data.lines.filter((l) => l.optional && l.selected).map((l) => l.id).sort();
  const totals = computeTotals(applySelection(data.lines, sel), !!q.prices_include_vat, q.currency);
  const at = nowIso();
  const comment = str(b.comment, 2000);
  const auditId = newId('au_');
  // The client VAT number is frozen on the quote when it locks (accept or decline).
  const res = await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO audit_records (id, org_id, quote_id, action, at, typed_name, email, revision, ip, comment, selected_optional, total_incl_cents, wording_version, lang)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM quotes WHERE id = ? AND status IN ('sent','viewed') AND revision = ?)`).bind(
      auditId, org.id, q.id, action, at, name, email, q.revision, ip, comment, // No user agent stored; IP kept for the CSV only
      JSON.stringify(action === 'accept' ? sel : []),
      action === 'accept' ? totals.incl_cents : q.total_incl_cents, WORDING_VERSION, q.lang === 'af' ? 'af' : 'en', q.id, seenRevision),
    // The language (and built-in terms) the client was shown (read through docLang) are frozen with the quote.
    c.env.DB.prepare(`UPDATE quotes SET status = ?, ${action === 'accept' ? 'accepted_at' : 'declined_at'} = ?, accepted_total_incl_cents = ?, updated_at = ?, lang = ?, terms = ?,
      client_vat_number = (SELECT vat_number FROM clients WHERE clients.id = quotes.client_id) WHERE id = ? AND status IN ('sent','viewed') AND revision = ?`).bind(
      action === 'accept' ? 'accepted' : 'declined', at, action === 'accept' ? totals.incl_cents : null, at, q.lang === 'af' ? 'af' : 'en', q.terms ?? '', q.id, seenRevision),
    c.env.DB.prepare(`INSERT INTO events (id, org_id, quote_id, type, at, data) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM audit_records WHERE id = ?)`).bind(
      newId('ev_'), org.id, q.id, action, at, JSON.stringify({ name, comment, audit_id: auditId, total_incl_cents: totals.incl_cents }), auditId),
  ]);
  if (!res[0].meta.changes) throw new HttpError(409, 'closed', 'Quote is no longer open');
  return ok(c, { ok: true, action, at, audit_id: auditId, revision: q.revision, total_incl_cents: action === 'accept' ? totals.incl_cents : null });
});
