// Express 4 does not catch rejected promises from async handlers.
// Wrapping controllers forwards errors to the global error middleware instead of hanging the request.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
