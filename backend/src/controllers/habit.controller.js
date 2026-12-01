const { prisma } = require('../db/db');
const { toApiEntity, prismaUpdateData } = require('../utils/apiEntity');
const { asyncHandler, badRequest } = require('../utils/http');
const { ok, created } = require('../utils/response');
const {
    validateHabitPayload,
    validateHabitCompletionPayload,
    isValidEntityId,
} = require('../utils/entityValidation');
const { assertOwnedHabit, deleteHabitData } = require('../services/ownership.service');
const { summarise, summariseAll, bucketCompletions } = require('../services/habit.service');
const {
    toLocalDayKey,
    parseDateValue,
    fromLocalDayKey,
    addLocalDays,
    atNoon,
    daysBetweenLocal,
    todayLocalKey,
} = require('../utils/dates');



// One year of days plus a week of slack, so the heatmap's 53-week window fits whole.
const MAX_ANALYTICS_DAYS = 400;

const createHabit = asyncHandler(async (req, res) => {
    const { value, errors } = validateHabitPayload(req.body);

    if (errors.length > 0) throw badRequest(errors[0], errors);

    const habit = await prisma.habit.create({ data: { ...value, userId: req.user } });

    created(res, {
        message: 'Habit created successfully',
        habit: toApiEntity({ ...habit, currentStreak: 0, longestStreak: 0, completionRate: 0 }),
    });
});

const getHabits = asyncHandler(async (req, res) => {
    // Archived habits are hidden unless explicitly asked for; the same missing-vs-null
    // rule as the project list applies.
    const where = { userId: req.user, archivedAt: req.query.archived === 'true' ? { not: null } : null };

    // One call, not one per habit: the streak logic is the same pure function either way,
    // and cadence bucketing stays in the shared date helpers.
    const summaries = await summariseAll(req.user, undefined, where);

    const habits = summaries
        .map(({ habit, currentStreak, longestStreak, completionRate, completedCount }) => ({
            ...habit,
            currentStreak,
            longestStreak,
            completionRate,
            completedCount,
        }));

    ok(res, 200, { message: 'Habits fetched successfully', habits: toApiEntity(habits) });
});

const getHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    const habit = await assertOwnedHabit(id, req.user);

    ok(res, 200, { message: 'Habit fetched successfully', habit: toApiEntity({ ...habit, ...(await summarise(habit)) }) });
});

const updateHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    const { value, errors } = validateHabitPayload(req.body, { partial: true });

    if (errors.length > 0) throw badRequest(errors[0], errors);
    if (Object.keys(value).length === 0) throw badRequest('No valid fields provided to update');

    await assertOwnedHabit(id, req.user);

    const habit = await prisma.habit.update({ where: { id }, data: prismaUpdateData(value) });

    ok(res, 200, { message: 'Habit updated successfully', habit: toApiEntity(habit) });
});

/*
 * Archive rather than delete, so the completion history survives — otherwise archiving a
 * habit would erase the streak that made it worth tracking, and un-archiving would start
 * from zero.
 */
const archiveHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    await assertOwnedHabit(id, req.user);

    const habit = await prisma.habit.update({ where: { id }, data: { archivedAt: new Date() } });

    ok(res, 200, { message: 'Habit archived successfully', habit: toApiEntity(habit) });
});

const unarchiveHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    await assertOwnedHabit(id, req.user);

    const habit = await prisma.habit.update({ where: { id }, data: { archivedAt: null } });

    ok(res, 200, { message: 'Habit restored successfully', habit: toApiEntity(habit) });
});

/*
 * Deleting a habit removes its completion rows in the same call (see
 * ownership.service). Leaving them behind would leak a user's history into an aggregate
 * that no longer has a habit to attribute it to.
 */
const deleteHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    await assertOwnedHabit(id, req.user);
    await deleteHabitData(id, req.user);

    ok(res, 200, { message: 'Habit deleted successfully' });
});

/*
 * Tick or untick a habit for a date.
 *
 * Idempotent: ticking twice creates one row, not two. The unique index on
 * (habitId, date) makes that the database's problem rather than a race the service has
 * to win — a duplicate-key error here means "already ticked", which is a success, not a
 * failure. Without it the streak would count the same day twice.
 *
 * Unticking deletes the row rather than flagging it, so the streak cannot drift out of
 * step with a counter that someone forgot to decrement.
 */
