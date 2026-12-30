import { requireAuth } from '../lib/auth.js';
import { createAsset, listAssets } from '../lib/notion.js';
import { readFields } from '../lib/fields.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!requireAuth(req, res)) return;
  const { fields: f, error } = readFields(req.body);
  if (error) return res.status(400).json({ error });
  if (!f.model) return res.status(400).json({ error: 'Model is required' });
  if (f.date && !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return res.status(400).json({ error: 'Date must be YYYY-MM-DD' });
  try {
    if (f.serial) {
      const dup = (await listAssets()).find(a => a.serial.toLowerCase() === f.serial.toLowerCase());
      if (dup) return res.status(409).json({ error: `Serial number already exists (${dup.model}, ${dup.status})` });
    }
    // Damage fields only apply to assets located in "Damage"
    if (f.location !== 'Damage') { delete f.damage; delete f.itCheck; delete f.itRemark; }
    res.status(201).json({ asset: await createAsset(f) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
