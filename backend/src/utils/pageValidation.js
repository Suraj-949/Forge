const { isValidEntityId } = require('./entityValidation');

const MAX_PAGE_CONTENT_BYTES = 80 * 1024;
const MAX_CONTENT_DEPTH = 50;
const MAX_CONTENT_NODES = 10000;
const PAGE_TYPES = ['page', 'journal', 'template'];
const EMPTY_PAGE_CONTENT = { type: 'doc', content: [{ type: 'paragraph' }] };
const NODE_TYPES = new Set([
    'doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem',
    'blockquote', 'codeBlock', 'horizontalRule', 'hardBreak', 'taskList', 'taskItem',
]);
const MARK_TYPES = new Set(['bold', 'italic', 'strike', 'code', 'underline', 'link']);

const validateContent = (content) => {
    if (content === null) return { value: EMPTY_PAGE_CONTENT };
    if (!content || typeof content !== 'object' || Array.isArray(content) || content.type !== 'doc' || !Array.isArray(content.content)) {
        return { error: 'Content must be a Tiptap document' };
    }

    let serialized;
    try {
        serialized = JSON.stringify(content);
    } catch {
        return { error: 'Content is not valid JSON' };
    }

    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAGE_CONTENT_BYTES) {
        return { error: `Content must be at most ${MAX_PAGE_CONTENT_BYTES / 1024} KB` };
    }

    let nodeCount = 0;
    const visit = (value, depth) => {
        if (depth > MAX_CONTENT_DEPTH) return false;
        if (Array.isArray(value)) return value.every((item) => visit(item, depth + 1));
        if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return true;
        if (typeof value !== 'object') return false;

        nodeCount += 1;
        if (nodeCount > MAX_CONTENT_NODES) return false;

        return Object.entries(value).every(([key, child]) =>
            !['__proto__', 'prototype', 'constructor'].includes(key) && visit(child, depth + 1)
        );
    };

    if (!visit(content, 0)) return { error: 'Content contains an unsupported or overly complex structure' };

    const visitNode = (node) => {
        if (!node || typeof node !== 'object' || Array.isArray(node) || !NODE_TYPES.has(node.type)) return false;
        if (node.type === 'text' && (typeof node.text !== 'string' || node.content !== undefined)) return false;
        if (node.type !== 'text' && node.text !== undefined) return false;
        if (node.content !== undefined && (!Array.isArray(node.content) || !node.content.every(visitNode))) return false;
        if (node.marks !== undefined) {
            if (!Array.isArray(node.marks)) return false;
            for (const mark of node.marks) {
                if (!mark || typeof mark !== 'object' || !MARK_TYPES.has(mark.type)) return false;
                if (mark.type === 'link') {
                    const href = mark.attrs?.href;
                    if (typeof href !== 'string') return false;
                    try {
                        const url = new URL(href, 'https://forge.invalid');
                        if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return false;
                    } catch {
                        return false;
                    }
                }
            }
        }
        return true;
    };

    if (!visitNode(content)) return { error: 'Content contains an unsupported editor node or mark' };
    return { value: content };
};

const validatePagePayload = (body, { partial = false, pageType } = {}) => {
    const errors = [];
    const value = {};

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { value, errors: ['Request body must be an object'] };
    }

    if (!partial || body.title !== undefined) {
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        if (!title) errors.push('Title is required');
        else if (title.length > 200) errors.push('Title must be at most 200 characters');
        else value.title = title;
    }

    if (body.content !== undefined) {
        const result = validateContent(body.content);
        if (result.error) errors.push(result.error);
        else value.content = result.value;
    }

    if (body.icon !== undefined) {
        if (body.icon !== null && (typeof body.icon !== 'string' || body.icon.length > 32)) {
            errors.push('Icon must be a string of at most 32 characters');
        } else {
            value.icon = body.icon || null;
        }
    }

    if (body.coverUrl !== undefined) {
        if (body.coverUrl === null || body.coverUrl === '') {
            value.coverUrl = null;
        } else if (typeof body.coverUrl !== 'string') {
            errors.push('Cover URL must be a valid HTTP or HTTPS URL');
        } else {
            try {
                const url = new URL(body.coverUrl);
                if (!['http:', 'https:'].includes(url.protocol) || body.coverUrl.length > 2048) {
                    errors.push('Cover URL must be a valid HTTP or HTTPS URL');
                } else {
                    value.coverUrl = url.toString();
                }
            } catch {
                errors.push('Cover URL must be a valid HTTP or HTTPS URL');
            }
        }
    }

    for (const field of ['isFavorite', 'isArchived']) {
        if (body[field] !== undefined) {
            if (typeof body[field] !== 'boolean') errors.push(`${field} must be a boolean`);
            else value[field] = body[field];
        }
    }

    if (body.parentId !== undefined) {
        if (body.parentId === null || body.parentId === '') value.parentId = null;
        else if (!isValidEntityId(body.parentId)) errors.push('Parent page id must be valid');
        else value.parentId = body.parentId;
    }

    if (body.pageType !== undefined) {
        if (!PAGE_TYPES.includes(body.pageType)) errors.push(`Page type must be one of: ${PAGE_TYPES.join(', ')}`);
        else errors.push('Page type cannot be changed directly');
    } else if (pageType) {
        value.pageType = pageType;
    }

    return { value, errors };
};

const isValidJournalDate = (date) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(`${date}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

module.exports = { validatePagePayload, isValidJournalDate, EMPTY_PAGE_CONTENT };
