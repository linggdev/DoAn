import AdmZip from 'adm-zip';
import { DomainError } from '../../shared/domain/domain-error';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_DOCX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024;

const PDF_MIMES = new Set(['application/pdf', 'application/x-pdf']);
const DOCX_CANONICAL_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOCX_ALLOWED_MIMES = new Set([DOCX_CANONICAL_MIME, 'application/octet-stream']);

function throwInvalidFile(): never {
  throw new DomainError(
    'APPLY_INVALID_FILE',
    'Chỉ chấp nhận tệp CV hợp lệ định dạng .PDF hoặc .DOCX (≤ 5MB)',
    400,
  );
}

export function validateResumeBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): { ext: '.pdf' | '.docx'; normalizedMime: string } {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > MAX_RESUME_BYTES) {
    throwInvalidFile();
  }

  const lowerName = (originalName ?? '').trim().toLowerCase();
  const lowerMime = (mimeType ?? '').trim().toLowerCase();

  if (lowerName.endsWith('.pdf')) {
    const hasPdfMagic =
      buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    if (!PDF_MIMES.has(lowerMime) || !hasPdfMagic) {
      throwInvalidFile();
    }
    return { ext: '.pdf', normalizedMime: 'application/pdf' };
  }

  if (lowerName.endsWith('.docx')) {
    const hasZipMagic =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04;
    if (!DOCX_ALLOWED_MIMES.has(lowerMime) || !hasZipMagic) {
      throwInvalidFile();
    }

    let zip: AdmZip;
    try {
      zip = new AdmZip(buffer);
    } catch {
      throwInvalidFile();
    }

    const entries = zip.getEntries();
    if (entries.length > 2000) {
      throwInvalidFile();
    }

    let totalUncompressed = 0;
    let hasContentTypes = false;
    let hasWordDocument = false;

    for (const entry of entries) {
      const rawName = entry.rawEntryName ? entry.rawEntryName.toString('utf8') : entry.entryName;
      if (
        entry.entryName.includes('..') ||
        rawName.includes('..') ||
        entry.entryName.startsWith('/') ||
        entry.entryName.startsWith('\\') ||
        rawName.startsWith('/') ||
        rawName.startsWith('\\')
      ) {
        throwInvalidFile();
      }
      const size = Number(entry.header?.size ?? 0);
      if (!Number.isFinite(size) || size < 0) {
        throwInvalidFile();
      }
      totalUncompressed += size;
      if (totalUncompressed > MAX_DOCX_UNCOMPRESSED_BYTES) {
        throwInvalidFile();
      }
      if (entry.entryName === '[Content_Types].xml') {
        hasContentTypes = true;
      } else if (entry.entryName === 'word/document.xml') {
        hasWordDocument = true;
      }
    }

    if (!hasContentTypes || !hasWordDocument) {
      throwInvalidFile();
    }

    return { ext: '.docx', normalizedMime: DOCX_CANONICAL_MIME };
  }

  throwInvalidFile();
}
