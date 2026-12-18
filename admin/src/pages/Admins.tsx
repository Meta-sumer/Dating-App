import { useCallback, useEffect, useState } from 'react';

import { api, AdminApiError, type AdminRole, type AdminRow } from '../api';

/**
 * Console operators. ADMIN only — the server enforces it too, so a moderator
 * reaching this URL directly gets a 403 rather than a working page.
 *
 * Operators are deactivated, never deleted: the actions they took stay
 * attributed in the audit trail, and `requireAdmin` re-reads `isActive` on every
 * request, so access ends on their next call rather than when a token expires.
 */
export function Admins({ meId }: { meId: string | null }) {
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('MODERATOR');

  const load = useCallback(() => {
    setLoading(true);
    return api
      .get<{ admins: AdminRow[] }>('/admin/admins')
      .then((res) => setRows(res.admins))
      .catch((err: unknown) =>
        setError(
          err instanceof AdminApiError && err.status === 403
            ? 'Only a full admin can manage operators.'
            : 'Could not load operators.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setBusy('new');

    try {
      await api.post('/admin/admins', { email, password, name, role });
      setEmail('');
      setName('');
      setPassword('');
      await load();
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'Could not add that operator.');
    } finally {
      setBusy(undefined);
    }
  }

  async function toggle(row: AdminRow) {
    setError(undefined);
    setBusy(row.id);

    try {
      await api.post(`/admin/admins/${row.id}/active`, { isActive: !row.isActive });
      await load();
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'That change did not save.');
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <>
      <h2>Operators</h2>
      <p className="sub">
        Who can sign in to this console. Moderators work the queue; full admins also manage
        operators.
      </p>

      {error ? <p className="err">{error}</p> : null}
      {loading ? <p className="sub">Loading…</p> : null}

      {rows.length > 0 ? (
        <table style={{ marginBottom: 24 }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Last sign-in</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td className="sub">{row.email}</td>
                <td>{row.role}</td>
                <td className="sub">
                  {row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : 'never'}
                </td>
                <td>{row.isActive ? 'Active' : 'Deactivated'}</td>
                <td>
                  {/* No self-deactivation control: with one operator it would
                      lock the console, and the server refuses it anyway. */}
                  {row.id === meId ? (
                    <span className="sub">you</span>
                  ) : (
                    <button
                      type="button"
                      className={`action ${row.isActive ? 'danger' : ''}`}
                      disabled={busy === row.id}
                      onClick={() => void toggle(row)}
                    >
                      {row.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <h3>Add an operator</h3>
      <form onSubmit={(e) => void create(e)} className="col" style={{ maxWidth: 420, gap: 10 }}>
        <input
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {/* 12 rather than 8: this password guards an account that can ban users,
            and the server rejects anything shorter. */}
        <input
          type="password"
          placeholder="Password (12+ characters)"
          minLength={12}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <select value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
          <option value="MODERATOR">Moderator</option>
          <option value="ADMIN">Full admin</option>
        </select>
        <button type="submit" className="action primary" disabled={busy === 'new'}>
          {busy === 'new' ? 'Adding…' : 'Add operator'}
        </button>
      </form>
    </>
  );
}
