import { downloadText } from './storage.ts';
import { versionedExportFilename } from './export-filename.ts';

export type ExportResult = 'shared' | 'downloaded' | 'cancelled' | 'copied';

/** Runs directly during a tap/click to retain browser share activation. */
export const shareFile = async (
  filename: string, content: Blob | string, mime: string,
): Promise<ExportResult> => {
  const versionedName = versionedExportFilename(filename);
  const file = new File([content], versionedName, { type: mime });
  if (typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: versionedName });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Permission or target failure: give the user a local file instead.
    }
  }
  if (typeof content === 'string') {
    downloadText(versionedName, content, mime);
  } else {
    const url = URL.createObjectURL(file);
    const element = document.createElement('a');
    element.href = url;
    element.download = versionedName;
    document.body.append(element);
    element.click();
    element.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return 'downloaded';
};

export const sharePlainText = async (title: string, contents: string, filename = 'tea-tipout-summary.txt'): Promise<ExportResult> => {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: contents });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(contents);
      return 'copied';
    } catch {
      // Fall back to a text document if clipboard permissions are unavailable.
    }
  }
  downloadText(versionedExportFilename(filename), contents, 'text/plain');
  return 'downloaded';
};
