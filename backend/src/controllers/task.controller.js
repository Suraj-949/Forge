const { prisma } = require('../db/db');
const { toApiEntity, prismaUpdateData } = require('../utils/apiEntity');
const { asyncHandler, badRequest, notFound } = require('../utils/http');
const { validateTaskPayload, isValidTaskId, parseCalendarDate } = require('../utils/taskValidation');
const { ok, created } = require('../utils/response');
const { materialiseNextOccurrence } = require('../services/recurrence.service');
const { getStats } = require('../services/stats.service');
const { getStreak, getLongestStreak } = require('../services/streak.service');
const { resolveTaskLinks } = require('../services/ownership.service');

/*
 * Pagination bounds.
 *
 * Capped rather than trusted: a client asking for `limit=100000` would otherwise turn one
 * cheap query into a full collection scan that blocks the event loop while it serialises.
 */
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

/*
 * Sortable fields, mapped to the column they order by.
 *
 * `priority` is deliberately absent. Its stored values are the strings 'high', 'medium'
 * and 'low', which sort alphabetically as high < low < medium — not by urgency. Offering
 * it would produce a list that looks sorted and is not. Ranking it properly needs an
 * aggregation with a `$switch`, which is not worth the cost on a list endpoint until
 * someone asks for it.
 */
const SORTABLE = {
    created: 'dateCreated',
    completed: 'completedAt',
    deadline: 'deadline',
    title: 'title',
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const createTask = asyncHandler(async (req, res) => {
    const { value, errors } = validateTaskPayload(req.body);

    if (errors.length > 0) {
        throw badRequest(errors[0], errors);
    }

    await resolveTaskLinks(value, req.body, req.user);

    // userId comes from the verified token, never from the body — otherwise any caller
    // could create tasks against another account.
    const task = await prisma.task.create({
        data: { ...value, userId: req.user },
        include: { goal: { select: { id: true, title: true } }, project: { select: { id: true, title: true } }, milestone: { select: { id: true, title: true } } },
    });

    created(res, { message: 'Task created successfully', task: toApiEntity(task) });
});

/*
 * List tasks with filters, server-side search, sorting and pagination.
 *
 * Every one of these used to be done in the browser, which meant downloading the whole
 * collection before the first row could be shown. The filters and the search now narrow
 * the query itself, so the client receives only what it renders.
 */
const getTasks = asyncHandler(async (req, res) => {
    const where = { userId: req.user };

    // Optional filters, applied server-side so the client never has to fetch everything
    // to narrow it down.
    if (req.query.status) where.status = req.query.status;
    if (req.query.priority) where.priority = req.query.priority;
    if (req.query.category) where.category = req.query.category;

    // Hierarchy links, so a project or goal page can list only its own tasks without
    // pulling the rest of the collection over the wire.
    if (req.query.projectId) {
        if (!isValidTaskId(String(req.query.projectId))) throw badRequest('Invalid project id');
        where.projectId = String(req.query.projectId);
    }
    if (req.query.goalId) {
        if (!isValidTaskId(String(req.query.goalId))) throw badRequest('Invalid goal id');
        where.goalId = String(req.query.goalId);
    }

    /*
     * Date window on the deadline. Deadlines are stored anchored at local noon, so the
     * bounds are used as given: `to=2026-10-14` means "due on or before the 14th", which
     * is what a user typing a date into a picker means.
     */
    const from = parseCalendarDate(req.query.from);
    const to = parseCalendarDate(req.query.to);

    if (from || to) {
        where.deadline = {};
        if (from) where.deadline.gte = from;
        if (to) where.deadline.lte = to;
    }

    /*
     * Case-insensitive substring search across the fields a user actually types into.
     * Subtask titles and tags are included because "find the thing about the invoice" is
     * usually a note or a tag, not a title.
     */
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLocaleLowerCase() : '';

    // Pagination. `Number.parseInt` on a missing or non-numeric value yields NaN, which
    // `||` turns back into the default — so the fallback covers both cases without a
    // separate check.
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = clamp(Number.parseInt(req.query.limit, 10) || DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);

    const sortKey = SORTABLE[req.query.sort] ?? 'dateCreated';
    // Ties broken by `id` so paging is stable: without it, two tasks created in the same
    // millisecond can swap places between page 1 and page 2, and a row is skipped.
    const sortDirection = req.query.order === 'asc' ? 'asc' : 'desc';
    const orderBy = [{ [sortKey]: sortDirection }, { id: 'desc' }];
    let total;
    let tasks;
    if (query) {
        const candidates = await prisma.task.findMany({ where, orderBy, include: { goal: { select: { id: true, title: true } }, project: { select: { id: true, title: true } }, milestone: { select: { id: true, title: true } } } });
        const matching = candidates.filter((task) => {
            const searchable = [task.title, task.description, task.notes, ...(task.tags ?? []), ...(task.subtasks ?? []).map((item) => item?.title)]
                .filter(Boolean).join(' ').toLocaleLowerCase();
            return searchable.includes(query);
        });
        total = matching.length;
        tasks = matching.slice((page - 1) * limit, page * limit);
    } else {
        [tasks, total] = await Promise.all([
            prisma.task.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit, include: { goal: { select: { id: true, title: true } }, project: { select: { id: true, title: true } }, milestone: { select: { id: true, title: true } } } }),
            prisma.task.count({ where }),
        ]);
    }

    ok(res, 200, {
        message: 'Tasks fetched successfully',
        tasks: toApiEntity(tasks),
        meta: {
            page,
            limit,
            total,
            pages: Math.max(1, Math.ceil(total / limit)),
        },
    });
});

