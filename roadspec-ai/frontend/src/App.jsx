import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Chat from './pages/Chat.jsx';
import Admin from './pages/Admin.jsx';
import Viewer from './pages/Viewer.jsx';

function Shell({ children }) {
  const { user, logout } = useAuth();
  const link = ({ isActive }) =>
    `px-3 py-1.5 rounded-sm font-display text-lg tracking-wide ${isActive ? 'bg-marking text-asphalt' : 'text-concrete hover:text-white'}`;
  return (
    <div className="h-screen flex flex-col">
      <header className="bg-asphalt flex items-center gap-6 px-5 py-2 border-b-4 border-marking">
        <span className="font-display text-2xl font-bold text-white tracking-wide">RoadSpec AI</span>
        <nav className="flex gap-1">
          <NavLink to="/" end className={link}>Ask</NavLink>
          {user.role === 'admin' && <NavLink to="/admin" className={link}>Documents</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm text-concrete">
          <span>{user.name} <span className="opacity-60">({user.role})</span></span>
          <button onClick={logout} className="underline hover:text-white">Sign out</button>
        </div>
      </header>
      <main className="flex-1 min-h-0">{children}</main>
    </div>
  );
}

function Private({ children, admin }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="p-8">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Private><Shell><Chat /></Shell></Private>} />
      <Route path="/admin" element={<Private admin><Shell><Admin /></Shell></Private>} />
      <Route path="/viewer/:docId" element={<Private><Viewer /></Private>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
