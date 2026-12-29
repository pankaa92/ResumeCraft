import crypto from 'crypto';
import fs from 'fs';
import mammoth from 'mammoth';
import path from 'path';
import { PDFParse, PasswordException, InvalidPDFException } from 'pdf-parse';
import WordExtractor from 'word-extractor';

export type SupportedExt = 'pdf' | 'docx' | 'doc';

export interface ParsedDocumentResult {
  ext: SupportedExt;
  mimeType: string;
  extractedText: string;
  pageCount: number;
  needsOcr: boolean;
  isLikelyScanned: boolean;
  warnings: string[];
}

export const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');

export function getMaxUploadBytes(): number {
  const envMb = Number(process.env.MAX_RESUME_UPLOAD_MB);
  const mb = Number.isFinite(envMb) && envMb >= 1 && envMb <= 50 ? envMb : 10;
  return Math.floor(mb * 1024 * 1024);
}

export function getMaxUploadMb(): number {
  return Math.round(getMaxUploadBytes() / (1024 * 1024));
}

function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function sanitizeDisplayFilename(rawName: string): string {
  const base = path.basename(rawName || 'resume.pdf');
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 140) || 'resume';
}

export function detectFileFormat(buffer: Buffer, originalName: string): { ext: SupportedExt; mimeType: string } | null {
  if (!buffer || buffer.length < 8) return null;

  const lowerExt = path.extname(originalName || '').toLowerCase();
  const isPdfMagic = buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZipMagic = buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05);
  const isOleMagic =
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1;

  if (isPdfMagic) {
    return { ext: 'pdf', mimeType: 'application/pdf' };
  }
  if (isZipMagic && (lowerExt === '.docx' || lowerExt === '' || lowerExt === '.doc')) {
    return {
      ext: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  if (isOleMagic && (lowerExt === '.doc' || lowerExt === '')) {
    return { ext: 'doc', mimeType: 'application/msword' };
  }
  return null;
}

export class DocumentValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function parseResumeBuffer(
  buffer: Buffer,
  originalName: string
): Promise<ParsedDocumentResult> {
  const detected = detectFileFormat(buffer, originalName);
  if (!detected) {
    throw new DocumentValidationError(
      'Unsupported or corrupted file format. Please upload a valid PDF, DOCX, or DOC resume file.',
      415
    );
  }

  const warnings: string[] = [];

  if (detected.ext === 'pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const rawText = (result.text ?? '').replace(/\u0000/g, '').trim();
      const pageCount = result.total || 1;
      const meaningfulChars = rawText.replace(/\s+/g, '').length;
      const isLikelyScanned = meaningfulChars < 80;
      if (isLikelyScanned) {
        warnings.push(
          'This PDF contains very little selectable text and appears to be scanned or image-based. Enable OCR with AI consent to read the document.'
        );
      }
      return {
        ext: 'pdf',
        mimeType: detected.mimeType,
        extractedText: rawText,
        pageCount,
        needsOcr: isLikelyScanned,
        isLikelyScanned,
        warnings,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        err instanceof PasswordException ||
        /password|encrypted|need password/i.test(msg)
      ) {
        throw new DocumentValidationError(
          'This PDF is password-protected or encrypted. Please remove password protection and re-upload an unlocked copy.',
          422
        );
      }
      if (err instanceof InvalidPDFException || /invalid pdf|corrupt/i.test(msg)) {
        throw new DocumentValidationError(
          'This PDF appears damaged or incomplete. Try exporting a fresh PDF or uploading a DOCX version.',
          422
        );
      }
      throw new DocumentValidationError(
        `Unable to read PDF content: ${msg.slice(0, 140)}`,
        422
      );
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  if (detected.ext === 'docx') {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value ?? '').replace(/\u0000/g, '').trim();
      if (text.length < 15) {
        throw new DocumentValidationError(
          'No readable text was found inside this DOCX file. If it contains only scanned images, export it as a PDF and run OCR.',
          422
        );
      }
      if (result.messages?.length) {
        warnings.push('Some complex DOCX formatting elements were flattened to plain text during extraction.');
      }
      return {
        ext: 'docx',
        mimeType: detected.mimeType,
        extractedText: text,
        pageCount: Math.max(1, Math.ceil(text.length / 2600)),
        needsOcr: false,
        isLikelyScanned: false,
        warnings,
      };
    } catch (err: unknown) {
      if (err instanceof DocumentValidationError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/encrypt|password|corrupted|end of central directory/i.test(msg)) {
        throw new DocumentValidationError(
          'This DOCX file appears encrypted or corrupted. Please save an unlocked .docx copy in Word or Google Docs and try again.',
          422
        );
      }
      throw new DocumentValidationError(`Unable to parse DOCX file: ${msg.slice(0, 140)}`, 422);
    }
  }

  // Legacy .doc (OLE2 binary Word 97-2003)
  try {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    const body = (doc.getBody() ?? '').trim();
    const headers = (doc.getHeaders({ includeFooters: true }) ?? '').trim();
    const text = [headers, body].filter(Boolean).join('\n\n').replace(/\u0000/g, '').trim();
    if (text.length < 15) {
      throw new DocumentValidationError(
        'No readable text was found inside this legacy .doc file. Try resaving it as .docx or PDF.',
        422
      );
    }
    return {
      ext: 'doc',
      mimeType: detected.mimeType,
      extractedText: text,
      pageCount: Math.max(1, Math.ceil(text.length / 2600)),
      needsOcr: false,
      isLikelyScanned: false,
      warnings: ['Legacy .doc parsed cleanly. Check dates and bullet ordering during verification.'],
    };
  } catch (err: unknown) {
    if (err instanceof DocumentValidationError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    if (/encrypt|password/i.test(msg)) {
      throw new DocumentValidationError(
        'This DOC file is password-protected. Please unlock it and re-upload.',
        422
      );
    }
    throw new DocumentValidationError(
      'Unable to parse legacy .doc file. Resave it as .docx or PDF and try again.',
      422
    );
  }
}

export function saveOriginalUpload(buffer: Buffer, ext: SupportedExt): {
  storedName: string;
  sha256: string;
} {
  ensureUploadDir();
  const safeExt = ext === 'pdf' || ext === 'docx' || ext === 'doc' ? ext : 'bin';
  const storedName = `${crypto.randomUUID()}.${safeExt}`;
  const targetPath = path.resolve(UPLOAD_DIR, storedName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid upload storage path.');
  }
  fs.writeFileSync(targetPath, buffer);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { storedName, sha256 };
}

export function resolveStoredUploadPath(storedName: string): string | null {
  const cleanName = path.basename(storedName || '');
  if (!/^[0-9a-f\-]{36}\.(pdf|docx|doc)$/i.test(cleanName)) {
    return null;
  }
  const resolved = path.resolve(UPLOAD_DIR, cleanName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}

export function deleteStoredUpload(storedName: string): void {
  const resolved = resolveStoredUploadPath(storedName);
  if (resolved) {
    fs.unlinkSync(resolved);
  }
}
