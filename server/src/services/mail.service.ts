import { env } from '../env';
import { logger } from '../lib/logger';

export interface MailProvider {
  sendPasswordReset(email: string, link: string): Promise<void>;
}

/**
 * Development provider — prints the reset link so a password can be reset
 * without a mail gateway, exactly as `smsProvider` does for OTPs.
 */
const consoleProvider: MailProvider = {
  async sendPasswordReset(email, link) {
    logger.info({ email }, `Password reset link for ${email}: ${link}`);
  },
};

/**
 * SMTP is deliberately not implemented yet: nothing in `.env` configures a mail
 * server, and a provider that silently no-ops would make "we sent you a link"
 * a lie. Add the branch here when a gateway is chosen.
 */
const smtpProvider: MailProvider = {
  async sendPasswordReset() {
    throw new Error('MAIL_PROVIDER=smtp is not wired up yet — see mail.service.ts');
  },
};

export const mailProvider: MailProvider =
  env.MAIL_PROVIDER === 'smtp' ? smtpProvider : consoleProvider;
