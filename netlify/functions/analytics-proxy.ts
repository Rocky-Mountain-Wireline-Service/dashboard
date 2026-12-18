import { connectLambda } from '@netlify/blobs';
import { json, requireUser } from '../lib/auth';
import { PERIODS, analyticsConfigured, isStale, readKept, type Kept, type Period } from '../lib/analytics';
import { startAnalyticsRefresh } from '../lib/analytics-refresh';

/**
 * Hands the dashboard its Google Analytics figures from the kept copies.
 *
 * Nothing here waits on Google (see ../lib/analytics for why). A copy over an
 * two hours old is still served, and a fresh build is started behind it. With no
 * copy at all (the first visit after a new deploy), the answer is "pending",
 * and the page asks again until one is ready.
 *
 * Query: ?period=mtd|7d|30d|13w|12m|all
 */
export async function handler(event: {
  headers: Record<string, string>;
  queryStringParameters: Record<string, string> | null;
  rawUrl?: string;
  blobs?: string;
}) {
  const auth = await requireUser(event.headers);
  if ('response' in auth) return auth.response;

  if (!analyticsConfigured()) return json(200, { configured: false });

  const requested = event.queryStringParameters?.period ?? '30d';
  const period: Period = requested in PERIODS ? (requested as Period) : '30d';

  let kept: Kept | null = null;
  try {
    connectLambda(event as Parameters<typeof connectLambda>[0]);
    kept = await readKept(period);
  } catch (err) {
    console.error('Analytics store unreadable:', err instanceof Error ? err.message : err);
  }

  if (isStale(period, kept)) {
    await startAnalyticsRefresh(event.rawUrl);
  }

  if (!kept) {
    return json(202, {
      configured: true,
      pending: true,
      error: 'Analytics are being prepared. This takes a minute or two the first time.',
    });
  }

  return json(
    200,
    { ...kept.body, builtAt: new Date(kept.builtAt).toISOString() },
    // Per-user and brief: the copy itself changes every few hours at most.
    { 'Cache-Control': 'private, max-age=300' }
  );
}
