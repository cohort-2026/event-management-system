import type { Express, Request, Response } from 'express';

// Vercel does not run src/server.ts, so initialize the database and run the
// idempotent bootstrap once per serverless instance before serving requests.
let initialization: Promise<Express> | undefined;

function initialize(): Promise<Express> {
  if (!initialization) {
    initialization = (async () => {
      const [{ prisma }, { provisionInitialAdmin }, appModule] = await Promise.all([
        import('../src/lib/prisma'),
        import('../src/services/adminProvisioning'),
        import('../src/app'),
      ]);
      await prisma.$connect();
      await provisionInitialAdmin();
      return appModule.default;
    })().catch(error => {
      // Allow a later invocation to retry if the database was temporarily down.
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    const app = await initialize();
    app(req, res);
  } catch (error) {
    console.error(
      'Vercel API initialization failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    res.status(503).json({ success: false, message: 'API initialization failed' });
  }
}
