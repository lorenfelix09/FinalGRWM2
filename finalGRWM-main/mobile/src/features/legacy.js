import AsyncStorage from '@react-native-async-storage/async-storage';

export async function formerCloset() {
  const raw = await AsyncStorage.getItem('@grwm_clothing_items');
  if (!raw) return [];
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error('Os dados da versão anterior estão em um formato inválido.');
  return rows.filter(row => row?.name && /^\d{1,20}$/.test(String(row.id))).map(row => ({
    legacyId: String(row.id), name: String(row.name).slice(0, 250),
    category: String(row.category || 'Outros').slice(0, 250), color: String(row.color || '').slice(0, 250),
    style: String(row.style || '').slice(0, 250), temperature: String(row.temperature || '').slice(0, 250),
    occasion: (Array.isArray(row.occasion) ? row.occasion.join(', ') : String(row.occasion || '')).slice(0, 250),
    image: /^data:image\/(jpeg|png|webp);base64,/.test(row.image_url || '') && row.image_url.length < 2_800_000 ? row.image_url : '',
  }));
}
