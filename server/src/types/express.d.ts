// Populated by requireAuth / optionalAuth. Kept as a global augmentation so
// route handlers can read req.userId without casting.
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export {};
