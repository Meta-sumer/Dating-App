import { useEffect, useState } from 'react';

import { api, type Stats } from '../api';

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    api
      .get<Stats>('/admin/stats')
      .then(setStats)
      .catch(() => setError('Could not load stats.'));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!stats) return <p className="muted">Loading…</p>;

  const tiles: { label: string; value: number }[] = [
    { label: 'Users', value: stats.users },
    { label: 'New users, last 7 days', value: stats.newUsersLast7d },
    { label: 'Active matches', value: stats.activeMatches },
    { label: 'Messages, last 7 days', value: stats.messagesLast7d },
    { label: 'Reports open', value: stats.openReports },
    { label: 'Reports resolved', value: stats.resolvedReports },
    { label: 'Active Beyond', value: stats.activeBeyond },
  ];

  return (
    <>
      <h2>Dashboard</h2>
      {/* Counts only — no names, no messages, nothing that identifies anyone. */}
      <p className="sub">Aggregates only. Nothing here identifies an individual.</p>

      <div className="grid">
        {tiles.map((tile) => (
          <div key={tile.label} className="card stat">
            <b>{tile.value.toLocaleString()}</b>
            <span>{tile.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}
