import pino from 'pino';
import { env } from '../env';

export const logger = pino({
  level: env.isDev ? 'debug' : 'info',
  ...(env.isDev
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
        },
      }
    : {}),
  redact: {
    paths: ['req.headers.authorization', 'req.body.code', 'req.body.refreshToken', '*.tokenHash', '*.codeHash'],
    remove: true,
  },
});
