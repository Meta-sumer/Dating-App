import { env } from '../env';
import { logger } from '../lib/logger';

export interface SmsProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

/** Development provider — prints the OTP so you can log in without a gateway. */
const consoleProvider: SmsProvider = {
  async sendOtp(phone, code) {
    logger.info({ phone }, `OTP for ${phone} is ${code}`);
  },
};

/** MSG91 — common Indian transactional SMS gateway. */
const msg91Provider: SmsProvider = {
  async sendOtp(phone, code) {
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: env.MSG91_AUTH_KEY ?? '',
      },
      body: JSON.stringify({
        template_id: env.MSG91_TEMPLATE_ID,
        sender: env.MSG91_SENDER_ID,
        // MSG91 wants the number without the leading '+'
        recipients: [{ mobiles: phone.replace(/^\+/, ''), OTP: code }],
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.error({ status: res.status, body: text }, 'MSG91 send failed');
      throw new Error('Failed to send OTP');
    }
  },
};

export const smsProvider: SmsProvider =
  env.SMS_PROVIDER === 'msg91' ? msg91Provider : consoleProvider;
