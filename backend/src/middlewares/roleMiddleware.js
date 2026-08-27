// ========================================
// FILE: src/middlewares/roleMiddleware.js
// ========================================

const roleMiddleware = allowedRoles => {
  return (req, res, next) => {
    // Ensure user exists from authMiddleware
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
      });
    }

    // Check role permission
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied',
      });
    }

    next();
  };
};

module.exports = roleMiddleware;
