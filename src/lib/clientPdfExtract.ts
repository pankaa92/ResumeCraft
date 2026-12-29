/**
 * Extracts readable line-ordered text from digital PDF resumes directly in the
 * browser using pdfjs-dist (dynamically imported so initial load stays tiny).
 * Returns empty text for scanned/image-only PDFs so OCR fallback can take over.
 */
export async function extractPdfTextInBrowser(file: File): Promise<{
  text: string;
  pageCount: number;
}> {
  try {
    const buffer = await file.arrayBuffer();
    const pdfjs = await import('pdfjs-dist/build/pdf.min.mjs');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    if (pdfjs.GlobalWorkerOptions && workerModule?.default) {
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    }

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const doc = await loadingTask.promise;
    const maxPages = Math.min(doc.numPages, 12);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const items = (content.items ?? []) as Array<{
        str?: string;
        transform?: number[];
        hasEOL?: boolean;
      }>;

      // Group items by approximate Y coordinate (top to bottom) to preserve lines
      const lines: Array<{ y: number; parts: Array<{ x: number; text: string }> }> = [];
      for (const item of items) {
        const text = (item.str ?? '').trim();
        if (!text) continue;
        const x = item.transform?.[4] ?? 0;
        const y = item.transform?.[5] ?? 0;
        const existing = lines.find((l) => Math.abs(l.y - y) <= 3.5);
        if (existing) {
          existing.parts.push({ x, text });
        } else {
          lines.push({ y, parts: [{ x, text }] });
        }
      }

      lines.sort((a, b) => b.y - a.y);
      const pageStr = lines
        .map((line) =>
          line.parts
            .sort((a, b) => a.x - b.x)
            .map((p) => p.text)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim()
        )
        .filter(Boolean)
        .join('\n');

      if (pageStr) pageTexts.push(pageStr);
    }

    await doc.destroy?.();
    return {
      text: pageTexts.join('\n\n').trim().slice(0, 20000),
      pageCount: doc.numPages,
    };
  } catch {
    return { text: '', pageCount: 0 };
  }
}
