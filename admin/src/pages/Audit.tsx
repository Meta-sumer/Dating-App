import { useCallback, useEffect, useState } from 'react';

import { api, type AdminAction } from '../api';

const SUBJECTS = ['ALL', 'user', 'report', 'admin'] as const;
type Subject = (typeof SUBJECTS)[number];

/**
 * The console's own history.
 *
 * Every operator can read it, including a moderator looking at someone else's
 * decision — "who did this, and why" is the question that comes up the moment
 * an account is disputed, and answering it should not need a database client.
 */
export function Audit() {
  const [subject, setSubject] = useState<Subject>('ALL');
  const [rows, setRows] = useState<AdminAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    setLoading(true);
    setError(undefined);

    const query = subject === 'ALL' ? '' : `&subjectType=${subject}`;
    return api
      .get<{ actions: AdminAction[] }>(`/admin/actions?limit=100${query}`)
      .then((res) => setRows(res.actions))
      .catch(() => setError('Could not load the audit trail.'))
      .finally(() => setLoading(false));
  }, [subject]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <h2>Audit trail</h2>
      <p className="sub">Every change made from this console, newest first.</p>

      <div className="row" style={{ marginBottom: 16 }}>
        {SUBJECTS.map((s) => (
          <button
            key={s}
            type="button"
            className={`action ${s === subject ? 'primary' : ''}`}
            onClick={() => setSubject(s)}
          >
            {s === 'ALL' ? 'Everything' : s}
          </button>
        ))}
      </div>

      {error ? <p className="err">{error}</p> : null}
      {loading ? <p className="sub">Loading…</p> : null}
      {!loading && rows.length === 0 ? <p className="sub">Nothing recorded yet.</p> : null}

      {rows.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Subject</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="sub">{new Date(row.createdAt).toLocaleString()}</td>
                <td>{row.admin.name}</td>
                <td>
                  <code>{row.action}</code>
                </td>
                <td className="sub">
                  {row.subjectType} · {row.subjectId.slice(0, 8)}
                </td>
                <td className="sub">{row.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </>
  );
}
