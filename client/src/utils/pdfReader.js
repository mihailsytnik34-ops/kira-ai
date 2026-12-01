// Dynamic on-demand PDF text extractor using pdfjs-dist (supports Russian/Unicode PDFs)
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function extractTextFromPdfBlob(blob, maxPages = 25) {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = Math.min(pdf.numPages, maxPages);

  const chunks = [];
  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) {
      chunks.push(`--- Страница ${i} ---\n${pageText}`);
    }
  }

  if (pdf.numPages > maxPages) {
    chunks.push(`\n(Показаны первые ${maxPages} из ${pdf.numPages} страниц)`);
  }

  return chunks.join('\n\n') || '(В этом PDF не найден текстовый слой — возможно, это отсканированные картинки)';
}
