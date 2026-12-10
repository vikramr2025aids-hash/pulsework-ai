export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFoundHandler(req, res, next) {
  next(new ApiError(404, "NOT_FOUND", "The requested resource was not found."));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = error.status
    ?? (error.type === "entity.parse.failed" ? 400 : undefined)
    ?? (error.name === "ValidationError" || error.name === "CastError" ? 400 : undefined)
    ?? (error.code === 11000 ? 409 : undefined)
    ?? 500;
  const code = error.code === 11000
    ? "DUPLICATE_RESOURCE"
    : error.code ?? (status === 500 ? "INTERNAL_SERVER_ERROR" : "BAD_REQUEST");
  const message = status === 500
    ? "An unexpected error occurred."
    : error.code === 11000
      ? "A resource with that unique value already exists."
      : error.message;

  if (status === 500) console.error(error);
  res.status(status).json({
    error: {
      code,
      message,
      ...(error.details ? { details: error.details } : {}),
    },
  });
}
