import 'dotenv/config';
import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import path from 'path';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import jwt from '@fastify/jwt';
import routes from './routes';
import authRoutes from './auth';
import paymentRoutes from './paymentRoutes';
import adminRoutes from './adminRoutes';

export function buildServer(opts: { rateLimitMax?: number } = {}): FastifyInstance {
  // Aktifkan hanya di belakang reverse proxy tepercaya; kalau tidak, X-Forwarded-For bisa dipalsukan.
  const trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
  const server = Fastify({
    logger: true,
    trustProxy,
  });

  const corsOrigin =
    process.env.CORS_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';
  const corsOrigins = corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);
  server.register(cors, {
    origin: corsOrigins.length === 1 && corsOrigins[0] === '*' ? true : corsOrigins,
    credentials: true,
  });

  server.register(fastifyStatic, {
    root: process.env.PUBLIC_DIR || path.join(__dirname, '../public'),
    prefix: '/', // So /renders/file.mp4 works
  });

  const rateLimitMax = opts.rateLimitMax ?? parseInt(process.env.RATE_LIMIT_MAX || '100');
  server.register(rateLimit, { max: rateLimitMax, timeWindow: '1 minute', global: false });
  server.addHook('onRequest', async (request, reply) => {
    if (request.url === '/health' || request.url === '/ready' || request.url.startsWith('/health?') || request.url.startsWith('/ready?')) return;
    // Explicit global hook: the plugin's onRoute mutation only covers
    // routes inside encapsulated plugins on Fastify 4, not root routes.
    await server.rateLimit().call(server, request, reply);
  });

  const jwtSecret = process.env.AUTH_SECRET;
  if (!jwtSecret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET wajib diset di environment saat NODE_ENV=production!');
    }
    server.log.warn('AUTH_SECRET not set — using insecure development secret!');
  }
  server.register(jwt, { secret: jwtSecret || 'dev-insecure-secret-change-in-production', sign: { expiresIn: '7d' } });

  // Upload memakai raw body application/octet-stream; teruskan stream ke handler
  // (tanpa parser ini Fastify menolak 415 sebelum route /upload dijalankan).
  server.addContentTypeParser('application/octet-stream', (_request, payload, done) => done(null, payload));

  server.register(routes, { prefix: '/api' });
  server.register(authRoutes, { prefix: '/api' });
  server.register(paymentRoutes, { prefix: '/api/payment' });
  server.register(adminRoutes, { prefix: '/api/admin' });

  server.get('/health', async (request, reply) => {
    return { status: 'ok', service: 'api' };
  });

  server.get('/ready', async (request, reply) => {
    return { status: 'ready' };
  });

  return server;
}

if (require.main === module) {
  const server = buildServer();

  const start = async () => {
    try {
      const port = parseInt(process.env.PORT || '3001');
      await server.listen({ port, host: '0.0.0.0' });
      console.log(`API listening on port ${port}`);
    } catch (err) {
      server.log.error(err);
      process.exit(1);
    }
  };

  start();
}
