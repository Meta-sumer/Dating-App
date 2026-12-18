import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { api, type ReportDetail, type ReportOutcome } from '../api';

const OUTCOMES: { value: ReportOutcome | 'DISMISSED'; label: string; danger?: boolean }[] = [
  { value: 'DISMISSED', label: 'Dismiss' },
  { value: 'WARN', label: 'Warn' },
  { value: 'HIDE_PHOTO', label: 'Hide photo' },
  { value: 'SUSPEND', label: 'Suspend', danger: true },
  { value: 'BAN', label: 'Ban', danger: true },
];

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    if (!id) return;
    api
      .get<{ report: ReportDetail }>(`/admin/reports/${id}`)
      .then((res) => setReport(res.report))
      .catch(() => setError('Could not load this report.'));
  }, [id]);

  useEffect(load, [load]);

  async function run(fn: () => Promise<{ report: ReportDetail }>) {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fn();
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not go through.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !report) return <p className="err">{error}</p>;
  if (!report) return <p className="muted">Loading…</p>;

  const open = report.status === 'PENDING' || report.status === 'REVIEWING';

  return (
    <>
      <Link to="/reports" className="muted">
        ← Back to queue
      </Link>

      <h2 style={{ marginTop: 12 }}>
        {report.reason.replace(/_/g, ' ').toLowerCase()}{' '}
        <span className={`pill ${report.status}`}>{report.status}</span>
      </h2>
      <p className="sub">Opened {new Date(report.createdAt).toLocaleString()}</p>

      <div className="grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <b>Reported</b>
          <p style={{ margin: '6px 0' }}>
            <Link to={`/users/${report.reported.id}`}>
              {report.reported.profile?.displayName ?? 'No profile'}
            </Link>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            {report.reported.phone}
            {report.reported.deletedAt ? ' · banned' : ''}
            {report.reported.profile?.isVisible === false ? ' · suspended' : ''}
          </p>
          <p className="muted" style={{ marginBottom: 0 }}>
            {report.priorActioned} prior report{report.priorActioned === 1 ? '' : 's'} upheld
          </p>
        </div>

        <div className="card">
          <b>Reporter</b>
          <p style={{ margin: '6px 0' }}>
            <Link to={`/users/${report.reporter.id}`}>
              {report.reporter.profile?.displayName ?? 'No profile'}
            </Link>
          </p>
          <p className="muted" style={{ margin: 0 }}>{report.reporter.phone}</p>
        </div>
      </div>

      {report.details ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <b>What they said</b>
          <p style={{ marginBottom: 0 }}>{report.details}</p>
        </div>
      ) : null}

      {report.reported.profile?.photos.length ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <b>Photos</b>
          <div className="photos" style={{ marginTop: 10 }}>
            {report.reported.profile.photos.map((photo) => (
              <img key={photo.id} src={photo.url} alt="" />
            ))}
          </div>
        </div>
      ) : null}

      {/* Conversations are deliberately absent. Opening a report should not
          expose a private thread; that needs its own explicit step. */}

      {open ? (
        <div className="card">
          <b>Resolve</b>
          {report.status === 'PENDING' ? (
            <p className="muted">Claim it first so nobody else works the same report.</p>
          ) : null}

          <div className="row" style={{ margin: '10px 0' }}>
            {report.status === 'PENDING' ? (
              <button
                type="button"
                className="action primary"
                disabled={busy}
                onClick={() => void run(() => api.post(`/admin/reports/${report.id}/claim`))}
              >
                Claim
              </button>
            ) : null}
          </div>

          {report.status === 'REVIEWING' ? (
            <>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Why — the next moderator to open this account needs to know"
                rows={3}
              />
              <div className="row" style={{ marginTop: 10 }}>
                {OUTCOMES.map((outcome) => (
                  <button
                    key={outcome.value}
                    type="button"
                    className={`action ${outcome.danger ? 'danger' : ''}`}
                    disabled={busy || ((outcome.value === 'SUSPEND' || outcome.value === 'BAN') && !note.trim())}
                    onClick={() =>
                      void run(() =>
                        api.post(`/admin/reports/${report.id}/resolve`, {
                          outcome: outcome.value,
                          note: note.trim() || undefined,
                        }),
                      )
                    }
                  >
                    {outcome.label}
                  </button>
                ))}
              </div>
              <p className="muted" style={{ marginBottom: 0 }}>
                Suspend and ban need a reason. Upholding pays the reporter 10 karma and charges the
                reported user 20.
              </p>
            </>
          ) : null}

          {error ? <p className="err">{error}</p> : null}
        </div>
      ) : (
        <div className="card">
          <b>Closed</b>
          <p style={{ marginBottom: 4 }}>
            {report.outcome ?? 'Dismissed'} by {report.reviewedBy?.name ?? 'unknown'} on{' '}
            {report.reviewedAt ? new Date(report.reviewedAt).toLocaleString() : '—'}
          </p>
          {report.resolutionNote ? <p className="muted">{report.resolutionNote}</p> : null}
        </div>
      )}
    </>
  );
}
