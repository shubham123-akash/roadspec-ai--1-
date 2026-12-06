// Turns pdf.js text items into reading-order blocks: paragraphs and tables.
// Tables are detected from geometry: consecutive lines whose text splits into
// >= MIN_TABLE_COLS cells separated by wide horizontal gaps.
export const LINE_TOL = 3;
export const CELL_GAP = 10;
export const MIN_TABLE_ROWS = 2;
export const MIN_TABLE_COLS = 3;

export function itemsToLines(items) {
  const words = items
    .filter((i) => i.str && i.str.trim())
    .map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: i.height || 10 }));
  words.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - w.y) <= LINE_TOL) last.items.push(w);
    else lines.push({ y: w.y, items: [w] });
  }
  return lines.map((l) => {
    l.items.sort((a, b) => a.x - b.x);
    const cells = [];
    for (const it of l.items) {
      const cur = cells[cells.length - 1];
      const gap = cur ? it.x - cur.xEnd : Infinity;
      if (cur && gap <= CELL_GAP) {
        cur.text += gap < 0.5 || cur.text.endsWith(' ') || it.s.startsWith(' ') ? it.s : ' ' + it.s;
        cur.xEnd = it.x + it.w;
      } else cells.push({ text: it.s, x: it.x, xEnd: it.x + it.w });
    }
    cells.forEach((c) => (c.text = c.text.replace(/\s+/g, ' ').trim()));
    return {
      y: l.y,
      h: Math.max(...l.items.map((i) => i.h)),
      cells,
      text: cells.map((c) => c.text).join(' '),
    };
  });
}

export function toMarkdownTable(rows) {
  const cols = Math.max(...rows.map((r) => r.length));
  const pad = (r) => Array.from({ length: cols }, (_, i) => (r[i] ?? '').replace(/\|/g, '\\|'));
  const line = (r) => `| ${pad(r).join(' | ')} |`;
  return [line(rows[0]), `| ${Array(cols).fill('---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}

export function layoutPage(items) {
  const lines = itemsToLines(items);
  const blocks = [];
  let textBuf = [];
  let tableBuf = [];
  let prevY = null;

  const flushText = () => {
    const t = textBuf.join('\n').trim();
    if (t) blocks.push({ type: 'text', text: t });
    textBuf = [];
  };
  const flushTable = () => {
    if (tableBuf.length >= MIN_TABLE_ROWS) {
      flushText();
      blocks.push({ type: 'table', text: toMarkdownTable(tableBuf.map((l) => l.cells.map((c) => c.text))) });
    } else {
      tableBuf.forEach((l) => textBuf.push(l.text));
    }
    tableBuf = [];
  };

  for (const line of lines) {
    if (line.cells.length >= MIN_TABLE_COLS) {
      tableBuf.push(line);
    } else {
      flushTable();
      if (prevY !== null && prevY - line.y > line.h * 2) textBuf.push('');
      textBuf.push(line.text);
    }
    prevY = line.y;
  }
  flushTable();
  flushText();
  return blocks;
}
