import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { api, type UserRow } from '../api';

export function Users() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let alive = true;
    // Debounced: the search hits the database on every keystroke otherwise, and
    // the name filter is not indexed.
    const timer = setTimeout(() => {
      api
        .get<{ users: UserRow[] }>(`/admin/users?limit=50&q=${encodeURIComponent(q)}`)
        .then((res) => {
          if (alive) setRows(res.users);
        })
        .catch(() => {
          if (alive) setError('Could not search users.');
        });
    }, 300);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <>
      <h2>Users</h2>
      <p className="sub">Search by phone, email or display name.</p>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search…"
        style={{ maxWidth: 360, marginBottom: 16 }}
      />

      {error ? <p className="err">{error}</p> : null}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>State</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} onClick={() => navigate(`/users/${row.id}`)}>
              <td>{row.profile?.displayName ?? <span className="muted">No profile</span>}</td>
              <td>{row.phone}</td>
              <td>
                {row.deletedAt ? (
                  <span className="pill banned">banned</span>
                ) : row.profile?.isVisible === false ? (
                  <span className="pill DISMISSED">suspended</span>
                ) : (
                  <span className="pill ACTIONED">active</span>
                )}
              </td>
              <td>{new Date(row.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
