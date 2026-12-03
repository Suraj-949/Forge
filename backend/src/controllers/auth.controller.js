const { prisma } = require('../db/db');
const bcrypt = require('bcrypt');
const {
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    setRefreshCookie,
    clearRefreshCookie,
} = require('../utils/tokens');
const { logger } = require('../utils/logger');
const { ok, created, errorResponse } = require('../utils/response');

const BCRYPT_SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const profileSelect = {
    id: true,
    username: true,
    email: true,
    fullName: true,
    avatarUrl: true,
    bio: true,
    timezone: true,
    createdAt: true,
};

// Login failures return one identical message for "no such user" and "wrong password" so
// the endpoint cannot be used to enumerate which accounts exist.
const INVALID_CREDENTIALS = 'Invalid credentials';

function validateRegistrationFields({ username, email, password }) {
    if (!username || !email || !password) {
        return 'Username, email and password are required';
    }

    if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
        return 'Username, email and password must be strings';
    }

    if (!username.trim()) {
        return 'Username cannot be empty';
    }

    if (!EMAIL_PATTERN.test(email.trim())) {
        return 'Invalid email format';
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
        return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }

    return null;
}

function issueSession(res, user, statusCode, message) {
    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    setRefreshCookie(res, refreshToken);

    const body = {
        message,
        user: {
            username: user.username,
            email: user.email,
        },
        accessToken,
    };

    if (statusCode === 201) {
        return created(res, body);
    }

    return ok(res, statusCode, body);
}

async function register(req, res) {
    try {
        const { username, email, password } = req.body;

        const validationError = validateRegistrationFields({ username, email, password });
        if (validationError) {
            return errorResponse(res, {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            message: validationError,
        });
        }

        const normalisedUsername = username.trim();
        const normalisedEmail = email.trim().toLowerCase();

        const existingUser = await prisma.user.findFirst({
            where: { OR: [{ username: normalisedUsername }, { email: normalisedEmail }] },
        });

        if (existingUser) {
            const field = existingUser.email === normalisedEmail ? 'email' : 'username';

            return errorResponse(res, {
                statusCode: 400,
                code: 'DUPLICATE_KEY',
                message: `An account with this ${field} already exists`,
            });
        }

        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        const user = await prisma.user.create({
            data: {
                username: normalisedUsername,
                email: normalisedEmail,
                password: hashedPassword,
            },
        });

        return issueSession(res, user, 201, 'User registered successfully');
    } catch (err) {
        // A concurrent request can still win the race and trip the unique index.
        if (err.code === 'P2002' || err.code === 11000) {
            return errorResponse(res, {
                statusCode: 400,
                code: 'DUPLICATE_KEY',
                message: 'Username or email already exists',
            });
        }

        logger.error('Register error', { error: err.message });
        return errorResponse(res, {
            statusCode: 500,
            code: 'INTERNAL_ERROR',
            message: 'Registration failed',
        });
    }
}

async function login(req, res) {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return errorResponse(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Username or email and password are required',
            });
        }

        if (typeof username !== 'string' || typeof password !== 'string') {
            return errorResponse(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Username or email and password are required',
            });
        }

        const identifier = username.trim();

        // The password field is select:false on the schema, so the hash has to be
        // requested explicitly for the bcrypt comparison to be possible.
        const user = await prisma.user.findFirst({
            where: { OR: [{ username: identifier }, { email: identifier.toLowerCase() }] },
        });

        if (!user) {
            return errorResponse(res, {
                statusCode: 401,
                code: 'UNAUTHORIZED',
                message: INVALID_CREDENTIALS,
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return errorResponse(res, {
                statusCode: 401,
                code: 'UNAUTHORIZED',
                message: INVALID_CREDENTIALS,
            });
        }

        return issueSession(res, user, 200, 'Login successful');
    } catch (err) {
        logger.error('Login error', { error: err.message });
        return errorResponse(res, {
            statusCode: 500,
            code: 'INTERNAL_ERROR',
            message: 'Login failed',
        });
    }
}

