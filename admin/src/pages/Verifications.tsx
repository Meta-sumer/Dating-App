import { useCallback, useEffect, useState } from 'react';

import { api, type VerificationRow } from '../api';

/**
 * Photo verification queue.
 *
 * The whole job is one comparison — the selfie against the profile photos — so
 * the page shows exactly that and nothing else about the account. Oldest first,
 * because someone waiting three days should not sit behind this morning's
 * submissions.
 */
export function Verifications() {
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();

  const load = useCallback(() => {
    setLoading(true);
    setError(undefined);

    return api
      .get<{ verifications: VerificationRow[] }>('/admin/verifications?limit=50')
      .then((res) => setRows(res.verifications))
      .catch(() => setError('Could not load the queue.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(userId: string, approve: boolean) {
    // Rejection needs a reason for the same rationale as a suspension: the next
    // moderator, and any appeal, has no other record of why.
    const reason = approve ? undefined : window.prompt('Why is this being rejected?')?.trim();
    if (!approve && !reason) return;

    setBusy(userId);
    setError(undefined);

    try {
      await api.post(`/admin/verifications/${userId}`, { approve, reason });
      // Drop the row immediately; the server refuses a second decision anyway,
      // but leaving a decided card on screen invites the double click.
      setRows((prev) => prev.filter((r) => r.userId !== userId));
    } catch {
      setError('That decision did not save. Reload and try again.');
      void load();
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <>
      <h2>Photo verification</h2>
      <p className="sub">
        Does the selfie show the same person as the profile photos? Oldest first.
      </p>

      {error ? <p className="err">{error}</p> : null}
      {loading ? <p className="sub">Loading…</p> : null}
      {!loading && rows.length === 0 ? <p className="sub">Nothing waiting.</p> : null}

      <div className="grid">
        {rows.map((row) => (
          <div key={row.userId} className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong>{row.displayName}</strong>
              <span className="sub">{new Date(row.submittedAt).toLocaleDateString()}</span>
            </div>

            <div className="row" style={{ gap: 12, marginTop: 12 }}>
              <figure style={{ margin: 0 }}>
                <figcaption className="sub">Selfie</figcaption>
                {row.selfieUrl ? (
                  <img src={row.selfieUrl} alt="" width={120} height={160} style={IMG} />
                ) : (
                  <span className="sub">missing</span>
                )}
              </figure>

              <figure style={{ margin: 0, flex: 1 }}>
                <figcaption className="sub">Profile photos</figcaption>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  {row.photos.map((url) => (
                    <img key={url} src={url} alt="" width={120} height={160} style={IMG} />
                  ))}
                </div>
              </figure>
            </div>

            <div className="row" style={{ gap: 8, marginTop: 12 }}>
              <button disabled={busy === row.userId} onClick={() => void decide(row.userId, true)}>
                Approve
              </button>
              <button
                className="danger"
                disabled={busy === row.userId}
                onClick={() => void decide(row.userId, false)}
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

const IMG: React.CSSProperties = { objectFit: 'cover', borderRadius: 8 };
