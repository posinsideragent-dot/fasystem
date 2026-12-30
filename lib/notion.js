const API = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

function headers() {
  return {
    Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
    'Notion-Version': VERSION,
    'Content-Type': 'application/json',
  };
}

async function call(path, method, body) {
  const r = await fetch(API + path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const data = await r.json();
  if (!r.ok) throw new Error(data.message || `Notion error ${r.status}`);
  return data;
}

const text = (p) => (p?.rich_text || p?.title || []).map(t => t.plain_text).join('').trim();

export function toAsset(page) {
  const p = page.properties;
  return {
    id: page.id,
    model: text(p['Model']),
    brand: text(p['Brand']),
    serial: text(p['Serial Number']),
    label: text(p['Tag']), // shown as "Label" in the app
    damage: text(p['Damage Details']),
    itCheck: p['IT Check']?.select?.name || '',
    itRemark: text(p['IT Check Remark']),
    person: text(p['Person in Charge']),
    location: p['Location']?.select?.name || '',
    date: p['Date']?.date?.start || '',
    // Rows without a status are treated as Active
    status: p['Status']?.select?.name || 'Active',
  };
}

export async function listAssets() {
  const dbId = process.env.NOTION_DATABASE_ID;
  const out = [];
  let cursor;
  do {
    const data = await call(`/databases/${dbId}/query`, 'POST', { page_size: 100, start_cursor: cursor });
    out.push(...data.results.map(toAsset));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  // Ignore fully blank rows
  return out.filter(a => a.model || a.brand || a.serial);
}

export async function getLocations() {
  const db = await call(`/databases/${process.env.NOTION_DATABASE_ID}`, 'GET');
  return (db.properties['Location']?.select?.options || []).map(o => o.name);
}

const rt = (s) => ({ rich_text: s ? [{ text: { content: s } }] : [] });

export async function updateAsset(id, f) {
  const properties = {};
  if (f.location !== undefined) properties['Location'] = f.location ? { select: { name: f.location } } : { select: null };
  if (f.person !== undefined) properties['Person in Charge'] = rt(f.person);
  if (f.label !== undefined) properties['Tag'] = rt(f.label);
  if (f.damage !== undefined) properties['Damage Details'] = rt(f.damage);
  if (f.itCheck !== undefined) properties['IT Check'] = f.itCheck ? { select: { name: f.itCheck } } : { select: null };
  if (f.itRemark !== undefined) properties['IT Check Remark'] = rt(f.itRemark);
  const page = await call(`/pages/${id}`, 'PATCH', { properties });
  return toAsset(page);
}

export async function setStatus(id, status) {
  const page = await call(`/pages/${id}`, 'PATCH', { properties: { Status: { select: { name: status } } } });
  return toAsset(page);
}

export async function createAsset(f) {
  const properties = {
    Model: { title: [{ text: { content: f.model } }] },
    Brand: rt(f.brand),
    'Serial Number': rt(f.serial),
    Tag: rt(f.label),
    'Person in Charge': rt(f.person),
    Status: { select: { name: 'Active' } },
  };
  if (f.location) properties['Location'] = { select: { name: f.location } };
  if (f.date) properties['Date'] = { date: { start: f.date } };
  if (f.damage) properties['Damage Details'] = rt(f.damage);
  if (f.itCheck) properties['IT Check'] = { select: { name: f.itCheck } };
  if (f.itRemark) properties['IT Check Remark'] = rt(f.itRemark);
  const page = await call('/pages', 'POST', { parent: { database_id: process.env.NOTION_DATABASE_ID }, properties });
  return toAsset(page);
}
