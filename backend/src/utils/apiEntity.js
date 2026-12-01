const { Prisma } = require('@prisma/client');

// Keep the established API's `_id` field while Prisma uses `id` in PostgreSQL.
const toApiEntity = (value) => {
    if (Array.isArray(value)) return value.map(toApiEntity);
    if (!value || typeof value !== 'object' || value instanceof Date) return value;

    const result = {};
    for (const [key, item] of Object.entries(value)) {
        if (key === 'password') continue;
        result[key === 'id' ? '_id' : key] = toApiEntity(item);
    }
    return result;
};

const prismaUpdateData = (value) => Object.fromEntries(Object.entries(value).map(([key, field]) => [
    key,
    field !== undefined ? field : ['recurrence', 'subtasks'].includes(key) ? Prisma.DbNull : null,
]));

module.exports = { toApiEntity, prismaUpdateData };

