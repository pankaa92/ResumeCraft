import type { PageSize, ResumeRecord } from '../types/resume';

/**
 * Generates and directly downloads a real .pdf file matching A4 or US Letter
 * dimensions. Renders an unscaled offscreen clone so preview zoom levels never
 * shrink or distort the output, and works reliably inside sandboxed iframes
 * where window.print() is blocked.
 */
export async function exportResumeAsPDF(
  pageSize: PageSize,
  filename: string,
  sourceElement?: HTMLElement | null
): Promise<void> {
  const root = sourceElement ?? (document.querySelector('.resume-page-sheet') as HTMLElement | null);
  const target =
    (root?.classList.contains('resume-page-sheet')
      ? root
      : (root?.querySelector('.resume-page-sheet') as HTMLElement | null)) ?? root;

  if (!target) {
    throw new Error('Could not find the resume preview to export. Switch to Preview and try again.');
  }

  // Load PDF dependencies on demand so the main app bundle stays lightweight
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  // Wait for loaded web fonts so typography matches the live preview
  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    await document.fonts.ready.catch(() => undefined);
  }

  const pageWidthMm = pageSize === 'A4' ? 210 : 215.9;
  const pageHeightMm = pageSize === 'A4' ? 297 : 279.4;
  const targetWidthCss = pageSize === 'A4' ? '210mm' : '8.5in';
  const targetMinHeightCss = pageSize === 'A4' ? '297mm' : '11in';

  // Clone into an unscaled offscreen wrapper so zoom transforms never affect capture
  const offscreen = document.createElement('div');
  offscreen.setAttribute('aria-hidden', 'true');
  offscreen.style.position = 'fixed';
  offscreen.style.left = '-10000px';
  offscreen.style.top = '0';
  offscreen.style.width = targetWidthCss;
  offscreen.style.backgroundColor = '#FFFFFF';
  offscreen.style.zIndex = '-1';
  offscreen.style.pointerEvents = 'none';

  const clone = target.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0';
  clone.style.width = targetWidthCss;
  clone.style.minHeight = targetMinHeightCss;
  clone.style.backgroundColor = '#FFFFFF';
  offscreen.appendChild(clone);
  document.body.appendChild(offscreen);

  try {
    // Allow layout & images inside clone to settle
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#FFFFFF',
      logging: false,
      width: clone.offsetWidth,
      height: clone.scrollHeight,
      windowWidth: clone.offsetWidth,
      windowHeight: clone.scrollHeight,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: pageSize === 'A4' ? 'a4' : 'letter',
      compress: true,
    });

    const totalHeightMm = (canvas.height * pageWidthMm) / canvas.width;

    // Avoid generating a nearly empty trailing page from sub-pixel rounding
    if (totalHeightMm <= pageHeightMm + 4) {
      const renderHeightMm = Math.min(totalHeightMm, pageHeightMm);
      const imgData = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidthMm, renderHeightMm, undefined, 'FAST');
    } else {
      // Cleanly slice canvas into page-sized vertical strips
      const pageHeightPx = Math.floor((canvas.width * pageHeightMm) / pageWidthMm);
      let yOffsetPx = 0;
      let pageIndex = 0;

      while (yOffsetPx < canvas.height) {
        const sliceHeightPx = Math.min(pageHeightPx, canvas.height - yOffsetPx);
        // Skip tiny trailing slivers (< 8px)
        if (sliceHeightPx < 8 && pageIndex > 0) break;

        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceHeightPx;
        const ctx = sliceCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            yOffsetPx,
            canvas.width,
            sliceHeightPx,
            0,
            0,
            canvas.width,
            sliceHeightPx
          );
          const sliceImg = sliceCanvas.toDataURL('image/png', 1.0);
          const sliceHeightMm = (sliceHeightPx * pageWidthMm) / canvas.width;
          if (pageIndex > 0) pdf.addPage();
          pdf.addImage(sliceImg, 'PNG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST');
        }
        yOffsetPx += sliceHeightPx;
        pageIndex += 1;
      }
    }

    pdf.save(`${slugify(filename)}.pdf`);
  } finally {
    offscreen.remove();
  }
}

export function exportResumeAsJSON(resume: ResumeRecord): void {
  const blob = new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(resume.title)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportResumePrintHTML(element: HTMLElement | null, title: string, pageSize: PageSize): void {
  if (!element) return;
  const sizeCss = pageSize === 'A4' ? '210mm 297mm' : '8.5in 11in';
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((node) => node.outerHTML)
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  ${styles}
  <style>
    @page { size: ${sizeCss}; margin: 0; }
    body { margin: 0; background: #fff; color: #111827; }
    .print-wrapper { width: ${pageSize === 'A4' ? '210mm' : '8.5in'}; margin: 0 auto; }
  </style>
</head>
<body>
  <div class="print-wrapper">${element.innerHTML}</div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(title)}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCoverLetterAsText(title: string, body: string): void {
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(title)}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'resume'
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
