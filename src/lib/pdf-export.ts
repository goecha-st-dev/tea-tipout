import { settlementDetailLines } from './settlement-report.ts';

type PdfLine = { text: string; style: 'title' | 'heading' | 'subheading' | 'body' };

const PAGE_W = 612;
const PAGE_H = 792;
const LEFT = 46;
const TOP = 743;
const BOTTOM = 50;

/** Standard PDF fonts are WinAnsi; keep output ASCII-safe without external fonts. */
const pdfSafeText = (text: string): string =>
  text.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const wrap = (text: string, limit: number): string[] => {
  if (text.length <= limit) return [text];
  const words = text.split(/\s+/);
  const rows: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && (line + ' ' + word).length > limit) {
      rows.push(line);
      line = '';
    }
    if (word.length > limit) {
      if (line) rows.push(line);
      for (let i = 0; i < word.length; i += limit) rows.push(word.slice(i, i + limit));
      line = '';
    } else {
      line = line ? line + ' ' + word : word;
    }
  }
  if (line) rows.push(line);
  return rows.length ? rows : [''];
};

const layout = (lines: string[]): PdfLine[][] => {
  const pages: PdfLine[][] = [[]];
  let y = TOP;
  for (const raw of lines) {
    const style: PdfLine['style'] = raw.startsWith('## ') ? 'heading'
      : raw.startsWith('### ') ? 'subheading'
        : pages.length === 1 && pages[0]?.length === 0 ? 'title' : 'body';
    const text = raw.replace(/^#{2,3} /, '');
    const size = style === 'title' ? 15 : style === 'heading' ? 12 : style === 'subheading' ? 10.5 : 9.5;
    const leading = style === 'title' ? 24 : style === 'heading' ? 21 : style === 'subheading' ? 17 : 13.5;
    const columns = Math.floor((PAGE_W - 2 * LEFT) / (size * .57));
    for (const line of wrap(text, columns)) {
      if (y - leading < BOTTOM) {
        pages.push([]);
        y = TOP;
      }
      pages[pages.length - 1]!.push({ text: line, style });
      y -= leading;
    }
  }
  return pages;
};

const createPageStream = (lines: PdfLine[], index: number, total: number, date: string): string => {
  const commands: string[] = [
    'q',
    '0.44 0.16 0.27 rg',
    `0 ${PAGE_H - 8} ${PAGE_W} 8 re f`,
    'Q',
  ];
  let y = TOP;
  for (const { text, style } of lines) {
    const size = style === 'title' ? 15 : style === 'heading' ? 12 : style === 'subheading' ? 10.5 : 9.5;
    const leading = style === 'title' ? 24 : style === 'heading' ? 21 : style === 'subheading' ? 17 : 13.5;
    const font = style === 'body' ? 'F1' : 'F2';
    const fill = style === 'title' ? '0.44 0.16 0.27'
      : style === 'heading' || style === 'subheading' ? '0.58 0.34 0.13' : '0.16 0.16 0.18';
    commands.push(
      `BT /${font} ${size} Tf ${fill} rg 1 0 0 1 ${LEFT} ${y} Tm (${pdfSafeText(text)}) Tj ET`,
    );
    y -= leading;
  }
  commands.push(
    `BT /F1 8 Tf 0.45 0.45 0.45 rg 1 0 0 1 ${LEFT} 28 Tm (Tipout Studio - ${pdfSafeText(date)}) Tj ET`,
    `BT /F1 8 Tf 0.45 0.45 0.45 rg 1 0 0 1 510 28 Tm (Page ${index + 1} of ${total}) Tj ET`,
  );
  return commands.join('\n') + '\n';
};

/** A standalone, paginated PDF File, built locally without network or runtime dependencies. */
export const settlementPdf = (state: ServiceState, result: Settlement): Blob => {
  const pages = layout(settlementDetailLines(state, result));
  const fontOneId = 3 + pages.length * 2;
  const fontTwoId = fontOneId + 1;
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + 2 * i} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  ];
  pages.forEach((page, i) => {
    const pageId = 3 + 2 * i;
    const streamId = pageId + 1;
    const stream = createPageStream(page, i, pages.length, state.date);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontOneId} 0 R /F2 ${fontTwoId} 0 R >> >> /Contents ${streamId} 0 R >>`,
      `<< /Length ${new TextEncoder().encode(stream).byteLength} >>\nstream\n${stream}endstream`,
    );
  });
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );

  const encoder = new TextEncoder();
  let source = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(encoder.encode(source).length);
    source += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = encoder.encode(source).length;
  source += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) source += `${String(offset).padStart(10, '0')} 00000 n \n`;
  source += `trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new Blob([source], { type: 'application/pdf' });
};
