import { requireAuth } from '../lib/auth.js';
import { updateAsset } from '../lib/notion.js';
import { readFields } from '../lib/fields.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!requireAuth(req, res)) return;
  const id = req.body?.id;
  if (!id) return res.status(400).json({ error: 'id required' });
  const { fields, error } = readFields(req.body);
  if (error) return res.status(400).json({ error });
  try {
    const { model, brand, serial, date, ...editable } = fields; // these are not editable here
    res.status(200).json({ asset: await updateAsset(id, editable) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
