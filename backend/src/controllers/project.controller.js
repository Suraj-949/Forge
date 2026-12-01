const { prisma } = require('../db/db');
const { toApiEntity, prismaUpdateData } = require('../utils/apiEntity');
const { asyncHandler, badRequest } = require('../utils/http');
const { ok, created } = require('../utils/response');
const { validateProjectPayload, isValidEntityId } = require('../utils/entityValidation');
const { assertOwnedProject, assertOwnedGoal } = require('../services/ownership.service');

/*
 * Projects, plus the open-task count that makes a project list useful.
 *
 * The count is derived from the tasks rather than stored on the project (guiding
 * principle 2): a `taskCount` field would need incrementing on create and decrementing on
 * delete, and any missed update would leave it permanently wrong with nothing to
 * disagree with.
 */

/*
 * Open tasks per project, in one grouped count rather than one query per row. A project
 * page listing twenty projects would otherwise fire twenty extra round trips.
 */
const openTaskCounts = async (projectIds) => {
    const result = new Map(projectIds.map((id) => [String(id), 0]));

    if (projectIds.length === 0) return result;

    const rows = await prisma.task.groupBy({
        by: ['projectId'],
        where: { projectId: { in: projectIds }, status: { not: 'completed' } },
        _count: { _all: true },
    });
    for (const row of rows) result.set(String(row.projectId), row._count._all);

    return result;
};






const createProject = asyncHandler(async (req, res) => {
    const { value, errors } = validateProjectPayload(req.body);

    if (errors.length > 0) throw badRequest(errors[0], errors);

    // A goal link is checked for existence *and* ownership before it is stored, so a
    // project cannot be filed under someone else's goal.
    if (value.goalId) await assertOwnedGoal(value.goalId, req.user);

    const project = await prisma.project.create({ data: { ...value, userId: req.user } });

    created(res, { message: 'Project created successfully', project: toApiEntity({ ...project, openTaskCount: 0 }) });
});






const getProjects = asyncHandler(async (req, res) => {
    const where = { userId: req.user };

    if (req.query.goalId) {
        if (!isValidEntityId(req.query.goalId)) throw badRequest('Invalid goal id');
        where.goalId = req.query.goalId;
    }

    /*
     * Archived projects are excluded by default. PostgreSQL stores the optional timestamp
     * as NULL for projects that have not been archived.
     */
    const archived = req.query.archived === 'true';

    if (archived) where.archivedAt = { not: null };
    else where.archivedAt = null;

    const projects = await prisma.project.findMany({ where, orderBy: { id: 'desc' } });

    const counts = await openTaskCounts(projects.map((project) => project.id));

    ok(res, 200, {
        message: 'Projects fetched successfully',
        projects: toApiEntity(projects.map((project) => ({
            ...project,
            openTaskCount: counts.get(String(project.id)) ?? 0,
        }))),
    });
});








const updateProject = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid project id');

    const { value, errors } = validateProjectPayload(req.body, { partial: true });

    if (errors.length > 0) throw badRequest(errors[0], errors);
    if (Object.keys(value).length === 0) throw badRequest('No valid fields provided to update');

    await assertOwnedProject(id, req.user);

    // Checked after the ownership check above, so a caller cannot use the goal link to
    // probe for the existence of a goal they do not own.
    if (value.goalId) await assertOwnedGoal(value.goalId, req.user);

    if (value.goalId) {
        const linkedTasks = await prisma.task.findMany({
            where: { projectId: id },
            select: { id: true, goalId: true, milestone: { select: { goalId: true } } },
        });
        const conflict = linkedTasks.some((task) =>
            (task.goalId && task.goalId !== value.goalId) ||
            (task.milestone && task.milestone.goalId !== value.goalId)
        );
        if (conflict) throw badRequest('Project goal cannot change while linked tasks belong to another goal');
    }

    const project = await prisma.$transaction(async (tx) => {
        const update = await tx.project.updateMany({ where: { id, userId: req.user }, data: prismaUpdateData(value) });
        if (!update.count) throw badRequest('Project not found');
        if (value.goalId) await tx.task.updateMany({ where: { projectId: id, goalId: null }, data: { goalId: value.goalId } });
        return tx.project.findUnique({ where: { id } });
    });

    ok(res, 200, { message: 'Project updated successfully', project: toApiEntity(project) });
});







/*
 * Archive rather than delete, so the history of the tasks that belonged to it survives.
 * `archivedAt` is stamped rather than set true, which is what lets the UI later answer
 * "what did this look like in March".
 */
const archiveProject = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid project id');

    await assertOwnedProject(id, req.user);

    const project = await prisma.project.update({ where: { id }, data: { archivedAt: new Date() } });

    ok(res, 200, { message: 'Project archived successfully', project: toApiEntity(project) });
});







const unarchiveProject = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidEntityId(id)) throw badRequest('Invalid project id');

    await assertOwnedProject(id, req.user);

    const project = await prisma.project.update({ where: { id }, data: { archivedAt: null } });

    ok(res, 200, { message: 'Project restored successfully', project: toApiEntity(project) });
});





/*
 * A project is archived, not hard-deleted, but the route exists so the UI has one
 * consistent verb for "put this away". Hard deletion is deliberately absent: a project's
 * tasks are real work, and dropping the parent would orphan them silently.
 */
const deleteProject = archiveProject;

module.exports = {
    createProject,
    getProjects,
    updateProject,
    archiveProject,
    unarchiveProject,
    deleteProject,
};
