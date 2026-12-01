const { prisma } = require('../db/db');
const { notFound, badRequest } = require('../utils/http');

const assertOwned = async (delegate, id, userId, label) => {
    const row = await delegate.findFirst({ where: { id, userId } });
    if (!row) throw notFound(`${label} not found`);
    return row;
};

const assertOwnedGoal = (id, userId) => assertOwned(prisma.goal, id, userId, 'Goal');
const assertOwnedProject = (id, userId) => assertOwned(prisma.project, id, userId, 'Project');
const assertOwnedHabit = (id, userId) => assertOwned(prisma.habit, id, userId, 'Habit');

const assertOwnedMilestone = async (id, userId) => {
    const milestone = await prisma.milestone.findFirst({ where: { id, goal: { userId } } });
    if (!milestone) throw notFound('Milestone not found');
    return milestone;
};

const resolveTaskLinks = async (value, body, userId, existing = {}) => {
    let goalId = body.goalId !== undefined ? value.goalId : existing.goalId;
    const projectId = body.projectId !== undefined ? value.projectId : existing.projectId;
    const milestoneId = body.milestoneId !== undefined ? value.milestoneId : existing.milestoneId;

    const [project, milestone] = await Promise.all([
        projectId ? prisma.project.findFirst({ where: { id: projectId, userId } }) : null,
        milestoneId ? prisma.milestone.findFirst({ where: { id: milestoneId, goal: { userId } } }) : null,
    ]);
    if (projectId && !project) throw notFound('Project not found');
    if (milestoneId && !milestone) throw notFound('Milestone not found');

    const milestoneGoalId = milestone?.goalId;
    const projectGoalId = project?.goalId;
    if (!goalId) goalId = milestoneGoalId || projectGoalId || undefined;

    if (goalId) {
        await assertOwnedGoal(goalId, userId);
        if (milestoneGoalId && milestoneGoalId !== goalId) throw badRequest('Task goal must match the milestone goal');
        if (projectGoalId && projectGoalId !== goalId) throw badRequest('Task goal must match the project goal');
    }
    if (milestoneGoalId && projectGoalId && milestoneGoalId !== projectGoalId) {
        throw badRequest('Task milestone and project must belong to the same goal');
    }

    if (body.goalId !== undefined || (!existing.goalId && goalId)) value.goalId = goalId;
};

const deleteHabitData = async (habitId, userId) => prisma.$transaction(async (tx) => {
    await tx.habitCompletion.deleteMany({ where: { habitId, userId } });
    await tx.habit.deleteMany({ where: { id: habitId, userId } });
});

const deleteGoalData = async (goalId, userId) => {
    await prisma.goal.deleteMany({ where: { id: goalId, userId } });
};

module.exports = {
    assertOwned,
    assertOwnedGoal,
    assertOwnedProject,
    assertOwnedHabit,
    assertOwnedMilestone,
    resolveTaskLinks,
    deleteHabitData,
    deleteGoalData,
};
