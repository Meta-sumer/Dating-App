import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';

import { api, getToken, setToken, type Me } from './api';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { ReportDetailPage } from './pages/ReportDetail';
import { Reports } from './pages/Reports';
import { UserDetailPage } from './pages/UserDetail';
import { Admins } from './pages/Admins';
import { Audit } from './pages/Audit';
import { Users } from './pages/Users';
import { Verifications } from './pages/Verifications';

export function App() {
  // Read once into state so signing in or out re-renders the shell. There is no
  // refresh token, so this is the whole session model.
  const [token, setSession] = useState<string | null>(getToken());
  // The role is not in the token payload the console can read, so it is asked
  // for once per session and used only to hide what would 403 anyway.
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    if (!token) {
      setMe(null);
      return;
    }
    void api.get<Me>('/admin/me').then(setMe).catch(() => setMe(null));
  }, [token]);

  if (!token) {
    return (
      <Login
        onSignedIn={(next) => {
          setToken(next);
          setSession(next);
        }}
      />
    );
  }

  return (
    <div className="shell">
      <Sidebar
        role={me?.role ?? null}
        onSignOut={() => {
          setToken(null);
          setSession(null);
        }}
      />
      <main className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/reports" replace />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/reports/:id" element={<ReportDetailPage />} />
          <Route path="/users" element={<Users />} />
          <Route path="/users/:id" element={<UserDetailPage />} />
          <Route path="/verifications" element={<Verifications />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/admins" element={<Admins meId={me?.adminId ?? null} />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/reports" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Sidebar({ role, onSignOut }: { role: Me['role'] | null; onSignOut: () => void }) {
  const navigate = useNavigate();

  return (
    <nav className="side">
      <h1>NÉHO ADMIN</h1>
      <NavLink to="/reports" className={({ isActive }) => (isActive ? 'on' : '')}>
        Moderation queue
      </NavLink>
      <NavLink to="/verifications" className={({ isActive }) => (isActive ? 'on' : '')}>
        Photo verification
      </NavLink>
      <NavLink to="/users" className={({ isActive }) => (isActive ? 'on' : '')}>
        Users
      </NavLink>
      <NavLink to="/audit" className={({ isActive }) => (isActive ? 'on' : '')}>
        Audit trail
      </NavLink>
      <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'on' : '')}>
        Dashboard
      </NavLink>

      {/* Hidden rather than shown-and-rejected. The server enforces the role, so
          this only spares a moderator a link that would 403. */}
      {role === 'ADMIN' ? (
        <NavLink to="/admins" className={({ isActive }) => (isActive ? 'on' : '')}>
          Operators
        </NavLink>
      ) : null}

      <div className="spacer" />

      <button
        type="button"
        onClick={() => {
          onSignOut();
          navigate('/');
        }}
      >
        Sign out
      </button>
    </nav>
  );
}
