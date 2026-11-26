import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { prisma } from './lib/prisma';
import { profile } from './validation';

const derive = promisify(scrypt);
const secret = () => randomBytes(32).toString('hex');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const future = (ms: number) => new Date(Date.now() + ms);
const email = z.email().transform(value => value.toLowerCase());
const password = z.string().min(8).max(128);
const credentials = z.object({ email, password });
export const auth = Router();
export const signed = Router();

async function hashPassword(value: string, salt = secret()) {
  return salt + ':' + (await derive(value, salt, 64) as Buffer).toString('hex');
}
async function matches(value: string, stored: string) {
  return timingSafeEqual(Buffer.from(await hashPassword(value, stored.split(':')[0])), Buffer.from(stored));
}
async function session(userId: string) {
  const token = secret();
  await prisma.session.create({ data: { token: digest(token), userId, expiresAt: future(30 * 86400000) } });
  return { token, userId };
}
export const requireUser: RequestHandler = async (req, res, next) => {
  const token = (req.get('Authorization') || '').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (token) {
    const found = await prisma.session.findUnique({ where: { token: digest(token) } });
    if (found && found.expiresAt > new Date()) {
      res.locals.userId = found.userId;
      res.locals.session = found.token;
      return next();
    }
  }
  res.status(401).json({ error: 'Entre na sua conta para continuar.' });
};
auth.use(rateLimit({ windowMs: 15 * 60000, limit: 30, message: { error: 'Tente novamente em alguns minutos.' } }));
auth.post('/register', async (req, res) => {
  const data = credentials.extend({ name: z.string().trim().min(1).max(250) }).parse(req.body);
  const user = await prisma.user.create({ data: {
    email: data.email, password: await hashPassword(data.password), profile: profile.parse({ name: data.name }),
  } });
  res.status(201).json(await session(user.id));
});
auth.post('/login', async (req, res) => {
  const data = credentials.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  const valid = await matches(data.password, user?.password || '0'.repeat(64) + ':' + '0'.repeat(128));
  if (!user || !valid) return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  res.json(await session(user.id));
});
auth.post('/forgot', async (req, res) => {
  const address = email.parse(req.body.email);
  const transport = process.env.SMTP_URL;
  if (!transport && process.env.NODE_ENV !== 'test') {
    return res.status(503).json({ error: 'O serviço de recuperação por e-mail está indisponível.' });
  }
  const user = await prisma.user.findUnique({ where: { email: address } });
  let code: string | undefined;
  if (user) {
    code = secret();
    await prisma.reset.create({ data: { token: digest(code), userId: user.id, expiresAt: future(30 * 60000) } });
    if (transport) await nodemailer.createTransport(transport).sendMail({
      from: process.env.SMTP_FROM, to: address, subject: 'GRWM · Redefinir senha',
      text: 'Cole este código no aplicativo GRWM em até 30 minutos:\n\n' + code,
    });
  }
  res.json(process.env.NODE_ENV === 'test' ? { code } : { sent: true });
});
auth.post('/reset', async (req, res) => {
  const data = z.object({ code: z.string().regex(/^[a-f0-9]{64}$/), password }).parse(req.body);
  const hashed = await hashPassword(data.password);
  await prisma.$transaction(async tx => {
    const found = await tx.reset.findUnique({ where: { token: digest(data.code) } });
    if (!found || found.expiresAt <= new Date()) throw new z.ZodError([{ code: 'custom', path: [], message: 'Código inválido ou expirado.' }]);
    await tx.reset.deleteMany({ where: { userId: found.userId } });
    await tx.user.update({ where: { id: found.userId }, data: { password: hashed } });
    await tx.session.deleteMany({ where: { userId: found.userId } });
  }, { isolationLevel: 'Serializable' });
  res.json({ ok: true });
});
signed.use(requireUser);
signed.get('/profile', async (_req, res) => res.json(await prisma.user.findUniqueOrThrow({
  where: { id: res.locals.userId }, select: { email: true, profile: true },
})));
signed.put('/profile', async (req, res) => {
  const data = profile.extend({ email, confirmPassword: password.optional() }).parse(req.body);
  const { email: address, confirmPassword, ...details } = data;
  const id = res.locals.userId;
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (address !== user.email && (!confirmPassword || !await matches(confirmPassword, user.password))) {
    return res.status(400).json({ error: 'Confirme sua senha atual para alterar o e-mail.' });
  }
  const updated = await prisma.$transaction(async tx => {
    const result = await tx.user.update({
      where: { id, email: user.email, password: user.password }, data: { email: address, profile: details },
      select: { email: true, profile: true },
    });
    if (address !== user.email) await tx.reset.deleteMany({ where: { userId: id } });
    return result;
  });
  res.json(updated);
});
signed.post('/password', async (req, res) => {
  const { current, next } = z.object({ current: password, next: password }).parse(req.body);
  const id = res.locals.userId;
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!await matches(current, user.password)) return res.status(400).json({ error: 'Senha atual incorreta.' });
  const hashed = await hashPassword(next);
  await prisma.$transaction([
    prisma.user.update({ where: { id, password: user.password }, data: { password: hashed } }),
    prisma.session.deleteMany({ where: { userId: id, token: { not: res.locals.session } } }),
    prisma.reset.deleteMany({ where: { userId: id } }),
  ]);
  res.json({ ok: true });
});
signed.post('/logout', async (_req, res) => {
  await prisma.session.deleteMany({ where: { token: res.locals.session } });
  res.json({ ok: true });
});
signed.delete('/account', async (req, res) => {
  const value = password.parse(req.body.password);
  const id = res.locals.userId;
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!await matches(value, user.password)) return res.status(400).json({ error: 'Senha incorreta.' });
  await prisma.user.delete({ where: { id, password: user.password } });
  res.json({ ok: true });
});
