import axios from 'axios';

export const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use((r) => r, (err) => {
  if (err.response?.status === 401 && !location.pathname.startsWith('/login')) {
    localStorage.removeItem('token');
    location.href = '/login';
  }
  return Promise.reject(err);
});
export const errMsg = (e) => e.response?.data?.error || e.message || 'Something went wrong';

/** POST + read Server-Sent Events from fetch (EventSource cannot send POST bodies or auth headers). */
export async function streamChat({ chatId, question }, handlers) {
  const res = await fetch('/api/chats/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
    body: JSON.stringify({ chatId, question }),
  });
  if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const event = /^event: (.+)$/m.exec(raw)?.[1];
      const data = /^data: (.+)$/m.exec(raw)?.[1];
      if (event && data) handlers[event]?.(JSON.parse(data));
    }
  }
}
