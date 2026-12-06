// Page-aware, table-aware chunking. A chunk never crosses a page boundary, so every
// chunk maps to exactly one citable page. Tables are kept whole (or split by rows
// with the header repeated) so a row is never separated from its column names.

export function hardSplit(s, max) {
  const out = [];
  for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max));
  return out;
}

export function splitText(text, { maxChars = 1000, overlap = 150 } = {}) {
  const clean = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  const sentences = clean
    .split(/(?<=[.;:!?])\s+|\n\n+/)
    .map((s) => s.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

  const out = [];
  let cur = [];
  let len = 0;
  for (const s of sentences) {
    for (const p of s.length > maxChars ? hardSplit(s, maxChars) : [s]) {
      if (len + p.length + 1 > maxChars && cur.length) {
        out.push(cur.join(' '));
        const carry = [];
        let cl = 0;
        for (let i = cur.length - 1; i >= 0 && cl + cur[i].length <= overlap; i--) {
          carry.unshift(cur[i]);
          cl += cur[i].length + 1;
        }
        cur = carry;
        len = cl;
      }
      cur.push(p);
      len += p.length + 1;
    }
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}

export function splitTable(md, maxChars = 2000) {
  if (md.length <= maxChars) return [md];
  const rows = md.split('\n');
  const header = rows.slice(0, 2).join('\n');
  const out = [];
  let cur = [];
  let len = header.length;
  for (const r of rows.slice(2)) {
    if (len + r.length + 1 > maxChars && cur.length) {
      out.push(`${header}\n${cur.join('\n')}`);
      cur = [];
      len = header.length;
    }
    cur.push(r);
    len += r.length + 1;
  }
  if (cur.length) out.push(`${header}\n${cur.join('\n')}`);
  return out;
}

/** Clause-style references such as 5.2.1 or 903.4 */
export function extractRefs(text) {
  return [...new Set(text.match(/\b\d{1,4}(?:\.\d{1,3}){1,4}\b/g) || [])].slice(0, 10);
}

export function chunkPage({ page, blocks }, opts = {}) {
  const { maxChars = 1000 } = opts;
  const out = [];
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    for (const t of splitText(buf.join('\n\n'), opts)) out.push({ page, type: 'text', text: t });
    buf = [];
  };
  for (const b of blocks) {
    if (b.type === 'table') {
      flush();
      for (const t of splitTable(b.text, maxChars * 2)) out.push({ page, type: 'table', text: t });
    } else buf.push(b.text);
  }
  flush();
  return out.map((c, index) => ({ ...c, index, refs: extractRefs(c.text) }));
}
