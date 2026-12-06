const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookies = require('cookie-parser');

const authRoutes = require('./routes/auth.routes');
const taskRoutes = require('./routes/task.routes');
const goalRoutes = require('./routes/goal.routes');
const milestoneRoutes = require('./routes/milestone.routes');
const projectRoutes = require('./routes/project.routes');
const habitRoutes = require('./routes/habit.routes');
const { apiLimiter } = require('./middleware/rateLimit.middleware');
const { csrfGuard } = require('./middleware/csrf.middleware');
const { requestIdMiddleware } = require('./middleware/requestId.middleware');
const { ApiError } = require('./utils/http');
const { logger } = require('./utils/logger');
const { ok, errorResponse } = require('./utils/response');

const app = express();

/*
 * Origin allow-list. The hand-written header block this replaced always answered with a
 * single hardcoded localhost origin, so any other client — including a page on another
 * port — was silently refused, while `Access-Control-Allow-Credentials: true` was sent
 * unconditionally.
 */
const ALLOWED_ORIGINS = (
    process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173'
)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    helmet({
        // The API is consumed cross-origin by a Vite dev server, so the default
        // same-origin policy would block every response.
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
);

app.use(
    cors({
        origin(origin, callback) {
            // No Origin header: same-origin, curl, or a server-to-server call.
            if (!origin) return callback(null, true);

            if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);

            return callback(new ApiError(403, `Origin ${origin} is not allowed`));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    })
);

app.use(cookies());
// 1mb default was inherited from the template; a task body is far smaller, and an
// unbounded parser is a cheap DoS vector.
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// First so every subsequent log line and error response carries the id.
app.use(requestIdMiddleware);

/*
 * TEMPORARY: per-request access log for tracking down the startup 429s.
 *
 * Registered before apiLimiter on purpose, so requests the limiter goes on to
 * reject are logged too. Only path, IP, method and time are recorded — never
 * bodies, cookies or auth headers. Delete once the burst is understood.
 */
app.use((req, res, next) => {
    const path = req.originalUrl.split('?')[0];

    if (path === '/api' || path.startsWith('/api/')) {
        console.log({
            path: req.originalUrl,
            ip: req.ip,
            method: req.method,
            time: new Date().toISOString(),
        });
    }

    next();
});

app.use('/api', apiLimiter);

app.get('/api/health', (req, res) => {
    ok(res, 200, { status: 'ok', uptime: process.uptime() });
});

// Applied before the routers so every cookie-bearing state-changing request is checked.
app.use('/api', csrfGuard);

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/milestones', milestoneRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/habits', habitRoutes);

// Any request that reached this point matched no route.
app.use((req, res, next) => {
    next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

/*
 * Central error handler. Anything thrown by a controller — including rejected promises
 * forwarded by asyncHandler — lands here, so controllers no longer need their own
 * try/catch and can no longer return 400 for a genuine server fault.
 */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    // Duplicate key from a race that slipped past the pre-check. Kept at 400 to match the
    // register handler, which answers the same condition the same way.
    if (err.code === 11000 || err.code === 'P2002') {
        return errorResponse(res, {
            statusCode: 400,
            code: 'DUPLICATE_KEY',
            message: 'A record with these values already exists',
        });
    }

    // Schema validation surfaced by runValidators.
    if (err.name === 'ValidationError') {
        return errorResponse(res, {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            message: err.message,
        });
    }

    // Malformed UUID in a path param.
    if (err.name === 'CastError') {
        return errorResponse(res, {
            statusCode: 400,
            code: 'INVALID_ID',
            message: `Invalid value for ${err.path}`,
        });
    }

    const statusCode = err.statusCode || 500;
    const isServerError = statusCode >= 500;

    if (isServerError) {
        // Stack traces stay server-side; the response carries a generic message only.
        logger.error('Unhandled error', {
            requestId: req.requestId,
            method: req.method,
            path: req.originalUrl,
            statusCode,
            // The error is logged in full — it is the one place the stack is safe to keep.
            error: err.stack || err.message,
        });
    }

    /*
     * Every error leaves through errorResponse, so the body is always
     * `{ ok, message, code, details? }`. Only an ApiError carries a trustworthy string
     * code; a raw Postgres or driver error has a numeric `code`, which would collide with
     * the API's own and is therefore ignored.
     */
    return errorResponse(res, {
        statusCode,
        // A 500's message can name internal state, so it is replaced wholesale.
        message: isServerError ? 'Internal server error' : err.message,
        code: typeof err.code === 'string' ? err.code : (isServerError ? 'INTERNAL_ERROR' : 'BAD_REQUEST'),
        details: err.details,
    });
});

module.exports = app;
