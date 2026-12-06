import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { errMsg } from '../api.js';

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <section className="bg-asphalt text-white p-10 flex flex-col justify-end border-b-8 md:border-b-0 md:border-r-8 border-marking">
        <h1 className="font-display text-6xl md:text-7xl font-bold leading-none">Find the rule.<br />Cite the page.</h1>
        <p className="mt-4 max-w-md text-concrete">Ask questions about your project specifications, contracts and circulars. Every answer links to the page it came from, and the latest amendment always wins.</p>
      </section>
      <section className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="font-display text-3xl font-semibold">Sign in</h2>
          <label className="block text-sm font-medium">Email
            <input className="mt-1 w-full border border-bitumen/40 rounded-sm px-3 py-2 bg-white" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">Password
            <input className="mt-1 w-full border border-bitumen/40 rounded-sm px-3 py-2 bg-white" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
          <button disabled={busy} className="w-full bg-asphalt text-white py-2 rounded-sm font-semibold hover:bg-bitumen disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </section>
    </div>
  );
}
