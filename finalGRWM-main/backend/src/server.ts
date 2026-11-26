import 'dotenv/config';
import app from './app';
import { prisma } from './lib/prisma';


const port = Number(process.env.PORT) || 3000;


if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL é obrigatória.');
}


const server = app.listen(port, '0.0.0.0', () => {
  console.log(`GRWM API na porta ${port}`);
});


for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
    });
  });
}


