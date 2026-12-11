import rateLimit from 'express-rate-limit';
import type { Request, Response } from 'express';

const json429 = (_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) =>
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please wait and try again.',
    errors: [],
  });

// Strict limit for login — 10 unsuccessful attempts per 15 minutes per IP
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    const retryAfter = Number(res.getHeader('Retry-After'));
    if (!Number.isFinite(retryAfter) || retryAfter <= 0) {
      json429(_req, res);
      return;
    }
    const minutes = Math.ceil(retryAfter / 60);
    res.status(429).json({
      success: false,
      message: `Too many unsuccessful sign-in attempts. Try again in about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, or reset your password.`,
      retryAfter,
      errors: [],
    });
  },
});

// Registration — 5 per hour per IP (prevents account farming)
export const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json429,
});

// OTP / code endpoints — 10 per 15 minutes per IP
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json429,
});
