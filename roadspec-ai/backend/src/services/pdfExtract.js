import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { createWorker } from 'tesseract.js';
import { layoutPage } from './layout.js';
import { config } from '../config.js';
import './polyfills.js';

/**
 * Extract per-page blocks from a PDF buffer.
 * - Digital pages: pdf.js text items -> paragraphs + markdown tables.
 * - Scanned pages (almost no text layer): render page to an image and run Tesseract OCR.
 * Returns { pages: [{ page, blocks, ocr }], ocrPages, tablesFound }.
 */
export async function extractPdf(buffer, onProgress = () => {}) {
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0,
  }).promise;

  const pages = [];
  const ocrPages = [];
  let tablesFound = 0;
  let ocr = null;

  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      let blocks = layoutPage(items);
      const chars = blocks.reduce((s, b) => s + b.text.replace(/\s/g, '').length, 0);
      let usedOcr = false;

      if (chars < config.ocrMinChars) {
        ocr ??= await createWorker('eng');
        const viewport = page.getViewport({ scale: 2.5 });
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        const { data } = await ocr.recognize(canvas.toBuffer('image/png'));
        const text = (data.text || '').trim();
        if (text) {
          blocks = [{ type: 'text', text }];
          usedOcr = true;
          ocrPages.push(n);
        }
      }
      tablesFound += blocks.filter((b) => b.type === 'table').length;
      pages.push({ page: n, blocks, ocr: usedOcr });
      page.cleanup();
      await onProgress(n, pdf.numPages);
    }
  } finally {
    if (ocr) await ocr.terminate();
    await pdf.destroy();
  }
  return { pages, ocrPages, tablesFound };
}
