import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Field, Resource } from './resources';
import { sb } from './supabase';

type Row = Record<string, unknown>;
const PAGE = 50;

function display(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 80);
  const s = String(v);
  return s.length > 90 ? s.slice(0, 90) + '…' : s;
}

function toForm(fields: Field[], row: Row): Record<string, string | boolean> {
  const f: Record<string, string | boolean> = {};
  for (const x of fields) {
    const v = row[x.key];
    f[x.key] = x.type === 'bool' ? Boolean(v ?? true) : x.type === 'json' ? JSON.stringify(v ?? {}, null, 2) : x.type === 'tags' ? ((v as string[]) ?? []).join(', ') : (v as string) ?? '';
  }
  return f;
}

function fromForm(fields: Field[], form: Record<string, string | boolean>): Row {
  const out: Row = {};
  for (const x of fields) {
    if (x.readOnly) continue;
    const v = form[x.key];
    if (x.type === 'json') out[x.key] = JSON.parse(String(v || '{}'));
    else if (x.type === 'tags') out[x.key] = String(v).split(',').map((s) => s.trim()).filter(Boolean);
    else if (x.type === 'bool') out[x.key] = Boolean(v);
    else if (x.type === 'date') out[x.key] = v ? String(v) : null;
    else out[x.key] = String(v);
  }
  return out;
}

export function ResourceView({ resource: r, userId }: { resource: Resource; userId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ row: Row | null; form: Record<string, string | boolean> } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    let query = sb!.from(r.table).select('*').range(page * PAGE, page * PAGE + PAGE - 1);
    if (r.order) query = query.order(r.order.column, { ascending: r.order.ascending });
    if (q && r.search?.length) query = query.or(r.search.map((c) => `${c}.ilike.%${q.replace(/[%,()]/g, '')}%`).join(','));
    const { data, error } = await query;
    if (error) setError(error.message); else setRows(data ?? []);
  }, [r, page, q]);
  useEffect(() => { void load(); }, [load]);

  const total = useMemo(() => rows.length, [rows]);

  const save = async () => {
    if (!editing || !r.fields) return;
    setSaving(true); setError(null);
    try {
      const values = fromForm(r.fields, editing.form);
      const res = editing.row
        ? await sb!.from(r.table).update(values).eq(r.pk, editing.row[r.pk] as string)
        : await sb!.from(r.table).insert(values);
      if (res.error) throw new Error(res.error.message);
      await sb!.from('audit_log').insert({ actor: userId, action: editing.row ? `update ${r.table}` : `create ${r.table}`, target: String(editing.row?.[r.pk] ?? values[r.pk] ?? '') });
      setEditing(null); await load();
    } catch (e) {
      setError(e instanceof SyntaxError ? 'One of the JSON fields is not valid JSON.' : (e as Error).message);
    } finally { setSaving(false); }
  };

  const remove = async (row: Row) => {
    if (!confirm(`Delete this ${r.label.toLowerCase().replace(/s$/, '')}? This cannot be undone.`)) return;
    const res = await sb!.from(r.table).delete().eq(r.pk, row[r.pk] as string);
    if (res.error) { setError(res.error.message); return; }
    await sb!.from('audit_log').insert({ actor: userId, action: `delete ${r.table}`, target: String(row[r.pk]) });
    await load();
  };

  return (
    <section>
      <header>
        <h1>{r.label}</h1>
        <div className="row">
          {r.search && <input placeholder="Search…" value={q} onChange={(e) => { setPage(0); setQ(e.target.value); }} />}
          {r.canCreate && r.fields && <button className="primary" onClick={() => setEditing({ row: null, form: toForm(r.fields!, {}) })}>New</button>}
        </div>
      </header>
      {r.note && <p className="note">{r.note}</p>}
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr>{r.columns.map((c) => <th key={c}>{c.replace(/_/g, ' ')}</th>)}{(r.fields || r.canDelete) && <th />}</tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={`${String(row[r.pk])}-${i}`}>
              {r.columns.map((c) => <td key={c}>{display(row[c])}</td>)}
              {(r.fields || r.canDelete) && (
                <td className="actions">
                  {r.fields && <button onClick={() => setEditing({ row, form: toForm(r.fields!, row) })}>Edit</button>}
                  {r.canDelete && <button className="danger" onClick={() => remove(row)}>Delete</button>}
                </td>
              )}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={r.columns.length + 1} className="muted">Nothing here yet.</td></tr>}
        </tbody>
      </table>
      <div className="row pager">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page + 1}</span>
        <button disabled={total < PAGE} onClick={() => setPage(page + 1)}>Next</button>
      </div>

      {editing && r.fields && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`Edit ${r.label}`}>
          <div className="panel">
            <h2>{editing.row ? 'Edit' : 'New'} · {r.label}</h2>
            {r.fields.map((f) => {
              const v = editing.form[f.key];
              const set = (nv: string | boolean) => setEditing({ ...editing, form: { ...editing.form, [f.key]: nv } });
              const disabled = f.readOnly || (!!editing.row && f.key === r.pk);
              return (
                <label key={f.key} className={f.type === 'bool' ? 'check' : ''}>
                  {f.type !== 'bool' && f.label}
                  {f.type === 'bool' ? <><input type="checkbox" checked={Boolean(v)} disabled={disabled} onChange={(e) => set(e.target.checked)} /> {f.label}</>
                    : f.type === 'textarea' || f.type === 'json' ? <textarea rows={f.type === 'json' ? 10 : 6} className={f.type === 'json' ? 'mono' : ''} value={String(v)} disabled={disabled} onChange={(e) => set(e.target.value)} />
                    : f.type === 'select' ? <select value={String(v)} disabled={disabled} onChange={(e) => set(e.target.value)}><option value="" />{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                    : <input type={f.type === 'date' ? 'date' : 'text'} value={String(v)} disabled={disabled} onChange={(e) => set(e.target.value)} />}
                </label>
              );
            })}
            <div className="row end">
              <button onClick={() => setEditing(null)}>Cancel</button>
              <button className="primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
