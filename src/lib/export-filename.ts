/** Generate a new export version per invocation without relying on browser storage.
 * UTC time sorts chronologically; random bytes protect same-millisecond exports across tabs/devices.
 */
export const versionedExportFilename = (filename: string, now = new Date()): string => {
  const dot = filename.lastIndexOf('.');
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  const extension = dot > 0 ? filename.slice(dot) : '';
  const timestamp = now.toISOString().replace(/[-:.]/g, '');
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
  return `${base}-v${timestamp}-${nonce}${extension}`;
};
