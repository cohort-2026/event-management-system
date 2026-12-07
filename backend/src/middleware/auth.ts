import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ProfileApprovalStatus, VendorProfileStatus } from '@prisma/client';
import { config } from '../config/index';
import { prisma } from '../lib/prisma';
import { isUuid } from './requestValidation';
import type { UserRole } from '../types/user';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole; mustChangePassword: boolean };
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

const USER_ROLES: UserRole[] = ['ATTENDEE', 'VENDOR', 'ORGANIZER', 'ADMIN'];

// ─── requireAuth ─────────────────────────────────────────────────────────────
// Verifies the signed JWT from the httpOnly cookie and attaches req.user.
// Returns 401 when no cookie is present or the token is invalid/expired.

export const requireAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const token = req.cookies?.auth_token;

  if (!token) {
    res.status(401).json({ success: false, message: 'Not authenticated' });
    return;
  }

  let payload: JwtPayload;
  try {
    const verified = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (
      typeof verified === 'string' ||
      typeof verified.sub !== 'string' ||
      !isUuid(verified.sub) ||
      typeof verified.exp !== 'number' ||
      typeof verified.role !== 'string' ||
      !USER_ROLES.includes(verified.role as UserRole)
    ) {
      res.status(401).json({ success: false, message: 'Invalid or expired session' });
      return;
    }
    payload = verified as JwtPayload;
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired session' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, isActive: true, mustChangePassword: true },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ success: false, message: 'Invalid or expired session' });
    return;
  }

  if (user.role === 'VENDOR') {
    const profile = await prisma.vendorProfile.findUnique({
      where: { userId: user.id },
      select: { status: true },
    });
    if (profile?.status !== VendorProfileStatus.APPROVED) {
      const isAuthRecoveryRoute = req.baseUrl.endsWith('/auth') &&
        (req.path === '/me' || req.path === '/change-password');
      const isVendorProfileRoute = req.baseUrl.endsWith('/vendors') && (
        (['GET', 'POST', 'PUT', 'PATCH'].includes(req.method) && req.path === '/profile') ||
        (req.method === 'GET' && req.path === '/me') ||
        (req.method === 'GET' && req.path === '/events') ||
        (['GET', 'POST'].includes(req.method) && req.path === '/documents') ||
        (['GET', 'PUT', 'DELETE'].includes(req.method) && /^\/documents\/[^/]+$/.test(req.path)) ||
        (req.method === 'GET' && /^\/documents\/[^/]+\/download$/.test(req.path)) ||
        (req.method === 'GET' && /^\/applications\/(?:me|[^/]+)$/.test(req.path)) ||
        (req.method === 'GET' && /^\/invoices(?:\/[^/]+)?$/.test(req.path))
      );
      const isOwnNotificationsRoute = req.baseUrl.endsWith('/notifications') && (
        (req.method === 'GET' && req.path === '/') ||
        (req.method === 'PATCH' && (req.path === '/read-all' || /^\/[^/]+\/read$/.test(req.path))) ||
        (req.method === 'DELETE' && (req.path === '/' || /^\/[^/]+$/.test(req.path)))
      );
      if (!isAuthRecoveryRoute && !isVendorProfileRoute && !isOwnNotificationsRoute) {
        res.status(403).json({ success: false, message: 'Vendor profile approval is required before using this feature' });
        return;
      }
    }
  }

  req.user = {
    id: user.id,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };

  if (user.mustChangePassword && !(req.path === '/me' || req.path === '/change-password')) {
    res.status(403).json({ success: false, message: 'Change your temporary password before continuing' });
    return;
  }
  next();
};

// ─── requireRole ─────────────────────────────────────────────────────────────
// Must be used after requireAuth.
// Returns 403 when the authenticated user's role is not in the allowed list.

export const requireRole = (...roles: UserRole[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    next();
  };

export const requireApprovedOrganizerProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        firstname: true,
        lastname: true,
        organizationName: true,
        organizationEmail: true,
        organizationRegistrationNumber: true,
        phone: true,
        profileApprovalStatus: true,
      },
    });

    if (
      !profile ||
      !profile.firstname.trim() ||
      !profile.lastname.trim() ||
      !profile.organizationName?.trim() ||
      !profile.organizationEmail?.trim() ||
      !profile.organizationRegistrationNumber?.trim() ||
      !profile.phone?.trim() ||
      profile.profileApprovalStatus !== ProfileApprovalStatus.APPROVED
    ) {
      res.status(403).json({
        success: false,
        message: 'Please complete the profile and try again. Your profile must be approved by an admin before creating events.',
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
};

// ─── requireOwnership ────────────────────────────────────────────────────────
// Checks that req.user.id matches the owner id resolved by the provided getter.
// Privileged roles (ADMIN) bypass the ownership check.
// Returns 403 when the authenticated user does not own the resource.

export const requireOwnership = (
  getOwnerId: (req: Request) => Promise<string | null>
) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const privileged: UserRole[] = ['ADMIN'];
      if (req.user && privileged.includes(req.user.role)) {
        next();
        return;
      }

      const ownerId = await getOwnerId(req);

      if (!ownerId || !req.user || req.user.id !== ownerId) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
