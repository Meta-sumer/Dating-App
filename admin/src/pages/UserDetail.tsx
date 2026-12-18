import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { api, type AdminAction, type UserDetail } from '../api';

type Action = 'SUSPEND' | 'UNSUSPEND' | 'BAN' | 'RESTORE' | 'SIGN_OUT';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<UserDetail | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    if (!id) return;
    api
      .get<{ user: UserDetail }>(`/admin/users/${id}`)
      .then((res) => setUser(res.user))
      .catch(() => setError('Could not load this user.'));
  }, [id]);

  useEffect(load, [load]);

  async function act(action: Action) {
    setBusy(true);
    setError(undefined);
    try {
      const res = await api.post<{ user: UserDetail }>(`/admin/users/${id}/action`, {
        action,
        reason: reason.trim() || undefined,
      });
      setUser(res.user);
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not go through.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !user) return <p className="err">{error}</p>;
  if (!user) return <p className="muted">Loading…</p>;

  const banned = user.deletedAt !== null;
  const suspended = user.profile?.isVisible === false;
  const needsReason = !reason.trim();

  return (
    <>
      <Link to="/users" className="muted">
        ← Back to users
      </Link>

      <h2 style={{ marginTop: 12 }}>{user.profile?.displayName ?? 'No profile'}</h2>
      <p className="sub">
        {user.phone}
        {user.email ? ` · ${user.email}` : ''} · joined{' '}
        {new Date(user.createdAt).toLocaleDateString()}
      </p>

      <div className="grid" style={{ marginBottom: 16 }}>
        <div className="card stat">
          <b>{user.karmaBalance}</b>
          <span>Karma balance</span>
        </div>
        <div className="card stat">
          <b>{user.reportsAgainst}</b>
          <span>Reports against</span>
        </div>
        <div className="card stat">
          <b>{user.reportsMade}</b>
          <span>Reports made</span>
        </div>
        <div className="card stat">
          <b>{user.blocksAgainst}</b>
          <span>Blocked by</span>
        </div>
        <div className="card stat">
          <b>{user.subscription?.tier ?? 'FREE'}</b>
          <span>{user.subscription?.status ?? 'no subscription'}</span>
        </div>
      </div>

      {user.profile?.photos.length ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <b>Photos</b>
          <div className="photos" style={{ marginTop: 10 }}>
            {user.profile.photos.map((photo) => (
              <img key={photo.id} src={photo.url} alt="" />
            ))}
          </div>
        </div>
      ) : null}

      {user.profile?.bio ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <b>Bio</b>
          {/* Read-only. Editing someone's profile from here would be
              impersonation, not moderation. */}
          <p style={{ marginBottom: 0 }}>{user.profile.bio}</p>
        </div>
      ) : null}

      <div className="card">
        <b>Actions</b>
        <p className="muted">
          State: {banned ? 'banned' : suspended ? 'suspended' : 'active'}. Suspending and banning
          need a reason.
        </p>

        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason"
          rows={2}
        />

        <div className="row" style={{ marginTop: 10 }}>
          {suspended ? (
            <button className="action" type="button" disabled={busy} onClick={() => void act('UNSUSPEND')}>
              Unsuspend
            </button>
          ) : (
            <button
              className="action"
              type="button"
              disabled={busy || needsReason || banned}
              onClick={() => void act('SUSPEND')}
            >
              Suspend
            </button>
          )}

          {banned ? (
            <button className="action" type="button" disabled={busy} onClick={() => void act('RESTORE')}>
              Restore
            </button>
          ) : (
            <button
              className="action danger"
              type="button"
              disabled={busy || needsReason}
              onClick={() => void act('BAN')}
            >
              Ban
            </button>
          )}

          <button className="action" type="button" disabled={busy} onClick={() => void act('SIGN_OUT')}>
            Force sign-out
          </button>
        </div>

        {error ? <p className="err">{error}</p> : null}
      </div>

      <History userId={id ?? null} refreshKey={user.deletedAt ?? user.profile?.isVisible} />
    </>
  );
}

/**
 * What the console has already done to this account.
 *
 * Shown here rather than only on the audit page because this is where the
 * question gets asked — before suspending someone it matters whether a colleague
 * already warned them, and why.
 */
function History({ userId, refreshKey }: { userId: string | null; refreshKey: unknown }) {
  const [rows, setRows] = useState<AdminAction[]>([]);

  useEffect(() => {
    if (!userId) return;
    void api
      .get<{ actions: AdminAction[] }>(`/admin/actions?subjectType=user&subjectId=${userId}&limit=25`)
      .then((res) => setRows(res.actions))
      .catch(() => setRows([]));
    // Re-read after an action lands, so the row just written appears.
  }, [userId, refreshKey]);

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3>Console history</h3>
      {rows.length === 0 ? (
        <p className="sub">Nothing has been done to this account from the console.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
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
                <td className="sub">{row.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
