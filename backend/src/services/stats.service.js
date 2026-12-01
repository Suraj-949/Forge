const { prisma } = require('../db/db');
const { TASK_STATUSES } = require('../constants');
const { toLocalDayKey } = require('../utils/dates');

/*
 * Dashboard aggregates.
 *
 * Two invariants shape every function here (DOMAIN.md §4):
 *
 *  - I-7 — an empty dataset yields 0, never NaN, Infinity or null. Each function starts
 *    from a zeroed result object and fills it in.
 *
 *  - I-10 — statistics are always recomputable from source records. Nothing here reads a
 *    stored counter; every number is derived from the tasks themselves.
 */

// Only these three count towards the buckets (R-STAT-3). Anything else is excluded
// rather than silently treated as pending (R-STAT-4) — an out-of-enum status belonging to
// no bucket is an honest answer, and counting it as pending would quietly inflate that
// figure.
const COUNTED_STATUSES = TASK_STATUSES;

const emptyCounts = () =>
    Object.fromEntries([...COUNTED_STATUSES, 'total', 'overdue', 'completionRate'].map((key) => [key, 0]));

const roundRate = (completed, total) => (total > 0 ? Math.round((completed / total) * 100) : 0);

/*
 * Aggregates for one user, optionally narrowed by a deadline window and by hierarchy.
 *
 * `filter` carries extra match clauses (a project or a goal) so a project page's counts
 * come from the same derivation as the dashboard's rather than from a second
 * implementation that can disagree with it.
 */
const statsFor = async (userId, { from, to, filter } = {}) => {
    const where = {
        userId: String(userId),
        ...(from || to ? { deadline: { ...(from && { gte: from }), ...(to && { lte: to }) } } : {}),
        ...(filter ?? {}),
    };

    const [grouped, overdue] = await Promise.all([
        prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
        // Overdue is derived, never stored (DOMAIN §2): a deadline before today that is not
        // completed.
        prisma.task.count({
            where: { ...where, status: { not: 'completed' }, deadline: { ...(where.deadline ?? {}), lt: new Date() } },
        }),
    ]);

    const counts = emptyCounts();

    for (const row of grouped) {
        if (!COUNTED_STATUSES.includes(row.status)) continue;

        counts[row.status] = row._count._all;
        counts.total += row._count._all;
    }

    counts.overdue = overdue;
    counts.completionRate = roundRate(counts.completed, counts.total);

    return counts;
};

const getStats = (userId, window) => statsFor(userId, window);

/*
 * Per-day completion counts over a window, for the streak and activity views.
 *
 * Bucketed by the same local day key the streak uses, so a bar chart and the streak number
 * can never disagree about which day a completion belongs to.
 */
const getCompletionSeries = async (userId, { from, to } = {}) => {
    const where = {
        userId: String(userId),
        completedAt: { not: null },
    };

    if (from || to) {
        where.completedAt = { ...where.completedAt, ...(from && { gte: from }), ...(to && { lte: to }) };
    }

    const rows = await prisma.task.findMany({ where, select: { completedAt: true } });
    const counts = new Map();
    for (const { completedAt } of rows) {
        const day = toLocalDayKey(completedAt);
        counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    return [...counts].sort(([left], [right]) => left.localeCompare(right)).map(([date, count]) => ({ date, count }));
};

module.exports = { getStats, getCompletionSeries, roundRate };
