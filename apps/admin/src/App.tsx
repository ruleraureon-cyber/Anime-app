import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { RESOURCES, type Role } from './resources';
import { configured, sb } from './supabase';
import { ResourceView } from './ResourceView';

type ProfileRole = 'user' | Role;
const rank = (r: ProfileRole) => (r === 'admin' ? 2 : r === 'editor' ? 1 : 0);

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="login" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError(null);
      const { error } = await sb!.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
      setBusy(false);
    }}>
      <h1>AURA Admin</h1>
      <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="muted">Staff accounts only. Roles are assigned in the database (profiles.role).</p>
    </form>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<ProfileRole | null>(null);
  const [active, setActive] = useState(RESOURCES[0].id);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!sb || !session) { setRole(null); return; }
    sb.from('profiles').select('role').eq('id', session.user.id).single().then(({ data }) => setRole((data?.role as ProfileRole) ?? 'user'));
  }, [session]);

  if (!configured) return <div className="center"><h1>AURA Admin</h1><p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in apps/admin/.env (see .env.example).</p></div>;
  if (!session) return <Login />;
  if (role === null) return <div className="center">Loading…</div>;
  if (rank(role) === 0) {
    return <div className="center"><h1>No access</h1><p>This account isn't a staff account.</p><button onClick={() => sb!.auth.signOut()}>Sign out</button></div>;
  }
  const visible = RESOURCES.filter((r) => rank(role) >= rank(r.minRole));
  const resource = visible.find((r) => r.id === active) ?? visible[0];
  return (
    <div className="layout">
      <nav>
        <h2>AURA <span>Admin</span></h2>
        {visible.map((r) => <button key={r.id} className={r.id === resource.id ? 'active' : ''} onClick={() => setActive(r.id)}>{r.label}</button>)}
        <div className="spacer" />
        <p className="muted small">{session.user.email}<br />Role: {role}</p>
        <button onClick={() => sb!.auth.signOut()}>Sign out</button>
      </nav>
      <main><ResourceView key={resource.id} resource={resource} userId={session.user.id} /></main>
    </div>
  );
}
