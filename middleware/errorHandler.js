const errorHandler = (err, req, res, next) => {
  // Invalid MongoDB ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid resource ID.'
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: Object.values(err.errors).map(item => item.message).join(' ')
    });
  }

  // Duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Duplicate value is not allowed.'
    });
  }

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Request body must contain valid JSON.'
    });
  }

  // Request payload too large
  if (err.status === 413) {
    return res.status(413).json({
      message: 'Request is too large.'
    });
  }

  console.error(err);
  res.status(500).json({
    message: 'Internal server error.'
  });
};

module.exports = errorHandler;
