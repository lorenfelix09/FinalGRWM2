import { z } from 'zod';

const text = z.string().trim().max(250);
const name = text.min(1);
const note = z.string().trim().max(4000).default('');
const date = z.iso.date();
export const photo = z.string().max(2_800_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine(value => {
    const [type, encoded] = value.split(',');
    if (!encoded || encoded.length % 4 !== 0) return false;
    const header = Buffer.from(encoded.slice(0, 20), 'base64');
    if (type.includes('jpeg')) return header.subarray(0, 3).toString('hex') === 'ffd8ff';
    if (type.includes('png')) return header.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    return header.subarray(0, 4).toString() === 'RIFF' && header.subarray(8, 12).toString() === 'WEBP';
  }, 'Escolha uma imagem JPEG, PNG ou WebP válida.');
const image = photo.or(z.literal('')).default('');
const ref = z.uuid();
const optionalRef = ref.or(z.literal('')).default('');
const named = { name, description: note };
export const profile = z.object({
  name, photo: image, styles: text.default(''), colors: text.default(''), preferences: note,
});
export const schemas = {
  clothing: z.object({ ...named, category: name, color: text.default(''), brand: text.default(''),
    type: text.default(''), style: text.default(''), temperature: text.default(''),
    occasion: text.default(''), image, legacyId: z.string().regex(/^\d{1,20}$/).optional() }),
  look: z.object({ ...named, occasion: text.default(''), date: date.or(z.literal('')).default(''),
    favorite: z.boolean().default(false), pieces: z.array(ref).min(1).max(30), trip: optionalRef }),
  trip: z.object({ ...named, destination: name, start: date, end: date, type: text.default('') })
    .refine(({ start, end }) => end >= start && Date.parse(end) - Date.parse(start) <= 90 * 86400000,
      'A volta deve ocorrer entre a ida e os 90 dias seguintes.'),
  packing: z.object({ name, trip: ref, clothing: optionalRef, category: name, packed: z.boolean().default(false) }),
  activity: z.object({ ...named, trip: ref, date, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    category: name, place: text.default(''), look: optionalRef }),
  event: z.object({ ...named, date, category: name, look: optionalRef, worn: z.boolean().default(false) }),
  inspiration: z.object({ ...named, category: name, image }),
  wishlist: z.object({ ...named, category: name, image }),
};
