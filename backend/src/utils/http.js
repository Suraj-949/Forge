// Shared error plumbing.
//
// Every controller is async, so a rejected promise never reaches Express' default error
// handler unless it is forwarded with next(). `asyncHandler` closes that gap once,
// instead of wrapping every controller individually.

/*
 * Stable, machine-readable codes. A client branching on the human message breaks the
 * moment anyone rewords it or adds a translation, so the code is the contract and the
 * message is presentation.
 */
const STATUS_CODES = {
    400: 'BAD_REQUEST',
    401: 'UNAUTHORIZED',
    403: 'FORBIDDEN',
    404: 'NOT_FOUND',
    409: 'CONFLICT',
    422: 'UNPROCESSABLE',
    429: 'RATE_LIMITED',
};

class ApiError extends Error {
    constructor(statusCode, message, details, code) {
        super(message);

        this.name = 'ApiError';
        this.statusCode = statusCode;
        this.details = details;
        // Explicit code wins; otherwise derive one so an error created with only a status
        // still reaches the client with a usable discriminator.
        this.code = code ?? STATUS_CODES[statusCode] ?? 'INTERNAL_ERROR';

        Error.captureStackTrace?.(this, ApiError);
    }
}

const badRequest = (message, details, code) => new ApiError(400, message, details, code);
const unauthorized = (message = 'Authentication required') => new ApiError(401, message);
const forbidden = (message = 'Not allowed') => new ApiError(403, message);
const notFound = (message = 'Resource not found') => new ApiError(404, message);
const conflict = (message, details, code) => new ApiError(409, message, details, code);

// Forwards rejections from async route handlers to Express' error pipeline.
const asyncHandler = (handler) => (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);

module.exports = {
    ApiError,
    STATUS_CODES,
    asyncHandler,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    conflict,
};
