/**
 * Starts analytics-refresh-background. It replies 202 at once and goes on
 * working, so this returns in well under a second. Never throws: a refresh
 * that could not be started is logged, and the next caller tries again.
 *
 * `from` is the address of the request being handled, if there is one; the
 * site's own address is used otherwise.
 */
export async function startAnalyticsRefresh(from?: string): Promise<boolean> {
  const base = from ? new URL(from).origin : process.env.URL;
  if (!base) {
    console.error('Analytics refresh not started: the site address is unknown.');
    return false;
  }
  try {
    const res = await fetch(`${base}/.netlify/functions/analytics-refresh-background`, {
      method: 'POST',
      signal: AbortSignal.timeout(3000),
    });
    return res.status === 202;
  } catch (err) {
    console.error('Analytics refresh not started:', err instanceof Error ? err.message : err);
    return false;
  }
}
