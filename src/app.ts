import Fastify from 'fastify';

// Builds the HTTP app without starting it, so tests can call it directly with app.inject().
export function buildApp() {
  const app = Fastify({ logger: false });

  app.get('/health', async () => {
    return { status: 'ok', service: 'wallet-adapter' };
  });

  return app;
}
