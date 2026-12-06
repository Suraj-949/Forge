const { prisma } = require('../db/db');
const { asyncHandler, badRequest, conflict, notFound } = require('../utils/http');
const { ok, created } = require('../utils/response');
const { isValidEntityId } = require('../utils/entityValidation');
const { validatePagePayload, isValidJournalDate, EMPTY_PAGE_CONTENT } = require('../utils/pageValidation');

const BUILT_IN_TEMPLATES = [
    {
        id: 'blank',
        title: 'Blank page',
        description: 'Start with an empty document.',
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    {
        id: 'meeting-notes',
        title: 'Meeting notes',
        description: 'Capture attendees, decisions, and next steps.',
        content: {
            type: 'doc',
            content: [
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Agenda' }] },
                { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Notes' }] },
                { type: 'paragraph' },
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Action items' }] },
                { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph' }] }] },
            ],
        },
    },
    {
        id: 'project-plan',
        title: 'Project plan',
        description: 'Organize goals, milestones, and risks.',
        content: {
            type: 'doc',
            content: [
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Objective' }] },
                { type: 'paragraph' },
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Milestones' }] },
                { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Risks and decisions' }] },
                { type: 'paragraph' },
            ],
        },
    },
];

const assertOwnedPage = async (id, userId, tx = prisma) => {
    const page = await tx.page.findFirst({ where: { id, userId } });
    if (!page) throw notFound('Page not found');
    return page;
};

const assertValidParent = async (parentId, userId, pageId) => {
    if (!parentId) return;
    let currentId = parentId;
    const visited = new Set();
    while (currentId) {
        if (currentId === pageId || visited.has(currentId)) throw badRequest('A page cannot be nested inside itself or one of its descendants');
        if (visited.size >= 100) throw badRequest('Page nesting cannot exceed 100 levels');
        visited.add(currentId);
        const parent = await prisma.page.findFirst({
            where: { id: currentId, userId, isArchived: false },
            select: { id: true, parentId: true },
        });
        if (!parent) throw notFound('Parent page not found');
        currentId = parent.parentId;
    }
};

const validateInput = (body, options) => {
    const result = validatePagePayload(body, options);
    if (result.errors.length) throw badRequest(result.errors[0], result.errors);
    return result.value;
};

const getPages = asyncHandler(async (req, res) => {
    const where = {
        userId: req.user,
        pageType: 'page',
        isArchived: req.query.archived === 'true',
    };
    if (req.query.parentId === 'root') where.parentId = null;
    else if (req.query.parentId) {
        if (!isValidEntityId(req.query.parentId)) throw badRequest('Invalid parent page id');
        where.parentId = req.query.parentId;
    }
    if (req.query.favorite === 'true') where.isFavorite = true;

    const pages = await prisma.page.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: {
            id: true, title: true, icon: true, coverUrl: true, isFavorite: true,
            isArchived: true, parentId: true, createdAt: true, updatedAt: true,
        },
    });
    ok(res, 200, { pages });
});

const searchPages = asyncHandler(async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2) throw badRequest('Search query must contain at least 2 characters');
    if (query.length > 200) throw badRequest('Search query must be at most 200 characters');

    const pages = await prisma.$queryRaw`
        SELECT "id", "title", "icon", "parentId", "isFavorite", "updatedAt"
        FROM "Page"
        WHERE "userId" = ${req.user}::uuid
            AND "isArchived" = false
            AND "pageType" = 'page'
            AND (
                STRPOS(LOWER("title"), LOWER(${query})) > 0
                OR STRPOS(LOWER(COALESCE("content"::text, '')), LOWER(${query})) > 0
            )
        ORDER BY "updatedAt" DESC, "id" DESC
        LIMIT 50
    `;
    ok(res, 200, { pages });
});

const createPage = asyncHandler(async (req, res) => {
    const value = validateInput(req.body, { pageType: 'page' });
    await assertValidParent(value.parentId, req.user);
    const page = await prisma.page.create({ data: { ...value, userId: req.user } });
    created(res, { page });
});

const getPage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    const page = await prisma.page.findFirst({
        where: { id, userId: req.user, pageType: { in: ['page', 'template'] } },
        include: {
            taskLinks: { include: { task: { select: { id: true, title: true, status: true, deadline: true } } } },
            projectLinks: { include: { project: { select: { id: true, title: true, status: true } } } },
            goalLinks: { include: { goal: { select: { id: true, title: true, status: true } } } },
        },
    });
    if (!page) throw notFound('Page not found');
    ok(res, 200, { page });
});

