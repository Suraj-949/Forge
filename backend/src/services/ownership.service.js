const { prisma } = require('../db/db');
const { notFound } = require('../utils/http');

const assertOwned = async (delegate, id, userId, label) => {
    const row = await delegate.findFirst({ where: { id, userId } });
    if (!row) throw notFound(`${label} not found`);
    return row;
};

const assertOwnedGoal = (id, userId) => assertOwned(prisma.goal, id, userId, 'Goal');
const assertOwnedProject = (id, userId) => assertOwned(prisma.project, id, userId, 'Project');
const assertOwnedHabit = (id, userId) => assertOwned(prisma.habit, id, userId, 'Habit');

const assertOwnedMilestone = async (id, userId) => {
    const milestone = await prisma.milestone.findUnique({ where: { id } });
    if (!milestone) throw notFound('Milestone not found');
    await assertOwnedGoal(milestone.goalId, userId);
    return milestone;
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
    deleteHabitData,
    deleteGoalData,
};
