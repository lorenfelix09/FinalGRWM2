import { Kind, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './lib/prisma';
import { schemas } from './validation';

export const entries = Router();
export const reject = (message: string) => new z.ZodError([{ code: 'custom', path: [], message }]);
const kinds = z.enum(Kind);
const fields = (entry: { data: Prisma.JsonValue }) => entry.data as Prisma.JsonObject;
const editable = (value: string) => {
  const kind = kinds.parse(value);
  if (kind === 'chat') throw reject('Use o assistente para enviar mensagens.');
  return kind;
};
const transactional = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(fn, { isolationLevel: 'Serializable' });

entries.get('/entries/:kind', async (req, res) => {
  const kind = kinds.parse(req.params.kind);
  const rows = await prisma.entry.findMany({
    where: { userId: res.locals.userId, kind }, orderBy: { createdAt: 'desc' },
  });
  res.json(rows);
});

async function write(tx: Prisma.TransactionClient, userId: string, kind: ReturnType<typeof editable>,
  input: unknown, id?: string) {
  const data = schemas[kind].parse(input) as Prisma.JsonObject;
  const rows = await tx.entry.findMany({
    where: { userId, kind: { in: ['trip', 'look', 'clothing', 'activity', 'packing', 'event'] } },
  });
  function find(value: Prisma.JsonValue, type: Kind) {
    const row = rows.find(item => item.id === value && item.kind === type);
    if (!row) throw reject('Uma referência selecionada está indisponível.');
    return fields(row);
  }
  if (kind === 'clothing' && data.legacyId && !id) {
    const imported = rows.find(row => row.kind === 'clothing' && fields(row).legacyId === data.legacyId);
    if (imported) return imported;
  }
  if (data.trip) {
    const trip = find(data.trip, 'trip');
    if ((kind === 'activity' || kind === 'look') &&
      (!data.date || String(data.date) < String(trip.start) || String(data.date) > String(trip.end))) {
      throw reject('Escolha uma data dentro da viagem.');
    }
  }
  if (kind === 'look') {
    const pieces = data.pieces as string[];
    data.pieces = [...new Set(pieces)];
    for (const piece of pieces) find(piece, 'clothing');
    if (data.trip && rows.some(row => {
      const other = fields(row);
      return row.id !== id && row.kind === 'look' && other.trip && other.trip !== data.trip &&
        other.date === data.date && Array.isArray(other.pieces) && pieces.some(piece => other.pieces instanceof Array && other.pieces.includes(piece));
    })) throw reject('Uma peça já está planejada para outra viagem nessa data.');
    if (id && rows.some(row => row.kind === 'activity' && fields(row).look === id &&
      data.trip && fields(row).trip !== data.trip)) throw reject('O look já está associado a uma atividade de outra viagem.');
  }
  if (kind === 'event' && data.worn) {
    const old = rows.find(row => row.kind === 'event' && row.id === id);
    const previous = old ? fields(old) : null;
    if (previous?.worn && previous.look === data.look && previous.wornLook) {
      data.wornLook = previous.wornLook;
      data.wornPieces = previous.wornPieces || [];
    } else if (data.look) {
      const look = find(data.look, 'look');
      data.wornLook = look.name;
      data.wornPieces = look.pieces;
    } else {
      throw reject('Selecione o look utilizado.');
    }
  }
  if (data.look) {
    const look = find(data.look, 'look');
    if (kind === 'activity' && look.trip && look.trip !== data.trip)
      throw reject('O look pertence a outra viagem.');
  }
  if (data.clothing) {
    const clothing = find(data.clothing, 'clothing');
    data.name = clothing.name;
    data.category = clothing.category;
    if (rows.some(row => row.id !== id && row.kind === 'packing' &&
      fields(row).trip === data.trip && fields(row).clothing === data.clothing))
      throw reject('A peça já está na mala.');
  }
  if (kind === 'activity' && rows.some(row => row.id !== id && row.kind === 'activity' &&
    ['trip', 'date', 'time'].every(key => fields(row)[key] === data[key])))
    throw reject('Já existe uma atividade neste horário.');
  if (kind === 'trip' && id && rows.some(row => fields(row).trip === id && fields(row).date &&
    (String(fields(row).date) < String(data.start) || String(fields(row).date) > String(data.end))))
    throw reject('Ajuste primeiro os looks e as atividades fora do novo período.');
  if (id) return tx.entry.update({ where: { id, userId, kind }, data: { data } });
  return tx.entry.create({ data: { userId, kind, data } });
}

entries.post('/entries/:kind', async (req, res) => {
  const kind = editable(req.params.kind);
  res.status(201).json(await transactional(tx => write(tx, res.locals.userId, kind, req.body)));
});
entries.put('/entries/:kind/:id', async (req, res) => {
  const kind = editable(req.params.kind);
  const id = z.uuid().parse(req.params.id);
  res.json(await transactional(tx => write(tx, res.locals.userId, kind, req.body, id)));
});
entries.delete('/entries/:kind/:id', async (req, res) => {
  const kind = kinds.parse(req.params.kind);
  const id = z.uuid().parse(req.params.id);
  const userId = res.locals.userId;
  await transactional(async tx => {
    const rows = await tx.entry.findMany({ where: { userId } });
    const removing = new Set([id]);
    if (kind === 'trip') rows.filter(row => fields(row).trip === id).forEach(row => removing.add(row.id));
    for (const row of rows) {
      if (removing.has(row.id)) continue;
      const data = fields(row);
      if (kind === 'clothing' && (data.clothing === id ||
        (Array.isArray(data.pieces) && data.pieces.includes(id)))) {
        throw reject('Retire esta peça dos looks e das malas antes de excluir.');
      }
      if (typeof data.look === 'string' && removing.has(data.look)) {
        await tx.entry.update({ where: { id: row.id }, data: { data: { ...data, look: '' } } });
      }
    }
    await tx.entry.delete({ where: { id, userId, kind } });
    removing.delete(id);
    await tx.entry.deleteMany({ where: { userId, id: { in: [...removing] } } });
  });
  res.json({ ok: true });
});