const updatePage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    const value = validateInput(req.body, { partial: true });
    if (Object.keys(value).length === 0) throw badRequest('No valid fields provided to update');
    await assertOwnedPage(id, req.user);
    if (value.parentId !== undefined) await assertValidParent(value.parentId, req.user, id);

    const page = await prisma.page.update({ where: { id }, data: value });
    ok(res, 200, { page });
});

const createJournalEntry = asyncHandler(async (req, res) => {
    const { date } = req.params;
    if (!isValidJournalDate(date)) throw badRequest('Journal date must be a valid YYYY-MM-DD date');
    const journalDate = new Date(`${date}T00:00:00.000Z`);
    const value = validateInput(req.body || {}, { partial: true, pageType: 'journal' });
    const page = await prisma.page.upsert({
        where: { userId_journalDate: { userId: req.user, journalDate } },
        create: {
            title: value.title || date,
            content: value.content || EMPTY_PAGE_CONTENT,
            pageType: 'journal',
            journalDate,
            userId: req.user,
        },
        update: {
            ...value,
            pageType: 'journal',
            journalDate,
        },
    });
    ok(res, 200, { page });
});

const getJournalEntry = asyncHandler(async (req, res) => {
    const { date } = req.params;
    if (!isValidJournalDate(date)) throw badRequest('Journal date must be a valid YYYY-MM-DD date');
    const journalDate = new Date(`${date}T00:00:00.000Z`);
    const page = await prisma.page.findUnique({
        where: { userId_journalDate: { userId: req.user, journalDate } },
    });
    ok(res, 200, { page });
});

const getTemplates = asyncHandler(async (req, res) => {
    const userTemplates = await prisma.page.findMany({
        where: { userId: req.user, pageType: 'template', isArchived: false },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: { id: true, title: true, icon: true, content: true, updatedAt: true },
    });
    ok(res, 200, { templates: [...BUILT_IN_TEMPLATES, ...userTemplates] });
});

const createTemplate = asyncHandler(async (req, res) => {
    const value = validateInput(req.body, { pageType: 'template' });
    const page = await prisma.page.create({ data: { ...value, userId: req.user } });
    created(res, { template: page });
});

const createFromTemplate = asyncHandler(async (req, res) => {
    const { templateId } = req.body || {};
    let template;
    if (typeof templateId === 'string') {
        template = BUILT_IN_TEMPLATES.find((item) => item.id === templateId);
        if (!template && isValidEntityId(templateId)) {
            template = await prisma.page.findFirst({
                where: { id: templateId, userId: req.user, pageType: 'template', isArchived: false },
            });
        }
    }
    if (!template) throw notFound('Template not found');

    const value = validateInput({
        title: req.body.title || template.title,
        content: template.content,
        parentId: req.body.parentId,
        icon: req.body.icon ?? template.icon,
    }, { pageType: 'page' });
    await assertValidParent(value.parentId, req.user);
    const page = await prisma.page.create({ data: { ...value, userId: req.user } });
    created(res, { page });
});

const archivePage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    await assertOwnedPage(id, req.user);
    const page = await prisma.page.update({ where: { id }, data: { isArchived: true } });
    ok(res, 200, { page });
});

const restorePage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    await assertOwnedPage(id, req.user);
    const page = await prisma.page.update({ where: { id }, data: { isArchived: false } });
    ok(res, 200, { page });
});

const duplicatePage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    const original = await assertOwnedPage(id, req.user);
    let parentId = original.parentId;
    if (parentId) {
        const parent = await prisma.page.findFirst({
            where: { id: parentId, userId: req.user, isArchived: false },
            select: { id: true },
        });
        if (!parent) parentId = null;
    }
    const page = await prisma.$transaction(async (tx) => {
        const duplicate = await tx.page.create({
            data: {
                title: `${original.title} (copy)`.slice(0, 200),
                content: original.content,
                icon: original.icon,
                coverUrl: original.coverUrl,
                parentId,
                userId: req.user,
            },
        });
        const [taskLinks, projectLinks, goalLinks] = await Promise.all([
            tx.pageTaskLink.findMany({ where: { pageId: id }, select: { taskId: true } }),
            tx.pageProjectLink.findMany({ where: { pageId: id }, select: { projectId: true } }),
            tx.pageGoalLink.findMany({ where: { pageId: id }, select: { goalId: true } }),
        ]);
        if (taskLinks.length) await tx.pageTaskLink.createMany({ data: taskLinks.map(({ taskId }) => ({ pageId: duplicate.id, taskId })) });
        if (projectLinks.length) await tx.pageProjectLink.createMany({ data: projectLinks.map(({ projectId }) => ({ pageId: duplicate.id, projectId })) });
        if (goalLinks.length) await tx.pageGoalLink.createMany({ data: goalLinks.map(({ goalId }) => ({ pageId: duplicate.id, goalId })) });
        return duplicate;
    });
    created(res, { page });
});

