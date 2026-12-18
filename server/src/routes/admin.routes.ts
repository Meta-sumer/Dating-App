import { Router } from 'express';
import { z } from 'zod';

import { currentAdminId, requireAdmin, requireFullAdmin } from '../middleware/admin-auth';
import { adminLoginLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import * as adminService from '../services/admin.service';

export const adminRouter = Router();

const idParam = z.object({ id: z.string().uuid() });

const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(200),
});

/** The only unauthenticated admin route. */
adminRouter.post('/auth/login', adminLoginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  res.json(await adminService.login(email, password));
});

// Everything below needs a console session.
adminRouter.use(requireAdmin);

adminRouter.get('/me', (req, res) => {
  res.json({ adminId: currentAdminId(req), role: req.adminRole });
});

adminRouter.get('/stats', async (_req, res) => {
  res.json(await adminService.stats());
});

// --- Reports ---------------------------------------------------------------

const reportQuery = z.object({
  status: z.enum(['PENDING', 'REVIEWING', 'ACTIONED', 'DISMISSED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().uuid().optional(),
});

adminRouter.get('/reports', validate({ query: reportQuery }), async (req, res) => {
  const { status, limit, cursor } = req.query as unknown as z.infer<typeof reportQuery>;
  res.json(await adminService.listReports(status, limit, cursor));
});

adminRouter.get('/reports/:id', validate({ params: idParam }), async (req, res) => {
  const { id } = req.params as { id: string };
  res.json({ report: await adminService.getReport(id) });
});

adminRouter.post('/reports/:id/claim', validate({ params: idParam }), async (req, res) => {
  const { id } = req.params as { id: string };
  res.json({ report: await adminService.claimReport(currentAdminId(req), id) });
});

const resolveSchema = z.object({
  outcome: z.enum(['DISMISSED', 'WARN', 'HIDE_PHOTO', 'SUSPEND', 'BAN']),
  note: z.string().trim().max(500).optional(),
});

adminRouter.post(
  '/reports/:id/resolve',
  validate({ params: idParam, body: resolveSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const body = req.body as adminService.ResolveInput;
    res.json({ report: await adminService.resolveReport(currentAdminId(req), id, body) });
  },
);

// --- Users -----------------------------------------------------------------

const userQuery = z.object({
  q: z.string().trim().max(80).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

adminRouter.get('/users', validate({ query: userQuery }), async (req, res) => {
  const { q, limit } = req.query as unknown as z.infer<typeof userQuery>;
  res.json({ users: await adminService.searchUsers(q, limit) });
});

adminRouter.get('/users/:id', validate({ params: idParam }), async (req, res) => {
  const { id } = req.params as { id: string };
  res.json({ user: await adminService.getUser(id) });
});

const userActionSchema = z.object({
  action: z.enum(['SUSPEND', 'UNSUSPEND', 'BAN', 'RESTORE', 'SIGN_OUT']),
  reason: z.string().trim().max(500).optional(),
});

const verificationQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const verificationDecisionSchema = z.object({
  approve: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

const actionQuery = z.object({
  subjectType: z.enum(['user', 'report', 'admin']).optional(),
  subjectId: z.string().uuid().optional(),
  adminId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/**
 * The console's audit trail. Readable by any operator on purpose — "who did
 * this" is exactly the question a moderator needs answered before they act on
 * an account someone else has already touched.
 */
adminRouter.get('/actions', validate({ query: actionQuery }), async (req, res) => {
  const { subjectType, subjectId, adminId, limit } = req.query as unknown as z.infer<
    typeof actionQuery
  >;
  res.json({ actions: await adminService.listActions({ subjectType, subjectId, adminId }, limit) });
});

// --- Console operators (ADMIN only) ---------------------------------------

const newAdminSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(12).max(200),
  name: z.string().trim().min(1).max(80),
  role: z.enum(['ADMIN', 'MODERATOR']),
});

adminRouter.get('/admins', requireFullAdmin, async (_req, res) => {
  res.json({ admins: await adminService.listAdmins() });
});

adminRouter.post(
  '/admins',
  requireFullAdmin,
  validate({ body: newAdminSchema }),
  async (req, res) => {
    const body = req.body as z.infer<typeof newAdminSchema>;
    res.status(201).json({ admin: await adminService.createAdmin(currentAdminId(req), body) });
  },
);

adminRouter.post(
  '/admins/:id/active',
  requireFullAdmin,
  validate({ params: idParam, body: z.object({ isActive: z.boolean() }) }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const { isActive } = req.body as { isActive: boolean };
    res.json({ admin: await adminService.setAdminActive(currentAdminId(req), id, isActive) });
  },
);

adminRouter.get('/verifications', validate({ query: verificationQuery }), async (req, res) => {
  const { limit } = req.query as unknown as { limit: number };
  res.json({ verifications: await adminService.listVerifications(limit) });
});

adminRouter.post(
  '/verifications/:id',
  validate({ params: idParam, body: verificationDecisionSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const { approve, reason } = req.body as { approve: boolean; reason?: string };
    res.json({
      verification: await adminService.reviewVerification(currentAdminId(req), id, approve, reason),
    });
  },
);

adminRouter.post(
  '/users/:id/action',
  validate({ params: idParam, body: userActionSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const { action, reason } = req.body as { action: adminService.UserAction; reason?: string };
    res.json({ user: await adminService.actOnUser(currentAdminId(req), id, action, reason) });
  },
);
