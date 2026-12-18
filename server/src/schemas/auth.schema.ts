import { z } from 'zod';

/** E.164 — the app normalises to this before sending. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Phone must be in E.164 format, e.g. +919876543210');

export const requestOtpSchema = z.object({
  phone: phoneSchema,
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Code must be 6 digits'),
});

export const emailSchema = z.string().trim().toLowerCase().email().max(255);

/**
 * Eight characters, matching the console. Long enough to be worth hashing at
 * cost 12; no composition rules, which push people toward `Password1!`.
 */
export const passwordSchema = z.string().min(8).max(200);

export const emailCredentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
