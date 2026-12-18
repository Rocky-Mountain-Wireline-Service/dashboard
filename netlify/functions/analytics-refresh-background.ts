import { PERIODS, buildAnalytics, claimRefresh, isStale, keep, readKept, type Period } from '../lib/analytics';

/**
 * Builds the analytics periods whose kept copies are past their age limit.
 *
 * A background function, so it may run for up to 15 minutes. The short
 * periods take Google about a second; a quarter, a year and all time take
 * 20 to 35 seconds each. Started every six hours by analytics-refresh, and by
 * the dashboard when the copy it wants is old or missing.
 *
 * Periods go one at a time: each sends nine reports, and Google allows ten
 * at once per property (two periods together were refused). Function time is
 * billed in Netlify credits, so only stale periods are rebuilt: the short ones
 * every six hours, the long ones once a day. That is about two minutes of
 * function time a day, under 10 credits a month.
 *
 * It answers anyone (background functions always reply 202 at once), but it
 * returns nothing and does nothing if a refresh began within the last ten
 * minutes, so calling it can never cost more than one build per gap.
 */

// The periods the dashboard opens on come first, so they are ready soonest.
const ORDER: Period[] = ['mtd', '30d', '7d', '13w', '12m', 'all'];

export default async () => {
  if (!(await claimRefresh())) {
    console.log('Analytics refresh skipped: one started within the last ten minutes.');
    return;
  }

  for (const period of ORDER.filter((p) => p in PERIODS)) {
    if (!isStale(period, await readKept(period, { strong: true }))) continue;
    const started = Date.now();
    const built = await buildAnalytics(period);
    // A setup problem (no access to the property, status 200) is kept, so the
    // dashboard can say what is missing. An outage is not: the last good copy
    // stays in place rather than being replaced by an error.
    if (built.ok || built.status === 200) {
      await keep(period, built.body);
      console.log(`Analytics ${period} kept (${Date.now() - started}ms).`);
    } else {
      console.error(`Analytics ${period} not refreshed: ${built.body.error}`);
    }
  }
};
