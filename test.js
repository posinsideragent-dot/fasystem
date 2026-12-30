// Runs the API handlers against a mocked Notion API.
import assert from 'node:assert/strict';
process.env.NOTION_TOKEN = 't'; process.env.NOTION_DATABASE_ID = 'db1';
process.env.APP_PASSWORD = 'pw'; process.env.SESSION_SECRET = 'sec';

const mk = (id, model, brand, loc, person, status) => ({ id, properties: {
  Model: { title: model ? [{ plain_text: model }] : [] }, Brand: { rich_text: brand ? [{ plain_text: brand }] : [] },
  'Serial Number': { rich_text: [] }, 'Person in Charge': { rich_text: person ? [{ plain_text: person }] : [] },
  Location: { select: loc ? { name: loc } : null }, Date: { date: null }, Status: { select: status ? { name: status } : null } } });
const pages = [mk('1','X1','Lenovo','Office','Ann','Active'), mk('2','T14','lenovo','Store','Bob',null),
  mk('3','MBP','Apple','Warehouse','Cy','Inactive'), mk('4','','','',' ',null)];
const calls = [];
const conv = (v) => v && v.rich_text ? { rich_text: v.rich_text.map(t => ({ plain_text: t.text.content })) } : v && v.title ? { title: v.title.map(t => ({ plain_text: t.text.content })) } : v;
globalThis.fetch = async (url, opt = {}) => {
  calls.push([opt.method, url]);
  const j = (o) => ({ ok: true, json: async () => o });
  if (url.endsWith('/databases/db1/query')) return j({ results: pages, has_more: false });
  if (url.endsWith('/databases/db1')) return j({ properties: { Location: { select: { options: [{ name: 'Office' }, { name: 'Store' }] } } } });
  if (url.endsWith('/pages') && opt.method === 'POST') {
    const pr = JSON.parse(opt.body).properties; const p = { id: String(pages.length + 1), properties: {} };
    for (const [k, v] of Object.entries(pr)) p.properties[k] = conv(v);
    pages.push(p); return j(p);
  }
  if (url.includes('/pages/')) {
    const id = url.split('/').pop(); const p = pages.find(x => x.id === id); const b = JSON.parse(opt.body).properties;
    for (const [k, v] of Object.entries(b)) p.properties[k] = conv(v);
    return j(p);
  }
  throw new Error('unexpected ' + url);
};
const run = async (mod, { method = 'GET', body, cookie, query } = {}) => {
  const h = (await import(mod)).default; let out = {};
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { out.code = c; return this; }, json(o) { out.body = o; return this; } };
  await h({ method, body, query, headers: { cookie } }, res); out.headers = res.headers; return out;
};

let r = await run('./api/assets.js'); assert.equal(r.code, 401);
r = await run('./api/login.js', { method: 'POST', body: { password: 'bad' } }); assert.equal(r.code, 401);
r = await run('./api/login.js', { method: 'POST', body: { password: 'pw' } }); assert.equal(r.code, 200);
const cookie = r.headers['Set-Cookie'].split(';')[0];
r = await run('./api/assets.js', { cookie });
assert.equal(r.code, 200); assert.deepEqual(r.body.assets.map(a => a.id), ['1', '2']); // inactive + blank hidden, no-status = active
assert.deepEqual(r.body.locations, ['Office', 'Store']);
r = await run('./api/update.js', { method: 'POST', cookie, body: { id: '1', location: 'Store', person: '  Dee ' } });
assert.equal(r.body.asset.location, 'Store'); assert.equal(r.body.asset.person, 'Dee');
r = await run('./api/deactivate.js', { method: 'POST', cookie, body: { id: '2' } }); assert.equal(r.body.asset.status, 'Inactive');
r = await run('./api/assets.js', { cookie }); assert.deepEqual(r.body.assets.map(a => a.id), ['1']);
r = await run('./api/deactivate.js', { method: 'POST', body: { id: '1' } }); assert.equal(r.code, 401);
r = await run('./api/create.js', { method: 'POST', body: { model: 'A' } }); assert.equal(r.code, 401);
r = await run('./api/create.js', { method: 'POST', cookie, body: { model: '  ' } }); assert.equal(r.code, 400);
r = await run('./api/create.js', { method: 'POST', cookie, body: { model: 'Dell 5420', brand: 'Dell', serial: 'SN-9', location: 'Office', date: '2026-09-30' } });
assert.equal(r.code, 201); assert.equal(r.body.asset.status, 'Active'); assert.equal(r.body.asset.location, 'Office');
r = await run('./api/create.js', { method: 'POST', cookie, body: { model: 'Dup', serial: 'sn-9' } }); assert.equal(r.code, 409);
r = await run('./api/assets.js', { cookie }); assert.ok(r.body.assets.some(a => a.model === 'Dell 5420'));
// --- label (Tag), damage details, IT check ---
r = await run('./api/update.js', { method: 'POST', cookie, body: { id: '1', label: 'LAP-027', location: 'Damage', damage: 'Cracked screen', itCheck: 'Yes', itRemark: 'Replace panel' } });
assert.equal(r.code, 200); const a = r.body.asset;
assert.deepEqual([a.label, a.location, a.damage, a.itCheck, a.itRemark], ['LAP-027', 'Damage', 'Cracked screen', 'Yes', 'Replace panel']);
r = await run('./api/update.js', { method: 'POST', cookie, body: { id: '1', itCheck: 'No', itRemark: 'ignored' } });
assert.equal(r.body.asset.itCheck, 'No'); assert.equal(r.body.asset.itRemark, ''); // remark cleared when not Yes
r = await run('./api/update.js', { method: 'POST', cookie, body: { id: '1', itCheck: 'Maybe' } }); assert.equal(r.code, 400);
r = await run('./api/update.js', { method: 'POST', cookie, body: { id: '1', location: 'HQ' } });
assert.equal(r.body.asset.damage, 'Cracked screen'); // moving out of Damage keeps the history
r = await run('./api/create.js', { method: 'POST', cookie, body: { model: 'Ok', label: 'L1', location: 'HQ', damage: 'x', itCheck: 'Yes' } });
assert.equal(r.body.asset.label, 'L1'); assert.equal(r.body.asset.damage, ''); assert.equal(r.body.asset.itCheck, ''); // damage fields ignored outside Damage
r = await run('./api/create.js', { method: 'POST', cookie, body: { model: 'Broken', location: 'Damage', damage: 'Water', itCheck: 'Yes', itRemark: 'Dead board' } });
assert.equal(r.body.asset.damage, 'Water'); assert.equal(r.body.asset.itRemark, 'Dead board');
console.log('all tests passed');
