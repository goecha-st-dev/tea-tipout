import { settlementSummaryLines } from './settlement-report.ts';

/** A PNG snapshot is the image format that iOS can offer to Photos. */
export const settlementPng = (state: ServiceState, result: Settlement): Blob => {
  const rows = settlementSummaryLines(state, result);
  const canvas = document.createElement('canvas');
  const width = 1080;
  const padding = 78;
  const maxWidth = width - padding * 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot create an image.');

  const imageRows: Array<{ text: string; bold: boolean }> = [];
  for (const row of rows) {
    const isTitle = row.startsWith('Tipout Studio');
    context.font = `${isTitle ? 700 : 500} ${isTitle ? 50 : 32}px system-ui, sans-serif`;
    const words = row.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (line && context.measureText(`${line} ${word}`).width > maxWidth) {
        imageRows.push({ text: line, bold: isTitle });
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    imageRows.push({ text: line, bold: isTitle });
  }

  canvas.width = width;
  canvas.height = Math.max(1100, 260 + imageRows.length * 63);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot create an image.');
  ctx.fillStyle = '#f7f5f1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#702a43';
  ctx.fillRect(0, 0, width, 16);
  ctx.fillStyle = '#b38b50';
  ctx.fillRect(padding, 208, width - 2 * padding, 3);

  let y = 132;
  for (const { text, bold } of imageRows) {
    if (!text) { y += 18; continue; }
    ctx.font = `${bold ? 750 : 550} ${bold ? 49 : 31}px system-ui, sans-serif`;
    ctx.fillStyle = bold ? '#702a43' : '#242025';
    ctx.fillText(text, padding, y);
    y += bold ? 87 : 61;
  }
  ctx.fillStyle = '#6e6267';
  ctx.font = '25px system-ui, sans-serif';
  ctx.fillText('Tipout Studio · Local settlement snapshot', padding, canvas.height - 65);

  const imageUrl = canvas.toDataURL('image/png');
  const encoded = imageUrl.split(',')[1];
  if (!encoded) throw new Error('Unable to prepare the image.');
  const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
};
