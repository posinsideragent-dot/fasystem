// Shared input cleaning for create / update.
const clean = (v) => (typeof v === 'string' ? v.trim() : undefined);

// Returns { fields, error }. Only fields present in the request are returned.
export function readFields(b = {}) {
  const f = {};
  for (const k of ['model', 'brand', 'serial', 'label', 'person', 'location', 'date', 'damage', 'itCheck', 'itRemark']) {
    const v = clean(b[k]);
    if (v !== undefined) f[k] = v;
  }
  if (f.itCheck !== undefined && !['', 'Yes', 'No'].includes(f.itCheck)) return { error: 'IT Check must be Yes or No' };
  // Remark only makes sense when IT Check is Yes
  if (f.itCheck === 'No' || f.itCheck === '') f.itRemark = '';
  return { fields: f };
}
