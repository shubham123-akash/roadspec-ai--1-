import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api, errMsg, streamChat } from '../api.js';

const viewerUrl = (s) => `/viewer/${s.docId}?page=${s.page}&hl=${encodeURIComponent(s.snippet.slice(0, 400))}`;
const openSource = (s) => window.open(viewerUrl(s), '_blank', 'noopener');

function Answer({ msg }) {
  // turn [S2] into links the markdown renderer turns into citation chips
  const text = msg.content.replace(/\[S(\d+)\]/g, (_, n) => `[S${n}](#cite-S${n})`);
  const byId = Object.fromEntries((msg.sources || []).map((s) => [s.id, s]));
  return (
    <div className="prose-answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const s = href?.startsWith('#cite-') ? byId[href.slice(6)] : null;
            if (!href?.startsWith('#cite-')) return <a href={href} className="text-signal underline">{children}</a>;
            if (!s) return <span className="text-xs opacity-60">[{children}]</span>;
            return (
              <button className={`cite ${s.superseded ? 'old' : ''}`} onClick={() => openSource(s)} title={`${s.docName}, page ${s.page}`}>
                {s.docName.length > 22 ? s.docName.slice(0, 22) + '…' : s.docName} · p.{s.page}
              </button>
            );
          },
        }}
      >{text}</ReactMarkdown>
    </div>
  );
}

function Sources({ msg }) {
  if (!msg.sources?.length) return null;
  return (
    <details className="mt-3 text-sm" open={msg.notFound}>
      <summary className="cursor-pointer font-semibold">{msg.notFound ? 'Closest passages' : `Sources (${msg.sources.length})`}</summary>
      <ul className="mt-2 space-y-2">
        {msg.sources.map((s) => (
          <li key={s.id} className="border-l-4 border-marking bg-white p-2">
            <button className="font-semibold text-signal hover:underline text-left" onClick={() => openSource(s)}>
              {s.docName} – page {s.page}
            </button>
            <span className="ml-2 text-xs text-bitumen/70">{s.docType.replace('_', ' ')} · effective {s.effectiveDate}</span>
            {s.superseded && <span className="ml-2 text-xs font-semibold text-red-700">Superseded by {s.supersededBy.join(', ')}</span>}
            <p className="mt-1 text-bitumen/80 line-clamp-3 whitespace-pre-wrap">{s.snippet}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Feedback({ chatId, msg }) {
  const [state, setState] = useState(null); // 'up' | 'down'
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const send = async (rating, text = '') => {
    try { await api.post('/feedback', { chatId, messageId: msg._id, rating, comment: text }); setState(rating); setSent(!!text); }
    catch (e) { alert(errMsg(e)); }
  };
  if (!msg._id) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <button aria-label="Helpful answer" onClick={() => send('up')} className={`px-2 border rounded-sm ${state === 'up' ? 'bg-marking' : 'bg-white'}`}>👍</button>
      <button aria-label="Unhelpful answer" onClick={() => send('down')} className={`px-2 border rounded-sm ${state === 'down' ? 'bg-marking' : 'bg-white'}`}>👎</button>
      {state && !sent && (
        <>
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment (optional)" className="border px-2 py-0.5 rounded-sm w-64" />
          <button onClick={() => send(state, comment)} className="underline">Send</button>
        </>
      )}
      {sent && <span className="text-bitumen/70">Thanks, feedback saved.</span>}
    </div>
  );
}

export default function Chat() {
  const [chats, setChats] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  const loadChats = () => api.get('/chats').then((r) => setChats(r.data));
  useEffect(() => { loadChats(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const open = async (id) => {
    const { data } = await api.get(`/chats/${id}`);
    setChatId(id); setMessages(data.messages);
  };
  const reset = () => { setChatId(null); setMessages([]); };

  const ask = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setInput(''); setBusy(true);
    setMessages((m) => [...m, { role: 'user', content: question }, { role: 'assistant', content: '', sources: [], pending: true }]);
    const patch = (fn) => setMessages((m) => { const c = [...m]; c[c.length - 1] = fn(c[c.length - 1]); return c; });
    let currentChat = chatId;
    try {
      await streamChat({ chatId, question }, {
        meta: (d) => { currentChat = d.chatId; setChatId(d.chatId); },
        token: (d) => patch((a) => ({ ...a, content: a.content + d.t })),
        sources: (d) => patch((a) => ({ ...a, sources: d.sources, notFound: d.notFound })),
        done: (d) => patch((a) => ({ ...a, _id: d.messageId, pending: false })),
        error: (d) => patch((a) => ({ ...a, content: d.message, pending: false, error: true })),
      });
    } catch (err) {
      patch((a) => ({ ...a, content: errMsg(err), pending: false, error: true }));
    } finally {
      setBusy(false); loadChats();
    }
  };

  return (
    <div className="h-full grid grid-cols-[16rem_1fr]">
      <aside className="bg-concrete overflow-y-auto p-3 border-r border-bitumen/20">
        <button onClick={reset} className="w-full bg-asphalt text-white py-2 rounded-sm font-semibold mb-3">New question</button>
        {chats.length === 0 && <p className="text-sm text-bitumen/70">Your conversations will appear here.</p>}
        <ul className="space-y-1">
          {chats.map((c) => (
            <li key={c._id}>
              <button onClick={() => open(c._id)} className={`w-full text-left text-sm px-2 py-1.5 rounded-sm truncate ${c._id === chatId ? 'bg-marking' : 'hover:bg-white'}`}>{c.title}</button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {messages.length === 0 && (
            <div className="max-w-xl mt-16">
              <h2 className="font-display text-4xl font-semibold">What do you need to check?</h2>
              <p className="mt-2 text-bitumen/80">Try “What is the testing frequency for GSB?” Answers come only from the documents in your packages, with page links.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={m._id || i} className={m.role === 'user' ? 'flex justify-end' : ''}>
              <div className={m.role === 'user' ? 'bg-asphalt text-white px-4 py-2 rounded-sm max-w-xl' : `max-w-3xl bg-white border-l-4 ${m.notFound ? 'border-red-600' : m.error ? 'border-red-600' : 'border-asphalt'} px-4 py-3`}>
                {m.role === 'user' ? m.content : (
                  <>
                    {m.pending && !m.content ? <span className="text-bitumen/60">Searching documents…</span> : <Answer msg={m} />}
                    {!m.pending && !m.error && <Sources msg={m} />}
                    {!m.pending && !m.error && <Feedback chatId={chatId} msg={m} />}
                  </>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <form onSubmit={ask} className="p-4 border-t border-bitumen/20 bg-white flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about a specification, circular or contract clause" className="flex-1 border border-bitumen/40 rounded-sm px-3 py-2" aria-label="Your question" />
          <button disabled={busy || !input.trim()} className="bg-marking text-asphalt font-semibold px-5 rounded-sm border border-asphalt disabled:opacity-50">{busy ? 'Answering…' : 'Ask'}</button>
        </form>
      </section>
    </div>
  );
}
