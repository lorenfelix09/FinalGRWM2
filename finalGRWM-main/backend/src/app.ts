import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, signed } from './auth';
import { entries } from './entries';
import { integrations } from './integrations';
import { prisma } from './lib/prisma';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') || (process.env.NODE_ENV !== 'production') }));
app.use(express.json({ limit: '4mb' }));
app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok' });
});
app.use('/auth', auth);
signed.use(entries, integrations);
app.use('/api', signed);
app.use((_req, res) => res.status(404).json({ error: 'Rota indisponível.' }));
const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    res.status(400).json({ error: [issue.path.join('.'), issue.message].filter(Boolean).join(' · ') });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') { res.status(409).json({ error: 'E-mail já cadastrado.' }); return; }
    if (error.code === 'P2025') { res.status(404).json({ error: 'Registro indisponível.' }); return; }
    if (error.code === 'P2034') { res.status(409).json({ error: 'Houve uma alteração simultânea. Tente novamente.' }); return; }
  }
  if (error.status === 413 || error.status === 400) {
    res.status(error.status).json({ error: error.status === 413 ? 'Arquivo grande demais.' : 'Dados inválidos.' });
    return;
  }
  console.error('GRWM API', error?.name, error?.code);
  res.status(500).json({ error: 'Serviço indisponível. Tente novamente.' });
};
app.use(errors);
export default app;