async function refreshToken(req, res) {
    const existingToken = req.cookies?.refreshToken;

    if (!existingToken) {
        return errorResponse(res, {
            statusCode: 401,
            code: 'REFRESH_TOKEN_MISSING',
            message: 'Refresh token not found',
        });
    }

    try {
        const decoded = verifyRefreshToken(existingToken);
        const user = await prisma.user.findUnique({ where: { id: decoded.id } });

        if (!user) {
            clearRefreshCookie(res);
            return errorResponse(res, {
                statusCode: 401,
                code: 'REFRESH_TOKEN_INVALID',
                message: 'Refresh token is no longer valid',
            });
        }

        return ok(res, 200, {
            message: 'Access token refreshed successfully',
            accessToken: signAccessToken(user.id),
        });
    } catch (err) {
        clearRefreshCookie(res);
        logger.error('Refresh token error', { error: err.message });

        return errorResponse(res, {
            statusCode: 401,
            code: 'REFRESH_TOKEN_INVALID',
            message: 'Failed to refresh token',
        });
    }
}

// Clearing the cookie is the server-side half of logout. It cannot invalidate access
// tokens that were already issued, so the client must also drop its stored copy.
function logout(req, res) {
    clearRefreshCookie(res);

    ok(res, 200, { message: 'Logged out successfully' });
}

async function getProfile(req, res) {
    const user = await prisma.user.findUnique({ where: { id: req.user }, select: profileSelect });

    if (!user) {
        return errorResponse(res, {
            statusCode: 404,
            code: 'USER_NOT_FOUND',
            message: 'Account not found',
        });
    }

    return ok(res, 200, { user });
}

async function updateProfile(req, res) {
    const allowed = ['username', 'email', 'fullName', 'avatarUrl', 'bio', 'timezone'];
    const input = req.body ?? {};
    const unknown = Object.keys(input).filter((key) => !allowed.includes(key));
    if (unknown.length) {
        return errorResponse(res, {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            message: `Unsupported profile field: ${unknown[0]}`,
        });
    }

    const data = {};
    for (const key of allowed) {
        if (!(key in input)) continue;
        if (typeof input[key] !== 'string') {
            return errorResponse(res, {
                statusCode: 400,
                code: 'VALIDATION_ERROR',
                message: `${key} must be a string`,
            });
        }
        data[key] = input[key].trim();
    }

    if ('username' in data && (!data.username || data.username.length > 40)) {
        return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Username must be 1 to 40 characters' });
    }
    if ('email' in data) {
        data.email = data.email.toLowerCase();
        if (!EMAIL_PATTERN.test(data.email)) {
            return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Enter a valid email address' });
        }
    }
    if ('fullName' in data && data.fullName.length > 100) {
        return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Full name must be 100 characters or fewer' });
    }
    if ('bio' in data && data.bio.length > 500) {
        return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Bio must be 500 characters or fewer' });
    }
    if ('avatarUrl' in data && data.avatarUrl) {
        try {
            const parsed = new URL(data.avatarUrl);
            if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('invalid protocol');
        } catch {
            return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Profile picture must be a valid http or https URL' });
        }
    }
    if ('timezone' in data) {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: data.timezone });
        } catch {
            return errorResponse(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Enter a valid timezone, such as Asia/Kolkata' });
        }
    }

    try {
        const user = await prisma.user.update({ where: { id: req.user }, data, select: profileSelect });
        return ok(res, 200, { user, message: 'Profile updated successfully' });
    } catch (err) {
        if (err.code === 'P2002') {
            const field = err.meta?.target?.includes('email') ? 'email' : 'username';
            return errorResponse(res, { statusCode: 409, code: 'DUPLICATE_PROFILE_FIELD', message: `That ${field} is already in use` });
        }
        throw err;
    }
}

module.exports = { register, login, refreshToken, logout, getProfile, updateProfile };
