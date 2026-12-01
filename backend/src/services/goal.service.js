const { prisma } = require('../db/db');

const progressFor = async (goalId) => {
    const [total, completed] = await Promise.all([
        prisma.milestone.count({ where: { goalId } }),
        prisma.milestone.count({ where: { goalId, completedAt: { not: null } } }),
    ]);
    return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
};

const progressForMany = async (goalIds) => {
    const result = new Map(goalIds.map((id) => [String(id), { total: 0, completed: 0, percent: 0 }]));
    if (!goalIds.length) return result;

    const [totals, completed] = await Promise.all([
        prisma.milestone.groupBy({ by: ['goalId'], where: { goalId: { in: goalIds } }, _count: { _all: true } }),
        prisma.milestone.groupBy({ by: ['goalId'], where: { goalId: { in: goalIds }, completedAt: { not: null } }, _count: { _all: true } }),
    ]);
    const completedByGoal = new Map(completed.map((row) => [row.goalId, row._count._all]));
    for (const row of totals) {
        const count = completedByGoal.get(row.goalId) ?? 0;
        result.set(row.goalId, { total: row._count._all, completed: count, percent: Math.round((count / row._count._all) * 100) });
    }
    return result;
};

const withProgress = async (goal) => ({ ...goal, progress: await progressFor(goal.id) });
const withProgressFor = async (goals) => {
    const progress = await progressForMany(goals.map((goal) => goal.id));
    return goals.map((goal) => ({ ...goal, progress: progress.get(goal.id) ?? { total: 0, completed: 0, percent: 0 } }));
};

module.exports = { progressFor, progressForMany, withProgress, withProgressFor };
