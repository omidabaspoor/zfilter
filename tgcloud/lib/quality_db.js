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

// ---------- Admin dashboard helpers ----------

const ADMIN_SORTS = {
  recent: 'last_checked_at DESC, created_at DESC',
  newest: 'created_at DESC',
  latency: 'COALESCE(last_latency_ms, 120000) ASC, last_checked_at DESC',
  checks: 'total_checks DESC, last_checked_at DESC',
};

export function normalizeAdminConfigQuery(input = {}) {
  const status = ['all', 'candidate', 'active', 'dead', 'unsupported'].includes(input.status) ? input.status : 'all';
  let protocol = 'all';
  if (typeof input.protocol === 'string' && /^[a-z][a-z0-9_-]{0,19}$/i.test(input.protocol) && input.protocol.toLowerCase() !== 'all') protocol = input.protocol.toLowerCase();
  const q = typeof input.q === 'string' ? input.q.trim().slice(0, 80) : '';
  const sort = Object.hasOwn(ADMIN_SORTS, input.sort) ? input.sort : 'recent';
  const limit = Math.max(5, Math.min(50, Number.parseInt(input.limit, 10) || 20));
  const offset = Math.max(0, Math.min(100000, Number.parseInt(input.offset, 10) || 0));
  return { status, protocol, q, sort, limit, offset };
}

function likePattern(q) {
  return '%' + q.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_') + '%';
}

export async function listQualityConfigs(db, input = {}) {
  if (!db) return { rows: [], total: 0 };
  const { status, protocol, q, sort, limit, offset } = normalizeAdminConfigQuery(input);
  const where = [];
  const binds = [];
  if (status !== 'all') { where.push('status = ?'); binds.push(status); }
  if (protocol !== 'all') { where.push('protocol = ?'); binds.push(protocol); }
  if (q) {
    const p = likePattern(q);
    where.push("(hash LIKE ? ESCAPE '\\' OR url LIKE ? ESCAPE '\\' OR source LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\')");
    binds.push(p, p, p, p);
  }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const totalRes = await db.prepare('SELECT COUNT(*) AS c FROM quality_candidates' + whereSql).bind(...binds).all();
  const total = Number(totalRes.results?.[0]?.c) || 0;
  const { results = [] } = await db.prepare(
    'SELECT hash,url,protocol,source,country,security,status,total_checks,consecutive_failures,singbox_state,xray_state,singbox_passes,xray_passes,last_latency_ms,last_reason,created_at,last_checked_at,last_success_at,next_check_at FROM quality_candidates' + whereSql + ' ORDER BY ' + ADMIN_SORTS[sort] + ' LIMIT ? OFFSET ?'
  ).bind(...binds, limit, offset).all();
  return { rows: results, total };
}

export async function qualityDashboard(db, now = Math.floor(Date.now() / 1000)) {
  if (!db) return null;
  const dayAgo = now - 86400;
  const [proto, due, latency, buckets, recent, sources] = await Promise.all([
    db.prepare(`SELECT protocol, COUNT(*) AS total, COALESCE(SUM(status='active'),0) AS active, COALESCE(SUM(status='candidate'),0) AS candidate, COALESCE(SUM(status='dead'),0) AS dead FROM quality_candidates GROUP BY protocol ORDER BY total DESC`).all(),
    db.prepare(`SELECT COALESCE(SUM(status='candidate' AND next_check_at<=? AND claim_until<=?),0) AS candidatesDue, COALESCE(SUM(status='active' AND next_check_at<=? AND claim_until<=?),0) AS activesDue, COALESCE(SUM(claim_until>?),0) AS leased, COALESCE(SUM(last_checked_at>=?),0) AS checks24h, COALESCE(SUM(created_at>=?),0) AS new24h, COALESCE(SUM(status='active' AND last_success_at>=?),0) AS success24h FROM quality_candidates`).bind(now, now, now, now, now, dayAgo, dayAgo, dayAgo).all(),
    db.prepare(`SELECT COUNT(*) AS n, AVG(last_latency_ms) AS avg, MIN(last_latency_ms) AS min, MAX(last_latency_ms) AS max FROM quality_candidates WHERE status='active' AND last_latency_ms IS NOT NULL`).all(),
    db.prepare(`SELECT COALESCE(SUM(last_latency_ms<300),0) AS fast, COALESCE(SUM(last_latency_ms>=300 AND last_latency_ms<1000),0) AS mid, COALESCE(SUM(last_latency_ms>=1000 AND last_latency_ms<3000),0) AS slow, COALESCE(SUM(last_latency_ms>=3000),0) AS vslow FROM quality_candidates WHERE status='active' AND last_latency_ms IS NOT NULL`).all(),
    db.prepare(`SELECT hash,protocol,status,country,source,last_latency_ms,last_checked_at,last_reason,total_checks FROM quality_candidates WHERE last_checked_at>0 ORDER BY last_checked_at DESC LIMIT 12`).all(),
    db.prepare(`SELECT source, COUNT(*) AS total, COALESCE(SUM(status='active'),0) AS active FROM quality_candidates GROUP BY source ORDER BY total DESC LIMIT 10`).all(),
  ]);
  const num = (v) => Number(v) || 0;
  const one = (r) => (r.results && r.results[0]) || null;
  const dueRow = one(due); const latRow = one(latency); const bucketRow = one(buckets);
  return {
    byProtocol: (proto.results || []).map(r => ({ protocol: r.protocol || 'unknown', total: num(r.total), active: num(r.active), candidate: num(r.candidate), dead: num(r.dead) })),
    due: dueRow ? { candidatesDue: num(dueRow.candidatesDue), activesDue: num(dueRow.activesDue), leased: num(dueRow.leased), checks24h: num(dueRow.checks24h), new24h: num(dueRow.new24h), success24h: num(dueRow.success24h) } : null,
    latency: latRow ? { n: num(latRow.n), avg: latRow.avg == null ? null : Math.round(num(latRow.avg)), min: latRow.min == null ? null : num(latRow.min), max: latRow.max == null ? null : num(latRow.max) } : null,
    buckets: bucketRow ? { fast: num(bucketRow.fast), mid: num(bucketRow.mid), slow: num(bucketRow.slow), vslow: num(bucketRow.vslow) } : null,
    recent: recent.results || [],
    sources: (sources.results || []).map(r => ({ source: r.source || 'unknown', total: num(r.total), active: num(r.active) })),
  };
}

export async function setQualityConfigStatus(db, hash, status, now = Math.floor(Date.now() / 1000)) {
  if (!db || !/^[a-f0-9]{32}$/i.test(hash || '')) throw new Error('هش کانفیگ معتبر نیست');
  if (status === 'dead') {
    const r = await db.prepare(`UPDATE quality_candidates SET status='dead', next_check_at=?, claim_until=0 WHERE hash=?`).bind(now + RECHECK_DEAD, hash).run();
    return (r?.meta?.changes || 0) > 0;
  }
  if (status === 'candidate') {
    const r = await db.prepare(`UPDATE quality_candidates SET status='candidate', next_check_at=?, claim_until=0, consecutive_failures=0 WHERE hash=?`).bind(now, hash).run();
    return (r?.meta?.changes || 0) > 0;
  }
  throw new Error('وضعیت مقصد معتبر نیست');
}

export async function deleteQualityConfig(db, hash) {
  if (!db || !/^[a-f0-9]{32}$/i.test(hash || '')) throw new Error('هش کانفیگ معتبر نیست');
  const r = await db.prepare(`DELETE FROM quality_candidates WHERE hash=?`).bind(hash).run();
  return (r?.meta?.changes || 0) > 0;
}
