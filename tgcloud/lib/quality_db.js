const MAX_BATCH = 40;
const ACTIVE_TTL = 8 * 60 * 60;
const RECHECK_ACTIVE = 6 * 60 * 60;
// Keep the two independent successful probes >=60s apart (enforced in the
// state machine), but retry a first-pass candidate in five minutes instead of 15.
const RECHECK_CANDIDATE = 5 * 60;
const RECHECK_DEAD = 6 * 60 * 60;
const TRUST_WINDOW = 24 * 60 * 60;

export async function qualitySummary(db) {
  if (!db) return null;
  const { results = [] } = await db.prepare(`
    SELECT status, COUNT(*) AS count, COALESCE(SUM(total_checks),0) AS checks
    FROM quality_candidates GROUP BY status
  `).all();
  const summary = { total: 0, checks: 0, candidate: 0, active: 0, dead: 0, unsupported: 0 };
  for (const row of results) {
    const n = Number(row.count) || 0;
    summary.total += n;
    summary.checks += Number(row.checks) || 0;
    if (Object.hasOwn(summary, row.status)) summary[row.status] = n;
  }
  return summary;
}

export async function knownQualityHashes(db, hashes) {
  const known = new Set();
  if (!db || !hashes?.length) return known;
  const unique = [...new Set(hashes)];
  const batches = [];
  for (let i = 0; i < unique.length; i += 100) batches.push(unique.slice(i, i + 100));
  for (let i = 0; i < batches.length; i += 4) {
    const found = await Promise.all(batches.slice(i, i + 4).map(async batch => {
      const { results = [] } = await db.prepare(`SELECT hash FROM quality_candidates WHERE hash IN (${batch.map(() => '?').join(',')})`).bind(...batch).all();
      return results;
    }));
    for (const rows of found) for (const row of rows) known.add(row.hash);
  }
  return known;
}

export async function insertQualityCandidates(db, rows) {
  if (!db || !rows?.length) return 0;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += MAX_BATCH) {
    const batch = rows.slice(i, i + MAX_BATCH).map(r => db.prepare(`
      INSERT OR IGNORE INTO quality_candidates
        (hash,url,protocol,source,country,security,created_at)
      VALUES (?,?,?,?,?,?,?)
    `).bind(r.h, r.url, r.protocol || 'unknown', r.src || 'unknown', r.country || '', r.sec || '', Math.floor((r.t || Date.now()) / 1000)));
    const res = await db.batch(batch);
    inserted += res.reduce((n, x) => n + (x.meta?.changes || 0), 0);
  }
  return inserted;
}

export async function claimQualityBatch(db, { now = Math.floor(Date.now() / 1000), limit = 20, leaseSeconds = 300, statuses = ['candidate', 'dead'] } = {}) {
  if (!db) throw new Error('quality_db_unavailable');
  const allowed = new Set(['candidate', 'active', 'dead']);
  const selected = [...new Set(statuses)].filter(status => allowed.has(status));
  if (!selected.length) return [];
  const safeLimit = Math.max(1, Math.min(40, Number(limit) || 20));
  const { results = [] } = await db.prepare(`
    SELECT hash,url,protocol,source,country,security,status,created_at,
      singbox_state,xray_state,singbox_passes,xray_passes,total_checks,last_checked_at
    FROM quality_candidates
    WHERE status IN (${selected.map(() => '?').join(',')})
      AND next_check_at <= ? AND claim_until <= ?
    ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'candidate' THEN 1 ELSE 2 END,
      CASE WHEN total_checks > 0 THEN 0 ELSE 1 END,
      next_check_at ASC, created_at DESC
    LIMIT ?
  `).bind(...selected, now, now, safeLimit * 3).all();
  if (!results.length) return [];
  const eligible = results.filter(r => now - (r.last_checked_at || 0) >= 60).slice(0, safeLimit);
  if (!eligible.length) return [];
  const expiry = now + leaseSeconds;
  await db.batch(eligible.map(r => db.prepare(`
    UPDATE quality_candidates SET claim_until=?, total_checks=total_checks+1
    WHERE hash=? AND claim_until<=?
  `).bind(expiry, r.hash, now)));
  // Only return rows whose claim was acquired. A single scheduled workflow is
  // also enforced by GitHub Actions concurrency; the lease covers retries.
  const claimed = await db.prepare(`
    SELECT hash,url,protocol,source,country,security,status,created_at
    FROM quality_candidates WHERE hash IN (${eligible.map(() => '?').join(',')}) AND claim_until=?
  `).bind(...eligible.map(r => r.hash), expiry).all();
  return claimed.results || [];
}