const deletePage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    await assertOwnedPage(id, req.user);
    await prisma.page.delete({ where: { id } });
    ok(res, 200, { id });
});

const getPageLinks = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidEntityId(id)) throw badRequest('Invalid page id');
    await assertOwnedPage(id, req.user);
    const [tasks, projects, goals] = await Promise.all([
        prisma.pageTaskLink.findMany({ where: { pageId: id }, include: { task: { select: { id: true, title: true, status: true, deadline: true } } } }),
        prisma.pageProjectLink.findMany({ where: { pageId: id }, include: { project: { select: { id: true, title: true, status: true } } } }),
        prisma.pageGoalLink.findMany({ where: { pageId: id }, include: { goal: { select: { id: true, title: true, status: true } } } }),
    ]);
    ok(res, 200, { tasks: tasks.map((link) => link.task), projects: projects.map((link) => link.project), goals: goals.map((link) => link.goal) });
});

const addPageLink = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { entityType, entityId } = req.body || {};
    if (!isValidEntityId(id) || !isValidEntityId(entityId)) throw badRequest('Page and linked entity ids must be valid');
    await assertOwnedPage(id, req.user);

    const delegates = {
        task: { entity: prisma.task, link: prisma.pageTaskLink, foreignKey: 'taskId' },
        project: { entity: prisma.project, link: prisma.pageProjectLink, foreignKey: 'projectId' },
        goal: { entity: prisma.goal, link: prisma.pageGoalLink, foreignKey: 'goalId' },
    };
    const config = delegates[entityType];
    if (!config) throw badRequest('Entity type must be task, project, or goal');
    const entity = await config.entity.findFirst({ where: { id: entityId, userId: req.user }, select: { id: true } });
    if (!entity) throw notFound(`${entityType} not found`);

    try {
        await config.link.create({ data: { pageId: id, [config.foreignKey]: entityId } });
    } catch (error) {
        if (error.code === 'P2002') throw conflict('This entity is already linked to the page');
        throw error;
    }
    ok(res, 201, { entityType, entityId });
});

const removePageLink = asyncHandler(async (req, res) => {
    const { id, entityType, entityId } = req.params;
    if (!isValidEntityId(id) || !isValidEntityId(entityId)) throw badRequest('Page and linked entity ids must be valid');
    await assertOwnedPage(id, req.user);
    const delegates = {
        task: { link: prisma.pageTaskLink, foreignKey: 'taskId' },
        project: { link: prisma.pageProjectLink, foreignKey: 'projectId' },
        goal: { link: prisma.pageGoalLink, foreignKey: 'goalId' },
    };
    const config = delegates[entityType];
    if (!config) throw badRequest('Entity type must be task, project, or goal');
    const result = await config.link.deleteMany({ where: { pageId: id, [config.foreignKey]: entityId } });
    if (!result.count) throw notFound('Page link not found');
    ok(res, 200, { entityType, entityId });
});

const getPagesForEntity = asyncHandler(async (req, res) => {
    const { entityType, entityId } = req.params;
    if (!isValidEntityId(entityId)) throw badRequest('Linked entity id must be valid');

    const delegates = {
        task: {
            entity: prisma.task,
            relation: 'taskLinks',
            foreignKey: 'taskId',
        },
        project: {
            entity: prisma.project,
            relation: 'projectLinks',
            foreignKey: 'projectId',
        },
        goal: {
            entity: prisma.goal,
            relation: 'goalLinks',
            foreignKey: 'goalId',
        },
    };
    const config = delegates[entityType];
    if (!config) throw badRequest('Entity type must be task, project, or goal');
    const entity = await config.entity.findFirst({ where: { id: entityId, userId: req.user }, select: { id: true } });
    if (!entity) throw notFound(`${entityType} not found`);

    const pages = await prisma.page.findMany({
        where: { userId: req.user, pageType: 'page', isArchived: false },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: {
            id: true,
            title: true,
            icon: true,
            [config.relation]: { where: { [config.foreignKey]: entityId }, select: { [config.foreignKey]: true } },
        },
    });
    ok(res, 200, {
        pages: pages.map(({ [config.relation]: links, ...page }) => ({ ...page, linked: links.length > 0 })),
    });
});

module.exports = {
    getPages,
    searchPages,
    createPage,
    getPage,
    updatePage,
    getJournalEntry,
    createJournalEntry,
    getTemplates,
    createTemplate,
    createFromTemplate,
    archivePage,
    restorePage,
    duplicatePage,
    deletePage,
    getPageLinks,
    addPageLink,
    removePageLink,
    getPagesForEntity,
};
