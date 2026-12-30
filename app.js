// Shared helpers for all pages
export async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  if (r.status === 401 && !location.pathname.endsWith('/login')) { location.href = '/login'; throw new Error('Not signed in'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 2600);
}

export function shell(active) {
  const links = [['/', 'Dashboard'], ['/add', 'Add asset'], ['/update', 'Update assets'], ['/deactivate', 'Deactivate assets']];
  document.querySelector('header').innerHTML = `<div class="bar"><span class="logo">Fixed Assets</span><nav>${links.map(([h, l]) => `<a href="${h}" class="${h === active ? 'on' : ''}">${l}</a>`).join('')}</nav><button class="btn ghost" id="out">Sign out</button></div>`;
  document.getElementById('out').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login'; };
}

export function matches(a, q) {
  q = q.trim().toLowerCase();
  return !q || [a.model, a.brand, a.serial, a.person, a.location].some(v => (v || '').toLowerCase().includes(q));
}

// Count by key; brands are grouped case-insensitively
export function countBy(list, key, label = v => v) {
  const m = new Map();
  for (const a of list) {
    const raw = (a[key] || '').trim();
    const k = raw ? raw.toLowerCase() : '';
    const cur = m.get(k) || { name: raw ? label(raw) : 'Unassigned', n: 0 };
    cur.n++; m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

// Location cell: pill, plus damage / IT check info for assets in "Damage"
export function locCell(a) {
  let extra = '';
  if (a.location === 'Damage') {
    const bits = [];
    if (a.damage) bits.push(`Damage: ${esc(a.damage)}`);
    if (a.itCheck) bits.push(`IT check: <b>${esc(a.itCheck)}</b>${a.itCheck === 'Yes' && a.itRemark ? ' – ' + esc(a.itRemark) : ''}`);
    if (bits.length) extra = `<div class="mute" style="font-size:12px;margin-top:4px">${bits.join('<br>')}</div>`;
  }
  return `<span class="pill">${esc(a.location || '–')}</span>${extra}`;
}

// Damage section used by the Add and Update forms. Visible only when Location = "Damage".
export const DAMAGE_HTML = `<div id="dmg" style="display:none;border-top:1px solid var(--line);margin-top:14px;padding-top:2px">
  <label for="damage">Damage details (after check)</label><textarea id="damage" rows="3" placeholder="What is damaged? Findings after checking"></textarea>
  <label>IT Check</label>
  <div class="radios"><label><input type="radio" name="itc" value="Yes"> Yes</label><label><input type="radio" name="itc" value="No"> No</label></div>
  <div id="itr" style="display:none"><label for="itRemark">IT Check remark</label><textarea id="itRemark" rows="2" placeholder="Remark from IT"></textarea></div>
</div>`;

export function bindDamage(locSelect) {
  const $ = id => document.getElementById(id);
  const sync = () => {
    $('dmg').style.display = locSelect.value === 'Damage' ? 'block' : 'none';
    $('itr').style.display = document.querySelector('input[name=itc]:checked')?.value === 'Yes' ? 'block' : 'none';
  };
  locSelect.addEventListener('change', sync);
  document.querySelectorAll('input[name=itc]').forEach(r => r.addEventListener('change', sync));
  return sync;
}

export function setDamage(a = {}) {
  const $ = id => document.getElementById(id);
  $('damage').value = a.damage || ''; $('itRemark').value = a.itRemark || '';
  document.querySelectorAll('input[name=itc]').forEach(r => (r.checked = r.value === a.itCheck));
}

export function getDamage() {
  const $ = id => document.getElementById(id);
  return { damage: $('damage').value, itCheck: document.querySelector('input[name=itc]:checked')?.value || '', itRemark: $('itRemark').value };
}
