import Fastify from 'fastify';

export function createServer() {
  const server = Fastify({ logger: false });
  server.get('/health', async () => ({ status: 'ok' }));
  return server;
}
