import { startAnalyticsRefresh } from '../lib/analytics-refresh';

/**
 * Starts the six-hourly analytics build. Scheduled functions stop at 30 seconds,
 * which is not long enough to ask Google for every period, so this only starts
 * the background function that does the work.
 *
 * Scheduled functions run only on the published production deploy.
 */
export default async () => {
  const started = await startAnalyticsRefresh();
  return new Response(started ? 'started' : 'could not start', { status: started ? 202 : 500 });
};

// Five past midnight, 6am, noon and 6pm UTC.
export const config = { schedule: '5 */6 * * *' };