/*
 * A single task.
 *
 * The list endpoint cannot serve this: it paginates, so a task that has fallen off the
 * current page has no way to be reached by id, and the detail view is where a user lands
 * from a deep link or a search result.
 */
const getTask = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidTaskId(id)) {
        throw notFound('Task not found');
    }

    // Scoped by userId, so a valid id belonging to someone else is a 404 rather than a
    // 403 — the resource is treated as not existing, which does not confirm the id was real.
    const task = await prisma.task.findFirst({ where: { id, userId: req.user }, include: { goal: { select: { id: true, title: true } }, project: { select: { id: true, title: true } }, milestone: { select: { id: true, title: true } } } });

    if (!task) {
        throw notFound('Task not found');
    }

    ok(res, 200, { message: 'Task fetched successfully', task: toApiEntity(task) });
});

const updateTask = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidTaskId(id)) {
        throw notFound('Task not found');
    }

    const { value, errors } = validateTaskPayload(req.body, { partial: true });

    if (errors.length > 0) {
        throw badRequest(errors[0], errors);
    }

    if (Object.keys(value).length === 0) {
        throw badRequest('No valid fields provided to update');
    }

    const existingTask = await prisma.task.findFirst({ where: { id, userId: req.user } });
    if (!existingTask) throw notFound('Task not found');
    await resolveTaskLinks(value, req.body, req.user, existingTask);

    /*
     * Stamp the first transition into `completed`, which is what the server-side streak
     * counts (R-STREAK-1 / R-STREAK-2).
     *
     * Needs the previous status, which a returning-'after' update cannot supply, so the
     * row is read first. It is only written when the task was not already completed:
     * re-saving a completed task must not move the day it was finished, or the streak
     * would rewrite its own history every time someone saved a form.
     *
     * Prisma receives nullable fields as null so an explicit clear is persisted.
     */
    let justCompleted = false;

    if (value.status === 'completed') {
        const current = existingTask;

        if (!current) {
            throw notFound('Task not found');
        }

        justCompleted = current.status !== 'completed';

        if (justCompleted && !current.completedAt) {
            value.completedAt = new Date();
        }
    }

    // Prisma updateMany returns a count, so fetch the updated row after confirming the
    // user's update matched. Input validation above rejects out-of-enum statuses.
    const update = await prisma.task.updateMany({ where: { id, userId: req.user }, data: prismaUpdateData(value) });

    if (!update.count) {
        throw notFound('Task not found');
    }
    const task = await prisma.task.findUnique({ where: { id }, include: { goal: { select: { id: true, title: true } }, project: { select: { id: true, title: true } }, milestone: { select: { id: true, title: true } } } });

    /*
     * A recurring task, just completed, produces its next occurrence (R-RECUR-1).
     *
     * Deliberately after the update has already succeeded. Scheduling the next task is a
     * convenience; finishing this one is what the user asked for, and a failure to create
     * the successor must not roll back a completion that already happened.
     */
    const nextTask = justCompleted ? await materialiseNextOccurrence(task) : null;

    ok(res, 200, {
        message: 'Task updated successfully',
        task: toApiEntity(task),
        ...(nextTask ? { nextTask: toApiEntity(nextTask) } : {}),
    });
});

const deleteTask = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidTaskId(id)) {
        throw notFound('Task not found');
    }

    const task = await prisma.task.findFirst({ where: { id, userId: req.user } });
    if (!task) {
        throw notFound('Task not found');
    }
    await prisma.task.delete({ where: { id } });

    ok(res, 200, { message: 'Task deleted successfully', task: toApiEntity(task) });
});

/*
 * Dashboard aggregates.
 *
 * Scoping to a project or goal keeps the same "one number, derived from source records"
 * contract as the unfiltered view, so a project page's counts cannot disagree with the
 * dashboard's.
 */
const getTaskStats = asyncHandler(async (req, res) => {
    // Only the hierarchy clauses are passed through; `userId` is applied by the service
    // itself, so it cannot be overridden from the query string.
    const filter = {};

    if (req.query.projectId) filter.projectId = String(req.query.projectId);
    if (req.query.goalId) filter.goalId = String(req.query.goalId);

    const from = parseCalendarDate(req.query.from);
    const to = parseCalendarDate(req.query.to);

    const stats = await getStats(req.user, {
        ...(from && { from }),
        ...(to && { to }),
        ...(Object.keys(filter).length > 0 && { filter }),
    });

    ok(res, 200, { message: 'Stats fetched successfully', stats });
});

/*
 * The streak, now computed from the database rather than localStorage.
 *
 * The stored counter violated R-STREAK-7 outright: it was not scoped to a user, so two
 * people sharing a browser inherited each other's streak and it survived logout. It also
 * could not be recomputed, which is what invariant I-10 requires of every statistic.
 */
const getTaskStreak = asyncHandler(async (req, res) => {
    const [streak, longestStreak] = await Promise.all([
        getStreak(req.user),
        getLongestStreak(req.user),
    ]);

    ok(res, 200, { message: 'Streak fetched successfully', streak, longestStreak });
});

module.exports = {
    createTask,
    getTask,
    getTasks,
    updateTask,
    deleteTask,
    getTaskStats,
    getTaskStreak,
};