export function evaluateQualityState(old, report, now = Math.floor(Date.now() / 1000)) {
  const sb = ['pass','fail','unsupported','error'].includes(report.singbox) ? report.singbox : 'error';
  const xr = ['pass','fail','unsupported','error'].includes(report.xray) ? report.xray : 'error';
  const gap = now - (old.last_checked_at || 0);
  const freshWindow = (old.last_success_at || 0) > now - TRUST_WINDOW && gap >= 60;
  const sbPasses = sb === 'pass' ? (freshWindow && old.singbox_state === 'pass' ? (old.singbox_passes || 0) + 1 : 1) : 0;
  const xrPasses = xr === 'pass' ? (freshWindow && old.xray_state === 'pass' ? (old.xray_passes || 0) + 1 : 1) : 0;
  const required = (sb === 'unsupported' ? 0 : 1) + (xr === 'unsupported' ? 0 : 1);
  const supportedPasses = (sb === 'unsupported' || sbPasses >= 2 ? 1 : 0) + (xr === 'unsupported' || xrPasses >= 2 ? 1 : 0);
  const trusted = required > 0 && supportedPasses === 2;
  const anySupportedEngineFailed = (sb !== 'unsupported' && sb !== 'pass') || (xr !== 'unsupported' && xr !== 'pass');
  const consecutiveFailures = anySupportedEngineFailed ? (old.consecutive_failures || 0) + 1 : 0;
  const testedSuccess = sb === 'pass' || xr === 'pass';
  const status = required === 0 ? 'unsupported' : trusted ? 'active' : (anySupportedEngineFailed && consecutiveFailures >= 3 ? 'dead' : 'candidate');
  const nextCheck = status === 'active' ? now + RECHECK_ACTIVE : status === 'dead' ? now + RECHECK_DEAD : now + RECHECK_CANDIDATE;
  const latency = Number.isFinite(Number(report.latency_ms)) ? Math.max(0, Math.min(120000, Math.round(Number(report.latency_ms)))) : null;
  const reason = typeof report.reason === 'string' ? report.reason.replace(/[^a-z0-9_.:-]/gi, '').slice(0, 80) : '';
  return { status, nextCheck, lastSuccess: testedSuccess ? now : (old.last_success_at || 0), sb, xr, sbPasses, xrPasses, consecutiveFailures, latency, reason, trusted };
}

export async function recordQualityResults(db, reports, now = Math.floor(Date.now() / 1000)) {
  if (!db || !Array.isArray(reports)) throw new Error('quality_report_invalid');
  const byHash = new Map();
  for (const report of reports.slice(0, MAX_BATCH)) {
    if (report && /^[a-f0-9]{32}$/i.test(report.hash) && !byHash.has(report.hash)) byHash.set(report.hash, report);
  }
  const clean = [...byHash.values()];
  if (!clean.length) return { received: 0, updated: 0, activated: 0 };
  const { results: oldRows = [] } = await db.prepare(`
    SELECT hash,status,last_success_at,last_checked_at,singbox_state,xray_state,
      singbox_passes,xray_passes,consecutive_failures
    FROM quality_candidates WHERE hash IN (${clean.map(() => '?').join(',')})
  `).bind(...clean.map(r => r.hash)).all();
  const oldByHash = new Map(oldRows.map(row => [row.hash, row]));
  const updates = [];
  let activated = 0;
  let activeRechecked = 0;
  let deactivated = 0;
  for (let i = 0; i < clean.length; i++) {
    const r = clean[i], old = oldByHash.get(r.hash);
    if (!old) continue;
    const state = evaluateQualityState(old, r, now);
    if (state.trusted) activated++;
    if (old.status === 'active') {
      activeRechecked++;
      if (state.status !== 'active') deactivated++;
    }
    updates.push(db.prepare(`
      UPDATE quality_candidates SET status=?,next_check_at=?,claim_until=0,last_checked_at=?,last_success_at=?,
        singbox_state=?,xray_state=?,singbox_passes=?,xray_passes=?,consecutive_failures=?,
        last_latency_ms=?,last_reason=? WHERE hash=?
    `).bind(state.status, state.nextCheck, now, state.lastSuccess, state.sb, state.xr, state.sbPasses, state.xrPasses, state.consecutiveFailures, state.latency, state.reason, r.hash));
  }
  if (updates.length) await db.batch(updates);
  return { received: clean.length, updated: updates.length, activated, activeRechecked, deactivated };
}

export async function qualityReadyRows(db, now = Math.floor(Date.now() / 1000), limit = 300) {
  if (!db) return [];
  const { results = [] } = await db.prepare(`
    SELECT hash AS h,url,source AS src,country,security AS sec,protocol,
      t * 1000 AS t,last_success_at * 1000 AS testedAt,last_latency_ms AS latency
    FROM (
      SELECT hash,url,source,country,security,protocol,created_at AS t,last_latency_ms,last_success_at
      FROM quality_candidates
      WHERE status='active' AND last_success_at >= ? AND next_check_at > ?
      ORDER BY COALESCE(last_latency_ms,120000) ASC,last_success_at DESC
      LIMIT ?
    )
  `).bind(now - ACTIVE_TTL, now, Math.min(300, Math.max(1, limit))).all();
  return results;
}
