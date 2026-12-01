const { prisma } = require('../db/db');

const milestoneTaskStats = async (milestoneIds) => {
    const result = new Map(milestoneIds.map((id) => [id, { total: 0, completed: 0, percent: 0 }]));
    if (!milestoneIds.length) return result;

    const rows = await prisma.task.groupBy({
        by: ['milestoneId', 'status'],
        where: { milestoneId: { in: milestoneIds } },
        _count: { _all: true },
    });
    for (const row of rows) {
        const stats = result.get(row.milestoneId);
        stats.total += row._count._all;
        if (row.status === 'completed') stats.completed += row._count._all;
    }
    for (const stats of result.values()) {
        stats.percent = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;
    }
    return result;
};

const milestoneCompletion = (milestone, taskStats) => taskStats.total > 0
    ? taskStats.completed === taskStats.total
    : milestone.completedAt != null;

const progressFor = async (goalId) => {
    const milestones = await prisma.milestone.findMany({ where: { goalId }, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }] });
    const stats = await milestoneTaskStats(milestones.map((milestone) => milestone.id));
    const completed = milestones.filter((milestone) => milestoneCompletion(milestone, stats.get(milestone.id))).length;
    const nextMilestone = milestones.find((milestone) => !milestoneCompletion(milestone, stats.get(milestone.id))) ?? null;
    return {
        total: milestones.length,
        completed,
        percent: milestones.length ? Math.round((completed / milestones.length) * 100) : 0,
        nextMilestone: nextMilestone ? { id: nextMilestone.id, title: nextMilestone.title, dueDate: nextMilestone.dueDate } : null,
    };
};

const progressForMany = async (goalIds) => {
    const result = new Map(goalIds.map((id) => [String(id), { total: 0, completed: 0, percent: 0, nextMilestone: null }]));
    if (!goalIds.length) return result;

    const milestones = await prisma.milestone.findMany({ where: { goalId: { in: goalIds } }, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }] });
    const stats = await milestoneTaskStats(milestones.map((milestone) => milestone.id));
    for (const milestone of milestones) {
        const progress = result.get(milestone.goalId);
        const taskStats = stats.get(milestone.id);
        progress.total += 1;
        if (milestoneCompletion(milestone, taskStats)) progress.completed += 1;
        else if (!progress.nextMilestone) {
            progress.nextMilestone = { id: milestone.id, title: milestone.title, dueDate: milestone.dueDate };
        }
    }
    for (const progress of result.values()) {
        progress.percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;
    }
    return result;
};

const withProgress = async (goal) => {
    const progress = await progressFor(goal.id);
    if (goal.status !== 'active') progress.nextMilestone = null;
    return { ...goal, progress };
};
const withProgressFor = async (goals) => {
    const progress = await progressForMany(goals.map((goal) => goal.id));
    return goals.map((goal) => {
        const value = progress.get(goal.id);
        if (goal.status !== 'active') value.nextMilestone = null;
        return { ...goal, progress: value };
    });
};

const milestonesWithProgress = async (milestones) => {
    const progress = await milestoneTaskStats(milestones.map((milestone) => milestone.id));
    return milestones.map((milestone) => {
        const taskProgress = progress.get(milestone.id);
        return {
            ...milestone,
            taskProgress,
            isComplete: milestoneCompletion(milestone, taskProgress),
        };
    });
};

module.exports = { progressFor, progressForMany, withProgress, withProgressFor, milestonesWithProgress };
