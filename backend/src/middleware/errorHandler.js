const { AppError } = require('../services/catalogService');

function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      details: err.details || undefined,
    });
  }

  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }

  console.error('[FairSlot API Error]', err);
  return res.status(500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
}

module.exports = {
  asyncHandler,
  notFoundHandler,
  errorHandler,
};
