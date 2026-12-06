import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import 'pdfjs-dist/web/pdf_viewer.css';
import { api, errMsg } from '../api.js';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export default function Viewer() {
  const { docId } = useParams();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const hl = params.get('hl') || '';
  const [pdf, setPdf] = useState(null);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await api.get(`/documents/${docId}/file`, { responseType: 'arraybuffer' });
        const doc = await pdfjs.getDocument({ data }).promise;
        if (alive) setPdf(doc);
        const list = await api.get('/documents');
        setTitle(list.data.find((d) => d._id === docId)?.name || '');
      } catch (e) { setError(e.response?.status === 404 ? 'This document is not available to you.' : errMsg(e)); }
    })();
    return () => { alive = false; };
  }, [docId]);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    (async () => {
      const p = await pdf.getPage(Math.min(page, pdf.numPages));
      const viewport = p.getViewport({ scale: 1.4 });
      const canvas = canvasRef.current;
      canvas.width = viewport.width; canvas.height = viewport.height;
      wrapRef.current.style.width = `${viewport.width}px`;
      wrapRef.current.style.height = `${viewport.height}px`;
      await p.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      if (cancelled) return;

      const container = textRef.current;
      container.innerHTML = '';
      container.style.setProperty('--scale-factor', viewport.scale);
      await new pdfjs.TextLayer({ textContentSource: p.streamTextContent(), container, viewport }).render();

      // highlight the cited passage: spans whose words mostly appear in the cited chunk
      const passage = norm(hl);
      const words = new Set(passage.split(' ').filter((w) => w.length > 2));
      let first = null;
      container.querySelectorAll('span').forEach((span) => {
        const t = norm(span.textContent || '');
        if (t.length < 3) return;
        const ws = t.split(' ').filter((w) => w.length > 2);
        const hit = passage.includes(t) || (ws.length && ws.filter((w) => words.has(w)).length / ws.length >= 0.7);
        if (hit) { span.classList.add('hl'); first ??= span; }
      });
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    })();
    return () => { cancelled = true; };
  }, [pdf, page, hl]);

  const go = (n) => setParams({ page: String(n), hl }, { replace: true });

  if (error) return <p className="p-8 text-red-700" role="alert">{error}</p>;
  return (
    <div className="min-h-screen bg-concrete">
      <div className="sticky top-0 z-10 bg-asphalt text-white flex items-center gap-4 px-4 py-2 border-b-4 border-marking">
        <span className="font-display text-xl font-semibold truncate">{title || 'Document'}</span>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => go(page - 1)} className="px-2 py-1 bg-bitumen rounded-sm disabled:opacity-40">Previous</button>
          <span>Page {page}{pdf ? ` of ${pdf.numPages}` : ''}</span>
          <button disabled={!pdf || page >= pdf.numPages} onClick={() => go(page + 1)} className="px-2 py-1 bg-bitumen rounded-sm disabled:opacity-40">Next</button>
        </div>
      </div>
      <div className="py-6">
        {!pdf && <p className="text-center">Opening document…</p>}
        <div ref={wrapRef} className="pdf-page">
          <canvas ref={canvasRef} />
          <div ref={textRef} className="textLayer" />
        </div>
      </div>
    </div>
  );
}
