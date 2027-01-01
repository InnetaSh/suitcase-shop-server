import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { logger } from '../lib/logger.js';

type RequestWithCorrelation = IncomingMessage & {
  correlationId?: string;
};

function isHealthCheck(url: string | undefined): boolean {
  return url === '/api/health' || url?.startsWith('/api/health?') === true;
}

export const requestLoggingMiddleware = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = (req as RequestWithCorrelation).correlationId ?? randomUUID();
    (req as RequestWithCorrelation).correlationId = id;
    if (!res.headersSent) {
      res.setHeader('x-correlation-id', id);
    }
    return id;
  },
  customProps: (req) => ({
    correlationId: (req as RequestWithCorrelation).correlationId,
  }),
  customLogLevel: (req, res, err) => {
    if (err || res.statusCode >= 500) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    if (isHealthCheck(req.url)) {
      return 'debug';
    }
    return 'info';
  },
  customSuccessMessage: (req, res) => {
    return `${req.method ?? 'GET'} ${req.url ?? '/'} -> ${res.statusCode}`;
  },
  customErrorMessage: (req, res, err) => {
    return `${req.method ?? 'GET'} ${req.url ?? '/'} -> ${res.statusCode}: ${err.message}`;
  },
  serializers: {
    req(req) {
      return {
        method: req.method,
        url: req.url,
        remoteAddress: req.socket?.remoteAddress,
      };
    },
    res(res: ServerResponse) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});
