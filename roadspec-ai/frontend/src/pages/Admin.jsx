import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '../api.js';

const TYPES = ['specification', 'circular', 'contract', 'quality_manual', 'meeting_minutes', 'drawing_note', 'other'];
const badge = { queued: 'bg-concrete', processing: 'bg-marking', indexed: 'bg-green-200', failed: 'bg-red-200', superseded: 'bg-concrete line-through' };
const input = 'w-full border border-bitumen/40 rounded-sm px-2 py-1.5 bg-white';

function Documents({ packages }) {
  const [docs, setDocs] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'specification', packageId: '', effectiveDate: '', amends: [], replacesId: '' });
  const [file, setFile] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = useCallback(() => api.get('/documents').then((r) => setDocs(r.data)), []);
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setMsg('Choose a PDF first.');
    const fd = new FormData();
    fd.append('file', file);
    Object.entries({ ...form, amends: form.amends.join(',') }).forEach(([k, v]) => v && fd.append(k, v));
    setBusy(true); setMsg('');
    try {
      await api.post('/documents', fd);
      setMsg('Uploaded. Indexing has started.');
      setFile(null); e.target.reset(); setForm((f) => ({ ...f, name: '', amends: [], replacesId: '' })); load();
    } catch (err) { setMsg(errMsg(err)); } finally { setBusy(false); }
  };
  const act = async (fn) => { try { await fn(); load(); } catch (err) { setMsg(errMsg(err)); } };
  const replacing = (id) => {
    const d = docs.find((x) => x._id === id);
    setForm((f) => ({ ...f, replacesId: id, name: d?.name || f.name, type: d?.type || f.type, packageId: d?.packageId?._id || f.packageId }));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="bg-white border-l-4 border-marking p-4 grid md:grid-cols-3 gap-3">
        <h3 className="md:col-span-3 font-display text-2xl font-semibold">{form.replacesId ? 'Upload replacement version' : 'Upload a document'}</h3>
        <label className="text-sm font-medium">PDF file<input type="file" accept="application/pdf" required onChange={(e) => setFile(e.target.files[0])} className={input} /></label>
        <label className="text-sm font-medium">Document name<input required value={form.name} onChange={set('name')} className={input} placeholder="e.g. Technical Specification" /></label>
        <label className="text-sm font-medium">Type
          <select value={form.type} onChange={set('type')} className={input}>{TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select>
        </label>
        <label className="text-sm font-medium">Package
          <select required value={form.packageId} onChange={set('packageId')} className={input}><option value="">Select package</option>{packages.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>
        </label>
        <label className="text-sm font-medium">Effective date<input type="date" required value={form.effectiveDate} onChange={set('effectiveDate')} className={input} /></label>
        <label className="text-sm font-medium">Replaces existing document
          <select value={form.replacesId} onChange={(e) => (e.target.value ? replacing(e.target.value) : setForm((f) => ({ ...f, replacesId: '' })))} className={input}>
            <option value="">None (new document)</option>{docs.filter((d) => d.isActive).map((d) => <option key={d._id} value={d._id}>{d.name} (v{d.version})</option>)}
          </select>
        </label>
        <label className="text-sm font-medium md:col-span-3">This document amends (hold Ctrl/Cmd to pick several)
          <select multiple value={form.amends} onChange={(e) => setForm((f) => ({ ...f, amends: [...e.target.selectedOptions].map((o) => o.value) }))} className={`${input} h-20`}>
            {docs.filter((d) => d.isActive).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </label>
        <div className="md:col-span-3 flex items-center gap-3">
          <button disabled={busy} className="bg-asphalt text-white px-4 py-2 rounded-sm font-semibold disabled:opacity-60">{busy ? 'Uploading…' : 'Upload and index'}</button>
          {form.replacesId && <button type="button" className="underline text-sm" onClick={() => setForm((f) => ({ ...f, replacesId: '' }))}>Cancel replacement</button>}
          {msg && <span role="status" className="text-sm">{msg}</span>}
        </div>
      </form>

      <div className="overflow-x-auto bg-white">
        <table className="w-full text-sm">
          <thead className="bg-asphalt text-white text-left"><tr>{['Document', 'Type', 'Package', 'Effective', 'Ver.', 'Status', 'Pages / OCR / Tables', ''].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {docs.length === 0 && <tr><td colSpan={8} className="p-4 text-bitumen/70">No documents yet. Upload your first PDF above.</td></tr>}
            {docs.map((d) => (
              <tr key={d._id} className="border-t border-concrete">
                <td className="px-3 py-2 font-medium">{d.name}{d.amends?.length > 0 && <span className="block text-xs text-bitumen/70">amends {d.amends.length} document(s)</span>}</td>
                <td className="px-3 py-2">{d.type.replace('_', ' ')}</td>
                <td className="px-3 py-2">{d.packageId?.name}</td>
                <td className="px-3 py-2">{d.effectiveDate?.slice(0, 10)}</td>
                <td className="px-3 py-2">v{d.version}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded-sm ${badge[d.status]}`}>{d.status}{d.status === 'processing' ? ` ${d.progress}%` : ''}</span>
                  {d.error && <span className="block text-xs text-red-700 max-w-xs">{d.error}</span>}
                </td>
                <td className="px-3 py-2">{d.pagesTotal ?? '–'} / {d.ocrPages?.length ?? 0} / {d.tablesFound ?? 0}</td>
                <td className="px-3 py-2 whitespace-nowrap space-x-3">
                  <a className="text-signal underline" href={`/viewer/${d._id}?page=1`} target="_blank" rel="noreferrer">Open</a>
                  <button className="underline" onClick={() => act(() => api.post(`/documents/${d._id}/reindex`))}>Re-index</button>
                  <button className="underline text-red-700" onClick={() => confirm(`Delete "${d.name}" and its index?`) && act(() => api.delete(`/documents/${d._id}`))}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function People({ packages, reloadPackages }) {
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [u, setU] = useState({ name: '', email: '', password: '', role: 'engineer', packages: [] });
  const [pkg, setPkg] = useState('');
  const load = () => api.get('/users').then((r) => setUsers(r.data));
  useEffect(() => { load(); }, []);

  const addUser = async (e) => {
    e.preventDefault();
    try { await api.post('/users', u); setU({ name: '', email: '', password: '', role: 'engineer', packages: [] }); setMsg('User created.'); load(); }
    catch (err) { setMsg(errMsg(err)); }
  };
  const addPkg = async (e) => {
    e.preventDefault();
    try { await api.post('/packages', { name: pkg }); setPkg(''); reloadPackages(); setMsg('Package created.'); } catch (err) { setMsg(errMsg(err)); }
  };
  const setUserPkgs = async (id, sel) => { await api.patch(`/users/${id}/packages`, { packages: sel }); load(); };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <form onSubmit={addPkg} className="bg-white border-l-4 border-marking p-4 flex gap-2 items-end">
          <label className="flex-1 text-sm font-medium">New package<input required value={pkg} onChange={(e) => setPkg(e.target.value)} className={input} placeholder="e.g. Package C – Interchange" /></label>
          <button className="bg-asphalt text-white px-4 py-2 rounded-sm font-semibold">Add package</button>
        </form>
        <form onSubmit={addUser} className="bg-white border-l-4 border-marking p-4 grid grid-cols-2 gap-3">
          <h3 className="col-span-2 font-display text-2xl font-semibold">Add a user</h3>
          <label className="text-sm font-medium">Name<input required value={u.name} onChange={(e) => setU({ ...u, name: e.target.value })} className={input} /></label>
          <label className="text-sm font-medium">Email<input required type="email" value={u.email} onChange={(e) => setU({ ...u, email: e.target.value })} className={input} /></label>
          <label className="text-sm font-medium">Password (8+ characters)<input required type="password" minLength={8} value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} className={input} /></label>
          <label className="text-sm font-medium">Role<select value={u.role} onChange={(e) => setU({ ...u, role: e.target.value })} className={input}><option value="engineer">Engineer</option><option value="admin">Admin</option></select></label>
          <label className="col-span-2 text-sm font-medium">Packages they can read
            <select multiple value={u.packages} onChange={(e) => setU({ ...u, packages: [...e.target.selectedOptions].map((o) => o.value) })} className={`${input} h-20`}>{packages.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>
          </label>
          <button className="col-span-2 bg-asphalt text-white py-2 rounded-sm font-semibold">Create user</button>
        </form>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </div>
      <div className="bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-asphalt text-white text-left"><tr><th className="px-3 py-2">User</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Packages (select to change)</th></tr></thead>
          <tbody>{users.map((x) => (
            <tr key={x._id} className="border-t border-concrete align-top">
              <td className="px-3 py-2">{x.name}<span className="block text-xs text-bitumen/70">{x.email}</span></td>
              <td className="px-3 py-2">{x.role}</td>
              <td className="px-3 py-2">{x.role === 'admin' ? 'All packages' : (
                <select multiple className={`${input} h-16`} value={x.packages.map((p) => p._id)} onChange={(e) => setUserPkgs(x._id, [...e.target.selectedOptions].map((o) => o.value))}>
                  {packages.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>)}</td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}

function FeedbackList() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/feedback').then((r) => setRows(r.data)); }, []);
  if (!rows.length) return <p className="text-bitumen/70">No feedback yet. Ratings from engineers will show up here.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((f) => (
        <li key={f._id} className={`bg-white border-l-4 p-3 ${f.rating === 'up' ? 'border-green-600' : 'border-red-600'}`}>
          <p className="text-xs text-bitumen/70">{f.userId?.name} · {new Date(f.createdAt).toLocaleString()} · {f.rating === 'up' ? 'Helpful' : 'Not helpful'}</p>
          <p className="font-semibold mt-1">{f.question}</p>
          <p className="text-sm text-bitumen/80 line-clamp-3 whitespace-pre-wrap">{f.answer}</p>
          {f.comment && <p className="mt-1 text-sm italic">“{f.comment}”</p>}
        </li>
      ))}
    </ul>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('documents');
  const [packages, setPackages] = useState([]);
  const loadPackages = () => api.get('/packages').then((r) => setPackages(r.data));
  useEffect(() => { loadPackages(); }, []);
  const tabs = [['documents', 'Documents'], ['people', 'Users and packages'], ['feedback', 'Feedback']];
  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex gap-2 mb-5" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-4 py-1.5 font-display text-xl rounded-sm ${tab === k ? 'bg-asphalt text-white' : 'bg-concrete hover:bg-white'}`}>{l}</button>
        ))}
      </div>
      {tab === 'documents' && <Documents packages={packages} />}
      {tab === 'people' && <People packages={packages} reloadPackages={loadPackages} />}
      {tab === 'feedback' && <FeedbackList />}
    </div>
  );
}