const tickHabit = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    await assertOwnedHabit(id, req.user);

    const { value, errors } = validateHabitCompletionPayload({ ...req.body, habitId: id });

    if (errors.length > 0) throw badRequest(errors[0], errors);

    const completed = req.body?.completed !== false;

    if (completed) {
        try {
            await prisma.habitCompletion.create({ data: { habitId: id, userId: req.user, date: value.date } });
        } catch (error) {
            // The unique constraint makes ticking idempotent under concurrent requests.
            if (error.code !== 'P2002' && error.code !== 11000) throw error;
        }
    } else {
        await prisma.habitCompletion.deleteMany({ where: { habitId: id, userId: req.user, date: value.date } });
    }

    const habit = await prisma.habit.findFirst({ where: { id, userId: req.user } });

    ok(res, 200, {
        message: completed ? 'Habit ticked' : 'Habit unticked',
        habit: toApiEntity({ ...habit, ...(await summarise(habit)) }),
    });
});

/*
 * History for a habit over a date range, for the calendar and the streak graph.
 *
 * Dates are returned as local day keys so the client never has to re-derive "which day is
 * this instant" — that is the step that produces off-by-one errors in every timezone
 * west of UTC.
 */
const getHabitHistory = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid habit id');

    await assertOwnedHabit(id, req.user);

    // Bucketed to a local day key here rather than returned as raw instants, so the client
    // never re-derives "which day is this" — the step that produces off-by-one errors in
    // every timezone west of UTC.
    const completions = await prisma.habitCompletion.findMany({
        where: { habitId: id, userId: req.user }, orderBy: { date: 'desc' }, take: 400, select: { date: true },
    });

    ok(res, 200, {
        message: 'Habit history fetched successfully',
        dates: completions.map((row) => toLocalDayKey(row.date)).filter(Boolean),
    });
});

/*
 * Completion analytics for every habit of the user over a date range, in one request.
 *
 * The page needs the same rows in two shapes: per-habit day keys (weekly tracker,
 * done-today, detail chart) and per-day totals (heatmap). Returning both from one
 * aggregate removes the one-request-per-habit pattern the list view used to rely on —
 * N habits now cost one call, not N.
 *
 * Range defaults to the past 400 days, is bounded to that same cap, and both ends are
 * anchored at local noon so a completion stored for the boundary day is always included.
 */
const getHabitsAnalytics = asyncHandler(async (req, res) => {
    const today = todayLocalKey();
    const toKey = req.query.to ? toLocalDayKey(parseDateValue(req.query.to)) : today;
    const fromKey = req.query.from
        ? toLocalDayKey(parseDateValue(req.query.from))
        : toLocalDayKey(addLocalDays(fromLocalDayKey(toKey), -(MAX_ANALYTICS_DAYS - 1)));

    const fromNoon = atNoon(fromKey);
    const toNoon = atNoon(toKey);

    if (!fromNoon || !toNoon) throw badRequest('Invalid date range');
    if (fromNoon > toNoon) throw badRequest('The start of the range must not be after its end');

    const span = daysBetweenLocal(fromKey, toKey);

    if (span >= MAX_ANALYTICS_DAYS) {
        throw badRequest(`The range may not exceed ${MAX_ANALYTICS_DAYS} days`);
    }

    // Bucketed to a local day key here, exactly as the per-habit history endpoint does,
    // so the client never re-derives "which day is this instant".
    const rows = await prisma.habitCompletion.findMany({
        where: { userId: req.user, date: { gte: fromNoon, lte: toNoon } },
        select: { habitId: true, date: true },
    });
    const bucketRows = rows.map((row) => ({ habitId: row.habitId, day: toLocalDayKey(row.date) }));

    ok(res, 200, {
        message: 'Habit analytics fetched successfully',
        from: fromKey,
        to: toKey,
        ...bucketCompletions(bucketRows),
    });
});

module.exports = {
    createHabit,
    getHabits,
    getHabit,
    updateHabit,
    archiveHabit,
    unarchiveHabit,
    deleteHabit,
    tickHabit,
    getHabitHistory,
    getHabitsAnalytics,
};
