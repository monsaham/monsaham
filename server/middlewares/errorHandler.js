const { sanitizeErrorMessage } = require('../helpers/sanitizeError');

function errorHandler(error, req, res, next) {
  console.error({
    name: error && error.name,
    message: sanitizeErrorMessage(error && error.message),
  });

  if (error.type === 'entity.parse.failed' || error instanceof SyntaxError) {
    return res.status(400).json({ message: 'Invalid update' });
  }
  if (error.name === 'SequelizeValidationError') {
    const validationMessage = error.errors && error.errors[0] && error.errors[0].message;
    return res.status(400).json({ message: validationMessage || 'Validasi gagal' });
  }
  if (error.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({ message: 'Data sudah terdaftar' });
  }
  if (error.name === 'BadRequest') {
    return res.status(400).json({ message: error.message });
  }
  if (error.name === 'Unauthorized') {
    return res.status(401).json({ message: error.message });
  }
  if (error.name === 'Forbidden') {
    return res.status(403).json({ message: error.message, requiredTier: error.requiredTier });
  }
  if (error.name === 'NotFound') {
    return res.status(404).json({ message: error.message });
  }
  if (error.name === 'TooManyRequests') {
    return res.status(429).json({ message: error.message });
  }
  if (error.name === 'MarketUnavailable') {
    return res.status(503).json({ message: 'Data harga sedang tidak tersedia, coba lagi sebentar' });
  }

  res.status(500).json({ message: 'Internal server error' });
}

module.exports = errorHandler;
