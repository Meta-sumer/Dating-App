import { useState } from 'react';

import { api } from '../api';

interface LoginResponse {
  token: string;
  admin: { id: string; email: string; name: string; role: string };
}

export function Login({ onSignedIn }: { onSignedIn: (token: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setBusy(true);
    try {
      const res = await api.post<LoginResponse>('/admin/auth/login', { email, password });
      onSignedIn(res.token);
    } catch {
      // The server answers the same way for an unknown address and a wrong
      // password, and so does this — naming which one was wrong would confirm
      // whether an admin account exists.
      setError('Those details did not match.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form onSubmit={(e) => void submit(e)}>
        <div>
          <h2>NÉHO admin</h2>
          <p className="sub">Console sign-in. Sessions last 30 minutes.</p>
        </div>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="username"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          required
        />

        {error ? <p className="err">{error}</p> : null}

        <button className="action primary" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
