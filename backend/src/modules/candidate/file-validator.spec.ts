import AdmZip from 'adm-zip';
import {
  MAX_DOCX_UNCOMPRESSED_BYTES,
  MAX_RESUME_BYTES,
  validateResumeBuffer,
} from './file-validator';

function buildDocxBuffer(entries: Array<{ name: string; content: Buffer | string }>): Buffer {
  const zip = new AdmZip();
  for (const e of entries) {
    zip.addFile(e.name, Buffer.isBuffer(e.content) ? e.content : Buffer.from(e.content, 'utf8'));
  }
  return zip.toBuffer();
}

describe('Task 5 — CV File Magic Bytes & Anti-Zip-Bomb Validator', () => {
  it('chấp nhận tệp .pdf hợp lệ có magic bytes %PDF- và MIME application/pdf', () => {
    const pdfBuf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF', 'ascii');
    const res = validateResumeBuffer(pdfBuf, 'Nguyen_Van_A_CV.pdf', 'application/pdf');
    expect(res).toEqual({ ext: '.pdf', normalizedMime: 'application/pdf' });
  });

  it('chấp nhận tệp .docx hợp lệ (ZIP có [Content_Types].xml & word/document.xml)', () => {
    const docxBuf = buildDocxBuffer([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'word/document.xml', content: '<w:document><w:body>CV</w:body></w:document>' },
    ]);
    const docxMime =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    expect(validateResumeBuffer(docxBuf, 'resume.docx', docxMime)).toEqual({
      ext: '.docx',
      normalizedMime: docxMime,
    });

    // Cho phép application/octet-stream chỉ khi cấu trúc ZIP DOCX hợp lệ
    expect(validateResumeBuffer(docxBuf, 'resume.DOCX', 'application/octet-stream')).toEqual({
      ext: '.docx',
      normalizedMime: docxMime,
    });
  });

  it('từ chối evil.html giả mạo MIME application/pdf với 400 APPLY_INVALID_FILE', () => {
    const htmlBuf = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    expect(() =>
      validateResumeBuffer(htmlBuf, 'evil.html', 'application/pdf'),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });

  it('từ chối fake.pdf thiếu magic bytes %PDF- với 400 APPLY_INVALID_FILE', () => {
    const fakePdf = Buffer.from('<script>alert("xss")</script>', 'utf8');
    expect(() =>
      validateResumeBuffer(fakePdf, 'fake.pdf', 'application/pdf'),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });

  it('từ chối ZIP giả danh .docx nhưng thiếu word/document.xml hoặc [Content_Types].xml', () => {
    const incompleteZip = buildDocxBuffer([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'evil.txt', content: 'not a real docx' },
    ]);
    expect(() =>
      validateResumeBuffer(
        incompleteZip,
        'fake.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });

  it('từ chối tệp vượt quá giới hạn 5MB (MAX_RESUME_BYTES) và tệp rỗng', () => {
    const oversized = Buffer.alloc(MAX_RESUME_BYTES + 1, 0x41);
    oversized.write('%PDF-', 0, 'ascii');
    expect(() =>
      validateResumeBuffer(oversized, 'huge.pdf', 'application/pdf'),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));

    expect(() =>
      validateResumeBuffer(Buffer.alloc(0), 'empty.pdf', 'application/pdf'),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });

  it('chặn Zip Bomb .docx có dung lượng giải nén > 20MB (MAX_DOCX_UNCOMPRESSED_BYTES)', () => {
    const bombContent = Buffer.alloc(MAX_DOCX_UNCOMPRESSED_BYTES + 1024 * 1024, 'A');
    const bombZip = buildDocxBuffer([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'word/document.xml', content: bombContent },
    ]);
    // Nén cực nhỏ (< 5MB) nhưng giải nén > 20MB
    expect(bombZip.length).toBeLessThan(MAX_RESUME_BYTES);

    expect(() =>
      validateResumeBuffer(
        bombZip,
        'bomb.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });

  it('Fix Round 1: chặn Zip Slip (entry chứa "..") và ZIP chứa > 2000 entries', () => {
    const rawZip = buildDocxBuffer([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'word/document.xml', content: '<w:document/>' },
      { name: 'xx/evil.xml', content: 'pwned' },
    ]);
    // Tạo buffer ZIP Zip-Slip thật (AdmZip.addFile tự lọc '../', nên vá byte header trực tiếp)
    const zipSlipBuf = Buffer.from(
      rawZip.toString('latin1').replace(/xx\/evil\.xml/g, '../evil.xml'),
      'latin1',
    );
    expect(new AdmZip(zipSlipBuf).getEntries().some((e) => e.entryName === '../evil.xml')).toBe(
      true,
    );
    expect(() =>
      validateResumeBuffer(
        zipSlipBuf,
        'slip.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));

    const manyEntries: Array<{ name: string; content: string }> = [
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'word/document.xml', content: '<w:document/>' },
    ];
    for (let i = 0; i < 2000; i++) {
      manyEntries.push({ name: `word/f${i}.xml`, content: 'x' });
    }
    const tooManyZip = buildDocxBuffer(manyEntries);
    expect(() =>
      validateResumeBuffer(
        tooManyZip,
        'many.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toThrow(expect.objectContaining({ code: 'APPLY_INVALID_FILE', status: 400 }));
  });
});
