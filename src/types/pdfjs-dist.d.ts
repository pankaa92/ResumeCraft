declare module 'pdfjs-dist/build/pdf.min.mjs' {
  export interface PDFPageProxy {
    getTextContent(): Promise<{
      items: Array<{ str?: string; transform?: number[]; hasEOL?: boolean }>;
    }>;
  }

  export interface PDFDocumentProxy {
    numPages: number;
    getPage(pageNumber: number): Promise<PDFPageProxy>;
    destroy?(): Promise<void>;
  }

  export const GlobalWorkerOptions: {
    workerSrc: string;
  };

  export function getDocument(src: {
    data: Uint8Array;
    verbosity?: number;
  }): { promise: Promise<PDFDocumentProxy> };
}
