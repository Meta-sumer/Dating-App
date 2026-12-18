import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { api, type ReportRow, type ReportStatus } from '../api';

const TABS: (ReportStatus | 'ALL')[] = ['PENDING', 'REVIEWING', 'ACTIONED', 'DISMISSED', 'ALL'];

export function Reports() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<ReportStatus | 'ALL'>('PENDING');
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(undefined);

    api
      .get<{ reports: ReportRow[] }>(`/admin/reports?limit=50${status === 'ALL' ? '' : `&status=${status}`}`)
      .then((res) => {
        if (alive) setRows(res.reports);
      })
      .catch(() => {
        if (alive) setError('Could not load the queue.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [status]);

  return (
    <>
      <h2>Moderation queue</h2>
      <p className="sub">Oldest first — a backlog, not a feed, so nothing sinks out of sight.</p>

      <div className="row" style={{ marginBottom: 16 }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`action ${tab === status ? 'primary' : ''}`}
            onClick={() => setStatus(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {error ? <p className="err">{error}</p> : null}
      {loading ? <p className="muted">Loading…</p> : null}

      {!loading && rows.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Nothing here. {status === 'PENDING' ? 'The queue is clear.' : 'No reports with this status.'}
          </p>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Reported</th>
              <th>Reason</th>
              <th>Reporter</th>
              <th>Status</th>
              <th>Claimed by</th>
              <th>Opened</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} onClick={() => navigate(`/reports/${row.id}`)}>
                <td>{row.reported.profile?.displayName ?? '—'}</td>
                <td>{row.reason.replace(/_/g, ' ').toLowerCase()}</td>
                <td>{row.reporter.profile?.displayName ?? '—'}</td>
                <td>
                  <span className={`pill ${row.status}`}>{row.status}</span>
                </td>
                <td>{row.reviewedBy?.name ?? '—'}</td>
                <td>{new Date(row.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </>
  );
}
